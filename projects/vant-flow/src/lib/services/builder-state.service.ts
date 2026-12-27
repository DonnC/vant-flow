import { Injectable, signal, computed, WritableSignal } from '@angular/core';
import { DEFAULT_FORM_ACTIONS, DocumentDefinition, DocumentField, DocumentSection, DocumentStep, FieldType, TableColumnDef, VfCustomMarker, VfRuntimeMetadata } from '../models/document.model';
import { allFields, allSections, defaultFieldLabel, newField, toFieldname, uniqueName, withFormFlow, mapColumn, mapField, mapFieldLists, mapSection, mapSections, moveItem } from '../utils/document-tree';
import { composeForOwner, ownerCustomization, VfCustomizationConflict, VfCustomizeConfig, VfFormCustomization, vfIsOwnedBy } from '../utils/form-customization';

let _uid = 0;
function uid() { return `id_${++_uid}_${Math.random().toString(36).slice(2, 7)}`; }

@Injectable({ providedIn: 'root' })
export class VfBuilderState {
    private autoFieldnameFieldIds = new Set<string>();
    readonly detachedClientScript = signal<string | null>(null);
    readonly useDetachedClientScript = signal(false);
    readonly runtimeMetadata = signal<VfRuntimeMetadata>({});

    // Main Document state
    readonly document: WritableSignal<DocumentDefinition> = signal({
        name: 'New Document',
        version: '1.0.0',
        is_child_table: false,
        sections: [],
        client_script: '',
        intro_text: '',
        intro_color: 'gray',
        actions: { submit: { ...DEFAULT_FORM_ACTIONS.submit! } }
    });

    // Selected field or section for property editor
    readonly selectedFieldId: WritableSignal<string | null> = signal(null);
    readonly selectedSectionId: WritableSignal<string | null> = signal(null);
    readonly showFormSettings: WritableSignal<boolean> = signal(false);

    // Dynamic state (e.g. set via client script)
    readonly dynamicIntro: WritableSignal<{ message: string; color: string } | null> = signal(null);

    // Builder vs Preview mode toggle
    readonly mode: WritableSignal<'builder' | 'preview'> = signal('builder');

    // Customize mode: the original form is locked; only the owner's fields and sections can change
    readonly customize = signal<VfCustomizeConfig | null>(null);
    readonly customizeConflicts = signal<VfCustomizationConflict[]>([]);
    readonly isCustomizing = computed(() => !!this.customize());
    private fixedFieldnameIds = new Set<string>();
    readonly activeClientScript = computed(() => {
        if (this.useDetachedClientScript()) {
            return this.detachedClientScript() ?? '';
        }
        return this.document().client_script ?? '';
    });

    readonly selectedField = computed(() => {
        const id = this.selectedFieldId();
        return id ? allFields(this.document()).find(field => field.id === id) ?? null : null;
    });

    readonly selectedSection = computed(() => {
        const id = this.selectedSectionId();
        return id ? allSections(this.document()).find(section => section.id === id) ?? null : null;
    });

    readonly selectedStepId: WritableSignal<string | null> = signal(null);
    readonly selectedStep = computed(() => {
        const id = this.selectedStepId();
        if (!id) return null;
        return this.document().steps?.find(s => s.id === id) || null;
    });

    readonly dataGroupSuggestions = computed(() =>
        [...new Set(allFields(this.document()).map(field => field.data_group).filter((group): group is string => !!group))].sort());

    // ── Document metadata ──────────────────────────────────────
    setDocumentName(name: string) {
        if (this.isCustomizing()) return;
        this.document.update(doc => ({ ...doc, name }));
    }

    setDocumentMetadata(metadata: Partial<DocumentDefinition>) {
        if (this.isCustomizing()) return;
        this.document.update(doc => ({ ...doc, ...metadata }));
    }

    /** Switch presentation without discarding sections or existing step assignments. */
    /** Continuous sections, sections grouped in tabs, or guided steps; tabs and steps share the same groups. */
    setFormFlow(stepper: boolean, tabbed = false) {
        if (this.isCustomizing()) return;
        this.document.update(doc => {
            const next = withFormFlow(doc, stepper, uid);
            const { is_tabbed, ...rest } = next;
            return stepper && tabbed ? { ...rest, is_tabbed: true } : rest;
        });
        this.selectedFieldId.set(null);
        this.selectedSectionId.set(null);
        this.selectedStepId.set(this.document().steps?.[0]?.id || null);
    }

