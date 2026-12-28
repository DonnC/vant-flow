# Runtime recipes and troubleshooting

## Scripts and lifecycle

Register handlers with `frm.on('refresh', (_value, frm) => { ... })` or `frm.on('fieldname', (value, frm) => { ... })`. Use `get_value`, `set_value`, `has_field`, `set_df_property`, and `set_section_property`; `set_df_property` reaches label, placeholder, options (Select/MultiSelect choices, the Code language), hidden, read_only and mandatory at runtime; inspect generated signatures for overloads and return types. Event handlers may perform asynchronous work, but do not assume every lifecycle dispatch awaits promises: inspect the dispatcher before depending on ordering.

`frm.is_new()` currently checks `metadata.document_id` and `metadata.document_name`; loading field data alone does not identify a saved record. Hosts must pass the identity. `frm.set_readonly(true)` controls form interaction. Server permissions must still protect writes.

`frm.call({ method, args, type })` reaches the host: a method name posts to `/api/method/<name>`; a path starting with `/` or a full URL is used as given; `type: 'GET'` or `'DELETE'` sends `args` as query parameters, and `'POST'` (the default), `'PUT'` or `'PATCH'` sends them as the JSON body. It never throws: it resolves `{ success, message, error }`. Prefer it to raw `fetch` in scripts, since the host's HTTP interceptors apply.

`frm.metadata` is runtime host context, distinct from `document.metadata`. Possible host-defined values include user, tenant, permissions, lifecycle, and application helpers; none are automatically authenticated by Vant. Handle missing metadata in scripts.

```javascript
frm.on('refresh', (_value, frm) => {
  if (!frm.is_new()) frm.set_readonly(true);
  if (frm.metadata?.permissions?.canViewCost === false) {
    frm.set_df_property('cost', 'hidden', true);
  }
});
```

Actions use `set_button_action`, `set_button_property`, `set_button_label`, and custom buttons. Dialog helpers include `msgprint`, `confirm`, `prompt`, and `throw`; consult signatures instead of assuming native browser dialog return values. Use the step APIs for navigation, and validate hidden/skipped-step behavior when modifying a stepper.

## Links and tables

Supply `linkDataSource` to resolve host-backed choices and `linkRequestObserver` for request state. Configure id/title mappings intentionally: persisted identity and readable display are different concerns. `provideVfFlow({ linkHref })` supplies the selected record's open-link destination; return null to hide it. Encode route segments and verify read-only link navigation. Link results and picked options are cached page-wide; call `clearVfLinkCaches()` when the signed-in person or tenant changes.

Use `set_filter` and `refresh_link` when dependencies change. Investigate pending promises, change detection, clipping, and mappings before introducing host-side DOM workarounds.

For table rows, verify configured column types/options, compact grid display, row-dialog editing, validation, packed row data, and reload behavior together. `add_row`/`remove_row` change runtime rows; persistence belongs to the host. Media, secret and link callbacks inside row prompts receive the owning form context.

## Answers, highlights and copies

- `frm.cache(name, load, { minutes })` runs `load` once and shares its answer in forms and pages; `frm.clear_cache(name)` forgets it. Use a list as the name when the answer depends on something.
- `text_highlights: ['placeholder']` on Data, Text and Text Editor marks `{{ name }}`; hosts add named patterns with `provideVfFlow({ textHighlights })`.
- `copyRecord`, `copyForm`, `readCopied`, `copyableValues` and `pasteForm` copy records and forms; `no_copy` keeps a field out.
- `script_api` on a Code field suggests `frm` and the host's names while typing.
- A Select or MultiSelect value that is not offered blocks submit. Options set with `frm.set_df_property` count.

## Media

`mediaHandler(payload, context)` receives a File or signature data and returns a string, stored-media object, or null. The host should return a usable storage reference and reject failed uploads. `mediaResolver(media, context)` resolves preview/download URLs; honor `context.action`, host authentication, and private-file access.

Unresolvable references and failed image previews show amber warnings. Preview failures are remembered; download explicitly retries. Changing the value/resolver clears preview state. Signature success requires a loaded image. A warning does not itself change required-field validation or prevent workflow submission; hosts enforce storage completeness.

## Secrets

`secretHandler` (`VfSecretHandler`: `save(value, context)`, optional `clear(context)`) makes Password fields host-owned. The typed value goes only to `save`; the form value becomes a `VfSecretState` (`isSet`, optional `ref`, `updatedAt`, `hint`) or `''` when unset, in top-level fields, table cells and row dialogs (`context.table` gives `{ fieldname, rowIndex }`). Plain strings from initial data or `frm.set_value` are dropped and count as set; required checks treat `''` as missing; regex checks skip stored secrets. Read-only forms show only set or not set. Without a handler nothing changes. The host must encrypt, authorize and audit; never send a stored value back to the form.

## HTML content policy

Html, Text Editor content and Html page blocks pass through vant-flow's `cleanHtml` before Angular innerHTML: scripts, frames, objects, `<style>`, form controls, `on*` handlers, script links and inline styles with `url(...)` or `position: fixed` are removed; other inline styles stay. It is not a sandbox. Inserting a script tag with innerHTML also does not establish a supported JavaScript execution lifecycle. Keep behavior in form scripts or host components instead of promising that arbitrary embedded scripts will execute.

## Monaco and API discovery

Use `registerVfScriptEditorSupport` and its returned `dispose()` rather than duplicating the frm catalog. The generated reference includes actual completion insert text. Preserve snippet insertion rules and configure Tab handling on the Monaco editor; simply showing a completion list does not guarantee snippet expansion.

Host globals use `namespaces` with `VfScriptNamespace` completion and declaration objects. Registering editor types does not inject executable globals at runtime; supply the real implementation separately. Dispose registrations when the editor is destroyed.

If the editor is blank or short, check asset URLs/worker configuration, container height through every flex ancestor, resize/layout calls, and console errors. Do not resolve an asset error by silently replacing the editor with a textarea.
