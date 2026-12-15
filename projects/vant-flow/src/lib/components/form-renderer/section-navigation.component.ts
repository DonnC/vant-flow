import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, inject, Input, NgZone, OnChanges, OnDestroy, Output, signal, ViewChild, ChangeDetectionStrategy } from '@angular/core';

/** Internal anchor navigation. Container width, rather than screen width, determines overflow. */
@Component({
  selector: 'vf-section-navigation',
  standalone: true,
  template: `
    <nav aria-label="Form sections" [class.compact]="compact()">
      <div class="anchors" [hidden]="compact()">
        @for (section of sections; track section.id; let i = $index) {
          <a [hidden]="i >= visibleCount()" [href]="'#' + targetPrefix + section.id"
            [attr.aria-current]="activeId === section.id ? 'location' : null"
            (click)="follow($event, section.id)">{{ section.label || 'Section ' + (i + 1) }}</a>
        }
      </div>
      <div class="overflow" [hidden]="visibleCount() === sections.length">
        <button #trigger type="button" [attr.aria-expanded]="open()" [attr.aria-controls]="menuId"
          [class.current]="overflowActive" (click)="open.set(!open())">
          <span>{{ compact() ? 'Sections' : 'More sections' }}</span>
          @if (compact()) { <span class="current-label">· {{ activeLabel }}</span> }
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        @if (open()) {
          <div class="section-links" [id]="menuId">
            @for (section of sections; track section.id; let i = $index) {
              @if (i >= visibleCount()) {
                <a [href]="'#' + targetPrefix + section.id"
                  [attr.aria-current]="activeId === section.id ? 'location' : null"
                  (click)="follow($event, section.id)">{{ section.label || 'Section ' + (i + 1) }}</a>
              }
            }
          </div>
        }
      </div>
      <div class="measure" aria-hidden="true" inert>
        @for (section of sections; track section.id; let i = $index) {
          <span>{{ section.label || 'Section ' + (i + 1) }}</span>
        }
      </div>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    :host{display:block;min-width:0}
    nav{position:relative;display:flex;align-items:center;gap:16px;min-height:46px;padding:0 24px;background:rgb(var(--vf-surface));border-block-end:1px solid rgb(var(--vf-neutral-200));font-size:12px}
    .anchors{display:flex;align-items:stretch;gap:24px;flex:1;min-width:0}
    a{color:rgb(var(--vf-neutral-600));text-decoration:none}
    .anchors a{position:relative;display:inline-flex;align-items:center;min-height:46px;white-space:nowrap}
    .anchors a[aria-current]{color:rgb(var(--vf-primary-600));font-weight:600}
    .anchors a[aria-current]:after{content:'';position:absolute;inset-inline:0;bottom:-1px;height:2px;background:currentColor}
    a:hover,button:hover{color:rgb(var(--vf-primary-600))}
    a:focus-visible,button:focus-visible{outline:2px solid rgb(var(--vf-primary-600));outline-offset:3px;border-radius:3px}
    .overflow{position:relative;flex-shrink:0;margin-inline-start:auto}
    button{display:flex;align-items:center;gap:8px;min-height:46px;max-width:100%;padding:0;border:0;background:none;color:rgb(var(--vf-neutral-600));font:inherit;cursor:pointer}
    button.current{color:rgb(var(--vf-primary-600))}button svg{flex-shrink:0}
    .current-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:rgb(var(--vf-neutral-500))}
    .section-links{position:absolute;inset-inline-end:0;top:100%;width:260px;max-width:calc(100cqi - 48px);max-height:min(340px,50vh);overflow:auto;padding:6px;border:1px solid rgb(var(--vf-neutral-200));border-radius:var(--vf-radius);box-shadow:0 8px 26px rgb(var(--vf-neutral-900)/.12);background:rgb(var(--vf-surface))}
    .section-links a{display:block;padding:10px;border-radius:4px;overflow-wrap:anywhere}
    .section-links a:hover,.section-links a[aria-current]{color:rgb(var(--vf-primary-600));background:rgb(var(--vf-primary-50))}
    .measure{position:absolute;visibility:hidden;pointer-events:none;display:flex;gap:24px;height:0;overflow:hidden;white-space:nowrap;font-weight:600}
    [hidden]{display:none!important}
    .compact .overflow{width:100%;min-width:0;margin:0}.compact button{width:100%;justify-content:flex-start}.compact button svg{margin-inline-start:auto}
    .compact .section-links{inset-inline:0;width:auto;max-width:none}
    @container(max-width:600px){nav{padding-inline:16px}}
    @media print{:host{display:none}}
  `]
})
export class VfSectionNavigation implements AfterViewInit, OnChanges, OnDestroy {
  @Input() sections: readonly { id: string; label?: string }[] = [];
  @Input() activeId: string | null = null;
  @Input() targetPrefix = 'section-';
  @Output() navigate = new EventEmitter<string>();
  @ViewChild('trigger') trigger?: ElementRef<HTMLButtonElement>;
  readonly visibleCount = signal(0);
  readonly compact = signal(false);
  readonly open = signal(false);
  private static sequence = 0;
  readonly menuId = `vf-section-links-${++VfSectionNavigation.sequence}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private resize?: ResizeObserver;
  private frame = 0;
  private ready = false;
  private sectionKey = "";

  get activeLabel(): string {
    const index = this.sections.findIndex(section => section.id === this.activeId);
    return this.sections[index < 0 ? 0 : index]?.label || `Section ${Math.max(index, 0) + 1}`;
  }
  get overflowActive(): boolean {
    return this.sections.findIndex(section => section.id === this.activeId) >= this.visibleCount();
  }
  ngAfterViewInit() {
    this.ready = true;
    this.zone.runOutsideAngular(() => {
      if (typeof ResizeObserver !== 'undefined') {
        this.resize = new ResizeObserver(() => this.scheduleMeasure());
        this.resize.observe(this.host.nativeElement);
        const measure = this.host.nativeElement.querySelector('.measure');
        if (measure) this.resize.observe(measure);
      }
    });
    this.scheduleMeasure();
  }
  ngOnChanges() {
    const key = JSON.stringify(this.sections.map(section => section.id));
    if (key !== this.sectionKey) { this.open.set(false); this.sectionKey = key; }
    this.scheduleMeasure();
  }
  private scheduleMeasure() {
    if (!this.ready || this.frame) return;
    this.zone.runOutsideAngular(() => {
      this.frame = requestAnimationFrame(() => { this.frame = 0; this.measure(); });
    });
  }
  /** Measures real labels, reserving enough room for the overflow control. */
  measure() {
    const nav = this.host.nativeElement.querySelector('nav');
    if (!nav) return;
    const style = getComputedStyle(nav);
    const width = nav.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (width <= 0) return;
    const widths = Array.from(nav.querySelectorAll<HTMLElement>('.measure span')).map(link => link.getBoundingClientRect().width);
    const compact = width < 500;
    let count = 0;
    if (!compact) {
      const total = widths.reduce((sum, value) => sum + value, 0) + Math.max(0, widths.length - 1) * 24;
      if (total <= width) count = widths.length;
      else {
        let used = 0;
        for (const value of widths) {
          const next = value + (count ? 24 : 0);
          if (used + next > width - 140) break;
          used += next; count++;
        }
      }
    }
    if (count !== this.visibleCount() || compact !== this.compact()) {
      this.zone.run(() => { this.visibleCount.set(count); this.compact.set(compact); this.open.set(false); });
    }
  }
  follow(event: MouseEvent, id: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault(); this.open.set(false); this.navigate.emit(id);
  }
  @HostListener('document:keydown.escape', ['$event'])
  escape(event: Event) {
    if (!this.open()) return;
    event.preventDefault(); this.open.set(false); this.trigger?.nativeElement.focus();
  }
  @HostListener('document:pointerdown', ['$event'])
  outside(event: PointerEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
  @HostListener('focusout', ['$event'])
  blur(event: FocusEvent) {
    if (!this.host.nativeElement.contains(event.relatedTarget as Node)) this.open.set(false);
  }
  ngOnDestroy() { this.resize?.disconnect(); if (this.frame) cancelAnimationFrame(this.frame); }
}
