import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { VfDashedAction } from './dashed-action.component';

@Component({
  selector: 'vf-empty-state',
  standalone: true,
  imports: [CommonModule, VfDashedAction],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="h-full flex flex-col items-center justify-center text-center">
      <div class="w-20 h-20 rounded-2xl bg-vf-surface border-2 border-dashed border-vf-neutral-200 flex items-center justify-center mb-4 shadow-xs">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="text-vf-neutral-300">
          @for (path of iconPaths; track path) {
            <path [attr.d]="path"></path>
          }
        </svg>
      </div>
      <h3 class="text-base font-semibold text-vf-neutral-700 mb-1">{{ title }}</h3>
      <p class="text-sm text-vf-neutral-400 mb-5 max-w-xs">{{ description }}</p>
      @if (actionLabel) {
        <vf-dashed-action
          [label]="actionLabel"
          [fullWidth]="false"
          (pressed)="action.emit()">
        </vf-dashed-action>
      }
    </div>
  `,
})
export class VfEmptyState {
  @Input() title = '';
  @Input() description = '';
  @Input() actionLabel = '';
  @Input() iconPath = 'M3 3h18v18H3z';
  @Output() action = new EventEmitter<void>();

  get iconPaths() {
    return this.iconPath.split(' | ').map(part => part.trim()).filter(Boolean);
  }
}
