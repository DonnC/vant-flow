import { InjectionToken } from '@angular/core';
import { DocumentField } from './models/document.model';

/** Rows per page when neither the field nor the host sets one. */
export const VF_TABLE_PAGE_SIZE = 10;

/** Whether table fields show their rows a page at a time, unless a field says otherwise. */
export interface VfTablePagination {
  enabled: boolean;
  pageSize: number;
}

/** Set through `provideVfFlow({ tablePagination })`. Off unless the host turns it on. */
export const VF_TABLE_PAGINATION = new InjectionToken<VfTablePagination>('VF_TABLE_PAGINATION', {
  providedIn: 'root',
  factory: () => ({ enabled: false, pageSize: VF_TABLE_PAGE_SIZE })
});

/** The host's setting as given to `provideVfFlow`: `true`, or the page size to use. */
export function tablePaginationDefaults(setting: boolean | { pageSize?: number } | undefined): VfTablePagination {
  if (setting === undefined || setting === false) return { enabled: false, pageSize: VF_TABLE_PAGE_SIZE };
  const size = setting === true ? undefined : setting.pageSize;
  return { enabled: true, pageSize: wholePageSize(size) ?? VF_TABLE_PAGE_SIZE };
}

/** The field's own choice, or the host default when the field does not set one. */
export function tablePaginates(field: Pick<DocumentField, 'pagination'>, defaults: VfTablePagination): boolean {
  return field.pagination ?? defaults.enabled;
}

export function tablePageSize(field: Pick<DocumentField, 'page_size'>, defaults: VfTablePagination): number {
  return wholePageSize(field.page_size) ?? defaults.pageSize;
}

function wholePageSize(size: unknown): number | undefined {
  const value = Math.floor(Number(size));
  return Number.isFinite(value) && value >= 1 ? value : undefined;
}
