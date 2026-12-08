import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfUtilityService } from '../../services/app-utility.service';
import { DocumentField, FieldType, PALETTE_ITEMS, TableColumnDef } from '../../models/document.model';
import { VF_REGEX_PRESET_OPTIONS } from '../../utils/regex-presets';
import { VfUiPrimitivesModule } from '../../ui/ui-primitives.module';
import { VfChoiceGroup, VfChoiceOption } from './shared/choice-group.component';
import { VfToggleCard } from './shared/toggle-card.component';
import { VfEyebrow } from '../shared/eyebrow.component';

const FIELD_TYPES: FieldType[] = ['Data', 'Select', 'Url', 'Link', 'Check', 'Int', 'Text', 'Html', 'Text Editor', 'JSONTable', 'ChildTable', 'Date', 'Datetime', 'Time', 'Float', 'Password', 'Button', 'Signature', 'Attach'];
/** Types whose default is plain text, so changing between them keeps the default. */
const PLAIN_TEXT_TYPES = new Set<FieldType>(['Data', 'Text', 'Text Editor', 'Url', 'Password']);

interface DocumentOption {
  value: string;
  label: string;
  module?: string;
  isChild?: boolean;
}

@Component({
  selector: 'vf-property-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, VfUiPrimitivesModule, VfChoiceGroup, VfToggleCard, VfEyebrow],
  template: `
  <div class="flex flex-col h-full">
    <!-- Header -->
    <div class="px-4 py-3 border-b border-vf-neutral-100">
      <p class="text-[10px] font-semibold uppercase tracking-widest text-vf-neutral-400">Properties</p>
    </div>

    <!-- ── FORM SETTINGS ── -->
    @if (state.showFormSettings()) {
      <div class="flex-1 overflow-y-auto px-4 py-4 space-y-5 animate-in fade-in duration-300">
        <div class="flex items-center gap-2">
          <vf-eyebrow label="Form Settings" tone="indigo"></vf-eyebrow>
        </div>

        <!-- Document Name -->
        <div class="space-y-1.5">
          <label class="vf-label font-bold text-vf-neutral-600">Document / Form Name</label>
          <input class="vf-control" [ngModel]="state.document().name" (ngModelChange)="updateFormMetadata({ name: $event })" placeholder="e.g. Lead, Customer">
        </div>

        <!-- Module -->
        <div class="space-y-1.5">
          <label class="vf-label font-bold text-vf-neutral-600">Module / Package</label>
          <input class="vf-control" [ngModel]="state.document().module" (ngModelChange)="updateFormMetadata({ module: $event })" placeholder="e.g. Core System">
        </div>

        <!-- Version -->
        <div class="space-y-1.5">
          <label class="vf-label font-bold text-vf-neutral-600">Version</label>
          <input class="vf-control" [ngModel]="state.document().version" (ngModelChange)="updateFormMetadata({ version: $event })" placeholder="e.g. 1.0.0">
        </div>

        <!-- Description -->
        <div class="space-y-1.5">
          <label class="vf-label font-bold text-vf-neutral-600">Description</label>
          <textarea class="vf-control text-xs" rows="2" [ngModel]="state.document().description" (ngModelChange)="updateFormMetadata({ description: $event })" placeholder="Overview of this Document..."></textarea>
        </div>
        <!-- Form Toggles -->
        <div class="flex flex-col gap-4 pt-2">
          <div class="space-y-2">
            <label class="vf-label">Form flow</label>
            <vf-choice-group [options]="formFlowOptions" [selected]="state.document().is_stepper ? 'stepper' : 'continuous'"
              [columns]="2" (selectedChange)="state.setFormFlow($event === 'stepper')"></vf-choice-group>
          </div>

          <vf-toggle-card
            title="Section Navigator"
            description="Jump between sections in this form or the current step"
            [checked]="!!state.document().show_section_navigator"
            (checkedChange)="state.setDocumentMetadata({ show_section_navigator: $event })">
          </vf-toggle-card>
        </div>

        <div class="vf-separator"></div>

        <!-- Intro Section -->
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-vf-primary-500"><path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            <h4 class="text-[10px] font-bold uppercase tracking-wider text-vf-neutral-400">Intro Banner</h4>
          </div>

          <div class="space-y-1.5">
            <label class="vf-label font-bold text-vf-neutral-600">Intro Message (HTML supported)</label>
            <textarea class="vf-control text-xs leading-relaxed" rows="5" 
              [ngModel]="state.document().intro_text" 
              (ngModelChange)="updateFormMetadata({ intro_text: $event })"
              placeholder="Helpful documentation or instructions for users shown at the top of this form..."></textarea>
          </div>

          <div class="space-y-1.5">
            <label class="vf-label font-bold text-vf-neutral-600">Banner Theme</label>
            <div class="grid grid-cols-6 gap-1.5">
              @for (c of introColors; track c) {
                <button (click)="updateFormMetadata({ intro_color: c })" 
                  class="h-8 rounded-md border-2 transition-all flex items-center justify-center relative group overflow-hidden"
                  [title]="c | titlecase"
                  [class.border-vf-primary-600]="state.document().intro_color === c"
                  [class.border-vf-neutral-200]="state.document().intro_color !== c"
                  [ngClass]="getIntroPreviewClass(c)"
                >
                  @if (state.document().intro_color === c) {
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><polyline points="20 6 9 17 4 12" /></svg>
                  }
                </button>
              }
            </div>
          </div>
        </div>

        <div class="vf-separator"></div>

        <!-- Action Buttons Section -->
        <div class="space-y-4">
          <div class="flex items-center gap-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-vf-primary-500"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            <h4 class="text-[10px] font-bold uppercase tracking-wider text-vf-neutral-400">Action Header Buttons</h4>
          </div>

          @for (btnId of actionButtonIds; track btnId) {
            @if (getActionConfig(btnId); as btn) {
              <div class="p-3 bg-vf-neutral-50 border border-vf-neutral-100 rounded-lg space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-bold uppercase text-vf-neutral-500 tracking-tighter">{{ btnId }}</span>
                  <label class="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" 
                      class="w-3.5 h-3.5 rounded border-vf-neutral-300 text-vf-primary-600 focus:ring-vf-primary-500" 
                      [ngModel]="btn.visible" 
                      (ngModelChange)="state.updateAction(btnId, { visible: $event })">
                    <span class="text-[10px] font-bold text-vf-neutral-400 uppercase">Visible</span>
                  </label>
                </div>

                @if (btn.visible) {
                  <div class="space-y-2 animate-in slide-in-from-top-1 duration-200">
                    <div class="space-y-1">
                      <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Label</label>
                      <input class="vf-control !p-1.5 !text-[11px]" 
                        [ngModel]="btn.label" 
                        (ngModelChange)="state.updateAction(btnId, { label: $event })"
                        placeholder="Button Label">
                    </div>
                    
                    <div class="space-y-1">
                      <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Style / Type</label>
                      <vf-choice-group
                        [options]="buttonStyleOptions"
                        [selected]="btn.type || 'primary'"
                        [columns]="4"
                        size="sm"
                        (selectedChange)="state.updateAction(btnId, { type: $event })">
                      </vf-choice-group>
                    </div>
                  </div>
                }
              </div>
            }
          }
        </div>

        <div class="vf-separator"></div>

        <div class="p-3 rounded-lg bg-vf-neutral-50 border border-vf-neutral-100">
          <p class="text-[11px] text-vf-neutral-500 font-medium leading-relaxed">
            <span class="font-bold text-vf-neutral-700 uppercase tracking-tighter mr-1 text-[9px]">Designer Tip:</span> 
            Global settings apply to the whole Form. The Intro banner is often used for warnings or reminders.
          </p>
        </div>
      </div>
    }
    @else if (field()) {
      <fieldset class="flex-1 min-w-0 m-0 border-0 overflow-y-auto px-4 py-4 space-y-4" [disabled]="!state.canEditField(field()!.id)" data-vf-field-properties>
        <!-- Field Type Badge -->
        <div class="flex items-center gap-2">
          <span class="vf-badge">{{ field()!.fieldtype }}</span>
          <span class="text-xs text-vf-neutral-400 font-mono truncate">{{ state.isCustomizing() ? field()!.fieldname : field()!.id }}</span>
          @if (field()!.custom) {
            <span class="vf-custom-badge text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-vf-primary-600 text-white" [title]="field()!.custom!.owner">{{ field()!.custom!.label || field()!.custom!.owner }}</span>
          }
          @if (!state.canEditField(field()!.id)) {
            <svg class="text-vf-neutral-400" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" role="img" aria-label="Locked"><title>Locked</title><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
          }
        </div>

        @if (fieldTypeDescription()) {
          <p class="text-xs text-vf-neutral-500 leading-relaxed" data-vf-field-description>{{ fieldTypeDescription() }}</p>
        }

        <!-- Label -->
        <div>
          <label class="vf-label">Label</label>
          <input class="vf-control" 
            [value]="field()!.label" 
            (input)="update('label', $any($event.target).value)">
        </div>

        <!-- Fieldname -->
        <div>
          <label class="vf-label">Fieldname <span class="text-vf-neutral-400 font-normal">(auto-id for scripts)</span></label>
          <input class="vf-control font-mono" [ngModel]="field()!.fieldname" [disabled]="state.isFieldnameFixed(field()!.id) || !state.canEditField(field()!.id)" (ngModelChange)="update('fieldname', $event)">
        </div>

        <!-- Data Group -->
        @if (field()!.fieldtype !== 'Button') {
          <div>
            <label class="vf-label">Data Group <span class="text-vf-neutral-400 font-normal">(e.g. user.profile)</span></label>
            <input class="vf-control font-mono" 
              [ngModel]="field()!.data_group" 
              (ngModelChange)="update('data_group', $event)"
              list="dataGroupOptions"
              placeholder="Flattened JSON path">
            <datalist id="dataGroupOptions">
              @for (group of state.dataGroupSuggestions(); track group) {
                <option [value]="group">{{ group }}</option>
              }
            </datalist>
            <p class="text-[9px] text-vf-neutral-400 mt-1 italic">Groups fields into nested objects in final JSON</p>
          </div>
        }

        <!-- Field Type -->
        <div>
          <label class="vf-label">Field Type</label>
          <select class="vf-control" [ngModel]="field()!.fieldtype" (ngModelChange)="update('fieldtype', $event)">
            @for (t of getFieldTypesForSelection(); track t) {
              <option [value]="t">{{ t }}</option>
            }
          </select>
        </div>

        <!-- Options -->
        @if (field()!.fieldtype === 'Select' || field()!.fieldtype === 'Attach' || field()!.fieldtype === 'ChildTable' || field()!.fieldtype === 'Link') {
          <div>
            <label class="vf-label">
              @if (field()!.fieldtype === 'Select') { Options (one per line) }
              @else if (field()!.fieldtype === 'ChildTable') { Child Document }
              @else if (field()!.fieldtype === 'Link') { Target Document }
              @else { Attach Config (extensions | maxSize | maxFiles) }
            </label>
            @if (field()!.fieldtype === 'Select') {
              <textarea class="vf-control font-mono" rows="4" 
                [ngModel]="field()!.options" (ngModelChange)="update('options', $event)"
                placeholder="Option 1&#10;Option 2&#10;Option 3">
              </textarea>
            } @else if (field()!.fieldtype === 'Attach') {
              <input class="vf-control" [ngModel]="field()!.options" (ngModelChange)="update('options', $event)" 
                placeholder=".pdf,.jpg | 5MB | 1">
            } @else if (hasDocumentOptions(field()!.fieldtype)) {
              <select class="vf-control" [ngModel]="field()!.options" (ngModelChange)="update('options', $event)">
                <option value="">Select a Document</option>
                @for (option of getDocumentOptions(field()!.fieldtype); track option.value) {
                  <option [value]="option.value">
                    {{ option.label }}{{ option.module ? ' (' + option.module + ')' : '' }}
                  </option>
                }
              </select>
            } @else {
              <input class="vf-control font-mono" [ngModel]="field()!.options" (ngModelChange)="update('options', $event)" 
                placeholder="Selectable Document not available from runtime">
            }
          </div>
        }

        @if (field()!.fieldtype === 'Attach') {
          <div class="space-y-2 rounded-xl border border-vf-neutral-200 bg-vf-neutral-50/60 p-3">
            <label class="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                class="mt-0.5 h-4 w-4 rounded border-vf-neutral-300 text-vf-primary-600 focus:ring-vf-primary-500"
                [ngModel]="!!field()!.attach_config?.enable_capture"
                (ngModelChange)="updateAttachConfig({ enable_capture: $event })">
              <span class="space-y-1">
                <span class="block text-[11px] font-semibold text-vf-neutral-700">Enable camera capture</span>
                <span class="block text-[10px] leading-relaxed text-vf-neutral-500">Adds a camera action to the attach field while preserving the existing upload flow.</span>
              </span>
            </label>
          </div>
        }

        @if (field()!.fieldtype === 'Url') {
          <div class="space-y-4 p-3 rounded-xl border border-vf-primary-100 bg-vf-primary-50/30">
            <div class="space-y-1">
              <label class="vf-label">Lookup Endpoint</label>
              <input class="vf-control font-mono" [ngModel]="field()!.link_config?.data_source" (ngModelChange)="updateLinkConfig({ data_source: $event })" placeholder="/api/items/search">
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-1">
                <label class="vf-label">ID Field</label>
                <input class="vf-control font-mono" [ngModel]="field()!.link_config?.mapping?.id" (ngModelChange)="updateLinkConfigMapping({ id: $event })" placeholder="id">
              </div>
              <div class="space-y-1">
                <label class="vf-label">Title Field</label>
                <input class="vf-control font-mono" [ngModel]="field()!.link_config?.mapping?.title" (ngModelChange)="updateLinkConfigMapping({ title: $event })" placeholder="name">
              </div>
            </div>

            <div class="space-y-1">
              <label class="vf-label">Description Field <span class="text-vf-neutral-400">(optional)</span></label>
              <input class="vf-control font-mono" [ngModel]="field()!.link_config?.mapping?.description" (ngModelChange)="updateLinkConfigMapping({ description: $event })" placeholder="description">
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-1">
                <label class="vf-label">HTTP Method</label>
                <select class="vf-control" [ngModel]="field()!.link_config?.method || 'GET'" (ngModelChange)="updateLinkConfig({ method: $any($event) })">
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                </select>
              </div>
              <div class="space-y-1">
                <label class="vf-label">Min Query Length</label>
                <input class="vf-control" type="number" [ngModel]="field()!.link_config?.min_query_length ?? 0" (ngModelChange)="updateLinkConfig({ min_query_length: toNumber($event) })" placeholder="0">
              </div>
            </div>

            <div class="space-y-1">
              <label class="vf-label">Filters JSON</label>
              <textarea #linkFiltersInput class="vf-control font-mono text-xs" rows="4" [value]="stringifyJson(field()!.link_config?.filters || {})" (change)="updateLinkFilters(linkFiltersInput.value)" placeholder="{&#10;  &quot;category&quot;: &quot;Voucher&quot;&#10;}"></textarea>
              <p class="text-[9px] text-vf-neutral-400 italic">Stored as an object and can also be changed at runtime with <code>frm.set_filter()</code>.</p>
            </div>
          </div>
        }

        <!-- Button Style (only for Button) -->
        @if (field()!.fieldtype === 'Button') {
          <div>
            <label class="vf-label">Button Style</label>
            <vf-choice-group
              [options]="buttonStyleOptions"
              [selected]="field()!.options || 'primary'"
              [columns]="2"
              (selectedChange)="update('options', $event)">
            </vf-choice-group>
          </div>
        }

        <!-- Html Field Note -->
        @if (field()!.fieldtype === 'Html') {
          <div class="space-y-2 rounded-xl border border-vf-success-100 bg-vf-success-50/50 p-3">
            <label class="vf-label">Runtime HTML Block</label>
            <p class="text-[10px] leading-relaxed text-vf-neutral-600">
              This field is rendered as safe sanitized HTML and is intended to be filled from scripts,
              for example via <span class="font-mono">frm.set_value('{{ field()!.fieldname }}', '&lt;div&gt;...&lt;/div&gt;')</span>.
            </p>
            <p class="text-[9px] text-vf-neutral-400">
              End users do not type into this field on the rendered form.
            </p>
          </div>
        }

        <!-- Text Editor Content (only for Text Editor) -->
        @if (field()!.fieldtype === 'Text Editor') {
          <div>
            <label class="vf-label">Initial Content (HTML)</label>
            <textarea class="vf-control font-mono leading-normal h-40" 
              [ngModel]="field()!.options" (ngModelChange)="update('options', $event)" 
              placeholder="&lt;p&gt;Hello world&lt;/p&gt;"></textarea>
            <p class="text-[9px] text-vf-neutral-400">This content will be shown when the form loads.</p>
          </div>
        }

        <!-- Table Column Configurator (only for Table) -->
        @if (['Table', 'JSONTable'].includes(field()!.fieldtype)) {
          <div class="vf-separator"></div>
          <details class="group/table-main border border-vf-neutral-200 rounded-lg overflow-hidden shadow-sm" open>
            <summary class="flex items-center justify-between px-3 py-2 bg-vf-neutral-50 cursor-pointer hover:bg-vf-neutral-100 transition-colors list-none">
              <span class="text-xs font-black text-vf-neutral-500 uppercase tracking-tighter">{{ field()!.fieldtype === 'JSONTable' ? 'JSON Table Columns' : 'Table Columns' }} ({{ field()!.table_fields?.length || 0 }})</span>
              <div class="flex items-center gap-2">
                <button (click)="$event.preventDefault(); $event.stopPropagation(); state.addTableColumn(field()!.id)" 
                        class="text-[9px] font-bold text-vf-primary-600 bg-vf-primary-50 px-1.5 py-0.5 rounded hover:bg-vf-primary-100 border border-vf-primary-100/50">+ Add Column</button>
                <svg class="w-3.5 h-3.5 text-vf-neutral-400 group-open/table-main:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M19 9l-7 7-7-7" /></svg>
              </div>
            </summary>
            
            <div class="p-2 bg-vf-surface space-y-1.5">
              @for (col of field()!.table_fields; track col.id) {
                <details class="group/col border border-vf-neutral-100 rounded-md overflow-hidden shadow-sm">
                  <summary class="flex items-center justify-between px-2 py-1.5 bg-vf-neutral-50/50 cursor-pointer hover:bg-vf-neutral-100/50 transition-colors list-none">
                    <div class="flex items-center gap-2 min-w-0 pr-2">
                       <span class="px-1.5 py-0.5 rounded bg-vf-neutral-100 text-vf-neutral-400 text-[8px] font-bold uppercase shrink-0">{{ col.fieldtype }}</span>
                       <span class="text-[11px] font-bold text-vf-neutral-600 truncate">{{ col.label || 'Unnamed Column' }}</span>
                    </div>
                    <div class="flex items-center gap-1.5 opacity-60 group-hover/col:opacity-100">
                      <button (click)="$event.preventDefault(); $event.stopPropagation(); state.removeTableColumn(field()!.id, col.id)" 
                        class="p-1 rounded text-vf-neutral-400 hover:text-vf-danger-500 hover:bg-vf-danger-50 transition-colors">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                      </button>
                      <svg class="w-3 h-3 text-vf-neutral-300 group-open/col:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M19 9l-7 7-7-7" /></svg>
                    </div>
                  </summary>
                  
                  <div class="p-2 border-t border-vf-neutral-100 bg-vf-surface space-y-2.5">
                    <div class="grid grid-cols-2 gap-2">
                      <div class="space-y-1">
                        <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Label</label>
                        <input class="vf-control !p-1.5 !text-[11px]" 
                          [ngModel]="col.label" 
                          (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { label: $event, fieldname: slugify($event) })"
                          placeholder="Column Name">
                      </div>
                      <div class="space-y-1">
                        <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Fieldname</label>
                        <input class="vf-control !p-1.5 !text-[11px] font-mono" [ngModel]="col.fieldname" (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { fieldname: $event })">
                      </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2">
                      <div class="space-y-1">
                        <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Type</label>
                        <select class="vf-control !p-1.5 !text-[11px]" [ngModel]="col.fieldtype" (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { fieldtype: $any($event) })">
                          @for (t of tableChildTypes; track t) {
                            <option [value]="t">{{ t }}</option>
                          }
                        </select>
                      </div>
                      <div class="space-y-1">
                        <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Default</label>
                        <input class="vf-control !p-1.5 !text-[11px]" [ngModel]="col.default" (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { default: $event })">
                      </div>
                    </div>

                    @if (['Select', 'Link', 'Attach'].includes(col.fieldtype)) {
                      <div class="space-y-1">
                        <label class="text-[9px] font-bold text-vf-neutral-400 uppercase">Options / Config</label>
                        <input class="vf-control !p-1.5 !text-[11px]" [ngModel]="col.options" (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { options: $event })" placeholder="config...">
                      </div>
                    }

                    @if (col.fieldtype === 'Attach') {
                      <label class="flex items-center gap-2 cursor-pointer rounded-md border border-vf-neutral-200 bg-vf-neutral-50 px-2 py-1.5">
                        <input
                          type="checkbox"
                          class="w-3 h-3 rounded"
                          [ngModel]="!!col.attach_config?.enable_capture"
                          (ngModelChange)="updateTableAttachConfig(col, { enable_capture: $event })">
                        <span class="text-[10px] font-medium text-vf-neutral-600">Enable camera capture</span>
                      </label>
                    }

                    <div class="flex items-center gap-4 pt-1">
                      <label class="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" class="w-3 h-3 rounded" [ngModel]="col.mandatory" (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { mandatory: $event })">
                        <span class="text-[10px] font-medium text-vf-neutral-600">Mandatory</span>
                      </label>
                      <label class="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" class="w-3 h-3 rounded" [ngModel]="col.hidden" (ngModelChange)="state.updateTableColumn(field()!.id, col.id, { hidden: $event })">
                        <span class="text-[10px] font-medium text-vf-neutral-600">Hidden</span>
                      </label>
                    </div>
                  </div>
                </details>
              }
            </div>
          </details>
        }


        <!-- Placeholder -->
        <div>
          <label class="vf-label">Placeholder</label>
          <input class="vf-control" [ngModel]="field()!.placeholder" (ngModelChange)="update('placeholder', $event)">
        </div>

        <!-- Default -->
        <div>
          <label class="vf-label">Default Value</label>
          <input class="vf-control" [ngModel]="field()!.default" (ngModelChange)="update('default', $event)">
        </div>

        <!-- Description -->
        <div>
          <label class="vf-label">Description</label>
          <input class="vf-control" [ngModel]="field()!.description" (ngModelChange)="update('description', $event)">
        </div>

        <div class="vf-separator"></div>

        <!-- Toggles -->
        <div class="space-y-3">
          @for (toggle of toggles; track toggle.prop) {
            <div class="flex items-center justify-between">
              <label class="text-sm font-medium text-vf-neutral-700">{{ toggle.label }}</label>
              <button 
                role="switch" 
                class="vf-switch"
                [attr.aria-checked]="field()![toggle.prop] ? 'true' : 'false'"
                (click)="toggle_val(toggle.prop)"
              >
                <span class="vf-switch__thumb" 
                  [class.translate-x-4]="field()![toggle.prop]"
                  [class.translate-x-0]="!field()![toggle.prop]">
                </span>
              </button>
            </div>
          }

          <!-- Regex Validator -->
          <div class="space-y-1.5 pt-2 border-t border-vf-neutral-100">
            <div class="flex items-center justify-between">
              <label class="text-[10px] uppercase tracking-wider font-bold text-vf-neutral-500">Regex Validator</label>
              <span class="text-[9px] text-vf-neutral-400 font-mono">superpower</span>
            </div>
            <input 
              type="text" 
              [ngModel]="field()!.regex" 
              (ngModelChange)="update('regex', $event)" 
              list="vfRegexPresetOptions"
              placeholder="Email, Url, Phone, or ^\\d+$"
              class="vf-control font-mono text-xs py-2 bg-vf-primary-50/30 border-vf-primary-100 focus:border-vf-primary-300"
            >
            <datalist id="vfRegexPresetOptions">
              @for (preset of regexPresets; track preset.label) {
                <option [value]="preset.label">{{ preset.label }}</option>
              }
            </datalist>
            <p class="text-[9px] text-vf-neutral-400 italic">Supports presets like Email, Url, Phone, Slug, Alphanumeric or any raw regex.</p>
          </div>
        </div>

        <div class="vf-separator"></div>

        <!-- Depends On -->
        <div>
          <label class="vf-label">Depends On <span class="text-vf-neutral-400">(JS expression)</span></label>
          <input class="vf-control font-mono text-xs" 
            [ngModel]="field()!.depends_on" 
            (ngModelChange)="update('depends_on', $event)"
            placeholder="doc.status === 'Active'">
          <p class="text-[11px] text-vf-neutral-400 mt-1">Field is visible when this expression is truthy</p>
        </div>

        <!-- mandatory_depends_on -->
        <div>
          <label class="vf-label">Mandatory Depends On <span class="text-vf-neutral-400">(JS expression)</span></label>
          <input class="vf-control font-mono text-xs" 
            [ngModel]="field()!.mandatory_depends_on" 
            (ngModelChange)="update('mandatory_depends_on', $event)"
            placeholder="doc.priority === 'High'">
        </div>

        <!-- Help Accordion -->
        <div class="vf-separator"></div>
        <div class="mt-2">
          <details class="group border border-vf-neutral-200 rounded-lg overflow-hidden">
            <summary class="flex items-center justify-between px-3 py-2 bg-vf-neutral-50 cursor-pointer hover:bg-vf-neutral-100 transition-colors list-none">
              <span class="text-xs font-semibold text-vf-neutral-600 uppercase tracking-tight">Help & Documentation</span>
              <svg class="w-4 h-4 text-vf-neutral-400 group-open:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </summary>
            <div class="p-3 bg-vf-surface space-y-4 text-[11px] text-vf-neutral-600 leading-relaxed">
              <!-- Field State Examples -->
              <div>
                <p class="font-bold text-vf-neutral-800 mb-1.5 flex items-center gap-1.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-vf-primary-500"></span>
                  UI Manipulation (API)
                </p>
                <div class="bg-vf-neutral-900 text-vf-primary-300 p-2 rounded font-mono text-[10px] space-y-1 overflow-x-auto">
                  <div><span class="text-vf-neutral-500">// Read Only / Hidden</span></div>
                  <div>frm.set_df_property('fieldname', 'read_only', 1);</div>
                  <div>frm.set_df_property(['field_a', 'field_b'], 'hidden', 1);</div>
                  <div>frm.set_df_property('fieldname', 'hidden', 1);</div>
                  <div>frm.set_df_property('fieldname', 'reqd', 1);</div>
                  <div><span class="text-vf-neutral-500">// Change Label / Desc</span></div>
                  <div>frm.set_df_property('fieldname', 'label', 'New Name');</div>
                </div>
              </div>

              <!-- Event Snippets -->
              <div>
                <p class="font-bold text-vf-neutral-800 mb-1.5 flex items-center gap-1.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-vf-primary-500"></span>
                  Event Listeners
                </p>
                <div class="bg-vf-neutral-900 text-vf-primary-300 p-2 rounded font-mono text-[10px] space-y-2 overflow-x-auto">
                  <div><span class="text-vf-neutral-500">// Runs on form load</span>
                  <br>frm.on('refresh', () => {{ '{' }} ... {{ '}' }});</div>
                  <div><span class="text-vf-neutral-500">// Runs on field change</span>
                  <br>frm.on('fieldname', (val, frm) => {{ '{' }} ... {{ '}' }});</div>
                </div>
              </div>

              <!-- Dialogs -->
              <div>
                <p class="font-bold text-vf-neutral-800 mb-1.5 flex items-center gap-1.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-vf-primary-500"></span>
                  Prompts & Alerts
                </p>
                 <div class="bg-vf-neutral-900 text-vf-primary-300 p-2 rounded font-mono text-[10px] space-y-2 overflow-x-auto">
                   <div>frm.msgprint('Success!', 'success');</div>
                   <div>frm.prompt([
                     <br>&nbsp;&nbsp;{{ '{' }} label: 'Name', fieldname: 'n', fieldtype: 'Data' {{ '}' }}
                     <br>], (v) => ..., 'Dialog Title');</div>
                 </div>
              </div>
            </div>
          </details>
        </div>

        <!-- Delete field -->
        @if (state.canEditField(field()!.id)) {
        <button (click)="deleteField()" class="vf-btn vf-btn--danger w-full justify-center mt-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6" /> <path d="M19 6l-1 14H6L5 6" />
          </svg>
          Remove Field
        </button>
        }
      </fieldset>
    }
    @else if (section()) {
      <fieldset class="flex-1 min-w-0 m-0 border-0 overflow-y-auto px-4 py-4 space-y-4 animate-in fade-in duration-300" [disabled]="!state.canEditSection(section()!.id)" data-vf-section-properties>
        <div class="flex items-center gap-2">
          <vf-eyebrow label="Section Settings" tone="amber"></vf-eyebrow>
          @if (!state.canEditSection(section()!.id)) {
            <svg class="text-vf-neutral-400" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" role="img" aria-label="Locked"><title>Locked</title><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
          }
        </div>

        <!-- Label -->
        <div>
          <label class="vf-label">Section Label (Optional)</label>
          <input class="vf-control" [ngModel]="section()!.label" (ngModelChange)="state.updateSectionLabel(section()!.id, $event)" placeholder="e.g. Basic Details">
        </div>

        <!-- Description -->
        <div>
          <label class="vf-label">Section Description (Optional)</label>
          <textarea class="vf-control text-xs" rows="2" [ngModel]="section()!.description" (ngModelChange)="state.updateSectionDescription(section()!.id, $event)" placeholder="Help help for this section..."></textarea>
        </div>

        <!-- Depends On -->
        <div>
          <label class="vf-label">Depends On <span class="text-vf-neutral-400">(JS expression)</span></label>
          <input class="vf-control font-mono text-xs" 
            [ngModel]="section()!.depends_on" 
            (ngModelChange)="state.updateSectionDependsOn(section()!.id, $event)"
            placeholder="doc.status === 'Active'">
          <p class="text-[11px] text-vf-neutral-400 mt-1">Section is visible when this expression is truthy</p>
        </div>

        <!-- Columns -->
        <div>
          <label class="vf-label text-vf-neutral-400">Layout Columns</label>
          <div class="flex bg-vf-neutral-100 p-1 rounded-lg gap-1">
            <button (click)="updateSectionColumns(1)" 
              class="flex-1 py-1.5 text-xs font-medium rounded-md transition-all flex items-center justify-center gap-1.5"
              [class.bg-vf-surface]="section()!.columns_count === 1"
              [class.shadow-sm]="section()!.columns_count === 1"
              [class.text-vf-primary-600]="section()!.columns_count === 1"
              [class.text-vf-neutral-500]="section()!.columns_count !== 1"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" /></svg>
              Single
            </button>
            <button (click)="updateSectionColumns(2)" 
              class="flex-1 py-1.5 text-xs font-medium rounded-md transition-all flex items-center justify-center gap-1.5"
              [class.bg-vf-surface]="section()!.columns_count !== 1"
              [class.shadow-sm]="section()!.columns_count !== 1"
              [class.text-vf-primary-600]="section()!.columns_count !== 1"
              [class.text-vf-neutral-500]="section()!.columns_count === 1"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="8" height="18" rx="1" /><rect x="13" y="3" width="8" height="18" rx="1" /></svg>
              Double
            </button>
          </div>
        </div>

        <!-- Section Toggles -->
        <div class="space-y-3 pt-2">
          <vf-toggle-card
            title="Collapsible"
            description="Allow users to toggle section visibility"
            [checked]="!!section()!.collapsible"
            activeClass="border-vf-neutral-100 bg-vf-neutral-50/50 hover:bg-vf-neutral-50"
            inactiveClass="border-vf-neutral-100 bg-vf-neutral-50/50 hover:bg-vf-neutral-50"
            (checkedChange)="state.updateSectionProperty(section()!.id, 'collapsible', $event)">
          </vf-toggle-card>

          @if (section()!.collapsible) {
            <vf-toggle-card
              class="animate-in slide-in-from-top-1 duration-200"
              title="Default Collapsed"
              description="Start with section minimized"
              [checked]="!!section()!.collapsed"
              activeClass="border-vf-neutral-100 bg-vf-neutral-50/50 hover:bg-vf-neutral-50"
              inactiveClass="border-vf-neutral-100 bg-vf-neutral-50/50 hover:bg-vf-neutral-50"
              (checkedChange)="state.updateSectionProperty(section()!.id, 'collapsed', $event)">
            </vf-toggle-card>
          }
        </div>

        <div class="vf-separator"></div>

        <!-- Delete -->
        @if (state.canEditSection(section()!.id)) {
        <button (click)="deleteSection()" class="vf-btn vf-btn--danger w-full justify-center">
          Remove Section
        </button>
        }
      </fieldset>
    }
    @else if (step()) {
      <fieldset class="flex-1 min-w-0 m-0 border-0 overflow-y-auto px-4 py-4 space-y-4 animate-in fade-in duration-300" [disabled]="state.isCustomizing()">
        <div class="flex items-center gap-2">
          <vf-eyebrow label="Step Settings" tone="indigo"></vf-eyebrow>
        </div>

        <!-- Title -->
        <div>
          <label class="vf-label">Step Title</label>
          <input class="vf-control" [ngModel]="step()!.title" (ngModelChange)="state.updateStep(step()!.id, { title: $event })" placeholder="e.g. Basic Details">
        </div>

        <!-- Description -->
        <div>
          <label class="vf-label">Step Description (Optional)</label>
          <textarea class="vf-control text-xs" rows="2" [ngModel]="step()!.description" (ngModelChange)="state.updateStep(step()!.id, { description: $event })" placeholder="Help help for this step..."></textarea>
        </div>

        <div class="vf-separator"></div>

        <!-- Delete -->
        <button (click)="state.removeStep(step()!.id)" class="vf-btn vf-btn--danger w-full justify-center">
          Remove Step
        </button>
      </fieldset>
    }
  </div>
  `
})
export class VfPropertyEditor {
  state = inject(VfBuilderState);
  utils = inject(VfUtilityService);
  readonly formFlowOptions: VfChoiceOption[] = [
    { value: 'continuous', label: 'Continuous' }, { value: 'stepper', label: 'Guided steps' }
  ];
  field = this.state.selectedField;
  fieldTypeDescription = computed(() => {
    const type = this.field()?.fieldtype;
    return PALETTE_ITEMS.find(item => item.fieldtype === (type === 'Table' ? 'JSONTable' : type))?.desc || '';
  });
  section = this.state.selectedSection;
  step = this.state.selectedStep;
  runtimeDocumentOptions = computed<DocumentOption[]>(() => {
    const runtimeMetadata = this.state.runtimeMetadata();
    const options = this.readDocumentOptions(runtimeMetadata['documents']);
    return options.sort((left, right) => left.label.localeCompare(right.label));
  });
  fieldTypes = FIELD_TYPES;
  tableChildTypes = ['Data', 'Int', 'Float', 'Text', 'Select', 'Url', 'Link', 'Check', 'Date', 'Datetime', 'Time', 'Password', 'Text Editor', 'Attach', 'Signature'];
  actionButtonIds: Array<'submit'> = ['submit'];
  regexPresets = VF_REGEX_PRESET_OPTIONS;
  buttonStyleOptions: VfChoiceOption<string>[] = [
    { value: 'primary', label: 'primary' },
    { value: 'secondary', label: 'secondary' },
    { value: 'danger', label: 'danger' },
    { value: 'ghost', label: 'ghost' },
  ];

