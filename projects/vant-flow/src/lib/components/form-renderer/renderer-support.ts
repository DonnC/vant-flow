import { getRegexPresetOption } from '../../utils/regex-presets';
import { DocumentDefinition, DocumentField, DocumentSection, VfSecretHandler, TableColumnDef } from '../../models/document.model';
import { isVfSecretState, toSecretFormValue } from '../../secret-field';
import { VfFormContext } from '../../services/form-context';
import { VfUtilityService } from '../../services/app-utility.service';
import { resolveRegexPattern } from '../../utils/regex-presets';
import { codeLanguage, defaultFieldValue, isChecked, isValidCode, toMultiSelectValue, hasUnknownChoice } from '../../utils/field-options';

/** Pure helpers for the renderer: walking a document's fields, building and checking form data, styling. */

export { isTableField } from '../../utils/field-options';
import { isTableField } from '../../utils/field-options';

/** Every section of the document, across all steps of a stepper. */
export function documentSections(document: DocumentDefinition): DocumentSection[] {
  if (document.is_stepper && document.steps) return document.steps.flatMap(step => step.sections);
  return document.sections || [];
}

export function sectionFields(sections: DocumentSection[]): DocumentField[] {
  return sections.flatMap(section => section.columns.flatMap(column => column.fields));
}

export function findField(document: DocumentDefinition, fieldname: string): DocumentField | null {
  return sectionFields(documentSections(document)).find(field => field.fieldname === fieldname) ?? null;
}

/** True when there is no value, or it matches the pattern (a preset name or a regular expression). */
export function matchesPattern(pattern: string, value: any): boolean {
  if (value === undefined || value === null || value === '') return true;
  try {
    const resolved = resolveRegexPattern(pattern);
    return resolved ? new RegExp(resolved).test(String(value)) : true;
  } catch {
    return false;
  }
}

/** With a secret handler, Password cells hold a VfSecretState or '' like top-level Password fields. */
function secureRow(field: DocumentField, row: Record<string, any>, secretHandler?: VfSecretHandler) {
  if (!secretHandler) return row;
  (field.table_fields || []).forEach(column => {
    if (column.fieldtype === 'Password' && column.fieldname in row) row[column.fieldname] = toSecretFormValue(row[column.fieldname]);
  });
  return row;
}

/** The form's values for every field: given data where present (by data_group path), defaults otherwise. */
export function initialFormData(document: DocumentDefinition, rawData: Record<string, any>, utils: VfUtilityService,
                                secretHandler?: VfSecretHandler): Record<string, any> {
  const formData: Record<string, any> = {};
  for (const field of sectionFields(documentSections(document))) {
    const path = field.data_group ? `${field.data_group}.${field.fieldname}` : field.fieldname;
    let value = utils.getDeepValue(rawData, path);
    if (value === undefined) value = rawData[field.fieldname];
    if (isTableField(field.fieldtype)) {
      formData[field.fieldname] = (value || field.default || []).map((row: any, idx: number) => secureRow(field, { ...row, idx }, secretHandler));
    } else if (field.fieldtype === 'Password' && secretHandler) {
      formData[field.fieldname] = toSecretFormValue(value);
    } else if (field.fieldtype === 'Check') {
      formData[field.fieldname] = isChecked(value !== undefined ? value : field.default) ? 1 : 0;
    } else if (field.fieldtype === 'MultiSelect') {
      formData[field.fieldname] = toMultiSelectValue(value !== undefined ? value : field.default);
    } else {
      formData[field.fieldname] = value !== undefined ? value : defaultFieldValue(field);
    }
  }
  return formData;
}

/** The submitted shape: every field but buttons, nested under its data_group. */
export function packFormData(document: DocumentDefinition, formData: Record<string, any>, utils: VfUtilityService): any {
  const packed: any = {};
  for (const field of sectionFields(documentSections(document))) {
    if (field.fieldtype === 'Button') continue;
    const path = field.data_group ? `${field.data_group}.${field.fieldname}` : field.fieldname;
    utils.setDeepValue(packed, path, formData[field.fieldname]);
  }
  return packed;
}

