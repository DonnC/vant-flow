import { ChangeDetectionStrategy, Component, Directive, ElementRef, OnDestroy, OnInit, computed, effect, inject, input, viewChild } from '@angular/core';
import { VfHighlightRule, VfHighlightTone, highlightParts } from '../../text-highlights';

/** Highlights text in a plain input or textarea from a layer behind its text. The value is never touched. */
@Component({
  selector: 'vf-highlight-layer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'vf-marks vf-control', 'aria-hidden': 'true', '[class.vf-marks--lines]': 'lines()' },
  template: `<div #content>@for (part of parts(); track $index) {@if (part.tone) {<mark [attr.data-tone]="part.tone">{{ part.text }}</mark>} @else {<span>{{ part.text }}</span>}}</div>`
})
export class VfHighlightLayer implements OnInit, OnDestroy {
  readonly of = input.required<HTMLInputElement | HTMLTextAreaElement>();
  readonly value = input<unknown>('');
  readonly rules = input.required<readonly VfHighlightRule[]>();
  protected readonly parts = computed(() => highlightParts(String(this.value() ?? ''), this.rules()));
  protected readonly lines = computed(() => this.of() instanceof HTMLTextAreaElement);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly sizes = new ResizeObserver(() => this.follow());
  private readonly moved = () => this.follow();

  constructor() {
    effect(() => { this.parts(); requestAnimationFrame(this.moved); });
  }

  ngOnInit(): void {
    this.sizes.observe(this.of());
    for (const event of ['scroll', 'keyup', 'click']) this.of().addEventListener(event, this.moved);
  }

  ngOnDestroy(): void {
    this.sizes.disconnect();
    for (const event of ['scroll', 'keyup', 'click']) this.of().removeEventListener(event, this.moved);
  }

  /** Lines up with the control: where it is, without its scrollbar, and as far scrolled. */
  private follow(): void {
    const { offsetLeft, offsetTop, offsetHeight, offsetWidth, clientWidth, scrollLeft, scrollTop } = this.of();
    Object.assign(this.host.style, { left: `${offsetLeft}px`, top: `${offsetTop}px`, height: `${offsetHeight}px`, width: `${offsetWidth}px` });
    const content = this.content().nativeElement;
    content.style.marginRight = `${Math.max(0, offsetWidth - clientWidth - 2)}px`;
    content.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`;
  }
}

const BLOCK = 'p, li, td, th, div, pre, blockquote, h1, h2, h3, h4, h5, h6';
const registered = (tone: VfHighlightTone): string => `vf-${tone}`;

/** Highlights formatted text, as it is edited, through the browser's own highlights. The text is never touched. */
@Directive({ selector: '[vfHighlights]' })
export class VfHighlights implements OnDestroy {
  readonly vfHighlights = input.required<readonly VfHighlightRule[]>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly changes = new MutationObserver(() => this.mark());
  private shown: HighlightedRange[] = [];

  constructor() {
    effect(() => {
      this.changes.disconnect();
      if (this.vfHighlights().length) this.changes.observe(this.host, { childList: true, characterData: true, subtree: true });
      this.mark();
    });
  }

  ngOnDestroy(): void {
    this.changes.disconnect();
    this.clear();
  }

  private mark(): void {
    this.clear();
    if (typeof Highlight === 'undefined' || !this.vfHighlights().length) return;
    this.shown = highlightRanges(this.host, this.vfHighlights());
    for (const { range, tone } of this.shown) {
      const highlight = CSS.highlights.get(registered(tone)) ?? new Highlight();
      highlight.add(range);
      CSS.highlights.set(registered(tone), highlight);
    }
  }

  private clear(): void {
    this.shown.forEach(({ range, tone }) => CSS.highlights.get(registered(tone))?.delete(range));
    this.shown = [];
  }
}

export interface HighlightedRange { range: Range; tone: VfHighlightTone }

/** Where the rules match, also when part of a match is bold. A match never spans two paragraphs. */
export function highlightRanges(root: HTMLElement, rules: readonly VfHighlightRule[]): HighlightedRange[] {
  const nodes: Array<{ node: Text; start: number }> = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = '';
  let block: Element | null = null;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const own = node.parentElement?.closest(BLOCK) ?? null;
    if (text && own !== block) text += '\n';
    block = own;
    nodes.push({ node, start: text.length });
    text += node.data;
  }
  const at = (offset: number): [Text, number] => {
    const found = nodes.filter(entry => entry.start < offset).at(-1) ?? nodes[0];
    return [found.node, offset - found.start];
  };
  let offset = 0;
  return highlightParts(text, rules).flatMap(part => {
    const from = offset;
    offset += part.text.length;
    if (!part.tone) return [];
    const range = document.createRange();
    const [first, start] = at(from + 1);
    range.setStart(first, start - 1);
    range.setEnd(...at(offset));
    return [{ range, tone: part.tone }];
  });
}
