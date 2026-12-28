/**
 * Theme registry.
 *  - "battlelog": the stock look (per-game background)
 *  - "builtin":   the 12 built-in Better Battlelog themes (values copied 1:1 from style-bf4-themes.css)
 *  - "community": the getbblog.com theme gallery + loose theme files from the brainfoolong/better-battlelog repo.
 *                 Those CSS files target the real Battlelog DOM, so here they are re-created as palettes +
 *                 their original background art.
 *  - "takeover":  official Battlelog DLC / game takeover backgrounds.
 */
import { readableTheme } from './contrast';

export type ThemeGroup = "battlelog" | "builtin" | "community" | "takeover";

export interface Theme {
  id: string;
  name: string;
  group: ThemeGroup;
  game?: string;
  credit?: string;
  desc?: string;
  light?: boolean;
  /** null = follow the current game's accent */
  accent: string | null;
  bg: string;
  panel: string;
  panel2: string;
  line: string;
  text: string;
  dim: string;
  image?: string;
  gradient?: string;
  tint?: string;
}

const BG = (f: string) => `/img/themes/bg/${f}.webp`;

const dark = (o: Partial<Theme> & Pick<Theme, "id" | "name" | "group">): Theme => ({
  accent: null,
  bg: "#0b0e12",
  panel: "rgba(12,15,19,0.82)",
  panel2: "rgba(30,34,40,0.85)",
  line: "rgba(255,255,255,0.08)",
  text: "#e9ecef",
  dim: "#8c96a0",
  ...o,
});

const light = (o: Partial<Theme> & Pick<Theme, "id" | "name" | "group">): Theme => ({
  accent: "#ff8800",
  bg: "#eceff2",
  panel: "rgba(255,255,255,0.9)",
  panel2: "rgba(232,236,240,0.95)",
  line: "rgba(0,0,0,0.1)",
  text: "#23272d",
  dim: "#6b737c",
  light: true,
  tint: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.35))",
  ...o,
});

/** BBLog built-in: --bb-* variables map straight onto our tokens. */
const bb = (id: string, name: string, v: { bg: string; panel: string; panel2: string; accent: string; text: string; muted: string; border: string; image?: string }): Theme => ({
  id,
  name,
  group: "builtin",
  game: "BF4",
  credit: "Better Battlelog 5.3",
  accent: v.accent,
  bg: v.bg,
  panel: v.panel,
  panel2: v.panel2,
  line: v.border,
  text: v.text,
  dim: v.muted,
  gradient: v.image,
  tint: "none",
});

