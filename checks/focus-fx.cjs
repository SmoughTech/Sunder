'use strict';
// Replay the focus packets and live HD emitter poses against the built WebGL client.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

function replay() {
  const check = (ok, why) => { if (!ok) throw Error(why); };
  $('connect').classList.add('hidden');
  Object.assign(Net,{connected:true,myId:1,name:'Guard',ws:{readyState:1,send(){}}});
  Level.p=SH.GALAXY.ensure({cls:'paladin',lvl:12,race:'human',attrs:{}});
  const app={race:'human',hairStyle:1,skin:0xcdab76,hair:0x553311};
  function actor(id,main,x,z,yaw=Math.PI/2){
   onLook({k:'look',id,app,kind:'player',name:'caster',team:'player',equip:{main},missing:[],x,z});
   const c=(Net.chars.get(id)||wakeChar(id)).c;
   c.gy=0;c.yaw=yaw;c.pos.set(x,0,z);return c;
  }
  const orb=actor(1,'crystal_ball',-3,0), target=actor(2,'club',3.5,0,-Math.PI/2);
  const wand=actor(3,'wand',-2.5,1.2),staff=actor(4,'staff',-2.5,-1.2);
  onMsg({t:'you',id:1,equip:orb.equip,inv:Array(SH.INV_SIZE).fill(null),st:'active',hp:100,maxHp:100,sta:100,maxSta:100});
  camera.position.set(0,5,8);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  const dt=1/60, mesh=scene.getObjectByName('Focus ribbons');
  const point=i=>new V3().fromBufferAttribute(mesh.geometry.attributes.position,i);
  function step(n) {
    for(let k=0;k<n;k++){
      G.time+=dt;
      for(const {c} of Net.chars.values()){ c.netUpdate(dt);c.orient(); }
      Shots.step(dt); MagicFx.tick(dt);
    }
  }
  step(14);renderWorld();
  const beam=()=>onEvent({k:'beam',id:1,t:2,x:target.pos.x,y:1.05,z:target.pos.z});
  const arc=dir=>onEvent({k:'arc',id:4,x:0,y:1.1,z:0,yaw:0,dir,r:8,speed:14,
    width:['left','right'].includes(dir)?1.85:.5,power:1,vy:0});
  beam();step(7);renderWorld();
  check(mesh.visible && mesh.geometry.drawRange.count>700,'beam invisible');
  check(orb.focusTip && point(0).distanceTo(orb.focusTip)<.001,'beam detached from the rendered ball');
  const before=point(24), count=mesh.geometry.drawRange.count;
  target.pos.z+=.9;step(5);renderWorld();
  check(point(24).distanceTo(before)>.025,'beam did not move between ticks');
  check(mesh.geometry.drawRange.count>0 && point(0).distanceTo(orb.focusTip)<.001,'beam dropped before next tick');
  for(let i=0;i<4;i++)beam();
  check(MagicFx.beams.size===1,'duplicate strands per packet');
  onEvent({k:'beam',id:1,t:0,off:1});MagicFx.present();
  check(!mesh.visible && !orb.beamUntil,'beam release');
  beam();step(22);MagicFx.present();
  check(!mesh.visible && !MagicFx.beams.size,'lost stop message');
  for (const dir of ['left','right','up','down']) {
    arc(dir);step(12);MagicFx.present();
    const a=point(132), b=point(196), center=point(164);
    check(Math.abs(center.z-2.8)<.001 && Math.abs(a.z-2.25)<.001,'slash speed or curvature');
    check(({left:a.x>b.x,right:a.x<b.x,up:a.y<b.y,down:a.y>b.y})[dir],'wrong sweep '+dir);
    onEvent({k:'arc',id:4,off:1});MagicFx.present();check(!mesh.visible,'wave after collision');
  }
  arc('right');beam();
  onEvent({k:'cast',id:3,sp:'force',focus:'wand'});
  const bolt={k:'proj',id:5,o:3,type:'spark',wand:true,x:-2,y:1.35,z:1.2,vx:17,vy:1.6,vz:0,g:14,life:2.2};
  onEvent(bolt);
  check(Shots.map.get(5).pos.distanceTo(wand.focusTip)<.001,'wand origin');
  const path=[];
  for (let k=0;k<12;k++) { step(1); path.push(Shots.map.get(5).pos.y); }
  check(Math.abs(path[11]-(1.35+1.6*.2-7*.2*(.2+1/30)))<1e-5,'30 Hz wand gravity');
  check(path[7]>path[11],'wand never falls');
  renderWorld();
  check(mesh.geometry.drawRange.count>count+550,'concurrent effects missing');
  onEvent({k:'phit',id:5,gone:1,wand:true,x:1.4,y:1.33,z:1.2});
  check(!Shots.map.size && !Shots.wands.size,'wand outlived impact');
  for(let i=0;i<128;i++)onEvent({...bolt,id:50+i});
  step(2);renderWorld();
  check(mesh.geometry.index.count>=mesh.geometry.drawRange.count,'undersized index after growth');
  check(renderer.getContext().getError()===0,'WebGL error');
  Shots.clear();MagicFx.clear();
  check(!mesh.visible&&!Shots.wands.size&&!MagicFx.arcs.size&&!MagicFx.beams.size,'world teardown');
  return 'Focus FX passed for moving beam sockets, four slash directions, gravity, interruption, batching and reset.';
}

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page=await browser.newPage({offline:true,viewport:{width:640,height:400}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../game/index.html'))).href);
    console.log(await page.evaluate(replay));
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
