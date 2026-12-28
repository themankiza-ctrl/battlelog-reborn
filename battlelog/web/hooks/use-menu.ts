import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';

const ITEMS = '[role^="menuitem"]';

/** Keyboard and focus behaviour for a button that opens a role="menu" popup. */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const items = root.current?.querySelectorAll<HTMLElement>(ITEMS);
    const current = root.current?.querySelector<HTMLElement>(`${ITEMS}[aria-checked="true"]`);
    (current ?? items?.[0])?.focus();
    const outside = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    if (!open) {
      if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); }
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); return close(); }
    if (event.key === 'Tab') return close(false);
    const items = [...root.current!.querySelectorAll<HTMLElement>(ITEMS)];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = ['ArrowDown', 'ArrowRight'].includes(event.key) ? (index + 1) % items.length
      : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? (index - 1 + items.length) % items.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    items[next].focus();
  }

  return { open, close, root, onKeyDown, triggerProps: {
    ref: trigger, type: 'button' as const, 'aria-haspopup': 'menu' as const, 'aria-expanded': open,
    onClick: () => setOpen(value => !value),
  } };
}
