import { AfterViewInit, Component, effect, ElementRef, EventEmitter, HostBinding, inject, Input, NgZone, OnChanges, OnDestroy, OnInit, Output, QueryList, SimpleChanges, ViewChildren } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QuillModule } from 'ngx-quill';
import { DEFAULT_FORM_ACTIONS, DocumentDefinition, DocumentField, DocumentSection, VfButtonActionContext, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfRendererButtonEvent, VfRendererChangeEvent, VfSecretHandler } from '../../models/document.model';
import { isVfSecretState, toSecretFormValue, withSecretTable } from '../../secret-field';
import { VfFormContext } from '../../services/form-context';
import { VfUtilityService } from '../../services/app-utility.service';
import { getRegexPresetOption, resolveRegexPattern } from '../../utils/regex-presets';

import { VfField } from '../form-field.component';
import { VfUiPrimitivesModule } from '../../ui/ui-primitives.module';
import { VfAlertBox } from '../shared/alert-box.component';
import { VfSectionNavigation } from './section-navigation.component';
import { VfIconButton } from '../shared/icon-button.component';
import { VfSectionShell } from '../shared/section-shell.component';

@Component({
  selector: 'vf-renderer',
  standalone: true,
  imports: [CommonModule, FormsModule, QuillModule, VfField, VfUiPrimitivesModule, VfAlertBox, VfSectionNavigation, VfIconButton, VfSectionShell],
  providers: [VfFormContext],
  template: `
    <div class="vf-renderer-container w-full py-6 px-4 sm:px-6">
      <div class="vf-form-card vf-card w-full min-w-0">
        <div class="vf-card__header">
          <div class="flex min-w-0 flex-col">
            <div class="flex items-center gap-3">
              <h2 class="vf-card__title">{{ document.name }}</h2>
              @if (ctx.isReadOnly()) {
                <span
                  class="flex items-center gap-1 h-[22px] px-2 rounded-full bg-vf-warning-50 text-vf-warning-700 text-xs font-medium">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><rect
                    x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                  Read only
                </span>
              }
              @if (showVersion) {
                <span data-vf-version
                  class="px-2 py-0.5 rounded border border-vf-neutral-200 bg-vf-neutral-50 text-vf-neutral-500 font-mono text-[10px] tracking-widest uppercase">
                  {{ document.version || 'v1.0.0' }}
                </span>
              }
            </div>
            @if (headerSubtitle) {
              <div class="vf-card__subtitle max-w-2xl">{{ headerSubtitle }}</div>
            }
          </div>
          <div class="flex flex-wrap items-center justify-end gap-2">
            <!-- Custom Buttons -->
            @for (btn of ctx.customButtons(); track btn.id) {
              <button (click)="onCustomButtonClick(btn)"
                      [disabled]="disabled || (ctx.isReadOnly() && btn.disable_on_readonly !== false)"
                      [class]="'shrink-0 ' + getButtonClass(btn.type)">
                {{ btn.label }}
              </button>
            }

            <!-- Default Actions (shown unless showActions=false) -->
            @if (showActions && !document.is_stepper) {
              @if (getSubmitActionConfig().visible !== false) {
                <button (click)="onAction('submit')"
                        [disabled]="disabled || (ctx.isReadOnly() && getSubmitActionConfig().disable_on_readonly !== false)"
                        [class]="'shrink-0 ' + getButtonClass(submitButtonType())">
                  {{ submitLabel || getSubmitActionConfig().label || 'Submit' }}
                </button>
              }
            }

          </div>
        </div>


        <div class="vf-flow-navigation" [hidden]="!document.is_stepper && !sectionNavigationEnabled">
          @if (document.is_stepper && visibleSteps.length) {
            <nav class="vf-step-track" aria-label="Form progress">
              @for (item of visibleSteps; track item.step.id; let ordinal = $index) {
                <div class="vf-step" [class.vf-step-current]="item.index === ctx.currentStepIndex()" [class.vf-step-done]="item.index < ctx.currentStepIndex()">
                  <button type="button" (click)="ctx.go_to_step(item.index)"
                    [disabled]="disabled || item.index >= ctx.currentStepIndex()"
                    [attr.aria-current]="item.index === ctx.currentStepIndex() ? 'step' : null">
                    <span class="vf-step-number" aria-hidden="true">{{ item.index < ctx.currentStepIndex() ? '✓' : ordinal + 1 }}</span>
                    <span>{{ item.step.title }}</span>
                  </button>
                </div>
              }
            </nav>
          }
          @if (sectionNavigationEnabled) {
            <vf-section-navigation class="vf-section-navigator" [sections]="visibleSections"
              [activeId]="activeSectionId" [targetPrefix]="sectionPrefix" (navigate)="scrollToSection($event)">
            </vf-section-navigation>
          }
        </div>

        <div class="vf-card__body">
          @if (validationErrors.length > 0) {
            <vf-alert-box
              class="mt-4 block"
              tone="error"
              title="Please review the highlighted fields."
              message="Some required values are missing or invalid."
              dismissLabel="Dismiss"
              (dismiss)="clearValidationErrors()">
              <div class="mt-3 flex flex-wrap gap-2">
                @for (field of validationErrors; track field) {
                  <span class="rounded-full border border-vf-danger-200 bg-vf-surface px-3 py-1.5 text-[11px] font-semibold text-vf-danger-900">
                    {{ describeFieldError(field) }}
                  </span>
                }
              </div>
            </vf-alert-box>
          }

          <!-- System Intro (Static) -->
          @if (document.intro_text && !ctx.dynamicIntro()) {
            <div class="mt-4 px-4 py-3 rounded-vf border animate-in fade-in slide-in-from-top-2 duration-500"
                 [ngClass]="getIntroClass(document.intro_color || 'gray')">
              <div class="flex gap-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                     class="shrink-0 mt-0.5">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="16" x2="12" y2="12"/>
                  <line x1="12" y1="8" x2="12.01" y2="8"/>
                </svg>
                <div class="text-[13px] leading-relaxed" [innerHTML]="document.intro_text"></div>
              </div>
            </div>
          }

          <!-- Dynamic Intro (Scripted) -->
          @if (ctx.dynamicIntro()) {
            <div class="mt-4 px-4 py-3 rounded-vf border animate-in zoom-in-95 duration-300"
                 [ngClass]="getIntroClass(ctx.dynamicIntro()!.color)">
              <div class="flex gap-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                     class="shrink-0 mt-0.5">
                  <path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                <div class="text-[13px] font-medium leading-relaxed" [innerHTML]="ctx.dynamicIntro()!.message"></div>
              </div>
            </div>
          }

          @if (document.is_stepper && document.steps?.length) {
            <!-- Stepper UI -->
            <div class="vf-step-content">
              <!-- Current Step Content -->
              <div class="vf-sections animate-in fade-in slide-in-from-right-4 duration-500">
                <div>
                  <h3 class="vf-current-step-title" tabindex="-1">{{ document.steps![ctx.currentStepIndex()].title }}</h3>
                  @if (document.steps![ctx.currentStepIndex()].description) {
                    <p class="text-xs text-vf-neutral-500 mt-1">{{ document.steps![ctx.currentStepIndex()].description }}</p>
                  }
                </div>

                @for (section of document.steps![ctx.currentStepIndex()].sections; track section.id) {
                   <ng-container *ngTemplateOutlet="sectionTemplate; context: { $implicit: section }"></ng-container>
                }
              </div>

            </div>
          } @else {
            <!-- Flat Sections (Original) -->
            <div class="vf-sections">
              @for (section of document.sections; track section.id) {
                <ng-container *ngTemplateOutlet="sectionTemplate; context: { $implicit: section }"></ng-container>
              }
            </div>
          }

        </div>

        @if (document.is_stepper && document.steps?.length) {
          <div class="vf-step-footer">
            <div class="vf-step-footer-start">
              <button type="button" class="vf-btn vf-btn--ghost" (click)="ctx.prev_step()" [disabled]="disabled || isFirstStep">← Back</button>
              <span class="vf-step-count">Step {{ currentStepOrdinal }} of {{ visibleSteps.length }}</span>
            </div>
            @if (!isLastStep) {
              <button type="button" class="vf-btn vf-btn--primary" [disabled]="disabled" (click)="nextStepWithValidation()">Continue →</button>
            } @else if (showActions && getSubmitActionConfig().visible !== false) {
              <button type="button" (click)="onAction('submit')"
                [disabled]="disabled || (ctx.isReadOnly() && getSubmitActionConfig().disable_on_readonly !== false)"
                [class]="getButtonClass(submitButtonType())">{{ submitLabel || getSubmitActionConfig().label || 'Submit' }}</button>
            }
          </div>
        }

        <ng-template #sectionTemplate let-section>
          @if (!ctx.getSectionSignal(section.id, 'hidden')()) {
            <vf-section-shell
              [id]="sectionPrefix + section.id"
              class="section-anchor vf-section-anchor"
              [variant]="sectionStyle"
              [title]="section.label || ''"
              [description]="section.description || ''"
              [collapsible]="ctx.getSectionSignal(section.id, 'collapsible')()"
              [collapsed]="ctx.getSectionSignal(section.id, 'collapsed')()"
              (toggled)="toggleSection(section.id)">
              <div>
                        <div class="flex flex-wrap -mx-2.5">
                          @for (col of section.columns; track col.id) {
                            <div class="vf-form-column px-2.5" [ngClass]="getColumnClass(section)">
                              <div class="vf-field-stack">
                                @for (field of col.fields; track field.id) {
                                  @if (!ctx.getFieldSignal(field.fieldname, 'hidden')()) {
                                    <div class="field-group transition-all duration-200" [attr.data-vf-field]="field.fieldname">
                                      <div class="relative group/input"
                                           [class.regex-error]="field.regex && formData[field.fieldname] && !isValidRegex(field.fieldname, field.regex)">
                                        @if (isTableField(field.fieldtype)) {
                                          @if (ctx.getFieldSignal(field.fieldname, 'label')() || field.label; as tableLabel) {
                                            <div class="vf-label">
                                              {{ tableLabel }}
                                              @if (ctx.getFieldSignal(field.fieldname, 'mandatory')() || field.mandatory || field.reqd) {
                                                <span class="vf-required">*</span>
                                              }
                                            </div>
                                          }
                                          <div class="border border-vf-neutral-200 rounded-vf overflow-hidden bg-vf-surface shadow-vf-xs">
                                            <div class="overflow-x-auto">
                                              <!-- Table -->
                                              <table class="min-w-full text-left border-collapse child-grid-table">
                                                <thead>
                                                <tr class="bg-vf-neutral-50/80 border-b border-vf-neutral-200">
                                                  <th
                                                    class="px-2 py-2 text-xs font-medium text-vf-neutral-400 w-10 text-center">
                                                    #
                                                  </th>
                                                  @for (col of getGridTableColumns(field); track col.id) {
                                                    @if (!col.hidden) {
                                                      <th class="px-2 py-2 text-xs font-medium text-vf-neutral-500 min-w-28">
                                                        {{ col.label }}
                                                        @if (col.mandatory) {
                                                          <span class="text-vf-danger-500">*</span>
                                                        }
                                                      </th>
                                                    }
                                                  }
                                                  @if (getHiddenGridColumnCount(field) > 0) {
                                                    <th
                                                      class="px-2 py-2 text-[10px] font-bold text-vf-neutral-400 uppercase tracking-widest italic">
                                                      +{{ getHiddenGridColumnCount(field) }} more
                                                    </th>
                                                  }
                                                  <th class="px-2 py-2 w-16"></th>
                                                </tr>
                                                </thead>
                                                <tbody class="divide-y divide-vf-neutral-100">
                                                  @for (row of formData[field.fieldname]; track $index) {
                                                    <tr class="hover:bg-vf-neutral-50/50 transition-colors group/row">
                                                      <td
                                                        class="px-2 py-1.5 text-center text-[11px] font-mono text-vf-neutral-400">{{ $index + 1 }}
                                                      </td>
                                                      @for (col of getGridTableColumns(field); track col.id) {
                                                        @if (!col.hidden) {
                                                          <td class="px-1.5 py-1.5 relative group/cell align-middle" 
                                                              [class.cursor-pointer]="['Text', 'Text Editor', 'Attach', 'Signature', 'Datetime'].includes(col.fieldtype)"
                                                              (click)="['Text', 'Text Editor', 'Attach', 'Signature', 'Datetime'].includes(col.fieldtype) ? editTableRow(field, $index) : null">
                                                            <vf-field
                                                              [field]="col"
                                                              [(value)]="row[col.fieldname]"
                                                              (valueChange)="onFieldChange(field.fieldname)"
                                                              [mediaHandler]="mediaHandler"
                                                              [mediaResolver]="mediaResolver"
                                                              [secretHandler]="secretHandler"
                                                              [secretTable]="{ fieldname: field.fieldname, rowIndex: $index }"
                                                              [linkDataSource]="linkDataSource"
                                                              [linkRequestObserver]="linkRequestObserver"
                                                              [formMetadata]="metadata"
                                                              [compact]="true"
                                                              [hideLabel]="true"
                                                              [preferFieldDefinition]="true">
                                                            </vf-field>
                                                            @if (!['Data', 'Int', 'Float', 'Check', 'Select', 'Url', 'Link', 'Date', 'Time'].includes(col.fieldtype)) {
                                                              <vf-icon-button (pressed)="$event.stopPropagation(); editTableRow(field, $index)"
                                                                      class="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/cell:opacity-100 transition-all bg-vf-surface/80 backdrop-blur-sm shadow-sm border border-vf-neutral-100 rounded-md"
                                                                      tone="brand" [soft]="true">
                                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                                                              </vf-icon-button>
                                                            }
                                                          </td>
                                                        }
                                                      }
                                                      @if (getHiddenGridColumnCount(field) > 0) {
                                                        <td class="px-2 py-1.5 text-vf-neutral-300 text-[10px] italic">...</td>
                                                      }
                                                      <td class="px-1.5 py-1.5 text-right">
                                                        <div class="flex items-center justify-end gap-1">
                                                        <vf-icon-button (pressed)="editTableRow(field, $index)" tone="brand">
                                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                                               stroke="currentColor" stroke-width="2">
                                                            @if (!ctx.isReadOnly()) {
                                                              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                                                              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                                                            } @else {
                                                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                                                              <circle cx="12" cy="12" r="3"/>
                                                            }
                                                          </svg>
                                                        </vf-icon-button>
                                                        @if (!ctx.isReadOnly()) {
                                                          <vf-icon-button (pressed)="removeTableRow(field.fieldname, $index)"
                                                                  [disabled]="ctx.isReadOnly()"
                                                                  class="disabled:opacity-0 opacity-0 group-hover/row:opacity-100 transition-all"
                                                                  tone="danger" [soft]="true">
                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                                                 stroke="currentColor" stroke-width="2.5">
                                                              <line x1="18" y1="6" x2="6" y2="18"></line>
                                                              <line x1="6" y1="6" x2="18" y2="18"></line>
                                                            </svg>
                                                          </vf-icon-button>
                                                        }
                                                        </div>
                                                      </td>
                                                    </tr>
                                                  }
                                                  @if (!formData[field.fieldname]?.length) {
                                                    <tr>
                                                      <td
                                                        [attr.colspan]="getTableEmptyStateColspan(field)"
                                                        class="px-4 py-6 text-center">
                                                        <div class="flex flex-col items-center gap-1.5">
                                                          <div
                                                            class="w-8 h-8 rounded-full bg-vf-neutral-50 flex items-center justify-center text-vf-neutral-300">
                                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                                                                 stroke="currentColor" stroke-width="2">
                                                              <path d="M12 5v14M5 12h14"/>
                                                            </svg>
                                                          </div>
                                                          <p class="text-[12px] text-vf-neutral-400 font-medium">No rows added
                                                            yet</p>
                                                        </div>
                                                      </td>
                                                    </tr>
                                                  }
                                                </tbody>
                                              </table>
                                            </div>
                                            @if (!ctx.isReadOnly()) {
                                              <div class="px-2 py-2 bg-vf-neutral-50/50 border-t border-vf-neutral-200">
                                                <button type="button"
                                                  class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-vf-neutral-300 bg-vf-surface text-vf-neutral-500 transition-colors hover:border-vf-success-300 hover:bg-vf-success-50 hover:text-vf-success-600"
                                                  title="Add row"
                                                  (click)="addTableRow(field.fieldname)">
                                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                                                    <path d="M12 5v14M5 12h14"/>
                                                  </svg>
                                                </button>
                                              </div>
                                            }
                                          </div>
                                        } @else {
                                          <vf-field
                                            [field]="field"
                                            [(value)]="formData[field.fieldname]"
                                            [mediaHandler]="mediaHandler"
                                                              [mediaResolver]="mediaResolver"
                                            [secretHandler]="secretHandler"
                                            [linkDataSource]="linkDataSource"
                                            [linkRequestObserver]="linkRequestObserver"
                                            [formMetadata]="metadata"
                                            (valueChange)="onFieldChange(field.fieldname)">
                                          </vf-field>
                                        }

                                        <!-- Read Only Overlay if needed -->
                                        @if (shouldShowReadonlyOverlay(field)) {
                                          <div class="absolute inset-0 bg-transparent cursor-not-allowed"></div>
                                        }
                                      </div>
                                    </div>
                                  }
                                }
                              </div>
                            </div>
                          }
                        </div>
              </div>
            </vf-section-shell>
              }
        </ng-template>

      </div>
    </div>
  `,
  styles: [`
    :host{display:block;min-width:0;container-type:inline-size}
    .vf-flow-navigation{position:sticky;top:var(--vf-sticky-offset,0px);z-index:20;background:rgb(var(--vf-surface));scroll-margin-top:var(--vf-sticky-offset,0px)}
    .vf-flow-navigation[hidden]{display:none}
    .field-group,.vf-section-anchor{scroll-margin-top:calc(var(--vf-sticky-offset,0px) + var(--vf-local-anchor-offset,0px) + 16px)}
    .vf-step-track{display:flex;align-items:center;gap:12px;padding:16px 24px;background:rgb(var(--vf-neutral-50));border-block:1px solid rgb(var(--vf-neutral-200));overflow-x:auto}
    .vf-step{display:flex;align-items:center;flex:1;gap:12px;min-width:100px;color:rgb(var(--vf-neutral-500))}
    .vf-step:not(:last-child):after{content:'';flex:1;min-width:12px;height:1px;background:rgb(var(--vf-neutral-200))}
    .vf-step button{display:flex;align-items:center;gap:8px;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:12px;text-align:start;cursor:pointer}
    .vf-step button:disabled{cursor:default;opacity:1}.vf-step button:focus-visible{outline:2px solid rgb(var(--vf-primary-600));outline-offset:4px}
    .vf-step-number{display:grid;place-items:center;flex-shrink:0;width:25px;height:25px;border:1px solid rgb(var(--vf-neutral-300));border-radius:50%;background:rgb(var(--vf-surface));font-size:11px}
    .vf-step-current{color:rgb(var(--vf-primary-600));font-weight:600}.vf-step-current .vf-step-number{background:rgb(var(--vf-primary-600));border-color:rgb(var(--vf-primary-600));color:white}
    .vf-step-done{color:rgb(var(--vf-primary-600))}.vf-step-done .vf-step-number{background:rgb(var(--vf-primary-50));border-color:rgb(var(--vf-primary-200))}
    .vf-current-step-title{font-size:17px;font-weight:600;color:rgb(var(--vf-neutral-900));margin:20px 0 4px}
    .vf-step-footer{position:sticky;bottom:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 24px;border-top:1px solid rgb(var(--vf-neutral-200));background:rgb(var(--vf-surface));border-radius:0 0 var(--vf-radius-lg) var(--vf-radius-lg)}
    .vf-step-footer-start{display:flex;align-items:center;gap:14px}.vf-step-count{font-size:11px;color:rgb(var(--vf-neutral-500))}
    @container(max-width:600px){
      .vf-renderer-container{padding:12px 8px}.vf-card__header{align-items:flex-start;flex-wrap:wrap;padding:16px;gap:12px}.vf-card__header>div{max-width:100%}.vf-card__header>div:first-child>div{flex-wrap:wrap;gap:8px}.vf-card__body{padding-inline:16px}.vf-form-column{width:100%!important}.vf-step-track{padding:12px 16px;gap:8px}.vf-step{gap:8px;min-width:96px}.vf-step button{font-size:11px;gap:6px}.vf-step-footer{padding:12px 16px}.vf-step-footer-start{gap:6px}.vf-step-count{display:none}
    }
    @media print{.vf-flow-navigation,.vf-step-footer{display:none!important}}
    :host {
      display: block;
    }

    .card {
      border-radius: 1.5rem;
      box-shadow: 0 10px 40px -10px rgba(0, 0, 0, 0.05), 0 0 1px rgba(0, 0, 0, 0.1);
    }

    .vf-control, .vf-control, .vf-control {
      @apply bg-vf-neutral-50/50 border-vf-neutral-200 focus:bg-vf-surface focus:ring-4 focus:ring-vf-primary-500/10 transition-all duration-300;
      border-radius: 0.75rem;
    }

    .regex-error .vf-control, .regex-error .vf-control, .regex-error .vf-control, .regex-error .ql-container {
      @apply border-vf-danger-500 bg-vf-danger-50/30 focus:ring-vf-danger-500/10 !important;
    }

    .ql-vf-style .ql-toolbar {
      @apply bg-vf-neutral-50 border-0 border-b border-vf-neutral-200 py-3 px-4 !important;
      border-top-left-radius: 0.5rem;
      border-top-right-radius: 0.5rem;
    }

    .ql-vf-style.ql-snow {
      @apply border-0 !important;
    }

    .ql-vf-style .ql-container {
      @apply border-0 text-vf-neutral-700 font-sans !important;
      font-size: 14px;
      height: auto !important;
      min-height: 200px !important;
      max-height: 800px;
      resize: vertical;
      overflow: auto;
      border-bottom-left-radius: 0.5rem;
      border-bottom-right-radius: 0.5rem;
    }

    .ql-vf-style .ql-editor {
      @apply px-6 py-5 leading-relaxed;
      min-height: 200px;
      height: auto !important;
      overflow-y: visible;
    }

    .ql-vf-style .ql-container::-webkit-resizer {
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23d1d5db' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 19l4-4M10 19l9-9'/%3E%3C/svg%3E");
      background-size: 10px 10px;
      background-repeat: no-repeat;
      background-position: bottom right;
    }

    @media print {
      body.vf-printing > :not(vf-renderer),
      body.vf-printing > * > :not(vf-renderer),
      body.vf-printing > * > * > :not(vf-renderer) {
        display: none !important;
      }

      :host {
        padding: 0 !important;
        margin: 0 !important;
        background: white !important;
      }
      .vf-renderer-container {
        max-width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
        display: block !important;
      }
      .vf-form-card {
        max-width: 100% !important;
        width: 100% !important;
      }
      .card {
        box-shadow: none !important;
        border: none !important;
        background: white !important;
        border-radius: 0 !important;
      }
      .bg-vf-surface { background-color: white !important; }
      .shadow-2xl, .shadow-sm, .shadow-xl { box-shadow: none !important; }
      .border-b { border-bottom: 1px solid #f4f4f5 !important; }
      
      /* Hide navigation components */
      .hidden.lg\:block.w-64.shrink-0 { display: none !important; }
      .flex.flex-wrap.items-center.justify-end.gap-2,
      .mt-12.pt-8.border-t.border-vf-neutral-100 {
        display: none !important;
      }

      /* Table Print Improvements */
      .overflow-x-auto { overflow: visible !important; }
      table { width: 100% !important; table-layout: auto !important; }
      th, td { border: 1px solid #f4f4f5 !important; }

      /* Force expand all contents */
      .ql-container { height: auto !important; max-height: none !important; }
      .ql-editor { overflow: visible !important; height: auto !important; padding: 0 !important; }

      /* Page breaks */
      .vf-section-shell {
        page-break-inside: avoid;
        margin-bottom: 2rem !important;
        border: 1px solid #f4f4f5 !important; 
        display: block !important;
      }
      h2, h3 { page-break-after: avoid; }
    }
    
    .ql-vf-style .ql-container::-webkit-resizer {
      cursor: ns-resize;
    }

    .ql-vf-style .ql-editor.ql-blank::before {
      @apply left-6 text-vf-neutral-300 italic;
    }

    .ql-vf-style .ql-picker-label {
      @apply text-vf-neutral-600 !important;
    }

    .ql-vf-style .ql-stroke {
      @apply stroke-vf-neutral-500 !important;
    }

    .ql-vf-style .ql-fill {
      @apply fill-vf-neutral-500 !important;
    }

    .form-readonly .canvas-field {
      @apply pointer-events-none opacity-90;
    }

    .form-readonly .ql-toolbar {
      @apply hidden !important;
    }

    .form-readonly .ql-container {
      @apply border-vf-neutral-100 bg-vf-neutral-50/50 !important;
      resize: none;
    }

    .grid {
      transition: grid-template-rows 0.5s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.4s ease;
    }

    .section-anchor {
      scroll-margin-top: 150px;
    }
  `]
})
export class VfRenderer implements OnInit, OnChanges, OnDestroy, AfterViewInit {
  @Input() document!: DocumentDefinition;
  @Input() initialData?: Record<string, any>;
  @Input() readonly?: boolean;
  @Input() runFormScripts: boolean = true;
  @Input() readonlyFields: string[] = [];
  @Input() hiddenFields: string[] = [];
  @Input() disabledActionButtons: string[] = [];
  @Input() hiddenActionButtons: string[] = [];
  @Input() showActions: boolean = true;
  @Input() submitLabel?: string;
  @Input() disabled: boolean = false;
  @Input() metadata?: any;
  @Input() clientScript?: string | null;
  @Input() mediaHandler?: VfMediaHandler;
  /** Optional host storage for Password fields; see VfSecretHandler. Without it Password fields keep plain strings. */
  @Input() secretHandler?: VfSecretHandler;
  @Input() mediaResolver?: VfMediaResolver;
  @Input() linkDataSource?: VfLinkDataSource;
  @Input() linkRequestObserver?: VfLinkRequestObserver;
  @Input() showSectionNavigator = false;
  /** Show the schema version beside the form title. Hosts whose users never see schema versions can turn it off. */
  @Input() showVersion = true;
  /** Control size. 'compact' suits dense back-office screens; the same as wrapping the form in .vf-compact. */
  @Input() density: 'comfortable' | 'compact' = 'comfortable';
  /** 'flat' separates sections with dividers inside one card; 'card' gives each section its own box. */
  @Input() sectionStyle: 'flat' | 'card' = 'flat';

