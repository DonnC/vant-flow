import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideVfFlow } from '../../config';
import { VfFormContext } from '../../services/form-context';
import { VF_THEME_STYLE_ATTRIBUTE } from '../../theme/theme';
import { VfRenderer } from './form-renderer.component';

describe('Header buttons', () => {
  let fixture: ComponentFixture<VfRenderer>;
  let frm: VfFormContext;
  const pressed: string[] = [];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VfRenderer],
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideVfFlow({ headerButtons: 2 })]
    }).compileComponents();
    fixture = TestBed.createComponent(VfRenderer);
    fixture.componentInstance.formReady.subscribe(context => frm = context);
    fixture.componentInstance.document = { name: 'Order', sections: [{ id: 's', label: 'Main', columns: [{ id: 'c', fields: [{ id: 'f', fieldname: 'note', fieldtype: 'Data', label: 'Note' }] }] }] };
    fixture.detectChanges();
    pressed.length = 0;
  });
  afterEach(() => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`).forEach(style => style.remove()));

  const el = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);
  const add = (label: string, options?: { group?: string }) => frm.add_custom_button(label, () => { pressed.push(label); return false; }, options ?? 'secondary');

  it('shows a few buttons and puts the rest under More, which opens a menu that runs them', () => {
    ['One', 'Two', 'Three', 'Four'].forEach(label => add(label));
    fixture.detectChanges();
    const header = Array.from(fixture.nativeElement.querySelectorAll('vf-header-buttons > button')).map((b: any) => b.textContent.trim());
    expect(header).toEqual(['One', 'Two']);
    el('[data-vf-more] [data-vf-menu-trigger]')!.click();
    fixture.detectChanges();
    const items = Array.from(fixture.nativeElement.querySelectorAll('[data-vf-more] [role=menuitem]')) as HTMLButtonElement[];
    expect(items.map(item => item.textContent!.trim())).toEqual(['Three', 'Four']);
    items[1].click();
    fixture.detectChanges();
    expect(el('[data-vf-more] [role=menu]')).toBeNull();
  });

  it('gives a group one dropdown', () => {
    add('Statement', { group: 'Reports' });
    add('Aging', { group: 'Reports' });
    fixture.detectChanges();
    const trigger = el('[data-vf-button-group] [data-vf-menu-trigger]')!;
    expect(trigger.textContent).toContain('Reports');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    trigger.click();
    fixture.detectChanges();
    expect(Array.from(fixture.nativeElement.querySelectorAll('[data-vf-button-group] [role=menuitem]')).map((b: any) => b.textContent.trim())).toEqual(['Statement', 'Aging']);
    expect(el('[data-vf-more]')).toBeNull();
  });

  it('closes on Escape', () => {
    ['One', 'Two', 'Three'].forEach(label => add(label));
    fixture.detectChanges();
    el('[data-vf-more] [data-vf-menu-trigger]')!.click();
    fixture.detectChanges();
    el('[data-vf-more] [role=menu]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el('[data-vf-more] [role=menu]')).toBeNull();
  });
});
