import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { DocumentField, TableColumnDef } from '../../../models/document.model';
import { LinkedFieldOption, VfFieldEdits } from './field-edits';

/** Picks the Link field and the field of its record that fill this one, kept as `link_field.fieldname`. */
@Component({
  selector: 'vf-fetch-from-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:mousedown)': 'outside($event)',
    '(document:scroll)': 'open() && place()',
    '(window:resize)': 'open() && place()'
  },
  template: `
    <div class="grid grid-cols-2 gap-2" data-vf-fetch-from>
      <select [class]="'vf-control ' + controlClass()" aria-label="Link field to fill from" (change)="set($any($event.target).value, '')">
        <option value="" [selected]="!link()">Nothing</option>
        @for (field of links(); track field.fieldname) {
          <option [value]="field.fieldname" [selected]="field.fieldname === link()">{{ field.label || field.fieldname }}</option>
        }
      </select>
      @if (link() && !choices().length) {
        <input [class]="'vf-control font-mono ' + controlClass()" aria-label="Field of the linked record" placeholder="fieldname"
          [value]="path()" (input)="set(link(), $any($event.target).value)">
      } @else if (link()) {
        <input #box type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-label="Field of the linked record"
          [class]="'vf-control truncate ' + controlClass()" [attr.aria-expanded]="open()" [attr.aria-controls]="listId"
          [attr.aria-activedescendant]="open() && filtered().length ? listId + '-' + active() : null"
          [attr.title]="path() || null" [attr.aria-invalid]="missing() || null"
          [placeholder]="open() ? (shown() || 'Type to filter') : 'Choose a field'" [value]="open() ? query() : shown()"
          (focus)="show(box)" (click)="show(box)" (blur)="hide()" (input)="filter(box.value)" (keydown)="onKeydown($event, box)">
      }
    </div>
    @if (missing()) {
      <p class="mt-1 text-[11px] text-amber-600" role="status">{{ path() }} is no longer a field here. Choose another.</p>
    }
    @if (open()) {
      <div class="fixed z-30 overflow-y-auto rounded-xl border border-vf-neutral-200 bg-vf-surface py-1 shadow-xl" role="listbox"
        aria-label="Fields" [id]="listId" [style]="position()" (mousedown)="$event.preventDefault()">
        @for (field of filtered(); track field.value; let i = $index) {
          <button type="button" role="option" tabindex="-1" [id]="listId + '-' + i" [attr.aria-selected]="field.value === path()" [attr.data-vf-option]="field.value"
            class="flex w-full items-baseline gap-2 px-2.5 py-1.5 text-left text-vf-sm text-vf-neutral-700"
            [class.bg-vf-neutral-50]="i === active()" [class.font-semibold]="field.value === path()"
            (mouseenter)="active.set(i)" (click)="choose(field)">
            <span class="min-w-0 flex-1"><span class="block truncate">{{ field.label }}</span><span class="block truncate font-mono text-[10px] font-normal text-vf-neutral-400">{{ field.value }}</span></span>
            @if (field.type) { <span class="shrink-0 text-[10px] font-normal text-vf-neutral-400">{{ field.type }}</span> }
          </button>
        } @empty {
          <div class="px-2.5 py-1.5 text-vf-sm text-vf-neutral-400">No matches</div>
        }
      </div>
    }
  `
})
export class VfFetchFromInput {
  private static sequence = 0;
  private readonly edits = inject(VfFieldEdits);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly listId = `vf-fetch-from-${++VfFetchFromInput.sequence}`;
  readonly value = input<string | undefined>();
  /** Link fields beside the one being edited. */
  readonly links = input.required<(DocumentField | TableColumnDef)[]>();
  readonly controlClass = input('');
  readonly valueChange = output<string | undefined>();

  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');
  readonly open = signal(false);
  readonly query = signal('');
  readonly active = signal(0);
  readonly position = signal<Record<string, string>>({});

  readonly link = computed(() => (this.value() ?? '').split('.')[0]);
  readonly path = computed(() => (this.value() ?? '').split('.').slice(1).join('.'));
  /** Fields of the linked document, when the host lists them. Without a list the name is typed. */
  readonly choices = computed(() => {
    const target = this.links().find(field => field.fieldname === this.link())?.options;
    return this.edits.documentOptions().find(option => option.value === target)?.fields ?? [];
  });
  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.choices().filter(field => `${field.label} ${field.value}`.toLowerCase().includes(query));
  });
  readonly shown = computed(() => this.choices().find(field => field.value === this.path())?.label ?? this.path());
  readonly missing = computed(() => !!this.path() && !!this.choices().length && !this.choices().some(field => field.value === this.path()));

  set(link: string, path: string) {
    this.valueChange.emit(link ? `${link}.${path.trim()}` : undefined);
  }

  show(box: HTMLInputElement) {
    if (this.open()) return;
    box.value = ''; // At once, so quick typing is not added to the field shown.
    this.place(box);
    this.query.set('');
    this.active.set(Math.max(0, this.choices().findIndex(field => field.value === this.path())));
    this.open.set(true);
  }

  hide() {
    const box = this.box()?.nativeElement;
    if (this.open() && box) box.value = this.shown();
    this.open.set(false);
  }

  filter(text: string) {
    this.open.set(true);
    this.query.set(text);
    this.active.set(0);
  }

  choose(field: LinkedFieldOption) {
    this.set(this.link(), field.value);
    this.hide();
  }

  onKeydown(event: KeyboardEvent, box: HTMLInputElement) {
    const fields = this.filtered();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) return this.show(box);
      this.active.update(index => Math.max(0, Math.min(fields.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
      setTimeout(() => this.element.nativeElement.querySelector(`#${this.listId}-${this.active()}`)?.scrollIntoView({ block: 'nearest' }));
    } else if (event.key === 'Enter' && this.open()) {
      event.preventDefault();
      if (fields[this.active()]) this.choose(fields[this.active()]);
    } else if (event.key === 'Escape' && this.open()) {
      event.preventDefault();
      event.stopPropagation();
      this.hide();
    }
  }

  outside(event: Event) {
    if (this.open() && !this.element.nativeElement.contains(event.target as Node)) this.hide();
  }

  /** Fixed to the window, so a scrolling panel does not cut the list off. */
  place(box: HTMLElement | null = this.element.nativeElement.querySelector('[role=combobox]')) {
    if (!box) return;
    const { top, bottom, right, width } = box.getBoundingClientRect();
    const wide = Math.max(width, 240);
    const below = window.innerHeight - bottom;
    this.position.set({
      width: `${wide}px`, left: `${Math.max(8, right - wide)}px`, 'max-height': `${Math.min(280, Math.max(below, top) - 16)}px`,
      ...(below >= 200 || below >= top ? { top: `${bottom + 4}px` } : { bottom: `${window.innerHeight - top + 4}px` })
    });
  }
}
