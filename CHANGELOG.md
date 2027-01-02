# Changelog

## Unreleased

### Added

- **Currency, Percent and Duration fields.** Currency holds an amount in a fixed code (`options: 'USD'`) or in the code
  another field holds (`options: 'currency'`), with the code beside the input and the amount formatted when read-only.
  Percent shows a `%` sign. Both keep `precision` decimals, 2 unless set. Duration stores whole seconds and is typed and
  shown as `1d 2h 30m` (also `90m`, `1:30`, or minutes); text it can't read stays in the input, marked, until fixed.
- **Ticking table rows.** Editable tables get a tick box per row and for the rows shown, with a button that removes the
  ticked rows. `selectable: false` turns it off; `selectable: true` also offers it on a read-only table. Scripts use
  `frm.get_selected`, `frm.set_selected`, `frm.remove_rows`, and the events `<table>_select` and `<table>_remove_rows`.
- **Tab calls for tabbed forms:** `frm.go_to_tab`, `frm.set_tab_hidden`, `frm.current_tab`, `frm.is_tabbed`, and the
  events `before_tab_change` and `after_tab_change` with tab ids. The step calls and events still fire for older scripts.
- **`frm.prompt` names its buttons**: pass `{ title, submit_label, cancel_label }` as the title.
- **Button groups and a More menu.** `frm.add_custom_button(label, action, { type, group })`: buttons with the same
  group share one dropdown. The header shows three buttons or groups (`provideVfFlow({ headerButtons })`), and the rest
  under ⋯ at the far right, primary buttons first; a narrow form puts them all under ⋯. Menus work from the keyboard.
- **`hide_label`** shows a field without its label; screen readers still get it. The builder has a Hide Label switch.
- The demo's Form layouts page has a Tabs layout and a section with every new field, tickable lines and a named dialog.

### Fixed

- Builder switches no longer slide past their track when on.
- The field panel drops its Help & documentation block; the script editor's reference has the calls, with examples.

- **Links in an HTML field work on a read-only form.** The transparent cover that stops input on read-only fields
  no longer covers HTML fields, which only display content, so links a script puts there (such as a list of files)
  can be clicked.

## 6.1.0 - 2026-12-30

### Added

- **`frm.call` sends PUT, PATCH and DELETE** besides GET and POST (`type: 'PUT'`), so a form script can update or
  remove a record on the host. GET and DELETE send `args` as query parameters, the others as the JSON body.
- **A Link in `frm.prompt` that only names its target** (`options: 'Role'`, no `link_config`) searches that target
  through the host's link data source, as it would on a form. It used to be a plain text input.
- **`VF_PROMPT_PASSWORDS`** (in `vant-flow/config`, or `provideVfFlow({ promptPasswords })`): a host that wants passwords
  typed only on a page of its own provides `false`, and `frm.prompt` with a Password field then fails instead of opening.
- **`vant-flow/config`**, a small entry point with the settings a host provides at its root (`VF_HOST_SHOWS_CALL_ERRORS`).
  Importing it does not load the renderer, so an app whose forms open on later screens keeps vant-flow out of its
  first download. `VF_HOST_SHOWS_CALL_ERRORS` is still exported from `vant-flow` too, as the same token.
- **Tabs:** a form's flow can be *Tabs*, besides Continuous and Guided steps (`is_tabbed` with `is_stepper`). Tabs
  group sections as steps do, but any tab opens at any time, there is no Back or Continue, and the form has one
  Submit, which opens the tab of the first invalid field.
  Tabs are steps, so scripts use the same calls and events (`frm.go_to_step`, `frm.set_step_hidden`,
  `before_step_change`, `after_step_change`); the editor's hints say so.
- `vf-page-builder` takes `[palette]`, a pane on the left listing the blocks to drag onto the page or press, in place
  of the Add block menu, and `[presets]` (`VfPageBlockPreset`), ready-made blocks listed first, such as a document's
  fields, added as they are.

- Page blocks can be `two_thirds` or `three_quarters` wide, besides quarter, third, half and full.
- `vf-page-builder` takes `[offer]`, the block types its **Add block** lists, and `[pageSettings]`, to hide Page settings
  when the host keeps the title and script.
