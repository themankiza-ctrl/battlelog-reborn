import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { weaponKey } from '../../analyst/analysis';
import type { WeaponReading } from '../../analyst/service';
import { client } from '../lib/api';
import type { Game } from '../lib/games';
import { ErrorBox, Loader, Panel } from './bits';
import { useCommunityState } from './community';
import { WeaponTrend } from './weapon-progress';

export function WeaponProgressPanel({ game }: { game: Game }) {
  if (game === 'bf1') return <Panel title="Weapon progress" bodyClass="p-4"><p className="text-dim">BF1 Combat Analyst is work in progress.</p></Panel>;
  return <TrackedWeaponProgress game={game} />;
}

function TrackedWeaponProgress({ game }: { game: 'bf4' | 'bf6' }) {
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
  const trackers = list.data?.filter(item => item.game === game) ?? [];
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

  return <Panel title="Weapon progress" bodyClass="space-y-3 p-4">
    {community.isError || list.isError || reading.isError
      ? <ErrorBox error={community.error ?? list.error ?? reading.error}/>
      : community.isPending || list.isLoading || reading.isLoading
      ? <Loader label="Loading weapon history"/>
      : !selected
      ? <p className="text-sm text-dim">Sign in and add a tracked soldier in Combat Analyst to start saving daily weapon snapshots.</p>
      : <>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex flex-wrap items-center gap-2 text-sm">Tracked soldier
            <select className="bl-input" value={selected.id} onChange={event => { setTracker(event.target.value); setWeapon(''); }}>
              {trackers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {selectedWeapon && <label className="flex flex-wrap items-center gap-2 text-sm">Weapon
            <select className="bl-input max-w-full" value={weaponKey(selectedWeapon)} onChange={event => setWeapon(event.target.value)}>
              {options.map(([key, row]) => <option key={key} value={key}>{row.name}{row.type ? ` · ${row.type}` : ''}</option>)}
            </select>
          </label>}
        </div>
        {selectedWeapon ? <WeaponTrend snapshots={snapshots} selected={selectedWeapon}/>
          : <p className="text-sm text-dim">No weapon values were reported in the saved snapshots for this soldier.</p>}
      </>}
    <Link className="btn" to={`/${game}/analyst`}>Open Combat Analyst</Link>
  </Panel>;
}
