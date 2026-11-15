import type { Profile } from "../../api/routes/players";
import { BASE, BF4_CAP, BF4_CAP_SCORE, rebornFromScore } from "./ranks";

export function rankJourney(p: Pick<Profile, "game" | "score" | "rank" | "rankProgress" | "spm">) {
  const reborn = p.game === "bf4" ? rebornFromScore(p.score) : null;
  let current: number | null = null;
  let needed: number | null = null;
  let target = p.rank == null ? "Next rank" : `Rank ${p.rank + 1}`;
  if (reborn?.next != null && p.score != null) {
    current = p.score - reborn.floor;
    needed = reborn.next - reborn.floor;
    target = reborn.index === 100 ? `Immortal star ${reborn.stars + 1}` : `Reborn rank ${reborn.rank + 1}`;
  } else if (p.game === "bf4" && p.rank === BF4_CAP && p.score != null && Number.isFinite(p.score)) {
    current = Math.max(0, p.score - BF4_CAP_SCORE);
    needed = BASE;
    target = "Reborn rank 141 · Vanguard I";
  } else if (p.rankProgress && Number.isFinite(p.rankProgress.current) && Number.isFinite(p.rankProgress.needed) && p.rankProgress.needed > 0) {
    current = Math.max(0, p.rankProgress.current);
    needed = p.rankProgress.needed;
  }
  const remaining = current != null && needed != null ? Math.max(0, needed - current) : null;
  return {
    reborn, target, current, needed, remaining,
    progress: current != null && needed != null ? Math.max(0, Math.min(1, current / needed)) : null,
    estimatedHours: p.game === "bf4" && remaining != null && p.spm != null && p.spm > 0 && Number.isFinite(p.spm) ? remaining / p.spm / 60 : null,
  };
}

export function nextMilestone(value: number, steps: number[]) {
  return steps.find(step => step > value) ?? (Math.floor(value / steps[steps.length - 1]) + 1) * steps[steps.length - 1];
}