- Fields and sections have *Hide When Printing* (`print_hide`), and Int and Float fields *Total When Printing*
  (`print_total`), for hosts that print records.

### Fixed

- A stuck tab or step bar fills the strip above it, so a host whose scroll area has top padding no longer shows the
  form through that strip while scrolling (`--vf-sticky-fill`, 96px by default).

- A Link field with no placeholder of its own reads "Choose a Print Layout" for a Link to `PrintLayout`, the type name in plain words, instead of "Reference PrintLayout".
- Html fields and blocks keep a fully sandboxed frame (`<iframe sandbox srcdoc="…">`), so previews shown in one
  appear again. Other frames, and frames with any `allow-` permission, are still removed.

- `frm.print()` opens the browser's print dialog. It used to call itself again, so nothing printed.

### Security

- Html fields, Text Editor content and Html page blocks are cleaned before they show, instead of being trusted as written: scripts, frames, embedded objects, `<style>`, form controls, event handlers, `javascript:` links and inline styles that load from elsewhere (`url(...)`) or pin themselves over the page (`position: fixed`) are removed. Other inline styles are kept. Markup that relied on what is removed must move to a form script.

### Added

- Hosts can print forms their own way: `provideVfFlow({ printHandler })` (or `VF_PRINT_HANDLER`) is called when a script runs `frm.print()`, for example to open a print dialog with server layouts and PDFs.

- Link pickers can offer **Create a new …** at the bottom, when the host gives `linkCreateHref` (or provides `VF_LINK_CREATE_HREF`). It opens the new record in another tab, so the form being filled is kept, and the next search finds the new record. Returning null leaves it out, for example when the person may not create that type.
- A Link field's builder settings show **Records that can be chosen** when the host offers limits for the target document (`filter_presets`, each a label and `filters`, beside `fields` in the runtime `documents`). Choosing one sets `link_config.filters`, which the Link already applies when it searches.
- Float fields take `precision`, the decimal places kept (0 to 9), set as **Decimals** in the builder; the input steps by that amount, so 6 accepts 1.234567.
- A table field set read-only (`read_only`, or `frm.set_df_property(table, 'read_only', true)` from a form script, also after the form is drawn) keeps its cells read-only and hides add, edit and remove, also in a form that can be edited.
- `VF_HOST_SHOWS_CALL_ERRORS`: a host app that already shows failed requests provides `true`, so `frm.call` returns the failure to the script without a second message. A failed call's message is now the server's own (`detail`, `message` or `error`), never Angular's "Http failure response for …".
- Clicking a palette field with nothing selected adds it to the shortest column, leftmost first, so a form fills from the left.

- `locked` on a field or section marks a part the host system owns, such as a workflow's state. The builder shows it with a lock and cannot edit, move or remove it, or drop fields into a locked section; forms render it as usual.
- The page builder's block settings panel can be widened by dragging its left edge, up to 70% of the window; the width is kept in the browser, and a double-click on the edge resets it. The same behaviour is exported as the `vfResizablePanel` directive for any side panel.
- In the builder, a read-only field that can still be edited in the builder has a light shade and a dashed border, so it stands out from ordinary fields.
- Table columns (`TableColumnDef`) can carry `description`, `placeholder`, `depends_on`, `read_only` and a `group` heading. The row dialog shows each column's description, hides columns whose `depends_on` is false for the row, and shows grouped columns under their heading; a `collapsible` group folds, and `collapsed` starts it folded. Fields in `frm.prompt` dialogs take the same `group` (`VfFieldGroup`). Table cells stay compact and leave descriptions to the dialog.

### Fixed

- A table row's edit dialog shows the choices a form script set on a column with `set_df_property(table, 'options', …, column)`; before, only the table's own cells had them.

- An empty Link field no longer asks its data source for options when a form opens. A saved value still loads its title; options load when someone opens the field.

## 6.0.0 - 2026-12-18

### Added

