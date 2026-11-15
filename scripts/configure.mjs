import { writeFileSync,readFileSync,existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const path=fileURLToPath(new URL('../.env',import.meta.url)),value=process.argv[2];
if(!value)throw new Error('Usage: node scripts/configure.mjs https://your-domain.example');
const url=new URL(value);if(url.protocol!=='https:'||url.origin!==value.replace(/\/$/,''))throw new Error('Use an HTTPS domain origin with no path.');
let content=existsSync(path)?readFileSync(path,'utf8'):'';
content=content.replace(/^APP_ORIGIN=.*\r?\n?/m,'');
writeFileSync(path,'APP_ORIGIN='+url.origin+'\n'+content,{mode:0o600});
console.log('Configured '+url.origin+'. Restart the cPanel app. cPanel environment variables take priority over .env.');