  getActionConfig(id: string) {
    return (this.state.document().actions as any)?.[id];
  }

  toggles: Array<{ label: string; prop: keyof DocumentField }> = [
    { label: 'Mandatory / Required', prop: 'mandatory' },
    { label: 'Indexed', prop: 'indexed' },
    { label: 'In List View', prop: 'in_list_view' },
    { label: 'Unique', prop: 'unique' },
    { label: 'Virtual', prop: 'virtual' },
    { label: 'Hidden', prop: 'hidden' },
    { label: 'Read Only', prop: 'read_only' },
  ];

  introColors: Array<'blue' | 'orange' | 'red' | 'green' | 'yellow' | 'gray'> = ['blue', 'orange', 'red', 'green', 'yellow', 'gray'];

  getIntroPreviewClass(c: string) {
    const classes: Record<string, string> = {
      blue: 'bg-vf-info-50 text-vf-info-600',
      orange: 'bg-vf-warning-50 text-vf-warning-600',
      red: 'bg-vf-danger-50 text-vf-danger-600',
      green: 'bg-vf-success-50 text-vf-success-600',
      yellow: 'bg-vf-warning-50 text-vf-warning-600',
      gray: 'bg-vf-neutral-100 text-vf-neutral-600'
    };
    return classes[c];
  }

