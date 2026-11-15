import { scrypt, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { DB } from '../social/service';
export const COOKIE = '__Host-reborn_session';
const duration = 7 * 24 * 60 * 60 * 1000;
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const secret = () => randomBytes(32).toString('hex');
export class AuthError extends Error {
    constructor(public status: number, message: string) { super(message); }
}
async function derive(password: string, salt: string): Promise<Buffer> { return new Promise((resolve, reject) => scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 }, (e, key) => e ? reject(e) : resolve(key))); }
export async function hashPassword(password: string) { const salt = secret(); return `scrypt-v1$${salt}$${(await derive(password, salt)).toString('hex')}`; }
export async function verifyPassword(password: string, encoded: string) { const [version, salt, hash] = encoded.split('$'); if (version !== 'scrypt-v1' || !salt || !hash)
    return false; const actual = await derive(password, salt), expected = Buffer.from(hash, 'hex'); return expected.length === actual.length && timingSafeEqual(expected, actual); }
const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,32}$/);
const password = z.string().min(12).max(128);
export const authInput = z.discriminatedUnion('action', [
    z.object({ action: z.literal('register'), username, password, migrate: z.boolean().default(false) }),
    z.object({ action: z.literal('login'), username, password: z.string().min(1).max(128) }),
    z.object({ action: z.literal('recover'), username, code: z.string().regex(/^[a-f0-9]{64}$/), password }),
    z.object({ action: z.literal('logout') }),
    z.object({ action: z.literal('setPassword'), password }),
    z.object({ action: z.literal('changePassword'), current: z.string().min(1).max(128), password }),
]);
export function tokenFrom(headers: Headers) { const value = (headers.get('cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1); return value && /^[a-f0-9]{64}$/.test(value) ? value : null; }
export function cookie(token: string, maxAge = duration / 1000) { return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`; }
export async function session(db: DB, headers: Headers) { const token = tokenFrom(headers); if (!token)
    return null; return db.prepare('SELECT a.id,a.username,a.revision,s.steam_verified_at AS steamVerifiedAt FROM reborn_sessions s JOIN reborn_accounts a ON a.id=s.account_id AND a.revision=s.revision WHERE s.token=? AND s.expires>?').bind(digest(token), Date.now()).first(); }
export async function identity(db: DB, headers: Headers) { const account = await session(db, headers); return account ? 'reborn:' + account.id : null; }
export class Accounts {
    constructor(private db: DB) { }
    async one(sql: string, ...args: any[]) { return this.db.prepare(sql).bind(...args).first(); }
    async run(sql: string, ...args: any[]) { return this.db.prepare(sql).bind(...args).run(); }
    async limit(key: string, max: number) { const r = await this.one('INSERT INTO social_limits(id,window,count) VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count', 'auth:' + digest(key), Math.floor(Date.now() / 900000)); if (r.count > max)
        throw new AuthError(429, 'Too many attempts. Try again in 15 minutes.'); }
    async issue(account: {
        id: string;
        revision: number;
    }, previous: string | null, steamVerifiedAt: number | null = null) { const token = secret(); const statements = [this.db.prepare('DELETE FROM reborn_sessions WHERE expires<?').bind(Date.now()), this.db.prepare('INSERT INTO reborn_sessions(token,account_id,revision,expires,steam_verified_at) SELECT ?,id,revision,?,? FROM reborn_accounts WHERE id=? AND revision=?').bind(digest(token), Date.now() + duration, steamVerifiedAt, account.id, account.revision)]; if (previous)
        statements.push(this.db.prepare('DELETE FROM reborn_sessions WHERE token=?').bind(digest(previous))); await this.db.batch(statements); return cookie(token); }
    async status(headers: Headers) { const account = await session(this.db, headers); const legacy = headers.get('oai-authenticated-user-id'); const migration = legacy && headers.get('oai-authenticated-user-email') ? await this.one('SELECT handle FROM members WHERE auth_id=?', legacy) : null; const row = account ? await this.one('SELECT password FROM reborn_accounts WHERE id=?', account.id) : null; return { authenticated: !!account, username: account?.username || null, hasPassword: !!row?.password?.startsWith('scrypt-v1$'), canSetPassword: !!account?.steamVerifiedAt && Date.now()-account.steamVerifiedAt<600000 && row?.password==='steam-only', migrationHandle: account ? null : migration?.handle || null }; }
    async act(raw: unknown, headers: Headers) {
        const data = authInput.parse(raw);
        const old = tokenFrom(headers);
        if (data.action === 'logout') {
            if (old)
                await this.run('DELETE FROM reborn_sessions WHERE token=?', digest(old));
            return { body: { ok: true }, cookie: cookie('', 0) };
        }
        // CF-Connecting-IP is supplied by the hosting ingress, never by request JSON.
        await this.limit('ip:' + (headers.get('cf-connecting-ip') || 'unknown'), 40);
        if (data.action === 'changePassword' || data.action === 'setPassword') {
            const current = await session(this.db, headers);
            if (!current)
                throw new AuthError(401, 'Sign in to continue.');
            await this.limit('account:' + current.id, 10);
            const a = await this.one('SELECT * FROM reborn_accounts WHERE id=?', current.id);
            if (data.action==='setPassword') {
                if (!(a.password==='steam-only' && current.steamVerifiedAt && Date.now()-current.steamVerifiedAt<600000)) throw new AuthError(401, 'Sign out and sign back in with Steam before setting a Reborn password.');
            } else if (!await verifyPassword(data.current, a.password)) throw new AuthError(401, 'Incorrect current password.');
            const hashed = await hashPassword(data.password);
            const recovery = secret();
            const r = await this.run('UPDATE reborn_accounts SET password=?,recovery=?,revision=revision+1 WHERE id=? AND revision=?', hashed, digest(recovery), a.id, a.revision);
            if (!r.meta.changes)
                throw new AuthError(409, 'Account changed. Please sign in again.');
            await this.run('DELETE FROM reborn_sessions WHERE account_id=?', a.id);
            return { body: { ok: true, recoveryCode: recovery }, cookie: await this.issue({ id: a.id, revision: a.revision + 1 }, old) };
        }
        await this.limit('username:' + data.username, 10);
        const a = await this.one('SELECT * FROM reborn_accounts WHERE username=?', data.username);
        if (data.action === 'register') {
            if (a)
                throw new AuthError(409, 'Choose another login name.');
            const accountId = crypto.randomUUID(), recovery = secret(), hashed = await hashPassword(data.password);
            const statements = [this.db.prepare('INSERT INTO reborn_accounts(id,username,password,recovery,revision,created) VALUES(?,?,?,?,1,?)').bind(accountId, data.username, hashed, digest(recovery), Date.now())];
            if (data.migrate) {
                const legacy = headers.get('oai-authenticated-user-id');
                if (!legacy || !headers.get('oai-authenticated-user-email'))
                    throw new AuthError(403, 'Existing profile ownership could not be verified.');
                const member = await this.one('SELECT id FROM members WHERE auth_id=?', legacy);
                if (!member)
                    throw new AuthError(409, 'Existing profile is unavailable.');
                statements.push(this.db.prepare('UPDATE members SET auth_id=? WHERE auth_id=?').bind('reborn:' + accountId, legacy));
                statements.push(this.db.prepare('UPDATE favorites SET client_id=? WHERE client_id=?').bind('account:reborn:' + accountId, 'account:' + legacy));
            }
            try {
                await this.db.batch(statements);
            }
            catch (e) {
                if (String(e).includes('UNIQUE'))
                    throw new AuthError(409, 'Choose another login name.');
                throw e;
            }
            return { body: { ok: true, recoveryCode: recovery }, cookie: await this.issue({ id: accountId, revision: 1 }, old) };
        }
        if (data.action === 'login') {
            // Equal-cost verification for unknown users prevents a cheap timing oracle.
            const valid = await verifyPassword(data.password, a?.password || 'scrypt-v1$0000000000000000000000000000000000000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000');
            if (!a || !valid)
                throw new AuthError(401, 'Incorrect login name or password.');
            return { body: { ok: true }, cookie: await this.issue(a, old) };
        }
        if (!a || digest(data.code) !== a.recovery)
            throw new AuthError(401, 'Incorrect login name or recovery code.');
        const hashed = await hashPassword(data.password), recovery = secret();
        const r = await this.run('UPDATE reborn_accounts SET password=?,recovery=?,revision=revision+1 WHERE id=? AND recovery=?', hashed, digest(recovery), a.id, digest(data.code));
        if (!r.meta.changes)
            throw new AuthError(401, 'This recovery code has already been used.');
        await this.run('DELETE FROM reborn_sessions WHERE account_id=?', a.id);
        return { body: { ok: true, recoveryCode: recovery }, cookie: await this.issue({ id: a.id, revision: a.revision + 1 }, old) };
    }
}
