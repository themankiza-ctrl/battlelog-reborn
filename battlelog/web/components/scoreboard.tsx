import { t } from '../lib/i18n';
import { Link } from "wouter";
import type { Scoreboard as SB } from "../../api/routes/servers";
import type { Game } from "../lib/games";
import { fmt } from "../lib/format";
import { cn } from "../lib/utils";
import { RankBadge } from "./rank-badge";
import { PlayerLookups } from "./player-lookups";

const TEAM_COLORS = ["var(--bl-blue)", "var(--bl-red)", "var(--bl-gold)", "var(--bl-good)"];

export function teamColor(i: number) {
  return TEAM_COLORS[i % TEAM_COLORS.length];
}

function fmtTime(s: number | null) {
  if (s == null) return "--:--:--";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  return [h, m, ss].map((v) => String(v).padStart(2, "0")).join(":");
}

function TeamTickets({ t, i }: { t: SB["teams"][number]; i: number }) {
  const pctv = t.tickets != null && t.ticketsMax ? Math.max(0, Math.min(1, t.tickets / t.ticketsMax)) : null;
  return (
    <div className={cn("min-w-0", i === 1 && "text-right")}>
      <div className={cn("flex items-center gap-2", i === 1 && "flex-row-reverse")}>
        <span className="font-display text-sm font-bold uppercase" style={{ color: teamColor(i) }}>
          {t.name}
        </span>
        <span className="h-2.5 flex-1 bg-white/10">
          <i className={cn("block h-full", i === 1 && "ml-auto")} style={{ width: `${(pctv ?? 1) * 100}%`, background: teamColor(i), opacity: pctv == null ? 0.25 : 1 }} />
        </span>
      </div>
      <div className="mt-1 font-display text-2xl font-bold tabnum" style={{ color: teamColor(i) }}>
        {t.tickets != null ? fmt(t.tickets) : `${t.players.length}p`}
      </div>
    </div>
  );
}

/** "US 500 ━━━ 00:12:31 ━━━ 500 RU" ticket header, as on the BF4 sidebar. */
export function TicketBar({ board }: { board: SB }) {
  const teams = board.teams.filter((t) => t.id !== "0").slice(0, 2);
  if (teams.length < 2) return null;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3 px-3 py-3">
      <TeamTickets t={teams[0]} i={0} />
      <div className="pb-1.5 text-center text-xs tabnum text-dim">{fmtTime(board.roundTime)}</div>
      <TeamTickets t={teams[1]} i={1} />
    </div>
  );
}

export function ScoreboardTables({ game, board, compact }: { game: Game; board: SB; compact?: boolean }) {
  const teams = board.teams.filter((t) => t.id !== "0" || t.players.length);
  const hasScore = teams.some((t) => t.players.some((p) => p.score != null));
  const lookups = game === "bf4";
  return (
    <div className={cn("grid gap-px", teams.length > 1 && !compact ? "lg:grid-cols-2" : "")}>
      {teams.map((team, ti) => (
        <div key={team.id} className="min-w-0">
          <div className="panel-head flex h-8 items-center justify-between px-3">
            <span style={{ color: team.id === "0" ? undefined : teamColor(ti) }}>
              {team.name} <span className="text-dim">· {team.players.length}</span>
            </span>
            {team.tickets != null && <span className="tabnum">{t("{0} tickets", fmt(team.tickets))}</span>}
          </div>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[10px] uppercase text-dim font-display">
                <th className="w-8 px-2 py-1.5">#</th>
                <th className="py-1.5">{t("Soldier")}</th>
                {hasScore && <th className="px-2 py-1.5 text-right">K</th>}
                {hasScore && <th className="px-2 py-1.5 text-right">D</th>}
                {hasScore && <th className="px-2 py-1.5 text-right">{t("Score")}</th>}
                {!hasScore && <th className="px-2 py-1.5 text-right">{t("Ping")}</th>}
                {lookups && <th scope="col" className="w-px"><span className="sr-only">{t("Player lookups")}</span></th>}
              </tr>
            </thead>
            <tbody>
              {team.players.map((p, i) => (
                <tr key={p.personaId ?? `${p.name}-${i}`} className="bl-row">
                  <td className="px-2 py-1 text-dim tabnum">{i + 1}</td>
                  <td className="w-full max-w-0 py-1">
                    <Link to={`/${game}/soldier/${encodeURIComponent(p.name)}`} aria-label={p.name} className="flex min-w-0 items-center gap-2">
                      <RankBadge game={game} rank={p.rank} size={22} />
                      <span className="truncate">
                        {p.tag && <span className="text-dim">[{p.tag}] </span>}
                        {p.name}
                      </span>
                    </Link>
                  </td>
                  {hasScore && <td className="px-2 py-1 text-right tabnum">{fmt(p.kills)}</td>}
                  {hasScore && <td className="px-2 py-1 text-right tabnum">{fmt(p.deaths)}</td>}
                  {hasScore && <td className="px-2 py-1 text-right font-display font-semibold tabnum">{fmt(p.score)}</td>}
                  {!hasScore && <td className="px-2 py-1 text-right tabnum text-dim">{p.ping ?? "—"}</td>}
                  {lookups && <td className="px-1 py-1"><PlayerLookups name={p.name} personaId={p.personaId} roster /></td>}
                </tr>
              ))}
              {!team.players.length && (
                <tr>
                  <td colSpan={2 + (hasScore ? 3 : 1) + Number(lookups)} className="px-3 py-4 text-center text-xs text-dim">
                    {t("No players")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
