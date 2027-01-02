import { AfterViewInit, ChangeDetectorRef, Component, effect, ElementRef, EventEmitter, HostBinding, inject, Input, OnChanges, OnDestroy, OnInit, Output, QueryList, SimpleChanges, ViewChildren, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DEFAULT_FORM_ACTIONS, DocumentDefinition, DocumentField, DocumentSection, VfButtonActionContext, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfRendererButtonEvent, VfRendererChangeEvent, VfSecretHandler } from '../../models/document.model';
import { withSecretTable } from '../../secret-field';
import { VfFormContext } from '../../services/form-context';
import { VF_PRINT_HANDLER } from '../../print-handler';
import { VfUtilityService } from '../../services/app-utility.service';
import { fillOnLinkChange } from '../../utils/link-fetch';

import { VfField } from '../form-field.component';
import { VfUiPrimitivesModule } from '../../ui/ui-primitives.module';
import { VfAlertBox } from '../shared/alert-box.component';
import { VfSectionNavigation } from './section-navigation.component';
import { VfTableGrid } from './table-grid.component';
import { VfHeaderButtons } from './header-buttons.component';
import { VfSectionScroller } from './section-scroller';
import {
  actionButtonClass, applyDependsOn, collectValidationErrors, columnClass, describeFieldError, documentSections, initialFormData,
  columnFields, introClass, isTableField, matchesPattern, packFormData, printForm, rowPromptFields, syncButtonOverride, syncFieldOverride, wideTables,
  headerSubtitle, allowsAction, showsReadonlyOverlay,
} from './renderer-support';
import { VfSectionShell } from '../shared/section-shell.component';

