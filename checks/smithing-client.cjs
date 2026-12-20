'use strict';
// Exercise the shipped page and its real model-backed icons.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path'), assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? {executablePath:process.env.CHROME_EXE} : {channel:'chrome'}),
    args: ['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}, offline:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const js = code => page.evaluate(code);
    await page.evaluate(() => {
      $('connect').classList.add('hidden');
      Net.myId=1; Net.connected=true; Net.name='Smith';
      const c=G.player=new Character({pos:new V3(),name:Net.name,team:'player',isPlayer:true,race:'human',equip:{}});
      c.net=true;
      Net.chars.set(1,{id:1,c,look:{kind:'player'},flagged:false});
      Net.you={inv:Array(SH.INV_SIZE).fill(null),equip:{},st:'active'};
      window.orders=[];
      Net.ws={readyState:1,send:msg=>orders.push(JSON.parse(msg))};
      window.put=(type,id,x,inv={})=>{
        const s={type,id,x,z:0,inv,built:true,owner:Net.name,r:SH.BUILDS[type].r,orders:[]};
        Structs.map.set(id,s);return s;
      };
      window.bench=put('weapons_bench',2,1);
      window.box=put('chest',3,18,{steel_head_greatsword:1,steel_head_spear:1,plank_oak:2,branch:3,fiber:2});
      window.pile=put('stockpile',4,22,Object.fromEntries(Object.keys(SH.HANDLES).map(k=>['handle_'+k,1])));
      UI.interactKey();
    });
    assert.equal(await js('UI.craftTab'), 'weapons');
    assert.equal(await js('G.invOpen'), true);
    const select = (key,value) => page.locator('[data-fit="'+key+'"]').selectOption(value,{timeout:3500});
    const output = () => js("document.querySelector('.fitResult button[data-r]')?.dataset.r");
    await select('first','steel_head_greatsword');
    await select('second','handle_axe_2h');
    assert(await js(`(() => {
      const picker = document.querySelector('[data-fit=second]');
      UI.refresh();
      return picker === document.querySelector('[data-fit=second]');
    })()`), 'status updates should preserve the active picker');
    const hybrid = await output();
    assert.equal(hybrid,'steel_head_greatsword_axe_2h');
    assert.equal(await js('document.querySelectorAll("[data-fit=second] option").length'),7);
    assert.match(await js("document.querySelector('.fitResult').textContent"),/Two hands/);
    await js("document.querySelector('.fitResult button[data-r]').click()");
    assert.deepEqual(await js('orders.at(-1)'),{t:'craft',id:hybrid,n:1});
    await select('first','steel_head_spear');
    await select('second','handle_hilt_1h');
    assert.equal(await output(),'steel_head_spear_hilt_1h');
    assert.match(await js("document.querySelector('.fitResult').textContent"),/One hand/);
    await js('pile.noPool=true;UI.tickCraft(.25)');
    assert.equal(await output(),undefined);
    await js('pile.noPool=false;bench.orders=Array(6).fill({});UI.tickCraft(.25)');
    assert.equal(await output(),undefined);
    await js(`UI.toggleInv(false);Structs.map.delete(2);
       window.armory=put('armor_bench',5,1);
       window.box.inv={steel_parts_helm_iron:1,steel_parts_helm_kettle:1,lurker_hide:4};
       pile.inv={deer_hide:1,bear_pelt:2,rabbit_pelt:1};
       UI.interactKey();`);
    assert.equal(await js('UI.craftTab'),'armor');
    await select('first','steel_helm_kettle');
    await select('second','rabbit_pelt');
    assert.equal(await output(),'steel_helm_kettle_lined_rabbit_pelt');
    await select('first','steel_helm_iron');
    assert.equal(await output(),'steel_helm_iron_lined_rabbit_pelt');
    await select('first','scale_chest');
    assert.equal(await js('document.querySelector("[data-fit=second] option[value=lurker_hide]")'),null);
    await select('second','bear_pelt');
    assert.equal(await output(),'scale_chest_lined_bear_pelt');
    await js("document.querySelector('.fitResult button[data-r]').click()");
    assert.deepEqual(await js('orders.at(-1)'),{t:'craft',id:'scale_chest_lined_bear_pelt',n:1});
    assert(await js("document.querySelector('#recipes').scrollWidth <= document.querySelector('#recipes').clientWidth"));
    assert(await js("document.querySelector('#craftTabs').scrollWidth <= document.querySelector('#craftTabs').clientWidth"));
    await js("window.box.inv.lurker_hide=5;UI.tickCraft(.25)");
    await select('second','lurker_hide');
    assert.equal(await output(),'scale_chest_lined_lurker_hide');
    assert.match(await js("document.querySelector('.fitResult').textContent"), /5 lurker hide total/);
    await js("armory.x=12;UI.tickCraft(.25)");
    assert.equal(await output(),undefined);
    await js(`UI.toggleInv(false); window.anvil=put('anvil',6,1);
      window.box.inv={iron_bar:10,plank_oak:8,stone:5,branch:4,flint:2,obsidian:3,fiber:4};UI.interactKey();`);
    assert.equal(await js('UI.craftTab'),'smithing');
    assert(await js("!!document.querySelector('[data-r=iron_parts_helm_kettle]') && !!document.querySelector('[data-r=iron_head_sword]')"));
    assert(!await js("document.querySelector('[data-r=sword], [data-r=helm_kettle]')"));
    await js("document.querySelector('[data-ct=tools]').click()");
    assert.deepEqual(await js("Array.from(document.querySelectorAll('#recipes [data-r]:not([data-n])')).map(o=>o.dataset.r).sort()"),
       ['iron_axe','iron_pick','shovel','stone_axe','stone_knife','stone_pick','wood_spear']);
    assert.deepEqual(errors, []);
    console.log('Modular workbench controls, linked supplies, availability, two custom weapons, metal and scale armor, and Tools passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e);process.exitCode=1; });