  updateFormMetadata(metadata: any) {
    this.state.setDocumentMetadata(metadata);
  }

  update(prop: keyof DocumentField, value: any) {
    const f = this.field();
    if (!f) return;

    const patches: Partial<DocumentField> = { [prop]: value };

    if (prop === 'fieldtype') {
      if (value !== f.fieldtype) {
        // A default or options made for the old type rarely suit the new one (a Select's "Pending" on a Date
        // breaks every save), so start clean. Text stays text.
        if (!(PLAIN_TEXT_TYPES.has(f.fieldtype) && PLAIN_TEXT_TYPES.has(value))) {
          patches.default = undefined;
        }
        if (f.options !== undefined) {
          patches.options = undefined;
        }
      }
      if (value === 'JSONTable') {
        patches.virtual = true;
      }
      if (value === 'ChildTable') {
        patches.virtual = false;
        patches.table_fields = undefined;
      }
      if (value === 'Table') {
        patches.virtual = true;
      }
    }

    if (prop === 'label') {
      if (this.state.shouldAutoSyncFieldname(f.id)) {
        patches.fieldname = this.state.createUniqueFieldname(value, f.id);
      }
    }

    if (prop === 'fieldname') {
      this.state.markFieldnameManual(f.id);
      patches.fieldname = this.state.createUniqueFieldname(value, f.id);
    }

    this.state.updateField(f.id, patches);
  }

