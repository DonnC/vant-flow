import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { VfResizablePanel } from './resizable-panel.directive';

@Component({
  imports: [VfResizablePanel],
  template: `<aside vfResizablePanel="test-panel" style="position: fixed; width: 300px"></aside>`
})
class Host {}

describe('VfResizablePanel', () => {
  beforeEach(() => localStorage.removeItem('vf.panel-width.test-panel'));

  it('adds a keyboard-usable handle on the panel edge', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector('[role="separator"]') as HTMLElement;
    expect(handle).toBeTruthy();
    expect(handle.getAttribute('aria-label')).toBe('Resize panel');
    expect(handle.tabIndex).toBe(0);
  });

  it('forgets the saved width on Home', () => {
    localStorage.setItem('vf.panel-width.test-panel', '500');
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector('[role="separator"]') as HTMLElement;
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    expect(localStorage.getItem('vf.panel-width.test-panel')).toBeNull();
  });
});
