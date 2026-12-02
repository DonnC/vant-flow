# 🌊 Vant Flow
Form builder designed to bridge the gap between static JSON schemas and complex business logic. It allows developers to render fully functional, reactive forms from a database and execute sandboxed JavaScript "Client Scripts" to handle dynamic behavior—all without needing to redeploy the frontend

![admin](data/screenshots/admin.png)

## 💡 Core Philosophy: "Logic in Motion"

In traditional enterprise apps, a simple change (like hiding a field based on a new regulation) requires a full CI/CD cycle. **Vant Flow** changes the game:

1. **Metadata is King**: Define fields, validations, and layouts in JSON.
2. **Logic is Dynamic**: Write "Client Scripts" stored in your database.
3. **Security is Absolute**: Scripts run in a **Hardened Sandbox** using JS Proxies. They can manipulate the form, but they cannot "escape" the enclave to access dangerous browser globals.

### Why "Vant Flow"?

* **Vant**: Derived from *Vantage* and *Avant*. It represents a superior architectural position—giving you a vantage point over your application's logic—and an "avant-garde," modern approach to development.
* **Flow**: Represents the seamless movement of logic. Logic isn't hardcoded; it *flows* from your backend to the UI, allowing the form to react and evolve in real-time.

---

## 🌟 Features

* **Visual IDE**: Drag-and-drop builder for complex form layouts with collapsible property management.
* **Stepper Flow**: Native support for multi-step onboarding and wizard-style forms with global validation.
* **High-Performance Renderer**: JSON-driven rendering with sub-second initialization and reactive column visibility.
* **Client Scripting**: Powerful JavaScript API (`frm`) with Monaco Editor intellisense, executed in a secure Proxy-based sandbox.
* **Modern Stack**: Built with Angular Signals, Standalone Components, and Tailwind CSS.
* **Rich Components**: Signature pads, file attachments, recursive tables, and text editors.
* **Enhanced Tables**: Support for any field type as a column with specialized compact rendering (previews for attachments, text editors, and signatures).
* **Shared UI Primitives**: Reusable Vant-styled buttons, inputs, selects, labels, switches, and badges exposed for internal consistency and host-app extension.

---

## 🚀 Getting Started

### 1. Installation

```bash
npm install vant-flow

```

### 2. Configure the Library

In your `app.config.ts`, add the `provideVfFlow()` provider:

```typescript
import { ApplicationConfig } from '@angular/core';
import { provideVfFlow } from 'vant-flow';

export const appConfig: ApplicationConfig = {
  providers: [
    // ... other providers
    provideVfFlow()
  ]
};
```

---

## 🛠️ API Reference

### Configuration Options (`VfFlowConfig`)

`provideVfFlow` accepts an optional configuration object to customize the internal editors.

```typescript
provideVfFlow({
  monaco: {
    baseUrl: 'assets/monaco-editor/vs', // Path to Monaco assets
    defaultOptions: { automaticLayout: true }
  },
  quill: {
    theme: 'snow',
    modules: {
      toolbar: [['bold', 'italic'], ['link', 'image']]
    }
  }
})
```

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `monaco` | `NgxMonacoEditorConfig` | _Sensible Defaults_ | Configures the Monaco Editor used in Script Editor. |
| `quill` | `QuillConfig` | _Rich-text Defaults_ | Configures the Quill Editor with `quill-table-better` support. |

### Core Components

| Component | Selector | Description |
|-----------|----------|-------------|
| `VfBuilder` | `vf-builder` | The full visual IDE for designing forms. Supports `[initialSchema]` and `(schemaChange)`. |
| `VfRenderer` | `vf-renderer` | The form renderer. Supports `[document]`, `(formReady)`, and `(formAction)`. |
| `VfToastOutlet` | `vf-toast-outlet` | Notification host for `VfUtilityService` toasts. |

### Shared UI Primitives

