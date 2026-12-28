import { t, tMessage } from '../lib/i18n';
import { useMemo, useRef, useState } from 'react';
import { Download, FileUp, RotateCcw } from 'lucide-react';
import { Panel } from './bits';
import { CFG_SIZE_LIMIT, configDiff, configEntries, configExport, configFilename, decodeConfig } from '../lib/bf4-config';

type ConfigFile = { name: string; text: string };
const PAGE_SIZE = 50;
const states = { added: t("Imported only"), changed: t("Changed"), same: t("Same"), 'reference-only': t("Reference only") } as const;

function downloadFile(name: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
  const element = document.createElement('a');
  element.href = url;
  element.download = name;
  document.body.append(element);
  element.click();
  element.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function ConfigImport() {
  const [imported, setImported] = useState<ConfigFile | null>(null);
  const [reference, setReference] = useState<ConfigFile | null>(null);
  const [edited, setEdited] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [changes, setChanges] = useState(false);
  const [page, setPage] = useState(1);
  const selections = useRef({ imported: 0, reference: 0 });

  const matched = useMemo(() => {
    const filter = query.trim().toLowerCase();
    const rows = configDiff(configEntries(edited), configEntries(reference?.text ?? ''));
    return rows.filter(row => (!reference || !changes || row.state !== 'same') &&
      (!filter || [row.key, row.imported?.value, row.reference?.value].some(value => value?.toLowerCase().includes(filter))));
  }, [edited, reference, changes, query]);

  async function open(file: File | undefined, slot: 'imported' | 'reference') {
    if (!file) return;
    const token = ++selections.current[slot];
    setError('');
    try {
      if (file.size > CFG_SIZE_LIMIT) throw new Error(t("Choose a text configuration file up to 256 KB."));
      const text = decodeConfig(await file.arrayBuffer());
      if (token !== selections.current[slot]) return;
      const value = { name: configFilename(file.name), text };
      if (slot === 'imported') {
        setImported(value);
        setEdited(text);
        setSearch('');
      } else {
        setReference(value);
      }
      setPage(1);
    } catch (e) {
      if (token === selections.current[slot]) setError(e instanceof Error ? tMessage(e.message) : t("The file could not be read."));
    }
  }

  function setSearch(value: string) {
    setQuery(value);
    setPage(1);
  }

  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
  const activePage = Math.min(page, pages);
  const rows = matched.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  const output = imported ? configExport(imported.text, edited) : '';
  const withinLimit = new TextEncoder().encode(output).length <= CFG_SIZE_LIMIT;

  return <Panel title={t("Battlefield 4 config")} bodyClass="space-y-4 p-4 sm:p-5">
    <p className="text-sm text-dim">{t("Open a plain-text")}{" "}<code>user.cfg</code>{" "}{t("or")}{" "}<code>{t("PROFSAVE_profile")}</code>{t(". Reborn reads it in this tab so you can compare or edit it before downloading a copy.")}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm"><span className="flex items-center gap-2"><FileUp size={15}/>{" "}{t("Import configuration")}</span>
        <input type="file" className="mt-2 block w-full text-xs" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          void open(file, 'imported');
        }} />
        {imported && <span className="mt-2 block break-all text-xs text-accent">{imported.name}</span>}
      </label>
      <label className="block text-sm">{t("Reference file (optional)")}
        <input type="file" className="mt-2 block w-full text-xs" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          void open(file, 'reference');
        }} />
        {reference && <span className="mt-2 block break-all text-xs text-accent">{reference.name}</span>}
      </label>
    </div>
    {reference && <button type="button" className="btn" onClick={() => {
      selections.current.reference++;
      setReference(null);
      setPage(1);
    }}>{t("Remove reference")}</button>}
    {error && <p role="alert" className="text-sm text-orange-300">{error}</p>}
    {imported && <>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
        <input type="search" aria-label={t("Filter config settings")} className="bl-input min-w-0 flex-1"
          placeholder={t("Filter settings")} value={query} onChange={event => setSearch(event.target.value)}/>
        {reference && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={changes} onChange={event => { setChanges(event.target.checked); setPage(1); }}/>{" "}{t("Changes only")}
        </label>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead><tr><th className="p-2" scope="col">{t("Setting")}</th><th className="p-2" scope="col">{t("Current")}</th>
            {reference && <><th className="p-2" scope="col">{t("Reference")}</th><th className="p-2" scope="col">{t("Difference")}</th></>}
          </tr></thead>
          <tbody>{rows.map(row => {
            const entry = row.imported ?? row.reference!;
            return <tr key={row.key} className="border-t border-line">
              <th scope="row" className="p-2 font-normal"><code className="break-all">{entry.name}</code>
                {entry.copies > 1 && <span className="mt-1 block text-dim">{t("Last of {0} entries · line {1}", entry.copies, entry.line)}</span>}
              </th>
              <td className="p-2 break-all">{row.imported?.value ?? '—'}</td>
              {reference && <><td className="p-2 break-all">{row.reference?.value ?? '—'}</td><td className="p-2">{states[row.state]}</td></>}
            </tr>;
          })}</tbody>
        </table>
      </div>
      {!matched.length && <p role="status" className="text-sm text-dim">{t("No matching settings. You can review the full text below.")}</p>}
      {pages > 1 && <div className="flex flex-wrap items-center gap-2 text-xs text-dim">
        <button type="button" className="btn" disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>{t("Previous")}</button>
        <span>{t("Page {0} of {1}", activePage, pages)}</span>
        <button type="button" className="btn" disabled={activePage === pages} onClick={() => setPage(activePage + 1)}>{t("Next")}</button>
      </div>}
      <details className="border border-line p-3">
        <summary className="cursor-pointer font-display text-sm">{t("View or edit full file")}</summary>
        <textarea aria-label={t("Configuration text")} spellCheck={false} rows={12} maxLength={CFG_SIZE_LIMIT}
          className="bl-input mt-3 w-full font-mono text-xs" value={edited} onChange={event => setEdited(event.target.value)} />
        <button type="button" className="btn mt-2" onClick={() => { setEdited(imported.text); setPage(1); }} disabled={edited === imported.text}>
          <RotateCcw size={14}/>{" "}{t("Undo edits")}
        </button>
      </details>
      {!withinLimit && <p role="alert" className="text-sm text-orange-300">{t("The edited file exceeds 256 KB.")}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-accent" disabled={!withinLimit}
          onClick={() => downloadFile(imported.name, output)}><Download size={14}/>{" "}{t("Download configuration")}</button>
        <button type="button" className="btn" onClick={() => downloadFile('original-' + imported.name, imported.text)}>
          {t("Download original")}
        </button>
      </div>
    </>}
  </Panel>;
}
