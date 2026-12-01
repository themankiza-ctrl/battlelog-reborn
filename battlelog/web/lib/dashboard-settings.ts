import type { Game } from './games';

export const HOME_WIDGETS = {
  soldier: 'Your soldier',
  multiplayer: 'Multiplayer',
  shortcuts: 'Quick links',
  battlescreen: 'Battlescreen',
  activity: 'Recent soldier activity',
  favorites: 'Favorite servers',
  bridge: 'Bridge and setup',
  credits: 'Credits',
} as const;

export type HomeWidget = keyof typeof HOME_WIDGETS;
export type HomeLayout = { order: HomeWidget[]; hidden: HomeWidget[]; columns: 1 | 2 };
export const DEFAULT_HOME_ORDER = Object.keys(HOME_WIDGETS) as HomeWidget[];
export const DEFAULT_HOME_LAYOUT: HomeLayout = { order: DEFAULT_HOME_ORDER, hidden: [], columns: 2 };
export const HOME_LAYOUT_EVENT = 'reborn:home-layout';

export function normalizeHomeLayout(input: unknown): HomeLayout {
  const raw = input && typeof input === 'object' ? input as Partial<HomeLayout> : {};
  const keys = (value: unknown): HomeWidget[] => Array.isArray(value)
    ? [...new Set(value.filter((item): item is HomeWidget => typeof item === 'string' && Object.hasOwn(HOME_WIDGETS, item)))]
    : [];
  const order = keys(raw.order);
  const hidden = keys(raw.hidden);
  return {
    order: [...order, ...DEFAULT_HOME_ORDER.filter(key => !order.includes(key))],
    hidden: hidden.length === DEFAULT_HOME_ORDER.length ? hidden.filter(key => key !== 'multiplayer') : hidden,
    columns: raw.columns === 1 ? 1 : 2,
  };
}

export function isDefaultHomeLayout(layout: HomeLayout) {
  return layout.columns === 2 && !layout.hidden.length && layout.order.every((key, index) => key === DEFAULT_HOME_ORDER[index]);
}

export const homeLayoutKey = (game: Game) => `bl.home-layout.${game}`;

export type ScreenSettings = { view: 'combined' | 'battlelog' | 'status'; arrangement: 'map-left' | 'map-right' | 'stacked'; largeText: boolean };
export const SECOND_SCREEN_EVENT = 'reborn:second-screen-settings';
export const screenKey = (game: Game) => `bl.second-screen.${game}`;

export function normalizeScreenSettings(input: unknown, game: Game): ScreenSettings {
  const raw = input && typeof input === 'object' ? input as Partial<ScreenSettings> : {};
  const view = game !== 'bf4' || raw.view === 'status' ? 'status' : raw.view === 'battlelog' ? 'battlelog' : 'combined';
  const arrangement = game === 'bf4' && (raw.arrangement === 'map-right' || raw.arrangement === 'stacked')
    ? raw.arrangement : 'map-left';
  return { view, arrangement, largeText: raw.largeText === true };
}
