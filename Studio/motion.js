'use strict';
/* Samples use clip time, race proportions and the Sunder attachment rig.
   HD bipeds use StudioGait for walk and run. Classic poses use Character.
   No simulation tick, sound, collision or network events are run here. */
window.LabMotion=(()=>{
 const {sin,cos,PI,abs,max,min}=Math,tau=PI*2;
 const clips=[
  {id:'idle',name:'Idle',seconds:4},
  {id:'walk',name:'Walk',seconds:1.2},
  {id:'run',name:'Run',seconds:.8},
  {id:'jump',name:'Jump',seconds:1.6},
  {id:'attack',name:'Attack',seconds:1.2},
  {id:'guard',name:'Guard',seconds:2.4},
  {id:'cast',name:'Cast',seconds:2.4},
  {id:'wave',name:'Wave',seconds:2.8}
 ];
 const unit=x=>max(0,min(1,x)),mix=(a,b,v)=>a+(b-a)*v;
 function ramp(a,b,u){const t=unit((u-a)/(b-a));return t*t*(3-2*t)}
 const pulse=(u,a,b,c,d)=>ramp(a,b,u)*(1-ramp(c,d,u));
 const point=new THREE.Vector3(),pole=new THREE.Vector3(),tip=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);

 // Constant-speed contact, then a cubic return matching the planted foot's
 // velocity at both ends of the swing. A trot adds a brief flight phase.
 function stride(ft,u,run){
  const contact=run?.325:.57,reach=run?.29:.233;
  const t=(u+(ft.side===1?.5:0))%1;
  const h=unit((t-contact)/(1-contact));
  const z=reach*(1-2*t/contact+2*h*h*(3-2*h)/contact);
  ft.cur.set(-ft.side*(run?.092:.115),0,z);
  ft.lift=(run?.315:.124)*sin(PI*h)**2*(1+.37*cos(PI*h));
 }
 function sample(model,id,phase){
  const c=model.c,J=c.joints,ft=c.feet;
  const u=unit(Number.isFinite(phase)?phase:0),a=tau*u,br=sin(a),sway=sin(a-.58);
  const running=id==='run',moving=running||id==='walk',jump=id==='jump';
  if(moving&&c.horse?.studioStride)model.strideDistance=c.horse.studioStride(running);
  if(moving&&model.enhanced&&!c.horse&&c.segs.footL&&c.segs.footR&&window.StudioGait?.supports(model.id)){
    return StudioGait.sample(model,id,u)
  }
  const w=c.wtype(),fists=w==='fists',isFrog=c.race==='frogfolk',isShield=c.hasShield();
  const two=!!c.mainDef?.twoH,dual=!!c.dualOff();
  const guarded=id==='guard',attack=id==='attack';
  const raise=guarded?pulse(u,.025,.235,.712,.98):0;
  const guard=raise*(.95+.05*cos(a*2));
  const wave=id==='wave'?pulse(u,0,.258,.75,.994):0;
  const cast=id==='cast'?pulse(u,0,.33,.637,.989):0;
  const thrust=id==='cast'?pulse(u,.402,.546,.706,.963):0;
  const breath=moving?.25*br:br;
  const raceShift=(c.race==='undead'?.042:c.race==='giant'?.011:.022);
  const speed=moving?(running?4.9:1.85):0;
  const stridePhase=(u-(running?.1625:.285))*tau;
  const stepPulse=cos(2*stridePhase);
  const wind=attack?pulse(u,0,.33,.33,.575):0;
  const follow=attack?pulse(u,.33,.575,.575,1):0;
  const force=attack?pulse(u,.30,.45,.49,.748):0;
  const action=attack?pulse(u,0,.20,.65,.999):0;
  const jumpT=unit((u-.235)/.466),arc=jump?4*jumpT*(1-jumpT):0;
  const load=jump?pulse(u,0,.151,.151,.235):0,land=jump?pulse(u,.701,.774,.774,1):0;
  const elevation=arc*(isFrog?.565:c.horse?.355:.416);
  const tuck=arc*arc;
  const clock=G.time;
  try{
   // The horse's tail and hovering spirits read the shared animation clock.
   G.time=c.horse?a/2.4:a/2;
   c.yaw=c.faceYaw=0;c.idleT=0;c.phase=a;c.gyS=c.groundY=0;
   c.vel.set(0,0,speed);c.airY=c.horse?elevation:0;
   c.crouch=(isFrog?.07:0)+load*.63+land*.52+guard*.37+wind*.19+follow*.132+cast*.106;
   c.lean.set(-.021*sway+.05*wave+.071*wind-.067*follow,
              0,.019+.018*breath+.096*land+.103*thrust-.082*cast-.048*wave);
   c.atkLean=.12*force;
   c.twist=-.082+.053*sway-.26*guard+.19*wave+.275*cast-.49*thrust;
   if(attack)c.twist+=.58*wind-.49*follow;
   if(attack&&w==='bow')c.twist=.48*action;
   c.pOff.set(raceShift*sway-.063*wind+.043*follow-.034*wave,
              .011*breath+(c.horse?0:elevation),.039*force-.041*load+.018*thrust);
   for(const f of ft){
    const sign=-f.side;
    f.t=1;f.lift=0;
    f.cur.set(sign*((isFrog?.165:.134)+.063*guard+.064*action+.039*cast),
               0,sign*(.035+.082*guard+.093*action+.051*cast));
    if(moving)stride(f,u,running);
    if(jump){
     f.lift=elevation+(sign>0?.228:.129)*tuck;
     f.cur.z+=tuck*(sign>0?.143:-.177);
     f.cur.x+=sign*tuck*(isFrog?.142:.057);
    }
   }
   if(moving){
    const roll=cos(stridePhase);
    c.crouch=0;
    c.twist=(running?.198:.128)*sin(stridePhase);
    c.lean.set((running?.058:.027)*roll,0,(running?.311:.089)+.015*stepPulse);
    c.pOff.x=(running?.032:.042)*roll;
    const pelvis=running?.808-.058*stepPulse:.829+.016*stepPulse;
    c.pOff.y=pelvis-.85+speed*.022+.03*min(speed/5,1)*(.5+.5*cos(a*2));
    c.pOff.z=0;
   }
   if(c.horse){
    const h=c.horse;
    h.mspd=h.speed=speed||(jump?arc*1.33:0);
    h.phase=moving?a:jump?jumpT*PI+.75:0;
    h.rYaw=h.myaw=h.graze=h.grazeTo=h.ear=0;h.grazeT=6;
   }
   const combat=c.combat;
   combat.st=guarded?'block':'idle';combat.dir='right';combat.blockDir='right';combat.t=0;combat.dur=1;
   if(attack){
    combat.st=u<.33?'windup':u<.575?'strike':'recover';
    combat.t=u<.33?u/.33:u<.575?ramp(.33,.575,u):(u-.575)/.425;
   }
   c.drawing=attack&&w==='bow';
   c.drawAmt=c.drawing?pulse(u,.095,.412,.458,.546):0;
   c.castT=w==='wand'&&(thrust>0||force>0)?1:0;c.combatT=0;
   c.pose(0);

   // A head turn is independent of shoulder rotation. Preserve the two
   // facial landmarks so both the game and studio pick the same axes.
   const yaw=moving?.037*br:.128*sway+.093*sin(2*a+.26)-.139*wave+.127*cast-.12*action;
   const nod=.036*breath+.036*sin(a*2-.6)-.12*arc-.106*cast+.087*land-.095*guard;
   for(const p of [J.headTop,J.face]){
    p.sub(J.neck).applyAxisAngle(c._rT,-nod).applyAxisAngle(up,yaw).add(J.neck);
   }
   // Keep the native attack path. Blend into the studio rest pose outside
   // of its contact interval. Every hand remains on a two-link IK chain.
   const native=attack?action:guard;
   const melee=w==='melee',twoGrip=two&&melee;
   const paired=twoGrip||w==='bow'||w==='xbow';
   for(const side of ['R','L']){
    const left=side==='L',sgn=left?1:-1;
    const sh=J['sh'+side],hand=J['ha'+side],elbow=J['el'+side];
    const held=left?!!c.offObj:!!c.weaponObj;
    const base=left?c.hL:c.hR;
    const swing=sgn*sin(stridePhase);
    const wide=isFrog?.158:c.wolf?.183:.129;
    let x=wide+.012*breath;
    let y=-.481+.018*breath,z=.094+.026*(left?sway:-sway);
    if(held){
     x=left&&isShield?.144:wide+.037;
     y=(left&&isShield?-.269:-.316)+.018*breath;
     z=(left&&isShield?.295:.229)+.016*br;
    }
    if(moving){
     x=running?.112:.101;
     y=(running?-.317:-.448)+(held?.104:0)+(running?.106:.061)*abs(swing)+.048*swing;
     z=(running?.125:.061)+(held?.122:0)+(held?.206:running?.313:.279)*swing;
    }
    x+=.114*arc+.079*load;
    y+=.267*arc+.123*land+.042*load;
    z+=.185*arc-.286*load+.211*land;
    // If both arms support an item the solver's paired targets take priority.
    if(paired){
      x=(base.x-sh.x)*sgn;
      y=base.y-sh.y+.012*breath*(1-native)+.074*arc;
      z=base.z-sh.z;
      if(w==='bow'&&attack){
       x=mix(left?-.05:.01,x,action);
       y=mix(left?-.19:-.54,y,action);
       z=mix(left?.36:.04,z,action);
      }
    }
    if(wave){
     const waving=(c.offObj||w==='bow')?!left:left;
     const high=(c.offObj && c.weaponObj) ? .156 : .368;
     const off=sin((u-.25)*tau*3.85);
     x=mix(x,waving?.206+.138*off:.061,wave);
     y=mix(y,waving?high+.033*cos(a*7.7):-.34,wave);
     z=mix(z,waving?.17:.213,wave)+(waving?.72:0)*wave*(1-wave);
    }
    if(cast||thrust){
     const casting=c.weaponObj?!left:left;
     x=mix(x,casting?.179:.236,cast);
     y=mix(y,casting?.306:-.064,cast);
     z=mix(z,casting?.203:.119,cast);
     x=mix(x,casting?-.078:.247,thrust);
     y=mix(y,casting?.077:-.165,thrust);
     z=mix(z,casting?.548:-.117,thrust);
    }
    point.set(sh.x+sgn*x,sh.y+y,sh.z+z);
    if(native&&!paired){
      if(left&&isShield){
       if(attack)tip.set(sh.x+.224,sh.y-.265,sh.z+.227-.124*force);
       else tip.set(sh.x-.062,sh.y-.066,sh.z+.444);
       point.lerp(tip,native);
      }else if(left&&!fists&&!dual&&attack){
       tip.set(sh.x+.126,sh.y-.245,sh.z+.15-.26*force);
       point.lerp(tip,native);
      }else if(w==='wand'&&!left){
       tip.set(sh.x-.09+.187*force,sh.y-.155+.237*wind+.215*force,sh.z+.196+.349*force);
       point.lerp(tip,native);
      }else point.lerp(base,native);
    }
    pole.set(sgn*(.56+.35*wave),-.69,-.515-.15*wave);
    ik2(sh,point,.28,.28,pole,elbow,hand);
    base.copy(hand);
   }
   if(c.weaponObj&&w!=='bow'&&w!=='xbow'&&!twoGrip){
    tip.set(-.323+.073*breath-.113*cast,.902+.053*br,.166+.067*br);
    if(moving)tip.set(-.24+.1*br,.85,.312+.235*sin(stridePhase));
    if(wave&&c.offObj)tip.lerp(point.set(-.24+.35*sin((u-.25)*tau*3.85),.83,.453),wave);
    tip.lerp(point.set(.015,.088,1),thrust);
    if(w==='wand')tip.lerp(point.set(.008,.151,1),force);
    c.bladeDir.lerp(tip.normalize(),w==='wand'?1:1-native).normalize();
   }
   // Retain the game preview's original pose. HD contacts are anchored
   // directly on the visible prop in StudioFit after orient().
   if(twoGrip&&!model.hands){
    const stick=1-max(cast,thrust,wave);
    const B=c.body,offset=c.bladeDir.clone().multiplyScalar((c.mainDef.offGrip||-.15)/B.arm);
    offset.addScaledVector(tip.subVectors(J.shR,J.shL),B.wide/B.arm-1);
    const anchor=J.haR.clone(),other=J.shL.clone().sub(offset);
    for(let i=0;i<4;i++)for(const shoulder of [other,J.shR]){
     tip.subVectors(anchor,shoulder).clampLength(0,.548);anchor.addVectors(shoulder,tip)
    }
    for(const side of ['R','L']){
     const left=side==='L',hand=J['ha'+side],base=left?c.hL:c.hR;
     point.copy(anchor);if(left)point.add(offset);
     point.lerp(hand,1-stick);
     if(left)point.z+=.72*stick*wave;
     pole.set((left?1:-1)*(.56+.35*wave),-.69,-.515-.15*wave);
     ik2(J['sh'+side],point,.28,.28,pole,J['el'+side],hand);base.copy(hand);
    }
   }
   if(dual&&c.bladeDirL)c.bladeDirL.lerp(tip.set(.302,.879,.28).normalize(),1-native).normalize();
   c.orient();
   return model;
  }finally{G.time=clock}
 }
 return {clips,sample};
})();
