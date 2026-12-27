# Application integration

Use the Angular version supported by the installed package's peer dependencies; 6.0.0 declares Angular core/common ^22.0.4 and CDK ^22.0.0. Do not rely on older marketing prerequisites when configuring an application.

Import `VfRenderer`, `VfBuilder`, `DocumentDefinition`, and `provideVfFlow` from `vant-flow`. Configure `provideVfFlow()` at application bootstrap; arrange Monaco assets and application styles as described in the package README. Do not add a second Angular runtime to work around rendering failures.

## Schema and layout

Every document needs a name and sections array. Each section contains columns, each column contains fields. Stepper documents additionally use `is_stepper` and `steps`, with sections nested inside steps. Use the generated contract for supported properties and the bundled JSON examples for concrete layouts.

Field groups:

- Scalar entry: Data, Text, Password, Int, Float, Check, Date, Datetime, Time.
- Choices and relations: Select, MultiSelect, Url, Link. Select and MultiSelect options are one per line, either `value` or `value | Label` (stored value, shown label; only the first `|` splits). A MultiSelect with a `link_config.data_source` searches there as people type and stores the ids, like a Link that holds several. MultiSelect values are string lists; the renderer also accepts comma/newline text or a JSON list and normalizes it, and `frm.set_value` does the same. Link options identify the target document; lookup mapping/search configuration uses `link_config`.
- Rich content: Text Editor and Html. Html is script-driven display content; check renderer behavior before making security guarantees.
- Code: `options` is a Monaco language id (`json`, `python`, `sql`, `javascript`, `yaml`...; default `plaintext`). JSON values are syntax-checked during validation, json/javascript/typescript/html/css get a Format button, and the field is a monospace text area when the host has no `provideVfFlow()` Monaco setup. Code stores a string. Use `placeholder` to show an example value instead of a description. Code is not offered as a table column.
- Collections: JSONTable, ChildTable, and legacy Table. Table columns use `table_fields`; do not nest table/button columns against the type contract. Resolve relational child schemas through the host contract rather than fabricating columns. Long tables page client-side: field `pagination` (and optional `page_size`, default 10) or the host default `provideVfFlow({ tablePagination })`; edits and validation keep absolute row indexes. Paged tables can add a row search (field `searchable` or host `tableSearch`): every word must appear in a visible, non-secret column's displayed text.
- Media: Attach and Signature. Camera capture is configured by `attach_config` on attachments.
- Actions: Button and document-level `actions`.

Use `mandatory`/`reqd`, `depends_on`, `mandatory_depends_on`, `hidden`, `read_only`, `regex`, defaults, and `data_group` deliberately. A Date default of `Today`, or a Datetime/Time default of `Now`, fills the moment the form opens in the person's time zone; Password `options` sets the browser autocomplete purpose (default `new-password`). `data_group` affects packed data, so test the submitted shape as well as the visual layout. Field storage hints such as indexed/unique/virtual are metadata; Vant does not create database constraints.

## Builder and renderer

Bind builder `[initialSchema]` and handle `(schemaChange)` to persist authoring changes. Runtime uses renderer `[document]`, `[initialData]`, and `(formAction)`; `(formChange)` is a change event, not a server save. `(formReady)` supplies the form context. Hosts implement actual persistence and handle `(formError)`.

For detached scripting, use renderer `[clientScript]`; it takes precedence over schema `client_script` when non-null, including an empty string used to suppress the schema script. Builder uses `[detachedClientScript]`, `[useDetachedClientScript]`, and `(clientScriptChange)`. Use `[previewMetadata]` for host context in builder preview and `[showScriptEditor]` when the host owns script editing elsewhere.

Host renderer controls include `readonly`, `readonlyFields`, `hiddenFields`, `disabledActionButtons`, `hiddenActionButtons`, `showActions`, `disabled`, `showSectionNavigator`, `showVersion` (schema version label beside the title), `density` (`comfortable`/`compact`) and `sectionStyle` (`flat`/`card`). Preserve the exact input spelling; do not substitute field `read_only` for renderer `readonly`.

A field or section with `locked: true` belongs to the host system (for example a workflow's state): the builder shows a lock and cannot edit, move or remove it, nor drop fields into a locked section; the host should still drop such parts from saved schemas. Any side panel can use the `vfResizablePanel="name"` directive: a drag handle on its left edge widens it up to 70% of the window, kept per name in the browser; double-click or Home resets it.

## Theming

Colours are CSS variables with RGB-channel values: `--vf-neutral-*`, `--vf-primary-*`, `--vf-danger-*`, `--vf-success-*`, `--vf-warning-*`, `--vf-info-*` (50 to 950) and `--vf-surface`. `provideVfFlow()` injects the defaults and Vant's colour utilities first in `<head>`, so override variables in host CSS (on `:root`, a theme class or a container); do not edit library templates to rebrand. Hosts on Tailwind CSS 4 import `vant-flow/theme/tailwind.css` after `tailwindcss` and use `provideVfFlow({ injectTheme: false })`, so their own classes win over Vant's. Host-defined `ui-*` classes override Vant's primitives, so define them with the same variables.

The component layer is plain CSS in `vant-flow/theme/components.css` (`vf-control`, `vf-label`, `vf-btn`, `vf-card`, `vf-section` and more), driven by size tokens such as `--vf-control-height` and `--vf-radius`. Library templates use only `vf-*` classes, so a host's own `ui-*` styles no longer restyle Vant forms. Use `.vf-compact` or `.vf-dark` on a container for density or dark surfaces.

## Responsive form flow

Continuous, tabbed and guided-step forms all support optional section anchors. `is_stepper` and
`show_section_navigator` remain independent schema settings. A tabbed form is a stepper with `is_tabbed`: its tabs
are its steps, so `frm.go_to_step`, `frm.set_step_hidden`, `frm.validate_step` and the `before_step_change` /
`after_step_change` events work the same, and opening a tab fires both events. Stepper anchors list only visible sections
in the current step. A responsive anchor bar uses measured label widths and an overflow disclosure;
narrow containers show a Sections disclosure. All sections within the current group stay rendered.
The renderer stacks columns below600px container width, independently of the host screen width. Hosts
control surrounding page layout and may set `--vf-sticky-offset` to account for their fixed header.
Tables can scroll horizontally; keep host wrappers free of forced minimum widths. These capabilities
apply to runtime forms, not a promise of a phone-sized visual authoring workspace.
