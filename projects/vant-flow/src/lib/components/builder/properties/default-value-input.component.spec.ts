import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VfDefaultValueInput } from './default-value-input.component';

describe('Default value input', () => {
  let fixture: ComponentFixture<VfDefaultValueInput>;
  let emitted: any[];

  const render = async (fieldtype: string, value?: any) => {
    await TestBed.configureTestingModule({ imports: [VfDefaultValueInput] }).compileComponents();
    fixture = TestBed.createComponent(VfDefaultValueInput);
    fixture.componentInstance.fieldtype = fieldtype;
    fixture.componentInstance.value = value;
    emitted = [];
    fixture.componentInstance.valueChange.subscribe(v => emitted.push(v));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const select = () => fixture.nativeElement.querySelector('[data-vf-default-mode]') as HTMLSelectElement;
  const options = () => Array.from(select().options).map(option => option.textContent!.trim());
  const pick = (value: string) => { select().value = value; select().dispatchEvent(new Event('change')); fixture.detectChanges(); };

  it('offers each date and time type its relative defaults and a fixed value', async () => {
    await render('Date');
    expect(options()).toEqual(['No default', 'Today', 'A fixed date']);
    TestBed.resetTestingModule();
    await render('Datetime');
    expect(options()).toEqual(['No default', 'Now', 'Today, midnight', 'A fixed date and time']);
    TestBed.resetTestingModule();
    await render('Time');
    expect(options()).toEqual(['No default', 'Now', 'A fixed time']);
  });

  it('stores the word, a fixed value from a picker, or nothing', async () => {
    await render('Date');
    pick('Today');
    expect(emitted).toEqual(['Today']);
    pick('fixed');
    const picker = fixture.nativeElement.querySelector('[data-vf-default-fixed]') as HTMLInputElement;
    expect(picker.type).toBe('date');
    pick('');
    expect(emitted[emitted.length - 1]).toBeUndefined();
  });

  it('shows a saved fixed date in its picker, and other types type their default', async () => {
    await render('Date', '2027-03-01');
    expect(select().value).toBe('fixed');
    TestBed.resetTestingModule();
    await render('Data', 'Pending');
    expect(fixture.nativeElement.querySelector('select')).toBeNull();
    expect(fixture.nativeElement.querySelector('input').getAttribute('aria-label')).toBe('Default value');
  });
});
