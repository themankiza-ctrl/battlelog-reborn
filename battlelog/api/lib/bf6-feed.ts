import { z } from "zod";
import type { ServerRow } from "./normalize";
import { hasProviderError } from "./http";

// Provider contract: https://api.gametools.network/docs#/Battlefield%206
export const BF6_FEED_URL = "https://api.gametools.network/bf6/servers/?region=all&limit=250";
const FRESH_MS = 30_000;
const STALE_MS = 5 * 60_000;
const COOLDOWN_MS = 30_000;
const FETCH_TIMEOUT_MS = 20_000;
const CIRCUIT_OPEN_FAILURES = 3;
const MAX_BODY = 5 * 1024 * 1024;

type FailureCode = "ACCESS_DENIED" | "RATE_LIMITED" | "INVALID_RESPONSE" | "NETWORK_ERROR" | "TIMEOUT" | "UPSTREAM_ERROR";
export interface BF6FeedMeta {
  state: "fresh" | "stale" | "unavailable";
  provider: string;
  coverage: "portal";
  fetchedAt: number | null;
  errorCode: FailureCode | null;
  message: string | null;
  retryAt: number | null;
  circuitOpen?: boolean;
  latencyMs?: number | null;
}
export interface BF6FeedResult { servers: ServerRow[]; feed: BF6FeedMeta }
export type BF6Snapshot = { servers: ServerRow[]; fetchedAt: number };
export type BF6SnapshotStore = {
  load(now: number, cutoff: number): Promise<BF6Snapshot | null>;
  save(snapshot: BF6Snapshot): Promise<void>;
};
class FeedFailure extends Error {
  constructor(readonly code: FailureCode, message: string, readonly cooldown = COOLDOWN_MS) { super(message); }
}

const bf6EnvelopeSchema = z.object({
  servers: z.array(z.unknown()).max(5000),
  errors: z.unknown().optional(),
  error: z.unknown().optional(),
}).passthrough();

const bf6RawRecordSchema = z.record(z.string(), z.unknown());

export const bf6ServerRowSchema = z.object({
  id: z.string().min(1).max(80),
  game: z.literal("bf6"),
  name: z.string().min(1).max(200),
  map: z.string().max(100),
  mapCode: z.null(),
  mode: z.string().max(100),
  modeShort: z.string().max(30),
  preset: z.null(),
  players: z.number().int().min(0).max(1_000_000),
  maxPlayers: z.number().int().min(0).max(1_000_000),
  queue: z.number().int().min(0).max(1_000_000),
  spectators: z.number().int().min(0),
  countsKnown: z.object({ players: z.boolean(), maxPlayers: z.boolean(), queue: z.boolean() }).optional(),
  ping: z.null(),
  tickRate: z.null(),
  country: z.string().regex(/^[a-z]{2}$/).nullable(),
  region: z.string().max(3).nullable(),
  thumb: z.string().nullable(),
  image: z.string().nullable(),
  expansions: z.array(z.number()),
  punkbuster: z.boolean(),
  fairfight: z.boolean(),
  ranked: z.boolean(),
  official: z.boolean(),
  password: z.boolean(),
  typeKnown: z.boolean().optional(),
  passwordKnown: z.boolean().optional(),
  source: z.literal("gametools"),
});

