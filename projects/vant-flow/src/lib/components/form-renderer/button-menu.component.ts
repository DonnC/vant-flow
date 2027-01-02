import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, input, output, signal, viewChildren } from '@angular/core';
import { VfButtonGroup, VfHeaderButton } from '../../header-buttons';

/**
 * A button that opens a short list of actions: a group's dropdown, or More in a form's header. Keyboard: Enter or
 * Space opens it, arrows move between actions, Escape or a click outside closes it and focus goes back to the button.
 */
@Component({
  selector: 'vf-button-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative inline-flex' },
  template: `
    <button #trigger type="button" [class]="'shrink-0 ' + triggerClass()" [disabled]="disabled()"
      aria-haspopup="menu" [attr.aria-expanded]="open()" [attr.aria-label]="label() ? null : 'More actions'"
      [title]="label() ? '' : 'More actions'" (click)="toggle()" (keydown.arrowDown)="openAt(0, $event)" data-vf-menu-trigger>
      @if (label()) {
        {{ label() }}
        <svg class="ml-1 inline" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      } @else {
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
      }
    </button>
    @if (open()) {
      <div role="menu" class="absolute right-0 top-full z-50 mt-1 min-w-48 max-w-72 rounded-vf border border-vf-neutral-200 bg-vf-surface py-1 shadow-lg"
        (keydown.arrowDown)="move(1, $event)" (keydown.arrowUp)="move(-1, $event)" (keydown.escape)="close(true)" (keydown.tab)="close(false)" data-vf-menu>
        @for (section of sections(); track section.name; let first = $first) {
          @if (section.name) {
            <div class="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-vf-neutral-400" [class.pt-2]="!first" [class.pt-1]="first">{{ section.name }}</div>
          } @else if (!first) {
            <div class="my-1 border-t border-vf-neutral-100"></div>
          }
          @for (button of section.buttons; track button.id) {
            <button #item type="button" role="menuitem" [disabled]="isDisabled()(button)"
              class="block w-full truncate px-3 py-1.5 text-left text-sm text-vf-neutral-700 hover:bg-vf-neutral-50 focus:bg-vf-neutral-50 focus:outline-none disabled:opacity-50"
              (click)="pick(button)">{{ button.label }}</button>
          }
        }
      </div>
    }
  `
})
export class VfButtonMenu<T extends VfHeaderButton = VfHeaderButton> {
  private readonly host = inject(ElementRef<HTMLElement>);
  /** The button's words; empty shows ⋯ (More). */
  readonly label = input('');
  readonly sections = input.required<VfButtonGroup<T>[]>();
  readonly triggerClass = input('vf-btn');
  readonly disabled = input(false);
  readonly isDisabled = input<(button: T) => boolean>(() => false);
  readonly picked = output<T>();
  readonly open = signal(false);
  private readonly items = viewChildren<ElementRef<HTMLButtonElement>>('item');

  toggle() {
    this.open() ? this.close(false) : this.openAt(0);
  }

  openAt(index: number, event?: Event) {
    event?.preventDefault();
    this.open.set(true);
    setTimeout(() => this.focus(index));
  }

  close(returnFocus: boolean) {
    this.open.set(false);
    if (returnFocus) this.host.nativeElement.querySelector('[data-vf-menu-trigger]')?.focus();
  }

  pick(button: T) {
    this.close(true);
    this.picked.emit(button);
  }

  move(step: number, event: Event) {
    event.preventDefault();
    const items = this.items().map(item => item.nativeElement).filter(item => !item.disabled);
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(at + step + items.length) % items.length]?.focus();
  }

  private focus(index: number) {
    this.items().map(item => item.nativeElement).filter(item => !item.disabled)[index]?.focus();
  }

  @HostListener('document:click', ['$event'])
  outside(event: MouseEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close(false);
  }
}
