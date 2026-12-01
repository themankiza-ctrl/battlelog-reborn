import { installBattlescreen } from './battlescreen-worker.js';
import { verifyRequest } from './verify.js';
import { SITE } from './trust.js';
import { officialJoin } from './official.js';
export { officialJoin } from './official.js';
const officialOrigin='https://battlelog.battlefield.com';
const browserJoinLifetime = 15 * 60 * 1000;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function installBridge(api=chrome,verify=verifyRequest) {
  let queue=Promise.resolve();
  api.runtime.onMessage.addListener((message,sender,respond)=>{
    if(!['inspect','join','watch','poll','cancel','stop','resume','open-browser','inspect-browser','join-browser','diagnose'].includes(message?.action))return false;
    queue=queue.catch(()=>{}).then(async()=>{
      try {
        if(sender.id!==api.runtime.id||!sender.tab?.id||sender.frameId!==0||!sender.url)throw new Error('Unsupported bridge caller.');
        const url=new URL(sender.url),isOfficial=url.origin===officialOrigin,isSite=url.origin===SITE;
        if(!isOfficial&&!isSite)throw new Error('Unsupported bridge origin.');
        const now=Date.now(),saved=await api.storage.session.get('sessions');
        const sessions=Object.fromEntries(Object.entries(saved.sessions||{}).filter(([,s])=>s.until>now));
        let t,s,nonce=message.nonce;
        const doc=sender.documentId||null;
        function report(session, result = session.last || {}) {
          const battlelogTab = result.issue === 'tab-lost' ? 'unavailable'
            : session.officialDoc ? 'checked'
              : session.officialTab ? 'opened' : 'waiting';
          return { nonce: session.nonce, server: session.server, ...result, battlelogTab };
        }
        async function save(){await api.storage.session.set({sessions});}
        async function execute(session,action){
          if(!session.officialTab)return {phase:'waiting',message:'Waiting for Windows confirmation and the official Battlelog tab…',terminal:false,canCancel:false};
          try {
            const target=session.officialDoc?{tabId:session.officialTab,documentIds:[session.officialDoc]}:{tabId:session.officialTab,frameIds:[0]};
            const results=await api.scripting.executeScript({target,world:'MAIN',func:officialJoin,args:[session.server,action,session.nonce]});
            const result=results[0]?.result;
            if(!result)throw new Error('No result');
            return result;
          }catch{return {phase:'unavailable',message:'The Battlelog tab closed, navigated or reloaded. Check its launch panel.',issue:'tab-lost',terminal:true,canCancel:false};}
        }
        if (message.action === 'open-browser') {
          if (!isSite || !uuid.test(message.server || '')) throw new Error('Invalid Reborn BF4 server.');
          const server = message.server.toLowerCase();
          const pending = Object.values(sessions).find(x =>
            x.browser && !x.consumed && !x.submitted && !x.last?.terminal && x.ticketExpires > now &&
            x.siteTab === sender.tab.id && x.siteDoc === doc && x.server === server
          );
          if (pending) {
            try {
              await api.tabs.update(pending.officialTab, { active: true });
              return respond(report(pending));
            } catch {
              delete sessions[pending.nonce];
            }
          }
          nonce = crypto.randomUUID();
          const tab = await api.tabs.create({
            url: officialOrigin + '/bf4/servers/show/pc/' + server + '/',
            openerTabId: sender.tab.id,
          });
          s = {
            browser: true, nonce, server, siteTab: sender.tab.id, siteDoc: doc, officialTab: tab.id,
            until: now + browserJoinLifetime, ticketExpires: now + browserJoinLifetime,
            last: { phase: 'waiting', message: 'Battlelog opened. Confirm the join there.' },
          };
          sessions[nonce] = s;
          if (Object.keys(sessions).length > 20) delete sessions[Object.keys(sessions)[0]];
          await save();
          return respond(report(s));
        }
        if (message.action === 'inspect-browser' || message.action === 'join-browser') {
          if (!isOfficial || (sender.documentLifecycle && sender.documentLifecycle !== 'active')) {
            throw new Error('Open the active BF4 server page on Battlelog.');
          }
          const server = url.pathname.match(/^\/bf4\/servers\/show\/pc\/([a-f0-9-]{36})(?:\/|$)/i)?.[1]?.toLowerCase();
          s = Object.values(sessions).find(x => x.browser && x.officialTab === sender.tab.id && x.server === server);
          if (!s) return respond({ empty: true });
          if (s.submitted || s.consumed) return respond({ empty: true });
          if (now >= s.ticketExpires) return respond({ error: 'This request expired. Use the Battlelog Join button.' });
          if (message.action === 'inspect-browser') {
            s.officialDoc = doc;
            const result = await execute(s, 'inspect');
            s.last = result.ready
              ? { phase: 'ready', persona: result.persona, message: 'Confirm the join on Battlelog.' }
              : { phase: 'waiting', message: result.error || result.message, issue: result.issue || 'battlelog-unready' };
            await save();
            return respond({ ...result, nonce: s.nonce, server: s.server, expires: s.ticketExpires });
          }
          if (message.nonce !== s.nonce || s.officialDoc !== doc || s.last?.phase !== 'ready') {
            throw new Error('Check the selected BF4 soldier before joining.');
          }
          // A browser join can only be attempted once by its confirmed top-level document.
          s.consumed = true;
          await save();
          const result = await execute(s, 'join');
          s.submitted = !!result.submitted;
          s.until = Date.now() + 2 * 60 * 60 * 1000;
          s.last = s.submitted ? result : { ...result, phase: result.phase || 'error', terminal: true };
          await save();
          return respond(report(s));
        }
        if (message.action === 'diagnose') {
          if (!isSite) throw new Error('Open Launch Doctor in Reborn.');
          s = Object.values(sessions).findLast(x => x.siteTab === sender.tab.id && x.siteDoc === doc);
          if (!s?.officialTab) return respond({ battlelogTab: s ? 'waiting' : null });
          try {
            const tab = await api.tabs.get(s.officialTab);
            if (!tab.url) return respond({ battlelogTab: s.officialDoc ? 'unavailable' : 'waiting' });
            const page = new URL(tab.url);
            const expected = officialOrigin + '/bf4/servers/show/pc/' + s.server.toLowerCase();
            const activePage = (page.origin + page.pathname).toLowerCase().replace(/\/$/, '');
            const matches = activePage === expected || activePage.startsWith(expected + '/');
            return respond({ battlelogTab: matches ? (s.officialDoc ? 'checked' : 'opened') : s.officialDoc ? 'unavailable' : 'waiting' });
          } catch {
            return respond({ battlelogTab: 'unavailable' });
          }
        }
        if(message.action==='resume'){
          s=Object.values(sessions).findLast(x=>isSite?x.siteTab===sender.tab.id&&x.siteDoc===doc:x.officialTab===sender.tab.id&&x.officialDoc===doc);
          return respond(s?report(s):{empty:true});
        }
        if(['watch','inspect','join'].includes(message.action)){
          if(message.action==='watch'?!isSite:!isOfficial)throw new Error('This action is not available on this page.');
          let page=sender.url;
          if(isSite){
            // Decode only to build the URL for verification. No decoded field is trusted.
            if(typeof message.token!=='string'||message.token.length>4080)throw new Error('Invalid join request.');
            const raw=JSON.parse(atob(message.token.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));
            if(!uuid.test(raw.server||''))throw new Error('Invalid server request.');
            page=officialOrigin+'/bf4/servers/show/pc/'+raw.server+'/';
          }
          t=await verify(message.token,page);nonce=t.nonce;
          const used=(await api.storage.local.get('used')).used||[];
          if(used.some(x=>x.nonce===nonce))throw new Error('This request was already used. Prepare a new one in Reborn.');
          s=sessions[nonce]||{nonce,server:t.server,until:now+2*60*60*1000,ticketExpires:t.expires};
          if(message.action==='watch'){
            s.siteTab=sender.tab.id;s.siteDoc=doc;sessions[nonce]=s;
            if(Object.keys(sessions).length>20)delete sessions[Object.keys(sessions)[0]];
            await save();return respond(report(s,{phase:'waiting',message:'Waiting for Windows confirmation and Battlelog…'}));
          }
          if(s.officialTab&&(s.officialTab!==sender.tab.id||s.officialDoc!==doc))throw new Error('This request is already attached to another Battlelog tab.');
          s.officialTab=sender.tab.id;s.officialDoc=doc;sessions[nonce]=s;
          if(Object.keys(sessions).length>20)delete sessions[Object.keys(sessions)[0]];
          if(message.action==='join')await api.storage.local.set({used:[...used.filter(x=>x.expires>now),{nonce,expires:t.expires}].slice(-100)});
          const result=await execute(s,message.action);
          if(message.action==='join'){s.submitted=!!result.submitted;s.last=result;}else if(result.ready){s.last={phase:'ready',message:'Confirm your EA soldier in the Battlelog tab.',persona:result.persona,terminal:false,canCancel:false};}
          await save();return respond({...result,nonce,username:t.username,server:t.server,expires:t.expires});
        }
        if(!uuid.test(nonce||''))throw new Error('Invalid monitoring session.');
        s=sessions[nonce];
        if(!s||(isSite?(s.siteTab!==sender.tab.id||s.siteDoc!==doc):(s.officialTab!==sender.tab.id||s.officialDoc!==doc)))throw new Error('This monitoring session belongs to another tab or has expired.');
        if(message.action!=='poll'&&!s.submitted)throw new Error('No active join to control.');
        if(!s.submitted){
          if(now>=s.ticketExpires&&!s.last?.terminal)s.last={phase:'expired',message:'The join request expired. Prepare a new request in Reborn.',terminal:true,canCancel:false};
          return respond(report(s,s.last||{phase:'waiting',message:'Waiting for Windows confirmation and Battlelog…'}));
        }
        if(s.last?.terminal)return respond(report(s));
        const result=await execute(s,message.action);
        if(!result.error)s.last=result;
        await save();respond(report(s,result));
      }catch(error){respond({error:error.message||'Join bridge failed. Prepare a new request.'});}
    });return true;
  });
}
installBridge();

if(globalThis.chrome?.runtime?.onConnect)installBattlescreen();
