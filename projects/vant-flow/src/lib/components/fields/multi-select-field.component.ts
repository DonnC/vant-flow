import { ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { VfSelectOption, parseSelectOptions, toMultiSelectValue } from '../../utils/field-options';
import { VF_FIELD_HOST } from './field-host';
import { requestLinkOptions, valueByPath } from './link-options';

type VfMultiSelectOption = VfSelectOption & { selected: boolean; detail?: string };

/**
 * Several choices as tokens, with a menu that filters once the list is long. With a `link_config.data_source` the
 * menu searches there as you type instead of listing `options`.
 */
@Component({
  selector: 'vf-multi-select-field',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './multi-select-field.component.html'
})
export class VfMultiSelectField implements OnDestroy {
  /** Tokens shown in the closed field; the rest are counted as "+N". */
  static readonly VISIBLE = 3;
  /** Above this many options the menu gets a filter box. */
  static readonly SEARCH_FROM = 8;
  private static readonly SEARCH_DELAY_MS = 200;

  readonly host = inject(VF_FIELD_HOST);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly http = inject(HttpClient);
  @ViewChild('multiSelectEl') fieldRef?: ElementRef<HTMLElement>;
  @ViewChild('multiSelectSearchEl') searchRef?: ElementRef<HTMLInputElement>;

  open = false;
  query = '';
  active = 0;
  loading = false;
  error = '';
  private found: (VfSelectOption & { detail?: string })[] = [];
  /** Labels of everything found, so a chosen value keeps its label when the search moves on. */
  private readonly labels = new Map<string, string>();
  private searchTimer?: ReturnType<typeof setTimeout>;
  private request = 0;

  get config() {
    return this.host.ctx?.getFieldSignal(this.host.field.fieldname, 'link_config')() ?? this.host.field.link_config;
  }

  /** Options come from a search rather than the field's list. */
  get remote(): boolean {
    return !!this.config?.data_source;
  }

  get options(): VfMultiSelectOption[] {
    const chosen = toMultiSelectValue(this.host.value);
    if (this.remote) return chosen.map(value => ({ value, label: this.labels.get(value) ?? value, selected: true }));
    const offered = parseSelectOptions(this.host.fieldOptions);
    // Keep saved values the options no longer list, so they still show and can be removed.
    const extra = chosen.filter(value => !offered.some(option => option.value === value)).map(value => ({ value, label: value }));
    return [...offered, ...extra].map(option => ({ ...option, selected: chosen.includes(option.value) }));
  }

  get summary(): string {
    return this.selected.map(option => option.label).join(', ');
  }

  get selected() {
    return this.options.filter(option => option.selected);
  }

  get visible() {
    return this.selected.slice(0, VfMultiSelectField.VISIBLE);
  }

  get hidden(): number {
    return Math.max(this.selected.length - VfMultiSelectField.VISIBLE, 0);
  }

  get searchable(): boolean {
    return this.remote || this.options.length > VfMultiSelectField.SEARCH_FROM;
  }

  get filtered(): VfMultiSelectOption[] {
    if (this.remote) {
      const chosen = toMultiSelectValue(this.host.value);
      return this.found.map(option => ({ ...option, selected: chosen.includes(option.value) }));
    }
    const query = this.query.trim().toLowerCase();
    const all = this.options;
    return query ? all.filter(option => option.label.toLowerCase().includes(query) || option.value.toLowerCase().includes(query)) : all;
  }

  get menuStyles() {
    const rect = this.fieldRef?.nativeElement?.getBoundingClientRect();
    if (!rect) return { position: 'fixed', top: '0px', left: '0px', width: '0px' };
    return {
      position: 'fixed',
      top: `${rect.bottom + 4}px`,
      left: `${rect.left}px`,
      width: `${Math.max(rect.width, 200)}px`,
      maxHeight: `min(280px, calc(100vh - ${rect.bottom + 16}px))`
    };
  }

  toggle(value: string) {
    if (this.host.disabled) return;
    const chosen = toMultiSelectValue(this.host.value);
    const next = chosen.includes(value) ? chosen.filter(entry => entry !== value) : [...chosen, value];
    if (this.remote) {
      this.host.onValueChange(next);
      return;
    }
    // Keep the options' order, then any saved values they no longer list.
    const order = parseSelectOptions(this.host.fieldOptions).map(option => option.value);
    next.sort((a, b) => (order.indexOf(a) + 1 || order.length + 1) - (order.indexOf(b) + 1 || order.length + 1));
    this.host.onValueChange(next);
  }

  toggleMenu(open = !this.open) {
    if (this.host.disabled && open) return;
    this.open = open;
    this.query = '';
    this.active = 0;
    this.cdr.markForCheck();
    if (open && this.remote) void this.search();
    if (open) setTimeout(() => this.searchRef?.nativeElement.focus());
    else this.fieldRef?.nativeElement.focus();
  }

  onQuery(query: string) {
    this.query = query;
    this.active = 0;
    if (!this.remote) return;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.search(), VfMultiSelectField.SEARCH_DELAY_MS);
  }

  ngOnDestroy() {
    clearTimeout(this.searchTimer);
    this.request++;
  }

  private async search() {
    const config = this.config;
    const query = this.query.trim();
    const request = ++this.request;
    if (!config || query.length < (config.min_query_length ?? 0)) {
      this.found = [];
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }
    this.loading = true;
    this.error = '';
    const { field, ctx, formMetadata, linkDataSource } = this.host;
    try {
      const items = await requestLinkOptions(this.http, linkDataSource,
        { field, query, filters: config.filters ?? {}, config, formMetadata: formMetadata ?? ctx?.metadata, frm: ctx! });
      if (request !== this.request) return;
      const { id, title, description } = config.mapping ?? { id: 'id', title: 'title' };
      this.found = items.map(item => {
        const value = String(valueByPath(item, id) ?? '');
        return { value, label: String(valueByPath(item, title) || value), detail: description ? String(valueByPath(item, description) ?? '') : '' };
      }).filter(option => option.value);
      this.found.forEach(option => this.labels.set(option.value, option.label));
    } catch (error) {
      if (request !== this.request) return;
      this.found = [];
      this.error = error instanceof Error ? error.message : 'Could not load options.';
    }
    this.loading = false;
    this.cdr.markForCheck();
  }

  onKeydown(event: KeyboardEvent) {
    if (this.host.disabled) return;
    const options = this.filtered;
    const typing = event.target instanceof HTMLInputElement;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!this.open) this.toggleMenu(true);
        else this.active = Math.min(this.active + 1, options.length - 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.active = Math.max(this.active - 1, 0);
        break;
      case 'Enter':
      case ' ':
        if (event.key === ' ' && typing) return;
        event.preventDefault();
        if (!this.open) this.toggleMenu(true);
        else if (options[this.active]) this.toggle(options[this.active].value);
        break;
      case 'Escape':
        if (this.open) {
          event.preventDefault();
          event.stopPropagation();
          this.toggleMenu(false);
        }
        break;
      case 'Backspace': {
        if (typing && this.query) return;
        const last = this.selected.at(-1);
        if (last) {
          event.preventDefault();
          this.toggle(last.value);
        }
        break;
      }
      case 'Tab':
        if (this.open) this.open = false;
        break;
    }
    this.cdr.markForCheck();
  }

  clear() {
    if (this.host.disabled) return;
    this.host.onValueChange([]);
  }

  @HostListener('document:mousedown', ['$event'])
  onDocumentPointer(event: MouseEvent) {
    if (!this.open) return;
    const target = event.target as Node | null;
    if (target && this.element.nativeElement.contains(target)) return;
    this.open = false;
    this.cdr.markForCheck();
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onViewportChange() {
    if (this.open) this.cdr.markForCheck();
  }
}