- **Pages**: `vf-page` shows numbers, lists, shortcuts, links, text and HTML in a grid, for an app's home or a dashboard. The host answers all blocks in one call, and client scripts use the same `frm` as forms. Add your own blocks with `provideVfFlow({ pageBlocks })`.
- `vf-page-builder` edits a page in place: drag blocks or move them with the arrow keys, and set each one up in a form.
- Pages stay up to date: `changed()` loads the affected blocks again when your server announces a change, and `refresh_every` does so on a timer.
- A Code field with `script_api` suggests `frm` and your own names as people type.
- `frm.cache(name, load, { minutes })` reuses an answer in client scripts, and `frm.clear_cache` forgets it. `clearVfLinkCaches` clears these answers too.
- Highlight text while people type: `text_highlights: ['placeholder']` marks `{{ name }}` in Data, Text and Text Editor fields. Add your own named highlights with `provideVfFlow({ textHighlights })`, or write a pattern on the field.
- Copy a filled record or a whole form and paste it elsewhere: `copyRecord`, `copyForm`, `readCopied`, `copyableValues` and `pasteForm`, and **Copy form** in the builder. **No Copy** (`no_copy`) keeps a field out.
- A MultiSelect with a `link_config.data_source` searches there as people type, for lists too long to offer whole. It stores the ids.

### Changed

- **Breaking:** hosts that compile Vant Flow's templates with Tailwind need Tailwind CSS 4. Import `vant-flow/theme/tailwind.css` after `tailwindcss` and use `provideVfFlow({ injectTheme: false })`. It replaces `vant-flow/theme/tailwind-preset.cjs`. Hosts without Tailwind need no change.
- A form marks a Select or MultiSelect, also in a table row, whose value is not one of its options, and does not submit until it is changed. Options a script sets with `frm.set_df_property` count, also for table columns. Fields without options and read-only fields are not checked.
- A Link field searches when typing pauses for a fifth of a second, so a word is one request instead of one per letter. Results it already has still show at once.
- The text editor (Quill) is downloaded only when a form shows an editable Text Editor, so forms without one load about 500 kB less. Hosts change nothing, unless they pass their own `quill` config with table keys: `keyboard` is now filled in when the `table-better` module is on.
- Vant Flow no longer uses zones. It works the same in hosts with and without zone.js.

### Fixed

- Link and MultiSelect fields in the row editor and in script dialogs give `linkDataSource` the form as `request.frm`. It was empty there.
- Typing quickly in a Text Editor no longer moves the cursor and mixes up the text.
- The text editor uses the toolbar and table settings of `provideVfFlow` also when it is provided on a lazy route. It showed Quill's default toolbar there.
- Without zone.js, values set with `frm.set_value` from a timer or a server answer, and errors found by validation started from code, show at once.
- The camera message of an Attach field appears as soon as the browser refuses or grants access.
- Long text, Code and JSON in a read-only form can be scrolled and copied.

## 5.1.0 - 2026-12-16

### Added

- Fill a field from a linked record. `fetch_from: 'customer.email'` copies `email` of the record chosen in the Link field `customer`, each time another record is chosen by a person or a script. It works in forms, in the rows of a table and in the row editor, and emptying the Link empties the field. Values already saved stay as they are when the form opens. The builder has **Fill From**: pick the Link, then search the linked document's fields by label or name, when the host lists them in `metadata.documents[].fields` as `{ value, label, type }`. Password, file and table fields are never filled.
- `link_config.mapping.record` names where an option keeps its whole record, for hosts whose options only carry an id and a title.

### Changed

- The search box of a paged table sits above the rows, beside the table's label, and is always open. It was behind a magnifier in the footer.

### Fixed

- `frm.set_df_property('fieldname', 'description', text)` changes the text under the field. It was ignored.
- `frm.set_intro(null)` removes the message instead of leaving an empty banner.

## 5.0.0 - 2026-12-15

The version skips 2 to 4, which are older repository tags that were never published to npm.

### Changed

- **Breaking: Angular 22.** The library is built for Angular 22 and needs the matching editors: `ngx-quill` 31, `ngx-monaco-editor-v2` 22 and `monaco-editor` 0.56 to 0.58. Schemas, scripts, inputs and outputs are unchanged. Applications on Angular 20 stay on 1.8.

