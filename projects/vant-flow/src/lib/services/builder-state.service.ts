import { Injectable, signal, computed, WritableSignal } from '@angular/core';
import { DEFAULT_FORM_ACTIONS, DocumentDefinition, DocumentField, DocumentSection, DocumentColumn, FieldType, TableColumnDef, VfCustomMarker, VfRuntimeMetadata } from '../models/document.model';
import { composeForm, extractCustomization, VfCustomizationConflict, VfCustomizeConfig, VfFormCustomization, vfIsOwnedBy } from '../utils/form-customization';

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

    // Computed: find the selected field across all sections
    readonly selectedField = computed(() => {
        const id = this.selectedFieldId();
        if (!id) return null;

        const doc = this.document();
        const sections = doc.is_stepper ? (doc.steps?.flatMap(s => s.sections) || []) : doc.sections;

        for (const section of sections) {
            for (const col of section.columns) {
                const f = col.fields.find((f: DocumentField) => f.id === id);
                if (f) return f;
            }
        }
        return null;
    });

    readonly selectedSection = computed(() => {
        const id = this.selectedSectionId();
        if (!id) return null;
        const doc = this.document();
        const sections = doc.is_stepper ? (doc.steps?.flatMap(s => s.sections) || []) : doc.sections;
        return sections.find((s: DocumentSection) => s.id === id) || null;
    });

    readonly selectedStepId: WritableSignal<string | null> = signal(null);
    readonly selectedStep = computed(() => {
        const id = this.selectedStepId();
        if (!id) return null;
        return this.document().steps?.find(s => s.id === id) || null;
    });

    readonly dataGroupSuggestions = computed(() => {
        const groups = new Set<string>();
        const doc = this.document();
        const sections = doc.is_stepper ? (doc.steps?.flatMap(s => s.sections) || []) : doc.sections;

        sections.forEach(s => {
            s.columns.forEach(c => {
                c.fields.forEach(f => {
                    if (f.data_group) groups.add(f.data_group);
                });
            });
        });
        return Array.from(groups).sort();
    });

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
    setFormFlow(stepper: boolean) {
        if (this.isCustomizing()) return;
        this.document.update(doc => {
            if (!!doc.is_stepper === stepper) return doc;
            if (!stepper) return { ...doc, is_stepper: false, sections: doc.steps?.flatMap(step => step.sections) || doc.sections };
            const sections = new Map(doc.sections.map(section => [section.id, section]));
            const steps = (doc.steps || []).map(step => ({ ...step, sections: step.sections.flatMap(section => {
                const current = sections.get(section.id);
                sections.delete(section.id);
                return current ? [current] : [];
            }) }));
            if (!steps.length) steps.push({ id: uid(), title: 'Details', sections: [] });
            steps[0].sections.push(...sections.values());
            return { ...doc, is_stepper: true, steps };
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

    setIntro(text: string, color?: 'blue' | 'orange' | 'red' | 'gray') {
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
            // Basic validation: must have sections (flat) OR steps (stepper)
            if (data && typeof data === 'object' && (Array.isArray(data.sections) || Array.isArray(data.steps))) {
                // Ensure actions exist
                if (!data.actions) {
                    data.actions = { submit: { ...DEFAULT_FORM_ACTIONS.submit! } };
                }
                this.document.set(data);
                this.selectedFieldId.set(null);
                this.selectedSectionId.set(null);
                this.selectedStepId.set(null);
                this.resetAutoFieldnameTracking();
                return true;
            }
        } catch (e) {
            console.error('[import] Invalid JSON', e);
        }
        return false;
    }

    // ── Customize mode ───────────────────────────────────────
    /** Loads `base` with other owners' and this owner's customizations composed on top. */
    startCustomizing(base: DocumentDefinition, config: VfCustomizeConfig, customization?: VfFormCustomization | null): DocumentDefinition {
        const own: VfFormCustomization = {
            ...(customization ?? { fields: [] }),
            owner: config.owner,
            label: config.label ?? customization?.label
        };
        const all = config.customizations ?? [];
        const ordered = all.some(entry => entry.owner === config.owner)
            ? all.map(entry => (entry.owner === config.owner ? own : entry))
            : [...all, own];
        const { document, conflicts } = composeForm(base, ordered, { baseRevision: config.baseRevision });
        this.customize.set(config);
        this.customizeConflicts.set(conflicts);
        this.fixedFieldnameIds = new Set(this.allFields(document).filter(field => vfIsOwnedBy(field, config.owner)).map(field => field.id));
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
        const document = JSON.parse(JSON.stringify(this.document())) as DocumentDefinition;
        const sectionIds = new Set<string>();
        for (const section of this.allSections(document)) {
            if (vfIsOwnedBy(section, config.owner) && /^id_\d+_/.test(section.id)) {
                section.id = this.uniqueId(`${config.fieldnamePrefix ?? ''}section_${this.sanitizeFieldname(section.label ?? '') || 'new'}`, sectionIds);
                section.columns = section.columns.map((column, index) => ({ ...column, id: `${section.id}_column_${index + 1}` }));
            }
            sectionIds.add(section.id);
            for (const column of section.columns) {
                for (const field of column.fields) {
                    if (vfIsOwnedBy(field, config.owner)) field.id = field.fieldname;
                }
            }
        }
        const owners = (config.customizations ?? []).map(entry => entry.owner);
        const position = owners.indexOf(config.owner);
        const appliedBefore = position < 0 ? owners : owners.slice(0, position);
        return extractCustomization(document, config.owner, { label: config.label, baseRevision: config.baseRevision, appliedBefore });
    }

    /** False for original fields and other owners' fields while customizing. */
    canEditField(fieldId: string | null | undefined): boolean {
        const config = this.customize();
        if (!config) return true;
        return vfIsOwnedBy(this.allFields(this.document()).find(field => field.id === fieldId), config.owner);
    }

    canEditSection(sectionId: string | null | undefined): boolean {
        const config = this.customize();
        if (!config) return true;
        return vfIsOwnedBy(this.allSections(this.document()).find(section => section.id === sectionId), config.owner);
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

    private allSections(doc: DocumentDefinition): DocumentSection[] {
        return doc.is_stepper ? (doc.steps?.flatMap(step => step.sections) ?? []) : (doc.sections ?? []);
    }

    private allFields(doc: DocumentDefinition): DocumentField[] {
        return this.allSections(doc).flatMap(section => section.columns.flatMap(column => column.fields));
    }

    private uniqueId(base: string, taken: Set<string>): string {
        let id = base;
        for (let suffix = 2; taken.has(id); suffix++) id = `${base}_${suffix}`;
        return id;
    }

    // ── Steps ────────────────────────────────────────────────
    addStep() {
        if (this.isCustomizing()) return;
        // Ensure actions exist in document before adding step
        if (!this.document().actions) {
            this.document.update(doc => ({
                ...doc,
                actions: { submit: { ...DEFAULT_FORM_ACTIONS.submit! } }
            }));
        }

        const step = {
            id: uid(),
            title: `Step ${(this.document().steps?.length || 0) + 1}`,
            sections: []
        };
        this.document.update(doc => ({
            ...doc,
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
        this.document.update(doc => {
            if (doc.is_stepper && doc.steps) {
                return {
                    ...doc,
                    steps: doc.steps.map(s => ({
                        ...s,
                        sections: s.sections.filter(sec => sec.id !== sectionId)
                    }))
                };
            }
            return {
                ...doc,
                sections: doc.sections.filter((s: DocumentSection) => s.id !== sectionId)
            };
        });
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
        this.document.update(doc => {
            if (doc.is_stepper && doc.steps) {
                return {
                    ...doc,
                    steps: doc.steps.map(s => ({
                        ...s,
                        sections: s.sections.map(sec => sec.id === sectionId ? { ...sec, [prop]: val } : sec)
                    }))
                };
            }
            return {
                ...doc,
                sections: doc.sections.map((s: DocumentSection) => s.id === sectionId ? { ...s, [prop]: val } : s)
            };
        });
    }

    updateSectionColumns(sectionId: string, columns_count: 1 | 2) {
        if (!this.canEditSection(sectionId)) return;
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(section => {
                if (section.id !== sectionId) return section;

                const columns = [...section.columns];
                if (columns.length < columns_count) {
                    while (columns.length < columns_count) {
                        columns.push({ id: uid(), fields: [] });
                    }
                } else if (columns.length > columns_count) {
                    return {
                        ...section,
                        columns_count,
                        columns: columns.slice(0, columns_count).map(column => ({ ...column, fields: [...column.fields] }))
                    };
                }

                return {
                    ...section,
                    columns_count,
                    columns
                };
            });

            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    // ── Columns ───────────────────────────────────────────────
    addColumn(sectionId: string) {
        if (!this.canEditSection(sectionId)) return;
        const column = { id: uid(), fields: [] };
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => s.id === sectionId ? {
                ...s,
                columns: [...s.columns, column],
                columns_count: (s.columns?.length ?? 0) + 1
            } : s);
            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    removeColumn(sectionId: string, colId: string) {
        if (!this.canEditSection(sectionId)) return;
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(section => {
                if (section.id !== sectionId || section.columns.length <= 1) {
                    return section;
                }

                const removedIndex = section.columns.findIndex(column => column.id === colId);
                if (removedIndex === -1) {
                    return section;
                }

                const remainingColumns = section.columns
                    .filter(column => column.id !== colId)
                    .map(column => ({ ...column, fields: [...column.fields] }));

                return {
                    ...section,
                    columns: remainingColumns,
                    columns_count: remainingColumns.length
                };
            });
            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    // ── Fields ────────────────────────────────────────────────
    /**
     * Adds a field without dragging, for palette clicks, the keyboard and scripted tools: below the selected
     * field, or else at the end of the last column of the selected step (or of the form). Returns the new
     * field's id, or null when there is no column to add to.
     */
    addFieldAtSelection(fieldtype: FieldType): string | null {
        const doc = this.document();
        const selectedId = this.selectedFieldId();
        for (const section of this.allSections(doc)) {
            for (const column of section.columns) {
                const index = column.fields.findIndex(field => field.id === selectedId);
                if (index >= 0) {
                    this.addField(section.id, column.id, fieldtype, index + 1);
                    return this.selectedFieldId();
                }
            }
        }
        const sections = doc.is_stepper
            ? (doc.steps?.find(step => step.id === this.selectedStepId()) ?? doc.steps?.[doc.steps.length - 1])?.sections ?? []
            : doc.sections ?? [];
        const section = sections[sections.length - 1];
        const column = section?.columns[section.columns.length - 1];
        if (!section || !column) return null;
        this.addField(section.id, column.id, fieldtype, column.fields.length);
        return this.selectedFieldId();
    }

    addField(sectionId: string, colId: string, fieldtype: FieldType, index?: number) {
        const defaultLabels: Partial<Record<FieldType, string>> = {
            Check: 'Checkbox Field',
            Url: 'Lookup Field',
            Link: 'Linked Document',
            Button: 'Click Me',
            Html: 'HTML Block',
            'Text Editor': 'Details',
            Table: 'Items',
            JSONTable: 'JSON Rows',
            ChildTable: 'Child Rows',
        };
        const label = defaultLabels[fieldtype] ?? `${fieldtype} Field`;
        const fieldname = this.createUniqueFieldname(label);

        const field: DocumentField = {
            id: uid(),
            fieldname,
            fieldtype,
            label,
            hidden: false,
            read_only: false,
            mandatory: false,
            indexed: false,
            in_list_view: false,
            virtual: fieldtype === 'JSONTable' || fieldtype === 'Table' || fieldtype === 'Html',
            unique: false
        };
        const marker = this.customMarker();
        if (marker) field.custom = marker;

        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => {
                if (s.id !== sectionId) return s;
                return {
                    ...s,
                    columns: s.columns.map(c => {
                        if (c.id !== colId) return c;
                        const fields = [...c.fields];
                        if (index !== undefined) fields.splice(index, 0, field);
                        else fields.push(field);
                        return { ...c, fields };
                    })
                };
            });

            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
        this.autoFieldnameFieldIds.add(field.id);
        this.selectField(field.id);
        return field;
    }

    removeField(fieldId: string) {
        if (!this.canEditField(fieldId)) return;
        if (this.selectedFieldId() === fieldId) this.selectedFieldId.set(null);
        this.autoFieldnameFieldIds.delete(fieldId);
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => ({
                ...s,
                columns: s.columns.map(c => ({
                    ...c,
                    fields: c.fields.filter(f => f.id !== fieldId)
                }))
            }));

            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    updateField(fieldId: string, patch: Partial<DocumentField>) {
        if (!this.canEditField(fieldId)) return;
        if (this.isCustomizing()) {
            const { custom, ...rest } = patch;
            patch = rest;
            if (this.isFieldnameFixed(fieldId)) delete patch.fieldname;
        }
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => ({
                ...s,
                columns: s.columns.map(c => ({
                    ...c,
                    fields: c.fields.map(f => f.id === fieldId ? { ...f, ...patch } : f)
                }))
            }));

            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    shouldAutoSyncFieldname(fieldId: string) {
        return this.autoFieldnameFieldIds.has(fieldId);
    }

    markFieldnameManual(fieldId: string) {
        this.autoFieldnameFieldIds.delete(fieldId);
    }

    createUniqueFieldname(source: string, excludeFieldId?: string) {
        const prefix = this.customize()?.fieldnamePrefix ?? '';
        let base = this.sanitizeFieldname(source);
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
        if (this.isCustomizing()) {
            const moving = this.allSections(this.document())
                .find(section => section.id === fromSectionId)?.columns
                .find(column => column.id === fromColId)?.fields[fromIndex];
            if (!moving || !this.canEditField(moving.id)) return;
        }
        let field!: DocumentField;
        this.document.update(doc => {
            const updateSects = (sects: DocumentSection[]) => sects.map((s: DocumentSection) => ({
                ...s,
                columns: s.columns.map((c: DocumentColumn) => {
                    if (s.id === fromSectionId && c.id === fromColId) {
                        const fields = [...c.fields];
                        [field] = fields.splice(fromIndex, 1);
                        return { ...c, fields };
                    }
                    return c;
                })
            }));

            let nextDoc = { ...doc };
            if (doc.is_stepper && doc.steps) {
                nextDoc.steps = doc.steps.map(st => ({ ...st, sections: updateSects(st.sections) }));
            } else {
                nextDoc.sections = updateSects(doc.sections);
            }

            if (!field) return doc;

            const injectSects = (sects: DocumentSection[]) => sects.map((s: DocumentSection) => ({
                ...s,
                columns: s.columns.map((c: DocumentColumn) => {
                    if (s.id === toSectionId && c.id === toColId) {
                        const fields = [...c.fields];
                        fields.splice(toIndex, 0, field);
                        return { ...c, fields };
                    }
                    return c;
                })
            }));

            if (nextDoc.is_stepper && nextDoc.steps) {
                nextDoc.steps = nextDoc.steps.map(st => ({ ...st, sections: injectSects(st.sections) }));
            } else {
                nextDoc.sections = injectSects(nextDoc.sections);
            }

            return nextDoc;
        });
    }

    moveSection(fromIndex: number, toIndex: number, stepId?: string) {
        if (this.isCustomizing()) {
            const doc = this.document();
            const container = doc.is_stepper ? doc.steps?.find(step => step.id === stepId)?.sections : doc.sections;
            if (!this.canEditSection(container?.[fromIndex]?.id)) return;
        }
        this.document.update(doc => {
            if (doc.is_stepper && stepId && doc.steps) {
                return {
                    ...doc,
                    steps: doc.steps.map(s => {
                        if (s.id !== stepId) return s;
                        const sections = [...s.sections];
                        const [moved] = sections.splice(fromIndex, 1);
                        sections.splice(toIndex, 0, moved);
                        return { ...s, sections };
                    })
                };
            }
            const sections = [...doc.sections];
            const [moved] = sections.splice(fromIndex, 1);
            sections.splice(toIndex, 0, moved);
            return { ...doc, sections };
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

        // Auto-select parent step in stepper mode
        const doc = this.document();
        if (doc.is_stepper && doc.steps) {
            const parentStep = doc.steps.find(s => s.sections.some(sec => sec.id === id));
            if (parentStep) this.selectedStepId.set(parentStep.id);
        }
    }

    selectField(id: string) {
        this.selectedSectionId.set(null);
        this.showFormSettings.set(false);
        this.selectedFieldId.set(id);

        // Auto-select parent step in stepper mode
        const doc = this.document();
        if (doc.is_stepper && doc.steps) {
            const parentStep = doc.steps.find(s =>
                s.sections.some(sec =>
                    sec.columns.some(col =>
                        col.fields.some(f => f.id === id)
                    )
                )
            );
            if (parentStep) this.selectedStepId.set(parentStep.id);
        }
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
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => ({
                ...s,
                columns: s.columns.map(c => ({
                    ...c,
                    fields: c.fields.map(f => f.id === fieldId ? { ...f, table_fields: [...(f.table_fields ?? []), col] } : f)
                }))
            }));
            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    removeTableColumn(fieldId: string, colId: string) {
        if (!this.canEditField(fieldId)) return;
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => ({
                ...s,
                columns: s.columns.map(c => ({
                    ...c,
                    fields: c.fields.map(f => f.id === fieldId ? { ...f, table_fields: (f.table_fields ?? []).filter(tc => tc.id !== colId) } : f)
                }))
            }));
            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    updateTableColumn(fieldId: string, colId: string, patch: Partial<TableColumnDef>) {
        if (!this.canEditField(fieldId)) return;
        this.document.update(doc => {
            const updateSections = (sects: DocumentSection[]) => sects.map(s => ({
                ...s,
                columns: s.columns.map(c => ({
                    ...c,
                    fields: c.fields.map(f => f.id === fieldId ? { ...f, table_fields: (f.table_fields ?? []).map(tc => tc.id === colId ? { ...tc, ...patch } : tc) } : f)
                }))
            }));
            if (doc.is_stepper && doc.steps) {
                return { ...doc, steps: doc.steps.map(st => ({ ...st, sections: updateSections(st.sections) })) };
            }
            return { ...doc, sections: updateSections(doc.sections) };
        });
    }

    private sanitizeFieldname(value: string) {
        return String(value ?? '')
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    private getNextAvailableFieldname(base: string, excludeFieldId?: string) {
        const existing = new Set<string>();
        const doc = this.document();
        const sections = doc.is_stepper ? (doc.steps?.flatMap(s => s.sections) || []) : doc.sections;

        sections.forEach(section => {
            section.columns.forEach(column => {
                column.fields.forEach(field => {
                    if (field.id !== excludeFieldId) {
                        existing.add(field.fieldname);
                    }
                });
            });
        });

        if (!existing.has(base)) {
            return base;
        }

        let suffix = 2;
        while (existing.has(`${base}_${suffix}`)) {
            suffix++;
        }

        return `${base}_${suffix}`;
    }
}
