/** One choice of a Select or MultiSelect field: the stored value and the text people see. */
export interface VfSelectOption {
  value: string;
  label: string;
}

/**
 * Reads Select and MultiSelect options: one per line, either `value` or `value | Label`. Only the first `|` splits, so
 * a label may contain more. Blank lines are skipped and repeated values keep their first label.
 */
export function parseSelectOptions(raw: unknown): VfSelectOption[] {
  if (raw == null) return [];
  const seen = new Set<string>();
  const options: VfSelectOption[] = [];
  for (const line of String(raw).split('\n')) {
    const bar = line.indexOf('|');
    const value = (bar < 0 ? line : line.slice(0, bar)).trim();
    if (!value || seen.has(value)) continue;
    const label = bar < 0 ? '' : line.slice(bar + 1).trim();
    seen.add(value);
    options.push({ value, label: label || value });
  }
  return options;
}

/** The label for a stored value, or the value itself when no option matches. */
export function selectOptionLabel(raw: unknown, value: unknown): string {
  const text = value == null ? '' : String(value);
  return parseSelectOptions(raw).find(option => option.value === text)?.label ?? text;
}

/**
 * A MultiSelect value as a list. Accepts a list, a JSON list, or text separated by commas or new lines, so values
 * saved by older forms or other systems still load.
 */
export function toMultiSelectValue(value: unknown): string[] {
  if (value == null || value === '') return [];
  let list: unknown[];
  if (Array.isArray(value)) {
    list = value;
  } else {
    const text = String(value).trim();
    list = text.startsWith('[') ? parseJsonList(text) ?? splitText(text) : splitText(text);
  }
  return [...new Set(list.map(entry => String(entry ?? '').trim()).filter(Boolean))];
}

/** Whether a Select or MultiSelect holds a value its options do not offer. Without options, any value is fine. */
export function hasUnknownChoice(fieldtype: string | undefined, options: unknown, value: unknown): boolean {
  if (fieldtype !== 'Select' && fieldtype !== 'MultiSelect') return false;
  const offered = parseSelectOptions(options).map(option => option.value);
  if (!offered.length) return false;
  const chosen = fieldtype === 'MultiSelect' ? toMultiSelectValue(value) : value == null || value === '' ? [] : [String(value)];
  return chosen.some(choice => !offered.includes(choice));
}

const splitText = (text: string): string[] => text.split(/[,\n]/);

const parseJsonList = (text: string): unknown[] | null => {
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/** Languages the Code field offers in the builder. Any Monaco language id also works when set in a schema. */
export const VF_CODE_LANGUAGES = [
  'plaintext', 'json', 'javascript', 'typescript', 'python', 'sql', 'html', 'css', 'yaml', 'xml', 'markdown', 'shell', 'java'
] as const;

/** The Code field's language: its options, or plain text. */
export function codeLanguage(options: unknown): string {
  const language = options == null ? '' : String(options).trim().toLowerCase();
  return language || 'plaintext';
}

/** Languages Monaco can format without extra setup. */
const FORMATTABLE = new Set(['json', 'javascript', 'typescript', 'html', 'css']);

export function canFormatCode(language: string): boolean {
  return FORMATTABLE.has(language);
}

/** Whether a Code value is valid for its language. Only JSON is checked; empty is valid. */
export function isValidCode(language: string, value: unknown): boolean {
  if (language !== 'json') return true;
  const text = value == null ? '' : String(value).trim();
  if (!text) return true;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** Whether a Check value or default is ticked: true, 1, "1", "true" and "yes" are; "0", "false" and blanks are not. */
export function isChecked(value: unknown): boolean {
  if (typeof value === 'string') return ['1', 'true', 'yes'].includes(value.trim().toLowerCase());
  return value === true || value === 1;
}

/** Table, JSONTable and ChildTable hold rows. */
export function isTableField(fieldtype: string | undefined): boolean {
  return fieldtype === 'Table' || fieldtype === 'JSONTable' || fieldtype === 'ChildTable';
}

/** A field's starting value: its default in the field's own shape (rows, 0/1, a list or text). */
/** A default of "Today" (Date) or "Now" (Datetime, Time) means the moment the form opens, in the person's time zone. */
export function relativeDefault(fieldtype: string | undefined, value: unknown, now = new Date()): string | undefined {
  const word = typeof value === 'string' ? value.trim().toLowerCase() : '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  if (fieldtype === 'Date' && word === 'today') return date;
  if (fieldtype === 'Datetime' && (word === 'now' || word === 'today')) return word === 'now' ? `${date}T${time}` : `${date}T00:00`;
  if (fieldtype === 'Time' && word === 'now') return time;
  return undefined;
}

export function defaultFieldValue(field: { fieldtype?: string; default?: any }): any {
  if (isTableField(field.fieldtype)) return field.default || [];
  const relative = relativeDefault(field.fieldtype, field.default);
  if (relative !== undefined) return relative;
  if (field.fieldtype === 'Check') return isChecked(field.default) ? 1 : 0;
  if (field.fieldtype === 'MultiSelect') return toMultiSelectValue(field.default);
  return field.default !== undefined ? field.default : '';
}

/** Fills the columns a new table row leaves unset with their defaults. */
export function applyRowDefaults(row: Record<string, any>, columns: { fieldname: string; fieldtype?: string; default?: any }[]): void {
  for (const column of columns) {
    if (row[column.fieldname] === undefined && column.default !== undefined && column.default !== '') {
      row[column.fieldname] = defaultFieldValue(column);
    }
  }
}
