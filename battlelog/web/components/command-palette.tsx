import { t } from '../lib/i18n';
import { Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useGame } from './provider';
import { deferred } from './deferred';

const searchPanel = deferred(() => import('./search-panel').then(module => module.SearchPanel));
const SearchPanel = searchPanel.Component;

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
    <button ref={trigger} type="button" onClick={show} onPointerEnter={searchPanel.preload} onFocus={searchPanel.preload} className="flex h-full items-center gap-2 px-2.5 text-dim hover:bg-white/5 hover:text-ink"
      aria-label={t("Open search")} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
      <Search className="size-4" aria-hidden="true" />
      <span className="hidden text-sm sm:inline">{t("Search")}</span>
      <kbd className="hidden border border-white/15 px-1.5 py-0.5 text-[10px] lg:inline">{t("Ctrl K")}</kbd>
    </button>
    <dialog ref={dialog} aria-labelledby={labelId}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="fixed inset-x-0 top-8 mx-auto mt-0 max-h-[calc(100dvh-4rem)] w-[calc(100%-1.5rem)] max-w-[600px] overflow-y-auto border border-line bg-panel p-0 text-ink shadow-xl backdrop:bg-black/70 sm:top-[12vh]"
      onClose={() => {
        setOpen(false);
        if (previousFocus.current?.isConnected) previousFocus.current.focus();
      }}>
      {open && <SearchPanel initialGame={activeGame} labelId={labelId} onClose={() => dialog.current?.close()} />}
    </dialog>
  </>;
}
