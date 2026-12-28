import {manifestSigner,publicPin} from './launcher-keys.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const bridgePath = '/downloads/RebornBridge.exe';
const legacyPath = '/downloads/Reborn-Bridge-Setup.exe';

export function createBridgeHandler(config, metadata) {
  const binary = readFileSync(new URL('../bridge/RebornBridge.exe', import.meta.url));
  const signedConfig = manifestSigner(config);
  const manifest = JSON.stringify({
    ...metadata, kid:publicPin(config.publicKey).kid, bridge_url: config.origin + bridgePath,
    bridge_sha256: createHash('sha256').update(binary).digest('hex')
  });
  return function bridgeResponse(request, url) {
    const path = url.pathname;
    if (request.method !== 'GET' && request.method !== 'HEAD') return null;
    const head = request.method === 'HEAD';
    if (path === '/api/launcher/bridge-config' || path === '/downloads/bridge-manifest.json') {
      const body = path === '/api/launcher/bridge-config' ? signedConfig() : manifest;
      return new Response(head ? null : body, {headers: {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store'
      }});
    }
    if (path !== bridgePath && path !== legacyPath) return null;
    // The name is only a UI hint. A signed ticket is still required to join.
    const server = url.searchParams.get('server') || '';
    const suffix = /^[a-z0-9_-]{1,128}$/i.test(server) ? '-' + server : '';
    return new Response(head ? null : binary, {headers: {
      'Content-Type': 'application/octet-stream', 'Content-Length': String(binary.length),
      'Content-Disposition': `attachment; filename="RebornBridge${suffix}.exe"`,
      'Cache-Control': 'no-store'
    }});
  };
}
