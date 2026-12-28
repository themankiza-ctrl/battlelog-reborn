import { z } from "zod";
import { env } from "cloudflare:workers";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { BATTLELOG, GAMETOOLS, getJson, hasProviderError, qs } from "../lib/http";
import {
  type Game,
  type ServerRow,
  bf4MapImg,
  bf4MapName,
  bf4Mode,
  bf4Settings,
  fromBattlelog,
  fromGametools,
  gtRegion,
  titleCase,
} from "../lib/normalize";
import { BF4_PRESETS } from "../lib/bf4meta";
import { recordSightings } from "../lib/soldiers";
import { BF6_FEED_URL, BF6ServerFeed, parseBF6Servers, type BF6FeedMeta } from "../lib/bf6-feed";
import { bf6SnapshotStore } from "../lib/bf6-snapshot-store";
import * as schemas from "../lib/upstream-schemas";

let bf6Instance: { endpoint?: string; token?: string; service: BF6ServerFeed } | undefined;
function bf6Feed() {
  const bindings = env as typeof env & { REBORN_BF6_FEED_URL?: string; REBORN_BF6_FEED_TOKEN?: string };
  const endpoint = bindings.REBORN_BF6_FEED_URL?.trim() || undefined;
  const token = bindings.REBORN_BF6_FEED_TOKEN || undefined;
  if (!bf6Instance || bf6Instance.endpoint !== endpoint || bf6Instance.token !== token) {
    try {
      const store = bindings.DB ? bf6SnapshotStore(bindings.DB, endpoint ?? BF6_FEED_URL, token) : undefined;
      bf6Instance = { endpoint, token, service: new BF6ServerFeed({ endpoint, token, store }) };
    }
    catch { throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "The BF6 feed is not configured correctly. Contact the site operator." }); }
  }
  return bf6Instance.service;
}

const game = z.enum(["bf4", "bf1", "bf6"]);

const listInput = z.object({
  game,
  q: z.string().max(80).optional(),
  mode: z.string().optional(), // bf4 bitmask
  map: z.string().optional(), // bf4 map code
  preset: z.string().optional(), // bf4 preset id
  offset: z.number().int().min(0).default(0),
  /** "populated" uses gametools, sorted by players (Battlelog sorts by name only) */
  source: z.enum(["battlelog", "populated"]).default("battlelog"),
});

async function bf4Battlelog(input: z.infer<typeof listInput>) {
  const url = `${BATTLELOG}/bf4/servers/pc/?${qs({
    filtered: 1,
    expand: 1,
    q: input.q,
    gamemodes: input.mode,
    maps: input.map,
    gamepresets: input.preset,
    count: 60,
    offset: input.offset,
  })}`;
  const data = await getJson(url, 20_000, undefined, { schema: schemas.battlelogServerList });
  const list = checkedList(data, data?.globalContext?.servers, "Battlelog");
  const servers = list.filter(s => s && typeof s === "object" && typeof s.guid === "string" && s.guid.length > 0
    && typeof s.name === "string" && s.name.trim() && typeof s.map === "string" && s.map).map(fromBattlelog);
  if (list.length && !servers.length) throw unavailable("Battlelog");
  return { servers, pageSize: 60, hasMore: list.length >= 60, feed: null };
}

function unavailable(provider: string) {
  return new ORPCError("BAD_GATEWAY", { message: `${provider} did not return a usable server list. Refresh to try again.` });
}

function checkedList(data: any, list: unknown, provider: string): any[] {
  if (!data || typeof data !== "object" || hasProviderError(data.errors) || hasProviderError(data.error) || !Array.isArray(list) || list.length > 5000) throw unavailable(provider);
  return list;
}

