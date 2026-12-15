import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';

/** A form section: a heading with optional description and collapse, drawn flat (dividers) or as a card. */
@Component({
  selector: 'vf-section-shell',
  standalone: true,
  host: {
    class: 'block',
  },
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section class="vf-section" [class.vf-section--card]="variant === 'card'">
      @if (title || description || collapsible) {
        <div class="vf-section__header"
          [class.vf-section__header--toggle]="collapsible"
          [attr.role]="collapsible ? 'button' : null"
          [attr.tabindex]="collapsible ? 0 : null"
          [attr.aria-expanded]="collapsible ? !collapsed : null"
          (click)="collapsible ? toggled.emit() : null"
          (keydown.enter)="collapsible ? toggled.emit() : null"
          (keydown.space)="onSpace($event)">
          <div class="min-w-0">
            @if (title) {
              <h3 class="vf-section__title">{{ title }}</h3>
            }
            @if (description) {
              <p class="vf-section__description">{{ description }}</p>
            }
          </div>
          @if (collapsible) {
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-vf text-vf-neutral-500 transition-transform"
              [class.rotate-180]="collapsed" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="18 15 12 9 6 15" />
              </svg>
            </span>
          }
        </div>
      }

      <div class="grid transition-all duration-300 ease-in-out"
        [style.grid-template-rows]="collapsed ? '0fr' : '1fr'"
        [class.opacity-0]="collapsed"
        [class.pointer-events-none]="collapsed">
        <div class="vf-section__body overflow-hidden">
          <ng-content></ng-content>
        </div>
      </div>
    </section>
  `,
})
export class VfSectionShell {
  @Input() title = '';
  @Input() description = '';
  @Input() collapsible = false;
  @Input() collapsed = false;
  /** 'flat' (default) or 'card'. */
  @Input() variant: 'flat' | 'card' = 'flat';
  @Output() toggled = new EventEmitter<void>();

  onSpace(event: Event) {
    if (!this.collapsible) return;
    event.preventDefault();
    this.toggled.emit();
  }
}