export const THEMES: Theme[] = [
  // ── Battlelog ──────────────────────────────────────────────────────────────
  dark({ id: "default", name: "Battlelog default", group: "battlelog", desc: "Stock 2013–2016 Battlelog look, background follows the selected game." }),
  dark({
    id: "bblog-default",
    name: "Battlelog classic grey",
    group: "battlelog",
    credit: "Better Battlelog",
    desc: "BBLog's \"Battlelog default\" entry: flat #1c1c1c with orange.",
    accent: "#ff8800",
    bg: "#1c1c1c",
    panel: "rgba(42,42,42,0.95)",
    panel2: "rgba(52,52,52,0.95)",
    text: "#e6e6e6",
    dim: "#999999",
    tint: "none",
  }),

  // ── The 12 Better Battlelog built-ins ─────────────────────────────────────
  bb("midnight", "Midnight Blue", { bg: "#0a101c", panel: "rgba(14,24,42,0.94)", panel2: "rgba(22,36,62,0.95)", accent: "#4da3ff", text: "#e6efff", muted: "#8fa6c8", border: "rgba(77,163,255,0.35)" }),
  bb("crimson", "Crimson Ops", { bg: "#130808", panel: "rgba(30,12,12,0.94)", panel2: "rgba(46,16,16,0.95)", accent: "#ff3b3b", text: "#ffeaea", muted: "#c99a9a", border: "rgba(255,59,59,0.38)" }),
  bb("woodland", "Woodland", { bg: "#0d150c", panel: "rgba(18,30,16,0.94)", panel2: "rgba(26,44,22,0.95)", accent: "#7bc043", text: "#eaf5df", muted: "#9fb890", border: "rgba(123,192,67,0.35)" }),
  bb("desert", "Desert Storm", { bg: "#17130d", panel: "rgba(36,29,20,0.94)", panel2: "rgba(52,42,28,0.95)", accent: "#e0a458", text: "#f7ecd9", muted: "#b9a482", border: "rgba(224,164,88,0.38)" }),
  bb("arctic", "Arctic Ice", { bg: "#08181d", panel: "rgba(12,32,40,0.94)", panel2: "rgba(18,48,60,0.95)", accent: "#5ee0ff", text: "#e3f9ff", muted: "#8bb9c6", border: "rgba(94,224,255,0.35)" }),
  bb("hardline", "Neon Hardline", { bg: "#0c0913", panel: "rgba(20,14,34,0.94)", panel2: "rgba(32,20,52,0.95)", accent: "#ff2e93", text: "#f6eaff", muted: "#b39ac9", border: "rgba(0,229,255,0.40)" }),
  bb("amber", "Amber Terminal", { bg: "#0a0700", panel: "rgba(20,13,0,0.95)", panel2: "rgba(34,22,0,0.95)", accent: "#ffb000", text: "#ffcc66", muted: "#b38600", border: "rgba(255,176,0,0.40)" }),
  bb("slate", "Slate Gray", { bg: "#16181b", panel: "rgba(30,33,37,0.95)", panel2: "rgba(42,46,52,0.95)", accent: "#9fb0c2", text: "#e8ecf0", muted: "#8b96a2", border: "rgba(159,176,194,0.30)" }),
  bb("oled", "OLED Black", { bg: "#000000", panel: "rgba(8,8,8,0.97)", panel2: "rgba(16,16,16,0.97)", accent: "#ff8800", text: "#f0f0f0", muted: "#8a8a8a", border: "rgba(255,136,0,0.35)" }),
  bb("purple", "Purple Haze", { bg: "#100919", panel: "rgba(24,14,38,0.94)", panel2: "rgba(38,22,60,0.95)", accent: "#b26bff", text: "#f1e6ff", muted: "#a58bc4", border: "rgba(178,107,255,0.38)" }),
  bb("sunset", "Sunset", { bg: "#1a0b12", panel: "rgba(38,16,26,0.94)", panel2: "rgba(56,22,32,0.95)", accent: "#ff8a5c", text: "#ffece4", muted: "#c9a090", border: "rgba(255,138,92,0.38)", image: "linear-gradient(180deg,#2a0f2e 0%,#1a0b12 55%,#1f0d08 100%)" }),
  bb("toxic", "Toxic Green", { bg: "#070d07", panel: "rgba(10,22,10,0.95)", panel2: "rgba(14,34,14,0.95)", accent: "#a6ff00", text: "#efffd6", muted: "#8fb060", border: "rgba(166,255,0,0.35)" }),

  // ── Community gallery (getbblog.com) ──────────────────────────────────────
  dark({ id: "c-128808", name: "Black Shadow", group: "community", game: "BF4", credit: "T3RRORTOAST", desc: "A dark-black looking theme.", accent: "#ff9900", bg: "#070707", panel: "rgba(15,15,15,0.9)", panel2: "rgba(26,26,26,0.92)", image: BG("black-shadow") }),
  dark({ id: "c-128805", name: "White Shadow", group: "community", game: "BF4", credit: "T3RRORTOAST", desc: "Clean white theme for BF4 Battlelog.", ...lightVals("#ffb800", "#5e5e5e"), image: BG("white-poly") }),
  dark({ id: "c-128800", name: "Battlelog 2.0", group: "community", game: "BF4", credit: "T3RRORTOAST", desc: "A theme which is really unlike any other.", accent: "#4fb3ff", bg: "#16181a", panel: "rgba(22,24,26,0.88)", panel2: "rgba(28,31,33,0.92)", image: BG("runway") }),
  dark({ id: "c-128621", name: "BF4 Clean Chocolate", group: "community", game: "BF4", credit: "BrainFooLong", desc: "Removes the glow and adds some sweetness.", accent: "#c89262", bg: "#1a0d07", panel: "rgba(40,20,10,0.86)", panel2: "rgba(119,53,25,0.85)", text: "#f3e3d3", dim: "#c0a088", line: "rgba(200,146,98,0.18)", image: BG("chocolate") }),
  dark({ id: "c-139609", name: "Night Theme", group: "community", game: "BF4", credit: "DaniluK4000", desc: "Lite and night transparent theme.", accent: "#e8b04b", bg: "#151718", panel: "rgba(21,23,24,0.78)", panel2: "rgba(41,44,48,0.86)", image: BG("bf4-stats") }),
  dark({ id: "c-150023", name: "X-Ray Dark Glass", group: "community", game: "BF4", credit: "IIDOGHUNTERII (jpfive)", desc: "Flat, dark glass theme with a clean interface.", accent: "#a9f590", bg: "#070707", panel: "rgba(7,7,7,0.72)", panel2: "rgba(20,20,20,0.8)", text: "#f2f2f2", dim: "#74d2ff", image: BG("xray") }),
  dark({ id: "c-128847", name: "Battlefield Hardline (BF4)", group: "community", game: "BF4", credit: "DaniluK4000", desc: "Hardline-style Battlelog for BF4.", accent: "#d66e29", bg: "#070707", panel: "rgba(12,12,12,0.86)", panel2: "rgba(36,62,96,0.9)", image: BG("bfh") }),
  dark({ id: "c-133602", name: "Battlefield Hardline Old", group: "community", game: "BF4", credit: "DaniluK4000", desc: "The original Hardline beta look.", accent: "#f5a623", bg: "#0d0d0d", panel: "rgba(16,16,16,0.88)", panel2: "rgba(34,34,34,0.92)", image: BG("bfh") }),
  dark({ id: "c-128704", name: "Dark Theme (BF3)", group: "community", game: "BF3", credit: "juress", desc: "Shadow style.", accent: "#308dbf", bg: "#1a1a1a", panel: "rgba(34,34,34,0.94)", panel2: "rgba(44,44,44,0.95)", text: "#cccccc", dim: "#888888", tint: "none" }),
  dark({ id: "c-128702", name: "Battlefield 4 Theme (BF3)", group: "community", game: "BF3", credit: "juress", desc: "Modern BF4 Battlelog look for BF3.", accent: "#c26c17", bg: "#070707", panel: "rgba(7,7,7,0.86)", panel2: "rgba(24,24,24,0.9)", text: "#ffffff", image: BG("bf3-landing") }),
  dark({ id: "c-129102", name: "Steam", group: "community", game: "BF3", credit: "BrainFooLong (orig. xXJumpyXx)", desc: "Battlelog that looks and feels like Steam.", accent: "#4d6d8c", bg: "#181818", panel: "rgba(38,38,38,0.96)", panel2: "rgba(52,52,52,0.96)", text: "#b0aeac", dim: "#7f7d7b", tint: "none" }),
  dark({ id: "c-128809", name: "Vintage № 1", group: "community", game: "BF3", credit: "T3RRORTOAST", desc: "Battlelog in vintage style.", accent: "#bd9e6d", bg: "#2b1d00", panel: "rgba(43,29,0,0.86)", panel2: "rgba(99,67,0,0.8)", text: "#ffe4b9", dim: "#bd9e6d", line: "rgba(255,228,185,0.14)", image: BG("vintage") }),
  dark({ id: "c-139019", name: "White Theme (BF3)", group: "community", game: "BF3", credit: "DaniluK4000", ...lightVals("#2f7bd6", "#2b2b2b"), image: BG("light") }),
  dark({ id: "c-134230", name: "BFH Dark", group: "community", game: "BFH", credit: "DaniluK4000", desc: "The old BFH Battlelog dark design.", accent: "#2d8cd6", bg: "#101418", panel: "rgba(16,20,24,0.88)", panel2: "rgba(28,46,70,0.9)", image: BG("bfh") }),
  dark({ id: "c-135961", name: "Hardfine", group: "community", game: "BFH", credit: "T3RRORTOAST", desc: "Flat grey and orange.", accent: "#ff7b1c", bg: "#2a2c2f", panel: "rgba(48,51,55,0.95)", panel2: "rgba(60,63,68,0.96)", text: "#eeeeee", dim: "#a0a4aa", tint: "none" }),
  dark({ id: "c-136066", name: "BFH Clean Chocolate", group: "community", game: "BFH", credit: "BrainFooLong", accent: "#c89262", bg: "#140a05", panel: "rgba(30,16,8,0.88)", panel2: "rgba(154,74,40,0.85)", text: "#f3e3d3", dim: "#c0a088", line: "rgba(200,146,98,0.18)", image: BG("chocolate") }),
  dark({ id: "c-hille", name: "Dark Theme (Hille)", group: "community", game: "BF3", credit: "Hille", accent: "#ffb129", bg: "#1a1a1a", panel: "rgba(34,34,34,0.95)", panel2: "rgba(46,46,46,0.95)", text: "#cccccc", dim: "#8a8a8a", tint: "none" }),
  dark({ id: "c-glow", name: "Glow", group: "community", game: "BF3", credit: "xXJumpyXx", accent: "#ffd133", bg: "#000000", panel: "rgba(0,0,0,0.78)", panel2: "rgba(48,141,191,0.35)", line: "rgba(48,141,191,0.35)", image: BG("glow") }),
  dark({ id: "c-desert", name: "Desert Battlelog", group: "community", game: "BF3", credit: "Amkhatar", desc: "Bandar Desert v1.6", ...lightVals("#8b493c", "#4a3a2c"), bg: "#f2e6ce", panel: "rgba(242,230,206,0.92)", panel2: "rgba(191,148,122,0.55)", dim: "#6a5643" }),
  dark({ id: "c-metro", name: "Blue Metro Deluxe", group: "community", game: "BF3", credit: "Ghostface", ...lightVals("#191970", "#344ba5"), bg: "#e9edff", panel: "rgba(233,237,255,0.9)", panel2: "rgba(200,210,255,0.92)", image: BG("metro"), tint: "linear-gradient(180deg, rgba(233,237,255,0.25), rgba(233,237,255,0.55))" }),
  dark({ id: "c-minilog", name: "Mini-Log", group: "community", game: "BF3", credit: "SenileDawdler", desc: "Mini-Log v1.4.7", ...lightVals("#5aa7d6", "#333333"), bg: "#ffffff", panel2: "rgba(211,227,166,0.8)" }),
  dark({ id: "c-vintage-as", name: "Vintage AS", group: "community", game: "BF3", credit: "T3RRORTOAST", accent: "#e0b46b", bg: "#1c1408", panel: "rgba(28,20,8,0.88)", panel2: "rgba(70,50,16,0.85)", text: "#ffe4b9", dim: "#b49a74", image: BG("wood") }),

  // ── Official takeovers ────────────────────────────────────────────────────
  dark({ id: "t-xp0", name: "Second Assault", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("xp0-second-assault"), accent: "#ff7a00" }),
  dark({ id: "t-xp1", name: "China Rising", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("xp1-china-rising"), accent: "#ff5a3c" }),
  dark({ id: "t-xp2", name: "Naval Strike", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("xp2-naval-strike"), accent: "#3fb6ff" }),
  dark({ id: "t-xp3", name: "Dragon's Teeth", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("xp3-dragons-teeth"), accent: "#ff3d2e" }),
  dark({ id: "t-xp3city", name: "Dragon's Teeth — Pearl Market", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("xp3-city"), accent: "#ff9b3d" }),
  dark({ id: "t-xp4", name: "Final Stand", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("bf4-stats"), accent: "#8fd3ff", tint: "linear-gradient(180deg, rgba(10,30,50,0.35), rgba(0,0,0,0.75))" }),
  dark({ id: "t-commander", name: "BF4 Commander", group: "takeover", game: "BF4", credit: "DICE / Battlelog", image: BG("bf4-commander"), accent: "#ffae00" }),
  dark({ id: "t-bf1", name: "Battlefield 1 Tunnel", group: "takeover", game: "BF1", credit: "DICE / Battlelog", image: BG("bf1-tunnel"), accent: "#c8a46a" }),
  dark({ id: "t-bf3", name: "Battlefield 3 Landing", group: "takeover", game: "BF3", credit: "DICE / Battlelog", image: BG("bf3-landing"), accent: "#ff8a00" }),
  dark({ id: "t-bfh", name: "Battlefield Hardline", group: "takeover", game: "BFH", credit: "Visceral / Battlelog", image: BG("bfh"), accent: "#2d8cd6" }),
];

