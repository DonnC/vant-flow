import { TestBed } from '@angular/core/testing';
import { VfSectionShell } from './section-shell.component';

describe('VfSectionShell', () => {
    const render = (inputs: Partial<VfSectionShell>) => {
        const fixture = TestBed.createComponent(VfSectionShell);
        Object.assign(fixture.componentInstance, inputs);
        fixture.detectChanges();
        return fixture;
    };

    it('draws a flat section by default and a card when asked', () => {
        expect(render({ title: 'Details' }).nativeElement.querySelector('.vf-section--card')).toBeNull();
        expect(render({ title: 'Details', variant: 'card' }).nativeElement.querySelector('.vf-section--card')).not.toBeNull();
    });

    it('toggles from the keyboard only when collapsible', () => {
        const fixture = render({ title: 'Details', collapsible: true });
        const toggled = vi.spyOn(fixture.componentInstance.toggled, 'emit').mockReturnValue(undefined);
        const header = fixture.nativeElement.querySelector('.vf-section__header') as HTMLElement;
        expect(header.getAttribute('role')).toBe('button');
        header.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
        expect(toggled).toHaveBeenCalledTimes(1);

        const flat = render({ title: 'Details' });
        expect((flat.nativeElement.querySelector('.vf-section__header') as HTMLElement).getAttribute('role')).toBeNull();
    });
});
