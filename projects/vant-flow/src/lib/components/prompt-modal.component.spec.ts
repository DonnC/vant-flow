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
});
