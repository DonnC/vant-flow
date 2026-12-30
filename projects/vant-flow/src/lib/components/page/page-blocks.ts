import { ChangeDetectionStrategy, Component, computed, inject, InjectionToken } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { cleanHtml } from '../../utils/clean-html';
import { DocumentField } from '../../models/document.model';
import { mergeBlockTypes, VF_PAGE_BLOCK, VF_PAGE_BLOCK_TYPES, VfNumberValue, VfPageBlockType, VfPageLink } from '../../models/page.model';

@Component({
  selector: 'vf-text-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (host.block().settings?.['style']) {
      @case ('heading') { <h2 class="break-words text-lg font-semibold tracking-tight text-vf-neutral-900">{{ text() }}</h2> }
      @case ('subheading') { <h3 class="break-words text-sm font-semibold text-vf-neutral-800">{{ text() }}</h3> }
      @case ('subtitle') { <p class="break-words text-sm text-vf-neutral-500">{{ text() }}</p> }
      @default { <p class="whitespace-pre-line break-words text-sm leading-relaxed text-vf-neutral-700">{{ text() }}</p> }
    }
  `
})
export class VfTextBlock {
  readonly host = inject(VF_PAGE_BLOCK);
  readonly text = computed(() => this.host.value() ?? this.host.block().options);
}

const SPACES: Record<string, string> = { small: '0.5rem', large: '4rem' };

/** Empty room between blocks, or beside one when it is not full width. */
@Component({
  selector: 'vf-spacer-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true', '[style.height]': 'height()' },
  template: ''
})
export class VfSpacerBlock {
  private readonly host = inject(VF_PAGE_BLOCK);
  readonly height = computed(() => SPACES[this.host.block().settings?.['size']] ?? '2rem');
}

@Component({
  selector: 'vf-html-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="text-sm text-vf-neutral-700" [innerHTML]="html()"></div>`
})
export class VfHtmlBlock {
  readonly host = inject(VF_PAGE_BLOCK);
  private readonly sanitizer = inject(DomSanitizer);
  /** As in a form's Html field: cleaned before it is shown, so scripts, event handlers and script links never run. */
  readonly html = computed(() => this.sanitizer.bypassSecurityTrustHtml(cleanHtml(this.host.value() ?? this.host.block().options ?? '')));
}

const TONES: Record<string, string> = { success: 'text-vf-success-600', warning: 'text-vf-warning-600', danger: 'text-vf-danger-600' };

