import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule, CdkDropList, CdkDrag, CdkDragDrop, transferArrayItem, moveItemInArray } from '@angular/cdk/drag-drop';
import { DocumentField, FieldType, DocumentColumn, DocumentSection } from '../../models/document.model';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfUtilityService } from '../../services/app-utility.service';
import { VfIconButton } from '../shared/icon-button.component';

@Component({
  selector: 'vf-canvas-column',
  standalone: true,
  imports: [CommonModule, DragDropModule, VfIconButton],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div
      cdkDropList
      [id]="dropListId"
      [cdkDropListData]="{ sectionId: section.id, colId: column.id }"
      [cdkDropListConnectedTo]="connectedLists"
      (cdkDropListDropped)="onDrop($event)"
      class="min-h-[140px] p-4 flex flex-col gap-3 transition-colors duration-200"
      [ngClass]="{ 'bg-vf-neutral-50/30': !column.fields.length }"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-vf-neutral-400">
          Column {{ section.columns.indexOf(column) + 1 }}
        </span>
        @if (canRemoveColumn()) {
          <vf-icon-button
            title="Delete column"
            (pressed)="removeColumn($event)"
            tone="danger"
            [soft]="true"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </vf-icon-button>
        }
      </div>

      @if (column.fields.length === 0) {
        <div class="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-vf-neutral-200 rounded-xl py-8 px-4 text-center group-hover:border-vf-primary-200 transition-colors">
          <div class="w-10 h-10 rounded-full bg-vf-neutral-50 flex items-center justify-center mb-2">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-vf-neutral-300"><path d="M12 5v14M5 12h14"/></svg>
          </div>
          <p class="text-[11px] font-medium text-vf-neutral-400 uppercase tracking-wider">Drop fields here</p>
        </div>
      }

      @for (field of column.fields; track field.id) {
        <div
          cdkDrag
          [cdkDragData]="field"
          [cdkDragDisabled]="!state.canEditField(field.id)"
          (click)="selectField($event, field)"
          class="group relative border rounded-xl p-3 shadow-xs hover:shadow-md hover:border-vf-primary-400 transition-all active:ring-2 active:ring-vf-primary-500/10"
          [ngClass]="[
            isSelected(field) ? 'border-vf-primary-500 ring-2 ring-vf-primary-500/10' : 'border-vf-neutral-200',
            !state.canEditField(field.id) ? 'cursor-pointer bg-vf-neutral-50'
              : field.read_only ? 'cursor-grab active:cursor-grabbing bg-vf-warning-50 border-dashed' : 'cursor-grab active:cursor-grabbing bg-vf-surface',
            state.isCustomizing() && state.canEditField(field.id) ? 'border-l-4 border-l-vf-primary-500' : ''
          ]"
          [attr.data-vf-locked]="state.canEditField(field.id) ? null : 'true'"
        >
          <!-- Field Metadata -->
          <div class="flex items-center gap-2 mb-2">
            <span class="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full"
              [ngClass]="isSelected(field) ? 'bg-vf-primary-100 text-vf-primary-700' : 'bg-vf-neutral-100 text-vf-neutral-500'">
              {{ field.fieldtype }}
            </span>
            @if (state.isCustomizing()) {
              <span class="text-[9px] font-mono text-vf-neutral-400 truncate max-w-[140px]">{{ field.fieldname }}</span>
              <span class="flex-1"></span>
              @if (field.custom) {
                <span class="vf-custom-badge text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
                  [ngClass]="state.canEditField(field.id) ? 'bg-vf-primary-600 text-white' : 'bg-vf-neutral-200 text-vf-neutral-600'"
                  [title]="field.custom.owner">{{ field.custom.label || field.custom.owner }}</span>
              }
              @if (!state.canEditField(field.id)) {
                <svg class="text-vf-neutral-400 shrink-0" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" role="img" aria-label="Locked"><title>Locked</title><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
              }
            } @else if (!state.canEditField(field.id)) {
              <span class="text-[9px] font-mono text-vf-neutral-400 truncate max-w-[140px]" data-vf-fieldname>{{ field.fieldname }}</span>
              <span class="flex-1"></span>
              <svg class="text-vf-neutral-400 shrink-0" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" role="img" aria-label="Set by the system"><title>Set by the system; it cannot change here</title><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            } @else {
              <!-- The fieldname is what scripts, APIs and data use; the internal id is only on hover. -->
              <span class="text-[9px] font-mono text-vf-neutral-400 truncate max-w-[140px]" data-vf-fieldname
                [title]="'id: ' + field.id">{{ field.fieldname }}</span>
            }
          </div>

          <!-- Field Main View -->
          <div class="space-y-1.5">
            <div class="flex items-start justify-between">
              <label class="text-xs font-bold text-vf-neutral-700 flex items-center gap-1.5">
                {{ field.label || 'Untitled Field' }}
                @if (field.mandatory) { <span class="text-vf-danger-500">*</span> }
              </label>
            </div>

            <!-- Field Mock -->
             @if (field.fieldtype === 'Button') {
               <div class="py-1">
                 <button [class]="'w-full py-1.5 rounded-lg text-[11px] font-bold ' + getButtonClass(field.options)">
                   {{ field.label }}
                 </button>
               </div>
             } @else if (field.fieldtype === 'Check') {
               <div class="flex items-center gap-2 py-1">
                 <div class="w-4 h-4 border-2 border-vf-neutral-200 rounded-sm"></div>
                 <span class="text-[11px] text-vf-neutral-400">Toggle</span>
               </div>
             } @else {
               <div class="h-9 w-full bg-vf-neutral-50 border border-vf-neutral-100 rounded-lg flex items-center px-3">
                 <span class="text-[11px] text-vf-neutral-400 italic">
                   {{ field.placeholder || 'No placeholder...' }}
                 </span>
               </div>
             }

             @if (field.description) {
               <p class="text-[10px] text-vf-neutral-400 leading-tight italic">{{ field.description }}</p>
             }
          </div>

          <!-- Quick Actions -->
          <div class="mt-3 pt-2 border-t border-vf-neutral-50 flex items-center justify-between">
            <div class="flex gap-1.5">
               @if (field.hidden) {
                 <div class="w-2 h-2 rounded-full bg-vf-neutral-300" title="Hidden"></div>
               }
               @if (field.read_only) {
                 <div class="w-2 h-2 rounded-full bg-vf-warning-400" title="Read Only"></div>
               }
               @if (field.depends_on) {
                 <div class="w-2 h-2 rounded-full bg-vf-primary-400" title="Has Logic"></div>
               }
            </div>
            
            @if (state.canEditField(field.id)) {
              <vf-icon-button
                title="Delete field"
                (pressed)="removeField($event, field.id)"
                tone="danger"
                [soft]="true"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
              </vf-icon-button>
            }
          </div>

          <!-- Drag Placeholder -->
          <div *cdkDragPlaceholder class="bg-vf-primary-50 border-2 border-dashed border-vf-primary-200 rounded-xl h-24"></div>
        </div>
      }
    </div>
  `,
})
export class VfCanvasColumn {
  @Input() section!: DocumentSection;
  @Input() column!: DocumentColumn;
  @Input() dropListId!: string;
  @Input() connectedLists: string[] = [];
  @Input() isLast = false;

  readonly state = inject(VfBuilderState);
  private utils = inject(VfUtilityService);

  isSelected(field: DocumentField) {
    return this.state.selectedFieldId() === field.id;
  }

  selectField(e: MouseEvent, field: DocumentField) {
    e.stopPropagation();
    this.state.selectField(field.id);
  }

  removeField(e: Event, id: string) {
    e.stopPropagation();
    this.state.removeField(id);
  }

  canRemoveColumn() {
    return this.section.columns.length > 1 && this.state.canEditSection(this.section.id);
  }

  removeColumn(e?: Event) {
    e?.stopPropagation();
    const fieldCount = this.column.fields.length;
    if (fieldCount === 0) {
      this.state.removeColumn(this.section.id, this.column.id);
      return;
    }

    this.utils.confirm(
      `This column contains ${fieldCount} field${fieldCount === 1 ? '' : 's'}. Deleting the column will permanently remove those fields.`,
      () => this.state.removeColumn(this.section.id, this.column.id)
    );
  }

  getButtonClass(style?: string): string {
    const map: Record<string, string> = {
      primary: 'bg-vf-primary-600 text-white',
      secondary: 'bg-vf-neutral-100 text-vf-neutral-700 border border-vf-neutral-300',
      danger: 'bg-vf-danger-500 text-white',
      ghost: 'bg-transparent text-vf-primary-600 border border-vf-primary-300',
    };
    return map[style ?? 'primary'] ?? map['primary'];
  }


  onDrop(event: CdkDragDrop<any>) {
    const { container, previousContainer, currentIndex, previousIndex, item } = event;

    // Target column data
    const to = container.data as { sectionId: string; colId: string };

    // 1. Dropped from the palette (id: 'palette-list')
    if (this.state.isSectionLocked(to.sectionId)) return;
    if (previousContainer.id === 'palette-list') {
      // The palette data is a PaletteItem object
      const fieldType = (item.data.fieldtype || item.data) as FieldType;
      this.state.addField(to.sectionId, to.colId, fieldType, currentIndex);
      return;
    }

    // 2. Moved within same column or between columns
    // We expect { sectionId, colId } in previousContainer.data
    const from = previousContainer.data as { sectionId: string; colId: string };
    if (!from) return; // Safety check

    this.state.moveField(
      from.sectionId, from.colId, previousIndex,
      to.sectionId, to.colId, currentIndex
    );
  }
}
