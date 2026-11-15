import { ORPCError } from "@orpc/server";

const cache = new Map<string, { at: number; data: unknown }>();

/** Some successful provider payloads include an empty errors array. */
export const hasProviderError = (value: unknown) => Array.isArray(value) ? value.length > 0 : !!value;

const BL_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "X-Requested-With": "XMLHttpRequest",
  "X-AjaxNavigation": "1",
};

/** GET JSON with timeout + TTL cache + request coalescing. */
export async function getJson<T = any>(url: string, ttlMs = 30_000, timeoutMs = 15_000): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;
  const p = (async () => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers: BL_HEADERS, signal: ctrl.signal });
      if (!res.ok) throw new ORPCError("BAD_GATEWAY", { message: `Upstream HTTP ${res.status}` });
      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        throw new ORPCError("BAD_GATEWAY", { message: `Upstream returned non-JSON (${res.status})` });
      }
      cache.set(url, { at: Date.now(), data });
      if (cache.size > 2000) {
        const first = cache.keys().next().value;
        if (first) cache.delete(first);
      }
      return data;
    } catch (e) {
      if (e instanceof ORPCError) throw e;
      throw new ORPCError("BAD_GATEWAY", { message: `Upstream unreachable: ${(e as Error).message}` });
    } finally {
      clearTimeout(t);
    }
  })();
  return p as Promise<T>;
}

/** GET text (HTML/plain) with cache. */
export async function getText(url: string, ttlMs = 600_000, timeoutMs = 20_000): Promise<string> {
  const key = "t:" + url;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as string;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": BL_HEADERS["User-Agent"] }, signal: ctrl.signal });
    if (!res.ok) throw new ORPCError("BAD_GATEWAY", { message: `Upstream HTTP ${res.status}` });
    const text = await res.text();
    cache.set(key, { at: Date.now(), data: text });
    if (cache.size > 2000) cache.delete(cache.keys().next().value!);
    return text;
  } catch (e) {
    if (e instanceof ORPCError) throw e;
    throw new ORPCError("BAD_GATEWAY", { message: `Upstream unreachable: ${(e as Error).message}` });
  } finally {
    clearTimeout(t);
  }
}

export const BATTLELOG = "https://battlelog.battlefield.com";
export const GAMETOOLS = "https://api.gametools.network";

export const qs = (o: Record<string, string | number | boolean | undefined | null>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");

export const pct = (v: unknown): number | null => {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace("%", ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
