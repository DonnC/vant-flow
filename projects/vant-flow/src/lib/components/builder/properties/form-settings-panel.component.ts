import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfBuilderState } from '../../../services/builder-state.service';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfChoiceGroup, VfChoiceOption } from '../shared/choice-group.component';
import { VfToggleCard } from '../shared/toggle-card.component';
import { VfEyebrow } from '../../shared/eyebrow.component';

export const BUTTON_STYLE_OPTIONS: VfChoiceOption<string>[] = ['primary', 'secondary', 'danger', 'ghost'].map(value => ({ value, label: value }));

const INTRO_PREVIEW_CLASSES: Record<string, string> = {
  blue: 'bg-vf-info-50 text-vf-info-600',
  orange: 'bg-vf-warning-50 text-vf-warning-600',
  red: 'bg-vf-danger-50 text-vf-danger-600',
  green: 'bg-vf-success-50 text-vf-success-600',
  yellow: 'bg-vf-warning-50 text-vf-warning-600',
  gray: 'bg-vf-neutral-100 text-vf-neutral-600'
};

/** Whole-form settings: name, flow, intro banner and the submit button. */
@Component({
  selector: 'vf-form-settings-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfChoiceGroup, VfToggleCard, VfEyebrow],
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './form-settings-panel.component.html'
})
export class VfFormSettingsPanel {
  readonly state = inject(VfBuilderState);
  readonly formFlowOptions: VfChoiceOption[] = [
    { value: 'continuous', label: 'Continuous' }, { value: 'tabs', label: 'Tabs' }, { value: 'stepper', label: 'Guided steps' }
  ];
  readonly actionButtonIds: Array<'submit'> = ['submit'];
  readonly buttonStyleOptions = BUTTON_STYLE_OPTIONS;
  readonly introColors: Array<'blue' | 'orange' | 'red' | 'green' | 'yellow' | 'gray'> = ['blue', 'orange', 'red', 'green', 'yellow', 'gray'];

  getActionConfig(id: string) {
    return (this.state.document().actions as any)?.[id];
  }

  getIntroPreviewClass(color: string) {
    return INTRO_PREVIEW_CLASSES[color];
  }
}
