import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';

@Component({
  selector: 'vf-toggle-card',
  standalone: true,
  imports: [CommonModule, VfUiPrimitivesModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <label class="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all select-none"
      [ngClass]="checked ? activeClass : inactiveClass">
      <div class="flex-1">
        <p class="text-[11px] font-bold text-vf-neutral-700 uppercase tracking-tight">{{ title }}</p>
        @if (description) {
          <p class="text-[10px] text-vf-neutral-400">{{ description }}</p>
        }
      </div>
      <button
        type="button"
        role="switch"
        class="vf-switch"
        [attr.aria-checked]="checked ? 'true' : 'false'"
        (click)="toggle($event)">
        <span class="vf-switch__thumb"
          [class.translate-x-4]="checked"
          [class.translate-x-0]="!checked">
        </span>
      </button>
    </label>
  `,
})
export class VfToggleCard {
  @Input() title = '';
  @Input() description = '';
  @Input() checked = false;
  @Input() activeClass = 'border-vf-primary-100 bg-vf-primary-50/30 hover:bg-vf-primary-50';
  @Input() inactiveClass = 'border-vf-neutral-100 bg-vf-neutral-50/50 hover:bg-vf-neutral-50';
  @Output() checkedChange = new EventEmitter<boolean>();

  toggle(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.checkedChange.emit(!this.checked);
  }
}

