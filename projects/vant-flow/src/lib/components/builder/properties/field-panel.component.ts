import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentField, PALETTE_ITEMS } from '../../../models/document.model';
import { VF_REGEX_PRESET_OPTIONS } from '../../../utils/regex-presets';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfFieldEdits } from './field-edits';
import { VfFieldTypeOptions } from './field-type-options.component';

/** Properties of the selected field: label, type, type options, flags, rules and script help. */
@Component({
  selector: 'vf-field-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfFieldTypeOptions],
  host: { style: 'display: contents' },
  templateUrl: './field-panel.component.html'
})
export class VfFieldPanel {
  readonly edits = inject(VfFieldEdits);
  readonly state = this.edits.state;
  readonly field = this.edits.field;
  readonly regexPresets = VF_REGEX_PRESET_OPTIONS;
  readonly fieldTypeDescription = computed(() => {
    const type = this.field()?.fieldtype;
    return PALETTE_ITEMS.find(item => item.fieldtype === (type === 'Table' ? 'JSONTable' : type))?.desc || '';
  });
  readonly toggles: Array<{ label: string; prop: keyof DocumentField }> = [
    { label: 'Mandatory / Required', prop: 'mandatory' },
    { label: 'Indexed', prop: 'indexed' },
    { label: 'In List View', prop: 'in_list_view' },
    { label: 'Unique', prop: 'unique' },
    { label: 'Virtual', prop: 'virtual' },
    { label: 'Hidden', prop: 'hidden' },
    { label: 'Read Only', prop: 'read_only' },
  ];
}
