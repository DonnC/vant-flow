import { DocumentColumn, DocumentDefinition, DocumentField, DocumentSection, FieldType } from '../models/document.model';

/** Immutable edits to a form's section tree, whether its sections sit on the form or inside steps. */

/** Every section, in order: the form's own, or each step's in a guided form. */
export function allSections(doc: DocumentDefinition): DocumentSection[] {
  return doc.is_stepper ? (doc.steps?.flatMap(step => step.sections) ?? []) : (doc.sections ?? []);
}

export function allFields(doc: DocumentDefinition): DocumentField[] {
  return allSections(doc).flatMap(section => section.columns.flatMap(column => column.fields));
}

/** Applies `edit` to each list of sections: every step's in a guided form, otherwise the form's own. */
export function mapSections(doc: DocumentDefinition, edit: (sections: DocumentSection[]) => DocumentSection[]): DocumentDefinition {
  if (doc.is_stepper && doc.steps) {
    return { ...doc, steps: doc.steps.map(step => ({ ...step, sections: edit(step.sections) })) };
  }
  return { ...doc, sections: edit(doc.sections) };
}

export function mapSection(doc: DocumentDefinition, sectionId: string, edit: (section: DocumentSection) => DocumentSection): DocumentDefinition {
  return mapSections(doc, sections => sections.map(section => section.id === sectionId ? edit(section) : section));
}

export function mapColumn(doc: DocumentDefinition, sectionId: string, columnId: string, edit: (column: DocumentColumn) => DocumentColumn): DocumentDefinition {
  return mapSection(doc, sectionId, section => ({
    ...section,
    columns: section.columns.map(column => column.id === columnId ? edit(column) : column)
  }));
}

/** Applies `edit` to every column's field list. */
export function mapFieldLists(doc: DocumentDefinition, edit: (fields: DocumentField[]) => DocumentField[]): DocumentDefinition {
  return mapSections(doc, sections => sections.map(section => ({
    ...section,
    columns: section.columns.map(column => ({ ...column, fields: edit(column.fields) }))
  })));
}

export function mapField(doc: DocumentDefinition, fieldId: string, edit: (field: DocumentField) => DocumentField): DocumentDefinition {
  return mapFieldLists(doc, fields => fields.map(field => field.id === fieldId ? edit(field) : field));
}

/** Moves an item within a list, returning a new list. */
export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/** Lower-case words joined by underscores, as fieldnames are written. */
export function toFieldname(value: string): string {
  return String(value ?? '').toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '_').replace(/^_+|_+$/g, '');
}

/** `base`, or `base_2`, `base_3`… whichever is not taken. */
export function uniqueName(base: string, taken: Set<string>): string {
  let name = base;
  for (let suffix = 2; taken.has(name); suffix++) name = `${base}_${suffix}`;
  return name;
}

const DEFAULT_LABELS: Partial<Record<FieldType, string>> = {
  Check: 'Checkbox Field', Url: 'Lookup Field', Link: 'Linked Document', Button: 'Click Me', Html: 'HTML Block',
  'Text Editor': 'Details', MultiSelect: 'Choices', Code: 'Code', Table: 'Items', JSONTable: 'JSON Rows', ChildTable: 'Child Rows'
};

export function defaultFieldLabel(fieldtype: FieldType): string {
  return DEFAULT_LABELS[fieldtype] ?? `${fieldtype} Field`;
}

/** A new field with every flag off; tables and Html are virtual (not stored as a column). */
export function newField(id: string, fieldtype: FieldType, label: string, fieldname: string): DocumentField {
  return {
    id, fieldname, fieldtype, label,
    hidden: false, read_only: false, mandatory: false, indexed: false, in_list_view: false, unique: false,
    virtual: fieldtype === 'JSONTable' || fieldtype === 'Table' || fieldtype === 'Html'
  };
}

/** Switches between one page and guided steps, keeping every section and existing step assignments. */
export function withFormFlow(doc: DocumentDefinition, stepper: boolean, newId: () => string): DocumentDefinition {
  if (!!doc.is_stepper === stepper) return doc;
  if (!stepper) return { ...doc, is_stepper: false, sections: doc.steps?.flatMap(step => step.sections) || doc.sections };
  const loose = new Map(doc.sections.map(section => [section.id, section]));
  const steps = (doc.steps || []).map(step => ({
    ...step,
    sections: step.sections.flatMap(section => {
      const current = loose.get(section.id);
      loose.delete(section.id);
      return current ? [current] : [];
    })
  }));
  if (!steps.length) steps.push({ id: newId(), title: 'Details', sections: [] });
  steps[0].sections.push(...loose.values());
  return { ...doc, is_stepper: true, steps };
}
