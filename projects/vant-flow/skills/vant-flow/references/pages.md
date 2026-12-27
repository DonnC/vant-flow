# Pages

`vf-page` renders a `VfPageDefinition`: blocks in a grid, in reading order, with an optional `client_script`. The example is `examples/schemas/example-page.json`; exact types are in `contracts.md`.

## Blocks

Every block has `id`, a unique `fieldname`, `type`, `label`, `width` (`quarter`, `third`, `half`, `two_thirds`, `three_quarters`, `full`), and `settings`.

| Type | Shows | Settings |
| --- | --- | --- |
| `Text` | `options` as text; `style` is `heading`, `subheading` or `subtitle` | `style` |
| `Spacer` | Empty room | `size`: `small` or `large` |
| `Number` | A value or `{ value, note, tone, target }` | `target`, `tone`, `refresh_every` |
| `List` | Rows of `{ label, description, badge, target }`, or `{ rows, target }` for **See all** | `target`, `empty`, `refresh_every` |
| `Shortcut` | A tile that opens `target`; with `count` such as `{} open`, its number too | `target`, `count`, `tone`, `refresh_every` |
| `Links` | Fixed links from `settings.links` | `links` |
| `Html` | `options` as HTML, cleaned like an Html field (scripts and handlers removed, inline styles kept) | |

Add or extend types with `provideVfFlow({ pageBlocks })`. An entry with a built-in `type` changes that one, for example its `settings` fields. A component reads its block, value, loading and error from `inject(VF_PAGE_BLOCK)`. Set `loads` when it needs data, `untitled` when it has no label, `rows` when a setting is a table people add to, and `code` when it holds HTML or scripts.

## Data

`[dataSource]` receives all blocks that need data in one call and answers by fieldname with `{ value }` or `{ error }`; a fieldname it leaves out waits for a script. Scripts use `frm.set_value('rate', ...)`, `frm.on('overdue', ...)`, `frm.set_df_property`, `frm.refresh_link('rate')` and `frm.cache(name, load, { minutes })`. A script's value wins over one that arrives later.

When the server says data changed, call `page.changed(block => block.settings?.document === 'Task')` on the `VfPage`. Bursts are merged and hidden tabs wait. Use `refresh_every` (seconds, at least 5) only for data nobody announces.

`(open)` gives the pressed `target`; call `event.preventDefault()` to route inside the host.

## Editing

`vf-page-builder` edits a page in place and emits whole pages through `(pageChange)`; the host saves them. `[linkDataSource]` fills Link settings and receives the settings form as `frm`. `[allowCode]` only hides HTML, scripts and conditions, so check the right to write them on the server. `[offer]` limits **Add block** to the types named; `[pageSettings]="false"` hides Page settings when the host keeps the title and script. `[palette]="true"` replaces the Add block menu with a pane on the left: the blocks, and first any `[presets]` (`VfPageBlockPreset`: a `label`, a `group` heading and the `block` to add), each dragged onto the page where it should go or pressed to add at the end. A preset is added as it is and selected; a plain block kind opens its settings first.
