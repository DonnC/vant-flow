import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, OnDestroy, output, signal } from '@angular/core';
import { VfFormContext } from '../../services/form-context';
import { VF_HEADER_BUTTONS, VF_NARROW_HEADER, headerLayout } from '../../header-buttons';
import { VfButtonMenu } from './button-menu.component';
import { actionButtonClass } from './renderer-support';

type CustomButton = ReturnType<VfFormContext['customButtons']>[number];

/**
 * A form's custom buttons, kept tidy: a few shown as buttons, each group as one dropdown, and the rest under ⋯ More.
 * How many show comes from `provideVfFlow({ headerButtons })` (3 by default); a narrow form shows them all under ⋯,
 * so Submit and ⋯ keep one line. ⋯ is always last in the row, after Submit.
 */
@Component({
  selector: 'vf-header-buttons',
  standalone: true,
  imports: [VfButtonMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @for (button of layout().shown; track button.id) {
      <button type="button" [disabled]="off(button)" [class]="'shrink-0 ' + buttonClass(button.type)" (click)="pressed.emit(button)">{{ button.label }}</button>
    }
    @for (group of layout().groups; track group.name) {
      <vf-button-menu [label]="group.name" [sections]="[group]" [isDisabled]="offFn" [disabled]="disabled()" (picked)="pressed.emit($event)" data-vf-button-group />
    }
    @if (layout().more.length) {
      <!-- Last in the header row, after the form's own Submit: this component adds no box of its own (display: contents). -->
      <vf-button-menu style="order: 9999" [sections]="layout().more" [isDisabled]="offFn" [disabled]="disabled()" (picked)="pressed.emit($event)" data-vf-more />
    }
  `
})
export class VfHeaderButtons implements OnDestroy {
  readonly ctx = inject(VfFormContext);
  private readonly slots = inject(VF_HEADER_BUTTONS);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly disabled = input(false);
  readonly pressed = output<CustomButton>();
  private readonly narrow = signal(false);
  readonly layout = computed(() => headerLayout(this.ctx.customButtons(), this.narrow() ? 0 : this.slots));
  readonly buttonClass = actionButtonClass;
  readonly offFn = (button: CustomButton) => this.off(button);
  private readonly watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([entry]) =>
    this.narrow.set(entry.contentRect.width > 0 && entry.contentRect.width < VF_NARROW_HEADER));

  constructor() {
    // The form's width, not the window's: a form in a side panel is narrow on a wide screen.
    afterNextRender(() => {
      const form = this.host.nativeElement.closest('vf-renderer') ?? this.host.nativeElement.parentElement;
      if (form) this.watcher?.observe(form);
    });
  }

  off(button: CustomButton): boolean {
    return this.disabled() || (this.ctx.isReadOnly() && button.disable_on_readonly !== false);
  }

  ngOnDestroy() {
    this.watcher?.disconnect();
  }
}
