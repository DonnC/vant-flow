import { InjectionToken } from '@angular/core';

/**
 * Set to true by a host app that already shows failed requests (for example from an HTTP interceptor), so
 * `frm.call` returns the failure to the script without a second message of its own.
 */
export const VF_HOST_SHOWS_CALL_ERRORS = new InjectionToken<boolean>('VF_HOST_SHOWS_CALL_ERRORS', { providedIn: 'root', factory: () => false });
