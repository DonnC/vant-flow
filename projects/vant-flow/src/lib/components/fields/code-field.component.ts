import { ChangeDetectorRef, Component, inject, ChangeDetectionStrategy, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MonacoEditorModule, NGX_MONACO_EDITOR_CONFIG } from 'ngx-monaco-editor-v2';
import { canFormatCode, codeLanguage, isValidCode } from '../../utils/field-options';
import { registerVfScriptEditorSupport, VfScriptEditorSupportRegistration } from '../../utils/script-editor-support';
import { VfIconButton } from '../shared/icon-button.component';
import { VF_FIELD_HOST } from './field-host';

const LINE_HEIGHT = 19;
const PADDING = 18;

/** Monaco with the field's language, growing with its content and resizable by hand. */
@Component({
  selector: 'vf-code-field',
  standalone: true,
  imports: [FormsModule, MonacoEditorModule, VfIconButton],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (host.compact) {
      <div class="vf-control cursor-pointer truncate font-mono text-[11px]" (click)="host.onInputClick($event)">{{ host.value || host.placeholder }}</div>
    } @else {
      <div class="vf-code relative rounded-lg overflow-hidden border bg-vf-surface focus-within:ring-2 focus-within:ring-vf-primary-50/50"
        [class.border-vf-neutral-200]="!invalid"
        [class.border-vf-danger-400]="invalid"
        [attr.data-vf-code]="language" [style.height.px]="height">
        @if (editorReady && !host.hasValue && host.placeholder) {
          <div class="vf-code-placeholder pointer-events-none absolute left-[46px] top-2 z-[1] whitespace-pre font-mono text-[12px] leading-[19px] text-vf-neutral-400">{{ host.placeholder }}</div>
        }
        @if (!editorReady) {
          <textarea
            class="vf-code-fallback absolute inset-0 h-full w-full resize-none border-0 bg-transparent p-3 font-mono text-[12px] leading-[19px] outline-hidden"
            spellcheck="false"
            [ngModel]="host.value"
            (ngModelChange)="host.onValueChange($event)"
            [placeholder]="host.placeholder"
            [readOnly]="host.disabled"></textarea>
        }
        @if (monacoAvailable) {
        <!-- Inline height: ngx-monaco-editor's own host style (200px) beats a class. -->
        <ngx-monaco-editor
          class="block w-full" style="height: 100%"
          [class.invisible]="!editorReady"
          [options]="editorOptions"
          [ngModel]="host.value"
          (ngModelChange)="host.onValueChange($event)"
          (onInit)="onEditorInit($event)"></ngx-monaco-editor>
        }
        <div class="vf-code-resize absolute inset-x-0 bottom-0 z-10 h-1.5 cursor-ns-resize" title="Drag to resize; double-click to fit"
          (pointerdown)="startResize($event)" (dblclick)="manualHeight = null" data-vf-code-resize></div>
        @if (editorReady && canFormat && !host.disabled) {
          <vf-icon-button class="absolute bottom-2.5 right-2 z-20" title="Format" [soft]="true" (pressed)="format()" data-vf-code-format>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h13"/></svg>
          </vf-icon-button>
        }
      </div>
      @if (invalid) {
        <p class="mt-1 text-[11px] text-vf-danger-600" data-vf-code-error>Not valid JSON</p>
      }
    }
  `
})
export class VfCodeField implements OnDestroy {
  readonly host = inject(VF_FIELD_HOST);
  private readonly cdr = inject(ChangeDetectorRef);
  /** Without provideVfFlow there is no Monaco setup, so Code fields stay a plain monospace text area. */
  readonly monacoAvailable = !!inject(NGX_MONACO_EDITOR_CONFIG, { optional: true });
  editorReady = false;
  /** A height the person dragged to; double-clicking the handle clears it and the field fits its content again. */
  manualHeight: number | null = null;
  private editor: any;
  private scriptSupport?: VfScriptEditorSupportRegistration;
  private optionsKey = '';
  private optionsCache: Record<string, unknown> = {};

  get language(): string {
    return codeLanguage(this.host.fieldOptions);
  }

  /** Shown once there is a value, like other field errors. */
  get invalid(): boolean {
    return this.host.hasValue && !isValidCode(this.language, this.host.value);
  }

  get canFormat(): boolean {
    return canFormatCode(this.language);
  }

  /** Monaco options; the same object while nothing changes, since a new object rebuilds the editor. */
  get editorOptions(): Record<string, unknown> {
    const disabled = this.host.disabled;
    const theme = prefersDarkTheme() ? 'vs-dark' : 'vs';
    const key = `${this.language}|${disabled}|${theme}`;
    if (key !== this.optionsKey) {
      this.optionsKey = key;
      this.optionsCache = {
        language: this.language,
        theme,
        readOnly: disabled,
        domReadOnly: disabled,
        minimap: { enabled: false },
        lineNumbers: 'on',
        lineNumbersMinChars: 3,
        folding: false,
        fontSize: 12,
        lineHeight: LINE_HEIGHT,
        tabSize: 2,
        wordWrap: 'on',
        scrollBeyondLastLine: false,
        automaticLayout: true,
        fixedOverflowWidgets: true,
        renderLineHighlight: disabled ? 'none' : 'line',
        overviewRulerLanes: 0,
        overviewRulerBorder: false,
        hideCursorInOverviewRuler: true,
        scrollbar: { alwaysConsumeMouseWheel: false },
        padding: { top: 8, bottom: 8 }
      };
    }
    return this.optionsCache;
  }

  /** Grows with the content (or, while empty, its placeholder), between about 4 and 18 lines, until resized by hand. */
  get height(): number {
    if (this.manualHeight !== null) return this.manualHeight;
    const placeholder = this.host.placeholder;
    const shown = this.host.hasValue ? String(this.host.value) : (placeholder === '—' ? '' : placeholder);
    const lines = String(shown ?? '').split('\n').length;
    return Math.min(Math.max(lines, 4), 18) * LINE_HEIGHT + PADDING;
  }

  startResize(event: PointerEvent) {
    event.preventDefault();
    const startY = event.clientY;
    const startHeight = this.height;
    const move = (moved: PointerEvent) => {
      this.manualHeight = Math.min(Math.max(startHeight + moved.clientY - startY, 80), 1200);
      this.cdr.markForCheck();
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  }

  onEditorInit(editor: any) {
    this.editor = editor;
    this.editorReady = true;
    const scriptApi = this.host.field.script_api;
    const monaco = (globalThis as any).monaco;
    if (scriptApi && monaco) this.scriptSupport = registerVfScriptEditorSupport(monaco, scriptApi);
    this.cdr.markForCheck();
  }

  ngOnDestroy() {
    this.scriptSupport?.dispose();
  }

  async format() {
    await this.editor?.getAction?.('editor.action.formatDocument')?.run();
  }
}

function prefersDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  return root.classList.contains('dark') || root.getAttribute('data-theme') === 'dark';
}
