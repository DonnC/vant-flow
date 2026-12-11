import { DocumentDefinition } from '../models/document.model';
import { allFields, mapField, mapSection, moveItem, uniqueName, withFormFlow } from './document-tree';

const flat = (): DocumentDefinition => ({
  name: 'Flat',
  sections: [{ id: 's1', columns: [{ id: 'c1', fields: [{ id: 'f1', fieldname: 'a', fieldtype: 'Data', label: 'A' }] }] }]
});

describe('document tree helpers', () => {
  it('edits a field in a flat form without touching the original', () => {
    const doc = flat();
    const next = mapField(doc, 'f1', field => ({ ...field, label: 'Changed' }));
    expect(allFields(next)[0].label).toBe('Changed');
    expect(allFields(doc)[0].label).toBe('A');
  });

  it('edits sections inside steps for a guided form', () => {
    const guided = withFormFlow(flat(), true, () => 'step_1');
    expect(guided.steps?.[0].sections.map(section => section.id)).toEqual(['s1']);
    const next = mapSection(guided, 's1', section => ({ ...section, label: 'Inside' }));
    expect(next.steps?.[0].sections[0].label).toBe('Inside');
    expect(withFormFlow(next, false, () => 'unused').sections[0].label).toBe('Inside');
  });

  it('finds a free name and moves items', () => {
    expect(uniqueName('status', new Set(['status', 'status_2']))).toBe('status_3');
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });
});
