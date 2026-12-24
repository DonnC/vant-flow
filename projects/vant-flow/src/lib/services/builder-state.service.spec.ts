import { VfBuilderState } from './builder-state.service';
import { DocumentDefinition } from '../models/document.model';

describe('VfBuilderState', () => {
  let state: VfBuilderState;

  beforeEach(() => {
    state = new VfBuilderState();
  });

  it('imports a valid document, restores default actions, and clears selections', () => {
    state.selectedFieldId.set('field_1');
    state.selectedSectionId.set('section_1');
    state.selectedStepId.set('step_1');

    const raw = JSON.stringify({
      name: 'Imported Form',
      sections: [],
      client_script: 'frm.on("refresh", () => {})'
    });

    const result = state.importDocument(raw);

    expect(result).toBe(true);
    expect(state.document().name).toBe('Imported Form');
    expect(state.document().actions?.submit?.label).toBe('Submit');
    expect(state.selectedFieldId()).toBeNull();
    expect(state.selectedSectionId()).toBeNull();
    expect(state.selectedStepId()).toBeNull();
  });

  it('rejects invalid JSON payloads', () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined);

    const result = state.importDocument('{bad json');

    expect(result).toBe(false);
    expect(state.document().name).toBe('New Document');
  });

  it('collects unique data group suggestions across sections', () => {
    state.document.set({
      name: 'Grouped Form',
      sections: [
        {
          id: 'section_1',
          columns: [{
            id: 'column_1',
            fields: [
              { id: 'field_1', fieldname: 'first_name', fieldtype: 'Data', label: 'First Name', data_group: 'user' },
              { id: 'field_2', fieldname: 'city', fieldtype: 'Data', label: 'City', data_group: 'user.profile' }
            ]
          }]
        },
        {
          id: 'section_2',
          columns: [{
            id: 'column_2',
            fields: [
              { id: 'field_3', fieldname: 'country', fieldtype: 'Data', label: 'Country', data_group: 'user' }
            ]
          }]
        }
      ]
    });

    expect(state.dataGroupSuggestions()).toEqual(['user', 'user.profile']);
  });

  it('selects the parent step when a stepper field is selected', () => {
    const document: DocumentDefinition = {
      name: 'Stepper Form',
      is_stepper: true,
      sections: [],
      steps: [
        {
          id: 'step_1',
          title: 'Basic Details',
          sections: [{
            id: 'section_1',
            columns: [{
              id: 'column_1',
              fields: [
                { id: 'field_1', fieldname: 'full_name', fieldtype: 'Data', label: 'Full Name' }
              ]
            }]
          }]
        }
      ]
    };

    state.document.set(document);

    state.selectField('field_1');

    expect(state.selectedFieldId()).toBe('field_1');
    expect(state.selectedStepId()).toBe('step_1');
    expect(state.selectedField()?.fieldname).toBe('full_name');
  });

  it('moves a field between columns without losing the field', () => {
    state.document.set({
      name: 'Move Form',
      sections: [{
        id: 'section_1',
        columns: [
          {
            id: 'column_1',
            fields: [
              { id: 'field_1', fieldname: 'source_field', fieldtype: 'Data', label: 'Source Field' }
            ]
          },
          {
            id: 'column_2',
            fields: []
          }
        ]
      }]
    });

    state.moveField('section_1', 'column_1', 0, 'section_1', 'column_2', 0);

    const section = state.document().sections[0];
    expect(section.columns[0].fields.length).toBe(0);
    expect(section.columns[1].fields.length).toBe(1);
    expect(section.columns[1].fields[0].fieldname).toBe('source_field');
  });

  it('defaults new fields to indexed false', () => {
    state.document.set({
      name: 'Indexed Defaults',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: []
        }]
      }]
    });

    const field = state.addField('section_1', 'column_1', 'Data');

    expect(field.indexed).toBe(false);
    expect(state.document().sections[0].columns[0].fields[0].indexed).toBe(false);
  });

  it('defaults new child tables to non-virtual and hides them from list view by default', () => {
    state.document.set({
      name: 'Child Table Defaults',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: []
        }]
      }]
    });

    const field = state.addField('section_1', 'column_1', 'ChildTable');

    expect(field.virtual).toBe(false);
    expect(field.in_list_view).toBe(false);
    expect(field.label).toBe('Child Rows');
  });

  it('writes to the detached script source when external mode is enabled', () => {
    state.setScriptSourceMode(true);
    state.setDetachedClientScript('frm.msgprint("old");');

    state.setClientScript('frm.msgprint("new");');

    expect(state.activeClientScript()).toBe('frm.msgprint("new");');
    expect(state.document().client_script).toBe('');
  });

  it('collapses a section back to one column and drops fields from removed columns', () => {
    state.document.set({
      name: 'Layout Form',
      sections: [{
        id: 'section_1',
        columns_count: 2,
        columns: [
          {
            id: 'column_1',
            fields: [{ id: 'field_1', fieldname: 'first_name', fieldtype: 'Data', label: 'First Name' }]
          },
          {
            id: 'column_2',
            fields: [{ id: 'field_2', fieldname: 'last_name', fieldtype: 'Data', label: 'Last Name' }]
          }
        ]
      }]
    });

    state.updateSectionColumns('section_1', 1);

    const section = state.document().sections[0];
    expect(section.columns_count).toBe(1);
    expect(section.columns.length).toBe(1);
    expect(section.columns[0].fields.map(field => field.fieldname)).toEqual(['first_name']);
  });

  it('removes a free-added column and drops the deleted column fields', () => {
    state.document.set({
      name: 'Columns Form',
      sections: [{
        id: 'section_1',
        columns_count: 3,
        columns: [
          {
            id: 'column_1',
            fields: [{ id: 'field_1', fieldname: 'alpha', fieldtype: 'Data', label: 'Alpha' }]
          },
          {
            id: 'column_2',
            fields: [{ id: 'field_2', fieldname: 'beta', fieldtype: 'Data', label: 'Beta' }]
          },
          {
            id: 'column_3',
            fields: []
          }
        ]
      }]
    });

    state.removeColumn('section_1', 'column_2');

    const section = state.document().sections[0];
    expect(section.columns_count).toBe(2);
    expect(section.columns.length).toBe(2);
    expect(section.columns[0].fields.map(field => field.fieldname)).toEqual(['alpha']);
    expect(section.columns.some(column => column.fields.some(field => field.fieldname === 'beta'))).toBe(false);
  });
});

