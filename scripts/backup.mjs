import { DatabaseSync } from 'node:sqlite';
import { mkdirSync,copyFileSync,existsSync,chmodSync,readdirSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig,root } from '../runtime/config.mjs';
if(existsSync(join(root,'.env')))process.loadEnvFile(join(root,'.env'));
const config=loadConfig(),backupsRoot=join(root,'backups'),out=join(backupsRoot,new Date().toISOString().replace(/[:.]/g,'-'));
mkdirSync(out,{recursive:true,mode:0o700});
const source=join(config.dataDir,'reborn.sqlite');
if(!existsSync(source))throw new Error('Start Reborn once before creating a database backup.');
const db=new DatabaseSync(source);
db.exec('PRAGMA busy_timeout=5000;');
const snapshot=join(out,'reborn.sqlite');
try{db.prepare('VACUUM INTO ?').run(snapshot);}finally{db.close();}
chmodSync(snapshot,0o600);
if(existsSync(join(config.dataDir,'launcher-private.pem'))){copyFileSync(join(config.dataDir,'launcher-private.pem'),join(out,'launcher-private.pem'));chmodSync(join(out,'launcher-private.pem'),0o600);}
const keepRaw=Number(process.env.REBORN_BACKUP_KEEP||14);
const keep=Number.isInteger(keepRaw)&&keepRaw>=1?keepRaw:14;
const dirs=readdirSync(backupsRoot).filter(n=>/^\d{4}-\d{2}-\d{2}T/.test(n)).sort();
for(const old of dirs.slice(0,Math.max(0,dirs.length-keep))){rmSync(join(backupsRoot,old),{recursive:true,force:true});}
console.log('Backup created: '+out+'\nRetaining up to '+keep+' snapshots.\nKeep it private. Also back up .env / cPanel environment settings separately.');

