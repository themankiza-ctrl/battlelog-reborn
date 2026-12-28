// Run after deployment. Use normal TLS validation and inspect the first hop.
import assert from 'node:assert/strict';

const host = 'reborn.prodajazlata.com';
const canonical = 'https://' + host;
async function check(url, expected) {
  const response = await fetch(url, {
    redirect: 'manual', signal: AbortSignal.timeout(15000)
  });
  await response.body?.cancel();
  assert.equal(response.status, expected, url + ' returned ' + response.status);
  return response.headers.get('location');
}

for (const path of ['/', '/bf6/servers?check=one%20two&sort=players']) {
  await check(canonical + path, 200);
  for (const scheme of ['https', 'http']) {
    const location = await check(scheme + '://www.' + host + path, 301);
    assert.equal(location, canonical + path);
  }
}
console.log('Canonical host and www redirects passed.');
