/** Reference text and the capability summary the MCP tools return. */

export const FRM_API_DOCS = `
Vant Flow 'frm' API Hooks and Methods:

Hooks:
- frm.on('refresh', (val, frm) => ...): Triggered when form is loaded.
- frm.on('before_save', (val, frm) => ...): Triggered before saving. Return false to block.
- frm.on('before_step_change', (val, frm) => ...): Triggered on stepper navigation. 'val' has { from, to }.
- frm.on('fieldname', (val, frm) => ...): Triggered when a value changes.
- frm.on('table_fieldname_add', (val, frm) => ...): Triggered when a row is added to a table.
- frm.on('table_fieldname_remove', (val, frm) => ...): Triggered when a row is removed from a table.

Methods:
- frm.get_value(fieldname): Get field value.
- frm.set_value(fieldname, value): Set field value.
- frm.set_df_property(fieldname, property, value, child_fieldname?): Update field or table-child properties.
- frm.set_filter(fieldname, filters): Replace runtime filters for a Link field.
- frm.refresh_link(fieldname): Force a Link field to refetch its data source.
- frm.msgprint(msg, [type]): Show notification (info, success, warning, danger).
- frm.set_intro(msg, [color]): Set or clear the form-level intro banner.
- frm.add_custom_button(label, action, [type]): Add a button to the form header.
- frm.prompt(fields[], callback, [title]): Show a modal data entry prompt.
- frm.confirm(msg, callback): Show confirmation dialog.
- frm.call({ method, args, callback }): Call a backend simulation.
- frm.set_step_hidden(id, hidden): Hide or show a specific step.
- frm.set_section_property(sectionId, property, value): Set a section property (hidden, collapsed, etc).
- frm.set_readonly(readOnly): Set full form read-only state.
- frm.add_row(fieldname, row?): Add a row to a table field.
- frm.remove_row(fieldname, index): Remove a table row by index.
- frm.validate(): Run validation.
- frm.validate_step(stepId?): Run validation for the current or named step.
- frm.reset(): Reset all form fields to default values.
- frm.freeze(message?): Freeze the form UI.
- frm.unfreeze(): Unfreeze the form UI.
- frm.cache(name, load, { minutes }): Run load once and reuse its answer; frm.clear_cache(name) forgets it.
- frm.metadata: Access arbitrary runtime metadata injected by the host.
`;

export const SCHEMA_MODEL_DOCS = `
Vant Flow Schema Model Reference

DocumentDefinition:
- name: string [required]
- module?: string
- description?: string
- version?: string
- is_stepper?: boolean
- intro_text?: string
- intro_color?: "blue" | "orange" | "red" | "green" | "yellow" | "gray"
- sections: DocumentSection[]
- steps?: DocumentStep[]
- client_script?: string
- actions?: FormActionsConfig
- metadata?: Record<string, any>

DocumentSection:
- id: string [required]
- label?: string
- description?: string
- depends_on?: string
- hidden?: boolean
- collapsible?: boolean
- collapsed?: boolean
- columns_count?: number
- columns: DocumentColumn[] [required]

DocumentColumn:
- id: string [required]
- fields: DocumentField[] [required]

DocumentField common properties:
- id: string [required]
- fieldname: string [required]
- fieldtype: FieldType [required]
- label: string [required]
- default?: any
- mandatory?: boolean
- reqd?: boolean
- indexed?: boolean
- options?: string
- hidden?: boolean
- read_only?: boolean
- depends_on?: string
- mandatory_depends_on?: string
- description?: string
- placeholder?: string
- regex?: string
- table_fields?: TableColumnDef[]
- pagination?: boolean (tables: show rows a page at a time)
- page_size?: number (tables: rows per page, default 10)
- searchable?: boolean (paged tables: offer a row search)
- fetch_from?: string ("customer.email" copies email of the record chosen in the Link field customer)
- data_group?: string
- no_copy?: boolean (left out when a record is copied)
- text_highlights?: string[] (Data, Text, Text Editor: mark patterns such as "placeholder" for {{ name }})
- script_api?: object (Code: suggest frm and the host's own names)
- link_config?: VfLinkFieldConfig
- attach_config?: VfAttachFieldConfig

VfPageDefinition (a page shown by vf-page: no record, nothing to submit):
- name: string [required]
- title?: string
- blocks: VfPageBlock[] [required]
- client_script?: string (the same frm as forms; each block is a field)

VfPageBlock:
- id, fieldname, type: string [required]
- label?, description?, options?, depends_on?: string
- width?: "quarter" | "third" | "half" | "full"
- settings?: Record<string, any>

Page block types:
- Text: options is the text; settings.style is heading, subheading or subtitle
- Spacer: settings.size is small or large
- Number: one value; settings.target, tone (success, warning, danger), refresh_every
- List: rows of { label, description, badge, target }; settings.target, empty, refresh_every
- Shortcut: a tile that opens settings.target; settings.count such as "{} open" shows a number
- Links: settings.links, rows of { label, target, description }
- Html: options is HTML, not sanitized
`;

