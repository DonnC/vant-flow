import { InjectionToken } from '@angular/core';
import { DocumentField, TableColumnDef } from './models/document.model';
import { valueByPath, linkSelectionCache } from './components/fields/link-options';
import { selectOptionLabel, toMultiSelectValue } from './utils/field-options';
import { formatDuration } from './utils/number-fields';

/** Whether paged tables offer a search box, unless a field says otherwise. Set through `provideVfFlow({ tableSearch })`. */
export const VF_TABLE_SEARCH = new InjectionToken<boolean>('VF_TABLE_SEARCH', { providedIn: 'root', factory: () => false });

/** Column types whose value has no text worth searching, or must never be searched. */
const UNSEARCHED_TYPES = ['Check', 'Password', 'Attach', 'Signature', 'Color', 'Html'];

/** The field's own choice, or the host default when the field does not set one. */
export function tableSearches(field: Pick<DocumentField, 'searchable'>, hostDefault: boolean): boolean {
  return field.searchable ?? hostDefault;
}

/** Lower case without accents, so "Café" and "cafe" match. */
export function normalizeSearchText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** The words of a search, normalized; an empty list matches every row. */
export function searchWords(query: string): string[] {
  return normalizeSearchText(query).split(/\s+/).filter(Boolean);
}

/** Columns a search reads: visible ones that hold text. Hidden columns, secrets and files are never searched. */
export function searchableColumns(columns: TableColumnDef[]): TableColumnDef[] {
  return columns.filter(column => !column.hidden && !UNSEARCHED_TYPES.includes(column.fieldtype));
}

/** What a cell shows people, as text: Select labels, Link titles as well as ids, and numbers as typed and formatted. */
export function cellSearchText(column: TableColumnDef, value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  switch (column.fieldtype) {
    case 'Select':
      return `${value} ${selectOptionLabel(column.options, value)}`;
    case 'MultiSelect':
      return toMultiSelectValue(value).map(item => `${item} ${selectOptionLabel(column.options, item)}`).join(' ');
    case 'Link':
      return `${value} ${linkTitle(column, value)}`;
    case 'Int':
    case 'Float':
    case 'Currency':
    case 'Percent':
      return typeof value === 'number' ? `${value} ${value.toLocaleString()}` : String(value);
    case 'Duration':
      return `${value} ${formatDuration(value)}`;
    default:
      return typeof value === 'object' ? '' : String(value);
  }
}

/** Indexes, in the whole table, of the rows holding every word somewhere in their searched columns. */
export function matchingRows(rows: Record<string, any>[], columns: TableColumnDef[], query: string): number[] {
  const words = searchWords(query);
  const searched = searchableColumns(columns);
  const matches: number[] = [];
  rows.forEach((row, index) => {
    if (words.length === 0) { matches.push(index); return; }
    const text = normalizeSearchText(searched.map(column => cellSearchText(column, row?.[column.fieldname])).join(' '));
    if (words.every(word => text.includes(word))) matches.push(index);
  });
  return matches;
}

/** The title a Link cell shows, when the field has already seen the linked record. */
function linkTitle(column: TableColumnDef, value: unknown): string {
  const target = typeof column.options === 'string' ? column.options.trim() : '';
  const item = target ? linkSelectionCache.get(`${target}::${String(value)}`) : undefined;
  const title = item ? valueByPath(item, (column as Partial<DocumentField>).link_config?.mapping?.title) : undefined;
  return title == null ? '' : String(title);
}
