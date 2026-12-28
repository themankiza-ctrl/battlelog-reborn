import { t } from '../lib/i18n';
import type { ServerRow } from "../../api/lib/normalize";
import { BF4_EXPANSIONS } from "../../api/lib/bf4meta";
import { flagUrl, fmt } from "../lib/format";
import { cn } from "../lib/utils";

export type { ServerRow };

export function serverCount(s: ServerRow, key: "players" | "maxPlayers" | "queue") {
  return s.countsKnown?.[key] === false ? "—" : fmt(s[key]);
}

export function Flag({ cc, className }: { cc: string | null | undefined; className?: string }) {
  const src = flagUrl(cc);
  if (!src) return null;
  return (
    <img
      src={src}
      alt={cc ?? ""}
      title={cc?.toUpperCase()}
      width={16}
      height={11}
      className={cn("inline-block h-[11px] w-4 shrink-0", className)}
      onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")}
    />
  );
}

const EXPANSION_COLORS: Record<number, string> = {
  524288: "#a85e00",
  1048576: "#33684a",
  2097152: "#27548f",
  4194304: "#5f4394",
  8388608: "#7a2b2b",
};

function ExpansionBadge({ label, name, color }: { label: string; name: string; color: string }) {
  return (
    <span role="img" aria-label={name} title={name} style={{ background: color }}
      className="inline-flex h-[15px] min-w-[18px] items-center justify-center px-[3px] font-cond text-[11px] font-bold leading-none text-white">
      {label}
    </span>
  );
}

export function ExpansionTags({ masks }: { masks: number[] }) {
  if (!masks.length) return null;
  const known = masks.filter((mask) => mask in EXPANSION_COLORS);
  return (
    <span className="flex shrink-0 gap-[3px]">
      {known.map((mask) => (
        <ExpansionBadge key={mask} label={BF4_EXPANSIONS[mask]!.short} name={BF4_EXPANSIONS[mask]!.name} color={EXPANSION_COLORS[mask]!} />
      ))}
      {known.length < masks.length && <ExpansionBadge label="+" name="Other expansion content" color="#4b5563" />}
    </span>
  );
}

export function serverType(s: ServerRow): { label: string; icon: string } {
  if (s.isPlaceholder) return { label: t("Details unavailable"), icon: "" };
  if (s.game === "bf6" && s.typeKnown === false) return { label: t("Portal server"), icon: "" };
  if (s.official) return { label: t("Official"), icon: "/bl/icon-rank-official.png" };
  if (s.password) return { label: t("Private"), icon: "/bl/icon-rank-private.png" };
  if (s.ranked) return { label: t("Ranked"), icon: "/bl/icon-rank-ranked.png" };
  return { label: t("Unranked"), icon: "/bl/icon-rank-unranked.png" };
}

export function TypeIcon({ s }: { s: ServerRow }) {
  const t = serverType(s);
  if (!t.icon) return <span className="text-[10px] text-dim" title={t.label}>{s.isPlaceholder ? "—" : "P"}</span>;
  return <img src={t.icon} alt={t.label} title={t.label} width={11} height={16} className="inv" />;
}

export function subline(s: ServerRow) {
  return [s.mode, s.map, s.preset, s.tickRate ? `${s.tickRate} Hz` : null].filter(Boolean).join(" • ");
}

export function battlelogUrl(s: ServerRow) {
  if (s.game === "bf4" && s.source === "battlelog") return `https://battlelog.battlefield.com/bf4/servers/show/pc/${s.id}/`;
  if (s.game === "bf1") return `https://gametools.network/servers/bf1/gameid/${s.id}/pc`;
  if (s.game === "bf6") return `https://gametools.network/servers/bf6/serverid/${s.id}/pc`;
  return `https://gametools.network/servers/bf4/gameid/${s.id}/pc`;
}
