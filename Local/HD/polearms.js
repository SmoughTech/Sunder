'use strict';
// Lengthwise grip positions are measured from the model origin, in metres.
// Shape/edge parameters live here so another shaft length or blade can use
// the same body mechanics without inheriting the spear's tip or swing arc.
window.PlayPolearms=(()=>{
 const V=THREE.Vector3,Q=THREE.Quaternion;
 const {sin,cos,min,max,atan2,hypot}=Math;
 const forged={tip:1.52,rear:-.012,cut:.54,follow:.23};
 const wood={...forged,tip:1.265,rear:.002};
 const shapes={spear:forged,wood_spear:wood};
 const up=new V(0,1,0),front=new V(0,0,1);
 const sat=n=>min(1,max(0,n));
 const ease=n=>sat(n)**2*(3-2*sat(n));
 const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
 // Channel order: rear-hand travel, front-hand travel, rear-hand height,
 // pitch, lateral bearing off the target, opening across chest, blade roll.
 // The two travel channels slide the haft through the guiding hand.
 function keys(style,dir){
   const {cut,follow}=style;
   if(dir==='up')return [
     [-.249,.216,.097,.357,-.115,.112,-1.46],
     [ .182,.464,.064,-.159,-.015,.034,-1.57],
     [ .159,.421,.012,-.274,.025,.061,-1.59]];
   if(dir==='right')return [
     [-.259,.266,-.086,.235,-cut,-.084,-.46],
     [ .187,.461,-.105,.011,.006,.032,-.32],
     [ .139,.416,-.134,-.062,follow,.153,-.51]];
   if(dir==='left')return [
     [-.169,.324,-.167,.278,cut+.105,.199,-2.64],
     [ .192,.462,-.122,.012,-.006,.063,-2.8],
     [ .141,.426,-.127,-.085,-follow,-.014,-2.58]];
   return [
     [-.312,.203,-.246,.08,-.077,.061,-1.14],
     [ .218,.492,-.141,.075,0,-.032,-1.26],
     [ .233,.501,-.121,.077,0,-.011,-1.28]]
 }
 const guards={
   up:   [-.258,.263,.119,.119,.39,.46,-1.49],
   right:[-.216,.213,-.247,.868,-.085,.004,-.54],
   left: [-.156,.362,-.241,.758,.571,.353,-2.24],
   down: [-.231,.328,-.254,-.11,.51,.41,-1.32]
 };
 const rest=[-.139,.295,-.213,.226,.068,.037,-1.12];
 // Drive through contact at half the strike clock. The monotone cubic keeps
 // both hands moving through the beat without an overshoot or a hard stop.
 function release([a,b,c],u){
   const first=u<.5,p=first?2*u:2*u-1;
   return b.map((x,i)=>{
     const before=x-a[i],after=c[i]-x;
     const tangent=before*after>0?2*before*after/(before+after):0;
     return first?a[i]+before*ease(p)+tangent*p*p*(p-1):
       x+after*ease(p)+tangent*p*(1-p)*(1-p)
   })
 }
 const states=new WeakMap();
 function motion(w,s,style){
   const {st,dir,t,dur,blockDir}=s.combat,p=sat(t/max(.001,dur||.001));
   const id=st==='block'?st+blockDir:st;
   let old=states.get(w);
   if(old&&(G.time-old.time>.25||G.time<old.time))old=null;
   const enter=old?.id!==id;
   const from=enter?old?.last:old.from,start=enter?G.time:old.start;
   const ready=rest.slice();
   ready[2]+=sin(1.9*G.time+s.id)*.006;
   let pose=ready;
   if(st==='windup'){
     const chamber=keys(style,dir)[0];
     const load=ease((t-dur)/.8);
     chamber[0]-=.026*load;chamber[1]-=.018*load;
     pose=mix(from||ready,chamber,ease(p))
   }else if(st==='strike'){
     const arc=keys(style,dir);
     if(from&&(!enter||old.id==='windup'))arc[0]=from;
     pose=release(arc,p)
   }else if(st==='recover'||st==='stagger'){
     // A feint or interrupted attack comes from the actual last pose.
     const ended=from||(st==='recover'&&dur>.18?keys(style,dir)[2]:ready);
     pose=mix(ended,ready,ease(p));
     if(st==='recover'&&dur>.18){
       const recoil=sin(Math.PI*p)**2;
       pose[0]-=.092*recoil;pose[1]-=.03*recoil
     }
   }else{
     if(st==='block')pose=guards[blockDir]||guards.down;
     if(from&&G.time-start<.13)pose=mix(from,pose,ease((G.time-start)/.13))
   }
   states.set(w,{id,last:pose,from,start,time:G.time});
   return pose
 }
 function place(s,c,B,w,turn){
   // Use the fitted head's actual tip on polearms assembled at the bench.
   const rig=w.userData;
   const style=rig.handle ? { ...forged, tip:rig.tip, rear:rig.rightHand } : shapes[rig.shape]||forged;
   const [rear,lead,height,pitch,bearing,open,roll]=motion(w,s,style);
   const {sz,W,D,L,broad}=B,k=w.scale.y;
   // The shaft always lies on a tangent to the breastplate. Its ferrule
   // can travel behind the hip without ever crossing the spine. A wider
   // build presents more of the shaft across the front of the chest.
   const angle=.826+.449*broad+open*(1-.49*broad);
   const along=new V(sin(angle),0,cos(angle));
   const normal=new V(-along.z,0,along.x);
   const radius=hypot(W*normal.x,D*normal.z)+(.082+(c.wolf?.048:0))*sz;
   const size=min(L,1.10*sz);
   const r=rear*size-.19*broad*max(0,rear/.22)*size;
   const f=lead*size-.049*broad*size;
   const reach=r+(style.tip-style.rear)*k*cos(pitch);
   // Aim the actual tip at the target, compensating for the offset of
   // the shaft and the different blade lengths. Turn the shoulders with it.
   const heading=atan2(radius,reach)+bearing;
   turn(c,B,max(-1.075,min(.255,heading-angle)));
   const axis=along.clone().multiplyScalar(cos(pitch));axis.y=sin(pitch);
   const origin=normal.multiplyScalar(radius).addScaledVector(along,r);
   origin.y=height*size;
   origin.addScaledVector(axis,-style.rear*k);
   const edge=new V(along.z,0,-along.x).applyAxisAngle(axis,roll);
   const q=new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(edge,axis,edge.clone().cross(axis)));
   w.position.copy(B.world(origin));w.quaternion.copy(B.rot).multiply(q);
   w.userData.rearGrip=style.rear;
   w.userData.leadGrip=style.rear+min(.64,max(.162,(f-r)/(k*cos(pitch))))
 }
 return {place}
})();

