import { Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation } from 'wouter';
import { BF4_MAPS } from '../../api/lib/bf4meta';
import { useGame } from './provider';
import { GAMES, NAV, GAME_IDS, type Game } from '../lib/games';
import { paletteMatch, paletteQuery, serverSearchUrl } from '../lib/palette-search';
import { BF6_SNAPSHOT_LIFETIME } from '../lib/server-feed';
import { readRecentServers } from '../lib/recent-servers';
import { cn } from '../lib/utils';
import { useServers } from '../queries/servers';
import { useWeapons } from '../queries/weapons';

type Result = { href: string; label: string; description: string; keywords?: string };

const PAGE_KEYWORDS: Record<string, string> = {
  themes: 'appearance background performance',
  settings: 'preferences layout customization configuration cfg import',
  'second-screen': 'monitor fullscreen battlescreen',
  connections: 'settings account steam profile',
  'launch-doctor': 'launcher settings troubleshoot bridge EA App',
  'loadout-lab': 'weapon attachments range damage',
  loadouts: 'saved kit attachments unlock reminders weapon progress',
};

export function CommandPalette() {
  const activeGame = useGame();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const labelId = useId();

  function show() {
    if (dialog.current?.open) return;
    previousFocus.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement : trigger.current;
    dialog.current?.showModal();
    setOpen(true);
  }

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      show();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  return <>
    <button ref={trigger} type="button" onClick={show} className="flex h-full items-center gap-2 px-2.5 text-dim hover:bg-white/5 hover:text-ink"
      aria-label="Open search" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
      <Search className="size-4" aria-hidden="true" />
      <span className="hidden text-sm sm:inline">Search</span>
      <kbd className="hidden border border-white/15 px-1.5 py-0.5 text-[10px] lg:inline">Ctrl K</kbd>
    </button>
    <dialog ref={dialog} aria-labelledby={labelId}
      className="fixed inset-x-0 top-8 mx-auto mt-0 max-h-[calc(100dvh-4rem)] w-[calc(100%-1.5rem)] max-w-[600px] overflow-y-auto border border-line bg-panel p-0 text-ink shadow-xl backdrop:bg-black/70 sm:top-[12vh]"
      onClose={() => {
        setOpen(false);
        if (previousFocus.current?.isConnected) previousFocus.current.focus();
      }}>
      {open && <SearchPanel initialGame={activeGame} labelId={labelId} onClose={() => dialog.current?.close()} />}
    </dialog>
  </>;
}

