import { HttpClient } from '@angular/common/http';
import { currentLinkCacheGeneration, linkSelectionCache, linkSelectionKey, requestLinkOptions, valueByPath } from '../components/fields/link-options';
import { DocumentDefinition, DocumentField, TableColumnDef } from '../models/document.model';
import type { VfFormContext } from '../services/form-context';
import { allFields } from './document-tree';

type Field = DocumentField | TableColumnDef;

/** Types that can copy a value from a linked record. Secrets, files and tables never do. */
const FILLABLE = new Set(['Data', 'Text', 'Text Editor', 'Code', 'Select', 'MultiSelect', 'Link', 'Url', 'Check', 'Int', 'Float', 'Currency', 'Percent', 'Duration', 'Date', 'Datetime', 'Time', 'Color']);

export interface LinkFetchHost {
  frm: VfFormContext;
  http: HttpClient;
}

export function canFetch(fieldtype: string): boolean {
  return FILLABLE.has(fieldtype);
}

/** `customer.email` is the field `email` of the record chosen in the Link field `customer`. */
export function parseFetchFrom(fetchFrom?: string): { link: string; path: string } | null {
  const [link, ...path] = (fetchFrom ?? '').trim().split('.');
  return link && path.length && path.every(Boolean) ? { link, path: path.join('.') } : null;
}

/** Fills the fields of a form each time a Link field they fetch from points to another record. */
export function fillOnLinkChange(document: DocumentDefinition, host: LinkFetchHost): void {
  const { frm } = host;
  const fields = allFields(document);
  const links = new Set(fields.map(field => parseFetchFrom(field.fetch_from)?.link).filter((link): link is string => !!link));
  links.forEach(link => {
    let known = frm.get_value(link);
    frm.on(link, (value: any) => {
      if (value === known) return; // the same record again: keep what people typed
      known = value;
      void fillFromLink(fields, link, name => frm.get_value(name), (name, filled) => frm.set_value(name, filled), host);
    });
  });
}

/**
 * Copies values from the record a Link now points to into the fields that fetch from it, or empties them when the
 * Link is empty. A field changed while the record loads keeps that change. Resolves to whether anything was written.
 */
export async function fillFromLink(fields: Field[], link: string, read: (fieldname: string) => any,
                                   write: (fieldname: string, value: any) => void, host: LinkFetchHost): Promise<boolean> {
  const source = fields.find(field => field.fieldname === link);
  const targets = fields.filter(field => canFetch(field.fieldtype) && parseFetchFrom(field.fetch_from)?.link === link)
    .map(field => ({ name: field.fieldname, path: parseFetchFrom(field.fetch_from)!.path, before: read(field.fieldname) }));
  if (!targets.length || !source || !['Link', 'Url'].includes(source.fieldtype)) return false;

  const chosen = read(link);
  const record = await linkedRecord(source as DocumentField, chosen, host);
  if (read(link) !== chosen) return false; // another record was chosen meanwhile
  const unchanged = targets.filter(target => read(target.name) === target.before);
  unchanged.forEach(target => write(target.name, valueByPath(record, target.path) ?? null));
  return unchanged.length > 0;
}

async function linkedRecord(field: DocumentField, value: any, host: LinkFetchHost): Promise<any> {
  if (value === undefined || value === null || value === '') return null;
  const config = field.link_config;
  const option = typeof value === 'object' ? value : await chosenOption(field, value, host);
  return (config?.mapping?.record ? valueByPath(option, config.mapping.record) : undefined) ?? option;
}

/** The option behind a saved value: as it was picked, or asked of the data source when a script set the value. */
async function chosenOption(field: DocumentField, value: any, { frm, http }: LinkFetchHost): Promise<any> {
  const key = linkSelectionKey(field, value);
  if (key && linkSelectionCache.has(key)) return linkSelectionCache.get(key);
  const config = field.link_config;
  if (!config?.data_source) return null;
  const generation = currentLinkCacheGeneration();
  try {
    const options = await requestLinkOptions(http, frm.linkDataSource, {
      field, query: String(value), filters: { ...(config.filters || {}) }, config, formMetadata: frm.metadata, frm
    });
    const option = options.find(item => String(valueByPath(item, config.mapping?.id)) === String(value)) ?? null;
    if (key && option && generation === currentLinkCacheGeneration()) linkSelectionCache.set(key, option);
    return generation === currentLinkCacheGeneration() ? option : null;
  } catch {
    return null;
  }
}
