import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { VF_PAGE_BLOCK, VF_PAGE_BLOCK_TYPES, VfPageBlock, VfPageBlockHost } from '../../models/page.model';
import { VF_BUILT_IN_PAGE_BLOCKS } from './page-blocks';
import type { VfPage } from './page.component';

/** One block on the page: finds the component of its type and gives it its value. */
@Component({
  selector: 'vf-page-block',
  imports: [NgComponentOutlet],
  providers: [{ provide: VF_PAGE_BLOCK, useExisting: VfPageBlockView }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (component(); as component) {
      <ng-container *ngComponentOutlet="component" />
    } @else {
      <p class="text-xs text-vf-danger-600">Unknown block type {{ block().type }}.</p>
    }
  `
})
export class VfPageBlockView implements VfPageBlockHost {
  private readonly types = [...inject(VF_PAGE_BLOCK_TYPES), ...VF_BUILT_IN_PAGE_BLOCKS];
  readonly page = input.required<VfPage>();
  readonly source = input.required<VfPageBlock>();

  /** With the changes scripts made through `frm.set_df_property`. */
  readonly block = computed(() => {
    this.page().ready();
    return { ...this.source(), ...this.page().ctx.fieldSignals.get(this.source().fieldname)?.() } as VfPageBlock;
  });
  readonly value = computed(() => {
    this.page().ctx.valueUpdateSignal();
    return this.page().values[this.source().fieldname];
  });
  readonly loading = computed(() => this.page().loading().has(this.source().fieldname));
  readonly error = computed(() => this.page().errors()[this.source().fieldname] ?? null);
  readonly component = computed(() => this.types.find(item => item.type === this.source().type)?.component);

  get frm() { return this.page().ctx; }

  href(target: string | undefined): string | null {
    return target ? this.page().href()(target) : null;
  }

  open(target: string | undefined, event: Event): void {
    if (target) this.page().open.emit({ target, block: this.block(), event });
  }
}
