'use strict';
// Simulate replicated ship updates and play the crew controls in the packaged client.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' }),
    args: ['--disable-background-networking', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../game/index.html')).href);
    await page.evaluate(() => {
      $('connect').classList.add('hidden');
      Net.connected = true; Net.myId = 1; Net.name = 'Tester';
      const c = { alive: true, state: 'active', pos: new V3() };
      Net.chars.set(1, { id: 1, c, look: { kind: 'player' } });
      Net.you = { inv: Array(SH.INV_SIZE).fill(null), equip: {}, st: 'active' };
      send = msg => { if (msg.t === 'artillery') packets.push(msg); };
      window.packets = [];
      window.syncGuns = (state, stone, iron, powder) => {
        const artillery = SH.galleonArtillery({ guns:[state, 1, 0, 0], stone, iron, powder });
        const look = { k:'look', id:50, x:0, z:0, kind:'boat', team:'boat', name:'Galleon', owner:'Tester', sp:'galleon', artillery };
        onEvent(look);
        const b = (Net.chars.get(50) || wakeChar(50)).c;
        Ship.dress(b);
        const { balls, powder:kegs, mounts } = b.boatParts.gunDeck;
        return [balls.count, kegs.count, mounts[0].gun.visible, mounts[0].primed.visible];
      };
      window.moveToSpot = (which, index) => {
        const [x,z]=SH.GALLEON[which][index];
        Net.deck={ id:50, lvl:0, lx:x + Math.sign(x)*(which==='guns' ? -1 : 1), lz:z };
        me().pos.set(Net.deck.lx, SH.WL+2, z);
        return useTarget(me(),Net.you);
      };
      Net.you.inv = [{id:'iron_cannon',n:1},{id:'stone_cannonball',n:1},{id:'iron_cannonball',n:1},{id:'powder_satchel',n:1}];
    });
    const js = s => page.evaluate(s);
    async function press(key, op, index, item) {
      await page.keyboard.press(key);
      const expected = { t:'artillery', ship:50, op, index };
      if (item) expected.item = item;
      assert.deepEqual(await js('packets.splice(0)'), [expected], errors.join(', '));
      assert.ok(await js('!Net.queued.gather && !Net.queued.use'), 'unintended deck action');
    }
    assert.deepEqual(await js('syncGuns(0,0,0,0)'), [0,0,false,false]);
    assert.match((await js("moveToSpot('guns',0)")).text, /Install/);
    await press('f','install',0);
    assert.deepEqual(await js('syncGuns(1,6,5,14)'), [11,14,true,false]);
    await press('f','load',0,'iron_cannonball');
    await press('Shift+f','load',0,'stone_cannonball');
    assert.deepEqual(await js('syncGuns(2,10,14,24)'), [24,24,true,true]);
    await press('f','fire',0);
    assert.deepEqual(await js('syncGuns(1,10,14,24)'), [24,24,true,false]);
    assert.ok(await page.evaluate(() => {
      const ship = Net.chars.get(50).c;
      for (const gun of [0,1]) onEvent({k:'cannon', ship:50, gun, x:0, y:0, z:0});
      if (!ship.gunRecoil || ship.gunRecoil.length !== 2 || !Number.isFinite(ship.gunRecoil[0])) return false;
      ship.gunRecoil = ship.gunRecoil.map(() => performance.now() - 90);
      Ship.dress(ship);
      return ship.boatParts.gunDeck.mounts.slice(0,2).every(m => Math.abs(m.gun.position.x) < Math.abs(m.x));
    }), 'both guns recoil when fired in one update');
    assert.match((await js("moveToSpot('racks',0)")).text, /Cannonballs/);
    await press('e','take',0,'iron_cannonball');
    await press('Shift+e','take',0,'stone_cannonball');
    await press('f','stow',0);
    assert.match((await js("moveToSpot('racks',1)")).text, /Gunpowder/);
    await press('e','take',1);
    await press('f','stow',1);
    await js('Net.deck.lvl = 1');
    assert.equal(await js('artilleryTarget(me(),Net.you)'),null);
    assert.deepEqual(errors, []);
    console.log('Galleon main-deck controls, rack fill, replicated gun state and shot selection passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
