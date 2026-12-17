# Vant Flow AI Rules

Use the repo-local skills in `.codex/skills` for all substantial work in this repository.

For application integration, start with the portable [vant-flow skill](projects/vant-flow/skills/vant-flow/SKILL.md). It ships in the npm package. Regenerate its source-derived references with `npm run skills:generate` after API, docs, or example changes; `npm run skills:check` detects stale snapshots.

## Skill Routing

- Use [vant-flow-core](./.codex/skills/vant-flow-core/SKILL.md) before changing platform behavior or when repo context is needed.
- Use [vant-flow-add-field](./.codex/skills/vant-flow-add-field/SKILL.md) for new field types, new field props, or changes that cross schema, builder, renderer, and runtime behavior.
- Use [vant-flow-runtime](./.codex/skills/vant-flow-runtime/SKILL.md) for `VfRenderer`, `VfFormContext`, `frm` APIs, validation, actions, link loading, media hooks, and host integration behavior.
- Use [vant-flow-builder](./.codex/skills/vant-flow-builder/SKILL.md) for builder state, palette, property editor, script editor, schema import or export, and preview metadata behavior.
- Use [vant-flow-testing](./.codex/skills/vant-flow-testing/SKILL.md) whenever behavior changes or tests are touched.

## Project Rules

- Reuse first: before adding a component, prop, helper or field type, check what vant-flow already offers (field types, `placeholder`, `depends_on`, `frm.set_df_property`, scripts, `field-options.ts` helpers, theme tokens) and extend it. A new avenue is a last resort, and the change says why the existing feature could not do it.
- Keep files small: source files stay at or under 500 lines and specs under 800 (`npm run size:check`, run before every build). Split by responsibility before a file reaches the limit: a component per panel or field family with `templateUrl`/`styleUrl` files, pure rules in plain helper modules (`renderer-support.ts`, `document-tree.ts`), shared state through an injection token or a small injectable. Never split a file into numbered parts or move code only to pass the check.
- Preserve the schema-driven architecture around `DocumentDefinition`.
- Keep builder authoring and runtime execution in sync.
- Keep host-owned concerns in host-controlled surfaces instead of hardcoding them into the library.
- Update the relevant specs for any behavior change.
- A feature is finished when everything that describes it is: `README.md` (the package's copy is generated from it), `data/docs/*`, `data/examples/*`, the [portable skill](projects/vant-flow/skills/vant-flow/SKILL.md) and the MCP server's reference in `projects/vant-mcp/src/docs.ts`. Search them for statements the change makes untrue. Then run `npm run skills:generate`; `npm run skills:check` fails when a copy is old or a field or block type is missing.

See [vant-flow-rules](./.codex/rules/vant-flow-rules.md) for the expanded repo playbook.
