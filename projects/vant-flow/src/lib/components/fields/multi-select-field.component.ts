import { ChangeDetectorRef, Component, ElementRef, HostListener, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VfSelectOption, parseSelectOptions, toMultiSelectValue } from '../../utils/field-options';
import { VF_FIELD_HOST } from './field-host';

type VfMultiSelectOption = VfSelectOption & { selected: boolean };

/** Several choices as tokens, with a menu that filters once the list is long. */
@Component({
  selector: 'vf-multi-select-field',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './multi-select-field.component.html'
})
export class VfMultiSelectField {
  /** Tokens shown in the closed field; the rest are counted as "+N". */
  static readonly VISIBLE = 3;
  /** Above this many options the menu gets a filter box. */
  static readonly SEARCH_FROM = 8;

  readonly host = inject(VF_FIELD_HOST);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly element = inject(ElementRef<HTMLElement>);
  @ViewChild('multiSelectEl') fieldRef?: ElementRef<HTMLElement>;
  @ViewChild('multiSelectSearchEl') searchRef?: ElementRef<HTMLInputElement>;

  open = false;
  query = '';
  active = 0;

  get options(): VfMultiSelectOption[] {
    const chosen = toMultiSelectValue(this.host.value);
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
    return this.options.length > VfMultiSelectField.SEARCH_FROM;
  }

  get filtered() {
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
    if (open) setTimeout(() => this.searchRef?.nativeElement.focus());
    else this.fieldRef?.nativeElement.focus();
  }

  onQuery(query: string) {
    this.query = query;
    this.active = 0;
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
