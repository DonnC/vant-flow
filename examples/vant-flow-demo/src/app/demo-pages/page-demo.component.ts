import { ChangeDetectionStrategy, Component, OnDestroy, signal, viewChild } from '@angular/core';
import { VfPage, VfPageBuilder, VfPageData, VfPageDataRequest, VfPageDefinition, VfPageOpenEvent, VfToastOutlet } from 'vant-flow';
import definition from '../../../../../data/examples/example-page.json';

const ANSWERS: Record<string, unknown> = {
  my_open: 7, overdue: 3, projects: 4, blocked: 2,
  next: [
    { label: 'Fix the branch printer', description: 'Due Monday', badge: 'High', target: '/tasks/1' },
    { label: 'Call the paper supplier', description: 'Due Tuesday', target: '/tasks/2' },
    { label: 'Send the October timesheets', description: 'Due yesterday', badge: 'Medium', target: '/tasks/3' },
  ],
};

@Component({
  selector: 'app-page-demo',
  imports: [VfPage, VfPageBuilder, VfToastOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto min-h-screen max-w-5xl p-4 sm:p-8">
      @if (editing(); as draft) {
        <vf-page-builder [page]="draft" [dataSource]="load" [metadata]="metadata" [allowCode]="true" (pageChange)="editing.set($event)">
          <button type="button" class="vf-btn" (click)="reset()">Reset</button>
          <button type="button" class="vf-btn vf-btn--primary" (click)="page.set(draft); editing.set(null)">Done</button>
        </vf-page-builder>
      } @else {
        <div class="mb-2 flex justify-end gap-4 text-xs text-vf-neutral-500">
          <label class="flex items-center gap-1.5"><input type="checkbox" [checked]="live()" (change)="setLive($any($event.target).checked)">Someone else is working</label>
          <button type="button" class="underline" (click)="editing.set(page())">Customize</button>
        </div>
        <vf-page [page]="page()" [dataSource]="load" [metadata]="metadata" (open)="follow($event)" />
      }
      <p class="mt-6 text-xs text-vf-neutral-400" aria-live="polite">{{ opened() }}</p>
    </main>
    <vf-toast-outlet />
  `,
  styles: ':host { display: block; background: #f8fafc; }'
})
export class PageDemoComponent implements OnDestroy {
  readonly page = signal(definition as VfPageDefinition);
  readonly editing = signal<VfPageDefinition | null>(null);
  readonly live = signal(false);
  private readonly shown = viewChild(VfPage);
  private work?: ReturnType<typeof setInterval>;
  readonly opened = signal('Press a number, a row or a link.');
  readonly metadata = { rates: async () => ({ value: 26.41, day: 'Today' }) };

  /** A host asks its server here, once for all blocks. */
  readonly load = async ({ blocks }: VfPageDataRequest): Promise<Record<string, VfPageData>> => {
    await new Promise(resolve => setTimeout(resolve, 400));
    return Object.fromEntries(blocks.filter(block => block.fieldname in ANSWERS)
      .map(block => [block.fieldname, { value: ANSWERS[block.fieldname] }]));
  };

  /** Stands in for messages from a server: the page is told what changed and asks for it again. */
  setLive(on: boolean) {
    this.live.set(on);
    clearInterval(this.work);
    if (on) this.work = setInterval(() => {
      ANSWERS['my_open'] = Number(ANSWERS['my_open']) + 1;
      this.shown()?.changed(block => block.fieldname === 'my_open');
    }, 1000);
  }

  reset() {
    this.page.set(definition as VfPageDefinition);
    this.editing.set(null);
  }

  ngOnDestroy() {
    clearInterval(this.work);
  }

  follow({ target, event }: VfPageOpenEvent) {
    event.preventDefault();
    this.opened.set(`Opens ${target}`);
  }
}
