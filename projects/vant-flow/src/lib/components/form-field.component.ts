import { ChangeDetectorRef, Component, DoCheck, EventEmitter, Input, Output, forwardRef, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentField, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretHandler } from '../models/document.model';
import { VfFormContext } from '../services/form-context';
import { getRegexPresetOption, resolveRegexPattern } from '../utils/regex-presets';
import { VfSelectOption, codeLanguage, hasUnknownChoice, isValidCode, parseSelectOptions, toMultiSelectValue } from '../utils/field-options';
import { VfUiPrimitivesModule } from '../ui/ui-primitives.module';
import { VfAttachField } from './fields/attach-field.component';
import { VfCodeField } from './fields/code-field.component';
import { VF_COLOR_PATTERN, VfColorField } from './fields/color-field.component';
import { VF_FIELD_HOST, VfFieldHost } from './fields/field-host';
import { VfLinkField } from './fields/link-field.component';
import { VfMediaState } from './fields/media-state';
import { VfMediaWarning } from './fields/media-warning.component';
import { VfMultiSelectField } from './fields/multi-select-field.component';
import { VfRichTextField } from './fields/rich-text-field.component';
import { VfHighlightLayer } from './fields/text-highlights';
import { VF_TEXT_HIGHLIGHTS, VfHighlightRule, highlightRules } from '../text-highlights';
import { VfSecretField } from './fields/secret-field.component';
import { VfSignatureField } from './fields/signature-field.component';
import { NUMBER_TYPES, currencyCode, decimalPlaces, formatDuration, formatNumber, parseDuration } from '../utils/number-fields';

/**
 * One field: its label, value actions, validation and read-only state, with the input for its type. Simple inputs
 * live in this template; richer types are components under `fields/` that read this shell through `VF_FIELD_HOST`.
 */
/** Field types drawn with a native control that takes the field's id; the rest name themselves. */
const LABELLED_TYPES = new Set(['Data', 'Int', 'Float', 'Currency', 'Percent', 'Duration', 'Text', 'Select', 'Date', 'Datetime', 'Time', 'Link', 'Url', 'Password']);

@Component({
  selector: 'vf-field',
  standalone: true,
  host: { class: 'block' },
  imports: [
    CommonModule, FormsModule, VfUiPrimitivesModule, VfColorField, VfMediaWarning, VfMultiSelectField, VfCodeField,
    VfLinkField, VfRichTextField, VfSignatureField, VfAttachField, VfSecretField, VfHighlightLayer
  ],
  providers: [{ provide: VF_FIELD_HOST, useExisting: forwardRef(() => VfField) }],
  templateUrl: './form-field.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './form-field.component.css'
})
export class VfField implements DoCheck, VfFieldHost {
  private readonly cdr = inject(ChangeDetectorRef);
  readonly ctx = inject(VfFormContext, { optional: true });

  @Input() field!: DocumentField;
  @Input() value: any;
  @Input() readOnly: boolean = false;
  @Input() hideLabel: boolean = false;
  /** A Duration being typed, until the person leaves the input. */
  durationDraft: string | null = null;
  durationInvalid = false;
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

  private readonly knownHighlights = inject(VF_TEXT_HIGHLIGHTS);
  private highlighted: { by: unknown; rules: VfHighlightRule[] } = { by: undefined, rules: [] };

  get highlights(): readonly VfHighlightRule[] {
    const by = this.runtime<unknown>('text_highlights') ?? this.field.text_highlights;
    if (by !== this.highlighted.by) this.highlighted = { by, rules: highlightRules(by, this.knownHighlights) };
    return this.highlighted.rules;
  }

  /** Plain inputs draw highlights in a layer behind their text. */
  get highlightsInput(): boolean {
    return !this.compact && this.highlights.length > 0 && (this.field.fieldtype === 'Data' || this.field.fieldtype === 'Text');
  }

  public submitted: boolean = false;
  readonly media: VfMediaState = new VfMediaState(this);
  valueCopied = false;
  private copiedTimer?: ReturnType<typeof setTimeout>;

  /** A runtime override set by a script, unless this field shows its definition as authored. */
  private runtime<T>(property: string): T | undefined {
    return this.preferFieldDefinition ? undefined : this.ctx?.getFieldSignal(this.field.fieldname, property as any)() as T;
  }

  private static nextId = 0;
  /** Unique per drawn field, so a label, its control and help text point at each other, also in table rows. */
  readonly controlId = `vf-field-${++VfField.nextId}`;

  /** Types whose main control carries {@link controlId}, so a visible label can point at it. */
  get labelFor(): string | null {
    return LABELLED_TYPES.has(this.field.fieldtype) ? this.controlId : null;
  }

  get ariaLabel(): string | null {
    return this.shouldShowLabel ? null : this.label || null;
  }

  get helpId(): string | null {
    return this.description ? `${this.controlId}-help` : null;
  }

  get ariaInvalid(): 'true' | null {
    return !this.validate() && (this.hasValue || this.submitted) ? 'true' : null;
  }

  get shouldShowLabel() {
    if (this.field.fieldtype === 'Html' && !this.field.label?.trim()) return false;
    const hidden = this.hideLabel || !!(this.runtime<boolean>('hide_label') ?? this.field.hide_label);
    return !hidden && !this.compact && this.field.fieldtype !== 'Button' && this.field.fieldtype !== 'Check';
  }

  get label(): string {
    return this.runtime<string>('label') || this.field.label;
  }

