import { currencyCode, decimalPlaces, formatDuration, formatNumber, parseDuration } from './number-fields';

describe('number fields', () => {
  it('keep two decimals for Currency and Percent unless told otherwise', () => {
    expect(decimalPlaces({ fieldtype: 'Currency' })).toBe(2);
    expect(decimalPlaces({ fieldtype: 'Percent', precision: 1 })).toBe(1);
    expect(decimalPlaces({ fieldtype: 'Float' })).toBeNull();
  });

  it('take the currency from a fixed code or from another field', () => {
    const values: Record<string, unknown> = { currency: 'zar' };
    expect(currencyCode({ options: 'USD' }, name => values[name])).toBe('USD');
    expect(currencyCode({ options: 'currency' }, name => values[name])).toBe('ZAR');
    expect(currencyCode({ options: 'missing' }, name => values[name])).toBe('');
    expect(currencyCode({}, name => values[name])).toBe('');
  });

  it('show amounts and percents as people read them', () => {
    expect(formatNumber({ fieldtype: 'Currency' }, 1234.5, 'USD')).toContain('1,234.50');
    expect(formatNumber({ fieldtype: 'Currency' }, 1234.5, 'XYZ')).toContain('1,234.50');
    expect(formatNumber({ fieldtype: 'Currency' }, 1234.5)).toBe('1,234.50');
    expect(formatNumber({ fieldtype: 'Percent' }, 12.5)).toBe('12.50%');
    expect(formatNumber({ fieldtype: 'Currency' }, '')).toBe('');
  });

  it('read durations the way people type them', () => {
    expect(parseDuration('1d 2h 30m')).toBe(95400);
    expect(parseDuration('90m')).toBe(5400);
    expect(parseDuration('1h30')).toBe(5400);
    expect(parseDuration('1:30')).toBe(5400);
    expect(parseDuration('45s')).toBe(45);
    expect(parseDuration('15')).toBe(900);
    expect(parseDuration('1.5h')).toBe(5400);
    expect(parseDuration('soon')).toBeNull();
    expect(parseDuration('')).toBeNull();
  });

  it('show durations short', () => {
    expect(formatDuration(95400)).toBe('1d 2h 30m');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(null)).toBe('');
  });
});
