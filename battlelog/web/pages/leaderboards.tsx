import { useEffect, useRef } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, Trophy } from "lucide-react";
import { Empty, Img, Loader, PageHeader } from "../components/bits";
import { useGame } from "../components/provider";
import { RankBadge, rankLabel } from "../components/rank-badge";
import { ago, fmt, hours, pctf } from "../lib/format";
import { GAMES } from "../lib/games";
import { cn } from "../lib/utils";
import { useLeaderboard, type Metric } from "../queries/leaderboards";

const METRICS: Record<Metric, string> = { score:"Total score", rank:"Official rank", kd:"Kill / death", kpm:"Kills / minute", spm:"Score / minute", skill:"Skill", kills:"Total kills", winPct:"Win rate", accuracy:"Accuracy", secondsPlayed:"Time played", views:"Profile views", updatedAt:"Recently recorded" };
export default function Leaderboards() {
  const game = useGame();
  const [,navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const requestedMetric = params.get("metric") ?? "score";
  const metric = Object.hasOwn(METRICS,requestedMetric) ? requestedMetric as Metric : "score";
  const q = (params.get("q") ?? "").slice(0,40);
  const rawOffset = Number(params.get("offset") ?? 0);
  const offset = Number.isFinite(rawOffset) ? Math.max(0,Math.min(1_000_000,Math.floor(rawOffset/50)*50)) : 0;
  const highlight = params.get("highlight");
  const data = useLeaderboard(game,metric,q,offset);
  const selected = useRef<HTMLTableRowElement>(null);
  useEffect(()=>{if(!data.isPlaceholderData) selected.current?.scrollIntoView({block:"center",behavior:"auto"});},[data.data,highlight,data.isPlaceholderData]);
  const update = (changes: Record<string,string>) => {
    const next = new URLSearchParams(search);
    for(const [key,value] of Object.entries(changes)) { if(value) next.set(key,value); else next.delete(key); }
    navigate(`/${game}/leaderboards?${next.toString()}`,{replace:true});
  };
  const value = (r: NonNullable<typeof data.data>["rows"][number]) => metric === "updatedAt" ? ago(r.updatedAt) : metric === "secondsPlayed" ? hours(r.secondsPlayed) : ["winPct","accuracy"].includes(metric) ? pctf(r[metric] as number|null) : fmt(r[metric] as number|null,["kd","kpm"].includes(metric)?2:0);
  return <div className="space-y-4 reveal">
    <PageHeader title="Community leaderboards" sub={`${GAMES[game].name} · Players recorded by Reborn, not a complete global leaderboard.`} right={<Link className="btn" to={`/${game}/soldier`}>Find a soldier ↗</Link>} />
    <div className="panel p-4 flex flex-wrap items-end gap-4">
      <label className="space-y-1"><span className="stat-label block">Rank by</span><select aria-label="Ranking metric" className="input" value={metric} onChange={e=>update({metric:e.target.value,offset:"0",highlight:""})}>{Object.entries(METRICS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label className="min-w-0 flex-1 space-y-1"><span className="stat-label block">Find in the community</span><input className="input w-full" aria-label="Filter players" placeholder="Filter soldier names" maxLength={40} value={q} onChange={e=>update({q:e.target.value,offset:"0",highlight:""})} /></label>
      {q && <button className="btn" onClick={()=>update({q:"",offset:"0"})}>Clear filter</button>}
    </div>
    <p className="text-xs text-dim">K/D, KPM, SPM, skill, win rate and accuracy require a full profile with at least 500 kills. Equal values are ordered by name{metric === "rank" ? " after total score" : ""}.</p>
    <section className="panel" aria-label="Community leaderboard" aria-busy={data.isFetching}>
      {data.isPending ? <Loader label="Loading rankings" /> : data.isError ? <div className="p-6" role="alert">Rankings unavailable. <button className="underline" onClick={()=>void data.refetch()}>Retry</button></div> : <>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4"><span className="font-display text-sm uppercase">{METRICS[metric]} <span className="text-dim">/ {fmt(data.data.total)} {q ? "matching" : "eligible"} soldiers</span></span>{highlight && <span className="text-xs text-accent">Selected soldier highlighted</span>}{data.isFetching && <span className="text-xs text-dim">Updating…</span>}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead className="panel-head"><tr className="text-left"><th className="p-3">{q ? "Filtered order" : "Position"}</th><th className="p-3">Soldier</th><th className="p-3">Rank</th><th className="p-3 text-right">{METRICS[metric]}</th><th className="p-3 text-right">Recorded</th></tr></thead><tbody>
          {data.data.rows.map((r,i)=>{const rank=rankLabel(game,r.rank,r.score);const focused=r.personaId===highlight;return <tr ref={focused?selected:undefined} key={r.id} className={cn("bl-row",focused && "leaderboard-selected")} aria-current={focused?"true":undefined}><td className="p-3"><span className={cn("flex items-center gap-2 font-display font-bold tabnum",!q&&offset+i<3&&"text-gold")}>{!q&&offset+i<3&&<Trophy className="size-4" />}#{offset+i+1}</span></td><td className="p-3"><Link className="flex items-center gap-3 hover:underline" to={`/${game}/soldier/${encodeURIComponent(r.name)}`}><Img src={r.avatar} alt="" className="size-9 shrink-0 object-cover" /><span><strong>{r.tag ? `[${r.tag}] ` : ""}{r.name}</strong><span className="block text-[10px] uppercase text-dim">PC{focused?" · Selected soldier":""}</span></span></Link></td><td className="p-3"><div className="flex items-center gap-2"><RankBadge game={game} rank={r.rank} score={r.score} img={r.rankImg} size={36} /><span className="text-xs"><strong>{rank.num}</strong>{rank.title&&<span className="block text-[10px] text-dim">{rank.title} · Reborn</span>}</span></div></td><td className="p-3 text-right font-display text-lg font-semibold tabnum">{value(r)}</td><td className="p-3 text-right text-xs text-dim">{ago(r.updatedAt)}</td></tr>;})}
        </tbody></table></div>
        {!data.data.rows.length && <Empty>No matching soldiers. Look up a profile to add its available stats.</Empty>}
        {highlight&&!data.isPlaceholderData&&!data.data.rows.some(r=>r.personaId===highlight)&&<p className="p-4 text-xs text-dim">This position may have changed. Search the soldier name or reopen Rankings from their profile.</p>}
        <div className="flex items-center justify-between border-t border-line p-4"><button className="btn text-xs" disabled={!offset||data.isPlaceholderData} onClick={()=>update({offset:String(Math.max(0,offset-50)),highlight:""})}><ArrowLeft className="size-3" /> Previous</button><span className="text-xs text-dim">{data.data.total ? `${offset+1}–${Math.min(offset+50,data.data.total)}` : "0"} / {fmt(data.data.total)}</span><button className="btn text-xs" disabled={offset+50>=data.data.total||data.isPlaceholderData} onClick={()=>update({offset:String(offset+50),highlight:""})}>Next <ArrowRight className="size-3" /></button></div>
      </>}
    </section>
  </div>;
}