  updateLinkConfig(patch: Record<string, any>) {
    const f = this.field();
    if (!f) return;

    this.state.updateField(f.id, {
      link_config: {
        data_source: '',
        mapping: { id: 'id', title: 'title' },
        ...(f.link_config || {}),
        ...patch
      }
    });
  }

  updateLinkConfigMapping(patch: Record<string, any>) {
    const f = this.field();
    if (!f) return;

    this.state.updateField(f.id, {
      link_config: {
        data_source: '',
        ...(f.link_config || {}),
        mapping: {
          id: 'id',
          title: 'title',
          ...((f.link_config?.mapping || {}) as any),
          ...patch
        }
      }
    });
  }

  updateLinkFilters(raw: string) {
    const f = this.field();
    if (!f) return;

    try {
      const parsed = raw.trim() ? JSON.parse(raw) : {};
      this.updateLinkConfig({ filters: parsed });
    } catch {
      // Ignore invalid JSON while typing; the user can continue editing.
    }
  }

  stringifyJson(value: any) {
    return JSON.stringify(value ?? {}, null, 2);
  }

  toNumber(value: any) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  updateAttachConfig(patch: Record<string, any>) {
    const f = this.field();
    if (!f) return;

    this.state.updateField(f.id, {
      attach_config: {
        ...(f.attach_config || {}),
        ...patch
      }
    });
  }

