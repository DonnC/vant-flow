import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { clearCached } from '../../utils/script-cache';
import { DocumentField, VfLinkDataSource, VfLinkDataSourceRequest, VfLinkFieldConfig } from '../../models/document.model';

/** How long typing must pause before a search is sent, so a word is one request and not one per letter. */
export const LINK_SEARCH_DELAY_MS = 200;

/** Search results by data source, query and filters, shared by every field on the page. */
export const linkResultsCache = new Map<string, any[]>();
/** Options people picked or were offered, by linked document and value, so a saved value shows its title. */
export const linkSelectionCache = new Map<string, any>();
/** Bumped by {@link clearVfLinkCaches}, so a search still in flight when the caches clear keeps nothing it loads. */
let linkCacheGeneration = 0;

/**
 * Forgets every Link search result, remembered option and answer kept with `frm.cache`, and drops searches still in
 * flight. Hosts call
 * it when the signed-in person or tenant changes, so what one person loaded is never shown to the next.
 */
export function clearVfLinkCaches(): void {
  linkResultsCache.clear();
  linkSelectionCache.clear();
  clearCached();
  linkCacheGeneration++;
}

/** The current cache generation; a load compares it after awaiting to know whether the caches were cleared meanwhile. */
export function currentLinkCacheGeneration(): number {
  return linkCacheGeneration;
}

export function valueByPath(obj: any, path?: string): any {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((prev, curr) => prev != null ? prev[curr] : undefined, obj);
}

export function humanizeKey(key: string): string {
  return key.replace(/[_.]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
}

export function linkCacheKey(config: VfLinkFieldConfig, query: string, filters: Record<string, any>): string {
  return JSON.stringify({ data_source: config.data_source, query, filters });
}

/** The {@link linkSelectionCache} key of a saved value, or null when the field names no document. */
export function linkSelectionKey(field: Pick<DocumentField, 'options'>, value: any): string | null {
  const target = typeof field.options === 'string' ? field.options.trim() : '';
  return !target || value === undefined || value === null || value === '' ? null : `${target}::${String(value)}`;
}

/** Options from the host's data source when there is one, otherwise from the field's endpoint. */
export async function requestLinkOptions(http: HttpClient, dataSource: VfLinkDataSource | undefined,
                                         request: VfLinkDataSourceRequest): Promise<any[]> {
  const { field, query, filters, config } = request;
  const options = dataSource ? await dataSource(request) : await fetchLinkOptions(http, field, query, filters, config);
  return Array.isArray(options) ? options : [];
}

/** Asks the field's `data_source` endpoint for options, by GET with query parameters or by POST with a body. */
export async function fetchLinkOptions(http: HttpClient, field: DocumentField, query: string,
                                       filters: Record<string, any>, config: VfLinkFieldConfig): Promise<any[]> {
  const searchParam = config.search_param || 'q';
  const limitParam = config.limit_param || 'limit';
  const pageSize = config.page_size ?? 20;

  let response: any;
  if ((config.method || 'GET') === 'POST') {
    response = await firstValueFrom(http.post<any>(config.data_source, {
      [searchParam]: query,
      filters,
      fieldname: field.fieldname,
      fieldtype: field.fieldtype,
      [limitParam]: pageSize
    }));
  } else {
    let params = new HttpParams()
      .set(searchParam, query)
      .set(limitParam, String(pageSize))
      .set('fieldname', field.fieldname)
      .set('fieldtype', field.fieldtype);
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params = params.set(`filters.${key}`, String(value));
    });
    response = await firstValueFrom(http.get<any>(config.data_source, { params }));
  }

  const extracted = config.results_path
    ? valueByPath(response, config.results_path)
    : (Array.isArray(response) ? response : response?.results || response?.items || response?.data || []);
  return Array.isArray(extracted) ? extracted : [];
}
