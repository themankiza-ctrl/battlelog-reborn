import { t } from '../lib/i18n';
import { PageHeader } from '../components/bits';
import { LoadoutCards } from '../components/loadout-cards';
import { useGame } from '../components/provider';
import { UnlockReminders } from '../components/unlock-reminders';
import { WeaponProgressPanel } from '../components/weapon-progress-panel';

export default function LoadoutsPage() {
  const game = useGame();
  return <div key={game} className="reveal space-y-4">
    <PageHeader title={t("Loadouts")} sub={t("Saved equipment, weapon history and unlock reminders.")}
      right={<a className="btn btn-accent" href={`/${game}/second-screen?view=loadouts`} target="_blank" rel="noopener noreferrer">{t("Open on second screen")}</a>}/>
    <LoadoutCards game={game}/>
    <div id="unlocks"><UnlockReminders game={game}/></div>
    <div id="progress"><WeaponProgressPanel game={game}/></div>
  </div>;
}
