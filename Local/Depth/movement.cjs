'use strict';
// Reuse the game's input, stat, stamina, combat, roll and dash calculations.
// Replace the heightfield collision pass only inside a loaded excavation.
const fs=require('node:fs'),path=require('node:path');
function once(text,key,replacement){
  const i=text.indexOf(key);
  if(i<0||text.indexOf(key,i+1)!==-1)throw Error('Review Sunder excavation movement near '+key.slice(0,70));
  return text.slice(0,i)+replacement+text.slice(i+key.length)
}

// Shared by authoritative simulation and prediction. World heights matter:
// the same horizontal coordinate can contain two different tunnels.
function sweepMine(site,x,y,z,vx,vy,vz,ground,grounded,dt,gravity){
  const p={x:x-site.x,y:y-site.y,z:z-site.z,vx,vy,vz,grounded:!!grounded};
  site.motion.sweep(p,dt,gravity);
  p.x+=site.x;p.y+=site.y;p.z+=site.z;
  // Keep a stable take-off plane for the native airborne leg pose. The
  // slight offset at the apex also prevents a second jump in mid-air.
  p.ground=p.grounded?p.y:Math.min(p.y-.08,Math.max(p.y-.9,ground));
  return p
}

function patch(source){
  const edit=(key,replacement)=>{source=once(source,key,replacement)};
  const start='function moveChar(c, dt) {';
  edit(start,sweepMine.toString()+'\n  '+start);
  const step='const ox = c.x, oz = c.z; c.x += c.vx * dt; c.z += c.vz * dt;\n    if (S.steepAt(ox, oz, c.x, c.z, c.y)) {';
  edit(step,`const site=c.x>S.DUN.x+2300&&workings.at(c.x);
    const ox = c.x, oz = c.z;
    if(site){
      const p=sweepMine(site,c.x,c.y,c.z,c.vx,c.vy,c.vz,c.gy,c.onGround,dt,STA.grav);
      c.x=p.x; c.z=p.z; c.y=p.y; c.vx=p.vx; c.vz=p.vz; c.vy=p.vy;
      c.gy=p.ground; c.onGround=p.grounded; c.mineImpact=p.impact;
    }else{ c.x += c.vx * dt; c.z += c.vz * dt; }
    if (!site && S.steepAt(ox, oz, c.x, c.z, c.y)) {`);
  const gravity='if (c.swim) { const top = S.swimY(c.sp);';
  // A lift rider's height belongs to the car, above ground and below it.
  edit(gravity,`if(c.lift){c.swim=false}else if(c.x>S.DUN.x+2300&&workings.at(c.x)){
          c.swim=false;
          if(c.mineImpact<0&&!c.sp&&c.alive&&!(c.noFallUntil>W.clock)&&-c.mineImpact>fallSafe(c))
            fallHurt(c,-c.mineImpact);
          c.mineImpact=0;
        }else `+gravity);
  // Ordinary separation ignores height. Do not push miners through a
  // wall or displace them because someone is in the passage overhead.
  const sep='const d = Math.sqrt(d2), p = (R - d) * 0.5; a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p;';
  edit(sep,`const d = Math.sqrt(d2), p = (R - d) * 0.5;
      const site=a.x>S.DUN.x+2300&&workings.at(a.x);
      if(site){
        if(Math.abs(a.y-b.y)>1.8)continue;
        for(const c of [a,b]){
          const scale=c===a?-p/d:p/d,x=c.x+dx*scale,z=c.z+dz*scale;
          const gy=site.motion.floor(x-site.x,c.y-site.y,z-site.z);
          if(c.onGround&&Math.abs(gy+site.y-c.y)<.25&&site.motion.safe(x-site.x,gy,z-site.z)){
            c.x=x;c.z=z;c.y=c.gy=site.y+gy
          }
        }
      }else{a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p;}`);
  return source
}

