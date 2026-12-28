import { t } from '../lib/i18n';
import { Copy, ExternalLink, MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = { name: string; personaId?: string | null; roster?: boolean };

export function PlayerLookups({ name, personaId, roster = false }: Props) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [menuOffset, setMenuOffset] = useState(0);
  const [copyState, setCopyState] = useState("");
  const bf4db = personaId && /^[1-9]\d{0,19}$/.test(personaId)
    ? `https://bf4db.com/player/${personaId}` : "https://bf4db.com/";
  const agency = "https://battlefield.agency/";
  const more = [
    { label: t("PBBans"), href: "https://www.pbbans.com/mbi-overview-bf4-ov44.html" },
    { label: t("247FairPlay"), href: "https://www.247fairplay.com/" },
  ];
  const providers = roster ? [{ label: "BF4DB", href: bf4db }, { label: t("Battlefield Agency"), href: agency }, ...more] : more;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (details.current && event.target instanceof Node && !details.current.contains(event.target)) details.current.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  async function copyName() {
    try {
      await navigator.clipboard.writeText(name);
      setCopyState(t("Soldier name copied."));
    } catch {
      setCopyState(t("Copy manually: {0}", name));
    }
  }

  return <div className={roster ? "flex justify-end" : "space-y-1.5"}>
    {!roster && <div className="stat-label">{t("Player lookups")}</div>}
    <div className="flex flex-wrap items-center gap-2">
      {!roster && <>
        <a className="btn text-xs" href={bf4db} target="_blank" rel="noopener noreferrer">BF4DB <ExternalLink className="size-3.5" /></a>
        <a className="btn text-xs" href={agency} target="_blank" rel="noopener noreferrer">{t("Battlefield Agency")}{" "}<ExternalLink className="size-3.5" /></a>
      </>}
      <details ref={details} className="relative" onToggle={event => {
        setOpen(event.currentTarget.open);
        if (event.currentTarget.open) {
          const rect = event.currentTarget.getBoundingClientRect();
          const width = Math.min(176, window.innerWidth * 0.75);
          setMenuOffset(Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width)) - rect.left);
        } else setCopyState("");
      }} onKeyDown={event => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.stopPropagation();
        event.currentTarget.open = false;
        summary.current?.focus();
      }} onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}>
        <summary ref={summary} aria-label={roster ? t("Look up {0}", name) : t("More player lookups")} title={roster ? t("Look up {0}", name) : undefined}
          className="btn cursor-pointer list-none whitespace-nowrap px-2 py-1 text-xs [&::-webkit-details-marker]:hidden">
          {roster ? <><MoreHorizontal className="size-4 sm:hidden lg:block 2xl:hidden" aria-hidden="true" /><span className="hidden sm:inline lg:hidden 2xl:inline">{t("Look up")}</span><ExternalLink className="hidden size-3 sm:block lg:hidden 2xl:block" aria-hidden="true" /></> : t("More lookups")}
        </summary>
        {open && <div style={{ left: menuOffset }} className="absolute top-full z-30 mt-1 w-44 max-w-[75vw] border border-line bg-panel2 p-1 text-left shadow-lg">
          {providers.map(({ label, href }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 px-2 py-2 text-xs hover:bg-hover hover:text-hoverink">
            {label}<ExternalLink className="size-3 shrink-0" aria-hidden="true" />
          </a>)}
          <button type="button" onClick={() => void copyName()} className="flex w-full items-center gap-2 px-2 py-2 text-left text-xs hover:bg-hover hover:text-hoverink"><Copy className="size-3.5 shrink-0" />{" "}{t("Copy Soldier Name")}</button>
          {copyState && <p role="status" className="wrap-break-word px-2 py-1 text-xs text-dim">{copyState}</p>}
        </div>}
      </details>
    </div>
  </div>;
}
