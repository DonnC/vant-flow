import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DocumentField } from '../models/document.model';
import { VfField } from './form-field.component';

describe('Field accessibility', () => {
  const render = async (field: DocumentField, inputs: Partial<VfField> = {}): Promise<ComponentFixture<VfField>> => {
    const fixture = TestBed.createComponent(VfField);
    fixture.componentInstance.field = field;
    Object.assign(fixture.componentInstance, inputs);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };
  const q = (fixture: ComponentFixture<VfField>, selector: string) => fixture.nativeElement.querySelector(selector) as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VfField, HttpClientTestingModule] }).compileComponents();
  });

  it('points each visible label at its own control', async () => {
    for (const fieldtype of ['Data', 'Select', 'Text', 'Date'] as const) {
      const one = await render({ id: 'a', fieldname: 'a', fieldtype, label: 'Customer', options: 'One\nTwo' });
      const two = await render({ id: 'a', fieldname: 'a', fieldtype, label: 'Customer', options: 'One\nTwo' });
      const label = q(one, 'label');
      const control = q(one, 'input, select, textarea');
      expect(label.getAttribute('for'), fieldtype).toBe(control.id);
      expect(control.id).not.toBe(q(two, 'input, select, textarea').id); // unique, also for repeated table rows
      expect(control.getAttribute('aria-label')).toBeNull(); // the visible label names it
    }
  });

  it('names controls without a visible label, and links help, required and invalid state', async () => {
    const cell = await render({ id: 'q', fieldname: 'qty', fieldtype: 'Int', label: 'Quantity' }, { compact: true, hideLabel: true });
    expect(q(cell, 'input').getAttribute('aria-label')).toBe('Quantity');

    const field = await render({ id: 'e', fieldname: 'email', fieldtype: 'Data', label: 'Email', mandatory: true, description: 'Work address' });
    const input = q(field, 'input');
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(q(field, `#${input.getAttribute('aria-describedby')}`).textContent!.trim()).toBe('Work address');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    field.componentInstance.submitted = true;
    field.componentInstance.markForCheck();
    field.detectChanges();
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('labels Link inputs and names their icon buttons', async () => {
    const field = await render({
      id: 'p', fieldname: 'project', fieldtype: 'Link', label: 'Project', options: 'Project',
      link_config: { data_source: '/projects', mapping: { id: 'id', title: 'name' } }
    }, { value: 'P-1', linkDataSource: async () => [] });
    await new Promise(resolve => setTimeout(resolve));
    field.detectChanges();
    expect(q(field, 'label').getAttribute('for')).toBe(q(field, 'input').id);
    const buttons = Array.from(field.nativeElement.querySelectorAll('vf-icon-button button') as NodeListOf<HTMLButtonElement>);
    expect(buttons.length).toBeGreaterThan(0);
    buttons.forEach(button => expect(button.getAttribute('aria-label')).toBeTruthy());
  });
});

describe('Password autofill', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VfField, HttpClientTestingModule] }).compileComponents();
  });

  it('asks browsers for a new password unless the field names another purpose', () => {
    const render = (options?: string) => {
      const fixture = TestBed.createComponent(VfField);
      fixture.componentInstance.field = { id: 'p', fieldname: 'pin', fieldtype: 'Password', label: 'PIN', options };
      fixture.detectChanges();
      return (fixture.nativeElement.querySelector('input') as HTMLInputElement).getAttribute('autocomplete');
    };
    expect(render()).toBe('new-password');
    expect(render('one-time-code')).toBe('one-time-code');
  });
});
