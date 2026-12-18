import { DocumentDefinition } from '../models/document.model';
import { copyableValues, copyForm, pasteForm, readCopied } from './clipboard';

const form = (name: string, ...fields: object[]): DocumentDefinition => ({
  name, sections: [{ id: 's', columns: [{ id: 'c', fields: fields.map((field, i) => ({ id: `f${i}`, label: 'x', fieldtype: 'Data', ...field })) as never }] }]
});

const paste = (text: string, target: Element = document.body): ClipboardEvent => {
  const event = new Event('paste', { cancelable: true }) as ClipboardEvent;
  Object.defineProperties(event, { target: { value: target }, clipboardData: { value: { getData: () => text } } });
  return event;
};

describe('copying a record', () => {
  it('keeps what fits and drops the rest without a word', () => {
    const task = form('Task',
      { fieldname: 'subject' }, { fieldname: 'code', unique: true }, { fieldname: 'approved_by', no_copy: true },
      { fieldname: 'pin', fieldtype: 'Password' }, { fieldname: 'hours', fieldtype: 'Int' }, { fieldname: 'done', fieldtype: 'Check' },
      { fieldname: 'status', fieldtype: 'Select', options: 'Open\nDone' },
      { fieldname: 'items', fieldtype: 'ChildTable', table_fields: [
        { id: '1', fieldname: 'title', label: 'Title', fieldtype: 'Data' }, { id: '2', fieldname: 'invoiced', label: 'Invoiced', fieldtype: 'Check', no_copy: true }] });
    expect(copyableValues(task, {
      id: '9', subject: 'Pump', code: 'A1', approved_by: 'Ana', pin: '1234', hours: 'many', done: 0, status: 'Gone', old_field: 'x',
      items: [{ id: 'row', parent: '9', title: 'Seal', invoiced: 1 }]
    })).toEqual({ subject: 'Pump', done: 0, items: [{ title: 'Seal' }] });
  });

  it('leaves ordinary text, and pastes into an input, alone', () => {
    const copied = JSON.stringify({ copied: 'record', document_type: 'Task', values: { subject: 'Pump' } });
    expect(readCopied(paste(copied))).toMatchObject({ document_type: 'Task' });
    expect(readCopied(paste(copied, document.createElement('textarea')))).toBeNull();
    expect(readCopied(paste('hello'))).toBeNull();
    expect(readCopied(paste('{"copied":"record"}'))).toBeNull();
  });
});

describe('copying a form', () => {
  it('fills an empty form, which keeps its own name', async () => {
    const write = vi.fn(async (_: string) => undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: write } });
    await copyForm(form('Task', { fieldname: 'subject' }));
    vi.unstubAllGlobals();
    const copied = readCopied(paste(write.mock.calls[0][0]));
    if (copied?.copied !== 'form') throw new Error('not a form');
    const pasted = pasteForm(form('Visit'), copied.form, () => 'new');
    expect(pasted.name).toBe('Visit');
    expect(pasted.sections[0].columns[0].fields[0].fieldname).toBe('subject');
  });

  it('adds to a form that has fields, numbering names that are taken', () => {
    let id = 0;
    const pasted = pasteForm(form('Visit', { fieldname: 'subject' }), form('Task', { fieldname: 'subject' }, { fieldname: 'notes' }), () => `n${++id}`);
    expect(pasted.sections.map(section => section.columns[0].fields.map(field => field.fieldname))).toEqual([['subject'], ['subject_2', 'notes']]);
    expect(new Set(pasted.sections.map(section => section.id)).size).toBe(2);
  });
});
