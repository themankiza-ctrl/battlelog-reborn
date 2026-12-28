import { t } from '../lib/i18n';
import { useId } from "react";
import { type RebornRank, rebornFromScore, roman, TIERS } from "../lib/ranks";
import type { Game } from "../lib/games";
import { cn } from "../lib/utils";

/** SVG insignia for Reborn ranks (141+). Chevron count follows the sub-rank, wings from Paragon, stars for Immortal prestige. */
export function RebornInsignia({ tierIndex, sub, stars = 0, size = 48, className }: { tierIndex: number; sub: number; stars?: number; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const tier = TIERS[tierIndex];
  const chevrons = Math.min(3, Math.ceil(sub / 3.34));
  const wings = tierIndex >= 5;
  const crown = tierIndex >= 8;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-label={`${tier.name} ${roman(sub)}`}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tier.color} stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      {wings && (
        <g fill={tier.color} opacity="0.85">
          <path d="M8 22 L0 18 L2 30 L8 32 Z" />
          <path d="M8 34 L1 33 L4 43 L9 42 Z" />
          <path d="M56 22 L64 18 L62 30 L56 32 Z" />
          <path d="M56 34 L63 33 L60 43 L55 42 Z" />
        </g>
      )}
      <path d="M32 4 L56 17 L56 45 L32 60 L8 45 L8 17 Z" fill={`url(#g${id})`} stroke={tier.color} strokeWidth="2.5" strokeLinejoin="miter" />
      <path d="M32 9 L51 19.5 L51 42.5 L32 55 L13 42.5 L13 19.5 Z" fill="none" stroke={tier.color} strokeOpacity="0.35" strokeWidth="1" />
      {Array.from({ length: chevrons }).map((_, i) => (
        <path key={i} d={`M19 ${22 + i * 7} L32 ${29 + i * 7} L45 ${22 + i * 7}`} fill="none" stroke={tier.color} strokeWidth="4" strokeLinecap="square" />
      ))}
      {crown && <path d="M24 16 L27 11 L32 15 L37 11 L40 16 Z" fill={tier.color} />}
      <text x="32" y="51" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" fontFamily="Barlow Condensed, sans-serif">
        {roman(sub)}
      </text>
      {stars > 0 && (
        <g>
          <circle cx="54" cy="10" r="8" fill="#000" stroke={tier.color} strokeWidth="1.5" />
          <text x="54" y="13.5" textAnchor="middle" fontSize="9" fontWeight="700" fill={tier.color} fontFamily="Barlow Condensed, sans-serif">
            {stars > 99 ? "99+" : stars}
          </text>
        </g>
      )}
    </svg>
  );
}

/** Rank display: official rank image up to the cap, Reborn insignia above it (BF4 only). */
export function RankBadge({
  game,
  rank,
  score,
  img,
  size = 40,
  className,
}: {
  game: Game;
  rank: number | null | undefined;
  score?: number | null;
  img?: string | null;
  size?: number;
  className?: string;
}) {
  const reborn = game === "bf4" ? rebornFromScore(score) : null;
  if (reborn) return <RebornInsignia tierIndex={reborn.tierIndex} sub={reborn.sub} stars={reborn.stars} size={size} className={className} />;
  const src = img ?? (game === "bf4" && rank != null ? `https://cdn.gametools.network/bf4/${rank}.png` : null);
  if (src) return <img src={src} alt={t("Rank {0}", rank ?? "")} width={size} height={size} className={cn("object-contain", className)} loading="lazy" />;
  return (
    <span
      className={cn("inline-flex items-center justify-center border border-line bg-panel2 font-display text-xs font-bold", className)}
      style={{ width: size, height: size }}
    >
      {rank ?? "—"}
    </span>
  );
}

/** Text label "141 · Vanguard I" or plain rank number. */
export function rankLabel(game: Game, rank: number | null | undefined, score?: number | null): { num: string; title: string | null; reborn: RebornRank | null } {
  const reborn = game === "bf4" ? rebornFromScore(score) : null;
  if (reborn) return { num: reborn.stars ? `240★${reborn.stars}` : String(reborn.rank), title: reborn.title, reborn };
  return { num: rank != null ? String(rank) : "—", title: null, reborn: null };
}
