import { Component, Input, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div 
      (click)="selectSection($event)"
      class="border rounded-xl bg-vf-surface shadow-xs overflow-hidden mb-4 transition-all duration-200"
      [ngClass]="isSelected() ? 'border-vf-primary-500 ring-2 ring-vf-primary-500/10' : 'border-vf-neutral-200'"
    >
      <!-- Section Header -->
      <div class="flex items-center gap-2 px-4 py-2.5 bg-vf-neutral-50 border-b border-vf-neutral-200">
        <div class="w-2 h-2 rounded-full bg-vf-primary-400 shrink-0"></div>
        @if (editing() && canEdit()) {
          <input
            #labelInput
            class="flex-1 text-sm font-medium bg-transparent border-none outline-hidden text-vf-neutral-700"
            [(ngModel)]="editValue"
            (blur)="saveLabel()"
            (keydown.enter)="saveLabel()"
          />
        } @else {
          <span
            class="flex-1 text-sm font-semibold text-vf-neutral-700"
            [class.cursor-text]="canEdit()"
            (dblclick)="startEdit()"
          >{{ section.label || 'Untitled Section' }}</span>
        }
        @if (section.custom) {
          <span class="vf-custom-badge text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
            [ngClass]="canEdit() ? 'bg-vf-primary-600 text-white' : 'bg-vf-neutral-200 text-vf-neutral-600'"
            [title]="section.custom.owner">{{ section.custom.label || section.custom.owner }}</span>
        }
        @if (!canEdit()) {
          <svg class="text-vf-neutral-400 shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" role="img" aria-label="Locked"><title>Locked</title><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
        }
        <!-- Column controls -->
        @if (canEdit()) {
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
        }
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

  canEdit() { return this.state.canEditSection(this.section.id); }

  selectSection(e: Event) {
    e.stopPropagation();
    this.state.selectSection(this.section.id);
  }

  startEdit() {
    if (!this.canEdit()) return;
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
