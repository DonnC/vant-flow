import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DocumentDefinition, DocumentField } from '../../models/document.model';
import { VfFlowConfig, provideVfFlow } from '../../config';
import { VfFormContext } from '../../services/form-context';
import { VF_THEME_STYLE_ATTRIBUTE } from '../../theme/theme';
import { tablePaginationDefaults } from '../../table-pagination';
import { matchingRows } from '../../table-search';
import { VfRenderer } from './form-renderer.component';

describe('Table pagination', () => {
  afterEach(() => vi.dynamicImportSettled()); // a row's dialog loads on first use

  let fixture: ComponentFixture<VfRenderer>;
  let form: VfRenderer;
  let frm: VfFormContext;
  let edited: number[];

  const tableField = (extra: Partial<DocumentField> = {}): DocumentField => ({
    id: 'f-lines', fieldname: 'lines', fieldtype: 'Table', label: 'Lines',
    table_fields: [
      { id: 'c-item', fieldname: 'item', fieldtype: 'Data', label: 'Item', in_list_view: true },
      { id: 'c-code', fieldname: 'code', fieldtype: 'Data', label: 'Code', mandatory: true }
    ],
    ...extra
  } as DocumentField);

  const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ item: `Item ${i + 1}`, code: `C${i + 1}` }));

  async function render(field: DocumentField, data: Record<string, any>, config?: VfFlowConfig, beside?: DocumentField) {
    await TestBed.configureTestingModule({
      imports: [VfRenderer],
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideVfFlow(config)]
    }).compileComponents();
    fixture = TestBed.createComponent(VfRenderer);
    form = fixture.componentInstance;
    form.formReady.subscribe(context => frm = context);
    const schema: DocumentDefinition = { name: 'Order', sections: [{ id: 's', label: 'Main', columns: [{ id: 'c', fields: [field] }, ...(beside ? [{ id: 'c2', fields: [beside] }] : [])] }] };
    form.document = schema;
    form.initialData = data;
    fixture.detectChanges();
    edited = [];
    form.tableGrids.first.edit.subscribe((index: number) => edited.push(index));
  }

  const el = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);
  const rowNumbers = () => Array.from(fixture.nativeElement.querySelectorAll('tbody tr td:first-child') as NodeListOf<HTMLElement>)
    .map(cell => cell.textContent!.trim());
  const press = (selector: string) => { el(`${selector} button`)!.click(); fixture.detectChanges(); };

  afterEach(() => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`).forEach(style => style.remove()));

  it('keeps a read-only table read-only in a form that can be edited', async () => {
    await render(tableField({ read_only: true }), { lines: rows(2) });
    await fixture.whenStable(); fixture.detectChanges();
    const grid = form.tableGrids.first;
    expect(grid.readOnly()).toBe(true);
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('tbody input') as NodeListOf<HTMLInputElement>);
    expect(inputs.length).toBeGreaterThan(0);
    expect(inputs.every(input => input.readOnly || input.disabled)).toBe(true);
  });

  it('follows a form script that makes the table read-only after the form is drawn', async () => {
    await render(tableField(), { lines: rows(2) });
    await fixture.whenStable(); fixture.detectChanges();
    expect(form.tableGrids.first.readOnly()).toBe(false);
    frm.set_df_property('lines', 'read_only', true);
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(form.tableGrids.first.readOnly()).toBe(true);
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('tbody input') as NodeListOf<HTMLInputElement>);
    expect(inputs.every(input => input.readOnly || input.disabled)).toBe(true);
  });

  it('is off by default: every row is drawn and there is no pager', async () => {
    await render(tableField(), { lines: rows(30) });
    expect(rowNumbers().length).toBe(30);
    expect(el('[data-vf-table-pager]')).toBeNull();
  });

  it('draws one page at a time with the page, the page count and the total', async () => {
    await render(tableField({ pagination: true, page_size: 10 }), { lines: rows(25) });
    expect(rowNumbers()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(el('[data-vf-page-label]')!.textContent!.trim()).toBe('1 / 3');
    expect(el('[data-vf-page-total]')!.textContent!.trim()).toBe('Total 25');
    expect((el('[data-vf-page-prev] button') as HTMLButtonElement).disabled).toBe(true);
    expect(el('[data-vf-page-prev] button')!.getAttribute('title')).toBe('Previous page');

    press('[data-vf-page-next]');
    press('[data-vf-page-next]');
    expect(rowNumbers()).toEqual(['21', '22', '23', '24', '25']);
    expect(el('[data-vf-page-label]')!.textContent!.trim()).toBe('3 / 3');
    expect((el('[data-vf-page-next] button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('edits and removes rows by their place in the whole table', async () => {
    await render(tableField({ pagination: true, page_size: 10 }), { lines: rows(25) });
    press('[data-vf-page-next]');
    const firstRowOfPage = fixture.nativeElement.querySelectorAll('tbody tr')[0] as HTMLElement;
    const buttons = firstRowOfPage.querySelectorAll('td:last-child button');
    (buttons[0] as HTMLButtonElement).click();
    expect(edited).toEqual([10]);

    (buttons[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(frm.get_value('lines').length).toBe(24);
    expect(frm.get_value('lines')[10].item).toBe('Item 12');
  });

  it('shows the page with a new row after adding one', async () => {
    await render(tableField({ pagination: true, page_size: 10 }), { lines: rows(20) });
    (el('button[title="Add row"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el('[data-vf-page-label]')!.textContent!.trim()).toBe('3 / 3');
    expect(rowNumbers()).toEqual(['21']);
  });

  it('hides the pager when every row fits on one page', async () => {
    await render(tableField({ pagination: true, page_size: 10 }), { lines: rows(10) });
    expect(rowNumbers().length).toBe(10);
    expect(el('[data-vf-table-pager]')).toBeNull();
  });

  it('follows the host default unless the field turns it off', async () => {
    await render(tableField(), { lines: rows(60) }, { tablePagination: true });
    expect(rowNumbers().length).toBe(10);
    expect(el('[data-vf-page-label]')!.textContent!.trim()).toBe('1 / 6');
    TestBed.resetTestingModule();

    await render(tableField({ pagination: false }), { lines: rows(60) }, { tablePagination: true });
    expect(rowNumbers().length).toBe(60);
  });

  it('opens the page of the first invalid row when a save fails', async () => {
    const lines = rows(25);
    lines[17].code = '';
    await render(tableField({ pagination: true, page_size: 10 }), { lines });
    expect(form.validateForm()).toBe(false);
    fixture.detectChanges();
    expect(el('[data-vf-page-label]')!.textContent!.trim()).toBe('2 / 3');
  });

  it('reads the host setting', () => {
    expect(tablePaginationDefaults(undefined)).toEqual({ enabled: false, pageSize: 10 });
    expect(tablePaginationDefaults(true)).toEqual({ enabled: true, pageSize: 10 });
    expect(tablePaginationDefaults({ pageSize: 50 })).toEqual({ enabled: true, pageSize: 50 });
    expect(tablePaginationDefaults({ pageSize: 0 })).toEqual({ enabled: true, pageSize: 10 });
  });

  it('spans the whole section when the section has columns', async () => {
    const note: DocumentField = { id: 'n', fieldname: 'note', label: 'Note', fieldtype: 'Data' };
    await render(tableField(), { lines: rows(3) }, undefined, note);
    const grid = el('vf-table-grid')!;
    expect(grid.closest('.vf-form-column')).toBeNull();
    expect(grid.closest('.vf-wide-table')).not.toBeNull();
    expect(el('.vf-form-column [data-vf-field="note"]')).not.toBeNull();
  });

  describe('search', () => {
    const type = (text: string) => {
      const input = el('[data-vf-table-search] input') as HTMLInputElement;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const total = () => el('[data-vf-page-total]')!.textContent!.trim();

    it('is offered only when the host or field turns it on', async () => {
      await render(tableField({ pagination: true }), { lines: rows(25) });
      expect(el('[data-vf-table-search]')).toBeNull();
      TestBed.resetTestingModule();

      await render(tableField({ pagination: true }), { lines: rows(25) }, { tableSearch: true });
      expect(el('[data-vf-table-search]')).not.toBeNull();
      TestBed.resetTestingModule();

      await render(tableField({ pagination: true }), { lines: rows(5) }, { tableSearch: true });
      expect(el('[data-vf-table-search]')).toBeNull(); // one page: no search
    });

    it('sits above the rows, beside the label', async () => {
      await render(tableField({ pagination: true }), { lines: rows(25) }, { tableSearch: true });
      const follows = el('[data-vf-table-search]')!.compareDocumentPosition(el('table')!) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(follows).toBeTruthy();
    });

    it('keeps rows holding every word, with their own row numbers', async () => {
      await render(tableField({ pagination: true }), { lines: rows(25) }, { tableSearch: true });
      type('item 2');
      expect(rowNumbers()).toEqual(['2', '12', '20', '21', '22', '23', '24', '25']);
      expect(total()).toBe('8 of 25');
      expect(el('[data-vf-page-label]')!.textContent!.trim()).toBe('1 / 1');

      type('c21 ITEM'); // words in any column and any order, any case
      expect(rowNumbers()).toEqual(['21']);
      (el('tbody tr:first-child td:last-child vf-icon-button button') as HTMLButtonElement).click();
      expect(edited).toEqual([20]);
    });

    it('says when nothing matches and clears with Escape', async () => {
      await render(tableField({ pagination: true }), { lines: rows(25) }, { tableSearch: true });
      type('nothing like this');
      expect(el('[data-vf-search-empty]')).not.toBeNull();
      el('[data-vf-table-search] input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(total()).toBe('Total 25');
      expect((el('[data-vf-table-search] input') as HTMLInputElement).value).toBe('');
      expect(el('[data-vf-search-clear]')).toBeNull();
    });

    it('clears when a row is added, to show the new row', async () => {
      await render(tableField({ pagination: true }), { lines: rows(25) }, { tableSearch: true });
      type('item 3');
      el('button[title="Add row"]')!.click();
      fixture.detectChanges();
      expect(total()).toBe('Total 26');
      expect(rowNumbers()).toContain('26');
    });

    it('reads what cells show and skips hidden columns and secrets', () => {
      const columns = [
        { id: 'a', fieldname: 'status', fieldtype: 'Select', label: 'Status', options: 'open | Ouvert\ndone | Terminé' },
        { id: 'b', fieldname: 'note', fieldtype: 'Data', label: 'Note', hidden: true },
        { id: 'c', fieldname: 'pin', fieldtype: 'Password', label: 'PIN' }
      ] as any[];
      const lines = [{ status: 'open', note: 'secret note', pin: '4321' }, { status: 'done', note: '', pin: '' }];
      expect(matchingRows(lines, columns, 'ouvert')).toEqual([0]);
      expect(matchingRows(lines, columns, 'termine')).toEqual([1]);
      expect(matchingRows(lines, columns, 'secret')).toEqual([]);
      expect(matchingRows(lines, columns, '4321')).toEqual([]);
      expect(matchingRows(lines, columns, '  ')).toEqual([0, 1]);
    });
  });
});

