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
    state.runtimeMetadata.set({ documents: [{ value: 'Customer', label: 'Customer', fields: [{ value: 'email', label: 'Email' }] }] });
  });

  it('offers the linked document\'s fields and writes link and field together', () => {
    const fixture = TestBed.createComponent(VfFetchFromInput);
    const written: (string | undefined)[] = [];
    fixture.componentInstance.valueChange.subscribe(value => written.push(value));
    fixture.componentRef.setInput('links', [customer]);
    fixture.componentRef.setInput('value', 'customer.email');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('select').value).toBe('customer');
    expect(fixture.nativeElement.querySelector('datalist option').value).toBe('email');

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'phone';
    input.dispatchEvent(new Event('input'));
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(written).toEqual(['customer.phone', undefined]);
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
