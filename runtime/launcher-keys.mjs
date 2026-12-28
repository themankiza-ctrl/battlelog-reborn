import {createHash,createPrivateKey,createPublicKey,sign} from 'node:crypto';

// Same fingerprint as the 1.0.2 release pin. Never publish private JWK fields.
export function publicPin(input) {
  const key = input.type === 'public' ? input : createPublicKey(input);
  const bits = key.asymmetricKeyDetails?.modulusLength;
  const jwk = key.export({format:'jwk'});
  if (key.asymmetricKeyType !== 'rsa' || !bits || bits < 2048 || bits > 4096 || jwk.e !== 'AQAB')
    throw new Error('Expected a 2048–4096 bit RSA launcher key with exponent 65537');
  const modulus = Buffer.from(jwk.n,'base64url').toString('base64');
  const exponent = jwk.e;
  const kid = createHash('sha256').update(modulus+'\n'+exponent).digest('hex');
  return {kid,modulus,exponent};
}

export function ticketKeys(root,env) {
  const ticketKey = env.REBORN_TICKET_SIGNING_KEY?.replaceAll('\\n','\n') || root;
  const active = publicPin(createPrivateKey(ticketKey));
  const keys = [active];
  const previous = env.REBORN_PREVIOUS_TICKET_PUBLIC_KEY?.replaceAll('\\n','\n');
  if (previous) {
    if (!previous.startsWith('-----BEGIN PUBLIC KEY-----')) throw new Error('Expected a public SPKI PEM');
    const old = publicPin(previous);
    if (old.kid !== active.kid) keys.push(old);
  }
  return {ticketKey,activeKid:active.kid,ticketKeys:keys};
}

export function manifestSigner(config) {
  const root = publicPin(config.publicKey);
  let cached, refreshAt = 0;
  return (now = Date.now()) => {
    if (cached && now < refreshAt && now >= refreshAt-60000) return cached;
    const payload = Buffer.from(JSON.stringify({
      purpose:'reborn-bridge-config-v1',origin:config.origin,...root,
      activeKid:config.activeKid,keys:config.ticketKeys,issued:now,expires:now+180000
    }));
    cached = JSON.stringify({kid:root.kid,payload:payload.toString('base64url'),
      signature:sign('sha256',payload,config.key).toString('base64url')});
    refreshAt = now + 60000;
    return cached;
  };
}
