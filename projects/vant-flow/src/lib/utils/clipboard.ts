import { DocumentDefinition, DocumentField, DocumentSection, TableColumnDef } from '../models/document.model';
import { allFields, allSections, uniqueName } from './document-tree';
import { hasUnknownChoice, isTableField } from './field-options';

/** What Vant Flow puts on the clipboard: a filled record or a form's design. It is plain JSON, so it also travels between sites. */
export type VfCopied =
  | { copied: 'record'; document_type: string; values: Record<string, unknown> }
  | { copied: 'form'; form: DocumentDefinition };

type Field = DocumentField | TableColumnDef;

/** Shown only, or never to be read back. */
const NOT_COPIED = new Set(['Password', 'Button', 'Html']);

const isBlank = (value: unknown): boolean => value === undefined || value === null || value === '';

const fits = (field: Field, value: unknown): boolean => {
  if (field.fieldtype === 'Int') return Number.isInteger(Number(value));
  if (field.fieldtype === 'Float' || field.fieldtype === 'Currency' || field.fieldtype === 'Percent') return Number.isFinite(Number(value));
  if (field.fieldtype === 'Duration') return Number.isInteger(Number(value));
  return !hasUnknownChoice(field.fieldtype, field.options, value);
};

const pick = (fields: readonly Field[], values: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(fields.flatMap(field => {
    const value = values[field.fieldname];
    if (isBlank(value) || field.no_copy || field.unique || NOT_COPIED.has(field.fieldtype)) return [];
    if (isTableField(field.fieldtype)) {
      const columns = (field as DocumentField).table_fields ?? [];
      const rows = Array.isArray(value) && columns.length ? value.map(row => pick(columns, row ?? {})) : [];
      return rows.length ? [[field.fieldname, rows]] : [];
    }
    return fits(field, value) ? [[field.fieldname, value]] : [];
  }));

/**
 * The values a new record of this form may start with. Left out: unknown fields, `no_copy` and `unique` ones,
 * passwords, and values that do not fit the field. Table rows keep the columns that match, and nothing else.
 */
export function copyableValues(form: DocumentDefinition, values: Record<string, unknown>): Record<string, unknown> {
  return pick(allFields(form), values);
}

export function copyRecord(form: DocumentDefinition, documentType: string, values: Record<string, unknown>): Promise<void> {
  return write({ copied: 'record', document_type: documentType, values: copyableValues(form, values) });
}

export function copyForm(form: DocumentDefinition): Promise<void> {
  return write({ copied: 'form', form });
}

const write = (copied: VfCopied): Promise<void> => navigator.clipboard.writeText(JSON.stringify(copied));

/** What a paste holds, or null when it is something else or goes into a field someone is typing in. */
export function readCopied(event: ClipboardEvent): VfCopied | null {
  const target = event.target instanceof Element ? event.target : null;
  if (event.defaultPrevented || target?.closest('input, textarea, select, [contenteditable="true"], .monaco-editor')) return null;
  try {
    const data = JSON.parse(event.clipboardData?.getData('text/plain') ?? '');
    if (data?.copied === 'record' && typeof data.document_type === 'string' && data.values && typeof data.values === 'object') return data;
    if (data?.copied === 'form' && (Array.isArray(data.form?.sections) || Array.isArray(data.form?.steps))) return data;
  } catch {
    // Ordinary text.
  }
  return null;
}

/**
 * Puts a copied design into a form, which keeps its own name and metadata. An empty form takes the whole layout;
 * otherwise the sections go at the end, and a fieldname that is taken gets a number.
 */
export function pasteForm(current: DocumentDefinition, copied: DocumentDefinition, newId: () => string): DocumentDefinition {
  const taken = new Set(allFields(current).map(field => field.fieldname));
  if (!taken.size) return { ...copied, name: current.name, module: current.module, metadata: current.metadata };
  const sections: DocumentSection[] = structuredClone(allSections(copied)).map(section => ({
    ...section,
    id: newId(),
    columns: section.columns.map(column => ({
      ...column,
      id: newId(),
      fields: column.fields.map(field => {
        const fieldname = uniqueName(field.fieldname, taken);
        taken.add(fieldname);
        return { ...field, id: newId(), fieldname };
      })
    }))
  }));
  const last = current.is_stepper ? (current.steps?.length ?? 0) - 1 : -1;
  return last < 0
    ? { ...current, sections: [...current.sections, ...sections] }
    : { ...current, steps: current.steps!.map((step, index) => index === last ? { ...step, sections: [...step.sections, ...sections] } : step) };
}
