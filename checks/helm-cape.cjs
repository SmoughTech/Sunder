'use strict';
// Drive the shipped rider pose and cloth simulation with a steering cursor
// that turns much faster than the hull. Measure in the pilot's own frame.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

function replay(){
  const dt=1/60,crew=PlayEnvironment.crew;
  $('connect').classList.add('hidden');
  Object.assign(Net,{connected:true,myId:1,name:'Sailor',ws:{readyState:1,send(){}}});
  const app={race:'human',hairStyle:1,skin:0xcdab76,hair:0x553311};
  const equip={back:'cape_royal',main:'greatsword'};
  Level.p=SH.GALAXY.ensure({cls:'paladin',lvl:12,race:app.race,attrs:{}});
  onLook({k:'look',id:1,app,missing:[],kind:'player',name:Net.name,team:'player',equip});
  onMsg({t:'you',id:1,equip,inv:Array(SH.INV_SIZE).fill(null),st:'active',hp:100,maxHp:100,sta:100,maxSta:100});
  let c=G.player;
  let root;
  renderer.render=(s,cam)=>{
    if(s===scene&&cam===camera)root=s.children.find(o=>o.name.startsWith(c===G.player?'Studio ':'Studio frog'));
  };
  c.armed=false;c.groundY=c.gyS=SH.WL;
  const results=[];
  for(const [index,sp] of ['galleon','sailboat','rowboat','galleon'].entries()){
    const id=10+index,remote=index===3;
    if(remote){
      // A second player only gets a fresh pose every few frames.
      onLook({k:'look',id:5,app:{...app,race:'frogfolk'},missing:[],kind:'player',
        name:'Remote',team:'player',equip:{back:'cape_wolf'},x:0,z:SH.HALF+120});
      c=(Net.chars.get(5)||wakeChar(5)).c;
      c.armed=false;c.groundY=c.gyS=SH.WL;
    }
    onEvent({k:'look',id,x:0,z:SH.HALF+120,kind:'boat',team:'boat',name:sp,owner:Net.name,sp});
    const b=(Net.chars.get(id)||wakeChar(id)).c;
    Ship.dress(b);
    for(const full of remote?[true]:[true,false]){
      Sea.on=full;crew.reset();
      const stats={sp,full,remote,reach:0,step:0,grip:0,shift:0};
      const prev=new V3(),hem=new V3(),pin=new V3(),hand=new V3(),up=new V3(0,1,0);
      b.pos.set(0,0,SH.HALF+120);
      for(let i=0;i<100;i++){
        G.time+=dt;
        const t=i*dt,speed=i<65?SH.BOATS[sp].run:0;
        b.yaw=b.rYaw=i<65?t*SH.BOATS[sp].turn:65*dt*SH.BOATS[sp].turn;
        b.vel.set(Math.sin(b.yaw)*speed,0,Math.cos(b.yaw)*speed);
        b.pos.addScaledVector(b.vel,dt);b.root.position.copy(b.pos).y=SH.WL;
        b.poseBoat(speed);
        c.pos.copy(b.pos);c.vel.copy(b.vel);
        c.mountC=i<95?b:null;
        const yaw=c.faceYaw=c.yaw=b.yaw+2.85*Math.sin(2.7*t);
        if(remote){
          G.player.pos.copy(c.pos).x+=15;
          G.player.pose(dt);G.player.orient();
        }
        G.camTarget.copy(c.pos);
        camera.position.copy(c.pos).add(new V3(0,9,12));camera.lookAt(c.pos);
        Sea.ride();c.pose(dt);c.orient();
        root=null;renderWorld();
        if(!root||c.yaw!==yaw||!c.pos.equals(b.pos))throw Error('Missing model or changed pilot controls');
        root.updateMatrixWorld(true);
        const cape=root.getObjectByName(ITEMS[c.equip.back].name);
        if(!cape)throw Error('Missing simulated cape');
        const p=cape.geometry.attributes.position,width=Math.round(1/cape.geometry.attributes.uv.getX(1))+1;
        const a=crew.frame(c);
        if(full&&c.mountC){
          if(!a?.helm)throw Error('Missing helm frame');
          for(const side of ['L','R']){
            hand.copy(c._rip['ha'+side]).sub(a.base).applyQuaternion(a.tilt).add(a.target);
            stats.grip=Math.max(stats.grip,hand.distanceTo(root.getObjectByName(side==='L'?'Left hand':'Right hand').getWorldPosition(new V3())));
          }
        }

        const center=(width-1)/2;
        for(const col of [0,center,width-1]){
          pin.fromBufferAttribute(p,col);hem.fromBufferAttribute(p,p.count-width+col);
          stats.reach=Math.max(stats.reach,pin.distanceTo(hem));
          stats.shift=Math.max(stats.shift,Math.hypot(pin.x,pin.z));
          if(col!==center)continue;
          hem.sub(pin).applyQuaternion(root.quaternion);
          if(a?.helm)hem.applyQuaternion(a.tilt.clone().invert());
          hem.applyAxisAngle(up,full&&c.mountC?-b.yaw:-yaw);
          if(i&&i<95)stats.step=Math.max(stats.step,prev.distanceTo(hem));
          prev.copy(hem);
        }
      }
      results.push(stats);
    }
  }
  if(PlayHD.status().errors)throw Error('HD fitting failed');
  return results;
}
(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage({offline:true,viewport:{width:480,height:320}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const rows=await page.evaluate(replay);
    assert.deepEqual(errors,[]);

    for(const row of rows){
      assert(row.reach<1.6,'stretched cape');
      assert(row.step<.16,'hem snapped during steering');
      assert(row.grip<.14,'hand slipped from helm');
      assert(row.shift<.65,'pilot revolves around hull');
    }
    console.log('Helm capes and grips passed on all three hulls. Peak hem step',Math.max(...rows.map(r=>r.step)).toFixed(3),'m');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
