import { ChangeDetectorRef, Component, DoCheck, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { VfLinkFieldConfig } from '../../models/document.model';
import { VF_LINK_CREATE_HREF, VF_LINK_HREF } from '../../link-href';
import { VfIconButton } from '../shared/icon-button.component';
import { VF_FIELD_HOST } from './field-host';
import { LINK_SEARCH_DELAY_MS, clearVfLinkCaches, currentLinkCacheGeneration, humanizeKey, linkCacheKey, linkResultsCache, linkSelectionCache, linkSelectionKey, requestLinkOptions, valueByPath } from './link-options';

type LinkRequestStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Url and Link fields. With a `link_config.data_source` they search as you type and show the chosen option's title;
 * without one they are plain text inputs. A Link stores the option's id, a Url the whole option.
 */
@Component({
  selector: 'vf-link-field',
  standalone: true,
  imports: [CommonModule, FormsModule, VfIconButton],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './link-field.component.html'
})
export class VfLinkField implements OnInit, DoCheck, OnDestroy {
  readonly host = inject(VF_FIELD_HOST);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly http = inject(HttpClient);
  private readonly linkHref = inject(VF_LINK_HREF, { optional: true });
  private readonly linkCreateHref = inject(VF_LINK_CREATE_HREF, { optional: true });
  @ViewChild('linkInputEl') inputRef?: ElementRef<HTMLInputElement>;

  showDropdown = false;
  loading = false;
  error = '';
  results: any[] = [];
  inputValue = '';
  private searchTimer?: ReturnType<typeof setTimeout>;
  private blurTimer?: ReturnType<typeof setTimeout>;
  private activeRequestId = 0;
  private lastRefreshTick = 0;

  get isLink() {
    return this.host.field.fieldtype === 'Link';
  }

  get config(): VfLinkFieldConfig | undefined {
    return this.host.ctx?.getFieldSignal(this.host.field.fieldname, 'link_config')() ?? this.host.field.link_config;
  }

  get hasDataSource() {
    return !!this.config?.data_source;
  }

  /** "Choose a Print Layout" for a Link to PrintLayout: the type name in plain words. */
  private get referenceLabel() {
    const target = String(this.host.field.options ?? '').trim();
    if (!target) return 'Choose a record';
    const words = target.replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').trim();
    return `Choose ${/^[AEIOU]/i.test(words) ? 'an' : 'a'} ${words}`;
  }

  get placeholder() {
    return this.host.placeholder || (this.isLink ? this.referenceLabel : '');
  }

  get searchPlaceholder() {
    return this.host.placeholder || (this.isLink ? this.referenceLabel : 'Search and select...');
  }

  get filterSummary() {
    if (this.isLink) return '';
    return Object.entries(this.config?.filters || {})
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => `${humanizeKey(key)} equals "${value}"`)
      .join(', ');
  }

  get dropdownStyles() {
    const rect = this.inputRef?.nativeElement?.getBoundingClientRect();
    if (!rect) return { position: 'fixed', top: '0px', left: '0px', width: '0px' };
    return {
      position: 'fixed',
      top: `${rect.bottom + 6}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      maxHeight: `min(288px, calc(100vh - ${rect.bottom + 24}px))`
    };
  }

  ngOnInit() {
    this.syncInput();
    const value = this.host.value;
    // A saved value needs its title; an empty field asks for nothing until someone opens it.
    if (this.hasDataSource && ((typeof value === 'string' && value.trim() !== '') || typeof value === 'number')) {
      void this.load(String(value), true);
    }
  }

  ngDoCheck() {
    if (!this.showDropdown) this.syncInput();
    const ctx = this.host.ctx;
    if (!ctx) return;
    const tick = ctx.getLinkRefreshSignal(this.host.field.fieldname)();
    if (tick !== this.lastRefreshTick) {
      this.lastRefreshTick = tick;
      if (this.showDropdown) void this.load(this.inputValue);
      this.syncInput();
    }
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onViewportChange() {
    if (this.showDropdown) this.cdr.markForCheck();
  }

  onSearchChange(value: string) {
    this.inputValue = value;
    this.showDropdown = true;
    if (!value.trim() && this.host.value) this.host.onValueChange(null);
    this.activeRequestId++; // an answer to the earlier text is no longer wanted
    clearTimeout(this.searchTimer);
    if (this.isCached(value)) void this.load(value);
    else this.searchTimer = setTimeout(() => void this.load(value), LINK_SEARCH_DELAY_MS);
    this.cdr.markForCheck();
  }

  openDropdown() {
    if (this.host.disabled || !this.hasDataSource) return;
    if (this.blurTimer) clearTimeout(this.blurTimer);
    clearTimeout(this.searchTimer);
    this.showDropdown = true;
    void this.load(this.host.value ? '' : this.inputValue, true);
    this.cdr.markForCheck();
  }

  onBlur() {
    this.blurTimer = setTimeout(() => {
      this.showDropdown = false;
      this.syncInput();
      this.cdr.markForCheck();
    }, 180);
  }

  clearSelection() {
    this.host.onValueChange(null);
    this.inputValue = '';
    this.results = [];
    this.error = '';
    this.cdr.markForCheck();
  }

  ngOnDestroy() {
    clearTimeout(this.searchTimer);
    clearTimeout(this.blurTimer);
  }

  select(item: any) {
    clearTimeout(this.searchTimer);
    this.remember(item);
    this.host.onValueChange(this.isLink ? valueByPath(item, this.config?.mapping?.id) ?? this.title(item) : item);
    this.inputValue = this.title(item);
    this.showDropdown = false;
    this.cdr.markForCheck();
  }

  displayValue(value: any) {
    if (!value) return '';
    if (typeof value === 'string' || typeof value === 'number') {
      const cached = this.cached(value);
      return cached ? this.title(cached) : String(value);
    }
    return this.config?.mapping ? this.title(value) : '';
  }

  title(item: any) {
    return String(valueByPath(item, this.config?.mapping?.title) ?? '');
  }

  description(item: any) {
    const path = this.config?.mapping?.description;
    const value = path ? valueByPath(item, path) : undefined;
    return value === undefined || value === null ? '' : String(value);
  }

  track(item: any) {
    return String(valueByPath(item, this.config?.mapping?.id) ?? this.title(item));
  }

  linkedDocumentHref() {
    const target = typeof this.host.field.options === 'string' ? this.host.field.options.trim() : '';
    const value = this.host.value;
    if (!this.linkHref || !this.isLink || !value || !target) return null;
    return this.linkHref({ document: target, value, option: this.cached(value) });
  }

  /** Where "Create a new …" goes, or null when the host offers none or the field can't be changed. */
  createHref() {
    const target = typeof this.host.field.options === 'string' ? this.host.field.options.trim() : '';
    if (!this.linkCreateHref || !this.isLink || !target || this.host.disabled) return null;
    return this.linkCreateHref(target);
  }

  get createLabel() {
    const target = typeof this.host.field.options === 'string' ? this.host.field.options.trim() : '';
    return `Create a new ${target.replace(/([a-z0-9])([A-Z])/g, '$1 $2')}`;
  }

  /** Opens the new record in another tab, so this form is kept; the next search reads afresh and finds it. */
  createLinkedDocument() {
    const href = this.createHref();
    if (!href) return;
    clearVfLinkCaches();
    this.showDropdown = false;
    window.open(href, '_blank', 'noopener');
  }

  openLinkedDocument(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    const href = this.linkedDocumentHref();
    if (href) window.location.assign(href);
  }

  private syncInput() {
    if (!this.hasDataSource) return;
    this.inputValue = this.displayValue(this.host.value);
    this.cdr.markForCheck();
  }

  private async load(query: string, preloadOnEmpty = false) {
    const config = this.config;
    if (!config?.data_source) return;
    const normalized = (query || '').trim();
    if (!(preloadOnEmpty && !normalized) && normalized.length < (config.min_query_length ?? 0)) {
      this.results = [];
      this.error = '';
      this.report(query, 'idle');
      this.cdr.markForCheck();
      return;
    }

    const filters = { ...(config.filters || {}) };
    const requestId = ++this.activeRequestId;
    const cacheKey = linkCacheKey(config, query, filters);
    if (config.cache !== false && linkResultsCache.has(cacheKey)) {
      this.results = linkResultsCache.get(cacheKey) || [];
      this.error = '';
      this.report(query, 'success', this.results.length);
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.error = '';
    this.report(query, 'loading');
    const { field, ctx, formMetadata, linkDataSource } = this.host;
    const generation = currentLinkCacheGeneration();
    try {
      const results = await requestLinkOptions(this.http, linkDataSource,
        { field, query, filters, config, formMetadata: formMetadata ?? ctx?.metadata, frm: ctx! });
      if (requestId !== this.activeRequestId) return;
      if (generation !== currentLinkCacheGeneration()) { this.results = []; this.report(query, 'idle'); return; } // signed out meanwhile
      this.results = results;
      this.results.forEach(item => this.remember(item));
      if (config.cache !== false) linkResultsCache.set(cacheKey, this.results);
      this.report(query, 'success', this.results.length);
    } catch (error) {
      if (requestId !== this.activeRequestId) return;
      this.results = [];
      this.error = error instanceof Error ? error.message : 'Failed to load link options.';
      this.report(query, 'error', 0, this.error);
    } finally {
      if (requestId === this.activeRequestId) this.loading = false;
      this.cdr.markForCheck();
    }
  }

  private isCached(query: string) {
    const config = this.config;
    return !!config && config.cache !== false && linkResultsCache.has(linkCacheKey(config, query, { ...(config.filters || {}) }));
  }

  private remember(item: any) {
    const key = linkSelectionKey(this.host.field, valueByPath(item, this.config?.mapping?.id) ?? item?.id ?? item?.name);
    if (key) linkSelectionCache.set(key, item);
  }

  private cached(rawValue: any) {
    const key = linkSelectionKey(this.host.field, rawValue);
    return key ? linkSelectionCache.get(key) ?? null : null;
  }

  private report(query: string, status: LinkRequestStatus, resultCount?: number, error?: string) {
    const { field, ctx, linkRequestObserver } = this.host;
    const state = { fieldname: field.fieldname, query, filters: { ...(this.config?.filters || {}) }, status, resultCount, error, frm: ctx! };
    linkRequestObserver?.(state);
    ctx?.linkRequestObserver?.(state);
  }
}
