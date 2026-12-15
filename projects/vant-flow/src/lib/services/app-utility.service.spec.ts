import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { VfUtilityService } from './app-utility.service';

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
    expect(request.request.params.has('skip')).toBeFalse();
    expect(request.request.params.get('filter')).toBe('{"a":1}');
    request.flush({ channel_types: [] });
    expect((await result).success).toBeTrue();
  });

  it('posts to a host path', async () => {
    const result = service.call({ method: '/api/notifications/channels/Mail/test', args: { to: 'a@example.com' } });
    const request = http.expectOne('/api/notifications/channels/Mail/test');
    expect(request.request.method).toBe('POST');
    request.flush({ sent: true });
    expect((await result).message).toEqual({ sent: true });
  });
});
