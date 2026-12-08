import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { PALETTE_ITEMS, FieldType } from '../../models/document.model';
import { VfDashedAction } from '../shared/dashed-action.component';
import { VfEyebrow } from '../shared/eyebrow.component';

@Component({
  selector: 'vf-palette',
  standalone: true,
  imports: [CommonModule, DragDropModule, VfDashedAction, VfEyebrow],
  template: `
    <div class="flex flex-col h-full bg-vf-surface">
      <div class="flex-1 overflow-y-auto px-3 py-3 custom-scrollbar">
        <div class="flex items-center gap-2 mb-3 px-1">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="text-vf-primary-600"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
          <vf-eyebrow label="Field Palette"></vf-eyebrow>
        </div>
        
        <div 
          cdkDropList
          id="palette-list"
          [cdkDropListData]="paletteItems"
          [cdkDropListConnectedTo]="connectedLists"
          [cdkDropListEnterPredicate]="noEnter"
          [cdkDropListSortingDisabled]="true"
          class="flex flex-col gap-1 pb-6"
        >
          @for (item of paletteItems; track item.fieldtype) {
            <div 
              cdkDrag
              [cdkDragData]="item"
              class="group flex items-center gap-2.5 h-8 px-2 border border-vf-neutral-200 rounded-md cursor-grab active:cursor-grabbing hover:bg-vf-primary-50 hover:border-vf-primary-300 transition-colors"
            >
              <div class="w-4 h-4 shrink-0 flex items-center justify-center">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="text-vf-neutral-500 group-hover:text-vf-primary-600">
                  <path [attr.d]="item.icon"></path>
                </svg>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="text-xs font-medium text-vf-neutral-700">{{ item.label }}</span>
              </div>

              <ng-template cdkDragPreview>
                <div class="flex items-center gap-2.5 h-9 px-3 min-w-[180px] bg-vf-surface border border-vf-primary-200 rounded-md shadow-lg cursor-grabbing">
                  <div class="w-4 h-4 shrink-0 flex items-center justify-center">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="text-vf-primary-600">
                      <path [attr.d]="item.icon"></path>
                    </svg>
                  </div>
                  <div class="flex flex-col min-w-0">
                    <span class="text-xs font-medium text-vf-neutral-700">{{ item.label }}</span>
                  </div>
                </div>
              </ng-template>

              <div *cdkDragPlaceholder class="h-0 overflow-hidden opacity-0 border-0 p-0 m-0"></div>
            </div>
          }
        </div>
      </div>

      <div class="p-3 border-t border-vf-neutral-100 bg-vf-neutral-50/50">
        <vf-dashed-action label="Add Section" [compact]="true" (pressed)="addSection()"></vf-dashed-action>
      </div>
    </div>
  `,
})
export class VfPalette {
  @Input() connectedLists: string[] = [];
  paletteItems = PALETTE_ITEMS;

  noEnter() { return false; }

  addSection() {
    // Will be handled by BuilderStateService directly via parent
    document.dispatchEvent(new CustomEvent('add-section'));
  }
}
