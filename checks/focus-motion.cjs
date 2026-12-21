'use strict';
// Exercise magic weapons through the real pose, equipment and HD hand solvers.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

function replay(){
  const check=(test,why)=>{ if(!test)throw Error(why); };
  $('connect').classList.add('hidden');
  Object.assign(Net,{connected:true,myId:1,name:'Arc',ws:{readyState:1,send(){}}});
  Level.p=SH.GALAXY.ensure({cls:'paladin',lvl:12,race:'human',attrs:{}});
  const actor=(id,main,x,z,race='human')=>{
    const app={race,hairStyle:1,skin:0xcdab76,hair:0x553311};
    onLook({k:'look',id,app,kind:'player',name:'Arc'+id,team:'player',
      equip:{main},missing:[],x,z});
    const c=(Net.chars.get(id)||wakeChar(id)).c;
    c.yaw=c.faceYaw=c.gy=0;
    c.armed=true;
    return c;
  };
  const staff=actor(1,'staff',0,0);
  onMsg({t:'you',id:1,equip:staff.equip,inv:Array(SH.INV_SIZE).fill(null),st:'active',hp:100,maxHp:100,sta:100,maxSta:100});
  const wand=actor(2,'wand',-2,-.6),ball=actor(3,'crystal_ball',2,-.6);
  const actors=[staff,wand,ball];
  camera.position.set(0,3.2,6);camera.lookAt(0,1,-.1);camera.updateMatrixWorld();
  function pose(dt=1/60){
    G.time+=dt;
    for(const c of actors){c.pose(dt);c.orient()}
  }
  // Apply every pose and socket solve, then skip repeated GPU draws of the world.
  renderer.render=()=>{};
  function draw(){
    renderWorld();
    for(const c of actors){
      check(c.focusTip?.toArray().every(Number.isFinite),'missing fitted emitter for '+c.equip.main);
      check(c.focusTip.distanceTo(c.pos)<3.5,'disconnected emitter');
    }
  }
  pose();draw();
  const orbZ=ball.focusTip.z, wandZ=wand.focusTip.z;
  onEvent({k:'cast',id:2,sp:'force',focus:'wand'});
  onEvent({k:'beam',id:3,t:2,x:-2,y:1,z:-.6});
  onEvent({k:'bubble',id:1,f:1,up:1});
  for(let i=0;i<4;i++)pose();
  draw();
  check(wand.focusTip.z>wandZ+.13,'wand did not snap forward');
  const extension=wand.focusTip.z;
  for(let i=0;i<8;i++)pose();
  draw();
  check(wand.focusTip.z<extension-.10,'wand did not recoil');
  check(ball.focusTip.z>orbZ+.1,'orb did not extend');
  check(staff.focusPose.level>.95,'ward did not rise');
  for(let i=0;i<4;i++){
    onEvent({k:'beam',id:3,t:2,x:-2,y:1,z:-.6});
    pose(.133);
    check(ball.focusPose.level>.98,'tick replayed channel start');
  }
  onEvent({k:'beam',id:3,t:0,off:1});
  onEvent({k:'bubble',id:1,f:.85,off:1});
  for(let i=0;i<18;i++)pose();
  check(!ball.focusPose.active&&!staff.focusPose.active&&!wand.focusPose.active,'release failed');
  for(const dir of ['left','right','up','down']){
    const at=(st,u)=>{
      const dur=st==='strike'?.17/.81:.3/.81;
      Object.assign(staff.combat,{dir,st,dur,t:u*dur});
      pose();draw();
      const p=staff.focusTip.clone();
      check(Math.abs(staff.hR.distanceTo(staff.hL)-.22)<1e-4,'sliding staff hands');
      return p;
    };
    const wind=at('windup',1), contact=at('strike',.5), finish=at('strike',1);
    check(contact.z>wind.z+.3&&contact.z>finish.z+.3,dir+' slash released out of sync');
    const delta=finish.sub(wind);
    check(({left:-delta.x,right:delta.x,up:delta.y,down:-delta.y})[dir]>1.3,dir+' swing direction');
    at('recover',1);
  }
  ball.armed=false;pose();
  check(!ball.focusPose,'sheathed orb retained its pose');
  check(!PlayHD.status().errors,'HD renderer fallback');
  return {directions:4,channel:true,ward:true,wand:true};
}

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page=await browser.newPage({offline:true,viewport:{width:720,height:440}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../game/index.html'))).href);
    console.log(await page.evaluate(replay));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
