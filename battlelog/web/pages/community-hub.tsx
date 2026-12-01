import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGame } from '../components/provider';
import { useCommunityState } from '../components/community';
import { Empty, ErrorBox, Loader, PageHeader, Panel } from '../components/bits';
import { Link, useLocation, useParams } from 'wouter';
import type { CommunityEvent } from '../../social/service';
import { SquadNightCard, SquadNightForm, squadNightPath } from '../components/squad-night';

type Group = { id:string; owner:string; name:string; description:string; ownerHandle:string; memberCount:number; joined:number };
type Hub = { me:string; groups:Group[]; events:CommunityEvent[] };
async function hubRequest<T>(url:string, body?:unknown):Promise<T> {
  const r=await fetch(url,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
  const data=await r.json() as T & {error?:string}; if(!r.ok)throw new Error(data.error||'Community service unavailable.'); return data;
}
export default function CommunityHub() {
  const game=useGame(), cache=useQueryClient(), account=useCommunityState(), params=useParams<{id?:string;eventId?:string}>();
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[form,setForm]=useState<'group'|'event'|null>(null);
  const hub=useQuery({queryKey:['community-hub',game],queryFn:()=>hubRequest<Hub>(`/api/community?hub=1&game=${game}`),enabled:game!=='bf1'&&!!account.data?.me&&!params.id&&!params.eventId,refetchInterval:60000});
  async function act(body:unknown) {setError('');setBusy(true);try{await hubRequest('/api/community',body);await cache.invalidateQueries({queryKey:['community-hub',game]});return true;}catch(e){setError(e instanceof Error?e.message:'Request failed.');return false;}finally{setBusy(false);}}
  if(game==='bf1')return <Empty>BF1 community features are work in progress.</Empty>;
  if(params.eventId) return <EventPage id={params.eventId} game={game} signedIn={!!account.data?.me} loading={account.isPending}/>;
  if(params.id) return <GroupPage id={params.id} game={game} signedIn={!!account.data?.me} loading={account.isPending}/>;
  return <div className="reveal space-y-5"><PageHeader title="Community hub" sub={`${game.toUpperCase()} · Find a squad, meet other players and plan your next session.`}/>
    {account.isPending?<Loader/>:account.isError?<ErrorBox error={account.error}/>:!account.data?.me?<div className="panel p-5"><p className="text-sm text-dim">Sign in and create your Reborn profile in Com Center to use groups and events.</p><button className="btn btn-accent mt-4" onClick={()=>window.dispatchEvent(new window.Event('reborn:open-community'))}>Open Com Center</button></div>:<>
      <div className="flex flex-wrap gap-2"><button className="btn btn-accent" onClick={()=>setForm(form==='group'?null:'group')}>Create squad / community</button><button className="btn" onClick={()=>setForm(form==='event'?null:'event')}>Plan Squad Night</button></div>
      {form==='group'&&<form className="panel space-y-3 p-4" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(await act({action:'group-create',game,name:f.get('name'),description:f.get('description')}))setForm(null);}}><h2 className="font-display text-lg uppercase">Create a squad or community</h2><label className="block text-xs text-dim">Name<input className="bl-input mt-1 w-full" name="name" minLength={3} maxLength={48} required/></label><label className="block text-xs text-dim">Description<textarea className="bl-input mt-1 w-full" name="description" maxLength={280} rows={2}/></label><p className="text-xs text-dim">Visible to Reborn members. Joining a group does not join an in-game squad.</p><button disabled={busy} className="btn btn-accent">Create group</button></form>}
      {form==='event'&&<SquadNightForm
        game={game} groups={hub.data?.groups.filter(group => group.owner === hub.data?.me) ?? []}
        busy={busy} act={act} onCreated={() => setForm(null)}
      />}
      {error&&<p role="alert" className="panel p-3 text-sm text-orange-300">{error}</p>}
      {hub.isLoading?<Loader/>:hub.error?<ErrorBox error={hub.error}/>:hub.data&&<>
        <Panel title="Upcoming events">
          {hub.data.events.length ? hub.data.events.map(event => <SquadNightCard key={event.id} event={event} me={hub.data.me} busy={busy} act={act}/>)
            : <Empty>No events yet. Plan the first session.</Empty>}
        </Panel>
        <Panel title="Squads & communities">{hub.data.groups.length?hub.data.groups.map(group=><article key={group.id} className="border-b border-line p-4 last:border-0"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-display text-lg"><Link className="hover:text-accent" to={`/${game}/community/${group.id}`}>{group.name}</Link></h3><p className="text-xs text-dim">Created by @{group.ownerHandle} · {group.memberCount} members</p></div></div>{group.description&&<p className="mt-3 text-sm whitespace-pre-wrap">{group.description}</p>}<div className="mt-3 flex gap-2"><Link className="btn" to={`/${game}/community/${group.id}`}>View group</Link>{group.owner!==hub.data!.me&&<button disabled={busy} className="btn" onClick={()=>void act({action:group.joined?'group-leave':'group-join',target:group.id})}>{group.joined?'Leave':'Join group'}</button>}{group.owner===hub.data!.me&&<button disabled={busy} className="btn" onClick={()=>{if(window.confirm('Delete this group and its memberships?'))void act({action:'group-delete',target:group.id});}}>Delete</button>}</div></article>):<Empty>No groups yet. Create one for your squad.</Empty>}</Panel>
      </>}
      <p className="text-xs text-dim">Member-created content is public to signed-in Reborn members. Do not post passwords or private account details.</p>
    </>}
  </div>;
}

function EventPage({ id, game, signedIn, loading }: {
  id: string; game: 'bf4' | 'bf6'; signedIn: boolean; loading: boolean;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [, navigate] = useLocation();
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ['community-event', id],
    queryFn: () => hubRequest<{ me: string; event: CommunityEvent }>(`/api/community?event=${encodeURIComponent(id)}`),
    enabled: signedIn, retry: false,
  });
  async function act(body: unknown) {
    setBusy(true);
    setError('');
    try {
      await hubRequest('/api/community', body);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['community-hub', game] }),
        cache.invalidateQueries({ queryKey: ['community-group'] }),
      ]);
      if ((body as { action: string }).action === 'event-delete') navigate(`/${game}/community`);
      else await query.refetch();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update the event.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Loader/>;
  if (!signedIn) return <div className="panel p-5">
    <p>Sign in and create a Reborn profile in Com Center to view this event.</p>
    <button className="btn mt-3" onClick={() => window.dispatchEvent(new window.Event('reborn:open-community'))}>Open Com Center</button>
  </div>;
  if (query.isLoading) return <Loader/>;
  if (query.error || !query.data || query.data.event.game !== game) return <ErrorBox error={query.error || 'Event not found.'}/>;
  const { me, event } = query.data;
  return <div className="space-y-5 reveal">
    <PageHeader title={event.title} sub={game.toUpperCase() + ' community event'}
      right={<Link className="btn" to={`/${game}/community`}>Community hub</Link>}/>
    {error && <p role="alert" className="panel p-3 text-sm text-orange-300">{error}</p>}
    <div className="panel"><SquadNightCard event={event} me={me} busy={busy} act={act} detail/></div>
  </div>;
}

