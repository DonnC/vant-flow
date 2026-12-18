import { VfQuillEditor } from './quill-editor.component';

describe('VfQuillEditor', () => {
  it('saves single spaces as spaces and keeps deliberate runs', () => {
    const field = Object.create(VfQuillEditor.prototype) as VfQuillEditor;
    expect(field.ordinarySpaces('<p>Client&nbsp;{{&nbsp;doc.id&nbsp;}}&nbsp;&nbsp;now</p>'))
      .toBe('<p>Client {{ doc.id }}&nbsp;&nbsp;now</p>');
    expect(field.ordinarySpaces(null)).toBeNull();
  });

  it('gives the editor its own text back while typing, and any value set elsewhere', () => {
    const host = { value: '' as unknown, onValueChange(value: unknown) { this.value = value; } };
    const field = Object.assign(Object.create(VfQuillEditor.prototype), { host }) as VfQuillEditor;
    field.typed('<p>Hi&nbsp;Ana</p>');
    expect([host.value, field.shown]).toEqual(['<p>Hi Ana</p>', '<p>Hi&nbsp;Ana</p>']);
    host.value = '';
    expect(field.shown).toBe('');
  });
});
