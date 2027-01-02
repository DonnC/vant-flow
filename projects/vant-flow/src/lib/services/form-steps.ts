import { WritableSignal } from '@angular/core';
import { DocumentDefinition } from '../models/document.model';

/** What moving between steps needs from the form. */
export interface VfFormStepsHost {
  document(): DocumentDefinition;
  index: WritableSignal<number>;
  hidden(stepId: string): boolean;
  trigger(event: string, data?: unknown): boolean;
  scrollToTop(): void;
}

/**
 * Moving between the steps of a guided form, or the tabs of a tabbed one (tabs are steps shown as tabs), behind
 * `frm.next_step`, `frm.go_to_step`, `frm.go_to_tab` and friends. Tabbed forms also fire tab events with tab ids.
 */
export class VfFormSteps {
  constructor(private readonly host: VfFormStepsHost) {}

  tabbed(): boolean {
    const doc = this.host.document();
    return !!(doc?.is_stepper && doc.is_tabbed);
  }

  next() {
    const steps = this.steps(), from = this.host.index();
    if (!steps || from >= steps.length - 1) return;
    const to = this.visibleFrom(from + 1, 1);
    if (to >= 0 && this.mayLeave(from, to)) this.enter(from, to);
  }

  previous() {
    const from = this.host.index();
    if (!this.steps() || from <= 0) return;
    const to = this.visibleFrom(from - 1, -1);
    if (to >= 0) this.enter(from, to);
  }

  goTo(indexOrId: number | string) {
    const steps = this.steps();
    if (!steps) return;
    const from = this.host.index();
    const to = typeof indexOrId === 'number' ? indexOrId : steps.findIndex(step => step.id === indexOrId);
    if (to < 0 || to >= steps.length || to === from) return;
    if (this.host.hidden(steps[to].id)) { console.warn(`[frm] cannot jump to hidden step: ${indexOrId}`); return; }
    if (this.mayLeave(from, to)) this.enter(from, to);
  }

  currentTab(): string | undefined {
    return this.tabbed() ? this.host.document().steps?.[this.host.index()]?.id : undefined;
  }

  private steps() {
    const doc = this.host.document();
    return doc.is_stepper ? doc.steps : undefined;
  }

  /**
   * Asks listeners before leaving. Tabbed forms ask `before_tab_change` with tab ids (`{ from: 'details', to: 'files' }`),
   * then `before_step_change` with indexes, which older scripts use.
   */
  private mayLeave(from: number, to: number): boolean {
    if (this.tabbed() && this.host.trigger('before_tab_change', this.move(from, to)) === false) return false;
    return this.host.trigger('before_step_change', { from, to }) !== false;
  }

  private move(from: number, to: number) {
    const steps = this.host.document().steps ?? [];
    return { from: steps[from]?.id, to: steps[to]?.id, from_index: from, to_index: to };
  }

  /** The first step at or after `index` (or at or before, going back) that is not hidden; -1 when none. */
  private visibleFrom(index: number, direction: 1 | -1): number {
    const steps = this.host.document().steps ?? [];
    for (let at = index; at >= 0 && at < steps.length; at += direction) if (!this.host.hidden(steps[at].id)) return at;
    return -1;
  }

  private enter(from: number, to: number) {
    this.host.index.set(to);
    if (this.tabbed()) this.host.trigger('after_tab_change', this.move(from, to));
    this.host.trigger('after_step_change', { from, to });
    this.host.scrollToTop();
  }
}