    setClientScript(script: string) {
        if (this.isCustomizing()) return;
        if (this.useDetachedClientScript()) {
            this.detachedClientScript.set(script);
            return;
        }
        this.document.update(doc => ({ ...doc, client_script: script }));
    }

    setDetachedClientScript(script: string | null | undefined) {
        this.detachedClientScript.set(script ?? null);
    }

    setScriptSourceMode(useDetached: boolean) {
        this.useDetachedClientScript.set(useDetached);
    }

    setRuntimeMetadata(metadata: VfRuntimeMetadata | null | undefined) {
        this.runtimeMetadata.set((metadata ?? {}) as VfRuntimeMetadata);
    }

    setIntro(text: string, color?: DocumentDefinition['intro_color']) {
        if (this.isCustomizing()) return;
        this.document.update(doc => ({
            ...doc,
            intro_text: text,
            intro_color: color || doc.intro_color || 'gray'
        }));
    }

    setModule(module: string) {
        if (this.isCustomizing()) return;
        this.document.update(doc => ({ ...doc, module }));
    }

    updateAction(id: string, patch: any) {
        if (this.isCustomizing()) return;
        this.document.update(doc => {
            const actions = { ...(doc.actions || {}) } as any;
            actions[id] = { ...(actions[id] || {}), ...patch };
            return { ...doc, actions };
        });
    }

    importDocument(json: string) {
        if (this.isCustomizing()) return false;
        try {
            const data = JSON.parse(json);
            // A form has sections (one page) or steps (guided).
            if (!data || typeof data !== 'object' || !(Array.isArray(data.sections) || Array.isArray(data.steps))) return false;
            data.actions ??= { submit: { ...DEFAULT_FORM_ACTIONS.submit! } };
            this.document.set(data);
            this.selectedFieldId.set(null);
            this.selectedSectionId.set(null);
            this.selectedStepId.set(null);
            this.resetAutoFieldnameTracking();
            return true;
        } catch {
            return false;
        }
    }

    // ── Customize mode ───────────────────────────────────────
    /** Loads `base` with other owners' and this owner's customizations composed on top. */
    startCustomizing(base: DocumentDefinition, config: VfCustomizeConfig, customization?: VfFormCustomization | null): DocumentDefinition {
        const { document, conflicts } = composeForOwner(base, config, customization);
        this.customize.set(config);
        this.customizeConflicts.set(conflicts);
        this.fixedFieldnameIds = new Set(allFields(document).filter(field => vfIsOwnedBy(field, config.owner)).map(field => field.id));
        this.resetAutoFieldnameTracking();
        this.document.set(document);
        return document;
    }

    stopCustomizing() {
        this.customize.set(null);
        this.customizeConflicts.set([]);
        this.fixedFieldnameIds.clear();
    }

    /** The owner's customization as it stands in the builder. Custom field ids become their fieldnames. */
    currentCustomization(): VfFormCustomization | null {
        const config = this.customize();
        if (!config) return null;
        return ownerCustomization(this.document(), config);
    }

    /** False for original fields and other owners' fields while customizing. */
    canEditField(fieldId: string | null | undefined): boolean {
        const section = allSections(this.document()).find(candidate => candidate.columns.some(column => column.fields.some(field => field.id === fieldId)));
        if (section?.locked || section?.columns.some(column => column.fields.some(field => field.id === fieldId && field.locked))) return false;
        const config = this.customize();
        if (!config) return true;
        return vfIsOwnedBy(allFields(this.document()).find(field => field.id === fieldId), config.owner);
    }

    /** True for a section the host shipped locked; nothing is added to it, even while customizing. */
    isSectionLocked(sectionId: string | null | undefined): boolean {
        return !!allSections(this.document()).find(section => section.id === sectionId)?.locked;
    }

