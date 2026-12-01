import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function bundled(path) {
  const { outputFiles } = await build({ entryPoints: [path], bundle: true, write: false, platform: 'node', format: 'esm' });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
}

const { paletteMatch, paletteQuery, serverSearchUrl } = await bundled('battlelog/web/lib/palette-search.ts');
const { readScenario, scenarioDamage } = await bundled('battlelog/web/lib/loadout-scenario.ts');
const { launchDoctorReport, parseLaunchHealth } = await bundled('battlelog/web/lib/launch-doctor.ts');
const { parseLaunchStatus, STATUS_CHANNEL } = await bundled('battlelog/web/lib/launch-status.ts');

test('palette scopes game and category, matches weapon aliases, and builds local links', () => {
  assert.deepEqual(paletteQuery(' BF6 weapon M4 ', 'bf4'), { game:'bf6', category:'weapon', query:'M4' });
  assert.deepEqual(paletteQuery('BF4 Locker', 'bf6'), { game:'bf4', category:null, query:'Locker' });
  assert.deepEqual(paletteQuery('soldier KizaTheMan', 'bf4'), { game:'bf4', category:'soldier', query:'KizaTheMan' });
  assert.equal(paletteQuery('a'.repeat(90), 'bf4').query.length, 80);
  assert.equal(paletteMatch('AK-12 Assault Rifle', 'ak12 rifle'), true);
  assert.equal(paletteMatch('Operation Locker', 'Paris'), false);
  const parsed = new URL(serverSearchUrl('bf6', 'Conquest & Rush'), 'https://reborn.example');
  assert.equal(parsed.pathname, '/bf6/servers');
  assert.equal(parsed.searchParams.get('q'), 'Conquest & Rush');
  assert.equal(serverSearchUrl('bf4', 'Locker', 'MP_Prison'), '/bf4/servers?map=MP_Prison');
});

test('Loadout Lab applies health, distance, and hit pattern without inventing missing stats', () => {
  const w = { damage:[[0,25],[100,15]], pellets:1, hsMul:2, rpm:600, mag:10, velocity:500 };
  const scenario = { health:100, distance:0, travel:false, hitPattern:'body' };
  assert.deepEqual(scenarioDamage(w, scenario), {firstHit:25,nextHit:25,shots:4,time:300,reloadNeeded:false});
  assert.equal(scenarioDamage(w, {...scenario,hitPattern:'opening-head'}).shots, 3);
  assert.equal(scenarioDamage(w, {...scenario,hitPattern:'head'}).time, 100);
  const far = scenarioDamage(w, {...scenario,distance:50,travel:true});
  assert.equal(far.firstHit, 20);
  assert.equal(far.time, 500);
  assert.equal(scenarioDamage({...w,mag:3}, scenario).reloadNeeded, true);
  assert.equal(scenarioDamage({...w,mag:3}, scenario).time, null);
  assert.equal(scenarioDamage({...w,velocity:null}, {...scenario,travel:true}).time, null);
  assert.equal(scenarioDamage({...w,hsMul:NaN}, {...scenario,hitPattern:'head'}), null);
  assert.equal(scenarioDamage({...w,damage:[]}, scenario), null);
  assert.equal(scenarioDamage({...w,pellets:4}, scenario).time, 0);
  assert.deepEqual(readScenario(new URLSearchParams('distance=0&health=125&hits=opening-head&travel=1')), {
    health:125,distance:0,hitPattern:'opening-head',travel:true,
  });
  assert.deepEqual(readScenario(new URLSearchParams('health=-50&hits=unknown&distance=20000')), {
    health:1,distance:300,hitPattern:'body',travel:false,
  });
  assert.equal(readScenario(new URLSearchParams()).distance, 25);
});

test('Launch Doctor exports bounded versions and enums without identity or provider messages', () => {
  const status = parseLaunchStatus({ channel:STATUS_CHANNEL,type:'status',bridge:'0.4.1',status:{
    phase:'waiting',battlelogTab:'checked',issue:'ea-sign-in',queue:null,
    message:'secret-cookie or filesystem path',server:'secret-server',persona:'secret-soldier',map:'secret-map',ticket:'secret-ticket',
  }});
  const health = parseLaunchHealth({version:'0.7.3-cpanel.1',bridgeVersion:'0.4.2',origin:'secret-origin'});
  const report = launchDoctorReport(status, health);
  assert.equal(report.newerBridge, true);
  assert.match(report.next, /Sign in/);
  assert.match(report.text, /ea-sign-in/);
  assert.doesNotMatch(report.text, /secret|filesystem/);
  assert.equal(parseLaunchHealth({version:'my token here',bridgeVersion:'0.4.2'}), null);
  assert.match(launchDoctorReport({...status,battlelogTab:'unavailable'}, health).next, /Reopen the server/);
});
