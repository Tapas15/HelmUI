type Entry = { value: any; exp: number };
const mem = new Map<string, Entry>();

function norm(s: string) { return s.trim().toLowerCase().replace(/\s+/g, " "); }
export function chatResponseCacheKey(userId: string, prompt: string, computeMode?: string) {
  return `chat:${userId}:${computeMode || "browser"}:${norm(prompt)}`;
}
export function chatResponseCacheGet<T>(key: string): T | null {
  const e = mem.get(key);
  if (!e) return null;
  if (e.exp < Date.now()) { mem.delete(key); return null; }
  return e.value as T;
}
export function chatResponseCacheSet(key: string, value: any, ttlMs = 120_000) {
  mem.set(key, { value, exp: Date.now() + ttlMs });
}
export function chatResponseCacheDelByUser(userId: string) {
  const p = `chat:${userId}:`;
  for (const k of Array.from(mem.keys())) if (k.startsWith(p)) mem.delete(k);
}
