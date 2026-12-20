'use strict';
// Exercise the packaged client's cattle rigs, pen snapshots and draft mill controls offline.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath:process.env.CHROME_EXE } : { channel:'chrome' }),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({offline:true, viewport:{width:1280,height:800}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(__dirname, '../game/index.html')).href);
    const js = s => page.evaluate(s);
    await page.evaluate(() => {
      $('connect').classList.add('hidden');
      Net.connected = true; Net.myId = 1; Net.name = 'Rancher';
      const c = {alive:true, state:'active', pos:new V3(), yaw:0};
      Net.chars.set(1, {id:1,c,look:{kind:'player'}});
      Net.you = {inv:Array(SH.INV_SIZE).fill(null), equip:{}, st:'active'};
      Net.you.inv[0] = {id:'wheat',n:4};
      window.packets = [];
      send = m => packets.push(m);
      G.time = 2; G.camTarget.set(0,1,0);
      camera.position.set(6,11,16); camera.lookAt(G.camTarget); camera.updateMatrixWorld();
      window.advance = () => {
        G.time += .05; Structs.step(.05); Pens.update(.05); PlayEnvironment.prepare();
      };
      window.check = (ok,why) => { if (!ok) throw Error(why); };
      window.size = node => {
        const v = new THREE.Box3().setFromObject(node).getSize(new V3());
        check(v.toArray().every(n => n > 0 && Number.isFinite(n)), 'invalid mesh '+node.name);
        return v;
      };
      window.herd = [['m',1], ['f',1,120], ['f',.15]];
      window.hornSpan = root => {
        const head = root.getObjectByName('Muzzle').geometry;
        head.computeBoundingBox();
        return head.boundingBox.getSize(new V3()).x;
      };
      window.checkHerd = beasts => {
        check(beasts.length === herd.length, 'missing cattle');
        const widths = beasts.map((b,i) => {
          const [sex,ag] = herd[i];
          check(b.sp === 'cattle' && b.sex === sex && b.ag === ag, 'wrong sex or age');
          const body = b.root.getObjectByName('Carved hide');
          check(body?.visible && PlayEnvironment.animalFrame(b), 'missing cattle rig');
          size(body);
          return hornSpan(b.root);
        });
        check(widths[0] > widths[1] && widths[1] > widths[2], 'bull, cow and calf need distinct horns');
        check(size(beasts[2].root).y < size(beasts[1].root).y, 'adult-sized calf');
      };
      for (const [i,[sex,ag]] of herd.entries()) {
        const sp = 'cattle', name = SH.animalTitle(sp,sex,ag);
        const e = buildLook({id:2+i,kind:'animal',sp,name,sex,ag,x:3*i-3,z:0});
        e.c.gy = 0; e.c.netUpdate(.05);
      }
      advance();
      checkHerd([2,3,4].map(id => Net.chars.get(id).c));
    });
    assert.deepEqual(await js('[2,3,4].map(id => Net.chars.get(id).look.name)'), ['Bull','Cow','Calf']);
    await page.evaluate(() => {
      for (const id of ['beef','beef_steak','cattle_hide','carcass_cattle']) size(buildItemModel(id));
      const calf = Net.chars.get(4), young = calf.c;
      const pet = {id:4,sp:'cattle',name:'Sprout',hp:100,mhp:100,open:1,stance:'def'};
      buildLook({...calf.look,owner:Net.name});
      Pets.on(pet);
      check(/calf/i.test(Pets.el.innerText), 'missing calf care hint');
      buildLook({...calf.look,ag:1});
      advance();
      check(!PlayEnvironment.animalFrame(young) && calf.c.ks > young.ks, 'growth left a stale rig');
      Pets.on(pet);
      check(/cow/i.test(Pets.el.innerText) && /draft mill/i.test(Pets.el.innerText), 'missing draft instructions');
      Pets.close();

      // An owned animal stands outside while a family occupies the pen.
      removeChar(3); removeChar(4);
      const ox = Net.chars.get(2);
      buildLook({...ox.look,owner:Net.name});
      ox.c.pos.set(7,0,0);
      check(BuildMode.groups().pens.includes('cattle_pen'), 'pen missing from build menu');
      size(ghostModel('cattle_pen'));
      const site = {id:10,type:'cattle_pen',x:0,y:0,z:0,rot:0,owner:Net.name};
      const sync = (built,food) => {
        onEvent({k:'struct',s:{...site,built,pen:{an:herd,food,nest:[],eggs:0,log:[]}}});
        advance();
        const obj = Structs.map.get(10).obj;
        size(obj);
        let vertices = 0;
        obj.traverse(o => { if (o.isMesh) vertices += o.geometry.attributes.position.count; });
        return vertices;
      };
      sync(false,{});
      check(!Pens.list.get(10).beasts.length, 'animals inside unfinished pen');
      const empty = sync(true,{});
      check(sync(true,{wheat:3}) > empty, 'feed box did not fill');
      checkHerd(Pens.list.get(10).beasts.map(a => a.b));
      me().pos.set(0,0,SH.PENS.cattle_pen.hz+.4);
    });
    async function click(selector,expected) {
      const b = page.locator(selector);
      assert.ok(await b.isVisible() && await b.isEnabled(),selector+' unavailable');
      await b.evaluate(el => el.click());
      assert.deepEqual(await js("packets.splice(0).filter(m=>m.t==='power'||m.t==='pen')"), [expected]);
    }
    await page.keyboard.press('f');
    assert.equal(await js('UI.storeId'),10,errors.join(', '));
    const pen = await page.locator('#storeInfo').innerText();
    for (const label of [/bull/i,/cow/i,/calf/i,/expecting/i,/growing 15%/i]) assert.match(pen,label);
    await click('#storeInfo [data-pen=in]',{t:'pen',id:10,op:'in'});
    await click('#storeInfo [data-out="0"]',{t:'pen',id:10,op:'out',i:0});
    await page.keyboard.press('Escape');
    const [x,y] = await page.evaluate(() => {
      onEvent({k:'sgone',id:10}); advance();
      check(!Pens.list.size && PlayEnvironment.wildStatus().active === 1, 'pen cleanup');
      const power = {links:[],mills:1,rate:0,supply:0,working:false,horse:null,feed:2,water:1,stamina:100};
      onEvent({k:'struct',s:{id:11,type:'horse_mill',built:true,owner:Net.name,x:0,y:0,z:0,rot:0,power}});
      const mill = Structs.map.get(11);
      me().pos.set(0,0,mill.r+.5);
      Net.chars.get(2).c.pos.set(3,0,0);
      advance();
      const v = new V3(0,.5,0).project(camera);
      return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2];
    });
    await page.mouse.move(x,y);
    await page.keyboard.press('f');
    assert.equal(await js('UI.powerId'),11,errors.join(', '));
    await click('#powerPanel [data-power-op=ox]', {t:'power',id:11,op:'hitch',sp:'cattle'});
    await page.evaluate(() => {
      removeChar(2);
      const mill = Structs.map.get(11);
      window.syncPower = patch => {
        onEvent({k:'power',id:11,power:{...mill.power,...patch}});
        advance();
      };
      syncPower({sp:'cattle',horse:'Nutmeg',sex:'m',rate:1.2,working:true});
      const rotor = mill.obj.getObjectByName('Mill rotor'), start = rotor.rotation.y;
      const harness = mill.obj.getObjectByName('Draught harness');
      check(harness?.visible, 'missing ox harness');
      size(harness);
      advance();
      check(rotor.rotation.y !== start, 'draft mill stalled');
      check(PlayEnvironment.wildStatus().active === 1 && scene.getObjectByName('Carved hide'), 'missing working ox');
      // Two successive snapshots may swap draft animals without an empty mill in between.
      const bull = hornSpan(scene);
      syncPower({horse:'Hazel',sex:'f'});
      check(hornSpan(scene) < bull, 'mill did not swap bull for cow');
      syncPower({sp:null,horse:'Briar'});
      check(scene.getObjectByName('Coursers') && !scene.getObjectByName('Carved hide'), 'legacy horse snapshot');
      syncPower({sp:'cattle',horse:'Nutmeg',sex:'m'});
      check(hornSpan(scene) === bull && PlayEnvironment.wildStatus().active === 1, 'mixed draft rigs');
    });
    assert.match(await page.locator('#powerAnimal').innerText(),/Nutmeg/);
    const release = '#powerPanel [data-power-op=release]';
    assert.match(await page.locator(release).innerText(),/unhitch ox/i);
    await click(release,{t:'power',id:11,op:'release'});
    await js("syncPower({sp:null,horse:null,sex:null,working:false,rate:0})");
    assert.equal(await js('PlayEnvironment.wildStatus().active'),0,'released ox still attached');
    assert.ok(await js("!Structs.map.get(11).obj.getObjectByName('Draught harness')?.visible"), 'empty mill shows harness');
    await page.keyboard.press('Escape');
    await js('Structs.clear(); advance()');
    assert.equal(await js('PlayEnvironment.wildStatus().errors'),0);
    assert.equal(await js('PlayEnvironment.fortStatus().errors'),0);
    assert.deepEqual(errors,[]);
    console.log('Cattle client passed wild family, pen, feed, draft mill, hitch and release checks.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
