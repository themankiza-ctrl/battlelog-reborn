import { t, tMessage, dateLocale } from '../lib/i18n';
import { AccountForm, accountRequest } from './account';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { useSettings } from './provider';
import { type Game } from '../lib/games';
import { MessageCircle, X, Send, Users, Shield } from 'lucide-react';
import { useProfile } from '../queries/players';
import { api, polling, useCommunityState, type Member, type Message } from '../queries/community';
function messageContent(body: string) {
    return body.split(/(https?:\/\/[^\s<>]+)/g).map((part, index) => {
        if (index % 2 === 0) return part;
        try {
            const link = new URL(part);
            if (link.origin === window.location.origin && !link.username && !link.password &&
                !link.search && !link.hash && /^\/(bf4|bf6)\/community\/event\/[a-f0-9-]{36}$/.test(link.pathname)) {
                return <Link key={index} className="underline" to={link.pathname}>{t("View Squad Night")}</Link>;
            }
        } catch { /* Leave malformed URLs as message text. */ }
        return part;
    });
}
function FriendBattlelog({ name }: { name: string }) {
    const profile = useProfile('bf4', name);
    if (profile.isLoading) return <p className="text-xs text-dim">{t("Checking public BF4 profile…")}</p>;
    if (profile.error || !profile.data) return <p className="text-xs text-dim">{t("BF4 game status could not be checked.")}</p>;
    const p = profile.data;
    return <div className="panel p-3 text-xs"><strong>{t("BF4 · Battlelog reported")}</strong><p className="text-dim mt-1">{p.online ? `${p.online.serverName} · ${p.online.map} · ${p.online.mode}` : t("No active server reported by Battlelog.")}</p>{p.online?.serverGuid && <Link className="inline-block mt-2 text-accent underline" to={`/bf4/servers/${encodeURIComponent(p.online.serverGuid)}`}>{t("View server and join options")}</Link>}<p className="text-dim mt-2">{t("Public soldier name supplied by this friend. Status may change between refreshes.")}</p><button className="underline mt-2" onClick={() => void profile.refetch()} disabled={profile.isFetching}>{t("Refresh status")}</button></div>;
}
export function CommunitySidebar() {
    const { game } = useSettings();
    const cache = useQueryClient();
    const [open, setOpen] = useState(() => window.innerWidth >= 1280), [settings, setSettings] = useState(false), [selected, setSelected] = useState<Member | null>(null);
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
        setError(tMessage((e as Error).message));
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
            try { new Notification(t("Battlelog Reborn"), { body: t("You have a new message in Com Center.") }); } catch { /* Notifications can be blocked by the browser. */ }
        }
        previousUnread.current = unread;
    }, [unread, state.data?.authenticated]);
    async function enableNotifications() {
        if (typeof Notification === 'undefined') { setNotificationStatus(t("Browser notifications are unavailable.")); return; }
        try { const permission = await Notification.requestPermission(); setNotificationStatus(permission === 'granted' ? t("Notifications enabled while Reborn is open.") : t("Notifications were not enabled.")); }
        catch { setNotificationStatus(t("Browser notifications are unavailable.")); }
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
            setError(t("No older messages."));
    }
    catch (e) {
        setError(tMessage((e as Error).message));
    }
    finally {
        setBusy(false);
    } }
    return <>
  <button className="community-toggle" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="community-panel"><MessageCircle size={18}/>{" "}{t("Com Center")}{" "}{unread > 0 && <b>{unread}</b>}</button>
  {open && <aside id="community-panel" className="community-panel" aria-label={t("Friends and chat")}>
   <div className="community-heading"><span><Users size={17}/>{" "}{t("COM CENTER")}</span><button aria-label={t("Close chat")} onClick={() => setOpen(false)}><X size={20}/></button></div>
   <p className="text-xs text-dim px-4 py-2 border-b border-line">{t("BF4 · BF1 · BF6 — one friends list")}</p>
   <div className="community-scroll">
   {state.isPending ? <p>{t("Connecting…")}</p> : state.isError ? <p role="alert">{tMessage(state.error.message)} <button onClick={() => state.refetch()}>{t("Retry")}</button></p> : !state.data.authenticated ? <AccountForm /> : <>
   <div className="flex justify-between items-center mb-3"><strong>{me ? '@' + me.handle : t("Create your profile")}</strong>{me && <button onClick={() => { setSettings(s => !s); setSelected(null); }}>{t("Profile")}</button>}</div>
   {(!me || settings) && <form className="space-y-3 mb-4" key={me?.id || 'new'} onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await act({ action: 'profile', handle: f.get('handle'), game, profiles: { bf4: f.get('bf4'), bf1: f.get('bf1'), bf6: f.get('bf6') } }))
                    setSettings(false); }}>
    <label className="block text-xs">{t("Public Reborn handle")}<input name="handle" required minLength={3} maxLength={24} pattern="[a-z0-9_]+" defaultValue={me?.handle} placeholder={t("kiza_bf")}/></label>
    <p className="text-xs text-dim">{t("Share this exact handle so friends can find you. Lowercase letters, numbers and underscores.")}</p>
    {(['bf4', 'bf1', 'bf6'] as const).map(g => <label className="block text-xs" key={g}>{t("{0} soldier name (optional)", g.toUpperCase())}<input name={g} maxLength={40} defaultValue={me?.profiles[g] || ''}/></label>)}
    <p className="text-xs text-dim">{t("These public names are self-reported, not verified EA account links. Never enter EA passwords or tokens.")}</p>
    <button className="btn-primary" disabled={busy}>{t("Save profile")}</button>
   </form>}
   {me && !selected && <>
    <form className="flex gap-2 mb-4" onSubmit={async (e) => { e.preventDefault(); setError(''); try {
                    const d = await api<{
                        results: Member[];
                    }>('?q=' + encodeURIComponent(search));
                    setResults(d.results);
                    if (!d.results.length)
                        setError(t("No member with that exact handle."));
                }
                catch (e) {
                    setError(tMessage((e as Error).message));
                } }}><input aria-label={t("Find Reborn friend")} required minLength={3} maxLength={24} value={search} onChange={e => setSearch(e.target.value)} placeholder={t("Exact Reborn handle")}/><button>{t("Find")}</button></form>
    {results.map(m => <div key={m.id} className="social-row"><span>@{m.handle}</span><button disabled={busy || state.data.friends.some(f => f.id === m.id) || state.data.requests.some(f => f.id === m.id)} onClick={() => act({ action: 'request', target: m.id })}>{t("Add friend")}</button></div>)}
    {state.data.requests.length > 0 && <h3 className="social-label">{t("Friend requests")}</h3>}
    {state.data.requests.map(f => <div className="social-row" key={f.id}><span>@{f.handle}<small>{f.incoming ? t("Incoming request") : t("Awaiting acceptance")}</small></span><div>{f.incoming && <button disabled={busy} onClick={() => act({ action: 'accept', target: f.id })}>{t("Accept")}</button>} <button disabled={busy} onClick={() => act({ action: 'remove', target: f.id })}>{f.incoming ? t("Decline") : t("Cancel")}</button></div></div>)}
    <h3 className="social-label">{t("Friends · {0}", state.data.friends.length)}</h3>
    {!state.data.friends.length && <p className="text-sm text-dim">{t("Add a friend by their Reborn handle. Both players must accept before chatting.")}</p>}
    {(['bf4','bf6','bf1','offline'] as const).map(group => { const members = state.data.friends.filter(f => group === 'offline' ? !f.online : f.online && f.game === group); return members.length ? <div key={group}><h4 className="social-label">{group === 'offline' ? t("Offline on Reborn") : t("Browsing {0}", group.toUpperCase()) } · {members.length}</h4>{members.map(f => <button key={f.id} className="social-row w-full text-left" onClick={() => { setSelected(f); setShowActivity(false); setOlder([]); setDraft(''); setError(''); }}><span><i className={f.online ? 'presence online' : 'presence'}/>@{f.handle}<small>{f.online ? t("On Reborn") : t("Offline")}</small></span><span>{f.unread ? t("{0} new", f.unread) : t("Chat →")}</span></button>)}</div> : null; })}
    <button className="text-xs text-dim mt-3 underline" onClick={() => void enableNotifications()}>{t("Enable message notifications")}</button><p role="status" className="text-xs text-dim">{notificationStatus}</p>
    {state.data.blocked.length > 0 && <details className="mt-4"><summary>{t("Blocked members ({0})", state.data.blocked.length)}</summary>{state.data.blocked.map(f => <div key={f.id} className="social-row"><span>@{f.handle}</span><button disabled={busy} onClick={() => act({ action: 'unblock', target: f.id })}>{t("Unblock")}</button></div>)}</details>}
   </>}
   {me && selected && <section className="space-y-3">
    <button onClick={() => { setSelected(null); setOlder([]); }}>{t("← All friends")}</button><h3 className="text-lg">@{selected.handle}</h3>
    <div className="flex flex-wrap gap-2 text-xs">{(['bf4', 'bf1', 'bf6'] as const).filter(g => selected.profiles[g]).map(g => <Link key={g} to={`/${g}/soldier/${encodeURIComponent(selected.profiles[g])}`}>{t("{0} profile ↗", g.toUpperCase())}</Link>)}</div>
    {selected.profiles.bf4 && <><button className="text-xs text-accent underline" onClick={() => setShowActivity(v => !v)}>{t("{0} BF4 server", showActivity ? t("Hide") : t("Check"))}</button>{showActivity && <FriendBattlelog name={selected.profiles.bf4}/>}</>}
    {chat.isPending ? <p>{t("Loading messages…")}</p> : chat.isError ? <p role="alert">{tMessage(chat.error.message)}</p> : <>
    {(chat.data?.hasMore || older.length > 0) && <button disabled={busy} onClick={loadOlder}>{t("Load older messages")}</button>}
    <div className="chat-messages" aria-label={t("Conversation")}>{!all.length && <p className="text-dim">{t("Start your conversation.")}</p>}{all.map(m => <div key={m.seq} className={'chat-bubble ' + (m.sender === me.id ? 'mine' : '')}><p>{messageContent(m.body)}</p><time dateTime={new Date(m.created).toISOString()}>{new Date(m.created).toLocaleString(dateLocale)}</time></div>)}</div>
    </>}
    <form onSubmit={async (e) => { e.preventDefault(); if (!draft.trim())
                    return; const body = draft.trim(); if (!nonce.current || nonce.current.body !== body || nonce.current.target !== selected.id)
                    nonce.current = { body, target: selected.id, id: crypto.randomUUID() }; if (await act({ action: 'send', target: selected.id, body, nonce: nonce.current.id })) {
                    setDraft(current => current.trim() === body ? '' : current);
                    nonce.current = null;
                    await cache.invalidateQueries({ queryKey: ['chat', selected.id] });
                } }}>
     <label className="sr-only" htmlFor="message">{t("Message")}</label><textarea id="message" rows={3} maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} placeholder={t("Message your friend…")} required/><div className="flex justify-between items-center"><small className="text-dim">{draft.length}/2000</small><button className="btn-primary" disabled={busy || !draft.trim()}><Send size={14}/>{" "}{t("Send")}</button></div>
    </form>
    <button className="text-xs" onClick={() => setDraft(d => d + (d ? '\n' : '') + t("Meet me here: ") + window.location.origin + window.location.pathname)}>{t("Add current page to message")}</button>
    <details><summary className="text-xs text-dim">{t("Friendship settings")}</summary><div className="flex gap-3 py-2 text-xs"><button disabled={busy} onClick={() => act({ action: 'remove', target: selected.id })}>{t("Remove friend")}</button><button disabled={busy} onClick={() => act({ action: 'block', target: selected.id })}><Shield size={12}/>{" "}{t("Block")}</button></div><p className="text-xs text-dim">{t("Blocking removes the friendship and prevents messages. Existing history is retained.")}</p></details>
   </section>}
   <Link className="btn w-full mt-5" to={`/${game}/connections`}>{t("Connected accounts · Steam friends")}</Link>
   <p className="text-xs text-dim mt-5">{t("Presence means active on this portal, not in-game. Chat refreshes every 5 seconds while open. Messages are stored on the server, not end-to-end encrypted.")}</p>
   <details className="mt-4"><summary className="text-xs">{t("Account security")}</summary><div className="mt-3"><AccountForm signedIn /></div></details>
   <button className="block text-xs mt-4" disabled={busy} onClick={async()=>{setBusy(true);try{await accountRequest({action:'logout'});setSelected(null);setOlder([]);setDraft('');cache.removeQueries({queryKey:['chat']});await cache.resetQueries();}catch(e){setError(tMessage((e as Error).message));}finally{setBusy(false);}}}>{t("Sign out of Reborn")}</button>
   </>}
   {(error || state.isError) && <p role="alert" className="text-sm text-orange-300 mt-3">{error}</p>}
   </div>
  </aside>}
 </>;
}
