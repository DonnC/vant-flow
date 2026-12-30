import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { cleanHtml } from '../../utils/clean-html';
import { VF_FIELD_HOST } from './field-host';
import { VfHighlights } from './text-highlights';
import { VfQuillEditor } from './quill-editor.component';

/**
 * Formatted text: a Text Editor (Quill while editable, rendered HTML while read-only) or an Html block, which shows
 * its value or, without one, the HTML written in its options.
 */
@Component({
  selector: 'vf-rich-text-field',
  standalone: true,
  imports: [VfQuillEditor, VfHighlights],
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
            <div class="editor-preview__content" [vfHighlights]="host.highlights" [innerHTML]="trusted(host.value)"></div>
          </div>
        } @else {
          <div [vfHighlights]="host.highlights" class="rounded-lg overflow-hidden bg-vf-surface focus-within:ring-2 focus-within:ring-vf-primary-50/50 transition-all border border-vf-neutral-200">
            @defer (on immediate) {
              <vf-quill-editor />
            } @placeholder {
              <div class="editor-preview__content min-h-32" [innerHTML]="trusted(host.value)"></div>
            }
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

  /** Field HTML is cleaned before it is shown: scripts, event handlers and script links are removed, whoever wrote it. */
  trusted(value: unknown): SafeHtml | string {
    // Cleaned here, keeping inline styles, so Angular's own pass (which drops every style) is not needed.
    return value ? this.sanitizer.bypassSecurityTrustHtml(cleanHtml(value)) : '';
  }

  plainText(html: unknown): string {
    return html ? String(html).replace(/<[^>]*>?/gm, '') : '';
  }
}
