import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'vf-icon-button',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <button
      type="button"
      [title]="title"
      [attr.aria-label]="title || null"
      [disabled]="disabled"
      (click)="pressed.emit($event)"
      class="inline-flex items-center justify-center transition-colors"
      [ngClass]="className">
      <ng-content></ng-content>
    </button>
  `,
})
export class VfIconButton {
  @Input() title = '';
  @Input() disabled = false;
  @Input() size: 'sm' | 'md' = 'sm';
  @Input() tone: 'neutral' | 'danger' | 'brand' = 'neutral';
  @Input() soft = false;
  @Output() pressed = new EventEmitter<Event>();

  get className() {
    const sizeClass = this.size === 'md' ? 'w-8 h-8 rounded-lg' : 'w-6 h-6 rounded-sm';
    const toneClass = {
      neutral: this.soft
        ? 'text-vf-neutral-400 hover:text-vf-neutral-600 hover:bg-vf-neutral-100'
        : 'text-vf-neutral-400 hover:text-vf-neutral-600',
      danger: this.soft
        ? 'text-vf-neutral-300 hover:text-vf-danger-500 hover:bg-vf-danger-50'
        : 'text-vf-neutral-400 hover:text-vf-danger-500 hover:bg-vf-danger-50',
      brand: this.soft
        ? 'text-vf-neutral-300 hover:text-vf-primary-600 hover:bg-vf-primary-50'
        : 'text-vf-neutral-400 hover:text-vf-primary-600 hover:bg-vf-primary-50',
    }[this.tone];

    return [sizeClass, toneClass, 'disabled:opacity-50 disabled:cursor-not-allowed'].join(' ');
  }
}

