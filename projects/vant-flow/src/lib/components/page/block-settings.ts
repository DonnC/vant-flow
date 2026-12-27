import { DocumentDefinition, DocumentField } from '../../models/document.model';
import { VfBlockWidth, VfPageBlock, VfPageBlockType, VfPageDefinition } from '../../models/page.model';
import { VF_PAGE_FRM_MEMBERS, VfScriptEditorSupportOptions } from '../../utils/script-editor-support';

/** Settings kept on the block itself; every other field of the form goes into its `settings`. */
const ON_BLOCK = ['label', 'description', 'width', 'options', 'depends_on'] as const;

const field = (fieldname: string, fieldtype: DocumentField['fieldtype'], label: string, extra: Partial<DocumentField> = {}): DocumentField =>
  ({ id: fieldname, fieldname, fieldtype, label, ...extra });

const form = (name: string, fields: DocumentField[]): DocumentDefinition =>
  ({ name, sections: [{ id: 'settings', columns: [{ id: 'fields', fields }] }] });

/** The widths a block can have, drawn in the settings as the part of the row it takes. */
export const BLOCK_WIDTHS: ReadonlyArray<{ value: VfBlockWidth; label: string; share: number }> = [
  { value: 'quarter', label: 'Quarter', share: 25 }, { value: 'third', label: 'Third', share: 33.33 },
  { value: 'half', label: 'Half', share: 50 }, { value: 'two_thirds', label: 'Two thirds', share: 66.67 },
  { value: 'three_quarters', label: 'Three quarters', share: 75 }, { value: 'full', label: 'Full', share: 100 }
];

/** The settings of a block as a form, without its width, which is picked from pictures. `depends_on` runs as code, so it needs the same trust as a script. */
export function blockSettingsForm(type: VfPageBlockType, allowCode: boolean): DocumentDefinition {
  return form(type.label ?? type.type, [
    ...(type.untitled ? [] : [field('label', 'Data', 'Label')]),
    ...(type.settings ?? []),
    ...(type.untitled ? [] : [field('description', 'Data', 'Help text')]),
    ...(allowCode ? [field('depends_on', 'Data', 'Show when', { placeholder: 'doc.overdue > 0' })] : []),
  ]);
}

export function blockSettings(block: VfPageBlock): Record<string, unknown> {
  return { ...structuredClone(block.settings ?? {}), label: block.label, description: block.description, options: block.options, depends_on: block.depends_on };
}

/** The block with the values of its settings form. Settings the form does not show are kept. */
export function withBlockSettings(block: VfPageBlock, values: Record<string, any>): VfPageBlock {
  const next = { ...block, settings: { ...block.settings } } as VfPageBlock & Record<string, unknown>;
  for (const [name, value] of Object.entries(values)) {
    const holder: Record<string, unknown> = (ON_BLOCK as readonly string[]).includes(name) ? next : next.settings!;
    if (value === undefined || value === null || value === '') delete holder[name];
    else holder[name] = value;
  }
  if (!Object.keys(next.settings!).length) delete next.settings;
  return next;
}

export function pageSettingsForm(allowCode: boolean, scriptSupport?: VfScriptEditorSupportOptions): DocumentDefinition {
  const script = field('client_script', 'Code', 'Client script', {
    options: 'javascript', script_api: { frmMembers: VF_PAGE_FRM_MEMBERS, ...scriptSupport }, placeholder: "frm.on('refresh', () => {\n});"
  });
  return form('Page', [field('title', 'Data', 'Title'), ...(allowCode ? [script] : [])]);
}

export function withPageSettings(page: VfPageDefinition, values: Record<string, any>): VfPageDefinition {
  return { ...page, title: values['title'] ?? '', ...('client_script' in values ? { client_script: values['client_script'] ?? '' } : {}) };
}