To upgrade, move the application to Angular 22 with `ng update`, then install `vant-flow@5` with the editor versions above. The Monaco assets stay in `node_modules/monaco-editor/min`.

### Fixed

- Section navigation marks the section in view when the page around the form uses `OnPush`, which is Angular 22's default for new components. It could keep the earlier section marked and log `NG0100` in development.
- The row editor of a table keeps a column's `link_config` and `attach_config`: a Link column there searches like it does elsewhere, and an Attach column keeps its file limits. `TableColumnDef` now types `link_config`.

## 1.8.0 - 2026-12-14

### Added

- A Date field defaulting to `Today`, or a Datetime or Time field defaulting to `Now`, fills in the moment the form opens, in the person's time zone (`Today` on a Datetime means midnight). Form prompts do the same. In the builder, Date, Datetime and Time fields and table columns pick their default from a list (No default, Today or Now, or a fixed value with a date or time picker) instead of typing it.
- Password fields tell browsers what to autofill: `new-password` by default, so a saved sign-in password is not filled into a business form, or the purpose set in the field's `options` (such as `one-time-code`).
- Table pagination for Table and ChildTable fields, worked out in the browser over the rows the form already holds. A field turns it on with `pagination: true` (10 rows a page, or `page_size`), and a host can make it the default with `provideVfFlow({ tablePagination: true })`; `pagination: false` opts a field out. The footer shows `‹ 3 / 50 ›` and the row total, and hides itself when everything fits on one page. Adding a row shows the last page, a failed save shows the page of the first invalid row, and row numbers count across pages. The builder has a Paginate Rows switch and Rows Per Page.
- Search on paged tables. A magnifier beside the pager opens a box that keeps the rows holding every typed word in any visible column, ignoring case and accents. It reads what cells show (Select labels, Link titles) and never searches hidden, Password, Attach or Signature columns. The pager then counts the matches (`8 of 1,250`); row numbers stay those of the whole table. Escape or the clear button ends the search, and adding a row or a failed save clears it. Turn it on with field `searchable: true` or `provideVfFlow({ tableSearch: true })`; the builder has a Search Rows switch.

- `clearVfLinkCaches()` forgets every Link search result and remembered option on the page, and a search still in flight when it runs keeps nothing. Hosts call it when the signed-in person or tenant changes, so one person's lookups are never shown to the next.

### Fixed

- New table rows take their columns' defaults (Today and Now included). Column defaults set in the builder were saved but never applied.
- Screen readers can name every field: each visible label points at its own control (unique ids, also in table rows), controls without a visible label, such as table cells, carry the field label, and controls report required, invalid and their help text. Icon-only buttons (Link open and clear, file download and remove, row edit and remove, signature clear, builder delete) have names.

### Changed

- Table and ChildTable fields in a multi-column section span the whole section, below its columns, instead of being squeezed into one column.

## 1.7.0 - 2026-12-11

### Fixed

- Code fields and the builder's script editor fill their box. The editor was held at 200px inside a taller box, so code looked clipped with empty space below.
- Text Editor saves single spaces as spaces, not `&nbsp;`, so saved text wraps and `{{ placeholders }}` stay readable to templates. Runs of spaces are kept.
- `frm.reset()` resets fields inside steps; it only reset the fields of a one-page form.
- An invalid schema in the builder's Import box shows the library's error toast instead of a browser alert, and preview mode no longer logs every button press to the console.
- The builder offers green and yellow intro banners, and the schema type and MCP validator now accept them (the renderer already drew them).
- A Check field whose default is the text `"0"` or `"false"` starts unticked; any non-empty text used to tick it.

### Added

