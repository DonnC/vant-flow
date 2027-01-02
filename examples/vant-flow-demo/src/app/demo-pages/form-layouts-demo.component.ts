import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { DocumentDefinition, VfBuilder, VfFormContext, VfRenderer, VfRendererButtonEvent, VfRendererChangeEvent, VfToastOutlet } from 'vant-flow';
import { ActivatedRoute } from '@angular/router';
import definition from '../../../../../data/examples/example-form-layouts.json';

@Component({
  selector: 'app-form-layouts-demo', standalone: true,
  imports: [VfRenderer, VfBuilder, VfToastOutlet],
  template: `
    <header class="review-header"><div><h1>Vant Flow</h1><p>Form layouts</p></div><a href="/demo/builder-host-controls">Visual builder ↗</a></header>
    <div class="workspace">
      <aside class="settings" aria-label="Demo settings">
        <h2>Choose a form</h2>
        <div class="presets">
          @for (name of presets; track name; let i = $index) {
            <button type="button" [attr.aria-pressed]="variant() === i" (click)="variant.set(i)">{{ i + 1 }} · {{ name }}</button>
          }
        </div>
        <fieldset><legend>Form flow</legend>
          <label><input type="radio" name="flow" [checked]="variant() < 2" (change)="setFlow(false)">Continuous form</label>
          <label><input type="radio" name="flow" [checked]="variant() === 2 || variant() === 3" (change)="setFlow(true)">Guided steps</label>
          <label><input type="radio" name="flow" [checked]="variant() === 4" (change)="variant.set(4)">Tabs</label>
        </fieldset>
        <fieldset><legend>Sections</legend><label><input type="checkbox" [checked]="withNavigation()" (change)="setNavigation($any($event.target).checked)">Section navigation</label></fieldset>
        <fieldset><legend>Preview width</legend><div class="widths"><button type="button" [attr.aria-pressed]="!narrow()" (click)="narrow.set(false)">Wide</button><button type="button" [attr.aria-pressed]="narrow()" (click)="narrow.set(true)">Narrow</button></div>
          <label><input type="checkbox" [checked]="extra()" (change)="extra.set($any($event.target).checked)">Extra sections</label>
        </fieldset>
        <button type="button" class="builder-button" [attr.aria-pressed]="builder()" (click)="builder.set(!builder())">{{ builder() ? 'Show form' : 'Edit in builder' }}</button>
      </aside>
      <main class="preview-area">
        <div class="caption">{{ variant() === 4 ? 'Tabs' : variant() >= 2 ? 'Guided steps' : 'Continuous form' }} · {{ withNavigation() ? 'section navigation' : 'normal sections' }}@if (lastEvent()) { · {{ lastEvent() }} }</div>
        <div class="viewport" [class.narrow]="narrow()" [class.building]="builder()">
          @if (builder()) {
            <vf-builder [initialSchema]="schema()" (schemaChange)="acceptSchema($event)"></vf-builder>
          } @else {
            <vf-renderer [document]="schema()" [initialData]="initialValues" (formReady)="configure($event)"
              (formChange)="changed($event)" (formAction)="submitted($event)"></vf-renderer>
          }
        </div>
      </main>
    </div><vf-toast-outlet></vf-toast-outlet>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    :host{display:block;min-height:100vh;background:#f6f7fa;color:#252735;font:13px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
    button,input{font:inherit}button{cursor:pointer}button:focus-visible,a:focus-visible{outline:2px solid #4f46e5;outline-offset:3px}
    .review-header{display:flex;align-items:center;justify-content:space-between;padding:18px 28px;background:white;border-bottom:1px solid #e2e4eb}.review-header h1{font-size:15px;font-weight:600;margin:0}.review-header p{font-size:12px;color:#747b8b;margin:0}.review-header a{color:#697183;font-size:12px;text-decoration:none}
    .workspace{display:grid;grid-template-columns:240px minmax(0,1fr);gap:24px;padding:24px;max-width:1600px;margin:auto}.settings{align-self:start;padding:18px;border:1px solid #e0e2e9;border-radius:9px;background:white}.settings h2{font-size:13px;font-weight:600;margin:0 0 12px}.presets{display:grid;gap:6px}.presets button,.widths button,.builder-button{border:1px solid #dfe1ea;border-radius:6px;background:white;color:#61697a;font-size:12px;padding:9px 10px;text-align:left}.presets button[aria-pressed=true],.widths button[aria-pressed=true],.builder-button[aria-pressed=true]{color:#4f46e5;background:#f6f5ff;border-color:#bcb7f2}
    fieldset{min-width:0;margin:20px 0 0;padding:12px 0 0;border:0;border-top:1px solid #e6e8ef}legend{font-size:12px;font-weight:600;padding:0 0 8px}label{display:flex;align-items:center;gap:8px;margin:8px 0;font-size:12px;color:#596173}input{accent-color:#4f46e5}.widths{display:flex;gap:4px}.widths button{flex:1;text-align:center;padding:6px}.builder-button{width:100%;margin-top:18px;text-align:center}.preview-area{min-width:0}.caption{color:#747b8b;font-size:12px;margin-bottom:12px}.viewport{height:780px;overflow:auto;width:100%;max-width:1100px;margin:auto;scrollbar-gutter:stable}.viewport.narrow{max-width:420px}.viewport.building{height:820px;max-width:none;overflow:hidden}.viewport.building vf-builder{display:block;height:100%}
    @media(max-width:800px){.workspace{display:block;padding:12px}.settings{margin-bottom:16px}.presets{grid-template-columns:1fr 1fr}.settings fieldset{display:inline-block;vertical-align:top;margin-right:20px}.viewport{height:auto;overflow:visible;scrollbar-gutter:auto}.viewport.narrow{max-width:420px}.caption{margin-top:12px}.review-header{padding:14px 20px}.viewport.building{height:760px}}
  `]
})
export class FormLayoutsDemoComponent {
  readonly presets = ['Normal sections', 'Sections + navigation', 'Stepper + navigation', 'Stepper only', 'Tabs'];
  /** The last tab or table event a script heard, shown in the caption. */
  readonly lastEvent = signal('');
  private readonly route = inject(ActivatedRoute);
  private readonly requestedVariant = Number(this.route.snapshot.queryParamMap.get('layout') ?? 1);
  readonly variant = signal(Number.isInteger(this.requestedVariant) && this.requestedVariant >= 0 && this.requestedVariant <= 4 ? this.requestedVariant : 1);
  readonly narrow = signal(this.route.snapshot.queryParamMap.get('width') === 'narrow');
  readonly extra = signal(false);
  readonly builder = signal(false);
  readonly authored = signal<DocumentDefinition | null>(null);
  initialValues: Record<string, unknown> = {};
  readonly withNavigation = computed(() => this.variant() === 1 || this.variant() === 2);
  readonly schema = computed<DocumentDefinition>(() => {
    const doc = structuredClone(this.authored() || definition) as DocumentDefinition;
    const sections = doc.is_stepper ? doc.steps!.flatMap(step => step.sections) : doc.sections;
    const steps = doc.is_stepper ? doc.steps! : [{ id: 'details', title: 'Details', sections }];
    if (this.extra()) for (const step of steps) {
      for (let i = 0; i < 8; i++) step.sections.push({ id: `extra-${step.id}-${i}`, label: ['Equipment checks', 'Measurements', 'Corrective actions', 'Supplier details', 'Related records', 'Compliance checks', 'Calibration records', 'Supporting documentation'][i], columns: [{ id: `extra-col-${step.id}-${i}`, fields: [{ id: `extra-field-${step.id}-${i}`, fieldname: `extra_${step.id}_${i}`, fieldtype: 'Text', label: 'Notes' }] }] });
    }
    if (!this.authored()) steps[0].sections.splice(1, 0, ...AMOUNTS_SECTIONS());
    const stepped = this.variant() >= 2;
    return { ...doc, is_stepper: stepped, is_tabbed: this.variant() === 4 || undefined, show_section_navigator: this.withNavigation(), sections: stepped ? [] : steps.flatMap(step => step.sections), steps: stepped ? steps : undefined };
  });
  setFlow(guided: boolean) { this.variant.set(guided ? (this.withNavigation() ? 2 : 3) : (this.withNavigation() ? 1 : 0)); }
  setNavigation(enabled: boolean) { if (this.variant() !== 4) this.variant.set(this.variant() >= 2 ? (enabled ? 2 : 3) : (enabled ? 1 : 0)); }
  acceptSchema(doc: DocumentDefinition) {
    this.authored.set(doc);
    this.variant.set(doc.is_tabbed ? 4 : doc.is_stepper ? (doc.show_section_navigator ? 2 : 3) : (doc.show_section_navigator ? 1 : 0));
  }
  changed(event: VfRendererChangeEvent) { Object.assign(this.initialValues, event.data); }
  configure(frm: VfFormContext) {
    frm.add_custom_button('Save draft', context => { context.msgprint('Demo draft retained in this page only.'); return false; }, 'secondary', false);
    // A prompt with named buttons, acting on the rows ticked in the table.
    frm.add_custom_button('Remove ticked lines', async context => {
      const ticked = context.get_selected('lines');
      if (!ticked.length) { context.msgprint('Tick some lines first.'); return false; }
      const answer = await context.prompt([{ id: 'why', fieldname: 'why', fieldtype: 'Data', label: 'Why remove them?', mandatory: true }],
        undefined, { title: `Remove ${ticked.length} line(s)?`, submit_label: 'Remove lines', cancel_label: 'Keep' });
      if (answer) context.remove_rows('lines', ticked);
      return false;
    }, 'secondary', false);
    // Enough buttons to see the header stay tidy: groups become dropdowns, extras go under More (⋯).
    for (const name of ['Statement', 'Aging', 'Audit trail']) frm.add_custom_button(name, context => { context.msgprint(name + ' (demo)'); return false; }, { group: 'Reports', disable_on_readonly: false });
    for (const name of ['Email', 'WhatsApp']) frm.add_custom_button(name, context => { context.msgprint('Share by ' + name + ' (demo)'); return false; }, { group: 'Share', disable_on_readonly: false });
    for (const name of ['Duplicate', 'Archive', 'Print label']) frm.add_custom_button(name, context => { context.msgprint(name + ' (demo)'); return false; }, 'secondary', false);
    frm.on('after_tab_change', (move: { from: string; to: string }) => this.lastEvent.set(`tab ${move.from} → ${move.to}`));
    frm.on('lines_select', (value: { rows: unknown[] }) => this.lastEvent.set(`${value.rows.length} line(s) ticked`));
    frm.on('lines_remove_rows', (value: { rows: unknown[] }) => this.lastEvent.set(`${value.rows.length} line(s) removed together`));
  }
  submitted(event: VfRendererButtonEvent) { event.frm.msgprint('Demo validation passed. No data was sent.'); }
}

