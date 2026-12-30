import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { By } from '@angular/platform-browser';
import { settle } from '../../testing';
import { VfField } from './form-field.component';
import { VfAttachField } from './fields/attach-field.component';
import { VfCodeField } from './fields/code-field.component';
import { VfMultiSelectField } from './fields/multi-select-field.component';
import { VfSignatureField } from './fields/signature-field.component';

describe('VfField', () => {
  const imageUrl = (name = 'black') => `data:image/png;base64,${btoa(name)}`;
  let fixture: ComponentFixture<VfField>;
  let component: VfField;
  const child = <T>(type: Type<T>): T => fixture.debugElement.query(By.directive(type)).componentInstance as T;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VfField, HttpClientTestingModule]
    }).compileComponents();

    fixture = TestBed.createComponent(VfField);
    component = fixture.componentInstance;
    component.field = {
      id: 'attach_1',
      fieldname: 'site_photo',
      fieldtype: 'Attach',
      label: 'Site Photo',
      options: 'image/* | 5MB | 1'
    };
  });

  it('locks a native Link input without covering its navigation actions', async () => {
    component.field = { id: 'ref', fieldname: 'reference', fieldtype: 'Link', label: 'Record', options: 'Project', link_config: { data_source: '/projects', mapping: { id: 'id', title: 'name' } } };
    component.value = 'project-id';
    component.readOnly = true;
    fixture.detectChanges();
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('input[autocomplete=off]').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.absolute.inset-0.cursor-not-allowed')).toBeNull();
  });

  it('shows a description under the input, but not in a compact table cell', () => {
    component.field = { id: 'step', fieldname: 'step', fieldtype: 'Data', label: 'Step name', description: 'A short name.' };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vf-help')?.textContent).toContain('A short name.');
    component.compact = true;
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges(false);
    expect(fixture.nativeElement.querySelector('.vf-help')).toBeNull();
  });

  it('keeps camera capture disabled by default', () => {
    fixture.detectChanges();

    expect(child(VfAttachField).cameraCaptureEnabled).toBe(false);
    expect(fixture.nativeElement.querySelector('input[capture]')).toBeNull();
  });

  it('keeps empty optional media fields quiet', () => {
    component.readOnly = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vf-media-warning')).toBeNull();
  });

  it('shows one quiet warning for a signature without a usable reference', async () => {
    component.field = { ...component.field, fieldtype: 'Signature' };
    component.value = { name: 'signature.png', metadata: {} };
    component.readOnly = true;
    fixture.detectChanges();
    await settle(fixture);
    const warnings = fixture.nativeElement.querySelectorAll('.vf-media-warning');
    expect(warnings.length).toBe(1);
    expect(warnings[0].getAttribute('aria-label')).toContain('unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('Signature Captured');
    expect(fixture.nativeElement.querySelector('vf-icon-button')).toBeNull();
  });

  it('does not repeatedly resolve missing attachments and permits an explicit retry', async () => {
    const file = { name: 'report.pdf', metadata: { customKey: 'opaque-reference' }, type: 'application/pdf' };
    component.value = file;
    component.readOnly = true;
    const resolver = vi.fn().mockName('resolver').mockResolvedValue(null);
    component.mediaResolver = resolver;
    fixture.detectChanges();
    await settle(fixture);
    fixture.detectChanges();
    expect(resolver).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('report.pdf');
    expect(fixture.nativeElement.querySelectorAll('.vf-media-warning').length).toBe(1);
    resolver.mockResolvedValue('/download/report.pdf');
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    await child(VfAttachField).download(file);
    fixture.detectChanges();
    expect(open).toHaveBeenCalledWith('/download/report.pdf', '_blank', 'noopener,noreferrer');
    expect(fixture.nativeElement.querySelector('.vf-media-warning')).toBeNull();
  });

  it('turns failed image previews into a small warning and clears it for a new value', () => {
    component.value = { name: 'photo.png', type: 'image/png', url: '/missing.png' };
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('img');
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.vf-media-warning')?.getAttribute('aria-label')).toBe('Image preview unavailable');
    fixture.componentRef.setInput('value', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vf-media-warning')).toBeNull();
  });

  it('keeps resolver failures quiet in compact table-style fields', async () => {
    component.compact = true;
    component.value = { name: 'photo.png', type: 'image/png', fileId: 'private-file' };
    const resolver = vi.fn().mockName('resolver').mockRejectedValue(new Error('Access denied'));
    component.mediaResolver = resolver;
    fixture.detectChanges();
    await settle(fixture);
    expect(fixture.nativeElement.querySelectorAll('.vf-media-warning').length).toBe(1);
    fixture.detectChanges();
    expect(resolver).toHaveBeenCalledTimes(1);
  });

  it('flags a signature image load error without claiming the signature is captured', async () => {
    const image = { onload: null, onerror: null, src: '' } as unknown as HTMLImageElement;
    vi.stubGlobal('Image', class { constructor() { return image; } });
    component.field = { ...component.field, fieldtype: 'Signature' };
    component.value = '/signature.png';
    fixture.detectChanges();
    await settle(fixture);
    image.onerror?.(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.vf-media-warning').length).toBe(1);
    expect(fixture.nativeElement.textContent).not.toContain('Signature Captured');
    fixture.componentRef.setInput('value', '');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vf-media-warning')).toBeNull();
  });

  it('does not emit a stored signature when an initiated upload fails', async () => {
    component.field = { ...component.field, fieldtype: 'Signature' };
    component.mediaHandler = async () => { throw new Error('Server returned no file ID'); };
    const changed = vi.fn().mockName('valueChange');
    component.valueChange.subscribe(changed);
    vi.spyOn(console, 'error').mockReturnValue(undefined);
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    vi.spyOn(canvas, 'toBlob').mockImplementation(callback => callback(new Blob(['signature'], { type: 'image/png' })));
    child(VfSignatureField).drawing = true;
    child(VfSignatureField).stop();
    await settle(fixture);
    expect(changed).not.toHaveBeenCalled();
    expect(component.media.signatureIssue(component.value)).toBe('Signature upload failed');
    expect(fixture.nativeElement.querySelectorAll('.vf-media-warning').length).toBe(1);
  });

  it('does not share resolution results between files with the same name', async () => {
    const firstUrl = imageUrl('black');
    const secondUrl = imageUrl('red');
    component.field = { ...component.field, options: 'image/* | 5MB | 2' };
    component.value = [
      { name: 'photo.png', type: 'image/png', metadata: { storageKey: 'one' } },
      { name: 'photo.png', type: 'image/png', metadata: { storageKey: 'two' } },
    ];
    const resolver = vi.fn().mockName('resolver').mockImplementation(async (media: any) => media.metadata.storageKey === 'one' ? firstUrl : secondUrl);
    component.mediaResolver = resolver;
    fixture.detectChanges();
    await settle(fixture);
    expect(resolver).toHaveBeenCalledTimes(2);
    const sources = Array.from(fixture.nativeElement.querySelectorAll('img') as NodeListOf<HTMLImageElement>).map(image => image.getAttribute('src'));
    expect(sources).toEqual([firstUrl, secondUrl]);
  });

  it('ignores an outdated resolution after the field value changes', async () => {
    const freshUrl = imageUrl();
    let resolveOld!: (value: null) => void;
    component.mediaResolver = async (media: any) => media.metadata.key === 'old'
      ? new Promise<null>(resolve => { resolveOld = resolve; })
      : freshUrl;
    component.value = { name: 'old.png', type: 'image/png', metadata: { key: 'old' } };
    fixture.detectChanges();
    await Promise.resolve();
    fixture.componentRef.setInput('value', { name: 'new.png', type: 'image/png', metadata: { key: 'new' } });
    fixture.detectChanges();
    resolveOld(null);
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('.vf-media-warning')).toBeNull();
    expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(freshUrl);
  });

  it('uses the existing attach pipeline when a camera image is selected', async () => {
    component.field = {
      ...component.field,
      attach_config: { enable_capture: true }
    };

    const emitted: any[] = [];
    component.valueChange.subscribe(value => emitted.push(value));

    fixture.detectChanges();

    const file = new File(['image-bytes'], 'captured-photo.jpg', { type: 'image/jpeg' });
    await child(VfAttachField).onCameraSelected({
      target: {
        files: {
          0: file,
          length: 1,
          item: (index: number) => index === 0 ? file : null
        }
      }
    } as unknown as Event);

    expect(child(VfAttachField).cameraCaptureEnabled).toBe(true);
    expect(fixture.nativeElement.querySelector('input[capture]')).not.toBeNull();
    expect(emitted.length).toBe(1);
    expect(emitted[0].name).toBe('captured-photo.jpg');
    expect(emitted[0].type).toBe('image/jpeg');
  });

  it('renders url preset data fields with a clickable helper link', () => {
    component.field = {
      id: 'data_1',
      fieldname: 'website',
      fieldtype: 'Data',
      label: 'Website',
      regex: 'Url'
    };
    component.value = 'example.com';

    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input');
    const anchor = fixture.nativeElement.querySelector('a');

    expect(input?.type).toBe('url');
    expect(anchor?.getAttribute('href')).toBe('https://example.com');
  });

  it('shows an Html field\'s written content without a label, and never stores it', () => {
    const changes: unknown[] = [];
    component.valueChange.subscribe(value => changes.push(value));
    component.field = { id: 'help', fieldname: 'help', fieldtype: 'Html', label: '', options: '<ul><li>Short help</li></ul>' };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vf-html-block li')?.textContent).toBe('Short help');
    expect(fixture.nativeElement.querySelector('.vf-label')).toBeNull();
    expect(changes).toEqual([]);
  });

  it('picks a Color from a swatch or typed hex and refuses anything else', () => {
    const changes: unknown[] = [];
    component.valueChange.subscribe(value => changes.push(value));
    component.field = { id: 'c', fieldname: 'brand_color', fieldtype: 'Color', label: 'Brand Colour' };
    component.value = '#16895a';
    fixture.detectChanges();
    const swatch = fixture.nativeElement.querySelector('input[type=color]') as HTMLInputElement;
    expect(swatch).not.toBeNull();
    const text = fixture.nativeElement.querySelector('vf-color-field input[type=text]') as HTMLInputElement;
    text.value = '#1d4ed8';
    text.dispatchEvent(new Event('input'));
    expect(changes.at(-1)).toBe('#1D4ED8');
    expect(component.validate()).toBe(true);
    fixture.componentRef.setInput('value', 'red');
    expect(component.validate()).toBe(false);
  });

  it('renders html fields with scripts, handlers and script links removed', () => {
    component.field = {
      id: 'html_1',
      fieldname: 'notice',
      fieldtype: 'Html',
      label: 'Notice'
    };
    component.value = '<div onclick="alert(1)">Hello<script>alert(2)</script><a href="javascript:alert(3)">Open</a></div>';

    fixture.detectChanges();

    const htmlContainer = fixture.nativeElement.querySelector('.editor-preview__content') as HTMLElement | null;
    const rendered = htmlContainer?.innerHTML ?? '';

    expect(rendered).toContain('Hello');
    expect(rendered).toContain('Open');
    expect(rendered).not.toContain('<script');
    expect(rendered).not.toContain('onclick');
    expect(rendered).not.toContain('href="javascript:');
  });

  it('shows Select labels and stores the value', () => {
    component.field = { id: 'ch', fieldname: 'channel', fieldtype: 'Select', label: 'Channel', options: 'system | System\nemail | Email' };
    fixture.detectChanges();
    const options: HTMLOptionElement[] = Array.from(fixture.nativeElement.querySelectorAll('select option'));
    expect(options.map(option => option.textContent!.trim())).toEqual(['Select an option...', 'System', 'Email']);
    expect(options.map(option => option.value)).toEqual(['', 'system', 'email']);
  });

  it('shows MultiSelect values as small tokens and toggles them from a checkbox menu', () => {
    const changes: unknown[] = [];
    component.valueChange.subscribe(value => changes.push(value));
    component.field = { id: 'chs', fieldname: 'channels', fieldtype: 'MultiSelect', label: 'Channels', options: 'system | System\nemail | Email\nsms | SMS' };
    component.value = ['sms', 'pager'];
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(Array.from(root.querySelectorAll('[data-vf-token]')).map(token => token.textContent!.trim())).toEqual(['SMS', 'pager']);
    expect(root.querySelector('[data-vf-multiselect-menu]')).toBeNull();

    (root.querySelector('[role=combobox]') as HTMLElement).click();
    fixture.detectChanges();
    const options = (): HTMLButtonElement[] => Array.from(root.querySelectorAll('[data-vf-multiselect-menu] [data-vf-option]'));
    expect(options().map(option => option.textContent!.trim())).toEqual(['System', 'Email', 'SMS', 'pager']);
    expect(options().map(option => option.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'true']);
    expect(root.querySelector('[data-vf-multiselect-search]')).toBeNull();
    options()[0].click();
    expect(changes.at(-1)).toEqual(['system', 'sms', 'pager']);
  });

  it('removes a MultiSelect token, counts overflow and filters long option lists', () => {
    const changes: unknown[] = [];
    component.valueChange.subscribe(value => { changes.push(value); component.value = value; });
    const letters = 'abcdefghij'.split('');
    component.field = { id: 'l', fieldname: 'letters', fieldtype: 'MultiSelect', label: 'Letters', options: letters.join('\n') };
    component.value = ['a', 'b', 'c', 'd', 'e'];
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('[data-vf-token]').length).toBe(3);
    expect(root.querySelector('[data-vf-more]')!.textContent!.trim()).toBe('+2');

    (root.querySelector('[data-vf-token="b"] button') as HTMLButtonElement).click();
    expect(changes.at(-1)).toEqual(['a', 'c', 'd', 'e']);

    const multiSelect = child(VfMultiSelectField);
    multiSelect.toggleMenu(true);
    fixture.detectChanges();
    expect(root.querySelector('[data-vf-multiselect-search]')).not.toBeNull();
    const search = root.querySelector('[data-vf-multiselect-search]') as HTMLInputElement;
    search.value = 'J';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(Array.from(root.querySelectorAll('[data-vf-multiselect-menu] [data-vf-option]')).map(option => option.textContent!.trim())).toEqual(['j']);
    multiSelect.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(changes.at(-1)).toEqual(['a', 'c', 'd', 'e', 'j']);
    multiSelect.onKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(multiSelect.open).toBe(false);
  });

  it('searches a MultiSelect lookup, stores ids and keeps the label of a choice that the next search does not return', async () => {
    const people = [{ id: 'ann@example.org', name: 'Ann Moyo' }, { id: 'ben@example.org', name: 'Ben Dube' }];
    const asked: string[] = [];
    component.linkDataSource = async ({ query }) => { asked.push(query); return people.filter(person => person.name.toLowerCase().includes(query)); };
    component.valueChange.subscribe(value => component.value = value);
    component.field = { id: 'to', fieldname: 'to', fieldtype: 'MultiSelect', label: 'To',
      link_config: { data_source: '/people', mapping: { id: 'id', title: 'name', description: 'id' } } };
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const options = (): HTMLButtonElement[] => Array.from(root.querySelectorAll('[data-vf-option]'));
    (root.querySelector('[role=combobox]') as HTMLElement).click();
    await vi.waitFor(() => { fixture.detectChanges(); expect(options()).toHaveLength(2); });
    expect(options()[0].textContent).toContain('ann@example.org');
    options()[0].click();
    expect(component.value).toEqual(['ann@example.org']);

    const search = root.querySelector('[data-vf-multiselect-search]') as HTMLInputElement;
    search.value = 'ben';
    search.dispatchEvent(new Event('input'));
    await vi.waitFor(() => { fixture.detectChanges(); expect(options()).toHaveLength(1); });
    expect(asked).toEqual(['', 'ben']);
    expect(root.querySelector('[data-vf-token]')!.textContent).toContain('Ann Moyo');
  });

  it('keeps a read-only MultiSelect closed and without remove buttons', () => {
    component.field = { id: 'chs', fieldname: 'channels', fieldtype: 'MultiSelect', label: 'Channels', options: 'a\nb' };
    component.value = ['a'];
    component.readOnly = true;
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[data-vf-token="a"] button')).toBeNull();
    (root.querySelector('[role=combobox]') as HTMLElement).click();
    fixture.detectChanges();
    expect(root.querySelector('[data-vf-multiselect-menu]')).toBeNull();
  });

  it('treats an empty MultiSelect as missing when mandatory, without showing an error early', () => {
    component.field = { id: 'chs', fieldname: 'channels', fieldtype: 'MultiSelect', label: 'Channels', options: 'a\nb', mandatory: true };
    component.value = [];
    fixture.detectChanges();
    expect(component.validate()).toBe(false);
    expect(fixture.nativeElement.querySelector('.vf-invalid')).toBeNull();
    fixture.componentRef.setInput('value', 'a');
    expect(component.validate()).toBe(true);
  });

  it('shows a read-only MultiSelect summary in compact cells', () => {
    component.field = { id: 'chs', fieldname: 'channels', fieldtype: 'MultiSelect', label: 'Channels', options: 'system | System\nemail | Email' };
    component.value = 'email,system';
    component.compact = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('System, Email');
  });

  it('falls back to a monospace text area for Code without Monaco setup and checks JSON', () => {
    component.field = { id: 'cond', fieldname: 'conditions', fieldtype: 'Code', label: 'Conditions', options: 'json', placeholder: '[["status", "=", "Open"]]' };
    component.value = '[["status", "=", "Open"]]';
    fixture.detectChanges();
    const area: HTMLTextAreaElement = fixture.nativeElement.querySelector('[data-vf-code=json] textarea');
    expect(child(VfCodeField).monacoAvailable).toBe(false);
    expect(area.placeholder).toBe('[["status", "=", "Open"]]');
    expect(component.validate()).toBe(true);
    fixture.componentRef.setInput('value', '[["status", "="');
    expect(component.validate()).toBe(false);
    fixture.componentRef.setInput('field', { ...component.field, options: 'python' });
    expect(component.validate()).toBe(true);
  });

  it('grows the Code editor with its content within limits', () => {
    component.field = { id: 'c', fieldname: 'c', fieldtype: 'Code', label: 'C' };
    component.value = '';
    fixture.detectChanges();
    const code = child(VfCodeField);
    expect(code.height).toBe(4 * 19 + 18);
    fixture.componentRef.setInput('value', Array(40).fill('x').join('\n'));
    expect(code.height).toBe(18 * 19 + 18);
    fixture.componentRef.setInput('value', '');
    fixture.componentRef.setInput('field', { ...component.field, placeholder: Array(8).fill('{').join('\n') });
    expect(code.height).toBe(8 * 19 + 18);
    expect(code.language).toBe('plaintext');
    code.manualHeight = 400;
    expect(code.height).toBe(400);
    code.manualHeight = null;
    expect(code.height).toBe(8 * 19 + 18);
  });

  it('reads a placeholder set at runtime', () => {
    component.field = { id: 'st', fieldname: 'settings', fieldtype: 'Text', label: 'Settings', placeholder: 'schema' };
    (component as any).ctx = { getFieldSignal: (_: string, prop: string) => () => (prop === 'placeholder' ? 'runtime' : undefined), isReadOnly: () => false };
    expect(component.placeholder).toBe('runtime');
    component.preferFieldDefinition = true;
    expect(component.placeholder).toBe('schema');
  });
});
