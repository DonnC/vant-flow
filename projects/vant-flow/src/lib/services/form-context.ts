import { FormGroup, Validators } from '@angular/forms';
import { WritableSignal, signal, Injectable } from '@angular/core';
import { DEFAULT_FORM_ACTIONS, DocumentField, DocumentSection, DocumentDefinition, FormActionButton, FormActionsConfig, VfButtonActionContext, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfSecretHandler, VfMediaResolver } from '../models/document.model';
import { toSecretFormValue } from '../secret-field';
import { VfCallOptions, VfUtilityService } from './app-utility.service';
import { VfBuilderState } from './builder-state.service';
import { applyRowDefaults, defaultFieldValue, isTableField, toMultiSelectValue } from '../utils/field-options';
import { allFields } from '../utils/document-tree';
import { cached, clearCached } from '../utils/script-cache';

@Injectable()
export class VfFormContext {
    public fieldSignals = new Map<string, WritableSignal<DocumentField>>();
    public sectionSignals = new Map<string, WritableSignal<DocumentSection>>();
    public dynamicIntro = signal<{ message: string; color: string } | null>(null);
    public valueUpdateSignal = signal(0);

    private eventListeners = new Map<string, Function[]>();
    private queries = new Map<string, Function>();
    private document!: DocumentDefinition;
    private formData: any;
    private valueSetHandler: ((fieldname: string, value: any) => void) | null = null;

    public isReadOnly = signal<boolean>(false);
    public customButtons = signal<{ id: string; label: string; action: (frm: VfFormContext, context?: VfButtonActionContext) => boolean | void | Promise<boolean | void>; type?: string; disable_on_readonly?: boolean }[]>([]);
    public actionsConfig = signal<FormActionsConfig | undefined>(undefined);

    // Stepper state
    public currentStepIndex = signal<number>(0);
    public stepSignals = new Map<string, WritableSignal<{ id: string; title: string; description?: string; hidden: boolean }>>();

    public metadata?: any;
    public mediaHandler?: VfMediaHandler;
    public secretHandler?: VfSecretHandler;
    public mediaResolver?: VfMediaResolver;
    public linkDataSource?: VfLinkDataSource;
    public linkRequestObserver?: VfLinkRequestObserver;
    public linkRefreshSignals = new Map<string, WritableSignal<number>>();
    private validationHookDepth = 0;
    private validateHandler?: () => boolean;
    private validateBaseHandler?: () => boolean;
    private validateStepHandler?: () => boolean;

    constructor(
        private appUtility: VfUtilityService,
        private state: VfBuilderState
    ) { }

    /** @internal The renderer rebuilt its values into a new object; write to that one from now on. */
    useFormData(formData: any) {
        this.formData = formData;
    }

    initialize(document: DocumentDefinition, formData: any, metadata?: any) {
        this.document = document;
        this.formData = formData;
        this.metadata = metadata;

        // Initialize signals
        this.fieldSignals.clear();
        this.sectionSignals.clear();
        this.stepSignals.clear();
        this.linkRefreshSignals.clear();
        this.dynamicIntro.set(null);
        this.isReadOnly.set(false);
        this.customButtons.set([]);
        this.actionsConfig.set({
            submit: { ...DEFAULT_FORM_ACTIONS.submit! },
            ...(document.actions || {})
        });
        this.currentStepIndex.set(0);

        this.document.sections?.forEach(section => this.initSection(section));
        this.document.steps?.forEach(step => {
            this.stepSignals.set(step.id, signal({ id: step.id, title: step.title, description: step.description, hidden: false }));
            step.sections.forEach(section => this.initSection(section));
        });
    }

    private initSection(section: DocumentSection) {
        this.sectionSignals.set(section.id, signal({ ...section }));
        for (const field of section.columns.flatMap(column => column.fields)) {
            this.fieldSignals.set(field.fieldname, signal({ ...field }));
            this.linkRefreshSignals.set(field.fieldname, signal(0));
        }
    }

