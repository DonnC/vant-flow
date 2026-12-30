import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { VF_PAGE_BLOCK_TYPES, VfPageDataRequest, VfPageDefinition } from '../../models/page.model';
import { VfPageBuilder } from './page-builder.component';

const start: VfPageDefinition = { name: 'home', title: 'Tasks', client_script: '', blocks: [
  { id: '1', fieldname: 'open', type: 'Number', label: 'Open', settings: { document: 'Task', kept: 'as is' } },
  { id: '2', fieldname: 'late', type: 'Number', label: 'Late' },
  { id: '3', fieldname: 'note', type: 'Html', options: '<b>Hi</b>' } ] };

describe('VfPageBuilder', () => {
  async function build(allowCode = false, bindBack = true) {
    const dataSource = vi.fn(async ({ blocks }: VfPageDataRequest) => Object.fromEntries(blocks.map(block => [block.fieldname, { value: 7 }])));
    TestBed.configureTestingModule({ providers: [provideHttpClient(), { provide: VF_PAGE_BLOCK_TYPES, useValue: [
      { type: 'Number', settings: [{ id: 'document', fieldname: 'document', fieldtype: 'Data', label: 'Document' }] }] }] });
    const fixture = TestBed.createComponent(VfPageBuilder);
    fixture.componentRef.setInput('page', start);
    fixture.componentRef.setInput('dataSource', dataSource);
    fixture.componentRef.setInput('allowCode', allowCode);
    const changes: VfPageDefinition[] = [];
    fixture.componentInstance.pageChange.subscribe(page => { changes.push(page); if (bindBack) fixture.componentRef.setInput('page', page); });
    const settle = async () => { await fixture.whenStable(); await fixture.whenStable(); };
    await settle();
    const root: HTMLElement = fixture.nativeElement;
    const press = async (name: string) => {
      const button = [...root.querySelectorAll('button')].find(item => (item.getAttribute('aria-label') ?? item.textContent)!.trim().startsWith(name));
      expect(button, name).toBeTruthy();
      button!.click(); await settle();
    };
    const fill = async (values: Record<string, unknown>) => {
      const form = (fixture.componentInstance as any).settings();
      Object.entries(values).forEach(([name, value]) => form.ctx.set_value(name, value));
      await settle();
    };
    return { fixture, root, changes, press, fill, dataSource, settle, last: () => changes.at(-1)! };
  }

  it('moves by keyboard and removes without loading the blocks again', async () => {
    const { root, press, last, dataSource, settle } = await build();
    root.querySelector('[data-block="open"] .vf-editing-cover')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settle();
    expect(last().blocks.map(block => block.fieldname)).toEqual(['late', 'open', 'note']);
    await press('Remove Late');
    expect(last().blocks.map(block => block.fieldname)).toEqual(['open', 'note']);
    expect(root.textContent).toContain('7');
    expect(dataSource).toHaveBeenCalledTimes(1);
  });

  it('adds a block set up in a form, with a name of its own', async () => {
    const { press, fill, changes, last, root } = await build();
    await press('Add block'); expect(root.textContent).not.toContain('HTML');
    await press('Number'); expect(changes).toEqual([]);
    await fill({ label: 'Open', document: 'Project' });
    root.querySelector<HTMLInputElement>('.vf-width input[value=half]')!.click();
    await press('Apply');
    expect(last().blocks[3]).toMatchObject({ fieldname: 'open_2', type: 'Number', label: 'Open', width: 'half', settings: { document: 'Project' } });
    expect(root.querySelector('[role=dialog]')).toBeNull();
  });

  it('sets a block up, keeping settings the form does not show, and cancels', async () => {
    const { press, fill, last, changes } = await build();
    await press('Set up Open'); await fill({ label: 'Nope' }); await press('Cancel');
    expect(changes).toEqual([]);
    await press('Set up Open'); await fill({ label: 'My open tasks' }); await press('Apply');
    expect(last().blocks[0]).toMatchObject({ fieldname: 'open', label: 'My open tasks', settings: { document: 'Task', kept: 'as is' } });
    expect(start.blocks[0].label).toBe('Open');
  });

  it('offers one more after like blocks, and one more row in a list of links', async () => {
    const { press, fill, last, root, fixture } = await build();
    const offers = () => [...root.querySelectorAll('.vf-more')].map(item => item.textContent!.trim());
    expect(offers()).toEqual(['+ Add number']);
    await press('+ Add number'); await fill({ label: 'New' }); await press('Apply');
    expect(last().blocks.map(block => block.fieldname)).toEqual(['open', 'late', 'new', 'note']);

    await press('Add block'); await press('Links'); await press('Apply');
    expect(offers()).toEqual(['+ Add number', '+ Add link']);
    await press('+ Add link');
    expect((fixture.componentInstance as any).settings().formData.links).toEqual([expect.objectContaining({})]);
  });

  it('offers HTML, conditions and scripts only to people trusted with code', async () => {
    const plain = await build();
    await plain.press('Set up HTML'); expect(plain.root.querySelector('[role=dialog]')).toBeNull();
    await plain.press('Page settings'); expect(plain.root.textContent).not.toContain('Client script');
    TestBed.resetTestingModule();
    const trusted = await build(true);
    await trusted.press('Set up HTML'); expect(trusted.root.textContent).toContain('Show when'); await trusted.press('Cancel');
    await trusted.press('Page settings'); await trusted.fill({ title: 'Work', client_script: "frm.set_intro('hi')" }); await trusted.press('Apply');
    expect(trusted.last()).toMatchObject({ title: 'Work', client_script: "frm.set_intro('hi')" });
    expect(trusted.root.textContent).toContain('hi');
  });

  it('offers only the block types a host names, and can leave page settings to the host', async () => {
    const { fixture, root, press, settle } = await build();
    fixture.componentRef.setInput('offer', ['Text', 'Spacer']);
    fixture.componentRef.setInput('pageSettings', false);
    await settle();
    await press('Add block');
    const offered = [...root.querySelectorAll('ul button')].map(item => item.textContent!.trim());
    expect(offered).toEqual(['Text', 'Spacer']);
    expect([...root.querySelectorAll('button')].some(item => item.textContent!.trim() === 'Page settings')).toBe(false);
  });

  it('lists presets and blocks in a palette, and adds a preset as it is where it is pressed', async () => {
    const { fixture, root, settle, last } = await build();
    fixture.componentRef.setInput('palette', true);
    fixture.componentRef.setInput('presets', [{ label: 'Customer', group: 'Fields', block: { type: 'Number', width: 'half', settings: { document: 'Customer' } } }]);
    await settle();
    expect([...root.querySelectorAll('.vf-palette-heading')].map(item => item.textContent!.trim())).toEqual(['Fields', 'Blocks']);
    expect(root.textContent).not.toContain('Add block');
    [...root.querySelectorAll<HTMLButtonElement>('.vf-palette-item')].find(item => item.textContent!.trim() === 'Customer')!.click();
    await settle();
    const added = last().blocks.at(-1)!;
    expect(added).toMatchObject({ type: 'Number', width: 'half', fieldname: 'customer', settings: { document: 'Customer' } });
    const search = root.querySelector<HTMLInputElement>('.vf-palette-search')!;
    search.value = 'zzz'; search.dispatchEvent(new Event('input')); await settle();
    expect(root.textContent).toContain('Nothing matches.');
  });
});
