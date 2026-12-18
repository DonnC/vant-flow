import { TestBed } from '@angular/core/testing';
import { VfBuilder } from './builder-container.component';
import { allFields } from '../../utils/document-tree';

describe('Builder paste', () => {
  it('takes a copied form, but keeps the name of the one being made', async () => {
    const fixture = TestBed.createComponent(VfBuilder);
    fixture.componentRef.setInput('initialSchema', { name: 'Visit', sections: [{ id: 's', columns: [{ id: 'c', fields: [] }] }] });
    await fixture.whenStable();
    const form = { name: 'Task', sections: [{ id: 't', columns: [{ id: 'u', fields: [{ id: 'f', fieldname: 'subject', fieldtype: 'Data', label: 'Subject' }] }] }] };
    const paste = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => JSON.stringify({ copied: 'form', form }) } });
    document.body.dispatchEvent(paste);
    await fixture.whenStable();
    const made = fixture.componentInstance.state.document();
    expect(made.name).toBe('Visit');
    expect(allFields(made).map(field => field.fieldname)).toEqual(['subject']);
    expect(paste.defaultPrevented).toBe(true);
  });
});