// Take only the three applicable parts of the stock predictor. Reading
// the source here keeps the renderer free of dynamic compilation and keeps
// the original (including the mounted bridge adapter) intact elsewhere.
function prediction(){
  const source=fs.readFileSync(path.resolve(__dirname,'../../client/src/c4_net.js'),'utf8').replace(/\r/g,'');
  const a=source.indexOf('function predict(dt) {');
  const b=source.indexOf('  const mountE = Net.mountId',a);
  const c=source.indexOf("    if (c.state === 'active' && Net.you.st === 'active') {",b);
  const d=source.indexOf('      const steps = Net.quickStep ?',c);
  const e=source.indexOf('  if (Net.localAtk > 0)',d);
  const f=source.indexOf('\nfunction r20Climbing(',e);
  if(!(0<a&&a<b&&b<c&&c<d&&d<e&&e<f))throw Error('Review local excavation predictor in c4_net.js');
  const input=source.slice(a,b).replace('function predict(dt)','function predictMine(dt,site)');
  const velocity=source.slice(c,d);
  const send=once(source.slice(e,f),'Net.hist.push({ t:','Net.hist.push({ mineY: Net.localY, t:');
  return input+`
    c.climbU=-1; Net.swim=c.swimming=false; Net.dive=Net.dv=0;
    ${velocity}
    }else{ Net.roll=null; c.rollU=-1; c.vel.set(0,0,0); }
    const p=sweepMine(site,c.pos.x,Net.localY,c.pos.z,c.vel.x,Net.localVy,c.vel.z,
      Net.ground,Net.onGround,dt,SH.STA.grav);
    c.pos.set(p.x,0,p.z); c.vel.set(p.vx,0,p.vz);
    Net.localY=p.y; Net.localVy=p.vy; Net.onGround=p.grounded;
    Net.ground=c.groundY=p.ground; c.airY=p.y-p.ground;
    if(p.impact<-2.5){c.pOffV.y-=1.3;SFX.step(c.pos)}
    if(p.impact<-10.5)G.shake=Math.max(G.shake,.5);
    ${send}`
}
function client(){
  return `
;(()=>{
  ${sweepMine.toString()}
  ${prediction()}
  const ordinary=predict, reconcileWorld=reconcile, base=SH.terrainH;
  const inMine=x=>x>SH.DUN.x+2300?workings.at(x):null;
  let owner=null, active=null;
  predict=function(dt){
    // A lift rider goes where the car goes, at the pit-head and below.
    const car=me()&&workings.ride();
    Net.inLift=!!car;
    if(car)return predictMine(dt,car);
    const c=me(),site=c&&inMine(c.pos.x);
    if(!site||Net.mountId||Net.deck||Net.climb)return ordinary(dt);
    predictMine(dt,site)
  };
  // GH is also the native foot IK query. Restrict it to the active
  // working and sample close to the height of the player's current floor.
  SH.terrainH=function(x,z){
    const site=inMine(x);
    if(!site)return base(x,z);
    // A newly uncovered boulder stands on the level's floor, including the
    // part of it that is still set in the wall.
    if(site.pinY!=null)return site.pinY;
    const c=me(),y=c&&Math.abs(c.pos.x-site.x)<40&&Number.isFinite(Net.ground)
      ?Net.ground-site.y:0;
    return site.y+site.motion.floor(x-site.x,y,z-site.z)
  };
  reconcile=function(row,ack){
    if(workings.ride())return;
    const c=me(),site=inMine(row[1]);
    if(!site&&!active)return reconcileWorld(row,ack);
    if(!c)return;
    const changed=owner!==c||site?.x!==active?.x||!Number.isFinite(Net.localY);
    active=site;owner=c;
    const h=Net.hist.find(item=>item.seq===ack);
    const dy=h&&Number.isFinite(h.mineY)?row[16]-h.mineY:0;
    const snap=changed||Net.snapNext||Math.hypot(row[1]-c.pos.x,row[2]-c.pos.z)>3.2;
    if(snap){
      cancelQuickStep();Net.hist=[];Net.snapNext=false;Net.roll=Net.climb=Net.dash=null;
      c.pos.set(row[1],0,row[2]);c.vel.set(row[4]||0,0,row[5]||0);
      c.rollU=c.climbU=-1;Net.localY=row[16];Net.localVy=0;
      Net.ground=c.groundY=c.gyS=row[19]??row[16];
      Net.onGround=Net.localY<=Net.ground+.02;c.airY=Math.max(0,Net.localY-Net.ground);
      c.aim.set(row[1]+Math.sin(row[3])*2,row[16]+1,row[2]+Math.cos(row[3])*2);
      if(c.state==='active')c.snap();
      G.camTarget.set(row[1],Net.ground,row[2]);
      return
    }
    reconcileWorld(row,ack);
    if(!site)return;
    if(Math.abs(dy)>.19||Math.abs(row[16]-Net.localY)>1.6||c.state!=='active'){
      Net.localY=row[16];Net.ground=c.groundY=row[19]??row[16];
      Net.onGround=Net.localY<=Net.ground+.02;
      if(Net.onGround)Net.localVy=0;
      c.airY=Math.max(0,Net.localY-Net.ground);
      for(const v of Net.hist)if(Number.isFinite(v.mineY))v.mineY+=dy
    }
  }
})();`
}
module.exports={patch,client};
