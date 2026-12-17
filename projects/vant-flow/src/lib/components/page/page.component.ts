import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnDestroy, output, signal, untracked } from '@angular/core';
import {
  pageAsDocument, VF_PAGE_BLOCK_TYPES, VfPageBlock, VfPageData, VfPageDataSource, VfPageDefinition, VfPageOpenEvent
} from '../../models/page.model';
import { VfFormContext } from '../../services/form-context';
import { actionButtonClass, applyDependsOn, introClass } from '../form-renderer/renderer-support';
import { VfPageBlockView } from './page-block.component';
import { VF_BUILT_IN_PAGE_BLOCKS } from './page-blocks';

/**
 * Shows a page: blocks in a grid, filled by the host's data source and by the page's client script. Scripts use the
 * same `frm` as forms. A block's value is what the data source answered until a script sets another.
 */
@Component({
  selector: 'vf-page',
  imports: [VfPageBlockView],
  providers: [VfFormContext],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.component.css',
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
    <div class="vf-page-grid">
      @for (block of visible(); track block.id) {
        <vf-page-block [page]="this" [source]="block" [attr.data-width]="widthOf(block)" [attr.data-block]="block.fieldname" />
      }
    </div>
  `
})
export class VfPage implements OnDestroy {
  readonly page = input.required<VfPageDefinition>();
  readonly dataSource = input<VfPageDataSource>();
  readonly metadata = input<any>();
  /** Runs instead of the page's own `client_script`; an empty text runs none. */
  readonly clientScript = input<string | null>();
  readonly showTitle = input(true);
  /** The address of a block's target, for links that open in a new tab. */
  readonly href = input<(target: string) => string | null>(target => target);

  readonly open = output<VfPageOpenEvent>();
  readonly pageReady = output<VfFormContext>();

  readonly ctx = inject(VfFormContext);
  private readonly types = [...inject(VF_PAGE_BLOCK_TYPES), ...VF_BUILT_IN_PAGE_BLOCKS];
  /** The blocks' values by fieldname; `frm` reads and writes this object. */
  values: Record<string, any> = {};
  readonly loading = signal<ReadonlySet<string>>(new Set());
  readonly errors = signal<Record<string, string>>({});
  /** Set by a script, so an answer that arrives later does not replace them. */
  private scripted = new Set<string>();
  private readonly latest = new Map<string, number>();
  private loads = 0;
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
      if (asked.length) untracked(() => this.load(asked));
    });
  }

  ngOnDestroy() {
    this.latest.clear();
    this.ctx.onValueSet(null);
    this.ctx.destroy();
  }

  widthOf(block: VfPageBlock): string {
    return this.ctx.getFieldSignal(block.fieldname, 'width' as never)() ?? this.typeOf(block)?.width ?? 'full';
  }

  /** Loads every block again, or only these. What scripts set in them is replaced. */
  refresh(...fieldnames: string[]): void {
    this.load(this.page().blocks.filter(block => !fieldnames.length || fieldnames.includes(block.fieldname)));
  }

  private start(page: VfPageDefinition, script: string) {
    this.ctx.destroy();
    this.latest.clear();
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
      answers = Object.fromEntries(names.map(name => [name, { error: 'Could not load.' }]));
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
