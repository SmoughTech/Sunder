'use strict';
// Travel poses for the local HD copy. The client owns every simulation joint,
// footstep, spring, hit volume and camera transform. None are written here.
window.PlayStride=(()=>{
 const V=THREE.Vector3,Q=THREE.Quaternion;
 const {sin,cos,abs,min,max,sqrt,hypot,PI}=Math,tau=2*PI;
 const temp=new V(),Y=new V(0,1,0),Z=new V(0,0,1),down=new V(0,-1,0);
 const downQ=new Q().setFromAxisAngle(Z,PI);
 const turn=new Q(),dir=new V(),pole=new V(),target=new V(),knee=new V(),ankle=new V();
 const states=new WeakMap(),footOwners=new WeakMap(),sides=['L','R'];
 // Only replace the audio cues that came from an active HD foot. Other
 // characters and landing sounds go to the unmodified sound handler.
 function syncSteps(enabled){
   const original=SFX.step;
   SFX.step=function(p){
     const s=footOwners.get(p),g=s&&states.get(s);
     if(g?.sound&&s.armed===false&&enabled(s,g.time))return;
     return original.call(this,p)
   }
 }
 function smooth(a,b,x){const f=min(1,max(0,(x-a)/(b-a)));return f*f*(3-2*f)}
 const follow=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
 // A single distance clock drives opposing limbs. Faster steps in the native
 // predictor overlap each other, so individual foot offsets are poor arm targets.
 function sample(s,c,dt){
   if(s.armed!==false||s.state!=='active'||s.combat.st!=='idle'||s.drawing||s.castT>0||
      s.airY>.03||s.mountC||s.preview||s.kickT>=0||s.cower||s.heldT>G.time||s.panicArms>0){
     states.delete(s);return null
   }
   const speed=hypot(c.vel.x,c.vel.z);
   const pos=globalThis.PlayEnvironment?.crew?.relative(s)?.pos||s.pos;
   const size=c.segs.thighL?.scale.y||1;
   let g=states.get(s);
   if(!g||G.time-g.time>.24||G.time<g.time){
     g={time:G.time,x:pos.x,z:pos.z,phase:0,run:smooth(3.15,5.7,speed),still:0,power:0,legs:0,dx:0,dz:1,
        swing:0,lag:0,tilt:0,fingers:[0,0,0,0,0,0,100]};
     states.set(s,g);
     for(const ft of s.feet)footOwners.set(ft.cur,s)
   }
   const distance=hypot(pos.x-g.x,pos.z-g.z);
   g.time=G.time;g.x=pos.x;g.z=pos.z;
   // If collision stops displacement, let a suspended foot settle even
   // while input is held. Allow for discrete remote position updates.
   g.still=distance<.001?g.still+dt:0;
   const pace=speed*(1-smooth(.072,.17,g.still));
   const moving=smooth(.12,2.4,pace),run=smooth(3.15,5.7,pace);
   g.run=follow(g.run,run,12,dt);
   g.power=follow(g.power,moving,14,dt);
   // Keep the original short corrective steps at a standstill and in a crouch.
   g.legs=follow(g.legs,s.horse?0:smooth(.4,2.1,pace)*(1-smooth(.04,.6,s.crouch)),18,dt);
   if(speed>.14){
     const k=g.power<.22?1:1-Math.exp(-21*dt);
     g.dx+=(c.vel.x/speed-g.dx)*k;g.dz+=(c.vel.z/speed-g.dz)*k
   }
   const stride=(2.06+1.24*g.run)*max(.71,Math.pow(size,.67));
   const advance=speed>.05?min(distance,1.2*speed*dt)/stride:0;
   g.phase=(g.phase+advance)%1;
   g.half=.17-.058*g.run;
   g.sound=g.legs>.6&&pace>1.5;
   g.advance=advance;
   // At mid-stance the planted foot passes under the hip. Its opposite hand
   // swings backwards through neutral, with the wrist trailing the shoulder.
   const a=g.phase*tau;
   const power=g.power*(1-.49*s.crouch)*(s.horse?.33:1);
   const drive=(g.dz+.31*abs(g.dx))*power;
   g.swing=follow(g.swing,-sin(a+.19)*drive,34,dt);
   g.lag=follow(g.lag,g.swing,23,dt);
   g.tilt=follow(g.tilt,Math.asin(max(-.8,min(.8,c._tu.z))),14,dt);
   g.stride=stride;
   return g
 }
 // IK targets in actor space. During stance the foot travels backward by
 // exactly the distance the body covers. During recovery it rolls up from
 // the toe, clears the terrain, then drops the heel before loading the leg.
 function legs(g,s,c,lift){
   const S=c.segs,blend=g.legs,run=g.run;
   const half=g.half;
   const ground=GH(s.pos.x,s.pos.z),raised=s.groundY-ground>.08;
   const sc=s.sc,f=s._f;
   for(const side of sides){
     const left=side==='L',sign=left?1:-1,upper=S['thigh'+side],lower=S['shin'+side],foot=S['foot'+side];
     const h=upper.position,scale=upper.scale.y,leg=.41*scale;
     const p=(g.phase+(left?0:.5))%1;
     const z=g.stride*(smooth(half,1-half,p)-p);
     const recovery=smooth(.64*half,.315,p)*(1-smooth(.305,1-half,p));
     const reach=smooth(.51,.72,p)*(1-smooth(.75,.93,p));
     const roll=smooth(.4*half,.29,p)*(1-smooth(.32,.61,p));
     const x0=sign*.11*sc*s.body.wide;
     // Keep the trailing foot on its side during a strafe.
     const x=sign*max(.042*sc,sign*(x0+z*g.dx*.72));
     const forward=z*g.dz;
     const floor=raised?0:max(-.45,min(.45,GH(s.pos.x+x*f.z+forward*f.x,s.pos.z-x*f.x+forward*f.z)-ground));
     // The heel meets the floor earlier than the toe on a walking step.
     const heel=reach*(1-smooth(.68,.83,p));
     const y=.075*sc+floor+scale*((.112+.205*run)*recovery+.035*heel+.06*run*reach);
     h.y+=lift;
     target.copy(foot.position).lerp(temp.set(x,y,forward),blend);
     pole.set(sign*.15,.1,1);
     ik2(h,target,leg,leg,pole,knee,ankle);
     orientTo(upper,h,knee,Z);orientTo(lower,knee,ankle,Z);
     // Contact happens at p = 1 - half. Use the client's material, volume,
     // distance attenuation and debounce with the new ankle's world point.
     if(g.sound&&p>=1-half&&p-g.advance<1-half){
       SFX.step(new V(s.pos.x+ankle.x*f.z+ankle.z*f.x,s.groundY+floor,s.pos.z-ankle.x*f.x+ankle.z*f.z))
     }
     const pitch=(.26+.56*run)*roll-(.15+.09*run)*reach;
     dir.copy(Y).applyQuaternion(foot.quaternion);
     dir.lerp(temp.set(sign*.17,-sin(.26+pitch),cos(.26+pitch)),blend);
     orientTo(foot,ankle,target.copy(ankle).add(dir),pole.subVectors(knee,ankle))
   }
 }
 function body(g,s,c){
   const S=c.segs,torso=S.torso;
   let lift=0;
   if(g.legs>.001&&S.thighL&&S.thighR){
     // Add load and push-off over the client's existing vertical spring.
     const scale=S.thighL.scale.y;
     lift=scale*g.legs*(.027+.037*g.run+(.024+.012*g.run)*cos(2*tau*g.phase));
     legs(g,s,c,lift)
   }
   // Turn around the moving spine. Keep the head on the original aim line
   // and carry slung equipment with the shoulders, including broad races.
   const pivot=torso.position;
   turn.setFromAxisAngle(dir.copy(Y).applyQuaternion(torso.quaternion),(.093+.049*g.run)*g.swing);
   const warped=o=>{
     o.position.sub(pivot).applyQuaternion(turn).add(pivot);o.position.y+=lift;
     o.quaternion.premultiply(turn)
   };
   for(const side of sides){warped(S['uArm'+side]);warped(S['fArm'+side])}
   if(c.weaponObj)warped(c.weaponObj);
   if(c.offObj&&s.offDef?.id!=='torch')warped(c.offObj);
   S.head.position.y+=lift;
   torso.quaternion.premultiply(turn);pivot.y+=lift;
 }
 function prepare(m,s,dt){
   const c=m.c,g=sample(s,c,dt);
   if(g)body(g,s,c);
   return g
 }
 // Use the fitted shoulder sockets, then describe a bent two-link pendulum.
 // The same rotation frame follows both bones throughout the backswing so
 // that passing the hip cannot flip an elbow or roll a gauntlet.
 function arms(g,m,s){
   const c=m.c,S=c.segs,rot=S.torso.quaternion,run=g.run;
   for(const side of sides){
     if(m.contacts[side]||side==='L'&&s.offDef?.id==='torch')continue;
     const sign=side==='L'?1:-1,U=S['uArm'+side],F=S['fArm'+side];
     U.scale.y=s.segs['uArm'+side].scale.y;F.scale.y=s.segs['fArm'+side].scale.y;
     const len=.28*U.scale.y,span=U.position.distanceTo(m.fitOrigin);
     const space=(m.fitProfile.W+.094*U.scale.x-span)/len;
     const outward=min(.5,max(.145+.07*run,space));
     const drive=-sign*g.swing,lag=-sign*g.lag;
     const rest=.018*sin(G.time*1.7+s.id+.43*sign)*(1-g.power);
     const swing=(.317+.243*run)*drive+rest;
     const elbow=.354+.96*run+.13*lag+.092*g.power+.28*s.crouch;
     const shoulder=-.16-.407*run-.062*g.power+swing+.71*g.tilt;
     const fore=shoulder+elbow+.114*(lag-drive);
     function bone(o,angle,x){
       const plane=sqrt(1-x*x);
       dir.set(sign*x,-cos(angle)*plane,sin(angle)*plane);
       o.quaternion.setFromUnitVectors(down,dir).multiply(downQ).premultiply(rot);
       dir.applyQuaternion(rot)
     }
     bone(U,shoulder,outward);
     F.position.copy(U.position).addScaledVector(dir,len);
     bone(F,fore,.014-.095*max(0,drive)*run);
     if(c['palm'+side])c['palm'+side].position.copy(F.position).addScaledVector(dir,.28*F.scale.y)
   }
   const curl=run*23+g.power*6;
   const a=g.fingers;
   a[0]=29+curl;a[1]=17+curl;a[2]=23+curl;a[3]=28+curl;a[4]=34+curl;a[5]=35-22*run;
   return {rest:.23-.157*run,fingersR:m.contacts.R?null:a,fingersL:m.contacts.L?null:a}
 }
 return {prepare,arms,syncSteps,clear:s=>states.delete(s)}
})();
