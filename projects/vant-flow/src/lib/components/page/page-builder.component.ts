import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { DocumentDefinition, VfLinkDataSource } from '../../models/document.model';
import { VfBlockWidth, VfPageBlock, VfPageBlockPreset, VfPageBlockType, VfPageDataSource, VfPageDefinition } from '../../models/page.model';
import { moveItem, toFieldname, uniqueName } from '../../utils/document-tree';
import { VfScriptEditorSupportOptions } from '../../utils/script-editor-support';
import { VfRenderer } from '../form-renderer/form-renderer.component';
import { VfIconButton } from '../shared/icon-button.component';
import { BLOCK_WIDTHS, blockSettings, blockSettingsForm, pageSettingsForm, withBlockSettings, withPageSettings } from './block-settings';
import { provideBlockTypes, VF_BLOCK_TYPES } from './page-blocks';
import { VfPageBlockView } from './page-block.component';
import { VfPage } from './page.component';
import { VfResizablePanel } from '../../ui/resizable-panel.directive';

interface Panel { form: DocumentDefinition; values: Record<string, unknown>; width?: VfBlockWidth; apply(values: Record<string, unknown>): void; }

interface PaletteItem { key: string; label: string; description?: string; type?: VfPageBlockType; preset?: VfPageBlockPreset }

/**
 * Edits a page in place: drag blocks, add and remove them, and set each up in a form. The blocks show their real data.
 * Every change is emitted as a whole page; the host keeps or drops it, and puts its own buttons in the header.
 */