  updateTableAttachConfig(col: TableColumnDef, patch: Record<string, any>) {
    const f = this.field();
    if (!f) return;

    this.state.updateTableColumn(f.id, col.id, {
      attach_config: {
        ...(col.attach_config || {}),
        ...patch
      }
    });
  }

  public slugify(text: string): string {
    return text.toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '_')
      .replace(/^-+|-+$/g, '');
  }

  toggle_val(prop: keyof DocumentField) {
    const f = this.field();
    if (f) this.state.updateField(f.id, { [prop]: !f[prop] });
  }

  getFieldTypesForSelection() {
    const f = this.field();
    return f?.fieldtype === 'Table'
      ? ['Table', ...this.fieldTypes]
      : this.fieldTypes;
  }

  hasDocumentOptions(fieldtype: FieldType) {
    return ['Link', 'ChildTable'].includes(fieldtype) && this.getDocumentOptions(fieldtype).length > 0;
  }

  getDocumentOptions(fieldtype: FieldType) {
    const options = this.runtimeDocumentOptions();
    if (fieldtype === 'Link') {
      const normalOptions = options.filter(option => !option.isChild);
      return normalOptions.length > 0 ? normalOptions : options;
    }

    const childOptions = options.filter(option => option.isChild);
    return childOptions.length > 0 ? childOptions : options;
  }

  deleteField() {
    const f = this.field();
    if (f) this.state.removeField(f.id);
  }

  updateSectionColumns(columnsCount: 1 | 2) {
    const section = this.section();
    if (!section || section.columns_count === columnsCount) return;

    if (columnsCount < section.columns.length) {
      const removedFields = section.columns.slice(columnsCount).reduce((count, column) => count + column.fields.length, 0);
      if (removedFields > 0) {
        this.utils.confirm(
          `Switching to ${columnsCount} column${columnsCount === 1 ? '' : 's'} will permanently remove ${removedFields} field${removedFields === 1 ? '' : 's'} from the discarded column${section.columns.length - columnsCount > 1 ? 's' : ''}.`,
          () => this.state.updateSectionColumns(section.id, columnsCount)
        );
        return;
      }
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
      `This section contains ${fieldCount} field${fieldCount === 1 ? '' : 's'}. Deleting it will permanently remove them from the form.`,
      () => this.state.removeSection(section.id)
    );
  }

  private readDocumentOptions(value: unknown): DocumentOption[] {
    if (!Array.isArray(value)) {
      return [];
    }

    const options: DocumentOption[] = [];

    value.forEach(item => {
      if (!item || typeof item !== 'object') {
        return;
      }

      const record = item as Record<string, unknown>;
      const valueToken = record['value'];
      const labelToken = record['label'];

      if (typeof valueToken !== 'string' || typeof labelToken !== 'string') {
        return;
      }

      options.push({
        value: valueToken,
        label: labelToken,
        module: typeof record['module'] === 'string' ? record['module'] : undefined,
        isChild:
          typeof record['isChild'] === 'boolean'
            ? record['isChild']
            : typeof record['is_child_table'] === 'boolean'
              ? record['is_child_table']
              : false
      });
    });

    return options;
  }
}
