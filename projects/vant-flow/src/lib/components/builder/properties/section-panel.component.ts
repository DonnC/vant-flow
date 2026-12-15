import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfBuilderState } from '../../../services/builder-state.service';
import { VfUtilityService } from '../../../services/app-utility.service';
import { VfUiPrimitivesModule } from '../../../ui/ui-primitives.module';
import { VfToggleCard } from '../shared/toggle-card.component';
import { VfEyebrow } from '../../shared/eyebrow.component';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Properties of the selected section: label, columns, collapsing and removal. */
@Component({
  selector: 'vf-section-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfToggleCard, VfEyebrow],
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './section-panel.component.html'
})
export class VfSectionPanel {
  readonly state = inject(VfBuilderState);
  private readonly utils = inject(VfUtilityService);
  readonly section = this.state.selectedSection;

  updateSectionColumns(columnsCount: 1 | 2) {
    const section = this.section();
    if (!section || section.columns_count === columnsCount) return;
    const removedFields = section.columns.slice(columnsCount).reduce((count, column) => count + column.fields.length, 0);
    if (columnsCount < section.columns.length && removedFields > 0) {
      const discarded = section.columns.length - columnsCount > 1 ? 'columns' : 'column';
      this.utils.confirm(
        `Switching to ${plural(columnsCount, 'column')} will permanently remove ${plural(removedFields, 'field')} from the discarded ${discarded}.`,
        () => this.state.updateSectionColumns(section.id, columnsCount)
      );
      return;
    }
    this.state.updateSectionColumns(section.id, columnsCount);
  }

  deleteSection() {
    const section = this.section();
    if (!section) return;
    const fieldCount = section.columns.reduce((count, column) => count + column.fields.length, 0);
    if (fieldCount === 0) {
      this.state.removeSection(section.id);
      return;
    }
    this.utils.confirm(
      `This section contains ${plural(fieldCount, 'field')}. Deleting it will permanently remove them from the form.`,
      () => this.state.removeSection(section.id)
    );
  }
}
