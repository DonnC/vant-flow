import { VfSecretHandler, VfSecretState } from './models/document.model';

export function isVfSecretState(value: unknown): value is VfSecretState {
  return !!value && typeof value === 'object' && !Array.isArray(value) && typeof (value as VfSecretState).isSet === 'boolean';
}

let warnedPlainSecret = false;

/**
 * The form value for a Password field when a secret handler is set: a VfSecretState when a secret exists, otherwise ''.
 * Only the documented state keys are kept. A plain string (for example from initial data) is never kept: it only
 * means "a value exists", and a development warning asks the host to send a VfSecretState instead.
 */
export function toSecretFormValue(value: unknown): VfSecretState | '' {
  if (isVfSecretState(value)) {
    if (!value.isSet) return '';
    const state: VfSecretState = { isSet: true };
    if (typeof value.ref === 'string') state.ref = value.ref;
    if (typeof value.updatedAt === 'string') state.updatedAt = value.updatedAt;
    if (typeof value.hint === 'string') state.hint = value.hint;
    return state;
  }
  if (typeof value === 'string' && value !== '') {
    if (!warnedPlainSecret) {
      warnedPlainSecret = true;
      console.warn('[vant-flow] A Password field received a plain value while a secret handler is set. The value was dropped; send a VfSecretState instead.');
    }
    return { isSet: true };
  }
  return '';
}

/** Adds the table position to every call, for Password columns edited in a row dialog. */
export function withSecretTable(handler: VfSecretHandler, table: { fieldname: string; rowIndex: number }): VfSecretHandler {
  return {
    save: (value, context) => handler.save(value, { ...context, table }),
    clear: handler.clear ? context => handler.clear!({ ...context, table }) : undefined
  };
}
