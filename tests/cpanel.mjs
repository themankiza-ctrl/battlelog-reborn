import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,rmSync,readFileSync,existsSync,copyFileSync,readdirSync,mkdirSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn,execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { verify } from 'node:crypto';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { NodeDatabase } from '../runtime/sqlite.mjs';
import { DatabaseSync } from 'node:sqlite';

const root=process.env.REBORN_TEST_APP_ROOT||fileURLToPath(new URL('../',import.meta.url));
const origin='https://reborn.example.test';
const password='A test-only long passphrase 2026!';
const pause=ms=>new Promise(r=>setTimeout(r,ms));

test('upgrade from 0.5.3 applies only new migrations and preserves existing records',()=>{
  const dir=mkdtempSync(join(tmpdir(),'reborn-upgrade-')),old=join(dir,'old'),file=join(dir,'state.sqlite');
  mkdirSync(old);
  try {
    for(const name of readdirSync(join(root,'drizzle')).filter(n=>/^000[0-5]_.*\.sql$/.test(n)))copyFileSync(join(root,'drizzle',name),join(old,name));
    let db=new NodeDatabase(file,old);db.sql.prepare("INSERT INTO members(id,auth_id,handle,game,profiles,last_seen) VALUES('member','auth','soldier','bf4','{}',0)").run();db.close();
    db=new NodeDatabase(file,join(root,'drizzle'));
    assert.equal(db.sql.prepare('SELECT handle FROM members WHERE id=?').get('member').handle,'soldier');
    assert.equal(db.sql.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name LIKE 'community_%'").get().n,5);
    assert.equal(db.sql.prepare('SELECT count(*) n FROM reborn_node_migrations').get().n,12);db.close();
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('Node SQLite adapter preserves array results, commits batches and rolls back failures',async()=>{
  const db=new NodeDatabase(':memory:');
  try{
    await db.exec('CREATE TABLE sample(id TEXT PRIMARY KEY,n INTEGER);');
    await db.batch([db.prepare('INSERT INTO sample VALUES(?,?)').bind('a',1),db.prepare('INSERT INTO sample VALUES(?,?)').bind('b',2)]);
    assert.deepEqual(await db.prepare('SELECT id,n FROM sample ORDER BY id').raw(),[['a',1],['b',2]]);
    assert.equal(await db.prepare('SELECT n FROM sample WHERE id=?').bind('a').first('n'),1);
    await assert.rejects(db.batch([db.prepare('INSERT INTO sample VALUES(?,?)').bind('c',3),db.prepare('INSERT INTO sample VALUES(?,?)').bind('a',9)]));
    assert.equal(await db.prepare('SELECT n FROM sample WHERE id=?').bind('c').first(),null);
    assert.equal((await db.prepare('DELETE FROM sample WHERE id=?').bind('a').run()).meta.changes,1);
  }finally{db.close();}
});

test('production Node entry serves pages and protects account/chat/launcher boundaries',async t=>{
  const data=mkdtempSync(join(tmpdir(),'reborn-cpanel-'));
  let child,base,logs='';
  const feedFixture=join(data,'bf6-fixture.mjs');
  writeFileSync(feedFixture, `const original=globalThis.fetch;
    globalThis.fetch=(url,options)=>{
      if(url !== 'https://feed.reborn.example.test/bf6')return original(url,options);
      if(process.env.REBORN_TEST_BF6_OFFLINE === '1')return Promise.resolve(Response.json({}, {status:503}));
      return Promise.resolve(Response.json({servers:[{serverId:'portal-one',prefix:'Portal restart fixture',playerAmount:25,maxPlayers:64}]}));
    };`);
  const start=async(offline=false)=>{
    child=spawn(process.execPath,['--import',feedFixture,'app.js'],{cwd:root,env:{...process.env,NODE_ENV:'test',APP_ORIGIN:origin,REBORN_DATA_DIR:data,PORT:'0',TRUST_PROXY:'0',
      REBORN_BF6_FEED_URL:'https://feed.reborn.example.test/bf6',REBORN_TEST_BF6_OFFLINE:offline?'1':'0'},stdio:['ignore','pipe','pipe']});
    logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
    for(let i=0;i<120;i++){const match=/; port: (\d+)/.exec(logs);if(match){base='http://127.0.0.1:'+match[1];return;}if(child.exitCode!==null)throw new Error(logs);await pause(50);}
    throw new Error('Server startup timed out: '+logs);
  };
  const stop=async()=>{if(child&&child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}};
  t.after(async()=>{await stop();rmSync(data,{recursive:true,force:true});});
  await start();
  const request=async(path,body,cookie='',extra={})=>fetch(base+path,{headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{}),...extra},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  const rpc=cookie=>createORPCClient(new RPCLink({url:base+'/api/rpc',headers:{Origin:origin,...(cookie?{Cookie:cookie}:{})}}));
  let alice,bob,charlie,aliceMember,bobMember,privateTracker,squadNight;
  await t.test('all game pages, nested routes, scripts and video ranges are served',async()=>{
    for(const path of ['/','/bf4','/bf4/servers','/bf4/analyst','/bf4/launch-doctor','/bf4/loadout-lab','/bf4/loadouts','/bf6/loadouts','/bf4/second-screen?view=loadouts','/bf4/second-screen','/bf4/settings?tab=cfg','/bf6/settings?tab=layout','/bf6/second-screen','/bf4/soldier/KizaTheMan','/bf4/soldier/Player.Name','/bf1','/bf1/servers','/bf6','/bf6/servers','/bf6/analyst','/bf6/loadout-lab']){
      const response=await request(path);assert.equal(response.status,200,path);assert.match(await response.text(),/id="root"/);
    }
    const html=await (await request('/')).text();const script=/src="([^"]+\.js)"/.exec(html)[1];
    assert.equal((await request(script)).status,200);
    for(const path of ['/app.js','/.env','/data/reborn.sqlite','/server/index.mjs','/runtime/config.mjs','/package.json','/%2eenv','/fonts/../../.env'])assert.notEqual((await request(path)).status,200,path);
    const health=await request('/api/health');assert.equal(health.status,200);assert.deepEqual(await health.json(),{status:'ok',version:'0.7.7-cpanel.1',bridgeVersion:'0.4.4'});
    const range=await fetch(base+'/bl/bg-video.mp4',{headers:{Range:'bytes=0-99'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,100);
    assert.equal((await fetch(base+'/bl/bg-video.mp4',{method:'HEAD'})).status,200);
    assert.equal((await fetch(base+'/bridge-preview.html')).headers.get('cache-control'),'no-cache');
  });
  await t.test('weapon indexes and details are compressed, cached and complete',async()=>{
    const versions=JSON.parse(readFileSync(join(root,'battlelog/generated/weapon-versions.json'),'utf8'));
    const encodings={'br, gzip':'br',gzip:'gzip','br;q=0, gzip;q=0.5':'gzip',identity:null};
    for(const game of ['bf4','bf1','bf6']){
      const source=JSON.parse(readFileSync(join(root,`public/data/weapons-${game}.json`),'utf8'));
      const asset=readdirSync(join(root,'public/assets')).find(name=>name.startsWith('weapons-'+game)&&name.endsWith('.json'));
      const last=source.weapons.at(-1),detail=`/api/weapons/${game}/${last.id}`;
      for(const [accept,encoding]of Object.entries(encodings)){
        const index=await request('/assets/'+asset,null,'',{'Accept-Encoding':accept});
        assert.equal(index.headers.get('content-encoding'),encoding,accept);assert.match(index.headers.get('cache-control'),/immutable/);assert.match(index.headers.get('vary'),/accept-encoding/i);
        const rows=(await index.json()).weapons;assert.deepEqual(rows.map(row=>row.id),source.weapons.map(row=>row.id));
        const weapon=await request(detail+'?v='+versions[game],null,'',{'Accept-Encoding':accept});
        assert.equal(weapon.headers.get('content-encoding'),encoding,accept);assert.match(weapon.headers.get('cache-control'),/immutable/);
        assert.deepEqual(await weapon.json(),last);
        const etag=weapon.headers.get('etag');assert.equal((await request(detail,null,'',{'Accept-Encoding':accept,'If-None-Match':etag})).status,304);
      }
      assert.equal((await request(detail+'?v=old')).headers.get('cache-control'),'no-cache');
      assert.equal((await request(`/api/weapons/${game}/not-a-weapon`)).status,404);
      const ranged=await request('/assets/'+asset,null,'',{Range:'bytes=0-9'});assert.equal(ranged.status,206);assert.equal(ranged.headers.get('content-encoding'),null);
    }
  });
  await t.test('RPC rejects reads, foreign origins and cross-origin access',async()=>{
    assert.equal((await request('/api/rpc/status/health')).status,405);
    assert.equal((await request('/api/auth',{action:'login',username:'nobody',password},{},{Origin:'https://other.example'})).status,403);
    assert.equal((await request('/api/auth')).headers.get('access-control-allow-origin'),null);
  });
  const register=async username=>{
    const response=await request('/api/auth',{action:'register',username,password});assert.equal(response.status,200,await response.clone().text());
    const cookie=response.headers.getSetCookie()[0];for(const flag of ['Secure','HttpOnly','SameSite=Strict'])assert.ok(cookie.includes(flag));
    const body=await response.json();assert.equal(body.recoveryCode.length,64);return cookie.split(';')[0];
  };
  await t.test('independent Reborn accounts and sessions work without hosting identity',async()=>{
    alice=await register('alice_test');bob=await register('bob_test');charlie=await register('charlie_test');
    assert.equal((await (await request('/api/auth',null,alice)).json()).username,'alice_test');
    const spoof=await (await request('/api/auth',null,'',{'oai-authenticated-user-id':'admin','oai-authenticated-user-email':'admin@example.test'})).json();assert.equal(spoof.authenticated,false);assert.equal(spoof.migrationHandle,null);
    assert.equal((await request('/api/auth',{action:'register',username:'spoof_test',password,migrate:true},'',{'oai-authenticated-user-id':'admin','oai-authenticated-user-email':'admin@example.test'})).status,403);
    assert.equal((await request('/api/auth',{action:'login',username:'alice_test',password:'wrong'})).status,401);
  });
  await t.test('BF4/BF1 friends can chat, other accounts and blocked friends cannot',async()=>{
    const profile=(handle,game)=>({action:'profile',handle,game,profiles:{bf4:'',bf1:'',bf6:''}});
    for(const [cookie,handle,game]of [[alice,'alice_test','bf4'],[bob,'bob_test','bf1'],[charlie,'charlie_test','bf6']])assert.equal((await request('/api/community',profile(handle,game),cookie)).status,200);
    aliceMember=(await (await request('/api/community',null,alice)).json()).me;bobMember=(await (await request('/api/community',null,bob)).json()).me;
    const send={action:'send',target:bobMember.id,body:'Cross-game transport test',nonce:crypto.randomUUID()};
    assert.equal((await request('/api/community',send,alice)).status,403);
    assert.equal((await request('/api/community',{action:'request',target:bobMember.id},alice)).status,200);
    assert.equal((await request('/api/community',{action:'accept',target:aliceMember.id},bob)).status,200);
    assert.equal((await request('/api/community',send,alice)).status,200);
    const messages=await (await request('/api/community?target='+aliceMember.id,null,bob)).json();assert.equal(messages.messages[0].body,send.body);
    assert.equal((await request('/api/community?target='+aliceMember.id,null,charlie)).status,403);
    assert.equal((await request('/api/community',{action:'block',target:aliceMember.id},bob)).status,200);
    assert.equal((await request('/api/community',{...send,nonce:crypto.randomUUID()},alice)).status,403);
  });
  await t.test('BF6 community groups, events and account theme settings work through HTTP',async()=>{
    const post=async(body,cookie=alice)=>{const r=await request('/api/community',body,cookie);assert.equal(r.status,200,await r.clone().text());return r.json();};
    const group=await post({action:'group-create',game:'bf6',name:'Reborn squad',description:'Meet for a match'});
    const event=await post({action:'event-create',game:'bf6',title:'Squad night',description:'Join us',starts:Date.now()+86400000});
    await post({action:'group-join',target:group.id},charlie);await post({action:'event-join',target:event.id},charlie);
    let hub=await (await request('/api/community?hub=1&game=bf6',null,charlie)).json();assert.equal(hub.groups[0].memberCount,2);assert.equal(hub.events[0].attending,1);
    const page=await (await request('/api/community?group='+group.id,null,charlie)).json();assert.equal(page.roster.length,2);
    await post({action:'save-preferences',theme:'midnight',performance:true,dim:70});
    const settings=await (await request('/api/community?preferences=1',null,alice)).json();assert.equal(settings.preferences.theme,'midnight');
    assert.equal((await request('/api/community',{action:'group-delete',target:group.id},charlie)).status,403);
    await post({action:'group-delete',target:group.id});await post({action:'event-delete',target:event.id});
  });
  await t.test('Combat Analyst RPC enforces authentication, ownership and origin, and the model defaults off',async()=>{
    await assert.rejects(rpc().analyst.list({}),e=>e.code==='UNAUTHORIZED');
    assert.deepEqual(await rpc(alice).analyst.list({}),[]);
    assert.equal((await rpc(alice).analyst.modelStatus({})).configured,false);
    await assert.rejects(rpc(alice).analyst.track({game:'bf1',name:'Fixture'}));
    // Seed only this disposable test database. Production API never accepts a client reading.
    const fixture={name:'Test fixture, not live',game:'bf4',personaId:'123',source:['test fixture'],kills:100,deaths:50,kd:2,kpm:1,spm:300,score:1000,seconds:600,weapons:[]};
    privateTracker=crypto.randomUUID();const sql=new DatabaseSync(join(data,'reborn.sqlite')),now=Date.now(),day=new Date(now).toISOString().slice(0,10);
    try{sql.prepare('INSERT INTO analyst_trackers(id,member_id,game,persona_id,name,created) VALUES(?,?,?,?,?,?)').run(privateTracker,aliceMember.id,'bf4','123',fixture.name,now);sql.prepare('INSERT INTO analyst_snapshots(id,tracker_id,day,captured,payload) VALUES(?,?,?,?,?)').run(privateTracker+':'+day,privateTracker,day,now,JSON.stringify(fixture));}finally{sql.close();}
    assert.equal((await rpc(alice).analyst.read({id:privateTracker})).snapshots[0].data.kills,100);
    await assert.rejects(rpc(bob).analyst.read({id:privateTracker}),e=>e.code==='NOT_FOUND');
    await assert.rejects(rpc(bob).analyst.remove({id:privateTracker}),e=>e.code==='NOT_FOUND');
    const foreign=createORPCClient(new RPCLink({url:base+'/api/rpc',headers:{Origin:'https://other.example',Cookie:alice}}));
    await assert.rejects(foreign.analyst.remove({id:privateTracker}));
    assert.equal((await rpc(alice).analyst.list({})).length,1);
  });
  await t.test('Drizzle favourites use the real adapter and remain account-scoped',async()=>{
    const input={clientId:'cpanel-test-client',game:'bf4',serverId:crypto.randomUUID(),name:'Test server'};
    await assert.rejects(rpc().favorites.toggle(input));
    assert.equal((await rpc(alice).favorites.toggle(input)).favorite,true);
    assert.equal((await rpc(alice).favorites.list({clientId:input.clientId})).length,1);
    assert.equal((await rpc(bob).favorites.list({clientId:input.clientId})).length,0);
  });
  await t.test('Steam starts with the configured callback and no API key; launcher tickets match downloadable public pins',async()=>{
    const begin=await request('/api/steam',{action:'begin',mode:'login'});assert.equal(begin.status,200);assert.equal(new URL(new URL((await begin.json()).url).searchParams.get('openid.return_to')).origin,origin);
    assert.equal((await (await request('/api/steam',null,alice)).json()).syncConfigured,false);
    const device=crypto.randomUUID();const response=await request('/api/launcher',{action:'pair',device,challenge:'a'.repeat(64),name:'Test PC'},alice);assert.equal(response.status,200);
    const ticket=(await response.json()).url.slice('reborn://ticket/'.length).split('.');assert.equal(JSON.parse(Buffer.from(ticket[0],'base64url')).site,origin);
    const bridge=Buffer.from(await (await request('/downloads/Reborn-BF4-Join-Bridge-beta-0.4.2.zip')).arrayBuffer());
    const bundle=Buffer.from(await (await request('/downloads/Reborn-BF4-Bridge-Windows.zip')).arrayBuffer());
    assert.deepEqual(Buffer.from(await (await request('/downloads/RebornLauncher-BF4-beta-0.3.2.zip')).arrayBuffer()),bundle);
    const bridgeFile=join(data,'bridge.zip'),launcherFile=join(data,'launcher.zip');
    const {writeFileSync}=await import('node:fs');writeFileSync(bridgeFile,bridge);writeFileSync(launcherFile,bundle);
    const inspection=JSON.parse(execFileSync('python3',['-c',`import json,zipfile,sys\nb=zipfile.ZipFile(sys.argv[1]);w=zipfile.ZipFile(sys.argv[2]);assert b.testzip() is None;assert w.testzip() is None\nt=b.read('RebornJoinBridge/trust.js').decode();m=json.loads(b.read('RebornJoinBridge/manifest.json'));r=json.loads(w.read('release.json'))\nassert ${JSON.stringify(origin)} in t\nassert not any(n.endswith('.exe') for n in w.namelist())\nassert 'BUILD-AND-RUN.cmd' in w.namelist()\nassert not any('https://battlelog-reborn.validibis.chatgpt.site' in b.read(n).decode() for n in b.namelist())\nassert ${JSON.stringify(origin+'/*')} in m['host_permissions'];assert m['version']=='0.4.4'\nassert ${JSON.stringify(origin)} in w.read('RebornLauncher/TrustedSite.cs').decode()\nprint(json.dumps(r))`,bridgeFile,launcherFile],{encoding:'utf8'}));
    for (const dir of ['bridge', 'launcher/setup']) {
      assert.equal(existsSync(join(root, dir, 'RebornBridge.template.exe')), false);
    }
    assert.match(readFileSync(join(root, 'launcher/windows/build.cmd'), 'utf8'), /\/out:RebornLauncher\.exe\b/i);
    const setup = await request('/downloads/Reborn-Bridge-Setup.exe?server=quick-join-fixture');
    assert.equal(setup.status, 200);
    assert.equal(setup.headers.get('content-type'), 'application/octet-stream');
    const installer = Buffer.from(await setup.arrayBuffer());
    assert.equal(installer.toString('ascii', 0, 2), 'MZ');
    assert.equal(setup.headers.get('content-disposition'), 'attachment; filename="RebornBridge-quick-join-fixture.exe"');
    const goDownload = await request('/downloads/RebornBridge.exe');
    assert.equal(goDownload.status, 200);
    const goExe = Buffer.from(await goDownload.arrayBuffer());
    assert.deepEqual(installer, goExe);
    assert.deepEqual(goExe, readFileSync(join(root, 'bridge/RebornBridge.exe')));
    const signed = await (await request('/api/launcher/bridge-config')).json();
    const payload = Buffer.from(signed.payload, 'base64url');
    assert.equal(JSON.parse(payload).origin, origin);
    assert.ok(verify('sha256',payload,{key:inspection.public_key,format:'jwk'},Buffer.from(signed.signature,'base64url')));
    const goManifest = await (await request('/downloads/bridge-manifest.json')).json();
    const releaseManifest = JSON.parse(readFileSync(join(root, 'release.json'), 'utf8'));
    assert.equal(goManifest.version, releaseManifest.windows_bridge.version);
    assert.equal(goManifest.bridge_url, origin + '/downloads/RebornBridge.exe');
    assert.equal(goManifest.kid, inspection.public_key.kid);
    assert.match(signed.kid, /^[a-f0-9]{64}$/);
    assert.equal(signed.kid, goManifest.kid);
    assert.equal(JSON.parse(payload).kid, signed.kid);
    assert.equal(goManifest.bridge_sha256, (await import('node:crypto')).createHash('sha256').update(goExe).digest('hex'));
    const directBody = {game:'bf4',device,gameId:'36028797039321897',role:'soldier'};
    assert.equal((await request('/api/launcher/join-ticket',directBody)).status,401);
    assert.equal((await request('/api/launcher/join-ticket',directBody,bob)).status,403);
    for (const invalid of [{...directBody,game:'bf1'}, {...directBody,role:'commander'}, {...directBody,gameId:'123 --flag'}]) {
      assert.equal((await request('/api/launcher/join-ticket',invalid,alice)).status,400);
    }
    const goJoin = await request('/api/launcher/join-ticket',directBody,alice);
    assert.equal(goJoin.status,200);
    const goTicket = await goJoin.json();
    assert.ok(goTicket.protocolUri.startsWith('bfreborn://ticket/'));
    const goParts = goTicket.protocolUri.slice('bfreborn://ticket/'.length).split('.');
    assert.equal(JSON.parse(Buffer.from(goParts[0],"base64url")).kid, signed.kid);
    assert.equal(JSON.parse(Buffer.from(goParts[0],'base64url')).gameId,directBody.gameId);
    assert.equal(verify('RSA-SHA256',Buffer.from(goParts[0]),{key:inspection.public_key,format:'jwk'},Buffer.from(goParts[1],'base64url')),true);
    assert.equal(inspection.direct_join,true);
    assert.equal(verify('RSA-SHA256',Buffer.from(ticket[0]),{key:inspection.public_key,format:'jwk'},Buffer.from(ticket[1],'base64url')),true);
    assert.equal((await request('/api/launcher',{action:'launch',game:'bf4',store:'ea',device},bob)).status,403);
    assert.equal((await request('/api/launcher',{action:'join',game:'bf4',store:'ea',device,server:crypto.randomUUID()},alice)).status,410);
  });
  await t.test('Squad Night event link and RSVP work through the built application', async () => {
    const response = await request('/api/community', {
      action:'event-create', game:'bf6', title:'Squad Night', description:'Portal Conquest', starts:Date.now()+86400000,
      primaryServer:{game:'bf6',name:'Primary Portal',experienceCode:'ABC123'},
      backupServer:{game:'bf6',name:'Backup Portal',joinCode:'LOBBY42'},
    }, alice);
    assert.equal(response.status, 200, await response.clone().text());
    squadNight = (await response.json()).id;
    assert.match(await (await request('/bf6/community/event/' + squadNight)).text(), /id="root"/);
    assert.equal((await (await request('/api/community?event=' + squadNight)).json()).me, null);
    assert.equal((await request('/api/community?event=' + squadNight, null, bob)).status,404);
    const event = (await (await request('/api/community?event=' + squadNight, null, charlie)).json()).event;
    assert.equal(event.primaryServer.experienceCode, 'ABC123');
    assert.equal(event.backupServer.joinCode, 'LOBBY42');
    assert.equal((await request('/api/community', {action:'event-join',target:squadNight}, charlie)).status,200);
  });
  await t.test('restart preserves accounts, favourites, events and the BF6 snapshot',async()=>{
    const before=readFileSync(join(data,'launcher-private.pem'),'utf8');
    const fresh=await rpc().servers.list({game:'bf6'});
    assert.equal(fresh.feed.state,'fresh');
    assert.equal(fresh.servers[0].name,'Portal restart fixture');
    await stop();await start(true);
    const stale=await rpc().servers.list({game:'bf6'});
    assert.equal(stale.feed.state,'stale');
    assert.equal(stale.feed.fetchedAt,fresh.feed.fetchedAt);
    assert.equal(stale.servers[0].name,'Portal restart fixture');
    const savedEvent=(await (await request('/api/community?event='+squadNight,null,charlie)).json()).event;
    assert.equal(savedEvent.joined,1);
    assert.equal(savedEvent.backupServer.joinCode,'LOBBY42');
    assert.equal((await (await request('/api/auth',null,alice)).json()).username,'alice_test');
    assert.equal((await rpc(alice).favorites.list({clientId:'cpanel-test-client'})).length,1);
    assert.equal((await rpc(alice).analyst.read({id:privateTracker})).snapshots[0].data.kills,100);
    await rpc(alice).analyst.remove({id:privateTracker});assert.deepEqual(await rpc(alice).analyst.list({}),[]);
    assert.equal(readFileSync(join(data,'launcher-private.pem'),'utf8'),before);
    assert.ok(existsSync(join(data,'reborn.sqlite')));
  });
  await t.test('backup creates a consistent private database snapshot and preserves the signing key',async()=>{
    const output=execFileSync(process.execPath,['scripts/backup.mjs'],{cwd:root,env:{...process.env,APP_ORIGIN:origin,REBORN_DATA_DIR:data},encoding:'utf8'});
    const path=/Backup created: (.+)/.exec(output)[1];
    const saved=new DatabaseSync(join(path,'reborn.sqlite'),{readOnly:true});
    assert.equal(saved.prepare('SELECT count(*) AS n FROM reborn_accounts').get().n,3);saved.close();
    assert.equal(readFileSync(join(path,'launcher-private.pem'),'utf8'),readFileSync(join(data,'launcher-private.pem'),'utf8'));
    rmSync(path,{recursive:true,force:true});
  });
});