@Component({
  selector: 'vf-page-builder',
  imports: [CdkDrag, CdkDragPlaceholder, CdkDropList, VfIconButton, VfPage, VfPageBlockView, VfRenderer, VfResizablePanel],
  providers: [provideBlockTypes()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page-grid.css', './page-builder.component.css'],
  host: { '(keydown.escape)': 'onEscape($event)' },
  template: `
    <div [class.vf-palette-layout]="palette()">
    @if (palette()) {
      <aside class="vf-palette" aria-label="Blocks to add">
        <input type="search" class="vf-palette-search" placeholder="Find a block or field" aria-label="Find a block or field"
          [value]="find()" (input)="find.set($any($event.target).value)">
        <div cdkDropList [id]="paletteId" [cdkDropListConnectedTo]="[canvasId]" cdkDropListSortingDisabled [cdkDropListEnterPredicate]="never">
          @for (group of paletteGroups(); track group.label) {
            <h3 class="vf-palette-heading">{{ group.label }}</h3>
            @for (item of group.items; track item.key) {
              <button type="button" cdkDrag [cdkDragData]="item" class="vf-palette-item" [title]="item.description ?? ('Drag onto the page, or press to add ' + item.label)"
                (click)="addFromPalette(item)">{{ item.label }}</button>
            }
          } @empty { <p class="vf-palette-heading">Nothing matches.</p> }
        </div>
      </aside>
    }
    <div class="min-w-0 flex-1">
    <div class="mb-4 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Edit page">
      @if (!palette()) {
      <div class="relative">
        <button #add type="button" class="vf-btn vf-btn--primary" aria-haspopup="true" [attr.aria-expanded]="adding()" (click)="adding.set(!adding())">Add block</button>
        @if (adding()) {
          <div class="fixed inset-0 z-10" (click)="adding.set(false)"></div>
          <ul class="absolute left-0 top-full z-20 mt-1 w-48 rounded-lg border border-vf-neutral-200 bg-vf-surface py-1 shadow-lg">
            @for (type of offered(); track type.type) {
              <li><button type="button" class="vf-add w-full px-3 py-1.5 text-left text-sm text-vf-neutral-700" (click)="addBlock(type)">{{ type.label ?? type.type }}</button></li>
            }
          </ul>
        }
      </div>
      }
      @if (pageSettings()) { <button type="button" class="vf-btn" (click)="editPage()">Page settings</button> }
      <span class="ml-auto flex gap-2"><ng-content /></span>
    </div>

    <vf-page [page]="running()" [showTitle]="false" [dataSource]="dataSource()" [metadata]="metadata()" [layout]="canvas" />
    <ng-template #canvas let-page>
      <div class="vf-page-grid" cdkDropList [id]="canvasId" cdkDropListOrientation="mixed" (cdkDropListDropped)="dropped($event)">
        @for (block of draft().blocks; track block.id; let i = $index) {
          <div cdkDrag class="vf-editing group" [attr.data-width]="widthOf(block)" [attr.data-block]="block.fieldname" [attr.data-type]="block.type" [class.vf-selected]="selected() === block.id">
            <div class="vf-editing-content" inert><vf-page-block [page]="page" [source]="block" /></div>
            <button type="button" class="vf-editing-cover" [attr.aria-label]="'Set up ' + nameOf(block) + '. Arrow keys move it.'"
              (click)="editBlock(block)" (keydown)="onKey($event, i)"></button>
            @if (typeOf(block)?.rows; as rows) {
              <button type="button" class="vf-more vf-more-row" (click)="editBlock(block, rows.fieldname)">+ Add {{ rows.label }}</button>
            }
            <vf-icon-button class="vf-editing-remove" title="Remove {{ nameOf(block) }}" tone="danger" (pressed)="remove(block)">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </vf-icon-button>
            <div *cdkDragPlaceholder class="vf-editing-place" [attr.data-width]="widthOf(block)"></div>
          </div>
          @if (another(i); as type) {
            <button type="button" class="vf-more" [attr.data-width]="type.width ?? 'full'" (click)="addBlock(type, i + 1)">+ Add {{ (type.label ?? type.type).toLowerCase() }}</button>
          }
        } @empty { <p class="rounded-xl border-2 border-dashed border-vf-neutral-200 py-12 text-center text-sm text-vf-neutral-400">{{ palette() ? 'Drag a field or block here, or press one on the left.' : 'Add a block to start.' }}</p> }
      </div>
    </ng-template>
    </div>
    </div>

    @if (panel(); as open) {
      <div class="fixed inset-0 z-40 bg-black/20" (click)="close()"></div>
      <aside vfResizablePanel="page-block-settings" class="vf-panel fixed inset-y-0 right-0 z-50 overflow-y-auto bg-vf-surface shadow-2xl" role="dialog" aria-modal="true" [attr.aria-label]="open.form.name">
        <div class="flex items-center justify-between px-5 pt-4">
          <h2 class="text-base font-semibold text-vf-neutral-900">{{ open.form.name }}</h2>
          <vf-icon-button title="Close" size="md" (pressed)="close()"><span class="text-xl leading-none">&times;</span></vf-icon-button>
        </div>
        <vf-renderer class="vf-panel-form" density="compact" [document]="open.form" [initialData]="open.values" [showActions]="false" [showVersion]="false"
          [metadata]="metadata()" [linkDataSource]="linkDataSource()" #settings />
        @if (open.width) {
          <fieldset class="px-6 pb-5">
            <legend class="mb-1.5 text-xs font-medium text-vf-neutral-700">Width</legend>
            <div class="grid grid-cols-3 gap-2">
              @for (choice of widths; track choice.value) {
                <label class="vf-width">
                  <input type="radio" name="vf-block-width" [value]="choice.value" [checked]="width() === choice.value" (change)="width.set(choice.value)">
                  <span class="vf-width-row"><span [style.width.%]="choice.share"></span></span>
                  {{ choice.label }}
                </label>
              }
            </div>
          </fieldset>
        }
        <div class="sticky bottom-0 flex justify-end gap-2 border-t border-vf-neutral-100 bg-vf-surface px-5 py-3">
          <button type="button" class="vf-btn" (click)="close()">Cancel</button>
          <button type="button" class="vf-btn vf-btn--primary" (click)="applyPanel()">Apply</button>
        </div>
      </aside>
    }
  `
})
export class VfPageBuilder {
  readonly page = input.required<VfPageDefinition>();
  readonly dataSource = input<VfPageDataSource>();
  readonly metadata = input<any>();
  /** Options of Link fields in the settings, as on a form. */
  readonly linkDataSource = input<VfLinkDataSource>();
  /** Offer HTML blocks, scripts and conditions. Check it on the server too: this only hides them. */
  readonly allowCode = input(false);
  /** The host's own names for the script editor. */
  readonly scriptSupport = input<VfScriptEditorSupportOptions>();
  /** Only these block types in Add block, by `type`; blocks of other types already on the page still show. */
  readonly offer = input<readonly string[]>();
  /** Show the Page settings button (title and client script). Off when the host keeps those itself. */
  readonly pageSettings = input(true);
  readonly pageChange = output<VfPageDefinition>();
  /** A pane on the left lists the blocks to drag onto the page or press, in place of the Add block menu. */
  readonly palette = input(false);
  /** Ready-made blocks the palette lists first, such as a document's fields. */
  readonly presets = input<readonly VfPageBlockPreset[]>([]);

  private static next = 0;
  protected readonly canvasId = `vf-page-canvas-${VfPageBuilder.next++}`;
  protected readonly paletteId = `${this.canvasId}-palette`;
  protected readonly never = () => false;
  readonly find = signal('');
  /** Presets under their headings, then the block kinds under Blocks, filtered by what is typed. */
  readonly paletteGroups = computed(() => {
    const term = this.find().trim().toLowerCase();
    const matches = (label: string) => !term || label.toLowerCase().includes(term);
    const groups = new Map<string, PaletteItem[]>();
    this.presets().forEach((preset, index) => {
      if (!matches(preset.label)) return;
      const label = preset.group ?? 'Ready-made';
      groups.set(label, [...(groups.get(label) ?? []), { key: `preset-${index}`, label: preset.label, description: preset.description, preset }]);
    });
    const kinds = this.offered().filter(type => matches(type.label ?? type.type))
      .map(type => ({ key: `type-${type.type}`, label: type.label ?? type.type, type }) as PaletteItem);
    if (kinds.length) groups.set('Blocks', kinds);
    return [...groups].map(([label, items]) => ({ label, items }));
  });

  private readonly types = inject(VF_BLOCK_TYPES);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly settings = viewChild<VfRenderer>('settings');
  private emitted?: VfPageDefinition;

  readonly draft = linkedSignal(() => this.page());
  /** What the blocks run on. Moving or removing a block does not load the others again. */
  readonly running = linkedSignal<VfPageDefinition, VfPageDefinition>({
    source: this.page, computation: (page, previous) => previous && page === this.emitted ? previous.value : page
  });
  readonly adding = signal(false);
  readonly panel = signal<Panel | null>(null);
  readonly selected = signal<string | null>(null);
  readonly width = signal<VfBlockWidth>('full');
  protected readonly widths = BLOCK_WIDTHS;
  readonly offered = computed(() => this.types.filter(type => (this.allowCode() || !type.code)
    && (!this.offer() || this.offer()!.includes(type.type))));

  nameOf(block: VfPageBlock): string { return block.label || (block.type === 'Text' && block.options?.slice(0, 40)) || this.typeOf(block)?.label || block.type; }
  widthOf(block: VfPageBlock): VfBlockWidth { return block.width ?? this.typeOf(block)?.width ?? 'full'; }

  /** The kind to offer after the last of several like blocks, so it is clear how to add one more. */
  another(index: number): VfPageBlockType | null {
    const { type } = this.draft().blocks[index];
    const kind = this.offered().find(item => item.type === type);
    return !kind || kind.untitled || kind.rows || kind.code || this.draft().blocks[index + 1]?.type === type ? null : kind;
  }

  /** A block moved on the page, or one dropped from the palette where it was let go. */
  dropped(event: CdkDragDrop<unknown>) {
    if (event.previousContainer === event.container) this.move(event.previousIndex, event.currentIndex);
    else if (event.item.data) this.addFromPalette(event.item.data as PaletteItem, event.currentIndex);
  }

  /** A preset is added as it is and selected; a plain block kind opens its settings first. */
  addFromPalette(item: PaletteItem, at = this.draft().blocks.length) {
    if (item.type) { this.addBlock(item.type, at); return; }
    const preset = item.preset!;
    const taken = new Set(this.draft().blocks.map(block => block.fieldname));
    const block: VfPageBlock = { ...structuredClone(preset.block), id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      fieldname: uniqueName(toFieldname(preset.block.label || preset.label || preset.block.type), taken) };
    this.change({ ...this.draft(), blocks: [...this.draft().blocks.slice(0, at), block, ...this.draft().blocks.slice(at)] }, true);
    this.selected.set(block.id);
  }

  move(from: number, to: number) {
    const blocks = this.draft().blocks;
    if (from === to || to < 0 || to >= blocks.length) return;
    this.change({ ...this.draft(), blocks: moveItem(blocks, from, to) });
  }

  onKey(event: KeyboardEvent, index: number) {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const name = this.draft().blocks[index].fieldname;
    this.move(index, index + step);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-block="${CSS.escape(name)}"] .vf-editing-cover`)?.focus());
  }

  remove(block: VfPageBlock) {
    this.change({ ...this.draft(), blocks: this.draft().blocks.filter(item => item.id !== block.id) });
  }

  addBlock(type: VfPageBlockType, at = this.draft().blocks.length) {
    this.adding.set(false);
    const block: VfPageBlock = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, fieldname: '', type: type.type };
    this.openSettings(block, type, added => {
      const taken = new Set(this.draft().blocks.map(item => item.fieldname));
      const fieldname = uniqueName(toFieldname(added.label || type.type), taken);
      this.change({ ...this.draft(), blocks: [...this.draft().blocks.slice(0, at), { ...added, fieldname }, ...this.draft().blocks.slice(at)] }, true);
    });
  }

  /** Opens the settings of a block, with a new empty row in `addRowTo` when given. */
  editBlock(block: VfPageBlock, addRowTo?: string) {
    const type = this.typeOf(block);
    if (!type || (type.code && !this.allowCode())) return;
    this.selected.set(block.id);
    this.openSettings(block, type, changed =>
      this.change({ ...this.draft(), blocks: this.draft().blocks.map(item => item.id === block.id ? changed : item) }, true), addRowTo);
  }

  editPage() {
    const { title, client_script } = this.draft();
    this.panel.set({
      form: pageSettingsForm(this.allowCode(), this.scriptSupport()),
      values: { title, ...(this.allowCode() ? { client_script } : {}) },
      apply: values => this.change(withPageSettings(this.draft(), values), true)
    });
  }

  applyPanel() {
    const settings = this.settings();
    const panel = this.panel();
    if (!panel || !settings?.validate()) return;
    panel.apply({ ...structuredClone(settings.formData), ...(panel.width ? { width: this.width() } : {}) });
    this.close();
  }

  /** In a code editor Escape closes suggestions, never the panel with what was typed. */
  onEscape(event: Event) {
    if (!event.defaultPrevented && !(event.target as HTMLElement).closest('.monaco-editor')) this.close();
  }

  close() {
    this.adding.set(false);
    this.panel.set(null);
    this.selected.set(null);
  }

  private openSettings(block: VfPageBlock, type: VfPageBlockType, done: (block: VfPageBlock) => void, addRowTo?: string) {
    const values = blockSettings(block);
    if (addRowTo) values[addRowTo] = [...(values[addRowTo] as unknown[] | undefined ?? []), {}];
    this.width.set(this.widthOf(block));
    this.panel.set({ form: blockSettingsForm(type, this.allowCode()), values, width: this.width(), apply: values => done(withBlockSettings(block, values)) });
  }

  private change(page: VfPageDefinition, run = false) {
    this.emitted = page;
    this.draft.set(page);
    if (run) this.running.set(page);
    this.pageChange.emit(page);
  }

  protected typeOf(block: VfPageBlock) { return this.types.find(type => type.type === block.type); }
}
