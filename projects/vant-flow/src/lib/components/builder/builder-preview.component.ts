import { Component, inject, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfRenderer } from '../form-renderer/form-renderer.component';
import { VfEyebrow } from '../shared/eyebrow.component';
import { VfPreviewMetadataDraft } from './preview-metadata';

/** The builder's preview mode: the live form with scripts, test metadata and the last submitted payload. */
@Component({
  selector: 'vf-builder-preview',
  standalone: true,
  imports: [CommonModule, FormsModule, VfRenderer, VfEyebrow],
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './builder-preview.component.html'
})
export class VfBuilderPreview {
  readonly state = inject(VfBuilderState);
  @Input({ required: true }) metadata!: VfPreviewMetadataDraft;
  lastSubmittedData: any = null;

  onFormAction(event: any) {
    this.lastSubmittedData = event?.data ?? event;
  }
}
