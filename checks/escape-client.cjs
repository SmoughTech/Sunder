'use strict';
// Exercise the actual keyboard listeners, including focus and held Esc.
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
      Net.connected = true; Net.myId = 1;
      Net.chars.set(1, { c: { alive: true, pos: new V3() }, look: { kind: 'player' } });
      Net.you = { inv: Array(SH.INV_SIZE).fill(null), equip: {}, st: 'active' };
      Level.p = SH.GALAXY.ensure({ cls: 'paladin', lvl: 12, race: 'human', attrs: {} });
      Structs.map.set(2, { id: 2, type: 'campfire', x: 0, z: 0, built: true, slots: [], fuel: 0 });
      Structs.map.set(3, { id: 3, type: 'stockpile', x: 0, z: 0, built: true, r: 1, inv: {} });
    });
    async function dismiss(open) {
      assert.ok(await page.evaluate(open), 'Window did not open: ' + open);
      await page.keyboard.down('Escape');
      await page.keyboard.down('Escape');
      await page.keyboard.up('Escape');
      assert.ok(!await page.evaluate(open), 'Window stayed open: ' + open);
      assert.ok(!await page.evaluate('Menu.open'), 'Pause opened over ' + open);
    }
    await page.evaluate("Shop.open({ name: 'Peddler', kind: 'vendor', gold: 0, silver: 0, goods: [] })");
    await dismiss("!$('shopPanel').classList.contains('hidden')");
    await page.evaluate(() => {
      Social.onTrade({ with: 'Trader', mine: [], theirs: [] });
      Net.ws = { readyState: 1, send(data) {
        const packet = JSON.parse(data);
        if (packet.t === 'trade' && packet.op === 'cancel') Social.onTrade({ closed: true });
      } };
    });
    await dismiss('Social.trade');
    async function checkBuildHud(building) {
      const visible = await page.evaluate(() =>
        ['buildBar', 'bbHint', 'hotbar', 'fbar'].map(id => $(id).getBoundingClientRect().height > 0));
      assert.deepEqual(visible, [building, building, !building, !building], 'Build instructions must replace both hotbars');
    }
    await page.evaluate("$('hotbar').classList.remove('hidden'); FBar.paint(); FBar.pick(0)");
    await checkBuildHud(false);
    await page.keyboard.press('l');
    await checkBuildHud(true);
    assert.ok(await page.evaluate("!$('fbarPick')"), 'Build mode must dismiss the spell picker');
    await dismiss('BuildMode.on');
    await checkBuildHud(false);
    await page.keyboard.press('l');
    await page.fill('#bbSearch', 'bed');
    await page.evaluate("FBar.sig = ''; FBar.paint()");
    await checkBuildHud(true);
    await dismiss('BuildMode.on && BuildMode.searching');
    await checkBuildHud(false);
    assert.ok(await page.evaluate('!BuildMode.on && !Build.type && !Build.ghost && !G.uiFocus'));
    await page.evaluate("Ways.open({ here:'Camp', fuel:0, list:[] })");
    await dismiss("!$('wayPanel').classList.contains('hidden')");
    await page.evaluate('UI.openFire(2)');
    for (const height of [480, 720]) {
      await page.setViewportSize({ width: 1280, height });
      assert.ok(await page.evaluate(() => {
        const fire = $('firePanel').getBoundingClientRect(), spells = $('fbar').getBoundingClientRect();
        return spells.height && fire.height && fire.top >= 0 && fire.bottom < spells.top;
      }), 'Cooking controls must clear the spell bar');
    }
    await page.evaluate('FBar.pick(0)');
    await dismiss("!!$('fbarPick')");
    await page.evaluate('UI.openStore(3)');
    await page.keyboard.press('i');
    assert.ok(await page.evaluate(() => {
      const r = $('firePanel').getBoundingClientRect();
      return !!document.elementFromPoint(innerWidth / 2, (r.top + r.bottom) / 2)?.closest('#inv');
    }), 'Inventory must cover the previous window');
    await dismiss('G.invOpen');
    await dismiss('UI.storeId');
    await dismiss('UI.fireId');
    await page.keyboard.press('j');
    await page.fill('#sundAtlas .asearch input', 'Oath');
    await dismiss('Galaxy.open');
    await page.keyboard.press('Escape');
    await dismiss('Menu.open');
    assert.deepEqual(errors, []);
    console.log('Escape checks passed for the peddler, trading, build placement and search, waystones, stacked storage and fire, inventory, Galaxy and pause.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
