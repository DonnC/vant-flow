import { Component, computed, inject, HostListener, OnInit, OnChanges, OnDestroy, SimpleChanges, signal, effect, untracked, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CdkDrag, CdkDropList, DragDropModule } from '@angular/cdk/drag-drop';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfUtilityService } from '../../services/app-utility.service';
import { VfPalette } from './field-palette.component';
import { VfCanvasSection } from './canvas-section.component';
import { VfPropertyEditor } from './property-editor.component';
import { VfScriptEditor } from './script-editor.component';
import { VfRenderer } from '../form-renderer/form-renderer.component';
import { DocumentDefinition, VfRuntimeMetadata } from '../../models/document.model';
import { VfCustomizationConflict, VfCustomizeConfig, VfFormCustomization } from '../../utils/form-customization';
import { VfUiPrimitivesModule } from '../../ui/ui-primitives.module';
import { VfDashedAction } from '../shared/dashed-action.component';
import { VfEmptyState } from '../shared/empty-state.component';
import { VfEyebrow } from '../shared/eyebrow.component';
import { VfIconButton } from '../shared/icon-button.component';
import { VfTopSheet } from '../shared/top-sheet.component';

type RightTab = 'properties' | 'script';

@Component({
  selector: 'vf-builder',
  standalone: true,
  providers: [VfBuilderState],
  imports: [
    CommonModule, FormsModule, DragDropModule,
    VfPalette, VfCanvasSection, VfPropertyEditor,
    VfScriptEditor, VfRenderer, VfUiPrimitivesModule,
    VfDashedAction, VfEmptyState, VfEyebrow, VfIconButton, VfTopSheet
  ],
  template: `
  <div class="flex flex-col h-full bg-vf-neutral-100 overflow-hidden">
    <!-- ── Top Toolbar ─────────────────────────────────────── -->
    <header class="z-30 h-12 border-b flex items-center px-4 gap-3 shrink-0 shadow-sm"
      [ngClass]="state.isCustomizing() ? 'bg-vf-primary-50 border-vf-primary-200' : 'bg-vf-surface border-vf-neutral-200'"
      [attr.data-vf-customizing]="state.isCustomizing() ? 'true' : null">
      <!-- Logo / Title -->
      <div class="flex items-center" role="img" aria-label="Vant Flow" title="Vant Flow">
        <div class="w-7 h-7 rounded-md bg-vf-primary-600 flex items-center justify-center shrink-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
          </svg>
        </div>
      </div>

      @if (state.customize(); as config) {
        <!-- Customize banner -->
        <div class="flex items-center gap-2 min-w-0" data-vf-customize-banner>
          <svg class="text-vf-primary-600 shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          <span class="text-xs font-bold uppercase tracking-wider text-vf-primary-700">Customizing</span>
          <span class="text-sm font-semibold text-vf-neutral-800 truncate">{{ config.title || state.document().name }}</span>
          <span class="vf-custom-badge text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-vf-primary-600 text-white" [title]="config.owner">{{ config.label || config.owner }}</span>
          @if (state.customizeConflicts().length) {
            <span class="flex items-center gap-1 text-xs font-semibold text-vf-warning-700 px-2 py-0.5 rounded-full bg-vf-warning-100"
              data-vf-customize-conflicts [title]="conflictSummary()">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              {{ state.customizeConflicts().length }}
            </span>
          }
        </div>
      } @else {
      <!-- Document Name edit -->
      <input
        class="text-sm font-medium bg-transparent border-none outline-none text-vf-neutral-700 w-48
               hover:bg-vf-neutral-50 focus:bg-vf-surface focus:border focus:border-vf-neutral-200 focus:px-2 focus:rounded-md px-1 py-1 transition-all"
        [ngModel]="state.document().name"
        (ngModelChange)="state.setDocumentName($event)"
        placeholder="Document Name"
      >
      }

      <div class="flex-1"></div>

      <!-- Stats -->
      <span class="text-xs text-vf-neutral-400 hidden md:block">
        {{ fieldCount() }} fields &bull; {{ sectionCount() }} sections
      </span>

      <!-- Mode toggle -->
      <div class="flex items-center bg-vf-neutral-100 rounded-lg p-0.5 gap-0.5">
        <button
          (click)="setMode('builder')"
          class="px-3 py-1.5 text-xs font-medium rounded-md transition-all"
          [class.bg-vf-surface]="state.mode() === 'builder'"
          [class.shadow-sm]="state.mode() === 'builder'"
          [class.text-vf-neutral-900]="state.mode() === 'builder'"
          [class.text-vf-neutral-500]="state.mode() !== 'builder'"
        >
          <span class="flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6"/></svg>
            Builder
          </span>
        </button>
        <button
          (click)="setMode('preview')"
          class="px-3 py-1.5 text-xs font-medium rounded-md transition-all"
          [class.bg-vf-surface]="state.mode() === 'preview'"
          [class.shadow-sm]="state.mode() === 'preview'"
          [class.text-vf-neutral-900]="state.mode() === 'preview'"
          [class.text-vf-neutral-500]="state.mode() !== 'preview'"
        >
          <span class="flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            Preview
          </span>
        </button>
      </div>

      <!-- Host actions (for example Save), placed with an element marked vfBuilderActions -->
      <div class="flex items-center gap-2 empty:hidden" data-vf-builder-actions>
        <ng-content select="[vfBuilderActions]"></ng-content>
      </div>

      @if (state.isCustomizing()) {
        <vf-icon-button title="Exit customize" (pressed)="exitCustomize.emit()" data-vf-exit-customize>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </vf-icon-button>
      } @else {
      <!-- Import / Export -->
      <div class="flex items-center gap-2">
        <button (click)="showImport = !showImport" class="vf-btn vf-btn--ghost vf-btn--sm gap-1.5" [class.bg-vf-neutral-100]="showImport">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 10 12 15 7 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Import
        </button>
        <button (click)="showExport = !showExport" class="vf-btn vf-btn--sm gap-1.5" [class.bg-vf-neutral-100]="showExport">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export
        </button>
      </div>
      }
    </header>

    <!-- Global Import Overlay -->
    @if (showImport) {
      <vf-top-sheet
        title="Import Document Schema"
        description="Paste your previously exported Document JSON schema to load the builder state."
        (closed)="showImport = false">
          <textarea #importArea class="w-full h-64 bg-vf-neutral-50 border border-vf-neutral-200 rounded-lg p-4 font-mono text-xs focus:ring-2 focus:ring-vf-primary-500/20 focus:border-vf-primary-500 outline-none transition-all"
            placeholder='{ "name": "Form Name", "sections": [...] }'></textarea>
          <div class="flex justify-end gap-3">
            <button (click)="showImport = false" class="vf-btn">Cancel</button>
            <button (click)="handleImport(importArea.value)" class="vf-btn vf-btn--primary px-8">Load Schema</button>
          </div>
      </vf-top-sheet>
    }

    <!-- Global Export Overlay -->
    @if (showExport) {
      <vf-top-sheet
        title="Export Document Schema"
        description="Preview and copy your form schema, or download it as a JSON file."
        (closed)="showExport = false">
          <pre class="w-full h-64 overflow-auto bg-vf-neutral-900 text-vf-primary-300 rounded-lg p-4 font-mono text-[11px] select-all leading-relaxed">{{ state.document() | json }}</pre>
          <div class="flex justify-end gap-3">
            <button (click)="showExport = false" class="vf-btn">Close</button>
            <button (click)="downloadJson()" class="vf-btn vf-btn--primary px-8">Download JSON File</button>
          </div>
      </vf-top-sheet>
    }

    <!-- ── Main Layout ───────────────────────────────────── -->
    @if (state.mode() === 'builder') {
      <div class="flex flex-1 min-h-0 relative">
        <!-- LEFT: Field Palette -->
        <aside 
          class="shrink-0 bg-vf-surface border-r border-vf-neutral-200 flex flex-col overflow-hidden transition-all duration-300 ease-in-out relative group"
          [style.width.px]="leftSidebarVisible() ? 208 : 0"
        >
          <!-- Form Settings Trigger -->
          @if (!state.isCustomizing()) {
          <div class="px-3 py-4 border-b border-vf-neutral-100 shrink-0">
            <button 
              (click)="state.selectFormSettings()"
              class="w-full flex items-center justify-between px-3 py-2 rounded-lg transition-all group/btn"
              [class.bg-vf-primary-50]="state.showFormSettings()"
              [class.text-vf-primary-600]="state.showFormSettings()"
              [class.text-vf-neutral-500]="!state.showFormSettings()"
              [class.hover:bg-vf-neutral-50]="!state.showFormSettings()"
            >
              <div class="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="group-hover/btn:rotate-45 transition-transform duration-500">
                  <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                </svg>
                <span class="text-xs font-bold uppercase tracking-wider">Form Settings</span>
              </div>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="opacity-40"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
          }

          <vf-palette class="flex-1 overflow-hidden" [connectedLists]="allColumnIds()"></vf-palette>
          
          <!-- Collapse Toggle Left -->
          <button 
            (click)="leftSidebarVisible.set(!leftSidebarVisible())"
            class="absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-12 bg-vf-surface border border-vf-neutral-200 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-vf-neutral-50 transition-all shadow-sm z-10"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" [class.rotate-180]="!leftSidebarVisible()">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
        </aside>

        @if (!leftSidebarVisible()) {
          <button 
            (click)="leftSidebarVisible.set(true)"
            class="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-12 bg-vf-surface border border-l-0 border-vf-neutral-200 rounded-r-md flex items-center justify-center hover:bg-vf-neutral-50 transition-all shadow-sm z-20 group"
          >
            <div class="w-1 h-3 bg-vf-neutral-300 rounded-full group-hover:bg-vf-primary-400"></div>
          </button>
        }

        <!-- CENTER: Canvas -->
        <main class="flex-1 overflow-y-auto p-5">
          @if (state.document().is_stepper) {
            <!-- Stepper Builder View -->
            <div class="flex gap-4 h-full min-h-[500px]">
              <!-- Step List Sidebar -->
              <div class="w-48 shrink-0 flex flex-col gap-2">
                <div class="text-[10px] font-bold text-vf-neutral-400 uppercase tracking-widest px-2 mb-1">Steps</div>
                @for (step of state.document().steps; track step.id; let i = $index) {
                  <div 
                    (click)="state.selectStep(step.id)"
                    class="group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-all border"
                    [class.bg-vf-surface]="state.selectedStepId() === step.id"
                    [class.border-vf-primary-200]="state.selectedStepId() === step.id"
                    [class.shadow-sm]="state.selectedStepId() === step.id"
                    [class.bg-vf-neutral-50]="state.selectedStepId() !== step.id"
                    [class.border-transparent]="state.selectedStepId() !== step.id"
                  >
                    <div class="flex items-center gap-2 overflow-hidden">
                      <span class="text-[10px] font-mono text-vf-neutral-400 w-4">{{ i + 1 }}</span>
                      <span class="text-xs font-medium truncate" [class.text-vf-primary-600]="state.selectedStepId() === step.id">{{ step.title }}</span>
                    </div>
                    @if (!state.isCustomizing()) {
                    <vf-icon-button (pressed)="state.removeStep(step.id); $event.stopPropagation()" class="opacity-0 group-hover:opacity-100 transition-opacity" tone="danger">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </vf-icon-button>
                    }
                  </div>
                }
                <button (click)="state.addStep()" [hidden]="state.isCustomizing()" class="mt-2 text-[10px] font-bold text-vf-primary-500 hover:text-vf-primary-600 px-2 flex items-center gap-1">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  ADD STEP
                </button>
              </div>

              <!-- Step Content (Sections) -->
              <div class="flex-1 bg-vf-surface/50 rounded-xl border-2 border-dashed border-vf-neutral-200 p-4">
                @if (state.selectedStep()) {
                  @for (section of state.selectedStep()!.sections; track section.id) {
                    <vf-canvas-section
                      [section]="section"
                      [allColumnIds]="allColumnIds()"
                    ></vf-canvas-section>
                  }
                  <vf-dashed-action
                    [label]="'Add Section to ' + state.selectedStep()!.title"
                    [subtle]="true"
                    (pressed)="state.addSection(state.selectedStepId()!)">
                  </vf-dashed-action>
                } @else {
                  <div class="h-full flex flex-col items-center justify-center text-vf-neutral-400 text-sm italic">
                    Select a step to edit its contents
                  </div>
                }
              </div>
            </div>
          } @else {
            <!-- Legacy Flat Builder View -->
            @if (state.document().sections.length === 0) {
              <!-- Empty state -->
              <vf-empty-state
                title="Start Building"
                description="Add a Section from the left panel, then drag fields into it to build your form layout"
                actionLabel="Add First Section"
                iconPath="M3 3h18v18H3z | M9 9h6 | M9 12h6 | M9 15h4"
                (action)="addSection()">
              </vf-empty-state>
            } @else {
              @for (section of state.document().sections; track section.id) {
                <vf-canvas-section
                  [section]="section"
                  [allColumnIds]="allColumnIds()"
                ></vf-canvas-section>
              }
              <vf-dashed-action
                label="Add Section"
                [subtle]="true"
                (pressed)="addSection()">
              </vf-dashed-action>
            }
          }
        </main>

        <!-- RIGHT: Tools panel -->
        <div 
          class="w-1 cursor-col-resize hover:bg-vf-primary-500/50 transition-colors z-20 shrink-0"
          (mousedown)="startResize($event)"
          [class.bg-vf-primary-500]="isResizing()"
        ></div>

        @if (!rightSidebarVisible()) {
          <button 
            (click)="rightSidebarVisible.set(true)"
            class="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-12 bg-vf-surface border border-r-0 border-vf-neutral-200 rounded-l-md flex items-center justify-center hover:bg-vf-neutral-50 transition-all shadow-sm z-20 group"
          >
            <div class="w-1 h-3 bg-vf-neutral-300 rounded-full group-hover:bg-vf-primary-400"></div>
          </button>
        }

        <aside 
          class="shrink-0 bg-vf-surface border-l border-vf-neutral-200 flex flex-col overflow-hidden transition-all duration-300 ease-in-out relative group"
          [style.width.px]="rightSidebarVisible() ? sidebarWidth() : 0"
        >
          <!-- Collapse Toggle Right -->
          <button 
            (click)="rightSidebarVisible.set(!rightSidebarVisible())"
            class="absolute top-1/2 -left-3 -translate-y-1/2 w-6 h-12 bg-vf-surface border border-vf-neutral-200 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-vf-neutral-50 transition-all shadow-sm z-10"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" [class.rotate-180]="rightSidebarVisible()">
               <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
          <!-- Tab bar -->
          <div class="flex border-b border-vf-neutral-100 shrink-0">
            <button
              (click)="rightTab = 'properties'"
              class="flex-1 py-2.5 text-xs font-medium transition-colors"
              [class.text-vf-primary-600]="rightTab === 'properties'"
              [class.border-b-2]="rightTab === 'properties'"
              [class.border-vf-primary-500]="rightTab === 'properties'"
              [class.text-vf-neutral-400]="rightTab !== 'properties'"
            >Properties</button>
            @if (showScriptEditor && state.showFormSettings()) {
              <button
                (click)="rightTab = 'script'"
                class="flex-1 py-2.5 text-xs font-medium transition-colors border-l border-vf-neutral-100"
                [class.text-vf-primary-600]="rightTab === 'script'"
                [class.border-b-2]="rightTab === 'script'"
                [class.border-vf-primary-500]="rightTab === 'script'"
                [class.text-vf-neutral-400]="rightTab !== 'script'"
              >
                <span class="flex items-center justify-center gap-1">
                  Script
                  @if (state.activeClientScript().trim()) {
                    <span class="w-1.5 h-1.5 rounded-full bg-vf-success-400 inline-block"></span>
                  }
                </span>
              </button>
            }
          </div>

          <!-- Tab content -->
          <div class="flex-1 overflow-hidden">
            @if (rightTab === 'properties') {
              <vf-property-editor></vf-property-editor>
            } @else if (showScriptEditor) {
              <vf-script-editor></vf-script-editor>
            }
          </div>
        </aside>
      </div>
    } @else {
      <!-- PREVIEW MODE -->
      <div class="flex-1 overflow-y-auto bg-vf-neutral-50 flex flex-col items-center">
        <div class="w-full px-4 py-3 bg-vf-warning-50 border-b border-vf-warning-200 flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-vf-warning-600"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span class="text-xs font-medium text-vf-warning-700">Preview Mode — Client scripts are active. Changes made here won't affect the builder.</span>
        </div>
        
        <div class="w-full max-w-6xl px-4 pt-6">
          <div class="rounded-2xl border border-vf-info-200 bg-vf-surface shadow-sm overflow-hidden">
            <button
              type="button"
              class="w-full px-5 py-4 bg-vf-info-50/80 flex items-start justify-between gap-4 text-left transition-colors hover:bg-vf-info-50"
              aria-controls="preview-metadata-panel"
              [attr.aria-expanded]="previewMetadataExpanded()"
              (click)="togglePreviewMetadata()"
            >
              <div>
                <div class="flex items-center gap-3 flex-wrap">
                  <vf-eyebrow label="Test frm.metadata" tone="sky"></vf-eyebrow>
                  <vf-eyebrow label="Preview Only" tone="sky"></vf-eyebrow>
                </div>
                <p class="text-xs text-vf-info-900/80 mt-2">This JSON feeds <code>frm.metadata</code> in preview so scripts that depend on host metadata can run correctly. It is not saved to the schema or included in export.</p>
              </div>
              <div class="flex items-center gap-2 text-vf-info-700 pt-0.5 shrink-0">
                <span class="text-[11px] font-semibold uppercase tracking-[0.18em]">{{ previewMetadataExpanded() ? 'Collapse' : 'Expand' }}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="transition-transform" [class.rotate-180]="previewMetadataExpanded()"><path d="m6 9 6 6 6-6"/></svg>
              </div>
            </button>

            @if (previewMetadataExpanded()) {
              <div id="preview-metadata-panel" class="p-5 space-y-3 border-t border-vf-info-100">
                <textarea
                  class="w-full min-h-44 rounded-xl border bg-vf-neutral-950 text-vf-success-300 font-mono text-[11px] leading-relaxed p-4 outline-none transition-all"
                  [class.border-vf-danger-300]="previewMetadataError"
                  [class.focus:border-vf-danger-400]="previewMetadataError"
                  [class.border-vf-neutral-800]="!previewMetadataError"
                  [class.focus:border-vf-info-400]="!previewMetadataError"
                  [ngModel]="previewMetadataInput"
                  (ngModelChange)="onPreviewMetadataInput($event)"
                  placeholder="{&#10;  &quot;currentUser&quot;: { &quot;role&quot;: &quot;Manager&quot; }&#10;}">
                </textarea>

                @if (previewMetadataError) {
                  <div class="rounded-xl border border-vf-danger-200 bg-vf-danger-50 px-4 py-3 text-xs text-vf-danger-700">
                    {{ previewMetadataError }}
                  </div>
                } @else {
                  <div class="rounded-xl border border-vf-success-200 bg-vf-success-50 px-4 py-3 text-xs text-vf-success-700">
                    Preview is using the JSON above as the current runtime metadata object.
                  </div>
                }
              </div>
            }
          </div>
        </div>
        <vf-renderer
          class="w-full"
          [document]="state.document()"
          [metadata]="previewMetadataValue"
          [clientScript]="state.activeClientScript()"
          (formAction)="onFormAction($event)"></vf-renderer>

        @if (lastSubmittedData) {
          <div class="w-full max-w-3xl px-4 py-8 border-t border-vf-neutral-200 mt-auto bg-vf-surface shadow-inner animate-in slide-in-from-bottom-4 duration-300">
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-vf-success-500"></span>
                <h4 class="text-xs font-bold uppercase tracking-widest text-vf-neutral-400">Submission Payload (Live Simulation)</h4>
              </div>
              <button (click)="lastSubmittedData = null" class="text-[10px] text-vf-neutral-400 hover:text-vf-neutral-600 underline">Clear</button>
            </div>
            <pre class="w-full text-[11px] text-vf-success-600 font-mono bg-vf-neutral-50 p-4 rounded-lg border border-vf-neutral-200 overflow-auto max-h-64">{{ lastSubmittedData | json }}</pre>
          </div>
        }
      </div>
    }
  </div>
  `
})
export class VfBuilder implements OnInit, OnChanges, OnDestroy {
  /** Initial form schema to load into the builder. */
  @Input() initialSchema?: DocumentDefinition;
  /** Optional runtime-only metadata used while testing scripts in preview mode. */
  @Input() previewMetadata?: VfRuntimeMetadata;
  /** Optional detached script source resolved by the host rather than stored in the schema. */
  @Input() detachedClientScript?: string | null;
  /** When true, edits go to the detached script source instead of document.client_script. */
  @Input() useDetachedClientScript = false;
  /** Controls whether the form script editor tab is available in builder mode. Defaults to true. */
  @Input() showScriptEditor = true;

