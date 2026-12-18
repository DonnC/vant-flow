import { ComponentFixture } from '@angular/core/testing';

// Browser features the tests' simulated page lacks. Tests replace them where what they do matters.
Element.prototype.scrollIntoView ??= () => undefined;
window.matchMedia ??= ((query: string) => ({ matches: false, media: query })) as typeof window.matchMedia;

/** Lets started work, such as a file being resolved, finish and reach the page. */
export async function settle(fixture: ComponentFixture<unknown>) {
  await new Promise(resolve => setTimeout(resolve));
  await fixture.whenStable();
  fixture.detectChanges();
}
