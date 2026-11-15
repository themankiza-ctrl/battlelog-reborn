import type { Profile } from '../api/routes/players';
import type { DB } from '../social/service';

export type AnalystGame = 'bf4' | 'bf6';
export type WeaponReading = { name:string; type:string; kills:number|null; kpm:number|null; accuracy:number|null; headshots:number|null; seconds:number|null };
export type Reading = { name:string; personaId:string; game:AnalystGame; source:string[]; kills:number|null; deaths:number|null; kd:number|null; kpm:number|null; spm:number|null; score:number|null; seconds:number|null; weapons:WeaponReading[] };
export type TrackerSummary = { id:string; game:AnalystGame; personaId:string; name:string; created:number };
export type AnalystHistory = { tracker:Omit<TrackerSummary,'created'>; snapshots:{day:string;captured:number;data:Reading}[]; sessions:{id:string;started:number;ended:number|null;start:Reading;end:Reading|null}[] };
export class AnalystError extends Error { constructor(public status:number,message:string){super(message);} }
const finite = (n:unknown):number|null => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
const cleanText = (value:unknown, length:number) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,length) : '';
export function toReading(profile:Profile):Reading {
  if (profile.game !== 'bf4' && profile.game !== 'bf6') throw new AnalystError(400,'Only BF4 and BF6 are supported.');
  const personaId=cleanText(profile.personaId,80),name=cleanText(profile.name,40);
  if(!name || !personaId || ['undefined','null','0'].includes(personaId.toLowerCase())) throw new AnalystError(502,'The provider did not return a usable player identity.');
  const seen=new Set<string>();
  const weapons=(Array.isArray(profile.weapons)?profile.weapons:[]).flatMap(w=>{
    const name=cleanText(w.name,100),type=cleanText(w.type,80),key=`${type.toLowerCase()}\0${name.toLowerCase()}`;
    if(!name||seen.has(key))return [];seen.add(key);
    return [{name,type,kills:w.killsKnown === true ? finite(w.kills) : null,kpm:finite(w.kpm),accuracy:finite(w.accuracy),headshots:finite(w.headshots),seconds:finite(w.seconds)}];
  }).slice(0,200);
  return {name,personaId,game:profile.game,source:profile.source.filter(x=>typeof x==='string').map(x=>x.slice(0,80)).slice(0,4),
    kills:profile.availability?.kills ? finite(profile.kills):null,deaths:profile.availability?.deaths ? finite(profile.deaths):null,
    kd:finite(profile.kd),kpm:finite(profile.kpm),spm:finite(profile.spm),score:finite(profile.score),seconds:finite(profile.secondsPlayed),weapons};
}

