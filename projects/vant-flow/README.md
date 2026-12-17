<div align="center">

# Vant Flow

**A visual form builder and schema-driven renderer for Angular.**

[![npm](https://img.shields.io/npm/v/vant-flow?style=flat-square)](https://www.npmjs.com/package/vant-flow)
[![Angular](https://img.shields.io/badge/Angular-20.3-dd0031?style=flat-square&logo=angular)](https://angular.dev)
[![License](https://img.shields.io/github/license/DonnC/vant-flow?style=flat-square)](LICENSE)

[Quick start](#quick-start) · [Local demo](#try-the-showcase-locally) · [Documentation](https://github.com/DonnC/vant-flow/blob/main/data/docs/README.md) · [Examples](https://github.com/DonnC/vant-flow/blob/main/data/examples) · [Contributing](https://github.com/DonnC/vant-flow/blob/main/CONTRIBUTING.md)

</div>

Build forms visually, store their JSON definitions in your application, and render them with the same Angular components. Add sections, columns, tables, validation and multi-step flows without writing a component for every form.

Your application owns authentication, permissions, persistence and integrations. Vant Flow handles form authoring and interaction.

![Visual builder with field palette, form canvas and property editor](https://raw.githubusercontent.com/DonnC/vant-flow/main/data/screenshots/builder-current.png)

## What you can build

| Capability | Included |
| --- | --- |
| Visual authoring | Drag-and-drop fields, sections, columns, properties, JSON import/export and preview |
| Form layouts | Flat or card sections, section navigation and multi-step forms |
| Inputs | Text, passwords, numbers, dates, selections, links, rich text and display HTML |
| Collections and media | Inline tables, child-table integration, attachments, camera capture and signatures |
| Runtime logic | Conditional visibility, required fields, validation, field events and custom buttons through `frm` |
| Host controls | Read-only/hidden fields, action visibility, runtime metadata and optional script execution |
| Integrations | Host callbacks for remote lookups, linked-record navigation, uploads and private media resolution |
| Styling | CSS tokens, compact/dark presets and reusable UI primitives |
| Optional tooling | AI-assisted scaffolding in the demo, MCP tools and an installable agent skill |

![Runtime form with section navigation and native actions](https://raw.githubusercontent.com/DonnC/vant-flow/main/data/screenshots/renderer-current.png)

## One layout model, four combinations

Sections remain the layout building block. Choose continuous forms or guided steps, then independently enable section navigation.

| Form flow | Section navigation | Behaviour |
| --- | --- | --- |
| Continuous | Off | All sections on one scrolling form |
| Continuous | On | Anchor links jump between visible sections |
| Guided steps | On | Progress between steps; anchors within the current step |
| Guided steps | Off | Back/Continue progression with normal sections |

![Guided form with progress, section anchors and validation-aware navigation](https://raw.githubusercontent.com/DonnC/vant-flow/main/data/screenshots/stepper-current.png)

Runtime forms adapt to their container: columns stack on small screens or in narrow panels, actions wrap, and section links move into an accessible overflow list. Hosts control their surrounding page layout. Tables may scroll horizontally; the visual builder remains a desktop authoring workspace.

<img src="https://raw.githubusercontent.com/DonnC/vant-flow/main/data/screenshots/mobile-current.png" alt="Vant runtime form on a narrow mobile screen" width="390" />

Explore all four combinations at **http://localhost:4300/demo/form-layouts** after starting the demo. Try narrow width, extra sections, Back/Continue and required-field validation. See the [inspection schema](https://github.com/DonnC/vant-flow/blob/main/data/examples/example-form-layouts.json).

## Quick start

### 1. Install

Vant Flow **5.1.0 targets Angular 22**. Its peer dependencies declare Angular core/common `^22.0.4` and CDK `^22.0.0`; use Node.js 22.22.3, 24.15 or 26 and later. Applications on Angular 20 stay on Vant Flow 1.8. See the [package manifest](https://github.com/DonnC/vant-flow/blob/main/projects/vant-flow/package.json) for the editor peer dependencies.

```sh
npm install vant-flow
```

### 2. Register providers and editor assets

```ts
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideVfFlow } from 'vant-flow';

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(), provideVfFlow()]
};
```

Add Monaco's assets and Quill's stylesheet to your application's existing `angular.json` build options. Keep your existing asset/style entries.

```json
{
  "assets": [
    {
      "glob": "**/*",
      "input": "node_modules/monaco-editor/min",
      "output": "assets/monaco-editor"
    }
  ],
  "styles": [
    "src/styles.css",
    "node_modules/quill/dist/quill.snow.css"
  ]
}
```

`provideVfFlow()` installs the default Vant theme. You do not need Tailwind in the host application for the default styling.

On Tailwind CSS 4, import Vant Flow's theme in your stylesheet and turn the installed one off with `provideVfFlow({ injectTheme: false })`. Vant's colours become utilities such as `bg-vf-primary-600`, and your own classes win over Vant's.

```css
@import "tailwindcss";
@import "vant-flow/theme/tailwind.css";
```

### 3. Render a form

```ts
// request-form.component.ts
import { Component } from '@angular/core';
import {
  DocumentDefinition,
  VfRenderer,
  VfRendererButtonEvent,
  VfToastOutlet
} from 'vant-flow';

@Component({
  selector: 'app-request-form',
  standalone: true,
  imports: [VfRenderer, VfToastOutlet],
  template: `
    <vf-renderer
      [document]="schema"
      (formAction)="handleAction($event)"
    ></vf-renderer>
    <vf-toast-outlet></vf-toast-outlet>
  `
})
export class RequestFormComponent {
  schema: DocumentDefinition = {
    name: 'Service Request',
    sections: [{
      id: 'details',
      label: 'Request details',
      columns: [{
        id: 'main',
        fields: [
          { id: 'subject', fieldname: 'subject', fieldtype: 'Data',
            label: 'Subject', mandatory: true },
          { id: 'priority', fieldname: 'priority', fieldtype: 'Select',
            label: 'Priority', options: 'Normal\nHigh', default: 'Normal' },
          { id: 'notes', fieldname: 'notes', fieldtype: 'Text', label: 'Notes' }
        ]
      }]
    }],
    actions: { submit: { label: 'Send request', visible: true } }
  };

  handleAction(event: VfRendererButtonEvent): void {
    // Connect event.action and event.data to your application's save workflow.
    console.log(event.action, event.data);
  }
}
```

An action emits data; it does **not** save it to a backend. Pass `[initialData]` to edit an existing record.

### 4. Add visual authoring

Import `VfBuilder` into your standalone component's `imports`, then bind the same schema:

```html
<vf-builder
  [initialSchema]="schema"
  (schemaChange)="schema = $event"
></vf-builder>
```

Persist `schemaChange` in your own storage. The builder and renderer both use `DocumentDefinition`.

## Core concepts

```mermaid
flowchart LR
    B[Visual builder] --> S[DocumentDefinition JSON]
    S --> A[Your storage / API]
    A --> R[Form renderer]
    D[Record data] --> R
    R --> E[Action + data]
    E --> H[Your application]
```

**Schema and data are separate.** A definition describes fields, layout and actions. Record values enter through `initialData`. Runtime `[metadata]` supplies host context through `frm.metadata`; it is separate from persisted schema metadata.

**The host remains authoritative.** UI visibility and read-only state shape the experience. Validate submitted data and enforce permissions on your server. Client scripts execute JavaScript in the browser and must be treated as trusted code; they are not a security sandbox. Disable them with `[runFormScripts]="false"` where appropriate.

### Runtime scripting and native buttons

`(formReady)` exposes `VfFormContext` to Angular hosts. The same `frm` API is available to form scripts.

```ts
import { VfFormContext } from 'vant-flow';

// Add this method to your Angular component.
configureForm(frm: VfFormContext): void {
  frm.on('priority', (value: string, context: VfFormContext) => {
    context.set_df_property('notes', 'mandatory', value === 'High');
  });

  frm.add_custom_button('Check request', context => {
    context.msgprint('Request checked.');
    return false; // This callback handles the action; suppress formAction emission.
  });
}
```

Bind it from your component with `(formReady)="configureForm($event)"`. Other APIs cover prompts, field values, table rows, step navigation and action state. See the [runtime reference](https://github.com/DonnC/vant-flow/blob/main/data/docs/renderer-architecture.md) and [sample schemas](https://github.com/DonnC/vant-flow/blob/main/data/examples).

### Host-controlled integration points

| Need | Use |
| --- | --- |
| Control fields and actions | `readonly`, `readonlyFields`, `hiddenFields`, `disabledActionButtons`, `hiddenActionButtons` |
| Supply request/user context | `metadata` |
| Own scripts separately from schemas | `clientScript`, builder `detachedClientScript` |
| Load remote Link options | `linkDataSource` or field `link_config` |
| Open a linked record | `provideVfFlow({ linkHref: ... })` |
| Upload attachments/signatures | `mediaHandler` |
| Resolve private media for preview/download | `mediaResolver` |
| Store Password fields securely | `secretHandler` |

#### Password fields and `secretHandler`

Without a handler a Password field keeps a plain string, as before. With one, the typed value goes only to your `save` callback, the input is wiped, and the form keeps a `VfSecretState` (`{ isSet, ref?, updatedAt?, hint? }`) instead. Form data, `formChange`, `formAction`, scripts and read-only views never see the value. A plain string arriving in initial data or from `frm.set_value` is dropped and treated as "set".

```ts
secretHandler: VfSecretHandler = {
  save: async (value, context) => {
    const { ref } = await firstValueFrom(this.http.post<{ ref: string }>('/api/secrets/stage', { value, field: context.fieldname }));
    return { isSet: true, ref };   // the record save binds the reference server-side
  },
  clear: () => ({ isSet: false })  // saving the record with an empty value clears it
};
```

Your handler owns encryption, storage, access control and audit. Send existing secrets to the form as `{ isSet: true }`, never the value. Inside tables, `context.table` gives the column's table field and row index.

The host implements storage and transport. Vant Flow does not supply an identity service, database or approval engine. Field metadata such as `unique` and `indexed` does not create database constraints.

### Theming

Override RGB-channel CSS tokens globally or inside a container:

```css
:root {
  --vf-primary-600: 22 137 90;
  --vf-primary-50: 232 246 239;
  --vf-control-height: 36px;
  --vf-radius: 8px;
}
```

Use `.vf-compact` / `.vf-dark` on a container, or renderer `density="compact"` and `sectionStyle="card"`. Host pages can reuse `vant-flow/theme/tokens.css` and `vant-flow/theme/components.css`, or Angular primitives from `VfUiPrimitivesModule`. See the [package integration guide](https://github.com/DonnC/vant-flow/blob/main/projects/vant-flow/skills/vant-flow/references/integration.md#theming).

## Pages

`vf-page` shows a page instead of a form: numbers, lists, links, text and HTML in a grid, with no record and nothing to submit. Use it for an app's home or a dashboard.

```ts
page: VfPageDefinition = {
  name: 'task-home', title: 'Task',
  blocks: [
    { id: 'b1', fieldname: 'overdue', type: 'Number', label: 'Overdue', settings: { target: '/tasks?overdue', tone: 'danger' } },
    { id: 'b2', fieldname: 'next', type: 'List', label: 'Next 5', width: 'half', depends_on: 'doc.overdue > 0' },
    { id: 'b3', fieldname: 'rate', type: 'Number', label: 'USD rate' },
  ],
  client_script: `
    frm.on('refresh', async () => {
      const rate = await frm.cache('usd-rate', () => frm.call({ method: '/api/rates/usd', type: 'GET' }), { minutes: 10 });
      if (rate.success) frm.set_value('rate', rate.message);
    });`,
};
```

```html
<vf-page [page]="page" [dataSource]="load" (open)="go($event)" />
```

- **Blocks:** `Text` (as a heading, subheading, subtitle or normal text), `Spacer`, `Html`, `Number`, `List`, `Shortcut` and `Links`. `width` is `quarter`, `third`, `half` or `full`; blocks stack on narrow screens. Add your own with `provideVfFlow({ pageBlocks })`; the component reads what to show from `inject(VF_PAGE_BLOCK)`.
- **Data:** `dataSource` gets every block that needs data in one call and answers by fieldname with `{ value }` or `{ error }`. A Number shows a number or `{ value, note, tone, target }`; a List shows `{ label, description, badge, target }` rows, or `{ rows, target }` to add a **See all** link. A Shortcut is a tile that opens its `target`; with a `count` text such as `{} open` it shows its number too.
- **Scripts:** the same `frm` as in a form. `set_value` sets what a block shows and wins over data that arrives later, `set_df_property` changes or hides a block, `frm.on('overdue', value => ...)` runs when its value arrives, and `frm.refresh_link('overdue')` loads it again. Calls about validation, steps and saving have nothing to act on.
- **Live data:** when your server says something changed, call `page.changed(block => block.settings?.document === 'Task')`. The page asks `dataSource` for those blocks again. Bursts are merged, a hidden tab waits until it is seen, and a failed refresh keeps what is on screen. For data nobody announces, give a block `settings.refresh_every` in seconds. A block that a script fills gets a `<fieldname>_refresh` event instead: `frm.on('rate_refresh', ...)`.
- **Editing:** `<vf-page-builder [page]="page" [dataSource]="load" (pageChange)="draft = $event">` edits the page in place: drag or use the arrow keys to move blocks, press one to set it up. Buttons you put inside it, such as Done, show in its header. HTML, conditions and scripts are offered only with `[allowCode]="true"`; check that on your server too, because this only hides them. A block type lists its own settings as form fields in `settings`; `untitled` leaves out the label, and `rows` offers **Add** on the block for a setting that is a table.
- **Opening:** `(open)` gives the `target` of a pressed number, row or link. Call `event.preventDefault()` to navigate inside your application.
- **Safety:** `Html` blocks and scripts run as written. Only let people you trust with code write them.

## Cache answers in scripts

`frm.cache(name, load, { minutes })` runs `load` once and reuses its answer, in forms and pages. It keeps answers for 5 minutes unless you say otherwise, and everything that asks while it loads shares the one request. Failures are not kept.

```js
const rate = await frm.cache(['rate', currency], () => frm.call({ method: '/api/rates', args: { currency }, type: 'GET' }), { hours: 1 });
frm.clear_cache(['rate', currency]); // this answer
frm.clear_cache(['rate']);           // every rate
```

Use a list as the name when the answer depends on something. Answers stay in memory until the tab reloads. Call `clearVfLinkCaches()` when the signed-in person changes; it clears these too.

## Try the showcase locally

```sh
git clone https://github.com/DonnC/vant-flow.git
cd vant-flow
npm ci
npm start -- --port 4300
```

Open **http://localhost:4300**. Start with the [form layouts showcase](http://localhost:4300/demo/form-layouts). The standalone [builder](http://localhost:4300/demo/builder-host-controls) and [renderer](http://localhost:4300/demo/renderer-host-controls) examples work without AI credentials.

| Command | Purpose |
| --- | --- |
| `npm start` | Demo app; source imports resolve to the local library |
| `npm run dev` | Library watch build and demo app |
| `npm run dev:proxy` | Demo, library watcher and persistence/AI proxy |
| `npm run build` | Production library package |
| `npm run test:all` | Library, demo and MCP test suites |
| `npm run skills:check` | Check bundled skill references |

Admin/user persistence flows use the demo proxy on port 3002. Follow the [proxy setup](https://github.com/DonnC/vant-flow/blob/main/examples/vant-flow-demo/proxy/README.md) for those flows and optional AI providers. Form building and rendering do not require an AI service. Keep provider keys on the server.

## Agent skill and MCP

The npm package includes a [portable agent skill](https://github.com/DonnC/vant-flow/blob/main/projects/vant-flow/skills/vant-flow/SKILL.md) with integration guidance, runtime contracts and examples. After installing `vant-flow`, choose one destination:

```sh
node node_modules/vant-flow/skills/install.mjs --provider codex
# Or:
node node_modules/vant-flow/skills/install.mjs --provider claude
# Or a provider-neutral destination:
node node_modules/vant-flow/skills/install.mjs --dest .agents/skills
```

The installer refuses to overwrite an existing skill. Review and merge updates deliberately. Skills need no API key or MCP server.

The separate [MCP package](https://github.com/DonnC/vant-flow/blob/main/projects/vant-mcp/README.md) offers schema tooling for compatible clients. It is optional; see the [MCP architecture](https://github.com/DonnC/vant-flow/blob/main/data/docs/mcp-architecture.md).

## Documentation and examples

| Resource | Contents |
| --- | --- |
| [Documentation index](https://github.com/DonnC/vant-flow/blob/main/data/docs/README.md) | Guides by task and contributor area |
| [Renderer](https://github.com/DonnC/vant-flow/blob/main/data/docs/renderer-architecture.md) | Inputs, outputs, scripts and host integration |
| [Builder](https://github.com/DonnC/vant-flow/blob/main/data/docs/builder-architecture.md) | Authoring state and layout behavior |
| [Architecture](https://github.com/DonnC/vant-flow/blob/main/data/docs/architecture-overview.md) | Library, demo and tooling boundaries |
| [Field service work order](https://github.com/DonnC/vant-flow/blob/main/data/examples/field-service-work-order.json) | Multi-step operational form |
| [Onboarding](https://github.com/DonnC/vant-flow/blob/main/data/examples/example-stepper-onboarding.json) | Stepper example |
| [Signatures and attachments](https://github.com/DonnC/vant-flow/blob/main/data/examples/example-signature-attach.json) | Media integration example |

## Contributing

See [CONTRIBUTING.md](https://github.com/DonnC/vant-flow/blob/main/CONTRIBUTING.md) for setup, checks and contribution guidance. Report bugs or discuss features through [GitHub issues](https://github.com/DonnC/vant-flow/issues).

[MIT](https://github.com/DonnC/vant-flow/blob/main/LICENSE) © DonnC