  /** Turns on customize mode: the original form is locked and only this owner's fields and sections change. */
  @Input() customize?: VfCustomizeConfig | null;
  /** This owner's saved customization, composed on top of `initialSchema` in customize mode. Its fieldnames are fixed. */
  @Input() customization?: VfFormCustomization | null;

  /** Emitted whenever the form schema is modified in the builder. */
  @Output() schemaChange = new EventEmitter<DocumentDefinition>();
  /** Emitted whenever the active client script changes. */
  @Output() clientScriptChange = new EventEmitter<string>();
  /** Customize mode: the owner's whole customization, emitted on every change. */
  @Output() customizationChange = new EventEmitter<VfFormCustomization>();
  /** Customize mode: the exit icon was pressed. */
  @Output() exitCustomize = new EventEmitter<void>();

  state = inject(VfBuilderState);
  utils = inject(VfUtilityService);
  rightTab: RightTab = 'properties';
  showImport = false;
  showExport = false;
  lastSubmittedData: any = null;
  previewMetadataValue: Record<string, any> = {};
  previewMetadataInput = this.stringifyPreviewMetadata(this.getDefaultPreviewMetadata());
  previewMetadataError: string | null = null;
  previewMetadataExpanded = signal(false);

  // Sidebar controls
  leftSidebarVisible = signal(true);
  rightSidebarVisible = signal(true);
  sidebarWidth = signal(288);
  isResizing = signal(false);
  private schemaStabilizeHandle: number | null = null;
  private lastCustomization: string | null = null;
  private lastBase: string | null = null;

