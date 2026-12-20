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
      send = msg => { if (['artillery','nest','salvage'].includes(msg.t)) packets.push(msg); };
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
    await js('Net.deck = {id:50, lvl:0, lx:0, lz:SH.GALLEON.nest.z - .3}');
    assert.match(await js('useTarget(me(),Net.you).text'), /Climb to the crow/);
    for (const [lvl,up] of [[0,true],[3,false],[4,true],[2,false]]) {
      await js('Net.deck.lvl = ' + lvl + '; if (Net.deck.lvl === 2) Net.deck.lz = -2');
      await page.keyboard.press('f');
      assert.deepEqual(await js('packets.splice(0)'), [{t:'nest', ship:50, up}]);
    }
    await js('Net.deck = {id:50, lvl:0, lx:1, lz:SH.GALLEON.masts[1][1]}');
    assert.match(await js('useTarget(me(),Net.you).text'), /mainsail/);
    for (const [key,d] of [['f',1], ['Shift+f',-1]]) {
      await page.keyboard.press(key);
      assert.deepEqual(await js('packets.splice(0)'), [{t:'salvage', k:'sail', x:0, z:0, d}]);
    }
    const results = await page.evaluate(() => {
      const ship = Net.chars.get(50).c;
      const rigs = ship.boatParts.rigs;
      const sample = (code,count) => {
        const row = Array(28).fill(0);
        row[27] = code; row[15] = -1;
        applyRow(Net.chars.get(50),row,false);
        for (let i=0;i<count;i++) { G.time+=.04; ship.poseBoat(0); }
        return rigs.map(r=>+(r.f.toFixed(3)));
      };
      Weather.wind = {x:1,z:0,k:1};
      const tied = sample(0,40), dropping = sample(1,8), fore = sample(1,20), main = sample(7,45);
      const right = rigs.map(r=>r.pivot.rotation.y);
      const live = rigs.map(r=>r.pivot.children.filter(o=>o.userData.localCanvas).length);
      Weather.wind = {x:-1,z:0,k:1};
      const held = sample(61,90), left = rigs.map(r=>r.pivot.rotation.y);
      const mizzen = sample(18,50);
      return { tied,dropping,fore,main,right,live,held,left,mizzen };
    });
    assert.deepEqual(results.tied, [.1,.1,.1]);
    assert(results.dropping[0] > .1 && results.dropping[0] < .55);
    assert.deepEqual(results.dropping.slice(1), [.1,.1]);
    assert.deepEqual(results.fore, [.55,.1,.1]);
    assert.deepEqual(results.main, [.55,1,.1]);
    assert.deepEqual(results.held, results.main, 'anchor leaves canvas unchanged');
    assert.deepEqual(results.mizzen, [.1,.1,1]);
    assert.deepEqual(results.live, [2,2,2]);
    assert(results.right.every(t=>t>.7) && results.left.every(t=>t<-.7));
    await js('Net.deck.lvl = 1');
    assert.equal(await js('artilleryTarget(me(),Net.you)'),null);
    await page.evaluate(() => {
      const ship = Net.chars.get(50).c;
      const c = G.player = new Character({pos:new V3(),name:'Sailor',team:'player',isPlayer:true,race:'frogfolk',equip:{}});
      c.net=true;
      const e={id:1,c,look:{kind:'player'},flagged:false};
      Net.chars.set(1,e); Net.deck=null; Net.sta=SH.STA.max;
      const row=Array(28).fill(0);
      Object.assign(row,{0:1,12:100,15:-1,17:-1,20:-1,21:-1,23:50,24:0,25:-2.7,26:3});
      const aboard=(lvl,y,z)=>{
        row[16]=row[19]=SH.WL+y;row[25]=z;row[26]=lvl;
        applyRow(e,row,true);
        predict(1/60);deckPlace();
        c.gyS=c.groundY;c.pose(1/60);c.orient();
      };
      const check=(ok,text)=>{if(!ok)throw Error(text)};
      ship.yaw=.7;ship.pos.set(10,0,20);ship.sailCode=26;
      for(let i=0;i<40;i++){G.time+=.04;ship.poseBoat(0)}
      aboard(3,10,-2.7);
      check(Math.abs(c.rope-.5)<.002 && Math.abs(c.groundY-SH.WL-10)<.03,'height on ladder');
      check(Math.abs(c.pos.x-10+Math.sin(ship.yaw)*2.7)<.001,'ladder follows ship');
      check(c.yaw===ship.yaw && Number.isFinite(c.drawJ.ftL.y),'climbing pose');
      const main=ship.boatParts.rigs[1].pivot.children.find(o=>o.userData.localCanvas);
      main.geometry.computeBoundingBox();
      const chest=ship.root.localToWorld(new V3(0,10.9,-2.7));
      const panel=main.localToWorld(main.geometry.boundingBox.getCenter(new V3()));
      camera.position.copy(panel).lerp(chest,-3);
      for(let i=0;i<18;i++){G.time+=.03;ship.poseBoat(0)}
      check(main.material.opacity<.5,'climber visible through obstructing sail');
      aboard(2,18,-2);
      check(c.rope==null && c.groundY===SH.WL+18,'lookout height');
      for(let i=0;i<18;i++){G.time+=.03;ship.poseBoat(0)}
      check(main.material.opacity===1,'full sail opacity restored');
      aboard(4,6,-2.7);
      check(Math.abs(c.rope-.25)<.002,'climbing down');
      aboard(0,2,-2.7);
      check(c.rope==null && c.groundY===SH.WL+2,'back on deck');

      // Keep the camera aligned with this rotated ship. Run local prediction
      // without a server snapshot that could pull a falling sailor back aboard.
      G.camYaw = ship.yaw;
      SH.setTerrain({ N:2, E:100, res:200, H:[-8,-8,-8,-8] });
      const { racks, nest, stair, deck } = SH.GALLEON;
      const frame = () => { predict(1/60); deckPlace(); };
      function start(lx,lz) {
        Input.keys = {};
        Net.deck = { id:50, lvl:0, lx, lz };
        Net.sta = SH.STA.max;
        c.vel.set(0,0,0);
        frame();
      }
      function walkTo(z) {
        const dir = Math.sign(z-Net.deck.lz);
        Input.keys = dir > 0 ? { KeyS:true } : { KeyW:true };
        for (let i=0; i<150 && dir*(z-Net.deck.lz)>0; i++) {
          const y = Net.localY;
          frame();
          check(Net.deck?.id===50 && Math.abs(Net.localY-y)<.05, 'abrupt deck height change');
        }
        check(Math.abs(Net.deck.lz-z)<.06, 'blocked on the way to deck z='+z);
      }
      // A glancing approach at the end post should enter the stairs, while
      // walking across the side rail must leave us on the upper deck.
      start(stair.x+stair.w+.1,stair.z1+.3);
      walkTo(stair.z0-.3);
      check(Net.deck.lvl===1 && Net.localY===SH.WL+deck[1], 'walk down into the hold');
      walkTo(stair.z1+.3);
      check(Net.deck.lvl===0 && Net.localY===SH.WL+deck[0], 'walk back up to the deck');
      start(stair.x+stair.w+.8,stair.z1-.15);
      Input.keys = { KeyA:true };
      for (let i=0; i<30; i++) frame();
      check(Net.deck.lx>stair.x+stair.w && Net.localY===SH.WL+deck[0], 'rail blocks side entry');

      for (const [x,z] of racks) {
        start(x,z-1.85);
        Input.keys = { KeyS:true };
        tryJump();
        check(Net.localVy>0, 'jump toward rack '+x);
        for (let i=0; i<60; i++) {
          if (i===36) Input.keys = {};
          frame();
          if (i===20) check(Net.localY>SH.WL+deck[0]+.5, 'clear the rack in midair');
          check(!Net.swim && Net.localY>=SH.WL+deck[0]-.01, 'fell through rack '+x);
        }
        const d = Net.deck;
        check(d?.id===50 && d.lvl===0 && SH.boatDeckFree('galleon',0,d.lx,d.lz,.3),
          'land on walkable deck by rack '+x);
        // One last airborne snapshot must not detach the predicted landing.
        // If the server chose the other side of an obstacle, reconcile to it
        // on confirmation. A gradual correction cannot cross a solid rack.
        row[23] = 0;
        applyRow(e,row,true);
        check(Net.deck === d, 'late airborne snapshot detached landing');
        row[23] = 50; row[24] = x + (d.lx > x ? -.75 : .75); row[25] = z;
        applyRow(e,row,true);
        check(Net.deck.lx===row[24] && Net.deck.lz===z, 'confirmed landing on opposite side of rack');
        // Brush the inside corner instead of starting perfectly centered.
        start(Math.sign(x)*.45,z-1.3);
        walkTo(nest.z-.3);
        check(useTarget(c,Net.you)?.kind==='nest', 'reach ladder between racks from side '+x);
      }
      start(2.7,nest.z);
      Input.keys = { KeyD:true };
      tryJump();
      for (let i=0; i<90; i++) frame();
      check(!Net.deck && Net.swim, 'jumping beyond the hull still reaches the water');
    });
    assert.deepEqual(errors, []);
    console.log('Galleon crew controls, artillery, independent sail cloth, wind trim, ladder camera, stairs and rack jumps passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
