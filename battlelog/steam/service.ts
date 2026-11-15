import { randomBytes } from 'node:crypto';
import { Accounts, AuthError, digest, session, tokenFrom, verifyPassword } from '../auth/service';
import type { DB } from '../social/service';
export const STEAM_ENDPOINT='https://steamcommunity.com/openid/login';
export const OPENID_NS='http://specs.openid.net/auth/2.0';
export const FLOW_COOKIE='__Host-reborn_steam_flow';
const fresh=()=>randomBytes(32).toString('hex');
const sid=/^\d{17}$/;
export class SteamError extends AuthError{}
export const flowCookie=(value:string,age=600)=>`${FLOW_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
function browserToken(headers:Headers){const token=(headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(FLOW_COOKIE+'='))?.slice(FLOW_COOKIE.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?token:null;}
export function parseAssertion(params:URLSearchParams,returnTo:string,now=Date.now()){
  if(params.toString().length>12000)throw new SteamError(400,'invalid_assertion');
  for(const key of new Set(params.keys()))if(params.getAll(key).length!==1)throw new SteamError(400,'invalid_assertion');
  const get=(name:string)=>params.get('openid.'+name);
  if(get('ns')!==OPENID_NS||get('mode')!=='id_res'||get('op_endpoint')!==STEAM_ENDPOINT||get('return_to')!==returnTo)throw new SteamError(400,'invalid_assertion');
  const claimed=get('claimed_id')||'',match=claimed.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/);
  if(!match||get('identity')!==claimed)throw new SteamError(400,'invalid_identity');
  const signed=new Set((get('signed')||'').split(','));
  for(const name of ['op_endpoint','claimed_id','identity','return_to','response_nonce','assoc_handle'])if(!signed.has(name))throw new SteamError(400,'unsigned_assertion');
  if(!get('sig')||!get('assoc_handle'))throw new SteamError(400,'invalid_assertion');
  const nonce=get('response_nonce')||'',time=Date.parse(nonce.slice(0,20));
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ.{1,200}$/.test(nonce)||!Number.isFinite(time)||time<now-600000||time>now+60000)throw new SteamError(400,'expired_assertion');
  const body=new URLSearchParams();for(const [key,value]of params)if(key.startsWith('openid.'))body.set(key,value);body.set('openid.mode','check_authentication');
  return {steamId:match[1],nonce,body};
}
export class SteamAccounts {
  readonly accounts:Accounts;
  constructor(private db:DB,private key:string|undefined,private fetcher:typeof fetch=fetch){this.accounts=new Accounts(db);}
  async one(sql:string,...args:any[]){return this.db.prepare(sql).bind(...args).first();}
  async rows(sql:string,...args:any[]){return (await this.db.prepare(sql).bind(...args).all()).results;}
  async run(sql:string,...args:any[]){return this.db.prepare(sql).bind(...args).run();}
  async require(headers:Headers){const account=await session(this.db,headers);if(!account)throw new SteamError(401,'Sign in to Reborn first.');return account;}
  async begin(headers:Headers,origin:string,mode:'login'|'link'){
    if(new URL(origin).protocol!=='https:')throw new SteamError(400,'A secure site is required.');
    const account=await session(this.db,headers);
    if(mode==='link'&&!account)throw new SteamError(401,'Sign in to link an existing Reborn account.');
    if(mode==='login'&&account)throw new SteamError(409,'You are already signed in. Use Connect Steam to link this account.');
    if(mode==='link'&&await this.one('SELECT steam_id FROM steam_identities WHERE account_id=?',account.id))throw new SteamError(409,'This Reborn account already has a Steam connection.');
    await this.accounts.limit('steam-start:'+(headers.get('cf-connecting-ip')||'unknown'),20);
    const state=fresh(),browser=fresh(),now=Date.now(),old=tokenFrom(headers);
    await this.db.batch([
      this.db.prepare('DELETE FROM steam_flows WHERE expires<?').bind(now),
      this.db.prepare('DELETE FROM steam_nonces WHERE expires<?').bind(now),
      this.db.prepare('INSERT INTO steam_flows(state,browser_hash,mode,account_id,session_hash,revision,origin,expires) VALUES(?,?,?,?,?,?,?,?)').bind(digest(state),digest(browser),mode,account?.id||null,old?digest(old):null,account?.revision||null,origin,now+600000),
    ]);
    const returnTo=origin+'/api/steam/callback?state='+state;
    const url=new URL(STEAM_ENDPOINT);url.search=new URLSearchParams({'openid.ns':OPENID_NS,'openid.mode':'checkid_setup','openid.return_to':returnTo,'openid.realm':origin+'/','openid.identity':OPENID_NS+'/identifier_select','openid.claimed_id':OPENID_NS+'/identifier_select'}).toString();
    return {url:url.href,cookie:flowCookie(browser)};
  }
  async complete(url:URL,headers:Headers){
    const state=url.searchParams.get('state'),browser=browserToken(headers);
    if(!state||!/^[a-f0-9]{64}$/.test(state)||!browser)throw new SteamError(400,'expired_flow');
    // Claim exactly once, with a separate browser cookie. The Reborn session stays Strict.
    const flow=await this.one('DELETE FROM steam_flows WHERE state=? AND browser_hash=? AND expires>? RETURNING *',digest(state),digest(browser),Date.now());
    if(!flow||url.origin!==flow.origin||url.pathname!=='/api/steam/callback')throw new SteamError(400,'expired_flow');
    if(url.searchParams.get('openid.mode')==='cancel')throw new SteamError(400,'cancelled');
    const assertion=parseAssertion(url.searchParams,flow.origin+'/api/steam/callback?state='+state);
    let result:Response;
    try{result=await this.fetcher(STEAM_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:assertion.body.toString(),redirect:'manual',signal:AbortSignal.timeout(12000)});}catch{throw new SteamError(503,'steam_unavailable');}
    const text=await result.text();
    const validity=text.split(/\r?\n/).filter(line=>line.startsWith('is_valid:'));
    if(!result.ok||text.length>8192||validity.length!==1||validity[0]!=='is_valid:true')throw new SteamError(401,'invalid_assertion');
    const used=await this.run('INSERT OR IGNORE INTO steam_nonces(nonce,expires) VALUES(?,?)',digest(assertion.nonce),Date.now()+1200000);
    if(!used.meta.changes)throw new SteamError(409,'replayed_assertion');
    let account:any;
    if(flow.mode==='link'){
      account=await this.one('SELECT a.id,a.revision FROM reborn_accounts a JOIN reborn_sessions s ON s.account_id=a.id AND s.revision=a.revision WHERE a.id=? AND a.revision=? AND s.token=? AND s.expires>?',flow.account_id,flow.revision,flow.session_hash,Date.now());
      if(!account)throw new SteamError(401,'session_expired');
      try{const linked=await this.run('INSERT INTO steam_identities(steam_id,account_id,discoverable,linked_at) SELECT ?,a.id,0,? FROM reborn_accounts a JOIN reborn_sessions s ON s.account_id=a.id AND s.revision=a.revision WHERE a.id=? AND a.revision=? AND s.token=? AND s.expires>?',assertion.steamId,Date.now(),account.id,flow.revision,flow.session_hash,Date.now());if(!linked.meta.changes)throw new SteamError(401,'session_expired');}catch(e){if(String(e).includes('UNIQUE'))throw new SteamError(409,'already_linked');throw e;}
    }else{
      account=await this.one('SELECT a.id,a.revision FROM steam_identities i JOIN reborn_accounts a ON a.id=i.account_id WHERE i.steam_id=?',assertion.steamId);
      if(!account){
        account={id:crypto.randomUUID(),revision:1};
        try{await this.db.batch([
          this.db.prepare("INSERT INTO reborn_accounts(id,username,password,recovery,revision,created) VALUES(?,?,'steam-only',?,1,?)").bind(account.id,'steam_'+assertion.steamId+'_'+randomBytes(2).toString('hex'),digest(fresh()),Date.now()),
          this.db.prepare('INSERT INTO steam_identities(steam_id,account_id,discoverable,linked_at) VALUES(?,?,0,?)').bind(assertion.steamId,account.id,Date.now()),
        ]);}catch(e){if(!String(e).includes('UNIQUE'))throw e;account=await this.one('SELECT a.id,a.revision FROM steam_identities i JOIN reborn_accounts a ON a.id=i.account_id WHERE i.steam_id=?',assertion.steamId);if(!account)throw new SteamError(409,'try_again');}
      }
    }
    const cookie=await this.accounts.issue(account,null,Date.now());
    if(flow.session_hash)await this.run('DELETE FROM reborn_sessions WHERE token=?',flow.session_hash);
    return {cookie,linked:flow.mode==='link'};
  }
  async status(headers:Headers){
    const account=await session(this.db,headers);
    if(!account)return {authenticated:false,steam:null,syncConfigured:!!this.key,matches:[]};
    const steam=await this.one('SELECT steam_id AS steamId,discoverable,linked_at AS linkedAt FROM steam_identities WHERE account_id=?',account.id);
    const imported=steam?await this.one('SELECT synced_at AS syncedAt,attempted_at AS attemptedAt,status,friends FROM steam_imports WHERE account_id=?',account.id):null;
    const me=await this.one('SELECT id FROM members WHERE auth_id=?','reborn:'+account.id);
    let matches:any[]=[];
    if(imported?.status==='ok'&&imported.syncedAt>Date.now()-7*86400000&&me){
      matches=await this.rows(`SELECT m.id,m.handle,m.game,m.profiles,f.status AS friendship,f.sender FROM steam_identities i JOIN members m ON m.auth_id='reborn:'||i.account_id LEFT JOIN friendships f ON f.pair=CASE WHEN m.id<? THEN m.id||':'||? ELSE ?||':'||m.id END WHERE i.discoverable=1 AND i.account_id!=? AND i.steam_id IN (SELECT value FROM json_each(?)) AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND target=m.id) OR (owner=m.id AND target=?)) ORDER BY m.handle LIMIT 200`,me.id,me.id,me.id,account.id,imported.friends,me.id,me.id);
      matches=matches.map(m=>({id:m.id,handle:m.handle,game:m.game,profiles:JSON.parse(m.profiles),relationship:m.friendship==='accepted'?'friends':m.friendship==='pending'?(m.sender===me.id?'sent':'incoming'):'none'}));
    }
    const a=await this.one('SELECT password FROM reborn_accounts WHERE id=?',account.id);
    return {authenticated:true,steam:steam?{...steam,discoverable:!!steam.discoverable}:null,hasPassword:a.password.startsWith('scrypt-v1$'),syncConfigured:!!this.key,hasProfile:!!me,imported:imported?{status:imported.status,syncedAt:imported.syncedAt,attemptedAt:imported.attemptedAt,count:JSON.parse(imported.friends).length}:null,matches};
  }
  async sync(headers:Headers){
    const account=await this.require(headers);
    const linked=await this.one('SELECT steam_id FROM steam_identities WHERE account_id=?',account.id);
    if(!linked)throw new SteamError(409,'Connect Steam first.');
    if(!this.key)throw new SteamError(503,'Steam friend syncing has not been configured by the site owner.');
    // A per-account atomic cooldown also serializes concurrent syncs.
    const attempt=Date.now();const claimed=await this.one("INSERT INTO steam_imports(account_id,attempted_at,status) VALUES(?,?,'syncing') ON CONFLICT(account_id) DO UPDATE SET attempted_at=excluded.attempted_at,status='syncing' WHERE steam_imports.attempted_at<? RETURNING account_id",account.id,attempt,attempt-60000);
    if(!claimed)throw new SteamError(429,'Wait a minute before refreshing Steam friends again.');
    const url=new URL('https://api.steampowered.com/ISteamUser/GetFriendList/v1/');url.search=new URLSearchParams({key:this.key,steamid:linked.steam_id,relationship:'friend'}).toString();
    let response:Response;
    try{response=await this.fetcher(url.href,{redirect:'manual',signal:AbortSignal.timeout(12000)});}catch{await this.run("UPDATE steam_imports SET status='unavailable' WHERE account_id=? AND attempted_at=?",account.id,attempt);throw new SteamError(503,'Steam is unavailable. Please try later.');}
    if(response.status===401){await this.run("UPDATE steam_imports SET friends='[]',synced_at=NULL,status='private' WHERE account_id=? AND attempted_at=?",account.id,attempt);return {ok:false,private:true};}
    let data:any;try{const text=await response.text();if(!response.ok||text.length>2000000)throw new Error();data=JSON.parse(text);if(!Array.isArray(data?.friendslist?.friends)||data.friendslist.friends.length>10000)throw new Error();}catch{await this.run("UPDATE steam_imports SET status='unavailable' WHERE account_id=? AND attempted_at=?",account.id,attempt);throw new SteamError(503,'Steam could not return a valid friend list.');}
    if(data.friendslist.friends.some((f:any)=>!f||typeof f.steamid!=='string'||!sid.test(f.steamid))){await this.run("UPDATE steam_imports SET status='unavailable' WHERE account_id=? AND attempted_at=?",account.id,attempt);throw new SteamError(503,'Steam returned an invalid friend list.');}
    const ids=[...new Set<string>(data.friendslist.friends.map((f:any)=>f.steamid))];
    await this.run("UPDATE steam_imports SET friends=?,synced_at=?,status='ok' WHERE account_id=? AND attempted_at=? AND EXISTS(SELECT 1 FROM steam_identities WHERE account_id=? AND steam_id=?)",JSON.stringify(ids),Date.now(),account.id,attempt,account.id,linked.steam_id);
    return {ok:true,count:ids.length};
  }
  async discover(headers:Headers,value:boolean){const account=await this.require(headers);await this.run('UPDATE steam_identities SET discoverable=? WHERE account_id=?',value?1:0,account.id);return {ok:true};}
  async clear(headers:Headers){const account=await this.require(headers);await this.run('DELETE FROM steam_imports WHERE account_id=?',account.id);return {ok:true};}
  async unlink(headers:Headers,current:string){
    const account=await this.require(headers);await this.accounts.limit('steam-unlink:'+account.id,10);
    const a=await this.one('SELECT * FROM reborn_accounts WHERE id=?',account.id);
    if(!a.password.startsWith('scrypt-v1$'))throw new SteamError(409,'Set a Reborn password before disconnecting your only sign-in method.');
    if(!await verifyPassword(current,a.password))throw new SteamError(401,'Incorrect Reborn password.');
    await this.db.batch([
      this.db.prepare('DELETE FROM steam_identities WHERE account_id=?').bind(account.id),
      this.db.prepare('DELETE FROM steam_imports WHERE account_id=?').bind(account.id),
      this.db.prepare('UPDATE reborn_accounts SET revision=revision+1 WHERE id=? AND revision=?').bind(account.id,account.revision),
      this.db.prepare('DELETE FROM reborn_sessions WHERE account_id=?').bind(account.id),
    ]);
    return {cookie:await this.accounts.issue({id:account.id,revision:account.revision+1},null)};
  }
}
