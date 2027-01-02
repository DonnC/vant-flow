# Field Capability Matrix

## All Current Field Types

- `Data`
- `Select`
- `MultiSelect`
- `Url`
- `Link`
- `Check`
- `Int`
- `Text`
- `Date`
- `Float`
- `Currency`
- `Percent`
- `Duration`
- `Color`
- `Password`
- `Button`
- `Text Editor`
- `Html`
- `Code`
- `Table`
- `JSONTable`
- `ChildTable`
- `Datetime`
- `Time`
- `Signature`
- `Attach`

## Fields With Dedicated Config Objects

- `Link`
  Uses `link_config` for endpoint, mapping, filters, method, paging, and caching behavior.
- `Attach`
  Uses `attach_config` for camera capture and field-specific attachment behavior.
- `Signature`
  Uses runtime media hooks even though its schema contract is simpler than `Attach`.
- `Table`
  Uses `table_fields` and compact row rendering plus row-detail editing.

## Fields Requiring Special Runtime Handling

- `Select` / `MultiSelect`
  Options are `value` or `value | Label` lines, parsed only by `utils/field-options.ts` (`parseSelectOptions`). Do not split options by hand.
- `MultiSelect`
  Stores a string list. `toMultiSelectValue` normalizes text, JSON lists and arrays in the renderer, `frm.set_value`, `frm.reset` and the field. Mandatory means a non-empty list. Allowed in tables (row editor). UI: control-height token box (3 tokens + "+N"), checkbox menu, filter above 8 options; reuse this pattern for any future multi-value picker.
- `Html`
  With `options` it is static help: the content renders read-only and a blank label hides the label row. Without `options` a script fills it and the value is stored like text. Hosts may drop static Html from stored payloads.
- `Color`
  Swatch plus hex input (`fields/color-field.component.ts`); stores `#RRGGBB` in upper case and validates with `VF_COLOR_PATTERN`. Allowed in tables.
- `Code`
  Monaco editor; `options` is the language. Falls back to a textarea when `NGX_MONACO_EDITOR_CONFIG` is absent. JSON is syntax-checked by `isValidCode` in both the field and renderer validation. Not offered as a table column.

- `Check`
  Normalizes values to `1` or `0`.
- `Link`
  Supports async search, full-object selection, filters, caching, and refresh signals.
- `Text Editor`
  Uses Quill and needs readonly HTML cleanup.
- `Table`
  Owns row normalization, child validation, compact cells, and row-detail prompts.
- `Signature`
  Owns canvas drawing, optional media persistence, and preview restoration.
- `Attach`
  Owns file validation, drag-drop, optional camera capture, media persistence, preview, and download.
- `Button`
  Triggers runtime behavior rather than storing a submission value.

## Field Changes That Usually Need Extra Attention

- New async fields
- Fields that store objects instead of primitives
- Fields allowed inside `Table`
- Fields with binary or media data
- Fields that affect validation semantics
- Fields that introduce new host integration hooks
