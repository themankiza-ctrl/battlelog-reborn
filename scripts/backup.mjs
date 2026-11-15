import { DatabaseSync } from 'node:sqlite';
import { mkdirSync,copyFileSync,existsSync,chmodSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig,root } from '../runtime/config.mjs';
if(existsSync(join(root,'.env')))process.loadEnvFile(join(root,'.env'));
const config=loadConfig(),out=join(root,'backups',new Date().toISOString().replace(/[:.]/g,'-'));
mkdirSync(out,{recursive:true,mode:0o700});
const source=join(config.dataDir,'reborn.sqlite');
if(!existsSync(source))throw new Error('Start Reborn once before creating a database backup.');
const db=new DatabaseSync(source);
const snapshot=join(out,'reborn.sqlite');db.prepare('VACUUM INTO ?').run(snapshot);db.close();chmodSync(snapshot,0o600);
if(existsSync(join(config.dataDir,'launcher-private.pem'))){copyFileSync(join(config.dataDir,'launcher-private.pem'),join(out,'launcher-private.pem'));chmodSync(join(out,'launcher-private.pem'),0o600);}
console.log('Backup created: '+out+'\nKeep it private. Also back up .env / cPanel environment settings separately.');
