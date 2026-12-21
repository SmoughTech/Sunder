'use strict';
// Replay the server event through the built client, including Studio hands,
// the Dread boss pivots, Wild stride, cancellation and normal weapon recovery.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

function replay() {
  const check = (ok, why) => { if (!ok) throw Error(why); };
  $('connect').classList.add('hidden');
  Object.assign(Net,{connected:true,myId:1,name:'Guard',ws:{readyState:1,send(){}}});
  Level.p = SH.GALAXY.ensure({cls:'paladin',lvl:12,race:'human',attrs:{}});
  const app = {race:'human',hairStyle:1,skin:0xcdab76,hair:0x553311};
  const actor = (id,kind,equip={},sp) => {
    onLook({k:'look',id,app,kind,name:sp||kind,team:kind==='player'?'player':'bandit',
      equip,missing:[],sp,x:id%4*2-3,z:Math.floor(id/4)*-2});
    const c = (Net.chars.get(id)||wakeChar(id)).c;
    c.gy=0;
    return c;
  };
  const player=actor(1,'player',{main:'greatsword'});
  onMsg({t:'you',id:1,equip:player.equip,inv:Array(SH.INV_SIZE).fill(null),
    st:'active',hp:100,maxHp:100,sta:100,maxSta:100});
  const bandit=actor(2,'bandit',{main:'greatsword'});
  const knight=actor(3,'black_knight',{main:'greatsword'});
  const giant=actor(4,'animal',{},'giant');
  const eye=actor(5,'animal',{},'eye');
  const crab=actor(6,'animal',{},'king_crab');
  const wolf=actor(7,'animal',{},'wolf');
  const toad=actor(8,'animal',{},'giant_toad');
  const archer=actor(9,'archer',{main:'bow'});
  const centaur=actor(10,'animal',{},'centaur');
  const remote=actor(11,'player',{main:'greatsword'});
  const cast = (id,s,t=1,span=0)=>onEvent({k:'bcast',id,s,t,span,dx:0,dz:1});
  const dt=.025;
  camera.position.set(0,6,12);camera.lookAt(0,1,-2);camera.updateMatrixWorld();
  function step(n) {
    for (let i=0;i<n;i++) {
      G.time+=dt;
      for (const {c} of Net.chars.values()) { c.netUpdate(dt); c.orient(); }
      Tele.step(dt);
    }
  }
  step(8);
  renderWorld();
  const rest=bandit.drawJ.haL.clone(),restR=knight.drawJ.haR.clone();
  const hp=giant.arms[1].hand,point=()=>hp.getWorldPosition(new V3()).y;
  const idleG=point(),idleE=eye.eyeG.position.y;
  cast(1,'throw');cast(11,'slam');
  check(!player.attackCue&&!remote.attackCue,'Player animation was overridden');
  cast(2,'throw');cast(3,'slam');cast(4,'slam');cast(5,'pulse');cast(6,'slam');
  cast(7,'rush');cast(8,'rush');cast(9,'aim');cast(10,'spiral',1,.7);
  step(27);renderWorld();
  const flares=scene.getObjectByName('Enemy windups');
  check(flares?.visible&&flares.count>=18,'Missing or unbatched windups');
  check(flares.instanceColor.count>=flares.count,'Missing colors on simultaneous cues');
  const color=new THREE.Color();
  flares.getColorAt(2,color);
  const expected=new THREE.Color(0xff7637);
  check(['r','g','b'].every(k=>Math.abs(color[k]-expected[k])<.001),'Slam flare was not colored');
  check(bandit.attackCue.left&&bandit.drawJ.haL.y>rest.y+.22,'Greatsword support hand did not lift to throw');
  check(knight.drawJ.haR.y>restR.y+.28,'Dread knight did not lift the sword');
  check(point()>idleG+1.3,'Giant did not raise the club');
  check(eye.eyeG.position.y<idleE-.1&&eye.eyeG.scale.y<.75,'Eye did not compress');
  check(toad.root.rotation.x>.15&&wolf.attackCue.wind>.9,'Missing rush brace');
  const peak=point(),swivel=centaur.torso.rotation.y,throwZ=bandit.drawJ.haL.z;
  step(15);renderWorld();
  check(point()<peak-2.2,'Slam missing follow-through');
  check(bandit.drawJ.haL.z>throwZ+.23,'Missing throw release');
  check(centaur.torso.rotation.y>swivel+.22,'No spiral twist');
  step(17);
  check(!knight.attackCue&&centaur.attackCue?.hit>.9,'Barrage duration ignored');
  cast(10,'cancel');step(1);
  check(!centaur.attackCue&&Math.abs(centaur.torso.rotation.y)<.001&&!flares.visible,'Cancellation left a transform or glow');
  for (const s of ['fan','spiral','pulse','volley','rings','charge','drain','summon']) {
    cast(3,s,.4,.3);step(12);
    check(knight.attackCue?.wind>.8&&knight.drawJ.haR.toArray().every(Number.isFinite),'Invalid pose for '+s);
    step(4);
    check(knight.attackCue?.hit>.98,'Missed release for '+s);
  }
  onEvent({k:'bcast',id:4,s:'pulse',t:.4,span:.8,interval:.4,turn:-1});
  step(24);check(giant.attackCue.wind>.89,'Pulse did not gather between waves');
  step(8);check(giant.attackCue.hit>.99,'Pulse did not release on the second wave');
  onEvent({k:'bcast',id:4,s:'slam'});
  step(2);check(giant.attackCue?.t>0,'Legacy event did not use a fallback duration');
  cast(6,'fan');crab.alive=false;
  cast(7,'rush');removeChar(7);
  cast(2,'throw');bandit.hiddenFx=true;
  step(1);check(!crab.attackCue&&!wolf.attackCue&&!bandit.attackCue,'Invalid actors retained a cue');
  step(60);check(!flares.visible,'Flare did not expire');
  const d=PlayMonsters.status(),hd=PlayHD.status();
  check(!hd.errors&&!d.errors&&!d.bosses.errors,'Render fallback');
  check(d.bosses.active>=4&&d.active>=1,'Missing Dread models');
  return {casts:12,bosses:d.bosses.active,humanoids:d.active,errors:hd.errors+d.errors+d.bosses.errors};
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
