import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { PALETTE_ITEMS, PaletteItem } from '../../models/document.model';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfDashedAction } from '../shared/dashed-action.component';
import { VfEyebrow } from '../shared/eyebrow.component';

@Component({
  selector: 'vf-palette',
  standalone: true,
  imports: [CommonModule, DragDropModule, VfDashedAction, VfEyebrow],
  changeDetection: ChangeDetectionStrategy.Eager,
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
              role="button"
              tabindex="0"
              [attr.title]="'Add ' + item.label + ' (click, or drag into place)'"
              [attr.aria-label]="'Add ' + item.label"
              [attr.data-vf-palette-item]="item.fieldtype"
              (cdkDragEnded)="dragEndedAt = now()"
              (click)="add(item.fieldtype)"
              (keydown.enter)="add(item.fieldtype)"
              (keydown.space)="$event.preventDefault(); add(item.fieldtype)"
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

  private readonly state = inject(VfBuilderState);

  noEnter() { return false; }

  /** When the last drag ended; the click a browser may fire after it is not a second add. */
  dragEndedAt = 0;

  now() { return Date.now(); }

  /** Click or keyboard: the field goes below the selected field, or at the end of the form. */
  add(fieldtype: PaletteItem['fieldtype']) {
    if (Date.now() - this.dragEndedAt < 400) return;
    if (fieldtype === 'Section Break') {
      this.state.addSection();
    } else if (fieldtype !== 'Column Break') {
      this.state.addFieldAtSelection(fieldtype);
    }
  }

  addSection() {
    // This builder's own state, so another builder on the page is not affected.
    this.state.addSection();
  }
}