- **MultiSelect** field: an input-sized box of small removable tokens (first three, then "+N") with a checkbox menu that gets a filter box above eight options; keyboard: arrows, Enter, Backspace, Esc. Stores a list of values. Mandatory means at least one. Values saved as comma or new-line text, or as a JSON list, still load. Allowed as a table column.
- **Code** field: a Monaco editor with syntax highlighting. `options` is the language (`json`, `python`, `sql`, `javascript`, `yaml`, ...). JSON is syntax-checked, JSON/JavaScript/TypeScript/HTML/CSS get a Format button, and the editor grows with its content. Without Monaco set up the field is a monospace text area.
- `frm.call` accepts a host path (`/api/...`) as well as a method name, and `type: 'GET'` sends `args` as query parameters, so form scripts can reach any host endpoint through the host's HTTP setup.
- Code fields can be resized by dragging their bottom edge; double-click it to fit the content again.
- Select and MultiSelect options can carry a label: `value | Label` stores `value` and shows `Label`.
- `frm.set_df_property(field, 'placeholder', text)` changes a field's placeholder at runtime, for example to show an example that suits another field's choice.
- `parseSelectOptions`, `selectOptionLabel`, `toMultiSelectValue`, `codeLanguage`, `isValidCode` and `VF_CODE_LANGUAGES` are exported for hosts.
- `provideVfFlow()` resolves a relative Monaco `baseUrl` against the page, so Monaco's JSON, CSS, HTML and TypeScript workers load (they failed with "Failed to parse URL", which broke formatting and syntax checks).
- The builder offers both fields, keeps options when switching between Select and MultiSelect, and has a language dropdown for Code fields. The MCP server validates, describes and mocks both.
- **Color** field: a swatch and a hex box. Stores `#RRGGBB` in upper case and rejects anything else. Allowed as a table column.
- **Html** fields with `options` are static help: the builder has a Content box for the HTML, the form shows it read-only, and a blank label hides the label row. Without `options` a script fills the field as before.

### Changed

- The library's large files are split by responsibility. The field component is a shell with one component per field family (`components/fields/`), the renderer keeps its pure rules in `renderer-support.ts` with separate table-grid and section-scroll pieces, the property editor shows one panel per selection (`components/builder/properties/`), the builder's preview mode is its own component, and the builder state edits the section tree through `utils/document-tree.ts`. The MCP server's reference text, schema checks and prompt parsing are separate modules. Public APIs and element selectors are unchanged.
- `npm run size:check` runs before every build and fails when a source file passes 500 lines (specs 800).

## 1.6.1 - 2026-12-09

### Fixed

- `frm.set_value` works after the host passes new `initialData` (for example after a save or reload) or a new secret handler. The form rebuilt its values into a new object while the form context kept writing to the old one, so values set from scripts or hosts changed nothing on screen.
- `frm.set_value` emits `formChange` like typing does, so hosts that track unsaved changes see values set from code.
- `frm.set_value` stores values the way the form does: `1`/`0` for Check fields and numbered (`idx`) rows for tables.

## 1.6.0 - 2026-12-09

### Added

- Palette items can be clicked, or focused and added with Enter or Space: the field goes below the selected field, or at the end of the form. `VfBuilderState.addFieldAtSelection(fieldtype)` does the same for scripted tools, which no longer need to simulate a drag.
- Elements marked `vfBuilderActions` inside `vf-builder` are shown in its header, so a host's Save button sits with the builder's controls instead of in a second toolbar.

### Fixed

- The builder canvas shows each field's fieldname, the name scripts and APIs use, instead of its internal id (still shown on hover).
- **Add Section** in the palette adds to its own builder only; it used a page-wide event, which every builder on the page received.

### Changed

- README: refreshed builder screenshot, a customize-mode screenshot, and the header actions slot. The form customization demo puts Save in the builder header.

## 1.5.0 - 2026-12-09

### Added

- Form customization: `composeForm` adds one or more owners' fields and sections on top of a form without changing it, and reports anchors that are gone, names or ids already taken, and customizations made against another revision. `extractCustomization` and `stripCustomization` read an owner's additions back out or remove them. Field anchors use fieldnames.
- `vf-builder` customize mode (`[customize]`, `[customization]`, `(customizationChange)`, `(exitCustomize)`): the original form and other owners' additions are locked, new fields get the owner's fieldname prefix, saved fieldnames are fixed, custom elements carry an owner badge, and form settings, steps, import and export are hidden.

