import { z } from 'zod';
import type { DB } from '../../social/service';
import { bf6ServerRowSchema, type BF6Snapshot, type BF6SnapshotStore } from './bf6-feed';

const bf6SnapshotSchema = z.array(bf6ServerRowSchema).max(250);

export function bf6SnapshotStore(db: Pick<DB, 'prepare'>, endpoint: string, token?: string): BF6SnapshotStore {
  const scope = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([endpoint, token ?? ''])))
    .then(bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join(''));

  return {
    async load(now, cutoff) {
      const row = await db.prepare(
        'SELECT payload, fetched_at FROM bf6_portal_snapshot WHERE id=1 AND scope=? AND fetched_at>? AND fetched_at<=?',
      ).bind(await scope, cutoff, now).first();
      if (!row) return null;
      let raw: unknown;
      try { raw = JSON.parse(row.payload); } catch { return null; }
      const parsed = bf6SnapshotSchema.safeParse(raw);
      if (!parsed.success) return null;
      return { servers: parsed.data as BF6Snapshot['servers'], fetchedAt: row.fetched_at };
    },
    async save(snapshot) {
      await db.prepare(`INSERT INTO bf6_portal_snapshot(id,scope,fetched_at,payload) VALUES(1,?,?,?)
        ON CONFLICT(id) DO UPDATE SET scope=excluded.scope,fetched_at=excluded.fetched_at,payload=excluded.payload
        WHERE excluded.fetched_at>=bf6_portal_snapshot.fetched_at`)
        .bind(await scope, snapshot.fetchedAt, JSON.stringify(snapshot.servers)).run();
    },
  };
}
