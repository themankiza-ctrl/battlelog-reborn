import { BF4_MAPS, BF4_MODES, BF4_PRESETS, BF4_SETTINGS } from "./bf4meta";

import { bf4GameId } from "../../social/bf4-server";

export const BL_CDN = "https://cdn.battlelog.com/bl-cdn/cdnprefix/develop-20260605/public";

export type Game = "bf4" | "bf1" | "bf6";

export interface ServerRow {
  id: string;
  gameId?: string;
  game: Game;
  name: string;
  map: string;
  mapCode: string | null;
  mode: string;
  modeShort: string;
  preset: string | null;
  players: number;
  maxPlayers: number;
  queue: number;
  spectators: number;
  ping: number | null;
  tickRate: number | null;
  country: string | null;
  region: string | null;
  thumb: string | null;
  image: string | null;
  expansions: number[];
  punkbuster: boolean;
  fairfight: boolean;
  ranked: boolean;
  password: boolean;
  official: boolean;
  source: "battlelog" | "gametools";
  /** BF6 providers may omit counts; zero alone must not imply a reported value. */
  countsKnown?: { players: boolean; maxPlayers: boolean; queue: boolean };
  typeKnown?: boolean;
  passwordKnown?: boolean;
  /** Local favourite summaries have an ID/name but no reported server data. */
  isPlaceholder?: boolean;
}

export const bf4MapName = (code: string) => BF4_MAPS[code] ?? code;
export const bf4Mode = (mask: string | number) =>
  BF4_MODES[String(mask)] ?? { name: `Mode ${mask}`, short: String(mask) };
export const bf4MapImg = (code: string, size: "62x42" | "30x21" | "335x160" = "62x42") =>
  `${BL_CDN}/base/bf4/map_images/${size}/${code.toLowerCase()}.jpg`;

const scalarText = (value: unknown) => typeof value === "string" ? value : "";
const reportedCount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
const countryCode = (value: unknown) => typeof value === "string" && /^[a-z]{2}$/i.test(value) ? value.toLowerCase() : null;
const mapArt = (value: unknown) => typeof value === "string" && /^https:\/\//i.test(value) ? value : null;

/** Battlelog BF4 server JSON → row */
export function fromBattlelog(s: any): ServerRow {
  const mode = bf4Mode(typeof s.mapMode === "number" ? s.mapMode : scalarText(s.mapMode));
  const map = scalarText(s.map);
  const slots = s.slots ?? {};
  return {
    id: s.guid,
    gameId: bf4GameId(s.gameId),
    game: "bf4",
    name: String(s.name ?? "").replace(/\s+/g, " ").trim(),
    map: bf4MapName(map),
    mapCode: map,
    mode: mode.name,
    modeShort: mode.short,
    preset: BF4_PRESETS[s.preset] ?? null,
    players: reportedCount(slots["2"]?.current),
    maxPlayers: reportedCount(slots["2"]?.max),
    queue: reportedCount(slots["1"]?.current),
    spectators: reportedCount(slots["8"]?.current),
    ping: typeof s.ping === "number" && s.ping > 0 && s.ping < 999 ? s.ping : null,
    tickRate: typeof s.tickRate === "number" && s.tickRate > 0 ? s.tickRate : null,
    country: countryCode(s.country),
    region: BL_REGION[s.region] ?? null,
    thumb: map ? bf4MapImg(map) : null,
    image: map ? bf4MapImg(map, "335x160") : null,
    expansions: (Array.isArray(s.gameExpansions) ? s.gameExpansions : []).filter((x: number) => typeof x === "number" && x > 0).sort((a: number, b: number) => a - b),
    punkbuster: !!s.punkbuster,
    fairfight: !!s.fairfight,
    ranked: !!s.ranked,
    password: !!s.hasPassword,
    official: s.serverType === 1,
    source: "battlelog",
  };
}

const BF4_MAP_BY_NAME = Object.fromEntries(Object.entries(BF4_MAPS).map(([k, v]) => [v.toLowerCase(), k]));

/** gametools server JSON → row (BF4 / BF1 / BF6) */
export function fromGametools(game: Game, s: any): ServerRow {
  const id = game === "bf4" ? s.battlelogId || s.gameId : game === "bf1" ? s.gameId : s.serverId;
  const mapCode = game === "bf4" ? (BF4_MAP_BY_NAME[String(s.currentMap ?? "").toLowerCase()] ?? null) : null;
  return {
    id: String(id),
    gameId: game === "bf4" ? bf4GameId(s.gameId) : undefined,
    game,
    name: String(s.prefix ?? s.name ?? "").replace(/\s+/g, " ").trim(),
    map: scalarText(s.currentMap),
    mapCode,
    mode: titleCase(scalarText(s.mode)),
    modeShort: scalarText(s.smallMode),
    preset: game === "bf6" ? (s.gameInfo?.gameMode ? titleCase(String(s.gameInfo.gameMode).replace(/_/g, " ")) : null) : null,
    players: reportedCount(s.playerAmount),
    maxPlayers: reportedCount(s.maxPlayers ?? s.maxPlayerAmount),
    queue: reportedCount(s.inQue ?? s.inQueue),
    spectators: reportedCount(s.inSpectator),
    ping: typeof s.latency === "number" && s.latency < 999 ? s.latency : null,
    tickRate: null,
    country: countryCode(s.country),
    region: gtRegion(s.region),
    thumb: mapCode ? bf4MapImg(mapCode) : mapArt(s.url),
    image: mapCode ? bf4MapImg(mapCode, "335x160") : mapArt(s.url),
    expansions: [],
    punkbuster: false,
    fairfight: false,
    ranked: !s.isCustom,
    password: false,
    official: !!s.official,
    source: "gametools",
  };
}

export function titleCase(s: string) {
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function bf4Settings(settings: Record<string, number> | undefined) {
  if (!settings) return [];
  return Object.entries(settings).map(([code, value]) => {
    const meta = BF4_SETTINGS[code];
    const type = meta?.type ?? "int";
    return {
      code,
      name: meta?.name ?? code.toUpperCase(),
      value: type === "bool" ? (value ? "On" : "Off") : `${value}${meta?.unit === "percent" ? "%" : meta?.unit === "s" ? "s" : ""}`,
      changed: meta ? meta.default !== value : false,
      known: !!meta,
    };
  });
}

const BL_REGION: Record<number, string> = { 1: "NA", 2: "SA", 4: "AN", 8: "AF", 16: "EU", 32: "AS", 64: "OC" };

export function gtRegion(r: unknown): string | null {
  const v = String(r ?? "").toLowerCase();
  if (!v) return null;
  if (v.startsWith("nam") || v.includes("north")) return "NA";
  if (v.startsWith("sam") || v.includes("south") || v.includes("brazil")) return "SA";
  if (v.startsWith("eu")) return "EU";
  if (v.startsWith("as") || v.includes("asia") || v.includes("japan")) return "AS";
  if (v.startsWith("oc") || v.includes("austr")) return "OC";
  if (v.startsWith("af") || v.includes("middle")) return "AF";
  return v.toUpperCase().slice(0, 3);
}
