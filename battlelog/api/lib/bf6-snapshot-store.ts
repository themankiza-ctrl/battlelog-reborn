import type { DB } from '../../social/service';
import type { BF6Snapshot, BF6SnapshotStore } from './bf6-feed';

export function bf6SnapshotStore(db: Pick<DB, 'prepare'>, endpoint: string, token?: string): BF6SnapshotStore {
  const scope = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([endpoint, token ?? ''])))
    .then(bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join(''));

  return {
    async load(now, cutoff) {
      const row = await db.prepare(
        'SELECT payload, fetched_at FROM bf6_portal_snapshot WHERE id=1 AND scope=? AND fetched_at>? AND fetched_at<=?',
      ).bind(await scope, cutoff, now).first();
      if (!row) return null;
      const servers: BF6Snapshot['servers'] = JSON.parse(row.payload);
      if (!Array.isArray(servers) || servers.length > 250 ||
          servers.some(server => server?.game !== 'bf6' || typeof server.id !== 'string' ||
            typeof server.name !== 'string' || !Array.isArray(server.expansions))) return null;
      return { servers, fetchedAt: row.fetched_at };
    },
    async save(snapshot) {
      await db.prepare(`INSERT INTO bf6_portal_snapshot(id,scope,fetched_at,payload) VALUES(1,?,?,?)
        ON CONFLICT(id) DO UPDATE SET scope=excluded.scope,fetched_at=excluded.fetched_at,payload=excluded.payload
        WHERE excluded.fetched_at>=bf6_portal_snapshot.fetched_at`)
        .bind(await scope, snapshot.fetchedAt, JSON.stringify(snapshot.servers)).run();
    },
  };
}
