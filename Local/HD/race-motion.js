'use strict';
// The playable source stays in world space. Pose a separate articulated body
// in character space, then let the desktop renderer apply the real yaw and root.
window.PlayRaceMotion=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,{min,max,sin,PI,hypot,exp}=Math;
 const up=new V(0,1,0),forward=new V(0,0,1);
 const sat=x=>min(1,max(0,x)),ease=x=>sat(x)**2*(3-2*sat(x));
 const moving=k=>k==='walk'||k==='run';
 const frames=new WeakMap(),casts=new WeakMap();
 // Only server-confirmed actions are dispatched here. The persistent
 // particles, victims, traps and cooldowns belong to the gameplay systems.
 const reactions={
   wind_step:['run',.42],gale_burst:['cast',.77],
   rat_swarm:['wave',.78],rat_scurry:['run',.49],
   web_snare:['cast',.62],venom_fang:['attack',.48],
   stone_gaze:['cast',1.06],serpent_lash:['attack',.57]
 };
 function cast(s,id){
   if(s&&Object.hasOwn(reactions,id))casts.set(s,{id,start:G.time})
 }
 function action(s){
   const a=casts.get(s);
   if(!a)return;
   const [clip,seconds]=reactions[a.id],u=(G.time-a.start)/seconds;
   if(u>=1||u<0||s.state!=='active'){
     casts.delete(s);return
   }
   return {id:a.id,clip,u}
 }
 function frame(m,s){
   let f=frames.get(m);
   if(!f){
     const parts=Object.values(LabRig.items(m));
     m.rest??=parts.map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
     f={x:s.pos.x,z:s.pos.z,cycle:0,fall:0,web:[]};
     if(m.spider){
       m.root.traverse(o=>{if(o.name==='Webbing')f.web.push(o)});
       if(m.gearFX.bow){
         const set=m.gearFX.bow;
         // The moving silk saddle must follow the actual bow nock.
         m.gearFX.bow=()=>set(f.draw||0)
       }
     }
     frames.set(m,f)
   }
   for(const [o,p,q,k] of m.rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(k)}
   m.root.scale.setScalar(1);
   return f
 }
 // One distance clock per creature. It keeps ticking through windups,
 // guards and reloads, so attacks never restart a gait or freeze the feet.
 function bodyTime(m,s,f,clip,phase,dt){
   const pos=globalThis.PlayEnvironment?.crew?.relative(s)?.pos||s.pos;
   const v=hypot(s.vel.x,s.vel.z),delta=hypot(pos.x-f.x,pos.z-f.z);
   f.x=pos.x;f.z=pos.z;
   const running=v>(f.gait==='run'?4.27:4.65);
   const gait=running?'run':'walk',step=v>.18&&!s.mountC&&!s.sleeping&&(s.airY||0)<.045&&s.state==='active';
   const stride=m.spider?Skitter.distance(gait):m.coil?GorgonCoil.distance(gait):
     m.id==='djinn'?(running?3.36:1.48):PlayRatIK.stride(v);
   if(step){
     const ahead=delta>max(.32,v*dt*2.5)?v*dt:min(v*dt*1.55,delta);
     const reverse=m.id==='djinn'&&s.vel.x*Math.sin(s.yaw)+s.vel.z*Math.cos(s.yaw)<-.22*v;
     f.cycle=(1+f.cycle+(reverse?-1:1)*ahead/stride)%1;
     f.gait=gait
   }else f.gait=null;
   if(clip==='guard')phase=.44+.062*sin(G.time*2.5);
   if(clip==='cast')phase=.33+.36*(1-sat(s.castT/.44));
   if(step)return [gait,f.cycle];
   if(clip==='jump'||moving(clip)||!Creatures.info(m.id,clip))return ['idle',f.cycle];
   return [clip,phase]
 }
 function place(o,p,q,x,y,z){
   o.position.set(x,y,z).applyQuaternion(q).add(p);
   o.quaternion.copy(q)
 }
 function stow(m,o,off,s){
   const spider=m.spider,torso=spider?spider.body:m.c.segs.torso;
   const p=torso.position,q=torso.quaternion,kind=(off?s.offDef:s.mainDef)?.wtype;
   const rat=m.id==='rat-king',long=!!s.mainDef?.spear;
   const H=SH.HANDLES[o.userData.handle],tip=o.userData.tip;
   if(spider){
     place(o,p,q,off?.056:-.097,off?.545:.619,-.515);
     if(off&&s.offDef?.shield)o.rotateX(-PI/2);
     else if(kind==='gun'||kind==='xbow')o.rotateY(-.74);
     else o.rotateX(PI/2).rotateZ(off?-.73:.69);
     return
   }
   const pack=m.gear.back?.106:0,depth=(rat?.46:.216)+pack;
   if(off&&s.offDef?.shield){
     place(o,p,q,0,.299,-depth);o.rotateY(PI)
   }else if(H&&tip>(off||SH.isKnife(o.userData.forge) ? .74 : 1.42)){
     place(o,p,q,0,.138,-depth-(off?.143:s.offDef?.shield?.106:0));
     o.rotateZ((off?1:-1)*(rat?1.24:.83)).translateY(.5*(H.length-H.socket-tip)*o.scale.y)
   }else if(off||kind==='wand'||/knife|dagger|pistol/.test(m.gear.main)){
     place(o,p,q,(off?1:-1)*(rat?.495:.268),.096,-.051);
     if(kind==='gun')o.rotateX(1.41);else o.rotateX(-2.59).rotateY(PI/2)
   }else{
     const layer=s.offDef?.shield?.106:0;
     place(o,p,q,long?-.26:-.139,long?.024:.292,-depth-layer);
     if(kind==='gun'||kind==='xbow')o.rotateZ(-.72).rotateX(-PI/2);
     else if(kind==='bow')o.rotateZ(.78).rotateY(PI);
     else o.rotateZ(long?-1.06:-.81).rotateY(PI/2)
   }
 }
 function seedWeapons(m,s,rest){
   const c=m.c,S=c.segs,king=m.id==='rat-king',main=c.weaponObj,off=c.offObj||c.focus;
   const shoulder=S.uArmR.position.clone().lerp(S.uArmL.position,.5);
   const aim=new Q().setFromAxisAngle(up,-s.yaw);
   const depth=king?.472:.226;
   for(const [o,b,isOff] of [[main,s.weaponObj,false],[off,s.offObj,true]]){
     if(!o)continue;
     o.visible=!!b&&b.visible!==false&&(!s.carry||isOff&&s.carry.type!=='log');
     if(!o.visible)continue;
     const d=isOff?s.offDef:s.mainDef;
     o.scale.setScalar(king?1.03:1);
     if((rest||isOff&&s.armed===false)&&d?.id!=='torch'){stow(m,o,isOff,s);continue}
     const bow=d?.wtype==='bow',flat=d?.wtype==='gun'||d?.wtype==='xbow';
     // Preserve the real aim, with grip positions tailored to each rib cage.
     const x=isOff?(king?.528:.32):bow?(s.drawing?.04:.18):king?-.511:-.29;
     const height=bow?(s.drawing?.057:-.121):flat?-.066:-.11;
     const reach=bow?(s.drawing?.612:depth+.239):depth+(flat?.167:.102);
     place(o,shoulder,S.torso.quaternion,x,height,reach);
     o.quaternion.copy(aim).multiply(b.quaternion);
     if(d?.wtype==='wand'&&s.castT>0)o.position.addScaledVector(forward,.14);
     if(d?.id==='torch')o.quaternion.identity()
   }
 }
 // The crew layer applies ship pitch and roll to the entire model after IK.
 // Work in the unbanked seat frame to avoid applying either rotation twice.
 function sailing(s,skill){
   if(s.rope!=null&&s.state==='active'&&s._ropePose){
     const local=p=>p.clone().sub(s.pos).setY(p.y-s.gyS).applyAxisAngle(up,-s.yaw);
     const o=s._ropePose;
     return {rope:true,R:local(o.haR),L:local(o.haL),ftL:local(o.ftL),ftR:local(o.ftR)}
   }
   if(!s.mountC||s.armed!==false||s.seat||skill||s.state!=='active'||!s.alive||
      s.combat.st!=='idle'||s.drawing||s.castT>0||s.swimming||s.sleeping||s.carry||
      s.grab||s.banding||s.working||s.rollU>=0||s.climbU>=0||s.frozen>0||s.crouch>.01)return;
   const a=globalThis.PlayEnvironment?.crew?.frame(s);
   if(!a?.helm||a.boat!==s.mountC)return;
   const row=a.boat.sp==='rowboat';
   if(!row&&!SH.SHIPS[a.boat.sp])return;
   const ride=s.ridePose();
   function local(p){
     const x=p.x-a.base.x,z=p.z-a.base.z;
     return new V(a.co*x-a.s*z,p.y-a.base.y,a.s*x+a.co*z)
   }
   return {row,R:local(ride.haR),L:local(ride.haL)}
 }
 function brace(m,helm){
   const c=m.c,S=c.segs,hip=S.torso.position;
   const pitch=helm.rope?.07:helm.row?.18+1.08*(helm.R.z-.35):m.id==='rat-king'?.33:.26;
   const lean=new Q().setFromAxisAngle(new V(1,0,0),pitch);
   // Lean at the waist, keeping the gaze level and the lower body attached.
   for(const part of [S.head,S.uArmL,S.fArmL,S.uArmR,S.fArmR,c.palmL,c.palmR]){
     if(!part)continue;
     part.position.sub(hip).applyQuaternion(lean).add(hip);
     if(part!==S.head)part.quaternion.premultiply(lean)
   }
   S.torso.quaternion.premultiply(lean)
 }
 function steer(m,helm,B,goals){
   for(const side of ['L','R']){
     if(goals[side])continue; // Leave a carried light in its original grip.
     const sign=side==='L'?1:-1,p=helm[side],point=B.local(p);
     const axis=helm.row?new V(-sign,.05,.08):new V(-sign*(p.y-1.05),sign*p.x,0);
     // A short arm or high shoulder can run out of reach on the return
     // stroke. Stop the grip there instead of lengthening either bone.
     const shoulder=B.local(m.c.segs['uArm'+side].position);
     shoulder.x=sign*B.span;shoulder.z+=B.slide+.055*B.sc;
     point.sub(shoulder).clampLength(0,B.natural+.066*B.sz).add(shoulder);
     goals[side]={point,axis:axis.normalize().applyQuaternion(B.inv)}
   }
   return goals
 }
 function palpGrip(m,helm){
   const {body,palps}=m.spider,inverse=body.quaternion.clone().invert();
   for(let i=0;i<2;i++){
     const sign=i?1:-1,node=palps[i],tip=new V(sign*.012,-.346,.56);
     const grip=helm[i?'L':'R'].clone();
     // The pedipalps sit well in front of the seat. Catch the oar along
     // its shaft, just outside the body, instead of curling under the jaws.
     if(helm.row)grip.x+=sign*.51;
     grip.sub(body.position).applyQuaternion(inverse).sub(node.position);
     node.quaternion.setFromUnitVectors(tip.normalize(),grip.normalize())
   }
 }
 function arms(m,s,id,t,phase,dt,rest,skill,grounded,helm){
   const c=m.c,off=c.offObj||c.focus;
   if(m.coil){
     PlayCoilIK.pose(m,globalThis.PlayEnvironment?.crew?.relative(s)||s,dt,grounded);
     Gorgon.sample(m,id,t,t*Creatures.info(m.id,id).seconds,dt)
   }else if(m.id==='rat-king'){
     LabKing.sample(m,id,t);
     PlayRatIK.pose(m,globalThis.PlayEnvironment?.crew?.relative(s)||s,dt,grounded,id,t);
     m.pack.visible=!helm?.rope;
     if(helm?.rope)for(const side of ['L','R']){
       const sign=side==='L'?1:-1,S=c.segs,thigh=S['thigh'+side],shin=S['shin'+side],foot=S['foot'+side];
       const hip=thigh.position,p=helm['ft'+side],knee=new V(),paw=new V();
       p.x=sign*.22;p.z-=.1;
       ik2(hip,p,.291,.268,new V(sign*.48,.05,1),knee,paw);
       thigh.quaternion.setFromUnitVectors(up,new V().subVectors(knee,hip).normalize());
       shin.position.copy(knee);shin.quaternion.setFromUnitVectors(up,new V().subVectors(paw,knee).normalize());
       foot.position.copy(paw)
     }
     if(skill?.id==='rat_swarm')m.swarm('attack',skill.u);
     else if(moving(id)&&s.combat.st!=='idle')m.swarm(s.combat.st==='block'?'guard':'attack',phase)
   }else{
     LabSpirit.sample(m,id,t,G.time);
     PlayDjinnMotion.pose(m,s,dt,grounded)
   }
   if(helm)brace(m,helm);
   m.animate?.(t,id);StudioArmory.pose(m,id,t);
   seedWeapons(m,s,rest);
   // The djinn calls the second socket a focus; the arm solver expects
   // offObj. Both names refer to the very same object for that solve.
   const alias=!!(c.focus&&!c.offObj);
   if(alias)c.offObj=c.focus;
   try{
     if(!rest){
       PlayGrips.pose(m,s,id,t,dt)
     }else{
       m.liveGrip=(_,B)=>{
         const goals=off&&s.offDef?.id==='torch'&&off.visible?
           {L:{point:B.local(off.position),axis:up.clone().applyQuaternion(B.inv)}}:{};
         return helm?steer(m,helm,B,goals):goals
       };
       try{StudioFit.pose(m,id,t)}finally{m.liveGrip=null}
       StudioHands.pose(m,id,t,{})
     }
   }finally{if(alias)c.offObj=null}
   HDKit.poseArmor(m);m.root.updateMatrixWorld(true);
   if(m.serpents){
     const crown=skill?.clip||id,u=skill?.u??t;
     if(skill&&id!==crown)m.expression(crown,u,G.time,dt);
     m.serpents.pose(crown,u,u*Creatures.info(m.id,crown).seconds,dt)
   }
   m.fitArmor?.();
   if(m.gear.legs||m.gear.feet)LowerGear.pose(m);
   m.cloth?.(id,t,dt)
 }
 // An arachnid has no human shoulder frame. Keep both pedipalps attached
 // through the silk harness and move the weapon by its model-space socket.
 function skitter(m,s,f,id,t,phase,dt,rest){
   const {spider,c}=m,main=c.weaponObj,off=c.offObj;
   const {st,dir,blockDir}=s.combat,p=sat(s.combat.t/max(.001,s.combat.dur||.001));
   const wind=st==='windup'?ease(p):st==='strike'?1-ease(2*p):0;
   const strike=st==='strike'?ease(2*p):st==='recover'&&s.combat.dur>.17?1-ease(p):0;
   const guard=st==='block',cut=dir==='left'?1:dir==='right'?-1:0;
   const low=dir==='down',high=dir==='up',load=wind+strike;
   Skitter.sample(m,id,t,t*Creatures.info(m.id,id).seconds,dt,{});
   // Studio's web fan follows its preview root. Only the local FX
   // renderer draws the actual hidden trap, fixed at the cast location.
   if(id==='cast')m.web('idle',0);
   const B=spider.body;
   if(moving(id)&&load>0){
     spider.animate('attack',phase,phase*1.22,dt);
     B.rotation.y+=.12*cut*(wind-strike)
   }
   const mounts=[main,off].filter(Boolean);
   for(const o of mounts){
     const aux=o===off,b=aux?s.offObj:s.weaponObj,d=aux?s.offDef:s.mainDef;
     o.visible=!!b&&b.visible!==false&&(!s.carry||aux&&s.carry.type!=='log');
     if(!o.visible)continue;
     if((rest||aux&&s.armed===false)&&d?.id!=='torch'){stow(m,o,aux,s);continue}
     const kind=d?.wtype;
     if(kind==='bow'||kind==='gun'||kind==='xbow'){
       const aim=new Q().setFromAxisAngle(up,-s.yaw);
       o.quaternion.copy(aim).multiply(b.quaternion);
       if(kind==='bow'){
         o.rotateZ(1.28);o.position.z+=.28*f.draw
       }
       continue
     }
     if(aux&&d?.shield){
       if(guard){
         o.position.x+=blockDir==='left'?.09:-.16;
         o.position.y+=blockDir==='up'?.246:.08;
         o.position.z+=.126
       }
       continue
     }
     if(kind!=='melee'||d.rod)continue;
     if(o.userData.spout&&st==='idle'){
       const amount=PlayCombat.pour(s);
       o.rotation.set(PI/2+.94*amount,0,0);
       o.position.z+=.175*amount;o.position.y+=.196*amount;
       continue
     }
     const pole=d.spear,big=!!d.twoH;
     const active=aux?!!s.atkLeft:!s.atkLeft||!s.dualOff();
     const action=active?load:0;
     const center=o.position.clone();
     const axis=new V(pole?.147:big?-.251:aux?-.102:.102,pole?.162:.888,pole?1:.623);
     if(!aux&&d.id==='shovel')axis.lerp(new V(.25,-.74,1),PlayCombat.dig(s));
     if(guard){
       axis.set(blockDir==='up'?1:blockDir==='down'?-.99:blockDir==='left'?.21:-.19,blockDir==='up'?.092:blockDir==='down'?-.152:.93,.195);
       center.y+=blockDir==='up'?.312:.087
     }else if(action){
       const pull=aux?1:-1;
       const ready=new V(cut*(pole?.66:.98)+(low?.3:0),high?.98:low?.116:.47,high?.18:cut?.519:1);
       const point=new V(-cut*(pole?.188:.427),high?-.155:.106,1);
       axis.lerp(ready,wind).lerp(point,strike);
       center.x+=(low?.292*pull:.166*cut)*wind-.066*cut*strike;
       center.z-=.209*wind;center.z+=.145*strike;
       center.y+=(high?.452:low?-.093:.125)*wind+.09*strike
     }
     // Long shafts pass the outside of the fangs in the chamber.
     if(pole){center.z=max(1.47,center.z);center.x-=.138}
     const y=axis.normalize(),x=forward.clone().applyQuaternion(new Q().setFromUnitVectors(up,y));
     if(cut)x.applyAxisAngle(y,cut*.91*action);
     o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));
     o.position.copy(center);
     const H=SH.HANDLES[o.userData.handle];
     const length=H?o.userData.tip:pole?1.52:big?1.24:.79,heel=H?H.length-H.socket:pole?.53:big?.29:.15;
     o.position.y=max(o.position.y,.101+o.scale.y*max(-length*y.y,heel*y.y))
   }
   const web=!!(main?.visible||off?.visible)&&!rest;
   for(const mesh of f.web)mesh.visible=web;
   m.root.updateMatrixWorld(true);if(web)m.refreshSilk?.()
 }
 function limbs(m,s){
   if(!s.missingS)return;
   const parts=m.c.segs;
   for(const name in parts)parts[name].visible=!s.missingS.has(name);
   for(const side of ['L','R']){
     const visible=!s.missingS.has('uArm'+side)&&!s.missingS.has('fArm'+side);
     if(m.hands)m.hands[side].root.visible=visible;
     if(m.spider)m.spider.palps[side==='R'?0:1].visible=visible
   }
 }
 function pose(m,s,clip,phase,dt,rebind=false){
   // A parked outfit must follow today's limbs and stance, even when frozen.
   if(rebind){
     const f=frames.get(m);
     if(f){f.ready=false;f.fall=0}
   }
   // Petrification holds the existing articulation, even on a moving
   // creature. A fresh model still needs one full pose to bind equipment.
   if(s.frozen>0&&s.alive&&frames.get(m)?.ready)return;
   const f=frame(m,s),c=m.c;
   const incapacitated=!s.alive||['dead','ragdoll','down','kd'].includes(s.state)||s.sleeping;
   const rest=incapacitated||s.carry||s.swimming||s.rollU>=0||s.banding||s.working||s.climbU>=0||s.rope!=null||(s.armed===false&&!PlayCombat.dig(s));
   let [id,t]=bodyTime(m,s,f,clip,phase,dt);
   const skill=action(s);
   if(skill&&s.combat.st==='idle'&&!s.drawing&&!s.swimming){
     if(skill.clip==='run'){
       // Show the outward bank on Tailwind. A stationary rat braces
       // instead of running in place when breaking a snare.
       if(skill.id==='wind_step'){id='run';t=skill.u}
       else if(!moving(id)){id='guard';t=skill.u}
     }else if(!moving(id)||m.spider){
       id=skill.clip;t=skill.u
     }
   }
   m.stridePhase=t;
   f.draw=rest||!s.drawing?0:sat(s.drawAmt||0);
   c.weaponObj?.userData.setDraw?.(f.draw);
   c.weaponObj?.userData.setLoaded?.(!rest&&s.loaded);
   const grounded=!incapacitated&&!s.mountC&&!s.swimming&&!s.grab&&s.rope==null&&
     !(s.rollU>=0||s.climbU>=0||s.airY>.03);
   const helm=sailing(s,skill);
   if(m.spider){
     if(helm?.rope){
       // An arachnid crawls directly up the ladder, turning back onto the deck at each end.
       const climb=SH.GALLEON.nest.y-SH.GALLEON.deck[0],h=s.rope*climb,weight=ease(min(h,climb-h)/1.1);
       id='walk';t=(h/(Skitter.distance(id)*.72))%1;
       m.root.rotation.x=-PI*.5*weight;m.root.position.set(0,.84*weight,.30*weight)
     }
     skitter(m,s,f,id,t,phase,dt,rest);
     if(helm&&!helm.rope)palpGrip(m,helm);
     PlaySpiderIK.pose(m,s,dt,grounded,id,t)
   }else arms(m,s,id,t,phase,dt,rest,skill,grounded,helm);
   const root=m.root;
   f.fall+=(Number(!!incapacitated)-f.fall)*(1-exp(-dt*11));
   if(f.fall>.001){
     root.rotation.z=(m.spider?.14:m.coil?.32:1.44)*f.fall;
     root.position.y+=(m.spider?-.235:m.coil?-.23:m.id==='rat-king'?.32:.16)*f.fall;
     if(m.coil||m.spider)root.scale.y=1-.53*f.fall
   }else if(s.rollU>=0){
     const tuck=sin(PI*sat(s.rollU))**2;
     root.rotation.x=(m.coil||m.spider?.155:.51)*tuck;
     root.scale.y=1-.363*tuck
   }else if(!helm&&(s.crouch>0||s.swimming)&&!(grounded&&m.id==='rat-king')){
     const tuck=s.swimming?.57:sat(s.crouch);
     root.scale.y=1-.184*tuck;
     if(!grounded)root.rotation.x=(m.coil||m.spider?.039:.124)*tuck
   }
   if(m.spider)for(const leg of m.spider.legs)leg.shadow.visible=!incapacitated&&!s.mountC&&!s.swimming&&s.rope==null&&s.airY<.04;
   limbs(m,s);f.ready=true
 }
 return {pose,cast}
})();

