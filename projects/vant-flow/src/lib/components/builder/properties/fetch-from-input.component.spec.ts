import { TestBed } from '@angular/core/testing';
import { VfBuilderState } from '../../../services/builder-state.service';
import { VfFetchFromInput } from './fetch-from-input.component';
import { VfFieldEdits } from './field-edits';

describe('Fill From', () => {
  const customer = { id: 'f1', fieldname: 'customer', fieldtype: 'Link', label: 'Customer', options: 'Customer' } as any;
  const email = { id: 'f2', fieldname: 'email', fieldtype: 'Data', label: 'Email', fetch_from: 'customer.email' } as any;
  let state: VfBuilderState;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [VfFetchFromInput], providers: [VfBuilderState, VfFieldEdits] });
    state = TestBed.inject(VfBuilderState);
    state.document.set({ name: 'Order', module: 'Sales', sections: [{ id: 's', columns: [{ id: 'c', fields: [customer, email] }] }] } as any);
    state.runtimeMetadata.set({ documents: [{ value: 'Customer', label: 'Customer', fields: [{ value: 'email', label: 'Email', type: 'Data' }, { value: 'phone', label: 'Mobile number', type: 'Data' }, { value: 'since', label: 'Customer since', type: 'Date' }] }] });
  });

  function open(value: string) {
    const fixture = TestBed.createComponent(VfFetchFromInput);
    const written: (string | undefined)[] = [];
    fixture.componentInstance.valueChange.subscribe(next => written.push(next));
    fixture.componentRef.setInput('links', [customer]);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const type = (text: string) => {
      const box = root.querySelector('input')!;
      box.dispatchEvent(new Event('focus'));
      box.value = text;
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      return box;
    };
    return { fixture, root, written, type, offered: () => Array.from(root.querySelectorAll('[role=option]'), option => option.getAttribute('data-vf-option')) };
  }

  it('finds a field of the linked document by label or name', () => {
    const { root, written, type, offered } = open('customer.email');
    expect(root.querySelector('select')!.value).toBe('customer');
    expect(root.querySelector('input')!.value).toBe('Email');
    type('');
    expect(offered()).toEqual(['email', 'phone', 'since']);
    expect(root.querySelector('[data-vf-option=since]')!.textContent).toContain('Date');
    type('phon');
    expect(offered()).toEqual(['phone']);
    type('mobile').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(written).toEqual(['customer.phone']);
  });

  it('never writes what was typed but not chosen', () => {
    const { fixture, root, written, type } = open('customer.email');
    const box = type('fax');
    expect(root.querySelector('[role=listbox]')!.textContent).toContain('No matches');
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    box.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(written).toEqual([]);
    expect(box.value).toBe('Email');
  });

  it('starts empty at once and shows the field again when left', () => {
    const box = open('customer.email').root.querySelector('input')!;
    box.dispatchEvent(new Event('focus'));
    expect(box.value).toBe('');
    box.dispatchEvent(new Event('blur'));
    expect(box.value).toBe('Email');
  });

  it('keeps a saved field that is gone, and says so', () => {
    const { root } = open('customer.fax');
    expect(root.querySelector('input')!.value).toBe('fax');
    expect(root.querySelector('[role=status]')!.textContent).toContain('fax is no longer a field');
  });

  it('takes a typed name when the host lists no fields, and starts over with another Link', () => {
    state.runtimeMetadata.set({});
    const { root, written } = open('customer.email');
    const box = root.querySelector('input')!;
    box.value = 'address.city';
    box.dispatchEvent(new Event('input'));
    const select = root.querySelector('select')!;
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(written).toEqual(['customer.address.city', undefined]);
  });

  it('follows a renamed Link field', () => {
    state.selectedFieldId.set('f1');
    const edits = TestBed.inject(VfFieldEdits);
    edits.update('fieldname', 'client');
    const fields = state.document().sections![0].columns[0].fields;
    expect(fields.map(field => field.fieldname)).toContain('client');
    expect(fields[1].fetch_from).toBe('client.email');
  });
});
