import { cached, clearCached } from './script-cache';

describe('frm.cache', () => {
  beforeEach(() => { vi.useFakeTimers(); clearCached(); });
  afterEach(() => { vi.useRealTimers(); clearCached(); });

  it('loads once, also for everyone asking meanwhile, until the time is up', async () => {
    const load = vi.fn(async () => 26.4);
    expect(await Promise.all([cached('rate', load, { minutes: 10 }), cached('rate', load, { minutes: 10 })])).toEqual([26.4, 26.4]);
    vi.advanceTimersByTime(9 * 60_000);
    await cached('rate', load);
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(61_000);
    await cached('rate', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not keep failures, thrown or answered by frm.call', async () => {
    await expect(cached('a', async () => { throw new Error('down'); })).rejects.toThrow('down');
    expect(await cached('a', async () => 1)).toBe(1);
    await cached('b', async () => ({ success: false, message: null }));
    expect(await cached('b', async () => ({ success: true, message: 2 }))).toEqual({ success: true, message: 2 });
  });

  it('keeps answers per key and forgets one, a group or all', async () => {
    const value = vi.fn((text: string) => text);
    const ask = (...key: string[]) => cached(key, () => value(key.join()));
    await ask('rate', 'USD'); await ask('rate', 'ZAR'); await ask('rates', 'USD');
    clearCached(['rate', 'USD']); await ask('rate', 'USD'); await ask('rate', 'ZAR');
    expect(value).toHaveBeenCalledTimes(4);
    clearCached(['rate']); await ask('rate', 'ZAR'); await ask('rates', 'USD');
    expect(value).toHaveBeenCalledTimes(5);
    clearCached(); await ask('rates', 'USD');
    expect(value).toHaveBeenCalledTimes(6);
  });

  it('an answer that was cleared while loading is not kept', async () => {
    let finish!: (value: string) => void;
    const first = cached('who', () => new Promise<string>(resolve => { finish = resolve; }));
    await Promise.resolve();
    clearCached();
    finish('the last person'); await first;
    expect(await cached('who', () => 'the next person')).toBe('the next person');
  });
});