function text(v: unknown, max: number) {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function count(v: unknown): number | null {
  if (typeof v !== "number" && !(typeof v === "string" && /^\d+$/.test(v))) return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000 ? n : null;
}
function region(v: unknown) {
  const raw = text(v, 40), s = raw.toLowerCase();
  if (!s) return null;
  if (s.startsWith("eu")) return "EU";
  if (s === "na" || s.startsWith("nam") || s.includes("north america")) return "NA";
  if (s === "sa" || s.startsWith("sam") || s.includes("south america") || s.includes("brazil")) return "SA";
  if (s.startsWith("as") || s.includes("japan")) return "AS";
  if (s.startsWith("oc") || s.startsWith("au")) return "OC";
  if (s.startsWith("af") || s.includes("middle east")) return "AF";
  return raw.toUpperCase().slice(0, 3);
}
function image(v: unknown) {
  if (typeof v !== "string" || v.length > 2000) return null;
  try {
    const url = new URL(v);
    const h = url.hostname.toLowerCase();
    const gameToolsMap = h === "cdn.gametools.network" && url.pathname.startsWith("/maps/bf6/");
    return url.protocol === "https:" && !url.username && !url.password
      && (gameToolsMap || h === "portal.battlefield.com" || h === "cdn.battlelog.com" || h === "media.contentapi.ea.com" || h === "eaassets-a.akamaihd.net") ? url.href : null;
  } catch { return null; }
}

/** Validate public provider data with Zod before it enters the API or its shared cache. */
export function parseBF6Servers(data: unknown): ServerRow[] {
  const envelope = bf6EnvelopeSchema.safeParse(data);
  if (!envelope.success || hasProviderError(envelope.data.errors) || hasProviderError(envelope.data.error)) {
    throw new FeedFailure("INVALID_RESPONSE", "The BF6 provider returned an invalid server list.");
  }
  const rows: ServerRow[] = [], seen = new Set<string>();
  for (const item of envelope.data.servers) {
    const record = bf6RawRecordSchema.safeParse(item);
    if (!record.success) continue;
    const raw = record.data;
    const id = typeof raw.serverId === "number" && Number.isSafeInteger(raw.serverId)
      ? String(raw.serverId) : text(raw.serverId, 81);
    const name = text(raw.prefix, 200) || text(raw.name, 200) || text(raw.server, 200);
    if (!id || id.length > 80 || !name || seen.has(id)) continue;
    seen.add(id);
    const players = count(raw.playerAmount), capacity = count(raw.maxPlayers ?? raw.maxPlayerAmount), queue = count(raw.inQue ?? raw.inQueue);
    const art = image(raw.url) ?? image(raw.mapImage);
    const country = text(raw.country, 2).toLowerCase();
    const candidate = bf6ServerRowSchema.safeParse({
      id, game: "bf6", name, map: text(raw.currentMap, 100) || text(raw.mapName, 100) || text(raw.map, 100), mapCode: null,
      mode: text(raw.mode, 100), modeShort: text(raw.smallMode, 30), preset: null,
      players: players ?? 0, maxPlayers: capacity ?? 0, queue: queue ?? 0, spectators: 0,
      countsKnown: { players: players != null, maxPlayers: capacity != null, queue: queue != null },
      ping: null, tickRate: null, country: /^[a-z]{2}$/.test(country) ? country : null,
      region: region(raw.region), thumb: art, image: art, expansions: [],
      punkbuster: false, fairfight: false, ranked: raw.ranked === true,
      official: raw.official === true, password: raw.hasPassword === true,
      typeKnown: raw.official === true || typeof raw.ranked === "boolean" || raw.hasPassword === true,
      passwordKnown: typeof raw.hasPassword === "boolean", source: "gametools",
    });
    if (candidate.success) rows.push(candidate.data);
  }
  if (envelope.data.servers.length && !rows.length) throw new FeedFailure("INVALID_RESPONSE", "The BF6 provider returned no usable server records.");
  rows.sort((a, b) => (b.countsKnown?.players ? b.players : -1) - (a.countsKnown?.players ? a.players : -1) || a.name.localeCompare(b.name));
  return rows.slice(0, 250);
}

/** Only the site operator configures this URL; request parameters never set it. */
function endpointURL(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("BF6 feed configuration requires a public HTTPS URL."); }
  const h = url.hostname.toLowerCase(), ip = h.split(".").map(Number);
  const privateIPv4 = /^\d+\.\d+\.\d+\.\d+$/.test(h) && (
    ip[0] === 0 || ip[0] === 10 || ip[0] === 127 || ip[0] >= 224
    || (ip[0] === 100 && ip[1] >= 64 && ip[1] <= 127)
    || (ip[0] === 169 && ip[1] === 254) || (ip[0] === 172 && ip[1] >= 16 && ip[1] <= 31)
    || (ip[0] === 192 && ip[1] === 168) || (ip[0] === 198 && (ip[1] === 18 || ip[1] === 19))
  );
  if (url.protocol !== "https:" || url.username || url.password || url.hash || h === "localhost"
    || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.includes(":") || privateIPv4) {
    throw new Error("BF6 feed configuration requires a public HTTPS hostname without credentials or fragments.");
  }
  return url;
}

