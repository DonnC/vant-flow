/** How long a cached answer is reused; the parts add up. */
export interface VfCacheOptions {
    seconds?: number;
    minutes?: number;
    hours?: number;
}

/** A name, or a name with what the answer depends on: `['rate', currency]`. */
export type VfCacheKey = string | readonly unknown[];

const DEFAULT_MS = 5 * 60_000;
const entries = new Map<string, { answer: Promise<unknown>; until: number }>();

const keyOf = (key: VfCacheKey) => typeof key === 'string' ? key : JSON.stringify(key);

/** `frm.call` reports a failure in its answer instead of throwing. */
const failed = (answer: unknown) => !!answer && typeof answer === 'object' && (answer as { success?: unknown }).success === false;

/**
 * The answer kept under `key`, or the one `load` gives now. Everything that asks while it loads shares that one load,
 * and failures are not kept. Answers are shared by every form and page, and live in memory until they expire, the
 * browser tab reloads or {@link clearCached} is called.
 */
export function cached<T>(key: VfCacheKey, load: () => T | Promise<T>, options: VfCacheOptions = {}): Promise<T> {
    const id = keyOf(key);
    const kept = entries.get(id);
    if (kept && kept.until > Date.now()) return kept.answer as Promise<T>;

    const ms = ((options.hours ?? 0) * 3600 + (options.minutes ?? 0) * 60 + (options.seconds ?? 0)) * 1000 || DEFAULT_MS;
    const entry = { answer: Promise.resolve().then(load), until: Infinity };
    const forget = () => { if (entries.get(id) === entry) entries.delete(id); };
    entries.set(id, entry);
    entry.answer.then(answer => { if (failed(answer)) forget(); else entry.until = Date.now() + ms; }, forget);
    return entry.answer as Promise<T>;
}

/** Forgets one answer, every answer whose key starts with a name (`clearCached(['rate'])`), or all of them. */
export function clearCached(key?: VfCacheKey): void {
    if (key === undefined) return entries.clear();
    if (typeof key === 'string') { entries.delete(key); return; }
    const start = JSON.stringify(key).slice(0, -1);
    for (const id of [...entries.keys()]) if (id === `${start}]` || id.startsWith(`${start},`)) entries.delete(id);
}
