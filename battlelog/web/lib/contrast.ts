import type { Theme } from './themes';

type Rgb = [number, number, number];

/** WCAG AA for body text, with a little room for tinted highlights. */
export const TEXT_CONTRAST = 4.6;
const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

export function parseColor(value: string): { rgb: Rgb; alpha: number } {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map(c => c + c).join('') : hex;
    return { rgb: [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16)) as Rgb, alpha: 1 };
  }
  const parts = /^rgba?\(([^)]+)\)$/.exec(value)?.[1].split(',').map(Number);
  if (!parts || parts.length < 3 || parts.some(Number.isNaN)) throw new Error(`Unsupported colour: ${value}`);
  return { rgb: parts.slice(0, 3) as Rgb, alpha: parts[3] ?? 1 };
}

const mix = (top: Rgb, under: Rgb, amount: number) => top.map((c, i) => c * amount + under[i] * (1 - amount)) as Rgb;
const toHex = (rgb: Rgb) => '#' + rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
const toRgba = (rgb: Rgb, alpha: number) => `rgba(${rgb.map(Math.round).join(',')},${Number(alpha.toFixed(2))})`;

function luminance(rgb: Rgb) {
  const [r, g, b] = rgb.map(c => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const lowest = (color: Rgb, surfaces: Rgb[]) => Math.min(...surfaces.map(s => contrast(color, s)));

/** Move a colour toward white or black only as far as it needs to be readable on every surface. */
function readable(color: Rgb, surfaces: Rgb[]) {
  const target = lowest(WHITE, surfaces) >= lowest(BLACK, surfaces) ? WHITE : BLACK;
  for (let amount = 0; amount < 1; amount += 0.04) {
    const next = mix(target, color, amount);
    if (lowest(next, surfaces) >= TEXT_CONTRAST) return next;
  }
  return target;
}

const SIGNALS = { blue: '#5ec8f2', red: '#ef6b4a', gold: '#e8b04b', warn: '#ffb86a', good: '#05df72' };
const DARK_BAR: Rgb[] = [BLACK, [42, 42, 42]];

export interface ReadableTheme {
  text: string;
  dim: string;
  panel: string;
  panel2: string;
  scrim: string;
  accentInk: string;
  accentInkOnDark: string;
  onAccent: string;
  signals: Record<keyof typeof SIGNALS, string>;
  /** Every colour that can end up directly behind text. */
  surfaces: Rgb[];
}

/**
 * Artwork and visitors' own backgrounds contain both near-black and near-white
 * areas, so each translucent surface must stay readable over either extreme.
 */
export function readableTheme(theme: Theme, accent: string): ReadableTheme {
  const bg = parseColor(theme.bg).rgb;
  const text = parseColor(theme.text).rgb;
  const dim = parseColor(theme.dim).rgb;
  const panel = parseColor(theme.panel);
  const panel2 = parseColor(theme.panel2);
  const over = (rgb: Rgb, alpha: number) => [mix(rgb, BLACK, alpha), mix(rgb, WHITE, alpha)];

  function surface(rgb: Rgb, alpha: number) {
    // Mid-tone panels leave no room for secondary text, so pull them toward the page colour first.
    for (let step = 0; step < 12 && contrast(text, rgb) < 6.5 && contrast(text, bg) > contrast(text, rgb); step++) rgb = mix(bg, rgb, 0.1);
    while (alpha < 0.93 && lowest(dim, over(rgb, alpha)) < TEXT_CONTRAST) alpha += 0.01;
    return { rgb, alpha };
  }
  const base = surface(panel.rgb, panel.alpha);
  const raised = surface(mix(panel2.rgb, panel.rgb, panel2.alpha), Math.max(panel.alpha, panel2.alpha));
  const scrim = surface(bg, 0.7);
  const surfaces = [bg, ...[base, raised, scrim].flatMap(s => over(s.rgb, s.alpha))];
  const accentRgb = parseColor(accent).rgb;
  const ink = (color: string) => toHex(readable(parseColor(color).rgb, surfaces));

  return {
    text: toHex(readable(text, surfaces)),
    dim: toHex(readable(dim, surfaces)),
    panel: toRgba(base.rgb, base.alpha),
    panel2: toRgba(raised.rgb, raised.alpha),
    scrim: toRgba(scrim.rgb, scrim.alpha),
    accentInk: ink(accent),
    accentInkOnDark: toHex(readable(accentRgb, DARK_BAR)),
    onAccent: contrast(BLACK, accentRgb) >= contrast(WHITE, accentRgb) ? '#000000' : '#ffffff',
    signals: Object.fromEntries(Object.entries(SIGNALS).map(([name, color]) => [name, ink(color)])) as ReadableTheme['signals'],
    surfaces,
  };
}

/** The readable version of a fixed colour (rank tier, chart series) on a theme's surfaces. */
export function inkOn(theme: ReadableTheme, color: string) {
  if (color === 'var(--bl-accent)') return 'var(--bl-accent-ink)';
  return color.startsWith('#') ? toHex(readable(parseColor(color).rgb, theme.surfaces)) : color;
}
