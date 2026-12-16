import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { DocumentField, TableColumnDef } from '../../../models/document.model';
import { VfFieldEdits } from './field-edits';

/** Picks the Link field and the field of its record that fill this one, kept as `link_field.fieldname`. */
@Component({
  selector: 'vf-fetch-from-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-2 gap-2" data-vf-fetch-from>
      <select [class]="'vf-control ' + controlClass()" aria-label="Link field to fill from" (change)="set($any($event.target).value, path())">
        <option value="" [selected]="!link()">Nothing</option>
        @for (field of links(); track field.fieldname) {
          <option [value]="field.fieldname" [selected]="field.fieldname === link()">{{ field.label || field.fieldname }}</option>
        }
      </select>
      @if (link()) {
        <input [class]="'vf-control font-mono ' + controlClass()" aria-label="Field of the linked record" placeholder="fieldname"
          [value]="path()" [attr.list]="listId" (input)="set(link(), $any($event.target).value)">
        <datalist [id]="listId">
          @for (field of suggestions(); track field.value) {
            <option [value]="field.value">{{ field.label }}</option>
          }
        </datalist>
      }
    </div>
  `
})
export class VfFetchFromInput {
  private static sequence = 0;
  private readonly edits = inject(VfFieldEdits);
  readonly listId = `vf-fetch-from-${++VfFetchFromInput.sequence}`;
  readonly value = input<string | undefined>();
  /** Link fields beside the one being edited. */
  readonly links = input.required<(DocumentField | TableColumnDef)[]>();
  readonly controlClass = input('');
  readonly valueChange = output<string | undefined>();

  readonly link = computed(() => (this.value() ?? '').split('.')[0]);
  readonly path = computed(() => (this.value() ?? '').split('.').slice(1).join('.'));
  /** Fields of the linked document, when the host lists them. */
  readonly suggestions = computed(() => {
    const target = this.links().find(field => field.fieldname === this.link())?.options;
    return this.edits.documentOptions().find(option => option.value === target)?.fields ?? [];
  });

  set(link: string, path: string) {
    this.valueChange.emit(link ? `${link}.${path.trim()}` : undefined);
  }
}
