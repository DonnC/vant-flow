import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DoCheck,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { QuillModule } from 'ngx-quill';
import { firstValueFrom } from 'rxjs';
import { DocumentField, VfLinkDataSource, VfLinkFieldConfig, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretContext, VfSecretHandler, VfSecretState, VfStoredMedia } from '../models/document.model';
import { toSecretFormValue } from '../secret-field';
import { VfFormContext } from '../services/form-context';
import { VF_LINK_HREF } from '../link-href';
import { getRegexPresetOption, resolveRegexPattern } from '../utils/regex-presets';
import { VfUiPrimitivesModule } from '../ui/ui-primitives.module';
import { VfIconButton } from './shared/icon-button.component';

import QuillTableBetter from 'quill-table-better';
import Quill from "quill";
Quill.register({ 'modules/table-better': QuillTableBetter }, true);

@Component({
  selector: 'vf-field',
  standalone: true,
  host: {
    class: 'block',
  },
  imports: [CommonModule, FormsModule, QuillModule, VfUiPrimitivesModule, VfIconButton],
  template: `
    <ng-template #mediaWarning let-message>
      @if (message) {
        <span class="vf-media-warning" tabindex="0" role="img" [attr.aria-label]="message" [attr.title]="message" (click)="$event.stopPropagation()">
          !<span class="vf-media-warning-tooltip" role="tooltip">{{ message }}</span>
        </span>
      }
    </ng-template>
    <div class="field-group transition-all duration-200" [class.ui-field-error]="!validate() && (value || submitted)" [class.vf-invalid]="!validate() && (value || submitted)" [class.vf-readonly]="disabled && !isProcessingMedia" [class.compact]="compact">
      @if (shouldShowLabel) {
        <div class="vf-label">
          <label class="flex min-w-0 items-center gap-1">
            {{ label }}
            @if (isMandatory) {
              <span class="vf-required">*</span>
            }
            @if (field.fieldtype === 'Signature') {
              <ng-container *ngTemplateOutlet="mediaWarning; context: { $implicit: signatureMediaIssue }"></ng-container>
            } @else if (field.fieldtype === 'Attach') {
              <ng-container *ngTemplateOutlet="mediaWarning; context: { $implicit: mediaUploadError }"></ng-container>
            }
          </label>
          @if (showValueActions) {
            <span class="vf-value-actions ml-auto flex items-center gap-0.5">
              <a class="vf-value-action"
                [href]="actionableHref!"
                target="_blank"
                rel="noopener noreferrer"
                [attr.aria-label]="actionableLabel"
                [attr.title]="actionableLabel"
                (click)="$event.stopPropagation()">
                @if (regexPresetKind === 'email') {
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                    <path d="m3 7 9 6 9-6"></path>
                  </svg>
                } @else {
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M14 3h7v7"></path>
                    <path d="M10 14 21 3"></path>
                    <path d="M21 14v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h4"></path>
                  </svg>
                }
              </a>
              <button type="button" class="vf-value-action"
                [attr.aria-label]="copyLabel"
                [attr.title]="copyLabel"
                (click)="copyValue($event)">
                @if (valueCopied) {
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5"></path>
                  </svg>
                } @else {
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="9" y="9" width="12" height="12" rx="2"></rect>
                    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"></path>
                  </svg>
                }
              </button>
            </span>
          }
        </div>
      }

      <div class="relative group/input">
        @switch (field.fieldtype) {
          <!-- ... switches ... -->
          @case ('Check') {
            <label class="flex items-center gap-2.5 min-h-vf-control cursor-pointer">
              <input type="checkbox"
                class="ui-checkbox h-4 w-4 rounded accent-vf-primary-600"
                [ngModel]="value === 1 || value === true"
                (ngModelChange)="onValueChange($event ? 1 : 0)"
                [disabled]="disabled">
              @if (!compact) {
                <span class="text-vf text-vf-neutral-700">{{ field.label }}</span>
              }
            </label>
          }
          @case ('Text') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate" (click)="onValueChange(value)">
                {{ value || placeholder }}
              </div>
            } @else {
              <textarea
                class="vf-control"
                rows="3"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [placeholder]="placeholder"
                [disabled]="disabled"></textarea>
            }
          }
          @case ('Html') {
            <div class="editor-preview rounded-lg overflow-hidden bg-vf-surface transition-all border border-vf-neutral-200">
              <div class="editor-preview__content" [innerHTML]="getTrustedHtml(value)"></div>
            </div>
          }
          @case ('Select') {
            <select
              class="vf-control"
              (click)="onInputClick($event)"
              [ngModel]="value"
              (ngModelChange)="onValueChange($event)"
              [disabled]="disabled">
              <option value="">{{ field.placeholder || 'Select an option...' }}</option>
              @for (opt of options; track opt) {
                <option [value]="opt">{{ opt }}</option>
              }
            </select>
          }
          @case ('Url') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate" (click)="onInputClick($event)">
                {{ getLinkDisplayValue(value) || placeholder }}
              </div>
            } @else if (hasLinkDataSource) {
              <div class="relative">
                <input
                  #linkInputEl
                  type="text"
                  class="vf-control"
                  autocomplete="off"
                  [ngModel]="linkInputValue"
                  (ngModelChange)="onLinkSearchChange($event)"
                  (focus)="openLinkDropdown()"
                  (blur)="onLinkBlur()"
                  [placeholder]="placeholder || 'Search and select...'"
                  [disabled]="disabled">

                @if (linkLoading) {
                  <div class="absolute right-3 top-1/2 -translate-y-1/2 text-vf-neutral-300">
                    <svg class="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                    </svg>
                  </div>
                } @else if (value) {
                  <div class="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    @if (getLinkedDocumentHref()) {
                      <vf-icon-button
                        (mousedown)="$event.preventDefault()"
                        (click)="openLinkedDocument($event)"
                        tone="brand"
                        [soft]="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25">
                          <path d="M14 3h7v7"></path>
                          <path d="M10 14L21 3"></path>
                          <path d="M21 14v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h4"></path>
                        </svg>
                      </vf-icon-button>
                    }
                    @if (!disabled) {
                    <vf-icon-button
                      (mousedown)="$event.preventDefault()"
                      (click)="clearLinkSelection()"
                      tone="danger"
                      [soft]="true">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M18 6L6 18M6 6l12 12"/>
                      </svg>
                    </vf-icon-button>
                    }
                  </div>
                }

                @if (showLinkDropdown) {
                  <div class="z-30 overflow-hidden rounded-2xl border border-vf-neutral-200 bg-vf-surface shadow-2xl"
                    [ngStyle]="linkDropdownStyles">
                    @if (linkError) {
                      <div class="px-4 py-3 text-sm text-vf-danger-600 bg-vf-danger-50 border-b border-vf-danger-100">
                        {{ linkError }}
                      </div>
                    }

                    @if (linkResults.length > 0) {
                      <div class="max-h-72 overflow-y-auto">
                        @for (item of linkResults; track getLinkItemTrack(item)) {
                          <button
                            type="button"
                            (mousedown)="$event.preventDefault()"
                            (click)="selectLinkOption(item)"
                            class="w-full text-left px-4 py-3 hover:bg-vf-neutral-50 transition-colors border-b border-vf-neutral-100 last:border-b-0">
                            <div class="text-[14px] font-medium text-vf-neutral-800 leading-tight">{{ getLinkTitle(item) }}</div>
                            @if (getLinkDescription(item)) {
                              <div class="text-[12px] text-vf-neutral-500 mt-1 leading-snug">{{ getLinkDescription(item) }}</div>
                            }
                          </button>
                        }
                      </div>
                    } @else if (!linkLoading && !linkError) {
                      <div class="px-4 py-3 text-sm text-vf-neutral-400">
                        No results found.
                      </div>
                    }

                    @if (linkFilterSummary.length > 0) {
                      <div class="px-4 py-3 text-xs text-vf-neutral-500 bg-vf-neutral-50 border-t border-vf-neutral-100 italic">
                        Filtered by: {{ linkFilterSummary }}
                      </div>
                    }
                  </div>
                }
              </div>
            } @else {
              <input
                type="text"
                class="vf-control"
                (click)="onInputClick($event)"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [placeholder]="placeholder"
                [disabled]="disabled">
            }
          }
          @case ('Link') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate" (click)="onInputClick($event)">
                {{ getLinkDisplayValue(value) || placeholder || (field.options ? 'Reference ' + field.options : 'Reference document') }}
              </div>
            } @else if (hasLinkDataSource) {
              <div class="relative">
                <input
                  #linkInputEl
                  type="text"
                  class="vf-control"
                  autocomplete="off"
                  [ngModel]="linkInputValue"
                  (ngModelChange)="onLinkSearchChange($event)"
                  (focus)="openLinkDropdown()"
                  (blur)="onLinkBlur()"
                  [placeholder]="placeholder || (field.options ? 'Reference ' + field.options : 'Reference document')"
                  [disabled]="disabled">

                @if (linkLoading) {
                  <div class="absolute right-3 top-1/2 -translate-y-1/2 text-vf-neutral-300">
                    <svg class="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                    </svg>
                  </div>
                } @else if (value) {
                  <div class="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    @if (getLinkedDocumentHref()) {
                      <vf-icon-button
                        (mousedown)="$event.preventDefault()"
                        (click)="openLinkedDocument($event)"
                        tone="brand"
                        [soft]="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25">
                          <path d="M14 3h7v7"></path>
                          <path d="M10 14L21 3"></path>
                          <path d="M21 14v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h4"></path>
                        </svg>
                      </vf-icon-button>
                    }
                    @if (!disabled) {
                    <vf-icon-button
                      (mousedown)="$event.preventDefault()"
                      (click)="clearLinkSelection()"
                      tone="danger"
                      [soft]="true">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M18 6L6 18M6 6l12 12"/>
                      </svg>
                    </vf-icon-button>
                    }
                  </div>
                }

                @if (showLinkDropdown) {
                  <div class="z-30 overflow-hidden rounded-2xl border border-vf-neutral-200 bg-vf-surface shadow-2xl"
                    [ngStyle]="linkDropdownStyles">
                    @if (linkError) {
                      <div class="px-4 py-3 text-sm text-vf-danger-600 bg-vf-danger-50 border-b border-vf-danger-100">
                        {{ linkError }}
                      </div>
                    }

                    @if (linkResults.length > 0) {
                      <div class="max-h-72 overflow-y-auto">
                        @for (item of linkResults; track getLinkItemTrack(item)) {
                          <button
                            type="button"
                            (mousedown)="$event.preventDefault()"
                            (click)="selectLinkOption(item)"
                            class="w-full text-left px-4 py-3 hover:bg-vf-neutral-50 transition-colors border-b border-vf-neutral-100 last:border-b-0">
                            <div class="text-[14px] font-medium text-vf-neutral-800 leading-tight">{{ getLinkTitle(item) }}</div>
                            @if (getLinkDescription(item)) {
                              <div class="text-[12px] text-vf-neutral-500 mt-1 leading-snug">{{ getLinkDescription(item) }}</div>
                            }
                          </button>
                        }
                      </div>
                    } @else if (!linkLoading && !linkError) {
                      <div class="px-4 py-3 text-sm text-vf-neutral-400">
                        No results found.
                      </div>
                    }
                  </div>
                }
              </div>
            } @else {
              <input
                type="text"
                class="vf-control"
                (click)="onInputClick($event)"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [placeholder]="placeholder || (field.options ? 'Reference ' + field.options : 'Reference document')"
                [disabled]="disabled">
            }
          }
          @case ('Button') {
            <div class="py-1">
              <button
                type="button"
                (click)="onValueChange(value)"
                [disabled]="disabled"
                class="px-5 py-2 rounded-lg text-sm font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50 disabled:active:scale-100"
                [ngClass]="getButtonClass(field.options)">
                {{ label }}
              </button>
            </div>
          }
          @case ('Text Editor') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate italic text-vf-neutral-500" (click)="onInputClick($event)">
                {{ stripHtml(value) || placeholder }}
              </div>
            } @else {
              @if (disabled) {
                <div class="editor-preview rounded-lg overflow-hidden bg-vf-surface transition-all border border-vf-neutral-200">
                  <div class="editor-preview__content" [innerHTML]="getReadonlyEditorHtml(value)"></div>
                </div>
              } @else {
                <div class="rounded-lg overflow-hidden bg-vf-surface focus-within:ring-2 focus-within:ring-vf-primary-50/50 transition-all border border-vf-neutral-200">
                  <quill-editor
                    class="ql-vf-style"
                    [ngModel]="value"
                    (onContentChanged)="onValueChange($event.html)"
                    [readOnly]="false"
                    [placeholder]="field.placeholder || 'Type here...'"
                    theme="snow"
                  ></quill-editor>
                </div>
              }
            }
          }
          @case ('Date') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate font-mono text-[11px]" (click)="onInputClick($event)">
                {{ value || placeholder }}
              </div>
            } @else {
              <input type="date"
                class="vf-control"
                (click)="onInputClick($event)"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [disabled]="disabled">
            }
          }
          @case ('Datetime') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate font-mono text-[11px]" (click)="onInputClick($event)">
                {{ value | date:'short' }}
              </div>
            } @else {
              <input type="datetime-local"
                class="vf-control"
                (click)="onInputClick($event)"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [disabled]="disabled">
            }
          }
          @case ('Time') {
            @if (compact) {
              <div class="vf-control cursor-pointer truncate font-mono text-[11px]" (click)="onInputClick($event)">
                {{ value || placeholder }}
              </div>
            } @else {
              <input type="time"
                class="vf-control"
                (click)="onInputClick($event)"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [disabled]="disabled">
            }
          }
          @case ('Signature') {
            @if (compact) {
              <div class="flex items-center gap-1.5 py-1 px-2 rounded bg-vf-neutral-50 border border-vf-neutral-200 w-fit cursor-pointer"
                   (click)="onInputClick($event)">
                @if (signatureMediaIssue) {
                  <ng-container *ngTemplateOutlet="mediaWarning; context: { $implicit: signatureMediaIssue }"></ng-container>
                } @else if (value) {
                  <div class="w-1.5 h-1.5 rounded-full bg-vf-success-500"></div>
                  <span class="text-[10px] font-bold text-vf-neutral-600 uppercase tracking-tighter">Signed</span>
                } @else {
                  <div class="w-1.5 h-1.5 rounded-full bg-vf-neutral-300"></div>
                  <span class="text-[10px] font-bold text-vf-neutral-400 uppercase tracking-tighter">No Signature</span>
                }
              </div>
            } @else {
              <div class="space-y-2">
                <div class="relative bg-vf-neutral-50 border border-vf-neutral-200 rounded-xl overflow-hidden group/sig">
                  <canvas #signatureCanvas
                    class="w-full h-40 cursor-crosshair touch-none"
                    (mousedown)="startDrawing($event)"
                    (mousemove)="draw($event)"
                    (mouseup)="stopDrawing()"
                    (mouseleave)="stopDrawing()"
                    (touchstart)="startDrawing($event)"
                    (touchmove)="draw($event)"
                    (touchend)="stopDrawing()"></canvas>
                  
                  @if (!value && !isDrawing) {
                    <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span class="text-xs text-vf-neutral-400 font-medium">Draw your signature here</span>
                    </div>
                  }
  
                  @if (!shouldShowLabel && signatureMediaIssue) {
                    <div class="absolute top-2 left-2"><ng-container *ngTemplateOutlet="mediaWarning; context: { $implicit: signatureMediaIssue }"></ng-container></div>
                  }
                  @if (value && !isDrawing && !disabled) {
                    <div class="absolute top-2 right-2 flex gap-1.5 opacity-0 group-sig:opacity-100 group-hover/sig:opacity-100 transition-opacity">
                      <vf-icon-button (pressed)="clearSignature()" 
                        class="bg-vf-surface shadow-sm border border-vf-neutral-200"
                        size="md" tone="danger">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
                      </vf-icon-button>
                    </div>
                  }
                </div>
                @if (value && signatureMediaReady && !signatureMediaIssue) {
                  <div class="flex items-center gap-2 px-1">
                    <div class="w-2 h-2 rounded-full bg-vf-success-500 animate-pulse"></div>
                    <span class="text-[10px] text-vf-success-600 font-bold tracking-tight uppercase">Signature Captured</span>
                  </div>
                }
              </div>
            }
          }
          @case ('Attach') {
            @if (compact) {
              <div class="flex items-center gap-1.5 py-1 px-2 rounded bg-vf-neutral-50 border border-vf-neutral-200 w-fit cursor-pointer"
                   (click)="onInputClick($event)">
                <ng-container *ngTemplateOutlet="mediaWarning; context: { $implicit: attachmentMediaIssue }"></ng-container>
                @if (attachments.length > 0) {
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="text-vf-primary-600"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
                  <span class="text-[10px] font-bold text-vf-neutral-600">{{ attachments.length }} {{ attachments.length === 1 ? 'file' : 'files' }}</span>
                } @else {
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="text-vf-neutral-300"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
                  <span class="text-[10px] font-bold text-vf-neutral-400 uppercase tracking-tighter">Empty</span>
                }
              </div>
            } @else {
              <div class="space-y-3">
                <!-- Dropzone -->
                @if (!disabled) {
                  <div 
                    class="relative border-2 border-dashed border-vf-neutral-200 rounded-xl p-6 transition-all group/drop cursor-pointer hover:border-vf-primary-400 hover:bg-vf-primary-50/30"
                    [class.border-vf-primary-500]="isDraggingFile"
                    [class.bg-vf-primary-50]="isDraggingFile"
                    (dragover)="onDragOver($event)"
                    (dragleave)="onDragLeave($event)"
                    (drop)="onDrop($event)"
                    (click)="triggerFileInput()">
                    
                    <input type="file" #fileInput class="hidden" 
                      [accept]="attachConfig.accept"
                      [multiple]="attachConfig.maxFiles > 1"
                      (change)="onFileSelected($event)">
                    @if (canShowCameraButton) {
                      <input type="file" #cameraInput class="hidden"
                        [accept]="cameraAccept"
                        [attr.capture]="cameraCaptureMode"
                        [multiple]="false"
                        (change)="onCameraSelected($event)">
                    }
    
                    @if (canShowCameraButton) {
                      <button
                        type="button"
                        class="absolute top-3 right-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-vf-neutral-200 bg-vf-surface/95 text-vf-neutral-500 shadow-sm transition-all hover:border-vf-primary-200 hover:text-vf-primary-600 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                        (click)="triggerCameraInput($event)"
                        [disabled]="cameraButtonDisabled"
                        title="Capture image">
                        @if (isCheckingCamera) {
                          <svg class="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                          </svg>
                        } @else {
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14.5 4H9.5l-1.4 2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.1L14.5 4z"/>
                            <circle cx="12" cy="12" r="3.5"/>
                          </svg>
                        }
                      </button>
                    }

                    <div class="flex flex-col items-center gap-2 text-center">
                      <div class="w-10 h-10 rounded-full bg-vf-neutral-100 flex items-center justify-center text-vf-neutral-400 group-hover/drop:bg-vf-primary-100 group-hover/drop:text-vf-primary-600 transition-colors">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>
                      </div>
                      <div>
                        <p class="text-[13px] text-vf-neutral-600 font-bold">Click or drag to upload</p>
                        @if (cameraCaptureEnabled) {
                          <p class="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-vf-primary-500">or tap the camera to capture</p>
                        }
                        <p class="text-[11px] text-vf-neutral-400">{{ attachConfig.accept || 'All files' }} • Max {{ attachConfig.maxSizeText }}</p>
                      </div>
                    </div>
                  </div>
                  @if (cameraCaptureEnabled && cameraStatusMessage) {
                    <div class="rounded-xl border px-3 py-2 text-[11px] font-medium" [ngClass]="cameraStatusClasses">
                      {{ cameraStatusMessage }}
                    </div>
                  }
                } @else if (attachments.length === 0) {
                  <div class="p-4 bg-vf-neutral-50 border border-vf-neutral-100 rounded-xl text-center">
                    <p class="text-[11px] text-vf-neutral-400 font-bold uppercase tracking-widest italic">No files attached</p>
                  </div>
                }
  
                <!-- File List -->
                @if (attachments.length > 0) {
                  <div class="space-y-2">
                    @for (file of attachments; track file; let i = $index) {
                      <div class="flex items-center justify-between p-2.5 bg-vf-surface border border-vf-neutral-100 rounded-lg group/file hover:border-vf-neutral-200 transition-all shadow-sm">
                        <div class="flex items-center gap-3 min-w-0">
                          <!-- Preview Icon -->
                          <div class="w-9 h-9 rounded-md bg-vf-neutral-50 flex items-center justify-center shrink-0 overflow-hidden">
                            @if (isImage(file.type) && !mediaIssue(file)) {
                              @if (getMediaUrl(file); as mediaUrl) {
                                <img [src]="mediaUrl" [alt]="file.name || 'Attachment'" class="w-full h-full object-cover" (error)="markMediaUnavailable(file, 'Image preview unavailable')">
                              }
                            } @else {
                              <svg class="text-vf-neutral-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                            }
                          </div>
                          <div class="min-w-0">
                            <div class="flex items-center gap-1.5 mb-1">
                              <p class="text-[12px] font-bold text-vf-neutral-700 truncate leading-none">{{ file.name }}</p>
                              <ng-container *ngTemplateOutlet="mediaWarning; context: { $implicit: mediaIssue(file) }"></ng-container>
                            </div>
                            <p class="text-[10px] text-vf-neutral-400 font-medium tracking-tight uppercase">{{ getFileSize(file.size) }}</p>
                          </div>
                        </div>
                        <div class="flex items-center gap-1 transition-opacity" 
                            [ngClass]="{'opacity-0': !disabled, 'group-hover/file:opacity-100': !disabled}">
                          <vf-icon-button (pressed)="downloadFile(file)" tone="brand">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
                          </vf-icon-button>
                          @if (!disabled) {
                            <vf-icon-button (pressed)="removeFile(i)" tone="danger">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
                            </vf-icon-button>
                          }
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            }
          }
          @case ('Password') {
            @if (secretHandler) {
              @if (secretState && !secretEditing) {
                <div class="vf-control flex items-center gap-2 min-h-[42px]" data-vf-secret="set">
                  <span class="flex-1 truncate" title="A value is stored">
                    {{ secretState.hint || '••••••••' }}
                  </span>
                  @if (!disabled) {
                    <vf-icon-button title="Replace" tone="brand" [soft]="true" (pressed)="startSecretReplace()" data-vf-secret-action="replace">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
                    </vf-icon-button>
                    <vf-icon-button title="Clear" tone="danger" [soft]="true" [disabled]="secretSaving" (pressed)="clearSecret()" data-vf-secret-action="clear">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
                    </vf-icon-button>
                  }
                </div>
              } @else if (disabled) {
                <div class="vf-control flex items-center min-h-[42px] text-vf-neutral-500" data-vf-secret="unset">{{ compact ? '' : 'Not set' }}</div>
              } @else {
                <div class="flex items-center gap-2" data-vf-secret="edit">
                  <input type="password"
                    class="vf-control flex-1"
                    autocomplete="new-password"
                    [(ngModel)]="secretDraft"
                    (change)="saveSecret()"
                    (keydown.enter)="$event.preventDefault(); saveSecret()"
                    [placeholder]="placeholder"
                    [disabled]="secretSaving">
                  @if (secretEditing) {
                    <vf-icon-button title="Keep the current value" [soft]="true" [disabled]="secretSaving" (pressed)="cancelSecretReplace()" data-vf-secret-action="cancel">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3"/></svg>
                    </vf-icon-button>
                  }
                </div>
              }
              @if (secretSaving) { <p class="mt-1 text-xs text-vf-neutral-500" role="status">Saving…</p> }
              @if (secretError) { <p class="mt-1 text-xs text-vf-danger-600" role="alert">{{ secretError }}</p> }
            } @else {
              <input type="password"
                class="vf-control"
                [ngModel]="value"
                (ngModelChange)="onValueChange($event)"
                [placeholder]="placeholder"
                [disabled]="disabled">
            }
          }
          @default {
            <div>
              @if (disabled && showInlineActionLink) {
                <div class="vf-control flex items-center min-h-[42px]">
                  <span class="truncate">{{ value || placeholder }}</span>
                </div>
              } @else {
                <input
                  [type]="resolvedTextInputType"
                  class="vf-control"
                  (click)="onInputClick($event)"
                  [ngModel]="value"
                  (ngModelChange)="onValueChange($event)"
                  [placeholder]="placeholder"
                  [disabled]="disabled">
              }

            </div>
          }
        }

        @if (field.description) {
          <div class="vf-help">{{ field.description }}</div>
        }

        @if (disabled && !isEditor && field.fieldtype !== 'Attach' && field.fieldtype !== 'Link' && !showInlineActionLink) {
          <div class="absolute inset-0 bg-transparent cursor-not-allowed"></div>
        }
      </div>
    </div>
  `,
  styles: [`
    .vf-value-action { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:5px; color:rgb(var(--vf-neutral-400)); transition:color .15s, background-color .15s; }
    .vf-value-action:hover { color:rgb(var(--vf-primary-600)); background:rgb(var(--vf-primary-50)); }
    .vf-value-action:focus-visible { outline:2px solid rgb(var(--vf-primary-400)); outline-offset:1px; }
    .vf-value-actions { margin-top:-4px; margin-bottom:-4px; }
    .vf-media-warning { position:relative; display:inline-flex; flex-shrink:0; align-items:center; justify-content:center; width:14px; height:14px; border-radius:50%; background:rgb(var(--vf-warning-50)); color:rgb(var(--vf-warning-700)); border:1px solid rgb(var(--vf-warning-300)); font:bold 10px/1 sans-serif; cursor:help; }
    .vf-media-warning:focus-visible { outline:2px solid rgb(var(--vf-warning-400)); outline-offset:2px; }
    .vf-media-warning-tooltip { display:none; position:absolute; z-index:30; top:calc(100% + 5px); left:0; width:max-content; max-width:220px; padding:5px 8px; border-radius:5px; background:rgb(var(--vf-neutral-800)); color:#fff; font:normal 11px/1.4 sans-serif; white-space:normal; }
    .vf-media-warning:hover .vf-media-warning-tooltip, .vf-media-warning:focus .vf-media-warning-tooltip { display:block; }
    /* Compact mode (for tables) */
    .field-group.compact .vf-control {
      @apply bg-transparent border-0 focus:ring-0 focus:bg-vf-surface rounded hover:bg-vf-neutral-100/50 text-xs;
      min-height: 2.1rem;
      box-shadow: none;
      padding: 0.35rem 0.5rem;
      line-height: 1.1rem;
    }

    .field-group.compact select.vf-control {
      padding-right: 1.65rem;
      background-position: right 0.45rem center;
    }

    .field-group.compact textarea.vf-control {
      min-height: 2.1rem;
      resize: none;
    }


    ::ng-deep .ql-vf-style .ql-toolbar {
      @apply bg-vf-neutral-50 border-0 border-b border-vf-neutral-200 py-2 px-3 !important;
    }
    ::ng-deep .ql-vf-style.ql-snow {
      @apply border-0 !important;
    }
    ::ng-deep .ql-vf-style .ql-container {
      @apply border-0 text-vf-neutral-700 font-sans !important;
      font-size: 13.5px;
      min-height: 150px !important;
    }
    ::ng-deep .ql-vf-style .ql-editor {
      @apply px-4 py-3 leading-relaxed;
    }

    /* Quill Table Better Styling */
    ::ng-deep .ql-editor table {
      border-collapse: collapse;
      width: 100% !important;
      margin-bottom: 1rem;
    }
    ::ng-deep .ql-editor table td {
      border: 1px solid rgb(var(--vf-neutral-200)) !important;
      padding: 8px !important;
      min-width: 50px;
    }

    /* Read-only Text Editor Preview */
    .editor-preview__content {
      @apply px-4 py-3 text-vf-neutral-700 leading-relaxed;
      min-height: 110px;
      font-size: 13.5px;
    }
    .editor-preview__content:empty::before {
      content: 'No content';
      @apply text-vf-neutral-400 italic;
    }
    .editor-preview__content ::ng-deep p {
      margin: 0 0 0.75rem;
    }
    .editor-preview__content ::ng-deep p:last-child {
      margin-bottom: 0;
    }
    .editor-preview__content ::ng-deep table {
      border-collapse: collapse;
      width: 100%;
      margin: 0.75rem 0 1rem;
      table-layout: auto;
    }
    .editor-preview__content ::ng-deep th,
    .editor-preview__content ::ng-deep td {
      border: 1px solid rgb(var(--vf-neutral-300));
      padding: 0.55rem 0.7rem;
      vertical-align: top;
      text-align: left;
    }
    .editor-preview__content ::ng-deep th {
      @apply bg-vf-neutral-50 font-semibold text-vf-neutral-800;
    }
    .editor-preview__content ::ng-deep ul,
    .editor-preview__content ::ng-deep ol {
      margin: 0.75rem 0 0.75rem 1.25rem;
      padding-left: 1rem;
    }
    .editor-preview__content ::ng-deep blockquote {
      border-left: 3px solid rgb(var(--vf-neutral-300));
      margin: 0.75rem 0;
      padding-left: 0.9rem;
      color: rgb(var(--vf-neutral-600));
    }
    .editor-preview__content ::ng-deep pre {
      @apply bg-vf-neutral-950 text-vf-success-300 rounded-xl;
      padding: 0.85rem 1rem;
      overflow-x: auto;
      margin: 0.75rem 0;
      font-size: 12px;
    }
    .editor-preview__content ::ng-deep img {
      max-width: 100%;
      height: auto;
      border-radius: 0.75rem;
      margin: 0.75rem 0;
    }
  `]
})
export class VfField implements AfterViewInit, OnInit, DoCheck {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sanitizer = inject(DomSanitizer);
  @ViewChild('signatureCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('cameraInput') cameraInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('linkInputEl') linkInputRef?: ElementRef<HTMLInputElement>;

  @Input() field!: DocumentField;
  @Input() value: any;
  @Input() readOnly: boolean = false;
  @Input() hideLabel: boolean = false;
  @Input() compact: boolean = false;
  @Input() preferFieldDefinition: boolean = false;
  @Input() mediaHandler?: VfMediaHandler;
  @Input() mediaResolver?: VfMediaResolver;
  @Input() linkDataSource?: VfLinkDataSource;
  @Input() linkRequestObserver?: VfLinkRequestObserver;
  @Input() formMetadata?: any;
  @Input() secretHandler?: VfSecretHandler;
  @Input() secretTable?: { fieldname: string; rowIndex: number };
  @Output() valueChange = new EventEmitter<any>();

  public submitted: boolean = false;
  secretDraft = '';
  secretEditing = false;
  secretSaving = false;
  secretError = '';

  ctx = inject(VfFormContext, { optional: true });
  http = inject(HttpClient);
  private readonly linkHref = inject(VF_LINK_HREF, { optional: true });

  get shouldShowLabel() {
    return !this.hideLabel && !this.compact && this.field.fieldtype !== 'Button' && this.field.fieldtype !== 'Check';
  }

  get label() {
    if (this.preferFieldDefinition) {
      return this.field.label;
    }
    return this.ctx?.getFieldSignal(this.field.fieldname, 'label')() || this.field.label;
  }

  get placeholder() {
    // An empty read-only value shows a dash, so it reads as "no value" rather than a missing field.
    if (this.disabled && !this.isProcessingMedia && !this.compact) return '—';
    return this.field.placeholder || (this.compact ? this.field.label : '');
  }

  get isMandatory() {
    if (this.preferFieldDefinition) {
      return this.field.mandatory;
    }
    return this.ctx?.getFieldSignal(this.field.fieldname, 'mandatory')() || this.field.mandatory;
  }

  get disabled() {
    const runtimeReadOnly = this.preferFieldDefinition ? false : this.ctx?.getFieldSignal(this.field.fieldname, 'read_only')();
    return this.isProcessingMedia || this.readOnly || (this.ctx?.isReadOnly() || runtimeReadOnly || false);
  }

  get isEditor() {
    return this.field.fieldtype === 'Text Editor';
  }

  get options() {
    const opt = this.preferFieldDefinition ? this.field.options : this.ctx?.getFieldSignal(this.field.fieldname, 'options')() ?? this.field.options;
    if (!opt) return [];
    if (this.field.fieldtype === 'Attach') return [opt];
    return String(opt).split('\n').map(o => o.trim()).filter(Boolean);
  }

  get regex() {
    if (this.preferFieldDefinition) {
      return this.field.regex;
    }
    return this.ctx?.getFieldSignal(this.field.fieldname, 'regex')() ?? this.field.regex;
  }

  get regexPresetKind() {
    return getRegexPresetOption(this.regex)?.kind ?? null;
  }

  get resolvedTextInputType() {
    if (this.field.fieldtype === 'Int' || this.field.fieldtype === 'Float') {
      return 'number';
    }
    if (this.regexPresetKind === 'email') {
      return 'email';
    }
    if (this.regexPresetKind === 'url') {
      return 'url';
    }
    return 'text';
  }

  get actionableHref() {
    const rawValue = String(this.value ?? '').trim();
    if (!rawValue) {
      return null;
    }

    if (this.regexPresetKind === 'email') {
      return `mailto:${rawValue}`;
    }

    if (this.regexPresetKind === 'url') {
      return /^https?:\/\//i.test(rawValue) ? rawValue : `https://${rawValue}`;
    }

    return null;
  }

  get actionableLabel() {
    if (this.regexPresetKind === 'email') {
      return `Send email to ${this.value}`;
    }
    return `Open ${this.value}`;
  }

  get showInlineActionLink() {
    return !this.compact && !!this.actionableHref;
  }

  get showValueActions() {
    return this.showInlineActionLink && !this.isEditor;
  }

  get copyLabel() {
    if (this.valueCopied) return 'Copied';
    return this.regexPresetKind === 'email' ? 'Copy email address' : 'Copy link';
  }

  valueCopied = false;
  private copiedTimer?: ReturnType<typeof setTimeout>;

  async copyValue(event: Event) {
    event.stopPropagation();
    const text = String(this.value ?? '').trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    this.valueCopied = true;
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => {
      this.valueCopied = false;
      this.cdr.markForCheck();
    }, 1500);
    this.cdr.markForCheck();
  }

