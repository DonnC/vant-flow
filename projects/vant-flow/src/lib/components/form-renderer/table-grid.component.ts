import { HttpClient } from '@angular/common/http';
import { Component, EventEmitter, Input, OnChanges, Output, QueryList, SimpleChanges, ViewChildren, inject, ChangeDetectionStrategy } from '@angular/core';
import { DocumentField, TableColumnDef, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretHandler } from '../../models/document.model';
import { VfFormContext } from '../../services/form-context';
import { VfField } from '../form-field.component';
import { VfIconButton } from '../shared/icon-button.component';
import { VF_TABLE_PAGINATION, tablePageSize, tablePaginates } from '../../table-pagination';
import { VF_TABLE_SEARCH, matchingRows, tableSearches } from '../../table-search';
import { fillFromLink } from '../../utils/link-fetch';
import { matchesPattern } from './renderer-support';
import { hasUnknownChoice } from '../../utils/field-options';

/** At most this many columns show in the grid; the row dialog shows the rest. */
const MAX_COLUMNS = 6;
/** Types a cell edits in place; the others open the row dialog. */
const INLINE_TYPES = ['Data', 'Int', 'Float', 'Currency', 'Percent', 'Duration', 'Check', 'Select', 'Url', 'Link', 'Date', 'Time'];
/** Types whose cell opens the row dialog when clicked. */
const DIALOG_TYPES = ['Text', 'Text Editor', 'Attach', 'Signature', 'Datetime', 'MultiSelect', 'Code'];

/**
 * A Table or ChildTable field as a grid: list-view columns (or the first visible ones), compact cells, and a dialog
 * for the full row. Rows are the form's own array, changed in place. With pagination on, only one page of rows is
 * drawn; row numbers, edits and removals still use each row's place in the whole table. A paged table can also offer
 * a search that keeps the rows holding every word, and pages through those.
 */
