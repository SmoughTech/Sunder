// Each render-frame transform is independent of the host's horizontal boat
// integrator. Riders, built furniture and the hull use one sample at one time.
const Buoyancy=(()=>{
  const T=THREE,{sin,cos,atan2,min,max,abs,exp,sqrt}=Math;
  const oldHeight=Sea.h,oldBoat=Sea.boat,oldLift=Sea.lift,pose=Beast.prototype.poseBoat;
  const oldRide=Sea.ride;
  const hulls={
    rowboat: {heave:17,pitch:13,roll:10,damp:.72,bank:.132,heel:0},
    sailboat:{heave:10,pitch:7.9,roll:5.4,damp:.58,bank:.092,heel:.084},
    galleon: {heave:7.8,pitch:5.8,roll:3.6,damp:.64,bank:.067,heel:.049}
  };
  let active=false,states=new WeakMap();
  const tilted=new WeakSet();
  const furniture=new T.Quaternion(),up=new T.Vector3(0,1,0);
  function reset(){states=new WeakMap()}
  function enable(on){
    if(on===active)return;
    active=on;reset();
    if(!on){
      for(const s of Structs.shipFurn)if(s.real&&s.obj&&tilted.delete(s.obj))s.obj.rotation.set(0,s.rot,0);
    }
  }
  // Fixed-size substeps keep the hull's mass response independent of framerate.
  function spring(s,k,v,goal,f,d,dt) {
    if(dt<=0){s[k]=goal;s[v]=0;return}
    const count=Math.ceil(dt*105),h=dt/count;
    for(let i=0;i<count;i++){
      s[v]+=((goal-s[k])*f*f-2*d*f*s[v])*h;
      s[k]+=s[v]*h;
    }
  }
  function sample(b){
    const B=SH.BOATS[b.sp],profile=hulls[b.sp],now=G.time;
    if(!B||!profile)return null;
    let s=states.get(b);
    if(s?.time===now)return s;
    const x=b.pos.x,z=b.pos.z,yaw=B.deck?b.yaw:b.rYaw,fx=sin(yaw),fz=cos(yaw),t=Sea.t();
    if(!s||now<s.time||now-s.time>.25||(s.x-x)**2+(s.z-z)**2>36){
      s={time:now,x,z,yaw,y:0,pitch:0,roll:0,vy:0,vp:0,vr:0,turn:0,wheel:0,stroke:b.oarPh||0,
         q:new T.Quaternion(),tilt:new T.Quaternion(),angles:new T.Euler(0,0,0,'YXZ')};
      states.set(b,s);
    }
    const dt=now-s.time;
    const speed=(b.vel.x*fx+b.vel.z*fz),drive=clamp(speed/B.run,0,1);
    if(dt>0){
      const a=clamp(atan2(sin(yaw-s.yaw),cos(yaw-s.yaw))/(dt*B.turn),-1,1);
      s.turn+=(a-s.turn)*(1-exp(-6.5*dt));
      s.wheel+=(s.turn*1.88-s.wheel)*(1-exp(-11*dt));
      s.stroke+=min(1,abs(speed)/1.5)*dt*(1.23+.68*drive);
    }
    // Fit a plane through the waterline at five transverse sections.
    // Weight by immersed beam. The narrow bow cannot drive the whole hull.
    let mass=0,my=0,mz=0,mzz=0,mzy=0,mxy=0,mxx=0;
    for(let i=-2;i<=2;i++){
      const l=B.len*.214*i;
      const w=B.deck?SH.hullHalfOf(b.sp,l)*.825:B.beam*(.45-.035*i*i);
      const cx=x+fx*l,cz=z+fz*l;
      const port=OceanSurface.height(cx-w*fz,cz+w*fx,t,b);
      const star=OceanSurface.height(cx+w*fz,cz-w*fx,t,b);
      const mid=OceanSurface.height(cx,cz,t,b);
      const weight=w*(abs(i)===2?.8:1);
      const height=.29*(port+star)+.42*mid;
      my+=weight*height;mass+=weight;mz+=weight*l;
      mzz+=weight*l*l;mzy+=weight*l*height;
      mxy+=weight*w*(star-port);mxx+=2*weight*w*w;
      if(i===2)s.bow=mid;
    }
    const slope=(mass*mzy-mz*my)/max(.00001,mass*mzz-mz*mz);
    const heave=(my-slope*mz)/mass;
    const wind=Weather.wind,cross=wind?clamp((wind.x*fz-wind.z*fx)*wind.k,-1.35,1.35):0;
    const sail=clamp((b.sailLv||0)*.5,0,1);
    const heel=-cross*sail*profile.heel*(.43+.57*drive);
    const bank=-s.turn*profile.bank*drive;
    const pitch=-Math.atan(slope)-drive*drive*(B.deck?.009:.023);
    const roll=Math.atan(mxy/max(.00001,mxx))+bank+heel;
    spring(s,'y','vy',heave,profile.heave,.82,dt);
    spring(s,'pitch','vp',clamp(pitch,-.228,.228),profile.pitch,.73,dt);
    spring(s,'roll','vr',clamp(roll,-.302,.302),profile.roll,profile.damp,dt);
    s.x=x;s.z=z;s.yaw=yaw;s.time=now;
    s.q.setFromEuler(s.angles.set(s.pitch,yaw,s.roll,'YXZ'));
    s.tilt.copy(s.q).multiply(furniture.setFromAxisAngle(up,-yaw));
    return s;
  }
  Sea.h=function(x,z){return active&&this.on?OceanSurface.height(x,z,this.t()):oldHeight.call(this,x,z)};
  Sea.boat=function(b){return active&&this.on?sample(b):oldBoat.call(this,b)};
  Sea.lift=function(b,x,z){
    if(!active||!this.on)return oldLift.call(this,b,x,z);
    const s=sample(b);
    return s?s.y-z*sin(s.pitch)+x*sin(s.roll)*cos(s.pitch):0;
  };
  Beast.prototype.poseBoat=function(speed){
    const base=this.root.position.y;
    pose.call(this,speed);
    if(!active||!this.scene||this.scene!==scene)return;
    if(!Sea.on||this.state==='dead'){
      for(const f of Structs.shipFurn)if(f.real&&f.obj&&Net.chars.get(f.ship)?.c===this&&tilted.delete(f.obj))
        f.obj.rotation.set(0,f.rot,0);
    }
    if(this.state==='dead')return;
    if(Sea.on){
      const s=sample(this),P=this.boatParts;
      this.root.position.y=base+s.y;
      this.root.quaternion.copy(s.q);
      this.wheelA=s.wheel;
      if(P?.wheel)P.wheel.rotation.z=s.wheel;
      if(P?.oars){
        this.oarPh=s.stroke;
        const u=s.stroke*3.2;
        P.oars.forEach((o,i)=>{
          // Submerge the blades on the pull, feather on the recovery.
          o.rotation.y=(i?1:-1)*sin(u)*(speed>.15?.6:.08);
          o.rotation.z=(i?-1:1)*(.218+(speed>.15?cos(u)*.118:0));
        });
      }
      this.syncJ();
      for(const f of Structs.shipFurn){
        if(!f.real||!f.obj||Net.chars.get(f.ship)?.c!==this)continue;
        const h=f.ly??SH.boatDeckY(this.sp,f.lvl);
        f.obj.position.set(f.lx,h,f.lz).applyQuaternion(s.q).add(this.root.position);
        f.obj.quaternion.copy(s.q).multiply(furniture.setFromAxisAngle(up,f.lrot||0));
        tilted.add(f.obj);
      }
    }
    Sailmaker.update(this);Shipwright.update(this);
  };
  Sea.ride=function(){
    oldRide.call(this);
    if(active&&this.on)DeckCrew.carry();
  };
  return {sample,enable,reset};
})();