  @HostBinding('attr.data-vf-density') get densityAttribute() {
    return this.density === 'compact' ? 'compact' : null;
  }

  /** Module and description under the title, in plain words. */
  get headerSubtitle(): string {
    const module = (this.document?.module || '').replace(/[-_]+/g, ' ').trim();
    const title = (this.document?.name || '').trim().toLowerCase();
    const parts = [module && module.charAt(0).toUpperCase() + module.slice(1), this.document?.description]
      .filter((part): part is string => !!part && part.trim().length > 0 && part.trim().toLowerCase() !== title);
    return parts.filter((part, index) => parts.findIndex(other => other.toLowerCase() === part.toLowerCase()) === index).join(' · ');
  }


  @Output() formAction = new EventEmitter<VfRendererButtonEvent>();
  @Output() formChange = new EventEmitter<VfRendererChangeEvent>();
  @Output() formError = new EventEmitter<string[]>();
  @Output() formReady = new EventEmitter<VfFormContext>();
  @ViewChildren(VfField) fieldComponents!: QueryList<VfField>;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private static rendererSequence = 0;
  readonly sectionPrefix = `vf-form-${++VfRenderer.rendererSequence}-section-`;
  private navigationFrame = 0;
  private navigationResize?: ResizeObserver;
  private viewReady = false;
  private previousStep: number | null = null;
  private pendingInvalidField: string | null = null;
  private readonly ancestorScroll = (event: Event) => {
    const target = event.target;
    if (target === this.host.nativeElement.ownerDocument || (target instanceof Element && target.contains(this.host.nativeElement))) this.scheduleNavigation();
  };
  formData: any = {};
  validationErrors: string[] = [];
  ctx = inject(VfFormContext);
  utils = inject(VfUtilityService);

