import { createHash, sign } from 'node:crypto';
import { publicPin } from '../../runtime/launcher-keys.mjs';
import { z } from 'zod';
import type { DB } from '../social/service';
export class LauncherError extends Error {
    constructor(public status: number, message: string) { super(message); }
}
const input = z.discriminatedUnion('action', [
    z.object({ action: z.literal('pair'), device: z.string().uuid(), challenge: z.string().regex(/^[a-f0-9]{64}$/), name: z.string().trim().min(1).max(40) }).strict(),
    z.object({ action: z.literal('launch'), device: z.string().uuid(), game: z.literal('bf4'), store: z.enum(['ea', 'steam']).default('steam') }).strict(),
    z.object({ action: z.literal('join'), device: z.string().uuid(), game: z.literal('bf4'), store: z.literal('ea'), server: z.string().uuid().transform(s => s.toLowerCase()) }).strict(),
    z.object({ action: z.literal('direct-join'), device: z.string().uuid(), game: z.literal('bf4'),
        gameId: z.string().regex(/^[1-9][0-9]{0,19}$/).refine(id => id.length < 20 || id <= '18446744073709551615') }).strict(),
    z.object({ action: z.literal('revoke'), device: z.string().uuid() }).strict(),
]);
export type Account = {
    id: string;
    username: string;
    revision: number;
};
export class LauncherService {
    constructor(private db: DB, private account: Account, private key: string | undefined, private origin: string) { }
    async list() { const rows = await this.db.prepare('SELECT id,name,created,revision FROM launcher_devices WHERE account_id=? AND revoked=0 ORDER BY created DESC LIMIT 10').bind(this.account.id).all(); return { devices: rows.results.map((d: any) => ({ ...d, needsPairing: d.revision !== this.account.revision })), supportedGames: ['bf4'], supportedStores: ['ea', 'steam'], joinGames: ['bf4'], minimumJoinVersion: '0.4.0', configured: !!this.key }; }
    ticket(action: 'pair' | 'launch' | 'direct-join', device: string, proof: string, options: { store?: 'ea' | 'steam'; server?: string; gameId?: string } = {}) { if (!this.key)
        throw new LauncherError(503, 'Launcher signing is not configured.'); const issued = Date.now(); const payload = { kid: publicPin(this.key).kid, v: action === 'direct-join' ? 3 : action === 'pair' ? 1 : 2, action, device, proof, ...options, game: 'bf4', account: this.account.id, username: this.account.username, site: this.origin, issued, expires: issued + 60000, nonce: crypto.randomUUID() }; const body = Buffer.from(JSON.stringify(payload)).toString('base64url'); const signature = sign('RSA-SHA256', Buffer.from(body), this.key).toString('base64url'); return { url: `reborn://ticket/${body}.${signature}`, expires: payload.expires }; }
    async act(raw: unknown) {
        const data = input.parse(raw);
        const account = this.account;
        const r = await this.db.prepare('INSERT INTO social_limits(id,window,count) VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count').bind('launcher:' + account.id, Math.floor(Date.now() / 60000)).first();
        if (r.count > 20)
            throw new LauncherError(429, 'Too many launcher requests. Try again in a minute.');
        if (data.action === 'revoke') {
            await this.db.prepare('UPDATE launcher_devices SET revoked=1 WHERE id=? AND account_id=?').bind(data.device, account.id).run();
            return { ok: true };
        }
        if (data.action === 'pair') {
            const proof = createHash('sha256').update(data.challenge).digest('hex');
            const ticket = this.ticket('pair', data.device, proof);
            const existing = await this.db.prepare('SELECT account_id,proof,revoked FROM launcher_devices WHERE id=?').bind(data.device).first();
            if (existing) {
                if (existing.account_id !== account.id || existing.proof !== proof || existing.revoked)
                    throw new LauncherError(409, 'Device already registered. Use Unpair in the launcher and start again.');
                await this.db.prepare('UPDATE launcher_devices SET name=?,revision=? WHERE id=? AND account_id=? AND revoked=0').bind(data.name, account.revision, data.device, account.id).run();
            }
            else {
                const result = await this.db.prepare('INSERT OR IGNORE INTO launcher_devices(id,account_id,revision,name,proof,created,revoked) SELECT ?,?,?,?,?,?,0 WHERE (SELECT count(*) FROM launcher_devices WHERE account_id=? AND revoked=0)<10').bind(data.device, account.id, account.revision, data.name, proof, Date.now(), account.id).run();
                if (!result.meta.changes)
                    throw new LauncherError(409, 'Device limit reached or device already registered. Revoke an old device and retry.');
            }
            return ticket;
        }
        const device = await this.db.prepare('SELECT proof FROM launcher_devices WHERE id=? AND account_id=? AND revision=? AND revoked=0').bind(data.device, account.id, account.revision).first();
        if (!device)
            throw new LauncherError(403, 'Device unavailable. Pair it again or choose another device.');
        if (data.action === 'direct-join') return this.ticket(data.action, data.device, device.proof, { gameId: data.gameId });
        if (data.action === 'join') throw new LauncherError(410, 'Open the server in Reborn and choose Join server for a direct join.');
        return this.ticket(data.action, data.device, device.proof, { store: data.store });
    }
}
