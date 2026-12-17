import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { VfPromptModal } from './prompt-modal.component';
import { By } from '@angular/platform-browser';
import { VfFormContext } from '../services/form-context';
import { VfAttachField } from './fields/attach-field.component';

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
});
