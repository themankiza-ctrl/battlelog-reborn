import { t, dateLocale, tMessage } from '../lib/i18n';
import { JoinServer } from '../components/join-server';
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Link, useParams } from "wouter";
import { ErrorBox, Img, Loader, Panel } from "../components/bits";
import { useGame } from "../components/provider";
import { ScoreboardTables, TicketBar } from "../components/scoreboard";
import { PlayerLookups } from "../components/player-lookups";
import { ExpansionTags, Flag, battlelogUrl, serverType, serverCount, subline } from "../components/server-bits";
import { cn } from "../lib/utils";
import { useScoreboard, useServerDetail } from "../queries/servers";
import { useEffect } from "react";
import { recordRecentServer } from "../lib/recent-servers";

export default function ServerPage() {
  const game = useGame();
  const { id } = useParams<{ id: string }>();
  const sid = decodeURIComponent(id ?? "");
  const detail = useServerDetail(game, sid);
  const board = useScoreboard(game, sid, true);

  useEffect(() => {
    if (detail.data?.server) recordRecentServer(game, sid, detail.data.server.name);
  }, [game, sid, detail.data?.server]);

  if (detail.isLoading) return <Loader label={t("Loading server")} />;
  if (detail.error || !detail.data) return <ErrorBox error={detail.error ?? t("Server not found")} />;
  const d = detail.data;
  const s = d.server;
  const changed = d.settings.filter((x) => x.changed);

  return (
    <div className="reveal space-y-4">
      <Link to={`/${game}/servers`} className="on-photo inline-flex items-center gap-1 font-display text-xs uppercase text-dim hover:text-ink">
        <ArrowLeft className="size-3.5" />{" "}{t("Server browser")}
      </Link>
      {d.feed && <div role="status" className="panel p-3 text-xs text-dim">
        {t("BF6 Portal · {0} · {1}", d.feed.provider, d.feed.state === "stale" ? t("last successful snapshot") : t("reported snapshot"))}
        {d.feed.fetchedAt != null && t(" · received {0}", new Date(d.feed.fetchedAt).toLocaleString(dateLocale))}
        {d.feed.message && <p className="mt-1">{tMessage(d.feed.message)}</p>}
      </div>}

      <div className="panel relative overflow-hidden !bg-black">
        <Img src={s.image ?? s.thumb} alt={s.map} className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/45" />
        <div className="relative flex flex-wrap items-end gap-6 p-5 text-white">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-white/70">
              <Flag cc={s.country} />
              <span>{s.region}</span>
              <span>· {serverType(s).label}</span>
              <ExpansionTags masks={s.expansions} />
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">{s.name}</h1>
            <div className="mt-1 text-sm text-white/70">{subline(s)}</div>
            {"owner" in d && d.owner ? <div className="mt-1 text-xs text-white/70">{t("Owner: {0}", String(d.owner))}</div> : null}
          </div>
          <div className="text-right">
            <div className="font-display text-4xl font-bold tabnum">
              {serverCount(s, "players")}
              <span className="text-white/70">/{serverCount(s, "maxPlayers")}</span>
            </div>
            <div className="text-xs uppercase text-white/70 font-display">
              {t("players{0}{1}", s.queue ? t(" · {0} in queue", s.queue) : "", s.spectators ? t(" · {0} spectating", s.spectators) : "")}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <Panel
            title={t("Scoreboard")}
            className="relative has-[details[open]]:z-20"
            right={
              board.isFetching ? (
                <span className="text-[10px] text-dim">{t("updating…")}</span>
              ) : (
                <span className="text-[10px] text-dim">{game === "bf6" ? t("unavailable") : t("live · 15 s")}</span>
              )
            }
          >
            {game === "bf6" ? (
              <div className="p-4 text-sm text-dim">{t("This BF6 provider feed does not include player rosters or a live scoreboard.")}</div>
            ) : board.isLoading ? (
              <Loader label={t("Reading scoreboard")} />
            ) : board.error && !d.roster.length ? (
              <ErrorBox error={board.error} className="m-3" />
            ) : board.data && board.data.teams.length ? (
              <>
                <TicketBar board={board.data} />
                <ScoreboardTables game={game} board={board.data} />
              </>
            ) : d.roster.length ? (
              <div className="grid grid-cols-2 gap-px p-2 text-sm sm:grid-cols-3">
                {d.roster.map((p) => (
                  <div key={p.personaId} className="flex min-w-0 items-center justify-between gap-1 px-1 py-1">
                    <Link to={`/${game}/soldier/${encodeURIComponent(p.name)}`} className="truncate px-1 py-1 hover:bg-hover hover:text-hoverink">{p.name}</Link>
                    {game === "bf4" && <PlayerLookups name={p.name} personaId={p.personaId} roster />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 text-sm text-dim">{t("The server is empty or not reporting a scoreboard.")}</div>
            )}
          </Panel>

          {d.description && (
            <Panel title={t("Description")}>
              <p className="whitespace-pre-line p-4 text-sm leading-relaxed text-ink/90">{d.description}</p>
            </Panel>
          )}

          {d.rotation.length > 0 && (
            <Panel title={t("Map rotation · {0}", d.rotation.length)}>
              <div className="grid gap-px sm:grid-cols-2">
                {d.rotation.map((m, i) => (
                  <div key={`${m.map}-${i}`} className={cn("flex items-center gap-3 border-b border-line px-2 py-1.5", m.current && "bg-hover text-hoverink")}>
                    <span className="w-5 text-right text-xs text-dim tabnum">{i + 1}</span>
                    <Img src={m.image} alt={m.map} className="h-[28px] w-[42px] object-cover" />
                    <span className="flex-1 truncate text-sm">{m.map}</span>
                    <span className="text-xs text-dim">{m.mode}</span>
                    {m.current && <span className="font-display text-[10px] uppercase">{t("Now")}</span>}
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <aside className="space-y-4">
          <Panel title={t("Server info")} bodyClass="px-3 py-2 text-[13px]">
            {[
              [t("Preset"), d.presetName ?? s.preset ?? "—"],
              [t("Type"), serverType(s).label],
              [t("Tick rate"), s.tickRate ? `${s.tickRate} Hz` : "—"],
              ["Punkbuster", s.punkbuster ? t("On") : t("Off")],
              ["FairFight", s.fairfight ? t("On") : t("Off")],
              [t("Password"), game === "bf6" && s.passwordKnown === false ? "—" : s.password ? t("On") : t("Off")],
              [t("Ping"), s.ping != null ? `${s.ping} ms` : "—"],
              [t("Address"), d.ip ?? "—"],
            ]
              .filter(([k]) => game === "bf4" || ![t("Tick rate"), "Punkbuster", "FairFight"].includes(k))
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-1">
                  <span className="text-dim">{k}</span>
                  <span className="truncate font-display font-semibold">{v}</span>
                </div>
              ))}
      <JoinServer key={s.id} server={s} />
            <a href={`/${game}/second-screen?${new URLSearchParams({ server: s.id })}`} className="btn mt-2 w-full justify-center"
              target="_blank" rel="noopener noreferrer">{t("Open on second screen")}{" "}<ExternalLink className="size-3.5" /></a>
            {game !== 'bf4' && <a href={battlelogUrl(s)} target="_blank" rel="noreferrer" className="btn btn-accent mt-3 w-full justify-center">
              {t("Open on {0}", s.source === "battlelog" ? "Battlelog" : t("gametools"))}{" "}<ExternalLink className="size-3.5" />
            </a>}
          </Panel>

          {d.settings.length > 0 && (
            <Panel title={t("Settings{0}", changed.length ? t(" · {0} changed", changed.length) : "")}>
              <div className="max-h-[520px] overflow-y-auto px-3 py-2 text-[12px]">
                {d.settings.map((x, i) => (
                  <div key={`${x.code}-${x.name}-${i}`} className="flex justify-between gap-3 border-b border-line py-1 last:border-0">
                    <span className={cn("truncate", x.changed ? "text-ink" : "text-dim")}>{x.name}</span>
                    <span className={cn("shrink-0 font-display font-semibold tabnum", x.changed && "text-accent")}>{typeof x.value === "string" ? tMessage(x.value) : x.value}</span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