@Component({
  selector: 'vf-table-grid',
  standalone: true,
  imports: [VfField, VfIconButton],
  templateUrl: './table-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    @media print {
      .overflow-x-auto { overflow: visible !important; }
      table { width: 100% !important; table-layout: auto !important; }
      th, td { border: 1px solid #f4f4f5 !important; }
    }
  `]
})
export class VfTableGrid implements OnChanges {
  readonly ctx = inject(VfFormContext);
  private readonly http = inject(HttpClient);
  private readonly paginationDefaults = inject(VF_TABLE_PAGINATION);
  private readonly searchDefault = inject(VF_TABLE_SEARCH);
  /** The search words as typed; empty shows every row. */
  query = '';
  /** Matches for the last query, table and row count; edits to a found row keep it shown until the search changes. */
  private matchCache?: { query: string; rows: Record<string, any>[]; length: number; indexes: number[] };
  /** The page asked for; {@link currentPage} keeps it within the rows there are now. */
  private requestedPage = 0;
  @Input({ required: true }) field!: DocumentField;
  @Input() rows: Record<string, any>[] = [];
  @Input() metadata?: any;
  @Input() mediaHandler?: VfMediaHandler;
  @Input() mediaResolver?: VfMediaResolver;
  @Input() secretHandler?: VfSecretHandler;
  @Input() linkDataSource?: VfLinkDataSource;
  @Input() linkRequestObserver?: VfLinkRequestObserver;
  /** A cell changed. */
  @Output() changed = new EventEmitter<void>();
  /** Open the row dialog for this index. */
  @Output() edit = new EventEmitter<number>();
  @ViewChildren(VfField) cells!: QueryList<VfField>;

  /** Rows are added and removed in place; a new array means other data, which starts again at the first page. */
  ngOnChanges(changes: SimpleChanges) {
    if (changes['rows'] && !changes['rows'].firstChange) this.requestedPage = 0;
  }

  private get allColumns(): TableColumnDef[] {
    return this.ctx.getFieldSignal(this.field.fieldname, 'table_fields')() || this.field.table_fields || [];
  }

  private get sourceColumns(): TableColumnDef[] {
    const visible = this.allColumns.filter(column => !column.hidden);
    const listed = visible.filter(column => column.in_list_view);
    return listed.length > 0 ? listed : visible;
  }

  get columns(): TableColumnDef[] {
    return this.sourceColumns.slice(0, MAX_COLUMNS);
  }

  /** The whole form or this table alone is read-only: rows can be viewed but not added, changed or removed. */
  readOnly(): boolean {
    // The live setting first: a form script may make the table read-only after the form is drawn.
    return this.ctx.isReadOnly() || !!this.ctx.getFieldSignal(this.field.fieldname, 'read_only')() || !!this.field.read_only;
  }

  get hiddenCount(): number {
    return Math.max(0, this.sourceColumns.length - MAX_COLUMNS);
  }

  get emptyColspan(): number {
    return this.columns.length + (this.hiddenCount > 0 ? 3 : 2);
  }

  get pageSize(): number {
    return tablePageSize(this.field, this.paginationDefaults);
  }

  /** Paged only when switched on and there is more than one page of rows. */
  get paginated(): boolean {
    return tablePaginates(this.field, this.paginationDefaults) && (this.rows?.length || 0) > this.pageSize;
  }

  /** Search shows only where paging does, so a short table stays plain. */
  get searchable(): boolean {
    return this.paginated && tableSearches(this.field, this.searchDefault);
  }

  get searching(): boolean {
    return this.searchable && this.query.trim().length > 0;
  }

  /** Indexes in the whole table of the rows shown: the matches while searching, otherwise all of them. */
  private get shownIndexes(): number[] | null {
    if (!this.searching) return null;
    const rows = this.rows || [];
    const cache = this.matchCache;
    if (!cache || cache.query !== this.query || cache.rows !== rows || cache.length !== rows.length) {
      this.matchCache = { query: this.query, rows, length: rows.length, indexes: matchingRows(rows, this.allColumns, this.query) };
    }
    return this.matchCache!.indexes;
  }

  /** Rows the pager counts: the matches while searching. */
  get shownCount(): number {
    return this.shownIndexes?.length ?? (this.rows?.length || 0);
  }

  get pageCount(): number {
    return this.paginated ? Math.max(1, Math.ceil(this.shownCount / this.pageSize)) : 1;
  }

  get currentPage(): number {
    return Math.min(Math.max(this.requestedPage, 0), this.pageCount - 1);
  }

  /** The rows drawn, each with its index in the whole table. */
  get visibleRows(): { row: Record<string, any>; index: number }[] {
    const rows = this.rows || [];
    const indexes = this.shownIndexes;
    const first = this.paginated ? this.currentPage * this.pageSize : 0;
    const count = this.paginated ? this.pageSize : rows.length;
    if (indexes) return indexes.slice(first, first + count).map(index => ({ row: rows[index], index }));
    return rows.slice(first, first + count).map((row, offset) => ({ row, index: first + offset }));
  }

  goToPage(page: number) {
    this.requestedPage = page;
  }

  /** Show the page holding the row at this index of the whole table, clearing a search that may hide it. */
  showRow(index: number) {
    this.clearSearch();
    this.requestedPage = Math.floor(index / this.pageSize);
  }

  setQuery(query: string) {
    this.query = query;
    this.requestedPage = 0;
  }

  clearSearch() {
    this.query = '';
    this.requestedPage = 0;
  }

  editsInline(column: TableColumnDef): boolean {
    return INLINE_TYPES.includes(column.fieldtype);
  }

  opensRow(column: TableColumnDef): boolean {
    return DIALOG_TYPES.includes(column.fieldtype);
  }

  /** Columns that fetch from a changed Link column follow it, in the same row. */
  cellChanged(row: Record<string, any>, column: TableColumnDef) {
    this.changed.emit();
    void fillFromLink(this.allColumns, column.fieldname, name => row[name], (name, value) => row[name] = value,
      { frm: this.ctx, http: this.http }).then(filled => filled && this.changed.emit());
  }

  add() {
    this.ctx.add_row(this.field.fieldname);
    this.showRow((this.rows?.length || 1) - 1); // the new row is last
  }

  remove(index: number) {
    this.ctx.remove_row(this.field.fieldname, index);
  }

  /** Rows can be ticked: on for an editable table unless turned off, and on a read-only one only when asked for. */
  get selectable(): boolean {
    const setting = this.ctx.getFieldSignal(this.field.fieldname, 'selectable')() ?? this.field.selectable;
    return this.readOnly() ? setting === true : setting !== false;
  }

  get ticked(): ReadonlySet<object> {
    return this.ctx.selection(this.field.fieldname)();
  }

  isTicked(row: object): boolean {
    return this.ticked.has(row);
  }

  /** Every drawn row is ticked (the header box); on a paged or searched table that means the rows in view. */
  get allShownTicked(): boolean {
    const shown = this.visibleRows;
    return shown.length > 0 && shown.every(entry => this.ticked.has(entry.row));
  }

  toggleRow(row: object) {
    const next = new Set(this.ticked);
    if (!next.delete(row)) next.add(row);
    this.ctx.set_selected(this.field.fieldname, [...next]);
  }

  toggleShown() {
    const shown = this.visibleRows.map(entry => entry.row);
    const next = new Set(this.ticked);
    if (this.allShownTicked) shown.forEach(row => next.delete(row)); else shown.forEach(row => next.add(row));
    this.ctx.set_selected(this.field.fieldname, [...next]);
  }

  /** Removes the ticked rows as one bulk delete (`<table>_remove_rows`). */
  removeTicked() {
    this.ctx.remove_rows(this.field.fieldname, [...this.ticked]);
    this.ctx.set_selected(this.field.fieldname, []);
  }

  /** After a failed save: mark cells, and on a paged table show the first row with a missing or invalid value. */
  markSubmitted() {
    if (this.paginated) {
      const invalid = this.rows.findIndex(row => this.allColumns.some(column => this.cellInvalid(column, row[column.fieldname])));
      if (invalid >= 0) this.showRow(invalid);
    }
    this.cells?.forEach(cell => cell.submitted = true);
  }

  private cellInvalid(column: TableColumnDef, value: any): boolean {
    const empty = value === undefined || value === null || value === '';
    if (column.mandatory && empty) return true;
    if (hasUnknownChoice(column.fieldtype, column.options, value)) return true;
    return !!column.regex && !empty && typeof value === 'string' && !matchesPattern(column.regex, value);
  }
}
