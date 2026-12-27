import { InjectionToken } from '@angular/core';
import type { VfFormContext } from './services/form-context';

/**
 * Prints a form in place of the browser's printing of the page, for example to open the host's own print dialog with
 * server layouts and PDFs. Called when a script runs `frm.print()`.
 */
export type VfPrintHandler = (form: VfFormContext) => void;

/** Provided through `provideVfFlow({ printHandler })`, or directly. Without it, `frm.print()` prints the page. */
export const VF_PRINT_HANDLER = new InjectionToken<VfPrintHandler>('VF_PRINT_HANDLER');
