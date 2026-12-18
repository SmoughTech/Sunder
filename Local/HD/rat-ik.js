'use strict';
// Retarget the game's live foot plants, springs and knee directions. The
// gameplay skeleton stays authoritative and is never edited by this rig.
window.PlayRatIK=(()=>{
 const V=THREE.Vector3,Q=THREE.Quaternion;
 const {sin,cos,min,max,atan2,hypot,exp,abs,PI,sqrt}=Math;
 const up=new V(0,1,0),knee=new V(),end=new V(),pole=new V(),line=new V(),q=new Q(),pivot=new V(),shift=new V();
 const states=new WeakMap();
 const wrap=a=>atan2(sin(a),cos(a)),clamp=(a,b,c)=>min(c,max(b,a));
 const ease=u=>u*u*(3-2*u),blend=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,v)=>ease(clamp((v-a)/(b-a),0,1));
 const damp=(a,b,k,dt)=>blend(a,b,1-exp(-k*dt));
 // There are two complete strides in a court animation cycle. Lengthen
 // them with speed, keeping the loaded part within the short legs' reach.
 const stride=speed=>1.25+1.45*smooth(1.6,3,speed)+1.5*smooth(3.25,5.8,speed);
 const upper=['torso','head','uArmL','uArmR','fArmL','fArmR'];
 function foot(ft){
   return {side:ft.side<0?'L':'R',sign:-ft.side,p:new V(),hip:new V(),t:1,ft}
 }
 function bone(o,a,b,len){
   line.subVectors(b,a);
   o.position.copy(a);o.scale.y=line.length()/len;
   o.quaternion.setFromUnitVectors(up,line.normalize())
 }
 // Character.stepFeet supplies an absolute contact and an independent swing
 // timer for each paw. Widen the contact along the axis it had at touchdown,
 // never along the current view direction. This also survives a gear rebuild.
 function contact(f,s,g,dt){
   const {ft,sign,p}=f,x=s.pos.x,z=s.pos.z,t=ft.t,u=ease(t);
   const a=s.yaw,c=cos(a),d=sin(a);
   if(f.heading==null){
     const start=t<1?ft.from:ft.cur,dx=start.x-x,dz=start.z-z;
     f.heading=hypot(dx,dz)<.16&&hypot(dx,dz)>.065?atan2(-sign*dz,sign*dx):a;
     f.from=f.to=f.heading
   }
   if(t<f.t||t<1&&(ft.to.x!==f.tx||ft.to.z!==f.tz)){
     f.lastStep=G.time;
     f.from=f.heading;
     const goal=g.speed<.06?atan2(-sign*(ft.to.z-z),sign*(ft.to.x-x)):a;
     f.to=f.from+wrap(goal-f.from);
     f.tx=ft.to.x;f.tz=ft.to.z
   }
   f.heading=blend(f.from,f.to,u);f.t=t;
   const delta=wrap(f.heading-a),arc=sin(t*PI),turn=abs(f.to-f.from);
   const w=.134+.034*arc*smooth(.65,2.4,turn);
   let dx=ft.cur.x-x,dz=ft.cur.z-z;
   // Limit the predictor's forward lead as a sprint comes to a stop.
   // Keep the lateral 11 cm home offset and all in-place contacts intact.
   const hx=.11*sign*cos(f.heading),hz=-.11*sign*sin(f.heading);
   const k=.321/max(.321,hypot(dx-hx,dz-hz));
   dx=hx+(dx-hx)*k;dz=hz+(dz-hz)*k;
   // Add clearance for a crossover, including a reversal mid-step.
   p.x=c*dx-d*dz+sign*w*cos(delta)+.012*sin(delta);
   p.z=d*dx+c*dz-sign*w*sin(delta)+.012*cos(delta);
   p.y=.067+ft.lift*1.21+.056*arc*smooth(.66,2.3,turn);
   f.yaw=delta+.19*sign;
   f.flex=arc*(.13*cos(t*PI)-.03);
   // At speed the native predictor's long lead exceeds this rig's reach.
   // Use the travel clock, just as the original HD bipeds do, and project
   // the stride onto the actual displacement (including backpedals).
   const b=g.travel;
   if(b>.0001){
     const r=g.run,length=stride(g.speed)*.5,plant=min(.627,.452/length);
     const v=(g.phase*2+(sign>0?0:.5))%1;
     const air=max(0,(v-plant)/(1-plant)),lift=sin(PI*air)**2;
     const reach=length*(plant*.5-v+ease(air));
     const fore=g.dz*c+g.dx*d,side=g.dx*c-g.dz*d;
     const flex=lift*(.21+.15*r)*cos(PI*air)*fore;
     p.x=blend(p.x,sign*max(.105,.239+.022*lift+sign*reach*side),b);
     p.z=blend(p.z,.01+reach*fore,b);
     p.y=blend(p.y,.067+lift*(.098+.048*r),b);
     f.flex=blend(f.flex,flex,b);
     f.yaw=wrap(f.yaw+wrap(sign*.15+side*.28-f.yaw)*b)
   }
   if(sign<0&&s.kickT>=0){
     const k=sin(PI*clamp(s.kickT/.42,0,1));
     p.lerp(line.set(-.17,.455,.519),k);f.flex-=.43*k
   }
   f.load=clamp((p.y-.067)*10,0,1);
   // Hold position *and* heading even as the predictor blends between
   // the short corrective step and the longer travelling stride.
   f.down=p.y<.0681;
   if(f.pin){
     const dx=f.pin.x-x,dz=f.pin.z-z;
     f.resX=dx-c*p.x-d*p.z;f.resZ=dz+d*p.x-c*p.z;
     f.resA=wrap(f.pin.a-a-f.yaw);
     f.release=0;
     if(!f.down)f.pin=null
   }
   if(f.release<1){
     if(!f.pin)f.release=min(1,f.release+dt*blend(6.3,12.6,g.travel));
     const weight=1-ease(f.release);
     p.x+=(c*f.resX-d*f.resZ)*weight;
     p.z+=(d*f.resX+c*f.resZ)*weight;
     f.yaw+=f.resA*weight
   }
 }
 // A quick reversal can put a human ankle target inside a broad hind paw.
 // Deflect the most recent step, never the planted supporting leg. Work in
 // the contact plane so facing changes do not drag a resting foot.
 function clearance(L,R,g){
   const x=L.p.x-R.p.x,z=L.p.z-R.p.z,d=hypot(x,z),a=g.yaw;
   const limit=.237-.04*max(L.load,R.load);
   if(d<limit&&!(L.pin&&R.pin)){
     const paw=L.pin?R:R.pin?L:(L.lastStep||0)>(R.lastStep||0)?L:R;
     if(!g.avoid)g.avoid={angle:atan2(-z,x)+a,turn:abs(wrap(L.to-R.to))>1||abs(g.lag)>.67};
     if(g.avoid.turn&&d>.001){
       // On repeated fast spins a paw can pass over its neighbour. Trade
       // lateral clearance for lift only while that paw is in the air.
       const span=max(.118*smooth(.01,.6,paw.load),d);
       const push=paw.sign*(limit-d)/span;
       paw.p.x+=x*push;paw.p.z+=z*push;paw.p.y+=(span-d)*1.42
     }else{
       // During a side step stay on the approach side of the planted paw.
       const nx=cos(g.avoid.angle-a),nz=-sin(g.avoid.angle-a);
       const along=x*nx+z*nz;
       const push=paw.sign*(sqrt(max(0,limit*limit-d*d+along*along))-along);
       paw.p.x+=nx*push;paw.p.z+=nz*push
     }
   }else g.avoid=null;
   for(const f of g.feet){
     const p=f.p;
     if(f.down&&!f.pin)f.pin={x:g.x+p.x*cos(a)+p.z*sin(a),z:g.z-p.x*sin(a)+p.z*cos(a),a:a+f.yaw}
   }
 }
 // Keep the base attached to the moving pelvis. Bend each successive ring
 // a little further behind the turn, preserving the length of the tail.
 function tail(attr,lag,shift){
   if(!attr||attr.count!==891)return;
   let ox=0,oz=0,px=0,pz=0;
   const angle=clamp(lag,-1.1,1.1);
   for(let j=0;j<99;j++){
     const t=j/98,h=j*9,rot=angle*(.32+.68*t),c=cos(rot),d=sin(rot);
     let x=0,z=0;
     for(let i=h;i<h+9;i++){x+=attr.getX(i);z+=attr.getZ(i)}
     x/=9;z/=9;
     if(!j){px=x+shift.x;pz=z+shift.z}
     else{px+=c*(x-ox)+d*(z-oz);pz+=c*(z-oz)-d*(x-ox)}
     for(let i=h;i<h+9;i++){
       const a=attr.getX(i)-x,b=attr.getZ(i)-z;
       attr.setXYZ(i,px+c*a+d*b,max(.004,attr.getY(i)+shift.y*(1-t)**3),pz+c*b-d*a)
     }
     ox=x;oz=z
   }
   attr.needsUpdate=true
 }
 function pose(m,s,dt,grounded,id,phase){
   if(!grounded||!s.feet?.length){states.delete(s);m.pack.rotation.y=0;return}
   const a=s.yaw,x=s.pos.x,z=s.pos.z,cs=cos(a),sn=sin(a),S=m.c.segs;
   const speed=hypot(s.vel.x,s.vel.z);
   let g=states.get(s);
   if(!g||g.feet[0].ft!==s.feet[0]||hypot(x-g.x,z-g.z)>1.42||G.time-g.time>.34||G.time<g.time){
     g={x,z,feet:s.feet.map(foot),yaw:a,travel:0,run:0,phase:0,hips:0,lag:0,court:a,
       dx:sn,dz:cs,still:0,sway:0,drop:0};
     states.set(s,g)
   }
   const turn=wrap(a-g.yaw),distance=hypot(x-g.x,z-g.z);
   g.still=distance<.0004?g.still+dt:0;
   g.speed=speed;g.x=x;g.z=z;g.yaw=a;g.time=G.time;
   g.travel=damp(g.travel,smooth(1.57,2.49,speed)*(1-smooth(.045,.14,g.still)),25,dt);
   if(g.travel<.005)g.travel=0;
   if(g.travel>.995)g.travel=1;
   g.run=damp(g.run,smooth(3.3,5.6,speed),14,dt);
   if(speed>.08){
     g.dx=s.vel.x/speed;g.dz=s.vel.z/speed
   }
   if(id==='walk'||id==='run')g.phase=phase;
   g.floor=typeof GH==='function'?GH(x,z):0;
   g.terrain=typeof GH==='function'&&!s.preview&&abs(g.floor-s.groundY)<.085;
   g.lag=clamp((g.lag-turn)*exp(-5*dt),-1.25,1.25);
   // A stationary entourage keeps its own bearings when the player looks
   // around. When travelling, let the court follow the direction of travel.
   if(g.travel>.06)g.court+=wrap(atan2(g.dx,g.dz)-g.court)*(1-exp(-5*dt*g.travel));
   m.pack.rotation.y=wrap(g.court-a);
   for(const f of g.feet)contact(f,s,g,dt);
   const [L,R]=g.feet;
   clearance(L,R,g);
   if(g.terrain)for(const {p} of g.feet){
     const height=GH(x+p.x*cs+p.z*sn,z-p.x*sn+p.z*cs);
     p.y+=clamp(height-g.floor,-.21,.21)
   }
   const left=L.load,right=R.load;
   g.hips=clamp(g.hips-turn,-1.62,1.62);
   const bias=2*g.hips+wrap(L.heading-a-g.hips)+wrap(R.heading-a-g.hips);
   const dest=clamp(bias*.45,-1.24,1.24)*(1-g.travel);
   g.hips=damp(g.hips,dest,14,dt);
   g.sway=damp(g.sway,(right-left)*.046*(1-g.travel),22,dt);
   const hips=g.hips,torso=S.torso,csH=cos(hips),snH=sin(hips);
   const crouch=clamp(s.crouch||0,0,1);
   pivot.copy(torso.position);
   const bump=s.pOff;
   shift.set(csH*g.sway,-.166*crouch-.024*max(left,right)*(1-g.travel),-snH*g.sway);
   if(bump){
     shift.x+=.64*(cs*bump.x-sn*bump.z);shift.z+=.64*(sn*bump.x+cs*bump.z);
     shift.y+=bump.y*.66
   }
   // Drop the pelvis toward the support foot before clamping an unreachable
   // target. A hard turn can briefly leave a paw behind the opposite hip.
   let drop=0;
   for(const f of g.feet){
     const hip=f.hip,p=f.p;
     hip.set(.209*f.sign*csH,-.06,.008-.209*f.sign*snH).add(pivot).add(shift);
     const span=hypot(hip.x-p.x,hip.z-p.z);
     if(span>.369){
       const k=min(.102,span-.369)/span;
       hip.x+=k*(p.x-hip.x);hip.z+=k*(p.z-hip.z)
     }
     const d2=(hip.x-p.x)**2+(hip.z-p.z)**2;
     drop=max(drop,hip.y-p.y-sqrt(max(.04,.545**2-d2)))
   }
   g.drop=max(min(.092,drop),damp(g.drop,0,16,dt));shift.y-=g.drop;
   const lean=s.lean;
   const bank=lean?clamp(lean.x*cs-lean.z*sn,-.34,.34):0;
   const pitch=lean?clamp(lean.x*sn+lean.z*cs,-.28,.29):0;
   const twist=clamp(hips*.21,-.27,.27)*(s.armed===false?1:.33);
   q.setFromEuler(new THREE.Euler(.25*crouch+pitch*.38,twist,-bank*.51-g.sway*.74,'YXZ'));
   for(const k of upper){
     const o=S[k];
     o.position.sub(pivot).applyQuaternion(q).add(pivot).add(shift);
     o.quaternion.premultiply(q)
   }
   S.head.rotateY(-twist*.8);
   for(const f of g.feet){
     const {side,sign,hip,p}=f;
     hip.y-=g.drop;
     // Keep the knee pointed slightly outwards, sharing the bend between
     // the heading of the hips and the planted toes.
     const angle=hips+clamp(wrap(f.yaw-hips),-1.3,1.3)*.33+sign*.25;
     pole.set(sin(angle),.05,cos(angle));
     ik2(hip,p,.291,.268,pole,knee,end);
     bone(S['thigh'+side],hip,knee,.291);
     bone(S['shin'+side],knee,end,.27);
     const paw=S['foot'+side];
     paw.position.copy(end);
     paw.rotation.set(f.flex,f.yaw,0,'YXZ')
   }
   tail(m.tailAttr,g.lag,shift)
 }
 return {pose,stride}
})();