    destroy() {
        this.eventListeners.clear();
        this.queries.clear();
        this.validationHookDepth = 0;
        this.validateHandler = undefined;
        this.validateBaseHandler = undefined;
        this.validateStepHandler = undefined;
    }

    // ── Scripting API ──────────────────────────────────────────

    set_intro(message: string | null, color: string = 'blue') {
        this.dynamicIntro.set(message ? { message, color } : null);
    }

    msgprint(message: string, indicator: any = 'info') {
        this.appUtility.show_alert(message, indicator);
    }

    confirm(message: string, on_confirm?: () => void, on_cancel?: () => void) {
        this.appUtility.confirm(message, on_confirm, on_cancel);
    }

    throw(message: string) {
        this.appUtility.show_alert(message, 'error');
        throw new Error(message);
    }

    print() {
        this.trigger('print');
    }

    /**
     * Script dialogs collect one-off input, so their Password fields stay plain strings for the script to use.
     * The renderer passes a secret handler only when the dialog edits stored record data (table rows).
     */
    prompt(fields: DocumentField[], callback?: (values: any) => void, title?: string, read_only: boolean = false, secretHandler?: VfSecretHandler) {
        return this.appUtility.prompt(
            fields,
            title,
            read_only,
            this,
            this.mediaHandler,
            this.mediaResolver,
            this.linkDataSource,
            this.linkRequestObserver,
            this.metadata,
            secretHandler
        ).then((values: any) => {
            if (values && callback) callback(values);
            return values ?? null;
        });
    }

    set_df_property(fieldname: string | string[], prop: keyof DocumentField | 'reqd', val: any, child_fieldname?: string) {
        const key = prop === 'reqd' ? 'mandatory' : prop;
        for (const name of Array.isArray(fieldname) ? fieldname : [fieldname]) {
            this.knownField(name)?.update(current => {
                if (!child_fieldname) return { ...current, [key]: val };
                // Target a column within a table
                if (!isTableField(current.fieldtype) || !current.table_fields) return current;
                return { ...current, table_fields: current.table_fields.map(col => col.fieldname === child_fieldname ? { ...col, [key]: val } : col) };
            });
        }
    }

    /** The field's runtime signal, or a console warning naming an unknown field. */
    private knownField(fieldname: string): WritableSignal<DocumentField> | undefined {
        const field = this.fieldSignals.get(fieldname);
        if (!field) console.warn(`[frm] Unknown field: ${fieldname}`);
        return field;
    }

    set_section_property(sectionId: string, prop: keyof DocumentSection, val: any) {
        const s = this.sectionSignals.get(sectionId);
        if (!s) {
            console.warn(`[frm] Unknown section: ${sectionId}`);
            return;
        }
        s.update(current => ({ ...current, [prop]: val }));
    }

    set_validation_handlers(validate: () => boolean, baseValidate?: () => boolean, validateStep?: () => boolean) {
        this.validateHandler = validate;
        this.validateBaseHandler = baseValidate;
        this.validateStepHandler = validateStep;
    }

    begin_validation_hook() {
        this.validationHookDepth += 1;
    }

    end_validation_hook() {
        this.validationHookDepth = Math.max(0, this.validationHookDepth - 1);
    }

    validate() {
        if (!this.validateHandler) {
            console.warn('[frm] Validation handler is not available yet.');
            return false;
        }
        return this.validationHookDepth > 0 && this.validateBaseHandler ? this.validateBaseHandler() : this.validateHandler();
    }

    validate_step() {
        if (!this.validateStepHandler) {
            console.warn('[frm] Step validation handler is not available yet.');
            return false;
        }

        return this.validateStepHandler();
    }

    set_readonly(readOnly: boolean) {
        this.isReadOnly.set(readOnly);
    }

