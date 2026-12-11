import { computed, inject, Injectable } from '@angular/core';
import { VfBuilderState } from '../../../services/builder-state.service';
import { DocumentField, FieldType, TableColumnDef } from '../../../models/document.model';
import { VF_CODE_LANGUAGES, toMultiSelectValue } from '../../../utils/field-options';

export const FIELD_TYPES: FieldType[] = ['Data', 'Select', 'MultiSelect', 'Url', 'Link', 'Check', 'Int', 'Text', 'Html', 'Text Editor', 'Code', 'JSONTable', 'ChildTable', 'Date', 'Datetime', 'Time', 'Float', 'Color', 'Password', 'Button', 'Signature', 'Attach'];
export const TABLE_CHILD_TYPES = ['Data', 'Int', 'Float', 'Text', 'Select', 'MultiSelect', 'Url', 'Link', 'Check', 'Date', 'Datetime', 'Time', 'Color', 'Password', 'Text Editor', 'Attach', 'Signature'];
/** Types whose default is plain text, so changing between them keeps the default. */
const PLAIN_TEXT_TYPES = new Set<FieldType>(['Data', 'Text', 'Text Editor', 'Url', 'Password', 'Code']);

export interface DocumentOption {
  value: string;
  label: string;
  module?: string;
  isChild?: boolean;
}

export function isChoiceType(fieldtype: FieldType | undefined): boolean {
  return fieldtype === 'Select' || fieldtype === 'MultiSelect';
}

/** Builder languages, plus a schema's own language so it still shows. */
export function codeLanguages(current?: string): string[] {
  const saved = (current ?? '').trim().toLowerCase();
  return saved && !(VF_CODE_LANGUAGES as readonly string[]).includes(saved) ? [...VF_CODE_LANGUAGES, saved] : [...VF_CODE_LANGUAGES];
}

/** Document choices the host supplied in runtime metadata (`documents`), sorted by label. */
export function readDocumentOptions(value: unknown): DocumentOption[] {
  if (!Array.isArray(value)) return [];
  const options: DocumentOption[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (typeof record['value'] !== 'string' || typeof record['label'] !== 'string') continue;
    const isChild = typeof record['isChild'] === 'boolean' ? record['isChild']
      : typeof record['is_child_table'] === 'boolean' ? record['is_child_table'] : false;
    options.push({
      value: record['value'],
      label: record['label'],
      module: typeof record['module'] === 'string' ? record['module'] : undefined,
      isChild
    });
  }
  return options.sort((left, right) => left.label.localeCompare(right.label));
}

/** Edits to the selected field, shared by the property panels. Provided by `vf-property-editor`. */
@Injectable()
export class VfFieldEdits {
  readonly state = inject(VfBuilderState);
  readonly field = this.state.selectedField;
  readonly documentOptions = computed(() => readDocumentOptions(this.state.runtimeMetadata()['documents']));

  update(prop: keyof DocumentField, value: any) {
    const f = this.field();
    if (!f) return;
    const patches: Partial<DocumentField> = { [prop]: value };

    if (prop === 'fieldtype') {
      if (value !== f.fieldtype) {
        // A default or options made for the old type rarely suit the new one (a Select's "Pending" on a Date
        // breaks every save), so start clean. Text stays text.
        if (!(PLAIN_TEXT_TYPES.has(f.fieldtype) && PLAIN_TEXT_TYPES.has(value))) patches.default = undefined;
        // Select and MultiSelect share their options; a Select's single default becomes a one-item list.
        const choices = isChoiceType(f.fieldtype) && isChoiceType(value);
        if (choices && f.default !== undefined && f.default !== '') {
          patches.default = value === 'MultiSelect' ? toMultiSelectValue(f.default) : toMultiSelectValue(f.default)[0];
        }
        if (f.options !== undefined && !choices) patches.options = undefined;
      }
      if (value === 'JSONTable' || value === 'Table') patches.virtual = true;
      if (value === 'ChildTable') {
        patches.virtual = false;
        patches.table_fields = undefined;
      }
    }
    if (prop === 'label' && this.state.shouldAutoSyncFieldname(f.id)) {
      patches.fieldname = this.state.createUniqueFieldname(value, f.id);
    }
    if (prop === 'fieldname') {
      this.state.markFieldnameManual(f.id);
      patches.fieldname = this.state.createUniqueFieldname(value, f.id);
    }
    this.state.updateField(f.id, patches);
  }

  toggle(prop: keyof DocumentField) {
    const f = this.field();
    if (f) this.state.updateField(f.id, { [prop]: !f[prop] });
  }

  updateLinkConfig(patch: Record<string, any>) {
    const f = this.field();
    if (!f) return;
    this.state.updateField(f.id, {
      link_config: { data_source: '', mapping: { id: 'id', title: 'title' }, ...(f.link_config || {}), ...patch }
    });
  }

  updateLinkConfigMapping(patch: Record<string, any>) {
    const f = this.field();
    if (!f) return;
    this.state.updateField(f.id, {
      link_config: {
        data_source: '',
        ...(f.link_config || {}),
        mapping: { id: 'id', title: 'title', ...((f.link_config?.mapping || {}) as any), ...patch }
      }
    });
  }

  updateLinkFilters(raw: string) {
    try {
      this.updateLinkConfig({ filters: raw.trim() ? JSON.parse(raw) : {} });
    } catch {
      // Ignore invalid JSON while typing; the user can continue editing.
    }
  }

  updateAttachConfig(patch: Record<string, any>) {
    const f = this.field();
    if (f) this.state.updateField(f.id, { attach_config: { ...(f.attach_config || {}), ...patch } });
  }

  updateTableAttachConfig(col: TableColumnDef, patch: Record<string, any>) {
    const f = this.field();
    if (f) this.state.updateTableColumn(f.id, col.id, { attach_config: { ...(col.attach_config || {}), ...patch } });
  }

  /** Field types offered in the type selector; a legacy Table field keeps its own type listed first. */
  fieldTypesForSelection(): string[] {
    return this.field()?.fieldtype === 'Table' ? ['Table', ...FIELD_TYPES] : FIELD_TYPES;
  }

  /** Normal documents for Link, child tables for ChildTable; all documents when the host did not mark them. */
  documentOptionsFor(fieldtype: FieldType): DocumentOption[] {
    const options = this.documentOptions();
    const matching = options.filter(option => fieldtype === 'Link' ? !option.isChild : option.isChild);
    return matching.length > 0 ? matching : options;
  }

  hasDocumentOptions(fieldtype: FieldType) {
    return ['Link', 'ChildTable'].includes(fieldtype) && this.documentOptionsFor(fieldtype).length > 0;
  }

  deleteField() {
    const f = this.field();
    if (f) this.state.removeField(f.id);
  }
}
