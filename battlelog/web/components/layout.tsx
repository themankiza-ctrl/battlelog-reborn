import { t } from '../lib/i18n';
import { deferred } from "./deferred";
import { Launcher } from "./launcher";
import { CommandPalette } from "./command-palette";
import { LanguageButton } from "./language-switch";
import { ChevronDown, Palette } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { GAME_IDS, GAMES, type Game, NAV, isGame } from "../lib/games";
import { THEME_GROUPS, THEMES } from "../lib/themes";
import { cn } from "../lib/utils";
import { useSettings } from "./provider";
import { useBackgroundVideo } from "../hooks/use-background-video";
import { useMenu } from "../hooks/use-menu";

const CommunitySidebar = deferred(() => import("./community").then(module => module.CommunitySidebar)).Component;

export function GameMark({ game, className }: { game: Game; className?: string }) {
  const g = GAMES[game];
  return (
    <span className={cn("font-display text-[19px] font-bold uppercase leading-none tracking-wide", className)}>
      {t("Battlefield")}{" "}<span style={{ color: g.accent }}>{game.slice(2)}</span>
    </span>
  );
}

function GameSwitcher() {
  const { game, switchGame } = useSettings();
  const menu = useMenu();
  const { open } = menu;
  return (
    <div ref={menu.root} className="h-full" onKeyDown={menu.onKeyDown}>
      <button {...menu.triggerProps} className="flex h-full items-center gap-1.5 px-2 hover:bg-white/5 sm:gap-2 sm:px-4">
        <GameMark game={game} className="max-sm:text-base" />
        <ChevronDown className={cn("size-3.5 shrink-0 text-dim transition-transform sm:size-4", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute left-1/2 top-full z-50 w-[min(92vw,640px)] -translate-x-1/2 border border-line bg-black/95 p-2 shadow-2xl" role="menu" aria-label={t("Game")}>
          <div className="grid grid-cols-3 gap-2" role="none">
            {GAME_IDS.map((g) => (
              <button
                key={g}
                aria-label={GAMES[g].name}
                type="button"
                role="menuitemradio"
                aria-checked={g === game}
                tabIndex={-1}
                onClick={() => {
                  switchGame(g);
                  menu.close();
                }}
                className={cn("group relative h-28 overflow-hidden border text-left", g === game ? "border-accent" : "border-line hover:border-white/40 focus-visible:border-white")}
              >
                <img src={GAMES[g].cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60 transition-opacity group-hover:opacity-90" />
                <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <span className="absolute bottom-2 left-2 right-2">
                  <span className="block font-display text-sm font-bold uppercase text-white">{GAMES[g].name}</span>
                  <span className="block text-[11px] text-white/60">{g === 'bf1' ? t("WORK IN PROGRESS") : t("{0} · servers via {1}", GAMES[g].year, t(GAMES[g].serverSource))}</span>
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
  const menu = useMenu();
  const { open } = menu;
  return (
    <div ref={menu.root} className="relative h-full" onKeyDown={menu.onKeyDown}>
      <button {...menu.triggerProps} className="flex h-full items-center gap-2 px-3 text-dim hover:bg-white/5 hover:text-ink" title={t("Theme")} aria-label={`${t("Theme")}: ${theme.name}`}>
        <Palette className="size-4" />
        <span className="hidden max-w-[110px] truncate font-display text-xs uppercase lg:inline">{theme.name}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 max-h-[70vh] w-72 overflow-y-auto border border-line bg-black/95 py-1 text-white shadow-2xl" role="menu" aria-label={t("Theme")}>
          {THEME_GROUPS.map((g) => (
            <div key={g.id} role="group" aria-label={t(g.label)}>
              <div className="px-3 pb-1 pt-2 font-display text-[10px] uppercase tracking-wider text-white/60">{t(g.label)}</div>
              {THEMES.filter((t) => t.group === g.id).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={t.id === theme.id}
                  tabIndex={-1}
                  onClick={() => setTheme(t.id)}
                  className={cn("flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black", t.id === theme.id && "bg-white/10")}
                >
                  <span className="size-3 shrink-0 border border-white/20" style={{ background: t.accent ?? GAMES[game].accent }} />
                  <span className="size-3 shrink-0 border border-white/20" style={{ background: t.bg }} />
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          ))}
          <Link to={`/${game}/themes`} role="menuitem" tabIndex={-1} onClick={() => menu.close()} className="mt-1 block border-t border-white/10 px-3 py-2 font-display text-xs uppercase text-white/60 hover:text-white">
            {t("Open theme gallery →")}
          </Link>
        </div>
      )}
    </div>
  );
}

function GameNavigation({ game, section }: { game: Game; section: string }) {
  const navigation = useRef<HTMLElement>(null);
  const activeSection = section === "compare" ? "weapons" : section;
  const sections = NAV.filter(({ section, showInHeader }) => showInHeader !== false && (section === "" || GAMES[game].sections.includes(section)));

  useEffect(() => {
    let current = true;
    const revealActiveTab = () => {
      if (current) navigation.current?.querySelector('[aria-current]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    revealActiveTab();
    // The final font metrics can shift a tab beyond the visible part of the row.
    void document.fonts.ready.then(revealActiveTab);
    return () => { current = false; };
  }, [game, section]);

  return <nav ref={navigation} className="game-navigation border-b border-line" aria-label={t("Game navigation")}>
    <div className="game-nav-track">
      {sections.map((item) => (
        <Link key={item.section} to={`/${game}${item.section ? `/${item.section}` : ""}${item.section === "soldier" ? "?view=mine" : ""}`}
          aria-current={item.section === activeSection ? (section === "compare" ? "location" : "page") : undefined} className="nav-link">
          {t(item.label)}
        </Link>
      ))}
    </div>
  </nav>;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { game, theme, performanceMode, customBackground, backgroundDim } = useSettings();
  const [location] = useLocation();
  const video = useBackgroundVideo(game === "bf4" && theme.id === "default" && !performanceMode && !customBackground);
  const parts = location.split("/");
  const section = isGame(parts[1]) ? (parts[2] ?? "") : "";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  if (section === 'second-screen') return <>{children}</>;

  return (
    <div className={cn("battlelog-shell flex min-h-screen flex-col", performanceMode && "performance-mode")}>
      <a href="#content" className="on-dark sr-only z-[70] bg-black px-4 py-3 text-ink focus:not-sr-only focus:fixed focus:left-2 focus:top-2">{t("Skip to content")}</a>
      <div className="bl-backdrop" style={customBackground ? { backgroundImage: `linear-gradient(rgba(0,0,0,${backgroundDim / 100}),rgba(0,0,0,${backgroundDim / 100})),url(${customBackground})` } : undefined} />
      {video && (
        <div className="bl-video" aria-hidden>
          <video aria-label={t("Decorative battlefield background")} src="/bl/bg-video.mp4" poster="/bl/bg-bf4-still.webp" autoPlay muted loop playsInline />
        </div>
      )}
      <header className="sticky top-0 z-40 has-[[role=menu]]:z-[61]">
        <div className="relative flex h-12 items-center on-dark border-b border-white/5 bg-black text-white">
          <Link aria-label={t("Battlelog Reborn home")} to={`/${game}`} className="flex h-full shrink-0 flex-col items-start justify-center gap-1 px-2.5 max-[360px]:px-1.5 min-[520px]:flex-row min-[520px]:items-center min-[520px]:gap-2 sm:px-4">
            <span className="font-display text-base font-bold uppercase leading-none tracking-[0.12em] min-[520px]:text-xl lg:text-[22px]">Battlelog</span>
            <span className="bg-accent px-1.5 py-0.5 font-display text-xs font-bold uppercase leading-none text-onaccent lg:text-[13px]">Reborn</span>
          </Link>
          <div className="mx-auto h-full">
            <GameSwitcher />
          </div>
          <div className="flex h-full items-center">
            <CommandPalette />
            <LanguageButton />
            <ThemePicker />
          </div>
        </div>
        <GameNavigation game={game} section={section} />
      </header>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[1240px] flex-1 px-3 py-6 outline-none sm:px-5">{game === 'bf1' && <div role="status" className="panel mb-4 p-3 text-sm text-dim"><strong className="text-accent">{t("Battlefield 1 · Work in progress.")}</strong>{" "}{t("This section is still being developed; availability and data may be incomplete.")}</div>}{children}</main>
      <Launcher />
      <CommunitySidebar />
      <footer className="on-dark border-t border-line bg-black/85 text-dim">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-[11px]">
          <span className="font-display uppercase">{t("Battlelog Reborn is an unofficial fan project. This website is not endorsed by or affiliated with EA or its licensors. Battlefield and Battlelog are trademarks of Electronic Arts Inc.")}</span>
          <span>
            {t("Servers: {0} · Stats: {1} · Weapons: {2}", t(GAMES[game].serverSource), GAMES[game].statsSource, GAMES[game].weaponSource)}
          </span>
        </div>
      </footer>
    </div>
  );
}
