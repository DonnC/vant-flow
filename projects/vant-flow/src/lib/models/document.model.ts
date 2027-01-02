import type { VfScriptEditorSupportOptions } from '../utils/script-editor-support';
import type { VfFieldHighlight } from '../text-highlights';
import type { VfFormContext } from '../services/form-context';

/** What `frm.add_custom_button` may take in place of its style. */
export interface VfCustomButtonOptions {
  /** `primary`, `secondary` (default) or `danger`. */
  type?: string;
  /** Buttons with the same group share one dropdown named after it. */
  group?: string;
  /** Disabled while the form is read-only (default true). */
  disable_on_readonly?: boolean;
}

/** What `frm.prompt` may take in place of its title: the title and the words on its two buttons. */
export interface VfPromptOptions {
  title?: string;
  /** The confirming button, "Submit" by default; such as "Cancel record". */
  submit_label?: string;
  /** The dismissing button, "Cancel" by default; such as "Keep". */
  cancel_label?: string;
}

export type FieldType = 'Data' | 'Select' | 'MultiSelect' | 'Url' | 'Link' | 'Check' | 'Int' | 'Text' | 'Html' | 'Date' | 'Float' | 'Password' | 'Button' | 'Text Editor' | 'Table' | 'JSONTable' | 'ChildTable' | 'Datetime' | 'Time' | 'Signature' | 'Attach' | 'Code' | 'Color' | 'Currency' | 'Percent' | 'Duration';


export interface VfStoredMedia {
  name: string;
  url?: string;
  size?: number;
  type?: string;
  fileId?: string;
  metadata?: Record<string, any>;
  downloadUrl?: string;
}

export interface VfMediaHandlerContext {
  field: DocumentField;
  fieldname: string;
  fieldtype: 'Attach' | 'Signature';
  currentValue: any;
  formMetadata?: any;
  frm: VfFormContext;
}

export type VfMediaHandlerPayload =
  | {
    fieldtype: 'Attach';
    file: File;
  }
  | {
    fieldtype: 'Signature';
    blob?: Blob;
    dataUrl: string;
  };

export type VfMediaHandlerResult = string | VfStoredMedia | null;
export type VfMediaHandler = (
  payload: VfMediaHandlerPayload,
  context: VfMediaHandlerContext
) => Promise<VfMediaHandlerResult> | VfMediaHandlerResult;

export interface VfMediaResolverContext extends VfMediaHandlerContext {
  action: 'preview' | 'download';
}

export type VfMediaResolverResult = string | VfStoredMedia | null;
export type VfMediaResolver = (
  media: string | VfStoredMedia,
  context: VfMediaResolverContext
) => Promise<VfMediaResolverResult> | VfMediaResolverResult;

/**
 * What a form holds for a Password field once a secret handler is set: whether a value exists, never the value.
 * `ref`, `updatedAt` and `hint` are the host's to fill (for example a staged reference and "•••• 4821").
 */
export interface VfSecretState {
  isSet: boolean;
  ref?: string;
  updatedAt?: string;
  hint?: string;
}

export interface VfSecretContext {
  field: DocumentField;
  fieldname: string;
  currentValue: VfSecretState | null;
  /** Set when the field is a column of a table field. */
  table?: { fieldname: string; rowIndex: number };
  formMetadata?: any;
  frm: VfFormContext;
}

/**
 * Host-owned storage for Password fields. Without a handler a Password field keeps its plain string value,
 * as before. With one, the typed value goes only to `save` and the form keeps the returned VfSecretState.
 */
export interface VfSecretHandler {
  save(value: string, context: VfSecretContext): Promise<VfSecretState> | VfSecretState;
  clear?(context: VfSecretContext): Promise<VfSecretState | null> | VfSecretState | null;
}

export interface VfLinkFieldMapping {
  id: string;
  title: string;
  description?: string;
  /** Where an option keeps its whole record, for fields that fetch from this Link. Unset, the option is the record. */
  record?: string;
}

export interface VfLinkFieldConfig {
  data_source: string;
  mapping: VfLinkFieldMapping;
  filters?: Record<string, any>;
  method?: 'GET' | 'POST';
  search_param?: string;
  limit_param?: string;
  results_path?: string;
  cache?: boolean;
  min_query_length?: number;
  page_size?: number;
}

