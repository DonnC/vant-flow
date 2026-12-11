import { Component, EventEmitter, Input, Output, QueryList, ViewChildren, inject } from '@angular/core';
import { DocumentField, TableColumnDef, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretHandler } from '../../models/document.model';
import { VfFormContext } from '../../services/form-context';
import { VfField } from '../form-field.component';
import { VfIconButton } from '../shared/icon-button.component';

/** At most this many columns show in the grid; the row dialog shows the rest. */
const MAX_COLUMNS = 6;
/** Types a cell edits in place; the others open the row dialog. */
const INLINE_TYPES = ['Data', 'Int', 'Float', 'Check', 'Select', 'Url', 'Link', 'Date', 'Time'];
/** Types whose cell opens the row dialog when clicked. */
const DIALOG_TYPES = ['Text', 'Text Editor', 'Attach', 'Signature', 'Datetime', 'MultiSelect', 'Code'];

/**
 * A Table or ChildTable field as a grid: list-view columns (or the first visible ones), compact cells, and a dialog
 * for the full row. Rows are the form's own array, changed in place.
 */
@Component({
  selector: 'vf-table-grid',
  standalone: true,
  imports: [VfField, VfIconButton],
  templateUrl: './table-grid.component.html',
  styles: [`
    @media print {
      .overflow-x-auto { overflow: visible !important; }
      table { width: 100% !important; table-layout: auto !important; }
      th, td { border: 1px solid #f4f4f5 !important; }
    }
  `]
})
export class VfTableGrid {
  readonly ctx = inject(VfFormContext);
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

  private get sourceColumns(): TableColumnDef[] {
    const all: TableColumnDef[] = this.ctx.getFieldSignal(this.field.fieldname, 'table_fields')() || [];
    const visible = all.filter(column => !column.hidden);
    const listed = visible.filter(column => column.in_list_view);
    return listed.length > 0 ? listed : visible;
  }

  get columns(): TableColumnDef[] {
    return this.sourceColumns.slice(0, MAX_COLUMNS);
  }

  get hiddenCount(): number {
    return Math.max(0, this.sourceColumns.length - MAX_COLUMNS);
  }

  get emptyColspan(): number {
    return this.columns.length + (this.hiddenCount > 0 ? 3 : 2);
  }

  editsInline(column: TableColumnDef): boolean {
    return INLINE_TYPES.includes(column.fieldtype);
  }

  opensRow(column: TableColumnDef): boolean {
    return DIALOG_TYPES.includes(column.fieldtype);
  }

  add() {
    this.ctx.add_row(this.field.fieldname);
  }

  remove(index: number) {
    this.ctx.remove_row(this.field.fieldname, index);
  }

  markSubmitted() {
    this.cells?.forEach(cell => cell.submitted = true);
  }
}