describe('VfBuilderState locked parts', () => {
  const doc = (): DocumentDefinition => ({
    name: 'Timesheet',
    sections: [
      { id: 'system', label: 'Approval', locked: true, columns: [{ id: 'system_col', fields: [
        { id: 'f_state', fieldname: 'workflow_state', fieldtype: 'Data', label: 'Approval', read_only: true }
      ] }] },
      { id: 'main', label: 'Main', columns: [{ id: 'main_col', fields: [
        { id: 'f_hours', fieldname: 'hours', fieldtype: 'Float', label: 'Hours' },
        { id: 'f_note', fieldname: 'note', fieldtype: 'Data', label: 'Note', locked: true }
      ] }] }
    ]
  });

  it('never edits, moves or removes a locked section, its fields or a locked field', () => {
    const state = new VfBuilderState();
    state.document.set(doc());

    state.updateField('f_state', { label: 'Changed' });
    state.removeField('f_state');
    state.updateField('f_note', { label: 'Changed' });
    state.removeSection('system');
    state.moveField('main', 'main_col', 0, 'system', 'system_col', 0);
    state.moveSection(0, 1);
    expect(state.document()).toEqual(doc());

    state.selectField('f_state');
    state.addFieldAtSelection('Data');
    expect(state.document().sections[0].columns[0].fields.length).toBe(1);
    expect(state.document().sections[1].columns[0].fields.length).toBe(3);
    expect(state.canEditField('f_state')).toBe(false);
    expect(state.canEditField('f_hours')).toBe(true);
    expect(state.canEditSection('system')).toBe(false);
  });
});

describe('Builder click to add', () => {
  it('fills the shortest column from the left when no field is selected', () => {
    const state = new VfBuilderState();
    state.document.set({ name: 'Two columns', sections: [{ id: 'main', columns: [{ id: 'left', fields: [] }, { id: 'right', fields: [] }] }] });
    state.addFieldAtSelection('Data');
    state.selectField(null as never);
    state.addFieldAtSelection('Data');
    state.selectField(null as never);
    state.addFieldAtSelection('Data');
    const [left, right] = state.document().sections[0].columns;
    expect([left.fields.length, right.fields.length]).toEqual([2, 1]);
  });
});

describe('Builder form-flow conversion', () => {
  it('preserves step assignments and current edits when switching between continuous and guided forms', () => {
    const state = new VfBuilderState();
    state.document.set({ name: 'Flow', is_stepper: true, sections: [], steps: [
      { id: 'details', title: 'Details', sections: [{ id: 'general', columns: [{ id: 'col', fields: [{ id: 'name', fieldname: 'name', label: 'Name', fieldtype: 'Data' }] }] }] },
      { id: 'review', title: 'Review', sections: [{ id: 'notes', columns: [] }] }
    ] });
    state.setFormFlow(false);
    expect(state.document().sections.map(section => section.id)).toEqual(['general', 'notes']);
    state.selectField('name');
    state.updateField('name', { label: 'Full name' });
    state.setFormFlow(true);
    expect(state.document().steps?.map(step => step.id)).toEqual(['details', 'review']);
    expect(state.document().steps?.[0].sections[0].columns[0].fields[0].label).toBe('Full name');
  });

});

