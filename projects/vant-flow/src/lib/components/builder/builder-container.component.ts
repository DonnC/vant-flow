import { Component, computed, inject, HostListener, OnInit, OnChanges, OnDestroy, SimpleChanges, signal, effect, untracked, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CdkDrag, CdkDropList, DragDropModule } from '@angular/cdk/drag-drop';
import { VfBuilderState } from '../../services/builder-state.service';
import { VfUtilityService } from '../../services/app-utility.service';
import { VfPalette } from './field-palette.component';
import { VfCanvasSection } from './canvas-section.component';
import { VfPropertyEditor } from './property-editor.component';
import { VfScriptEditor } from './script-editor.component';
import { VfBuilderPreview } from './builder-preview.component';
import { VfPreviewMetadataDraft } from './preview-metadata';
import { DocumentDefinition, VfRuntimeMetadata } from '../../models/document.model';
import { VfCustomizationConflict, VfCustomizeConfig, VfFormCustomization } from '../../utils/form-customization';
import { VfUiPrimitivesModule } from '../../ui/ui-primitives.module';
import { VfDashedAction } from '../shared/dashed-action.component';
import { VfEmptyState } from '../shared/empty-state.component';
import { VfIconButton } from '../shared/icon-button.component';
import { VfTopSheet } from '../shared/top-sheet.component';
import { copyForm, pasteForm, readCopied } from '../../utils/clipboard';

type RightTab = 'properties' | 'script';