  private appliedReadonlyFields = new Set<string>();
  private appliedHiddenFields = new Set<string>();
  private appliedDisabledActionButtons = new Set<string>();
  private appliedHiddenActionButtons = new Set<string>();

  activeSectionId: string | null = null;

  get allSections(): DocumentSection[] {
    if (this.document?.is_stepper && this.document.steps) {
      const activeStep = this.document.steps[this.ctx.currentStepIndex()];
      return activeStep ? activeStep.sections : [];
    }
    return this.document?.sections || [];
  }

  get visibleSections(): DocumentSection[] {
    return this.allSections.filter(section => !this.ctx.getSectionSignal(section.id, 'hidden')());
  }

  get sectionNavigationEnabled(): boolean {
    return !!(this.showSectionNavigator || this.document?.show_section_navigator) && this.visibleSections.length > 1;
  }
  get visibleSteps() {
    return (this.document?.steps || []).map((step, index) => ({ step, index }))
      .filter(item => !this.ctx.getStepSignal(item.step.id, 'hidden')());
  }
  get currentStepOrdinal(): number { return this.visibleSteps.findIndex(item => item.index === this.ctx.currentStepIndex()) + 1; }
  get isFirstStep(): boolean { return this.currentStepOrdinal <= 1; }
  get isLastStep(): boolean {
    return !this.document?.is_stepper || this.currentStepOrdinal === this.visibleSteps.length;
  }
  private sectionElement(sectionId: string): HTMLElement | undefined {
    return Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.section-anchor'))
      .find(element => element.id === this.sectionPrefix + sectionId);
  }
  scrollToSection(sectionId: string) {
    if (!this.visibleSections.some(section => section.id === sectionId)) return;
    const el = this.sectionElement(sectionId);
    if (!el) return;
    this.ctx.set_section_property(sectionId, 'collapsed', false);
    const heading = el.querySelector<HTMLElement>('h3') || el;
    heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true });
    this.measureNavigation();
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    this.activeSectionId = sectionId;
  }
  private scrollContainer(): HTMLElement | null {
    let parent = this.host.nativeElement.parentElement;
    while (parent) {
      if (/(auto|scroll)/.test(getComputedStyle(parent).overflowY)) return parent;
      parent = parent.parentElement;
    }
    return null;
  }
  private measureNavigation() {
    const navigation = this.host.nativeElement.querySelector<HTMLElement>('.vf-flow-navigation');
    this.host.nativeElement.style.setProperty('--vf-local-anchor-offset', `${navigation?.getBoundingClientRect().height || 0}px`);
  }
  private scheduleNavigation(focusStep = false) {
    if (!this.viewReady) return;
    if (this.navigationFrame) cancelAnimationFrame(this.navigationFrame);
    this.zone.runOutsideAngular(() => {
      this.navigationFrame = requestAnimationFrame(() => {
        this.navigationFrame = 0; this.measureNavigation();
        if (focusStep) {
          const title = this.host.nativeElement.querySelector<HTMLElement>('.vf-current-step-title');
          title?.focus({ preventScroll: true });
          this.host.nativeElement.querySelector('.vf-flow-navigation')?.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        if (this.pendingInvalidField) {
          const group = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-vf-field]'))
            .find(element => element.dataset['vfField'] === this.pendingInvalidField);
          const input = group?.querySelector<HTMLElement>('input:not([disabled]),textarea:not([disabled]),select:not([disabled]),button:not([disabled]),[contenteditable="true"]');
          if (input) {
            this.markFieldsSubmitted(); input.focus({ preventScroll: true });
            group!.scrollIntoView({ block: 'start', behavior: 'instant' }); this.pendingInvalidField = null;
          }
        }
        this.onWindowScroll();
      });
    });
  }
  /** Also called for ancestor scrolling when the renderer is embedded in a panel. */
  onWindowScroll() {
    if (!this.sectionNavigationEnabled) return;
    const root = this.scrollContainer();
    const top = root?.getBoundingClientRect().top || 0;
    const bottom = root?.getBoundingClientRect().bottom || window.innerHeight;
    const bar = this.host.nativeElement.querySelector('.vf-flow-navigation')?.getBoundingClientRect();
    const threshold = Math.max(top, bar?.bottom || top) + 24;
    let current = this.visibleSections[0]?.id || null;
    for (const section of this.visibleSections) {
      const el = this.sectionElement(section.id);
      if (el && el.getBoundingClientRect().top <= threshold) current = section.id;
    }
    const card = this.host.nativeElement.querySelector('.vf-form-card')?.getBoundingClientRect();
    if (card && card.top < top && card.bottom <= bottom + 2) current = this.visibleSections.at(-1)?.id || current;
    if (current !== this.activeSectionId) this.zone.run(() => { this.activeSectionId = current; });
  }
  ngAfterViewInit() {
    this.viewReady = true;
    this.zone.runOutsideAngular(() => {
      this.host.nativeElement.ownerDocument.addEventListener('scroll', this.ancestorScroll, true);
      if (typeof ResizeObserver !== 'undefined') {
        this.navigationResize = new ResizeObserver(() => this.scheduleNavigation());
        const nav = this.host.nativeElement.querySelector('.vf-flow-navigation');
        if (nav) this.navigationResize.observe(nav);
      }
    });
    this.scheduleNavigation();
  }

  getSubmitActionConfig() {
    return {
      ...DEFAULT_FORM_ACTIONS.submit!,
      ...(this.ctx.actionsConfig()?.submit || {})
    };
  }

  submitButtonType(): string {
    return this.getSubmitActionConfig().type || 'primary';
  }

  onPrint() {
    if (typeof document !== 'undefined') {
      document.body.classList.add('vf-printing');

      // Short delay to allow CSS to apply before browser captures print state
      setTimeout(() => {
        this.ctx.print();

        // Remove class after print dialog is closed
        // This is tricky as window.print() is blocking in some browsers
        // Use a longer timeout or ideally the afterprint event
        const clear = () => {
          document.body.classList.remove('vf-printing');
          window.removeEventListener('afterprint', clear);
        };
        window.addEventListener('afterprint', clear);

        // Fallback for browsers that don't support afterprint reliably
        setTimeout(clear, 1000);
      }, 100);
    }
  }

  constructor() {
    effect(() => {
      this.evaluateDependsOn();
    }, { allowSignalWrites: true });

    effect(() => {
      const step = this.ctx.currentStepIndex();
      const changed = this.previousStep !== null && this.previousStep !== step;
      this.previousStep = step;
      this.visibleSections;
      if (changed) this.activeSectionId = null;
      this.scheduleNavigation(changed);
    });
  }

  ngOnInit() {
    this.initForm();
    this.initializeRuntimeContext(true);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['document'] && !changes['document'].firstChange) {
      this.initForm(); this.initializeRuntimeContext(true); this.scheduleNavigation(); return;
    }
    if (changes['runFormScripts'] && !changes['runFormScripts'].firstChange) {
      this.initializeRuntimeContext(true);
      return;
    }
    if (changes['readonly'] && !changes['readonly'].firstChange) {
      this.ctx.set_readonly(!!this.readonly);
    }
    if (changes['initialData'] && !changes['initialData'].firstChange && this.initialData) {
      Object.assign(this.formData, this.initialData);
      this.initForm();
    }
    if (changes['metadata'] && !changes['metadata'].firstChange) {
      this.ctx.metadata = this.metadata;
    }
    if (changes['mediaHandler'] && !changes['mediaHandler'].firstChange) {
      this.ctx.mediaHandler = this.mediaHandler;
    }
    if (changes['secretHandler'] && !changes['secretHandler'].firstChange) {
      this.ctx.secretHandler = this.secretHandler;
      this.initForm();
    }
    if (changes['mediaResolver'] && !changes['mediaResolver'].firstChange) {
      this.ctx.mediaResolver = this.mediaResolver;
    }
    if (changes['linkDataSource'] && !changes['linkDataSource'].firstChange) {
      this.ctx.linkDataSource = this.linkDataSource;
    }
    if (changes['linkRequestObserver'] && !changes['linkRequestObserver'].firstChange) {
      this.ctx.linkRequestObserver = this.linkRequestObserver;
    }
    if (
      (changes['readonlyFields'] && !changes['readonlyFields'].firstChange) ||
      (changes['hiddenFields'] && !changes['hiddenFields'].firstChange) ||
      (changes['disabledActionButtons'] && !changes['disabledActionButtons'].firstChange) ||
      (changes['hiddenActionButtons'] && !changes['hiddenActionButtons'].firstChange)
    ) {
      this.applyHostStateOverrides();
    }
  }

  ngOnDestroy() {
    this.viewReady = false;
    this.host.nativeElement.ownerDocument.removeEventListener('scroll', this.ancestorScroll, true);
    this.navigationResize?.disconnect();
    if (this.navigationFrame) cancelAnimationFrame(this.navigationFrame);
    this.ctx.destroy();
  }

  private initializeRuntimeContext(emitReady: boolean = false) {
    this.ctx.destroy();
    this.ctx.initialize(this.document, this.formData, this.metadata);
    this.ctx.mediaHandler = this.mediaHandler;
    this.ctx.secretHandler = this.secretHandler;
    this.ctx.mediaResolver = this.mediaResolver;
    this.ctx.linkDataSource = this.linkDataSource;
    this.ctx.linkRequestObserver = this.linkRequestObserver;
    this.ctx.set_validation_handlers(
      () => this.validateForm(),
      () => this.validateForm(false),
      () => this.validateStep()
    );
    if (this.readonly) {
      this.ctx.set_readonly(true);
    }
    if (this.runFormScripts) {
      this.ctx.execute(this.resolveClientScript(), 'refresh');
    }
    this.ctx.trigger('refresh');
    this.ctx.on('print', () => this.onPrint());
    this.ctx.onValueSet?.((fieldname, value) => this.formChange.emit({ fieldname, value, data: { ...this.formData }, frm: this.ctx }));
    this.applyHostStateOverrides();
    if (emitReady) {
      this.formReady.emit(this.ctx);
    }
  }

  private initForm() {
    const rawData = { ...this.formData, ...(this.initialData || {}) };
    this.formData = {};

    const allSections: DocumentSection[] = [];
    if (this.document.is_stepper && this.document.steps) {
      this.document.steps.forEach(s => allSections.push(...s.sections));
    } else if (this.document.sections) {
      allSections.push(...this.document.sections);
    }

    allSections.forEach((s: DocumentSection) => {
      s.columns.forEach((c) => {
        c.fields.forEach((f: DocumentField) => {
          const path = f.data_group ? `${f.data_group}.${f.fieldname}` : f.fieldname;
          let val = this.utils.getDeepValue(rawData, path);
          if (val === undefined) val = rawData[f.fieldname];

          if (this.isTableField(f.fieldtype)) {
            const defaultRows = val || f.default || [];
            this.formData[f.fieldname] = defaultRows.map((r: any, i: number) => this.secureRow(f, {
              ...r,
              idx: i
            }));
          } else if (f.fieldtype === 'Password' && this.secretHandler) {
            this.formData[f.fieldname] = toSecretFormValue(val);
          } else if (f.fieldtype === 'Check') {
            this.formData[f.fieldname] = val !== undefined ? (val ? 1 : 0) : (f.default ? 1 : 0);
          } else {
            this.formData[f.fieldname] = val !== undefined ? val : (f.default !== undefined ? f.default : '');
          }
        });
      });
    });
    // initForm builds a new object; the context must write to it too, or frm.set_value after new initialData
    // (a host reload, a secret handler change) would change a copy nothing renders.
    this.ctx.useFormData(this.formData);
    this.ctx.valueUpdateSignal.update(n => n + 1);
  }

  onFieldChange(fieldname: string, val?: any) {
    if (val !== undefined) {
      this.formData[fieldname] = val;
    }
    this.validationErrors = this.validationErrors.filter(error => {
      if (error === fieldname) return false;
      return !error.startsWith(`${fieldname}.`);
    });
    this.ctx.triggerChange(fieldname, this.formData[fieldname]);
    this.formChange.emit({
      fieldname,
      value: this.formData[fieldname],
      data: { ...this.formData },
      frm: this.ctx
    });
  }

  validate(): boolean {
    return this.validateForm();
  }

  validateForm(triggerValidateHook: boolean = true): boolean {
    const sections = this.document.is_stepper ? this.visibleSteps.flatMap(item => item.step.sections) : this.getAllSections();
    const invalidFields = this.collectValidationErrors(sections);
    if (invalidFields.length > 0) {
      this.validationErrors = [...new Set(invalidFields)];
      this.markFieldsSubmitted();
      this.utils.show_alert('Please review the highlighted fields and try again.', 'error');
      this.formError.emit(this.validationErrors);
      this.revealValidationError();
      return false;
    }

    this.validationErrors = [];
    this.pendingInvalidField = null;

    if (triggerValidateHook) {
      this.ctx.begin_validation_hook();
      try {
        const result = this.ctx.trigger('validate');
        if (result === false) {
          return false;
        }
      } finally {
        this.ctx.end_validation_hook();
      }
    }

    return true;
  }

  private revealValidationError() {
    const field = this.validationErrors[0]?.split('.')[0];
    if (!field) return;
    this.pendingInvalidField = field;
    if (this.document.is_stepper) {
      const owner = this.visibleSteps.find(item => item.step.sections.some(section => section.columns.some(column => column.fields.some(item => item.fieldname === field))));
      if (owner && owner.index !== this.ctx.currentStepIndex()) this.ctx.go_to_step(owner.index);
    }
    this.scheduleNavigation();
  }

  nextStepWithValidation() {
    if (this.validateStep()) {
      this.ctx.next_step();
    }
  }

  validateStep(): boolean {
    const step = this.document.steps?.[this.ctx.currentStepIndex()];
    if (!step) return true;

    const invalidFields = this.collectValidationErrors(step.sections);
    if (invalidFields.length > 0) {
      this.validationErrors = [...new Set(invalidFields)];
      this.markFieldsSubmitted();
      this.utils.show_alert('Please review the highlighted fields and try again.', 'error');
      this.formError.emit(this.validationErrors);
      this.revealValidationError();
      return false;
    }
    this.validationErrors = [];
    this.pendingInvalidField = null;
    return true;
  }

  submit() {
    if (this.validateForm()) {
      const packed = this.packData();
      this.emitButtonEvent('submit', this.submitLabel || this.getSubmitActionConfig().label || 'Submit', packed, 'default');
    }
  }

  private packData(): any {
    const packedData: any = {};
    const allSections: DocumentSection[] = [];
    if (this.document.is_stepper && this.document.steps) {
      this.document.steps.forEach(s => allSections.push(...s.sections));
    } else {
      allSections.push(...this.document.sections);
    }

    allSections.forEach((s: DocumentSection) => {
      s.columns.forEach((c) => {
        c.fields.forEach((f: DocumentField) => {
          if (f.fieldtype === 'Button') return;
          const val = this.formData[f.fieldname];
          const path = f.data_group ? `${f.data_group}.${f.fieldname}` : f.fieldname;
          this.utils.setDeepValue(packedData, path, val);
        });
      });
    });
    return packedData;
  }

  private getAllSections(): DocumentSection[] {
    const allSections: DocumentSection[] = [];
    if (this.document.is_stepper && this.document.steps) {
      this.document.steps.forEach(s => allSections.push(...s.sections));
    } else {
      allSections.push(...this.document.sections);
    }
    return allSections;
  }

  private resolveClientScript(): string {
    return this.clientScript ?? this.document.client_script ?? '';
  }

  isTableField(fieldtype: string | undefined): boolean {
    return fieldtype === 'Table' || fieldtype === 'JSONTable' || fieldtype === 'ChildTable';
  }

  private collectValidationErrors(sections: DocumentSection[]): string[] {
    const invalidFields: string[] = [];

    sections.forEach((s: DocumentSection) => {
      if (this.ctx.getSectionSignal(s.id, 'hidden')()) return;
      s.columns.forEach((c) => {
        c.fields.forEach((f: DocumentField) => {
          if (this.ctx.getFieldSignal(f.fieldname, 'hidden')()) return;
          const isMandatory = this.ctx.getFieldSignal(f.fieldname, 'mandatory')();
          const val = this.formData[f.fieldname];

          if (isMandatory && (val === undefined || val === null || val === '')) {
            invalidFields.push(f.fieldname);
          }

          if (f.regex && val && !isVfSecretState(val) && !this.isValidRegex(f.fieldname, f.regex)) {
            invalidFields.push(f.fieldname);
          }

          if (this.isTableField(f.fieldtype) && this.formData[f.fieldname]) {
            const rows = this.formData[f.fieldname] as any[];
            rows.forEach(row => {
              f.table_fields?.forEach((tf: any) => {
                const cellVal = row[tf.fieldname];
                if (tf.mandatory && (cellVal === undefined || cellVal === null || cellVal === '')) {
                  invalidFields.push(`${f.fieldname}.${tf.fieldname}`);
                }
                if (tf.regex && cellVal && !isVfSecretState(cellVal) && !this.isValidRegex(tf.fieldname, tf.regex, cellVal)) {
                  invalidFields.push(`${f.fieldname}.${tf.fieldname}`);
                }
              });
            });
          }
        });
      });
    });

    return invalidFields;
  }

  private evaluateDependsOn() {
    // Read the signal to make this effect reactive to ANY data change
    this.ctx.valueUpdateSignal();

    const allSections: DocumentSection[] = [];
    if (this.document.is_stepper && this.document.steps) {
      this.document.steps.forEach(s => allSections.push(...s.sections));
    } else {
      allSections.push(...this.document.sections);
    }

    allSections.forEach((s: DocumentSection) => {
      s.columns.forEach((c) => {
        c.fields.forEach((f: DocumentField) => {
          if (f.depends_on) {
            const visible = this.evalExpression(f.depends_on);
            this.ctx.set_df_property(f.fieldname, 'hidden', visible ? 0 : 1);
          }
          if (f.mandatory_depends_on) {
            const mandatory = this.evalExpression(f.mandatory_depends_on);
            this.ctx.set_df_property(f.fieldname, 'mandatory', mandatory ? 1 : 0);
          }
        });
      });
    });

    allSections.forEach((s: DocumentSection) => {
      if (s.depends_on) {
        const visible = this.evalExpression(s.depends_on);
        this.ctx.set_section_property(s.id, 'hidden', visible ? 0 : 1);
      }
    });
  }

  private evalExpression(expr: string): boolean {
    try {
      const fn = new Function('doc', `return (${expr})`);
      return !!fn(this.formData);
    } catch (e) {
      console.warn(`[depends_on] Failed to evaluate: ${expr}`, e);
      return false;
    }
  }

  private applyHostStateOverrides() {
    this.syncFieldOverride(this.appliedReadonlyFields, this.readonlyFields, 'read_only');
    this.syncFieldOverride(this.appliedHiddenFields, this.hiddenFields, 'hidden');
    this.syncButtonOverride(this.appliedDisabledActionButtons, this.disabledActionButtons, 'disable_on_readonly');
    this.syncButtonOverride(this.appliedHiddenActionButtons, this.hiddenActionButtons, 'visible', false);
  }

  private syncFieldOverride(
    applied: Set<string>,
    nextItems: string[],
    prop: 'read_only' | 'hidden'
  ) {
    const next = new Set((nextItems || []).map(item => item?.trim()).filter(Boolean));

    applied.forEach(fieldname => {
      if (!next.has(fieldname)) {
        this.ctx.set_df_property(fieldname, prop, false);
      }
    });

    next.forEach(fieldname => {
      if (!applied.has(fieldname)) {
        this.ctx.set_df_property(fieldname, prop, true);
      }
    });

    applied.clear();
    next.forEach(fieldname => applied.add(fieldname));
  }

  private syncButtonOverride(
    applied: Set<string>,
    nextItems: string[],
    prop: 'disable_on_readonly' | 'visible',
    enabledValue: boolean = true
  ) {
    const next = new Set((nextItems || []).map(item => item?.trim()).filter(Boolean));

    applied.forEach(buttonId => {
      if (!next.has(buttonId)) {
        this.ctx.set_button_property(buttonId, prop, prop === 'visible' ? true : false);
      }
    });

    next.forEach(buttonId => {
      if (!applied.has(buttonId)) {
        this.ctx.set_button_property(buttonId, prop, enabledValue);
      }
    });

    applied.clear();
    next.forEach(buttonId => applied.add(buttonId));
  }

  toggleSection(sectionId: string) {
    const current = this.ctx.getSectionSignal(sectionId, 'collapsed')();
    this.ctx.set_section_property(sectionId, 'collapsed', !current);
  }

  isSingleFieldSection(section: DocumentSection): boolean {
    let count = 0;
    section.columns.forEach(c => count += c.fields.length);
    return count === 1;
  }

  getColumnClass(section: DocumentSection) {
    if (this.isSingleFieldSection(section)) return 'w-full';
    const count = section.columns.length || 1;

    const classes: Record<number, string> = {
      1: 'w-full',
      2: 'w-full md:w-1/2',
      3: 'w-full md:w-1/3',
      4: 'w-full md:w-1/4',
      5: 'w-full md:w-1/5',
      6: 'w-full md:w-1/6'
    };

    return classes[count] || 'w-full md:w-1/2';
  }

  getOptions(optStr?: string): string[] {
    if (!optStr) return [];
    return optStr.split('\n').map(o => o.trim()).filter(Boolean);
  }

  getIntroClass(color: string) {
    const map: any = {
      blue: 'bg-vf-info-50/50 border-vf-info-100 text-vf-info-700',
      orange: 'bg-vf-warning-50/50 border-vf-warning-100 text-vf-warning-700',
      red: 'bg-vf-danger-50/50 border-vf-danger-100 text-vf-danger-700',
      green: 'bg-vf-success-50/50 border-vf-success-100 text-vf-success-700',
      yellow: 'bg-vf-warning-50/50 border-vf-warning-100 text-vf-warning-700',
      gray: 'bg-vf-neutral-50 border-vf-neutral-200 text-vf-neutral-600'
    };
    return map[color] || map.gray;
  }

  getButtonClass(style?: string): string {
    const map: Record<string, string> = {
      primary: 'vf-btn vf-btn--primary',
      secondary: 'vf-btn',
      danger: 'vf-btn vf-btn--danger',
      ghost: 'vf-btn vf-btn--ghost',
    };
    return map[style ?? 'secondary'] || map['secondary'];
  }

  private emitButtonEvent(action: string, buttonName: string, packedData: any, source: 'default' | 'custom') {
    this.formAction.emit({
      action,
      buttonName,
      data: packedData,
      rawData: { ...this.formData },
      frm: this.ctx,
      source
    });
  }

  async onCustomButtonClick(btn: { id: string; label: string; action: (frm: VfFormContext, context?: VfButtonActionContext) => boolean | void | Promise<boolean | void> }) {
    if (this.disabled) return;

    const allowEmit = await this.resolveActionDecision(
      btn.action(this.ctx, { action: btn.id, label: btn.label, source: 'custom' })
    );
    if (!allowEmit) {
      return;
    }
    this.emitButtonEvent(btn.id, btn.label, this.packData(), 'custom');
  }

  async onAction(action: string) {
    if (this.disabled) return;

    if (action === 'delete') {
      // not implemented
      return;
    }

    if (action === 'submit') {
      this.submit();
    } else {
      const config = (this.ctx.actionsConfig() as any)?.[action.toLowerCase()];
      let allowEmit = true;
      const actionContext: VfButtonActionContext = {
        action,
        label: config?.label || action,
        source: 'custom'
      };
      if (config?.runtimeAction) {
        allowEmit = await this.resolveActionDecision(config.runtimeAction(this.ctx, actionContext));
      } else if (config?.action && this.runFormScripts) {
        allowEmit = this.ctx.execute(config.action, action) !== false;
      }

      if (!allowEmit) {
        return;
      }
      this.emitButtonEvent(action, config?.label || action, this.packData(), 'custom');
    }
  }

  private async resolveActionDecision(result: unknown): Promise<boolean> {
    const resolved = result && typeof (result as Promise<unknown>).then === 'function'
      ? await (result as Promise<unknown>)
      : result;
    return resolved !== false;
  }

  shouldShowReadonlyOverlay(field: DocumentField): boolean {
    if (!this.ctx.getFieldSignal(field.fieldname, 'read_only')()) {
      return false;
    }

    const value = this.formData[field.fieldname];
    if (value === undefined || value === null || value === '') {
      return true;
    }

    // Native Link inputs enforce read-only themselves; their navigation action must remain reachable.
    if (field.fieldtype === 'Link') return false;

    const runtimeRegex = this.ctx.getFieldSignal(field.fieldname, 'regex')();
    const pattern = typeof runtimeRegex === 'string' && runtimeRegex ? runtimeRegex : field.regex;
    const presetKind = getRegexPresetOption(pattern)?.kind;
    return presetKind !== 'email' && presetKind !== 'url';
  }

  isValidRegex(fieldname: string, pattern: string, customValue?: any): boolean {
    const value = customValue !== undefined ? customValue : this.formData[fieldname];
    if (value === undefined || value === null || value === '') return true;
    try {
      const resolvedPattern = resolveRegexPattern(pattern);
      if (!resolvedPattern) {
        return true;
      }
      const regex = new RegExp(resolvedPattern);
      return regex.test(String(value));
    } catch (e) {
      return false;
    }
  }

  public readonly Math = Math;

  getGridTableColumns(field: DocumentField) {
    const currentColumns = this.ctx.getFieldSignal(field.fieldname, 'table_fields')() || [];
    const visibleColumns = currentColumns.filter((col: any) => !col.hidden);
    const listViewColumns = visibleColumns.filter((col: any) => col.in_list_view);
    return (listViewColumns.length > 0 ? listViewColumns : visibleColumns).slice(0, 6);
  }

  getHiddenGridColumnCount(field: DocumentField) {
    const currentColumns = this.ctx.getFieldSignal(field.fieldname, 'table_fields')() || [];
    const visibleColumns = currentColumns.filter((col: any) => !col.hidden);
    const listViewColumns = visibleColumns.filter((col: any) => col.in_list_view);
    const sourceColumns = listViewColumns.length > 0 ? listViewColumns : visibleColumns;
    return Math.max(0, sourceColumns.length - this.getGridTableColumns(field).length);
  }

  getTableEmptyStateColspan(field: DocumentField) {
    return this.getGridTableColumns(field).length + (this.getHiddenGridColumnCount(field) > 0 ? 3 : 2);
  }

  editTableRow(field: DocumentField, index: number) {
    const row = this.formData[field.fieldname][index];
    const tableFields = field.table_fields || [];

    const promptFields: DocumentField[] = tableFields.map(tf => ({
      id: tf.id,
      fieldname: tf.fieldname,
      label: tf.label,
      fieldtype: tf.fieldtype as any,
      mandatory: tf.mandatory,
      options: tf.options,
      regex: tf.regex,
      default: row[tf.fieldname],
      read_only: this.ctx.isReadOnly()
    }));

    const title = this.ctx.isReadOnly() ? (field.label || 'Row Detail') : `Edit Row #${index + 1}`;
    const secretHandler = this.secretHandler ? withSecretTable(this.secretHandler, { fieldname: field.fieldname, rowIndex: index }) : undefined;
    this.ctx.prompt(promptFields, (values) => {
      Object.assign(row, values);
      this.onFieldChange(field.fieldname);
    }, title, this.ctx.isReadOnly(), secretHandler);
  }

  /** With a secret handler, Password cells hold a VfSecretState or '' like top-level Password fields. */
  private secureRow(field: DocumentField, row: Record<string, any>) {
    if (!this.secretHandler) return row;
    (field.table_fields || []).forEach((column: any) => {
      if (column.fieldtype === 'Password' && column.fieldname in row) row[column.fieldname] = toSecretFormValue(row[column.fieldname]);
    });
    return row;
  }

  addTableRow(fieldname: string) {
    this.ctx.add_row(fieldname);
  }

  removeTableRow(fieldname: string, index: number) {
    this.ctx.remove_row(fieldname, index);
  }

  private markFieldsSubmitted() {
    this.fieldComponents?.forEach(field => {
      field.submitted = true;
    });
  }

  clearValidationErrors() {
    this.validationErrors = [];
    this.pendingInvalidField = null;
  }

  describeFieldError(path: string) {
    const [parentFieldname, childFieldname] = path.split('.');
    const parentField = this.findField(parentFieldname);

    if (childFieldname && parentField && this.isTableField(parentField.fieldtype)) {
      const childField = parentField.table_fields?.find(field => field.fieldname === childFieldname);
      const parentLabel = parentField.label || parentFieldname;
      const childLabel = childField?.label || childFieldname;
      return `${parentLabel} -> ${childLabel}`;
    }

    return parentField?.label || path;
  }

  private findField(fieldname: string) {
    const allSections: DocumentSection[] = [];
    if (this.document.is_stepper && this.document.steps) {
      this.document.steps.forEach(step => allSections.push(...step.sections));
    } else {
      allSections.push(...this.document.sections);
    }

    for (const section of allSections) {
      for (const column of section.columns) {
        for (const field of column.fields) {
          if (field.fieldname === fieldname) {
            return field;
          }
        }
      }
    }

    return null;
  }
}
