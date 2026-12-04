import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { VF_THEME_CSS } from './theme-css.generated';

/** Marks the injected stylesheet, so it is added once however many injectors provide Vant Flow. */
export const VF_THEME_STYLE_ATTRIBUTE = 'data-vant-flow-theme';

/**
 * Adds Vant Flow's colour variables and themed utilities to the page.
 *
 * The stylesheet goes first in <head>, so the host's own styles override it. Its variables have zero
 * specificity: set `--vf-primary-600` and friends on :root, a theme class or any container to theme Vant.
 */
export function installVfTheme(document: Document = inject(DOCUMENT)): void {
    if (!document?.head || document.head.querySelector(`style[${VF_THEME_STYLE_ATTRIBUTE}]`)) {
        return;
    }
    const style = document.createElement('style');
    style.setAttribute(VF_THEME_STYLE_ATTRIBUTE, '');
    style.textContent = VF_THEME_CSS;
    document.head.insertBefore(style, document.head.firstChild);
}
