import { t, tMessage, dateLocale } from '../lib/i18n';
import { JoinServer } from '../components/join-server';
import { ChevronDown, ExternalLink, RefreshCw, Search, Star } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { BF4_MAPS, BF4_MODES, BF4_PRESETS } from "../../api/lib/bf4meta";
import { Empty, ErrorBox, Img, Loader } from "../components/bits";
import { useGame } from "../components/provider";
import { ScoreboardTables, TicketBar } from "../components/scoreboard";
import { ExpansionTags, Flag, type ServerRow, TypeIcon, battlelogUrl, serverType, serverCount, subline } from "../components/server-bits";
import { BF6FeedNotice } from "../components/bf6-feed-notice";
import { clientId, fmt } from "../lib/format";
import { GAMES, type Game } from "../lib/games";
import { cn } from "../lib/utils";
import { useFavorites, useToggleFavorite } from "../queries/favorites";
import { useScoreboard, useServerDetail, useServers } from "../queries/servers";
import { bf6FeedView, BF6_SNAPSHOT_LIFETIME, resolveServerRow } from "../lib/server-feed";
import { clearRecentServers, readRecentServers, recordRecentServer } from "../lib/recent-servers";

type Sort = "name" | "mode" | "map" | "players" | "ping" | "region";

const MODE_FILTERS = ["64", "1", "2", "32", "8", "1024", "2097152", "16777216", "8388608", "134217728", "4194304", "67108864", "34359738368"].filter((m) => BF4_MODES[m]);

function sortRows(rows: ServerRow[], sort: Sort, dir: 1 | -1) {
  const k = (s: ServerRow) => (sort === "players" ? (s.countsKnown?.players === false ? -1 : s.players) : sort === "ping" ? (s.ping ?? 9999) : sort === "region" ? s.region ?? "" : sort === "mode" ? s.mode : sort === "map" ? s.map : s.name.toLowerCase());
  return [...rows].sort((a, b) => {
    const x = k(a);
    const y = k(b);
    return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
  });
}

function useDebounced<T>(v: T, ms = 450) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

