import { CommonModule } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'vf-eyebrow',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <span class="inline-flex items-center rounded-sm px-2 py-1 text-[10px] font-bold uppercase tracking-[0.2em]"
      [ngClass]="toneClass">
      {{ label }}
    </span>
  `,
})
export class VfEyebrow {
  @Input() label = '';
  @Input() tone: 'indigo' | 'amber' | 'sky' | 'neutral' = 'neutral';

  get toneClass() {
    const tones: Record<string, string> = {
      indigo: 'bg-vf-primary-50 text-vf-primary-600',
      amber: 'bg-vf-warning-50 text-vf-warning-600',
      sky: 'bg-vf-info-50 text-vf-info-700',
      neutral: 'bg-vf-neutral-50 text-vf-neutral-500',
    };

    return tones[this.tone] || tones['neutral'];
  }
}

