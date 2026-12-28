import { fileURLToPath } from 'node:url';
import { join,dirname,resolve } from 'node:path';
import { existsSync,readFileSync,readdirSync,mkdirSync,copyFileSync,writeFileSync } from 'node:fs';
import { cp,rm,mkdir,writeFile,readFile } from 'node:fs/promises';
import { build as clientBuild } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/postcss';
import { writeRelease } from './release.mjs';
import { writeBridgeStrings } from './bridge-strings.mjs';
import { precompress,writeWeaponData } from './weapon-data.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));process.chdir(root);writeRelease();writeBridgeStrings();writeWeaponData(new URL('../',import.meta.url));
const esbuild=await import(process.env.REBORN_ESBUILD_MODULE||'esbuild');
const packages=new Map();
const { version } = JSON.parse(await readFile('package.json','utf8'));
function notice(id){
  if(!id.includes('node_modules/'))return;
  let directory=dirname(resolve(root,id.split('?')[0]));
  while(directory!==dirname(directory)){
    const file=join(directory,'package.json');
    if(existsSync(file)){
      const p=JSON.parse(readFileSync(file,'utf8'));
      if(p.name&&p.version)packages.set(p.name,{name:p.name,version:p.version,license:p.license||'See included notice',directory});
      return;
    }
    directory=dirname(directory);
  }
}
notice(join(root,'node_modules/tailwindcss/package.json'));
notice(join(root,'node_modules/tw-animate-css/package.json'));
await mkdir('server',{recursive:true});
await esbuild.build({entryPoints:['node/application.ts'],outfile:'server/index.mjs',bundle:true,platform:'node',format:'esm',target:'node22.16',alias:{'cloudflare:workers':join(root,'runtime/env.mjs')},legalComments:'external',banner:{js:"import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);"},metafile:true}).then(result=>{Object.keys(result.metafile.inputs).forEach(notice);return writeFile('server/build-info.json',JSON.stringify({version,runtime:'node',bundled:true,inputs:Object.keys(result.metafile.inputs).length},null,2)+'\n');});
await rm('public/assets',{recursive:true,force:true});
await clientBuild({root,configFile:false,publicDir:'public',plugins:[react(),{name:'reborn-notices',generateBundle(){for(const id of this.getModuleIds())notice(id);}}],css:{postcss:{plugins:[tailwind()]}},build:{outDir:'.build/client',emptyOutDir:true,target:'es2022',sourcemap:false,
  // React and the query client change far less often than the app, so returning visitors keep them cached across releases.
  rolldownOptions:{input:['index.html','bridge-preview.html'],output:{codeSplitting:{groups:[{name:'vendor',test:/node_modules[\\/](?:react|react-dom|scheduler|@tanstack|wouter|use-sync-external-store|regexparam)[\\/]/}]}}}}});
await cp('.build/client','public',{recursive:true});
for(const name of readdirSync('public/assets'))if(/^weapons-bf\d-.*\.json$/.test(name))precompress('public/assets/'+name);
await rm('.build',{recursive:true,force:true});
await rm('THIRD-PARTY-NOTICES',{recursive:true,force:true});
const list=[];
for(const p of [...packages.values()].sort((a,b)=>a.name.localeCompare(b.name))){
  const out=join(root,'THIRD-PARTY-NOTICES',p.name.replace(/[^a-z0-9._-]/gi,'_')+'-'+p.version);mkdirSync(out,{recursive:true});
  for(const file of readdirSync(p.directory))if(/^(?:licen[cs]e|notice)(?:$|[._-])/i.test(file))try{copyFileSync(join(p.directory,file),join(out,file));}catch{}
  list.push({name:p.name,version:p.version,license:p.license});
}
mkdirSync('THIRD-PARTY-NOTICES',{recursive:true});writeFileSync('THIRD-PARTY-NOTICES/packages.json',JSON.stringify(list,null,2)+'\n');
console.log('Built standalone Node server and browser assets. No runtime npm install is needed.');
