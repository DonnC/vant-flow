import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { VfBuilder } from './builder-container.component';
import { VfRenderer } from '../form-renderer/form-renderer.component';

describe('VfBuilder', () => {
  let component: VfBuilder;
  let fixture: ComponentFixture<VfBuilder>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VfBuilder, HttpClientTestingModule]
    }).compileComponents();

    fixture = TestBed.createComponent(VfBuilder);
    component = fixture.componentInstance;
    component.initialSchema = {
      name: 'Preview Form',
      sections: [{
        id: 'section_1',
        columns: [{
          id: 'column_1',
          fields: [{
            id: 'field_1',
            fieldname: 'status',
            fieldtype: 'Data',
            label: 'Status'
          }]
        }]
      }]
    };
  });

  it('keeps branding logo-only and palette rows limited to names and icons', () => {
    fixture.detectChanges();
    const branding: HTMLElement = fixture.nativeElement.querySelector('header [role="img"]');
    expect(branding.getAttribute('aria-label')).toBe('Vant Flow');
    expect(branding.textContent?.trim()).toBe('');
    expect(branding.querySelector('svg')).not.toBeNull();
    const palette: HTMLElement = fixture.nativeElement.querySelector('vf-palette');
    expect(palette.textContent).toContain('Data');
    expect(palette.textContent).not.toContain('Single line text input');
    expect(palette.textContent).not.toContain('Dropdown list of options');
  });

  it('forwards preview metadata to the renderer only in preview mode', () => {
    component.previewMetadata = { currentUser: { role: 'Manager' } };
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.directive(VfRenderer))).toBeNull();

    component.setMode('preview');
    fixture.detectChanges();

    const renderer = fixture.debugElement.query(By.directive(VfRenderer)).componentInstance as VfRenderer;
    expect(renderer.metadata).toEqual({ currentUser: { role: 'Manager' } });
  });

  it('keeps preview metadata out of the document schema', () => {
    fixture.detectChanges();
    const originalDocument = component.state.document();

    component.previewDraft.read('{"currentUser":{"name":"Alice"}}');

    expect(component.previewDraft.value).toEqual({ currentUser: { name: 'Alice' } });
    expect(component.state.document()).toEqual(originalDocument);
    expect(component.state.document().metadata).toBeUndefined();
  });

  it('keeps the last valid preview metadata when JSON becomes invalid', () => {
    fixture.detectChanges();

    component.previewDraft.read('{"currentUser":{"role":"Manager"}}');
    expect(component.previewDraft.value).toEqual({ currentUser: { role: 'Manager' } });

    component.previewDraft.read('{bad json');

    expect(component.previewDraft.error).toContain('Invalid JSON');
    expect(component.previewDraft.value).toEqual({ currentUser: { role: 'Manager' } });
  });
  it('starts with the preview metadata editor collapsed and expands on click', () => {
    fixture.detectChanges();

    component.setMode('preview');
    fixture.detectChanges();

    const toggleButton = fixture.debugElement.query(By.css('button[aria-controls="preview-metadata-panel"]'));
    expect(toggleButton).not.toBeNull();
    expect(toggleButton.attributes['aria-expanded']).toBe('false');
    expect(fixture.debugElement.query(By.css('#preview-metadata-panel'))).toBeNull();

    toggleButton.nativeElement.click();
    fixture.detectChanges();

    expect(toggleButton.attributes['aria-expanded']).toBe('true');
    expect(fixture.debugElement.query(By.css('#preview-metadata-panel'))).not.toBeNull();
  });

  it('shows the script tab by default when form settings are selected', () => {
    fixture.detectChanges();

    component.state.selectFormSettings();
    fixture.detectChanges();

    const tabs = fixture.debugElement.queryAll(By.css('aside button'));
    expect(tabs.some((tab) => tab.nativeElement.textContent.includes('Script'))).toBe(true);
  });

  it('hides the script tab when showScriptEditor is false', () => {
    component.showScriptEditor = false;
    fixture.detectChanges();

    component.state.selectFormSettings();
    fixture.detectChanges();

    const tabs = fixture.debugElement.queryAll(By.css('aside button'));
    expect(tabs.some((tab) => tab.nativeElement.textContent.includes('Script'))).toBe(false);
  });

  it('uses a detached client script for preview rendering when enabled', () => {
    component.useDetachedClientScript = true;
    component.detachedClientScript = 'frm.msgprint("Detached");';
    fixture.detectChanges();

    component.setMode('preview');
    fixture.detectChanges();

    const renderer = fixture.debugElement.query(By.directive(VfRenderer)).componentInstance as VfRenderer;
    expect(renderer.clientScript).toBe('frm.msgprint("Detached");');
  });

  it('reloads the builder document when initialSchema changes after mount', () => {
    fixture.detectChanges();

    component.initialSchema = {
      name: 'Updated Form',
      sections: [{
        id: 'section_2',
        columns: [{
          id: 'column_2',
          fields: [{
            id: 'field_2',
            fieldname: 'reference',
            fieldtype: 'Data',
            label: 'Reference',
          }],
        }],
      }],
    };

    component.ngOnChanges({
      initialSchema: {
        previousValue: null,
        currentValue: component.initialSchema,
        firstChange: false,
        isFirstChange: () => false,
      },
    });

    expect(component.state.document().name).toBe('Updated Form');
    expect(component.state.document().sections[0]?.columns[0]?.fields[0]?.label).toBe('Reference');
  });

  it('keeps newer edits and the selection when the host echoes back an older form it was given', () => {
    fixture.detectChanges();
    component.state.selectedFieldId.set('field_1');
    component.state.updateField('field_1', { fieldtype: 'Link' });
    fixture.detectChanges();
    const older = structuredClone(component.state.document());
    component.state.updateField('field_1', { options: 'Customer' });
    fixture.detectChanges();

    component.ngOnChanges({
      initialSchema: { previousValue: null, currentValue: older, firstChange: false, isFirstChange: () => false },
    });

    expect(component.state.selectedFieldId()).toBe('field_1');
    expect(component.state.document().sections[0]?.columns[0]?.fields[0]?.options).toBe('Customer');
  });

  it('does not clear the current property selection when the parent echoes back the same schema', () => {
    fixture.detectChanges();

    component.state.selectFormSettings();
    const echoedSchema = component.state.document();

    component.ngOnChanges({
      initialSchema: {
        previousValue: component.initialSchema,
        currentValue: echoedSchema,
        firstChange: false,
        isFirstChange: () => false,
      },
    });

    expect(component.state.showFormSettings()).toBe(true);
  });

  it('shows each field by its fieldname, keeping the internal id for hover', () => {
    component.initialSchema = { name: 'Ids', sections: [{ id: 's', columns: [{ id: 'c', fields: [
      { id: 'id_1_abcde', fieldname: 'date_field', fieldtype: 'Date', label: 'Date Field' }
    ] }] }] };
    fixture.detectChanges();
    const chip: HTMLElement = fixture.nativeElement.querySelector('vf-canvas-column [data-vf-fieldname]');
    expect(chip.textContent?.trim()).toBe('date_field');
    expect(chip.title).toBe('id: id_1_abcde');
  });

  describe('adding fields without dragging', () => {
    const fieldnames = () => component.state.document().sections[0].columns[0].fields.map(field => field.fieldtype);
    const paletteItem = (type: string): HTMLElement => fixture.nativeElement.querySelector(`[data-vf-palette-item="${type}"]`);

    it('adds a clicked palette field below the selected field and selects it', () => {
      fixture.detectChanges();
      component.state.addField('section_1', 'column_1', 'Check', 1);
      component.state.selectField('field_1');

      paletteItem('Date').click();

      expect(fieldnames()).toEqual(['Data', 'Date', 'Check']);
      expect(component.state.selectedField()?.fieldtype).toBe('Date');
    });

    it('adds at the end of the form when nothing is selected, also from the keyboard', () => {
      fixture.detectChanges();
      component.state.selectedFieldId.set(null);

      paletteItem('Int').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      expect(fieldnames()).toEqual(['Data', 'Int']);
    });

    it('ignores the click a browser fires right after a drag', () => {
      fixture.detectChanges();
      const palette = fixture.debugElement.query(By.css('vf-palette')).componentInstance as {
        dragEndedAt: number;
      };
      palette.dragEndedAt = Date.now();

      paletteItem('Date').click();

      expect(fieldnames()).toEqual(['Data']);
    });
  });

  describe('customize mode', () => {
    beforeEach(() => {
      component.customize = { owner: 'hr', label: 'HR', fieldnamePrefix: 'custom_hr_', title: 'Order' };
      component.customization = {
        owner: 'hr',
        fields: [{ field: { id: 'custom_hr_branch', fieldname: 'custom_hr_branch', fieldtype: 'Data', label: 'Branch' }, placement: { after: 'status' } }]
      };
    });

    it('shows the customize banner, badges and locks, and hides form-level tools', () => {
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;

      expect(host.querySelector('[data-vf-customize-banner]')?.textContent).toContain('Order');
      expect(host.querySelector('[data-vf-customize-banner] .vf-custom-badge')?.textContent?.trim()).toBe('HR');
      expect(host.querySelectorAll('vf-canvas-column [data-vf-locked]').length).toBe(1);
      expect(host.querySelector('vf-canvas-column .vf-custom-badge')?.textContent?.trim()).toBe('HR');
      expect(host.textContent).not.toContain('Form Settings');
      expect(host.textContent).not.toContain('Import');
    });

    it('emits the customization on change, not the schema', () => {
      const schemas: unknown[] = [];
      const customizations: any[] = [];
      component.schemaChange.subscribe(value => schemas.push(value));
      component.customizationChange.subscribe(value => customizations.push(value));
      fixture.detectChanges();
      fixture.detectChanges();
      expect(customizations.length).toBe(0);

      const added = component.state.addField('section_1', 'column_1', 'Check');
      fixture.detectChanges();

      expect(schemas.length).toBe(0);
      expect(customizations.length).toBe(1);
      expect(customizations[0].fields.map((entry: any) => entry.field.fieldname)).toEqual(['custom_hr_branch', added.fieldname]);
      expect(added.fieldname.startsWith('custom_hr_')).toBe(true);
    });

    it('emits exit from the banner', () => {
      let exited = false;
      component.exitCustomize.subscribe(() => (exited = true));
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('[data-vf-exit-customize] button') ?? fixture.nativeElement.querySelector('[data-vf-exit-customize]')).click();

      expect(exited).toBe(true);
    });
  });
});

@Component({
  standalone: true,
  imports: [VfBuilder],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<vf-builder [initialSchema]="schema"><button vfBuilderActions data-host-save>Save</button></vf-builder>`
})
class HostWithActions {
  schema = { name: 'Host Form', sections: [] };
}

describe('VfBuilder host actions', () => {
  it('places elements marked vfBuilderActions in the builder header', async () => {
    await TestBed.configureTestingModule({ imports: [HostWithActions, HttpClientTestingModule] }).compileComponents();
    const fixture = TestBed.createComponent(HostWithActions);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('header [data-vf-builder-actions] [data-host-save]')).not.toBeNull();
  });
});
