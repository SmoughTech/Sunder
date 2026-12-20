'use strict';
// Real mouse hit tests on the packaged page, with outgoing inventory operations recorded offline.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath:process.env.CHROME_EXE } : { channel:'chrome' }),
    args:['--disable-background-networking','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline:true, viewport:{width:1920,height:1080} });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../game/index.html')).href);
    await page.evaluate(() => {
      $('connect').classList.add('hidden');
      Net.myId=1; Net.connected=true; Net.name='Smith';
      const c=G.player=new Character({pos:new V3(),name:Net.name,team:'player',isPlayer:true,race:'human',equip:{}});
      c.net=true;
      Net.chars.set(1,{id:1,c,look:{kind:'player'},flagged:false});
      Level.p = SH.GALAXY.ensure({ cls:'paladin', lvl:12, race:'human', attrs:{} });
      Net.you={inv:Array(SH.INV_SIZE).fill(null),equip:{main:'stone_pick'},st:'active'};
      Net.you.inv[0]={id:'stone_axe',n:1};
      Net.you.inv[1]={id:'bandage',n:4};
      window.sent=[];
      Net.ws={readyState:1,send:data=>sent.push(JSON.parse(data))};
      $('hotbar').classList.remove('hidden');
      FBar.paint();
      Hotbar.render(true);
      UI.toggleInv(true);
    });
    const center = async (selector) => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw Error('Not visible '+selector);
      return { x:box.x+box.width/2, y:box.y+box.height/2 };
    };
    const start = async (selector,point) => {
      const from = await center(selector);
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await page.mouse.move(point.x,point.y,{steps:5});
    };
    const axe = '#grid [data-idx="0"]', bandage = '#grid [data-idx="1"]';
    const main = '.slot[data-slot="main"]', slot = i => '#hotbar .hb[data-i="'+(i-1)+'"]';
    const bindings = () => page.evaluate(() => Hotbar.slots);
    const operations = () => page.evaluate(() => sent.splice(0).filter(m => m.t === 'inv'));
    const bind = async (source, n, item) => {
      await start(source, await center(slot(n)));
      assert.equal(await page.locator(slot(n)+'.over').count(), 1);
      assert.equal(await page.locator('#dropHint').isVisible(), false);
      await page.mouse.up();
      assert.equal((await bindings())[n-1], item);
      assert.equal(await page.evaluate(n => JSON.parse(localStorage.getItem('sunder.hotbar'))[n-1],n), item);
      assert.deepEqual(await operations(), []);
    };

    // A full-screen inventory backdrop used to intercept these drops.
    for (const [width,height,n] of [[1920,1080,7],[1366,768,8],[1280,720,5],[1024,600,6],[960,540,7]]) {
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(() => {
        const bar = $('hotbar').getBoundingClientRect();
        return $('invPanel').getBoundingClientRect().bottom < bar.top && bar.bottom <= innerHeight &&
          [...$('hotbar').children].every(el => {
            const r = el.getBoundingClientRect();
            return document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)?.closest('.hb') === el;
          });
      }), 'All eight slots must be reachable at '+width+'x'+height);
      await bind(axe,n,'stone_axe');
    }
    await bind(bandage,8,'bandage');
    await bind(axe,8,'stone_axe');
    assert.equal((await bindings())[6], 'bandage', 'Replacing a shortcut swaps the two bindings');
    await bind(main,1,'stone_pick');

    // The strip between slots is a safe miss. Releasing on the open
    // backdrop still deliberately drops the item on the ground.
    const a = await center(slot(7)), b = await center(slot(8));
    const gap = {x:(a.x+b.x)/2,y:a.y}, outside = { x:3, y:3 };
    const previous = await bindings();
    await start(bandage,gap);
    assert.equal(await page.locator('#dropHint').isVisible(),false);
    await page.mouse.up();
    assert.deepEqual(await bindings(), previous);
    assert.deepEqual(await operations(), []);
    await start(bandage,outside);
    assert.equal(await page.locator('#dropHint').isVisible(),true);
    await page.mouse.up();
    assert.deepEqual(await operations(), [{t:'inv',op:'drop',idx:1,all:true}]);
    await start(axe,await center(main));
    await page.mouse.up();
    assert.deepEqual(await operations(), [{t:'inv',op:'equip',idx:0,slot:'main'}]);

    for (const event of ['pointercancel','blur','Escape']) {
      await start(axe,outside);
      if (event === 'Escape') await page.keyboard.press(event);
      else await page.evaluate(name => window.dispatchEvent(new Event(name)),event);
      await page.mouse.up();
      assert.deepEqual(await operations(), []);
      assert.ok(await page.evaluate(() => !UI.drag && !document.querySelector('#ghost:not(.hidden), #dropHint:not(.hidden), .hb.over, .slot.can')));
    }
    assert.equal(await page.evaluate(() => G.invOpen),false);
    assert.equal(await page.locator('#fbar').isVisible(),true);
    await page.keyboard.press('8');
    await page.keyboard.press('7');
    assert.deepEqual(await operations(), [{t:'inv',op:'equip',idx:0},{t:'inv',op:'bandage'}]);
    await page.keyboard.press('i');
    const clear = await center(slot(8));
    await page.mouse.click(clear.x,clear.y,{button:'right'});
    await page.evaluate(() => Hotbar.render(true));
    assert.equal((await bindings())[7],null);
    // An expanded backpack and quiver must leave the shortcuts accessible.
    await page.setViewportSize({width:1366,height:720});
    await page.evaluate(() => {
      const y=Net.you;
      y.equip.back='explorer_pack';
      y.equip.quiver='quiver';
      y.inv.length=SH.invSizeOf(y.equip);
      y.inv[y.inv.length-SH.QUIVER_SLOTS-1]={id:'stone_axe',n:1};
      UI.refresh();
    });
    assert.ok(await page.evaluate(() => $('invPanel').getBoundingClientRect().bottom < $('hotbar').getBoundingClientRect().top));
    await bind('#grid .cell[data-idx="47"]',8,'stone_axe');
    console.log('Inventory to hotbar passed for all window sizes, swaps, key use, clearing, equipment, gaps and cancelled drops.');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode=1; });