@Component({
  selector: 'vf-builder',
  standalone: true,
  providers: [VfBuilderState],
  imports: [
    CommonModule, FormsModule, DragDropModule,
    VfPalette, VfCanvasSection, VfPropertyEditor,
    VfScriptEditor, VfBuilderPreview, VfUiPrimitivesModule,
    VfDashedAction, VfEmptyState, VfIconButton, VfTopSheet
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './builder-container.component.html'
})
export class VfBuilder implements OnInit, OnChanges, OnDestroy {
  /** Initial form schema to load into the builder. */
  @Input() initialSchema?: DocumentDefinition;
  /** Optional runtime-only metadata used while testing scripts in preview mode. */
  @Input() previewMetadata?: VfRuntimeMetadata;
  /** Optional detached script source resolved by the host rather than stored in the schema. */
  @Input() detachedClientScript?: string | null;
  /** When true, edits go to the detached script source instead of document.client_script. */
  @Input() useDetachedClientScript = false;
  /** Controls whether the form script editor tab is available in builder mode. Defaults to true. */
  @Input() showScriptEditor = true;

  /** Turns on customize mode: the original form is locked and only this owner's fields and sections change. */
  @Input() customize?: VfCustomizeConfig | null;
  /** This owner's saved customization, composed on top of `initialSchema` in customize mode. Its fieldnames are fixed. */
  @Input() customization?: VfFormCustomization | null;

  /** Emitted whenever the form schema is modified in the builder. */
  @Output() schemaChange = new EventEmitter<DocumentDefinition>();
  /** Emitted whenever the active client script changes. */
  @Output() clientScriptChange = new EventEmitter<string>();
  /** Customize mode: the owner's whole customization, emitted on every change. */
  @Output() customizationChange = new EventEmitter<VfFormCustomization>();
  /** Customize mode: the exit icon was pressed. */
  @Output() exitCustomize = new EventEmitter<void>();

  state = inject(VfBuilderState);
  utils = inject(VfUtilityService);
  rightTab: RightTab = 'properties';
  showImport = false;
  showExport = false;
  /** Test `frm.metadata` for preview; also the runtime metadata the property panels read. */
  readonly previewDraft = new VfPreviewMetadataDraft(this.state);

  // Sidebar controls
  leftSidebarVisible = signal(true);
  rightSidebarVisible = signal(true);
  sidebarWidth = signal(288);
  isResizing = signal(false);
  private schemaStabilizeHandle: number | null = null;
  private lastCustomization: string | null = null;
  private lastBase: string | null = null;
  /**
   * The last forms this builder handed to its host. A host that binds the emitted form straight back (as Desk does)
   * sends one of these, possibly after newer edits; it is our own echo, not a new form, so it must not reset the
   * builder or undo those edits.
   */
  private readonly recentlyEmitted: string[] = [];

  conflictSummary = computed(() => this.state.customizeConflicts().map(describeConflict).join('\n'));
  private readonly addSectionListener = () => this.addSection();

  constructor() {
    // Auto-focus properties tab when a field, section, or step is selected
    effect(() => {
      if (this.state.selectedFieldId() || this.state.selectedSectionId() || this.state.selectedStepId()) {
        this.rightTab = 'properties';
        this.rightSidebarVisible.set(true);
      }
    }, { allowSignalWrites: true });

    // Emit schema changes to parent; in customize mode, emit the owner's customization instead
    effect(() => {
      const doc = this.state.document();
      if (!this.state.isCustomizing()) {
        this.recentlyEmitted.push(JSON.stringify(doc));
        if (this.recentlyEmitted.length > 8) this.recentlyEmitted.shift();
        this.schemaChange.emit(doc);
        return;
      }
      const customization = untracked(() => this.state.currentCustomization());
      const serialized = JSON.stringify(customization);
      if (customization && serialized !== this.lastCustomization) {
        this.lastCustomization = serialized;
        this.customizationChange.emit(customization);
      }
    });

    effect(() => {
      this.clientScriptChange.emit(this.state.activeClientScript());
    });
  }

  allColumnIds = computed(() => {
    const doc = this.state.document();
    if (!doc.is_stepper) {
      return doc.sections.flatMap(s => s.columns.map(c => c.id));
    }
    // In stepper mode, ONLY connect to columns on the active/selected step
    const activeStep = this.state.selectedStep();
    if (!activeStep) return [];
    return activeStep.sections.flatMap(s => s.columns.map(c => c.id));
  });

  fieldCount = computed(() => {
    const doc = this.state.document();
    const sections = doc.is_stepper ? (doc.steps?.flatMap(s => s.sections) || []) : doc.sections;
    return sections.reduce((total, s) =>
      total + s.columns.reduce((ct, c) => ct + c.fields.length, 0), 0);
  });

  sectionCount = computed(() => {
    const doc = this.state.document();
    return doc.is_stepper ? (doc.steps?.reduce((acc, s) => acc + s.sections.length, 0) || 0) : doc.sections.length;
  });

  stepCount = computed(() => this.state.document().steps?.length || 0);

  ngOnInit() {
    this.applyInitialSchema(this.initialSchema);
    this.state.setScriptSourceMode(this.useDetachedClientScript);
    this.state.setDetachedClientScript(this.detachedClientScript);
    this.previewDraft.apply(this.previewMetadata);
    // listen for palette's section add shortcut
    document.addEventListener('add-section', this.addSectionListener);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['customize'] || changes['customization']) {
      // Re-compose when the host switches customize mode or passes back a saved customization (its names become fixed).
      this.applyInitialSchema(this.initialSchema, true);
    } else if (changes['initialSchema'] && changes['initialSchema'].currentValue) {
      const nextSchema = changes['initialSchema'].currentValue as DocumentDefinition;
      const echo = !this.customize && this.recentlyEmitted.includes(JSON.stringify(nextSchema));
      const changed = echo ? false : this.customize
        ? JSON.stringify(nextSchema) !== this.lastBase
        : !this.isSameDocument(this.state.document(), nextSchema);
      if (changed) {
        this.applyInitialSchema(nextSchema);
      }
    }
    if (changes['previewMetadata'] && !changes['previewMetadata'].firstChange) {
      this.previewDraft.apply(changes['previewMetadata'].currentValue);
    }
    if (changes['useDetachedClientScript'] && !changes['useDetachedClientScript'].firstChange) {
      this.state.setScriptSourceMode(!!changes['useDetachedClientScript'].currentValue);
    }
    if (changes['detachedClientScript'] && !changes['detachedClientScript'].firstChange) {
      this.state.setDetachedClientScript(changes['detachedClientScript'].currentValue);
    }
    if (changes['showScriptEditor'] && !this.showScriptEditor && this.rightTab === 'script') {
      this.rightTab = 'properties';
    }
  }

  ngOnDestroy() {
    document.removeEventListener('add-section', this.addSectionListener);
    this.clearSchemaStabilizeHandle();
  }

  setMode(mode: 'builder' | 'preview') {
    this.state.mode.set(mode);
  }

  addSection() { this.state.addSection(); }

  handleImport(json: string) {
    this.clearSchemaStabilizeHandle();
    if (this.state.importDocument(json)) {
      this.showImport = false;
    } else {
      this.utils.show_alert('Invalid JSON schema. Please check the format.', 'error');
    }
  }

  private applyInitialSchema(schema?: DocumentDefinition, keepSelection = false) {
    if (!schema) {
      return;
    }

    const selectedFieldname = keepSelection ? this.state.selectedField()?.fieldname : undefined;
    this.lastBase = JSON.stringify(schema);
    let effective = schema;
    if (this.customize) {
      effective = this.state.startCustomizing(schema, this.customize, this.customization);
      this.lastCustomization = JSON.stringify(this.state.currentCustomization());
      this.state.mode.set('builder');
    } else if (this.state.isCustomizing()) {
      this.state.stopCustomizing();
      this.lastCustomization = null;
    }

    const cloned = this.cloneDocument(effective);
    this.state.document.set(cloned);
    this.state.resetAutoFieldnameTracking();
    this.state.selectedFieldId.set(null);
    this.state.selectedSectionId.set(null);
    this.state.showFormSettings.set(false);
    this.state.selectedStepId.set(cloned.is_stepper ? (cloned.steps?.[0]?.id ?? null) : null);
    if (selectedFieldname) {
      const reselect = (cloned.is_stepper ? (cloned.steps ?? []).flatMap(step => step.sections) : cloned.sections)
        .flatMap(section => section.columns.flatMap(column => column.fields))
        .find(field => field.fieldname === selectedFieldname);
      if (reselect) this.state.selectField(reselect.id);
    }

    this.clearSchemaStabilizeHandle();
    const applyStableClone = () => {
      this.state.document.set(this.cloneDocument(effective));
    };

    if (typeof requestAnimationFrame === 'function') {
      this.schemaStabilizeHandle = requestAnimationFrame(() => {
        this.schemaStabilizeHandle = null;
        applyStableClone();
      });
      return;
    }

    this.schemaStabilizeHandle = window.setTimeout(() => {
      this.schemaStabilizeHandle = null;
      applyStableClone();
    }, 0);
  }

  private clearSchemaStabilizeHandle() {
    if (this.schemaStabilizeHandle == null) {
      return;
    }
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.schemaStabilizeHandle);
    } else {
      clearTimeout(this.schemaStabilizeHandle);
    }
    this.schemaStabilizeHandle = null;
  }

  private cloneDocument(document: DocumentDefinition): DocumentDefinition {
    return JSON.parse(JSON.stringify(document)) as DocumentDefinition;
  }

  private isSameDocument(current: DocumentDefinition, incoming: DocumentDefinition): boolean {
    return JSON.stringify(current) === JSON.stringify(incoming);
  }

  // Sidebar resizing
  startResize(e: MouseEvent) {
    this.isResizing.set(true);
    e.preventDefault();
  }

  @HostListener('window:mousemove', ['$event'])
  onMouseMove(e: MouseEvent) {
    if (!this.isResizing()) return;
    const newWidth = window.innerWidth - e.clientX;
    if (newWidth > 200 && newWidth < window.innerWidth * 0.7) {
      this.sidebarWidth.set(newWidth);
    }
  }

  @HostListener('window:mouseup')
  onMouseUp() {
    this.isResizing.set(false);
  }

  async copyDesign() {
    await copyForm(this.state.document());
    this.utils.show_alert('Form copied. Paste it in another builder.', 'success');
  }

  @HostListener('document:paste', ['$event'])
  onPaste(event: ClipboardEvent) {
    const pasted = this.state.mode() === 'builder' && !this.state.isCustomizing() ? readCopied(event) : null;
    if (pasted?.copied !== 'form') return;
    event.preventDefault();
    this.clearSchemaStabilizeHandle();
    this.state.importDocument(JSON.stringify(pasteForm(this.state.document(), pasted.form, () => crypto.randomUUID())));
  }

  downloadJson() {
    const json = JSON.stringify(this.state.document(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.state.document().name.replace(/\s+/g, '_')}.json`;
    a.click();
    this.showExport = false;
  }
}

function describeConflict(conflict: VfCustomizationConflict): string {
  switch (conflict.kind) {
    case 'missing-anchor': return `${conflict.id}: '${conflict.anchor}' is gone; placed at the end`;
    case 'duplicate-name': return `${conflict.id}: '${conflict.fieldname}' already exists; skipped`;
    case 'duplicate-id': return `${conflict.id}: id already exists; skipped`;
    case 'base-changed': return `${conflict.owner}: made for ${conflict.expected}, form is now ${conflict.actual}`;
  }
}