## 1.4.0 - 2026-12-08

### Added

- `secretHandler` makes Password fields host-owned: the typed value goes only to the host's `save` callback and the form keeps a `VfSecretState` (set or not set, optional reference and hint). Works in table cells and row dialogs, drops plain values from initial data and scripts, and shows only set or not set when read-only. Without a handler Password fields behave as before.
- The renderer demo stores its Lab Access Key through a sample secret handler.

## 1.3.0 - 2026-12-08

### Added

- Adaptive section anchors for continuous and guided forms, with active-section tracking, measured overflow and a compact section disclosure in narrow containers.
- A library-powered form-layout showcase covering all four flow/navigation combinations and an importable inspection schema.
- Container-responsive runtime forms: columns stack in narrow panels, headers/actions wrap, and step progress remains usable on small screens.

### Changed

- Refine guided forms with compact progress, local section navigation, Back/Continue controls and focused validation errors. Existing schema settings and script hooks remain supported.
- Simplify builder branding and use compact bordered palette rows, with field-type descriptions in properties.
- Separate form-flow and section-navigation settings; changing flow retains sections, edits and existing step assignments.
- Refresh repository/package READMEs, examples and screenshots.

### Fixed

- Keep navigation available on populated read-only Link fields and preserve read-only control appearance.
- Scope section scrolling/focus to its renderer, track nested scroll containers, and honour reduced motion.
- Omit hidden steps from progress/validation and use the last visible step for submission controls.

## 1.2.0 - 2026-12-04

A modern default look and a reusable design system: theme tokens, a plain-CSS component layer and Tailwind preset that any host can use.

### Added

- Themeable colours. Every colour Vant draws is a CSS variable (`--vf-neutral-*`, `--vf-primary-*`, `--vf-danger-*`, `--vf-success-*`, `--vf-warning-*`, `--vf-info-*`, `--vf-surface`). `provideVfFlow()` adds the defaults and the colour utilities Vant uses, so hosts need no Tailwind changes; override variables to theme it. `vant-flow/theme/tokens.css` and `vant-flow/theme/tailwind-preset.cjs` serve hosts that compile Vant's templates themselves, with `provideVfFlow({ injectTheme: false })`.
- `showVersion` renderer input (default `true`). Set it to `false` to hide the schema version beside the form title.
- A component layer as plain CSS, `vant-flow/theme/components.css`, on new size, type, focus and shadow tokens (`--vf-control-height`, `--vf-radius`, `--vf-font-size` and more). It works without Angular or Tailwind, so other pages can match Vant forms.
- Density and dark presets for any container (`.vf-compact`, `.vf-dark`), and renderer inputs `density` and `sectionStyle`.
- Email and link fields show small open and copy buttons beside their label instead of a text link under the input.

### Changed

- A modern default look: 36px controls with 8px corners and a clear focus ring, 13px sentence-case labels, help text under fields, one form card with sections divided by rules (`sectionStyle="card"` keeps boxed sections), read-only values shown as text with a dash when empty, and no "End of Form" footer. Form headers show the module and description as one plain subtitle.
- Table fields (Table, JSONTable, ChildTable) show their label and required mark above the table, and table headings use sentence case. The form subtitle leaves out text that repeats the title.
- Library templates use only `vf-*` classes. Host styles for `ui-input`, `ui-btn-*` and similar no longer restyle Vant forms; the `ui-*` directives remain for hosts that use those classes in their own pages.
- Templates use the `vf-*` colour scales instead of Tailwind palette colours, and the default colours are the previous palette. Shades that used Tailwind's rose, green, yellow, orange and sky palettes now use the danger, success, warning and info scales (red, emerald, amber and blue by default), a slight shift in a few builder details.
- The `ui-*` classes in the showcase app use the themed colours.
- Changing a field's type in the builder clears a default or options made for the old type, so a Select's default no longer breaks a Date field. Text types keep their default.

### Fixed

- The bundled skill installer works on newer Node versions, which refuse to copy into the directory it had just created.
- The development workspace uses Angular 20.3.36, which includes Angular's recent security fixes. The library's peer range is unchanged; apps should update their own Angular to 20.3.36 or later.