export interface VfAttachFieldConfig {
  enable_capture?: boolean;
  capture_mode?: 'user' | 'environment';
}

export interface VfLinkDataSourceRequest {
  field: DocumentField;
  query: string;
  filters: Record<string, any>;
  config: VfLinkFieldConfig;
  formMetadata?: any;
  frm: VfFormContext;
}

export interface VfLinkRequestState {
  fieldname: string;
  query: string;
  filters: Record<string, any>;
  status: 'idle' | 'loading' | 'success' | 'error';
  resultCount?: number;
  error?: string;
  frm: VfFormContext;
}

export type VfLinkDataSource = (request: VfLinkDataSourceRequest) => Promise<any[]> | any[];
export type VfLinkRequestObserver = (state: VfLinkRequestState) => void;

/** Column definition for Table field child columns (no nested Table/Button/Text Editor) */
/** A heading that groups the fields of a dialog, such as a table row's: fields with the same group show under it, in order. */
export interface VfFieldGroup {
  label: string;
  description?: string;
  /** Folds the group behind its heading; `collapsed` starts it folded. */
  collapsible?: boolean;
  collapsed?: boolean;
}

export interface TableColumnDef {
  id: string;
  fieldname: string;
  label: string;
  /** Shown under the input in the row dialog. */
  description?: string;
  placeholder?: string;
  /** Shows the column in the row dialog only while this expression over the row (`doc`) is true. */
  depends_on?: string;
  read_only?: boolean;
  /** The heading the column shows under in the row dialog. */
  group?: VfFieldGroup;
  fieldtype: Exclude<FieldType, 'Table' | 'JSONTable' | 'ChildTable' | 'Button'>;
  mandatory?: boolean;
  hidden?: boolean;
  in_list_view?: boolean;
  default?: any;
  options?: string;
  regex?: string;
  indexed?: boolean;
  unique?: boolean;
  virtual?: boolean;
  attach_config?: VfAttachFieldConfig;
  /** Left out when a record is copied or pasted. */
  no_copy?: boolean;
  /** Filled from a Link column of the same row; see `fetch_from` on a field. */
  fetch_from?: string;
  /** Link columns: where options come from, as on a Link field. */
  link_config?: VfLinkFieldConfig;
}

export interface DocumentField {
  id: string; // Unique ID for drag-drop tracking
  fieldname: string;
  fieldtype: FieldType;
  label: string;
  default?: any;
  mandatory?: boolean;
  reqd?: boolean;
  indexed?: boolean;
  in_list_view?: boolean;
  unique?: boolean;
  virtual?: boolean;
  /** Left out when a record is copied or pasted. Unique fields and passwords always are. */
  no_copy?: boolean;
  /** Float, Currency and Percent: decimal places kept, 0 to 9 (2 when left out). The input steps by it; hosts may size their storage by it. */
  precision?: number;
  /**
   * Data, Text and Text Editor: text to highlight, by name (`placeholder` for `{{ name }}`, or one given to
   * `provideVfFlow`) or as `{ pattern, tone }`. Only a look; the value stays as typed.
   */
  text_highlights?: VfFieldHighlight[];
  options?: string; // Newline-separated `value` or `value | Label` for Select/MultiSelect, language for Code, autocomplete purpose for Password, target document for Link/ChildTable, button style for Button, content for Markdown, currency code (`USD`) or the field holding it for Currency
  hidden?: boolean;
  /** Shows the field without its label, such as a list a script fills under a section heading. */
  hide_label?: boolean;
  read_only?: boolean;
  /** Left out when the record is printed. */
  print_hide?: boolean;
  /** Int, Float, Currency and Duration columns of a table: add them up in a total row when printed. */
  print_total?: boolean;
  /** Shipped by the host, such as a workflow's state: the builder shows it but never edits, moves or removes it. */
  locked?: boolean;
  depends_on?: string; // Visible if expression is truthy
  /** In a dialog (`frm.prompt`, a table row): the heading this field shows under. */
  group?: VfFieldGroup;
  mandatory_depends_on?: string; // Mandatory if expression is truthy
  description?: string;
  placeholder?: string;
  /** Code: a client script, so the editor suggests `frm` and the host's own names. */
  script_api?: VfScriptEditorSupportOptions;
  regex?: string; // Regex validator superpower
  table_fields?: TableColumnDef[]; // Only used by Table fieldtype
  /** Table fields: show rows a page at a time. Unset follows `provideVfFlow({ tablePagination })`, off by default. */
  pagination?: boolean;
  /** Table fields: rows per page when paginated (default 10). */
  page_size?: number;
  /**
   * Table fields: tick rows for `frm.get_selected`, with a built-in Remove for ticked rows. On by default when the
   * table can be edited; `false` turns it off, `true` also offers ticking on a read-only table.
   */
  selectable?: boolean;
  /** Paged table fields: offer a search box over the rows. Unset follows `provideVfFlow({ tableSearch })`, off by default. */
  searchable?: boolean;
  /** Filled when a Link changes: `customer.email` copies `email` of the record chosen in `customer`. */
  fetch_from?: string;
  data_group?: string; // Optional: nested object path (e.g. "user.profile")
  link_config?: VfLinkFieldConfig;
  attach_config?: VfAttachFieldConfig;
  custom?: VfCustomMarker; // Set by composeForm on fields added by a customization
}