  conflictSummary = computed(() => this.state.customizeConflicts().map(describeConflict).join('\n'));
  private readonly addSectionListener = () => this.addSection();

  constructor() {
    // Auto-focus properties tab when a field, section, or step is selected
    effect(() => {
      if (this.state.selectedFieldId() || this.state.selectedSectionId() || this.state.selectedStepId()) {
        this.rightTab = 'properties';
        this.rightSidebarVisible.set(true);
      }
    }, { allowSignalWrites: true });

    // Emit schema changes to parent; in customize mode, emit the owner's customization instead
    effect(() => {
      const doc = this.state.document();
      if (!this.state.isCustomizing()) {
        this.schemaChange.emit(doc);
        return;
      }
      const customization = untracked(() => this.state.currentCustomization());
      const serialized = JSON.stringify(customization);
      if (customization && serialized !== this.lastCustomization) {
        this.lastCustomization = serialized;
        this.customizationChange.emit(customization);
      }
    });

    effect(() => {
      this.clientScriptChange.emit(this.state.activeClientScript());
    });
  }

  allColumnIds = computed(() => {
    const doc = this.state.document();
    if (!doc.is_stepper) {
      return doc.sections.flatMap(s => s.columns.map(c => c.id));
    }
    // In stepper mode, ONLY connect to columns on the active/selected step
    const activeStep = this.state.selectedStep();
    if (!activeStep) return [];
    return activeStep.sections.flatMap(s => s.columns.map(c => c.id));
  });

