import { canFormatCode, codeLanguage, isChecked, isValidCode, parseSelectOptions, selectOptionLabel, toMultiSelectValue } from './field-options';

describe('field options', () => {
  it('reads plain and labelled options', () => {
    expect(parseSelectOptions('open\nin_review | In review\n\nclosed|Closed | done\nopen | Again')).toEqual([
      { value: 'open', label: 'open' },
      { value: 'in_review', label: 'In review' },
      { value: 'closed', label: 'Closed | done' }
    ]);
    expect(parseSelectOptions(undefined)).toEqual([]);
    expect(parseSelectOptions('blank | ')).toEqual([{ value: 'blank', label: 'blank' }]);
  });

  it('finds the label for a value', () => {
    expect(selectOptionLabel('system | System\nemail | Email', 'system')).toBe('System');
    expect(selectOptionLabel('system | System', 'gone')).toBe('gone');
    expect(selectOptionLabel('system | System', null)).toBe('');
  });

  it('reads MultiSelect values from lists, JSON and text', () => {
    expect(toMultiSelectValue(['a', 'b', 'a', ' '])).toEqual(['a', 'b']);
    expect(toMultiSelectValue('["email","sms"]')).toEqual(['email', 'sms']);
    expect(toMultiSelectValue('email, sms\nwhatsapp')).toEqual(['email', 'sms', 'whatsapp']);
    expect(toMultiSelectValue('[not json')).toEqual(['[not json']);
    expect(toMultiSelectValue('')).toEqual([]);
    expect(toMultiSelectValue(null)).toEqual([]);
  });

  it('checks Code languages', () => {
    expect(codeLanguage(' JSON ')).toBe('json');
    expect(codeLanguage('')).toBe('plaintext');
    expect(canFormatCode('json')).toBeTrue();
    expect(canFormatCode('python')).toBeFalse();
    expect(isValidCode('json', '[["status", "=", "Open"]]')).toBeTrue();
    expect(isValidCode('json', '[["status", "=" "Open"]]')).toBeFalse();
    expect(isValidCode('json', '  ')).toBeTrue();
    expect(isValidCode('python', 'def (')).toBeTrue();
  });

  it('reads Check values and defaults', () => {
    expect(['1', 'true', 'Yes', 1, true].map(isChecked)).toEqual([true, true, true, true, true]);
    expect(['0', 'false', '', 0, false, null, undefined].map(isChecked)).toEqual([false, false, false, false, false, false, false]);
  });
});
