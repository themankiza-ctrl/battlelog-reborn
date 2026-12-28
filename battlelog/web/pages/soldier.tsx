import { t, tMessage } from '../lib/i18n';
import { ArrowUpRight, Check, Copy, RefreshCw, Search, Shield, Target, Trophy, Wifi } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, Redirect, useLocation, useParams, useSearch } from "wouter";
import type { Profile, StatItem } from "../../api/routes/players";
import { Empty, ErrorBox, Img, Loader, PageHeader, Panel, SourceNote, Stat } from "../components/bits";
import { AssignmentPlanner } from "../components/assignment-planner";
import { useCommunityState } from "../queries/community";
import { PlayerLookups } from "../components/player-lookups";
import { useGame, useInk } from "../components/provider";
import { RankBadge } from "../components/rank-badge";
import { SoldierWeaponGoals } from "../components/soldier-weapon-goals";
import { ago, compact, duration, fmt, hours, pctf } from "../lib/format";
import { GAMES, type Game } from "../lib/games";
import { BF4_CAP, TIERS } from "../lib/ranks";
import { nextMilestone, rankJourney } from "../lib/soldier";
import { cn } from "../lib/utils";
import { useLeaderboard, useSoldierStanding } from "../queries/leaderboards";
import { useProfile } from "../queries/players";
import { downloadSoldierCard, SoldierHistory } from "../components/soldier-history";

const EXAMPLES: Record<Game, string[]> = {
  bf4: ["swishaking", "Ninja", "Sym"],
  bf1: ["yMasqueRade", "Shuuin"],
  bf6: ["AChonkyCat"],
};

export default function Soldier() {
  const game = useGame();
  const { name } = useParams<{ name?: string }>();
  const search = useSearch();
  if (name) return <ProfileView key={`${game}:${name}`} game={game} name={decodeURIComponent(name)} />;
  if (new URLSearchParams(search).get("view") === "mine") return <SavedSoldier game={game} />;
  return <SoldierSearch game={game} />;
}

function SavedSoldier({ game }: { game: Game }) {
  const community = useCommunityState();
  if (community.isPending) return <Loader label={t("Finding your soldier")} />;
  const name = community.data?.me?.profiles[game];
  return <Redirect to={`/${game}/soldier${name ? `/${encodeURIComponent(name)}` : ""}`} replace />;
}

