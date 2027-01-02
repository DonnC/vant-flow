import { DocumentField } from '../models/document.model';

/** Field types typed as a plain number in the input. */
export const NUMBER_TYPES = new Set(['Int', 'Float', 'Currency', 'Percent']);

/** Types whose column can be added up in a total row. */
export const TOTAL_TYPES = new Set(['Int', 'Float', 'Currency', 'Duration']);

const CODE = /^[A-Za-z]{3}$/;

/** Decimal places a number field keeps: its `precision`, or 2 for Currency and Percent (Float is free when unset). */
export function decimalPlaces(field: Pick<DocumentField, 'fieldtype' | 'precision'>): number | null {
  if (field.fieldtype === 'Int') return 0;
  const places = field.precision;
  if (places != null) return Math.max(0, Math.min(9, places));
  return field.fieldtype === 'Currency' || field.fieldtype === 'Percent' ? 2 : null;
}

/**
 * The currency of a Currency field: `options` is a fixed code (`USD`) or the name of another field holding one
 * (`currency`), read with `valueOf`. Empty when neither gives a three-letter code.
 */
export function currencyCode(field: Pick<DocumentField, 'options'>, valueOf: (fieldname: string) => unknown): string {
  const option = String(field.options ?? '').trim();
  if (!option) return '';
  if (CODE.test(option) && option === option.toUpperCase()) return option;
  const code = String(valueOf(option) ?? '').trim();
  return CODE.test(code) ? code.toUpperCase() : '';
}

/** A number field's value as people read it: grouped digits, its decimals, a currency or a % sign. */
export function formatNumber(field: Pick<DocumentField, 'fieldtype' | 'precision'>, value: unknown, code = ''): string {
  if (value === null || value === undefined || value === '') return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  const places = decimalPlaces(field);
  const digits = places == null ? { maximumFractionDigits: 9 } : { minimumFractionDigits: places, maximumFractionDigits: places };
  if (field.fieldtype === 'Currency' && code) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: code, ...digits }).format(number);
    } catch {
      // An unknown code still shows beside the number.
      return `${code} ${number.toLocaleString(undefined, digits)}`;
    }
  }
  const text = number.toLocaleString(undefined, digits);
  return field.fieldtype === 'Percent' ? `${text}%` : text;
}

const UNITS: [string, number][] = [['d', 86400], ['h', 3600], ['m', 60], ['s', 1]];

/**
 * Seconds from what people type for a Duration: `1d 2h 30m`, `90m`, `45s`, `1h30`, `1:30` (hours and minutes) or a
 * plain number of minutes. Null when it can't be read.
 */
export function parseDuration(text: unknown): number | null {
  const typed = String(text ?? '').trim().toLowerCase();
  if (!typed) return null;
  if (/^\d+(\.\d+)?$/.test(typed)) return Math.round(Number(typed) * 60);
  const clock = typed.match(/^(\d+):([0-5]?\d)(?::([0-5]?\d))?$/);
  if (clock) return Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3] ?? 0);
  const parts = [...typed.matchAll(/(\d+(?:\.\d+)?)\s*(d|h|m|s)?/g)];
  if (!parts.length || typed.replace(/(\d+(?:\.\d+)?)\s*(d|h|m|s)?|\s+/g, '') !== '') return null;
  let seconds = 0;
  let previous = '';
  for (const [, amount, unit] of parts) {
    // A number with no unit after hours means minutes (1h30).
    const size = unit ? UNITS.find(([name]) => name === unit)![1] : previous === 'h' ? 60 : previous === 'm' ? 1 : NaN;
    if (Number.isNaN(size)) return null;
    seconds += Number(amount) * size;
    previous = unit ?? '';
  }
  return Math.round(seconds);
}

/** Seconds as `1d 2h 30m`; seconds show only when there are some under a minute. */
export function formatDuration(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  let left = Math.round(Math.abs(Number(value)));
  if (!Number.isFinite(left)) return String(value);
  if (left === 0) return '0m';
  const parts: string[] = [];
  for (const [unit, size] of UNITS) {
    const amount = Math.floor(left / size);
    left -= amount * size;
    if (amount) parts.push(`${amount}${unit}`);
  }
  return (Number(value) < 0 ? '-' : '') + parts.join(' ');
}