  get resolvedLinkConfig(): VfLinkFieldConfig | undefined {
    return this.ctx?.getFieldSignal(this.field.fieldname, 'link_config')() ?? this.field.link_config;
  }

  get hasLinkDataSource() {
    return ['Url', 'Link'].includes(this.field.fieldtype) && !!this.resolvedLinkConfig?.data_source;
  }

  get linkFilterSummary() {
    const filters = this.resolvedLinkConfig?.filters || {};
    return Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => `${this.humanizeKey(key)} equals "${value}"`)
      .join(', ');
  }

  get attachConfig() {
    // Expected format in options: ".pdf,.jpg | 5MB | 1" or a JSON string
    const opt = (this.options[0] as string) || '';
    if (opt.startsWith('{')) {
      try {
        const parsed = JSON.parse(opt);
        return {
          accept: parsed.accept || '',
          maxSize: parsed.maxSize ?? this.parseFileSize(parsed.maxSizeText || '5MB'),
          maxSizeText: parsed.maxSizeText || '5MB',
          maxFiles: parsed.maxFiles ?? 1
        };
      } catch { }
    }
    const parts = opt.split('|').map(p => p.trim());
    return {
      accept: parts[0] || '',
      maxSize: this.parseFileSize(parts[1] || '5MB'),
      maxSizeText: parts[1] || '5MB',
      maxFiles: parseInt(parts[2]) || 1
    };
  }

  get attachFieldConfig() {
    return this.field.attach_config || {};
  }

  get cameraCaptureEnabled() {
    return this.field.fieldtype === 'Attach' && !!this.attachFieldConfig.enable_capture;
  }

  get cameraCaptureMode() {
    return this.attachFieldConfig.capture_mode || 'environment';
  }

  get cameraAccept() {
    const accept = this.attachConfig.accept?.trim();
    if (!accept) return 'image/*';

    const allowsImages = accept
      .split(',')
      .map((part: string) => part.trim().toLowerCase())
      .some((part: string) => part.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic', '.heif'].includes(part));

    return allowsImages ? accept : 'image/*';
  }

  get canShowCameraButton() {
    return this.cameraCaptureEnabled;
  }

  get cameraButtonDisabled() {
    return this.disabled || this.isCheckingCamera || this.cameraSupportState === 'unsupported';
  }

  get cameraStatusClasses() {
    switch (this.cameraSupportState) {
      case 'denied':
      case 'unsupported':
      case 'unavailable':
      case 'error':
        return 'border-vf-warning-200 bg-vf-warning-50 text-vf-warning-700';
      case 'ready':
        return 'border-vf-success-200 bg-vf-success-50 text-vf-success-700';
      default:
        return 'border-vf-neutral-200 bg-vf-neutral-50 text-vf-neutral-500';
    }
  }

  get attachments(): any[] {
    if (!this.value) return [];
    return Array.isArray(this.value) ? this.value : [this.value];
  }

  onValueChange(val: any) {
    this.valueChange.emit(val);
  }

  get secretState(): VfSecretState | null {
    const state = toSecretFormValue(this.value);
    return state === '' ? null : state;
  }

  private secretContext(): VfSecretContext {
    return {
      field: this.field,
      fieldname: this.field.fieldname,
      currentValue: this.secretState,
      table: this.secretTable,
      formMetadata: this.formMetadata ?? this.ctx?.metadata,
      frm: this.ctx!
    };
  }

  startSecretReplace() {
    this.secretEditing = true;
    this.secretError = '';
  }

  cancelSecretReplace() {
    this.secretEditing = false;
    this.secretDraft = '';
    this.secretError = '';
  }

  /** The typed value goes only to the host; the form keeps the returned state and the input is wiped. */
  async saveSecret() {
    const value = this.secretDraft;
    if (!this.secretHandler || this.secretSaving || !value) return;
    this.secretSaving = true;
    this.secretError = '';
    try {
      const state = toSecretFormValue(await this.secretHandler.save(value, this.secretContext()));
      if (state === '') throw new Error('The secret handler did not confirm a stored value');
      this.secretDraft = '';
      this.secretEditing = false;
      this.onValueChange(state);
    } catch (error) {
      this.secretError = 'Could not save this value. Try again.';
      console.error('[vant-flow] Secret handler failed', error);
    } finally {
      this.secretSaving = false;
      this.cdr.markForCheck();
    }
  }

  async clearSecret() {
    if (!this.secretHandler || this.secretSaving) return;
    this.secretSaving = true;
    this.secretError = '';
    try {
      const state = this.secretHandler.clear ? toSecretFormValue(await this.secretHandler.clear(this.secretContext())) : '';
      this.secretDraft = '';
      this.secretEditing = false;
      this.onValueChange(state);
    } catch (error) {
      this.secretError = 'Could not clear this value. Try again.';
      console.error('[vant-flow] Secret handler failed', error);
    } finally {
      this.secretSaving = false;
      this.cdr.markForCheck();
    }
  }

  onInputClick(event: Event) {
    // Only stop propagation for interactive elements to avoid triggering table row edit modal
    if (this.compact && (this.field.fieldtype !== 'Text' && this.field.fieldtype !== 'Attach')) {
      event.stopPropagation();
    }
  }

  validate(): boolean {
    // Check mandatory
    if (this.isMandatory && (this.value === undefined || this.value === null || String(this.value).trim() === '')) {
      return false;
    }
    // Check regex
    if (this.isInvalidByRegex()) {
      return false;
    }
    return true;
  }

  isInvalidByRegex() {
    if (!this.regex || !this.value) return false;
    try {
      const pattern = resolveRegexPattern(this.regex);
      return pattern ? !new RegExp(pattern).test(String(this.value)) : false;
    } catch {
      return false;
    }
  }

  getButtonClass(options?: string) {
    const isPrimary = options === 'Primary';
    return isPrimary
      ? 'bg-vf-primary-600 text-white hover:bg-vf-primary-700 shadow-vf-primary-100'
      : 'bg-vf-surface border border-vf-neutral-200 text-vf-neutral-600 hover:bg-vf-neutral-50 hover:border-vf-neutral-300';
  }

  // ── Link Field Logic ─────────────────────────────────────────
  private static linkCache = new Map<string, any[]>();
  private static linkSelectionCache = new Map<string, any>();
  showLinkDropdown = false;
  linkLoading = false;
  linkError = '';
  linkResults: any[] = [];
  linkInputValue = '';
  private linkBlurTimer?: ReturnType<typeof setTimeout>;
  private activeLinkRequestId = 0;
  private lastLinkRefreshTick = 0;
  isCheckingCamera = false;
  cameraStatusMessage = '';
  cameraSupportState: 'idle' | 'ready' | 'unsupported' | 'denied' | 'unavailable' | 'error' = 'idle';
  private lastCameraCaptureEnabled?: boolean;

  ngOnInit() {
    if (['Url', 'Link'].includes(this.field.fieldtype)) {
      this.syncLinkInputWithValue();
      if (this.hasLinkDataSource && (typeof this.value === 'string' || typeof this.value === 'number')) {
        void this.loadLinkOptions(String(this.value), true);
      }
    }

    this.refreshCameraSupportState();
  }

  ngDoCheck() {
    this.syncMediaState();
    if (['Url', 'Link'].includes(this.field.fieldtype) && !this.showLinkDropdown) {
      this.syncLinkInputWithValue();
    }

    if (this.lastCameraCaptureEnabled !== this.cameraCaptureEnabled) {
      this.refreshCameraSupportState();
    }

    if (!['Url', 'Link'].includes(this.field.fieldtype) || !this.ctx) return;
    const tick = this.ctx.getLinkRefreshSignal(this.field.fieldname)();
    if (tick !== this.lastLinkRefreshTick) {
      this.lastLinkRefreshTick = tick;
      if (this.showLinkDropdown) {
        void this.loadLinkOptions(this.linkInputValue);
      }
      this.syncLinkInputWithValue();
    }
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onViewportChange() {
    if (this.showLinkDropdown) {
      this.cdr.markForCheck();
    }
  }

  onLinkSearchChange(value: string) {
    this.linkInputValue = value;
    this.showLinkDropdown = true;

    if (!value.trim() && this.value) {
      this.onValueChange(null);
    }

    void this.loadLinkOptions(value);
    this.cdr.markForCheck();
  }

  openLinkDropdown() {
    if (this.disabled || !this.hasLinkDataSource) return;
    if (this.linkBlurTimer) clearTimeout(this.linkBlurTimer);
    this.showLinkDropdown = true;
    const initialQuery = this.value ? '' : this.linkInputValue;
    void this.loadLinkOptions(initialQuery, true);
    this.cdr.markForCheck();
  }

  onLinkBlur() {
    this.linkBlurTimer = setTimeout(() => {
      this.showLinkDropdown = false;
      this.syncLinkInputWithValue();
      this.cdr.markForCheck();
    }, 180);
  }

  clearLinkSelection() {
    this.onValueChange(null);
    this.linkInputValue = '';
    this.linkResults = [];
    this.linkError = '';
    this.cdr.markForCheck();
  }

  selectLinkOption(item: any) {
    this.cacheSelectedLinkOption(item);
    if (this.field.fieldtype === 'Link') {
      const idPath = this.resolvedLinkConfig?.mapping?.id;
      this.onValueChange(this.getValueByPath(item, idPath) ?? this.getLinkTitle(item));
    } else {
      this.onValueChange(item);
    }
    this.linkInputValue = this.getLinkTitle(item);
    this.showLinkDropdown = false;
    this.cdr.markForCheck();
  }

  getLinkDisplayValue(value: any) {
    if (!value) return '';
    if (typeof value === 'string' || typeof value === 'number') {
      const cached = this.getCachedLinkOption(value);
      return cached ? this.getLinkTitle(cached) : String(value);
    }
    if (!this.resolvedLinkConfig?.mapping) return typeof value === 'string' ? value : '';
    return this.getLinkTitle(value);
  }

  getLinkTitle(item: any) {
    return String(this.getValueByPath(item, this.resolvedLinkConfig?.mapping?.title) ?? '');
  }

  getLinkDescription(item: any) {
    const path = this.resolvedLinkConfig?.mapping?.description;
    if (!path) return '';
    const value = this.getValueByPath(item, path);
    return value === undefined || value === null ? '' : String(value);
  }

  getLinkItemTrack(item: any) {
    const idPath = this.resolvedLinkConfig?.mapping?.id;
    return String(this.getValueByPath(item, idPath) ?? this.getLinkTitle(item));
  }

  get linkDropdownStyles() {
    const rect = this.linkInputRef?.nativeElement?.getBoundingClientRect();
    if (!rect) {
      return {
        position: 'fixed',
        top: '0px',
        left: '0px',
        width: '0px'
      };
    }

    return {
      position: 'fixed',
      top: `${rect.bottom + 6}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      maxHeight: `min(288px, calc(100vh - ${rect.bottom + 24}px))`
    };
  }

  private syncLinkInputWithValue() {
    if (!this.hasLinkDataSource) return;
    this.linkInputValue = this.getLinkDisplayValue(this.value);
    this.cdr.markForCheck();
  }

  private async loadLinkOptions(query: string, preloadOnEmpty: boolean = false) {
    const config = this.resolvedLinkConfig;
    if (!config?.data_source) return;

    const minQueryLength = config.min_query_length ?? 0;
    const normalizedQuery = (query || '').trim();
    const shouldBypassMinQueryLength = preloadOnEmpty && normalizedQuery.length === 0;

    if (!shouldBypassMinQueryLength && normalizedQuery.length < minQueryLength) {
      this.linkResults = [];
      this.linkError = '';
      this.emitLinkRequestState(query, 'idle');
      this.cdr.markForCheck();
      return;
    }

    const filters = { ...(config.filters || {}) };
    const requestId = ++this.activeLinkRequestId;
    const cacheKey = this.getLinkCacheKey(config, query, filters);

    if (config.cache !== false && VfField.linkCache.has(cacheKey)) {
      this.linkResults = VfField.linkCache.get(cacheKey) || [];
      this.linkError = '';
      this.emitLinkRequestState(query, 'success', this.linkResults.length);
      this.cdr.markForCheck();
      return;
    }

    this.linkLoading = true;
    this.linkError = '';
    this.emitLinkRequestState(query, 'loading');

    try {
      const results = this.linkDataSource
        ? await this.linkDataSource({
          field: this.field,
          query,
          filters,
          config,
          formMetadata: this.formMetadata ?? this.ctx?.metadata,
          frm: this.ctx!
        })
        : await this.fetchLinkOptionsFromEndpoint(query, filters, config);

      if (requestId !== this.activeLinkRequestId) return;

      this.linkResults = Array.isArray(results) ? results : [];
      this.linkResults.forEach(item => this.cacheSelectedLinkOption(item));
      if (config.cache !== false) {
        VfField.linkCache.set(cacheKey, this.linkResults);
      }
      this.emitLinkRequestState(query, 'success', this.linkResults.length);
      this.cdr.markForCheck();
    } catch (error) {
      if (requestId !== this.activeLinkRequestId) return;
      this.linkResults = [];
      this.linkError = error instanceof Error ? error.message : 'Failed to load link options.';
      this.emitLinkRequestState(query, 'error', 0, this.linkError);
      this.cdr.markForCheck();
    } finally {
      if (requestId === this.activeLinkRequestId) {
        this.linkLoading = false;
        this.cdr.markForCheck();
      }
    }
  }

  private getLinkSelectionCacheKey(rawValue: any) {
    const linkedDocument = typeof this.field.options === 'string' ? this.field.options.trim() : '';
    if (!linkedDocument || rawValue === undefined || rawValue === null || rawValue === '') {
      return null;
    }

    return `${linkedDocument}::${String(rawValue)}`;
  }

  private cacheSelectedLinkOption(item: any) {
    const idPath = this.resolvedLinkConfig?.mapping?.id;
    const rawValue = this.getValueByPath(item, idPath) ?? item?.id ?? item?.name;
    const cacheKey = this.getLinkSelectionCacheKey(rawValue);
    if (cacheKey) {
      VfField.linkSelectionCache.set(cacheKey, item);
    }
  }

  private getCachedLinkOption(rawValue: any) {
    const cacheKey = this.getLinkSelectionCacheKey(rawValue);
    return cacheKey ? VfField.linkSelectionCache.get(cacheKey) ?? null : null;
  }

  getLinkedDocumentHref() {
    if (!this.linkHref || this.field.fieldtype !== 'Link' || !this.value) {
      return null;
    }

    const linkedDocument = typeof this.field.options === 'string' ? this.field.options.trim() : '';
    if (!linkedDocument) {
      return null;
    }

    return this.linkHref({ document: linkedDocument, value: this.value, option: this.getCachedLinkOption(this.value) });
  }

  openLinkedDocument(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    const href = this.getLinkedDocumentHref();
    if (!href) {
      return;
    }

    window.location.assign(href);
  }

  private async fetchLinkOptionsFromEndpoint(query: string, filters: Record<string, any>, config: VfLinkFieldConfig): Promise<any[]> {
    const searchParam = config.search_param || 'q';
    const limitParam = config.limit_param || 'limit';
    const pageSize = config.page_size ?? 20;
    const method = config.method || 'GET';

    let response: any;
    if (method === 'POST') {
      response = await firstValueFrom(this.http.post<any>(config.data_source, {
        [searchParam]: query,
        filters,
        fieldname: this.field.fieldname,
        fieldtype: this.field.fieldtype,
        [limitParam]: pageSize
      }));
    } else {
      let params = new HttpParams()
        .set(searchParam, query)
        .set(limitParam, String(pageSize))
        .set('fieldname', this.field.fieldname)
        .set('fieldtype', this.field.fieldtype);

      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          params = params.set(`filters.${key}`, String(value));
        }
      });

      response = await firstValueFrom(this.http.get<any>(config.data_source, { params }));
    }

    const extracted = config.results_path
      ? this.getValueByPath(response, config.results_path)
      : (Array.isArray(response) ? response : response?.results || response?.items || response?.data || []);

    return Array.isArray(extracted) ? extracted : [];
  }

  private emitLinkRequestState(query: string, status: 'idle' | 'loading' | 'success' | 'error', resultCount?: number, error?: string) {
    this.linkRequestObserver?.({
      fieldname: this.field.fieldname,
      query,
      filters: { ...(this.resolvedLinkConfig?.filters || {}) },
      status,
      resultCount,
      error,
      frm: this.ctx!
    });
    this.ctx?.linkRequestObserver?.({
      fieldname: this.field.fieldname,
      query,
      filters: { ...(this.resolvedLinkConfig?.filters || {}) },
      status,
      resultCount,
      error,
      frm: this.ctx!
    });
  }

  private getLinkCacheKey(config: VfLinkFieldConfig, query: string, filters: Record<string, any>) {
    return JSON.stringify({
      data_source: config.data_source,
      query,
      filters
    });
  }

  private getValueByPath(obj: any, path?: string) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((prev, curr) => prev != null ? prev[curr] : undefined, obj);
  }

  getReadonlyEditorHtml(value: any) {
    return this.getTrustedHtml(value);
  }

  getTrustedHtml(value: any) {
    if (!value) return '';
    return this.sanitizer.bypassSecurityTrustHtml(String(value));
  }

  private humanizeKey(key: string) {
    return key.replace(/[_\.]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
  }

  private mediaUrlCache = new Map<any, string>();
  private mediaUrlInflight = new Map<any, Promise<string>>();
  private mediaIssues = new Map<any, string>();
  private lastMediaValue: any;
  private lastMediaResolver?: VfMediaResolver;
  private mediaGeneration = 0;
  private mediaViewReady = false;
  mediaUploadError = '';
  signatureMediaReady = false;

  mediaIssue(value: any): string {
    return this.mediaIssues.get(value) || '';
  }

  get signatureMediaIssue(): string {
    return this.mediaUploadError || this.mediaIssue(this.value);
  }

  get attachmentMediaIssue(): string {
    return this.mediaUploadError || this.attachments.map(file => this.mediaIssue(file)).find(Boolean) || '';
  }

  markMediaUnavailable(value: any, message: string) {
    if (this.mediaIssues.get(value) === message) return;
    this.mediaIssues.set(value, message);
    this.mediaUrlCache.delete(value);
    if (this.field.fieldtype === 'Signature') this.signatureMediaReady = false;
    this.cdr.markForCheck();
  }

  private syncMediaState() {
    if (!['Attach', 'Signature'].includes(this.field.fieldtype)) return;
    if (this.lastMediaValue !== this.value || this.lastMediaResolver !== this.mediaResolver) {
      this.lastMediaValue = this.value;
      this.lastMediaResolver = this.mediaResolver;
      this.mediaGeneration++;
      this.mediaIssues.clear();
      this.mediaUrlCache.clear();
      this.mediaUrlInflight.clear();
      this.signatureMediaReady = false;
      if (this.mediaViewReady && this.field.fieldtype === 'Signature') void this.renderSignatureValue(this.value);
    }
    if (this.field.fieldtype === 'Attach') {
      for (const file of this.attachments) {
        // Let the host resolve opaque metadata instead of interpreting its storage contract here.
        if (!this.getDirectMediaUrl(file) && (this.isImage(file?.type) || !file?.fileId)) {
          void this.resolveMediaUrl(file, 'preview');
        } else if (!this.getDirectMediaUrl(file) && !this.mediaResolver) {
          this.markMediaUnavailable(file, 'File resolver unavailable');
        }
      }
    }
  }

  // ── Signature Logic ──────────────────────────────────────────
  isDrawing = false;
  isProcessingMedia = false;
  private ctx2d?: CanvasRenderingContext2D;

  ngAfterViewInit() {
    this.mediaViewReady = true;
    if (this.canvasRef) {
      this.initCanvas();
    } else if (this.field.fieldtype === 'Signature' && this.value) {
      void this.renderSignatureValue(this.value);
    }
  }

  private initCanvas() {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    this.ctx2d = canvas.getContext('2d') || undefined;
    if (this.ctx2d) {
      this.ctx2d.strokeStyle = '#18181b'; // zinc-900
      this.ctx2d.lineWidth = 2.5;
      this.ctx2d.lineCap = 'round';
      this.ctx2d.lineJoin = 'round';
    }

    // Set internal resolution
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    // Loading existing signature if any
    if (this.value && this.field.fieldtype === 'Signature') {
      void this.renderSignatureValue(this.value);
    }
  }

  startDrawing(event: MouseEvent | TouchEvent) {
    if (this.disabled) return;
    this.isDrawing = true;
    const pos = this.getPos(event);
    this.ctx2d?.beginPath();
    this.ctx2d?.moveTo(pos.x, pos.y);
    event.preventDefault();
  }

  draw(event: MouseEvent | TouchEvent) {
    if (!this.isDrawing || !this.ctx2d || this.disabled) return;
    const pos = this.getPos(event);
    this.ctx2d.lineTo(pos.x, pos.y);
    this.ctx2d.stroke();
    event.preventDefault();
  }

  stopDrawing() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    void this.saveSignature();
  }

  clearSignature() {
    if (this.disabled) return;
    this.mediaGeneration++;
    this.mediaUploadError = '';
    this.signatureMediaReady = false;
    const canvas = this.canvasRef?.nativeElement;
    if (canvas && this.ctx2d) {
      this.ctx2d.clearRect(0, 0, canvas.width, canvas.height);
      this.onValueChange('');
    }
  }

  private async saveSignature() {
    const canvas = this.canvasRef?.nativeElement;
    if (canvas) {
      const dataUrl = canvas.toDataURL();
      if (!this.mediaHandler) {
        this.onValueChange(dataUrl);
        return;
      }

      this.isProcessingMedia = true;
      this.mediaUploadError = '';
      try {
        const blob = await this.canvasToBlob(canvas);
      const result = await this.mediaHandler({
        fieldtype: 'Signature',
        blob,
        dataUrl
      }, {
        field: this.field,
        fieldname: this.field.fieldname,
        fieldtype: 'Signature',
        currentValue: this.value,
        formMetadata: this.formMetadata ?? this.ctx?.metadata,
        frm: this.ctx!
      });

        if (!result) throw new Error('Signature upload did not return a stored file');
        this.signatureMediaReady = true;
        this.onValueChange(result);
      } catch (error) {
        this.mediaUploadError = 'Signature upload failed';
        this.handleMediaError(error, 'Failed to process signature');
      } finally {
        this.isProcessingMedia = false;
        this.cdr.markForCheck();
      }
    }
  }

  private getPos(event: MouseEvent | TouchEvent) {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (event instanceof MouseEvent) {
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    } else {
      return { x: event.touches[0].clientX - rect.left, y: event.touches[0].clientY - rect.top };
    }
  }

  // ── Attach Logic ─────────────────────────────────────────────
  isDraggingFile = false;

  triggerFileInput() {
    if (this.disabled) return;
    this.fileInputRef?.nativeElement.click();
  }

  async triggerCameraInput(event?: Event) {
    event?.stopPropagation();
    if (this.disabled || !this.cameraCaptureEnabled) return;
    if (this.cameraSupportState === 'unsupported') {
      this.reportCameraIssue('unsupported', this.cameraStatusMessage || 'Camera capture is not supported on this browser or device.');
      return;
    }

    if (!(await this.prepareCameraAccess())) {
      return;
    }

    this.cameraInputRef?.nativeElement.click();
  }

  onDragOver(event: DragEvent) {
    if (this.disabled) return;
    event.preventDefault();
    this.isDraggingFile = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.isDraggingFile = false;
  }

  onDrop(event: DragEvent) {
    if (this.disabled) return;
    event.preventDefault();
    this.isDraggingFile = false;
    const files = event.dataTransfer?.files;
    if (files) this.handleFiles(files);
  }

  onFileSelected(event: any) {
    const files = event.target.files;
    if (files) this.handleFiles(files);
  }

  async onCameraSelected(event: any) {
    const files = event.target.files;
    if (files?.length) {
      this.setCameraStatus('ready', 'Camera is ready. You can capture again or upload normally.');
      await this.handleFiles(files);
    }
    if (this.cameraInputRef) this.cameraInputRef.nativeElement.value = '';
  }

  private async handleFiles(fileList: FileList) {
    const config = this.attachConfig;
    let current = [...this.attachments];
    const newFiles = Array.from(fileList);

    for (const file of newFiles) {
      if (current.length >= config.maxFiles && config.maxFiles > 1) {
        this.ctx?.msgprint(`Maximum ${config.maxFiles} files allowed`, 'warning');
        break;
      }
      if (file.size > config.maxSize) {
        this.ctx?.msgprint(`File ${file.name} exceeds max size of ${config.maxSizeText}`, 'error');
        continue;
      }
      if (config.accept && !this.isAccepted(file, config.accept)) {
        this.ctx?.msgprint(`File ${file.name} type is not accepted`, 'error');
        continue;
      }

      const fileObj = await this.createAttachValue(file);
      if (!fileObj) continue;

      if (config.maxFiles === 1) {
        current = [fileObj];
      } else {
        current.push(fileObj);
      }
    }

    this.onValueChange(config.maxFiles === 1 ? current[0] : current);
    if (this.fileInputRef) this.fileInputRef.nativeElement.value = '';
  }

  private refreshCameraSupportState() {
    this.lastCameraCaptureEnabled = this.cameraCaptureEnabled;

    if (!this.cameraCaptureEnabled) {
      this.cameraStatusMessage = '';
      this.cameraSupportState = 'idle';
      return;
    }

    const hasWindow = typeof window !== 'undefined';
    const hasDocument = typeof document !== 'undefined';
    const hasNavigator = typeof navigator !== 'undefined';
    const captureSupported = hasDocument && 'capture' in document.createElement('input');
    const canPreflight = hasNavigator && !!navigator.mediaDevices?.getUserMedia;

    if (captureSupported || canPreflight) {
      this.setCameraStatus('ready', 'Use the camera button to capture an image, or keep using upload.');
      return;
    }

    if (hasWindow && !window.isSecureContext) {
      this.setCameraStatus('unsupported', 'Camera capture needs a secure browser context on this device. Upload is still available.');
      return;
    }

    this.setCameraStatus('unsupported', 'Camera capture is not supported on this browser or device. Upload is still available.');
  }

  private async prepareCameraAccess(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return this.cameraSupportState !== 'unsupported';
    }

    this.isCheckingCamera = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: this.cameraCaptureMode }
        }
      });
      stream.getTracks().forEach(track => track.stop());
      this.setCameraStatus('ready', 'Camera access is available. Capture an image or switch back to upload anytime.');
      return true;
    } catch (error) {
      const issue = this.mapCameraError(error);
      this.reportCameraIssue(issue.state, issue.message);
      return false;
    } finally {
      this.isCheckingCamera = false;
    }
  }

  private mapCameraError(error: unknown): { state: 'unsupported' | 'denied' | 'unavailable' | 'error'; message: string } {
    const name = typeof error === 'object' && error && 'name' in error ? String((error as { name?: string }).name) : '';

    switch (name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
      case 'SecurityError':
        return {
          state: 'denied',
          message: 'Camera permission was denied. You can allow it in the browser settings or continue with file upload.'
        };
      case 'NotFoundError':
      case 'DevicesNotFoundError':
      case 'OverconstrainedError':
        return {
          state: 'unavailable',
          message: 'No camera was found for this device or the selected camera is unavailable. You can still upload an image.'
        };
      case 'NotReadableError':
      case 'TrackStartError':
        return {
          state: 'unavailable',
          message: 'The camera is unavailable right now, possibly because another app is using it. Upload is still available.'
        };
      case 'NotSupportedError':
      case 'TypeError':
        return {
          state: 'unsupported',
          message: 'This browser does not support camera capture for this field. You can still upload an image.'
        };
      default:
        return {
          state: 'error',
          message: 'The camera could not be opened. You can still upload an image.'
        };
    }
  }

  private reportCameraIssue(state: 'unsupported' | 'denied' | 'unavailable' | 'error', message: string) {
    this.setCameraStatus(state, message);
    this.ctx?.msgprint(message, state === 'error' ? 'warning' : 'warning');
  }

  private setCameraStatus(state: 'idle' | 'ready' | 'unsupported' | 'denied' | 'unavailable' | 'error', message: string) {
    this.cameraSupportState = state;
    this.cameraStatusMessage = message;
  }

  removeFile(index: number) {
    if (this.disabled) return;
    const current = [...this.attachments];
    current.splice(index, 1);
    this.onValueChange(this.attachConfig.maxFiles === 1 ? null : current);
  }

  async downloadFile(file: any) {
    const targetUrl = await this.resolveMediaUrl(file, 'download');
    if (!targetUrl) {
      this.markMediaUnavailable(file, 'File unavailable');
      return;
    }
    const opened = window.open(targetUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      const link = document.createElement('a');
      link.href = targetUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = file?.name || 'download';
      link.click();
    }
  }

  isImage(type: string) {
    return type?.startsWith('image/');
  }

  getFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  stripHtml(html: string): string {
    if (!html) return '';
    return html.replace(/<[^>]*>?/gm, '');
  }

  getMediaUrl(value: any): string {
    if (!value) return '';
    if (this.mediaIssue(value)) return '';
    const directUrl = this.getDirectMediaUrl(value);
    if (directUrl) return directUrl;

    const cacheKey = this.getMediaCacheKey(value);
    if (cacheKey && this.mediaUrlCache.has(cacheKey)) {
      return this.mediaUrlCache.get(cacheKey) || '';
    }

    void this.resolveMediaUrl(value, 'preview');
    return '';
  }

  private getDirectMediaUrl(value: any): string {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return value.url || value.downloadUrl || '';
  }

  private getMediaCacheKey(value: any): any {
    return value || null;
  }

  private async resolveMediaUrl(value: any, action: 'preview' | 'download'): Promise<string> {
    if (!value) return '';
    const generation = this.mediaGeneration;
    const failed = !!this.mediaIssue(value);
    if (failed && action === 'preview') return '';
    if (failed) {
      this.mediaIssues.delete(value);
      this.mediaUrlCache.delete(value);
    }
    const directUrl = this.getDirectMediaUrl(value);
    if (directUrl && !(failed && this.mediaResolver)) return directUrl;
    if (!this.mediaResolver) {
      if (!directUrl) this.markMediaUnavailable(value, 'File reference unavailable');
      return directUrl;
    }

    const cacheKey = this.getMediaCacheKey(value);
    if (cacheKey && this.mediaUrlCache.has(cacheKey)) {
      return this.mediaUrlCache.get(cacheKey) || '';
    }

    const existing = cacheKey ? this.mediaUrlInflight.get(cacheKey) : undefined;
    if (existing) return existing;

    const pending = (async () => {
      try {
        await Promise.resolve();
        if (generation !== this.mediaGeneration) return '';
        const result = await this.mediaResolver!(value, {
          field: this.field,
          fieldname: this.field.fieldname,
          fieldtype: this.field.fieldtype === 'Signature' ? 'Signature' : 'Attach',
          currentValue: this.value,
          formMetadata: this.formMetadata ?? this.ctx?.metadata,
          action,
          frm: this.ctx!
        });

        const resolvedUrl = typeof result === 'string' ? result : this.getDirectMediaUrl(result);
        if (generation !== this.mediaGeneration) return '';
        if (cacheKey && resolvedUrl) {
          this.mediaUrlCache.set(cacheKey, resolvedUrl);
        } else {
          this.markMediaUnavailable(value, 'File reference unavailable');
        }
        return resolvedUrl || '';
      } catch (error) {
        if (generation === this.mediaGeneration) this.markMediaUnavailable(value, 'File could not be loaded');
        return '';
      } finally {
        if (cacheKey && generation === this.mediaGeneration) this.mediaUrlInflight.delete(cacheKey);
        this.cdr.markForCheck();
      }
    })();

    if (cacheKey) this.mediaUrlInflight.set(cacheKey, pending);
    return pending;
  }

  private async renderSignatureValue(value: any) {
    const canvas = this.canvasRef?.nativeElement;
    const generation = this.mediaGeneration;
    this.signatureMediaReady = false;
    if (canvas && this.ctx2d) this.ctx2d.clearRect(0, 0, canvas.width, canvas.height);
    if (!value) return;
    await Promise.resolve();
    if (generation !== this.mediaGeneration) return;

    const src = await this.resolveMediaUrl(value, 'preview');
    if (!src || generation !== this.mediaGeneration) return;

    const img = new Image();
    img.onload = () => {
      if (generation !== this.mediaGeneration) return;
      if (canvas && this.ctx2d) {
        this.ctx2d.clearRect(0, 0, canvas.width, canvas.height);
        this.ctx2d.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      this.signatureMediaReady = true;
      this.mediaIssues.delete(value);
      this.cdr.markForCheck();
    };
    img.onerror = () => {
      if (generation === this.mediaGeneration) this.markMediaUnavailable(value, 'Signature image unavailable');
    };
    img.src = src;
  }

  private isAccepted(file: File, accept: string): boolean {
    const types = accept.split(',').map(t => t.trim().toLowerCase());
    const fileName = file.name.toLowerCase();
    return types.some(t => {
      if (t.startsWith('.')) return fileName.endsWith(t);
      if (t.includes('/*')) return file.type.startsWith(t.replace('/*', ''));
      return file.type === t;
    });
  }

  private async createAttachValue(file: File): Promise<VfStoredMedia | null> {
    if (!this.mediaHandler) {
      const dataUrl = await this.readFileAsDataURL(file);
      return {
        name: file.name,
        size: file.size,
        type: file.type,
        url: dataUrl
      };
    }

    this.isProcessingMedia = true;
    this.mediaUploadError = '';
    try {
      const result = await this.mediaHandler({
        fieldtype: 'Attach',
        file
      }, {
        field: this.field,
        fieldname: this.field.fieldname,
        fieldtype: 'Attach',
        currentValue: this.value,
        formMetadata: this.formMetadata ?? this.ctx?.metadata,
        frm: this.ctx!
      });

      if (!result) throw new Error('File upload did not return a stored file');
      if (typeof result === 'string') {
        return {
          name: file.name,
          size: file.size,
          type: file.type,
          url: result
        };
      }

      return {
        name: result.name || file.name,
        size: result.size ?? file.size,
        type: result.type || file.type,
        url: result.url,
        fileId: result.fileId,
        metadata: result.metadata,
        downloadUrl: result.downloadUrl
      };
    } catch (error) {
      this.mediaUploadError = 'File upload failed';
      this.handleMediaError(error, `Failed to process file ${file.name}`);
      return null;
    } finally {
      this.isProcessingMedia = false;
      this.cdr.markForCheck();
    }
  }

  private async canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | undefined> {
    return await new Promise(resolve => {
      canvas.toBlob(blob => resolve(blob || undefined), 'image/png');
    });
  }

  private handleMediaError(error: unknown, fallbackMessage: string) {
    const message = error instanceof Error ? error.message : fallbackMessage;
    this.ctx?.msgprint(message || fallbackMessage, 'error');
    console.error('[VfField] Media handler failed', error);
  }

  private parseFileSize(size: string): number {
    const units: any = { kb: 1024, mb: 1024 * 1024, gb: 1024 * 1024 * 1024 };
    const match = size.toLowerCase().match(/^(\d+)\s*(kb|mb|gb)$/);
    if (match) return parseInt(match[1]) * units[match[2]];
    return 5 * 1024 * 1024; // Default 5MB
  }

  private readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.readAsDataURL(file);
    });
  }
}