function lightVals(accent: string, text: string) {
  const l = light({ id: "", name: "", group: "community", accent, text });
  return { accent: l.accent, bg: l.bg, panel: l.panel, panel2: l.panel2, line: l.line, text: l.text, dim: l.dim, light: true, tint: l.tint };
}

export const THEME_GROUPS: { id: ThemeGroup; label: string; blurb: string }[] = [
  { id: "battlelog", label: "Battlelog", blurb: "The stock look." },
  { id: "builtin", label: "Better Battlelog built-ins (12)", blurb: "The twelve colour themes that ship inside Better Battlelog 5.3 (BF4 → Themes)." },
  { id: "community", label: "Community gallery", blurb: "getbblog.com theme gallery + loose theme files from the BBLog repo, rebuilt as palettes with their original artwork." },
  { id: "takeover", label: "Official takeovers", blurb: "Battlelog DLC and game launch takeover backgrounds." },
];

export const DEFAULT_BG: Record<string, string> = {
  bf4: "/bl/bg-bf4-still.webp",
  bf1: BG("bf1-tunnel"),
  bf6: "",
};

export const themeById = (id: string | null | undefined) => THEMES.find((t) => t.id === id) ?? THEMES[0];

const GAME_ACCENT: Record<string, string> = { bf4: "#ff7a00", bf1: "#c8a46a", bf6: "#f04e23" };

