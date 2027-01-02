import { EnvironmentProviders, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';
import { provideMonacoEditor, NgxMonacoEditorConfig } from 'ngx-monaco-editor-v2';
import { provideQuillConfig, QuillConfig } from 'ngx-quill/config';
import { VF_LINK_HREF, VfLinkHrefResolver, VF_LINK_CREATE_HREF, VfLinkCreateHrefResolver } from './link-href';
import { VF_PRINT_HANDLER, VfPrintHandler } from './print-handler';
import { VF_TABLE_PAGINATION, tablePaginationDefaults } from './table-pagination';
import { VF_TABLE_SEARCH } from './table-search';
import { VF_PROMPT_PASSWORDS } from './prompt-passwords';
import { VF_HEADER_BUTTONS } from './header-buttons';
import { VF_PAGE_BLOCK_TYPES, VfPageBlockType } from './models/page.model';
import { VF_PLACEHOLDER_HIGHLIGHT, VF_TEXT_HIGHLIGHTS, VfTextHighlight } from './text-highlights';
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
    /** Where a Link picker's "Create a new …" option goes. Without it, pickers offer no create option. */
    linkCreateHref?: VfLinkCreateHrefResolver;
    /** Replaces the browser's printing when a script runs `frm.print()`. */
    printHandler?: VfPrintHandler;
    /**
     * Add Vant Flow's theme stylesheet to the page (default true). Turn it off in a host on Tailwind CSS 4 that
     * imports `vant-flow/theme/tailwind.css`, which brings the theme in Tailwind's own layers.
     */
    injectTheme?: boolean;
    /**
     * Show table rows a page at a time unless a field sets `pagination: false`: `true` for 10 rows per page, or
     * `{ pageSize }`. Off by default; a field can still turn it on with `pagination: true`.
     */
    tablePagination?: boolean | { pageSize?: number };
    /** Named text highlights for Data, Text and Text Editor fields, besides the built-in `placeholder`. The builder offers each. */
    textHighlights?: readonly VfTextHighlight[];
    /** Kinds of page blocks besides the built-in ones, for `vf-page`. One with a built-in `type` replaces it. */
    pageBlocks?: readonly VfPageBlockType[];
    /** Offer a search box on paged tables unless a field sets `searchable: false`. Off by default. */
    tableSearch?: boolean;
    /** Custom buttons a form's header shows before the rest go under More (default 3; a narrow form puts them all under ⋯). */
    headerButtons?: number;
    /** Whether `frm.prompt` may show Password fields (default true). False makes such a prompt fail instead of opening. */
    promptPasswords?: boolean;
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
        ...(config?.linkCreateHref ? [{ provide: VF_LINK_CREATE_HREF, useValue: config.linkCreateHref }] : []),
        ...(config?.printHandler ? [{ provide: VF_PRINT_HANDLER, useValue: config.printHandler }] : []),
        ...(config?.tablePagination === undefined ? [] : [{ provide: VF_TABLE_PAGINATION, useValue: tablePaginationDefaults(config.tablePagination) }]),
        ...(config?.tableSearch === undefined ? [] : [{ provide: VF_TABLE_SEARCH, useValue: config.tableSearch }]),
        ...(config?.headerButtons === undefined ? [] : [{ provide: VF_HEADER_BUTTONS, useValue: config.headerButtons }]),
        ...(config?.promptPasswords === undefined ? [] : [{ provide: VF_PROMPT_PASSWORDS, useValue: config.promptPasswords }]),
        ...(config?.textHighlights ? [{ provide: VF_TEXT_HIGHLIGHTS, useValue: [VF_PLACEHOLDER_HIGHLIGHT, ...config.textHighlights] }] : []),
        ...(config?.pageBlocks ? [{ provide: VF_PAGE_BLOCK_TYPES, useValue: config.pageBlocks }] : []),
        ...(config?.injectTheme === false ? [] : [provideEnvironmentInitializer(() => installVfTheme())])
    ]);
}