  get description(): string {
    return this.runtime<string>('description') ?? this.field.description ?? '';
  }

  get placeholder(): string {
    // An empty read-only value shows a dash, so it reads as "no value" rather than a missing field.
    if (this.disabled && !this.isProcessingMedia && !this.compact) return '—';
    return this.runtime<string>('placeholder') || this.field.placeholder || (this.compact ? this.field.label : '');
  }

  get selectPlaceholder(): string {
    return this.runtime<string>('placeholder') || this.field.placeholder || 'Select an option...';
  }

  get isMandatory(): boolean {
    return !!(this.runtime<boolean>('mandatory') || this.field.mandatory);
  }

  get isProcessingMedia(): boolean {
    return this.media.processing;
  }

  get disabled(): boolean {
    return this.isProcessingMedia || this.readOnly || !!(this.ctx?.isReadOnly() || this.runtime<boolean>('read_only'));
  }

  get isEditor() {
    return this.field.fieldtype === 'Text Editor';
  }

  get fieldOptions(): string | undefined {
    return this.runtime<string>('options') ?? this.field.options;
  }

  /** Select choices with their labels. */
  get selectOptions(): VfSelectOption[] {
    return parseSelectOptions(this.fieldOptions);
  }

  /** Whether there is something to check yet; an empty MultiSelect list counts as nothing. */
  get hasValue(): boolean {
    return Array.isArray(this.value) ? this.value.length > 0 : !!this.value;
  }

  get regex() {
    return this.preferFieldDefinition ? this.field.regex : this.runtime<string>('regex') ?? this.field.regex;
  }

  get regexPresetKind() {
    return getRegexPresetOption(this.regex)?.kind ?? null;
  }

  /** Whole numbers step by 1; Float, Currency and Percent by their decimal places, or freely when none are set. */
  get numberStep(): string | null {
    if (!NUMBER_TYPES.has(this.field.fieldtype)) return null;
    const places = decimalPlaces(this.field);
    return places == null ? 'any' : (1 / Math.pow(10, places)).toFixed(places);
  }

  /** A Currency field's code: fixed in `options`, or read from the field `options` names. */
  get currency(): string {
    if (this.field.fieldtype !== 'Currency') return '';
    this.ctx?.valueUpdateSignal();
    return currencyCode(this.field, name => this.ctx?.get_value(name));
  }

  /** Currency and Percent as read, for read-only fields and table cells that show rather than edit. */
  get formattedNumber(): string {
    return formatNumber(this.field, this.value, this.currency);
  }

  /** What the Duration input shows: what is being typed, else the value as `1h 30m`. */
  get durationText(): string {
    return this.durationDraft ?? formatDuration(this.value);
  }

  /** Reads what was typed into a Duration once the person leaves the input; unreadable text stays for fixing. */
  commitDuration() {
    if (this.durationDraft === null) return;
    const typed = this.durationDraft.trim();
    const seconds = typed ? parseDuration(typed) : null;
    this.durationInvalid = !!typed && seconds === null;
    if (this.durationInvalid) return;
    this.durationDraft = null;
    this.onValueChange(seconds);
  }

  get resolvedTextInputType() {
    if (NUMBER_TYPES.has(this.field.fieldtype)) return 'number';
    if (this.regexPresetKind === 'email') return 'email';
    if (this.regexPresetKind === 'url') return 'url';
    return 'text';
  }

  /** A mailto: or web link for an email or URL value, which the label offers to open. */
  get actionableHref() {
    const rawValue = String(this.value ?? '').trim();
    if (!rawValue) return null;
    if (this.regexPresetKind === 'email') return `mailto:${rawValue}`;
    if (this.regexPresetKind === 'url') return /^https?:\/\//i.test(rawValue) ? rawValue : `https://${rawValue}`;
    return null;
  }

  get actionableLabel() {
    return this.regexPresetKind === 'email' ? `Send email to ${this.value}` : `Open ${this.value}`;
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

  ngDoCheck() {
    if (this.field.fieldtype === 'Attach' || this.field.fieldtype === 'Signature') this.media.sync();
  }

  onValueChange(val: any) {
    this.valueChange.emit(val);
  }

  onInputClick(event: Event) {
    // Only stop propagation for interactive elements to avoid triggering table row edit modal
    if (this.compact && (this.field.fieldtype !== 'Text' && this.field.fieldtype !== 'Attach')) {
      event.stopPropagation();
    }
  }

  markForCheck() {
    this.cdr.markForCheck();
  }

  validate(): boolean {
    const empty = this.field.fieldtype === 'MultiSelect'
      ? toMultiSelectValue(this.value).length === 0
      : this.value === undefined || this.value === null || String(this.value).trim() === '';
    if (this.isMandatory && empty) return false;
    if (this.field.fieldtype === 'Code' && !isValidCode(codeLanguage(this.fieldOptions), this.value)) return false;
    if (!this.disabled && hasUnknownChoice(this.field.fieldtype, this.fieldOptions, this.value)) return false;
    if (this.field.fieldtype === 'Color' && !empty && !VF_COLOR_PATTERN.test(String(this.value))) return false;
    return !this.isInvalidByRegex();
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
    return options === 'Primary'
      ? 'bg-vf-primary-600 text-white hover:bg-vf-primary-700 shadow-vf-primary-100'
      : 'bg-vf-surface border border-vf-neutral-200 text-vf-neutral-600 hover:bg-vf-neutral-50 hover:border-vf-neutral-300';
  }
}