Vant Flow now exposes a lightweight internal design-system layer through `VfUiPrimitivesModule`. It keeps the builder, renderer, and prompt surfaces visually aligned and gives host apps a stable way to opt into the same look.

```typescript
import { VfUiPrimitivesModule } from 'vant-flow';
```

You can use either the existing `ui-*` class API or the new primitive attributes:

```html
<button vfButton="primary">Save</button>
<button vfButton="secondary" vfButtonSize="sm">Cancel</button>
<input vfInput placeholder="Search..." />
<textarea vfTextarea></textarea>
<select vfSelect></select>
```

Vant also now uses reusable builder-facing components internally for repeated control patterns such as segmented option selection and settings toggles. These are exposed as `VfChoiceGroup` and `VfToggleCard`.

In practice, the current Vant visual language is best described as:
- A custom Tailwind-based design system
- Built for enterprise form workflows
- Soft-surface, high-clarity, modern admin UI rather than a generic component kit

### Theming

Vant's colours are CSS variables. `provideVfFlow()` adds the defaults, which reproduce Vant's own look, plus the colour utilities its templates use, so nothing else is needed. To theme Vant, override any variable on `:root`, a theme class or a container. Values are RGB channels, so opacity variants keep working:

```css
:root {
  --vf-primary-600: 22 137 90;  /* buttons, active states */
  --vf-primary-50: 232 246 239; /* tinted backgrounds */
  --vf-surface: 255 255 255;    /* cards and inputs */
}
```

Scales: `--vf-neutral-*`, `--vf-primary-*`, `--vf-danger-*`, `--vf-success-*`, `--vf-warning-*` and `--vf-info-*` (steps 50 to 950), plus `--vf-surface`. The defaults are in `vant-flow/theme/tokens.css`.

Vant also ships its component layer as plain CSS, `vant-flow/theme/components.css` (`vf-control`, `vf-label`, `vf-help`, `vf-error-text`, `vf-btn` with `--primary`, `--danger`, `--ghost` and `--sm`, `vf-card`, `vf-section`, `vf-badge`, `vf-switch`). It needs no Angular or Tailwind, so other pages and apps can match Vant forms by importing `tokens.css` and `components.css`.

Size, type and shape are tokens too: `--vf-control-height` (36px), `--vf-radius` (8px), `--vf-radius-lg`, `--vf-font-family`, `--vf-font-size`, `--vf-font-size-label`, `--vf-focus-ring` and `--vf-shadow`. Two presets apply to any container: `.vf-compact` (or `data-vf-density="compact"`) for 32px controls, and `.vf-dark` (or `data-vf-theme="dark"`) for dark surfaces. The renderer also takes `density="compact"` and `sectionStyle="card"` (flat sections with dividers are the default).

Hosts that compile Vant's templates with their own Tailwind can use the same colours in their pages with `presets: [require('vant-flow/theme/tailwind-preset.cjs')]`, import `vant-flow/theme/tokens.css`, and pass `provideVfFlow({ injectTheme: false })`.

### Core Services

| Service | Description | Key Methods |
|---------|-------------|-------------|
| `VfFormContext` | The `frm` API context for client scripts. | `set_value`, `get_value`, `msgprint`, `call` |
| `VfUtilityService` | Global utilities for UI feedback. | `toast()`, `alert()`, `confirm()`, `freeze()` |
| `VfBuilderState` | Central state for the builder. | `document`, `selectedField` |

---

## 📜 Client Scripting Example (`frm`)

Vant Flow exposes a scripting API built around the Angular lifecycle.

```javascript
frm.on('refresh', (frm) => {
    frm.set_intro('Welcome to the premium form', 'blue');
    
    // Toggle field visibility dynamically
    if (frm.get_value('status') === 'Approved') {
        frm.set_df_property('batch_id', 'read_only', true);
        frm.set_df_property('batch_id', 'reqd', true); // alias of mandatory
    }
});

frm.on('quality_score', (val, frm) => {
    if (val < 80) {
        frm.msgprint('Warning: Score is below threshold', 'warning');
    }
});

```

