import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VfSectionNavigation } from './section-navigation.component';

describe('VfSectionNavigation', () => {
  let fixture: ComponentFixture<VfSectionNavigation>;
  let component: VfSectionNavigation;
  let width = 1000;
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VfSectionNavigation] }).compileComponents();
    fixture = TestBed.createComponent(VfSectionNavigation);
    component = fixture.componentInstance;
    component.sections = ['General', 'Inspection', 'Sign-off', 'Attachments'].map((label, i) => ({ id: String(i), label }));
    component.activeId = '0';
    fixture.detectChanges();
    width = 1000;
    vi.spyOn(fixture.nativeElement.querySelector('nav'), 'clientWidth', 'get').mockImplementation(() => width);
    fixture.nativeElement.querySelectorAll('.measure span').forEach((span: HTMLElement) => {
      vi.spyOn(span, 'getBoundingClientRect').mockReturnValue({ width: 160 } as DOMRect);
    });
  });
  it('shows anchors when they fit, overflows by measured width, and uses disclosure in narrow containers', () => {
    component.measure();
    fixture.detectChanges();
    expect(component.visibleCount()).toBe(4);
    width = 700;
    component.measure();
    fixture.detectChanges();
    expect(component.visibleCount()).toBe(2);
    expect(component.compact()).toBe(false);
    width = 390;
    component.measure();
    fixture.detectChanges();
    expect(component.visibleCount()).toBe(0);
    expect(component.compact()).toBe(true);
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.section-links a').length).toBe(4);
  });
  it('closes a section disclosure when its group changes but keeps it open during ordinary active-section updates', () => {
    component.ngOnChanges();
    component.open.set(true);
    component.sections = [...component.sections];
    component.activeId = '1';
    component.ngOnChanges();
    expect(component.open()).toBe(true);
    component.sections = [{ id: 'next-step', label: 'Next step section' }];
    component.ngOnChanges();
    expect(component.open()).toBe(false);
  });
  it('emits the chosen section, closes disclosure and returns focus on Escape', () => {
    width = 390;
    component.measure();
    component.open.set(true);
    fixture.detectChanges();
    const navigate = vi.spyOn(component.navigate, 'emit').mockReturnValue(undefined);
    fixture.nativeElement.querySelectorAll('.section-links a')[2].click();
    expect(navigate).toHaveBeenCalledWith('2');
    expect(component.open()).toBe(false);
    component.open.set(true);
    fixture.detectChanges();
    const focus = vi.spyOn(component.trigger!.nativeElement, 'focus').mockReturnValue(undefined);
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    component.escape(event);
    expect(event.defaultPrevented).toBe(true);
    expect(focus).toHaveBeenCalled();
    expect(component.open()).toBe(false);
  });
});
