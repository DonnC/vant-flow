import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { VfUtilityService } from './app-utility.service';
import { VF_HOST_SHOWS_CALL_ERRORS } from '../call-errors';
import { VF_PROMPT_PASSWORDS } from '../prompt-passwords';

describe('VfUtilityService.call', () => {
  let service: VfUtilityService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr()), provideHttpClientTesting()] });
    service = TestBed.inject(VfUtilityService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts a method name to /api/method', async () => {
    const result = service.call({ method: 'my_method', args: { a: 1 } });
    const request = http.expectOne('/api/method/my_method');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ a: 1 });
    request.flush({ ok: true });
    expect((await result).message).toEqual({ ok: true });
  });

  it('calls a host path as given, with GET arguments as query parameters', async () => {
    const result = service.call({ method: '/api/notifications/options', type: 'GET', args: { kind: 'all', skip: null, filter: { a: 1 } } });
    const request = http.expectOne(req => req.url === '/api/notifications/options');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('kind')).toBe('all');
    expect(request.request.params.has('skip')).toBe(false);
    expect(request.request.params.get('filter')).toBe('{"a":1}');
    request.flush({ channel_types: [] });
    expect((await result).success).toBe(true);
  });

  it('updates with PUT or PATCH and removes with DELETE', async () => {
    const put = service.call({ method: '/api/document/Rule/a', type: 'PUT', args: { recipients: 'role:Manager' } });
    const putRequest = http.expectOne(req => req.url === '/api/document/Rule/a' && req.method === 'PUT');
    expect(putRequest.request.body).toEqual({ recipients: 'role:Manager' });
    putRequest.flush({ name: 'a' });
    expect((await put).success).toBe(true);
    const patch = service.call({ method: '/api/document/Rule/a', type: 'PATCH', args: { enabled: 0 } });
    http.expectOne(req => req.method === 'PATCH').flush({});
    expect((await patch).success).toBe(true);
    const removed = service.call({ method: '/api/document/Rule/a', type: 'DELETE', args: { force: 1 } });
    const deleteRequest = http.expectOne(req => req.method === 'DELETE');
    expect(deleteRequest.request.params.get('force')).toBe('1');
    deleteRequest.flush(null);
    expect((await removed).success).toBe(true);
  });

  it('posts to a host path', async () => {
    const result = service.call({ method: '/api/notifications/channels/Mail/test', args: { to: 'a@example.com' } });
    const request = http.expectOne('/api/notifications/channels/Mail/test');
    expect(request.request.method).toBe('POST');
    request.flush({ sent: true });
    expect((await result).message).toEqual({ sent: true });
  });

  it('shows the server\'s own words when a call fails', async () => {
    const result = service.call({ method: '/api/x' });
    http.expectOne('/api/x').flush({ detail: 'This workflow cannot be published.' }, { status: 400, statusText: 'Bad Request' });
    expect((await result).error).toBe('This workflow cannot be published.');
    expect(service.toasts().map(toast => toast.message)).toEqual(['This workflow cannot be published.']);
  });
});

describe('VfUtilityService when the host shows request errors', () => {
  it('returns the failure without a message of its own', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), { provide: VF_HOST_SHOWS_CALL_ERRORS, useValue: true }] });
    const service = TestBed.inject(VfUtilityService);
    const result = service.call({ method: '/api/x' });
    TestBed.inject(HttpTestingController).expectOne('/api/x').flush({ detail: 'No.' }, { status: 400, statusText: 'Bad Request' });
    expect((await result).success).toBe(false);
    expect(service.toasts()).toEqual([]);
  });
});

describe('VfUtilityService.prompt when the host keeps passwords out of dialogs', () => {
  it('refuses a Password field and asks nothing', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), { provide: VF_PROMPT_PASSWORDS, useValue: false }] });
    const service = TestBed.inject(VfUtilityService);
    await expect(service.prompt([{ fieldname: 'pw', fieldtype: 'Password', label: 'Password' }] as any, 'Sign in', false, {} as any))
      .rejects.toThrow('does not allow asking for passwords');
  });
});
