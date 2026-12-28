import { t, dateLocale, tMessage } from '../lib/i18n';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, Crosshair, Search, Star, Trophy, Users, Monitor, Shield, Settings2 } from 'lucide-react';
import { useGame } from '../components/provider';
import { GAMES } from '../lib/games';
import { useGameStatus } from '../queries/status';
import { useLeaderboard } from '../queries/leaderboards';
import { useFavorites } from '../queries/favorites';
import { useProfile } from '../queries/players';
import { useCommunityState } from '../queries/community';
import { RankBadge } from '../components/rank-badge';
import { rankJourney } from '../lib/soldier';
import { BattlescreenViewer } from '../components/battlescreen-viewer';
import { BridgeQuickStart } from '../components/bridge-quick-start';
import { ProfileQuickStart } from '../components/profile-quick-start';
import { useDeviceSetting } from '../hooks/use-device-setting';
import { HOME_LAYOUT_EVENT, homeLayoutKey, isDefaultHomeLayout, normalizeHomeLayout, type HomeWidget } from '../lib/dashboard-settings';
const count=(value:number|null|undefined)=>value==null?'—':value.toLocaleString('en-US');
const openCommunity=()=>window.dispatchEvent(new Event('reborn:open-community'));
export default function Home(){
  const game=useGame(),info=GAMES[game],status=useGameStatus(game),community=useCommunityState(),favorites=useFavorites();
  const recent=useLeaderboard(game,'updatedAt','',0,5);
  const me=community.data?.me,name=me?.profiles[game]||'',profile=useProfile(game,name||null),p=profile.data;
  const journey=p?rankJourney(p):null,favs=favorites.data?.filter(f=>f.game===game).slice(0,4)||[];
  const [search,setSearch]=useState('');const [,navigate]=useLocation();
  const online=community.data?.friends.filter(f=>f.online).length||0;
  const [layout] = useDeviceSetting(homeLayoutKey(game), HOME_LAYOUT_EVENT, normalizeHomeLayout);
  const widgets: Record<HomeWidget, React.ReactNode> = {
    soldier: <section className="panel home-soldier"><header className="panel-head px-4 py-3">{t("Your soldier")}{" "}<span>{info.short}</span></header><div className="p-5">
        <div className="home-soldier-badge">{p?<RankBadge game={game} rank={p.rank} score={p.score} img={p.rankImg} size={74}/>:<Shield size={54} strokeWidth={1}/>}<div><p className="home-kicker">{p?t("PC SOLDIER"):t("SOLDIER PROFILE")}</p><h2>{p?.name||name||t("Make it yours.")}</h2><p className="text-xs text-dim">{p?t("Rank {0} · {1}", p.rank??'—', p.rankName||info.name):name?(profile.isLoading?t("Loading soldier…"):t("Profile currently unavailable")):t("Link a soldier in Com Center")}</p></div></div>
        {p?<><div className="home-mini-stats"><div><strong>{p.kd?.toFixed(2)??'—'}</strong><span>{t("K/D RATIO")}</span></div><div><strong>{count(p.spm)}</strong><span>{t("SCORE / MIN")}</span></div><div><strong>{Math.floor(p.secondsPlayed/3600)}h</strong><span>{t("PLAY TIME")}</span></div></div><div className="home-xp-label"><span>{journey && tMessage(journey.target)}</span><strong>{journey?.progress!=null?Math.floor(journey.progress*100)+'%':'—'}</strong></div><div className="home-xp" role="progressbar" aria-label={t("Soldier rank progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={journey?.progress!=null?Math.floor(journey.progress*100):undefined}><span style={{width:`${(journey?.progress||0)*100}%`}}/></div><p className="text-[10px] text-dim mt-2">{journey?.remaining!=null?t("{0} score to next rank", count(journey.remaining)):t("Progress not supplied by the stats source")}</p><Link className="btn w-full mt-5" to={`/${game}/soldier/${encodeURIComponent(p.name)}`}>{t("View soldier")}{" "}<ArrowRight size={12}/></Link></>:<><p className="text-sm text-dim mt-5 leading-relaxed">{t("Your rank, stats and next promotion, together in one place. Add your public soldier name to your Reborn profile.")}</p><button className="btn w-full mt-5" onClick={openCommunity}>{me?t("Connect your soldier"):t("Sign in / create account")}<ArrowRight size={12}/></button></>}
        <form className="flex gap-2 mt-4" onSubmit={e=>{e.preventDefault();if(search.trim())navigate(`/${game}/soldier/${encodeURIComponent(search.trim())}`);}}><input className="bl-input min-w-0 w-full text-xs" aria-label={t("Find PC soldier")} placeholder={t("Find another soldier…")} value={search} onChange={e=>setSearch(e.target.value)} maxLength={64}/><button className="btn" disabled={!search.trim()} aria-label={t("Search soldier")}><Search size={14}/></button></form>
      </div></section>,
    multiplayer: <div className="home-play-column"><section className="home-multiplayer" style={{backgroundImage:`linear-gradient(90deg,rgba(5,12,18,.95),rgba(5,12,18,.45)),url(${info.cover})`}}><div className="home-hero-label">{info.name} <span>PC</span></div><div className="home-hero-copy"><p>{t("MULTIPLAYER")}</p><h2>{t("See you on")}<br/>{t("the battlefield.")}</h2><Link className="btn btn-accent" to={`/${game}/servers`}>{t("Server browser")}{" "}<ArrowRight size={16}/></Link></div><div className="home-hero-bottom"><span>{game==='bf4'?t("EA APP + STEAM"):t("PC GAME CLIENT")}</span><a href={`/${game}/second-screen`} target="_blank" rel="noopener noreferrer">{t("Second screen")}{" "}<ArrowRight size={12}/></a></div></section>
      <div className="home-population"><div><strong>{status.isLoading?'…':count(status.data?.soldiers)}</strong><span>{t("REPORTED PC PLAYERS")}</span></div><div><strong>{status.isLoading?'…':count(status.data?.servers)}</strong><span>{t("REPORTED SERVERS")}</span></div><button onClick={()=>void status.refetch()} disabled={status.isFetching}>{status.isFetching?t("Updating…"):t("Refresh")}</button></div><p className="home-data-note on-photo">{status.error?t("Live population is unavailable."):t("Population via gametools.network · coverage may be incomplete{0}", status.dataUpdatedAt?' · '+new Date(status.dataUpdatedAt).toLocaleTimeString(dateLocale):'')}</p></div>,
    shortcuts: <div className="home-tools"><Link to={`/${game}/weapons`}><Crosshair size={21}/><span><strong>{t("Weapons & loadouts")}</strong><small>{t("Damage, recoil and attachments")}</small></span><ArrowRight size={14}/></Link><Link to={`/${game}/leaderboards`}><Trophy size={21}/><span><strong>{t("Community rankings")}</strong><small>{t("Find your place among observed soldiers")}</small></span><ArrowRight size={14}/></Link><button onClick={openCommunity}><Users size={21}/><span><strong>{t("Friends & squad chat")}</strong><small>{me?t("{0} friends online on Reborn", online):t("BF4 · BF1 · BF6, together")}</small></span><ArrowRight size={14}/></button></div>,
    battlescreen: game==='bf4'?<BattlescreenViewer compact/>:<section className="panel p-5"><Monitor className="text-accent mb-3"/><h2 className="font-display text-xl uppercase">{t("BF4 Battlescreen")}</h2><p className="text-sm text-dim mt-2">{t("The second-screen tactical map is available for Battlefield 4 PC.")}</p><Link className="btn mt-4" to="/bf4/battlescreen">{t("Open BF4 Battlescreen")}{" "}<ArrowRight size={13}/></Link></section>,
    activity: <section className="panel"><header className="panel-head flex justify-between px-4 py-3"><span>{t("Recent soldier activity")}</span><span>{t("Observed profiles")}</span></header>{recent.isLoading?<p className="p-5 text-dim text-sm">{t("Loading activity…")}</p>:recent.isError?<p className="p-5 text-dim text-sm">{t("Soldier activity is unavailable.")}</p>:recent.data?.rows.length?recent.data.rows.map(row=><Link key={row.id} to={`/${game}/soldier/${encodeURIComponent(row.name)}`} className="home-activity bl-row"><RankBadge game={game} rank={row.rank} score={row.score} img={row.rankImg} size={34}/><span><strong>{row.name}</strong><small>{t("Soldier profile updated in Reborn")}</small></span><span className="home-activity-rank">RANK {row.rank??'—'}</span><ArrowRight size={13}/></Link>):<p className="p-5 text-dim text-sm">{t("Search a soldier to begin building the activity list.")}</p>}</section>,
    favorites: <section className="panel"><header className="panel-head flex justify-between items-center px-4 py-3"><span>{t("Favorite servers")}</span><Star size={13}/></header><div className="p-4">{favorites.isLoading?<p className="text-sm text-dim">{t("Loading favorites…")}</p>:favorites.isError?<p className="text-sm text-dim">{t("Favorites are unavailable.")}{" "}<button className="underline" onClick={()=>void favorites.refetch()}>{t("Retry")}</button></p>:favs.length?favs.map(f=><Link key={f.id} to={`/${game}/servers/${encodeURIComponent(f.serverId)}`} className="home-favorite"><Star size={13}/><span>{f.name}</span><ArrowRight size={12}/></Link>):<p className="text-sm text-dim">{me?t("Star a server in the browser and it will appear here."):t("Sign in through Com Center to save your favorite servers.")}</p>}<Link className="btn w-full mt-4" to={`/${game}/servers`}>{t("Browse servers")}{" "}<ArrowRight size={12}/></Link></div></section>,
    bridge: <BridgeQuickStart />,
    credits: <section className="panel p-4"><p className="home-kicker">{t("COMMUNITY BUILT")}</p><p className="text-sm mt-2">{t("Developed by")}{" "}<strong>KizaTheMan</strong></p><p className="text-xs text-dim mt-2">{t("Inspired by Better Battlelog and its community. Battlescreen connection approach by HumanBurger.")}</p></section>,
  };
  return <div className="reveal home-dashboard">
    <div className="home-heading"><div><p className="home-kicker"><span className="on-photo">{t("BATTLELOG REBORN / {0} / PC", info.short)}</span></p><h1><span className="on-photo">{t("Home")}</span></h1></div><div className="flex flex-wrap items-center justify-end gap-2"><Link className="btn" to={`/${game}/settings?tab=layout`}><Settings2 size={14}/>{" "}{t("Customize")}</Link><button className="home-account on-photo" onClick={openCommunity}><span className="home-status-dot"/><span>{me?t("WELCOME BACK, ")+me.handle:t("WELCOME TO REBORN")}</span><ArrowRight size={14}/></button></div></div>
    <ProfileQuickStart game={game} openCommunity={openCommunity} />
    {isDefaultHomeLayout(layout) ? <>
      <div className="home-top-grid">{widgets.soldier}{widgets.multiplayer}</div>
      {widgets.bridge}
      {widgets.shortcuts}
      <div className="home-lower-grid">
        <div className="space-y-5">{widgets.battlescreen}{widgets.activity}</div>
        <div className="space-y-5">{widgets.favorites}{widgets.credits}</div>
      </div>
    </> : <div className={layout.columns === 2 ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'} aria-label={t("Custom homepage")}>
      {layout.order.filter(id => !layout.hidden.includes(id)).map(id =>
        <div key={id} className={'min-w-0' + ((id === 'shortcuts' || id === 'bridge') && layout.columns === 2 ? ' sm:col-span-2' : '')}>{widgets[id]}</div>
      )}
    </div>}
  </div>;
}