/** Marks a field or section that a customization added on top of the original form. */
export interface VfCustomMarker {
  owner: string;
  label?: string;
}

export interface DocumentColumn {
  id: string;
  fields: DocumentField[];
}

export interface DocumentSection {
  id: string;
  label?: string;
  description?: string;
  depends_on?: string; // Evaluate expression to show/hide section
  hidden?: boolean; // New: for scripting API control
  /** Left out when the record is printed. */
  print_hide?: boolean;
  collapsible?: boolean;
  collapsed?: boolean;
  columns_count?: number;
  columns: DocumentColumn[];
  custom?: VfCustomMarker; // Set by composeForm on sections added by a customization
  /** Shipped by the host: the builder shows it but never edits, moves or removes it, or drops fields into it. */
  locked?: boolean;
}

export interface DocumentStep {
  id: string;
  title: string;
  description?: string;
  sections: DocumentSection[];
}

export interface FormActionButton {
  label: string;
  visible: boolean;
  type?: string;
  action?: string; // Custom script event to trigger
  disable_on_readonly?: boolean;
  runtimeAction?: (frm: VfFormContext, context?: VfButtonActionContext) => boolean | void | Promise<boolean | void>;
}

export interface FormActionsConfig {
  save?: FormActionButton;
  submit?: FormActionButton;
  approve?: FormActionButton;
  decline?: FormActionButton;
  [key: string]: FormActionButton | undefined;
}

export interface VfRendererButtonEvent {
  action: string;
  buttonName: string;
  data: any;
  rawData: Record<string, any>;
  frm: VfFormContext;
  source: 'default' | 'custom';
}

export interface VfButtonActionContext {
  action: string;
  label: string;
  source: 'default' | 'custom';
}

export interface VfRendererChangeEvent {
  fieldname: string;
  value: any;
  data: Record<string, any>;
  frm: VfFormContext;
}

export interface VfClientScriptDefinition {
  id?: string;
  document_type?: string;
  enabled?: boolean;
  script: string;
  version?: number | string;
  updated_by?: string;
  metadata?: Record<string, any>;
}

export interface VfRuntimeMetadata {
  document_type?: string;
  document_name?: string;
  module?: string;
  app?: string;
  tenant?: Record<string, any>;
  currentUser?: Record<string, any>;
  permissions?: Record<string, any>;
  lifecycle?: Record<string, any>;
  naming?: Record<string, any>;
  schema?: Record<string, any>;
  host?: Record<string, any>;
  [key: string]: any;
}

export const DEFAULT_FORM_ACTIONS: FormActionsConfig = {
  submit: {
    label: 'Submit',
    visible: true,
    type: 'primary'
  }
};

export interface DocumentDefinition {
  name: string;
  module?: string;
  description?: string;
  version?: string;
  is_child_table?: boolean;
  is_stepper?: boolean;
  /**
   * With `is_stepper`, the steps show as tabs: any tab can be opened at any time, there is no Back or Continue, and the
   * form has one Submit, as a form without steps. The sections stay grouped in `steps`.
   */
  is_tabbed?: boolean;
  show_section_navigator?: boolean;
  intro_text?: string;
  intro_color?: 'blue' | 'orange' | 'red' | 'green' | 'yellow' | 'gray';
  sections: DocumentSection[]; // Sections for legacy/flat forms
  steps?: DocumentStep[]; // Steps for multi-step forms
  client_script?: string;
  actions?: FormActionsConfig;
  metadata?: { [key: string]: any }; // Schema-owned metadata, not host runtime context
}