    canEditSection(sectionId: string | null | undefined): boolean {
        if (allSections(this.document()).find(section => section.id === sectionId)?.locked) return false;
        const config = this.customize();
        if (!config) return true;
        return vfIsOwnedBy(allSections(this.document()).find(section => section.id === sectionId), config.owner);
    }

    /** True for a custom field whose fieldname was already saved by the host; it can no longer change. */
    isFieldnameFixed(fieldId: string | null | undefined): boolean {
        return !!fieldId && this.fixedFieldnameIds.has(fieldId);
    }

    private customMarker(): VfCustomMarker | undefined {
        const config = this.customize();
        if (!config) return undefined;
        return config.label ? { owner: config.owner, label: config.label } : { owner: config.owner };
    }

    // ── Steps ────────────────────────────────────────────────
    addStep() {
        if (this.isCustomizing()) return;
        const step = { id: uid(), title: `Step ${(this.document().steps?.length || 0) + 1}`, sections: [] };
        this.document.update(doc => ({
            ...doc,
            actions: doc.actions ?? { submit: { ...DEFAULT_FORM_ACTIONS.submit! } },
            steps: [...(doc.steps || []), step]
        }));
        this.selectStep(step.id);
    }

    removeStep(stepId: string) {
        if (this.isCustomizing()) return;
        if (this.selectedStepId() === stepId) this.selectedStepId.set(null);
        this.document.update(doc => ({
            ...doc,
            steps: doc.steps?.filter(s => s.id !== stepId)
        }));
    }

    updateStep(stepId: string, patch: any) {
        if (this.isCustomizing()) return;
        this.document.update(doc => ({
            ...doc,
            steps: doc.steps?.map(s => s.id === stepId ? { ...s, ...patch } : s)
        }));
    }

    // ── Sections ──────────────────────────────────────────────
    addSection(stepId?: string) {
        const section: DocumentSection = {
            id: uid(),
            label: `Section`,
            columns: [{ id: uid(), fields: [] }, { id: uid(), fields: [] }]
        };
        const marker = this.customMarker();
        if (marker) section.custom = marker;

        this.document.update(doc => {
            if (doc.is_stepper && stepId) {
                return {
                    ...doc,
                    steps: doc.steps?.map(s => s.id === stepId ? { ...s, sections: [...s.sections, section] } : s)
                };
            }
            return { ...doc, sections: [...doc.sections, section] };
        });
        this.selectSection(section.id);
    }

    removeSection(sectionId: string) {
        if (!this.canEditSection(sectionId)) return;
        if (this.selectedSectionId() === sectionId) this.selectedSectionId.set(null);
        this.document.update(doc => mapSections(doc, sections => sections.filter(section => section.id !== sectionId)));
    }

    updateSectionLabel(sectionId: string, label: string) {
        this.updateSectionProperty(sectionId, 'label', label);
    }

    updateSectionDescription(sectionId: string, description: string) {
        this.updateSectionProperty(sectionId, 'description', description);
    }

    updateSectionDependsOn(sectionId: string, depends_on: string) {
        this.updateSectionProperty(sectionId, 'depends_on', depends_on);
    }

    updateSectionProperty(sectionId: string, prop: keyof DocumentSection, val: any) {
        if (!this.canEditSection(sectionId)) return;
        this.document.update(doc => mapSection(doc, sectionId, section => ({ ...section, [prop]: val })));
    }

    updateSectionColumns(sectionId: string, columns_count: 1 | 2) {
        if (!this.canEditSection(sectionId)) return;
        this.document.update(doc => mapSection(doc, sectionId, section => {
            const columns = section.columns.slice(0, columns_count).map(column => ({ ...column, fields: [...column.fields] }));
            while (columns.length < columns_count) columns.push({ id: uid(), fields: [] });
            return { ...section, columns_count, columns };
        }));
    }

    // ── Columns ───────────────────────────────────────────────
    addColumn(sectionId: string) {
        if (!this.canEditSection(sectionId)) return;
        const column = { id: uid(), fields: [] };
        this.document.update(doc => mapSection(doc, sectionId, section => ({
            ...section,
            columns: [...section.columns, column],
            columns_count: (section.columns?.length ?? 0) + 1
        })));
    }

