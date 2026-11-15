import { CommunitySidebar } from "./community";
import { Launcher } from "./launcher";
import { ChevronDown, Palette, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { GAME_IDS, GAMES, type Game, NAV, isGame } from "../lib/games";
import { THEME_GROUPS, THEMES } from "../lib/themes";
import { cn } from "../lib/utils";
import { useSettings } from "./provider";

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open, close]);
  return ref;
}

export function GameMark({ game, className }: { game: Game; className?: string }) {
  const g = GAMES[game];
  if (g.logo) return <img src={g.logo} alt={g.name} className={cn("h-[22px] w-auto", className)} />;
  return (
    <span className={cn("font-display text-[19px] font-bold uppercase leading-none tracking-wide", className)}>
      Battlefield <span style={{ color: g.accent }}>{game === "bf1" ? "1" : "6"}</span>
    </span>
  );
}

function GameSwitcher() {
  const { game, switchGame } = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative h-full">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex h-full items-center gap-2 px-4 hover:bg-white/5" aria-haspopup="menu" aria-expanded={open}>
        <GameMark game={game} />
        <ChevronDown className={cn("size-4 text-dim transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute left-1/2 top-full z-50 w-[min(92vw,640px)] -translate-x-1/2 border border-line bg-black/95 p-2 shadow-2xl" role="menu">
          <div className="grid grid-cols-3 gap-2">
            {GAME_IDS.map((g) => (
              <button
                key={g}
                aria-label={GAMES[g].name}
                type="button"
                role="menuitem"
                onClick={() => {
                  switchGame(g);
                  setOpen(false);
                }}
                className={cn("group relative h-28 overflow-hidden border text-left", g === game ? "border-accent" : "border-line hover:border-white/40")}
              >
                <img src={GAMES[g].cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60 transition-opacity group-hover:opacity-90" />
                <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <span className="absolute bottom-2 left-2 right-2">
                  <span className="block font-display text-sm font-bold uppercase text-white">{GAMES[g].name}</span>
                  <span className="block text-[11px] text-white/60">{g === 'bf1' ? 'WORK IN PROGRESS' : `${GAMES[g].year} · servers via ${GAMES[g].serverSource}`}</span>
                </span>
                <span className="absolute left-0 top-0 h-1 w-full" style={{ background: GAMES[g].accent }} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ThemePicker() {
  const { theme, setTheme, game } = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative h-full">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex h-full items-center gap-2 px-3 text-dim hover:bg-white/5 hover:text-ink" title="Theme">
        <Palette className="size-4" />
        <span className="hidden max-w-[110px] truncate font-display text-xs uppercase lg:inline">{theme.name}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 max-h-[70vh] w-72 overflow-y-auto border border-line bg-black/95 py-1 text-white shadow-2xl">
          {THEME_GROUPS.map((g) => (
            <div key={g.id}>
              <div className="px-3 pb-1 pt-2 font-display text-[10px] uppercase tracking-wider text-white/40">{g.label}</div>
              {THEMES.filter((t) => t.group === g.id).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={cn("flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-white hover:text-black", t.id === theme.id && "bg-white/10")}
                >
                  <span className="size-3 shrink-0 border border-white/20" style={{ background: t.accent ?? GAMES[game].accent }} />
                  <span className="size-3 shrink-0 border border-white/20" style={{ background: t.bg }} />
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          ))}
          <Link to={`/${game}/themes`} onClick={() => setOpen(false)} className="mt-1 block border-t border-white/10 px-3 py-2 font-display text-xs uppercase text-white/60 hover:text-white">
            Open theme gallery →
          </Link>
        </div>
      )}
    </div>
  );
}

function SoldierSearch() {
  const { game } = useSettings();
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  return (
    <form
      className="hidden h-full items-center md:flex"
      onSubmit={(e) => {
        e.preventDefault();
        const name = q.trim();
        if (name) navigate(`/${game}/soldier/${encodeURIComponent(name)}`);
        setQ("");
      }}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-white/40" />
        <input aria-label="Soldier name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find soldier (exact name)"
          className="h-8 w-52 border border-white/10 bg-white/5 pl-8 pr-2 text-[13px] text-white outline-none placeholder:text-white/35 focus:border-accent lg:w-60"
        />
      </div>
    </form>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { game, theme, performanceMode, customBackground, backgroundDim } = useSettings();
  const [location] = useLocation();
  const video = game === "bf4" && theme.id === "default" && !performanceMode && !customBackground;
  const parts = location.split("/");
  const section = isGame(parts[1]) ? (parts[2] ?? "") : "";
  const nav = NAV.filter((n) => n.section === "" || GAMES[game].sections.includes(n.section));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  return (
    <div className={cn("battlelog-shell flex min-h-screen flex-col", performanceMode && "performance-mode")}>
      <div className="bl-backdrop" style={customBackground ? { backgroundImage: `linear-gradient(rgba(0,0,0,${backgroundDim / 100}),rgba(0,0,0,${backgroundDim / 100})),url(${customBackground})` } : undefined} />
      {video && (
        <div className="bl-video" aria-hidden>
          <video aria-label="Decorative battlefield background" src="/bl/bg-video.mp4" poster="/bl/bg-bf4-still.jpg" autoPlay muted loop playsInline />
        </div>
      )}
      <header className="sticky top-0 z-40">
        <div className="flex h-12 items-center border-b border-white/5 bg-black text-white">
          <Link aria-label="Battlelog Reborn home" to={`/${game}`} className="flex h-full items-center gap-2 px-4">
            <img src="/bl/battlelog-logo.png" alt="Battlelog" className="h-3 w-auto" />
            <span className="bg-accent px-1 py-px font-display text-[9px] font-bold uppercase leading-none text-black">Reborn</span>
          </Link>
          <div className="mx-auto h-full">
            <GameSwitcher />
          </div>
          <div className="flex h-full items-center">
            <SoldierSearch />
            <ThemePicker />
          </div>
        </div>
        <nav className="h-[46px] border-b border-line bg-panel backdrop-blur-md">
          <div className="no-scrollbar mx-auto flex h-full max-w-[1240px] overflow-x-auto px-2">
            {nav.map((n) => (
              <Link key={n.section} to={`/${game}${n.section ? `/${n.section}` : ""}`} className={cn("nav-link", section === n.section && "on")}>
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-3 py-6 sm:px-5">{game === 'bf1' && <div role="status" className="panel mb-4 p-3 text-sm text-dim"><strong className="text-accent">Battlefield 1 · Work in progress.</strong> This section is still being developed; availability and data may be incomplete.</div>}{children}</main>
      <Launcher />
      <CommunitySidebar />
      <footer className="border-t border-line bg-black/70 text-dim">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-[11px]">
          <span className="font-display uppercase">Battlelog Reborn — fan-made, not affiliated with EA or DICE.</span>
          <span>
            Servers: {GAMES[game].serverSource} · Stats: {GAMES[game].statsSource} · Weapons: {GAMES[game].weaponSource}
          </span>
        </div>
      </footer>
    </div>
  );
}
