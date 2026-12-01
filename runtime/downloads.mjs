import { readFileSync,readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './config.mjs';
import { makeZip } from './zip.mjs';
import manifest from '../launcher/bridge/manifest.json' with { type: 'json' };
const original='https://battlelog-reborn.validibis.chatgpt.site';
export function createDownloads(config) {
  const jwk={...config.publicKey.export({format:'jwk'}),alg:'RS256',ext:true};
  const entries=[];
  for (const name of readdirSync(join(root,'launcher/bridge')).sort()) {
    if(!/\.(js|json|txt)$/.test(name))continue;
    let content=readFileSync(join(root,'launcher/bridge',name),'utf8').replaceAll(original,config.origin);
    if(name==='trust.js')content=`export const SITE = ${JSON.stringify(config.origin)};\nexport const KEY = ${JSON.stringify(jwk)};\n`;
    entries.push(['RebornJoinBridge/'+name,content]);
  }
  entries.push(['RebornJoinBridge/DOMAIN-SETUP.txt',`This bridge is pinned to ${config.origin}.\nLoad this folder as an unpacked extension in Chrome or Edge.\nFor normal BF4 server joins, open Reborn in this same browser profile. A Windows companion is optional.\nNo EA password or private signing key is included.\n`]);
  const windows=[];
  for(const name of readdirSync(join(root,'launcher/windows')).sort()) {
    if(!/\.(cs|txt|cmd|config)$/.test(name)||name==='CoreTests.cs'||name==='TrustedSite.cs')continue;
    windows.push(['RebornLauncher/'+name,readFileSync(join(root,'launcher/windows',name),'utf8').replaceAll(original,config.origin)]);
  }
  const modulus=Buffer.from(jwk.n,'base64url').toString('base64'),exponent=Buffer.from(jwk.e,'base64url').toString('base64');
  windows.push(['RebornLauncher/TrustedSite.cs',`namespace RebornLauncher { static class TrustedSite { public const string Origin = ${JSON.stringify(config.origin)}; public const string Modulus = "${modulus}"; public const string Exponent = "${exponent}"; } }\n`]);
  windows.push(['BUILD-AND-RUN.cmd','@echo off\r\ncd /d "%~dp0RebornLauncher"\r\ncall build.cmd\r\nif not exist RebornLauncher.exe exit /b 1\r\nstart "" RebornLauncher.exe\r\n']);
  windows.push(['START-HERE.txt',`Battlelog Reborn Windows launcher for ${config.origin}\r\n\r\n1. Extract the entire ZIP on Windows 10/11.\r\n2. Run BUILD-AND-RUN.cmd. It compiles the included C# source on your PC.\r\n3. If the compiler is missing, install the Microsoft .NET Framework 4.8 Developer Pack, then retry.\r\n4. In the launcher choose Install / register browser links.\r\n5. For EA app choose your installed bf4.exe.\r\n6. Install the included RebornJoinBridge folder via Load unpacked in Chrome/Edge.\r\n7. Pair this PC with your Reborn account at ${config.origin}.\r\n\r\nThis package contains source and a build script, not a precompiled executable.\r\nThe public trust key is pinned to this domain. The private signing key stays on the server.\r\nReplace clients and pair again when moving from the old test domain.\r\nBF4 joining uses the browser bridge and the official Battlelog confirmation. The Windows companion is optional for server joining.\r\nDeveloped by KizaTheMan. Inspired by Better Battlelog.\r\n`]);
  windows.push(['release.json',JSON.stringify({version:'0.3.2-cpanel',bridge_version:manifest.version,site:config.origin,windows_binary_included:false,requires_windows_build:true,windows_runtime_tested:false,game_join_runtime_tested:false,public_key:jwk},null,2)]);
  const bridge=makeZip(entries),launcher=makeZip([...windows,...entries]);
  return new Map([
    [`/downloads/Reborn-BF4-Join-Bridge-beta-${manifest.version}.zip`,bridge],
    ['/downloads/Reborn-BF4-Join-Bridge-beta-0.4.1.zip',bridge],
    ['/downloads/Reborn-BF4-Join-Bridge-beta-0.4.0.zip',bridge],
    ['/downloads/Reborn-BF4-Join-Bridge-beta-0.3.2.zip',bridge],
    ['/downloads/RebornLauncher-BF4-beta-0.3.2.zip',launcher],
  ]);
}
