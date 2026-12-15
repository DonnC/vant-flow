import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface RelativeChoice { value: string; label: string }

/** The relative defaults each date and time type offers, filled in when a form opens. */
const RELATIVE_CHOICES: Record<string, RelativeChoice[]> = {
  Date: [{ value: 'Today', label: 'Today' }],
  Datetime: [{ value: 'Now', label: 'Now' }, { value: 'Today', label: 'Today, midnight' }],
  Time: [{ value: 'Now', label: 'Now' }]
};

const PICKER_TYPES: Record<string, string> = { Date: 'date', Datetime: 'datetime-local', Time: 'time' };

/**
 * The builder's Default Value control. Date, Datetime and Time fields choose no default, a relative one (Today, Now)
 * or a fixed value from a picker; other types type their default.
 */
@Component({
  selector: 'vf-default-value-input',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (relativeChoices.length) {
      <div class="flex flex-col gap-1.5">
        <select class="vf-control" [class]="controlClass" [ngModel]="mode" (ngModelChange)="choose($event)" aria-label="Default value" data-vf-default-mode>
          <option value="">No default</option>
          @for (choice of relativeChoices; track choice.value) {
            <option [value]="choice.value">{{ choice.label }}</option>
          }
          <option value="fixed">A fixed {{ fixedLabel }}</option>
        </select>
        @if (mode === 'fixed') {
          <input class="vf-control" [class]="controlClass" [type]="pickerType" [ngModel]="value" (ngModelChange)="valueChange.emit($event || undefined)"
            aria-label="Fixed default" data-vf-default-fixed>
        }
      </div>
    } @else {
      <input class="vf-control" [class]="controlClass" [ngModel]="value" (ngModelChange)="valueChange.emit($event)" aria-label="Default value">
    }
  `
})
export class VfDefaultValueInput {
  @Input() fieldtype = '';
  @Input() value: any;
  /** Extra classes, such as the compact size used for table columns. */
  @Input() controlClass = '';
  @Output() valueChange = new EventEmitter<any>();
  /** Picked "A fixed …" before choosing the value itself. */
  private fixedChosen = false;

  get relativeChoices(): RelativeChoice[] {
    return RELATIVE_CHOICES[this.fieldtype] ?? [];
  }

  get pickerType(): string {
    return PICKER_TYPES[this.fieldtype] ?? 'text';
  }

  get fixedLabel(): string {
    return this.fieldtype === 'Datetime' ? 'date and time' : this.fieldtype === 'Time' ? 'time' : 'date';
  }

  /** '' for no default, a relative word, or 'fixed'. */
  get mode(): string {
    const text = typeof this.value === 'string' ? this.value.trim() : this.value == null ? '' : String(this.value);
    const relative = this.relativeChoices.find(choice => choice.value.toLowerCase() === text.toLowerCase());
    if (relative) return relative.value;
    return text || this.fixedChosen ? 'fixed' : '';
  }

  choose(mode: string) {
    this.fixedChosen = mode === 'fixed';
    if (mode === 'fixed') {
      if (this.relativeChoices.some(choice => choice.value === this.value)) this.valueChange.emit(undefined);
      return;
    }
    this.valueChange.emit(mode || undefined);
  }
}
