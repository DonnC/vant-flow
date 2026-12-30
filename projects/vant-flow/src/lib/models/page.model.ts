import { InjectionToken, Signal, Type } from '@angular/core';
import type { VfFormContext } from '../services/form-context';
import { DocumentDefinition, DocumentField } from './document.model';

export type VfBlockWidth = 'quarter' | 'third' | 'half' | 'two_thirds' | 'three_quarters' | 'full';

/** One block of a page. Scripts reach it by `fieldname`, as they reach a field of a form. */
export interface VfPageBlock {
  id: string;
  fieldname: string;
  /** A built-in block (`Text`, `Spacer`, `Html`, `Number`, `List`, `Shortcut`, `Links`) or one given to `provideVfFlow({ pageBlocks })`. */
  type: string;
  label?: string;
  description?: string;
  width?: VfBlockWidth;
  /** Text and Html: the content. */
  options?: string;
  /**
   * What the block shows: its data source, filters, links or look. Each block type describes its own. `refresh_every`
   * is the seconds between loads while the page is in view, at least 5.
   */
  settings?: Record<string, any>;
  hidden?: boolean;
  /** Visible if the expression is truthy; `doc` holds the blocks' values, such as `doc.overdue > 0`. */
  depends_on?: string;
}

/** A page: blocks in reading order, and the same client script a form has. It holds no record and is never submitted. */
export interface VfPageDefinition {
  name: string;
  title?: string;
  blocks: VfPageBlock[];
  client_script?: string;
  metadata?: Record<string, any>;
}

/** What a Number block shows. A plain number or text does too. */
export interface VfNumberValue {
  value: number | string;
  note?: string;
  tone?: 'success' | 'warning' | 'danger';
  /** Opens when the block is pressed; given to the page's `(open)`. */
  target?: string;
}

/** A row of a List or Links block. */
export interface VfPageLink {
  label: string;
  description?: string;
  badge?: string;
  target?: string;
}

/** What a List block shows when its rows have a page of their own, opened by "See all". A plain list of rows does too. */
export interface VfListValue {
  rows: VfPageLink[];
  target?: string;
}

/** What the host answers for one block: its value, or why there is none. */
export type VfPageData = { value: unknown } | { error: string };

export interface VfPageDataRequest {
  /** Every block that needs data now, so the host can answer with one request. */
  blocks: VfPageBlock[];
  frm: VfFormContext;
  metadata?: any;
}

/** Host-owned data of a page's blocks, by fieldname. */
export type VfPageDataSource = (request: VfPageDataRequest) => Promise<Record<string, VfPageData>> | Record<string, VfPageData>;

/** A pressed number, row or link. Prevent the event to navigate inside the host instead of following the address. */
export interface VfPageOpenEvent {
  target: string;
  block: VfPageBlock;
  event: Event;
}

/**
 * A ready-made block a page builder's palette offers, such as one of a document's fields: dragged onto the page or
 * pressed, it is added as it is, without its settings opening first.
 */
export interface VfPageBlockPreset {
  label: string;
  /** The palette heading it is listed under; presets come before the plain block kinds. */
  group?: string;
  description?: string;
  /** The block it adds: its `type` and any `width`, `label` or `settings`. */
  block: Partial<Omit<VfPageBlock, 'id' | 'fieldname'>> & { type: string };
}

/** A kind of block. Hosts add their own with `provideVfFlow({ pageBlocks })`. */
export interface VfPageBlockType {
  type: string;
  label?: string;
  description?: string;
  /** Reads what to show from `inject(VF_PAGE_BLOCK)`. Leave it out to add settings to a built-in block. */
  component?: Type<unknown>;
  /** Asks the page's data source for its value. */
  loads?: boolean;
  width?: VfBlockWidth;
  /** Fields of the block's settings, as a form shows them. They fill `settings`, except `options`, the block's content. */
  settings?: DocumentField[];
  /** Has no label or help text, such as a spacer. */
  untitled?: boolean;
  /** A setting that holds rows, so the builder offers to add one on the block itself. */
  rows?: { fieldname: string; label: string };
  /** Holds HTML or scripts, so the builder offers it only with `allowCode`. */
  code?: boolean;
}

/** What a block's component shows and can do. */
export interface VfPageBlockHost {
  block: Signal<VfPageBlock>;
  value: Signal<any>;
  loading: Signal<boolean>;
  error: Signal<string | null>;
  frm: VfFormContext;
  href(target: string | undefined): string | null;
  open(target: string | undefined, event: Event): void;
}

export const VF_PAGE_BLOCK = new InjectionToken<VfPageBlockHost>('VF_PAGE_BLOCK');
export const VF_PAGE_BLOCK_TYPES = new InjectionToken<readonly VfPageBlockType[]>('VF_PAGE_BLOCK_TYPES', { factory: () => [] });

/** The page as scripts see it: one section whose fields are the blocks, so `frm` works on both. */
export function pageAsDocument(page: VfPageDefinition): DocumentDefinition {
  const fields = page.blocks.map(block => ({ ...block, label: block.label ?? '', fieldtype: 'Html' }) as DocumentField);
  return { name: page.name, metadata: page.metadata, sections: [{ id: 'page', columns: [{ id: 'page_blocks', fields }] }] };
}

/** The built-in blocks and the host's. A host's entry with a built-in `type` changes that one. */
export function mergeBlockTypes(builtIn: readonly VfPageBlockType[], host: readonly VfPageBlockType[]): VfPageBlockType[] {
  const types = new Map(builtIn.map(item => [item.type, item]));
  for (const item of host) types.set(item.type, { ...types.get(item.type), ...item });
  return [...types.values()];
}
