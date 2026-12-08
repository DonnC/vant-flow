import { DocumentDefinition, DocumentField } from '../models/document.model';
import { composeForm, extractCustomization, stripCustomization, VfFormCustomization, vfIsOwnedBy } from './form-customization';

const field = (fieldname: string, extra: Partial<DocumentField> = {}): DocumentField =>
  ({ id: fieldname, fieldname, fieldtype: 'Data', label: fieldname, ...extra });

const userForm = (): DocumentDefinition => ({
  name: 'User',
  sections: [
    { id: 'account', label: 'Account', columns: [{ id: 'account_left', fields: [field('email'), field('full_name')] }, { id: 'account_right', fields: [field('phone')] }] },
    { id: 'settings', label: 'Settings', columns: [{ id: 'settings_main', fields: [field('language')] }] }
  ]
});

const fieldnames = (document: DocumentDefinition, section = 0, column = 0) =>
  document.sections[section].columns[column].fields.map(entry => entry.fieldname);

describe('form customization', () => {
  const hr: VfFormCustomization = {
    owner: 'hr',
    label: 'HR',
    fields: [
      { field: field('custom_hr_branch', { fieldtype: 'Link', options: 'Branch' }), placement: { after: 'email' } },
      { field: field('custom_hr_manager'), placement: { after: 'custom_hr_branch' } }
    ]
  };

  it('adds fields after their anchors without changing the original', () => {
    const base = userForm();
    const { document, conflicts } = composeForm(base, [hr]);

    expect(conflicts).toEqual([]);
    expect(fieldnames(document)).toEqual(['email', 'custom_hr_branch', 'custom_hr_manager', 'full_name']);
    expect(document.sections[0].columns[0].fields[1].custom).toEqual({ owner: 'hr', label: 'HR' });
    expect(fieldnames(base)).toEqual(['email', 'full_name']);
  });

  it('resolves anchors on fields of the same customization in any order', () => {
    const reversed: VfFormCustomization = { owner: 'hr', fields: [...hr.fields].reverse() };
    const { document, conflicts } = composeForm(userForm(), [reversed]);

    expect(conflicts).toEqual([]);
    expect(fieldnames(document)).toEqual(['email', 'custom_hr_branch', 'custom_hr_manager', 'full_name']);
  });

  it('anchors on fieldnames, and accepts element ids', () => {
    const base = userForm();
    base.sections[0].columns[0].fields[0].id = 'id_17_x2k';
    const { document, conflicts } = composeForm(base, [{
      owner: 'hr',
      fields: [
        { field: field('custom_hr_branch'), placement: { after: 'email' } },
        { field: field('custom_hr_code'), placement: { before: 'id_17_x2k' } }
      ]
    }]);

    expect(conflicts).toEqual([]);
    expect(fieldnames(document)).toEqual(['custom_hr_code', 'email', 'custom_hr_branch', 'full_name']);
    expect(extractCustomization(document, 'hr').fields.map(entry => entry.placement)).toEqual([{ before: 'email' }, { after: 'email' }]);
  });

  it('supports before and column placements', () => {
    const { document } = composeForm(userForm(), [{
      owner: 'hr',
      fields: [
        { field: field('custom_hr_title'), placement: { before: 'email' } },
        { field: field('custom_hr_extension'), placement: { column: 'account_right' } }
      ]
    }]);

    expect(fieldnames(document)).toEqual(['custom_hr_title', 'email', 'full_name']);
    expect(fieldnames(document, 0, 1)).toEqual(['phone', 'custom_hr_extension']);
  });

  it('adds custom sections and places fields in them', () => {
    const { document, conflicts } = composeForm(userForm(), [{
      owner: 'hr',
      sections: [{
        section: { id: 'custom_hr_section_org', label: 'Organisation', columns: [{ id: 'custom_hr_section_org_main', fields: [] }] },
        placement: { after: 'account' }
      }],
      fields: [{ field: field('custom_hr_department'), placement: { column: 'custom_hr_section_org_main' } }]
    }]);

    expect(conflicts).toEqual([]);
    expect(document.sections.map(section => section.id)).toEqual(['account', 'custom_hr_section_org', 'settings']);
    expect(document.sections[1].custom).toEqual({ owner: 'hr' });
    expect(fieldnames(document, 1)).toEqual(['custom_hr_department']);
  });

  it('places a field with a missing anchor at the end of the form and reports it', () => {
    const { document, conflicts } = composeForm(userForm(), [{
      owner: 'hr',
      fields: [{ field: field('custom_hr_branch'), placement: { after: 'removed_field' } }]
    }]);

    expect(fieldnames(document, 1)).toEqual(['language', 'custom_hr_branch']);
    expect(conflicts).toEqual([{ kind: 'missing-anchor', owner: 'hr', id: 'custom_hr_branch', anchor: 'removed_field' }]);
  });

  it('skips a field whose name or id is taken and reports it', () => {
    const payroll: VfFormCustomization = {
      owner: 'payroll',
      fields: [
        { field: { ...field('custom_hr_branch'), id: 'payroll_branch' }, placement: { after: 'email' } },
        { field: { ...field('custom_payroll_grade'), id: 'email' }, placement: { after: 'email' } }
      ]
    };
    const { document, conflicts } = composeForm(userForm(), [hr, payroll]);

    expect(fieldnames(document)).toEqual(['email', 'custom_hr_branch', 'custom_hr_manager', 'full_name']);
    expect(conflicts).toEqual([
      { kind: 'duplicate-name', owner: 'payroll', id: 'payroll_branch', fieldname: 'custom_hr_branch' },
      { kind: 'duplicate-id', owner: 'payroll', id: 'email' }
    ]);
  });

  it('lets a later customization anchor on an earlier one', () => {
    const payroll: VfFormCustomization = {
      owner: 'payroll',
      fields: [{ field: field('custom_payroll_grade'), placement: { after: 'custom_hr_manager' } }]
    };
    const { document } = composeForm(userForm(), [hr, payroll]);

    expect(fieldnames(document)).toEqual(['email', 'custom_hr_branch', 'custom_hr_manager', 'custom_payroll_grade', 'full_name']);
    expect(document.sections[0].columns[0].fields[3].custom?.owner).toBe('payroll');
  });

  it('reports a customization made against another revision of the form', () => {
    const { conflicts } = composeForm(userForm(), [{ ...hr, baseRevision: 'r1' }], { baseRevision: 'r2' });
    expect(conflicts).toEqual([{ kind: 'base-changed', owner: 'hr', expected: 'r1', actual: 'r2' }]);
  });

  it('works on stepped forms', () => {
    const stepped: DocumentDefinition = {
      name: 'Onboarding',
      is_stepper: true,
      sections: [],
      steps: [
        { id: 'one', title: 'One', sections: [{ id: 'a', columns: [{ id: 'a_main', fields: [field('email')] }] }] },
        { id: 'two', title: 'Two', sections: [{ id: 'b', columns: [{ id: 'b_main', fields: [field('notes')] }] }] }
      ]
    };
    const { document, conflicts } = composeForm(stepped, [{
      owner: 'hr',
      sections: [{ section: { id: 'custom_hr_section_x', columns: [{ id: 'custom_hr_section_x_main', fields: [] }] }, placement: { step: 'one' } }],
      fields: [{ field: field('custom_hr_branch'), placement: { after: 'notes' } }]
    }]);

    expect(conflicts).toEqual([]);
    expect(document.steps![0].sections.map(section => section.id)).toEqual(['a', 'custom_hr_section_x']);
    expect(document.steps![1].sections[0].columns[0].fields.map(entry => entry.fieldname)).toEqual(['notes', 'custom_hr_branch']);
  });

  it('extracts what compose put in, so the round trip is stable', () => {
    const customization: VfFormCustomization = {
      owner: 'hr',
      label: 'HR',
      sections: [{
        section: { id: 'custom_hr_section_org', label: 'Organisation', columns: [{ id: 'custom_hr_section_org_main', fields: [] }] },
        placement: { after: 'account' }
      }],
      fields: [
        { field: field('custom_hr_title'), placement: { before: 'email' } },
        { field: field('custom_hr_branch'), placement: { after: 'email' } },
        { field: field('custom_hr_department'), placement: { column: 'custom_hr_section_org_main' } }
      ]
    };
    const composed = composeForm(userForm(), [customization]).document;
    const extracted = extractCustomization(composed, 'hr', { label: 'HR' });

    expect(extracted).toEqual(customization);
    expect(composeForm(userForm(), [extracted]).document).toEqual(composed);
  });

  it('extracts only its own owner and never anchors in a cycle', () => {
    const composed = composeForm(userForm(), [hr, {
      owner: 'payroll',
      fields: [{ field: field('custom_payroll_grade'), placement: { before: 'email' } }]
    }]).document;
    const extracted = extractCustomization(composed, 'hr');

    expect(extracted.fields.map(entry => entry.field.fieldname)).toEqual(['custom_hr_branch', 'custom_hr_manager']);
    expect(extracted.fields[0].field.custom).toBeUndefined();
    expect(extracted.fields[0].placement).toEqual({ after: 'email' });
  });

  it('strips one owner and keeps the rest', () => {
    const payroll: VfFormCustomization = { owner: 'payroll', fields: [{ field: field('custom_payroll_grade'), placement: { after: 'language' } }] };
    const composed = composeForm(userForm(), [hr, payroll]).document;
    const stripped = stripCustomization(composed, 'hr');

    expect(fieldnames(stripped)).toEqual(['email', 'full_name']);
    expect(fieldnames(stripped, 1)).toEqual(['language', 'custom_payroll_grade']);
    expect(vfIsOwnedBy(stripped.sections[1].columns[0].fields[1], 'payroll')).toBeTrue();
  });

  it('anchors only on elements that exist when the owner applies', () => {
    const payroll: VfFormCustomization = { owner: 'payroll', fields: [{ field: field('custom_payroll_grade'), placement: { before: 'email' } }] };
    const composed = composeForm(userForm(), [hr, payroll]).document;
    // The builder moves HR's branch below payroll's grade, which applies later.
    const column = composed.sections[0].columns[0];
    const [branch] = column.fields.splice(2, 1);
    column.fields.splice(0, 0, branch);
    expect(fieldnames(composed)).toEqual(['custom_hr_branch', 'custom_payroll_grade', 'email', 'custom_hr_manager', 'full_name']);

    const extracted = extractCustomization(composed, 'hr', { appliedBefore: [] });
    expect(extracted.fields.map(entry => entry.placement)).toEqual([{ before: 'email' }, { after: 'email' }]);

    const { document, conflicts } = composeForm(userForm(), [extracted, payroll]);
    expect(conflicts).toEqual([]);
    expect(fieldnames(document)).toEqual(['custom_hr_branch', 'custom_payroll_grade', 'email', 'custom_hr_manager', 'full_name']);
  });
});
