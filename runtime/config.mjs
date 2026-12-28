import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { generateKeyPairSync, createPublicKey, createPrivateKey } from 'node:crypto';

import {ticketKeys} from './launcher-keys.mjs';
export const root=fileURLToPath(new URL('../',import.meta.url));
export function loadConfig() {
  const value=process.env.APP_ORIGIN;
  if (!value) throw new Error('Set APP_ORIGIN=https://your-domain.example in the cPanel application environment, then restart.');
  const url=new URL(value);
  if (url.origin!==value.replace(/\/$/,'')||url.username||url.password) throw new Error('APP_ORIGIN must be the exact domain origin, with no path, query or credentials.');
  const local=process.env.NODE_ENV==='test'||(url.hostname==='localhost'||url.hostname==='127.0.0.1');
  if (url.protocol!=='https:' && !(local&&url.protocol==='http:')) throw new Error('APP_ORIGIN must use HTTPS. Enable the domain SSL certificate first.');
  const dataDir=resolve(root,process.env.REBORN_DATA_DIR||'data');
  const publicDir=join(root,'public');
  if (dataDir===publicDir||dataDir.startsWith(publicDir+'/')) throw new Error('REBORN_DATA_DIR must be outside the public directory.');
  mkdirSync(dataDir,{recursive:true,mode:0o700});
  chmodSync(dataDir,0o700);
  let key=process.env.REBORN_LAUNCHER_SIGNING_KEY?.replaceAll('\\n','\n');
  if (!key) {
    const filename=join(dataDir,'launcher-private.pem');
    try { key=readFileSync(filename,'utf8'); }
    catch (error) {
      if (error.code!=='ENOENT') throw error;
      const generated=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'});
      try { writeFileSync(filename,generated,{flag:'wx',mode:0o600}); }
      catch (error) { if (error.code!=='EEXIST') throw error; }
      key=readFileSync(filename,'utf8');
    }
    chmodSync(filename,0o600);
  }
  const privateKey=createPrivateKey(key);
  if(privateKey.asymmetricKeyType!=='rsa'||privateKey.asymmetricKeyDetails.modulusLength<2048) throw new Error('The launcher signing key must be an RSA key of at least 2048 bits.');
  return {...ticketKeys(key,process.env),origin:url.origin,dataDir,publicDir,key,publicKey:createPublicKey(privateKey),steamKey:process.env.STEAM_WEB_API_KEY||undefined,trustProxy:process.env.TRUST_PROXY==='1'};
}
