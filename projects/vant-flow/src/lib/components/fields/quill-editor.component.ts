import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { QuillModule } from 'ngx-quill';
import { QUILL_CONFIG_TOKEN, QuillModules } from 'ngx-quill/config';
import QuillTableBetter from 'quill-table-better';
import Quill from 'quill';
import { VF_FIELD_HOST } from './field-host';

Quill.register({ 'modules/table-better': QuillTableBetter }, true);

/** The Quill editor itself. Only `@defer` blocks may use it, so Quill is downloaded when someone can edit formatted text. */
@Component({
  selector: 'vf-quill-editor',
  imports: [FormsModule, QuillModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <quill-editor
      class="ql-vf-style"
      [ngModel]="shown"
      (onContentChanged)="typed($event.html)"
      [readOnly]="false"
      [modules]="modules"
      [placeholder]="host.placeholder || 'Type here...'"
      theme="snow"
    ></quill-editor>
  `
})
export class VfQuillEditor {
  readonly host = inject(VF_FIELD_HOST);
  readonly modules = withTableKeys(inject(QUILL_CONFIG_TOKEN, { optional: true })?.modules);

  private editorHtml: string | null = null;
  private saved: unknown = null;

  /** What the editor should hold: its own text as it has it, so saving never rewrites it under the caret, unless someone else set the value. */
  get shown(): unknown {
    return this.host.value === this.saved ? this.editorHtml : this.host.value;
  }

  typed(html: string | null): void {
    this.editorHtml = html;
    this.saved = this.ordinarySpaces(html);
    this.host.onValueChange(this.saved);
  }

  /** Quill saves every space as &nbsp;, which stops text wrapping and breaks {{ placeholders }}; runs are kept. */
  ordinarySpaces(html: string | null): string | null {
    return html ? html.replace(/(?<!&nbsp;)&nbsp;(?!&nbsp;)/g, ' ') : html;
  }
}

/** Tables need their own keys, such as Enter in a cell. A configured `keyboard` is kept. */
export function withTableKeys(modules: QuillModules | undefined): QuillModules | undefined {
  return modules?.['table-better'] && !modules.keyboard
    ? { ...modules, keyboard: { bindings: (QuillTableBetter as any).keyboardBindings } }
    : modules;
}