/** Field names, and `table.column` for cells, that fail mandatory, Code, choice or pattern checks in visible sections. */
export function collectValidationErrors(sections: DocumentSection[], formData: Record<string, any>, ctx: VfFormContext): string[] {
  const invalid: string[] = [];
  for (const section of sections) {
    if (ctx.getSectionSignal(section.id, 'hidden')()) continue;
    for (const field of sectionFields([section])) {
      if (ctx.getFieldSignal(field.fieldname, 'hidden')()) continue;
      const value = formData[field.fieldname];
      const empty = field.fieldtype === 'MultiSelect' ? toMultiSelectValue(value).length === 0 : value === undefined || value === null || value === '';
      if (ctx.getFieldSignal(field.fieldname, 'mandatory')() && empty) invalid.push(field.fieldname);
      if (field.fieldtype === 'Code' && !isValidCode(codeLanguage(ctx.getFieldSignal(field.fieldname, 'options')() || field.options), value)) {
        invalid.push(field.fieldname);
      }
      const locked = ctx.isReadOnly() || field.read_only || ctx.getFieldSignal(field.fieldname, 'read_only')();
      if (!locked && hasUnknownChoice(field.fieldtype, ctx.getFieldSignal(field.fieldname, 'options')() ?? field.options, value)) {
        invalid.push(field.fieldname);
      }
      if (field.regex && value && !isVfSecretState(value) && !matchesPattern(field.regex, value)) invalid.push(field.fieldname);
      if (!isTableField(field.fieldtype) || !value) continue;
      const columns: TableColumnDef[] = ctx.getFieldSignal(field.fieldname, 'table_fields')() || field.table_fields || [];
      for (const row of value as any[]) {
        for (const column of columns) {
          const cell = row[column.fieldname];
          const path = `${field.fieldname}.${column.fieldname}`;
          if (column.mandatory && (cell === undefined || cell === null || cell === '')) invalid.push(path);
          if (!locked && hasUnknownChoice(column.fieldtype, column.options, cell)) invalid.push(path);
          if (column.regex && cell && !isVfSecretState(cell) && !matchesPattern(column.regex, cell)) invalid.push(path);
        }
      }
    }
  }
  return invalid;
}

/** "Field" or "Table -> Column" for an error path. */
export function describeFieldError(document: DocumentDefinition, path: string): string {
  const [parentName, childName] = path.split('.');
  const parent = findField(document, parentName);
  if (childName && parent && isTableField(parent.fieldtype)) {
    const child = parent.table_fields?.find(field => field.fieldname === childName);
    return `${parent.label || parentName} -> ${child?.label || childName}`;
  }
  return parent?.label || path;
}

export function evalExpression(expression: string, formData: Record<string, any>): boolean {
  try {
    return !!new Function('doc', `return (${expression})`)(formData);
  } catch (error) {
    console.warn(`[depends_on] Failed to evaluate: ${expression}`, error);
    return false;
  }
}

/** Applies depends_on and mandatory_depends_on of fields, and depends_on of sections, to the context. */
export function applyDependsOn(document: DocumentDefinition, formData: Record<string, any>, ctx: VfFormContext) {
  const sections = documentSections(document);
  for (const field of sectionFields(sections)) {
    if (field.depends_on) ctx.set_df_property(field.fieldname, 'hidden', evalExpression(field.depends_on, formData) ? 0 : 1);
    if (field.mandatory_depends_on) {
      ctx.set_df_property(field.fieldname, 'mandatory', evalExpression(field.mandatory_depends_on, formData) ? 1 : 0);
    }
  }
  for (const section of sections) {
    if (section.depends_on) ctx.set_section_property(section.id, 'hidden', evalExpression(section.depends_on, formData) ? 0 : 1);
  }
}

function trimmedSet(items: string[]): Set<string> {
  return new Set((items || []).map(item => item?.trim()).filter(Boolean));
}

/** Sets `prop` on the fields the host now lists and clears it on those it no longer lists. */
export function syncFieldOverride(ctx: VfFormContext, applied: Set<string>, items: string[], prop: 'read_only' | 'hidden') {
  const next = trimmedSet(items);
  applied.forEach(name => { if (!next.has(name)) ctx.set_df_property(name, prop, false); });
  next.forEach(name => { if (!applied.has(name)) ctx.set_df_property(name, prop, true); });
  applied.clear();
  next.forEach(name => applied.add(name));
}

/** The same for buttons; `onValue` is what a listed button gets, the default what an unlisted one returns to. */
export function syncButtonOverride(ctx: VfFormContext, applied: Set<string>, items: string[],
                                   prop: 'disable_on_readonly' | 'visible', onValue = true) {
  const next = trimmedSet(items);
  applied.forEach(id => { if (!next.has(id)) ctx.set_button_property(id, prop, prop === 'visible'); });
  next.forEach(id => { if (!applied.has(id)) ctx.set_button_property(id, prop, onValue); });
  applied.clear();
  next.forEach(id => applied.add(id));
}

/** The fields of a table row's dialog, filled with the row's values. */
export function rowPromptFields(field: DocumentField, row: Record<string, any>, readOnly: boolean): DocumentField[] {
  return (field.table_fields || []).map(column => ({
    id: column.id,
    fieldname: column.fieldname,
    label: column.label,
    description: column.description,
    placeholder: column.placeholder,
    depends_on: column.depends_on,
    group: column.group,
    fieldtype: column.fieldtype as any,
    mandatory: column.mandatory,
    options: column.options,
    regex: column.regex,
    link_config: column.link_config,
    attach_config: column.attach_config,
    fetch_from: column.fetch_from,
    default: row[column.fieldname],
    read_only: readOnly || column.read_only
  }));
}

