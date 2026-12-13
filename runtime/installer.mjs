import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './config.mjs';

export const setupPath = '/downloads/Reborn-Bridge-Setup.exe';

export const goSetupPath = '/downloads/RebornBridge.exe';

export function createInstallerDownload(config, templateName = 'launcher/setup/RebornBridge.template.exe') {
  const template = readFileSync(join(root, templateName));
  const key = config.publicKey.export({format: 'jwk'});
  const settings = [config.origin, ...[key.n, key.e].map(value => Buffer.from(value, 'base64url').toString('base64'))];
  return function installerFor(server) {
    // Carry only the Reborn server identifier into setup, including across browser profiles.
    const target = typeof server === 'string' && /^[a-z0-9_-]{1,128}$/i.test(server) ? server : '';
    const payload = Buffer.from([...settings, target].join('\n'));
    const footer = Buffer.alloc(8);
    footer.writeInt32LE(payload.length);
    footer.write('RBQ1', 4);
    return Buffer.concat([template, payload, footer]);
  };
}