    set_filter(fieldname: string, filters: Record<string, any>) {
        const field = this.knownField(fieldname);
        if (!field) return;
        field.update(current => ({
            ...current,
            link_config: {
                ...(current.link_config || { data_source: '', mapping: { id: 'id', title: 'title' } }),
                filters: { ...(filters || {}) }
            }
        }));
        this.refresh_link(fieldname);
    }

    refresh_link(fieldname: string) {
        const tick = this.linkRefreshSignals.get(fieldname);
        if (!tick) {
            console.warn(`[frm] Unknown Url lookup field: ${fieldname}`);
            return;
        }
        tick.update(n => n + 1);
    }

    // ── Stepper methods ──────────────────────────────────────────

    is_new() {
        const metadataName = this.metadata?.document_name;
        const metadataId = this.metadata?.document_id;
        return !metadataId && (!metadataName || metadataName === 'new');
    }

    next_step() {
        const steps = this.document.is_stepper ? this.document.steps : undefined;
        const from = this.currentStepIndex();
        if (!steps || from >= steps.length - 1) return;
        if (this.trigger('before_step_change', { from, to: from + 1 }) === false) return;
        const to = this.visibleStepFrom(from + 1, 1);
        if (to >= 0) this.enterStep(from, to);
    }

    prev_step() {
        const steps = this.document.is_stepper ? this.document.steps : undefined;
        const from = this.currentStepIndex();
        if (!steps || from <= 0) return;
        const to = this.visibleStepFrom(from - 1, -1);
        if (to >= 0) this.enterStep(from, to);
    }

    go_to_step(indexOrId: number | string) {
        const steps = this.document.is_stepper ? this.document.steps : undefined;
        if (!steps) return;
        const from = this.currentStepIndex();
        const to = typeof indexOrId === 'number' ? indexOrId : steps.findIndex(step => step.id === indexOrId);
        if (to < 0 || to >= steps.length || to === from) return;
        if (this.getStepSignal(steps[to].id, 'hidden')()) {
            console.warn(`[frm] cannot jump to hidden step: ${indexOrId}`);
            return;
        }
        if (this.trigger('before_step_change', { from, to }) === false) return;
        this.enterStep(from, to);
    }

    /** The first step at or after `index` (or at or before, going back) that is not hidden; -1 when none. */
    private visibleStepFrom(index: number, direction: 1 | -1): number {
        const steps = this.document.steps ?? [];
        for (let at = index; at >= 0 && at < steps.length; at += direction) {
            if (!this.getStepSignal(steps[at].id, 'hidden')()) return at;
        }
        return -1;
    }

    private enterStep(from: number, to: number) {
        this.currentStepIndex.set(to);
        this.trigger('after_step_change', { from, to });
        this.appUtility.scrollToTop();
    }

    set_step_hidden(stepId: string, hidden: boolean) {
        const s = this.stepSignals.get(stepId);
        if (!s) { console.warn(`[frm] Unknown step: ${stepId}`); return; }
        s.update(current => ({ ...current, hidden }));
    }

    getStepSignal(stepId: string, prop: 'hidden' | 'title' | 'description') {
        const s = this.stepSignals.get(stepId);
        return () => s ? (s() as any)[prop] : undefined;
    }

    add_custom_button(
        label: string,
        action: (frm: VfFormContext, context?: VfButtonActionContext) => boolean | void | Promise<boolean | void>,
        type: string = 'secondary',
        disable_on_readonly: boolean = true
    ) {
        const id = label.toLowerCase().replace(/\s+/g, '_');
        const button = { id, label, action, type, disable_on_readonly };
        this.customButtons.update(buttons => buttons.some(b => b.id === id) ? buttons.map(b => b.id === id ? button : b) : [...buttons, button]);
    }

    clear_custom_buttons() {
        this.customButtons.set([]);
    }

