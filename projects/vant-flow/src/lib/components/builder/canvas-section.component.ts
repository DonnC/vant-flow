import { Component, Input, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { DocumentSection } from '../../models/document.model';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfUtilityService } from '../../services/app-utility.service';
import { VfCanvasColumn } from './canvas-column.component';
import { VfUiPrimitivesModule } from '../../ui/ui-primitives.module';
import { VfIconButton } from '../shared/icon-button.component';

@Component({
  selector: 'vf-canvas-section',
  standalone: true,
  imports: [CommonModule, FormsModule, DragDropModule, VfCanvasColumn, VfUiPrimitivesModule, VfIconButton],
  template: `
    <div 
      (click)="selectSection($event)"
      class="border rounded-xl bg-vf-surface shadow-sm overflow-hidden mb-4 transition-all duration-200"
      [ngClass]="isSelected() ? 'border-vf-primary-500 ring-2 ring-vf-primary-500/10' : 'border-vf-neutral-200'"
    >
      <!-- Section Header -->
      <div class="flex items-center gap-2 px-4 py-2.5 bg-vf-neutral-50 border-b border-vf-neutral-200">
        <div class="w-2 h-2 rounded-full bg-vf-primary-400 shrink-0"></div>
        @if (editing()) {
          <input
            #labelInput
            class="flex-1 text-sm font-medium bg-transparent border-none outline-none text-vf-neutral-700"
            [(ngModel)]="editValue"
            (blur)="saveLabel()"
            (keydown.enter)="saveLabel()"
          />
        } @else {
          <span
            class="flex-1 text-sm font-semibold text-vf-neutral-700 cursor-text"
            (dblclick)="startEdit()"
          >{{ section.label || 'Untitled Section' }}</span>
        }
        <!-- Column controls -->
        <div class="flex items-center gap-1 ml-2">
          <button
            (click)="addColumn()"
            class="vf-btn vf-btn--ghost vf-btn--sm px-2 text-xs"
            title="Add Column"
          >+ Col</button>
          <vf-icon-button
            title="Delete section"
            tone="danger"
            [soft]="true"
            (pressed)="removeSection()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
            </svg>
          </vf-icon-button>
        </div>
      </div>

      <!-- Columns -->
      <div class="flex divide-x divide-vf-neutral-100">
        @for (col of section.columns; track col.id; let last = $last) {
          <vf-canvas-column
            class="flex-1"
            [section]="section"
            [column]="col"
            [dropListId]="col.id"
            [connectedLists]="getConnectedLists()"
            [isLast]="last"
          ></vf-canvas-column>
        }
      </div>
    </div>
  `
})
export class VfCanvasSection {
  @Input() section!: DocumentSection;
  @Input() allColumnIds: string[] = [];

  private state = inject(VfBuilderState);
  private utils = inject(VfUtilityService);
  editing = signal(false);
  editValue = '';

  isSelected = computed(() => this.state.selectedSectionId() === this.section.id);

  selectSection(e: Event) {
    e.stopPropagation();
    this.state.selectSection(this.section.id);
  }

  startEdit() {
    this.editValue = this.section.label ?? '';
    this.editing.set(true);
    setTimeout(() => (document.querySelector('input') as HTMLInputElement)?.focus(), 0);
  }

  saveLabel() {
    this.state.updateSectionLabel(this.section.id, this.editValue);
    this.editing.set(false);
  }

  addColumn() { this.state.addColumn(this.section.id); }
  removeSection() {
    const fieldCount = this.section.columns.reduce((count, column) => count + column.fields.length, 0);
    if (fieldCount === 0) {
      this.state.removeSection(this.section.id);
      return;
    }

    this.utils.confirm(
      `This section contains ${fieldCount} field${fieldCount === 1 ? '' : 's'}. Deleting it will permanently remove them from the form.`,
      () => this.state.removeSection(this.section.id)
    );
  }

  getConnectedLists() {
    return ['palette-list', ...this.allColumnIds];
  }
}
