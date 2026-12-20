'use strict';
// Test the packaged game's real player packet handler, HUD tick and CSS.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath:process.env.CHROME_EXE } : { channel:'chrome' }),
    args: ['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline:true, viewport:{ width:960, height:600 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../game/index.html')).href);
    await page.evaluate(() => {
      $('connect').classList.add('hidden');
      Net.myId = 1; Net.connected = true; Net.name = 'Medic';
      const c = G.player = new Character({ pos:new V3(), name:Net.name, team:'player', isPlayer:true, race:'human', equip:{} });
      c.net = true;
      Net.chars.set(1, { id:1, c, look:{ kind:'player' }, flagged:false });
      Net.chars.set(2, { id:2, c:{ alive:true, pos:new V3(2,0,2), monster:true }, look:{ name:'Boss' }, hp:50 });
      Net.you = { id:1 };
      window.wounds = (state={}, race='human') => {
        c.race = race;
        onMsg({ t:'you', id:1, hp:100, maxHp:100, st:'active', equip:{}, inv:Array(SH.INV_SIZE).fill(null), ...state });
        updateHUD(.11,10);
        const doll = $('injuryDoll');
        const ids = selector => Array.from(doll.querySelectorAll(selector), el => el.dataset.part || el.dataset.cut).sort();
        return {
          parts: ids('.part'), critical: ids('.critical'), missing: ids('.lost'), cuts: ids('[data-cut][display="inline"]'),
          description:doll.getAttribute('aria-label'), status:$('status').textContent
        };
      };
    });
    const good = await page.evaluate(() => wounds());
    assert.equal(good.parts.length, 10);
    assert.equal(good.description, 'All body parts healthy');
    assert.deepEqual(good.cuts, []);
    assert.equal(await page.locator('[data-part=head]').evaluate(el => getComputedStyle(el).fill), 'rgb(255, 255, 255)');
    const hurt = await page.evaluate(() => wounds({
      hp:41, bleed:1, limbHp:{ head:55, armR:21, foreR:20, legR:0 },
      missing:['armL','foreL'], cuts:['armL','foreR']
    }));
    assert.deepEqual(hurt.missing, ['armL','foreL']);
    assert.deepEqual(hurt.critical, ['foreR','legR']);
    assert.deepEqual(hurt.cuts, ['armL','foreR']);
    assert.match(hurt.description, /left upper arm missing, bleeding/);
    const info = part => page.locator('[data-part='+part+']').evaluate(el => ({
      fill:getComputedStyle(el).fill, animation:getComputedStyle(el).animationName
    }));
    assert.equal((await info('foreR')).animation, 'woundPulse');
    assert.equal((await info('foreL')).fill, 'rgb(6, 5, 6)');
    await page.emulateMedia({ reducedMotion:'reduce' });
    assert.equal((await info('foreR')).animation, 'none');
    assert.equal((await info('head')).fill, 'rgb(210, 118, 121)');
    for (const [width, height] of [[960,600],[1366,768],[1920,1080]]) {
      await page.setViewportSize({width,height});
      const fit = await page.evaluate(() => {
        const rect = id => $(id).getBoundingClientRect();
        const doll = rect('injuryDoll'), bars = rect('vitalBars'), boss = rect('bossBar');
        return doll.width > 0 && doll.left >= 0 && doll.right < bars.left && doll.bottom <= rect('status').top &&
          bars.width >= 175 && boss.width > 0 && boss.left > bars.right;
      });
      assert(fit, 'vitals and boss bar at '+width);
    }
    for (const race of ['djinn','gorgon','arachnid','centaur','frogfolk']) {
      const state = await page.evaluate(race => wounds({ limbHp:{torso:15}, cuts:['torso'], bleed:1 }, race), race);
      assert.deepEqual(state.cuts, ['torso']);
      assert.deepEqual([...new Set(state.critical)], ['torso']);
      assert.equal(state.parts.includes('shinL'), race !== 'centaur');
    }
    const stopped = await page.evaluate(() => wounds({missing:['legR','shinR'],st:'down',bleed:0,cuts:['legR']}));
    assert.deepEqual(stopped.cuts, []);
    assert(!/bleed/i.test(stopped.status));
    assert.deepEqual(await page.evaluate(() => wounds()), good);
    assert.deepEqual(errors, []);
    console.log('Wound HUD, critical flash, reduced motion, severed parts, multiple cuts, body shapes, recovery and bar layout passed.');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