/** Text and panel colours for a theme, adjusted so they stay readable over its artwork. */
export const readableFor = (t: Theme, game: string) => readableTheme(t, t.accent ?? GAME_ACCENT[game] ?? GAME_ACCENT.bf4);

/** Apply a theme to <html>. Kept dependency-free so it can run before React mounts. */
export function applyTheme(t: Theme, game: string) {
  const el = document.documentElement;
  const s = el.style;
  el.dataset.theme = t.id;
  el.dataset.light = t.light ? "1" : "0";
  s.setProperty("--bl-bg", t.bg);
  const colors = readableFor(t, game);
  s.setProperty("--bl-panel", colors.panel);
  s.setProperty("--bl-panel-2", colors.panel2);
  s.setProperty("--bl-scrim", colors.scrim);
  s.setProperty("--bl-line", t.line);
  s.setProperty("--bl-text", colors.text);
  s.setProperty("--bl-dim", colors.dim);
  s.setProperty("--bl-accent-ink", colors.accentInk);
  s.setProperty("--bl-accent-ink-on-dark", colors.accentInkOnDark);
  s.setProperty("--bl-on-accent", colors.onAccent);
  for (const [name, color] of Object.entries(colors.signals)) s.setProperty(`--bl-${name}`, color);
  if (t.accent) s.setProperty("--bl-theme-accent", t.accent);
  else s.removeProperty("--bl-theme-accent");
  const img = t.image ? `url("${t.image}")` : t.gradient ? t.gradient : t.id === "default" ? gameBg(game) : "none";
  s.setProperty("--bl-bg-image", img);
  if (t.tint) s.setProperty("--bl-bg-tint", t.tint === "none" ? "linear-gradient(transparent,transparent)" : t.tint);
  else s.removeProperty("--bl-bg-tint");
}

function gameBg(game: string) {
  if (game === "bf6")
    return "radial-gradient(120% 70% at 70% -10%, rgba(240,78,35,0.35), transparent 60%), radial-gradient(80% 60% at 0% 100%, rgba(94,200,242,0.12), transparent 60%), linear-gradient(180deg,#14171c,#07080a)";
  const u = DEFAULT_BG[game];
  return u ? `url("${u}")` : "none";
}
