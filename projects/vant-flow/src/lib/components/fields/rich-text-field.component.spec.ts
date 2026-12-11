import { VfRichTextField } from './rich-text-field.component';

describe('VfRichTextField', () => {
  it('saves single spaces as spaces and keeps deliberate runs', () => {
    const field = Object.create(VfRichTextField.prototype) as VfRichTextField;
    expect(field.ordinarySpaces('<p>Client&nbsp;{{&nbsp;doc.id&nbsp;}}&nbsp;&nbsp;now</p>'))
      .toBe('<p>Client {{ doc.id }}&nbsp;&nbsp;now</p>');
    expect(field.ordinarySpaces(null)).toBeNull();
  });
});
