'use strict';
// On the HD copy, pose the weapon first. The hands then solve to the same
// rigid grip. All points below are relative to the moving shoulder line.
window.PlayCombat=(()=>{
 const V=THREE.Vector3,Q=THREE.Quaternion;
 const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
 const {max,min,sqrt,abs,sin,PI}=Math;
 const forward=new Q().setFromAxisAngle(X,PI/2);
 const clamp=t=>min(1,max(0,t));
 const smooth=t=>clamp(t)**2*(3-2*clamp(t));
 const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
 const guards=new WeakMap();
 // Blocking can switch direction in a single packet. Interpolate the guard
 // before collision projection so the transition itself also stays clear.
 function guardPose(w,dir,pose){
   let b=guards.get(w);
   if(!b||G.time-b.time>.24||G.time<b.time){
     b={dir,last:pose,time:G.time};guards.set(w,b)
   }
   if(b.dir!==dir){b.from=b.last;b.start=G.time;b.dir=dir}
   b.time=G.time;
   if(b.from){
     const t=(G.time-b.start)/.112;
     if(t<1)pose=mix(b.from,pose,smooth(t));else b.from=null
   }
   b.last=pose;
   return pose
 }
 const guardProfiles={hilt_2h:'greatsword',hilt_1h:'sword',dagger:'dagger'};
 const palm={greatsword:-.098,warhammer:.0045,execaxe:.0045};
 const backs={greatsword:.285,warhammer:.165,execaxe:.17,staff:.218,
   sword:.16,cutlass:.15,dagger:.127,club:.068,hoe:.155,shovel:.26};
 // The confirmed pour tips the can about the top grip. Raise the elbow
 // before the stream starts, hold briefly, then ease the hand back down.
 function pour(s){
   if(!(s.pourUntil>G.time))return 0;
   const left=s.pourUntil-G.time;
   return smooth((.46-left)/.13)*smooth(left/.14)
 }
 // Only the confirmed uproot event drives this motion. A new swing
 // immediately takes precedence and keeps its normal attack clock.
 function dig(s){
   if(!(s.digUntil>G.time)||s.equip.main!=='shovel'||s.combat.st!=='idle')return 0;
   const left=s.digUntil-G.time;
   return smooth((.45-left)/.14)*smooth(left/.25)
 }
 // Distance from the normal socket at -.015 to the shovel's D grip.
 const shovelSlide=.229;
 // Handle witnesses include the grip, the pommel, and both crossguard tips.
 function clearance(B,c,w,key,origin,q){
   const {W,D}=B,k=w.scale.y,head=c.segs.head;
   const axis=Y.clone().applyQuaternion(q),edge=X.clone().applyQuaternion(q);
   const center=B.local(Y.clone().applyQuaternion(head.quaternion).multiplyScalar(.124*head.scale.y).add(head.position));
   // The snout and forward-set skull extend beyond a human face.
   const hh=head.scale.y*(c.race==='reptilian'?.233:c.race==='undead'?.208:.175);
   const top=c.segs.torso.scale.y*.033;
   let shift=0;
   function keep(y,r,x=0){
     const vx=origin.x+k*(axis.x*y+edge.x*x),vy=origin.y+k*(axis.y*y+edge.y*x),vz=origin.z+k*(axis.z*y+edge.z*x);
     const pad=k*r+.005*B.sz,rx=W+pad*1.12,rz=D+pad*1.12;
     // Smoothly round the shoulder end of the chest volume.
     const cap=max(0,vy-top)/(.085*B.sz+pad);
     const a=vx/rx;
     const disc=1-a*a-cap*cap;
     if(disc>0)shift=max(shift,rz*sqrt(disc)-vz);
     const b=vx-center.x;
     const face=(hh+pad)**2-(vy-center.y)**2-b*b;
     if(face>0)shift=max(shift,sqrt(face)+center.z-vz)
   }
   // A hammer can have a dagger grip and a dagger can have a long haft.
   // The socket determines clearance behind the hands and guard location.
   const handle=w.userData.handle,H=SH.HANDLES?.[handle];
   const back=H ? H.length-H.socket : backs[key]||.14;
   const end=H ? min(.57,w.userData.tip) : .57;
   for(let i=0,n=Math.ceil((back+end)/.044);i<=n;i++){
     const y=-back+(end+back)*i/n;
     keep(y,key==='greatsword'?.041:y<0?.046:.038)
   }
   // The reel extends behind and to the side of the rod grip.
   if(key==='fishing_rod')keep(.117,.126);
   const guard=H ? guardProfiles[handle] : key;
   const great=guard==='greatsword';
   if(great||guard==='sword'||guard==='dagger'||guard==='cutlass'){
     const span=great?.152:guard==='dagger'?.057:.105;
     for(let j=-4;j<=4;j++)keep((H?.socket??.05)+(great?.07:0)*(j/4)**2,.024,span*j/4)
   }
   origin.z+=shift
 }
 // Each key is the hand midpoint, the length axis and the cutting-edge roll.
 // Windup and recovery arrive with zero speed. The strike passes its middle
 // key in one continuous arc and uses the game's actual attack clock.
 function sample(s,idle,wind,through,end,great=false){
   const {st,t,dur}=s.combat,p=clamp(t/max(.001,dur||.001));
   if(st==='windup')return mix(idle,wind,smooth(p));
   // Carry the cut past its end, then turn for home.
   const past=mix(through,end,1.3);
   if(st==='recover'){
     const q=clamp(p/.3),carry=mix(end,past,1-(1-q)*(1-q));
     return p<.3?carry:mix(past,idle,smooth((p-.3)/.7))
   }
   if(st!=='strike')return idle;
   // The greatsword starts from rest. Match the end speed of the quadratic
   // cut to the start of the follow-through, which lasts .30 / weapon speed
   // versus .17 / weapon speed for the strike. Both tangents point along
   // (end - through), so only their time scales differ.
   const k=.17/.30;
   const u=great?p*p*((3-k)+(k-2)*p):.12*p+.88*p*p;
   return mix(mix(wind,through,u),mix(through,end,u),u)
 }
 const stabs=new WeakMap();
 // B is the rendered shoulder frame. Turn around the body's existing up
 // vector, keeping the head, feet, tilt, camera and authoritative rig intact.
 function turn(c,B,yaw){
   const a=Z.clone().applyQuaternion(B.inv);
   const q=new Q().setFromAxisAngle(Y.clone().applyQuaternion(B.rot),yaw+Math.atan2(a.x,a.z));
   for(const key of ['uArmL','uArmR','fArmL','fArmR']){
     const o=c.segs[key];
     o.position.sub(c.segs.torso.position).applyQuaternion(q).add(c.segs.torso.position);
     o.quaternion.premultiply(q)
   }
   B.rot.premultiply(q);B.inv.copy(B.rot).invert()
 }
 function thrust(s,c,B,w,two,left,rest){
   const {L,D,sz,broad}=B,scale=min(L,sz*1.06),side=left?1:-1;
   const {st,t,dur}=s.combat,p=clamp(t/max(.001,dur||.001));
   // Lower the hilt outside the ribs, right shoulder back. The support
   // hand rides the pommel and the point stays downrange during the draw.
   const load=two?1.003+.050*broad:.41;
   const windX=two?(.028-.098*broad)*scale:B.span+.083*sz;
   const windZ=two?D+.164*sz:.17*D;
   const yaw=two?1.27+.063*broad:.791;
   const wind=[side*windX,-(two?.207:.251)*scale,windZ,
     -side*sin(yaw),.155,Math.cos(yaw),-1.26,side*load];
   const extension=max(D+.131*sz,.535*scale);
   const contact=[side*(two?.045:.115)*sz,-.074*scale,extension+.016*scale,
     -side*(two?.067:.012),.051,1,-1.44,-side*.085];
   const finish=[side*(two?.024:.085)*sz,-.039*scale,extension+.028*scale,
     side*.049,.04,1,-1.48,-side*.137];
   const home=[...rest,0];
   let old=stabs.get(w);
   if(old&&(G.time-old.time>.24||G.time<old.time))old=null;
   const from=old?.st===st?old.from:old?.last;
   let a;
   if(st==='windup'){
     const charge=smooth((t-dur)/.8);
     wind[7]+=side*.045*charge;
     wind[1]-=.01*scale*charge;
     a=mix(home,wind,smooth(p))
   }else if(st==='strike'){
     const start=from||wind;
     const u=1-(1-smooth(p))**2.28;
     a=mix(start,contact,u);
     // First drive the point, then let the shoulders square up. Keep
     // the heel off the breastplate on the way through.
     a[2]+=(two?.032:.086)*scale*4*u*(1-u);
     a=mix(a,finish,smooth((p-.46)/.54))
   }else{
     const start=from||(dur<=.17?wind:finish);
     a=mix(start,home,smooth(p));
     if(dur>.17){
       const recoil=sin(PI*p)**2;
       a[0]+=side*.061*scale*recoil;
       a[7]+=side*.19*recoil
     }
   }
   stabs.set(w,{st,from,last:a,time:G.time});
   turn(c,B,a[7]);
   return a
 }
 function melee(s,c,B,w,d,left){
   const {st,dir,blockDir}=s.combat,dual=!!s.dualOff(),active=dual?!!s.atkLeft===left:!left;
   const key=w.userData.shape||d.base||d.id;
   if(d.spear)return PlayPolearms.place(s,c,B,w,turn);
   const great=key==='greatsword',two=d.twoH;
   const {L,D,sz,span}=B,k=w.scale.y,wide=B.broad;
   const sign=left?1:-1;
   // Give shorter limbs less travel without moving the grip into a broad chest.
   const scale=min(L,sz*1.06),side=span+.056*sz;
   const extension=max(D+.131*sz,.535*scale);
   const guardZ=D+(great?.164:two?.141:.121)*sz;

   const rise=sin(G.time*1.9+s.id)*.006*scale;
   const anim=active&&['windup','strike','recover'].includes(st);
   let a,slide=0;
   {
     const x=two?-.035*sz:sign*side;
     const rest=two?[x,-.193*L+rise,guardZ,-.31,.91,.56,-.42]:
       [x,-.21*L+rise,guardZ,-sign*.085,.68,.81,sign*.3];
     if(w.userData.spout){
       const amount=pour(s),pitch=.94*amount;
       rest[0]=sign*(span+.114*sz);
       rest[1]=(-.338+.151*amount)*L+rise;
       rest[2]=max(D+.092*sz,.293*L)+.158*scale*amount;
       rest[3]=0;rest[4]=-sin(pitch);rest[5]=Math.cos(pitch);rest[6]=0
     }
     if(key==='shovel'&&s.digUntil>G.time){
       const amount=dig(s);
       // Centaurs bend farther over the forelegs, reaching forward in
       // the tilted shoulder frame and taking hold of the crossbar.
       if(s.horse)slide=shovelSlide*amount;
       rest[1]-=(s.horse?.04:.237)*L*amount;
       rest[2]+=(s.horse?.31:.088)*scale*amount;
       // A short character runs out of clearance sooner. Stop the tip
       // just above the soil instead of rotating through the ground.
       const height=B.world(new V(rest[0],rest[1],rest[2])).y;
       const down=min(.99,clamp((height-.04)/((.715+slide)*k)));
       const target=new V(.084,-down,sqrt(1-down*down)).applyQuaternion(B.inv);
       const axis=new V(rest[3],rest[4],rest[5]).lerp(target,amount);
       rest[3]=axis.x;rest[4]=axis.y;rest[5]=axis.z
     }
     // The axe mesh cuts along +X. Project forward into the plane
     // perpendicular to the haft, including for an off-hand axe.
     if(['axe','iron_axe','stone_axe','execaxe'].includes(key)){
       rest[3]=two?-.398:-sign*.048;
       rest[4]=two?.963:.879;
       rest[5]=two?.49:.646;
       rest[6]=Math.atan2(-rest[4],-rest[3])
     }
     const cross=(dir==='left'?1:-1)!==sign;
     const free=two?(.132-.083*wide)*scale:cross?(.067-.141*wide)*scale:side+.052*scale;
     const far=two?(.091-.07*wide)*scale:cross?side*.61:(.061-.124*wide)*scale;
     const down=dir==='down',up=dir==='up',sweep=dir==='left'?1:-1;
     const hand=two?-.024*sz:sign*.114*sz;
     const roll=dir==='left'&&!great&&key!=='sword'?-PI:-.068;
     let wind,middle,end;
     if(!anim)stabs.delete(w);
     if(down&&anim){
       a=thrust(s,c,B,w,two,left,rest)
     }else if(up){
       const brow=max(0,c.segs.head.scale.y-L)*.47+.51*(s.body.hunch||0)*s.sc;
       wind=[two?-.056*scale:sign*.16*scale,.298*scale,D+.107*sz+brow,-.092,1,-.257,-1.55];
       middle=[hand,.152*scale,extension+.068*scale,0,.16,1.53,-1.57];
       end=[hand,-.274*scale,extension-.09*scale,.014,-.44,1,-1.39]
     }else{
       const height=two?.101:cross?.094:.152;
       wind=[sweep*free,height*scale,D+.072*sz,sweep*.95,.744,-.14,roll*.59];
       middle=[hand,.006,extension+.101*scale,.074*sweep,.167,1.94,roll];
       end=[-sweep*far,-.18*scale,guardZ+.034*scale,-sweep*.96,-.066,.497,roll]
     }
     if(!a)a=anim?sample(s,rest,wind,middle,end,great):rest;
     if(st==='block'){
       const n=blockDir==='left'?1:-1;
       if(blockDir==='up')a=[-.125*scale,.206*scale,guardZ+.054*scale,1,.18,.22,-.16];
       else if(blockDir==='down')a=[-.081*scale,-.125*scale,guardZ,.67,-.56,.71,-.38];
       else a=[n*(two?.12:.196)*scale,-.119*scale,guardZ,-n*.29,1,.235,-.49]
     }
   }
   if(anim)guards.delete(w);
   else a=guardPose(w,st==='block'?blockDir:null,a);
   const axis=new V(a[3],a[4],a[5]).normalize();
   const q=new Q().setFromUnitVectors(Z,axis).multiply(forward).multiply(new Q().setFromAxisAngle(Y,a[6]));
   const origin=new V(a[0],a[1],a[2]);
   if(two){
     const rig=w.userData;
     const center=rig.handle ? (rig.rightHand+rig.leftHand)*.5 : palm[key]||0;
     origin.addScaledVector(axis,-center*k)
   }
   if(slide)origin.addScaledVector(axis,slide*k);
   clearance(B,c,w,key,origin,q);
   w.position.copy(B.world(origin));w.quaternion.copy(B.rot).multiply(q)
 }
 // Turn the shoulder carrying the stock back, keeping the player's gaze,
 // the projectile and the bore aimed down the original firing line.
 function shoulder(m,s){
   const d=s.mainDef,c=m.c,a=dig(s);
   if(a){
     // Shift the right shoulder over the spade. Pivot at the belt so the
     // shovel can reach the soil without stretching either arm or shaft.
     const S=c.segs,pivot=S.torso.position;
     const q=new Q().setFromAxisAngle(X,a*(s.horse?1.08:.45)).multiply(new Q().setFromAxisAngle(Z,a*.31));
     for(const key of ['head','uArmL','uArmR','fArmL','fArmR']){
       const o=S[key];
       o.position.sub(pivot).applyQuaternion(q).add(pivot);
       o.quaternion.premultiply(q)
     }
     S.torso.quaternion.premultiply(q)
   }
   if(!s.armed||!d?.twoH||!['xbow','gun'].includes(d.wtype)||!c.weaponObj)return;
   const S=c.segs,base=S.torso;
   const q=new Q().setFromAxisAngle(Y.clone().applyQuaternion(base.quaternion),-.727);
   for(const key of ['uArmL','uArmR','fArmL','fArmR']){
     const o=S[key];o.position.sub(base.position).applyQuaternion(q).add(base.position);
     o.quaternion.premultiply(q)
   }
   base.quaternion.premultiply(q)
 }
 // The native rig uses +X toward the right hand. The HD solver uses
 // +X toward the left. Fit the midpoint once and bind both staff sockets
 // to that rigid transform, including when a broad chest needs clearance.
 function focus(c,B,w,pose){
   const a=pose.a,k=w.scale.y,scale=min(B.L,B.sz*1.06);
   const axis=new V(-a[3],a[4],a[5]).normalize();
   const q=new Q().setFromUnitVectors(Z,axis).multiply(forward).multiply(new Q().setFromAxisAngle(Y,a[9]));
   const origin=new V(-a[0]*B.sz,a[1]*scale,max(a[2]*scale,B.D+.094*B.sz));
   const grip=pose.staff?((w.userData.rightHand??.105)+(w.userData.leftHand??-.115))/2:w.userData.rightHand??-.01;
   origin.addScaledVector(axis,-grip*k);
   if(pose.staff)clearance(B,c,w,'staff',origin,q);
   w.position.copy(B.world(origin));w.quaternion.copy(B.rot).multiply(q)
 }
 function place(m,s,B,main,off){
   const d=s.mainDef,o=s.offDef;
   const separate=main&&main!==s.weaponObj;
   // A left-hand thrust turns the shoulder frame. Place the active hand
   // first so the resting weapon follows the same turn before IK runs.
   const offLeads=off&&off!==s.offObj&&o?.wtype==='melee'&&!o.rod&&s.atkLeft&&s.dualOff();
   if(offLeads)melee(s,m.c,B,off,o,true);
   if(separate&&d){
     if(s.focusPose)focus(m.c,B,main,s.focusPose);
     else if(d.wtype==='melee'){
       if(d.rod&&s.combat.st==='idle'){
         // The client attaches the fishing line to its original rod tip.
         // Move just the handle outside the belt and pivot around that tip.
         const p=B.local(main.position),len=main.userData.tip||2.1;
         const oldAxis=Y.clone().applyQuaternion(main.quaternion);
         const tip=main.position.clone().addScaledVector(oldAxis,len*main.scale.y);
         p.x=min(p.x,-B.W-.082*B.sz);
         p.z=max(p.z,B.D+.09*B.sz);
         main.position.copy(B.world(p));
         const axis=tip.sub(main.position);
         main.scale.y=axis.length()/len;
         main.quaternion.premultiply(new Q().setFromUnitVectors(oldAxis,axis.normalize()))
       }else melee(s,m.c,B,main,d,false)
     }
     if((d.wtype==='gun'||d.wtype==='xbow')&&d.twoH){
       // The rear of a stock rests outside the shoulder. Leave the bore
       // parallel to the game aim vector, including during a reload.
       const p=B.local(main.position),k=main.scale.z;
       const a=Z.clone().applyQuaternion(main.quaternion).applyQuaternion(B.inv);
       const horizontal=max(.01,Math.hypot(a.x,a.z));
       const ax=a.x/horizontal,az=a.z/horizontal;
       const support=Math.hypot(az*B.W,ax*B.D)+.072*k;
       p.z=max(B.D+.113*B.sz,.33*B.L);
       // Offset the bore until the shaft of the stock is tangent to armor.
       // When reloading, preserve the upturned native muzzle.
       p.x=az>.42?min(-.04*k,(ax*p.z-support)/az):-B.W-.1*B.sz;
       main.position.copy(B.world(p))
     }else if(d.wtype==='bow'||d.wtype==='gun'){
       const p=B.local(main.position);
       // The longbow's lower limb sweeps back past the belt on the
       // forward-leaning reptilian rig. Give it room through the draw.
       const margin=d.wtype==='bow'?.215:.136;
       p.z=max(p.z,B.D+margin*B.sz);
       if(d.wtype==='bow'&&m.c.race==='reptilian')p.z+=.024*B.sz;
       main.position.copy(B.world(p))
     }
   }
   if(off&&off!==s.offObj&&o){
     if(o.shield){
       const p=B.local(off.position);
       p.z=max(p.z,B.D+.186*B.sz);
       if(s.combat.st!=='block')p.x=max(p.x,B.W+.072*B.sz);
       off.position.copy(B.world(p))
     }else if(!offLeads&&o.wtype==='melee'&&!o.rod)melee(s,m.c,B,off,o,true)
   }
 }
 // An empty hand still has a target. Place the knuckles in front of
 // the chest with a high guard and turn the fist over into the punch.
 function punch(s,B,side){
   const {st,dir}=s.combat,left=side==='L',n=left?1:-1;
   const {sz,D,L,span}=B;
   const cheek=max(D+.164*sz,.35*L);
   const guard=[n*.162*sz,(left?.082:.053)*L,cheek+(left?.032:0)*L,0,.72,-.68];
   const brace=[n*.129*sz,.125*L,cheek+.061*L,0,.59,-.81];
   const hand=left?guard:[-span-.046*sz,-.058*L,D+.128*sz,-.25,.85,-.43];
   const cross=dir==='left';
   const jab=left?[.196*sz,.071*L,cheek,0,.68,-.73]:
     [(cross?.039:-.085)*sz,(dir==='down'?-.072:.08)*L,max(.618*L,cheek+.088*L),-.91,.39,-.07];
   const mid=mix(hand,jab,.69);
   if(!left){mid[0]-=(cross?.145:.02)*L;mid[1]+=(dir==='up'?.158:.013)*L}
   const a=st==='block'?brace:sample(s,guard,hand,mid,jab);
   return {point:new V(...a.slice(0,3)),axis:new V(...a.slice(3)).normalize()}
 }
 return {place,shoulder,punch,pour,dig,shovelSlide}
})();