function SearchPanel({ initialGame, labelId, onClose }: { initialGame: Game; labelId: string; onClose: () => void }) {
  const [raw, setRaw] = useState('');
  const [scope, setScope] = useState(initialGame);
  const [activeIndex, setActiveIndex] = useState(0);
  const [settled, setSettled] = useState('');
  const [, navigate] = useLocation();
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const { game, query, category } = paletteQuery(raw, scope);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => { setActiveIndex(0); }, [settled]);

  const wantsServer = !category || category === 'server';
  const wantsWeapon = !category || category === 'weapon';
  const mapCode = game === 'bf4' && settled === query && query.length >= 3
    ? Object.entries(BF4_MAPS).find(([, name]) => paletteMatch(name, query))?.[0] : undefined;
  const lookup = wantsServer && query.length >= 2 && settled === query;
  const serverResults = useServers(game, { q: mapCode ? '' : query, map: mapCode, enabled: lookup });
  const weapons = useWeapons(game, wantsWeapon && query.length >= 2);

  const tag = GAMES[game].short;
  const direct = (section: string) => `/${game}${section ? '/' + section : ''}`;
  const pages = [
    ...NAV.filter(item => !item.section || GAMES[game].sections.includes(item.section))
      .map(item => ({ href: direct(item.section), label: item.label, description: `Page · ${tag}`, keywords: PAGE_KEYWORDS[item.section] })),
  ];
  const results: Result[] = [];
  if ((!category || category === 'page') && query) {
    results.push(...pages.filter(r => paletteMatch(r.label + ' ' + (r.keywords ?? ''), query)).slice(0, 4));
  }
  if (lookup) {
    const page = serverResults.data?.pages[0];
    const expired = page?.feed?.fetchedAt != null && Date.now() - page.feed.fetchedAt >= BF6_SNAPSHOT_LIFETIME;
    if (!expired && page?.feed?.state !== 'unavailable') {
      results.push(...(page?.servers ?? []).filter(row => mapCode || paletteMatch(row.name + ' ' + row.map, query))
        .slice(0, 4).map(row => ({
          href: direct('servers/' + encodeURIComponent(row.id)),
          label: row.name,
          description: [tag, 'Server', row.map, page?.feed?.state === 'stale' && 'Cached'].filter(Boolean).join(' · '),
        })));
    }
  }
  if (wantsWeapon && query.length >= 2) {
    results.push(...(weapons.data?.weapons ?? []).filter(w => paletteMatch(w.name, query)).slice(0, 4)
      .map(w => ({ href: direct('weapons/' + encodeURIComponent(w.id)), label: w.name, description: `Weapon · ${tag}` })));
  }
  if (wantsServer) {
    const recent = readRecentServers(game).filter(s => !query || paletteMatch(s.name, query));
    results.push(...recent.filter(s => !results.some(item => item.href === direct('servers/' + encodeURIComponent(s.id))))
      .slice(0, query ? 2 : 3)
      .map(s => ({ href: direct('servers/' + encodeURIComponent(s.id)), label: s.name, description: `Recently viewed · ${tag}` })));
    if (query) results.push({ href: serverSearchUrl(game, query, mapCode), label: `Search servers for “${query}”`, description: `Server browser · ${tag}` });
  }
  if (query && query.length <= 40 && !query.includes('/') && (!category || category === 'soldier')) {
    results.push({ href: direct('soldier/' + encodeURIComponent(query)), label: `Find soldier “${query}”`, description: `Exact name · ${tag}` });
  }
  if (!query && !category) {
    results.push(...pages.filter(r => /(\/servers|\/soldier|\/weapons|\/loadout-lab|\/launch-doctor|\/settings|\/second-screen)$/.test(r.href)));
  }
  const selected = Math.min(activeIndex, results.length - 1);

  function choose(result: Result | undefined) {
    if (!result) return;
    onClose();
    navigate(result.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!results.length) return;
      event.preventDefault();
      const index = (selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      setActiveIndex(index);
      document.getElementById(listId + '-' + index)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[selected]);
    }
  }

  const waiting = (wantsServer && query.length >= 2 && (!lookup || serverResults.isFetching)) ||
    (wantsWeapon && query.length >= 2 && weapons.isLoading);

  return <>
    <div className="flex items-center gap-2 border-b border-line px-3 py-2 sm:px-4">
      <Search className="size-4 shrink-0 text-accent" aria-hidden="true" />
      <h2 id={labelId} className="sr-only">Search Reborn</h2>
      <input ref={input} role="combobox" aria-expanded={true} aria-controls={listId} aria-autocomplete="list"
        aria-label="Search servers, soldiers, weapons and pages" aria-activedescendant={selected >= 0 ? listId + '-' + selected : undefined}
        autoComplete="off" placeholder="Search servers, soldiers, weapons…" value={raw} maxLength={100}
        className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-dim"
        onChange={event => { setRaw(event.target.value); setActiveIndex(0); }} onKeyDown={onKeyDown} />
      <button type="button" className="btn px-2" aria-label="Close search" onClick={onClose}><X className="size-4" /></button>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs text-dim sm:px-4">
      <label className="flex items-center gap-2">Game<select className="bl-input" value={game} onChange={event => {
        setScope(event.target.value as Game);
        setRaw(value => value.replace(/^\s*(bf4|bf1|bf6)(?:\s+|$)/i, ''));
        setActiveIndex(0);
        input.current?.focus();
      }}>{GAME_IDS.map(id => <option value={id} key={id}>{GAMES[id].short}</option>)}</select></label>
      <span className="hidden sm:inline">Try “BF4 Locker” or “soldier exact-name”</span>
    </div>
    <div id={listId} role="listbox" aria-label="Search results" className="max-h-[48dvh] overflow-y-auto py-1">
      {results.map((result, index) => <div
        key={result.href} id={listId + '-' + index} role="option" aria-selected={index === selected}
        className={cn('cursor-pointer break-words border-l-2 px-3 py-2 sm:px-4', index === selected ? 'border-accent bg-hover text-hoverink' : 'border-transparent')}
        onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(result)}>
        <span className="block text-sm">{result.label}</span>
        <span className="block text-xs opacity-70">{result.description}</span>
      </div>)}
    </div>
    <div className="border-t border-line px-3 py-2 text-xs text-dim sm:px-4" role="status">
      {waiting ? 'Searching…' : serverResults.isError && lookup ? 'Live server search unavailable. Open the server browser to retry.' : results.length ? '↑ ↓ Select · Enter Open · Esc Close' : 'No matches. Try another name.'}
    </div>
  </>;
}