    reset() {
        for (const field of allFields(this.document)) {
            this.formData[field.fieldname] = defaultFieldValue(field);
            if (field.fieldtype !== 'Button') this.trigger(field.fieldname, this.formData[field.fieldname]);
        }
        this.dynamicIntro.set(null);
        this.customButtons.set([]);
        this.isReadOnly.set(false);
        this.valueUpdateSignal.update(n => n + 1);
        this.trigger('refresh');
    }

    /** Adds a row; columns the row leaves unset take their defaults, with Today and Now filled in. */
    add_row(fieldname: string, row: any = {}) {
        const table = this.formData[fieldname] ??= [];
        const columns = this.getFieldSignal(fieldname, 'table_fields')() || allFields(this.document).find(f => f.fieldname === fieldname)?.table_fields;
        applyRowDefaults(row, columns || []);
        row.idx = table.length;
        table.push(row);
        const index = table.length - 1;
        this.trigger(`${fieldname}_add`, { row, index });
        this.trigger(fieldname, this.formData[fieldname]);
        this.valueUpdateSignal.update(n => n + 1);
    }

    remove_row(fieldname: string, index: number) {
        if (!this.formData[fieldname]) return;
        const row = this.formData[fieldname][index];
        this.formData[fieldname].splice(index, 1);
        this.trigger(`${fieldname}_remove`, { row, index });
        this.trigger(fieldname, this.formData[fieldname]);
        this.valueUpdateSignal.update(n => n + 1);
    }

    call(opts: VfCallOptions & { callback?: (r: any) => void }) {
        return this.appUtility.call(opts).then(r => {
            if (opts.callback) opts.callback(r);
            return r;
        });
    }

    /** Keeps an answer for a while: `frm.cache('rates', () => frm.call({ method: 'rates' }), { minutes: 10 })`. */
    readonly cache = cached;
    readonly clear_cache = clearCached;

    freeze(message?: string) {
        this.appUtility.freeze(message);
    }

    unfreeze() {
        this.appUtility.unfreeze();
    }

    set_button_action(id: string, action: (frm: VfFormContext, context?: VfButtonActionContext) => boolean | void | Promise<boolean | void>) {
        this.patchButtons([id], { runtimeAction: action });
    }

    set_button_label(id: string, label: string) {
        this.patchButtons([id], { label });
    }

    set_button_property(id: string | string[], prop: 'label' | 'visible' | 'type' | 'disable_on_readonly', value: any) {
        this.patchButtons(Array.isArray(id) ? id : [id], { [prop]: value });
    }

    private patchButtons(ids: string[], patch: Partial<FormActionButton>) {
        const config: FormActionsConfig = { submit: { ...DEFAULT_FORM_ACTIONS.submit! }, ...(this.actionsConfig() || {}) };
        for (const id of ids) {
            const key = id.toLowerCase() as keyof FormActionsConfig;
            config[key] = { ...(config[key] || { label: id, visible: true }), ...patch };
        }
        this.actionsConfig.set({ ...config });
    }

    get_value(fieldname: string): any {
        return this.formData[fieldname];
    }

    has_field(
        fieldname: string,
        child_fieldname?: string
    ): boolean;
    has_field(
        fields: Array<string | { field: string; child?: string }>,
        options?: { mode?: 'all' | 'any' }
    ): boolean;
    has_field(
        fieldnameOrFields: string | Array<string | { field: string; child?: string }>,
        childOrOptions?: string | { mode?: 'all' | 'any' }
    ): boolean {
        if (!Array.isArray(fieldnameOrFields)) {
            return this.hasSingleField(fieldnameOrFields, typeof childOrOptions === 'string' ? childOrOptions : undefined);
        }
        const checks = fieldnameOrFields.map(entry => typeof entry === 'string' ? this.hasSingleField(entry) : this.hasSingleField(entry.field, entry.child));
        const mode = childOrOptions && typeof childOrOptions === 'object' ? childOrOptions.mode ?? 'all' : 'all';
        return mode === 'any' ? checks.some(Boolean) : checks.every(Boolean);
    }

