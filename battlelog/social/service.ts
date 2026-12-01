import { z } from 'zod';
import { parseBf4ServerUrl } from './bf4-server';

const eventGame = z.enum(['bf4', 'bf6']);
const portalCode = z.string().trim().regex(/^[A-Za-z0-9-]{1,40}$/).optional();
const eventServer = z.discriminatedUnion('game', [
    z.object({
        game: z.literal('bf4'), name: z.string().trim().min(1).max(120),
        url: z.string().trim().max(2048).transform((value, ctx) => {
            const serverId = parseBf4ServerUrl(value);
            if (serverId) return serverId;
            ctx.addIssue({ code: 'custom', message: 'Use an official BF4 PC Battlelog server link.' });
            return z.NEVER;
        }),
    }).transform(({ url, ...server }) => ({ ...server, serverId: url })),
    z.object({
        game: z.literal('bf6'), name: z.string().trim().min(1).max(120),
        experienceCode: portalCode, joinCode: portalCode,
    }),
]);
export type EventServer = z.infer<typeof eventServer>;
type EventRecord = {
    id: string; game: 'bf4' | 'bf6'; title: string; description: string;
    owner: string; ownerHandle: string; starts: number; attending: number; joined: number;
    groupId: string | null; groupName: string | null; primaryServer: string | null; backupServer: string | null;
};

const eventSelect = `SELECT e.id,e.game,e.title,e.description,e.owner,e.starts,m.handle ownerHandle,
    g.id groupId,g.name groupName,e.primary_server primaryServer,e.backup_server backupServer,
    (SELECT count(*) FROM community_event_rsvps r WHERE r.event_id=e.id) attending,
    EXISTS(SELECT 1 FROM community_event_rsvps r WHERE r.event_id=e.id AND r.member_id=?) joined
    FROM community_events e JOIN members m ON m.id=e.owner LEFT JOIN community_groups g ON g.id=e.group_id`;