export default function Servers() {
  const game = useGame();
  const [tab, setTab] = useState<"browser" | "favorites" | "recent">("browser");
  const [recent, setRecent] = useState(() => readRecentServers(game));
  const search = useSearch();
  const [qIn, setQIn] = useState(() => new URLSearchParams(search).get('q')?.slice(0, 80) ?? '');
  const q = useDebounced(qIn.trim());
  const [showFilters, setShowFilters] = useState(false);
  const [mode, setMode] = useState("");
  const [map, setMap] = useState("");
  const [preset, setPreset] = useState("");
  const [region, setRegion] = useState("");
  const [hideEmpty, setHideEmpty] = useState(false);
  const [openSlots, setOpenSlots] = useState(false);
  const [source, setSource] = useState<"battlelog" | "populated">("battlelog");
  const [sort, setSort] = useState<Sort>(game === "bf4" ? "name" : "players");
  const [dir, setDir] = useState<1 | -1>(game === "bf4" ? 1 : -1);
  const [selected, setSelected] = useState<ServerRow | null>(null);
  const detailsPane = useRef<HTMLElement>(null);
  const selectedId = selected?.id;
  const [autoRefresh, setAutoRefresh] = useState(true);

  useLayoutEffect(() => {
    const pane = detailsPane.current;
    if (!pane) return;
    pane.scrollTop = 0;
    const fit = () => pane.style.setProperty('--server-details-top', Math.ceil(pane.getBoundingClientRect().top) + 'px');
    let frame = 0;
    const scheduleFit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    const observer = new ResizeObserver(scheduleFit);
    if (pane.parentElement) observer.observe(pane.parentElement);
    window.addEventListener('scroll', scheduleFit, { passive: true });
    window.addEventListener('resize', scheduleFit, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleFit);
      window.removeEventListener('resize', scheduleFit);
      observer.disconnect();
    };
  }, [selectedId]);

  useEffect(() => {
    setSelected(null);
    setMode("");
    setMap("");
    setPreset("");
    setRegion("");
    setSort(game === "bf4" ? "name" : "players");
    setDir(game === "bf4" ? 1 : -1);
  }, [game]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const mapCode = params.get('map') ?? '';
    const modeCode = params.get('mode') ?? '';
    const linkedMode = game === 'bf4' && Object.hasOwn(BF4_MODES, modeCode) ? modeCode : '';
    setQIn(params.get('q')?.slice(0, 80) ?? '');
    setMode(linkedMode);
    if (linkedMode) {
      setSource('battlelog');
      setShowFilters(true);
    }
    if (game === 'bf4' && Object.hasOwn(BF4_MAPS, mapCode)) {
      setSource('battlelog');
      setShowFilters(true);
      setMap(mapCode);
    } else {
      setMap('');
    }
    setTab('browser');
  }, [search, game]);

  const bf4bl = game === "bf4" && source === "battlelog";
  const list = useServers(game, { q, mode: bf4bl ? mode : "", map: bf4bl ? map : "", preset: bf4bl ? preset : "", source, autoRefresh, enabled: tab === "browser" });
  const rawFeed = game === "bf6" ? list.data?.pages[0]?.feed : null;
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    setClock(Date.now());
    if (rawFeed?.fetchedAt == null) return;
    const remaining = rawFeed.fetchedAt + BF6_SNAPSHOT_LIFETIME - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => setClock(Date.now()), remaining + 1);
    return () => clearTimeout(timer);
  }, [game, rawFeed?.fetchedAt]);
  const feedView = bf6FeedView(rawFeed, !!list.error, clock);
  const all = useMemo(() => game === "bf6" && feedView.expired ? [] : list.data?.pages.flatMap((p) => p.servers) ?? [], [list.data, game, feedView.expired]);
  const usedSource = list.data?.pages[0]?.source;
  const feed = game === "bf6" ? feedView.feed : null;

  const clientModes = useMemo(() => Array.from(new Set(all.map((s) => s.mode).filter(Boolean))).sort(), [all]);
  const clientMaps = useMemo(() => Array.from(new Set(all.map(s => s.map).filter(Boolean))).sort(), [all]);
  const regions = useMemo(() => Array.from(new Set(all.map((s) => s.region).filter(Boolean) as string[])).sort(), [all]);

  const rows = useMemo(() => {
    let r = all;
    if (!bf4bl && mode) r = r.filter((s) => s.mode === mode);
    if (!bf4bl && map) r = r.filter((s) => s.map === map);
    if (region) r = r.filter((s) => s.region === region);
    if (hideEmpty) r = r.filter((s) => s.countsKnown?.players === false || s.players > 0);
    if (openSlots) r = r.filter(s => s.countsKnown?.players !== false && s.countsKnown?.maxPlayers !== false && s.maxPlayers > 0 && s.players < s.maxPlayers);
    return sortRows(r, sort, dir);
  }, [all, bf4bl, mode, map, region, hideEmpty, openSlots, sort, dir]);

  useEffect(() => {
    if (tab !== "browser") return;
    setSelected(current => rows.find(row => row.id === current?.id && row.game === game) ?? rows[0] ?? null);
  }, [rows, tab, game]);

  const toggleSort = (s: Sort) => {
    if (s === sort) setDir((d) => (d === 1 ? -1 : 1));
    else {
      setSort(s);
      setDir(s === "players" ? -1 : 1);
    }
  };

  const activeFilters = [mode, map, preset, region].filter(Boolean).length + (hideEmpty ? 1 : 0) + (openSlots ? 1 : 0);
  const resetFilters = () => { setQIn(""); setMode(""); setMap(""); setPreset(""); setRegion(""); setHideEmpty(false); setOpenSlots(false); };

  return (
    <div className="reveal">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="page-title">{t("Multiplayer")}</h1>
        <div className="flex flex-wrap gap-1" role="group" aria-label={t("Server views")}>
          <button type="button" className="section-tab" aria-pressed={tab === "browser"} onClick={() => setTab("browser")}>
            {t("Server browser")}
          </button>
          <button type="button" className="section-tab" aria-pressed={tab === "favorites"} onClick={() => setTab("favorites")}>
            {t("Favourites")}
          </button>
          <button type="button" className="section-tab" aria-pressed={tab === "recent"} onClick={() => { setRecent(readRecentServers(game)); setSelected(null); setTab("recent"); }}>{t("Recently viewed")}</button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0">
          {tab === "recent" ? <div className="panel"><div className="panel-head flex justify-between px-3 py-2"><span>{t("Recently viewed · {0}", GAMES[game].short)}</span>{recent.length > 0 && <button onClick={() => { clearRecentServers(game); setRecent([]); }}>{t("Clear")}</button>}</div>{recent.length ? recent.map(s => <Link className="bl-row flex items-center justify-between gap-3 p-3" key={s.id} to={`/${game}/servers/${encodeURIComponent(s.id)}`}><span>{s.name}</span><span className="text-xs text-dim">{new Date(s.visitedAt).toLocaleDateString(dateLocale)}</span></Link>) : <Empty>{t("Servers you view appear here on this device. Viewing does not mean you joined.")}</Empty>}</div> : tab === "favorites" ? (
            <FavoritesList game={game} onPick={(s) => setSelected(s)} selectedId={selected?.id} />
          ) : (
            <>
              {game === "bf6" && <BF6FeedNotice feed={feed} fetching={list.isFetching} automatic={autoRefresh} paused={!!list.error || !!rawFeed && rawFeed.state !== "fresh"} onAutomaticChange={setAutoRefresh} />}
              {game === "bf4" && <div className="panel mb-2 flex flex-wrap items-center justify-between gap-2 p-3 text-xs text-dim"><span>{list.dataUpdatedAt ? t("Last response received {0}", new Date(list.dataUpdatedAt).toLocaleTimeString(dateLocale)) : t("Waiting for server data")}{list.isRefetchError ? t(" · Refresh failed; previous data may be stale") : ''}</span><label><input type="checkbox" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} />{" "}{t("Auto-refresh every 60 seconds")}</label></div>}
              {/* search bar */}
              <div className="panel flex h-11 items-stretch">
                <label className="flex flex-1 items-center gap-2 px-3">
                  <Search className="size-4 shrink-0 text-dim" />
                  <span className="hidden shrink-0 font-display text-xs uppercase sm:inline">{t("Search for servers :")}</span>
                  <input aria-label={t("Search servers")} maxLength={80} value={qIn} onChange={(e) => setQIn(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t("name, tag, community…")} />
                </label>
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={cn("flex items-center gap-1 border-l border-line px-3 font-display text-xs uppercase hover:bg-hover hover:text-hoverink", showFilters && "bg-panel2")}
                >
                  {t("Filter{0}", activeFilters ? ` (${activeFilters})` : "")}
                  <ChevronDown className={cn("size-4 transition-transform", showFilters && "rotate-180")} />
                </button>
                <button type="button" onClick={() => list.refetch()} disabled={list.isFetching || feed?.errorCode === "ACCESS_DENIED"} aria-label={t("Refresh server browser")} className="flex w-11 items-center justify-center border-l border-line hover:bg-hover hover:text-hoverink disabled:opacity-40" title={feed?.errorCode === "ACCESS_DENIED" ? t("The provider denied access; contact the site operator") : t("Refresh")}>
                  <RefreshCw className={cn("size-4", list.isFetching && "animate-spin")} />
                </button>
              </div>

              {(qIn || activeFilters > 0 || game === "bf4" && source !== "battlelog") && <div className="mt-2 mb-3 flex flex-wrap gap-3 text-xs text-dim">
                {(qIn || activeFilters > 0) && <button className="underline" onClick={resetFilters}>{t("Clear search & filters")}</button>}
                {game === "bf4" && source !== "battlelog" && <button className="underline" onClick={() => { resetFilters(); setSource("battlelog"); }}>{t("Use official Battlelog")}</button>}
              </div>}

              {showFilters && (
                <div className="panel mt-px grid gap-4 p-3 text-sm md:grid-cols-2">
                  {game === "bf4" && (
                    <div className="md:col-span-2">
                      <div className="stat-label mb-1.5">{t("Source")}</div>
                      <div className="flex flex-wrap gap-1">
                        <button type="button" className={cn("chip", source === "battlelog" && "on")} onClick={() => setSource("battlelog")}>
                          {t("Battlelog live (A–Z, filterable)")}
                        </button>
                        <button type="button" className={cn("chip", source === "populated" && "on")} onClick={() => setSource("populated")}>
                          {t("Most populated (gametools)")}
                        </button>
                      </div>
                    </div>
                  )}
                  {!bf4bl && <label className="block">
                    <div className="stat-label mb-1.5">{t("Map (loaded servers)")}</div>
                    <select aria-label={t("Filter servers by map")} value={map} onChange={e => setMap(e.target.value)} className="bl-input w-full">
                      <option value="">{t("All maps")}</option>
                      {clientMaps.map(name => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>}
                  <div className="md:col-span-2">
                    <div className="stat-label mb-1.5">{t("Game mode")}</div>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className={cn("chip", !mode && "on")} onClick={() => setMode("")}>
                        {t("All")}
                      </button>
                      {(bf4bl ? MODE_FILTERS.map((m) => ({ v: m, l: BF4_MODES[m].name })) : clientModes.map((m) => ({ v: m, l: m }))).map((m) => (
                        <button key={m.v} type="button" className={cn("chip", mode === m.v && "on")} onClick={() => setMode(mode === m.v ? "" : m.v)}>
                          {m.l}
                        </button>
                      ))}
                    </div>
                  </div>
                  {bf4bl && (
                    <>
                      <label className="block">
                        <div className="stat-label mb-1.5">{t("Map")}</div>
                        <select value={map} onChange={(e) => setMap(e.target.value)} className="bl-input w-full">
                          <option value="">{t("All maps")}</option>
                          {Object.entries(BF4_MAPS)
                            .sort((a, b) => a[1].localeCompare(b[1]))
                            .map(([code, name]) => (
                              <option key={code} value={code}>
                                {name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <div>
                        <div className="stat-label mb-1.5">{t("Preset")}</div>
                        <div className="flex flex-wrap gap-1">
                          <button type="button" className={cn("chip", !preset && "on")} onClick={() => setPreset("")}>
                            {t("Any")}
                          </button>
                          {Object.entries(BF4_PRESETS).map(([id, name]) => (
                            <button key={id} type="button" className={cn("chip", preset === id && "on")} onClick={() => setPreset(preset === id ? "" : id)}>
                              {name}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                  <div>
                    <div className="stat-label mb-1.5">{t("Region (loaded servers)")}</div>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className={cn("chip", !region && "on")} onClick={() => setRegion("")}>
                        {t("All")}
                      </button>
                      {regions.map((r) => (
                        <button key={r} type="button" className={cn("chip", region === r && "on")} onClick={() => setRegion(region === r ? "" : r)}>
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center gap-2 self-end">
                    <input aria-label={t("Hide empty servers")} type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="accent-[var(--bl-accent)]" />
                    <span className="font-display text-xs uppercase">{t("Hide empty servers")}</span>
                  </label>
                  <label className="flex items-center gap-2 self-end"><input type="checkbox" checked={openSlots} onChange={e => setOpenSlots(e.target.checked)} className="accent-[var(--bl-accent)]" /><span className="font-display text-xs uppercase">{t("Open slots only")}</span></label>
                  {openSlots && <p className="text-xs text-dim md:col-span-2">{t("Servers with unknown capacity are excluded. Filters apply to loaded results.")}</p>}
                </div>
              )}

              {/* list */}
              <div className="panel mt-px">
                <div className="panel-head flex h-8 items-stretch">
                  <div className="flex flex-1 items-center gap-2 px-3">
                    <span>{t("Server")}</span>
                    <span className="ml-auto hidden items-center gap-1 sm:flex">
                      {t("Sort by :")}
                      {(["name", "mode", "map"] as Sort[]).map((s) => (
                        <button key={s} type="button" onClick={() => toggleSort(s)} className={cn("uppercase hover:text-ink", sort === s && "text-ink")}>
                          {s}
                          {sort === s ? (dir === 1 ? " ▲" : " ▼") : ""},
                        </button>
                      ))}
                    </span>
                  </div>
                  <button type="button" onClick={() => toggleSort("players")} className={cn("w-[74px] border-l border-line uppercase hover:text-ink", sort === "players" && "text-ink")}>
                    {t("Players{0}", sort === "players" ? (dir === 1 ? " ▲" : " ▼") : "")}
                  </button>
                  <span className="hidden w-9 items-center justify-center border-l border-line sm:flex">
                    <img src="/bl/icon-rank-ranked.png" alt={t("Type")} width={9} />
                  </span>
                  <button type="button" onClick={() => toggleSort(game === "bf6" ? "region" : "ping")} className={cn("hidden w-[58px] border-l border-line uppercase hover:text-ink sm:block", (sort === "ping" || sort === "region") && "text-ink")}>
                    {game === "bf6" ? t("Region") : t("Ping")}
                  </button>
                </div>

                {list.isLoading ? (
                  <Loader label={t("Contacting servers…")} />
                ) : list.error && !rows.length ? (
                  <div className="p-3"><ErrorBox error={list.error} /><div className="flex flex-wrap gap-2 mt-3"><button className="btn btn-accent" onClick={() => void list.refetch()} disabled={list.isFetching}>{t("Retry server list")}</button>{(qIn || activeFilters > 0) && <button className="btn" onClick={resetFilters}>{t("Reset filters")}</button>}{game === "bf4" && source !== "battlelog" && <button className="btn" onClick={() => { resetFilters(); setSource("battlelog"); }}>{t("Use official Battlelog")}</button>}</div></div>
                ) : !rows.length ? (
                  <Empty>{feed?.state === "unavailable" ? t("BF6 live data is unavailable. See the feed status above.") : t("No servers match these filters.")}{feed?.state !== "unavailable" && (qIn || activeFilters > 0) && <button className="btn mt-4 mx-auto" onClick={resetFilters}>{t("Show all servers")}</button>}</Empty>
                ) : (
                  <div>
                    {rows.map((s) => (
                      <ServerListRow key={`${s.id}`} s={s} active={selected?.id === s.id} onClick={() => { setSelected(s); recordRecentServer(game, s.id, s.name); }} />
                    ))}
                  </div>
                )}
                {list.hasNextPage && (
                  <button type="button" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage} className="btn w-full justify-center border-0 border-t">
                    {list.isFetchingNextPage ? t("Loading…") : t("Load 60 more servers")}
                  </button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-dim">
                {t("{0} servers shown · source: {1}", fmt(rows.length), game === "bf6" ? t("{0} (reported Portal servers, up to 250)", feed?.provider ?? t("GameTools")) : usedSource === "battlelog" ? t("battlelog.battlefield.com (live, sorted A–Z by Battlelog)") : t("api.gametools.network (top 250 by population)"))}
              </p>
              {list.error && rows.length > 0 && <p className="mt-2 text-xs text-red">{t("Refresh failed. The previous response remains visible and may be stale.")}</p>}
            </>
          )}
        </div>

        <aside ref={detailsPane} aria-label={t("Server details")} tabIndex={selected ? 0 : undefined} className="server-browser-details">{selected ? <ServerSidebar game={game} s={selected} /> : <div className="panel h-40" />}</aside>
      </div>
    </div>
  );
}

function ServerListRow({ s, active, onClick }: { s: ServerRow; active: boolean; onClick: () => void }) {
  const full = s.maxPlayers > 0 && s.players >= s.maxPlayers;
  return (
    <button type="button" onClick={onClick} className={cn("bl-row flex h-[52px] w-full items-stretch text-left", active && "is-active")}>
      <div className="flex min-w-0 flex-1 items-center gap-3 px-1.5">
        <Img src={s.thumb} alt={s.map} className="h-[34px] w-[50px] shrink-0 object-cover sm:h-[42px] sm:w-[62px]" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-medium leading-tight">{s.name || t("Unnamed server")}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-dim">
            <Flag cc={s.country} />
            <span className="truncate">{subline(s)}</span>
          </div>
        </div>
        <span className="hidden md:block">
          <ExpansionTags masks={s.expansions} />
        </span>
      </div>
      <div className="flex w-[74px] flex-col items-center justify-center border-l border-line text-[13px] tabnum">
        <span className={cn(full && "font-semibold")}>
          {serverCount(s, "players")} / {serverCount(s, "maxPlayers")}
        </span>
        {s.queue > 0 && <span className="text-[10px] text-dim">{t("+{0} queue", s.queue)}</span>}
      </div>
      <div className="hidden w-9 items-center justify-center border-l border-line sm:flex">
        <TypeIcon s={s} />
      </div>
      <div className="hidden w-[58px] items-center justify-center border-l border-line text-xs text-dim tabnum sm:flex">{s.game === "bf6" ? s.region ?? "—" : s.ping ?? "-"}</div>
    </button>
  );
}

function FavoriteButton({ game, s }: { game: Game; s: ServerRow }) {
  const favs = useFavorites();
  const toggle = useToggleFavorite();
  const on = !!favs.data?.some((f) => f.game === game && f.serverId === s.id);
  return (
    <button
      type="button"
      title={on ? t("Remove favourite") : t("Add to favourites (sign-in required)")}
      disabled={favs.isLoading || toggle.isPending}
      onClick={() => toggle.mutate({ clientId: clientId(), game, serverId: s.id, name: s.name }, { onError: e => window.alert(tMessage(e.message)) })}
      className="btn h-9 justify-center px-3"
    >
      <Star className={cn("size-4", on && "fill-current text-gold")} />
    </button>
  );
}

function ServerSidebar({ game, s }: { game: Game; s: ServerRow }) {
  const detail = useServerDetail(game, s.id);
  const board = useScoreboard(game, s.id, false);
  const d = detail.data;
  const row = resolveServerRow(s, d?.server);
  const settings = [
    { k: t("Preset"), v: d?.presetName ?? row.preset ?? "—" },
    { k: t("Type"), v: serverType(row).label },
    ...(game === "bf4" ? [{ k: t("Tick rate"), v: row.tickRate ? `${row.tickRate} Hz` : "—" }] : []),
    ...(game === "bf4" ? [{ k: "Punkbuster", v: row.punkbuster ? t("On") : t("Off") }, { k: "FairFight", v: row.fairfight ? t("On") : t("Off") }] : []),
    { k: t("Password"), v: game === "bf6" && row.passwordKnown === false ? "—" : row.password ? t("On") : t("Off") },
    { k: t("Region"), v: row.region ?? "—" },
  ];
  return (
    <div className="reveal space-y-px">
      <div className="panel relative overflow-hidden">
        <Img src={row.image ?? row.thumb} alt={row.map} className="h-[160px] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
        <div className="absolute bottom-2 left-3 right-3 text-white">
          <div className="font-display text-2xl font-semibold leading-none">
            {t("{0} / {1} players", serverCount(row, "players"), serverCount(row, "maxPlayers"))}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            <Flag cc={row.country} />
            <span>{row.map}</span>
            <span className="text-white/75">{row.mode}</span>
          </div>
        </div>
      </div>
      <div className="panel">
        <div className="border-b border-line px-3 py-2 text-[13px] font-medium leading-snug">{row.name}</div>
        {board.isLoading ? <Loader className="py-4" /> : board.data ? <TicketBar board={board.data} /> : null}
        {game === "bf6" && <div className="px-3 py-2 text-[11px] text-dim">{t("Live scoreboard is not exposed for Battlefield 6 servers.")}</div>}
      </div>
      <div className="panel px-3 py-2 text-[13px]">
        {settings.map((x) => (
          <div key={x.k} className="flex justify-between py-1">
            <span className="text-dim">{x.k}</span>
            <span className="font-display font-semibold">{x.v}</span>
          </div>
        ))}
        {detail.isLoading && <div className="py-1 text-[11px] text-dim">{t("Loading server details…")}</div>}
        {detail.error && <p className="py-1 text-[11px] text-red">{tMessage(detail.error.message)}</p>}
        {d?.rotation?.length ? (
          <div className="mt-2 border-t border-line pt-2">
            <div className="stat-label mb-1">{t("Map rotation · {0}", d.rotation.length)}</div>
            <div className="no-scrollbar flex gap-1 overflow-x-auto pb-1">
              {d.rotation.slice(0, 12).map((m, i) => (
                <div key={`${m.map}-${i}`} title={`${m.map} · ${m.mode}`} className={cn("shrink-0 border", m.current ? "border-accent" : "border-transparent")}>
                  <Img src={m.image} alt={m.map} className="h-[21px] w-[31px] object-cover" />
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <div className="flex gap-px">
        <Link to={`/${game}/servers/${encodeURIComponent(s.id)}`} className="btn flex-1 justify-center py-3 text-[13px]">
          {t("View full server page")}
        </Link>
        <FavoriteButton game={game} s={row} />
      </div>
      <JoinServer key={row.id} server={row} />
      <a href={`/${game}/second-screen?${new URLSearchParams({ server: row.id })}`} className="btn w-full justify-center"
        target="_blank" rel="noopener noreferrer">{t("Open on second screen")}{" "}<ExternalLink className="size-3.5" /></a>
      {board.data && board.data.teams.length > 0 && (
        <div className="panel max-h-[420px] overflow-y-auto lg:max-h-none lg:overflow-visible">
          <ScoreboardTables game={game} board={board.data} compact />
        </div>
      )}
      {game !== 'bf4' && <a href={battlelogUrl(row)} target="_blank" rel="noreferrer" className="on-photo ms-auto flex w-fit items-center gap-1 text-[11px] text-dim hover:text-ink">
        {t("Open on {0}", row.source === "battlelog" ? "Battlelog" : t("gametools"))}{" "}<ExternalLink className="size-3" />
      </a>}
    </div>
  );
}

function FavoritesList({ game, onPick, selectedId }: { game: Game; onPick: (s: ServerRow) => void; selectedId?: string }) {
  const favs = useFavorites();
  const toggle = useToggleFavorite();
  const [search, setSearch] = useState('');
  const mine = (favs.data ?? []).filter((f) => f.game === game);
  const matching = mine.filter(f => game !== 'bf6' || f.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="panel">
      <div className="panel-head flex h-8 items-center px-3">{t("Favourite {0} servers", GAMES[game].short)}</div>
      {game === 'bf6' && mine.length > 0 && <div className="p-3">
        <input type="search" aria-label={t("Search saved BF6 servers")} placeholder={t("Search saved server names")}
          className="bl-input w-full" value={search} onChange={event => setSearch(event.target.value)} />
      </div>}
      {favs.isLoading ? (
        <Loader />
      ) : !mine.length ? (
        <Empty>{t("No favourites yet. Sign in through Com Center, then select a server and press the star. Favourites are saved to your account.")}</Empty>
      ) : !matching.length ? (
        <Empty>{t("No saved servers match that name.")}</Empty>
      ) : (
        matching.map((f) => (
          <div
            key={f.id}
            className={cn("bl-row flex h-12 items-center gap-3 px-3", selectedId === f.serverId && "is-active")}
          >
            <Star className="size-4 shrink-0 fill-current text-gold" />
            <button type="button" className="h-full min-w-0 flex-1 truncate text-left" onClick={() => onPick(stubRow(game, f.serverId, f.name))}>{f.name}</button>
            <button
              type="button"
              className="text-[11px] uppercase text-dim hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                toggle.mutate({ clientId: clientId(), game, serverId: f.serverId, name: f.name }, { onError: e => window.alert(tMessage(e.message)) });
              }}
            >
              {t("Remove")}
            </button>
          </div>
        ))
      )}
    </div>
  );
}

function stubRow(game: Game, id: string, name: string): ServerRow {
  return {
    id,
    game,
    name,
    map: "",
    mapCode: null,
    mode: "",
    modeShort: "",
    preset: null,
    players: 0,
    maxPlayers: 0,
    queue: 0,
    spectators: 0,
    ping: null,
    tickRate: null,
    country: null,
    region: null,
    thumb: null,
    image: null,
    expansions: [],
    punkbuster: false,
    fairfight: false,
    ranked: false,
    password: false,
    official: false,
    source: game === "bf4" ? "battlelog" : "gametools",
    isPlaceholder: true,
    countsKnown: { players: false, maxPlayers: false, queue: false },
    typeKnown: false,
    passwordKnown: false,
  };
}