describe('VfBuilderState customize mode', () => {
  let state: VfBuilderState;
  beforeEach(() => {
    state = new VfBuilderState();
  });

  {
    const base = (): DocumentDefinition => ({
      name: 'User',
      sections: [{
        id: 'account',
        label: 'Account',
        columns: [{ id: 'account_main', fields: [
          { id: 'f_email', fieldname: 'email', fieldtype: 'Data', label: 'Email' },
          { id: 'f_name', fieldname: 'full_name', fieldtype: 'Data', label: 'Full name' }
        ] }]
      }]
    });
    const config = { owner: 'hr', label: 'HR', fieldnamePrefix: 'custom_hr_' };
    const fields = () => state.document().sections.flatMap(section => section.columns.flatMap(column => column.fields));

    it('locks original fields and sections', () => {
      state.startCustomizing(base(), config);

      state.updateField('f_email', { label: 'Changed' });
      state.removeField('f_name');
      state.updateSectionLabel('account', 'Changed');
      state.addColumn('account');
      state.moveField('account', 'account_main', 0, 'account', 'account_main', 1);
      state.setDocumentName('Changed');
      state.addStep();

      expect(state.document()).toEqual(base());
      expect(state.canEditField('f_email')).toBe(false);
      expect(state.importDocument('{"name":"x","sections":[]}')).toBe(false);
    });

    it('marks new fields and sections as the owner\'s and prefixes their names', () => {
      state.startCustomizing(base(), config);

      const field = state.addField('account', 'account_main', 'Link', 1);
      state.updateField(field.id, { label: 'Branch', fieldname: state.createUniqueFieldname('Branch', field.id) });
      state.addSection();

      const added = fields().find(entry => entry.id === field.id)!;
      expect(added.fieldname).toBe('custom_hr_branch');
      expect(added.custom).toEqual({ owner: 'hr', label: 'HR' });
      expect(state.canEditField(field.id)).toBe(true);
      expect(state.createUniqueFieldname('custom_hr_branch')).toBe('custom_hr_branch_2');
      expect(state.document().sections[1].custom).toEqual({ owner: 'hr', label: 'HR' });
    });

    it('emits the customization with names as ids and neighbour placements', () => {
      state.startCustomizing(base(), config);
      const field = state.addField('account', 'account_main', 'Data', 1);
      state.updateField(field.id, { label: 'Branch', fieldname: 'custom_hr_branch' });
      state.addSection();
      state.updateSectionLabel(state.document().sections[1].id, 'Organisation');

      const customization = state.currentCustomization()!;
      expect(customization.fields).toEqual([{
          field: expect.objectContaining({ id: 'custom_hr_branch', fieldname: 'custom_hr_branch', label: 'Branch' }),
        placement: { after: 'email' }
      }]);
      expect(customization.sections![0].section.id).toBe('custom_hr_section_organisation');
      expect(customization.sections![0].placement).toEqual({ after: 'account' });
    });

    it('fixes the names of fields it was given and keeps other owners locked', () => {
      state.startCustomizing(base(), {
        ...config,
        customizations: [{ owner: 'payroll', fields: [{ field: { id: 'custom_payroll_grade', fieldname: 'custom_payroll_grade', fieldtype: 'Data', label: 'Grade' }, placement: { after: 'full_name' } }] }]
      }, { owner: 'hr', fields: [{ field: { id: 'custom_hr_branch', fieldname: 'custom_hr_branch', fieldtype: 'Data', label: 'Branch' }, placement: { after: 'email' } }] });

      state.updateField('custom_hr_branch', { label: 'Office', fieldname: 'custom_hr_office' });
      state.removeField('custom_payroll_grade');

      expect(fields().map(entry => entry.fieldname)).toEqual(['email', 'custom_hr_branch', 'full_name', 'custom_payroll_grade']);
      expect(fields()[1].label).toBe('Office');
      expect(state.isFieldnameFixed('custom_hr_branch')).toBe(true);
      expect(state.canEditField('custom_payroll_grade')).toBe(false);
      expect(state.currentCustomization()!.fields.map(entry => entry.field.fieldname)).toEqual(['custom_hr_branch']);
    });

    it('keeps this owner in its place among all customizations so later owners can anchor on it', () => {
      const hr = { owner: 'hr', fields: [{ field: { id: 'custom_hr_branch', fieldname: 'custom_hr_branch', fieldtype: 'Data' as const, label: 'Branch' }, placement: { after: 'email' } }] };
      const payroll = { owner: 'payroll', fields: [{ field: { id: 'custom_payroll_grade', fieldname: 'custom_payroll_grade', fieldtype: 'Data' as const, label: 'Grade' }, placement: { after: 'custom_hr_branch' } }] };

      state.startCustomizing(base(), { ...config, customizations: [hr, payroll] }, hr);

      expect(state.customizeConflicts()).toEqual([]);
      expect(fields().map(entry => entry.fieldname)).toEqual(['email', 'custom_hr_branch', 'custom_payroll_grade', 'full_name']);
    });
  }
});
