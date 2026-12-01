import { type Game } from './games';

export function paletteQuery(value: string, defaultGame: Game) {
  const input = value.trim();
  const prefix = /^(bf4|bf1|bf6)(?:\s+|$)/i.exec(input);
  const game = (prefix?.[1].toLowerCase() as Game | undefined) ?? defaultGame;
  const query = input.slice(prefix?.[0].length ?? 0).trim();
  const category = /^(server|weapon|soldier|page)(?:\s+|$)/i.exec(query);
  return {
    game, query: query.slice(category?.[0].length ?? 0).trim().slice(0, 80),
    category: (category?.[1].toLowerCase() as 'server' | 'weapon' | 'soldier' | 'page' | undefined) ?? null,
  };
}

export function paletteMatch(label: string, query: string) {
  const words = label.toLowerCase();
  const compact = (s: string) => s.replace(/[^a-z0-9]/gi, '');
  return query.toLowerCase().split(/\s+/).every(term =>
    words.includes(term) || !!compact(term) && compact(words).includes(compact(term)),
  );
}

export function serverSearchUrl(game: Game, query: string, map?: string) {
  const params = new URLSearchParams(map ? { map } : { q: query });
  return `/${game}/servers?${params}`;
}
