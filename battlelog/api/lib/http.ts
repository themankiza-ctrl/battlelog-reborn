import { ORPCError } from "@orpc/server";
import type { z } from "zod";

interface CacheEntry {
  at: number;
  staleUntil: number;
  data: unknown;
}

interface OriginCircuit {
  consecutiveFailures: number;
  openUntil: number;
}

interface OriginStats {
  requests: number;
  errors: number;
  cacheHits: number;
  staleHits: number;
  coalescedHits: number;
  lastLatencyMs: number | null;
  totalLatencyMs: number;
  latencySamples: number;
  lastError: string | null;
  lastErrorAt: number | null;
  lastSuccessAt: number | null;
}

const MAX_CACHE_ENTRIES = 2000;
const CIRCUIT_THRESHOLD = 5;
const CIRCUIT_BASE_COOLDOWN_MS = 30_000;
const CIRCUIT_MAX_COOLDOWN_MS = 5 * 60_000;
const DEFAULT_MAX_RETRIES = 1;
const RETRY_BASE_DELAY_MS = 180;
const DEFAULT_STALE_MULTIPLIER = 5;

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();
const circuits = new Map<string, OriginCircuit>();
const stats = new Map<string, OriginStats>();

/** Some successful provider payloads include an empty errors array. */
export const hasProviderError = (value: unknown) => Array.isArray(value) ? value.length > 0 : !!value;

const BL_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "X-Requested-With": "XMLHttpRequest",
  "X-AjaxNavigation": "1",
};

function originKey(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return "unknown";
  }
}

function getStats(origin: string): OriginStats {
  let entry = stats.get(origin);
  if (!entry) {
    entry = {
      requests: 0,
      errors: 0,
      cacheHits: 0,
      staleHits: 0,
      coalescedHits: 0,
      lastLatencyMs: null,
      totalLatencyMs: 0,
      latencySamples: 0,
      lastError: null,
      lastErrorAt: null,
      lastSuccessAt: null,
    };
    stats.set(origin, entry);
  }
  return entry;
}

function getCircuit(origin: string): OriginCircuit {
  let circuit = circuits.get(origin);
  if (!circuit) {
    circuit = { consecutiveFailures: 0, openUntil: 0 };
    circuits.set(origin, circuit);
  }
  return circuit;
}

function recordSuccess(origin: string, latencyMs: number) {
  const s = getStats(origin);
  s.lastLatencyMs = latencyMs;
  s.totalLatencyMs += latencyMs;
  s.latencySamples += 1;
  s.lastSuccessAt = Date.now();
  const c = getCircuit(origin);
  c.consecutiveFailures = 0;
  c.openUntil = 0;
}

function recordFailure(origin: string, message: string, latencyMs: number | null) {
  const s = getStats(origin);
  s.errors += 1;
  s.lastError = message.slice(0, 200);
  s.lastErrorAt = Date.now();
  if (latencyMs != null) {
    s.lastLatencyMs = latencyMs;
    s.totalLatencyMs += latencyMs;
    s.latencySamples += 1;
  }
  const c = getCircuit(origin);
  c.consecutiveFailures += 1;
  if (c.consecutiveFailures >= CIRCUIT_THRESHOLD) {
    const exp = Math.min(c.consecutiveFailures - CIRCUIT_THRESHOLD, 4);
    const base = Math.min(CIRCUIT_BASE_COOLDOWN_MS * 2 ** exp, CIRCUIT_MAX_COOLDOWN_MS);
    const jitter = Math.floor(Math.random() * base * 0.15);
    c.openUntil = Date.now() + base + jitter;
  }
}

function setCache(key: string, data: unknown, ttlMs: number, staleWindowMs: number) {
  const now = Date.now();
  if (cache.has(key)) cache.delete(key);
  cache.set(key, { at: now, data, staleUntil: now + Math.max(ttlMs, staleWindowMs) });
  if (cache.size > MAX_CACHE_ENTRIES) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
}

