import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableColumnDef } from '../../../models/document.model';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfChoiceGroup } from '../shared/choice-group.component';
import { codeLanguages, FilterPreset, isChoiceType, sameFilters, TABLE_CHILD_TYPES, VfFieldEdits } from './field-edits';
import { BUTTON_STYLE_OPTIONS } from './form-settings-panel.component';
import { VfDefaultValueInput } from './default-value-input.component';
import { VfFetchFromInput } from './fetch-from-input.component';

/** Settings that only some field types have: choices, links, files, button style, code, HTML and table columns. */
@Component({
  selector: 'vf-field-type-options',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfChoiceGroup, VfDefaultValueInput, VfFetchFromInput],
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

  /** Link columns another column of the same table can fetch from. */
  linkColumns(column: TableColumnDef): TableColumnDef[] {
    return (this.field()?.table_fields ?? []).filter(other => other.fieldtype === 'Link' && other.id !== column.id);
  }

  /** Limits the host offers for the Link's target document. */
  linkPresets(): FilterPreset[] {
    const target = this.field()?.options;
    return this.edits.documentOptions().find(option => option.value === target)?.filterPresets ?? [];
  }

  /** Which preset the Link uses: its index, -1 for none, -2 for limits set another way. */
  chosenPreset(): number {
    const filters = this.field()?.link_config?.filters;
    if (!filters || !Object.keys(filters).length) return -1;
    const index = this.linkPresets().findIndex(preset => sameFilters(preset.filters, filters));
    return index >= 0 ? index : -2;
  }

  /** The Link's limits as words, such as "is_group = 1". */
  filtersText(): string {
    return Object.entries(this.field()?.link_config?.filters ?? {}).map(([key, value]) => `${key} = ${value}`).join(' and ');
  }

  choosePreset(index: number) {
    const preset = this.linkPresets()[Number(index)];
    this.edits.updateLinkConfig({ filters: preset ? { ...preset.filters } : {} });
  }

  stringifyJson(value: any) {
    return JSON.stringify(value ?? {}, null, 2);
  }

  toNumber(value: any) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
}
