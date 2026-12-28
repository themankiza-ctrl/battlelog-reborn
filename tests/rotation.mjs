import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,randomUUID,createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {manifestSigner,publicPin,ticketKeys} from '../runtime/launcher-keys.mjs';
import {verifyRequest} from '../launcher/bridge/verify.js';

const origin='https://test.invalid', now=Date.now();
function generate(){
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  return {publicKey,key:privateKey.export({type:'pkcs8',format:'pem'}),pin:publicPin(publicKey)};
}
const root=generate(),active=generate(),old=generate(),other=generate();
const config={origin,...root,...ticketKeys(root.key,{
  REBORN_TICKET_SIGNING_KEY:active.key,
  REBORN_PREVIOUS_TICKET_PUBLIC_KEY:old.publicKey.export({type:'spki',format:'pem'})
})};
const signed=manifestSigner(config)(now);
const rootJwk=root.publicKey.export({format:'jwk'});
const state={Device:randomUUID(),Challenge:'test challenge',Account:randomUUID()};
const server=randomUUID(),page='https://battlelog.battlefield.com/bf4/servers/show/pc/'+server+'/';
function token(key,kid=key.pin.kid,go=false){
  const body=Buffer.from(JSON.stringify({
    kid,site:origin,device:state.Device,account:state.Account,username:'test',nonce:randomUUID(),
    game:'bf4',issued:now,expires:now+60000,proof:createHash('sha256').update(state.Challenge).digest('hex'),
    ...(go?{v:3,action:'direct-join',gameId:'42'}:{v:2,action:'join',store:'ea',server})
  })).toString('base64url');
  return body+'.'+sign('sha256',Buffer.from(body),key.key).toString('base64url');
}
test('root, active, overlap, mismatched ID, retired key and invalid manifests',async t=>{
  let manifest=signed;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(url,origin+'/api/launcher/bridge-config');
    assert.equal(opts.redirect,'error');
    return new Response(manifest);
  });
  const verify=(k,id)=>verifyRequest(token(k,id),page,now,rootJwk,origin);
  for(const k of [root,active,old])assert.equal((await verify(k)).kid,k.pin.kid);
  await assert.rejects(verify(other));
  await assert.rejects(verify(active,old.pin.kid));
  await assert.rejects(verify(root,active.pin.kid));
  await assert.rejects(verify(active,'bad'));
  manifest=manifestSigner({...config,ticketKeys:[active.pin]})(now);
  await assert.rejects(verify(old));
  manifest=manifestSigner(config)(now-200000);
  await assert.rejects(verify(active));
  manifest=manifestSigner({...config,origin:'https://wrong.invalid'})(now);
  await assert.rejects(verify(active));
  manifest=JSON.stringify({...JSON.parse(signed),signature:'AA'});
  await assert.rejects(verify(active));
  assert.throws(()=>ticketKeys(root.key,{REBORN_PREVIOUS_TICKET_PUBLIC_KEY:old.key}));
});
if(process.env.REBORN_ROTATION_VECTORS){
  writeFileSync(process.env.REBORN_ROTATION_VECTORS,JSON.stringify({
    signed,origin,pin:root.pin.kid,state,now,
    cases:[[active,true],[old,true],[other,false],[active,false,old.pin.kid],[root,true]].map(([k,valid,id])=>({
      link:'bfreborn://ticket/'+token(k,id,true),valid
    }))
  }));
}
