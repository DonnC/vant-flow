import { VfQuillEditor } from './quill-editor.component';

describe('VfQuillEditor', () => {
  it('saves single spaces as spaces and keeps deliberate runs', () => {
    const field = Object.create(VfQuillEditor.prototype) as VfQuillEditor;
    expect(field.ordinarySpaces('<p>Client&nbsp;{{&nbsp;doc.id&nbsp;}}&nbsp;&nbsp;now</p>'))
      .toBe('<p>Client {{ doc.id }}&nbsp;&nbsp;now</p>');
    expect(field.ordinarySpaces(null)).toBeNull();
  });
});
