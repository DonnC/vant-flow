import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

/** `#RRGGBB`, the only value a Color field stores. */
export const VF_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

/** A hex colour: a swatch that opens the system picker, next to the typed value. */
@Component({
  selector: 'vf-color-field',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="vf-color-field flex items-center gap-2">
      <label class="vf-color-swatch" [class.vf-color-swatch--empty]="!valid" [style.background]="valid ? value : null">
        <input type="color"
          class="sr-only"
          [attr.aria-label]="label"
          [ngModel]="valid ? value : '#000000'"
          (ngModelChange)="emit($event)"
          [disabled]="disabled">
      </label>
      <input type="text"
        class="vf-control font-mono"
        maxlength="7"
        spellcheck="false"
        [attr.aria-label]="label"
        [ngModel]="value"
        (ngModelChange)="emit($event)"
        [placeholder]="placeholder || '#RRGGBB'"
        [disabled]="disabled">
    </div>
  `,
  styles: [`
    .vf-color-swatch {
      position: relative;
      flex-shrink: 0;
      border: 1px solid rgb(var(--vf-neutral-200));
      border-radius: 0.5rem;
      cursor: pointer;
      height: var(--vf-control-height);
      width: var(--vf-control-height);
    }
    .vf-color-swatch--empty {
      background: repeating-conic-gradient(rgb(var(--vf-neutral-200)) 0 25%, transparent 0 50%) 50% / 10px 10px;
    }
    :host-context(.vf-readonly) .vf-color-swatch {
      cursor: default;
    }
  `]
})
export class VfColorField {
  @Input() value: string | null | undefined;
  @Input() label = '';
  @Input() placeholder = '';
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<string>();

  get valid(): boolean {
    return VF_COLOR_PATTERN.test(this.value ?? '');
  }

  emit(value: string) {
    const text = (value ?? '').trim();
    this.valueChange.emit(VF_COLOR_PATTERN.test(text) ? text.toUpperCase() : text);
  }
}
