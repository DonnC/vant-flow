import { readDocumentOptions, sameFilters } from './field-edits';

describe('Link choice presets', () => {
  it('reads the presets a host offers for a document', () => {
    const [option] = readDocumentOptions([{ value: 'Account', label: 'Account',
      filter_presets: [{ label: 'Groups only', filters: { is_group: 1 } }, { label: 'broken' }] }]);
    expect(option.filterPresets).toEqual([{ label: 'Groups only', filters: { is_group: 1 } }]);
  });

  it('compares limits whatever their key order or value type', () => {
    expect(sameFilters({ is_group: 1, kind: 'a' }, { kind: 'a', is_group: '1' })).toBe(true);
    expect(sameFilters({ is_group: 1 }, { is_group: 0 })).toBe(false);
    expect(sameFilters({ is_group: 1 }, {})).toBe(false);
  });
});