export const RENDERER_CONTRACT_DOCS = `
Vant Flow Renderer Contract

Inputs accepted by VfRenderer:
- document
- initialData
- readonly
- runFormScripts
- readonlyFields
- hiddenFields
- disabledActionButtons
- hiddenActionButtons
- showActions
- submitLabel
- disabled
- metadata
- mediaHandler
- mediaResolver
- linkDataSource
- linkRequestObserver

Outputs:
- formReady
- formChange
- formAction
- formError

Runtime notes:
- data_group packs flat field values into nested submit payload objects
- Check values normalize to 1 or 0
- Link values store the selected object
- Table rows are emitted as array objects and usually include idx
- custom runtimeAction returning false blocks formAction emission
- mediaHandler and mediaResolver are only used for Attach and Signature fields
`;

export const BUILDER_CONTRACT_DOCS = `
Vant Flow Builder Authoring Surface

Builder-level authoring:
- document.name, module, description, version
- intro_text and intro_color
- actions configuration
- client_script authoring
- preview-only runtime metadata editor for frm.metadata testing
- showScriptEditor input controls whether the script tab is available

Field authoring supported by the builder:
- common properties: label, fieldname, fieldtype, mandatory, reqd, hidden, read_only
- placeholder, description, default, regex
- depends_on and mandatory_depends_on
- data_group
- Select and MultiSelect options, one per line as value or "value | Label"
- Code language via options (json, python, sql, ...)
- Button style via options
- Text Editor initial HTML via options
- Attach camera capture via attach_config.enable_capture
- Link authoring via link_config.data_source, mapping, method, filters, min_query_length
- Table authoring via table_fields child columns, including child Attach capture support

Preview/testing:
- preview metadata is runtime-only and is not persisted into schema.metadata
- builder preview executes client_script against the renderer contract
`;

export const EXAMPLE_SCHEMAS_DOCS = `
Representative Vant schema patterns from the example app:

1. Quality Inspection Report
- intro_text and intro_color
- regex on a Data field
- conditional section via depends_on
- Text Editor and Button fields
- complex Table with mixed child column types
- actions.save and actions.submit
- client_script using frm.metadata and frm.set_intro()

2. Voucher Catalog Request
- Link field with link_config
- remote data source mapping and filters
- client_script using frm.set_filter() and frm.refresh_link()

Use these patterns to understand:
- when metadata-aware scripts are useful
- how to configure Link fields
- how to structure Table child columns
- how to combine actions, intro banners, and conditional logic
`;

export const FIELD_TYPE_CATALOG = `
Vant Flow Field Type Reference - all supported fieldtypes and their configuration properties.

Common field properties:
- id: string [required]
- fieldname: string [required]
- label: string [required]
- fieldtype: FieldType [required]
- mandatory?: boolean | 1 | 0
- reqd?: boolean | 1 | 0
- read_only?: boolean
- hidden?: boolean
- placeholder?: string
- description?: string
- default?: any
- depends_on?: string
- mandatory_depends_on?: string
- data_group?: string

Field types:
1. Data - single-line text input, supports regex
2. Text - multi-line textarea
3. Text Editor - rich HTML editor, options can hold initial HTML
4. Int - integer number input
5. Float - decimal number input
6. Select - dropdown; options one per line as value or "value | Label" (the value is stored, the label shown)
7. Check - boolean checkbox, renderer stores 1 or 0
8. Date - date-only picker; default "Today" fills the date the form opens
9. Datetime - date + time picker; default "Now" (or "Today" for midnight)
10. Time - time-only picker; default "Now"
11. Password - masked text input; options sets the autocomplete purpose (default new-password)
12. Link - remote autocomplete selector that stores the selected object
13. Attach - file upload widget; use data_group: "files"
14. Signature - signature capture; use data_group: "files"
15. Button - in-form button rendered in the body
16. Table - repeating child-row grid; requires table_fields and does not support nested Table
17. MultiSelect - pick several options; same options format as Select; stores a list of values
18. Code - code editor with highlighting; options is the language (json, python, sql, javascript, yaml...); json is syntax-checked
19. Color - colour picker; stores a hex value
20. Currency - an amount; options is a code (USD) or the field holding the code; precision sets decimals (2 by default)
21. Percent - a number shown with %; precision sets decimals (2 by default)
22. Duration - a length of time, stored as whole seconds, typed and shown as 1d 2h 30m (also 90m, 1:30, or minutes)
20. Html - display content set by options or a script; not sanitized
21. Url - remote lookup through link_config that stores the chosen value
22. JSONTable - child rows kept in the record itself; requires table_fields
23. ChildTable - child rows that are documents of their own; options names the child document

Link field config:
- link_config.data_source [required]
- link_config.mapping.id [required]
- link_config.mapping.title [required]
- link_config.mapping.description
- link_config.filters
- link_config.method
- link_config.search_param
- link_config.limit_param
- link_config.results_path
- link_config.cache
- link_config.min_query_length
- link_config.page_size

Attach field config:
- options format: "<mime> | <maxSize> | <maxCount>"
- attach_config.enable_capture
- attach_config.capture_mode
`;

