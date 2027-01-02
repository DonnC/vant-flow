import { Component, inject, Input, Output, EventEmitter, ViewChildren, QueryList, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DocumentField, VfFieldGroup, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretHandler } from '../models/document.model';
import { VfFormContext } from '../services/form-context';
import { fillFromLink } from '../utils/link-fetch';
import { VfField } from './form-field.component';
import { VfUiPrimitivesModule } from '../ui/ui-primitives.module';
import { VfIconButton } from './shared/icon-button.component';
import { evalExpression } from './form-renderer/renderer-support';

const searchableFields = new WeakMap<DocumentField, DocumentField>();
/** A Link with a target and no `link_config` searches its target through the host's link data source. */
function searchable(field: DocumentField): DocumentField {
  const target = typeof field.options === 'string' ? field.options.trim() : '';
  if (field.fieldtype !== 'Link' || field.link_config?.data_source || !target) return field;
  let prepared = searchableFields.get(field);
  if (!prepared) {
    prepared = { ...field, link_config: { cache: true, min_query_length: 0, page_size: 20, ...field.link_config, data_source: target,
      mapping: { id: 'id', title: 'title', description: 'description', ...field.link_config?.mapping } } };
    searchableFields.set(field, prepared);
  }
  return prepared;
}

@Component({
  selector: 'vf-prompt-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, VfField, VfUiPrimitivesModule, VfIconButton],
  template: `
    <div class="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] fade-in" (click)="onCancel()">
      <div class="bg-vf-surface rounded-xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden zoom-in duration-200" (click)="$event.stopPropagation()">
        <div class="flex items-center justify-between px-6 py-4 border-b border-vf-neutral-100">
          <h3 class="text-base font-semibold text-vf-neutral-900">{{ title }}</h3>
          <vf-icon-button title="Close" size="md" tone="neutral" (pressed)="onCancel()">
            <span class="text-xl leading-none">&times;</span>
          </vf-icon-button>
        </div>
        <div class="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
          @for (group of groups(); track $index) {
            @if (group.fields.some(shown)) {
              @if (group.heading; as heading) {
                @if (heading.collapsible) {
                  <details class="rounded-lg border border-vf-neutral-100 px-3 py-2" [open]="!heading.collapsed">
                    <summary class="cursor-pointer select-none text-sm font-semibold text-vf-neutral-800">{{ heading.label }}</summary>
                    <ng-container *ngTemplateOutlet="body; context: { $implicit: group, heading: heading }" />
                  </details>
                } @else {
                  <div>
                    <div class="text-sm font-semibold text-vf-neutral-800">{{ heading.label }}</div>
                    <ng-container *ngTemplateOutlet="body; context: { $implicit: group, heading: heading }" />
                  </div>
                }
              } @else {
                @for (field of group.fields; track field.fieldname) {
                  @if (shown(field)) { <ng-container *ngTemplateOutlet="input; context: { $implicit: field }" /> }
                }
              }
            }
          }
          <ng-template #body let-group let-heading="heading">
            @if (heading.description) { <p class="mt-1 text-xs leading-5 text-vf-neutral-500">{{ heading.description }}</p> }
            <div class="mt-3 space-y-5">
              @for (field of group.fields; track field.fieldname) {
                @if (shown(field)) { <ng-container *ngTemplateOutlet="input; context: { $implicit: field }" /> }
              }
            </div>
          </ng-template>
          <ng-template #input let-field>
            <vf-field 
              [field]="field" 
              [value]="values[field.fieldname]" 
              [readOnly]="field.read_only || readOnly"
              [mediaHandler]="mediaHandler ? contextualMediaHandler : undefined"
              [mediaResolver]="mediaResolver ? contextualMediaResolver : undefined"
              [secretHandler]="secretHandler ? contextualSecretHandler : undefined"
              [linkDataSource]="linkDataSource ? contextualLinkDataSource : undefined"
              [linkRequestObserver]="linkRequestObserver ? contextualLinkObserver : undefined"
              [formMetadata]="formMetadata"
              (valueChange)="updateValue(field.fieldname, $event)">
            </vf-field>
          </ng-template>
        </div>
        <div class="flex justify-end gap-2 px-6 py-4 bg-vf-neutral-50 border-t border-vf-neutral-100">
          @if (readOnly) {
            <button (click)="onCancel()" class="vf-btn vf-btn--primary w-full sm:w-auto">Close</button>
          } @else {
            <button (click)="onCancel()" class="vf-btn">{{ cancelLabel }}</button>
            <button (click)="submit()" class="vf-btn vf-btn--primary">{{ submitLabel }}</button>
          }
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .fade-in { animation: fadeIn 0.2s ease-out; }
    .zoom-in { animation: zoomIn 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes zoomIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
  `]
})
export class VfPromptModal {
  private readonly http = inject(HttpClient);
  private readonly changes = inject(ChangeDetectorRef);
  /**
   * The dialog's fields. When the host gives a link data source, a Link naming its target in `options` but without a
   * `link_config` searches that target, as it would on a form; without a data source it stays a text input.
   */
  @Input() set fields(fields: DocumentField[]) { this.preparedFields = fields; }
  get fields(): DocumentField[] {
    return this.linkDataSource ? this.preparedFields.map(searchable) : this.preparedFields;
  }
  private preparedFields: DocumentField[] = [];
  @Input() title: string = 'Enter Data';
  @Input() submitLabel = 'Submit';
  @Input() cancelLabel = 'Cancel';
  @Input() values: Record<string, any> = {};
  @Input() readOnly: boolean = false;
  @Input() mediaHandler?: VfMediaHandler;
  @Input() mediaResolver?: VfMediaResolver;
  @Input() secretHandler?: VfSecretHandler;
  @Input() linkDataSource?: VfLinkDataSource;
  @Input() linkRequestObserver?: VfLinkRequestObserver;
  @Input() formMetadata?: any;
  @Input() frm!: VfFormContext;
  readonly contextualMediaHandler: VfMediaHandler = (payload, context) => this.mediaHandler!(payload, { ...context, frm: this.frm });
  readonly contextualMediaResolver: VfMediaResolver = (media, context) => this.mediaResolver!(media, { ...context, frm: this.frm });
  readonly contextualLinkDataSource: VfLinkDataSource = request => this.linkDataSource!({ ...request, frm: this.frm });
  readonly contextualLinkObserver: VfLinkRequestObserver = state => this.linkRequestObserver!({ ...state, frm: this.frm });
  readonly contextualSecretHandler: VfSecretHandler = {
    save: (value, context) => this.secretHandler!.save(value, { ...context, frm: this.frm }),
    clear: context => this.secretHandler!.clear ? this.secretHandler!.clear({ ...context, frm: this.frm }) : null
  };
  @Output() result = new EventEmitter<Record<string, any> | null>();