/** A column's fields, without the tables a multi-column section draws at full width below its columns. */
export function columnFields(section: DocumentSection, column: DocumentSection['columns'][number]): DocumentField[] {
  return section.columns.length > 1 ? column.fields.filter(field => !isTableField(field.fieldtype)) : column.fields;
}

/** Tables in a multi-column section, in column order; they span the whole section. */
export function wideTables(section: DocumentSection): DocumentField[] {
  return section.columns.length > 1 ? sectionFields([section]).filter(field => isTableField(field.fieldtype)) : [];
}

const COLUMN_CLASSES: Record<number, string> = {
  1: 'w-full', 2: 'w-full md:w-1/2', 3: 'w-full md:w-1/3', 4: 'w-full md:w-1/4', 5: 'w-full md:w-1/5', 6: 'w-full md:w-1/6'
};

/** Columns share the row on medium screens and up; a section with one field takes the full width. */
export function columnClass(section: DocumentSection): string {
  if (sectionFields([section]).length === 1) return 'w-full';
  return COLUMN_CLASSES[section.columns.length || 1] || 'w-full md:w-1/2';
}

const INTRO_CLASSES: Record<string, string> = {
  blue: 'bg-vf-info-50/50 border-vf-info-100 text-vf-info-700',
  orange: 'bg-vf-warning-50/50 border-vf-warning-100 text-vf-warning-700',
  red: 'bg-vf-danger-50/50 border-vf-danger-100 text-vf-danger-700',
  green: 'bg-vf-success-50/50 border-vf-success-100 text-vf-success-700',
  yellow: 'bg-vf-warning-50/50 border-vf-warning-100 text-vf-warning-700',
  gray: 'bg-vf-neutral-50 border-vf-neutral-200 text-vf-neutral-600'
};

export function introClass(color: string): string {
  return INTRO_CLASSES[color] || INTRO_CLASSES['gray'];
}

const BUTTON_CLASSES: Record<string, string> = {
  primary: 'vf-btn vf-btn--primary',
  secondary: 'vf-btn',
  danger: 'vf-btn vf-btn--danger',
  ghost: 'vf-btn vf-btn--ghost'
};

export function actionButtonClass(style?: string): string {
  return BUTTON_CLASSES[style ?? 'secondary'] || BUTTON_CLASSES['secondary'];
}

/** Prints with the `vf-printing` body class, removed after printing (or after a second where afterprint is unreliable). */
export function printForm() {
  if (typeof document === 'undefined') return;
  document.body.classList.add('vf-printing');
  // A short delay lets the print styles apply before the browser captures the page.
  setTimeout(() => {
    window.print();
    const clear = () => {
      document.body.classList.remove('vf-printing');
      window.removeEventListener('afterprint', clear);
    };
    window.addEventListener('afterprint', clear);
    setTimeout(clear, 1000);
  }, 100);
}

/** Module and description under the title, without repeating the title. */
export function headerSubtitle(document: DocumentDefinition | null | undefined): string {
  const module = (document?.module || '').replace(/[-_]+/g, ' ').trim();
  const title = (document?.name || '').trim().toLowerCase();
  const parts = [module && module.charAt(0).toUpperCase() + module.slice(1), document?.description]
    .filter((part): part is string => !!part && part.trim().length > 0 && part.trim().toLowerCase() !== title);
  return parts.filter((part, index) => parts.findIndex(other => other.toLowerCase() === part.toLowerCase()) === index).join(' · ');
}

/** False only when a button handler returned (or resolved to) false. */
export async function allowsAction(result: unknown): Promise<boolean> {
  const resolved = result && typeof (result as Promise<unknown>).then === 'function' ? await (result as Promise<unknown>) : result;
  return resolved !== false;
}

/** Read-only fields get a click-through overlay, except Link, email and URL values that stay usable. */
export function showsReadonlyOverlay(field: DocumentField, value: unknown, readOnly: unknown, runtimeRegex: unknown): boolean {
  if (!readOnly) return false;
  // HTML fields only display content (often links set by scripts); covering them would block those links.
  if (field.fieldtype === 'Html') return false;
  if (value === undefined || value === null || value === '') return true;
  if (field.fieldtype === 'Link') return false;
  const pattern = typeof runtimeRegex === 'string' && runtimeRegex ? runtimeRegex : field.regex;
  const presetKind = getRegexPresetOption(pattern)?.kind;
  return presetKind !== 'email' && presetKind !== 'url';
}
