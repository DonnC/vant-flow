import { InjectionToken } from '@angular/core';

/**
 * Whether `frm.prompt` may show Password fields. On by default. An app that wants passwords typed only on a
 * page of its own, out of reach of form scripts, provides `false`: a prompt with a Password field then fails
 * with an error instead of opening.
 */
export const VF_PROMPT_PASSWORDS = new InjectionToken<boolean>('VF_PROMPT_PASSWORDS', { providedIn: 'root', factory: () => true });