  fieldCount = computed(() => {
    const doc = this.state.document();
    const sections = doc.is_stepper ? (doc.steps?.flatMap(s => s.sections) || []) : doc.sections;
    return sections.reduce((total, s) =>
      total + s.columns.reduce((ct, c) => ct + c.fields.length, 0), 0);
  });

  sectionCount = computed(() => {
    const doc = this.state.document();
    return doc.is_stepper ? (doc.steps?.reduce((acc, s) => acc + s.sections.length, 0) || 0) : doc.sections.length;
  });

  stepCount = computed(() => this.state.document().steps?.length || 0);

  ngOnInit() {
    this.applyInitialSchema(this.initialSchema);
    this.state.setScriptSourceMode(this.useDetachedClientScript);
    this.state.setDetachedClientScript(this.detachedClientScript);
    this.applyPreviewMetadataInput(this.previewMetadata ?? this.getDefaultPreviewMetadata());
    // listen for palette's section add shortcut
    document.addEventListener('add-section', this.addSectionListener);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['customize'] || changes['customization']) {
      // Re-compose when the host switches customize mode or passes back a saved customization (its names become fixed).
      this.applyInitialSchema(this.initialSchema, true);
    } else if (changes['initialSchema'] && changes['initialSchema'].currentValue) {
      const nextSchema = changes['initialSchema'].currentValue as DocumentDefinition;
      const changed = this.customize
        ? JSON.stringify(nextSchema) !== this.lastBase
        : !this.isSameDocument(this.state.document(), nextSchema);
      if (changed) {
        this.applyInitialSchema(nextSchema);
      }
    }
    if (changes['previewMetadata'] && !changes['previewMetadata'].firstChange) {
      this.applyPreviewMetadataInput(changes['previewMetadata'].currentValue ?? this.getDefaultPreviewMetadata());
    }
    if (changes['useDetachedClientScript'] && !changes['useDetachedClientScript'].firstChange) {
      this.state.setScriptSourceMode(!!changes['useDetachedClientScript'].currentValue);
    }
    if (changes['detachedClientScript'] && !changes['detachedClientScript'].firstChange) {
      this.state.setDetachedClientScript(changes['detachedClientScript'].currentValue);
    }
    if (changes['showScriptEditor'] && !this.showScriptEditor && this.rightTab === 'script') {
      this.rightTab = 'properties';
    }
  }

  ngOnDestroy() {
    document.removeEventListener('add-section', this.addSectionListener);
    this.clearSchemaStabilizeHandle();
  }

  setMode(mode: 'builder' | 'preview') {
    this.state.mode.set(mode);
    if (mode === 'builder') this.lastSubmittedData = null;
  }

  togglePreviewMetadata() {
    this.previewMetadataExpanded.update(expanded => !expanded);
  }

  onPreviewMetadataInput(value: string) {
    this.previewMetadataInput = value;
    this.parsePreviewMetadata(value);
  }

  addSection() { this.state.addSection(); }

  handleImport(json: string) {
    if (this.state.importDocument(json)) {
      this.showImport = false;
    } else {
      alert('Invalid JSON schema. Please check the format.');
    }
  }

  onFormAction(event: any) {
    this.lastSubmittedData = event?.data ?? event;
    console.log('[Preview Mode] Action Triggered:', event);
  }

  private applyPreviewMetadataInput(metadata: Record<string, any>) {
    const value = this.stringifyPreviewMetadata(metadata);
    this.previewMetadataInput = value;
    this.parsePreviewMetadata(value);
  }

  private parsePreviewMetadata(raw: string) {
    try {
      const parsed = raw.trim() ? JSON.parse(raw) : {};
      if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') {
        this.previewMetadataError = 'Runtime metadata must be a JSON object.';
        return;
      }

      this.previewMetadataValue = parsed;
      this.state.setRuntimeMetadata(parsed as VfRuntimeMetadata);
      this.previewMetadataError = null;
    } catch {
      this.previewMetadataError = 'Invalid JSON. Preview keeps using the last valid metadata object.';
    }
  }

  private stringifyPreviewMetadata(metadata: Record<string, any>) {
    return JSON.stringify(metadata, null, 2);
  }

  private getDefaultPreviewMetadata(): Record<string, any> {
    return {
      currentUser: {
        name: 'Alice Manager',
        role: 'Manager'
      },
      inspectionMode: 'strict',
      maxTransactionLimit: 5000,
      featureFlags: {
        clearanceOverride: true
      }
    };
  }

  private applyInitialSchema(schema?: DocumentDefinition, keepSelection = false) {
    if (!schema) {
      return;
    }

    const selectedFieldname = keepSelection ? this.state.selectedField()?.fieldname : undefined;
    this.lastBase = JSON.stringify(schema);
    let effective = schema;
    if (this.customize) {
      effective = this.state.startCustomizing(schema, this.customize, this.customization);
      this.lastCustomization = JSON.stringify(this.state.currentCustomization());
      this.state.mode.set('builder');
    } else if (this.state.isCustomizing()) {
      this.state.stopCustomizing();
      this.lastCustomization = null;
    }

    const cloned = this.cloneDocument(effective);
    this.state.document.set(cloned);
    this.state.resetAutoFieldnameTracking();
    this.state.selectedFieldId.set(null);
    this.state.selectedSectionId.set(null);
    this.state.showFormSettings.set(false);
    this.state.selectedStepId.set(cloned.is_stepper ? (cloned.steps?.[0]?.id ?? null) : null);
    if (selectedFieldname) {
      const reselect = (cloned.is_stepper ? (cloned.steps ?? []).flatMap(step => step.sections) : cloned.sections)
        .flatMap(section => section.columns.flatMap(column => column.fields))
        .find(field => field.fieldname === selectedFieldname);
      if (reselect) this.state.selectField(reselect.id);
    }

    this.clearSchemaStabilizeHandle();
    const applyStableClone = () => {
      this.state.document.set(this.cloneDocument(effective));
    };

    if (typeof requestAnimationFrame === 'function') {
      this.schemaStabilizeHandle = requestAnimationFrame(() => {
        this.schemaStabilizeHandle = null;
        applyStableClone();
      });
      return;
    }

    this.schemaStabilizeHandle = window.setTimeout(() => {
      this.schemaStabilizeHandle = null;
      applyStableClone();
    }, 0);
  }

  private clearSchemaStabilizeHandle() {
    if (this.schemaStabilizeHandle == null) {
      return;
    }
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.schemaStabilizeHandle);
    } else {
      clearTimeout(this.schemaStabilizeHandle);
    }
    this.schemaStabilizeHandle = null;
  }

  private cloneDocument(document: DocumentDefinition): DocumentDefinition {
    return JSON.parse(JSON.stringify(document)) as DocumentDefinition;
  }

  private isSameDocument(current: DocumentDefinition, incoming: DocumentDefinition): boolean {
    return JSON.stringify(current) === JSON.stringify(incoming);
  }

  // Sidebar resizing
  startResize(e: MouseEvent) {
    this.isResizing.set(true);
    e.preventDefault();
  }

  @HostListener('window:mousemove', ['$event'])
  onMouseMove(e: MouseEvent) {
    if (!this.isResizing()) return;
    const newWidth = window.innerWidth - e.clientX;
    if (newWidth > 200 && newWidth < window.innerWidth * 0.7) {
      this.sidebarWidth.set(newWidth);
    }
  }

  @HostListener('window:mouseup')
  onMouseUp() {
    this.isResizing.set(false);
  }

  downloadJson() {
    const json = JSON.stringify(this.state.document(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.state.document().name.replace(/\s+/g, '_')}.json`;
    a.click();
    this.showExport = false;
  }
}

function describeConflict(conflict: VfCustomizationConflict): string {
  switch (conflict.kind) {
    case 'missing-anchor': return `${conflict.id}: '${conflict.anchor}' is gone; placed at the end`;
    case 'duplicate-name': return `${conflict.id}: '${conflict.fieldname}' already exists; skipped`;
    case 'duplicate-id': return `${conflict.id}: id already exists; skipped`;
    case 'base-changed': return `${conflict.owner}: made for ${conflict.expected}, form is now ${conflict.actual}`;
  }
}