async function viaGametools(g: Game, q?: string) {
  if (g === "bf6") {
    const result = await bf6Feed().read();
    const needle = q?.toLowerCase();
    const rows = needle ? result.servers.filter(r => `${r.name} ${r.map} ${r.mode}`.toLowerCase().includes(needle)) : result.servers;
    return { servers: rows, pageSize: rows.length, hasMore: false, feed: result.feed };
  }
  // BF4/BF1 require `name` (which may be empty). BF6 is handled by its shared adapter above.
  const url = `${GAMETOOLS}/${g}/servers/?name=${encodeURIComponent(q ?? "")}&${qs({ platform: "pc", region: "all", limit: 250 })}`;
  const data = await getJson(url, 30_000, 25_000, { schema: schemas.gametoolsServerList });
  const list = checkedList(data, data?.servers, "GameTools");
  const rows: ServerRow[] = list.filter(s => s && typeof s === "object"
    && validServerId(g === "bf4" ? s.battlelogId || s.gameId : s.gameId)
    && typeof (s.prefix ?? s.name) === "string" && String(s.prefix ?? s.name).trim()
    && (s.mode == null || typeof s.mode === "string")).map((s: any) => fromGametools(g, s));
  if (list.length && !rows.length) throw unavailable("GameTools");
  rows.sort((a, b) => b.players - a.players || a.name.localeCompare(b.name));
  return { servers: rows, pageSize: rows.length, hasMore: false, feed: null };
}

function validServerId(id: unknown) {
  return typeof id === "string" ? id.trim().length > 0 && id.length <= 80 : typeof id === "number" && Number.isSafeInteger(id) && id > 0;
}

export const servers = {
  list: base.input(listInput).handler(async ({ input }) => {
    if (input.game === "bf4" && input.source === "battlelog") {
      return { ...(await bf4Battlelog(input)), source: "battlelog" as const, game: input.game };
    }
    return { ...(await viaGametools(input.game, input.q)), source: "gametools" as const, game: input.game };
  }),

  detail: base.input(z.object({ game, id: z.string().min(1).max(80) })).handler(async ({ input }) => {
    if (input.game === "bf4") return bf4Detail(input.id);
    if (input.game === "bf1") return bf1Detail(input.id);
    return bf6Detail(input.id);
  }),

  scoreboard: base.input(z.object({ game, id: z.string().min(1).max(80) })).handler(async ({ input }) => {
    if (input.game === "bf4") return bf4Scoreboard(input.id);
    if (input.game === "bf1") return bf1Scoreboard(input.id);
    return null;
  }),
};

export interface Scoreboard {
  mode: string | null;
  map: string | null;
  roundTime: number | null;
  waiting: number;
  teams: {
    id: string;
    name: string;
    image?: string | null;
    tickets: number | null;
    ticketsMax: number | null;
    players: {
      personaId: string | null;
      name: string;
      tag: string;
      rank: number | null;
      score: number | null;
      kills: number | null;
      deaths: number | null;
      squad: number | null;
      ping?: number | null;
    }[];
  }[];
}

export interface ServerDetail {
  feed?: BF6FeedMeta;
  server: ServerRow;
  description: string;
  banner: string | null;
  ip: string | null;
  rotation: { map: string; mode: string; image: string | null; current: boolean }[];
  settings: { code: string; name: string; value: string; changed: boolean; known: boolean }[];
  presetName: string | null;
  roster: { personaId: string; name: string }[];
  owner?: string | null;
  teams: null | { name: string; image: string | null }[];
}

async function bf4Detail(guid: string): Promise<ServerDetail> {
  const data = await getJson(`${BATTLELOG}/bf4/servers/show/pc/${encodeURIComponent(guid)}/?json=1`, 20_000, undefined, { schema: schemas.battlelogServerDetail });
  const info = data?.message?.SERVER_INFO;
  if (!info) throw new ORPCError("NOT_FOUND", { message: "Server not found on Battlelog" });
  const row = fromBattlelog(info);
  const maps = info.maps?.maps ?? [];
  return {
    server: row,
    description: (info.extendedInfo?.desc as string) || "",
    banner: (info.extendedInfo?.bannerUrl as string) || null,
    ip: info.ip ? `${info.ip}:${info.port}` : null,
    rotation: maps.map((m: any, i: number) => ({
      map: bf4MapName(m.map),
      mode: bf4Mode(m.mapMode).name,
      image: bf4MapImg(m.map, "62x42"),
      current: i === info.maps?.currentMapIndex,
    })),
    settings: bf4Settings(info.settings),
    presetName: BF4_PRESETS[info.preset] ?? null,
    roster: (data.message.SERVER_PLAYERS ?? []).map((p: any) => ({
      personaId: String(p.personaId),
      name: p.persona?.user?.username ?? p.persona?.personaName ?? "?",
    })),
    teams: null as null | { name: string; image: string | null }[],
  };
}

