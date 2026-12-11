# Repo Map

## Library

- `projects/vant-flow/src/lib/models/document.model.ts`
  Source of truth for field types, schema contracts, action config, media contracts, and link contracts.
- `projects/vant-flow/src/lib/components/form-field.component.ts`
  Field shell: label, help, validation visuals and the simple inputs. It provides `VF_FIELD_HOST` to the field families.
- `projects/vant-flow/src/lib/components/fields/`
  One component per field family (Link/Url, Attach, Signature, Text Editor/Html, Code, MultiSelect, Secret, Color) plus `media-state.ts` and `link-options.ts`.
- `projects/vant-flow/src/lib/components/form-renderer/form-renderer.component.ts`
  Form lifecycle, stepper navigation and action emission. Pure rules (defaults, packing, validation, depends-on) live in `renderer-support.ts`; table grids in `table-grid.component.ts`; section scrolling in `section-scroller.ts`.
- `projects/vant-flow/src/lib/utils/document-tree.ts`
  Immutable edits to the section tree for flat and stepper forms.
- `projects/vant-flow/src/lib/services/form-context.ts`
  `frm` runtime API for scripts, runtime state, dynamic actions, prompts, links, and step control.
- `projects/vant-flow/src/lib/services/builder-state.service.ts`
  Builder schema mutations, field naming, sections, steps, columns, and table-column authoring.
- `projects/vant-flow/src/lib/components/builder/*`
  Authoring shell, property editor, field palette, script editor, and preview integration.
- `projects/vant-flow/src/public-api.ts`
  Public export surface. Review when adding reusable library contracts or components.

## Example App

- `examples/vant-flow-demo/src/app/demo-pages/*`
  Real host usage across landing, admin, builder, renderer, and user flows.
- `examples/vant-flow-demo/src/app/core/services/*`
  AI scaffolding, mock storage, and demo media integration examples.
- `examples/vant-flow-demo/proxy/*`
  Demo backend and AI/MCP proxy behaviors.

## Docs And Samples

- `README.md`
  Main product-level usage, integration examples, and feature documentation.
- `data/docs/architecture-overview.md`
  Cross-platform architecture.
- `data/docs/builder-architecture.md`
  Authoring-side details.
- `data/docs/renderer-architecture.md`
  Runtime-side details.
- `data/examples/*.json`
  Real schema examples for regression checks and feature discovery.

## MCP

- `projects/vant-mcp/*`
  AI helper tooling for schema generation and validation. Touch this when a schema contract change also affects AI-assisted tooling.
