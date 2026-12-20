'use strict';
// Follow the build cursor and its connection preview in the packaged game.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' }),
    args: ['--disable-background-networking', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline: true }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../game/index.html')).href);
    await page.evaluate(() => {
      const check = (ok, why) => { if (!ok) throw Error(why + ' / ' + Build.hint); };
      Net.connected = true; Net.myId = 1; Net.name = 'Miller';
      const x = 300, z = 0, c = { alive: true, state: 'active', pos: new V3(x, 0, z) };
      Net.chars.set(1, { id: 1, c, look: { kind: 'player' } });
      Net.you = { inv: [], equip: {}, st: 'active' };
      Towers._seed = World.seed; Towers._hx = new Map();
      SH.setTerrain({ N: 2, E: 400, res: 800, H: [0, 0, 0, 0] });
      camera.position.set(x, 9, 11); camera.lookAt(c.pos); camera.updateMatrixWorld();
      Input.mx = innerWidth / 2; Input.my = innerHeight / 2;
      const preview = (type, rot = 0) => {
        Build.start(type, true);
        Build.rot = rot;
        Build.update();
      };
      const saw = { id: 21, x: x + 4.5, z: 2, y: .4, r: SH.BUILDS.lumber_mill.r, type: 'lumber_mill', built: false, owner: Net.name };
      Structs.map.set(saw.id, saw);
      preview('windmill', 1.2);
      const bar = Build.powerLine;
      check(Build.valid && bar?.visible && Build.hint.includes('Planned link to Lumber Mill'), 'link to blueprint without materials');
      Build.ghost.updateMatrixWorld(true);
      const tip = bar.localToWorld(new V3(0, 0, .5));
      check(tip.distanceTo(new V3(saw.x, saw.y + .42, saw.z)) < .001, 'shaft meets the lumber mill when rotated');
      saw.built = true; Build.update();
      check(Build.hint.includes('Links to Lumber Mill') && bar.visible, 'link to finished sawmill');
      saw.owner = 'Stranger'; Build.update();
      check(!bar.visible && Build.valid, 'skip foreign machines');
      saw.owner = Net.name; saw.x = x + 8; Build.update();
      check(!bar.visible && Build.valid, 'disconnected plans are allowed');
      preview('belt_drive');
      check(bar.visible && Build.valid, 'long belt extends reach');
      saw.noPool = true; Build.update();
      check(!bar.visible, 'skip disconnected machines');
      saw.noPool = false; saw.x = x + 3;
      preview('windmill');
      check(!Build.valid && !bar.visible, 'power sources cannot overlap the large mill');
      saw.x = x + 4.5;
      preview('sawmill');
      check(Build.valid && !Build.hint.includes('Links to') && !bar.parent, 'table does not link to the lumber mill');
      Structs.map.delete(saw.id);
      preview('lumber_mill', 1.2);
      check(Build.valid && !Build.hint.includes('Links to'), 'standalone lumber mill blueprint');
      Structs.set({ id: 22, type: 'log_floor', owner: Net.name, built: true, rot: 0, x, z, y: 0 });
      preview('horse_mill');
      check(!Build.valid && Build.why.includes('outside'), 'keep horses on open ground');
      preview('sawmill');
      check(Build.valid, 'allow a workshop on a floor');
      Structs.remove(22);
      preview('waterwheel');
      check(!Build.valid && Build.why.includes('riverbank'), 'reject inland waterwheel');
      // A dry bank at z=0 descending into a channel at z=2.4.
      const channel = { N: 2, E: 400, res: 800, H: [200, 200, -200, -200],
        rivers: [{ axis: 'x', from: 280, to: 330, w: 5, f: () => 2.4 }] };
      SH.setTerrain(channel); channel.seed = 6244;
      Build.update();
      check(Build.valid, 'paddles in river');
      const wheel = Build.ghost.getObjectByName('Mill rotor');
      check(wheel && Math.abs(wheel.position.y + Build.pos.y - SH.WL - 1.22) < .001, 'paddles meet surface');
      Build.rot = Math.PI; Build.update();
      check(!Build.valid, 'paddles on bank');
      Net.deck = { id: 23, lvl: 0 };
      Net.chars.set(23, { id: 23, look: { sp: 'galleon', owner: Net.name },
        c: { sp: 'galleon', yaw: 0, vel: new V3(), pos: new V3(x - 1.8, 0, z + 1.1) } });
      preview('windmill');
      check(!Build.valid && Build.why.includes('land'), 'reject windmill aboard');
      preview('sawmill');
      check(Build.valid && /sticks/i.test(Build.hint), 'manual sawmill aboard');
      preview('lumber_mill');
      check(!Build.valid && Build.why.includes('land'), 'reject oversized lumber mill aboard');
      Build.cancel();
      check(!bar.parent, 'preview bar cleaned up');
    });
    assert.deepEqual(errors, []);
    console.log('Machine placement, ghost links, planning, workshops and river placement passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
