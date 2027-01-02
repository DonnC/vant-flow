import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DocumentField } from '../models/document.model';
import { VfField } from './form-field.component';

describe('Currency, Percent and Duration fields', () => {
  let fixture: ComponentFixture<VfField>;
  let field: VfField;
  let changes: unknown[];

  function render(definition: Partial<DocumentField>, value: unknown, readOnly = false) {
    TestBed.configureTestingModule({ imports: [VfField, HttpClientTestingModule] });
    fixture = TestBed.createComponent(VfField);
    field = fixture.componentInstance;
    field.field = { id: 'f', fieldname: 'amount', label: 'Amount', fieldtype: 'Data', ...definition } as DocumentField;
    field.value = value;
    field.readOnly = readOnly;
    changes = [];
    field.valueChange.subscribe((next: unknown) => changes.push(next));
    fixture.detectChanges();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
  const input = () => fixture.nativeElement.querySelector('input') as HTMLInputElement;

  it('shows a Currency amount with its code, and formatted when read-only', () => {
    render({ fieldtype: 'Currency', options: 'USD' }, 1234.5);
    expect(text()).toContain('USD');
    expect(input().type).toBe('number');
    expect(input().step).toBe('0.01');
    TestBed.resetTestingModule();
    render({ fieldtype: 'Currency', options: 'USD' }, 1234.5, true);
    expect(text()).toContain('1,234.50');
  });

  it('shows a Percent with a % sign', () => {
    render({ fieldtype: 'Percent', precision: 1 }, 12.5, true);
    expect(text()).toContain('12.5%');
  });

  it('reads a typed Duration as seconds and shows it back short', async () => {
    render({ fieldtype: 'Duration' }, 5400);
    await fixture.whenStable();
    expect(input().value).toBe('1h 30m');
    input().value = '1d 2h';
    input().dispatchEvent(new Event('input'));
    input().dispatchEvent(new Event('change'));
    expect(changes).toEqual([93600]);
  });

  it('keeps unreadable Duration text for fixing instead of saving it', () => {
    render({ fieldtype: 'Duration' }, 60);
    input().value = 'soon';
    input().dispatchEvent(new Event('input'));
    input().dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(changes).toEqual([]);
    expect(input().getAttribute('aria-invalid')).toBe('true');
  });

  it('hides its label when asked, keeping it for screen readers', () => {
    render({ fieldtype: 'Data', label: 'Files', hide_label: true }, '');
    expect(fixture.nativeElement.querySelector('.vf-label')).toBeNull();
    expect(input().getAttribute('aria-label')).toBe('Files');
  });
});