/** New field types and a table with tickable rows, added to the sample form. */
const AMOUNTS_SECTIONS = () => [{
  id: 'amounts', label: 'Amounts and time', columns: [
    { id: 'amounts-a', fields: [
      { id: 'f-currency', fieldname: 'currency', fieldtype: 'Select' as const, label: 'Currency', options: 'USD\nZAR\nEUR', default: 'USD' },
      { id: 'f-quote', fieldname: 'quote_amount', fieldtype: 'Currency' as const, label: 'Quote', options: 'currency', default: 1250.5 },
      { id: 'f-fee', fieldname: 'call_out_fee', fieldtype: 'Currency' as const, label: 'Call-out fee (always USD)', options: 'USD', read_only: true, default: 45 }
    ] },
    { id: 'amounts-b', fields: [
      { id: 'f-discount', fieldname: 'discount', fieldtype: 'Percent' as const, label: 'Discount', precision: 1, default: 7.5 },
      { id: 'f-time', fieldname: 'time_on_site', fieldtype: 'Duration' as const, label: 'Time on site', default: 5400, description: 'Type 1h 30m, 90m or 1:30.' },
      { id: 'f-note', fieldname: 'plain_note', fieldtype: 'Html' as const, label: 'Note', hide_label: true, options: '<p style="font-size:12px;color:#6b7280">This note has no label (hide_label).</p>' }
    ] }
  ]
}, {
  id: 'lines-section', label: 'Lines', columns: [{ id: 'lines-col', fields: [{
    id: 'f-lines', fieldname: 'lines', fieldtype: 'Table' as const, label: 'Lines', default: [
      { item: 'Filter', cost: 12.5, time: 900 }, { item: 'Belt', cost: 30, time: 1800 }, { item: 'Labour', cost: 60, time: 3600 }
    ],
    table_fields: [
      { id: 'c-item', fieldname: 'item', fieldtype: 'Data' as const, label: 'Item', in_list_view: true },
      { id: 'c-cost', fieldname: 'cost', fieldtype: 'Currency' as const, label: 'Cost', options: 'USD', in_list_view: true },
      { id: 'c-time', fieldname: 'time', fieldtype: 'Duration' as const, label: 'Time', in_list_view: true }
    ]
  }] }]
}];
