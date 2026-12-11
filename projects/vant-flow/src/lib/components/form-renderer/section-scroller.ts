import { NgZone } from '@angular/core';
import { DocumentSection } from '../../models/document.model';
import { VfFormContext } from '../../services/form-context';

/** What the scroller reads from and writes back to the renderer. */
export interface VfScrollTarget {
  readonly sectionPrefix: string;
  readonly sectionNavigationEnabled: boolean;
  readonly visibleSections: DocumentSection[];
  activeSectionId: string | null;
  /** A field to focus and scroll to once it is on screen, after failed validation. */
  pendingInvalidField: string | null;
  markFieldsSubmitted(): void;
}

const FOCUSABLE = 'input:not([disabled]),textarea:not([disabled]),select:not([disabled]),button:not([disabled]),[contenteditable="true"]';

/**
 * Section navigation for one renderer: scrolling to a section, keeping the sticky navigation's height as the anchor
 * offset, and tracking which section is in view, including when the form sits in a scrolling panel.
 */
export class VfSectionScroller {
  private frame = 0;
  private resize?: ResizeObserver;
  private ready = false;
  private readonly ancestorScroll = (event: Event) => {
    const target = event.target;
    if (target === this.host.ownerDocument || (target instanceof Element && target.contains(this.host))) this.schedule();
  };

  constructor(private readonly host: HTMLElement, private readonly zone: NgZone,
              private readonly ctx: VfFormContext, private readonly target: VfScrollTarget) {}

  attach() {
    this.ready = true;
    this.zone.runOutsideAngular(() => {
      this.host.ownerDocument.addEventListener('scroll', this.ancestorScroll, true);
      if (typeof ResizeObserver !== 'undefined') {
        this.resize = new ResizeObserver(() => this.schedule());
        const navigation = this.navigation();
        if (navigation) this.resize.observe(navigation);
      }
    });
    this.schedule();
  }

  detach() {
    this.ready = false;
    this.host.ownerDocument.removeEventListener('scroll', this.ancestorScroll, true);
    this.resize?.disconnect();
    if (this.frame) cancelAnimationFrame(this.frame);
  }

  scrollTo(sectionId: string) {
    if (!this.target.visibleSections.some(section => section.id === sectionId)) return;
    const element = this.section(sectionId);
    if (!element) return;
    this.ctx.set_section_property(sectionId, 'collapsed', false);
    const heading = element.querySelector<HTMLElement>('h3') || element;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    this.measure();
    element.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    this.target.activeSectionId = sectionId;
  }

  /** On the next frame: re-measure, focus a new step's title or a pending invalid field, and update the active section. */
  schedule(focusStep = false) {
    if (!this.ready) return;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.zone.runOutsideAngular(() => {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.measure();
        if (focusStep) {
          this.host.querySelector<HTMLElement>('.vf-current-step-title')?.focus({ preventScroll: true });
          this.navigation()?.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        this.revealPendingField();
        this.track();
      });
    });
  }

  /** Marks the last section whose top has passed the navigation bar as active. */
  track() {
    const target = this.target;
    if (!target.sectionNavigationEnabled) return;
    const root = this.scrollContainer();
    const top = root?.getBoundingClientRect().top || 0;
    const bottom = root?.getBoundingClientRect().bottom || window.innerHeight;
    const bar = this.navigation()?.getBoundingClientRect();
    const threshold = Math.max(top, bar?.bottom || top) + 24;
    let current = target.visibleSections[0]?.id || null;
    for (const section of target.visibleSections) {
      const element = this.section(section.id);
      if (element && element.getBoundingClientRect().top <= threshold) current = section.id;
    }
    const card = this.host.querySelector('.vf-form-card')?.getBoundingClientRect();
    if (card && card.top < top && card.bottom <= bottom + 2) current = target.visibleSections.at(-1)?.id || current;
    if (current !== target.activeSectionId) this.zone.run(() => { target.activeSectionId = current; });
  }

  private revealPendingField() {
    const name = this.target.pendingInvalidField;
    if (!name) return;
    const group = Array.from(this.host.querySelectorAll<HTMLElement>('[data-vf-field]')).find(element => element.dataset['vfField'] === name);
    const input = group?.querySelector<HTMLElement>(FOCUSABLE);
    if (!input) return;
    this.target.markFieldsSubmitted();
    input.focus({ preventScroll: true });
    group!.scrollIntoView({ block: 'start', behavior: 'instant' });
    this.target.pendingInvalidField = null;
  }

  private navigation() {
    return this.host.querySelector<HTMLElement>('.vf-flow-navigation');
  }

  private measure() {
    this.host.style.setProperty('--vf-local-anchor-offset', `${this.navigation()?.getBoundingClientRect().height || 0}px`);
  }

  private section(sectionId: string): HTMLElement | undefined {
    return Array.from(this.host.querySelectorAll<HTMLElement>('.section-anchor'))
      .find(element => element.id === this.target.sectionPrefix + sectionId);
  }

  private scrollContainer(): HTMLElement | null {
    let parent = this.host.parentElement;
    while (parent) {
      if (/(auto|scroll)/.test(getComputedStyle(parent).overflowY)) return parent;
      parent = parent.parentElement;
    }
    return null;
  }
}
