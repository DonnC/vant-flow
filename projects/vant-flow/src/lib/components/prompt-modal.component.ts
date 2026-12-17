import { Component, inject, Input, Output, EventEmitter, ViewChildren, QueryList, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DocumentField, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretHandler } from '../models/document.model';
import { VfFormContext } from '../services/form-context';
import { fillFromLink } from '../utils/link-fetch';
import { VfField } from './form-field.component';
import { VfUiPrimitivesModule } from '../ui/ui-primitives.module';
import { VfIconButton } from './shared/icon-button.component';

@Component({
  selector: 'vf-prompt-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, VfField, VfUiPrimitivesModule, VfIconButton],
  template: `
    <div class="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] fade-in" (click)="onCancel()">
      <div class="bg-vf-surface rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden zoom-in duration-200" (click)="$event.stopPropagation()">
        <div class="flex items-center justify-between px-6 py-4 border-b border-vf-neutral-100">
          <h3 class="text-base font-semibold text-vf-neutral-900">{{ title }}</h3>
          <vf-icon-button title="Close" size="md" tone="neutral" (pressed)="onCancel()">
            <span class="text-xl leading-none">&times;</span>
          </vf-icon-button>
        </div>
        <div class="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
          @for (field of fields; track field.fieldname) {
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
          }
        </div>
        <div class="flex justify-end gap-2 px-6 py-4 bg-vf-neutral-50 border-t border-vf-neutral-100">
          @if (readOnly) {
            <button (click)="onCancel()" class="vf-btn vf-btn--primary w-full sm:w-auto">Close</button>
          } @else {
            <button (click)="onCancel()" class="vf-btn">Cancel</button>
            <button (click)="submit()" class="vf-btn vf-btn--primary">Submit</button>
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
  @Input() fields: DocumentField[] = [];
  @Input() title: string = 'Enter Data';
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