    removeColumn(sectionId: string, colId: string) {
        if (!this.canEditSection(sectionId)) return;
        this.document.update(doc => mapSection(doc, sectionId, section => {
            if (section.columns.length <= 1 || !section.columns.some(column => column.id === colId)) return section;
            const columns = section.columns.filter(column => column.id !== colId).map(column => ({ ...column, fields: [...column.fields] }));
            return { ...section, columns, columns_count: columns.length };
        }));
    }

    // ── Fields ────────────────────────────────────────────────
    /**
     * Adds a field without dragging, for palette clicks, the keyboard and scripted tools: below the selected
     * field, or else at the end of the shortest column of the last section of the selected step (or of the form). Returns the new
     * field's id, or null when there is no column to add to.
     */
    addFieldAtSelection(fieldtype: FieldType): string | null {
        const doc = this.document();
        const selectedId = this.selectedFieldId();
        for (const section of allSections(doc)) {
            for (const column of section.columns) {
                const index = column.fields.findIndex(field => field.id === selectedId);
                if (index >= 0 && !section.locked) {
                    this.addField(section.id, column.id, fieldtype, index + 1);
                    return this.selectedFieldId();
                }
            }
        }
        const sections = doc.is_stepper
            ? (doc.steps?.find(step => step.id === this.selectedStepId()) ?? doc.steps?.[doc.steps.length - 1])?.sections ?? []
            : doc.sections ?? [];
        const section = [...sections].reverse().find(candidate => !candidate.locked);
        // The shortest column, the leftmost on a tie, so clicked fields fill the form from the left.
        const column = section?.columns.reduce<typeof section.columns[number] | undefined>(
            (shortest, candidate) => !shortest || candidate.fields.length < shortest.fields.length ? candidate : shortest, undefined);
        if (!section || !column) return null;
        this.addField(section.id, column.id, fieldtype, column.fields.length);
        return this.selectedFieldId();
    }

    addField(sectionId: string, colId: string, fieldtype: FieldType, index?: number) {
        const label = defaultFieldLabel(fieldtype);
        const field = newField(uid(), fieldtype, label, this.createUniqueFieldname(label));
        const marker = this.customMarker();
        if (marker) field.custom = marker;

        this.document.update(doc => mapColumn(doc, sectionId, colId, column => {
            const fields = [...column.fields];
            if (index !== undefined) fields.splice(index, 0, field);
            else fields.push(field);
            return { ...column, fields };
        }));
        this.autoFieldnameFieldIds.add(field.id);
        this.selectField(field.id);
        return field;
    }

    removeField(fieldId: string) {
        if (!this.canEditField(fieldId)) return;
        if (this.selectedFieldId() === fieldId) this.selectedFieldId.set(null);
        this.autoFieldnameFieldIds.delete(fieldId);
        this.document.update(doc => mapFieldLists(doc, fields => fields.filter(field => field.id !== fieldId)));
    }

    updateField(fieldId: string, patch: Partial<DocumentField>) {
        if (!this.canEditField(fieldId)) return;
        if (this.isCustomizing()) {
            const { custom, ...rest } = patch;
            patch = rest;
            if (this.isFieldnameFixed(fieldId)) delete patch.fieldname;
        }
        this.document.update(doc => mapField(doc, fieldId, field => ({ ...field, ...patch })));
    }

    shouldAutoSyncFieldname(fieldId: string) {
        return this.autoFieldnameFieldIds.has(fieldId);
    }

    markFieldnameManual(fieldId: string) {
        this.autoFieldnameFieldIds.delete(fieldId);
    }

    createUniqueFieldname(source: string, excludeFieldId?: string) {
        const prefix = this.customize()?.fieldnamePrefix ?? '';
        let base = toFieldname(source);
        if (prefix && base.startsWith(prefix)) base = base.slice(prefix.length);
        return this.getNextAvailableFieldname(`${prefix}${base || 'field'}`, excludeFieldId);
    }

    resetAutoFieldnameTracking() {
        this.autoFieldnameFieldIds.clear();
    }


