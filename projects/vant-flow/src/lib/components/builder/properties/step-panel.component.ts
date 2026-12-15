import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfBuilderState } from '../../../services/builder-state.service';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfEyebrow } from '../../shared/eyebrow.component';

/** Properties of the selected step in a guided form. */
@Component({
  selector: 'vf-step-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfEyebrow],
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './step-panel.component.html'
})
export class VfStepPanel {
  readonly state = inject(VfBuilderState);
  readonly step = this.state.selectedStep;
}
