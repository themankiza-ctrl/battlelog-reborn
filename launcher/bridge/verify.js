import { SITE, KEY } from './trust.js';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function decode(s) {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error('Invalid request encoding.');
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const importPin = jwk => crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
const utf8 = value => new TextEncoder().encode(value);
const parse = bytes => JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(bytes));
async function fingerprint(modulus, exponent) {
  const digest = await crypto.subtle.digest('SHA-256', utf8(modulus+'\n'+exponent));
  return Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('');
}

async function resolveKey(kid, root, site, now) {
  const trusted = await importPin(root);
  if (kid === undefined) return trusted; // Legacy tickets can only use the pinned key.
  if (typeof kid !== 'string' || !/^[a-f0-9]{64}$/.test(kid)) throw new Error('Invalid key ID.');
  const modulus = btoa(String.fromCharCode(...decode(root.n)));
  const exponent = btoa(String.fromCharCode(...decode(root.e)));
  const pin = await fingerprint(modulus,exponent);
  if (kid === pin) return trusted;
  const response = await fetch(site+'/api/launcher/bridge-config', {
    redirect:'error', credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Unable to refresh Bridge keys.');
  const raw = await response.text();
  if (raw.length > 16384) throw new Error('Invalid Bridge configuration.');
  const envelope = JSON.parse(raw);
  const payload = decode(envelope.payload);
  if (envelope.kid !== pin || !await crypto.subtle.verify(algorithm,trusted,decode(envelope.signature),payload))
    throw new Error('Invalid configuration signature.');
  const config = parse(payload);
  if (config.purpose !== 'reborn-bridge-config-v1' || config.origin !== site ||
      config.kid !== pin || config.modulus !== modulus || config.exponent !== exponent ||
      !Number.isSafeInteger(config.issued) || !Number.isSafeInteger(config.expires) ||
      config.issued > now+30000 || config.expires <= now || config.expires <= config.issued ||
      config.expires-config.issued > 180000 || !Array.isArray(config.keys) ||
      config.keys.length < 1 || config.keys.length > 2)
    throw new Error('Invalid or expired Bridge key list.');
  const pins = new Map();
  for (const k of config.keys) {
    const size = atob(k.modulus).length;
    if (pins.has(k.kid) || size<256 || size>512 || k.exponent!=='AQAB' ||
        await fingerprint(k.modulus,k.exponent)!==k.kid) throw new Error('Invalid public key.');
    pins.set(k.kid,{kty:'RSA',n:k.modulus.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''),e:k.exponent});
  }
  if (!pins.has(config.activeKid) || !pins.has(kid)) throw new Error('Unknown ticket key.');
  return importPin(pins.get(kid));
}

export async function verifyRequest(token, pageUrl, now = Date.now(), publicKey = KEY, trustedSite = SITE) {
  if (typeof token !== 'string' || token.length > 4080) throw new Error('Invalid join request.');
  const parts = token.split('.');
  if (parts.length !== 2) throw new Error('Invalid join request.');
  const started = performance.now();
  const t = parse(decode(parts[0]));
  const key = await resolveKey(t.kid,publicKey,trustedSite,now);
  if (!await crypto.subtle.verify(algorithm,key,decode(parts[1]),utf8(parts[0])))
    throw new Error('This request was not signed by your trusted Reborn site.');
  now += Math.floor(performance.now()-started);
  const page = new URL(pageUrl);
  const guid = page.pathname.match(/^\/bf4\/servers\/show\/pc\/([a-f0-9-]{36})(?:\/|$)/i)?.[1];
  if (page.origin !== 'https://battlelog.battlefield.com' || !guid || !uuid.test(guid) ||
      t.v !== 2 || t.action !== 'join' || t.game !== 'bf4' || t.store !== 'ea' || t.site !== trustedSite ||
      !uuid.test(t.server || '') || guid.toLowerCase() !== t.server.toLowerCase() ||
      !uuid.test(t.device || '') || !uuid.test(t.account || '') || !uuid.test(t.nonce || '') ||
      !/^[a-f0-9]{64}$/.test(t.proof || '') || typeof t.username !== 'string' || t.username.length > 64)
    throw new Error('The request does not match this BF4 server or trusted site.');
  if (!Number.isSafeInteger(t.issued) || !Number.isSafeInteger(t.expires) ||
      t.issued > now + 30000 || t.expires <= now || t.expires <= t.issued || t.expires - t.issued > 60000)
    throw new Error('Request expired. Return to Reborn and prepare a new join request.');
  return t;
}
