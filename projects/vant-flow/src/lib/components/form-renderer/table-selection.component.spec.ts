import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DocumentDefinition, DocumentField } from '../../models/document.model';
import { provideVfFlow } from '../../config';
import { VfFormContext } from '../../services/form-context';
import { VF_THEME_STYLE_ATTRIBUTE } from '../../theme/theme';
import { VfRenderer } from './form-renderer.component';

describe('Ticking table rows', () => {
  let fixture: ComponentFixture<VfRenderer>;
  let frm: VfFormContext;

  const table = (extra: Partial<DocumentField> = {}): DocumentField => ({
    id: 'f-lines', fieldname: 'lines', fieldtype: 'Table', label: 'Lines',
    table_fields: [{ id: 'c-item', fieldname: 'item', fieldtype: 'Data', label: 'Item', in_list_view: true }],
    ...extra
  } as DocumentField);

  async function render(field: DocumentField, readOnly = false) {
    await TestBed.configureTestingModule({
      imports: [VfRenderer],
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideVfFlow()]
    }).compileComponents();
    fixture = TestBed.createComponent(VfRenderer);
    const form = fixture.componentInstance;
    form.formReady.subscribe(context => frm = context);
    const schema: DocumentDefinition = { name: 'Order', sections: [{ id: 's', label: 'Main', columns: [{ id: 'c', fields: [field] }] }] };
    form.document = schema;
    form.initialData = { lines: [{ item: 'A' }, { item: 'B' }, { item: 'C' }] };
    form.readonly = readOnly;
    fixture.detectChanges();
  }

  const boxes = (): HTMLInputElement[] => Array.from(fixture.nativeElement.querySelectorAll('[data-vf-tick-row]'));
  const tick = (index: number) => { boxes()[index].click(); fixture.detectChanges(); };
  const el = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);

  afterEach(() => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`).forEach(style => style.remove()));

  it('lets scripts read the ticked rows, in table order, and tells them when it changes', async () => {
    await render(table());
    const heard: unknown[] = [];
    frm.on('lines_select', (_value: unknown, _frm: unknown) => heard.push(_value));
    tick(2);
    tick(0);
    expect(frm.get_selected('lines').map(row => row.item)).toEqual(['A', 'C']);
    expect(Object.keys(frm.get_selected())).toEqual(['lines']);
    expect(heard.length).toBe(2);
  });

  it('removes the ticked rows with one button', async () => {
    await render(table());
    tick(0);
    tick(1);
    expect(el('[data-vf-remove-ticked]')!.textContent).toContain('Remove 2 rows');
    const bulk: unknown[] = [];
    frm.on('lines_remove_rows', (value: { rows: unknown[] }) => bulk.push(value.rows.length));
    el('[data-vf-remove-ticked]')!.click();
    fixture.detectChanges();
    expect(bulk).toEqual([2]);
    expect(frm.get_value('lines').map((row: { item: string }) => row.item)).toEqual(['C']);
    expect(frm.get_selected('lines')).toEqual([]);
  });

  it('keeps the ticks on the same rows when another row is removed', async () => {
    await render(table());
    tick(2);
    frm.remove_row('lines', 0);
    fixture.detectChanges();
    expect(frm.get_selected('lines').map(row => row.item)).toEqual(['C']);
  });

  it('ticks every row shown from the header, and lets scripts tick by index', async () => {
    await render(table());
    (el('[data-vf-tick-all]') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(frm.get_selected('lines').length).toBe(3);
    frm.set_selected('lines', [1]);
    fixture.detectChanges();
    expect(boxes().map(box => box.checked)).toEqual([false, true, false]);
  });

  it('is off when turned off, and offered on a read-only table only when asked for', async () => {
    await render(table({ selectable: false }));
    expect(boxes().length).toBe(0);
    TestBed.resetTestingModule();
    await render(table(), true);
    expect(boxes().length).toBe(0);
    TestBed.resetTestingModule();
    await render(table({ selectable: true }), true);
    expect(boxes().length).toBe(3);
    tick(1);
    expect(el('[data-vf-remove-ticked]')).toBeNull();
  });
});