async function bf1Detail(gameId: string): Promise<ServerDetail> {
  const d = await getJson(`${GAMETOOLS}/bf1/detailedserver/?${qs({ gameid: gameId, platform: "pc" })}`, 30_000, undefined, { schema: schemas.gametoolsServerDetail });
  if (!d || d.errors) throw new ORPCError("NOT_FOUND", { message: "Server not found" });
  const row: ServerRow = fromGametools("bf1", {
    ...d,
    maxPlayers: d.maxPlayerAmount,
    url: d.currentMapImage,
    gameId: d.gameId ?? gameId,
  });
  const settings: { code: string; name: string; value: string; changed: boolean; known: boolean }[] = [];
  for (const [group, entries] of Object.entries(d.settings ?? {})) {
    for (const [k, v] of Object.entries(entries as Record<string, string>)) {
      settings.push({ code: group, name: k, value: String(v), changed: false, known: true });
    }
  }
  return {
    server: row,
    description: d.description ?? "",
    banner: null,
    ip: null,
    rotation: (d.rotation ?? []).map((m: any) => ({
      map: m.mapname,
      mode: m.mode ?? "",
      image: m.image ?? null,
      current: m.mapname === d.currentMap,
    })),
    settings,
    presetName: null,
    roster: [] as { personaId: string; name: string }[],
    teams: [d.teams?.teamOne, d.teams?.teamTwo].filter(Boolean).map((t: any) => ({ name: t.name, image: t.image })),
  };
}

async function bf6Detail(serverId: string): Promise<ServerDetail> {
  const snapshot = await bf6Feed().read();
  let row = snapshot.servers.find(s => s.id === serverId);
  // The published list is capped; preserve the provider's per-ID lookup for bookmarks outside it.
  const rawDetails = snapshot.feed.state === "fresh" && snapshot.feed.provider === "GameTools"
    ? await getJson(`${GAMETOOLS}/bf6/detailedserver/?${qs({ serverid: serverId })}`, 30_000, undefined, { schema: schemas.gametoolsServerDetail }).catch(() => null)
    : null;
  const d = rawDetails && typeof rawDetails === "object" && !Array.isArray(rawDetails) && !rawDetails.errors && !rawDetails.error ? rawDetails : null;
  if (!row && typeof d?.serverInfo?.configName === "string" && d.serverInfo.configName.trim()) {
    row = parseBF6Servers({ servers: [{
      serverId, prefix: d.serverInfo.configName,
      currentMap: typeof d.game?.gameMap === "string" ? d.game.gameMap : "",
      mode: typeof d.game?.gameMode === "string" ? titleCase(d.game.gameMode.replace(/\d+$/, "")) : "",
      // The detail response does not provide the list counters; they remain unknown.
    }] })[0];
  }
  if (!row) throw new ORPCError(snapshot.feed.state === "fresh" ? "NOT_FOUND" : "BAD_GATEWAY", {
    message: snapshot.feed.state === "fresh" ? "This server is outside the returned BF6 feed coverage and its details are unavailable." : snapshot.feed.message ?? "The BF6 feed is unavailable.",
  });
  const basic: ServerDetail = {
    server: row, description: "", banner: null, ip: null, rotation: [], settings: [],
    presetName: null, roster: [], owner: null, teams: null, feed: snapshot.feed,
  };
  if (!d || d.errors || typeof d !== "object") return basic;
  const settings: ServerDetail["settings"] = Array.isArray(d.serverLoadouts) ? d.serverLoadouts
    .filter((l: any) => typeof l?.gameMode === "string")
    .slice(0, 100).map((l: any) => ({ code: "loadout", name: titleCase(l.gameMode.slice(0, 100).replace(/_/g, " ")), value: "On", changed: false, known: true })) : [];
  if (typeof d.progressionMode?.value === "string") settings.push({ code: "xp", name: "Progression", value: d.progressionMode.value.slice(0, 200), changed: false, known: true });
  return {
    ...basic,
    description: typeof d.serverInfo?.configDescription === "string" ? d.serverInfo.configDescription.slice(0, 8000) : "",
    settings, owner: typeof d.owner?.name === "string" ? d.owner.name.slice(0, 120) : null,
  };
}