type GroupPageData = {me:string;group:Group & {game:string};roster:{id:string;handle:string;online:boolean;profiles:Record<string,string>}[];events?:CommunityEvent[]};
function GroupPage({id,game,signedIn,loading}:{id:string;game:string;signedIn:boolean;loading:boolean}) {
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),cache=useQueryClient();
  const query=useQuery({queryKey:['community-group',id],queryFn:()=>hubRequest<GroupPageData>(`/api/community?group=${encodeURIComponent(id)}`),enabled:signedIn,retry:false});
  async function join(){setBusy(true);setStatus('');try{await hubRequest('/api/community',{action:'group-join',target:id});await Promise.all([query.refetch(),cache.invalidateQueries({queryKey:['community-hub']})]);}catch(e){setStatus(e instanceof Error?e.message:'Unable to join.');}finally{setBusy(false);}}
  async function share(){try{await navigator.clipboard.writeText(window.location.href);setStatus('Group link copied. Send it to your friends in Com Center.');}catch{setStatus('Copy this page address and send it to your friends.');}}
  if(loading)return <Loader/>;
  if(!signedIn)return <div className="panel p-5"><p>Sign in and create a profile in Com Center to view this group.</p><button className="btn mt-3" onClick={()=>window.dispatchEvent(new window.Event('reborn:open-community'))}>Open Com Center</button></div>;
  if(query.isLoading)return <Loader/>;
  if(query.error||!query.data)return <ErrorBox error={query.error||'Group not found.'}/>;
  const {group,roster,events}=query.data;
  if(group.game!==game)return <Empty>This group belongs to another game.</Empty>;
  return <div className="space-y-5 reveal"><PageHeader title={group.name} sub={`${game.toUpperCase()} · created by @${group.ownerHandle}`} right={<Link className="btn" to={`/${game}/community`}>Community hub</Link>}/><div className="panel p-5"><p className="text-sm whitespace-pre-wrap">{group.description||'No description yet.'}</p><div className="mt-4 flex flex-wrap gap-2"><button className="btn" onClick={()=>void share()}>Copy invitation link</button>{!group.joined&&<button className="btn btn-accent" disabled={busy} onClick={()=>void join()}>Join group</button>}{!!group.joined&&<Link className="btn" to={`/${game}/analyst`}>Squad challenges</Link>}</div><p role="status" className="mt-2 text-xs text-dim">{status}</p><p className="mt-2 text-xs text-dim">Share the link with friends; they choose whether to join. In-game squad membership is separate.</p></div><Panel title="Members">{!group.joined?<Empty>Join the group to view its members.</Empty>:roster.length?roster.map(m=><div key={m.id} className="bl-row flex justify-between gap-2 p-3"><span>@{m.handle} <small className="text-dim">{m.online?'· on Reborn':''}</small></span>{m.profiles[game]&&<Link className="text-xs text-accent" to={`/${game}/soldier/${encodeURIComponent(m.profiles[game])}`}>Soldier profile</Link>}</div>):<Empty>No visible members.</Empty>}</Panel>
    <Panel title="Upcoming events">{events?.length ? events.map(event => (
      <div key={event.id} className="border-b border-line p-3 last:border-0">
        <Link className="underline" to={squadNightPath(event.game, event.id)}>{event.title}</Link>
        <p className="text-xs text-dim">{new Date(event.starts).toLocaleString()} · {event.attending} attending</p>
      </div>
    )) : <Empty>No upcoming events.</Empty>}</Panel>
  </div>;
}