    // ── Drag-Drop: move field between columns ─────────────────
    moveField(
        fromSectionId: string, fromColId: string, fromIndex: number,
        toSectionId: string, toColId: string, toIndex: number
    ) {
        const moving = allSections(this.document())
            .find(section => section.id === fromSectionId)?.columns
            .find(column => column.id === fromColId)?.fields[fromIndex];
        if (!moving || !this.canEditField(moving.id)) return;
        if (allSections(this.document()).find(section => section.id === toSectionId)?.locked) return;
        this.document.update(doc => {
            const field = allSections(doc).find(section => section.id === fromSectionId)?.columns
                .find(column => column.id === fromColId)?.fields[fromIndex];
            if (!field) return doc;
            const removed = mapColumn(doc, fromSectionId, fromColId, column => ({ ...column, fields: column.fields.filter((_, index) => index !== fromIndex) }));
            return mapColumn(removed, toSectionId, toColId, column => {
                const fields = [...column.fields];
                fields.splice(toIndex, 0, field);
                return { ...column, fields };
            });
        });
    }

    moveSection(fromIndex: number, toIndex: number, stepId?: string) {
        const current = this.document();
        const container = current.is_stepper ? current.steps?.find(step => step.id === stepId)?.sections : current.sections;
        if (!this.canEditSection(container?.[fromIndex]?.id)) return;
        this.document.update(doc => {
            if (doc.is_stepper && stepId && doc.steps) {
                return { ...doc, steps: doc.steps.map(step => step.id === stepId ? { ...step, sections: moveItem(step.sections, fromIndex, toIndex) } : step) };
            }
            return { ...doc, sections: moveItem(doc.sections, fromIndex, toIndex) };
        });
    }

    // Tools
    selectFormSettings() {
        this.selectedFieldId.set(null);
        this.selectedSectionId.set(null);
        this.selectedStepId.set(null);
        this.showFormSettings.set(true);
    }

    selectSection(id: string) {
        this.selectedFieldId.set(null);
        this.showFormSettings.set(false);
        this.selectedSectionId.set(id);
        this.selectParentStep(step => step.sections.some(section => section.id === id));
    }

    selectField(id: string) {
        this.selectedSectionId.set(null);
        this.showFormSettings.set(false);
        this.selectedFieldId.set(id);
        this.selectParentStep(step => step.sections.some(section => section.columns.some(column => column.fields.some(field => field.id === id))));
    }

    /** In a guided form, selects the step holding the selected item. */
    private selectParentStep(holds: (step: DocumentStep) => boolean) {
        const doc = this.document();
        const parent = doc.is_stepper ? doc.steps?.find(holds) : undefined;
        if (parent) this.selectedStepId.set(parent.id);
    }

    selectStep(id: string) {
        this.selectedSectionId.set(null);
        this.selectedFieldId.set(null);
        this.showFormSettings.set(false);
        this.selectedStepId.set(id);
    }

    // ── Table Field Columns ──────────────────────────────────────
    addTableColumn(fieldId: string) {
        if (!this.canEditField(fieldId)) return;
        const colId = uid();
        const col: TableColumnDef = {
            id: colId,
            fieldname: `col_${colId.slice(-5)}`,
            label: 'Column',
            fieldtype: 'Data',
        };
        this.document.update(doc => mapField(doc, fieldId, f => ({ ...f, table_fields: [...(f.table_fields ?? []), col] })));
    }

    removeTableColumn(fieldId: string, colId: string) {
        if (!this.canEditField(fieldId)) return;
        this.document.update(doc => mapField(doc, fieldId, f => ({ ...f, table_fields: (f.table_fields ?? []).filter(tc => tc.id !== colId) })));
    }

    updateTableColumn(fieldId: string, colId: string, patch: Partial<TableColumnDef>) {
        if (!this.canEditField(fieldId)) return;
        this.document.update(doc => mapField(doc, fieldId, f => ({ ...f, table_fields: (f.table_fields ?? []).map(tc => tc.id === colId ? { ...tc, ...patch } : tc) })));
    }

    private getNextAvailableFieldname(base: string, excludeFieldId?: string) {
        const existing = new Set(allFields(this.document()).filter(field => field.id !== excludeFieldId).map(field => field.fieldname));
        return uniqueName(base, existing);
    }
}
