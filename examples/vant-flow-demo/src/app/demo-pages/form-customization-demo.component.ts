import { Component, computed, signal, ChangeDetectionStrategy } from '@angular/core';
import { composeForm, DocumentDefinition, VfBuilder, VfCustomizeConfig, VfFormCustomization, VfRenderer, VfToastOutlet } from 'vant-flow';
import example from '../../../../../data/examples/example-form-customization.json';

const FORM = example.form as unknown as DocumentDefinition;
const INITIAL = example.customizations as unknown as VfFormCustomization[];

@Component({
  selector: 'app-form-customization-demo', standalone: true,
  imports: [VfRenderer, VfBuilder, VfToastOutlet],
  template: `
    <header class="review-header"><div><h1>Vant Flow</h1><p>Form customization</p></div><a href="/demo/form-layouts">Form layouts ↗</a></header>
    <div class="workspace">
      <aside class="settings" aria-label="Demo settings">
        <h2>Owners</h2>
        <div class="presets">
          @for (entry of saved(); track entry.owner) {
            <button type="button" [attr.aria-pressed]="owner() === entry.owner" (click)="customize(entry.owner)">
              {{ entry.label }} · {{ entry.fields.length }}
            </button>
          }
        </div>
        <button type="button" class="builder-button" [attr.aria-pressed]="!owner()" (click)="owner.set(null)">Form</button>
        @if (conflicts().length) {
          <fieldset><legend>Conflicts</legend>
            @for (conflict of conflicts(); track $index) { <p class="conflict">{{ conflict.kind }} · {{ conflict.owner }}</p> }
          </fieldset>
        }
      </aside>
      <main class="preview-area">
        <div class="viewport" [class.building]="!!owner()">
          @if (config(); as active) {
            <vf-builder [initialSchema]="form" [customize]="active" [customization]="ownSaved()"
              (customizationChange)="draft.set($event)" (exitCustomize)="owner.set(null)">
              <button vfBuilderActions type="button" class="header-save" [disabled]="!draft()" (click)="save()">Save {{ active.label }}</button>
            </vf-builder>
          } @else {
            <vf-renderer [document]="composed().document"></vf-renderer>
          }
        </div>
      </main>
    </div><vf-toast-outlet></vf-toast-outlet>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    :host{display:block;min-height:100vh;background:#f6f7fa;color:#252735;font:13px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
    button{font:inherit;cursor:pointer}button:focus-visible,a:focus-visible{outline:2px solid #4f46e5;outline-offset:3px}
    .review-header{display:flex;align-items:center;justify-content:space-between;padding:18px 28px;background:white;border-bottom:1px solid #e2e4eb}.review-header h1{font-size:15px;font-weight:600;margin:0}.review-header p{font-size:12px;color:#747b8b;margin:0}.review-header a{color:#697183;font-size:12px;text-decoration:none}
    .workspace{display:grid;grid-template-columns:220px minmax(0,1fr);gap:24px;padding:24px;max-width:1600px;margin:auto}.settings{align-self:start;padding:18px;border:1px solid #e0e2e9;border-radius:9px;background:white}.settings h2{font-size:13px;font-weight:600;margin:0 0 12px}
    .presets{display:grid;gap:6px}.presets button,.builder-button{border:1px solid #dfe1ea;border-radius:6px;background:white;color:#61697a;font-size:12px;padding:9px 10px;text-align:left}.presets button[aria-pressed=true],.builder-button[aria-pressed=true]{color:#4f46e5;background:#f6f5ff;border-color:#bcb7f2}
    .builder-button{width:100%;margin-top:12px;text-align:center}.header-save{border:1px solid #4f46e5;border-radius:6px;background:#4f46e5;color:white;font-size:12px;font-weight:600;padding:6px 12px}.header-save:disabled{opacity:.5;cursor:default}
    fieldset{min-width:0;margin:20px 0 0;padding:12px 0 0;border:0;border-top:1px solid #e6e8ef}legend{font-size:12px;font-weight:600;padding:0 0 8px}.conflict{margin:4px 0;font-size:12px;color:#a15c07}
    .preview-area{min-width:0}.viewport{min-height:600px;width:100%;max-width:1100px;margin:auto}.viewport.building{height:820px;max-width:none;overflow:hidden}.viewport.building vf-builder{display:block;height:100%}
    @media(max-width:800px){.workspace{display:block;padding:12px}.settings{margin-bottom:16px}}
  `]
})
export class FormCustomizationDemoComponent {
  readonly form = FORM;
  readonly saved = signal<VfFormCustomization[]>(INITIAL);
  readonly owner = signal<string | null>(null);
  readonly draft = signal<VfFormCustomization | null>(null);

  readonly composed = computed(() => composeForm(this.form, this.saved()));
  readonly conflicts = computed(() => this.composed().conflicts);
  readonly ownSaved = computed(() => this.saved().find(entry => entry.owner === this.owner()) ?? null);
  readonly config = computed<VfCustomizeConfig | null>(() => {
    const own = this.ownSaved();
    if (!own) return null;
    return {
      owner: own.owner,
      label: own.label,
      fieldnamePrefix: `custom_${own.owner}_`,
      title: this.form.name,
      customizations: this.saved()
    };
  });

  customize(owner: string) {
    this.draft.set(null);
    this.owner.set(owner);
  }

  save() {
    const draft = this.draft();
    if (!draft) return;
    this.saved.update(all => all.map(entry => (entry.owner === draft.owner ? draft : entry)));
    this.draft.set(null);
  }
}
