import { defaultFieldValue, relativeDefault } from './field-options';

describe('Relative defaults', () => {
  const now = new Date(2027, 0, 5, 9, 7);

  it('turns Today and Now into the moment the form opens', () => {
    expect(relativeDefault('Date', 'Today', now)).toBe('2027-01-05');
    expect(relativeDefault('Date', ' today ', now)).toBe('2027-01-05');
    expect(relativeDefault('Datetime', 'Now', now)).toBe('2027-01-05T09:07');
    expect(relativeDefault('Datetime', 'Today', now)).toBe('2027-01-05T00:00');
    expect(relativeDefault('Time', 'Now', now)).toBe('09:07');
  });

  it('leaves other values and types alone', () => {
    expect(relativeDefault('Date', '2026-12-31', now)).toBeUndefined();
    expect(relativeDefault('Data', 'Today', now)).toBeUndefined();
    expect(defaultFieldValue({ fieldtype: 'Data', default: 'Today' })).toBe('Today');
    expect(defaultFieldValue({ fieldtype: 'Date', default: 'Today' })).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
