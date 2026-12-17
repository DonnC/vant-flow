import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { VF_PAGE_BLOCK, VF_PAGE_BLOCK_TYPES, VfPageData, VfPageDataRequest, VfPageDefinition } from '../../models/page.model';
import { VfPage } from './page.component';

@Component({ selector: 'app-chart', template: 'Chart of {{ host.value() }}', changeDetection: ChangeDetectionStrategy.OnPush })
class ChartBlock { readonly host = inject(VF_PAGE_BLOCK); }

const page = (extra: Partial<VfPageDefinition> = {}): VfPageDefinition => ({
  name: 'home', title: 'Tasks', blocks: [
    { id: '1', fieldname: 'open', type: 'Number', label: 'My open tasks', settings: { target: '/tasks' } },
    { id: '2', fieldname: 'late', type: 'List', label: 'Overdue', depends_on: 'doc.open > 0' },
    { id: '3', fieldname: 'rate', type: 'Html', options: '<b>No rate</b>' },
    { id: '4', fieldname: 'go', type: 'Links', settings: { links: [{ label: 'Task portal', target: '/portal' }] } },
  ], ...extra
});

describe('VfPage', () => {
  const answers = (open: unknown = 7): Record<string, VfPageData> => ({
    open: { value: open }, late: { value: [{ label: 'Fix printer', target: '/tasks/1' }] }
  });

  async function show(definition = page(), dataSource = vi.fn(async (_: VfPageDataRequest) => answers())) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(),
      { provide: VF_PAGE_BLOCK_TYPES, useValue: [{ type: 'Chart', label: 'Chart', component: ChartBlock, loads: true }] }] });
    const fixture = TestBed.createComponent(VfPage);
    fixture.componentRef.setInput('page', definition);
    fixture.componentRef.setInput('dataSource', dataSource);
    await fixture.whenStable(); await fixture.whenStable();
    return { fixture, dataSource, text: () => fixture.nativeElement.textContent as string, frm: fixture.componentInstance.ctx };
  }

  it('asks once for every block that needs data and shows the rest from the page', async () => {
    const { dataSource, text } = await show();
    expect(dataSource).toHaveBeenCalledTimes(1);
    expect(dataSource.mock.calls[0][0].blocks.map(block => block.fieldname)).toEqual(['open', 'late']);
    for (const shown of ['Tasks', 'My open tasks', '7', 'Fix printer', 'No rate', 'Task portal']) expect(text()).toContain(shown);
  });

  it('shows a shortcut with its count only when it has a text for one', async () => {
    const shortcut = (fieldname: string, settings: object) => ({ id: fieldname, fieldname, type: 'Shortcut', label: fieldname, settings });
    const { fixture } = await show(page({ blocks: [shortcut('late', { count: '{} late', target: '/late' }), shortcut('add', { target: '/new' }),
      shortcut('mine', { count: 'open' })] }),
      vi.fn(async (): Promise<Record<string, VfPageData>> => ({ late: { value: 1200 }, add: { value: 4 }, mine: { value: { value: 0, target: '/mine' } } })));
    const tiles = [...fixture.nativeElement.querySelectorAll('vf-shortcut-block a')] as HTMLAnchorElement[];
    expect(tiles.map(tile => tile.textContent!.replace(/\s+/g, ' ').trim())).toEqual([`late ${(1200).toLocaleString()} late`, 'add', 'mine 0 open']);
    expect(tiles.map(tile => tile.getAttribute('href'))).toEqual(['/late', '/new', '/mine']);
  });

  it('shows text in a style, and leaves room', async () => {
    const { fixture } = await show(page({ blocks: [
      { id: '1', fieldname: 'a', type: 'Text', options: 'My work', settings: { style: 'subheading' } }, { id: '2', fieldname: 'b', type: 'Text', options: 'Plain' },
      { id: '3', fieldname: 'c', type: 'Spacer', settings: { size: 'large' } }] }));
    expect(fixture.nativeElement.querySelector('h3').textContent).toBe('My work');
    expect(fixture.nativeElement.querySelector('p').textContent).toBe('Plain');
    expect(fixture.nativeElement.querySelector('vf-spacer-block').style.height).toBe('4rem');
  });

  it('hides a block by the values of others', async () => {
    const { text } = await show(page(), vi.fn(async () => answers(0)));
    expect(text()).not.toContain('Overdue');
  });

  it('runs a form script: values, properties, buttons, events and one block again', async () => {
    const { fixture, text, dataSource, frm } = await show(page({ client_script: `
      frm.on('open', value => frm.set_value('rate', '<i>' + value + ' open</i>'));
      frm.on('refresh', () => { frm.set_df_property('go', 'hidden', 1); frm.add_custom_button('New task', () => {}); frm.set_intro('Month end'); });` }));
    expect(fixture.nativeElement.querySelector('i').textContent).toBe('7 open');
    expect(text()).not.toContain('Task portal');
    expect(text()).toContain('New task'); expect(text()).toContain('Month end');
    frm.refresh_link('late'); await fixture.whenStable();
    expect(dataSource).toHaveBeenCalledTimes(2);
    expect(dataSource.mock.calls[1][0].blocks.map(block => block.fieldname)).toEqual(['late']);
  });

  it('keeps what a script set when the data arrives later', async () => {
    let answer!: (value: Record<string, VfPageData>) => void;
    const { fixture, frm, text } = await show(page(), vi.fn(() => new Promise<Record<string, VfPageData>>(resolve => { answer = resolve; })));
    frm.set_value('open', { value: 99, note: 'from a script' });
    answer(answers()); await fixture.whenStable();
    expect(text()).toContain('99'); expect(text()).toContain('from a script');
  });

  it('says why a block has no data without taking the others down', async () => {
    const { text } = await show(page(), vi.fn(async () => ({ ...answers(), late: { error: 'You may not see tasks.' } })));
    expect(text()).toContain('You may not see tasks.'); expect(text()).toContain('7');
    TestBed.resetTestingModule();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await show(page(), vi.fn(async () => { throw new Error('down'); }))).text()).toContain('Could not load.');
  });

  it('tells the host what was pressed, with a real address', async () => {
    const { fixture } = await show();
    const opened: string[] = [];
    fixture.componentInstance.open.subscribe(({ target, event }) => { event.preventDefault(); opened.push(target); });
    fixture.nativeElement.querySelectorAll('a').forEach((link: HTMLAnchorElement) => link.click());
    expect(opened).toEqual(['/tasks', '/tasks/1', '/portal']);
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/tasks');
  });

  it('shows blocks of the host, and names one it does not know', async () => {
    const { text } = await show(page({ blocks: [{ id: 'c', fieldname: 'trend', type: 'Chart' }, { id: 'x', fieldname: 'x', type: 'Nope' }] }),
      vi.fn(async () => ({ trend: { value: 'sales' } })));
    expect(text()).toContain('Chart of sales'); expect(text()).toContain('Unknown block type Nope');
  });

  it('a list can come with the address of all its rows', async () => {
    const { fixture, frm } = await show(page({ blocks: [{ id: '1', fieldname: 'next', type: 'List', label: 'Next' }] }));
    frm.set_value('next', { rows: [{ label: 'One' }], target: '/tasks' }); await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('One');
    expect(fixture.nativeElement.querySelector('.vf-page-more').getAttribute('href')).toBe('/tasks');
  });

  it('a block colour waits for something to count', async () => {
    const { fixture, frm } = await show(page({ blocks: [{ id: '1', fieldname: 'late', type: 'Number', settings: { tone: 'danger' } }] }));
    const red = () => !!fixture.nativeElement.querySelector('.text-vf-danger-600');
    frm.set_value('late', 0); await fixture.whenStable(); expect(red()).toBe(false);
    frm.set_value('late', 2); await fixture.whenStable(); expect(red()).toBe(true);
  });

  describe('live data', () => {
    const hide = (hidden: boolean) => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    const names = (call: [VfPageDataRequest]) => call[0].blocks.map(block => block.fieldname);
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

    it('a burst of changes loads the affected blocks once, and later ones after a pause', async () => {
      const { fixture, dataSource } = await show();
      for (let i = 0; i < 20; i++) fixture.componentInstance.changed(block => block.fieldname === 'open');
      await vi.advanceTimersByTimeAsync(1100);
      expect(dataSource).toHaveBeenCalledTimes(2); expect(names(dataSource.mock.calls[1])).toEqual(['open']);
      fixture.componentInstance.changed(() => true);
      await vi.advanceTimersByTimeAsync(2000);
      expect(dataSource).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(5000);
      expect(dataSource).toHaveBeenCalledTimes(3); expect(names(dataSource.mock.calls[2])).toEqual(['open', 'late']);
    });

    it('waits while the tab is hidden', async () => {
      const { fixture, dataSource } = await show();
      hide(true);
      fixture.componentInstance.changed(() => true);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(dataSource).toHaveBeenCalledTimes(1);
      hide(false);
      await vi.advanceTimersByTimeAsync(1100);
      expect(dataSource).toHaveBeenCalledTimes(2);
    });

    it('loads a block again on its own clock, and tells scripts that fill one', async () => {
      const { dataSource, frm } = await show(page({ blocks: [
        { id: '1', fieldname: 'open', type: 'Number', settings: { refresh_every: 30 } }, { id: '2', fieldname: 'rate', type: 'Html', settings: { refresh_every: '60' } }] }));
      const asked = vi.fn();
      frm.on('rate_refresh', asked);
      await vi.advanceTimersByTimeAsync(61_000);
      expect(dataSource).toHaveBeenCalledTimes(3); expect(asked).toHaveBeenCalledTimes(1);
    });

    it('keeps what is on screen when a refresh fails', async () => {
      const { fixture, dataSource, text } = await show();
      vi.spyOn(console, 'error').mockImplementation(() => {});
      dataSource.mockRejectedValueOnce(new Error('down'));
      fixture.componentInstance.refresh(); await fixture.whenStable();
      expect(text()).toContain('7'); expect(text()).not.toContain('Could not load');
    });

    it('stops when the page closes', async () => {
      const { fixture, dataSource } = await show(page({ blocks: [{ id: '1', fieldname: 'open', type: 'Number', settings: { refresh_every: 30 } }] }));
      fixture.componentInstance.changed(() => true); fixture.destroy();
      await vi.advanceTimersByTimeAsync(120_000);
      expect(dataSource).toHaveBeenCalledTimes(1);
    });
  });
});
