import { z } from "zod";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { BATTLELOG, GAMETOOLS, getJson, hasProviderError, isUpstreamNotFound, pct, qs } from "../lib/http";
import { upsertSoldier } from "../lib/soldiers";
import { bf4MapName, bf4Mode } from "../lib/normalize";
import * as schemas from "../lib/upstream-schemas";

const game = z.enum(["bf4", "bf1", "bf6"]);

export interface StatItem {
  name: string;
  type: string;
  image: string | null;
  kills: number;
  killsKnown?: boolean;
  kpm: number | null;
  accuracy: number | null;
  headshots: number | null;
  seconds: number | null;
  extra?: number | null; // vehicles destroyed / damage
}

export interface Profile {
  game: "bf4" | "bf1" | "bf6";
  personaId: string;
  name: string;
  tag: string | null;
  avatar: string | null;
  rank: number | null;
  rankName: string | null;
  rankImg: string | null;
  score: number | null;
  rankProgress: { current: number; needed: number } | null;
  kills: number;
  deaths: number;
  kd: number | null;
  kpm: number | null;
  spm: number | null;
  winPct: number | null;
  accuracy: number | null;
  headshotPct: number | null;
  skill: number | null;
  secondsPlayed: number;
  wins: number | null;
  losses: number | null;
  highlights: { label: string; value: string | number | null }[];
  online: { serverGuid: string | null; serverName: string; map: string; mode: string } | null;
  weapons: StatItem[];
  vehicles: StatItem[];
  classes: { name: string; image: string | null; score: number; kills: number | null; seconds: number | null; serviceStars?: number | null; starProgress?: number | null }[];
  modes: { name: string; score: number | null; wins: number | null; losses: number | null }[];
  source: string[];
  availability?: { kills: boolean; deaths: boolean };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const knownCount = (v: unknown) => (typeof v === 'number' || typeof v === 'string' && v.trim() !== '') && Number.isSafeInteger(Number(v)) && Number(v) >= 0;

async function bf4Persona(name: string) {
  const d = await getJson(`${BATTLELOG}/bf4/user/${encodeURIComponent(name)}/`, 300_000, undefined, { schema: schemas.battlelogUser });
  const ctx = d?.context;
  const personas: any[] = ctx?.profilePersonas ?? [];
  const pc = personas.find((p) => (Number(p.games?.["1"]) & 2048) === 2048) ?? personas[0];
  if (!pc) throw new ORPCError("NOT_FOUND", { message: `No Battlefield 4 soldier called "${name}"` });
  const pres = ctx?.profileCommon?.user?.presence;
  const mp = pres?.playingMp;
  return {
    personaId: String(pc.personaId),
    name: pc.personaName as string,
    tag: (pc.clanTag as string) || null,
    gravatar: ctx?.profileCommon?.user?.gravatarMd5 as string | undefined,
    online:
      mp && mp.game === 2048
        ? {
            serverGuid: mp.serverGuid ?? null,
            serverName: String(mp.serverName ?? "").trim(),
            map: bf4MapName(mp.levelName),
            mode: bf4Mode(mp.gameMode).name,
          }
        : null,
  };
}

async function bf4Profile(name: string | undefined, personaIdIn: string | undefined): Promise<Profile> {
  let persona: Awaited<ReturnType<typeof bf4Persona>> | null = null;
  if (name) persona = await bf4Persona(name);
  const personaId = persona?.personaId ?? personaIdIn;
  if (!personaId) throw new ORPCError("BAD_REQUEST", { message: "Name or persona id required" });

  const [ov, gt] = await Promise.all([
    getJson(`${BATTLELOG}/bf4/warsawoverviewpopulate/${personaId}/1/`, 120_000, undefined, { schema: schemas.battlelogOverview }).catch(() => null),
    getJson(`${GAMETOOLS}/bf4/all/?${qs({ playerid: personaId, platform: "pc" })}`, 120_000, undefined, { schema: schemas.gametoolsProfile }).catch(() => null),
  ]);
  const o = ov?.data?.overviewStats;
  if (!o && (!gt || hasProviderError(gt.errors))) throw new ORPCError("NOT_FOUND", { message: "No BF4 stats found for this soldier" });
  const info = ov?.data?.viewedPersonaInfo;
  if (!persona && gt?.userName) {
    // persona id lookup — try Battlelog page for presence/tag
    persona = await bf4Persona(gt.userName).catch(() => null);
  }
  const g = gt && !hasProviderError(gt.errors) ? gt : {};
  const kills = num(o?.kills ?? g.kills);
  const deaths = num(o?.deaths ?? g.deaths);
  const cur = ov?.data?.currentRankNeeded;
  const next = ov?.data?.nextRankNeeded;
  const rank = o?.rank ?? g.rank ?? null;
  const score = o?.score ?? null;
  const p: Profile = {
    game: "bf4",
    personaId,
    name: persona?.name ?? g.userName ?? name ?? personaId,
    tag: persona?.tag ?? info?.tag ?? null,
    avatar: persona?.gravatar ? `https://www.gravatar.com/avatar/${persona.gravatar}?s=204&d=retro` : g.avatar || null,
    rank,
    rankName: g.rankName ?? null,
    rankImg: rank != null ? `https://cdn.gametools.network/bf4/${rank}.png` : null,
    score,
    rankProgress:
      cur && next && next.pointsNeeded > cur.pointsNeeded
        ? { current: num(o?.rankScore) - cur.pointsNeeded, needed: next.pointsNeeded - cur.pointsNeeded }
        : null,
    kills,
    deaths,
    kd: o?.kdRatio ?? g.killDeath ?? (deaths ? kills / deaths : null),
    kpm: o?.killsPerMinute ?? g.killsPerMinute ?? null,
    spm: o?.scorePerMinute ?? g.scorePerMinute ?? null,
    winPct: o?.numWins != null ? (100 * o.numWins) / Math.max(1, o.numWins + o.numLosses) : pct(g.winPercent),
    accuracy: o?.accuracy ?? pct(g.accuracy),
    headshotPct: pct(g.headshots),
    skill: o?.skill ?? g.skill ?? null,
    secondsPlayed: num(o?.timePlayed ?? g.secondsPlayed),
    wins: o?.numWins ?? g.wins ?? null,
    losses: o?.numLosses ?? g.loses ?? null,
    highlights: [
      { label: "Rounds", value: o?.numRounds ?? null },
      { label: "Combat score", value: o?.combatScore ?? null },
      { label: "Award score", value: o?.sc_award ?? null },
      { label: "Vehicle score", value: o?.sc_vehicle ?? null },
      { label: "Squad score", value: o?.sc_squad ?? null },
      { label: "Kill assists", value: g.killAssists ?? null },
      { label: "Headshots", value: g.headShots ?? null },
      { label: "Longest headshot", value: g.longestHeadShot != null ? `${g.longestHeadShot} m` : null },
      { label: "Best kill streak", value: g.highestKillStreak ?? null },
      { label: "Avenger kills", value: g.avengerKills ?? null },
      { label: "Savior kills", value: g.saviorKills ?? null },
      { label: "Repairs", value: g.repairs ?? null },
      { label: "Revives", value: g.revives ?? null },
      { label: "Resupplies", value: g.resupplies ?? null },
      { label: "Quit rate", value: g.quits ?? null },
    ].filter((h) => h.value != null),
    online: persona?.online ?? null,
    weapons: (g.weapons ?? []).map((w: any) => ({
      name: w.weaponName,
      type: w.type,
      image: w.image ?? null,
      kills: num(w.kills),
      killsKnown: knownCount(w.kills),
      kpm: w.killsPerMinute ?? null,
      accuracy: pct(w.accuracy),
      headshots: pct(w.headshots),
      seconds: w.timeEquipped ?? null,
    })),
    vehicles: (g.vehicles ?? []).map((v: any) => ({
      name: v.vehicleName,
      type: v.type,
      image: v.image ?? null,
      kills: num(v.kills),
      kpm: v.killsPerMinute ?? null,
      accuracy: null,
      headshots: null,
      seconds: v.timeIn ?? null,
      extra: v.destroyed ?? null,
    })),
    classes: (g.classes?.length ? g.classes : Object.entries(BF4_KITS).filter(([, kit]) => o?.kitScores?.[kit] != null).map(([className, kit]) => ({
      className, score: o.kitScores[kit], secondsPlayed: o.kitTimes?.[kit] ?? null,
    }))).map((c: any) => ({
      name: c.className,
      image: c.image ?? null,
      score: num(c.score),
      kills: o?.kitKills?.[classKit(c.className)] ?? null,
      seconds: c.secondsPlayed == null ? null : num(c.secondsPlayed),
      serviceStars: o?.serviceStars?.[classKit(c.className)] ?? null,
      starProgress: o?.serviceStarsProgress?.[classKit(c.className)] ?? null,
    })),
    modes: (g.gamemodes ?? []).map((m: any) => ({ name: m.gamemodeName, score: m.score ?? null, wins: null, losses: null })),
    source: [ov ? "Battlelog" : null, gt && !hasProviderError(gt.errors) ? "gametools.network" : null].filter(Boolean) as string[],
    availability: { kills: knownCount(o?.kills ?? g.kills), deaths: knownCount(o?.deaths ?? g.deaths) },
  };
  return p;
}

const BF4_KITS: Record<string, number> = { Assault: 1, Engineer: 2, Support: 32, Recon: 8, Commander: 2048 };
const classKit = (c: string) => BF4_KITS[c] ?? 0;

const notFoundAsNull = (error: unknown) => {
  if (isUpstreamNotFound(error)) return null;
  throw error;
};

async function bf1Profile(name: string): Promise<Profile> {
  const g = await getJson(`${GAMETOOLS}/bf1/all/?${qs({ name, platform: "pc" })}`, 120_000, undefined, { schema: schemas.gametoolsProfile }).catch(notFoundAsNull);
  if (!g || hasProviderError(g.errors)) throw new ORPCError("NOT_FOUND", { message: `No Battlefield 1 soldier called "${name}"` });
  return {
    game: "bf1",
    personaId: String(g.id),
    name: g.userName,
    tag: g.activePlatoon?.tag ?? null,
    avatar: g.avatar || null,
    rank: g.rank ?? null,
    rankName: g.rankName ?? null,
    rankImg: g.rankImg ?? null,
    score: null,
    rankProgress: g.totalRankProgress ? { current: num(g.currentRankProgress), needed: num(g.totalRankProgress) } : null,
    kills: num(g.kills),
    deaths: num(g.deaths),
    kd: g.killDeath ?? null,
    kpm: g.killsPerMinute ?? null,
    spm: g.scorePerMinute ?? null,
    winPct: pct(g.winPercent),
    accuracy: pct(g.accuracy),
    headshotPct: pct(g.headshots),
    skill: g.skill ?? null,
    secondsPlayed: num(g.secondsPlayed),
    wins: g.wins ?? null,
    losses: g.loses ?? null,
    highlights: [
      { label: "Rounds", value: g.roundsPlayed },
      { label: "Infantry K/D", value: g.infantryKillDeath },
      { label: "Infantry KPM", value: g.infantryKillsPerMinute },
      { label: "Kill assists", value: g.killAssists },
      { label: "Headshots", value: g.headShots },
      { label: "Longest headshot", value: g.longestHeadShot != null ? `${g.longestHeadShot} m` : null },
      { label: "Best kill streak", value: g.highestKillStreak },
      { label: "Dogtags taken", value: g.dogtagsTaken },
      { label: "Avenger kills", value: g.avengerKills },
      { label: "Savior kills", value: g.saviorKills },
      { label: "Award score", value: g.awardScore },
      { label: "Squad score", value: g.squadScore },
      { label: "Revives", value: g.revives },
    ].filter((h) => h.value != null),
    online: null,
    weapons: (g.weapons ?? []).map((w: any) => ({
      name: w.weaponName,
      type: w.type,
      image: w.image ?? null,
      kills: num(w.kills),
      kpm: w.killsPerMinute ?? null,
      accuracy: pct(w.accuracy),
      headshots: pct(w.headshots),
      seconds: w.timeEquipped ?? null,
    })),
    vehicles: (g.vehicles ?? []).map((v: any) => ({
      name: v.vehicleName,
      type: v.type,
      image: v.image ?? null,
      kills: num(v.kills),
      kpm: v.killsPerMinute ?? null,
      accuracy: null,
      headshots: null,
      seconds: v.timeIn ?? null,
      extra: v.destroyed ?? null,
    })),
    classes: (g.classes ?? []).map((c: any) => ({
      name: c.className,
      image: c.image ?? null,
      score: num(c.score),
      kills: c.kills ?? null,
      seconds: num(c.secondsPlayed),
    })),
    modes: (g.gamemodes ?? []).map((m: any) => ({ name: m.gamemodeName, score: m.score, wins: m.wins, losses: m.losses })),
    source: ["gametools.network"],
  };
}

async function bf6Profile(name: string): Promise<Profile> {
  const g = await getJson(`${GAMETOOLS}/bf6/stats/?${qs({ name, platform: "pc" })}`, 120_000, undefined, { schema: schemas.gametoolsProfile }).catch(notFoundAsNull);
  if (!g || hasProviderError(g.errors)) throw new ORPCError("NOT_FOUND", { message: `No Battlefield 6 soldier called "${name}"` });
  const xp = g.XP?.[0]?.total ?? null;
  return {
    game: "bf6",
    personaId: String(g.id),
    name: g.userName,
    tag: null,
    avatar: g.avatar || null,
    rank: null,
    rankName: null,
    rankImg: null,
    score: g.score ?? null,
    rankProgress: null,
    kills: num(g.kills),
    deaths: num(g.deaths),
    kd: g.killDeath ?? null,
    kpm: g.killsPerMinute ?? null,
    spm: g.secondsPlayed ? Math.round((num(g.score) / g.secondsPlayed) * 60) : null,
    winPct: pct(g.winPercent),
    accuracy: pct(g.accuracy),
    headshotPct: pct(g.headshots),
    skill: null,
    secondsPlayed: num(g.secondsPlayed),
    wins: g.wins ?? null,
    losses: g.loses ?? null,
    highlights: [
      { label: "Total XP", value: xp },
      { label: "Matches", value: g.matchesPlayed },
      { label: "Human kills", value: g.humanPrecentage },
      { label: "Infantry K/D", value: g.infantryKillDeath },
      { label: "Damage / min", value: g.damagePerMinute },
      { label: "Kills / match", value: g.killsPerMatch },
      { label: "Damage", value: g.damage },
      { label: "Assists", value: g.assists },
      { label: "Revives", value: g.revives },
      { label: "Squadmate revives", value: g.squadmateRevive },
      { label: "Repairs", value: g.repairs },
      { label: "Vehicles destroyed", value: g.vehiclesDestroyed },
      { label: "Enemies spotted", value: g.enemiesSpotted },
      { label: "Distance travelled", value: g.distanceTraveled != null ? `${Math.round(g.distanceTraveled / 1000)} km` : null },
    ].filter((h) => h.value != null),
    online: null,
    weapons: (g.weapons ?? []).map((w: any) => ({
      name: w.weaponName ?? w.name,
      type: w.type,
      image: w.image ?? null,
      kills: num(w.kills),
      killsKnown: knownCount(w.kills),
      kpm: w.killsPerMinute ?? null,
      accuracy: pct(w.accuracy),
      headshots: pct(w.headshots),
      seconds: w.timeEquipped ?? null,
      extra: w.damage ?? null,
    })),
    vehicles: (g.vehicles ?? []).map((v: any) => ({
      name: v.vehicleName ?? v.name,
      type: v.type,
      image: v.image ?? null,
      kills: num(v.kills),
      kpm: v.killsPerMinute ?? null,
      accuracy: null,
      headshots: null,
      seconds: v.timeIn ?? null,
      extra: v.destroyed ?? v.vehiclesDestroyedWith ?? null,
    })),
    classes: (g.classes ?? [])
      .filter((c: any) => c.className !== "All")
      .map((c: any) => ({
        name: c.className,
        image: c.image || null,
        score: num(c.score),
        kills: c.kills ?? null,
        seconds: num(c.secondsPlayed),
      })),
    modes: (g.gameModes ?? []).map((m: any) => ({ name: m.gamemodeName, score: null, wins: m.wins, losses: m.losses })),
    source: ["gametools.network"],
    availability: { kills: knownCount(g.kills), deaths: knownCount(g.deaths) },
  };
}

export async function loadPlayerProfile(input: { game: 'bf4' | 'bf1' | 'bf6'; name?: string; personaId?: string }): Promise<Profile> {
      let p: Profile;
      if (input.game === "bf4") p = await bf4Profile(input.name, input.personaId);
      else if (!input.name) throw new ORPCError("BAD_REQUEST", { message: "Name required" });
      else if (input.game === "bf1") p = await bf1Profile(input.name);
      else p = await bf6Profile(input.name);
      p.weapons.sort((a, b) => b.kills - a.kills);
      p.vehicles.sort((a, b) => b.kills - a.kills);
      p.classes.sort((a, b) => b.score - a.score);
      await upsertSoldier({
        id: `${p.game}:pc:${p.personaId}`,
        game: p.game,
        platform: "pc",
        personaId: p.personaId,
        name: p.name,
        tag: p.tag,
        avatar: p.avatar,
        rank: p.rank,
        rankImg: p.rankImg,
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
        kd: p.kd,
        kpm: p.kpm,
        spm: p.spm,
        winPct: p.winPct,
        accuracy: p.accuracy,
        skill: p.skill,
        secondsPlayed: p.secondsPlayed,
      }).catch(() => {});
      return p;
}
export const players = {
  profile: base
    .input(z.object({ game, name: z.string().min(1).max(40).optional(), personaId: z.string().max(30).optional() }))
    .handler(async ({ input }) => loadPlayerProfile(input)),
};
