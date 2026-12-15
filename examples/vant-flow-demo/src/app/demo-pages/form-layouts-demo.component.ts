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
          <label><input type="radio" name="flow" [checked]="variant() >= 2" (change)="setFlow(true)">Guided steps</label>
        </fieldset>
        <fieldset><legend>Sections</legend><label><input type="checkbox" [checked]="withNavigation()" (change)="setNavigation($any($event.target).checked)">Section navigation</label></fieldset>
        <fieldset><legend>Preview width</legend><div class="widths"><button type="button" [attr.aria-pressed]="!narrow()" (click)="narrow.set(false)">Wide</button><button type="button" [attr.aria-pressed]="narrow()" (click)="narrow.set(true)">Narrow</button></div>
          <label><input type="checkbox" [checked]="extra()" (change)="extra.set($any($event.target).checked)">Extra sections</label>
        </fieldset>
        <button type="button" class="builder-button" [attr.aria-pressed]="builder()" (click)="builder.set(!builder())">{{ builder() ? 'Show form' : 'Edit in builder' }}</button>
      </aside>
      <main class="preview-area">
        <div class="caption">{{ variant() >= 2 ? 'Guided steps' : 'Continuous form' }} · {{ withNavigation() ? 'section navigation' : 'normal sections' }}</div>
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
  readonly presets = ['Normal sections', 'Sections + navigation', 'Stepper + navigation', 'Stepper only'];
  private readonly route = inject(ActivatedRoute);
  private readonly requestedVariant = Number(this.route.snapshot.queryParamMap.get('layout') ?? 1);
  readonly variant = signal(Number.isInteger(this.requestedVariant) && this.requestedVariant >= 0 && this.requestedVariant <= 3 ? this.requestedVariant : 1);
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
    return { ...doc, is_stepper: this.variant() >= 2, show_section_navigator: this.withNavigation(), sections: this.variant() < 2 ? steps.flatMap(step => step.sections) : [], steps: this.variant() >= 2 ? steps : undefined };
  });
  setFlow(guided: boolean) { this.variant.set(guided ? (this.withNavigation() ? 2 : 3) : (this.withNavigation() ? 1 : 0)); }
  setNavigation(enabled: boolean) { this.variant.set(this.variant() >= 2 ? (enabled ? 2 : 3) : (enabled ? 1 : 0)); }
  acceptSchema(doc: DocumentDefinition) {
    this.authored.set(doc);
    this.variant.set(doc.is_stepper ? (doc.show_section_navigator ? 2 : 3) : (doc.show_section_navigator ? 1 : 0));
  }
  changed(event: VfRendererChangeEvent) { Object.assign(this.initialValues, event.data); }
  configure(frm: VfFormContext) {
    frm.add_custom_button('Save draft', context => { context.msgprint('Demo draft retained in this page only.'); return false; }, 'secondary', false);
  }
  submitted(event: VfRendererButtonEvent) { event.frm.msgprint('Demo validation passed. No data was sent.'); }
}
