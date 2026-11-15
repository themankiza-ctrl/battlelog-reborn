import { SITE, KEY } from './trust.js';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function decode(s) {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error('Invalid request encoding.');
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
export async function verifyRequest(token, pageUrl, now = Date.now(), publicKey = KEY, trustedSite = SITE) {
  if (typeof token !== 'string' || token.length > 4080) throw new Error('Invalid join request.');
  const parts = token.split('.');
  if (parts.length !== 2) throw new Error('Invalid join request.');
  const key = await crypto.subtle.importKey('jwk', publicKey, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[1]), new TextEncoder().encode(parts[0]))) throw new Error('This request was not signed by your trusted Reborn site.');
  const t = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decode(parts[0])));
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
