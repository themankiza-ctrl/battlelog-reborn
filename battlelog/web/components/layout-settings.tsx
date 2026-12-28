import { t } from '../lib/i18n';
import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { useDeviceSetting } from '../hooks/use-device-setting';
import { DEFAULT_HOME_LAYOUT, HOME_LAYOUT_EVENT, HOME_WIDGETS, SECOND_SCREEN_EVENT,
  homeLayoutKey, normalizeHomeLayout, normalizeScreenSettings, screenKey, type HomeLayout, type HomeWidget, type ScreenSettings } from '../lib/dashboard-settings';
import type { Game } from '../lib/games';
import { Panel } from './bits';

export function HomeLayoutSettings({ game }: { game: Game }) {
  const [layout, save] = useDeviceSetting(homeLayoutKey(game), HOME_LAYOUT_EVENT, normalizeHomeLayout);
  const [notice, setNotice] = useState('');
  function update(value: HomeLayout) {
    setNotice(save(value) ? t("Layout saved on this device.") : t("Layout applies for this visit."));
  }
  function move(index: number, direction: -1 | 1) {
    const order = [...layout.order];
    const target = index + direction;
    [order[index], order[target]] = [order[target], order[index]];
    update({ ...layout, order });
  }
  function toggle(key: HomeWidget) {
    const hidden = layout.hidden.includes(key) ? layout.hidden.filter(item => item !== key) : [...layout.hidden, key];
    if (hidden.length < layout.order.length) update({ ...layout, hidden });
  }
  return <Panel title={game.toUpperCase() + t(" homepage layout")} bodyClass="p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <label className="flex items-center gap-2 text-sm">{t("Desktop columns")}
        <select className="bl-input" value={layout.columns} onChange={event => update({ ...layout, columns: event.target.value === '1' ? 1 : 2 })}>
          <option value="2">{t("Two columns")}</option><option value="1">{t("One column")}</option>
        </select>
      </label>
      <Link className="btn" to={`/${game}`}>{t("View homepage")}</Link>
    </div>
    <ol className="divide-y divide-line border border-line">
      {layout.order.map((key, index) => <li key={key} className="flex min-w-0 items-center justify-between gap-2 p-2">
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <input type="checkbox" checked={!layout.hidden.includes(key)}
            disabled={!layout.hidden.includes(key) && layout.hidden.length === layout.order.length - 1}
            onChange={() => toggle(key)} />
          <span>{t(HOME_WIDGETS[key])}</span>
        </label>
        <div className="flex shrink-0 gap-1">
          <button type="button" className="btn p-2" aria-label={t("Move {0} up", t(HOME_WIDGETS[key]))} disabled={index === 0}
            onClick={() => move(index, -1)}><ArrowUp size={14} /></button>
          <button type="button" className="btn p-2" aria-label={t("Move {0} down", t(HOME_WIDGETS[key]))} disabled={index === layout.order.length - 1}
            onClick={() => move(index, 1)}><ArrowDown size={14} /></button>
        </div>
      </li>)}
    </ol>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" className="btn" onClick={() => update(DEFAULT_HOME_LAYOUT)}><RotateCcw size={14} />{" "}{t("Reset layout")}</button>
      <p role="status" className="text-xs text-dim">{notice || t("Each game has its own device-local layout.")}</p>
    </div>
  </Panel>;
}

export function useScreenSettings(game: Game) {
  return useDeviceSetting(screenKey(game), SECOND_SCREEN_EVENT, value => normalizeScreenSettings(value, game));
}

export function SecondScreenSettings({ game }: { game: Game }) {
  const [settings, save] = useScreenSettings(game);
  return <Panel title={t("Second screen")} bodyClass="space-y-3 p-4">
    {game === 'bf4' && <label className="flex flex-wrap items-center gap-2 text-sm">{t("Default view")}
      <select className="bl-input" value={settings.view}
        onChange={event => save({ ...settings, view: event.target.value as ScreenSettings['view'] })}>
        <option value="combined">{t("Battlescreen and status")}</option>
        <option value="battlelog">{t("Battlescreen only")}</option>
        <option value="status">{t("Status only")}</option>
      </select>
    </label>}
    {game === 'bf4' && <label className="flex flex-wrap items-center gap-2 text-sm">{t("Panel arrangement")}
      <select className="bl-input" value={settings.arrangement}
        onChange={event => save({ ...settings, arrangement: event.target.value as ScreenSettings['arrangement'] })}>
        <option value="map-left">{t("Battlescreen left")}</option>
        <option value="map-right">{t("Battlescreen right")}</option>
        <option value="stacked">{t("Stacked")}</option>
      </select>
    </label>}
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={settings.largeText} onChange={event => save({ ...settings, largeText: event.target.checked })} />
      {t("Large status text")}
    </label>
    <a className="btn" href={`/${game}/second-screen`} target="_blank" rel="noopener noreferrer">{t("Open in a new tab")}</a>
  </Panel>;
}
