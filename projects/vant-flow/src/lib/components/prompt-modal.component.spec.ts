import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { VfPromptModal } from './prompt-modal.component';
import { By } from '@angular/platform-browser';
import { VfFormContext } from '../services/form-context';
import { VfAttachField } from './fields/attach-field.component';
import { VfUtilityService } from '../services/app-utility.service';

describe('Prompt media integration', () => {
  it('passes the owning form context to media uploads in a table-row prompt', async () => {
    await TestBed.configureTestingModule({ imports: [VfPromptModal], providers: [provideHttpClient(withXhr())] }).compileComponents();
    const fixture = TestBed.createComponent(VfPromptModal);
    const frm = {} as VfFormContext;
    const handler = vi.fn().mockName('mediaHandler').mockResolvedValue({ name: 'photo.png', fileId: 'stored' });
    fixture.componentInstance.frm = frm;
    fixture.componentInstance.mediaHandler = handler;
    fixture.componentInstance.fields = [{ id: 'upload', fieldname: 'upload', label: 'Upload', fieldtype: 'Attach' }];
    fixture.detectChanges();
    const attach = fixture.debugElement.query(By.directive(VfAttachField)).componentInstance as VfAttachField;
    await attach.onCameraSelected({ target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] } } as unknown as Event);
    expect(vi.mocked(handler).mock.lastCall![1].frm).toBe(frm);
    expect(fixture.componentInstance.values['upload'].fileId).toBe('stored');
    fixture.destroy();
  });

  it('gives a Link in a table-row prompt the owning form, so its choices can depend on it', async () => {
    await TestBed.configureTestingModule({ imports: [VfPromptModal], providers: [provideHttpClient(withXhr())] }).compileComponents();
    const fixture = TestBed.createComponent(VfPromptModal);
    const frm = {} as VfFormContext;
    const linkDataSource = vi.fn(async (_: unknown) => [{ id: 'status', title: 'Status' }]);
    Object.assign(fixture.componentInstance, { frm, linkDataSource, fields: [{ id: 'field', fieldname: 'field', label: 'Field', fieldtype: 'Link',
      link_config: { data_source: 'fields', mapping: { id: 'id', title: 'title' }, cache: false } }] });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('vf-link-field input').dispatchEvent(new Event('focus'));
    await vi.waitFor(() => expect(linkDataSource).toHaveBeenCalled());
    expect((linkDataSource.mock.calls[0][0] as { frm: unknown }).frm).toBe(frm);
    fixture.destroy();
  });

  it('searches a Link that only names its target, like a form field, when the host gives a data source', async () => {
    await TestBed.configureTestingModule({ imports: [VfPromptModal], providers: [provideHttpClient(withXhr())] }).compileComponents();
    const fixture = TestBed.createComponent(VfPromptModal);
    const linkDataSource = vi.fn(async (_: unknown) => [{ id: 'Manager', title: 'Manager' }]);
    Object.assign(fixture.componentInstance, { frm: {} as VfFormContext, linkDataSource,
      fields: [{ id: 'role', fieldname: 'role', label: 'Role', fieldtype: 'Link', options: 'Role' }] });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('vf-link-field input').dispatchEvent(new Event('focus'));
    await vi.waitFor(() => expect(linkDataSource).toHaveBeenCalled());
    const request = linkDataSource.mock.calls[0][0] as { field: { options: string }; config: { data_source: string } };
    expect(request.field.options).toBe('Role');
    expect(request.config.data_source).toBe('Role');
    expect(fixture.componentInstance.fields[0]).toBe(fixture.componentInstance.fields[0]);
    fixture.destroy();
  });

  it('shows fields under their headings, folds a collapsible group and hides fields whose condition is false', async () => {
    await TestBed.configureTestingModule({ imports: [VfPromptModal], providers: [provideHttpClient(withXhr())] }).compileComponents();
    const fixture = TestBed.createComponent(VfPromptModal);
    const later = { label: 'Time limit', description: 'Optional.', collapsible: true, collapsed: true };
    fixture.componentInstance.values = { kind: 'Draft' };
    fixture.componentInstance.fields = [
      { id: 'kind', fieldname: 'kind', label: 'Kind', fieldtype: 'Data', description: 'What happens here.' },
      { id: 'must', fieldname: 'must', label: 'Approvers must', fieldtype: 'Data', depends_on: "doc.kind === 'Review'" },
      { id: 'due', fieldname: 'due', label: 'Due in', fieldtype: 'Data', group: later }
    ];
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('What happens here.');
    expect(page.textContent).not.toContain('Approvers must');
    const fold = page.querySelector('details')!;
    expect(fold.open).toBe(false);
    expect(fold.querySelector('summary')!.textContent).toContain('Time limit');
    expect(fold.textContent).toContain('Optional.');
    fixture.componentInstance.updateValue('kind', 'Review');
    fixture.componentRef.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    fixture.detectChanges(false);
    expect(page.textContent).toContain('Approvers must');
    fixture.destroy();
  });

  it('names its buttons when asked, and keeps Submit and Cancel otherwise', async () => {
    await TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr())] }).compileComponents();
    const utility = TestBed.inject(VfUtilityService);
    const fields = [{ id: 'reason', fieldname: 'reason', label: 'Reason', fieldtype: 'Data' as const }];
    const buttons = () => Array.from(document.body.querySelectorAll('vf-prompt-modal button.vf-btn')).map(button => button.textContent!.trim());
    const closeLast = () => (Array.from(document.body.querySelectorAll('vf-prompt-modal button.vf-btn')).find(b => b.textContent!.trim() !== 'Cancel record') as HTMLButtonElement).click();

    const named = utility.prompt(fields, { title: 'Cancel this record?', submit_label: 'Cancel record', cancel_label: 'Keep' }, false, {} as VfFormContext);
    await vi.waitFor(() => expect(buttons()).toEqual(['Keep', 'Cancel record']));
    expect(document.body.querySelector('vf-prompt-modal h3')!.textContent).toContain('Cancel this record?');
    closeLast();
    await named;

    const plain = utility.prompt(fields, 'Why?', false, {} as VfFormContext);
    await vi.waitFor(() => expect(buttons()).toEqual(['Cancel', 'Submit']));
    (document.body.querySelector('vf-prompt-modal button.vf-btn') as HTMLButtonElement).click();
    await plain;
  });
});