@Component({
  selector: 'vf-number-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <a class="vf-page-card flex h-full flex-col gap-1 px-4 py-3" [class.vf-page-press]="target()"
      [attr.href]="host.href(target())" (click)="host.open(target(), $event)">
      <span class="text-xs text-vf-neutral-500">{{ host.block().label }}</span>
      @if (host.error(); as error) {
        <span role="alert" class="text-xs text-vf-danger-600">{{ error }}</span>
      } @else if (host.loading() && host.value() == null) {
        <span class="h-8 w-14 animate-pulse rounded bg-vf-neutral-100" role="status" aria-label="Loading"></span>
      } @else {
        <span class="text-2xl font-semibold tabular-nums tracking-tight" [class]="tone()">{{ text() }}</span>
      }
      @if (number().note ?? host.block().description; as note) { <span class="text-xs text-vf-neutral-400">{{ note }}</span> }
    </a>
  `
})
export class VfNumberBlock {
  readonly host = inject(VF_PAGE_BLOCK);
  readonly number = computed<VfNumberValue>(() => {
    const value = this.host.value();
    return value && typeof value === 'object' ? value : { value };
  });
  readonly target = computed(() => this.number().target ?? this.host.block().settings?.['target']);
  /** A colour set on the block marks something to look at, so nothing to look at (0) stays plain. */
  readonly tone = computed(() => TONES[this.number().tone ?? (this.number().value ? this.host.block().settings?.['tone'] : '')] ?? 'text-vf-neutral-900');
  readonly text = computed(() => {
    const value = this.number().value;
    return typeof value === 'number' ? value.toLocaleString() : value ?? '–';
  });
}

/** A tile that opens something, with a count beside it when the block has a `count` text such as `{} open`. */
@Component({
  selector: 'vf-shortcut-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <a class="vf-page-card flex h-full flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-3" [class.vf-page-press]="target()" [attr.title]="host.block().description || null"
      [attr.href]="host.href(target())" (click)="host.open(target(), $event)">
      <span class="flex min-w-0 max-w-full items-center gap-2">
        <span class="min-w-0 break-words text-sm font-medium text-vf-neutral-900">{{ host.block().label }}</span>
        <svg class="vf-page-arrow h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
      </span>&ngsp;
      @if (host.error(); as error) {
        <span role="alert" class="max-w-full truncate text-xs text-vf-danger-600" [title]="error">{{ error }}</span>
      } @else if (count(); as count) {
        <span class="shrink-0 rounded-full bg-vf-neutral-100 px-2 py-0.5 text-xs tabular-nums" [class]="tone()">{{ count }}</span>
      }
    </a>
  `
})
export class VfShortcutBlock {
  readonly host = inject(VF_PAGE_BLOCK);
  private readonly settings = computed(() => this.host.block().settings ?? {});
  readonly number = computed<Partial<VfNumberValue>>(() => {
    const value = this.host.value();
    return value && typeof value === 'object' ? value : { value };
  });
  readonly target = computed(() => this.number().target ?? this.settings()['target']);
  readonly count = computed(() => {
    const value = this.number().value;
    const text = String(this.settings()['count'] ?? '');
    if (value == null || !text) return '';
    const shown = typeof value === 'number' ? value.toLocaleString() : value;
    return text.includes('{}') ? text.replace('{}', () => shown) : `${shown} ${text}`;
  });
  readonly tone = computed(() => TONES[this.number().tone ?? (this.number().value ? this.settings()['tone'] : '')] ?? 'text-vf-neutral-600');
}

