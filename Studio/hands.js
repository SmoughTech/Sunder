'use strict';
window.StudioHands=(()=>{
 const T=THREE, V=T.Vector3,Q=T.Quaternion, up=new V(0,1,0), forward=new V(0,0,1),tau=Math.PI*2;
 const {sin,cos,min,max,sqrt}=Math,clamp=x=>min(1,max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c));
 const presets={Open:[5,1,0,2,4,68],Relax:[33,15,21,26,32,26],Fist:[99,95,96,96,93,1],Point:[82,0,90,93,94,17],Cast:[23,8,28,45,26,92],Grip:[92,75,78,79,82,4]};
 function attach(m){
   const a={};
   for(const s of ['R','L']){
    m.c['palm'+s]?.clear();
    a[s]=HandMesh.build(m,s)
   }
   return a
 }
 function pose(m,clip,t,data){
   const c=m.c,gear=m.gear,F=m.gearFX,def=F?.def||c.mainDef,w=def?.wtype,bow=w==='bow',
    a=t*tau,wave=clip==='wave'?pulse(t,.01,.258,.75,.994):0,cast=clip==='cast'?pulse(t,0,.33,.637,.989):0,
    thrust=clip==='cast'?pulse(t,.402,.546,.706,.963):0,hit=clip==='attack'?pulse(t,.025,.21,.72,.987):0,
    jump=clip==='jump'?pulse(t,0,.32,.58,.94):0;
   for(const s of ['R','L']){
    const h=m.hands[s],left=s==='L',sign=left?-1:1,arm=c.segs['fArm'+s],root=h.root,
     from=arm.position,dir=up.clone().applyQuaternion(arm.quaternion),
     size=m.handScale??sqrt(arm.scale.x*arm.scale.y),unit=size*.001,
     tip=c['palm'+s]?.position.clone()||from.clone().addScaledVector(dir,.28*arm.scale.y),
     wrist=h.frog?.228:F?.custom?.28:.268;
    if(c['palm'+s])dir.subVectors(tip,from).normalize();
    const waving=wave*((F?.custom||!(c.offObj||bow))===left?1:0),
     casting=cast*((F?.custom||!c.weaponObj)===left?1:0),
     magic=left&&F?.focus,contact=m.contacts?.[s];
    const grip=contact?(contact.weight??1):0,crowded=contact?.wide||0;
    const swing=sin(a+sign*1.42),breathe=sin(a+.56*sign);
    let values=presets.Relax.map((v,i)=>v+(i===0?2.5:1.55)*sin(a-i*.258+sign*.511)+(i===5?2*sin(a*2):0));
    const blend=(target,f)=>{if(f)values=values.map((v,i)=>v+(target[i]-v)*f)};
    if(h.id==='wolf-form'||h.id==='rat-king')blend([38,28,31,34,42,75],.65);
    if(h.id==='djinn')blend(presets.Cast,.62);
    if(clip==='walk'||clip==='run')blend([53,34,41,48,52,11],(clip==='walk'?.21:.78)+swing*.144);
    if(clip==='guard')blend(presets.Fist,.926+.048*breathe);
    if(jump)blend([13,7,11,12,18,78],jump);
    if(hit)blend(bow&&!left?[59,62,70,57,42,14]:left?[31,23,30,38,45,52]:presets.Fist,hit);
    if(waving)blend(h.id==='rat-king'?presets.Point:[8,2,1,4,8,60+10*sin(4*a)],waving);
    if(cast)blend(presets.Cast,casting||cast*.53);
    if(thrust)blend([12,0,4,12,17,95],thrust*(casting||.46));
    if(magic)blend([31,18,24,27,32,81],.89);
    if(grip){
      const wrap=contact.string?[53,58,66,48,36,13]:contact.support?[54,51,57,62,67,12]:presets.Grip;
      blend(wrap.map((v,i)=>v+([82,59,60,61,62,3][i]-v)*crowded),grip);
    }
    h.auto=values;
    const manual=data['fingers'+s];
    if(manual)blend(manual,clamp(manual[6]/100));
    h.current=values;h.grip=grip>.5;
    root.scale.set(sign*unit*h.width,unit*h.len,unit);
    // Transport the rest frame along the forearm. Roll about the finger
    // axis independently so a crossing arm never inverts a projected normal.
    const Y=dir.clone(),Z=new V(),X=new V(),matrix=new T.Matrix4();
    const transport=()=>{
      Z.set(sign,0,0).applyQuaternion(new Q().setFromUnitVectors(forward,Y));
      X.crossVectors(Y,Z).normalize()
    };
    root.position.copy(tip).addScaledVector(dir,(wrist-.28)*arm.scale.y);
    if(grip<1){
      const rest=(clip==='idle'||clip==='walk')?.23:.073;
      Y.lerp(new V(-sign*.068,-1,.07),rest*(1-waving)*(1-casting)*(1-hit)*(1-jump));
      if(waving)Y.lerp(new V(.286*sin(a*4),1,-.038),waving*.71);
      if(casting)Y.lerp(new V(-.09*sign,1,.21),casting*(.31+.415*thrust));
      if(magic)Y.lerp(new V(-.32*sign,.11,1),.76);
      Y.normalize();transport();
      Z.applyAxisAngle(Y,sign*((magic?1.39:-.154)+jump*.21-1.28*max(waving,casting)));
      X.crossVectors(Y,Z).normalize();
      root.quaternion.setFromRotationMatrix(matrix.makeBasis(X,Y,Z))
    }
    if(grip){
     root.position.copy(contact.position);
     if(grip===1)root.quaternion.copy(contact.rotation);else root.quaternion.slerp(contact.rotation,grip)
    }
    const fore=up.clone().applyQuaternion(arm.quaternion);
    if(!grip){
      Y.copy(up).applyQuaternion(root.quaternion);
      const angle=Y.angleTo(fore);
      if(angle>1.07)root.quaternion.premultiply(new Q().identity().slerp(new Q().setFromUnitVectors(Y,fore),1-1.07/angle))
    }
    const manualWrist=data['wrist'+s];
    if(manualWrist){
      const [x,y,z]=manualWrist,r=Math.PI/180;
      root.quaternion.multiply(new Q().setFromEuler(new T.Euler(x*r,sign*y*r,sign*z*r,'YXZ')))
    }
    if(h.cuff){
      const reference=fore.applyQuaternion(root.quaternion.clone().invert());
      reference.x*=sign;
      h.cuff.quaternion.identity().slerp(new Q().setFromUnitVectors(up,reference),.75)
    }
    h.update(values,h.grip)
   }
 }
 return {attach,pose,presets}
})();
