import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { QuillModule } from 'ngx-quill';
import QuillTableBetter from 'quill-table-better';
import Quill from 'quill';
import { VF_FIELD_HOST } from './field-host';

Quill.register({ 'modules/table-better': QuillTableBetter }, true);

/**
 * Formatted text: a Text Editor (Quill while editable, rendered HTML while read-only) or an Html block, which shows
 * its value or, without one, the HTML written in its options.
 */
@Component({
  selector: 'vf-rich-text-field',
  standalone: true,
  imports: [FormsModule, QuillModule],
  styleUrl: './rich-text-field.component.css',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (mode === 'html') {
      <div class="editor-preview vf-html-block rounded-lg overflow-hidden bg-vf-surface transition-all border border-vf-neutral-200">
        <div class="editor-preview__content" [innerHTML]="trusted(host.value || host.fieldOptions)"></div>
      </div>
    } @else {
      @if (host.compact) {
        <div class="vf-control cursor-pointer truncate italic text-vf-neutral-500" (click)="host.onInputClick($event)">
          {{ plainText(host.value) || host.placeholder }}
        </div>
      } @else {
        @if (host.disabled) {
          <div class="editor-preview rounded-lg overflow-hidden bg-vf-surface transition-all border border-vf-neutral-200">
            <div class="editor-preview__content" [innerHTML]="trusted(host.value)"></div>
          </div>
        } @else {
          <div class="rounded-lg overflow-hidden bg-vf-surface focus-within:ring-2 focus-within:ring-vf-primary-50/50 transition-all border border-vf-neutral-200">
            <quill-editor
              class="ql-vf-style"
              [ngModel]="host.value"
              (onContentChanged)="host.onValueChange(ordinarySpaces($event.html))"
              [readOnly]="false"
              [placeholder]="host.placeholder || 'Type here...'"
              theme="snow"
            ></quill-editor>
          </div>
        }
      }
    }
  `
})
export class VfRichTextField {
  readonly host = inject(VF_FIELD_HOST);
  private readonly sanitizer = inject(DomSanitizer);
  @Input() mode: 'editor' | 'html' = 'editor';

  /** Field HTML comes from the form author or a script, never from the person filling the form. */
  trusted(value: unknown): SafeHtml | '' {
    return value ? this.sanitizer.bypassSecurityTrustHtml(String(value)) : '';
  }

  /** Quill saves every space as &nbsp;, which stops text wrapping and breaks {{ placeholders }}; runs are kept. */
  ordinarySpaces(html: string | null): string | null {
    return html ? html.replace(/(?<!&nbsp;)&nbsp;(?!&nbsp;)/g, ' ') : html;
  }

  plainText(html: unknown): string {
    return html ? String(html).replace(/<[^>]*>?/gm, '') : '';
  }
}
