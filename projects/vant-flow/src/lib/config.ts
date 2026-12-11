import { EnvironmentProviders, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';
import { provideMonacoEditor, NgxMonacoEditorConfig } from 'ngx-monaco-editor-v2';
import { provideQuillConfig, QuillConfig } from 'ngx-quill';
import QuillTableBetter from "quill-table-better";
import { VF_LINK_HREF, VfLinkHrefResolver } from './link-href';
import { installVfTheme } from './theme/theme';

/**
 * Default configuration for Monaco Editor.
 */
export const DEFAULT_MONACO_CONFIG: NgxMonacoEditorConfig = {
    baseUrl: 'assets/monaco-editor/vs',
    defaultOptions: {
        scrollBeyondLastLine: false,
        automaticLayout: true
    },
};

/**
 * Default configuration for Quill Editor.
 */
export const DEFAULT_QUILL_CONFIG: QuillConfig = {
    modules: {
        table: false, // disable default table module
        'table-better': {
            columnMinWidth: 100,
            language: 'en_US',
            menus: ['column', 'row', 'merge', 'table', 'cell', 'wrap', 'copy', 'delete'],
            toolbarTable: true,
        },
        keyboard: {
            bindings: (QuillTableBetter as any).keyboardBindings,
        },
        toolbar: [
            [{ header: [1, 2, 3, 4, 5, 6, false] }],
            ['bold', 'italic', 'underline', 'strike', 'clean'],
            [{ color: [] }, { background: [] }],
            ['blockquote', 'code-block', 'table-better'],
            ['link', 'image'],
            [{ list: 'ordered' }, { list: 'bullet' }, { list: 'check' }],
            [{ align: [] }, { indent: '-1' }, { indent: '+1' }, { font: [] }]
        ]
    }
};

/**
 * Monaco's language workers (JSON, CSS, HTML, TypeScript) cannot resolve a relative base URL, so formatting and
 * validation fail with "Failed to parse URL". Resolve it against the page once, keeping absolute URLs as they are.
 */
export function withAbsoluteMonacoBase(config: NgxMonacoEditorConfig): NgxMonacoEditorConfig {
    if (!config.baseUrl || typeof document === 'undefined' || /^[a-z]+:\/\//i.test(config.baseUrl)) return config;
    return { ...config, baseUrl: new URL(config.baseUrl, document.baseURI).href.replace(/\/$/, '') };
}

/**
 * Configuration options for Vant Flow.
 */
export interface VfFlowConfig {
    /** Custom Monaco Editor configuration. */
    monaco?: NgxMonacoEditorConfig;
    /** Custom Quill Editor configuration. */
    quill?: QuillConfig;
    /** Where a Link field's "open" button goes. Without it, Link fields have no open button. */
    linkHref?: VfLinkHrefResolver;
    /**
     * Add Vant Flow's theme stylesheet to the page (default true). Turn it off only when the host compiles
     * Vant's templates with `vant-flow/theme/tailwind-preset.cjs` and imports `vant-flow/theme/tokens.css` itself.
     */
    injectTheme?: boolean;
}

/**
 * Provides the necessary configuration for Vant Flow library.
 * This includes Monaco Editor and Quill Editor setup with sensible defaults.
 * 
 * @param config Optional configuration to override defaults.
 */
export function provideVfFlow(config?: VfFlowConfig): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideMonacoEditor(withAbsoluteMonacoBase(config?.monaco || DEFAULT_MONACO_CONFIG)),
        provideQuillConfig(config?.quill || DEFAULT_QUILL_CONFIG),
        ...(config?.linkHref ? [{ provide: VF_LINK_HREF, useValue: config.linkHref }] : []),
        ...(config?.injectTheme === false ? [] : [provideEnvironmentInitializer(() => installVfTheme())])
    ]);
}
