import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentField, PALETTE_ITEMS } from '../../../models/document.model';
import { VF_REGEX_PRESET_OPTIONS } from '../../../utils/regex-presets';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfFieldEdits } from './field-edits';
import { isTableField } from '../../../utils/field-options';
import { TOTAL_TYPES } from '../../../utils/number-fields';
import { VF_TABLE_PAGINATION, tablePageSize, tablePaginates } from '../../../table-pagination';
import { VF_TABLE_SEARCH, tableSearches } from '../../../table-search';
import { VfFieldTypeOptions } from './field-type-options.component';
import { VfDefaultValueInput } from './default-value-input.component';
import { VfFetchFromInput } from './fetch-from-input.component';
import { VF_TEXT_HIGHLIGHTS } from '../../../text-highlights';

/** Properties of the selected field: label, type, type options, flags, rules and script help. */
@Component({
  selector: 'vf-field-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfFieldTypeOptions, VfDefaultValueInput, VfFetchFromInput],
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './field-panel.component.html'
})
export class VfFieldPanel {
  readonly edits = inject(VfFieldEdits);
  readonly state = this.edits.state;
  readonly field = this.edits.field;
  readonly regexPresets = VF_REGEX_PRESET_OPTIONS;
  private readonly paginationDefaults = inject(VF_TABLE_PAGINATION);
  private readonly searchDefault = inject(VF_TABLE_SEARCH);
  readonly isTable = computed(() => isTableField(this.field()?.fieldtype));
  /** The field's own choice, or the host default it follows until switched. */
  readonly paginates = computed(() => { const f = this.field(); return !!f && tablePaginates(f, this.paginationDefaults); });
  readonly pageSize = computed(() => { const f = this.field(); return f ? tablePageSize(f, this.paginationDefaults) : 0; });

  readonly searches = computed(() => { const f = this.field(); return !!f && tableSearches(f, this.searchDefault); });

  toggleSearch() {
    this.edits.update('searchable', !this.searches());
  }

  togglePagination() {
    this.edits.update('pagination', !this.paginates());
  }

  setPageSize(value: unknown) {
    const size = Math.floor(Number(value));
    this.edits.update('page_size', Number.isFinite(size) && size >= 1 ? size : undefined);
  }
  readonly fieldTypeDescription = computed(() => {
    const type = this.field()?.fieldtype;
    return PALETTE_ITEMS.find(item => item.fieldtype === (type === 'Table' ? 'JSONTable' : type))?.desc || '';
  });
  readonly textHighlights = inject(VF_TEXT_HIGHLIGHTS);
  readonly toggles: Array<{ label: string; prop: keyof DocumentField }> = [
    { label: 'Mandatory / Required', prop: 'mandatory' },
    { label: 'Indexed', prop: 'indexed' },
    { label: 'In List View', prop: 'in_list_view' },
    { label: 'Unique', prop: 'unique' },
    { label: 'No Copy', prop: 'no_copy' },
    { label: 'Virtual', prop: 'virtual' },
    { label: 'Hidden', prop: 'hidden' },
    { label: 'Hide Label', prop: 'hide_label' },
    { label: 'Read Only', prop: 'read_only' },
    { label: 'Hide When Printing', prop: 'print_hide' },
  ];
  readonly totalToggle = computed(() => TOTAL_TYPES.has(this.field()?.fieldtype ?? ''));
}
