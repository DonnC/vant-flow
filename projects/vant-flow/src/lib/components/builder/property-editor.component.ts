import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfFieldEdits } from './properties/field-edits';
import { VfFormSettingsPanel } from './properties/form-settings-panel.component';
import { VfFieldPanel } from './properties/field-panel.component';
import { VfSectionPanel } from './properties/section-panel.component';
import { VfStepPanel } from './properties/step-panel.component';

/** The builder's right-hand panel: shows the settings of whatever is selected. */
@Component({
  selector: 'vf-property-editor',
  standalone: true,
  imports: [VfFormSettingsPanel, VfFieldPanel, VfSectionPanel, VfStepPanel],
  providers: [VfFieldEdits],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="flex flex-col h-full">
      <div class="px-4 py-3 border-b border-vf-neutral-100">
        <p class="text-[10px] font-semibold uppercase tracking-widest text-vf-neutral-400">Properties</p>
      </div>
      @if (state.showFormSettings()) {
        <vf-form-settings-panel></vf-form-settings-panel>
      } @else if (state.selectedField()) {
        <vf-field-panel></vf-field-panel>
      } @else if (state.selectedSection()) {
        <vf-section-panel></vf-section-panel>
      } @else if (state.selectedStep()) {
        <vf-step-panel></vf-step-panel>
      }
    </div>
  `
})
export class VfPropertyEditor {
  readonly state = inject(VfBuilderState);
  /** Field edits shared with the panels; also the entry point tests and hosts use. */
  readonly edits = inject(VfFieldEdits);
}
