import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DocumentDefinition, VfSecretContext, VfSecretHandler, VfSecretState } from '../../models/document.model';
import { provideVfFlow } from '../../config';
import { VF_THEME_STYLE_ATTRIBUTE } from '../../theme/theme';
import { toSecretFormValue } from '../../secret-field';
import { VfRenderer } from './form-renderer.component';

describe('Password fields with a host secret handler', () => {
  let fixture: ComponentFixture<VfRenderer>;
  let saved: Array<{
    value: string;
    context: VfSecretContext;
  }>;
  let handler: VfSecretHandler;

  const schema = (): DocumentDefinition => ({
    name: 'Connection',
    sections: [{
      id: 'main', label: 'Main', columns: [{
        id: 'col', fields: [
          { id: 'f-host', fieldname: 'host', fieldtype: 'Data', label: 'Host' },
          { id: 'f-pass', fieldname: 'api_password', fieldtype: 'Password', label: 'API password', mandatory: true, regex: '^.{12,}$' },
          {
            id: 'f-keys', fieldname: 'keys', fieldtype: 'Table', label: 'Keys',
            table_fields: [{ id: 'c-name', fieldname: 'name', fieldtype: 'Data', label: 'Name' }, { id: 'c-secret', fieldname: 'secret', fieldtype: 'Password', label: 'Secret' }]
          } as any
        ]
      }]
    }]
  });

  const passwordInput = (): HTMLInputElement => fixture.nativeElement.querySelector('[data-vf-field="api_password"] input[type="password"]');
  const typeSecret = async (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => document.head.querySelectorAll(`style[${VF_THEME_STYLE_ATTRIBUTE}]`).forEach(style => style.remove()));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VfRenderer], providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideVfFlow()] }).compileComponents();
    fixture = TestBed.createComponent(VfRenderer);
    saved = [];
    handler = {
      save: async (value, context) => { saved.push({ value, context }); return { isSet: true, ref: 'staged-' + saved.length, hint: '•••• ' + value.slice(-2) }; },
      clear: () => ({ isSet: false })
    };
  });

  it('keeps today\'s plain string behaviour when no handler is set', () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.initialData = { api_password: 'plain-value' };
    fixture.detectChanges();
    expect(form.formData['api_password']).toBe('plain-value');
    expect(fixture.nativeElement.querySelector('[data-vf-secret]')).toBeNull();
  });

  it('sends the typed value only to the handler and keeps the returned state', async () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    const changes: any[] = [];
    form.formChange.subscribe(event => changes.push(event));
    fixture.detectChanges();

    await typeSecret(passwordInput(), 'correct-horse-battery');

    expect(saved.length).toBe(1);
    expect(saved[0].value).toBe('correct-horse-battery');
    expect(saved[0].context.fieldname).toBe('api_password');
    expect(saved[0].context.frm).toBe(form.ctx);
    expect(form.formData['api_password']).toEqual({ isSet: true, ref: 'staged-1', hint: '•••• ry' });
    expect(JSON.stringify(changes.map(change => change.data))).not.toContain('correct-horse-battery');
    expect(form.ctx.get_value('api_password')).toEqual(expect.objectContaining({ isSet: true }));
    expect(fixture.nativeElement.querySelector('[data-vf-secret="set"]')).not.toBeNull();
    expect(fixture.nativeElement.innerHTML).not.toContain('correct-horse-battery');
  });

  it('never keeps a plain value from initial data or scripts', () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue(undefined);
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    form.initialData = { api_password: 'leaked-from-host', keys: [{ name: 'one', secret: 'leaked-cell' }] };
    fixture.detectChanges();

    expect(form.formData['api_password']).toEqual({ isSet: true });
    expect(form.formData['keys'][0].secret).toEqual({ isSet: true });
    form.ctx.set_value('api_password', 'from-script');
    expect(form.formData['api_password']).toEqual({ isSet: true });
    expect(JSON.stringify(form.formData)).not.toMatch(/leaked|from-script/);
    expect(fixture.nativeElement.innerHTML).not.toMatch(/leaked|from-script/);
    expect(warn).toHaveBeenCalled();
  });

  it('treats a missing secret as empty for required checks and skips the regex for stored secrets', () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    fixture.detectChanges();
    expect(form.validate()).toBe(false);
    expect(form.validationErrors).toContain('api_password');

    form.onFieldChange('api_password', { isSet: true, ref: 'r' } as VfSecretState);
    expect(form.validate()).toBe(true);
  });

  it('shows only set or not set in read-only forms', () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    form.readonly = true;
    form.initialData = { api_password: { isSet: true, hint: '•••• 21' } };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-vf-field="api_password"] [data-vf-secret="set"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-vf-field="api_password"] input')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-vf-field="api_password"] button')).toBeNull();
  });

  it('clears through the handler and leaves an empty value', async () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    form.initialData = { api_password: { isSet: true } };
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-vf-field="api_password"] [data-vf-secret-action="clear"] button').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(form.formData['api_password']).toBe('');
  });

  it('passes the table position for Password columns', async () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    form.initialData = { keys: [{ name: 'one', secret: '' }, { name: 'two', secret: '' }] };
    fixture.detectChanges();
    const cells = fixture.nativeElement.querySelectorAll('[data-vf-field="keys"] tbody input[type="password"]');
    await typeSecret(cells[1], 'row-two-secret');
    expect(saved[0].context.table).toEqual({ fieldname: 'keys', rowIndex: 1 });
    expect(form.formData['keys'][1].secret).toEqual(expect.objectContaining({ isSet: true, ref: 'staged-1' }));
  });

  it('keeps the current value and reports an error when the handler fails', async () => {
    const error = vi.spyOn(console, 'error').mockReturnValue(undefined);
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = { save: () => Promise.reject(new Error('offline')) };
    fixture.detectChanges();
    await typeSecret(passwordInput(), 'another-long-secret');
    expect(form.formData['api_password']).toBe('');
    expect(fixture.nativeElement.querySelector('[data-vf-field="api_password"] [role="alert"]')?.textContent).toContain('Could not save');
    expect(error).toHaveBeenCalled();
  });

  it('leaves script dialogs plain, but routes row dialogs through the handler with the row position', async () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.secretHandler = handler;
    form.initialData = { keys: [{ name: 'one', secret: '' }] };
    fixture.detectChanges();
    const prompt = vi.spyOn((form.ctx as any).appUtility, 'prompt').mockResolvedValue(null);

    form.ctx.prompt([{ id: 'p', fieldname: 'code', fieldtype: 'Password', label: 'Code' }]);
    expect(vi.mocked(prompt).mock.lastCall![9]).toBeUndefined();

    form.editTableRow(form.document.sections![0].columns[0].fields[2], 0);
    const rowHandler = vi.mocked(prompt).mock.lastCall![9] as VfSecretHandler;
    await rowHandler.save('row-secret', { field: {} as any, fieldname: 'secret', currentValue: null, frm: form.ctx });
    expect(saved[0].context.table).toEqual({ fieldname: 'keys', rowIndex: 0 });
  });

  it('gives a row dialog the choices a script set on a column', () => {
    const form = fixture.componentInstance;
    form.document = schema();
    form.initialData = { keys: [{ name: 'one', secret: '' }] };
    fixture.detectChanges();
    const prompt = vi.spyOn((form.ctx as any).appUtility, 'prompt').mockResolvedValue(null);
    form.ctx.set_df_property('keys', 'options', 'alpha\nbeta', 'name');

    form.editTableRow(form.document.sections![0].columns[0].fields[2], 0);
    const fields = vi.mocked(prompt).mock.lastCall![0] as { fieldname: string; options?: string }[];
    expect(fields.find(field => field.fieldname === 'name')?.options).toBe('alpha\nbeta');
  });

  it('normalizes only documented state keys', () => {
    expect(toSecretFormValue({ isSet: true, ref: 'r', extra: 'drop-me' } as any)).toEqual({ isSet: true, ref: 'r' });
    expect(toSecretFormValue({ isSet: false, ref: 'r' })).toBe('');
    expect(toSecretFormValue(null)).toBe('');
  });
});
