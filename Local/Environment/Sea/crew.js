// Preserve contact in a moving reference frame. Horizontal prediction and the
// host still use the existing deck coordinates. The tilt is applied only to
// renderables, after all of the original IK, equipment and combat work.
const DeckCrew=(()=>{
  const T=THREE,V=T.Vector3,Q=T.Quaternion,{sin,cos,abs,min,max}=Math;
  const oldPose=Character.prototype.pose,oldSeat=Character.prototype.ridePose,oldRest=Character.prototype.sleepPose;
  const passengers=new Map(),saved=[],pool=[];
  let enabled=false;
  const up=new V(0,1,0),balance=new V();
  function create(c,b){
    return {boat:b,now:-1,s:0,co:1,base:new V(),target:new V(),tilt:new Q(),
            local:Object.assign(Object.create(c),{pos:new V(),vel:new V(),lean:new V(),pOff:new V(),
              feet:c.feet.map(f=>({side:f.side,cur:new V(),from:new V(),to:new V()}))})};
  }
  function carry(){
    const time=G.time;
    for(const e of Net.chars.values()){
      const c=e.c;
      if(!c?.feet||c.gone||e.asleep||c.rag||c.state==='dead'||c.swimming)continue;
      const d=e.id===Net.myId?Net.deck:e.dkS||e.dk;
      const helm=!!c.mountC?.D?.boat;
      const b=helm?c.mountC:d&&Net.chars.get(d.id)?.c;
      if(!b||!SH.BOATS[b.sp]||b.gone||b.state==='dead')continue;
      let a=passengers.get(c);
      if(!a||a.boat!==b||a.helm!==helm){
        passengers.set(c,a=create(c,b));a.helm=helm;
      }
      const w=Buoyancy.sample(b),s=sin(w.yaw),co=cos(w.yaw);
      // Move both endpoints of a swing. Otherwise, an idle sailor steps at
      // the ship's sailing speed and the foot behind slides off the stern.
      if(!helm&&time!==a.now&&time>a.now&&time-a.now<=.25&&
          (a.bx-b.pos.x)**2+(a.bz-b.pos.z)**2<36){
        const ds=s*a.co-co*a.s,dc=co*a.co+s*a.s;
        for(const f of c.feet)for(const v of [f.cur,f.from,f.to]){
          const x=v.x-a.bx,z=v.z-a.bz;
          v.x=b.pos.x+dc*x+ds*z;v.z=b.pos.z-ds*x+dc*z;
        }
      }
      a.now=time;a.bx=b.pos.x;a.bz=b.pos.z;a.s=s;a.co=co;
      const deck=SH.SHIPS[b.sp],seat=SH.BOATS[b.sp].seats[c.seat||0]||[0,0];
      a.lx=helm?seat[0]:d.lx;a.lz=helm?seat[1]:d.lz;
      a.ly=helm?(deck?deck.deck[0]:-.18):c.groundY-SH.WL;
      a.target.set(a.lx,a.ly,a.lz).applyQuaternion(w.q);
      a.target.x+=a.bx;a.target.z+=a.bz;a.target.y+=SH.WL+w.y;
      a.tilt.copy(w.tilt);
      if(!helm){
        c.waveY=a.target.y-c.groundY;
        a.base.set(c.pos.x,a.target.y,c.pos.z);
      }else{
        // In helm poses the skeleton's own anchor is the tilted saddle.
        a.base.copy(a.target);
      }
    }
    for(const [c,a] of passengers)if(a.now!==time)passengers.delete(c);
  }
  function frame(c){
    if(!enabled||!Sea.on||!c)return;
    const a=passengers.get(c);
    return a?.now===G.time?a:undefined;
  }
  Character.prototype.pose=function(dt){
    const a=frame(this);
    if(!a||this.preview)return oldPose.call(this,dt);
    if(a.helm){
      if(this.armed!==false||this.seat||this.horse)return oldPose.call(this,dt);
      // Cursor steering can command a full reversal while the ship is still
      // facing ahead. Only align the braced pose, never the player's aim.
      const aim=this.yaw;
      this.yaw=Math.atan2(a.s,a.co);
      try{return oldPose.call(this,dt)}
      finally{this.yaw=aim}
    }
    // The ordinary low-pass on ground height lags behind fast swells. Exact
    // vertical registration keeps both feet planted over the crest and trough.
    this.gyS=a.base.y;
    balance.copy(up).applyQuaternion(a.tilt);
    const x=this.lean.x,z=this.lean.z;
    this.lean.x-=balance.x*.63;this.lean.z-=balance.z*.63;
    try{return oldPose.call(this,dt)}
    finally{this.lean.x=x;this.lean.z=z}
  };
  Character.prototype.sleepPose=function(f,r){
    const o=oldRest.call(this,f,r),a=frame(this);
    if(a&&!a.helm)for(const p of [o.pel,o.haL,o.haR,o.ftL,o.ftR])p.y+=a.base.y;
    return o;
  };
  const forward=new V(),across=new V(),grip=new V();
  Character.prototype.ridePose=function(){
    const o=oldSeat.call(this),a=frame(this);
    if(!a?.helm)return o;
    const b=a.boat,deck=SH.SHIPS[b.sp];
    forward.set(a.s,0,a.co);across.set(a.co,0,-a.s);
    o.knee.copy(forward);o.kR.copy(across).negate();
    if(deck){
      // Brace with staggered feet. The sailor's hands follow the rim through
      // a limited arc, then take a fresh grip before their arms can cross.
      const turn=.40*sin(b.wheelA||0);
      o.pel.copy(a.base).addScaledVector(up,.834).addScaledVector(forward,.148);
      o.tu.copy(up).addScaledVector(forward,.446).normalize();
      for(const sign of [-1,1]){
        const foot=sign>0?o.ftL:o.ftR,hand=sign>0?o.haL:o.haR;
        foot.copy(a.base).addScaledVector(across,sign*.155).addScaledVector(forward,.072*sign).y+=.075;
        const angle=.44+sign*turn;
        hand.copy(a.base).addScaledVector(forward,deck.wheel[1]-deck.helm[1]-.035)
            .addScaledVector(across,sign*.423*cos(angle)).y+=1.05+.423*sin(angle);
      }
    }else{
      o.pel.copy(a.base).addScaledVector(up,.48);
      const rowing=!this.seat&&b.boatParts?.oars;
      o.knee.y=.6;
      o.tu.copy(up).addScaledVector(forward,rowing?.18-.22*sin((b.oarPh||0)*3.2):.05).normalize();
      for(const sign of [-1,1]){
        const foot=sign>0?o.ftL:o.ftR,hand=sign>0?o.haL:o.haR;
        foot.copy(o.pel).addScaledVector(forward,.5).addScaledVector(across,sign*.16).y-=.40;
        if(!rowing){hand.copy(o.pel).addScaledVector(forward,.3).addScaledVector(across,sign*.12).y+=.15;continue}
        const oar=rowing[sign>0?1:0];
        grip.set(-sign*.33,0,0).applyQuaternion(oar.quaternion).add(oar.position);
        hand.copy(a.base).addScaledVector(forward,grip.z-a.lz).addScaledVector(across,grip.x-a.lx).y+=grip.y-a.ly;
      }
    }
    return o;
  };
  // Local proxy for secondary IK solvers. It never replaces the actor that
  // control, networking, audio and equipment systems hold.
  function relative(c){
    const a=frame(c);if(!a||a.helm)return c;
    const {s,co,local:f}=a;
    f.pos.set(a.lx,0,a.lz);f.yaw=c.yaw-a.boat.yaw;
    for(const name of ['vel','lean','pOff']){
      const v=c[name];f[name].set(v.x*co-v.z*s,v.y,v.x*s+v.z*co);
    }
    for(let i=0;i<2;i++){
      const dst=f.feet[i],src=c.feet[i];
      dst.t=src.t;dst.lift=src.lift;
      for(const k of ['from','cur','to']){
        const x=src[k].x-a.bx,z=src[k].z-a.bz;
        dst[k].set(x*co-z*s,0,x*s+z*co);
      }
    }
    f.preview=true;
    return f;
  }
  function place(o,a){
    o.position.sub(a.base).applyQuaternion(a.tilt).add(a.target);
    o.quaternion.premultiply(a.tilt);
  }
  function fit(o,c,custom){
    const a=frame(c);if(!a)return;
    if(custom&&a.helm){
      o.position.set(a.base.x,a.base.y,a.base.z);
      o.quaternion.setFromAxisAngle(up,Math.atan2(a.s,a.co));
    }
    place(o,a);
  }
  function move(o,a){
    if(!o?.visible||o.parent!==scene)return;
    const k=saved.length;
    const state=pool[k]??(pool[k]={pos:new V(),q:new Q()});
    state.obj=o;state.pos.copy(o.position);state.q.copy(o.quaternion);saved.push(state);
    place(o,a);
  }
  function begin(){
    if(!enabled||!Sea.on)return;
    for(const [c,a] of passengers){
      if(!frame(c)||c.gone)continue;
      for(const part of Object.values(c.segs))move(part,a);
      move(c.weaponObj,a);move(c.offObj,a);move(c.horse?.root,a);move(c.blob,a);
      move(c.carryObj,a);move(c.cape?.mesh,a);
    }
  }
  function end(){
    while(saved.length){
      const v=saved.pop();v.obj.position.copy(v.pos);v.obj.quaternion.copy(v.q);v.obj=null;
    }
  }
  function reset(){passengers.clear()}
  function enable(on){enabled=on;if(!on)reset()}
  return {frame,relative,carry,fit,begin,end,enable,reset};
})();
