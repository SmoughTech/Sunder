'use strict';
// Use the game clock and pose the visual equipment before solving both hands.
window.PlayGrips=(()=>{
 const V=THREE.Vector3,Y=new V(0,1,0),Z=new V(0,0,1);
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const fist=[97,91,93,95,96,4,100],punch={fingersR:fist,fingersL:fist};
 const brace=[62,44,51,55,56,31,79],hold={fingersR:brace,fingersL:brace};
 const cradle={fingersL:[35,12,19,27,34,64,95]};
 const empty={};
 function socket(id,def){
   const shape=def?.base||id||'';
   if(/knife|dagger/.test(shape))return -.033;
   if(/sword|cutlass/.test(shape))return -.049;
   if(def?.rod||shape==='hoe'||def?.wtype==='wand')return -.013;
   if(shape==='club')return .015;
   return -.015
 }
 function contacts(m,s,B){
   const {weaponObj:main,offObj:off}=m.c,def=s.mainDef,other=s.offDef;
   const sheath=!s.preview&&(s.armed===false||s.working||s.banding);
   const usingMain=!sheath||PlayCombat.dig(s)>0;
   // Preserve the native attack arc while fitting the HD fingers to the grip.
   if(usingMain&&!s.carry&&(!s.attackCue||s.attackCue.s==='aim'))PlayCombat.place(m,s,B,main,sheath?null:off);
   const goals={};
   // Each socket is expressed in model units. B.local is the solver's moving
   // shoulder frame, not the game world or the global character origin.
   function bind(side,obj,y=0,z=0,axis=Y,extra={}){
     const p=new V(0,y,z).multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position);
     goals[side]={point:B.local(p),axis:axis.clone().applyQuaternion(obj.quaternion).applyQuaternion(B.inv).normalize(),...extra}
   }
   if(usingMain&&!s.carry&&def&&s.weaponObj&&main){
     if(def.wtype==='bow'){
       bind('L',main,-.019,.005);
       if(s.drawing){
         // The draw callback ran earlier this frame. Follow the actual nock
         // (different resting depths on the two bows), even during partial draw.
         if(!m.liveString)main.traverse(o=>{
           if(o.isLine&&o.geometry.attributes.position.count===3)m.liveString=o.geometry.attributes.position
         });
         let z=m.liveString?m.liveString.getZ(1):-.09-.5*s.drawAmt;
         if(main!==s.weaponObj&&m.liveString){
           // Limit the cosmetic nock travel against the wearer's chest.
           // This leaves aim, velocity and draw strength on the game rig.
           const axis=Z.clone().applyQuaternion(main.quaternion).applyQuaternion(B.inv);
           if(axis.z>.15){
             const stop=(B.D+.087*B.sz-B.local(main.position).z)/(axis.z*main.scale.z);
             const setDraw=m.gearFX?.bow||main.userData.setDraw;
             if(stop>z&&setDraw){
               setDraw(Math.max(0,s.drawAmt-2*(stop-z)));
               z=m.liveString.getZ(1)
             }
           }
         }
         bind('R',main,0,z,Y,{string:true})
       }
     }else if(def.wtype==='xbow'||def.wtype==='gun'){
       const cross=def.wtype==='xbow';
       bind('R',main,-.047,cross?-.022:def.twoH?-.008:-.028);
       // Release the supporting hand for the client's animated reload.
       if(def.twoH&&s.loaded)bind('L',main,-.025,cross?.146-.056*B.broad:.185-.057*B.broad,Z,{support:true})
     }else if(def.twoH){
       // Let the support hand slide on long shafts as the weapon swings.
       // The original offGrip is a hand target, sometimes past the pommel.
       if(def.spear){
         bind('R',main,main.userData.rearGrip??.006);
         bind('L',main,main.userData.leadGrip??.34)
       }else{
         const great=/greatsword/.test(def.base||def.id||s.equip.main);
         bind('R',main,main.userData.rightHand??(great?-.026:.108));
         bind('L',main,main.userData.leftHand??(great?-.17:-.099));
         // When the hilt goes across the body the leading wrist rides
         // above the pommel hand. The elbow solver gets the same hint.
         const {x,y}=goals.R.axis;
         const amount=clamp((x-.06)*1.64,0,1)*clamp((.94-Math.abs(y))*2.4,0,1);
         B.stack=amount*amount*(3-2*amount)
       }
     }else if(s.focusPose?.ball&&!off&&s.hasLeftHand()){
       // Cup the sphere from the side. Keep the fingers relaxed and rotate
       // the free wrist gently even during a walking channel.
       bind('R',main,main.userData.rightHand??-.01);
       const center=B.local(new V().copy(main.userData.focusTip||{x:0,y:.222,z:0}).multiply(main.scale).applyQuaternion(main.quaternion).add(main.position));
       center.x+=.154*B.sz; center.y-=.091*B.sz; center.z-=.042*B.sz;
       center.z=Math.min(center.z,.545*B.L+B.slide);
       goals.L={point:center,axis:new V(-.61,1,.21*Math.sin(G.time*6)).normalize(),cradle:true}
     }else if(s.horse&&def.id==='shovel'){
       // Follow the D grip as the wrist turns across the haft.
       const a=PlayCombat.dig(s);
       bind('R',main,socket(s.equip.main,def)-PlayCombat.shovelSlide*a,0,new V(a,1-a,0))
     }else bind('R',main,main.userData.rightHand??socket(s.equip.main,def))
   }
   if(!goals.L&&off&&s.offObj&&other&&s.carry?.type!=='log'){
     // Torches stay in the left hand even when the main weapon is slung.
     if(other.id==='torch')bind('L',off);
     else if(!sheath){
       if(other.shield)bind('L',off,0,m.gearFX?.strap?-.056:0);
       else bind('L',off,off.userData.rightHand??socket(s.equip.off,other))
     }
   }
   const horse=s.mountC;
   if(horse?.sp==='horse'&&!s.seat&&s.armed===false){
     // Use the same interpolated pose and age scale as the visible bridle.
     // Both sockets are in the horse's local frame, ordered right then left.
     const f=globalThis.PlayEnvironment?.animalFrame?.(horse);
     if(f?.reins&&f.rider===s){
       const root=horse.root;
       for(const side of ['R','L']){
         if(goals[side])continue;
         const i=side==='R'?0:1;
         const p=f.reins[i].clone().multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
         p.x-=s.pos.x;p.y-=s.gyS||0;p.z-=s.pos.z;
         const axis=new V(i?-.09:.09,1,-.18).applyQuaternion(f.rotation).applyQuaternion(root.quaternion);
         goals[side]={point:B.local(p.applyAxisAngle(Y,-s.yaw)),axis:axis.applyAxisAngle(Y,-s.yaw).applyQuaternion(B.inv).normalize()}
       }
     }
   }
   const a=s.mountC&&!s.horse&&!s.seat&&s.armed===false&&globalThis.PlayEnvironment?.crew?.frame(s);
   if(a?.helm&&s._rip?.hw===1&&a.boat===s.mountC){
     // Use the original wrist targets, with the palm parallel to the shaft
     // or tangent to the wheel. The deck rotation is applied after fitting.
     const boat=a.boat;
     for(const side of ['L','R']){
       if(goals[side])continue;
       const sign=side==='L'?1:-1,hand=s._rip['ha'+side],x=hand.x-a.base.x,z=hand.z-a.base.z;
       const p=new V(a.co*x-a.s*z,hand.y-a.base.y,a.s*x+a.co*z);
       const oar=boat.boatParts?.oars?.[sign>0?1:0];
       const axis=oar?new V(-sign,0,0).applyQuaternion(oar.quaternion):
          new V(-sign*(p.y-1.05),sign*p.x,0);
       goals[side]={point:B.local(p),axis:axis.applyQuaternion(B.inv).normalize()}
     }
   }
   if(s.attackCue?.left)delete goals.L;
   return goals
 }
 function pose(m,s,clip,phase,dt){
   if(!m.hands)return;
   const S=m.c.segs;
   if(!S.uArmR||!S.uArmL||!S.fArmR||!S.fArmL)return;
   const active=s.state==='active'||s.state==='getup';
   const special=!active||s.rollU>=0||s.climbU>=0||s.rope!=null||s.grab||s.carry||s.banding||s.working||s.swimming||s.sleeping;
   const fists=active&&!special&&s.armed!==false&&!s.weaponObj&&!s.offObj;
   // For a roll, ladder, hand work or other full-body animation preserve the
   // authored shoulder and elbow positions. Never reach back to a slung weapon.
   if(special||fists)PlayStride.clear(s);
   // Custom bodies already have a gait, including while a sheathed shovel
   // is briefly in the hand. Their Studio rigs have no biped velocity.
   const gait=special||fists||m.gearFX?.custom?null:PlayStride.prepare(m,s,dt);
   if(special){
     m.contacts={};m.handScale=Math.sqrt(S.fArmR.scale.x*S.fArmR.scale.y)
   }else{
     PlayCombat.shoulder(m,s);
     m.liveGrip=(_profile,B)=>{
       const goals=contacts(m,s,B);
       if(!s.attackCue&&!s.weaponObj&&s.armed!==false&&s.state==='active'&&!s.cower&&!s.mountC){
         goals.R=PlayCombat.punch(s,B,'R');
         if(!s.offObj)goals.L=PlayCombat.punch(s,B,'L')
       }
       return goals
     };
     try { StudioFit.pose(m,clip,phase) } finally { m.liveGrip=null }
   }
   const hands=gait?PlayStride.arms(gait,m,s):fists?punch:s.carry||s.grab||s.rope!=null?hold:empty;
   StudioHands.pose(m,clip,phase,m.contacts?.L?.cradle?cradle:hands)
 }
 return {pose}
})();