export class Analyst {
  constructor(private db:DB,private memberId:string,private load:(game:AnalystGame,name:string)=>Promise<Profile>,private now:()=>number=Date.now){}
  private one(sql:string,...args:unknown[]){return this.db.prepare(sql).bind(...args).first();}
  private async rows(sql:string,...args:unknown[]){return (await this.db.prepare(sql).bind(...args).all()).results;}
  private run(sql:string,...args:unknown[]){return this.db.prepare(sql).bind(...args).run();}
  private async throttle(){const now=this.now();const row=await this.one('INSERT INTO social_limits(id,window,count) VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count','analyst:'+this.memberId,Math.floor(now/300000));if(row.count>15)throw new AnalystError(429,'Too many refreshes. Try again in a few minutes.');}
  private async tracker(id:string){const row=await this.one('SELECT * FROM analyst_trackers WHERE id=? AND member_id=?',id,this.memberId);if(!row)throw new AnalystError(404,'Tracked soldier not found.');return row;}
  private async fetch(game:AnalystGame,name:string,personaId?:string){await this.throttle();const reading=toReading(await this.load(game,name));if(reading.game!==game || personaId && reading.personaId!==personaId)throw new AnalystError(409,'The provider returned a different soldier identity. No history was changed.');return reading;}
  private async saveDaily(id:string,reading:Reading){const now=this.now(),day=new Date(now).toISOString().slice(0,10);
    const saved=await this.run('INSERT INTO analyst_snapshots(id,tracker_id,day,captured,payload) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM analyst_trackers WHERE id=? AND member_id=?) ON CONFLICT(id) DO UPDATE SET captured=excluded.captured,payload=excluded.payload WHERE excluded.captured>=captured',id+':'+day,id,day,now,JSON.stringify(reading),id,this.memberId);
    if(!saved.meta.changes)throw new AnalystError(409,'Tracking is no longer available.');
    // Keep each opt-in contribution independent of the mutable daily snapshot.
    // Updates stop at the deadline; missing or reset counters remain unknown.
    const challenges=await this.rows('SELECT p.id,c.weapon_name,c.weapon_type FROM analyst_challenge_members p JOIN analyst_challenges c ON c.id=p.challenge_id WHERE p.tracker_id=? AND p.member_id=? AND p.joined<=? AND c.ends>=?',id,this.memberId,now,now);
    if(challenges.length)await this.db.batch(challenges.map((c:any)=>{
      const weapon=reading.weapons.find(w=>w.name.trim().toLowerCase()===c.weapon_name.trim().toLowerCase() && w.type.trim().toLowerCase()===c.weapon_type.trim().toLowerCase());
      return this.db.prepare('UPDATE analyst_challenge_members SET latest_kills=?,received=? WHERE id=? AND tracker_id=? AND member_id=? AND (received IS NULL OR received<=?) AND EXISTS(SELECT 1 FROM analyst_challenges WHERE id=challenge_id AND ends>=?)').bind(weapon?.kills??null,now,c.id,id,this.memberId,now,now);
    }));
    await this.run('DELETE FROM analyst_snapshots WHERE tracker_id=? AND captured<?',id,now-31*86400000);
  }
  async list():Promise<TrackerSummary[]>{return this.rows('SELECT id,game,persona_id AS personaId,name,created FROM analyst_trackers WHERE member_id=? ORDER BY created DESC',this.memberId);}
  async track(game:AnalystGame,name:string){
    const reading=await this.fetch(game,name);
    const existing=await this.one('SELECT id FROM analyst_trackers WHERE member_id=? AND game=? AND persona_id=?',this.memberId,game,reading.personaId);
    let id=existing?.id as string|undefined;
    if(!id){id=crypto.randomUUID();await this.run('INSERT OR IGNORE INTO analyst_trackers(id,member_id,game,persona_id,name,created) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM analyst_trackers WHERE member_id=?)<6',id,this.memberId,game,reading.personaId,reading.name,this.now(),this.memberId);
      const row=await this.one('SELECT id FROM analyst_trackers WHERE member_id=? AND game=? AND persona_id=?',this.memberId,game,reading.personaId);if(!row)throw new AnalystError(409,'You can track up to six soldiers.');id=row.id;}
    await this.saveDaily(id!,reading);return {id};
  }
  async read(id:string):Promise<AnalystHistory>{const tracker=await this.tracker(id);const snapshots=await this.rows('SELECT day,captured,payload FROM analyst_snapshots WHERE tracker_id=? AND captured>=? ORDER BY captured ASC LIMIT 32',id,this.now()-31*86400000);
    const sessions=await this.rows('SELECT id,started,ended,start_payload AS startPayload,end_payload AS endPayload FROM analyst_sessions WHERE tracker_id=? ORDER BY started DESC LIMIT 30',id);
    return {tracker:{id:tracker.id,game:tracker.game,name:tracker.name,personaId:tracker.persona_id},snapshots:snapshots.map((x:any)=>({day:x.day,captured:x.captured,data:JSON.parse(x.payload) as Reading})),sessions:sessions.map((x:any)=>({id:x.id,started:x.started,ended:x.ended,start:JSON.parse(x.startPayload) as Reading,end:x.endPayload?JSON.parse(x.endPayload) as Reading:null}))};}
  async refresh(id:string){const t=await this.tracker(id);const reading=await this.fetch(t.game,t.name,t.persona_id);await this.saveDaily(id,reading);return {captured:this.now()};}
  async start(id:string){const t=await this.tracker(id);if(await this.one('SELECT id FROM analyst_sessions WHERE tracker_id=? AND ended IS NULL',id))throw new AnalystError(409,'A session is already open.');
    const reading=await this.fetch(t.game,t.name,t.persona_id);const now=this.now(),sessionId=crypto.randomUUID();
    await this.run('DELETE FROM analyst_sessions WHERE tracker_id=? AND ended IS NOT NULL AND ended<?',id,now-31*86400000);
    const result=await this.run('INSERT INTO analyst_sessions(id,tracker_id,started,ended,start_payload,end_payload) SELECT ?,?,?,NULL,?,NULL WHERE EXISTS(SELECT 1 FROM analyst_trackers WHERE id=? AND member_id=?) AND NOT EXISTS(SELECT 1 FROM analyst_sessions WHERE tracker_id=? AND ended IS NULL)',sessionId,id,now,JSON.stringify(reading),id,this.memberId,id);
    if(!result.meta.changes)throw new AnalystError(409,'Session could not be started.');await this.saveDaily(id,reading);return {id:sessionId};}
  async end(id:string){const t=await this.tracker(id);const active=await this.one('SELECT id FROM analyst_sessions WHERE tracker_id=? AND ended IS NULL ORDER BY started DESC LIMIT 1',id);if(!active)throw new AnalystError(409,'There is no active session.');
    const reading=await this.fetch(t.game,t.name,t.persona_id),now=this.now();const result=await this.run('UPDATE analyst_sessions SET ended=?,end_payload=? WHERE id=? AND tracker_id=? AND ended IS NULL',now,JSON.stringify(reading),active.id,id);
    if(!result.meta.changes)throw new AnalystError(409,'Session has already ended.');await this.saveDaily(id,reading);return {id:active.id};}
  async remove(id:string){await this.tracker(id);await this.db.batch([this.db.prepare('DELETE FROM analyst_challenge_members WHERE tracker_id=? AND member_id=?').bind(id,this.memberId),this.db.prepare('DELETE FROM analyst_snapshots WHERE tracker_id=?').bind(id),this.db.prepare('DELETE FROM analyst_sessions WHERE tracker_id=?').bind(id),this.db.prepare('DELETE FROM analyst_trackers WHERE id=? AND member_id=?').bind(id,this.memberId)]);return {ok:true};}
}