/** Rows of links; the List block loads them, the Links block has them in its settings. */
@Component({
  selector: 'vf-list-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <section class="vf-page-card flex h-full flex-col py-3" [attr.aria-label]="host.block().label || null">
      @if (host.block().label; as label) {
        <div class="flex items-baseline justify-between gap-3 px-4 pb-1.5">
          <h3 class="text-xs font-semibold text-vf-neutral-700">{{ label }}</h3>
          @if (target(); as target) {
            <a class="vf-page-more text-xs" [attr.href]="host.href(target)" (click)="host.open(target, $event)">See all</a>
          }
        </div>
      }
      @if (host.error(); as error) {
        <p role="alert" class="px-4 py-2 text-xs text-vf-danger-600">{{ error }}</p>
      } @else if (host.loading() && !rows().length) {
        <div class="space-y-2 px-4 py-2" role="status" aria-label="Loading">
          <div class="h-4 animate-pulse rounded bg-vf-neutral-100"></div><div class="h-4 w-2/3 animate-pulse rounded bg-vf-neutral-100"></div>
        </div>
      } @else {
        <ul>
          @for (row of rows(); track $index) {
            <li>
              <a class="flex items-center justify-between gap-3 px-4 py-1.5" [class.vf-page-row]="row.target"
                [attr.href]="host.href(row.target)" (click)="host.open(row.target, $event)">
                <span class="min-w-0">
                  <span class="block truncate text-sm text-vf-neutral-800">{{ row.label }}</span>
                  @if (row.description) { <span class="block truncate text-xs text-vf-neutral-400">{{ row.description }}</span> }
                </span>
                @if (row.badge) { <span class="shrink-0 rounded-full bg-vf-neutral-100 px-2 py-0.5 text-xs text-vf-neutral-600">{{ row.badge }}</span> }
              </a>
            </li>
          } @empty { <li class="px-4 py-2 text-sm text-vf-neutral-400">{{ host.block().settings?.['empty'] || 'Nothing here.' }}</li> }
        </ul>
      }
    </section>
  `
})
export class VfListBlock {
  readonly host = inject(VF_PAGE_BLOCK);
  readonly rows = computed<VfPageLink[]>(() => {
    const value = this.host.value();
    const rows = value?.rows ?? value ?? this.host.block().settings?.['links'];
    return Array.isArray(rows) ? rows : [];
  });
  readonly target = computed<string | undefined>(() => this.host.value()?.target ?? this.host.block().settings?.['target']);
}

const field = (fieldname: string, fieldtype: DocumentField['fieldtype'], label: string, extra: Partial<DocumentField> = {}): DocumentField =>
  ({ id: fieldname, fieldname, fieldtype, label, ...extra });
const REFRESH = field('refresh_every', 'Select', 'Refresh', { options: '30 | Every 30 seconds\n60 | Every minute\n300 | Every 5 minutes\n900 | Every 15 minutes' });
const TARGET = field('target', 'Data', 'Opens', { placeholder: '/tasks' });

const TONE = field('tone', 'Select', 'Colour', { options: 'success | Green\nwarning | Orange\ndanger | Red' });
const COUNT = field('count', 'Data', 'Count', { placeholder: '{} open', description: 'Leave empty to show none.' });

export const VF_BUILT_IN_PAGE_BLOCKS: readonly VfPageBlockType[] = [
  { type: 'Number', label: 'Number', component: VfNumberBlock, loads: true, width: 'quarter',
    settings: [TARGET, TONE, REFRESH] },
  { type: 'List', label: 'List', component: VfListBlock, loads: true, width: 'half',
    settings: [{ ...TARGET, label: 'See all opens' }, field('empty', 'Data', 'Text when empty', { placeholder: 'Nothing here.' }), REFRESH] },
  { type: 'Shortcut', label: 'Shortcut', component: VfShortcutBlock, loads: true, width: 'quarter',
    settings: [TARGET, COUNT, TONE, REFRESH] },
  { type: 'Links', label: 'Links', component: VfListBlock, width: 'half', rows: { fieldname: 'links', label: 'link' },
    settings: [field('links', 'Table', 'Links', { table_fields: [
      { id: 'label', fieldname: 'label', fieldtype: 'Data', label: 'Label', mandatory: true, in_list_view: true },
      { id: 'target', fieldname: 'target', fieldtype: 'Data', label: 'Opens', mandatory: true, in_list_view: true },
      { id: 'description', fieldname: 'description', fieldtype: 'Data', label: 'Description' }] })] },
  { type: 'Text', label: 'Text', component: VfTextBlock, width: 'full', untitled: true, settings: [
    { ...field('options', 'Text', 'Text'), mandatory: true },
    field('style', 'Select', 'Style', { placeholder: 'Normal text', options: 'heading | Heading\nsubheading | Subheading\nsubtitle | Subtitle' })] },
  { type: 'Spacer', label: 'Spacer', component: VfSpacerBlock, width: 'full', untitled: true, settings: [
    field('size', 'Select', 'Height', { placeholder: 'Medium', options: 'small | Small\nlarge | Large' })] },
  { type: 'Html', label: 'HTML', component: VfHtmlBlock, width: 'half', code: true, settings: [field('options', 'Code', 'HTML', { options: 'html' })] },
];

/** Every kind of block on this page. */
export const VF_BLOCK_TYPES = new InjectionToken<readonly VfPageBlockType[]>('VF_BLOCK_TYPES', {
  factory: () => VF_BUILT_IN_PAGE_BLOCKS
});
export const provideBlockTypes = () => ({
  provide: VF_BLOCK_TYPES, useFactory: () => mergeBlockTypes(VF_BUILT_IN_PAGE_BLOCKS, inject(VF_PAGE_BLOCK_TYPES))
});
