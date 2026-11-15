import { installBattlescreen } from './battlescreen-worker.js';
import { verifyRequest } from './verify.js';
import { SITE } from './trust.js';
import { officialJoin } from './official.js';
export { officialJoin } from './official.js';
const officialOrigin='https://battlelog.battlefield.com';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function installBridge(api=chrome,verify=verifyRequest) {
  let queue=Promise.resolve();
  api.runtime.onMessage.addListener((message,sender,respond)=>{
    if(!['inspect','join','watch','poll','cancel','stop','resume'].includes(message?.action))return false;
    queue=queue.catch(()=>{}).then(async()=>{
      try {
        if(sender.id!==api.runtime.id||!sender.tab?.id||sender.frameId!==0||!sender.url)throw new Error('Unsupported bridge caller.');
        const url=new URL(sender.url),isOfficial=url.origin===officialOrigin,isSite=url.origin===SITE;
        if(!isOfficial&&!isSite)throw new Error('Unsupported bridge origin.');
        const now=Date.now(),saved=await api.storage.session.get('sessions');
        const sessions=Object.fromEntries(Object.entries(saved.sessions||{}).filter(([,s])=>s.until>now));
        let t,s,nonce=message.nonce;
        const doc=sender.documentId||null;
        async function save(){await api.storage.session.set({sessions});}
        async function execute(session,action){
          if(!session.officialTab)return {phase:'waiting',message:'Waiting for Windows confirmation and the official Battlelog tab…',terminal:false,canCancel:false};
          try {
            const target=session.officialDoc?{tabId:session.officialTab,documentIds:[session.officialDoc]}:{tabId:session.officialTab,frameIds:[0]};
            const results=await api.scripting.executeScript({target,world:'MAIN',func:officialJoin,args:[session.server,action,session.nonce]});
            const result=results[0]?.result;
            if(!result)throw new Error('No result');
            return result;
          }catch{return {phase:'unavailable',message:'The Battlelog tab closed, navigated or reloaded. Check its launch panel.',terminal:true,canCancel:false};}
        }
        if(message.action==='resume'){
          s=Object.values(sessions).findLast(x=>isSite?x.siteTab===sender.tab.id&&x.siteDoc===doc:x.officialTab===sender.tab.id&&x.officialDoc===doc);
          return respond(s?{nonce:s.nonce,server:s.server,...(s.last||{})}:{empty:true});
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
            await save();return respond({nonce,server:s.server,phase:'waiting',message:'Waiting for Windows confirmation and Battlelog…'});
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
          return respond({nonce,server:s.server,...(s.last||{phase:'waiting',message:'Waiting for Windows confirmation and Battlelog…'})});
        }
        if(s.last?.terminal)return respond({nonce,server:s.server,...s.last});
        const result=await execute(s,message.action);
        if(!result.error)s.last=result;
        await save();respond({nonce,server:s.server,...result});
      }catch(error){respond({error:error.message||'Join bridge failed. Prepare a new request.'});}
    });return true;
  });
}
installBridge();

if(globalThis.chrome?.runtime?.onConnect)installBattlescreen();