function timeoutSignal(timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return { signal: AbortSignal.timeout(timeoutMs), cleanup: () => {} };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  return { signal: ctrl.signal, cleanup: () => clearTimeout(timer) };
}

function isTransientStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

/** The provider is up and rejected this one lookup (unknown soldier, ended server). */
function isLookupRejection(status: number): boolean {
  return status === 400 || status === 404 || status === 410 || status === 422;
}

export const isUpstreamNotFound = (error: unknown) =>
  error instanceof ORPCError && (error.cause as { status?: number } | undefined)?.status === 404;

function jitteredDelay(attempt: number, retryAfterHeader?: string | null): number {
  if (retryAfterHeader) {
    const sec = Number(retryAfterHeader);
    if (Number.isFinite(sec) && sec > 0) {
      return Math.min(Math.max(sec * 1000, RETRY_BASE_DELAY_MS), 2_000);
    }
  }
  const exp = RETRY_BASE_DELAY_MS * 2 ** attempt;
  return Math.min(exp + Math.floor(Math.random() * exp * 0.35), 2_000);
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface RequestOptions<T = unknown> {
  schema?: z.ZodType<T>;
  retries?: number;
  staleWindowMs?: number;
}

export interface UpstreamOriginMetrics {
  origin: string;
  requests: number;
  errors: number;
  cacheHits: number;
  staleHits: number;
  coalescedHits: number;
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
  lastError: string | null;
  lastErrorAt: number | null;
  lastSuccessAt: number | null;
  circuitOpen: boolean;
  circuitOpenUntil: number | null;
  consecutiveFailures: number;
}

/** Snapshot of upstream API health and latency counters for /api/status. */
export function getUpstreamMetrics(): { cacheEntries: number; inflightRequests: number; origins: UpstreamOriginMetrics[] } {
  const now = Date.now();
  const origins: UpstreamOriginMetrics[] = [];
  for (const [origin, s] of stats) {
    const c = circuits.get(origin);
    const circuitOpen = !!c && c.openUntil > now;
    origins.push({
      origin,
      requests: s.requests,
      errors: s.errors,
      cacheHits: s.cacheHits,
      staleHits: s.staleHits,
      coalescedHits: s.coalescedHits,
      lastLatencyMs: s.lastLatencyMs,
      avgLatencyMs: s.latencySamples > 0 ? Math.round(s.totalLatencyMs / s.latencySamples) : null,
      lastError: s.lastError,
      lastErrorAt: s.lastErrorAt,
      lastSuccessAt: s.lastSuccessAt,
      circuitOpen,
      circuitOpenUntil: circuitOpen && c ? c.openUntil : null,
      consecutiveFailures: c?.consecutiveFailures ?? 0,
    });
  }
  return {
    cacheEntries: cache.size,
    inflightRequests: inflight.size,
    origins: origins.sort((a, b) => a.origin.localeCompare(b.origin)),
  };
}

async function fetchWithResilience<T>(
  cacheKey: string,
  url: string,
  headers: Record<string, string>,
  parse: (body: string, status: number) => T,
  ttlMs: number,
  timeoutMs: number,
  options?: RequestOptions<T>,
): Promise<T> {
  const origin = originKey(url);
  const s = getStats(origin);
  const now = Date.now();
  const hit = cache.get(cacheKey);
  if (hit && now - hit.at < ttlMs) {
    s.cacheHits += 1;
    return hit.data as T;
  }

  const circuit = getCircuit(origin);
  if (circuit.openUntil > now) {
    if (hit && now < hit.staleUntil) {
      s.staleHits += 1;
      return hit.data as T;
    }
    throw new ORPCError("BAD_GATEWAY", { message: `Upstream circuit open for ${origin}` });
  }

  const existing = inflight.get(cacheKey);
  if (existing) {
    s.coalescedHits += 1;
    return existing as Promise<T>;
  }

  const retries = options?.retries ?? DEFAULT_MAX_RETRIES;
  const staleWindowMs = options?.staleWindowMs ?? Math.min(Math.max(ttlMs * DEFAULT_STALE_MULTIPLIER, 300_000), 600_000);

  const task = (async (): Promise<T> => {
    let lastError: unknown;
    let answered = false;
    for (let attempt = 0; attempt <= retries; attempt++) {
      s.requests += 1;
      const started = Date.now();
      const { signal, cleanup } = timeoutSignal(timeoutMs);
      try {
        const res = await fetch(url, { headers, signal });
        if (!res.ok) {
          const latency = Date.now() - started;
          const err = new ORPCError("BAD_GATEWAY", { message: `Upstream HTTP ${res.status}`, cause: { status: res.status } });
          if (attempt < retries && isTransientStatus(res.status)) {
            lastError = err;
            await sleep(jitteredDelay(attempt, res.headers.get("retry-after")));
            continue;
          }
          if (isLookupRejection(res.status)) {
            answered = true;
            recordSuccess(origin, latency);
          } else recordFailure(origin, err.message, latency);
          throw err;
        }
        const body = await res.text();
        let data: T;
        try {
          data = parse(body, res.status);
        } catch (err) {
          recordFailure(origin, (err as Error).message, Date.now() - started);
          throw err;
        }
        if (options?.schema) {
          const parsed = options.schema.safeParse(data);
          if (!parsed.success) {
            const err = new ORPCError("BAD_GATEWAY", { message: "Upstream payload failed schema validation" });
            recordFailure(origin, err.message, Date.now() - started);
            throw err;
          }
          data = parsed.data;
        }
        recordSuccess(origin, Date.now() - started);
        setCache(cacheKey, data, ttlMs, staleWindowMs);
        return data;
      } catch (e) {
        const latency = Date.now() - started;
        if (e instanceof ORPCError) {
          lastError = e;
          // Non-transient HTTP or validation errors fail immediately (already recorded above).
          break;
        }
        const err = new ORPCError("BAD_GATEWAY", { message: `Upstream unreachable: ${(e as Error).message}` });
        if (attempt < retries) {
          lastError = err;
          await sleep(jitteredDelay(attempt));
          continue;
        }
        recordFailure(origin, err.message, latency);
        lastError = err;
      } finally {
        cleanup();
      }
    }

    if (hit && !answered && Date.now() < hit.staleUntil) {
      s.staleHits += 1;
      return hit.data as T;
    }
    throw lastError instanceof ORPCError
      ? lastError
      : new ORPCError("BAD_GATEWAY", { message: "Upstream request failed" });
  })();

  inflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflight.delete(cacheKey);
  }
}

/** GET JSON with AbortSignal timeout, coalescing, backoff, circuit breaker, stale fallback & optional Zod validation. */
export async function getJson<T = any>(
  url: string,
  ttlMs = 30_000,
  timeoutMs = 15_000,
  options?: RequestOptions<T>,
): Promise<T> {
  return fetchWithResilience<T>(
    url,
    url,
    BL_HEADERS,
    (text, status) => {
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ORPCError("BAD_GATEWAY", { message: `Upstream returned non-JSON (${status})` });
      }
    },
    ttlMs,
    timeoutMs,
    options,
  );
}

/** GET text (HTML/plain) with AbortSignal timeout, coalescing, backoff, circuit breaker & stale fallback. */
export async function getText(
  url: string,
  ttlMs = 600_000,
  timeoutMs = 20_000,
  options?: RequestOptions<string>,
): Promise<string> {
  return fetchWithResilience<string>(
    "t:" + url,
    url,
    { "User-Agent": BL_HEADERS["User-Agent"] },
    (text) => text,
    ttlMs,
    timeoutMs,
    options,
  );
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