  /** Runs of fields under the same heading, in order; fields without a group stand alone. */
  groups(): { heading?: VfFieldGroup; fields: DocumentField[] }[] {
    const groups: { heading?: VfFieldGroup; fields: DocumentField[] }[] = [];
    for (const field of this.fields) {
      const last = groups.at(-1);
      if (last && last.heading?.label === field.group?.label) last.fields.push(field);
      else groups.push({ heading: field.group, fields: [field] });
    }
    return groups;
  }

  /** Hidden fields and those whose `depends_on` is false for the values so far stay out, and are not checked. */
  readonly shown = (field: DocumentField): boolean =>
    !field.hidden && (!field.depends_on || evalExpression(field.depends_on, this.values));

  @ViewChildren(VfField) fieldComponents!: QueryList<VfField>;

  updateValue(fieldname: string, val: any) {
    const changed = this.values[fieldname] !== val;
    this.values[fieldname] = val;
    if (!changed) return;
    void fillFromLink(this.fields, fieldname, name => this.values[name], (name, value) => this.values[name] = value,
      { frm: this.frm, http: this.http }).then(filled => filled && this.changes.markForCheck());
  }

  onCancel() {
    this.result.emit(null);
  }

  submit() {
    let allValid = true;
    this.fieldComponents.forEach(cmp => {
      cmp.submitted = true; // Trigger visual error state if invalid
      if (!cmp.validate()) {
        allValid = false;
      }
    });

    if (allValid) {
      this.result.emit(this.values);
    } else {
      // Visual feedback is already provided by each FormFieldComponent (red borders)
      console.warn('Prompt validation failed');
    }
  }
}
