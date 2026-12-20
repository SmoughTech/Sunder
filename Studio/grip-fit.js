'use strict';
// Studio-only character posing. All coordinates below belong to the local
// chest frame, with its origin midway between the two animated shoulders.
window.StudioFit=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,v=(x=0,y=0,z=0)=>new V(x,y,z);
 const {min,max,sin,cos,abs,PI,sqrt,hypot}=Math,TAU=2*PI;
 const up=v(0,1,0),down=v(0,-1,0),front=v(0,0,1),side=v(1,0,0);
 const clamp=(x,l=0,h=1)=>max(l,min(h,x)),ease=t=>clamp(t)**2*(3-2*clamp(t)),pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
 const frame=(x,y,z)=>new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 const downQ=new Q().setFromAxisAngle(front,PI),forwardQ=frame(v(-1,0,0),front,up);
 const swordLike=new Set(['sword','cutlass','dagger','obsidian_dagger','stone_knife','flint_knife','crescent','greatsword']);
 const painted=new Set(['sig-dwarf','sig-werewolf']);
 // Half-width and depth of the occupied torso, measured from the shoulder line.
 // The outer lip of the collar and individual insignia are excluded.
 const shells={
   gorgon:[.211,.207],human:[.23,.224],elf:[.192,.193],dwarf:[.385,.316],halfling:[.174,.172],
   centaur:[.263,.235],orc:[.371,.33],goblin:[.127,.14],giant:[.477,.441],
   troglodyte:[.317,.289],reptilian:[.216,.207],frog:[.264,.234],undead:[.152,.136],
   vampire:[.206,.197],werewolf:[.23,.224],'wolf-form':[.407,.367],
   djinn:[.231,.224],'rat-king':[.437,.472]
 };
 function profile(m){
   const id=Wardrobe.base(m.id),{gear,gearFX:F}=m,rep=StudioArmory.base(gear),d=F.def;
   let key=rep.main||'';
   if(d?.metal&&key.startsWith(d.metal+'_'))key=key.slice(d.metal.length+1);
   if(key==='battleaxe')key='axe';
   if(gear.main==='crescent'||gear.main==='key')key=gear.main;
   const kind=d?.wtype,flat=kind==='xbow'||kind==='gun',long=!!d?.twoH,great=key==='greatsword',pole=key.endsWith('spear');
   const [W,D]=shells[id],bare=['plain','rags'].includes(gear.outfit);
   const delta=bare?.027:0;
   const size=m.c.segs.torso.scale;
   if(painted.has(gear.main)&&m.c.weaponObj?.children[0])m.c.weaponObj.children[0].rotation.y=0;
   return {id,key,kind,flat,long,great,pole,W:W-delta*size.x,D:D-delta*size.z,shield:F.strap||gear.off==='sig-shield',bare}
 }
 function motion(clip,t){
   const move=clip==='walk'||clip==='run',jog=clip==='run',a=TAU*t,stride=a-(jog?.1625:.285)*TAU;
   const jump=clip==='jump'?pulse(t,.08,.41,.56,.88):0;
   const guard=clip==='guard'?pulse(t,.025,.235,.712,.98):0;
   const wave=clip==='wave'?pulse(t,0,.25,.745,.998):0;
   const cast=clip==='cast'?pulse(t,0,.33,.637,.989):0;
   const thrust=clip==='cast'?pulse(t,.402,.546,.706,.963):0;
   const wind=clip==='attack'?pulse(t,0,.30,.33,.55):0;
   const arc=clip==='attack'?pulse(t,.3,.565,.625,.994):0;
   const hit=clip==='attack'?pulse(t,.31,.466,.538,.79):0;
   const draw=clip==='attack'?pulse(t,.095,.412,.458,.546):0;
   const bob=move?.018*cos(2*stride):.009*sin(a);
   return {move,jog,jump,guard,wave,cast,thrust,wind,arc,hit,draw,bob,a,swing:move?sin(stride)*(jog?1:.59):0}
 }
 function space(m,P){
   const s=m.c.segs,rot=s.torso.quaternion,inv=rot.clone().invert();
   const mid=s.uArmL.position.clone().lerp(s.uArmR.position,.5);m.fitOrigin=mid;
   const world=p=>p.clone().applyQuaternion(rot).add(mid);
   const local=p=>p.clone().sub(mid).applyQuaternion(inv);
   const a=s.uArmR,f=s.fArmR,sc=f.scale.x,sz=sqrt(sc*f.scale.y);
   const natural=a.position.distanceTo(f.position)+.28*f.scale.y;
   const W=P.W,D=P.D,L=natural/.56,hand=sz*m.hands.R.width;
   const rootSpan=.5*a.position.distanceTo(s.uArmL.position);
   const span=max(rootSpan,W*.895+sc*(P.bare?.009:.034));
   const broad=clamp((W/natural-.41)*2.8);
   const slide=max(0,D-.435*natural)*.54;
   return {rot,inv,world,local,span,W,D,sc,sz,hand,L,natural,broad,slide}
 }
 // Local X is the broad graphic direction on the vertical models. Transport
 // it from body forward so roll stays continuous through a vertical pose.
 function upright(axis,turn){
   const y=axis.normalize(),x=front.clone().applyQuaternion(new Q().setFromUnitVectors(up,y));
   x.applyAxisAngle(y,turn);return frame(x,y,v().crossVectors(x,y).normalize())
 }
 function facing(direction){
   const z=direction.normalize(),x=v().crossVectors(up,z).normalize();
   return frame(x,v().crossVectors(z,x),z)
 }
 function plan(m,P,B,M){
   const {gear,c,gearFX:F}=m,prop=c.weaponObj,aux=c.offObj||c.focus;
   const {W,D,L,sc,sz,hand,span,broad,slide}=B,{key,kind,long,great,pole,flat}=P;
   const {guard:g,jump:j,wind:w,arc:a,hit:h,cast,thrust,wave,bob,swing,draw}=M;
   const contacts={};
   const bind=(s,point,axis,extra={})=>contacts[s]={point,axis:axis.clone().normalize(),...extra};
   const place=(node,p,q)=>{node.position.copy(B.world(p));node.quaternion.copy(B.rot).multiply(q)};
   const high=D+.177*sz+.008*broad;
   const rise=bob+.089*g+.084*j+.046*w-.037*a;
   if(prop&&gear.main){
    const sig=gear.main.startsWith('sig-');
    const design=gear.main;
    const val=prop.scale.y;
    const k=great?max(val,hand*.935):val;
    if(great)prop.scale.multiplyScalar(k/val);
    if(prop.userData.spout){
     const angle=.94*h,center=v(-span-.114*sz,(-.338+.151*h+bob)*L,max(D+.092*sz,.293*L)+.158*L*h);
     const q=new Q().setFromAxisAngle(side,PI/2+angle);
     place(prop,center,q);bind('R',center,up.clone().applyQuaternion(q))
    }else if(kind==='bow'){
     const center=v((span+.084*sz)*(1-draw)+.167*sz*draw+.04*sz*j,(-.235+rise+.196*draw+.107*g)*L,max(.296*L,D+.103*sz)+(.193*draw+.027*g+.056*swing)*L);
     // Carry the longbow higher on short legs. Lift the grip throughout the
     // stride so the lower limb clears the floor even at maximum knee bend.
     if(M.move&&m.gait&&key==='longbow')center.y+=k*(P.id==='dwarf'?.097:P.id==='goblin'?.082:0);
     const axis=v(.166+.042*swing,1,.062+.035*cast-.048*draw).normalize();
     const q=new Q().setFromUnitVectors(up,axis).multiply(new Q().setFromAxisAngle(up,-.31+1.57*draw));
     const p=center.clone().sub(v(0,-.019,.005).multiplyScalar(k).applyQuaternion(q));
     if(!F.line)prop.traverse(o=>{if(o.isLine&&o.geometry?.attributes.position.count===3)F.line=o.geometry.attributes.position});
     const animate=F.bow||prop.userData.setDraw;
     if(animate)animate(draw*min(.86,.795*sz/k));
     if(draw>0){
       const back=v(0,0,F.line?F.line.getZ(1):-.466*draw).multiplyScalar(k).applyQuaternion(q);
       p.z=max(p.z,D+.155*sz-back.z);
       const pt=p.clone().add(back);
       bind('R',pt,axis,{string:true,weight:ease(draw/.87)})
     }
     place(prop,p,q);bind('L',center.copy(p).add(v(0,-.019,.005).multiplyScalar(k).applyQuaternion(q)),axis);
    }else if(flat){
     const z=v(long?1.67-.46*h:.14-.168*h,long?-.294+.26*g+.39*h:-.426+.286*g+.46*h,1).normalize();
     const q=facing(z),y=up.clone().applyQuaternion(q);
     const center=v(long?-.142*sz:-span-.071*sz,(-.245+rise+.105*h)*L,D+.099*sz+(.015+.033*h-.018*swing)*L);
     const local=kind==='xbow'?v(0,-.044,-.083):v(0,-.047,0);
     const origin=center.clone().sub(local.multiplyScalar(k).applyQuaternion(q));
     place(prop,origin,q);bind('R',center,y);
     if(long){
       const point=origin.clone().add(v(0,-.028,kind==='xbow'?.15:.245).multiplyScalar(k).applyQuaternion(q));
       bind('L',point,z,{support:true})
     }
    }else if(long){
     const forward=pole?.17:.306;
     const axis=v(pole?.89:-.773,great?.87:pole?.47:.65,forward);
     axis.x+=.049*swing+.042*j;axis.y+=.029*sin(M.a)+.086*g;axis.z+=.05*swing;
     if(pole){
       axis.lerp(v(.76,.37,.52),w*.64);
       axis.lerp(v(.868,.211,.486),max(h,a*.77,g*.53,thrust*.6))
     }else{
       axis.lerp(v(-.54,1,.207),w);
       axis.lerp(v(-.555,.512,.678),h);
       axis.lerp(v(-.512,.446,.63),a);
       axis.lerp(v(-.625,.804,.316),max(g,cast*.53))
     }
     axis.normalize();
     const roll=great?-.346:-.21,orientation=upright(axis,roll);
     const heavy=design==='sig-orc';
     const separation=great?clamp(.14*hand/k,.126,.158):pole?(sig?.45:clamp(.335*hand/k,.28,.419)):heavy?.304:.275;
     const r=great?-.098+separation*.5:pole?(sig?0:.006):heavy?.01:.19;
     const l=r+(pole?separation:-separation);
     const separationZ=abs(l-r)*k*axis.z;
     const center=v((-.025-.052*w+.058*a+.038*j+.018*swing)*sz,
       (-.203+rise+.06*g+.043*h+.018*cast)*L,
       high+.43*separationZ+(.011+.014*h+.011*g+.012*cast)*L);
     const origin=center.clone().addScaledVector(axis,-(r+l)*.5*k);
     place(prop,origin,orientation);
     bind('R',origin.clone().addScaledVector(axis,r*k),axis);
     bind('L',origin.clone().addScaledVector(axis,l*k),axis)
    }else{
     const sword=swordLike.has(key),wand=kind==='wand',small=key.includes('knife')||key.includes('dagger'),tool=key==='fishing_rod'||key==='hoe'||key==='shovel';
     const action=max(h,thrust),raise=max(g,.65*cast,w);
     const axis=v(sword?-.102:wand?-.16:-.198,1,small?.533:wand?.287:tool?.612:.482);
     axis.x+=.019*sin(M.a);axis.z+=.08*swing;
     axis.lerp(v(-.43,.97,.245),w).lerp(v(.173,.871,.362),g);
     axis.lerp(v(.452,.638,.653),a).lerp(v(.32,.572,.735),action);
     if(wave&&gear.off)axis.x+=.196*sin(M.a*4)*wave;
     axis.normalize();
     const angle=sword?-.396:wand||key==='key'?-1.33:-.267;
     const q=upright(axis,angle+.052*sin(M.a));
     const x=span+.094*sz;
     const center=v(-x+sz*(.068*g+.027*cast+.142*a+.043*action-.09*w-.065*j),
       (-.318+bob+.157*raise+.085*j+.041*a+.112*action+.035*wave+.04*abs(swing))*L,
       max(.266*L,D+.019*sz)+(.116*raise+.099*a+.107*action-.06*w-.099*swing)*L);
     const reach=D+.15*sz;
     center.z=max(center.z,reach*ease((W+.14*sz-abs(center.x))/(.175*sz)));
     const shift=design==='sig-frog'?-.049:sig||key==='key'||key==='crescent'?0:key==='club'?.015:wand?-.015:small?-.026:tool?-.012:-.04;
     place(prop,center.clone().addScaledVector(axis,-shift*k),q);
     bind('R',center,axis)
    }
   }
   if(aux&&gear.off&&!F.focus){
     const k=aux.scale.y,guard=max(g,.224*h);
     if(P.shield){
       const center=v(span+.12*sz-.092*guard*sz,(-.25+bob+.139*g+.076*j)*L,max(D+.124*sz,.32*L)+(.112*guard+.034*swing)*L);
       const q=facing(v(.674-.51*guard,.044+.043*swing,1)),axis=up.clone().applyQuaternion(q);
       place(aux,center.clone().addScaledVector(front.clone().applyQuaternion(q),F.strap?.056*k:0),q);bind('L',center,axis)
     }else{
       const lantern=gear.off==='lantern',axis=v(.152,1,.13).normalize();
       const point=v(span+.154*sz,(-.284+bob+.07*j+(lantern?.038:.078)*guard)*L,max(D+.082*sz,.285*L)+.054*L*swing);
       if(lantern){
         const q=new Q().setFromAxisAngle(up,.23+.112*swing);place(aux,point.clone().addScaledVector(up,-.041*k),q);
         bind('L',point,side.clone().applyQuaternion(q),{loop:true})
       }else{
         place(aux,point,upright(axis,-.317));bind('L',point,axis)
       }
     }
   }
   return contacts
 }

 // Disc clearance around an elliptical section. Wrap the elbow around the
 // outside, then constrain the line of the forearm, including the cuff.
 function clear(p,sign,B,r,lower){
   const W=B.W+r,D=B.D+r;
   const x=p.x*sign,z=p.z;
   if(!lower&&z<D*.58){
     const minX=W*sqrt(max(.02,1-(max(0,z)/D)**2));
     if(x<minX)p.x=sign*minX;
   }else if(x<W){
     const minZ=D*sqrt(max(.001,1-(clamp(x/W))**2));
     if(z<minZ)p.z=minZ
   }
 }
 function joint(sh,wr,A,B,sign,geo,r,paired){
   const line=wr.clone().sub(sh),len=max(.001,line.length());
   line.divideScalar(len);
   const pole=v(sign*(paired?.94:.61),-1,-.335);
   // The elbow lies on a circle normal to the shoulder-wrist vector.
   // Clip that circle against the tangent half-space visible from the
   // wrist. Keeping both ends outside that plane clears the entire arm.
   const x=clamp(.5*(len+(A*A-B*B)/len),.39*len,.61*len);
   const mid=sh.clone().addScaledVector(line,x);
   pole.projectOnPlane(line).normalize();
   const radius=sqrt(max(.0016*geo.L*geo.L,A*A-x*x));
   const el=mid.clone().addScaledVector(pole,radius);
   const wx=geo.W+r, wz=geo.D+r*.91;
   const u=wr.x*sign/wx,h=wr.z/wz;
   const tangent=max(0,Math.atan2(h,u)-Math.acos(min(1,1/max(.01,hypot(u,h)))));
   const normal=v(sign*cos(tangent)/wx,0,sin(tangent)/wz);
   const need=1-normal.dot(mid),overlap=need-normal.dot(pole)*radius;
   if(overlap>0){
     const orth=normal.clone().projectOnPlane(line);
     const norm=max(.59/geo.L,orth.length());
     orth.normalize();
     const height=clamp(need/norm,-radius,.245*geo.L);
     const arc=pole.clone().projectOnPlane(orth);
     if(arc.lengthSq()<.001)arc.copy(down).projectOnPlane(line).projectOnPlane(orth);
     const y=sqrt(max(0,radius*radius-height*height));
     el.copy(mid).addScaledVector(orth,height).addScaledVector(arc.normalize(),y);
     const loss=1-normal.dot(el);
     if(loss>0)el.addScaledVector(normal,loss/normal.lengthSq());
   }
   return el
 }
 function pose(m,clip,t){
   const c=m.c,S=c.segs,P=m.fitProfile||(m.fitProfile=profile(m)),B=space(m,P),M=motion(clip,t);
   const {W,D,L,hand,sz,sc,slide,span,world,rot}=B;
   const goals=plan(m,P,B,M);
   for(const s of ['R','L']){
    const sign=s==='R'?-1:1,handMesh=m.hands[s],contact=goals[s],upper=S['uArm'+s],fore=S['fArm'+s];
    const oldSh=B.local(upper.position),oldEl=B.local(fore.position);
    const tip=c['palm'+s]?.position.clone()||fore.position.clone().addScaledVector(up.clone().applyQuaternion(fore.quaternion),.28*fore.scale.y);
    const oldTip=B.local(tip);
    const shoulder=oldSh.clone();shoulder.x=sign*span;shoulder.z+=slide;
    if(contact){
      const weight=contact.weight??1;
      const lean=clamp((contact.point.z-D-.026*sz)/(.209*sz));
      shoulder.z+=weight*(.036*sc*lean+.019*sc*B.broad+(P.long?.018:0)*sz);
      shoulder.x-=sign*weight*(.009+.023*B.broad)*sc*lean;
    }
    const length=handMesh.frog?.228:m.gearFX.custom?.28:.268;
    const A=upper.position.distanceTo(fore.position),F=length*fore.scale.y;
    // Include the exposed forearm at the elbow, even with no steel cuff.
    const radius=(P.bare?.078:.084)*sc;
    const gap=shoulder.clone().sub(oldSh);
    const freeEl=oldEl.clone().add(gap);
    const freeTip=oldTip.clone().add(gap);
    clear(freeEl,sign,B,radius,false);
    const offset=freeEl.clone().sub(oldEl).sub(gap);
    freeTip.add(offset);
    if(!contact||contact.weight<1){
      if(freeTip.z<D&&freeTip.x*sign>.004&&freeTip.y<.02)freeTip.x=sign*max(sign*freeTip.x,W+.094*sc);
      if(freeTip.z>=D||freeTip.x*sign<.004)clear(freeTip,sign,B,.085*sc,true)
    }
    const idleDirection=freeTip.clone().sub(freeEl).normalize();
    const freeWrist=freeEl.clone().addScaledVector(idleDirection,F);
    let wrist=freeWrist.clone(),el=freeEl.clone();
    if(!contact&&wrist.z>0){clear(wrist,sign,B,radius,true);el=joint(shoulder,wrist,A,F,sign,B,radius,false)}
    if(contact){
     const p=contact.point,weight=contact.weight??1;
     const axis=contact.axis.clone().multiplyScalar(-sign);
     const wide=clamp((['key','sig-undead','sig-orc','sig-dwarf'].includes(m.gear.main)&&s==='R'?.83:.045)+(1/sz-1)*1.44+(handMesh.dead?.3:0));
     contact.wide=wide;
     const height=(73+17*wide)*.001*sz*handMesh.len,depth=(30.5+10*wide)*.001*sz,reach=hypot(height,depth);
     const guess=p.clone().sub(shoulder);
     // Bias the grip toward the outside of the chest rather than aiming
     // straight at a shoulder behind it.
     guess.x-=sign*.063*sc;guess.y+=.161*L;guess.z=max(.15,guess.z-.101*L);
     const constrained=!P.long&&s==='R';
     const guide=front.clone().applyQuaternion(new Q().setFromUnitVectors(up,contact.axis));
     const approach=guess.projectOnPlane(axis);
     if(constrained)approach.addScaledVector(guide,.169*sz);
     if(approach.lengthSq()<.0001)approach.copy(front).projectOnPlane(axis);
     approach.normalize();
     const probe=v();
     for(let i=0;i<3;i++){
      wrist.copy(p).addScaledVector(approach,-reach);
      el=joint(shoulder,wrist,A,F,sign,B,radius,P.long);
      if(i<2){
       probe.subVectors(p,el).projectOnPlane(axis);
       if(constrained)probe.addScaledVector(guide,.15*sz);
       if(probe.lengthSq()>.002)approach.lerp(probe.normalize(),.39).normalize()
      }
     }
     const y=approach.applyAxisAngle(axis,-Math.atan2(depth,height));
     const z=v().crossVectors(axis,y).normalize();
     // Keep the wrist within its comfortable arc. Pivot around the graphic
     // contact center and re-evaluate the elbow instead of drifting off it.
     const tilt=new Q(),dir=v();
     for(let i=0;i<3;i++){
      dir.subVectors(wrist,el).normalize();
      const angle=y.angleTo(dir);
      if(angle<.99)break;
      tilt.identity().slerp(new Q().setFromUnitVectors(y,dir),min(.78,1-.99/angle));
      y.applyQuaternion(tilt);z.applyQuaternion(tilt);axis.applyQuaternion(tilt);
      wrist.copy(p).addScaledVector(y,-height).addScaledVector(z,-depth);
      el=joint(shoulder,wrist,A,F,sign,B,radius,P.long)
     }
     contact.rotation=rot.clone().multiply(frame(axis,y,z));
     if(weight<1){
       wrist.lerp(freeWrist,1-weight);
       el=joint(shoulder,wrist,A,F,sign,B,radius,true)
     }
     contact.position=world(wrist);
    }
    const u=el.clone().sub(shoulder),f=wrist.clone().sub(el);
    upper.position.copy(world(shoulder));fore.position.copy(world(el));
    upper.scale.y*=u.length()/max(.01,A);fore.scale.y*=f.length()/max(.01,F);
    const armDir=u.normalize(),lowerDir=f.normalize();
    const poseRot=(axis,d,rest)=>rot.clone().multiply(new Q().setFromUnitVectors(axis,d)).multiply(rest);
    upper.quaternion.copy(poseRot(down,armDir,downQ));
    fore.quaternion.copy(poseRot(front,lowerDir,forwardQ));
    const end=world(el.clone().addScaledVector(lowerDir,.28*fore.scale.y));
    if(c['palm'+s])c['palm'+s].position.copy(end);
    if(s==='L'&&m.gearFX.focus)(c.offObj||c.focus)?.position.add(end.clone().sub(tip));
   }
   m.handScale=sz;m.contacts=goals;
 }
 return {pose}
})();