export const BLUEPRINT_CONTRACT_DOCS = `
Blueprint contract for scaffold_from_blueprint:

{
  "title": "Human readable form title",
  "is_stepper": false,
  "module": "General",
  "version": "1.0.0",
  "description": "Short description",
  "intro_text": "Optional intro banner",
  "intro_color": "blue",
  "sections": [
    {
      "label": "Section label",
      "columns_count": 1,
      "fields": [
        {
          "label": "Field label",
          "fieldtype": "Data",
          "fieldname": "field_label_in_snake_case",
          "mandatory": true
        }
      ]
    }
  ]
}

Use sections for single-page forms.
Use steps[] with nested sections[] for explicit stepper flows.
Use table_fields on Table fields.
Use newline-separated strings for Select options.
Use data_group: "files" for Attach and Signature fields.
`;

export function buildCapabilitiesSnapshot() {
    return {
        server: {
            name: "vant-flow-server",
            version: "1.0.0"
        },
        recommended_workflow: {
            prompt_only: ["get_capabilities", "create_form_from_prompt", "verify_schema", "analyze_schema"],
            structured_scaffold: ["get_models", "get_field_types", "scaffold_from_blueprint", "verify_schema"],
            refinement: ["add_step", "add_section", "add_field", "update_field", "update_client_script", "configure_actions", "set_intro"],
            discovery: ["get_models", "get_field_types", "get_renderer_contract", "get_builder_contract", "get_example_schemas"]
        },
        schema_rules: [
            "DocumentDefinition.name should be human-readable.",
            "Sections must use columns[].fields[].",
            "Fields must use id, fieldname, fieldtype, and label.",
            "Select options must be newline-separated strings.",
            "Table fields must use table_fields.",
            "Attach and Signature fields should use data_group 'files'."
        ],
        tools: [
            { name: "create_form_from_prompt", description: "Generate a Vant form from a natural-language prompt." },
            { name: "get_models", description: "Get frm API, schema model, renderer contract, and builder docs." },
            { name: "get_field_types", description: "Get the full field type catalog." },
            { name: "get_capabilities", description: "Get a compact JSON summary of MCP capabilities and workflows." },
            { name: "get_renderer_contract", description: "Get the VfRenderer runtime contract." },
            { name: "get_builder_contract", description: "Get the builder authoring contract." },
            { name: "get_example_schemas", description: "Get example-schema guidance from the demo app." },
            { name: "analyze_schema", description: "Summarize a Vant schema in natural language." },
            { name: "describe_schema", description: "Describe a schema in business-friendly language." },
            { name: "verify_schema", description: "Validate structural integrity and report issues." },
            { name: "scaffold_from_blueprint", description: "Build a schema from a structured blueprint." },
            { name: "add_step", description: "Add a step to a stepper form." },
            { name: "add_section", description: "Add a section to a form or step." },
            { name: "add_field", description: "Add a field to a specific section." },
            { name: "update_field", description: "Patch an existing field by fieldname." },
            { name: "update_client_script", description: "Set the form client script." },
            { name: "configure_actions", description: "Update form actions like submit/save." },
            { name: "set_intro", description: "Set intro banner text and color." },
            { name: "generate_mock_data", description: "Generate mock form data from a schema." }
        ],
        blueprint_contract: BLUEPRINT_CONTRACT_DOCS.trim()
    };
}