async function bf4Scoreboard(guid: string): Promise<Scoreboard> {
  const d = await getJson(`https://keeper.battlelog.com/snapshot/${encodeURIComponent(guid)}`, 10_000, undefined, { schema: schemas.keeperSnapshot });
  const s = d?.snapshot;
  if (!s || s.status !== "SUCCESS") return { mode: null, map: null, roundTime: null, waiting: 0, teams: [] };
  const tickets = s.conquest ?? s.rush ?? s.deathmatch ?? s.domination ?? s.obliteration ?? s.carrierassault ?? {};
  const mapCode = String(s.currentMap ?? "").split("/").pop() ?? "";
  const teams: Scoreboard["teams"] = [];
  const names: Record<string, string> = { "1": "US", "2": "RU", "0": "Spectators" };
  const factions: Record<number, string> = { 0: "US", 1: "RU", 2: "CN" };
  for (const [tid, t] of Object.entries<any>(s.teamInfo ?? {})) {
    if (tid === "0" && Object.keys(t.players ?? {}).length === 0) continue;
    const players = Object.entries<any>(t.players ?? {}).map(([pid, p]) => ({
      personaId: pid,
      name: p.name,
      tag: p.tag ?? "",
      rank: p.rank ?? null,
      score: p.score ?? 0,
      kills: p.kills ?? 0,
      deaths: p.deaths ?? 0,
      squad: p.squad ?? null,
    }));
    players.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    teams.push({
      id: tid,
      name: tid === "0" ? "Spectators" : (factions[t.faction] ?? names[tid] ?? `Team ${tid}`),
      tickets: tickets[tid]?.tickets ?? null,
      ticketsMax: tickets[tid]?.ticketsMax ?? null,
      players,
    });
  }
  // Every scoreboard sighting feeds the community leaderboards.
  void recordSightings(
    "bf4",
    teams.flatMap((t) => t.players),
  ).catch(() => {});
  return {
    mode: s.gameMode ?? null,
    map: BF4_MAP_NAME_FROM_LEVEL(mapCode),
    roundTime: s.roundTime ?? null,
    waiting: s.waitingPlayers ?? 0,
    teams,
  };
}

function BF4_MAP_NAME_FROM_LEVEL(code: string) {
  return code ? bf4MapName(code) : null;
}

async function bf1Scoreboard(gameId: string): Promise<Scoreboard> {
  const d = await getJson(`${GAMETOOLS}/bf1/players/?${qs({ gameid: gameId })}`, 15_000, 30_000, { schema: schemas.gametoolsScoreboard });
  const teams: Scoreboard["teams"] = (d?.teams ?? []).map((t: any) => ({
    id: String(t.teamid),
    name: t.name ?? t.key ?? "Team",
    image: t.image ?? null,
    tickets: null,
    ticketsMax: null,
    players: (t.players ?? []).map((p: any) => ({
      personaId: p.player_id ? String(p.player_id) : null,
      name: p.name,
      tag: p.platoon ?? "",
      rank: p.rank ?? null,
      score: null,
      kills: null,
      deaths: null,
      squad: null,
      ping: p.latency ?? null,
    })),
  }));
  return { mode: d?.serverinfo?.mode ?? null, map: d?.serverinfo?.level ?? null, roundTime: null, waiting: (d?.que ?? []).length, teams };
}
