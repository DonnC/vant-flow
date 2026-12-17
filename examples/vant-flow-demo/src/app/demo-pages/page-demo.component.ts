import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { VfPage, VfPageData, VfPageDataRequest, VfPageDefinition, VfPageOpenEvent, VfToastOutlet } from 'vant-flow';
import definition from '../../../../../data/examples/example-page.json';

const ANSWERS: Record<string, unknown> = {
  my_open: 7, overdue: 3, projects: 4,
  next: [
    { label: 'Fix the branch printer', description: 'Due Monday', badge: 'High', target: '/tasks/1' },
    { label: 'Call the paper supplier', description: 'Due Tuesday', target: '/tasks/2' },
    { label: 'Send the October timesheets', description: 'Due yesterday', badge: 'Medium', target: '/tasks/3' },
  ],
};

@Component({
  selector: 'app-page-demo',
  imports: [VfPage, VfToastOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto min-h-screen max-w-5xl p-4 sm:p-8">
      <vf-page [page]="page" [dataSource]="load" [metadata]="metadata" (open)="follow($event)" />
      <p class="mt-6 text-xs text-vf-neutral-400" aria-live="polite">{{ opened() }}</p>
    </main>
    <vf-toast-outlet />
  `,
  styles: ':host { display: block; background: #f8fafc; }'
})
export class PageDemoComponent {
  readonly page = definition as VfPageDefinition;
  readonly opened = signal('Press a number, a row or a link.');
  readonly metadata = { rates: async () => ({ value: 26.41, day: 'Today' }) };

  /** A host asks its server here, once for all blocks. */
  readonly load = async ({ blocks }: VfPageDataRequest): Promise<Record<string, VfPageData>> => {
    await new Promise(resolve => setTimeout(resolve, 400));
    return Object.fromEntries(blocks.filter(block => block.fieldname in ANSWERS)
      .map(block => [block.fieldname, { value: ANSWERS[block.fieldname] }]));
  };

  follow({ target, event }: VfPageOpenEvent) {
    event.preventDefault();
    this.opened.set(`Opens ${target}`);
  }
}