---

### Enhanced Table Interaction
The `set_df_property` method now supports targeting columns within a table by providing a fourth argument:

```javascript
// Target a top-level field
frm.set_df_property('email', 'read_only', true);
frm.set_df_property('email', 'reqd', true); // alias of mandatory

// Target a column within a table
frm.set_df_property('items_table', 'options', '.pdf,.jpg', 'attachment_col');
frm.set_df_property('items_table', 'hidden', true, 'rate_col');
```

### Regex Presets And Action Gating

`Data` fields can keep using raw regular expressions, but common presets now work too. Set `regex` to values like `Email`, `Url`, `Phone`, `Slug`, or `Alphanumeric`.

- `Url` values render with an "Open ..." helper link in editable and readonly experiences.
- `Email` values render with a mailto helper link.
- Button actions can now `await frm.prompt(...)` inside `frm.add_custom_button(...)` or `frm.set_button_action(...)` and return `false` to stop host emission when validation or a reason prompt fails.

### Link Field Data Sources

`Link` fields can behave as autocomplete lookups backed by a remote endpoint. Unlike `Select`, a `Link` field stores the full selected object in form data.

```json
{
  "id": "f_item",
  "fieldname": "item",
  "fieldtype": "Link",
  "label": "Item",
  "link_config": {
    "data_source": "/api/items/search",
    "mapping": {
      "id": "id",
      "title": "item_name",
      "description": "item_description"
    },
    "filters": {
      "category": "Voucher"
    },
    "method": "GET",
    "cache": true,
    "min_query_length": 1
  }
}
```

```javascript
frm.on('category', (val, frm) => {
    frm.set_filter('item', { category: val });
    frm.refresh_link('item');
});
```

Use the renderer `[linkDataSource]` input when the host app needs custom transport, auth, or caching behavior. `Select` remains the right field type for fixed/manual option lists.

**Contract Notes**:
- The endpoint can return an array directly, or an object containing the array under `results_path`, `results`, `items`, or `data`.
- `mapping.id`, `mapping.title`, and `mapping.description` support nested dot-paths such as `record.id` or `profile.display_name`.
- `results_path` also supports nested dot-paths such as `payload.data.items`.
- Built-in `GET` requests send `q`, `limit`, `fieldname`, `fieldtype`, and filters as `filters.<key>=<value>` by default.
- Built-in `POST` requests send `{ q, limit, fieldname, fieldtype, filters }` by default.

### Injected Metadata

Developers can pass runtime host data into client scripts using the renderer `[metadata]` input. This data is exposed as `frm.metadata`, making it useful for preview/testing, role-based rules, or client-side context that should not be stored in the schema itself.

> [!IMPORTANT]
> `[metadata]` is runtime-only host data. It is separate from `DocumentDefinition.metadata`, which is persisted with the schema.

```html
<vf-renderer
  [document]="invoiceSchema"
  [metadata]="{
    currentUser: { name: 'Alice', role: 'Manager' },
    inspectionMode: 'strict'
  }"
></vf-renderer>
```

```javascript
frm.on('refresh', (_val, frm) => {
    const role = frm.metadata?.currentUser?.role;
    if (role === 'Manager') {
        frm.set_intro('Manager review mode enabled.', 'blue');
    }
});
```

Builder Preview and the example demo pages also expose a JSON editor for this runtime metadata. It feeds `frm.metadata` so scripts that depend on host/client metadata can run correctly. Invalid JSON keeps the last valid metadata object active, and the runtime metadata is not exported with the form schema.

### Media Storage and Secure Signatures

Vant Flow supports both direct media URLs and private file-id-based storage. Keep using `[mediaHandler]` to upload or persist attachments/signatures, and optionally provide `[mediaResolver]` when a stored file must be resolved into a preview or download URL later.