// Palette items used by the left sidebar (not actual fields yet)
export interface PaletteItem {
  fieldtype: FieldType | 'Section Break' | 'Column Break';
  label: string;
  icon: string;
  desc?: string;
}

export const PALETTE_ITEMS: PaletteItem[] = [
  { fieldtype: 'Data', label: 'Data', icon: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7', desc: 'Single line text input' },
  { fieldtype: 'Select', label: 'Select', icon: 'M19 9l-7 7-7-7', desc: 'Dropdown list of options' },
  { fieldtype: 'MultiSelect', label: 'Multi Select', icon: 'M9 11l3 3 8-8M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9', desc: 'Pick several options' },
  { fieldtype: 'Url', label: 'Url', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101', desc: 'Remote lookup field with autocomplete' },
  { fieldtype: 'Link', label: 'Link', icon: 'M14 3h7v7M10 14L21 3M5 5h6M5 12h4M5 19h14', desc: 'Relationship to another document' },
  { fieldtype: 'Check', label: 'Check', icon: 'M5 13l4 4L19 7', desc: 'Boolean toggle / checkbox' },
  { fieldtype: 'Int', label: 'Integer', icon: 'M7 20l4-16m2 16l4-16M6 9h14M4 15h14', desc: 'Whole number input' },
  { fieldtype: 'Float', label: 'Float', icon: 'M9 15l3 3m0 0l3-3m-3 3V10m0 0l3 3m-3-3l-3 3', desc: 'Decimal number input' },
  { fieldtype: 'Currency', label: 'Currency', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1', desc: 'An amount in a currency' },
  { fieldtype: 'Percent', label: 'Percent', icon: 'M19 5L5 19M6.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zm11 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', desc: 'A number shown with %' },
  { fieldtype: 'Duration', label: 'Duration', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', desc: 'A length of time, such as 1d 2h 30m' },
  { fieldtype: 'Text', label: 'Text', icon: 'M4 6h16M4 12h16M4 18h7', desc: 'Multi-line text area' },
  { fieldtype: 'Html', label: 'HTML', icon: 'M8 6L3 12l5 6M16 6l5 6-5 6M14 4l-4 16', desc: 'Static help or HTML set by scripts' },
  { fieldtype: 'Text Editor', label: 'Text Editor', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z', desc: 'Rich text with formatting' },
  { fieldtype: 'Code', label: 'Code', icon: 'M16 18l6-6-6-6M8 6l-6 6 6 6', desc: 'Code editor with highlighting' },
  { fieldtype: 'JSONTable', label: 'JSON Table', icon: 'M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z', desc: 'Inline table stored as flexible JSON' },
  { fieldtype: 'ChildTable', label: 'Child Table', icon: 'M4 6h16M4 12h16M4 18h16M8 4v16M16 4v16', desc: 'Relational child document table' },
  { fieldtype: 'Color', label: 'Color', icon: 'M12 21a9 9 0 1 1 0-18c4.97 0 9 3.58 9 8a4 4 0 0 1-4 4h-1.5a1.5 1.5 0 0 0-1.06 2.56A1.5 1.5 0 0 1 12 21zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01', desc: 'Hex colour with a picker' },
  { fieldtype: 'Date', label: 'Date', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z', desc: 'Calendar date picker' },
  { fieldtype: 'Datetime', label: 'Datetime', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', desc: 'Date and time selector' },
  { fieldtype: 'Time', label: 'Time', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', desc: 'Time selection only' },
  { fieldtype: 'Password', label: 'Password', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-11V7a4 4 0 10-8 0v4h8z', desc: 'Secure masked input' },
  { fieldtype: 'Button', label: 'Button', icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', desc: 'Trigger for client scripts' },
  { fieldtype: 'Signature', label: 'Signature', icon: 'M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z', desc: 'Digital signature pad' },
  { fieldtype: 'Attach', label: 'Attach', icon: 'M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13', desc: 'File upload field' },
];
