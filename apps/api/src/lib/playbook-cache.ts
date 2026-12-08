type Entry = { value: any; exp: number };
const mem = new Map<string, Entry>();

export function cacheGet<T>(key: string): T | null {
  const e = mem.get(key);
  if (!e) return null;
  if (e.exp < Date.now()) { mem.delete(key); return null; }
  return e.value as T;
}
export function cacheSet(key: string, value: any, ttlMs = 30_000) {
  mem.set(key, { value, exp: Date.now() + ttlMs });
}
export function cacheDel(prefix: string) {
  for (const k of Array.from(mem.keys())) if (k.startsWith(prefix) || k === prefix) mem.delete(k);
}
export function playbookCacheKey(userId: string) { return `pb:index:${userId}`; }
