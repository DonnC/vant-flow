import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnDestroy, output, signal, TemplateRef, untracked } from '@angular/core';
import {
  pageAsDocument, VfPageBlock, VfPageData, VfPageDataSource, VfPageDefinition, VfPageOpenEvent
} from '../../models/page.model';
import { VfFormContext } from '../../services/form-context';
import { actionButtonClass, applyDependsOn, introClass } from '../form-renderer/renderer-support';
import { VfPageBlockView } from './page-block.component';
import { VF_BLOCK_TYPES, provideBlockTypes } from './page-blocks';

/** Live changes wait a moment, so a burst loads once and not every open page asks at the same time. */
const LIVE_DELAY_MS = 300;
const LIVE_SPREAD_MS = 700;
const LIVE_GAP_MS = 5000;
const SHORTEST_REFRESH_S = 5;

/**
 * Shows a page: blocks in a grid, filled by the host's data source and by the page's client script. Scripts use the
 * same `frm` as forms. A block's value is what the data source answered until a script sets another.
 */
@Component({
  selector: 'vf-page',
  imports: [NgTemplateOutlet, VfPageBlockView],
  providers: [VfFormContext, provideBlockTypes()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page-grid.css', './page.component.css'],
  template: `
    @if (title() || ctx.customButtons().length) {
      <header class="mb-4 flex flex-wrap items-center gap-2">
        <h1 class="mr-auto text-lg font-semibold tracking-tight text-vf-neutral-900">{{ title() }}</h1>
        @for (button of ctx.customButtons(); track button.id) {
          <button type="button" [class]="buttonClass(button.type)" (click)="button.action(ctx)">{{ button.label }}</button>
        }
      </header>
    }
    @if (ctx.dynamicIntro(); as intro) {
      <div class="mb-4 rounded-vf border px-4 py-3 text-[13px] font-medium" [class]="introClass(intro.color)" [innerHTML]="intro.message"></div>
    }
    @if (layout(); as layout) {
      <ng-container *ngTemplateOutlet="layout; context: { $implicit: this }" />
    } @else {
      <div class="vf-page-grid">
        @for (block of visible(); track block.id) {
          <vf-page-block [page]="this" [source]="block" [attr.data-width]="widthOf(block)" [attr.data-block]="block.fieldname" />
        }
      </div>
    }
  `
})
export class VfPage implements OnDestroy {
  readonly page = input.required<VfPageDefinition>();
  readonly dataSource = input<VfPageDataSource>();
  readonly metadata = input<any>();
  /** Runs instead of the page's own `client_script`; an empty text runs none. */
  readonly clientScript = input<string | null>();
  readonly showTitle = input(true);
  /** @internal The builder lays the blocks out itself. */
  readonly layout = input<TemplateRef<{ $implicit: VfPage }>>();
  /** The address of a block's target, for links that open in a new tab. */
  readonly href = input<(target: string) => string | null>(target => target);

  readonly open = output<VfPageOpenEvent>();
  readonly pageReady = output<VfFormContext>();

  readonly ctx = inject(VfFormContext);
  private readonly types = inject(VF_BLOCK_TYPES);
  /** The blocks' values by fieldname; `frm` reads and writes this object. */
  values: Record<string, any> = {};
  readonly loading = signal<ReadonlySet<string>>(new Set());
  readonly errors = signal<Record<string, string>>({});
  /** Set by a script, so an answer that arrives later does not replace them. */
  private scripted = new Set<string>();
  private readonly latest = new Map<string, number>();
  private loads = 0;
  private readonly document = inject(DOCUMENT);
  /** Blocks whose data changed since they were loaded. */
  private readonly stale = new Set<string>();
  private liveTimer?: ReturnType<typeof setTimeout>;
  private lastLive = 0;
  private readonly onVisible = () => { if (this.stale.size) this.scheduleLive(); };
  /** Counts each start of the page; `frm`'s signals are new after one. */
  readonly ready = signal(0);

  readonly title = computed(() => this.showTitle() ? this.page().title ?? '' : '');
  readonly visible = computed(() => {
    this.ready();
    return this.page().blocks.filter(block => !this.ctx.getFieldSignal(block.fieldname, 'hidden')());
  });
  readonly buttonClass = (type?: string) => actionButtonClass(type);
  readonly introClass = introClass;

  constructor() {
    effect(() => {
      const page = this.page();
      const script = this.clientScript() ?? page.client_script ?? '';
      this.dataSource();
      untracked(() => this.start(page, script));
    });
    effect(() => {
      const metadata = this.metadata();
      untracked(() => { this.ctx.metadata = metadata; });
    });
    effect(() => {
      this.ready();
      this.ctx.valueUpdateSignal();
      untracked(() => applyDependsOn(pageAsDocument(this.page()), this.values, this.ctx));
    });
    // `frm.refresh_link('overdue')` loads one block again.
    let seen = new Map<string, number>();
    effect(() => {
      this.ready();
      const now = new Map([...this.ctx.linkRefreshSignals].map(([name, tick]) => [name, tick()] as const));
      const asked = this.page().blocks.filter(block => (now.get(block.fieldname) ?? 0) > (seen.get(block.fieldname) ?? 0));
      seen = now;
      if (asked.length) untracked(() => this.reload(asked));
    });
    effect(onCleanup => {
      this.ready();
      const timers = this.page().blocks.map(block => {
        const seconds = Number(this.ctx.getFieldSignal(block.fieldname, 'settings' as never)()?.refresh_every);
        return seconds > 0 ? setInterval(() => this.due(block), Math.max(seconds, SHORTEST_REFRESH_S) * 1000) : undefined;
      });
      onCleanup(() => timers.forEach(timer => clearInterval(timer)));
    });
    this.document.addEventListener('visibilitychange', this.onVisible);
  }

  ngOnDestroy() {
    this.document.removeEventListener('visibilitychange', this.onVisible);
    clearTimeout(this.liveTimer);
    this.latest.clear();
    this.ctx.onValueSet(null);
    this.ctx.destroy();
  }

  widthOf(block: VfPageBlock): string {
    return this.ctx.getFieldSignal(block.fieldname, 'width' as never)() ?? this.typeOf(block)?.width ?? 'full';
  }

  /** Loads every block again, or only these. What scripts set in them is replaced. */
  refresh(...fieldnames: string[]): void {
    this.reload(this.page().blocks.filter(block => !fieldnames.length || fieldnames.includes(block.fieldname)));
  }

  /**
   * Tells the page that the data behind some blocks changed, for example when a message arrives from the server. They
   * load again shortly: many changes at once load once, at most every few seconds, and not while the tab is hidden.
   */
  changed(affects: (block: VfPageBlock) => boolean): void {
    for (const block of this.page().blocks) if (affects(block)) this.stale.add(block.fieldname);
    if (this.stale.size) this.scheduleLive();
  }

  private scheduleLive() {
    if (this.liveTimer !== undefined) return;
    const wait = Math.max(LIVE_DELAY_MS, this.lastLive + LIVE_GAP_MS - Date.now()) + Math.random() * LIVE_SPREAD_MS;
    this.liveTimer = setTimeout(() => {
      this.liveTimer = undefined;
      if (this.document.hidden) return; // loads when the tab is shown again
      this.lastLive = Date.now();
      this.refreshStale();
    }, wait);
  }

  private refreshStale() {
    const names = [...this.stale];
    this.stale.clear();
    if (names.length) this.refresh(...names);
  }

  private due(block: VfPageBlock) {
    if (this.document.hidden) this.stale.add(block.fieldname);
    else this.reload([block]);
  }

  /** Scripts that fill a block themselves hear `<fieldname>_refresh`. */
  private reload(blocks: VfPageBlock[]) {
    this.load(blocks);
    blocks.forEach(block => this.ctx.trigger(`${block.fieldname}_refresh`));
  }

  private start(page: VfPageDefinition, script: string) {
    this.ctx.destroy();
    this.latest.clear();
    this.stale.clear();
    this.values = {};
    this.scripted = new Set();
    this.loading.set(new Set());
    this.errors.set({});
    this.ctx.initialize(pageAsDocument(page), this.values, this.metadata());
    this.ctx.onValueSet(fieldname => {
      this.scripted.add(fieldname);
      this.errors.update(({ [fieldname]: _, ...rest }) => rest);
    });
    this.ready.update(n => n + 1);
    this.ctx.execute(script, 'refresh');
    this.ctx.trigger('refresh');
    this.load(page.blocks.filter(block => !this.scripted.has(block.fieldname)));
    this.pageReady.emit(this.ctx);
  }

  private async load(blocks: VfPageBlock[]) {
    const dataSource = this.dataSource();
    const wanted = blocks.filter(block => this.typeOf(block)?.loads);
    if (!dataSource || !wanted.length) return;
    const run = ++this.loads;
    const names = wanted.map(block => block.fieldname);
    names.forEach(name => { this.latest.set(name, run); this.scripted.delete(name); });
    this.loading.update(current => new Set([...current, ...names]));

    let answers: Record<string, VfPageData>;
    try {
      const current = wanted.map(block => ({ ...block, ...this.ctx.fieldSignals.get(block.fieldname)?.(), fieldtype: undefined }) as VfPageBlock);
      answers = await dataSource({ blocks: current, frm: this.ctx, metadata: this.metadata() });
    } catch (error) {
      console.error('[vf-page] The data source failed', error);
      // What is on screen is better than nothing when a refresh fails.
      answers = Object.fromEntries(names.filter(name => this.values[name] == null).map(name => [name, { error: 'Could not load.' }]));
    }

    // A block asked for again since, or a page closed or replaced meanwhile, waits for its own answer.
    const mine = names.filter(name => this.latest.get(name) === run);
    this.loading.update(current => new Set([...current].filter(name => !mine.includes(name))));
    for (const name of mine.filter(name => !this.scripted.has(name))) {
      const answer = answers[name];
      if (!answer) continue; // the host has nothing for it; a script may
      this.errors.update(({ [name]: _, ...rest }) => 'error' in answer ? { ...rest, [name]: answer.error } : rest);
      if ('value' in answer) {
        this.values[name] = answer.value;
        this.ctx.triggerChange(name, answer.value);
      }
    }
  }

  private typeOf(block: VfPageBlock) {
    return this.types.find(item => item.type === block.type);
  }
}
