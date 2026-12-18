import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { provideVfFlow } from '../config';
import { VF_THEME_STYLE_ATTRIBUTE } from './theme';

describe('Vant Flow theme', () => {
    const themeStyles = () => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`);

    beforeEach(() => themeStyles().forEach(style => style.remove()));
    afterEach(() => themeStyles().forEach(style => style.remove()));

    it('adds the theme stylesheet once, first in head, so host styles override it', () => {
        TestBed.configureTestingModule({ providers: [provideVfFlow()] });
        TestBed.inject(DOCUMENT);
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [provideVfFlow()] });
        TestBed.inject(DOCUMENT);

        expect(themeStyles().length).toBe(1);
        expect(document.head.firstElementChild?.hasAttribute(VF_THEME_STYLE_ATTRIBUTE)).toBe(true);
        expect(themeStyles()[0].textContent).toContain(':where(:root)');
        expect(themeStyles()[0].textContent).toContain('--vf-primary-600: 79 70 229');
    });

    it('resolves themed classes through variables the host can override', () => {
        TestBed.configureTestingModule({ providers: [provideVfFlow()] });
        TestBed.inject(DOCUMENT);
        const host = document.createElement('div');
        host.style.setProperty('--vf-primary-600', '1 2 3');
        const button = document.createElement('button');
        button.className = 'bg-vf-primary-600';
        host.appendChild(button);
        document.body.appendChild(host);

        expect(getComputedStyle(button).backgroundColor).toBe('rgb(1, 2, 3)');
        host.remove();
    });

    it('preserves read-only control borders, padding and surface while editing stays disabled', () => {
        TestBed.configureTestingModule({ providers: [provideVfFlow()] });
        TestBed.inject(DOCUMENT);
        const host = document.createElement('div');
        const input = document.createElement('input');
        input.className = 'vf-control';
        input.value = 'Read-only value';
        host.appendChild(input);
        document.body.appendChild(host);
        const before = getComputedStyle(input);
        const appearance = [before.borderColor, before.paddingLeft, before.backgroundColor, before.minHeight];
        input.disabled = true;
        host.className = 'vf-readonly';
        const after = getComputedStyle(input);
        expect([after.borderColor, after.paddingLeft, after.backgroundColor, after.minHeight]).toEqual(appearance);
        expect(input.disabled).toBe(true);
        expect(input.value).toBe('Read-only value');
        host.remove();
    });

    it('leaves the page alone when the host opts out', () => {
        TestBed.configureTestingModule({ providers: [provideVfFlow({ injectTheme: false })] });
        TestBed.inject(DOCUMENT);

        expect(themeStyles().length).toBe(0);
    });
});
