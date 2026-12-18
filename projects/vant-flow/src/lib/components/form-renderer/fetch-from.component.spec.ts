import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DocumentDefinition } from '../../models/document.model';
import { parseFetchFrom } from '../../utils/link-fetch';
import { clearVfLinkCaches } from '../fields/link-options';
import { VfRenderer } from './form-renderer.component';
import { VfTableGrid } from './table-grid.component';
import { By } from '@angular/platform-browser';

const link_config = { data_source: 'host://customer', mapping: { id: 'id', title: 'title', record: 'record' } };
const customer = { id: 'customer', fieldname: 'customer', fieldtype: 'Link' as const, label: 'Customer', options: 'Customer', link_config };
const people: Record<string, any> = {
  'C-1': { id: 'C-1', title: 'Acme', record: { email: 'hi@acme.test', vip: true, address: { city: 'Harare' } } },
  'C-2': { id: 'C-2', title: 'Globex', record: { email: 'hi@globex.test', vip: false } }
};

describe('fetch_from', () => {
  let fixture: ComponentFixture<VfRenderer>;
  let asked: string[];
  let hold: Promise<void> | null;
  const settle = async () => { await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); };
  const form = () => fixture.componentInstance;

  async function render(initialData: Record<string, any> = {}) {
    const document = {
      name: 'Order', module: 'Sales', sections: [{ id: 's', columns: [{ id: 'c', fields: [
        customer,
        { id: 'email', fieldname: 'email', fieldtype: 'Data', label: 'Email', fetch_from: 'customer.email' },
        { id: 'vip', fieldname: 'vip', fieldtype: 'Check', label: 'VIP', fetch_from: 'customer.vip' },
        { id: 'city', fieldname: 'city', fieldtype: 'Data', label: 'City', fetch_from: 'customer.address.city' },
        { id: 'pin', fieldname: 'pin', fieldtype: 'Password', label: 'PIN', fetch_from: 'customer.email' },
        { id: 'lines', fieldname: 'lines', fieldtype: 'JSONTable', label: 'Lines', table_fields: [
                    customer, { id: 'e', fieldname: 'email', fieldtype: 'Data', label: 'Email', fetch_from: 'customer.email' }
                  ] }
      ] }] }]
    } as unknown as DocumentDefinition;
    fixture = TestBed.createComponent(VfRenderer);
    form().document = document;
    form().initialData = initialData;
    form().linkDataSource = async ({ query }) => { asked.push(query); await hold; return Object.values(people).filter(row => !query || row.id === query); };
    fixture.detectChanges();
    await settle();
    asked = [];
  }

  beforeEach(async () => {
    clearVfLinkCaches();
    asked = [];
    hold = null;
    await TestBed.configureTestingModule({ imports: [VfRenderer, HttpClientTestingModule] }).compileComponents();
  });
  afterEach(() => clearVfLinkCaches());

  it('reads link and path', () => {
    expect(parseFetchFrom('customer.address.city')).toEqual({ link: 'customer', path: 'address.city' });
    expect(parseFetchFrom('customer.')).toBeNull();
    expect(parseFetchFrom('customer')).toBeNull();
    expect(parseFetchFrom(undefined)).toBeNull();
  });

  it('fills fields when the link changes, also from a script, and never a secret', async () => {
    await render();
    clearVfLinkCaches(); // a record nobody browsed to yet
    form().ctx.set_value('customer', 'C-1');
    await settle();
    expect(form().formData).toEqual(expect.objectContaining({ email: 'hi@acme.test', vip: 1, city: 'Harare' }));
    expect(form().formData.pin).toBeFalsy();
    expect(asked).toContain('C-1');

    form().onFieldChange('customer', 'C-2');
    await settle();
    expect(form().formData).toEqual(expect.objectContaining({ email: 'hi@globex.test', vip: 0, city: null }));

    form().onFieldChange('customer', null);
    await settle();
    expect(form().formData.email).toBeNull();
  });

  it('keeps a saved value on load and when the same record is set again', async () => {
    await render({ customer: 'C-1', email: 'own@acme.test' });
    expect(form().formData.email).toBe('own@acme.test');
    form().ctx.set_value('customer', 'C-1');
    await settle();
    expect(form().formData.email).toBe('own@acme.test');
  });

  it('keeps a value given while the record loads, and ignores a record no longer chosen', async () => {
    await render();
    form().ctx.set_value({ customer: 'C-1', email: 'mine@acme.test' });
    await settle();
    expect(form().formData.email).toBe('mine@acme.test');

    await render();
    clearVfLinkCaches();
    let release = () => { };
    hold = new Promise<void>(resolve => release = resolve);
    form().ctx.set_value('customer', 'C-1');
    form().ctx.set_value('customer', 'C-2');
    release();
    await settle();
    expect(form().formData.email).toBe('hi@globex.test');
  });

  it('shows a description a script sets', async () => {
    await render();
    form().ctx.set_df_property('email', 'description', 'From the customer');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vf-help')?.textContent).toContain('From the customer');
  });

  it('fills the other cells of the same table row', async () => {
    await render({ lines: [{ customer: null, email: '' }, { customer: null, email: 'other' }] });
    const grid = fixture.debugElement.query(By.directive(VfTableGrid)).componentInstance as VfTableGrid;
    form().formData.lines[0].customer = 'C-1';
    grid.cellChanged(form().formData.lines[0], grid.columns[0]);
    await settle();
    expect(form().formData.lines[0].email).toBe('hi@acme.test');
    expect(form().formData.lines[1].email).toBe('other');
  });
});
