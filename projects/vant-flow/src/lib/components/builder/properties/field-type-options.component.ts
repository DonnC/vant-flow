import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfChoiceGroup } from '../shared/choice-group.component';
import { codeLanguages, isChoiceType, TABLE_CHILD_TYPES, VfFieldEdits } from './field-edits';
import { BUTTON_STYLE_OPTIONS } from './form-settings-panel.component';
import { VfDefaultValueInput } from './default-value-input.component';

/** Settings that only some field types have: choices, links, files, button style, code, HTML and table columns. */
@Component({
  selector: 'vf-field-type-options',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfChoiceGroup, VfDefaultValueInput],
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './field-type-options.component.html'
})
export class VfFieldTypeOptions {
  readonly edits = inject(VfFieldEdits);
  readonly state = this.edits.state;
  readonly field = this.edits.field;
  readonly tableChildTypes = TABLE_CHILD_TYPES;
  readonly buttonStyleOptions = BUTTON_STYLE_OPTIONS;
  readonly isChoiceType = isChoiceType;
  readonly codeLanguages = codeLanguages;

  slugify(text: string): string {
    return text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '_').replace(/^-+|-+$/g, '');
  }

  stringifyJson(value: any) {
    return JSON.stringify(value ?? {}, null, 2);
  }

  toNumber(value: any) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
}
