import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { VfPropertyEditor } from './property-editor.component';
import { codeLanguages } from './properties/field-edits';

describe('VfPropertyEditor', () => {
  let component: VfPropertyEditor;
  let fixture: ComponentFixture<VfPropertyEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VfPropertyEditor],
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(VfPropertyEditor);
    component = fixture.componentInstance;

    component.state.document.set({
      name: 'Test Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: []
        }]
      }]
    });
  });

  it('shows the selected type description in properties without adding it to record help text', () => {
    component.state.addField('section_1', 'column_1', 'Data');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-vf-field-description]').textContent.trim())
      .toBe('Single line text input');
    expect(component.state.selectedField()?.description).toBeUndefined();
    component.edits.update('fieldtype', 'Select');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-vf-field-description]').textContent.trim()).toBe('Dropdown list of options');
  });

  it('keeps a newly added fieldname in sync with label changes until the user edits fieldname manually', () => {
    const field = component.state.addField('section_1', 'column_1', 'Data');
    fixture.detectChanges();

    component.edits.update('label', 'Inspection Batch Number');
    expect(component.state.selectedField()?.fieldname).toBe('inspection_batch_number');

    component.edits.update('fieldname', 'custom db key');
    expect(component.state.selectedField()?.fieldname).toBe('custom_db_key');

    component.edits.update('label', 'Another Label');
    expect(component.state.selectedField()?.fieldname).toBe('custom_db_key');
  });

  it('creates a unique sanitized fieldname when a label would collide with an existing field', () => {
    component.state.addField('section_1', 'column_1', 'Data');
    component.edits.update('label', 'Status');

    const secondField = component.state.addField('section_1', 'column_1', 'Data');
    fixture.detectChanges();

    component.edits.update('label', 'Status');

    expect(component.state.selectedField()?.id).toBe(secondField.id);
    expect(component.state.selectedField()?.fieldname).toBe('status_2');
  });

  it('keeps Table out of the normal field type selector while preserving legacy compatibility', () => {
    const field = component.state.addField('section_1', 'column_1', 'Data');
    fixture.detectChanges();

    expect(component.edits.fieldTypesForSelection()).not.toContain('Table');

    component.state.updateField(field.id, { fieldtype: 'Table' });
    fixture.detectChanges();

    expect(component.edits.fieldTypesForSelection()[0]).toBe('Table');
  });

  it('drops a default and options that belonged to the old field type', () => {
    const field = component.state.addField('section_1', 'column_1', 'Select');
    component.state.updateField(field.id, { options: 'Pending\nDone', default: 'Pending' });
    fixture.detectChanges();

    component.edits.update('fieldtype', 'Date');

    expect(component.state.selectedField()?.fieldtype).toBe('Date');
    expect(component.state.selectedField()?.default).toBeUndefined();
    expect(component.state.selectedField()?.options).toBeUndefined();
  });

  it('keeps a text default when changing between text types', () => {
    const field = component.state.addField('section_1', 'column_1', 'Data');
    component.state.updateField(field.id, { default: 'Harare' });
    fixture.detectChanges();

    component.edits.update('fieldtype', 'Text');

    expect(component.state.selectedField()?.default).toBe('Harare');
  });

  it('keeps options when changing between Select and MultiSelect', () => {
    const field = component.state.addField('section_1', 'column_1', 'Select');
    component.state.updateField(field.id, { options: 'email | Email\nsms | SMS', default: 'email' });
    fixture.detectChanges();

    component.edits.update('fieldtype', 'MultiSelect');

    expect(component.state.selectedField()?.options).toBe('email | Email\nsms | SMS');
    expect(component.state.selectedField()?.default).toEqual(['email']);
  });

  it('offers a language for Code fields and keeps a schema language it does not list', () => {
    component.state.addField('section_1', 'column_1', 'Code');
    fixture.detectChanges();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('[data-vf-code-language]');
    expect(Array.from(select.options).map(option => option.value)).toContain('json');
    select.value = 'json';
    select.dispatchEvent(new Event('change'));
    expect(component.state.selectedField()?.options).toBe('json');
    expect(codeLanguages('ruby')).toContain('ruby');
  });
});
