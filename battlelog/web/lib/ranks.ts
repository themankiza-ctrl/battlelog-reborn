/**
 * "Reborn" ranks — an extension above the BF4 cap (rank 140 = 32,160,000 rank score).
 *
 * BF4 stops counting rank score at 140, but total score keeps going, so Reborn ranks are earned
 * from total score beyond the 140 threshold:
 *   step(n) = BASE + GROWTH · (n − 1)        score needed to go from Reborn n−1 to n
 *   ranks 141 … 240 are split into 10 named tiers of 10 ranks.
 *   Past 240, every further PRESTIGE_STEP points is one "Immortal" star (uncapped).
 */
export const BF4_CAP = 140;
export const BF4_CAP_SCORE = 32_160_000;
export const BASE = 300_000;
export const GROWTH = 15_000;
export const REBORN_RANKS = 100;
export const PRESTIGE_STEP = 2_000_000;

export const TIERS = [
  { name: "Vanguard", color: "#9fb0c2" },
  { name: "Warden", color: "#7bc043" },
  { name: "Sentinel", color: "#5ec8f2" },
  { name: "Marshal", color: "#4d7cff" },
  { name: "Warlord", color: "#b26bff" },
  { name: "Paragon", color: "#ff5ab4" },
  { name: "Titan", color: "#ef6b4a" },
  { name: "Legend", color: "#ff7a00" },
  { name: "Mythic", color: "#e8b04b" },
  { name: "Immortal", color: "#fff1b8" },
] as const;

/** Cumulative score above the cap needed to reach Reborn index n (1-based). */
export const cumulative = (n: number) => BASE * n + (GROWTH * n * (n - 1)) / 2;
export const MAX_REBORN_SCORE = BF4_CAP_SCORE + cumulative(REBORN_RANKS);

export interface RebornRank {
  rank: number; // 141…240
  index: number; // 1…100
  tier: (typeof TIERS)[number];
  tierIndex: number; // 0…9
  sub: number; // 1…10 within tier
  stars: number; // Immortal stars beyond 240
  title: string;
  floor: number; // total score at this rank
  next: number | null; // total score for next rank / star
  progress: number; // 0…1 to next
}

export function rebornFromScore(totalScore: number | null | undefined): RebornRank | null {
  if (totalScore == null || !Number.isFinite(totalScore) || totalScore < BF4_CAP_SCORE + BASE) return null;
  const over = totalScore - BF4_CAP_SCORE;
  // invert cumulative(): GROWTH/2·n² + (BASE − GROWTH/2)·n − over = 0
  const a = GROWTH / 2;
  const b = BASE - GROWTH / 2;
  let n = Math.floor((-b + Math.sqrt(b * b + 4 * a * over)) / (2 * a));
  n = Math.max(1, Math.min(REBORN_RANKS, n));
  while (n < REBORN_RANKS && cumulative(n + 1) <= over) n++;
  while (n > 1 && cumulative(n) > over) n--;
  const tierIndex = Math.floor((n - 1) / 10);
  const sub = ((n - 1) % 10) + 1;
  const tier = TIERS[tierIndex];
  let stars = 0;
  let floor = BF4_CAP_SCORE + cumulative(n);
  let next: number | null = n < REBORN_RANKS ? BF4_CAP_SCORE + cumulative(n + 1) : null;
  if (n === REBORN_RANKS) {
    stars = Math.floor((totalScore - floor) / PRESTIGE_STEP);
    floor = floor + stars * PRESTIGE_STEP;
    next = floor + PRESTIGE_STEP;
  }
  const progress = next ? Math.min(1, (totalScore - floor) / (next - floor)) : 1;
  return {
    rank: BF4_CAP + n,
    index: n,
    tier,
    tierIndex,
    sub,
    stars,
    title: stars ? `${tier.name} ★${stars}` : `${tier.name} ${roman(sub)}`,
    floor,
    next,
    progress,
  };
}

export function rebornTable() {
  return Array.from({ length: REBORN_RANKS }, (_, i) => {
    const n = i + 1;
    return {
      rank: BF4_CAP + n,
      tier: TIERS[Math.floor(i / 10)],
      sub: (i % 10) + 1,
      step: BASE + GROWTH * i,
      total: BF4_CAP_SCORE + cumulative(n),
    };
  });
}

export function roman(n: number) {
  const m: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let out = "";
  for (const [v, s] of m) { while (n >= v) { out += s; n -= v; } }
  return out;
}
