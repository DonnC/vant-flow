import type { MockedObject } from "vitest";
import { VfFormContext } from './form-context';
import { VfUtilityService } from './app-utility.service';
import { VfBuilderState } from './builder-state.service';
import { DocumentDefinition } from '../models/document.model';

describe('VfFormContext', () => {
  let context: VfFormContext;
  let appUtility: MockedObject<VfUtilityService>;
  let state: VfBuilderState;
  let formData: Record<string, any>;

  beforeEach(() => {
    appUtility = {
      show_alert: vi.fn().mockName("VfUtilityService.show_alert"),
      confirm: vi.fn().mockName("VfUtilityService.confirm"),
      prompt: vi.fn().mockName("VfUtilityService.prompt"),
      call: vi.fn().mockName("VfUtilityService.call"),
      freeze: vi.fn().mockName("VfUtilityService.freeze"),
      unfreeze: vi.fn().mockName("VfUtilityService.unfreeze"),
      scrollToTop: vi.fn().mockName("VfUtilityService.scrollToTop")
    } as unknown as MockedObject<VfUtilityService>;
    state = {} as VfBuilderState;
    context = new VfFormContext(appUtility, state);
    formData = {};
  });

  it('initializes field, section, and step signals from the document', () => {
    const document: DocumentDefinition = {
      name: 'Stepper Form',
      sections: [{
        id: 'section_flat',
        columns: [{
          id: 'column_flat',
          fields: [{ id: 'field_flat', fieldname: 'full_name', fieldtype: 'Data', label: 'Full Name' }]
        }]
      }],
      steps: [{
        id: 'step_1',
        title: 'Details',
        sections: [{
          id: 'section_step',
          columns: [{
            id: 'column_step',
            fields: [{ id: 'field_step', fieldname: 'age', fieldtype: 'Int', label: 'Age' }]
          }]
        }]
      }],
      actions: {
        submit: { label: 'Send', visible: true }
      }
    };

    context.initialize(document, formData, { role: 'admin' });

    expect(context.getFieldSignal('full_name', 'label')()).toBe('Full Name');
    expect(context.getFieldSignal('age', 'label')()).toBe('Age');
    expect(context.getSectionSignal('section_step', 'id')()).toBe('section_step');
    expect(context.getStepSignal('step_1', 'title')()).toBe('Details');
    expect(context.actionsConfig()?.submit?.label).toBe('Send');
    expect(context.metadata).toEqual({ role: 'admin' });
  });

  it('updates a nested table column through set_df_property', () => {
    const document: DocumentDefinition = {
      name: 'Table Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [{
            id: 'field_1',
            fieldname: 'items',
            fieldtype: 'Table',
            label: 'Items',
            table_fields: [
              { id: 'col_1', fieldname: 'attachment_col', fieldtype: 'Attach', label: 'Attachment' }
            ]
          }]
        }]
      }]
    };

    context.initialize(document, formData);
    context.set_df_property('items', 'hidden', true, 'attachment_col');

    const table = context.getFieldSignal('items', 'table_fields')();
    expect(table?.[0].hidden).toBe(true);
  });

  it('treats reqd as an alias of mandatory in set_df_property', () => {
    const document: DocumentDefinition = {
      name: 'Required Alias Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'restored_at', fieldtype: 'Datetime', label: 'Restored At', mandatory: false }
          ]
        }]
      }]
    };

    context.initialize(document, formData);
    context.set_df_property('restored_at', 'reqd', true);

    expect(context.getFieldSignal('restored_at', 'mandatory')()).toBe(true);
  });

  it('updates multiple fields at once through set_df_property', () => {
    const document: DocumentDefinition = {
      name: 'Bulk Field Update Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'reviewer_notes', fieldtype: 'Text', label: 'Reviewer Notes', read_only: false },
            { id: 'field_2', fieldname: 'finance_notes', fieldtype: 'Text', label: 'Finance Notes', read_only: false },
            { id: 'field_3', fieldname: 'approve_step', fieldtype: 'Button', label: 'Approve Step', read_only: false }
          ]
        }]
      }]
    };

    context.initialize(document, formData);
    context.set_df_property(['reviewer_notes', 'finance_notes', 'approve_step'], 'read_only', true);

    expect(context.getFieldSignal('reviewer_notes', 'read_only')()).toBe(true);
    expect(context.getFieldSignal('finance_notes', 'read_only')()).toBe(true);
    expect(context.getFieldSignal('approve_step', 'read_only')()).toBe(true);
  });

  it('updates multiple header buttons at once through set_button_property', () => {
    const document: DocumentDefinition = {
      name: 'Bulk Button Update Form',
      sections: [],
      actions: {
        submit: { label: 'Submit', visible: true, disable_on_readonly: false },
        approve: { label: 'Approve', visible: true, disable_on_readonly: false }
      }
    };

    context.initialize(document, formData);
    context.set_button_property(['submit', 'approve'], 'visible', false);
    context.set_button_property(['submit', 'approve'], 'disable_on_readonly', true);

    expect(context.actionsConfig()?.submit?.visible).toBe(false);
    expect(context.actionsConfig()?.approve?.visible).toBe(false);
    expect(context.actionsConfig()?.submit?.disable_on_readonly).toBe(true);
    expect(context.actionsConfig()?.approve?.disable_on_readonly).toBe(true);
  });

  it('exposes a validate API that can be delegated by the renderer', () => {
    const validateSpy = vi.fn().mockName('validateSpy').mockReturnValue(true);
    const validateBaseSpy = vi.fn().mockName('validateBaseSpy').mockReturnValue(true);
    const validateStepSpy = vi.fn().mockName('validateStepSpy').mockReturnValue(true);

    context.set_validation_handlers(validateSpy, validateBaseSpy, validateStepSpy);

    expect(context.validate()).toBe(true);
    expect(validateSpy).toHaveBeenCalledTimes(1);

    context.begin_validation_hook();
    expect(context.validate()).toBe(true);
    expect(validateBaseSpy).toHaveBeenCalledTimes(1);
    context.end_validation_hook();

    expect(context.validate_step()).toBe(true);
    expect(validateStepSpy).toHaveBeenCalledTimes(1);
  });

  it('skips hidden steps when moving to the next step', () => {
    const document: DocumentDefinition = {
      name: 'Stepper Form',
      is_stepper: true,
      sections: [],
      steps: [
        { id: 'step_1', title: 'One', sections: [] },
        { id: 'step_2', title: 'Two', sections: [] },
        { id: 'step_3', title: 'Three', sections: [] }
      ]
    };

    context.initialize(document, formData);
    context.set_step_hidden('step_2', true);

    context.next_step();

    expect(context.currentStepIndex()).toBe(2);
    expect(appUtility.scrollToTop).toHaveBeenCalled();
  });

  it('does not move to the next step when before_step_change returns false', () => {
    const document: DocumentDefinition = {
      name: 'Stepper Form',
      is_stepper: true,
      sections: [],
      steps: [
        { id: 'step_1', title: 'One', sections: [] },
        { id: 'step_2', title: 'Two', sections: [] }
      ]
    };

    context.initialize(document, formData);
    context.on('before_step_change', () => false);

    context.next_step();

    expect(context.currentStepIndex()).toBe(0);
    expect(appUtility.scrollToTop).not.toHaveBeenCalled();
  });

  it('sets multiple values and triggers change handlers for each field', () => {
    const changeSpy = vi.fn().mockName('changeSpy');
    context.initialize({ name: 'Value Form', sections: [] }, formData);
    context.on('first_name', changeSpy);
    context.on('age', changeSpy);

    context.set_value({ first_name: 'Alice', age: 30 });

    expect(formData['first_name']).toBe('Alice');
    expect(formData['age']).toBe(30);
    expect(changeSpy).toHaveBeenCalledTimes(2);
    expect(context.valueUpdateSignal()).toBe(3);
  });

  it('resets flat form fields to defaults and triggers refresh', () => {
    const refreshSpy = vi.fn().mockName('refreshSpy');
    const fieldSpy = vi.fn().mockName('fieldSpy');
    const document: DocumentDefinition = {
      name: 'Reset Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'full_name', fieldtype: 'Data', label: 'Full Name', default: 'Jane' },
            { id: 'field_2', fieldname: 'is_active', fieldtype: 'Check', label: 'Is Active', default: true },
            { id: 'field_3', fieldname: 'items', fieldtype: 'Table', label: 'Items', default: [{ item: 'A' }] }
          ]
        }]
      }]
    };

    context.initialize(document, formData);
    context.on('refresh', refreshSpy);
    context.on('full_name', fieldSpy);
    context.on('is_active', fieldSpy);
    context.on('items', fieldSpy);

    context.set_intro('Temporary', 'red');
    context.add_custom_button('Approve', () => undefined);
    context.set_readonly(true);
    context.reset();

    expect(formData['full_name']).toBe('Jane');
    expect(formData['is_active']).toBe(1);
    expect(formData['items']).toEqual([{ item: 'A' }]);
    expect(context.dynamicIntro()).toBeNull();
    expect(context.customButtons()).toEqual([]);
    expect(context.isReadOnly()).toBe(false);
    expect(refreshSpy).toHaveBeenCalled();
    expect(fieldSpy).toHaveBeenCalledTimes(3);
  });

  it('executes client scripts that register refresh hooks', () => {
    const document: DocumentDefinition = {
      name: 'Script Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'status', fieldtype: 'Data', label: 'Status' }
          ]
        }]
      }]
    };

    context.initialize(document, formData);
    context.execute(`
      frm.on('refresh', (_val, frm) => {
        frm.set_intro('Loaded from script', 'orange');
        frm.set_value('status', 'Ready');
      });
    `, 'refresh');

    context.trigger('refresh');

    expect(context.dynamicIntro()).toEqual({ message: 'Loaded from script', color: 'orange' });
    expect(formData['status']).toBe('Ready');
  });

  it('executes field change scripts and mutates field state through frm', () => {
    const document: DocumentDefinition = {
      name: 'Script Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'status', fieldtype: 'Data', label: 'Status' },
            { id: 'field_2', fieldname: 'remarks', fieldtype: 'Text', label: 'Remarks', hidden: false }
          ]
        }]
      }]
    };

    context.initialize(document, formData);
    context.execute(`
      frm.on('status', (val, frm) => {
        if (val === 'Approved') {
          frm.set_df_property('remarks', 'hidden', true);
        }
      });
    `, 'status');

    context.set_value('status', 'Approved');

    expect(context.getFieldSignal('remarks', 'hidden')()).toBe(true);
  });

  it('exposes runtime metadata to scripts during refresh and field events', () => {
    const document: DocumentDefinition = {
      name: 'Metadata Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'quality_score', fieldtype: 'Int', label: 'Quality Score' },
            { id: 'field_2', fieldname: 'remarks', fieldtype: 'Text', label: 'Remarks' }
          ]
        }]
      }]
    };

    context.initialize(document, formData, {
      currentUser: { role: 'Manager', name: 'Alice' },
      inspectionMode: 'strict'
    });
    context.execute(`
      frm.on('refresh', (_val, frm) => {
        frm.set_value('remarks', frm.metadata?.currentUser?.name || 'Unknown');
      });

      frm.on('quality_score', (val, frm) => {
        if (frm.metadata?.inspectionMode === 'strict' && val < 90) {
          frm.set_df_property('remarks', 'hidden', true);
        }
      });
    `, 'refresh');

    context.trigger('refresh');
    context.set_value('quality_score', 85);

    expect(formData['remarks']).toBe('Alice');
    expect(context.getFieldSignal('remarks', 'hidden')()).toBe(true);
  });

  it('updates link filters through frm.set_filter and bumps the refresh signal', () => {
    const document: DocumentDefinition = {
      name: 'Link Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [{
            id: 'field_1',
            fieldname: 'item',
            fieldtype: 'Link',
            label: 'Item',
            link_config: {
              data_source: '/api/items/search',
              mapping: { id: 'id', title: 'name' },
              filters: { category: 'Voucher' }
            }
          }]
        }]
      }]
    };

    context.initialize(document, formData);
    const before = context.getLinkRefreshSignal('item')();

    context.set_filter('item', { category: 'Voucher', brand: 'MTN' });

    expect(context.getFieldSignal('item', 'link_config')()?.filters).toEqual({
      category: 'Voucher',
      brand: 'MTN'
    });
    expect(context.getLinkRefreshSignal('item')()).toBe(before + 1);
  });

  it('returns prompt values so button scripts can await user input before continuing', async () => {
    appUtility.prompt.mockResolvedValue({ reason: 'Insufficient documents' });

    const values = await context.prompt([
      { id: 'field_1', fieldname: 'reason', fieldtype: 'Data', label: 'Reason' }
    ], undefined, 'Provide Reason');

    expect(appUtility.prompt).toHaveBeenCalled();
    expect(values).toEqual({ reason: 'Insufficient documents' });
  });

  it('checks whether a field or table child column exists', () => {
    const document: DocumentDefinition = {
      name: 'Exists Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [
            { id: 'field_1', fieldname: 'comment', fieldtype: 'Text', label: 'Comment' },
            {
              id: 'field_2',
              fieldname: 'items',
              fieldtype: 'Table',
              label: 'Items',
              table_fields: [
                { id: 'col_1', fieldname: 'reason', fieldtype: 'Data', label: 'Reason' }
              ]
            }
          ]
        }]
      }]
    };

    context.initialize(document, formData);

    expect(context.has_field('comment')).toBe(true);
    expect(context.has_field('missing_comment')).toBe(false);
    expect(context.has_field('items', 'reason')).toBe(true);
    expect(context.has_field('items', 'missing_reason')).toBe(false);
    expect(context.has_field('comment', 'reason')).toBe(false);
    expect(context.has_field(['comment', 'items'])).toBe(true);
    expect(context.has_field(['comment', 'missing_comment'])).toBe(false);
    expect(context.has_field(['comment', 'missing_comment'], { mode: 'any' })).toBe(true);
    expect(context.has_field([{ field: 'items', child: 'reason' }, 'comment'])).toBe(true);
    expect(context.has_field([{ field: 'items', child: 'missing_reason' }, 'missing_comment'], { mode: 'any' })).toBe(false);
  });

  it('gives new table rows their column defaults, with Today filled in, unless the row sets them', () => {
    const document: DocumentDefinition = {
      name: 'Order',
      sections: [{ id: 's', columns: [{ id: 'c', fields: [{
        id: 'lines', fieldname: 'lines', fieldtype: 'Table', label: 'Lines',
        table_fields: [
          { id: 'q', fieldname: 'qty', fieldtype: 'Int', label: 'Qty', default: 1 },
          { id: 'd', fieldname: 'due', fieldtype: 'Date', label: 'Due', default: 'Today' },
          { id: 'n', fieldname: 'note', fieldtype: 'Data', label: 'Note' }
        ]
      }] }] }]
    };
    context.initialize(document, formData);
    context.add_row('lines');
    context.add_row('lines', { qty: 5 });
    const [first, second] = formData['lines'];
    expect(first.qty).toBe(1);
    expect(first.due).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect('note' in first).toBe(false);
    expect(second.qty).toBe(5);
  });
});