function SoldierSearch({ game }: { game: Game }) {
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  const recent = useLeaderboard(game, "updatedAt", "", 0, 24);
  const leaders = useLeaderboard(game, "score", "", 0, 3);
  return (
    <div className="reveal">
      <div className="panel soldier-hero p-6 mb-5"><div className="mb-3 flex items-center gap-2 text-xs text-accent uppercase tracking-widest"><Shield className="size-4" />{" "}{t("Your battlefield identity")}</div><PageHeader title={t("Soldier dossier")} sub={t("Explore {0} career stats, rank progression and community standings. Look up a PC soldier by exact name.", GAMES[game].name)} right={<Link className="btn" to={`/${game}/leaderboards`}><Trophy className="size-4" />{" "}{t("Leaderboards")}</Link>} /><div className="flex flex-wrap gap-2 text-xs text-dim"><span className="chip">{t("Rank & milestones")}</span><span className="chip">{t("Weapon & vehicle records")}</span><span className="chip">{t("Community standings")}</span></div></div>
      <form
        className="panel flex h-12 items-stretch"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) navigate(`/${game}/soldier/${encodeURIComponent(q.trim())}`);
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-2 px-3">
          <Search className="size-4 text-dim" />
          <input aria-label={t("Soldier name")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Soldier name (case-insensitive, exact)")} className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
        </label>
        <button type="submit" className="btn btn-accent rounded-none px-6">
          {t("Search")}
        </button>
      </form>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-dim">
        <span className="on-photo">{t("Try:")}</span>
        {EXAMPLES[game].map((n) => (
          <Link key={n} to={`/${game}/soldier/${n}`} className="chip">
            {n}
          </Link>
        ))}
        <span className="on-photo">{t("Battlelog has no public player search, so partial names won’t match.")}</span>
      </div>

      {leaders.data?.rows.length ? <section className="mt-6"><div className="on-photo mb-3 flex w-fit items-center gap-2 font-display text-lg uppercase"><Trophy className="size-4 text-accent" />{" "}{t("Community score leaders")}</div><div className="grid gap-3 md:grid-cols-3">{leaders.data.rows.map((r,i)=><Link key={r.id} to={`/${game}/soldier/${encodeURIComponent(r.name)}`} className="panel standing-card flex items-center gap-3 p-4"><span className="font-display text-2xl text-gold">#{i+1}</span><RankBadge game={game} rank={r.rank} score={r.score} img={r.rankImg} size={42} /><span className="min-w-0"><strong className="block truncate font-display">{r.name}</strong><span className="text-xs text-dim">{t("{0} score", compact(r.score))}</span></span></Link>)}</div><p className="mt-2 text-[11px] text-dim"><span className="on-photo">{t("Recorded Reborn profiles only; not global rankings.")}</span></p></section> : null}

      <Panel title={t("Recently recorded soldiers")} className="mt-6">
        {recent.isLoading ? (
          <Loader />
        ) : recent.isError ? (
          <Empty>{t("Recent soldiers are unavailable.")}{" "}<button className="underline" onClick={() => void recent.refetch()}>{t("Retry")}</button></Empty>
        ) : !recent.data?.rows.length ? (
          <Empty>{t("Nobody has been looked up yet for {0}.", GAMES[game].short)}</Empty>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3">
            {recent.data.rows.map((r) => (
              <Link key={r.id} to={`/${game}/soldier/${encodeURIComponent(r.name)}`} className="bl-row flex items-center gap-3 px-3 py-2">
                <RankBadge game={game} rank={r.rank} score={r.score} img={r.rankImg} size={30} />
                <span className="min-w-0 flex-1 truncate">
                  {r.tag && <span className="text-dim">[{r.tag}] </span>}
                  {r.name}
                </span>
                <span className="text-[11px] text-dim">{ago(r.updatedAt)}</span>
              </Link>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function ProfileView({ game, name }: { game: Game; name: string }) {
  const q = useProfile(game, name);
  if (q.isLoading) return <Loader label={t("Loading {0}", name)} />;
  if (!q.data)
    return (
      <div className="space-y-3">
        <ErrorBox error={q.error ?? t("Not found")} />
        <Link to={`/${game}/soldier`} className="btn">
          {t("Back to search")}
        </Link>
      </div>
    );
  return <><div role="status">{q.isRefetchError && <p className="panel p-3 text-sm text-dim">{t("Refresh failed. Showing the last loaded profile.")}</p>}</div><ProfileBody p={q.data} revision={q.dataUpdatedAt} refreshing={q.isFetching} refresh={() => void q.refetch()} /></>;
}

function RankBlock({ p }: { p: Profile }) {
  const journey = rankJourney(p);
  const { reborn, progress, remaining, target, estimatedHours } = journey;
  const targetLabel = tMessage(target);
  const color = reborn?.tier.color ?? "var(--bl-accent)";
  const ink = useInk();
  return (
    <section id="rank-progress" className="soldier-rank p-5" aria-label={t("Rank and progression")} style={{ borderColor: color }}>
      <div className="flex items-center justify-between gap-3">
        <div className="stat-label">{reborn ? t("Reborn progression") : t("Soldier rank")}</div>
        {p.game === "bf4" && <Link to={`/${p.game}/ranks?score=${p.score ?? 0}`} className="text-xs text-dim hover:text-ink">{t("Rank guide ↗")}</Link>}
      </div>
      <div className="my-4 flex items-center gap-5">
        <RankBadge game={p.game} rank={p.rank} score={p.score} img={p.rankImg} size={96} />
        <div>
          <div className="font-display text-5xl font-bold leading-none tabnum" style={{ color: ink(color) }}>{reborn?.rank ?? p.rank ?? "—"}{reborn?.stars ? <span className="ml-2 text-xl">★{reborn.stars}</span> : null}</div>
          <div className="mt-2 font-display text-lg font-semibold">{reborn?.title ?? p.rankName ?? (p.rank === BF4_CAP && p.game === "bf4" ? t("Official rank cap reached") : t("Career progression"))}</div>
          {reborn && <div className="mt-1 text-xs text-dim">{t("Official BF4 rank: {0} · Reborn rank is portal-only", p.rank ?? "—")}</div>}
        </div>
      </div>
      {progress != null ? <>
        <div className="mb-2 flex justify-between gap-3 text-xs"><span>{t("Next: {0}", targetLabel)}</span><strong className="tabnum">{Math.floor(progress * 100)}%</strong></div>
        <div className="bar h-2" role="progressbar" aria-label={t("Progress to {0}", targetLabel)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress * 100)}><i style={{ width: `${progress * 100}%`, background: color }} /></div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 text-sm"><strong className="tabnum">{t("{0} score remaining", fmt(remaining))}</strong>{estimatedHours != null && <span className="text-xs text-dim">{t("~{0}h at lifetime SPM", fmt(estimatedHours, 1))}</span>}</div>
        <p className="mt-2 text-[11px] text-dim">{t("{0} / {1} score this step.", fmt(Math.min(journey.current!, journey.needed!)), fmt(journey.needed))}{" "}{estimatedHours != null ? t("Time is an estimate, not a live session forecast.") : ""}</p>
      </> : <p className="text-xs text-dim">{t("Next-rank progress is not supplied by this game's stats provider.")}</p>}
      {reborn && <div className="mt-4 grid grid-cols-5 gap-1" aria-label={t("Reborn rank tiers")}>{TIERS.map((tier, i) => <span key={tier.name} title={t("{0}: ranks {1}–{2}", tier.name, 141+i*10, 150+i*10)} className="border border-line px-1 py-1.5 text-center text-[9px]" style={{ color: i === reborn.tierIndex ? ink(tier.color) : undefined, background: i === reborn.tierIndex ? `${tier.color}18` : undefined, borderColor: i === reborn.tierIndex ? tier.color : undefined }} aria-current={i === reborn.tierIndex ? "step" : undefined}>{tier.name}</span>)}</div>}
    </section>
  );
}

const STANDING_LABELS: Record<string, string> = { score: t("Total score"), kills: t("Total kills"), kd: t("Kill / death"), spm: t("Score / minute") };
function CommunityStanding({ p, revision }: { p: Profile; revision: number }) {
  const q = useSoldierStanding(p.game, p.personaId, revision);
  return <section id="community-rankings" className="space-y-3 scroll-mt-28">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="on-photo flex w-fit items-center gap-2 font-display text-xl font-bold uppercase"><Trophy className="size-5 text-accent" />{" "}{t("Community standings")}</h2><p className="on-photo mt-1 w-fit text-xs text-dim">{t("Among {0} players recorded by Reborn. Not global Battlefield rankings.", GAMES[p.game].short)}</p></div><Link className="btn text-xs" to={`/${p.game}/leaderboards`}>{t("View leaderboards")}{" "}<ArrowUpRight className="size-3.5" /></Link></div>
    {q.isPending ? <div className="panel"><Loader label={t("Calculating community positions")} /></div> : q.isError ? <div className="panel p-4 text-sm text-dim">{t("Community positions are temporarily unavailable.")}{" "}<button className="underline" onClick={() => void q.refetch()}>{t("Retry rankings")}</button></div> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{q.data.metrics.map(m => {
        const href = `/${p.game}/leaderboards?metric=${m.metric}&offset=${m.offset}&highlight=${encodeURIComponent(p.personaId)}`;
        const content = <><div className="flex items-center justify-between"><span className="stat-label">{STANDING_LABELS[m.metric]}</span>{m.position != null && m.position <= 3 ? <Trophy className="size-4 text-gold" /> : <ArrowUpRight className="size-4 text-dim" />}</div><div className="mt-3 flex items-baseline gap-2"><strong className="font-display text-4xl tabnum text-accent">{m.position != null ? `#${fmt(m.position)}` : "—"}</strong>{m.total != null && <span className="text-xs text-dim">{t("of {0} eligible", fmt(m.total))}</span>}</div><p className="mt-2 text-xs text-dim">{m.position != null ? t("{0} · View highlighted position", m.metric === "kd" ? fmt(m.value, 2) : fmt(m.value)) : m.reason === "minimum-kills" ? t("{0} more kills to qualify", fmt(Math.max(0,500-p.kills))) : t("Not enough recorded data")}</p></>;
        return m.position != null ? <Link key={m.metric} to={href} className="panel standing-card block p-4">{content}</Link> : <div key={m.metric} className="panel p-4">{content}</div>;
      })}</div>
      <p className="on-photo w-fit text-[11px] text-dim">{t("K/D and SPM require at least 500 kills. Equal values are ordered by soldier name. {0}", q.data.updatedAt ? t("Profile recorded {0}.", ago(q.data.updatedAt)) : "")}</p>
    </>}
  </section>;
}

function CareerHighlights({ p }: { p: Profile }) {
  const topWeapon = p.weapons[0], topVehicle = p.vehicles[0], topClass = p.classes[0];
  const goals = [
    { label: t("Career kills"), value: p.kills, target: nextMilestone(p.kills, [1000,5000,10000,25000,50000,100000,250000,500000,1000000]), suffix: t("kills") },
    { label: t("Time served"), value: p.secondsPlayed / 3600, target: nextMilestone(p.secondsPlayed / 3600, [10,50,100,250,500,1000,2500,5000,10000]), suffix: t("hours") },
  ];
  return <Panel title={t("Career highlights")} bodyClass="p-4 space-y-5">
    {[{label:t("Most-used weapon by kills"), item:topWeapon}, {label:t("Top vehicle by kills"), item:topVehicle}].filter(x=>x.item).map(({label,item})=><div key={label}><div className="stat-label">{label}</div><div className="mt-2 flex items-center gap-3"><Img src={item!.image} alt="" className="h-10 w-20 object-contain [filter:var(--icon-filter,none)]" /><div><strong className="font-display">{item!.name}</strong><p className="text-xs text-dim">{t("{0} kills · {1} KPM", fmt(item!.kills), fmt(item!.kpm,2))}</p></div></div></div>)}
    {topClass && <div><div className="stat-label">{t("Highest-scoring class")}</div><div className="mt-1 font-display text-xl font-bold">{topClass.name}</div><p className="text-xs text-dim">{t("{0} class score", fmt(topClass.score))}</p></div>}
    <div className="space-y-4 border-t border-line pt-4"><p className="stat-label">{t("Next career milestones")}</p>{goals.map(g=><div key={g.label}><div className="flex justify-between gap-2 text-xs"><span>{g.label}</span><strong className="tabnum">{fmt(g.target)} {g.suffix}</strong></div><div className="bar mt-2"><i style={{width:`${Math.min(100,g.value/g.target*100)}%`}} /></div><p className="mt-1 text-[11px] text-dim">{t("{0} {1} to go · Reborn milestone", fmt(Math.max(0,g.target-g.value),g.suffix===t("hours")?1:0), g.suffix)}</p></div>)}</div>
  </Panel>;
}

function CombatSummary({ p }: { p: Profile }) {
  const rounds = p.highlights.find(h=>h.label === "Rounds" || h.label === "Matches")?.value;
  const roundCount = typeof rounds === "number" && rounds > 0 ? rounds : null;
  const decided = p.wins != null && p.losses != null ? p.wins+p.losses : 0;
  return <Panel title={t("Combat overview")} bodyClass="p-4">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Stat label={t("Kill differential")} value={`${p.kills-p.deaths>0?"+":""}${fmt(p.kills-p.deaths)}`} sub={t("Lifetime kills minus deaths")} /><Stat label={t("Kills / hour")} value={p.secondsPlayed>0?fmt(p.kills/(p.secondsPlayed/3600),1):"—"} sub={t("Calculated from total playtime")} /><Stat label={t("Rounds recorded")} value={fmt(roundCount)} sub={t("Provider's career total")} /></div>
    {decided>0 && <div className="mt-3 border-t border-line pt-4"><div className="flex flex-wrap justify-between gap-2 text-sm"><span><strong className="text-accent">{t("{0} wins", fmt(p.wins))}</strong>{" "}{t("· {0} losses", fmt(p.losses))}</span><span className="text-xs text-dim">{t("{0} decided rounds", fmt(decided))}</span></div><div className="mt-3 flex h-2 overflow-hidden bg-panel2" role="img" aria-label={t("{0} wins and {1} losses", fmt(p.wins), fmt(p.losses))}><span className="bg-accent" style={{width:`${(p.wins!/decided)*100}%`}} /><span className="bg-dim/40 flex-1" /></div></div>}
  </Panel>;
}

function ProfileBody({ p, revision, refresh, refreshing }: { p: Profile; revision: number; refresh: () => void; refreshing: boolean }) {
  const [copyState, setCopyState] = useState("");
  const copyProfile = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopyState(t("Link copied")); }
    catch { setCopyState(t("Copy this page's address from your browser.")); }
  };
  const maxClass = Math.max(1, ...p.classes.map((c) => c.score));
  const isBf4 = p.game === "bf4";
  const downloadImage = () => {
    try { downloadSoldierCard(p); setCopyState(t("Profile image downloaded.")); }
    catch { setCopyState(t("Profile image could not be generated.")); }
  };
  const moreActions = <>
    <button type="button" className="btn text-xs" onClick={downloadImage}>{t("Download profile image")}</button>
    <Link to={`/${p.game}/soldier-compare?a=${encodeURIComponent(p.name)}`} className="btn text-xs">{t("Compare soldiers")}</Link>
    {p.game !== "bf1" && <Link to={`/${p.game}/analyst?name=${encodeURIComponent(p.name)}`} className="btn text-xs">{t("Combat Analyst")}</Link>}
    <Link to={`/${p.game}/soldier`} className="btn text-xs"><Search className="size-3.5" />{" "}{t("Find soldier")}</Link>
  </>;
  return (
    <div className="reveal space-y-4">
      <div id="overview" className="panel soldier-hero relative grid scroll-mt-28 gap-5 p-5 has-[details[open]]:z-20 xl:grid-cols-[minmax(0,1fr)_430px]">
        <div className="min-w-0 self-center">
        <div className="mb-5 flex items-center gap-2 text-xs uppercase tracking-widest text-accent"><Shield className="size-4" />{" "}{t("Soldier dossier")}</div>
        <div className="flex min-w-0 items-center gap-4">
          <Img src={p.avatar} alt="" className="size-20 shrink-0 border border-line object-cover" />
          <div className="min-w-0">
            <div className="stat-label">{GAMES[p.game].name} · PC</div>
            <h1 className="truncate font-display text-3xl font-bold leading-tight sm:text-4xl">
              {p.tag && <span className="text-dim">[{p.tag}] </span>}
              {p.name}
            </h1>
            {p.online ? (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-[#7bc043]">
                <Wifi className="size-3.5" />
                {t("Playing {0} on {1} —", p.online.mode, p.online.map)}{" "}{p.online.serverGuid ? (
                  <Link to={`/${p.game}/servers/${p.online.serverGuid}`} className="underline">
                    {p.online.serverName}
                  </Link>
                ) : (
                  p.online.serverName
                )}
              </div>
            ) : (
              <div className="mt-1 text-xs text-dim">{t("Persona {0}", p.personaId)}</div>
            )}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" onClick={refresh} disabled={refreshing} className="btn text-xs"><RefreshCw className={cn("size-3.5",refreshing && "animate-spin")} /> {refreshing ? t("Refreshing…") : t("Refresh stats")}</button>
          <button type="button" onClick={() => void copyProfile()} className="btn text-xs">{copyState === t("Link copied") ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{" "}{t("Share profile")}</button>
          {isBf4 ? <details className="w-full">
            <summary className="cursor-pointer text-xs text-dim hover:text-ink">{t("More profile actions")}</summary>
            <div className="mt-2 flex flex-wrap gap-2">{moreActions}</div>
          </details> : moreActions}
        </div>
        {isBf4 && <div className="mt-4"><PlayerLookups name={p.name} personaId={p.personaId} /></div>}
        <p role="status" aria-live="polite" className="mt-2 min-h-4 text-xs text-dim">{copyState}</p>
        <div className="mt-3 text-xs text-dim">{t("Sources: {0} · PC profile", p.source.join(" + "))}</div>
        </div>
        <RankBlock p={p} />
      </div>

      <nav aria-label={t("Soldier sections")} className="flex flex-wrap gap-2">{[["overview",t("Overview")],["community-rankings",t("Rankings")],["arsenal",t("Weapons & vehicles")],["service-record",t("Service record")], ...(isBf4 ? [["progress",t("Progress")]] : [])].map(([id,label])=><a key={id} href={`#${id}`} className="section-tab">{label}</a>)}</nav>

      {isBf4 && <div id="progress" className="grid scroll-mt-28 gap-4 xl:grid-cols-2">
        <AssignmentPlanner key={p.personaId} personaId={p.personaId} rank={p.rank} />
        <SoldierWeaponGoals key={`weapons-${p.personaId}`} profile={p} updatedAt={revision} />
      </div>}

      <CommunityStanding p={p} revision={revision} />
      <SoldierHistory profile={p} revision={revision} />

      <div className="panel grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-6 [&>*]:border-b [&>*]:border-r [&>*]:border-line">
        <Stat label={t("Score")} value={compact(p.score)} sub={p.score != null ? fmt(p.score) : undefined} />
        <Stat label={t("Skill")} value={fmt(p.skill)} />
        <Stat label="K/D" value={fmt(p.kd, 2)} sub={`${fmt(p.kills)} / ${fmt(p.deaths)}`} />
        <Stat label="KPM" value={fmt(p.kpm, 2)} />
        <Stat label="SPM" value={fmt(p.spm)} />
        <Stat label={t("Win %")} value={pctf(p.winPct)} sub={p.wins != null ? t("{0} W · {1} L", fmt(p.wins), fmt(p.losses)) : undefined} />
        <Stat label={t("Accuracy")} value={pctf(p.accuracy)} />
        <Stat label={t("Headshots")} value={pctf(p.headshotPct)} />
        <Stat label={t("Time played")} value={hours(p.secondsPlayed)} sub={duration(p.secondsPlayed)} />
        <Stat label={t("Kills")} value={compact(p.kills)} />
        <Stat label={t("Deaths")} value={compact(p.deaths)} />
        <Stat label={t("Weapons recorded")} value={p.weapons.length ? fmt(p.weapons.filter((w) => w.kills > 0).length) : "—"} sub={!p.weapons.length ? t("Breakdown not supplied") : t("With recorded kills")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div id="arsenal" className="min-w-0 space-y-4 scroll-mt-28">
          <CombatSummary p={p} />
          <ItemTable
            title={p.weapons.length ? t("Weapons · {0}", p.weapons.length) : t("Weapons")}
            items={p.weapons}
            kind="weapon"
            game={p.game}
          />
          <ItemTable
            title={p.vehicles.length ? t("Vehicles · {0}", p.vehicles.length) : t("Vehicles")}
            items={p.vehicles}
            kind="vehicle"
            game={p.game}
          />
        </div>
        <aside id="service-record" className="space-y-4 scroll-mt-28">
          <CareerHighlights p={p} />
          {p.classes.length > 0 && (
            <Panel title={t("Classes")} bodyClass="p-3 space-y-3">
              {p.classes.map((c) => (
                <div key={c.name} className="flex items-center gap-3">
                  <Img src={c.image} alt="" className="size-8 shrink-0 object-contain [filter:var(--icon-filter,none)]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-[13px]">
                      <span className="font-display font-semibold uppercase">{c.name}</span>
                      <span className="tabnum text-dim">{compact(c.score)}</span>
                    </div>
                    <div className="bar mt-1">
                      <i style={{ width: `${(c.score / maxClass) * 100}%` }} />
                    </div>
                    <div className="mt-0.5 text-[11px] text-dim">
                      {c.kills != null ? t("{0} kills · ", fmt(c.kills)) : ""}
                      {c.seconds != null ? hours(c.seconds) : t("Time not supplied")}
                      {c.serviceStars != null ? t(" · ★ {0} service stars", fmt(c.serviceStars)) : ""}
                    </div>
                    {c.starProgress != null && <div className="mt-1 text-[11px] text-accent">{t("{0} toward next service star", pctf(c.starProgress))}</div>}
                  </div>
                </div>
              ))}
            </Panel>
          )}
          {p.highlights.length > 0 && (
            <Panel title={t("Service record")} bodyClass="px-3 py-2 text-[13px]">
              {p.highlights.map((h) => (
                <div key={h.label} className="flex justify-between gap-3 border-b border-line py-1 last:border-0">
                  <span className="text-dim">{t(h.label)}</span>
                  <span className="font-display font-semibold tabnum">{typeof h.value === "number" ? fmt(h.value, Number.isInteger(h.value) ? 0 : 2) : h.value}</span>
                </div>
              ))}
            </Panel>
          )}
          {p.modes.length > 0 && (
            <Panel title={t("Game modes")} bodyClass="px-3 py-2 text-[13px]">
              {p.modes.map((m) => (
                <div key={m.name} className="flex justify-between gap-3 border-b border-line py-1 last:border-0">
                  <span className="truncate">{m.name}</span>
                  <span className="shrink-0 tabnum text-dim">
                    {m.score != null ? compact(m.score) : ""}
                    {m.wins != null ? ` ${fmt(m.wins)}W/${fmt(m.losses)}L` : ""}
                  </span>
                </div>
              ))}
            </Panel>
          )}
        </aside>
      </div>
      <SourceNote>{t("Data: {0}. Missing breakdowns are not zero stats. {1}", p.source.join(" + "), p.game === "bf4" ? t("Ranks above 140 are fan-made Reborn ranks computed from total score; your in-game rank is unchanged.") : t("Rank and progression are shown only when supplied by the provider."))}</SourceNote>
    </div>
  );
}

function ItemTable({
  title,
  items,
  kind,
  game,
}: {
  title: string;
  items: StatItem[];
  kind: "weapon" | "vehicle";
  game: Game;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("kills");
  const [showAll, setShowAll] = useState(false);
  const filtered = useMemo(() => items.filter(item => `${item.name} ${item.type}`.toLowerCase().includes(query.toLowerCase())).toSorted((a,b) => sort === "name" ? a.name.localeCompare(b.name) : ((b[sort as "kills" | "kpm" | "seconds"] ?? -1) - (a[sort as "kills" | "kpm" | "seconds"] ?? -1))), [items,query,sort]);
  const visible = showAll ? filtered : filtered.slice(0,12);
  const maxK = Math.max(1, ...items.map((i) => i.kills));
  return (
    <Panel title={title} right={<span>{items.length ? t("Recorded lifetime stats") : t("Breakdown unavailable")}</span>}
    >
      {!items.length ? (
        <Empty><Target className="mx-auto mb-3 size-6" />{kind === "weapon" ? t("The provider hasn’t returned this soldier’s weapon breakdown.") : t("The provider hasn’t returned this soldier’s vehicle breakdown.")}<br /><span className="mt-2 block text-xs">{t("Your overall stats remain available. Try Refresh stats later.")}</span></Empty>
      ) : (
        <>
        <div className="flex flex-wrap gap-2 border-b border-line p-3"><input className="input min-w-0 flex-1 text-xs" aria-label={kind === "weapon" ? t("Search weapons") : t("Search vehicles")} placeholder={kind === "weapon" ? t("Find a weapon…") : t("Find a vehicle…")} value={query} onChange={e=>{setQuery(e.target.value);setShowAll(false);}} /><select className="input text-xs" aria-label={kind === "weapon" ? t("Sort weapons") : t("Sort vehicles")} value={sort} onChange={e=>setSort(e.target.value)}><option value="kills">{t("Most kills")}</option><option value="kpm">{t("Highest KPM")}</option><option value="seconds">{t("Most time")}</option><option value="name">{t("Name A–Z")}</option></select></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="text-left font-display text-[10px] uppercase text-dim">
                <th className="px-3 py-2">{kind === "weapon" ? t("Weapon") : t("Vehicle")}</th>
                <th className="px-2 py-2 text-right">{t("Kills")}</th>
                <th className="px-2 py-2 text-right">KPM</th>
                {kind === "weapon" ? <th className="px-2 py-2 text-right">{t("Acc.")}</th> : <th className="px-2 py-2 text-right">{t("Destroyed")}</th>}
                {kind === "weapon" && <th className="px-2 py-2 text-right">HS</th>}
                <th className="px-3 py-2 text-right">{t("Time")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((w, i) => (
                <tr key={`${w.name}-${i}`} className="bl-row">
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-3">
                      <Img src={w.image} alt="" className="h-7 w-16 shrink-0 object-contain [filter:var(--icon-filter,none)]" />
                      <div className="min-w-0">
                        {kind === "weapon" ? (
                          <Link to={`/${game}/weapons?q=${encodeURIComponent(w.name)}`} className="block truncate font-medium hover:underline">
                            {w.name}
                          </Link>
                        ) : (
                          <div className="truncate font-medium">{w.name}</div>
                        )}
                        <div className="truncate text-[11px] text-dim">{w.type}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right tabnum">
                    <div className="font-display font-semibold">{fmt(w.kills)}</div>
                    <div className="ml-auto mt-0.5 h-[3px] w-16 bg-white/10">
                      <i className="block h-full bg-accent" style={{ width: `${(w.kills / maxK) * 100}%` }} />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right tabnum">{fmt(w.kpm, 2)}</td>
                  {kind === "weapon" ? <td className="px-2 py-1.5 text-right tabnum">{pctf(w.accuracy)}</td> : <td className="px-2 py-1.5 text-right tabnum">{fmt(w.extra)}</td>}
                  {kind === "weapon" && <td className="px-2 py-1.5 text-right tabnum">{pctf(w.headshots)}</td>}
                  <td className={cn("px-3 py-1.5 text-right tabnum text-dim")}>{hours(w.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <Empty>{kind === "weapon" ? t("No weapons match “{0}”.", query) : t("No vehicles match “{0}”.", query)}</Empty>}
        {filtered.length > 12 && <button type="button" className="w-full border-t border-line p-3 text-xs text-accent" onClick={()=>setShowAll(v=>!v)}>{showAll ? t("Show top 12") : t("Show all {0}", filtered.length)}</button>}
        </>
      )}
    </Panel>
  );
}
