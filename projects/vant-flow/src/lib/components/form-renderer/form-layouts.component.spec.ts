import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DocumentDefinition } from '../../models/document.model';
import { provideVfFlow } from '../../config';
import { VF_THEME_STYLE_ATTRIBUTE } from '../../theme/theme';
import { VfRenderer } from './form-renderer.component';

describe('Form layout combinations', () => {
  let fixture: ComponentFixture<VfRenderer>;
  const schema = (stepper: boolean, navigation: boolean): DocumentDefinition => {
    const sections = ['one', 'two', 'three', 'four'].map(id => ({ id, label: id, columns: [{ id: 'column-' + id, fields: [{ id: 'field-' + id, fieldname: id, fieldtype: 'Data' as const, label: id, mandatory: true, default: 'Value ' + id }] }] }));
    return { name: 'Layouts', is_stepper: stepper, show_section_navigator: navigation, sections: stepper ? [] : sections, steps: stepper ? [{ id: 'first', title: 'First', sections: sections.slice(0, 2) }, { id: 'last', title: 'Last', sections: sections.slice(2) }] : undefined };
  };
  afterEach(() => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`).forEach(style => style.remove()));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VfRenderer], providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideVfFlow()] }).compileComponents();
    fixture = TestBed.createComponent(VfRenderer);
  });
  for (const stepper of [false, true])
    for (const navigation of [false, true]) {
    it(`renders ${stepper ? 'guided steps' : 'continuous sections'} with navigation ${navigation ? 'on' : 'off'}`, () => {
        fixture.componentInstance.document = schema(stepper, navigation);
        fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.section-anchor').length).toBe(stepper ? 2 : 4);
      expect(!!fixture.nativeElement.querySelector('vf-section-navigation')).toBe(navigation);
      expect(!!fixture.nativeElement.querySelector('.vf-step-track')).toBe(stepper);
      expect(!!fixture.nativeElement.querySelector('.vf-step-footer')).toBe(stepper);
    });
  }
  it('gives tabbed forms their own calls and events, with tab ids', () => {
    const form = fixture.componentInstance;
    form.document = { ...schema(true, false), is_tabbed: true };
    fixture.detectChanges();
    const frm = form.ctx;
    const ids = form.document.steps!.map(step => step.id);
    const heard: Array<{ from: string; to: string }> = [];
    frm.on('after_tab_change', (move: { from: string; to: string }) => heard.push(move));
    expect(frm.is_tabbed()).toBe(true);
    expect(frm.current_tab()).toBe(ids[0]);
    frm.go_to_tab(ids[1]);
    expect(frm.current_tab()).toBe(ids[1]);
    expect(heard).toEqual([expect.objectContaining({ from: ids[0], to: ids[1] })]);
    frm.on('before_tab_change', () => false);
    frm.go_to_tab(0);
    expect(frm.current_tab()).toBe(ids[1]);
  });

  it('keeps the tab calls to tabbed forms', () => {
    const form = fixture.componentInstance;
    form.document = schema(true, false);
    fixture.detectChanges();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    form.ctx.go_to_tab(1);
    expect(form.ctx.currentStepIndex()).toBe(0);
    expect(form.ctx.current_tab()).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('shows tabs that open in any order, with one Submit and no Back or Continue, and opens the tab of an invalid field', () => {
    const form = fixture.componentInstance;
    form.document = { ...schema(true, false), is_tabbed: true };
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    expect(tabs.map(tab => tab.textContent!.trim())).toEqual(['First', 'Last']);
    expect(root.querySelector('.vf-step-track')).toBeNull();
    expect(root.querySelector('.vf-step-footer')).toBeNull();
    tabs[1].click();
    fixture.detectChanges();
    expect(form.ctx.currentStepIndex()).toBe(1);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    form.onFieldChange('one', '');
    form.onAction('submit');
    expect(form.ctx.currentStepIndex()).toBe(0);
  });

  it('validates progression, retains edits on Back and returns to earlier invalid data on final submission', async () => {
    const form = fixture.componentInstance;
    form.document = schema(true, true);
    fixture.detectChanges();
    form.onFieldChange('one', '');
    form.nextStepWithValidation();
    expect(form.ctx.currentStepIndex()).toBe(0);
    form.onFieldChange('one', 'Edited');
    form.nextStepWithValidation();
    fixture.detectChanges();
    expect(form.ctx.currentStepIndex()).toBe(1);
    expect(form.visibleSections.map(section => section.id)).toEqual(['three', 'four']);
    form.ctx.prev_step();
    fixture.detectChanges();
    expect(form.formData['one']).toBe('Edited');
    form.onFieldChange('one', '');
    form.ctx.go_to_step(1);
    fixture.detectChanges();
    const submit = vi.spyOn(form.formAction, 'emit').mockReturnValue(undefined);
    form.onAction('submit');
    fixture.detectChanges();
    expect(submit).not.toHaveBeenCalled();
    expect(form.ctx.currentStepIndex()).toBe(0);
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    expect(fixture.nativeElement.querySelector('[data-vf-field="one"]').contains(document.activeElement)).toBe(true);
  });
  it('keeps multiple renderer instances isolated and honours reduced motion when following anchors', () => {
    fixture.componentInstance.document = schema(false, true);
    fixture.detectChanges();
    const second = TestBed.createComponent(VfRenderer);
    second.componentInstance.document = schema(false, true);
    second.detectChanges();
    const firstSection: HTMLElement = fixture.nativeElement.querySelector('.section-anchor');
    const otherSection: HTMLElement = second.nativeElement.querySelector('.section-anchor');
    expect(firstSection.id).not.toBe(otherSection.id);
    const firstScroll = vi.spyOn(firstSection, 'scrollIntoView').mockReturnValue(undefined);
    const otherScroll = vi.spyOn(otherSection, 'scrollIntoView').mockReturnValue(undefined);
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    second.componentInstance.scrollToSection('one');
    expect(firstScroll).not.toHaveBeenCalled();
    expect(otherScroll).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
    second.destroy();
  });
  it('omits hidden steps from progress and can submit at the last visible step', () => {
    const form = fixture.componentInstance;
    form.document = schema(true, true);
    fixture.detectChanges();
    form.ctx.set_step_hidden('last', true);
    fixture.detectChanges();
    expect(form.visibleSteps.length).toBe(1);
    expect(form.isLastStep).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.vf-step').length).toBe(1);
    const submit = vi.spyOn(form.formAction, 'emit').mockReturnValue(undefined);
    form.onAction('submit');
    expect(submit).toHaveBeenCalled();
  });
});