This keeps current behavior fully intact:
- If your app already stores `url` or `downloadUrl`, the renderer uses them directly.
- If your backend only returns a `fileId`, the renderer can lazily resolve it when the user previews or downloads the file.

```typescript
import {
  VfMediaHandler,
  VfMediaResolver,
  VfStoredMedia,
  VfMediaResolverContext
} from 'vant-flow';

mediaHandler: VfMediaHandler = async (file, context) => {
  const uploaded = await this.api.upload(file, {
    fieldname: context.field.fieldname,
    filename: file.name || context.field.fieldname + '.bin'
  });

  return {
    fileId: uploaded.id,
    name: uploaded.originalName,
    contentType: uploaded.contentType,
    size: uploaded.size,
    metadata: {
      capturedAt: new Date().toISOString(),
      source: context.field.fieldtype
    }
  } satisfies VfStoredMedia;
};

mediaResolver: VfMediaResolver = async (
  media: VfStoredMedia,
  context: VfMediaResolverContext
) => {
  if (!media.fileId) return null;

  const access = await this.api.resolveFile(media.fileId, {
    usage: context.usage,
    fieldname: context.field.fieldname
  });

  return {
    url: access.url,
    downloadUrl: access.downloadUrl ?? access.url
  };
};
```

```html
<vf-renderer
  [document]="schema"
  [mediaHandler]="mediaHandler"
  [mediaResolver]="mediaResolver"
></vf-renderer>
```

For `Signature` fields, the safest production pattern is:
- Upload the signature blob immediately through `mediaHandler` instead of storing long-lived base64 in saved form data.
- Persist only `fileId` plus metadata such as `capturedAt`, `contentType`, `sha256`, and signer or audit identifiers.
- Use `mediaResolver` to request a short-lived signed URL only when the signature needs to be previewed or downloaded.
- Keep signature files in private object storage or behind an authenticated media endpoint rather than exposing permanent public URLs.

For `Attach` fields, the builder can also enable browser camera capture with `attach_config.enable_capture`.

```json
{
  "fieldname": "site_photo",
  "fieldtype": "Attach",
  "label": "Site Photo",
  "options": "image/* | 5MB | 1",
  "attach_config": {
    "enable_capture": true
  }
}
```

Camera capture keeps the current attach pipeline intact:
- the same file validation rules still apply
- the same `mediaHandler` upload hook is used
- the same attach value shape is emitted back to the renderer

Browser behavior caveat:
- mobile browsers are the most reliable way to test this
- many desktop browsers still open the normal file picker because `capture` is only a browser hint, not a guaranteed webcam UI
- Vant Flow now shows inline feedback when camera permission is denied, no device is available, or the browser does not support capture for that field

Tables also feature **Smart Compact Rendering**:
- **Text Editor**: Automatic HTML stripping for table cell previews.
- **Attach**: Visual file counters and icons.
- **Signature**: High-density "Signed" status badges.
- **Check**: Minimal checkbox-only display (hides label for vertical spacing).

---

## 🛡️ Security: The Sandbox

Vant Flow shadows dangerous globals to prevent data exfiltration. Inside a client script, the following are `undefined`:

* `window`, `document`, `localStorage`, `sessionStorage`, `cookie`.
* `fetch`, `XMLHttpRequest` (Use `frm.call` for secure backend communication).

---

## 💻 Local Development & Showcase

1.  **Clone & Install**:
    ```bash
    git clone https://github.com/DonnC/vant-flow.git
    npm install
    ```
2.  **Build Library**: `ng build vant-flow`
3.  **Run Showcase**: `npm start`

The showcase application demonstrates:
- **Landing Page**: Feature overview and navigation.
- **Admin Side**: Integrated Builder + Renderer side-by-side.
- **Standalone Demos**: Isolated components for debugging.

