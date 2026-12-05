import { AccountForm, accountRequest } from './account';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { useSettings } from './provider';
import { type Game } from '../lib/games';
import { MessageCircle, X, Send, Users, Shield } from 'lucide-react';
import { useProfile } from '../queries/players';
function messageContent(body: string) {
    return body.split(/(https?:\/\/[^\s<>]+)/g).map((part, index) => {
        if (index % 2 === 0) return part;
        try {
            const link = new URL(part);
            if (link.origin === window.location.origin && !link.username && !link.password &&
                !link.search && !link.hash && /^\/(bf4|bf6)\/community\/event\/[a-f0-9-]{36}$/.test(link.pathname)) {
                return <Link key={index} className="underline" to={link.pathname}>View Squad Night</Link>;
            }
        } catch { /* Leave malformed URLs as message text. */ }
        return part;
    });
}
type Member = {
    id: string;
    handle: string;
    game: Game;
    profiles: Record<Game, string>;
    online: boolean;
    unread?: number;
    incoming?: boolean;
};
type State = {
    authenticated: boolean;
    me: Member | null;
    friends: Member[];
    requests: Member[];
    blocked: Member[];
};
type Message = {
    seq: number;
    sender: string;
    recipient: string;
    body: string;
    created: number;
};
async function api<T>(query = '', body?: unknown): Promise<T> {
    const r = await fetch('/api/community' + query, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json() as T & {
        error?: string;
    };
    if (!r.ok)
        throw new Error(data.error || 'Request failed.');
    return data;
}
const polling = (ms: number) => () => document.visibilityState === 'visible' && navigator.onLine ? ms : false as const;
export function useCommunityState() { return useQuery({ queryKey: ['community'], queryFn: () => api<State>(), refetchInterval: query => (query.state.data as State|undefined)?.authenticated ? polling(15000)() : false, refetchOnWindowFocus: query => !!(query.state.data as State|undefined)?.authenticated, staleTime: 0, retry: 1 }); }
function FriendBattlelog({ name }: { name: string }) {
    const profile = useProfile('bf4', name);
    if (profile.isLoading) return <p className="text-xs text-dim">Checking public BF4 profile…</p>;
    if (profile.error || !profile.data) return <p className="text-xs text-dim">BF4 game status could not be checked.</p>;
    const p = profile.data;
    return <div className="panel p-3 text-xs"><strong>BF4 · Battlelog reported</strong><p className="text-dim mt-1">{p.online ? `${p.online.serverName} · ${p.online.map} · ${p.online.mode}` : 'No active server reported by Battlelog.'}</p>{p.online?.serverGuid && <Link className="inline-block mt-2 text-accent underline" to={`/bf4/servers/${encodeURIComponent(p.online.serverGuid)}`}>View server and join options</Link>}<p className="text-dim mt-2">Public soldier name supplied by this friend. Status may change between refreshes.</p><button className="underline mt-2" onClick={() => void profile.refetch()} disabled={profile.isFetching}>Refresh status</button></div>;
}
export function CommunitySidebar({ startCollapsed = false }: { startCollapsed?: boolean }) {
    const { game } = useSettings();
    const cache = useQueryClient();
    const [open, setOpen] = useState(() => !startCollapsed && window.innerWidth >= 1280), [settings, setSettings] = useState(false), [selected, setSelected] = useState<Member | null>(null);
    const [error, setError] = useState(''), [busy, setBusy] = useState(false), [search, setSearch] = useState(''), [results, setResults] = useState<Member[]>([]), [draft, setDraft] = useState('');
    const [older, setOlder] = useState<Message[]>([]);
    const [showActivity, setShowActivity] = useState(false);
    const [notificationStatus, setNotificationStatus] = useState('');
    const previousUnread = useRef<number | null>(null);
    const nonce = useRef<{
        body: string;
        target: string;
        id: string;
    } | null>(null);
    const state = useCommunityState();
    const me = state.data?.me;
    const chat = useQuery({ queryKey: ['chat', selected?.id], queryFn: () => api<{
            messages: Message[];
            hasMore: boolean;
        }>('?target=' + selected!.id), enabled: !!selected && open, refetchInterval: polling(5000), refetchOnWindowFocus: true, staleTime: 0, retry: 1 });
    async function act(body: unknown) { setBusy(true); setError(''); try {
        await api('', body);
        await cache.invalidateQueries({ queryKey: ['community'] });
        return true;
    }
    catch (e) {
        setError((e as Error).message);
        return false;
    }
    finally {
        setBusy(false);
    } }
    useEffect(() => { if (!me)
        return; const beat = () => { if (document.visibilityState === 'visible')
        void api('', { action: 'heartbeat', game }).catch(() => { }); }; beat(); const timer = setInterval(beat, 30000); return () => clearInterval(timer); }, [me?.id, game]);
    const last = chat.data?.messages.at(-1)?.seq;
    useEffect(() => { if (selected && last && open && document.visibilityState === 'visible')
        void api('', { action: 'read', target: selected.id, seq: last }).then(() => cache.invalidateQueries({ queryKey: ['community'] })).catch(() => { }); }, [last, selected?.id, open, cache]);
    useEffect(() => { if (selected && state.data && !state.data.friends.some(f => f.id === selected.id)) {
        setSelected(null);
        setOlder([]);
    } }, [state.data, selected]);
    useEffect(()=>{const show=()=>setOpen(true);window.addEventListener('reborn:open-community',show);return ()=>window.removeEventListener('reborn:open-community',show);},[]);
    const unread = state.data?.friends.reduce((n, f) => n + (f.unread || 0), 0) || 0;
    useEffect(() => {
        if (!state.data?.authenticated) { previousUnread.current = null; return; }
        if (previousUnread.current !== null && unread > previousUnread.current && document.visibilityState !== 'visible' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try { new Notification('Battlelog Reborn', { body: 'You have a new message in Com Center.' }); } catch { /* Notifications can be blocked by the browser. */ }
        }
        previousUnread.current = unread;
    }, [unread, state.data?.authenticated]);
    async function enableNotifications() {
        if (typeof Notification === 'undefined') { setNotificationStatus('Browser notifications are unavailable.'); return; }
        try { const permission = await Notification.requestPermission(); setNotificationStatus(permission === 'granted' ? 'Notifications enabled while Reborn is open.' : 'Notifications were not enabled.'); }
        catch { setNotificationStatus('Browser notifications are unavailable.'); }
    }
    const all = [...older, ...chat.data?.messages || []].filter((m, i, a) => a.findIndex(x => x.seq === m.seq) === i).sort((a, b) => a.seq - b.seq);
    async function loadOlder() { if (!selected || !all.length)
        return; setBusy(true); try {
        const d = await api<{
            messages: Message[];
            hasMore: boolean;
        }>('?target=' + selected.id + '&before=' + all[0].seq);
        setOlder(old => [...d.messages, ...old]);
        if (!d.messages.length)
            setError('No older messages.');
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }
    return <>
  <button className="community-toggle" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="community-panel"><MessageCircle size={18}/> Com Center {unread > 0 && <b>{unread}</b>}</button>
  {open && <aside id="community-panel" className="community-panel" aria-label="Friends and chat">
   <div className="community-heading"><span><Users size={17}/> COM CENTER</span><button aria-label="Close chat" onClick={() => setOpen(false)}><X size={20}/></button></div>
   <p className="text-xs text-dim px-4 py-2 border-b border-line">BF4 · BF1 · BF6 — one friends list</p>
   <div className="community-scroll">
   {state.isPending ? <p>Connecting…</p> : state.isError ? <p role="alert">{state.error.message} <button onClick={() => state.refetch()}>Retry</button></p> : !state.data.authenticated ? <AccountForm /> : <>
   <div className="flex justify-between items-center mb-3"><strong>{me ? '@' + me.handle : 'Create your profile'}</strong>{me && <button onClick={() => { setSettings(s => !s); setSelected(null); }}>Profile</button>}</div>
   {(!me || settings) && <form className="space-y-3 mb-4" key={me?.id || 'new'} onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await act({ action: 'profile', handle: f.get('handle'), game, profiles: { bf4: f.get('bf4'), bf1: f.get('bf1'), bf6: f.get('bf6') } }))
                    setSettings(false); }}>
    <label className="block text-xs">Public Reborn handle<input name="handle" required minLength={3} maxLength={24} pattern="[a-z0-9_]+" defaultValue={me?.handle} placeholder="kiza_bf"/></label>
    <p className="text-xs text-dim">Share this exact handle so friends can find you. Lowercase letters, numbers and underscores.</p>
    {(['bf4', 'bf1', 'bf6'] as const).map(g => <label className="block text-xs" key={g}>{g.toUpperCase()} soldier name (optional)<input name={g} maxLength={40} defaultValue={me?.profiles[g] || ''}/></label>)}
    <p className="text-xs text-dim">These public names are self-reported, not verified EA account links. Never enter EA passwords or tokens.</p>
    <button className="btn-primary" disabled={busy}>Save profile</button>
   </form>}
   {me && !selected && <>
    <form className="flex gap-2 mb-4" onSubmit={async (e) => { e.preventDefault(); setError(''); try {
                    const d = await api<{
                        results: Member[];
                    }>('?q=' + encodeURIComponent(search));
                    setResults(d.results);
                    if (!d.results.length)
                        setError('No member with that exact handle.');
                }
                catch (e) {
                    setError((e as Error).message);
                } }}><input aria-label="Find Reborn friend" required minLength={3} maxLength={24} value={search} onChange={e => setSearch(e.target.value)} placeholder="Exact Reborn handle"/><button>Find</button></form>
    {results.map(m => <div key={m.id} className="social-row"><span>@{m.handle}</span><button disabled={busy || state.data.friends.some(f => f.id === m.id) || state.data.requests.some(f => f.id === m.id)} onClick={() => act({ action: 'request', target: m.id })}>Add friend</button></div>)}
    {state.data.requests.length > 0 && <h3 className="social-label">Friend requests</h3>}
    {state.data.requests.map(f => <div className="social-row" key={f.id}><span>@{f.handle}<small>{f.incoming ? 'Incoming request' : 'Awaiting acceptance'}</small></span><div>{f.incoming && <button disabled={busy} onClick={() => act({ action: 'accept', target: f.id })}>Accept</button>} <button disabled={busy} onClick={() => act({ action: 'remove', target: f.id })}>{f.incoming ? 'Decline' : 'Cancel'}</button></div></div>)}
    <h3 className="social-label">Friends · {state.data.friends.length}</h3>
    {!state.data.friends.length && <p className="text-sm text-dim">Add a friend by their Reborn handle. Both players must accept before chatting.</p>}
    {(['bf4','bf6','bf1','offline'] as const).map(group => { const members = state.data.friends.filter(f => group === 'offline' ? !f.online : f.online && f.game === group); return members.length ? <div key={group}><h4 className="social-label">{group === 'offline' ? 'Offline on Reborn' : `Browsing ${group.toUpperCase()}` } · {members.length}</h4>{members.map(f => <button key={f.id} className="social-row w-full text-left" onClick={() => { setSelected(f); setShowActivity(false); setOlder([]); setDraft(''); setError(''); }}><span><i className={f.online ? 'presence online' : 'presence'}/>@{f.handle}<small>{f.online ? 'On Reborn' : 'Offline'}</small></span><span>{f.unread ? `${f.unread} new` : 'Chat →'}</span></button>)}</div> : null; })}
    <button className="text-xs text-dim mt-3 underline" onClick={() => void enableNotifications()}>Enable message notifications</button><p role="status" className="text-xs text-dim">{notificationStatus}</p>
    {state.data.blocked.length > 0 && <details className="mt-4"><summary>Blocked members ({state.data.blocked.length})</summary>{state.data.blocked.map(f => <div key={f.id} className="social-row"><span>@{f.handle}</span><button disabled={busy} onClick={() => act({ action: 'unblock', target: f.id })}>Unblock</button></div>)}</details>}
   </>}
   {me && selected && <section className="space-y-3">
    <button onClick={() => { setSelected(null); setOlder([]); }}>← All friends</button><h3 className="text-lg">@{selected.handle}</h3>
    <div className="flex flex-wrap gap-2 text-xs">{(['bf4', 'bf1', 'bf6'] as const).filter(g => selected.profiles[g]).map(g => <Link key={g} to={`/${g}/soldier/${encodeURIComponent(selected.profiles[g])}`}>{g.toUpperCase()} profile ↗</Link>)}</div>
    {selected.profiles.bf4 && <><button className="text-xs text-accent underline" onClick={() => setShowActivity(v => !v)}>{showActivity ? 'Hide' : 'Check'} BF4 server</button>{showActivity && <FriendBattlelog name={selected.profiles.bf4}/>}</>}
    {chat.isPending ? <p>Loading messages…</p> : chat.isError ? <p role="alert">{chat.error.message}</p> : <>
    {(chat.data?.hasMore || older.length > 0) && <button disabled={busy} onClick={loadOlder}>Load older messages</button>}
    <div className="chat-messages" aria-label="Conversation">{!all.length && <p className="text-dim">Start your conversation.</p>}{all.map(m => <div key={m.seq} className={'chat-bubble ' + (m.sender === me.id ? 'mine' : '')}><p>{messageContent(m.body)}</p><time dateTime={new Date(m.created).toISOString()}>{new Date(m.created).toLocaleString()}</time></div>)}</div>
    </>}
    <form onSubmit={async (e) => { e.preventDefault(); if (!draft.trim())
                    return; const body = draft.trim(); if (!nonce.current || nonce.current.body !== body || nonce.current.target !== selected.id)
                    nonce.current = { body, target: selected.id, id: crypto.randomUUID() }; if (await act({ action: 'send', target: selected.id, body, nonce: nonce.current.id })) {
                    setDraft(current => current.trim() === body ? '' : current);
                    nonce.current = null;
                    await cache.invalidateQueries({ queryKey: ['chat', selected.id] });
                } }}>
     <label className="sr-only" htmlFor="message">Message</label><textarea id="message" rows={3} maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Message your friend…" required/><div className="flex justify-between items-center"><small className="text-dim">{draft.length}/2000</small><button className="btn-primary" disabled={busy || !draft.trim()}><Send size={14}/> Send</button></div>
    </form>
    <button className="text-xs" onClick={() => setDraft(d => d + (d ? '\n' : '') + 'Meet me here: ' + window.location.origin + window.location.pathname)}>Add current page to message</button>
    <details><summary className="text-xs text-dim">Friendship settings</summary><div className="flex gap-3 py-2 text-xs"><button disabled={busy} onClick={() => act({ action: 'remove', target: selected.id })}>Remove friend</button><button disabled={busy} onClick={() => act({ action: 'block', target: selected.id })}><Shield size={12}/> Block</button></div><p className="text-xs text-dim">Blocking removes the friendship and prevents messages. Existing history is retained.</p></details>
   </section>}
   <Link className="btn w-full mt-5" to={`/${game}/connections`}>Connected accounts · Steam friends</Link>
   <p className="text-xs text-dim mt-5">Presence means active on this portal, not in-game. Chat refreshes every 5 seconds while open. Messages are stored on the server, not end-to-end encrypted.</p>
   <details className="mt-4"><summary className="text-xs">Account security</summary><div className="mt-3"><AccountForm signedIn /></div></details>
   <button className="block text-xs mt-4" disabled={busy} onClick={async()=>{setBusy(true);try{await accountRequest({action:'logout'});setSelected(null);setOlder([]);setDraft('');cache.removeQueries({queryKey:['chat']});await cache.resetQueries();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Sign out of Reborn</button>
   </>}
   {(error || state.isError) && <p role="alert" className="text-sm text-orange-300 mt-3">{error}</p>}
   </div>
  </aside>}
 </>;
}
