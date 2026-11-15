'use strict';
// CommonJS startup file for cPanel/Passenger. Runtime dependencies are bundled.
const path = require('node:path');
const fs = require('node:fs');
process.chdir(__dirname);
const [major, minor] = process.versions.node.split('.').map(Number);
if ((major === 22 && minor < 16) || major < 22 || major === 23) {
  throw new Error('Battlelog Reborn needs Node.js 22.16+ (22.x) or Node.js 24+. Select a supported version in cPanel.');
}
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
import('./server/index.mjs').then(({start}) => start()).catch(error => {
  console.error('Reborn could not start:', error.message);
  process.exitCode = 1;
});
