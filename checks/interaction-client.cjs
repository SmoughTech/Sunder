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
    // Idle benches open the right crafting page, even beside another bench.
    await page.evaluate(() => {
      Net.localY = 0; Structs.map.clear();
      for (const [id,type,x,z] of [[9,'anvil',-1.25,0],[10,'weapons_bench',1.3,0],[11,'armor_bench',0,1.45]]) {
        Structs.map.set(id, {id,type,x,z,y:0,r:SH.BUILDS[type].r,owner:'Town',built:true});
      }
    });
    for (const [id,tab] of [[9,'smithing'],[10,'weapons'],[11,'armor']]) {
      assert.equal((await point(id)).kind, 'bench');
      await page.keyboard.press('f');
      assert.equal(await page.evaluate('UI.craftOpen && UI.craftTab'), tab, errors.join(', '));
      await page.keyboard.press('Escape');
      assert.ok(await page.evaluate('!G.invOpen && !UI.craftOpen && !Menu.open'));
    }
    await page.evaluate(() => {
      Structs.map.get(10).orders = [['copper_sword', .25, Net.name]];
      Structs.map.get(11).done = [[Net.name, 'copper_helm_kettle', 1]];
    });
    for (const [id,action] of [[10,/Work.*25%/],[11,/Collect.*Kettle Hat/]]) {
      const t = await point(id);
      assert.equal(t.kind, 'benchJob');
      assert.match(t.text, action);
      await page.keyboard.press('f');
      assert.equal(await page.evaluate('Net.queued.use && Net.queued.bench'), id);
      await page.evaluate('Net.queued = {}');
    }
    await page.evaluate("Object.assign(Structs.map.get(10), {owner:'Stranger',perm:'owner'})");
    assert.equal((await point(10)).kind, 'locked');
    assert.ok(await page.evaluate('!UI.craftSupplies().stations.weapons'));
    // Use the same overlapping panel targets for E. No storage window opens.
    await page.evaluate(() => {
      Net.localY = 0; Structs.map.clear();
      window.deposits = [];
      send = m => { if (m.t === 'store') deposits.push(m); };
      Net.you.inv = [{ id:'stone', n:6 }, { id:'branch', n:19 }, { id:'iron_ore', n:5 }];
      Net.you.carry = { type:'log', n:2 };
      for (const [id,type,x,z,inv] of [[6,'log_pallet',-1.35,0,{}],[7,'stick_barrel',1,0,{}],[8,'rock_box',0,-1.35,{ stone:98 }]]) {
        Structs.map.set(id, { id, type, x, z, y:0, r:SH.BUILDS[type].r, owner:Net.name, built:true, inv });
      }
    });
    for (const [id,item,n] of [[6,'log',2],[7,'branch',19],[8,'stone',2]]) {
      await point(id);
      assert.ok((await page.evaluate('gatherPrompt(me(), Net.you)')).includes('Store ' + n + ' in'));
      await page.keyboard.press('e');
      assert.deepEqual(await page.evaluate('deposits.pop()'), { t:'store', id, op:'put', item, n:-1 });
      assert.ok(await page.evaluate('!UI.storeId && !Net.queued.gather'));
    }
    await page.evaluate('Structs.map.get(8).inv.stone = 100');
    await page.keyboard.press('e');
    assert.ok(await page.evaluate('Net.queued.gather && !deposits.length'), 'full box leaves E free');
    await page.evaluate("Structs.map.get(7).owner='Stranger'");
    await point(7);
    await page.keyboard.press('e');
    assert.ok(await page.evaluate('!deposits.length'), 'never auto-deposit in a stranger-owned bin');
    await page.evaluate("Structs.map.delete(7); Structs.map.delete(8)");
    await page.mouse.move(15, 15);
    await page.keyboard.press('e');
    assert.equal(await page.evaluate('deposits.pop()?.id'), 6, 'walk-up deposit');
    await page.evaluate('Net.deck = { id: 20, lvl: 0 }');
    assert.ok(await page.evaluate('!quickDeposit(me(),Net.you)'), 'no shore deposit from a ship');
    assert.deepEqual(errors, []);
    console.log('Nearby interaction checks passed for stockpiles, tower, chest, fire, smithing benches, locks, range and deck.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
