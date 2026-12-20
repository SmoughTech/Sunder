'use strict';
// Exercise F in the packaged client while multiple use radii overlap.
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
      camera.position.set(0, 10, 7); camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      function add(id, type, x, z, extra) {
        Structs.map.set(id, { id, type, x, z, y: 0, r: SH.BUILDS[type].r,
          owner: Net.name, built: true, inv: {}, ...extra });
      }
      add(2, 'claim_tower', -1.65, 0);
      add(3, 'stockpile', 1.5, 0);
      add(4, 'chest', 0, 1.3);
      add(5, 'campfire', 0, -1.6, { slots: [], fuel: 0 });
    });
    async function point(id) {
      const [x, y] = await page.evaluate(id => {
        const s = Structs.map.get(id);
        const v = new V3(s.x, .25, s.z).project(camera);
        return [(1 + v.x) * innerWidth / 2, (1 - v.y) * innerHeight / 2];
      }, id);
      await page.mouse.move(x, y);
      return page.evaluate('useTarget(me(), Net.you)');
    }
    for (const id of [3, 2, 4, 5]) {
      const target = await point(id);
      assert.equal(target.id, id, JSON.stringify(target));
      assert.ok(target.aimed && target.text.includes('Point to choose'));
      await page.keyboard.press('f');
      assert.equal(await page.evaluate('UI.storeId || UI.fireId'), id, errors.join(', '));
      await page.keyboard.press('Escape');
      assert.ok(await page.evaluate('!UI.storeId && !UI.fireId && !Menu.open'));
    }
    await page.evaluate("Structs.map.get(4).owner='Stranger'");
    assert.equal((await point(4)).kind, 'locked');
    await page.keyboard.press('f');
    assert.ok(await page.evaluate('!UI.storeId && !UI.fireId && !Net.queued.use'));
    await page.evaluate('Structs.map.get(3).ship = 99');
    assert.notEqual((await point(3)).id, 3);
    await page.evaluate('Structs.map.delete(4);Structs.map.delete(5);Structs.map.get(3).ship = undefined;Structs.map.get(3).x = .98');
    await page.mouse.move(15, 15);
    assert.equal(await page.evaluate('useTarget(me(),Net.you).id'), 3, 'walk-up fallback');
    await page.evaluate('Structs.map.get(3).x = 3.5');
    assert.equal((await point(3)).id, 2, 'out of range');
    await page.evaluate('Net.localY = 4');
    assert.equal(await page.evaluate('nearbyPanel(me())'), null, 'above the tower base');
    assert.deepEqual(errors, []);
    console.log('Nearby interaction checks passed for stockpiles, tower, chest, fire, locks, range and deck.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
