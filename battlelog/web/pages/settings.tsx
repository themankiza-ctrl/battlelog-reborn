import { t } from '../lib/i18n';
import { Link, useSearch } from 'wouter';
import { AppearanceSettings } from '../components/appearance-settings';
import { ConfigImport } from '../components/config-import';
import { HomeLayoutSettings, SecondScreenSettings } from '../components/layout-settings';
import { PageHeader } from '../components/bits';
import { useGame } from '../components/provider';
import { GAMES } from '../lib/games';

const tabs = [
  ['appearance', t("Appearance")],
  ['layout', t("Homepage layout")],
  ['screen', t("Second screen")],
  ['cfg', t("BF4 config")],
] as const;

export default function SettingsPage() {
  const game = useGame();
  const requested = new URLSearchParams(useSearch()).get('tab');
  const tab = tabs.some(([key]) => key === requested) && !(requested === 'cfg' && game !== 'bf4') ? requested : 'appearance';
  return <div className="reveal space-y-4">
    <PageHeader title={t("Settings")} sub={GAMES[game].name}
      right={<Link className="btn" to={`/${game}/themes`}>{t("Theme gallery")}</Link>} />
    <nav className="flex flex-wrap gap-2" aria-label={t("Settings sections")}>
      {tabs.filter(([key]) => game === 'bf4' || key !== 'cfg').map(([key, label]) =>
        <Link key={key} className="section-tab" to={`/${game}/settings?tab=${key}`}
          aria-current={tab === key ? 'page' : undefined}>{label}</Link>
      )}
      {game === 'bf4' && <Link className="section-tab" to="/bf4/launcher">{t("Launcher settings")}</Link>}
    </nav>
    {tab === 'appearance' && <AppearanceSettings />}
    {tab === 'layout' && <HomeLayoutSettings key={game} game={game} />}
    {tab === 'screen' && <SecondScreenSettings key={game} game={game} />}
    {tab === 'cfg' && <ConfigImport />}
    {game !== 'bf4' && <Link className="btn" to="/bf4/settings?tab=cfg">{t("Open BF4 config tool")}</Link>}
  </div>;
}