@Component({
  selector: 'vf-renderer',
  standalone: true,
  imports: [CommonModule, FormsModule, VfField, VfTableGrid, VfHeaderButtons, VfUiPrimitivesModule, VfAlertBox, VfSectionNavigation, VfSectionShell],
  providers: [VfFormContext],
  templateUrl: './form-renderer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './form-renderer.component.css'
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
    return headerSubtitle(this.document);
  }


  @Output() formAction = new EventEmitter<VfRendererButtonEvent>();
  @Output() formChange = new EventEmitter<VfRendererChangeEvent>();
  @Output() formError = new EventEmitter<string[]>();
  @Output() formReady = new EventEmitter<VfFormContext>();
  @ViewChildren(VfField) fieldComponents!: QueryList<VfField>;
  @ViewChildren(VfTableGrid) tableGrids!: QueryList<VfTableGrid>;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly http = inject(HttpClient);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly printHandler = inject(VF_PRINT_HANDLER, { optional: true });
  private static rendererSequence = 0;
  readonly sectionPrefix = `vf-form-${++VfRenderer.rendererSequence}-section-`;
  private previousStep: number | null = null;
  /** A field to reveal once it is on screen, after failed validation. */
  pendingInvalidField: string | null = null;
  formData: any = {};
  ctx = inject(VfFormContext);
  utils = inject(VfUtilityService);
  private readonly scroller = new VfSectionScroller(this.host.nativeElement, this.ctx, this);

  private appliedReadonlyFields = new Set<string>();
  private appliedHiddenFields = new Set<string>();
  private appliedDisabledActionButtons = new Set<string>();
  private appliedHiddenActionButtons = new Set<string>();

  /** Signals, because scripts and the host change these outside an event the page refreshes for. */
  private readonly errors = signal<string[]>([]);
  get validationErrors() { return this.errors(); }
  set validationErrors(errors: string[]) { this.errors.set(errors); }

  /** A signal, because scrolling changes it outside change detection and the host page may be OnPush. */
  private readonly activeSection = signal<string | null>(null);
  get activeSectionId() { return this.activeSection(); }
  set activeSectionId(id: string | null) { this.activeSection.set(id); }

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
  scrollToSection(sectionId: string) {
    this.scroller.scrollTo(sectionId);
  }

  /** Also called for ancestor scrolling when the renderer is embedded in a panel. */
  onWindowScroll() {
    this.scroller.track();
  }

  ngAfterViewInit() {
    this.scroller.attach();
    document.addEventListener('scroll', this.onAnyScroll, { capture: true, passive: true });
    this.markStuck();
  }

  private stuckFrame = 0;
  private readonly onAnyScroll = () => {
    if (this.stuckFrame) return;
    this.stuckFrame = requestAnimationFrame(() => { this.stuckFrame = 0; this.markStuck(); });
  };

  /** The navigation is stuck when it has moved below its place in the form; it then fills the strip above itself. */
  private markStuck() {
    const root = this.host.nativeElement;
    const anchor = root.querySelector<HTMLElement>('.vf-flow-navigation-anchor');
    const nav = root.querySelector<HTMLElement>('.vf-flow-navigation');
    if (!anchor || !nav) return;
    nav.classList.toggle('vf-nav-stuck', nav.getBoundingClientRect().top - anchor.getBoundingClientRect().top > 0.5);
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

  /** `frm.print()`: the host's print handler when given, else the browser prints the page (calling the form again would loop). */
  onPrint() {
    if (this.printHandler) { this.printHandler(this.ctx); return; }
    printForm();
  }

  constructor() {
    effect(() => {
      this.evaluateDependsOn();
      this.changes.markForCheck(); // values are plain data, so a script's change has to ask for the refresh
    });

    effect(() => {
      const step = this.ctx.currentStepIndex();
      const changed = this.previousStep !== null && this.previousStep !== step;
      this.previousStep = step;
      this.visibleSections;
      if (changed) this.activeSectionId = null;
      this.scroller.schedule(changed);
    });
  }

  ngOnInit() {
    this.initForm();
    this.initializeRuntimeContext(true);
  }

  ngOnChanges(changes: SimpleChanges) {
    const changed = (...names: string[]) => names.some(name => changes[name] && !changes[name].firstChange);
    if (changed('document')) {
      this.initForm(); this.initializeRuntimeContext(true); this.scroller.schedule(); return;
    }
    if (changed('runFormScripts')) {
      this.initializeRuntimeContext(true);
      return;
    }
    if (changed('readonly')) this.ctx.set_readonly(!!this.readonly);
    if (changed('initialData') && this.initialData) {
      Object.assign(this.formData, this.initialData);
      this.initForm();
    }
    if (changed('metadata')) this.ctx.metadata = this.metadata;
    if (changed('mediaHandler')) this.ctx.mediaHandler = this.mediaHandler;
    if (changed('secretHandler')) {
      this.ctx.secretHandler = this.secretHandler;
      this.initForm();
    }
    if (changed('mediaResolver')) this.ctx.mediaResolver = this.mediaResolver;
    if (changed('linkDataSource')) this.ctx.linkDataSource = this.linkDataSource;
    if (changed('linkRequestObserver')) this.ctx.linkRequestObserver = this.linkRequestObserver;
    if (changed('readonlyFields', 'hiddenFields', 'disabledActionButtons', 'hiddenActionButtons')) this.applyHostStateOverrides();
  }

  ngOnDestroy() {
    document.removeEventListener('scroll', this.onAnyScroll, { capture: true });
    if (this.stuckFrame) cancelAnimationFrame(this.stuckFrame);
    this.scroller.detach();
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
    fillOnLinkChange(this.document, { frm: this.ctx, http: this.http });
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
    this.formData = initialFormData(this.document, rawData, this.utils, this.secretHandler);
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
    const sections = this.document.is_stepper ? this.visibleSteps.flatMap(item => item.step.sections) : documentSections(this.document);
    const invalidFields = collectValidationErrors(sections, this.formData, this.ctx);
    if (invalidFields.length > 0) return this.failValidation(invalidFields);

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

  private failValidation(invalidFields: string[]): false {
    this.validationErrors = [...new Set(invalidFields)];
    this.markFieldsSubmitted();
    this.utils.show_alert('Please review the highlighted fields and try again.', 'error');
    this.formError.emit(this.validationErrors);
    this.revealValidationError();
    return false;
  }

  private revealValidationError() {
    const field = this.validationErrors[0]?.split('.')[0];
    if (!field) return;
    this.pendingInvalidField = field;
    if (this.document.is_stepper) {
      const owner = this.visibleSteps.find(item => item.step.sections.some(section => section.columns.some(column => column.fields.some(item => item.fieldname === field))));
      if (owner && owner.index !== this.ctx.currentStepIndex()) this.ctx.go_to_step(owner.index);
    }
    this.scroller.schedule();
  }

  nextStepWithValidation() {
    if (this.validateStep()) {
      this.ctx.next_step();
    }
  }

  validateStep(): boolean {
    const step = this.document.steps?.[this.ctx.currentStepIndex()];
    if (!step) return true;

    const invalidFields = collectValidationErrors(step.sections, this.formData, this.ctx);
    if (invalidFields.length > 0) return this.failValidation(invalidFields);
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
    return packFormData(this.document, this.formData, this.utils);
  }

  private resolveClientScript(): string {
    return this.clientScript ?? this.document.client_script ?? '';
  }

  isTableField(fieldtype: string | undefined): boolean {
    return isTableField(fieldtype);
  }

  private evaluateDependsOn() {
    // Read the signal so this effect runs again on any data change.
    this.ctx.valueUpdateSignal();
    applyDependsOn(this.document, this.formData, this.ctx);
  }

  private applyHostStateOverrides() {
    syncFieldOverride(this.ctx, this.appliedReadonlyFields, this.readonlyFields, 'read_only');
    syncFieldOverride(this.ctx, this.appliedHiddenFields, this.hiddenFields, 'hidden');
    syncButtonOverride(this.ctx, this.appliedDisabledActionButtons, this.disabledActionButtons, 'disable_on_readonly');
    syncButtonOverride(this.ctx, this.appliedHiddenActionButtons, this.hiddenActionButtons, 'visible', false);
  }

  toggleSection(sectionId: string) {
    const current = this.ctx.getSectionSignal(sectionId, 'collapsed')();
    this.ctx.set_section_property(sectionId, 'collapsed', !current);
  }

  readonly getColumnClass = columnClass;

  readonly columnFields = columnFields;

  readonly wideTables = wideTables;

  readonly getIntroClass = introClass;

  readonly getButtonClass = actionButtonClass;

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
    if (await allowsAction(btn.action(this.ctx, { action: btn.id, label: btn.label, source: 'custom' }))) {
      this.emitButtonEvent(btn.id, btn.label, this.packData(), 'custom');
    }
  }

  async onAction(action: string) {
    if (this.disabled || action === 'delete') return;
    if (action === 'submit') return this.submit();
    const config = (this.ctx.actionsConfig() as any)?.[action.toLowerCase()];
    const label = config?.label || action;
    let allowEmit = true;
    if (config?.runtimeAction) {
      allowEmit = await allowsAction(config.runtimeAction(this.ctx, { action, label, source: 'custom' }));
    } else if (config?.action && this.runFormScripts) {
      allowEmit = this.ctx.execute(config.action, action) !== false;
    }
    if (allowEmit) this.emitButtonEvent(action, label, this.packData(), 'custom');
  }

  shouldShowReadonlyOverlay(field: DocumentField): boolean {
    return showsReadonlyOverlay(field, this.formData[field.fieldname], this.ctx.getFieldSignal(field.fieldname, 'read_only')(), this.ctx.getFieldSignal(field.fieldname, 'regex')());
  }

  isValidRegex(fieldname: string, pattern: string, customValue?: any): boolean {
    return matchesPattern(pattern, customValue !== undefined ? customValue : this.formData[fieldname]);
  }

  editTableRow(field: DocumentField, index: number) {
    const row = this.formData[field.fieldname][index];
    const readOnly = this.ctx.isReadOnly() || !!this.ctx.getFieldSignal(field.fieldname, 'read_only')() || !!field.read_only;
    const title = readOnly ? (field.label || 'Row Detail') : `Edit Row #${index + 1}`;
    const secretHandler = this.secretHandler ? withSecretTable(this.secretHandler, { fieldname: field.fieldname, rowIndex: index }) : undefined;
    // The live columns, so choices a form script set with set_df_property reach the dialog as they reach the table.
    const columns = this.ctx.getFieldSignal(field.fieldname, 'table_fields')() || field.table_fields;
    this.ctx.prompt(rowPromptFields({ ...field, table_fields: columns }, row, readOnly), (values) => {
      Object.assign(row, values);
      this.onFieldChange(field.fieldname);
    }, title, readOnly, secretHandler);
  }

  markFieldsSubmitted() {
    this.fieldComponents?.forEach(field => { field.submitted = true; field.markForCheck(); });
    this.tableGrids?.forEach(grid => grid.markSubmitted());
  }

  clearValidationErrors() {
    this.validationErrors = [];
    this.pendingInvalidField = null;
  }

  describeFieldError(path: string) {
    return describeFieldError(this.document, path);
  }

}
