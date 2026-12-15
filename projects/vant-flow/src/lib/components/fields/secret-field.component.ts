import { ChangeDetectorRef, Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VfSecretContext, VfSecretState } from '../../models/document.model';
import { toSecretFormValue } from '../../secret-field';
import { VfIconButton } from '../shared/icon-button.component';
import { VF_FIELD_HOST } from './field-host';

/**
 * A Password field. With a secret handler the typed value goes only to the host, and the form keeps just the
 * returned state ("a value is stored"); without one it is an ordinary masked input.
 */
@Component({
  selector: 'vf-secret-field',
  standalone: true,
  imports: [FormsModule, VfIconButton],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (host.secretHandler) {
      @if (state && !editing) {
        <div class="vf-control flex items-center gap-2 min-h-[42px]" data-vf-secret="set">
          <span class="flex-1 truncate" title="A value is stored">
            {{ state.hint || '••••••••' }}
          </span>
          @if (!host.disabled) {
            <vf-icon-button title="Replace" tone="brand" [soft]="true" (pressed)="startReplace()" data-vf-secret-action="replace">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
            </vf-icon-button>
            <vf-icon-button title="Clear" tone="danger" [soft]="true" [disabled]="saving" (pressed)="clear()" data-vf-secret-action="clear">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </vf-icon-button>
          }
        </div>
      } @else if (host.disabled) {
        <div class="vf-control flex items-center min-h-[42px] text-vf-neutral-500" data-vf-secret="unset">{{ host.compact ? '' : 'Not set' }}</div>
      } @else {
        <div class="flex items-center gap-2" data-vf-secret="edit">
          <input type="password"
            [id]="host.controlId" [attr.aria-label]="host.ariaLabel" [attr.aria-describedby]="host.helpId" [attr.aria-invalid]="host.ariaInvalid" [attr.aria-required]="host.isMandatory || null"
            class="vf-control flex-1"
            [attr.autocomplete]="autocomplete"
            [(ngModel)]="draft"
            (change)="save()"
            (keydown.enter)="$event.preventDefault(); save()"
            [placeholder]="host.placeholder"
            [disabled]="saving">
          @if (editing) {
            <vf-icon-button title="Keep the current value" [soft]="true" [disabled]="saving" (pressed)="cancelReplace()" data-vf-secret-action="cancel">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3"/></svg>
            </vf-icon-button>
          }
        </div>
      }
      @if (saving) { <p class="mt-1 text-xs text-vf-neutral-500" role="status">Saving…</p> }
      @if (error) { <p class="mt-1 text-xs text-vf-danger-600" role="alert">{{ error }}</p> }
    } @else {
      <input type="password"
        [attr.autocomplete]="autocomplete"
        [id]="host.controlId" [attr.aria-label]="host.ariaLabel" [attr.aria-describedby]="host.helpId" [attr.aria-invalid]="host.ariaInvalid" [attr.aria-required]="host.isMandatory || null"
        class="vf-control"
        [ngModel]="host.value"
        (ngModelChange)="host.onValueChange($event)"
        [placeholder]="host.placeholder"
        [disabled]="host.disabled">
    }
  `
})
export class VfSecretField {
  readonly host = inject(VF_FIELD_HOST);

  /**
   * The browser autofill purpose: the field's options when set (say `current-password` or `one-time-code`), otherwise
   * `new-password`, so browsers do not fill a saved sign-in password into a business form.
   */
  get autocomplete(): string {
    return this.host.fieldOptions?.trim() || 'new-password';
  }
  private readonly cdr = inject(ChangeDetectorRef);
  draft = '';
  editing = false;
  saving = false;
  error = '';

  get state(): VfSecretState | null {
    const state = toSecretFormValue(this.host.value);
    return state === '' ? null : state;
  }

  startReplace() {
    this.editing = true;
    this.error = '';
  }

  cancelReplace() {
    this.editing = false;
    this.draft = '';
    this.error = '';
  }

  /** The typed value goes only to the host; the form keeps the returned state and the input is wiped. */
  async save() {
    const value = this.draft;
    const handler = this.host.secretHandler;
    if (!handler || this.saving || !value) return;
    await this.run('Could not save this value. Try again.', async () => {
      const state = toSecretFormValue(await handler.save(value, this.context()));
      if (state === '') throw new Error('The secret handler did not confirm a stored value');
      return state;
    });
  }

  async clear() {
    const handler = this.host.secretHandler;
    if (!handler || this.saving) return;
    await this.run('Could not clear this value. Try again.',
      async () => handler.clear ? toSecretFormValue(await handler.clear(this.context())) : '');
  }

  private async run(failure: string, work: () => Promise<VfSecretState | ''>) {
    this.saving = true;
    this.error = '';
    try {
      const state = await work();
      this.draft = '';
      this.editing = false;
      this.host.onValueChange(state);
    } catch (error) {
      this.error = failure;
      console.error('[vant-flow] Secret handler failed', error);
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  private context(): VfSecretContext {
    const { field, secretTable, formMetadata, ctx } = this.host;
    return { field, fieldname: field.fieldname, currentValue: this.state, table: secretTable, formMetadata: formMetadata ?? ctx?.metadata, frm: ctx! };
  }
}
