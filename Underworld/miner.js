'use strict';
// Reuse the playable Character, its terrain contacts and its render-time Studio
// skin. The mine owns position, aim and the impact clock. No network input is
// created, and no active-world character or inventory is loaded.
window.DeepMiner=(()=>{
  const races=Object.freeze(['dwarf','human','rat-king','frogfolk','elf','orc',
    'goblin','halfling','troglodyte','reptilian','vampire','undead']);
  const {sin,cos,min,max,hypot,atan2,PI}=Math;
  const smooth=(a,b,t)=>{
    const u=min(1,max(0,(t-a)/(b-a)));
    return u*u*(3-2*u)
  };
  function create(race='dwarf',x=0,y=0,z=6){
    if(!races.includes(race)||!SH.RACES[race])race='dwarf';
    const c=new Character({
      scene,team:'player',race,isPlayer:true,pos:new V3(x,0,z),yaw:PI,
      name:SH.RACES[race].name,voice:470,
      skin:SH.RACES[race].skins?.[0]??0xcc8c66,
      hair:race==='dwarf'?0x923a17:0x402217,hairStyle:1,beard:race==='dwarf',
      equip:{head:'cap_leather',chest:'jerkin',hands:'gloves',legs:'pants_leather',
        feet:'boots',back:'explorer_pack',main:'iron_pick',off:'torch'}
    });
    c.groundY=c.gyS=y;c.airY=0;c.armed=true;c.net=true;
    c.aim.set(x,y+1,z-3);
    const id=c.id;
    Net.myId=id;Net.name=c.name;G.player=c;
    Net.chars.set(id,{id,c,look:{kind:'player',id,race,equip:c.equip,team:'player'}});
    const light=new V3(),tmp=new V3();
    const shoulder=c.sc*(.85*c.body.leg+.485*c.body.torso);
    let strike=-1,pitch=0,fill=false,pace=0,contactY=0;
    // The HD grip solver calls this in its own shoulder basis. Roll the
    // pointed end into the arc. The palm and fingers solve against the same
    // shaft throughout the wind-up, contact and rebound, even on short arms.
    function pose(B){
      const {sz,D,span}=B,L=min(B.L,1.06*sz);
      const u=max(0,strike);
      const lift=smooth(0,.33,u);
      // Full reach exactly at the excavation event. Ease out only after
      // the pick has bounced away from the new rock face.
      const swing=smooth(.32,.55,u);
      const settle=1-smooth(.59,1,u);
      const charge=lift*(1-swing),drive=swing*settle;
      const idle=1-charge-drive;
      const bob=.012*sin(2.7*G.time)+.039*pace*cos(c.phase);
      const reach=max(D+.12*sz,.53*L);
      const side=(span+.062*sz)*idle+(span+.026*sz)*charge+.129*sz*drive;
      const forward=(D+.086*sz+.024*pace*sin(c.phase))*idle+
        (D+.071*sz)*charge+reach*drive;
      const up=L*((-.267+bob)*idle+(fill?.172:.32)*charge+
        (-.092+.305*sin(pitch))*drive);
      let target=.33+pitch;
      if(B.world&&drive>0){
        // Bring the forged point to the requested elevation. Project the
        // tool's arc into the tilted torso's Y/Z plane. Keep arm lengths
        // fixed when the requested point is above or below the arc.
        const palm=B.world(tmp.set(-side,up,forward));
        const normal=tmp.copy(UP).applyQuaternion(B.inv);
        const radius=c.sc*hypot(.219,.413)*max(.3,hypot(normal.y,normal.z));
        const dy=clamp((contactY-palm.y)/radius,-.972,.972);
        target=clamp(atan2(.219,.413)-atan2(normal.z,normal.y)+Math.asin(dy),-.97,1.61)
      }
      const recoil=.067*sin((u-.55)*32);
      const a=.96*idle+(fill?1.73:1.97)*charge+(target+recoil)*drive;
      return [-side,up,forward,.025*idle-.079*charge,sin(a),cos(a),-PI*.5]
    }
    c.minePose=pose;
    // Preserve native elbow IK. The left hand holds its flame outside the
    // pick's sweep, with a small countermotion on each downward stroke.
    const nativeHands=c.poseHands;
    const nativeFrame={sz:1,D:.127,span:.19,L:1};
    c.poseHands=function(dt,f,r,tu,fT,rT,speed){
      nativeHands.call(this,dt,f,r,tu,fT,rT,speed);
      const [side,up,reach,rx,ry,rz]=pose(nativeFrame);
      const fire=smooth(.29,.54,strike)*(1-smooth(.54,.94,strike));
      this.hL.copy(this.joints.shL).addScaledVector(rT,-.132-.081*fire)
        .addScaledVector(fT,.293-.062*fire)
        .addScaledVector(tu,.038+.017*sin(G.time*2)-.032*pace*cos(this.phase));
      this.hR.copy(this.joints.shR).addScaledVector(rT,-side-.19)
        .addScaledVector(fT,reach).addScaledVector(tu,up);
      this.bladeDir.copy(fT).multiplyScalar(rz).addScaledVector(tu,ry)
        .addScaledVector(rT,-rx).normalize();
      // A stable edge through the whole loop, including the frame the
      // direction reverses. +X on the HD pick is the pointed end.
      this._edge.R.ref.copy(rT)
    };
    function orient(){
      c.orient();
      if(c.offObj){
        // Keep the torch upright as the torso pitches forward.
        tmp.copy(c.offObj.position).addScaledVector(c._f,.119).addScaledVector(UP,1);
        orientTo(c.offObj,c.offObj.position,tmp,c._f);
        light.set(0,.537*c.offObj.scale.y,0).applyQuaternion(c.offObj.quaternion)
          .add(c.offObj.position)
      }else light.copy(c.drawJ.haL).addScaledVector(UP,.5)
    }
    c.snap();orient();
    function step(dt,s){
      if(c.gone)return;
      const {x,y,z,vx=0,vz=0,aimX=x,aimY=y+1,aimZ=z-2,grounded=true}=s;
      const dx=aimX-x,dz=aimZ-z,dist=hypot(dx,dz);
      const warp=hypot(c.pos.x-x,c.pos.z-z)>1.25||Math.abs(c.groundY+c.airY-y)>1.5;
      const next=s.hit>=0&&s.hit<=1?s.hit:-1;
      if(next>=0&&(strike<0||next<strike||next<.28)){
        // Aim relative to this character's shoulder height. Lock elevation
        // through contact so the stroke doesn't jump when a voxel disappears.
        pitch=clamp(atan2(aimY-y-shoulder,max(.56,dist)),-.98,.94);
        contactY=max(.012,aimY-y);
        fill=!!s.fill
      }
      strike=next;
      const k=c.combat;
      k.dir='up';
      if(strike<0){k.st='idle';k.t=0;k.dur=0}
      else if(strike<.33){k.st='windup';k.t=strike;k.dur=.33}
      else if(strike<.62){k.st='strike';k.t=strike-.33;k.dur=.29}
      else{k.st='recover';k.t=strike-.62;k.dur=.38}
      c.pos.set(x,0,z);c.vel.set(vx,0,vz);c.desired.copy(c.vel);
      c.aim.set(aimX,aimY,aimZ);
      if(dist>.034)c.faceYaw=atan2(dx,dz);
      const turn=(k.st==='strike'?4:11)*dt;
      c.yaw=warp||dt<=0?c.faceYaw:c.yaw+clamp(angWrap(c.faceYaw-c.yaw),-turn,turn);
      c.airY=grounded?0:clamp(y-c.groundY,.052,.62);
      c.groundY=y-c.airY;
      if(!grounded||warp)c.gyS=c.groundY;
      Net.ground=c.groundY;Net.localY=y;
      pace=min(1,hypot(vx,vz)/5);
      if(warp){
        c.lastVel.copy(c.vel);c.lean.setScalar(0);c.leanV.setScalar(0);
        c.pOff.setScalar(0);c.pOffV.setScalar(0);c.snap()
      }
      for(const n of JOINTS)c.prevJ[n].copy(c.joints[n]);
      const pull=smooth(0,.32,strike)*(1-smooth(.32,.55,strike));
      const drive=smooth(.29,.55,strike)*(1-smooth(.59,.97,strike));
      c.springs(dt);
      c.twist=.22*pull-.155*drive;
      c.atkLean=-.081*pull+(.15-.32*sin(pitch))*drive;
      c.crouchT=c.crouch=(.083+.81*max(0,-pitch))*drive;
      c.pose(dt);orient()
    }
    function dispose(){
      if(c.gone)return;
      Net.chars.delete(id);
      if(G.player===c){G.player=null;Net.myId=null}
      c.dispose()
    }
    return {c,light,step,dispose}
  }
  return Object.freeze({create,races})
})();