function timeoutSignal(timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return { signal: AbortSignal.timeout(timeoutMs), cleanup: () => {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
}

export class BF6ServerFeed {
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly endpoint: URL;
  private readonly token?: string;
  private readonly provider: string;
  private readonly store?: BF6SnapshotStore;
  private snapshot: BF6Snapshot | null = null;
  private restored = false;
  private storeWarningLogged = false;
  private pending: Promise<BF6FeedResult> | null = null;
  private consecutiveFailures = 0;
  private lastLatencyMs: number | null = null;
  private failure: { code: FailureCode; message: string; retryAt: number | null } | null = null;

  constructor(options: { fetcher?: typeof fetch; now?: () => number; endpoint?: string; token?: string; store?: BF6SnapshotStore } = {}) {
    this.endpoint = endpointURL(options.endpoint ?? BF6_FEED_URL);
    if (options.token && (options.token.length > 4096 || /[\r\n]/.test(options.token))) throw new Error("BF6 feed token configuration is invalid.");
    this.token = options.token;
    this.store = options.store;
    this.fetcher = options.fetcher ?? fetch;
    this.now = options.now ?? Date.now;
    this.provider = this.endpoint.origin === "https://api.gametools.network" ? "GameTools" : "Configured feed";
  }

  private result(state: BF6FeedMeta["state"]): BF6FeedResult {
    const usable = state !== "unavailable" && this.snapshot;
    const circuitOpen = this.failure?.code === "ACCESS_DENIED" || this.consecutiveFailures >= CIRCUIT_OPEN_FAILURES;
    return {
      servers: usable ? usable.servers.map(s => ({ ...s, expansions: [...s.expansions], countsKnown: s.countsKnown ? { ...s.countsKnown } : undefined })) : [],
      feed: {
        state, provider: this.provider, coverage: "portal", fetchedAt: this.snapshot?.fetchedAt ?? null,
        errorCode: this.failure?.code ?? null, message: this.failure?.message ?? null,
        retryAt: this.failure?.retryAt ?? null,
        circuitOpen,
        latencyMs: this.lastLatencyMs,
      },
    };
  }

  private fallback() {
    return this.result(this.snapshot && this.now() - this.snapshot.fetchedAt < STALE_MS ? "stale" : "unavailable");
  }

  private backoffCooldown(baseCooldown: number): number {
    const exp = Math.min(Math.max(this.consecutiveFailures - 1, 0), 4);
    const scaled = Math.min(baseCooldown * 2 ** exp, STALE_MS);
    const jitter = Math.floor(Math.random() * scaled * 0.15);
    return Math.min(scaled + jitter, STALE_MS);
  }

  async read(): Promise<BF6FeedResult> {
    if (this.pending) return this.pending;
    if (!this.failure && this.snapshot && this.now() - this.snapshot.fetchedAt < FRESH_MS) return this.result("fresh");
    if (this.failure && (this.failure.code === "ACCESS_DENIED" || this.now() < (this.failure.retryAt ?? 0))) return this.fallback();
    this.pending = this.refresh();
    try { return await this.pending; } finally { this.pending = null; }
  }

  private reportStoreError() {
    if (this.storeWarningLogged) return;
    this.storeWarningLogged = true;
    console.warn("BF6 snapshot storage failed. The live provider and in-memory fallback are still available.");
  }

  private async refresh(): Promise<BF6FeedResult> {
    if (this.store && !this.restored) {
      this.restored = true;
      const now = this.now();
      try { this.snapshot = await this.store.load(now, now - STALE_MS); }
      catch { this.reportStoreError(); }
    }
    const started = this.now();
    const { signal, cleanup } = timeoutSignal(FETCH_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      // Workers supports manual redirects; all non-2xx responses are rejected below.
      const response = await this.fetcher(this.endpoint.href, {
        method: "GET", headers, credentials: "omit", redirect: "manual", signal,
      });
      if (!response.ok) {
        if (response.status === 403) throw new FeedFailure("ACCESS_DENIED", "The BF6 provider denied access. Updates are paused; the site operator must restore authorized feed access.");
        if (response.status === 429) {
          const seconds = Number(response.headers.get("retry-after"));
          const cooldown = Number.isFinite(seconds) && seconds > 0 ? Math.max(COOLDOWN_MS, Math.min(seconds * 1000, STALE_MS)) : COOLDOWN_MS;
          throw new FeedFailure("RATE_LIMITED", "The BF6 provider is rate limiting requests. The last successful snapshot is shown when available.", cooldown);
        }
        throw new FeedFailure("UPSTREAM_ERROR", `The BF6 provider is unavailable (HTTP ${response.status}).`);
      }
      const length = Number(response.headers.get("content-length"));
      if (length > MAX_BODY) throw new FeedFailure("INVALID_RESPONSE", "The BF6 provider response exceeded the size limit.");
      const body = await response.text();
      if (body.length > MAX_BODY) throw new FeedFailure("INVALID_RESPONSE", "The BF6 provider response exceeded the size limit.");
      let data: unknown;
      try { data = JSON.parse(body); } catch { throw new FeedFailure("INVALID_RESPONSE", "The BF6 provider returned a page instead of server data."); }
      const servers = parseBF6Servers(data);
      const finished = this.now();
      this.lastLatencyMs = Math.max(0, finished - started);
      this.snapshot = { servers, fetchedAt: finished };
      this.consecutiveFailures = 0;
      this.failure = null;
      if (this.store) {
        try { await this.store.save(this.snapshot); }
        catch { this.reportStoreError(); }
      }
      return this.result("fresh");
    } catch (error) {
      const failure = error instanceof FeedFailure ? error
        : error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")
          ? new FeedFailure("TIMEOUT", "The BF6 feed request timed out.")
          : new FeedFailure("NETWORK_ERROR", "The BF6 provider could not be reached.");
      this.lastLatencyMs = Math.max(0, this.now() - started);
      this.consecutiveFailures += 1;
      this.failure = {
        code: failure.code,
        message: failure.message,
        retryAt: failure.code === "ACCESS_DENIED" ? null : this.now() + this.backoffCooldown(failure.cooldown),
      };
      return this.fallback();
    } finally { cleanup(); }
  }
}