### Upgrading from 1.1

- Nothing is required: `provideVfFlow()` injects the theme. Forms look different by design; pass `sectionStyle="card"` to keep a box per section.
- If your app styled Vant forms through global `ui-input`, `ui-btn-*` or similar rules, move those customisations to `--vf-*` variables; those classes no longer reach Vant's own elements.
- If your app compiles Vant's templates with Tailwind and you prefer to own the CSS, add `vant-flow/theme/tailwind-preset.cjs`, import `vant-flow/theme/tokens.css` and `components.css`, and pass `provideVfFlow({ injectTheme: false })`.

## 1.1.2 - 2026-11-05

### Added

- Portable `vant-flow` agent skill bundled with the npm package, with integration/runtime guidance, generated API contracts, schema examples, and an Angular example. Install it for Codex, Claude, or an explicit skills directory.
- Skill snapshot generation, freshness checks, and installer regression checks through `skills:generate`, `skills:check`, and `skills:test`.
- Attachment and signature fields show a compact amber warning when a stored reference cannot be resolved or an image preview fails. The explanation is available on hover and keyboard focus, including in compact table cells.
- Regression coverage for missing media references, failed previews and uploads, download retries, files sharing a name, stale resolver results, and media uploads inside table-row prompts.

### Fixed

- Background media resolution failures no longer repeatedly invoke the resolver or produce error dialogs. Explicitly choosing download retries a failed resolution.
- Media caches distinguish separate file values with the same filename. Replacing a field value or its resolver resets preview state, and outdated asynchronous results are ignored.
- Signature previews clear the previous canvas image and show capture success only after the image loads. Read-only signatures cannot be cleared.
- Upload handlers returning no stored file are treated as failures; failed signature uploads do not emit a new stored value.
- Media upload and resolution callbacks inside prompts receive the owning form context, including prompts used to edit table rows.

### Documentation

- Documented media warning behavior and the host application's responsibility for storage validation and submission handling while uploads are pending or failed.

## 1.1.1

### Changed

- The README and docs describe Vant Flow on its own terms.
- The rich-text editor's style class is `ql-vf-style`. Override that class if you styled the editor through the previous one.

## 1.1.0

### Added

- Field types: `Url` (remote lookup with autocomplete), `Html` (rendered HTML that scripts inject), `JSONTable` (rows stored with the record) and `ChildTable` (rows of another document type). `Link` now describes a relationship to another document.
- `in_list_view`, `indexed`, `unique` and `virtual` on fields and table columns, and `is_child_table` on documents, so hosts can derive list views and storage from a schema.
- Detached client scripts: the renderer and builder accept a script kept outside the schema (`clientScript`, `detachedClientScript`).
- Runtime metadata typing (`VfRuntimeMetadata`). The builder offers document choices from `metadata.documents` for Link and ChildTable options.
- `frm.is_new()` and further `frm` script API additions, with editor completions and type checking through `registerVfScriptEditorSupport`.
- Host script globals: pass `namespaces` to `registerVfScriptEditorSupport` to get completions and typings for your own script API next to `frm`.
- `provideVfFlow({ linkHref })` shows an "open" button on filled Link fields, pointing wherever your host keeps records.
- `vant-flow/baobab`, an optional entry point with the Baobab Desk preset. Apps that do not import it do not bundle it.
- Compact child table rows, and table cells that can render with their column's schema definition.

### Changed

- Link fields show an open button only when `linkHref` is provided.
- Baobab-specific code moved out of the core entry point into `vant-flow/baobab`. In `1.0.1-baobab.1` it was part of the core: `includeBaobabApi` is now `namespaces: [VF_BAOBAB_SCRIPT_NAMESPACE]`, and `extractBaobabContract` was removed (Baobab derives storage on its server).

### Fixed

- A read-only URL or email field no longer gets a blocking overlay when its runtime `regex` property is unset.
- The library test suite passes again; renderer and property editor specs had fallen behind the components they test.

## 1.0.0

First public release.