const eventVisible = `NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=e.owner) OR (owner=e.owner AND target=?))`;
function showEvent(event: EventRecord) {
    return { ...event,
        primaryServer: event.primaryServer ? JSON.parse(event.primaryServer) as EventServer : null,
        backupServer: event.backupServer ? JSON.parse(event.backupServer) as EventServer : null,
    };
}
export type CommunityEvent = ReturnType<typeof showEvent>;
export type DB = {
    prepare(sql: string): any;
    batch(statements: any[]): Promise<any[]>;
};
const game = z.enum(['bf4', 'bf1', 'bf6']);
const id = z.string().uuid();
export const payload = z.discriminatedUnion('action', [
    z.object({ action: z.literal('profile'), handle: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/), game, profiles: z.object({ bf4: z.string().trim().max(40), bf1: z.string().trim().max(40), bf6: z.string().trim().max(40) }) }),
    z.object({ action: z.literal('heartbeat'), game }),
    z.object({ action: z.enum(['request', 'accept', 'remove', 'block', 'unblock']), target: id }),
    z.object({ action: z.literal('send'), target: id, body: z.string().trim().min(1).max(2000), nonce: id }),
    z.object({ action: z.literal('read'), target: id, seq: z.number().int().nonnegative() }),
    z.object({ action: z.literal('group-create'), game: z.enum(['bf4','bf6']), name: z.string().trim().min(3).max(48), description: z.string().trim().max(280) }),
    z.object({ action: z.enum(['group-join','group-leave','group-delete','event-join','event-leave','event-delete']), target: id }),
    z.object({
        action: z.literal('event-create'), game: eventGame, title: z.string().trim().min(3).max(70),
        description: z.string().trim().max(500), starts: z.number().int(),
        groupId: id.optional(), primaryServer: eventServer.optional(), backupServer: eventServer.optional(),
    }),
    z.object({ action: z.literal('save-preferences'), theme: z.string().regex(/^[a-z0-9_-]{1,64}$/), performance: z.boolean(), dim: z.number().int().min(20).max(90) }),
]);
export class SocialError extends Error {
    constructor(public status: number, message: string) { super(message); }
}
export const pair = (a: string, b: string) => [a, b].sort().join(':');
const publicMember = (m: any) => ({ id: m.id, handle: m.handle, game: m.game, profiles: JSON.parse(m.profiles), online: Date.now() - m.last_seen < 90000 });
export class Community {
    constructor(private db: DB, private authId: string) { }
    async one(sql: string, ...args: any[]) { return this.db.prepare(sql).bind(...args).first(); }
    async rows(sql: string, ...args: any[]) { return (await this.db.prepare(sql).bind(...args).all()).results; }
    async run(sql: string, ...args: any[]) { return this.db.prepare(sql).bind(...args).run(); }
    async me(required = true) { const m = await this.one('SELECT * FROM members WHERE auth_id=?', this.authId); if (!m && required)
        throw new SocialError(409, 'Create your Reborn profile first.'); return m; }
    async allowed(a: string, b: string) {
        const f = await this.one("SELECT pair FROM friendships WHERE pair=? AND status='accepted' AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?))", pair(a, b), a, b, b, a);
        if (!f)
            throw new SocialError(403, 'Chat is available only to accepted, unblocked friends.');
    }
    async read(url: URL) {
        const me = await this.me(false);
        if (!me)
            return { authenticated: true, me: null, friends: [], requests: [], blocked: [] };
        if (url.searchParams.has('preferences')) {
            const preferences = await this.one('SELECT theme,performance,dim,updated FROM community_preferences WHERE member_id=?',me.id);
            return {preferences: preferences || null};
        }
        if (url.searchParams.has('event')) {
            const eventId = id.parse(url.searchParams.get('event'));
            const event = await this.one(`${eventSelect} WHERE e.id=? AND ${eventVisible}`, me.id, eventId, me.id, me.id);
            if (!event) throw new SocialError(404, 'Event not found.');
            return { me: me.id, event: showEvent(event) };
        }
        if (url.searchParams.has('group')) {
            const groupId = id.parse(url.searchParams.get('group'));
            const group = await this.one(`SELECT g.id,g.game,g.name,g.description,g.owner,m.handle ownerHandle,
                EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.member_id=?) joined
                FROM community_groups g JOIN members m ON m.id=g.owner WHERE g.id=?
                AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=g.owner) OR (owner=g.owner AND target=?))`, me.id,groupId,me.id,me.id);
            if (!group) throw new SocialError(404, 'Group not found.');
            const events = await this.rows(`${eventSelect} WHERE e.group_id=? AND e.starts>=? AND ${eventVisible}
                ORDER BY e.starts ASC LIMIT 100`, me.id, groupId, Date.now()-3600000, me.id, me.id);
            if (!group.joined) return {me:me.id,group,roster:[],events:events.map(showEvent)};
            const roster = await this.rows(`SELECT m.id,m.handle,m.game,m.profiles,m.last_seen FROM community_group_members gm
                JOIN members m ON m.id=gm.member_id WHERE gm.group_id=?
                AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=m.id) OR (owner=m.id AND target=?))
                ORDER BY gm.joined ASC LIMIT 100`,groupId,me.id,me.id);
            return {me:me.id,group,roster:roster.map(publicMember),events:events.map(showEvent)};
        }
        if (url.searchParams.get('hub') === '1') {
            const g = z.enum(['bf4','bf6']).parse(url.searchParams.get('game'));
            const groups = await this.rows(`SELECT g.id,g.game,g.name,g.description,g.owner,g.created,m.handle ownerHandle,
                (SELECT count(*) FROM community_group_members gm WHERE gm.group_id=g.id) memberCount,
                EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.member_id=?) joined
                FROM community_groups g JOIN members m ON m.id=g.owner WHERE g.game=?
                AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=g.owner) OR (owner=g.owner AND target=?))
                ORDER BY g.created DESC LIMIT 100`, me.id, g, me.id, me.id);
            const events = await this.rows(`${eventSelect} WHERE e.game=? AND e.starts>=? AND ${eventVisible}
                ORDER BY e.starts ASC LIMIT 100`, me.id, g, Date.now()-3600000, me.id, me.id);
            return { me: me.id, groups, events: events.map(showEvent) };
        }
        const target = url.searchParams.get('target');
        if (target) {
            id.parse(target);
            await this.allowed(me.id, target);
            const before = z.coerce.number().int().positive().parse(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER);
            const messages = await this.rows('SELECT seq,sender,recipient,body,created FROM messages WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND seq<? ORDER BY seq DESC LIMIT 51', me.id, target, target, me.id, before);
            return { messages: messages.slice(0, 50).reverse(), hasMore: messages.length > 50 };
        }
        const query = url.searchParams.get('q');
        if (query !== null) {
            const q = z.string().regex(/^[a-z0-9_]{3,24}$/).parse(query.trim().toLowerCase());
            const m = await this.one('SELECT * FROM members WHERE handle=? AND id!=? AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=members.id) OR (owner=members.id AND target=?))', q, me.id, me.id, me.id);
            return { results: m ? [publicMember(m)] : [] };
        }
        const relations = await this.rows('SELECT f.*,m.id,m.handle,m.game,m.profiles,m.last_seen FROM friendships f JOIN members m ON m.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END WHERE (f.sender=? OR f.recipient=?) AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=m.id) OR (owner=m.id AND target=?))', me.id, me.id, me.id, me.id, me.id);
        const unread = await this.rows('SELECT sender,count(*) count FROM messages WHERE recipient=? AND seq>COALESCE((SELECT last_seq FROM chat_reads WHERE pair=? || messages.sender),0) GROUP BY sender', me.id, me.id + ':');
        const blocked = await this.rows('SELECT m.id,m.handle FROM blocks b JOIN members m ON m.id=b.target WHERE b.owner=?', me.id);
        return { authenticated: true, me: publicMember(me), friends: relations.filter((f: any) => f.status === 'accepted').map((m: any) => ({ ...publicMember(m), unread: unread.find((u: any) => u.sender === m.id)?.count || 0 })), requests: relations.filter((f: any) => f.status === 'pending').map((m: any) => ({ ...publicMember(m), incoming: m.recipient === me.id })), blocked };
    }
    async mutate(raw: unknown) {
        const data = payload.parse(raw);
        const now = Date.now();
        // Durable fixed-window per-account rate limit; no client-supplied owner identity.
        const limit = await this.one('INSERT INTO social_limits(id,window,count) VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count', this.authId, Math.floor(now / 60000));
        if (limit.count > 90)
            throw new SocialError(429, 'Too many requests. Try again in a minute.');
        const me = await this.me(data.action !== 'profile');
        if (data.action === 'profile') {
            const used = await this.one('SELECT id FROM members WHERE handle=? AND auth_id!=?', data.handle, this.authId);
            if (used)
                throw new SocialError(409, 'That handle is already in use.');
            try {
                await this.run('INSERT INTO members(id,auth_id,handle,game,profiles,last_seen) VALUES(?,?,?,?,?,?) ON CONFLICT(auth_id) DO UPDATE SET handle=excluded.handle,game=excluded.game,profiles=excluded.profiles,last_seen=excluded.last_seen', crypto.randomUUID(), this.authId, data.handle, data.game, JSON.stringify(data.profiles), now);
            }
            catch (e) {
                if (String(e).includes('UNIQUE'))
                    throw new SocialError(409, 'That handle is already in use.');
                throw e;
            }
            return { ok: true };
        }
        if (data.action === 'heartbeat') {
            await this.run('UPDATE members SET last_seen=?,game=? WHERE id=?', now, data.game, me.id);
            return { ok: true };
        }
        if (data.action === 'save-preferences') {
            await this.run('INSERT INTO community_preferences(member_id,theme,performance,dim,updated) VALUES(?,?,?,?,?) ON CONFLICT(member_id) DO UPDATE SET theme=excluded.theme,performance=excluded.performance,dim=excluded.dim,updated=excluded.updated',me.id,data.theme,data.performance?1:0,data.dim,now);
            return {ok:true};
        }
        if (data.action === 'group-create') {
            const n = await this.one('SELECT count(*) count FROM community_groups WHERE owner=?', me.id);
            if (n.count >= 3) throw new SocialError(429, 'You can create up to three groups.');
            const groupId = crypto.randomUUID();
            await this.db.batch([
                this.db.prepare('INSERT INTO community_groups(id,owner,game,name,description,created) VALUES(?,?,?,?,?,?)').bind(groupId,me.id,data.game,data.name,data.description,now),
                this.db.prepare('INSERT INTO community_group_members(id,group_id,member_id,joined) VALUES(?,?,?,?)').bind(groupId+':'+me.id,groupId,me.id,now),
            ]);
            return {ok:true,id:groupId};
        }
        if (data.action === 'event-create') {
            if (data.starts < now || data.starts > now + 90*86400000) throw new SocialError(400, 'Choose a future time within 90 days.');
            if (data.backupServer && !data.primaryServer) throw new SocialError(400, 'Choose a primary server before adding a backup.');
            if (data.primaryServer && data.primaryServer.game !== data.game ||
                data.backupServer && data.backupServer.game !== data.game) {
                throw new SocialError(400, 'The selected servers must match the event game.');
            }
            if (data.primaryServer?.game === 'bf4' && data.backupServer?.game === 'bf4' &&
                data.primaryServer.serverId === data.backupServer.serverId) {
                throw new SocialError(400, 'Choose a different backup server.');
            }
            const eventId = crypto.randomUUID();
            const groupId = data.groupId ?? null;
            const inserted = await this.run(`INSERT INTO community_events
                (id,owner,game,title,description,starts,created,group_id,primary_server,backup_server)
                SELECT ?,?,?,?,?,?,?,?,?,?
                WHERE (? IS NULL OR EXISTS(SELECT 1 FROM community_groups WHERE id=? AND owner=? AND game=?))
                  AND (SELECT count(*) FROM community_events WHERE owner=? AND starts>=?)<5`,
                eventId, me.id, data.game, data.title, data.description, data.starts, now, groupId,
                data.primaryServer ? JSON.stringify(data.primaryServer) : null,
                data.backupServer ? JSON.stringify(data.backupServer) : null,
                groupId, groupId, me.id, data.game, me.id, now);
            if (!inserted.meta.changes) {
                if (groupId && !await this.one('SELECT id FROM community_groups WHERE id=? AND owner=? AND game=?', groupId, me.id, data.game)) {
                    throw new SocialError(403, 'Choose a group you organize for this game.');
                }
                throw new SocialError(429, 'You can have up to five upcoming events.');
            }
            return {ok:true,id:eventId};
        }
        if (data.action.startsWith('group-') || data.action.startsWith('event-')) {
            const action = data as Extract<typeof data, { target: string }>;
            const isGroup = action.action.startsWith('group-');
            const table = isGroup ? 'community_groups' : 'community_events';
            const owner = await this.one(`SELECT owner FROM ${table} WHERE id=?`, action.target);
            if (!owner) throw new SocialError(404, 'Not found.');
            if (action.action.endsWith('-delete')) {
                if (owner.owner !== me.id) throw new SocialError(403, 'Only the creator can delete this.');
                const children = isGroup ? 'community_group_members' : 'community_event_rsvps';
                const column = isGroup ? 'group_id' : 'event_id';
                const statements = isGroup ? [this.db.prepare('DELETE FROM analyst_challenge_members WHERE challenge_id IN (SELECT id FROM analyst_challenges WHERE group_id=?)').bind(action.target),this.db.prepare('DELETE FROM analyst_challenges WHERE group_id=?').bind(action.target)] : [];
                statements.push(this.db.prepare(`DELETE FROM ${children} WHERE ${column}=?`).bind(action.target),this.db.prepare(`DELETE FROM ${table} WHERE id=? AND owner=?`).bind(action.target,me.id));
                await this.db.batch(statements);
                return {ok:true};
            }
            const children = isGroup ? 'community_group_members' : 'community_event_rsvps';
            const column = isGroup ? 'group_id' : 'event_id';
            if (action.action.endsWith('-leave')) {
                if (isGroup && owner.owner === me.id) throw new SocialError(409, 'The creator can delete the group instead.');
                await this.run(`DELETE FROM ${children} WHERE ${column}=? AND member_id=?`,action.target,me.id);
                return {ok:true};
            }
            if (await this.one('SELECT pair FROM blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?)',me.id,owner.owner,owner.owner,me.id)) throw new SocialError(403,'This interaction is unavailable.');
            if (!isGroup) {
                const event = await this.one('SELECT starts FROM community_events WHERE id=?',action.target);
                if (!event || event.starts < now) throw new SocialError(409, 'This event has already started.');
            }
            const timeColumn = isGroup ? 'joined' : 'created';
            await this.run(`INSERT OR IGNORE INTO ${children}(id,${column},member_id,${timeColumn}) SELECT ?,?,?,? WHERE (SELECT count(*) FROM ${children} WHERE ${column}=?)<100 AND EXISTS(SELECT 1 FROM ${table} WHERE id=?) AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?))`,action.target+':'+me.id,action.target,me.id,now,action.target,action.target,me.id,owner.owner,owner.owner,me.id);
            if (!await this.one(`SELECT id FROM ${children} WHERE ${column}=? AND member_id=?`,action.target,me.id)) throw new SocialError(409, 'Unable to join. It may be full or unavailable.');
            return {ok:true};
        }
        if (data.target === me.id)
            throw new SocialError(400, 'Choose another member.');
        const target = await this.one('SELECT id FROM members WHERE id=?', data.target);
        if (!target)
            throw new SocialError(404, 'Member not found.');
        const p = pair(me.id, target.id);
        if (data.action === 'block') {
            await this.db.batch([this.db.prepare('INSERT OR IGNORE INTO blocks(pair,owner,target) VALUES(?,?,?)').bind(me.id + ':' + target.id, me.id, target.id), this.db.prepare('DELETE FROM friendships WHERE pair=?').bind(p)]);
            return { ok: true };
        }
        if (data.action === 'unblock') {
            await this.run('DELETE FROM blocks WHERE owner=? AND target=?', me.id, target.id);
            return { ok: true };
        }
        if (data.action === 'remove') {
            await this.run('DELETE FROM friendships WHERE pair=? AND (sender=? OR recipient=?)', p, me.id, me.id);
            return { ok: true };
        }
        if (await this.one('SELECT pair FROM blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?)', me.id, target.id, target.id, me.id))
            throw new SocialError(403, 'This interaction is unavailable.');
        if (data.action === 'request') {
            await this.run("INSERT OR IGNORE INTO friendships(pair,sender,recipient,status,created) SELECT ?,?,?,'pending',? WHERE NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?))", p, me.id, target.id, now, me.id, target.id, target.id, me.id);
            return { ok: true };
        }
        if (data.action === 'accept') {
            const r = await this.run("UPDATE friendships SET status='accepted' WHERE pair=? AND recipient=? AND status='pending'", p, me.id);
            if (!r.meta.changes)
                throw new SocialError(409, 'No incoming request to accept.');
            return { ok: true };
        }
        await this.allowed(me.id, target.id);
        if (data.action === 'read') {
            await this.run('INSERT INTO chat_reads(pair,last_seq) VALUES(?,?) ON CONFLICT(pair) DO UPDATE SET last_seq=MAX(last_seq,excluded.last_seq)', me.id + ':' + target.id, data.seq);
            return { ok: true };
        }
        if (data.action === 'send') {
            const nonce = me.id + ':' + data.nonce;
            // Repeat authorization inside the INSERT so a concurrent block/removal cannot slip through.
            await this.run("INSERT OR IGNORE INTO messages(sender,recipient,body,nonce,created) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM friendships WHERE pair=? AND status='accepted') AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?))", me.id, target.id, data.body, nonce, now, p, me.id, target.id, target.id, me.id);
            const sent = await this.one('SELECT seq FROM messages WHERE nonce=? AND recipient=?', nonce, target.id);
            if (!sent)
                throw new SocialError(403, 'Message was not sent.');
            return { ok: true, seq: sent.seq };
        }
    }
}
