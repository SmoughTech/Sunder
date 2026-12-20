'use strict';
// Drive the bundled client's real aim ray, charge thresholds and event handler.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? {executablePath:process.env.CHROME_EXE} : {channel:'chrome'}),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({offline:true,viewport:{width:960,height:640}});
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const results = await page.evaluate(() => {
      const issues = [], packets = [];
      const check = (ok,msg) => { if (!ok) issues.push(msg); };
      Net.myId = 1; Net.armed = true; G.time = 5; G.uiFocus = G.invOpen = false;
      Net.ws = {readyState:1,send(s) { packets.push(JSON.parse(s)); }};
      const equip = {main:'steel_watering_can'};
      const y = Net.you = {inv:[{id:'bucket_water',n:1}],equip,eqx:{main:{water:24}},st:'active'};
      const c = G.player = new Character({pos:new V3(0,0,0),name:'Farmer',team:'player',isPlayer:true,race:'frogfolk',equip});
      c.net = true; c.armed = true; c.snap(); c.syncJoints(); c.orient();
      Net.chars.set(1,{id:1,c,look:{kind:'player'}});
      SH.waterDepth = () => 0;
      camera.position.set(3,9,9); camera.lookAt(0,0,2);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      const point = (x,z) => {
        const p = new V3(x,0.06,z).project(camera);
        Input.mx = (p.x+1)*innerWidth/2; Input.my = (1-p.y)*innerHeight/2;
      };
      const click = (press,down,dt=0) => {
        G.time += dt; Input.lPress = press; Input.lDown = down; playerActions();
      };
      for (let i=0;i<9;i++) {
        const p = {id:10+i,type:'farm_plot',built:true,x:1.2*(i%3-1),y:0,z:1.2*(1+Math.floor(i/3))};
        Structs.map.set(p.id,p);
      }
      point(0,1.2); UI.refresh();
      check($('wname').textContent.includes('24 / 24'),'equipped water level');
      click(true,false);
      check(packets[0]?.op==='start' && packets[1]?.tier===0 && packets[1]?.id===11,'single-frame tap');
      check(WateringCan.outlines?.count===1,'single preview');
      click(true,true,0.5); click(false,true,0.5);
      check(WateringCan.outlines?.count===3,'row preview');
      click(false,false);
      check(packets.at(-1)?.tier===1,'row release');
      click(true,true,0.5); click(false,true,1.05);
      check(WateringCan.outlines?.count===9,'patch preview');
      click(false,false);
      check(packets.at(-1)?.tier===2 && !Net.queued.atk,'charged release without combat');
      const sent = packets.length;
      click(true,false,0.01);
      check(packets.length===sent,'cooldown');
      Structs.map.get(11).wet = true;
      click(true,false,0.5);
      check(packets.at(-1)?.op!=='pour','already wet');
      y.eqx.main.water = 2;
      click(true,true,0.5); click(false,true,1.1);
      check(WateringCan.outlines?.count===2,'limited remaining water');
      Input.rDown = true; click(false,false); Input.rDown = false;
      check(!WateringCan.charge && !WateringCan.outlines.visible && packets.at(-1)?.op!=='pour','cancel');
      point(0,3.6); click(true,false,0.5);
      check(packets.at(-1)?.op!=='pour','out of reach');
      y.eqx = {}; click(true,false,0.5);
      check(/empty/i.test(WateringCan.hint),'empty hint');
      SH.waterDepth = () => 0.2;
      click(true,false,0.5);
      check(packets.at(-1)?.op==='fill' && !Net.queued.gather,'refill without spending bucket');
      const before = FXS.n;
      onEvent({k:'waterPlots',id:Net.myId,plots:[11,14,17]});
      check(c.pourUntil>G.time,'acknowledged pour pose');
      G.time += 0.2; WateringCan.spray();
      check(FXS.n>before,'spray emitted');
      G.time += 0.23; WateringCan.spray();
      check(!WateringCan.bursts.length,'spray cleanup');
      return {issues,packets};
    });
    assert.deepEqual(errors,[]);
    assert.deepEqual(results.issues,[],JSON.stringify(results));
    console.log('Watering can controls, aim, previews, refill and pour feedback passed.');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
