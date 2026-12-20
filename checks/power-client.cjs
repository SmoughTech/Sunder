'use strict';
// Check the packaged game with network-shaped structure snapshots and the real F, E and Escape bindings.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel:'chrome' }),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline:true, viewport:{ width:1280, height:800 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(__dirname, '../game/index.html')).href);
    const js = s => page.evaluate(s);
    await page.evaluate(() => {
      $('connect').classList.add('hidden');
      Net.connected = true; Net.myId = 1; Net.name = 'Miller';
      const c = { alive:true, state:'active', pos:new V3(), yaw:0 };
      Net.chars.set(1, { id:1, c, look:{ kind:'player' } });
      Net.you = { inv:[{id:'plank_oak',n:3},{id:'plank_pine',n:2},{id:'wheat',n:4},{id:'bucket_water',n:1}], equip:{}, st:'active' };
      while (Net.you.inv.length < SH.INV_SIZE) Net.you.inv.push(null);
      window.packets = [];
      send = m => packets.push(m);
      G.time = 2; G.camTarget.set(0,1,0);
      camera.position.set(6,11,16); camera.lookAt(G.camTarget); camera.updateMatrixWorld();
      window.advanceMills = () => { G.time += .05; Structs.step(.05); PlayEnvironment.prepare(); };
    });
    await page.evaluate(() => {
      const check = (ok, why) => { if (!ok) throw Error(why); };
      const sites = [
        [10,'lumber_mill',0,0,[12,13,16]], [11,'windmill',-6,-2,[12]],
        [12,'drive_shaft',-3.2,-1,[10,11]], [13,'gearbox',3.4,0,[10,14,15]],
        [14,'waterwheel',4,3,[13]], [15,'horse_mill',6,-3,[13]],
        [16,'belt_drive',1,-3,[10,17]], [17,'hand_crank',-2,-3,[16]],
        [18,'plank_pallet',-3.5,1.8,[]]
      ];
      const bounds = node => new THREE.Box3().setFromObject(node).getSize(new V3()).toArray();
      const valid = node => bounds(node).every(n => n > 0 && Number.isFinite(n));
      const group = BuildMode.groups().power;
      check(group.includes('log_pallet') && BuildMode.groups().camp.includes('log_pallet'), 'log pallet shortcut');
      check(BuildMode.groups().craft.includes('sawmill') && !group.includes('sawmill'), 'sawmill belongs in Crafting');
      check(!SH.POWER.sawmill && SH.POWER.lumber_mill, 'separate manual and powered stations');
      BuildMode.q = 'log pallet';
      check(BuildMode.list().length === 1, 'duplicate search result for pallet');
      BuildMode.q = '';
      window.sitesById = new Map();
      window.syncSite = (id, patch) => {
        const s = sitesById.get(id);
        Object.assign(s, patch);
        onEvent({ k:'struct', s:structuredClone(s) });
      };
      window.syncPower = (id, patch) => {
        const s = sitesById.get(id);
        const power = s.power = { ...s.power, ...patch };
        if (Structs.map.has(id)) onEvent({ k:'power', id, power:structuredClone(power) });
        else syncSite(id,{ power });
      };
      for (const [id,type,x,z,links] of sites) {
        check(group?.includes(type), type+' missing from build tab');
        check(valid(ghostModel(type)), type+' invalid placement preview');
        sitesById.set(id, { id, type, x, z, y:0, rot:0, built:true, owner:Net.name });
        if (type === 'plank_pallet') syncSite(id, { inv:{} });
        else syncPower(id, {
          links, rate:1, mills:1, supply:1, status:'Running', working:true,
          enabled:true, reserve:0, target:0, logs:12, planks:4, wood:'oak', prog:.10, cuts:0,
          horse:type === 'horse_mill' ? 'Nutmeg' : null, feed:2, water:1, stamina:80
        });
      }
      sitesById.set(19, { id:19, type:'sawmill', x:-5.8, z:3.25, y:0, rot:0, built:true, owner:Net.name });
      syncSite(19, {});
      for (let i=0; i<4; i++) advanceMills();
      const obj = id => Structs.map.get(id).obj;
      for (const [id,type] of sites) check(valid(obj(id)), type+' invalid built mesh');
      const angle = id => {
        const rotor = obj(id).getObjectByName('Mill rotor');
        check(rotor && rotor.visible, sitesById.get(id).type+' rotor missing');
        return rotor.rotation.toArray().slice(0,3);
      };
      const moving = [10,11,14,15,17], angles = moving.map(angle);
      advanceMills();
      moving.forEach((id,i) => check(angle(id).some((n,j) => Math.abs(n-angles[i][j]) > 1e-6),
        sitesById.get(id).type+' not turning'));
      check(obj(10).getObjectByName('Power link 12'), 'missing shaft to lumber mill');
      check(!obj(12).getObjectByName('Power link 10'), 'duplicate shaft to lumber mill');
      check(valid(ghostModel('sawmill')) && valid(obj(19)) && obj(19).getObjectByName('Treadle saw'), 'manual table mesh');
      check(!obj(19).getObjectByName('Saw carriage') && !obj(19).getObjectByName('Mill rotor'), 'manual table has powered equipment');
      check(bounds(ghostModel('lumber_mill'))[0] > 1.7 * bounds(ghostModel('sawmill'))[0], 'undersized mill preview');
      // The planning circle is larger than the gap at the rollers. Walking
      // down a long side should not push the player into a nearby pallet.
      const walker = new V3(0,0,1.4);
      circleObstaclesY(walker,.3,0);
      check(Math.abs(walker.z-1.4) < 1e-6, 'invisible barrier beside the rollers');
      walker.z=.7;
      circleObstaclesY(walker,.3,0);
      check(Math.abs(walker.z-SH.LUMBER_BED.z1-.3) < 1e-6, 'walked through the roller bed');
      for (const rot of [0, Math.PI/2, .74, -1.24]) {
        const site = {type:'lumber_mill',x:4,z:-8,rot};
        const point = new V3(4 + 2*Math.cos(rot),0,-8 - 2*Math.sin(rot));
        SH.millContact(site,point,.3);
        check(Math.abs(SH.machineDistance(site,point)-.3) < 1e-6, 'rotated mill end collision');
      }
      // Play the real mechanism against snapshots every half second. Between
      // snapshots the uncut portion must recede as four boards emerge.
      const part = name => obj(10).getObjectByName(name);
      const measure = name => {
        const m = part(name);
        if (!m?.visible) return 0;
        check(valid(m), 'invalid cut geometry on '+name);
        return bounds(m)[0];
      };
      const carriage = 'Saw carriage';
      const boards = [1,2,3,4].map(i => 'Sawn plank '+i);
      const lengths = () => boards.map(measure);
      const color = name => {
        const a = part(name).geometry.attributes.color.array;
        return a.reduce((sum,c) => sum+c,0) / a.length;
      };
      const fullLog = measure(carriage);
      check(fullLog > 1 && lengths().every(n => !n), 'infeed should start with a whole log');
      function cut(cuts, wood, frame) {
        if (!(frame % 10)) syncPower(10, {cuts,wood,prog:frame / 160});
        advanceMills();
      }
      for (let i=21; i<75; i++) cut(0, 'oak', i);
      const mid = measure(carriage), sawn = lengths(), oak = color(boards[0]);
      check(mid > 0 && mid < fullLog && sawn.every(n => n > 0), 'one log must split into four planks');
      const left = new THREE.Box3().setFromObject(part(carriage));
      const right = boards.map(k => new THREE.Box3().setFromObject(part(k)));
      check(Math.abs(left.max.x) < .15 && right.every(b => Math.abs(b.min.x) < .15), 'cut faces must meet the blade');
      check(new Set(right.map(b => b.min.z.toFixed(2))).size === 4, 'planks overlap');
      advanceMills();
      check(measure(carriage) < mid && lengths().every((n,i) => n > sawn[i]), 'jerky movement between updates');
      for (let i=76; i<=144; i++) cut(0, 'oak', i);
      check(!measure(carriage) && lengths().every((n,i) => n > sawn[i]), 'cut lumber missing from outfeed');
      for (let i=145; i<160; i++) cut(0, 'oak', i);
      cut(1, 'birch', 0);
      check(lengths().every(n => n > 0) && color(boards[0]) === oak, 'oak boards changed species before clearing');
      for (let i=1; i<=80; i++) cut(1, 'birch', i);
      check(measure(carriage) && lengths().every(n => n > 0) && color(boards[0]) > oak, 'second cut still shows oak');
      check(part('Sawdust')?.visible, 'missing cutting debris at the blade');
      syncPower(10, { rate:0, prog:.5 });
      for (let i=0; i<20; i++) advanceMills();
      const held = measure(carriage);
      advanceMills();
      check(held > 0 && Math.abs(measure(carriage)-held) < .001 && !part('Sawdust').visible, 'stalled feed still cutting');
      syncPower(10, { rate:1 });
      for (let i=81; i<160; i++) cut(1, 'birch', i);
      syncPower(10, { cuts:2, wood:null, lastWood:'birch', prog:0, rate:0, logs:0 });
      advanceMills();
      check(lengths().every(n => n > 0) && !measure(carriage), 'finishing the final cut removed the boards too early');
      for (let i=0; i<40; i++) advanceMills();
      check(!measure(carriage) && lengths().every(n => !n), 'empty mill left wood on the rollers');
      const stopped = angle(10);
      advanceMills();
      check(angle(10).every((a,i) => Math.abs(a-stopped[i]) < .001), 'empty mill still sawing');
      syncPower(10, { wood:'oak', prog:0, rate:1, logs:12 });
      const empty = bounds(obj(18))[1];
      syncSite(18, { inv:{plank_oak:60,plank_pine:36} }); advanceMills();
      check(bounds(obj(18))[1] > empty, 'plank stack did not rise');
      check(!PlayEnvironment.fortStatus().errors,'structure rendering error');
    });
    async function point(id) {
      const [x,y] = await page.evaluate(id => {
        const s = Structs.map.get(id);
        me().pos.set(s.x,0,s.z+(s.type==='lumber_mill' ? SH.LUMBER_BED.z1 : s.r)+.5);
        const v = new V3(s.x,.5,s.z).project(camera);
        return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2];
      }, id);
      await page.mouse.move(x,y);
      const target = await js('useTarget(me(),Net.you)');
      assert.equal(target?.id,id,JSON.stringify(target));
      return target;
    }
    async function open(id) {
      assert.equal((await point(id)).kind,'power');
      await page.keyboard.press('f');
      assert.equal(await js('UI.powerId'),id,errors.join(', '));
      assert.ok(await page.locator('#powerPanel').isVisible());
    }
    async function close() {
      await page.keyboard.press('Escape');
      assert.ok(await js('!UI.powerId && !Menu.open && !G.uiFocus && !Net.queued.use'));
    }
    async function click(selector) {
      const b = page.locator(selector);
      assert.ok(await b.isVisible() && await b.isEnabled(), selector+' unavailable');
      await b.evaluate(el => el.click());
    }
    async function packet(id,op,data={}) {
      assert.deepEqual(await js("packets.splice(0).filter(m=>m.t==='power')"), [{ t:'power',id,op,...data }]);
    }
    await open(10);
    assert.ok(await js('!UI.craftSupplies().stations.mill'), 'lumber mill offered stick crafting');
    assert.ok(!await page.locator('#powerCraft').isVisible(), 'powered machinery shows a manual recipe button');
    assert.equal(await js("$('powerTitle').textContent"),'Lumber Mill');
    assert.match(await js("$('powerRecipe').textContent"),/1 oak log.*4 planks/i);
    assert.equal(await js("$('powerLogs').textContent"),'12');
    await js('syncPower(10,{inherited:true,enabled:false,rate:0,prog:.25,reserve:2,target:60})');
    assert.ok(await page.locator('#powerInherited').isVisible(), 'missing transfer note');
    assert.ok(await js("!$('powerEnabled').checked && $('powerReserve').valueAsNumber===2 && $('powerTarget').valueAsNumber===60"));
    await js('syncPower(10,{inherited:false,enabled:true,rate:1})');
    assert.ok(!await page.locator('#powerInherited').isVisible(), 'stale transfer note');
    await click('#powerEnabled');
    await page.locator('#powerTarget').fill('100');
    await page.locator('#powerReserve').fill('20');
    // A progress snapshot must not overwrite edits made in an open panel.
    await js("syncPower(10,{prog:.55,status:'Cutting oak'})");
    assert.equal(await js("$('powerStatus').textContent"),'Cutting oak');
    await click('#powerSave');
    await packet(10,'set',{enabled:false,target:100,reserve:20});
    await close();
    assert.equal((await point(19)).kind,'bench');
    await page.keyboard.press('f');
    assert.equal(await js('G.invOpen && !UI.powerId && UI.craftOpen && UI.craftTab'), 'supplies', 'F did not open the manual table');
    assert.ok(await js('!!UI.craftSupplies().stations.mill'), 'missing manual sawmill station');
    await click('#recipes [data-r=planks_to_sticks]:not([data-n])');
    assert.deepEqual(await js("packets.splice(0).filter(m=>m.t==='craft')"), [{t:'craft',id:'planks_to_sticks',n:1}]);
    await close();
    await js("syncPower(15,{horse:null,working:false,rate:0})");
    await js('advanceMills()');
    await open(15);
    for (const op of ['hitch','feed','water','release']) {
      await click('#powerPanel [data-power-op="'+op+'"]');
      await packet(15,op);
      if (op === 'hitch') await js("syncPower(15,{horse:'Nutmeg',working:true,rate:1})");
    }
    await js('advanceMills()');
    await close();
    await open(17);
    await click('#powerPanel [data-power-op="crank"]');
    await packet(17,'crank');
    await js("syncPower(17,{operator:Net.name})");
    assert.match(await js("$('powerPanel').querySelector('[data-power-op=crank]').textContent"),/Stop/);
    await close();
    await js('syncSite(18,{inv:{plank_oak:80}})');
    await point(18);
    await page.keyboard.press('e');
    assert.deepEqual(await js("packets.filter(m=>m.t==='store')"), [{t:'store',id:18,op:'putall'}]);
    await js("syncSite(10,{owner:'Stranger'})");
    await open(10);
    assert.ok(await js("!$('powerSave') || $('powerSave').disabled || !$('powerSave').offsetWidth"), 'stranger could edit production');
    await close();
    await js("syncPower(10,{links:[]}); onEvent({k:'sgone',id:12}); advanceMills()");
    assert.ok(await js("!Structs.map.get(10).obj.getObjectByName('Power link 12')"), 'removed shaft left a dangling link');
    await js("Structs.clear();advanceMills()");
    assert.ok(await js('!PlayEnvironment.fortStatus().errors && !PlayEnvironment.fortStatus().entries'), 'machine cleanup');
    assert.deepEqual(errors, []);
    console.log('Power client passed sawmill crafting, lumber mill cutting, wood changes, controls, hitch, crank and pallet checks.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