    private hasSingleField(fieldname: string, child_fieldname?: string): boolean {
        const field = this.fieldSignals.get(fieldname)?.();
        if (!field) return false;
        if (!child_fieldname) return true;
        return isTableField(field.fieldtype) && !!field.table_fields?.some(column => column.fieldname === child_fieldname);
    }

    set_value(fieldnameOrObj: string | Record<string, any>, value?: any) {
        const entries: Array<[string, any]> = typeof fieldnameOrObj === 'object' && fieldnameOrObj !== null
            ? Object.entries(fieldnameOrObj)
            : typeof fieldnameOrObj === 'string' ? [[fieldnameOrObj, value]] : [];
        entries.forEach(([fieldname, val]) => {
            val = this.normalizeValue(fieldname, this.guardSecretValue(fieldname, val));
            this.formData[fieldname] = val;
            this.triggerChange(fieldname, val);
            this.valueSetHandler?.(fieldname, val);
        });
        this.valueUpdateSignal.update(n => n + 1);
    }

    /** @internal The renderer tells the host about values set from code, as it does for typed ones. */
    onValueSet(handler: ((fieldname: string, value: any) => void) | null) {
        this.valueSetHandler = handler;
    }

    /** Values set from code are stored the way the form stores typed ones: 1/0 for Check, lists for MultiSelect, numbered table rows. */
    private normalizeValue(fieldname: string, value: any) {
        const fieldtype = this.fieldSignals.get(fieldname)?.()?.fieldtype;
        if (fieldtype === 'Check') return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
        if (fieldtype === 'MultiSelect') return toMultiSelectValue(value);
        if (isTableField(fieldtype) && Array.isArray(value)) {
            return value.map((row, idx) => ({ ...(row ?? {}), idx }));
        }
        return value;
    }

    /** Scripts cannot put a plain value into a Password field once the host owns secret storage. */
    private guardSecretValue(fieldname: string, value: any) {
        if (!this.secretHandler || this.fieldSignals.get(fieldname)?.()?.fieldtype !== 'Password') return value;
        return toSecretFormValue(value);
    }

    // ── Internal Helpers for Renderer ──────────────────────────

    getFieldSignal(fieldname: string, prop: keyof DocumentField) {
        const s = this.fieldSignals.get(fieldname);
        return () => s ? (s() as any)[prop] : undefined;
    }

    getLinkRefreshSignal(fieldname: string) {
        const s = this.linkRefreshSignals.get(fieldname);
        return () => s ? s() : 0;
    }

    getSectionSignal(sectionId: string, prop: keyof DocumentSection) {
        const s = this.sectionSignals.get(sectionId);
        return () => s ? (s() as any)[prop] : undefined;
    }

    on(event: string, callback: Function) {
        if (!this.eventListeners.has(event)) this.eventListeners.set(event, []);
        this.eventListeners.get(event)!.push(callback);
    }

    triggerChange(fieldname: string, value: any) {
        this.trigger(fieldname, value);
        this.valueUpdateSignal.update(n => n + 1);
    }

    public trigger(event: string, data?: any): boolean {
        let result = true;
        (this.eventListeners.get(event) ?? []).forEach(cb => {
            try {
                const r = cb(data, this);
                if (r === false) result = false;
            } catch (e) { console.error(`[frm.trigger] Error in handler for '${event}'`, e); }
        });
        return result;
    }

    execute(script: string, event: string, value?: any): any {
        if (!script) return;

        try {
            const fn = new Function('frm', script);
            const result = fn(this);
            if (result === false) return false;
        } catch (e) {
            console.error(`[FormContext] Error in client script (${event}):`, e);
            if (e instanceof Error && e.message === 'Script Execution Stopped') return false;
        }

        return true;
    }
}
