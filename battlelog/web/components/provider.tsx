import { t } from '../lib/i18n';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { applyTheme, readableFor, themeById, type Theme } from "../lib/themes";
import { inkOn } from "../lib/contrast";
import { GAMES, type Game, isGame } from "../lib/games";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 30_000 } },
});

interface Settings {
  game: Game;
  theme: Theme;
  setTheme: (id: string) => void;
  performanceMode: boolean;
  setPerformanceMode: (value: boolean) => void;
  customBackground: string;
  setCustomBackground: (value: string) => boolean;
  backgroundDim: number;
  setBackgroundDim: (value: number) => void;
  /** Navigate to the same section in another game. */
  switchGame: (g: Game) => void;
}

const SettingsCtx = createContext<Settings | null>(null);

const LS_THEME = "bl.theme";
const LS_GAME = "bl.game";
const readSetting = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const writeSetting = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Preferences remain in memory. */ } };

export function storedGame(): Game {
  const g = readSetting(LS_GAME);
  return isGame(g) ? g : "bf4";
}

function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const seg = location.split("/")[1];
  const game: Game = isGame(seg) ? seg : storedGame();
  const [themeId, setThemeId] = useState<string>(() => readSetting(LS_THEME) ?? "default");
  const [performanceMode, updatePerformanceMode] = useState(() => readSetting('bl.performance') === '1');
  const [customBackground, updateBackground] = useState(() => {
    const value = readSetting('bl.custom-background') || '';
    return /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(value) ? value : '';
  });
  const [backgroundDim, updateBackgroundDim] = useState(() => {
    const stored = readSetting('bl.background-dim');
    return stored === null ? 65 : Math.max(20, Math.min(90, Number(stored) || 65));
  });
  const theme = themeById(themeId);

  useEffect(() => {
    document.documentElement.dataset.game = game;
    writeSetting(LS_GAME, game);
    document.title = t("Battlelog Reborn · {0}", GAMES[game].name);
  }, [game]);

  useEffect(() => {
    applyTheme(theme, game);
  }, [theme, game]);

  const setTheme = useCallback((id: string) => {
    writeSetting(LS_THEME, id);
    setThemeId(id);
  }, []);
  const setPerformanceMode = useCallback((value: boolean) => { writeSetting('bl.performance', value ? '1' : '0'); updatePerformanceMode(value); }, []);
  const setCustomBackground = useCallback((value: string) => {
    if (value && !/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(value)) return false;
    try { if (value) localStorage.setItem('bl.custom-background', value); else localStorage.removeItem('bl.custom-background'); }
    catch { return false; }
    updateBackground(value); return true;
  }, []);
  const setBackgroundDim = useCallback((value: number) => { const next = Math.max(20, Math.min(90, value)); writeSetting('bl.background-dim', String(next)); updateBackgroundDim(next); }, []);

  const switchGame = useCallback(
    (g: Game) => {
      const parts = location.split("/");
      // keep the section, drop game-specific ids (server guid, weapon id, soldier name)
      const section = isGame(parts[1]) ? parts[2] : "";
      const keep = section && GAMES[g].sections.includes(section) ? `/${section}` : "";
      navigate(`/${g}${keep}`);
    },
    [location, navigate],
  );

  const value = useMemo(() => ({ game, theme, setTheme, switchGame, performanceMode, setPerformanceMode, customBackground, setCustomBackground, backgroundDim, setBackgroundDim }), [game, theme, setTheme, switchGame, performanceMode, setPerformanceMode, customBackground, setCustomBackground, backgroundDim, setBackgroundDim]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsCtx);
  if (!ctx) throw new Error("useSettings outside provider");
  return ctx;
}

/** Returns a function that makes a fixed colour readable as text on the current theme. */
export function useInk() {
  const { theme, game } = useSettings();
  const colors = useMemo(() => readableFor(theme, game), [theme, game]);
  return useCallback((color: string) => inkOn(colors, color), [colors]);
}

export const useGame = () => useSettings().game;

// Apply the persisted theme synchronously, before React's first paint.
if (typeof window !== "undefined") {
  const seg = window.location.pathname.split("/")[1];
  const g = isGame(seg) ? seg : storedGame();
  document.documentElement.dataset.game = g;
  applyTheme(themeById(readSetting(LS_THEME)), g);
}

interface ProviderProps {
  children: React.ReactNode;
}

export function Provider({ children }: ProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>{children}</SettingsProvider>
    </QueryClientProvider>
  );
}
