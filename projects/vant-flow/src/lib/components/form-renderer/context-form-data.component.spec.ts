import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { SimpleChange } from '@angular/core';
import { DocumentDefinition } from '../../models/document.model';
import { provideVfFlow } from '../../config';
import { VfFormContext } from '../../services/form-context';
import { VF_THEME_STYLE_ATTRIBUTE } from '../../theme/theme';
import { VfRenderer } from './form-renderer.component';

describe('frm.set_value as hosts and scripts use it', () => {
  const schema: DocumentDefinition = {
    name: 'Project',
    sections: [{ id: 'main', label: 'Main', columns: [{ id: 'col', fields: [
      { id: 'f-name', fieldname: 'project_name', fieldtype: 'Data', label: 'Name' },
      { id: 'f-end', fieldname: 'end_date', fieldtype: 'Date', label: 'End date' },
      { id: 'f-at', fieldname: 'kickoff_at', fieldtype: 'Datetime', label: 'Kickoff' },
      { id: 'f-count', fieldname: 'head_count', fieldtype: 'Int', label: 'Head count' },
      { id: 'f-budget', fieldname: 'budget', fieldtype: 'Float', label: 'Budget' },
      { id: 'f-active', fieldname: 'active', fieldtype: 'Check', label: 'Active' },
      { id: 'f-status', fieldname: 'status', fieldtype: 'Select', label: 'Status', options: 'Open\nClosed' },
      { id: 'f-notes', fieldname: 'notes', fieldtype: 'Text', label: 'Notes' },
      { id: 'f-rows', fieldname: 'milestones', fieldtype: 'Table', label: 'Milestones',
        table_fields: [{ id: 'c-title', fieldname: 'title', fieldtype: 'Data', label: 'Title' }] } as any
    ] }] }]
  };

  let fixture: ComponentFixture<VfRenderer>;
  let form: VfRenderer;
  let frm: VfFormContext;
  let changes: Array<{
    fieldname: string;
    data: Record<string, unknown>;
  }>;

  const field = (name: string): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => fixture.nativeElement.querySelector(`[data-vf-field="${name}"] input, [data-vf-field="${name}"] select, [data-vf-field="${name}"] textarea`);

  afterEach(() => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`).forEach(style => style.remove()));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VfRenderer], providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideVfFlow()] }).compileComponents();
    fixture = TestBed.createComponent(VfRenderer);
    form = fixture.componentInstance;
    changes = [];
    form.formReady.subscribe(context => frm = context);
    form.formChange.subscribe(event => changes.push({ fieldname: event.fieldname, data: event.data }));
    form.document = schema;
    form.initialData = { project_name: 'First' };
    fixture.detectChanges();
  });

  const reload = (data: Record<string, unknown>) => {
    const previous = form.initialData;
    form.initialData = data;
    form.ngOnChanges({ initialData: new SimpleChange(previous, data, false) });
    fixture.detectChanges();
  };

  it('accepts the choices a script gives a field and a table column', () => {
    form.document = { name: 'Project', sections: [{ id: 'main', columns: [{ id: 'col', fields: [
      { id: 's', fieldname: 'status', fieldtype: 'Select', label: 'Status', options: 'Open' },
      { id: 'r', fieldname: 'parts', fieldtype: 'ChildTable', label: 'Parts',
        table_fields: [{ id: 'c', fieldname: 'state', fieldtype: 'Select', label: 'State', options: 'Todo' }] } as any
    ] }] }] };
    form.ngOnChanges({ document: new SimpleChange(schema, form.document, false) });
    reload({ status: 'Paused', parts: [{ state: 'Waiting' }] });
    expect(form.validate()).toBe(false);
    expect(form.validationErrors).toEqual(['status', 'parts.state']);

    frm.set_df_property('status', 'options', 'Open\nPaused');
    frm.set_df_property('parts', 'options', 'Todo\nWaiting', 'state');
    expect(form.validate()).toBe(true);
  });

  it('writes to the values the form renders after the host reloads the record', async () => {
    reload({ project_name: 'Reloaded' });

    frm.set_value({ end_date: '2026-12-14' });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(form.formData['end_date']).toBe('2026-12-14');
    expect(frm.get_value('project_name')).toBe('Reloaded');
    expect((field('end_date') as HTMLInputElement).value).toBe('2026-12-14');
  });

  it('shows every common field type and tells the host about the change', async () => {
    reload({ project_name: 'Reloaded' });
    changes = [];

    frm.set_value({
      project_name: 'Renamed', end_date: '2026-12-14', kickoff_at: '2026-12-14T09:30', head_count: 5, budget: 1200.5,
      active: true, status: 'Closed', notes: 'Line one', milestones: [{ title: 'Kickoff' }]
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((field('project_name') as HTMLInputElement).value).toBe('Renamed');
    expect((field('end_date') as HTMLInputElement).value).toBe('2026-12-14');
    expect((field('kickoff_at') as HTMLInputElement).value).toContain('2026-12-14');
    expect((field('head_count') as HTMLInputElement).value).toBe('5');
    expect((field('budget') as HTMLInputElement).value).toBe('1200.5');
    expect((field('active') as HTMLInputElement).checked).toBe(true);
    expect(form.formData['active']).toBe(1);
    expect((field('status') as HTMLSelectElement).value).toBe('Closed');
    expect((field('notes') as HTMLTextAreaElement).value).toBe('Line one');
    expect(form.formData['milestones'][0].idx).toBe(0);
    const cells = Array.from(fixture.nativeElement.querySelectorAll('[data-vf-field="milestones"] input')) as HTMLInputElement[];
    expect(cells.map(cell => cell.value)).toContain('Kickoff');

    expect(changes.map(change => change.fieldname)).toContain('end_date');
    expect(changes[changes.length - 1].data['project_name']).toBe('Renamed');
  });

  it('still works on a fresh form without a reload', async () => {
    frm.set_value('end_date', '2026-01-02');
    fixture.detectChanges();
    await fixture.whenStable();
    expect((field('end_date') as HTMLInputElement).value).toBe('2026-01-02');
    expect(changes.map(change => change.fieldname)).toEqual(['end_date']);
  });
});
