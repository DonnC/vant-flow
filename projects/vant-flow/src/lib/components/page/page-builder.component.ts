import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { DocumentDefinition, VfLinkDataSource } from '../../models/document.model';
import { VfPageBlock, VfPageBlockType, VfPageDataSource, VfPageDefinition } from '../../models/page.model';
import { moveItem, toFieldname, uniqueName } from '../../utils/document-tree';
import { VfScriptEditorSupportOptions } from '../../utils/script-editor-support';
import { VfRenderer } from '../form-renderer/form-renderer.component';
import { VfIconButton } from '../shared/icon-button.component';
import { blockSettings, blockSettingsForm, pageSettingsForm, withBlockSettings, withPageSettings } from './block-settings';
import { provideBlockTypes, VF_BLOCK_TYPES } from './page-blocks';
import { VfPageBlockView } from './page-block.component';
import { VfPage } from './page.component';

interface Panel { form: DocumentDefinition; values: Record<string, unknown>; apply(values: Record<string, unknown>): void; }

/**
 * Edits a page in place: drag blocks, add and remove them, and set each up in a form. The blocks show their real data.
 * Every change is emitted as a whole page; the host keeps or drops it, and puts its own buttons in the header.
 */
@Component({
  selector: 'vf-page-builder',
  imports: [CdkDrag, CdkDragPlaceholder, CdkDropList, VfIconButton, VfPage, VfPageBlockView, VfRenderer],
  providers: [provideBlockTypes()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page-grid.css', './page-builder.component.css'],
  host: { '(keydown.escape)': 'onEscape($event)' },
  template: `
    <div class="mb-4 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Edit page">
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
      <button type="button" class="vf-btn" (click)="editPage()">Page settings</button>
      <span class="ml-auto flex gap-2"><ng-content /></span>
    </div>

    <vf-page [page]="running()" [showTitle]="false" [dataSource]="dataSource()" [metadata]="metadata()" [layout]="canvas" />
    <ng-template #canvas let-page>
      <div class="vf-page-grid" cdkDropList cdkDropListOrientation="mixed" (cdkDropListDropped)="move($event.previousIndex, $event.currentIndex)">
        @for (block of draft().blocks; track block.id; let i = $index) {
          <div cdkDrag class="vf-editing group" [attr.data-width]="widthOf(block)" [attr.data-block]="block.fieldname" [class.vf-selected]="selected() === block.id">
            <div class="vf-editing-content" inert><vf-page-block [page]="page" [source]="block" /></div>
            <button type="button" class="vf-editing-cover" [attr.aria-label]="'Set up ' + nameOf(block) + '. Arrow keys move it.'"
              (click)="editBlock(block)" (keydown)="onKey($event, i)"></button>
            <vf-icon-button class="vf-editing-remove" title="Remove {{ nameOf(block) }}" tone="danger" (pressed)="remove(block)">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </vf-icon-button>
            <div *cdkDragPlaceholder class="vf-editing-place" [attr.data-width]="widthOf(block)"></div>
          </div>
        } @empty { <p class="rounded-xl border-2 border-dashed border-vf-neutral-200 py-12 text-center text-sm text-vf-neutral-400">Add a block to start.</p> }
      </div>
    </ng-template>

    @if (panel(); as open) {
      <div class="fixed inset-0 z-40 bg-black/20" (click)="close()"></div>
      <aside class="vf-panel fixed inset-y-0 right-0 z-50 overflow-y-auto bg-vf-surface shadow-2xl" role="dialog" aria-modal="true" [attr.aria-label]="open.form.name">
        <div class="flex items-center justify-between px-5 pt-4">
          <h2 class="text-base font-semibold text-vf-neutral-900">{{ open.form.name }}</h2>
          <vf-icon-button title="Close" size="md" (pressed)="close()"><span class="text-xl leading-none">&times;</span></vf-icon-button>
        </div>
        <vf-renderer class="vf-panel-form" density="compact" [document]="open.form" [initialData]="open.values" [showActions]="false" [showVersion]="false"
          [metadata]="metadata()" [linkDataSource]="linkDataSource()" #settings />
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
  readonly pageChange = output<VfPageDefinition>();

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
  readonly offered = computed(() => this.types.filter(type => this.allowCode() || !type.code));

  nameOf(block: VfPageBlock): string { return block.label || this.typeOf(block)?.label || block.type; }
  widthOf(block: VfPageBlock): string { return block.width ?? this.typeOf(block)?.width ?? 'full'; }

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

  addBlock(type: VfPageBlockType) {
    this.adding.set(false);
    const block: VfPageBlock = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, fieldname: '', type: type.type };
    this.openSettings(block, type, added => {
      const taken = new Set(this.draft().blocks.map(item => item.fieldname));
      const fieldname = uniqueName(toFieldname(added.label || type.type), taken);
      this.change({ ...this.draft(), blocks: [...this.draft().blocks, { ...added, fieldname }] }, true);
    });
  }

  editBlock(block: VfPageBlock) {
    const type = this.typeOf(block);
    if (!type || (type.code && !this.allowCode())) return;
    this.selected.set(block.id);
    this.openSettings(block, type, changed =>
      this.change({ ...this.draft(), blocks: this.draft().blocks.map(item => item.id === block.id ? changed : item) }, true));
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
    panel.apply(structuredClone(settings.formData));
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

  private openSettings(block: VfPageBlock, type: VfPageBlockType, done: (block: VfPageBlock) => void) {
    this.panel.set({ form: blockSettingsForm(type, this.allowCode()), values: blockSettings(block, type), apply: values => done(withBlockSettings(block, values)) });
  }

  private change(page: VfPageDefinition, run = false) {
    this.emitted = page;
    this.draft.set(page);
    if (run) this.running.set(page);
    this.pageChange.emit(page);
  }

  private typeOf(block: VfPageBlock) { return this.types.find(type => type.type === block.type); }
}
