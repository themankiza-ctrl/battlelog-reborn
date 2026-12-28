import { t } from '../lib/i18n';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { weaponKey } from '../../analyst/analysis';
import type { WeaponReading } from '../../analyst/service';
import { client } from '../lib/api';
import type { Game } from '../lib/games';
import { ErrorBox, Loader, Panel } from './bits';
import { useCommunityState } from '../queries/community';
import { WeaponTrend } from './weapon-progress';

type Scope = { personaId?: string; soldierName?: string };

export function WeaponProgressPanel({ game, personaId, soldierName }: { game: Game } & Scope) {
  if (game === 'bf1') return <Panel title={t("Weapon progress")} bodyClass="p-4"><p className="text-dim">{t("BF1 Combat Analyst is work in progress.")}</p></Panel>;
  return <TrackedWeaponProgress game={game} personaId={personaId} soldierName={soldierName} />;
}

function TrackedWeaponProgress({ game, personaId, soldierName }: { game: 'bf4' | 'bf6' } & Scope) {
  const community = useCommunityState();
  const memberId = community.data?.me?.id;
  const [tracker, setTracker] = useState('');
  const [weapon, setWeapon] = useState('');
  const list = useQuery({
    queryKey: ['analyst-list', memberId],
    queryFn: () => client.analyst.list({}),
    enabled: !!memberId,
    retry: false,
  });
  const trackers = list.data?.filter(item => item.game === game && (!personaId || item.personaId === personaId)) ?? [];
  const selected = trackers.find(item => item.id === tracker) ?? trackers[0];
  const reading = useQuery({
    queryKey: ['analyst-reading', selected?.id, memberId],
    queryFn: () => client.analyst.read({ id: selected.id }),
    enabled: !!memberId && !!selected,
    retry: false,
  });
  const snapshots = reading.data?.snapshots ?? [];
  const reported = new Map<string, WeaponReading>();
  for (const snapshot of snapshots) {
    for (const row of snapshot.data.weapons) {
      if (row.kills !== null || row.accuracy !== null || row.seconds !== null) reported.set(weaponKey(row), row);
    }
  }
  const options = [...reported].sort(([, a], [, b]) => a.name.localeCompare(b.name));
  const selectedWeapon = reported.get(weapon) ?? options[0]?.[1];

  return <Panel title={personaId ? t("Saved snapshots") : t("Weapon progress")} bodyClass="space-y-3 p-4">
    {community.isError || list.isError || reading.isError
      ? <ErrorBox error={community.error ?? list.error ?? reading.error}/>
      : community.isPending || list.isLoading || reading.isLoading
      ? <Loader label={t("Loading weapon history")}/>
      : !selected
      ? <p className="text-sm text-dim">{personaId ? t("Sign in and track this soldier in Combat Analyst to start saving weapon snapshots.") : t("Sign in and add a tracked soldier in Combat Analyst to start saving daily weapon snapshots.")}</p>
      : <>
        <div className="flex flex-wrap items-center gap-3">
          {!personaId && <label className="flex flex-wrap items-center gap-2 text-sm">{t("Tracked soldier")}
            <select className="bl-input" value={selected.id} onChange={event => { setTracker(event.target.value); setWeapon(''); }}>
              {trackers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>}
          {selectedWeapon && <label className="flex flex-wrap items-center gap-2 text-sm">{t("Weapon")}
            <select className="bl-input max-w-full" value={weaponKey(selectedWeapon)} onChange={event => setWeapon(event.target.value)}>
              {options.map(([key, row]) => <option key={key} value={key}>{row.name}{row.type ? ` · ${row.type}` : ''}</option>)}
            </select>
          </label>}
        </div>
        {selectedWeapon ? <WeaponTrend snapshots={snapshots} selected={selectedWeapon}/>
          : <p className="text-sm text-dim">{t("No weapon values were reported in the saved snapshots for this soldier.")}</p>}
      </>}
    <Link className="btn" to={`/${game}/analyst${soldierName ? `?${new URLSearchParams({ name: soldierName })}` : ""}`}>{t("Open Combat Analyst")}</Link>
  </Panel>;
}
