/* Sunder | Djinn preview. Atlas coordinates use +Z toward the viewer.
   Every sample starts in local space and reconstructs the pose from phase. */
window.LabSpirit=(()=>{
 'use strict';
 const T=THREE, V=T.Vector3, Q=T.Quaternion, E=T.Euler;
 const {sin,cos,PI,min,max}=Math, tau=PI*2;
 const durations={idle:4,walk:1.2,run:.8,jump:1.6,attack:1.2,guard:2.4,cast:2.4,wave:2.8};
 const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
 const ramp=(x,a,b)=>smooth((x-a)/(b-a));
 const raised=(x,a,b,c,d)=>ramp(x,a,b)*(1-ramp(x,c,d));
 const rot=(x,y,z,order='YXZ')=>new Q().setFromEuler(new E(x,y,z,order));
 const zero=new V(), forward=new V(0,0,1);
 const restBlade=new T.Object3D();
 orientTo(restBlade,zero,new V(-.32,.94,.12),forward);
 const baseL=new V(.495,.296,.295),baseR=new V(-.462,.142,.179),grip=new V(-.416,.158,.258);
 // Bake the neutral arm frames once. Transport each frame along its limb,
 // keeping the bracer from twisting suddenly as a wrist passes the camera axis.
 function restArm(side,target){
  const sh=new V(side*.224,.485,0),el=new V(),ha=new V();
  const f=(a,b)=>{
   const seg=new T.Object3D();orientTo(seg,a,b,forward);
   return {vec:b.clone().sub(a).normalize(),base:seg.quaternion};
  };
  ik2(sh,target,.28,.28,new V(side*.66,-.8,-.74),el,ha);
  return [f(sh,el),f(el,ha)];
 }
 const leftRest=restArm(1,baseL),rightRest=restArm(-1,baseR),gripRest=restArm(-1,grip);
 // Keep the streamers, sparks and glow on one travelling curve. The waist
 // stays attached while the lower plume follows a delayed bank. Sample the
 // curve by height, so trigonometry is independent of the mesh resolution.
 function makeWake(tail){
  const layers=[],glow=[],up=new V(),advance={value:0};
  const rows=96,curve=new Float32Array((rows+1)*3);
  let sparks,active=false;
  tail.traverse(o=>{
   if(o.isInstancedMesh)sparks=o;
   else if(o.isSprite)glow.push([o.position,o.position.clone()]);
   else if(o.isMesh&&o.material.isShaderMaterial){
    const pos=o.geometry.attributes.position,m=o.material;
    layers.push([pos,pos.array.slice()]);pos.setUsage(T.DynamicDrawUsage);
    o.frustumCulled=false;
    // A whole turn per cycle moves the helix downstream without reversing
    // direction or introducing a seam when the preview loops.
    m.uniforms.advance=advance;
    m.fragmentShader=m.fragmentShader.replace('uniform float clock;','uniform float clock,advance;')
      .replace('-1.4*t+','-1.4*t-advance+').replace('-clock*1.52+','-clock*1.52-advance+');
   }
  });
  function offset(src,i,out){
   const row=min(rows-.00001,max(0,-src[i+1]*rows/.973)),j=Math.floor(row),f=row-j;
   for(let a=i,k=j*3;a<i+3;a++,k++)out[a]=src[a]+curve[k]+f*(curve[k+3]-curve[k]);
  }
  const v=new Float32Array(3);
  return (a,speed,y)=>{
   if(!speed){
    if(active){
     for(const [pos,rest] of layers){pos.array.set(rest);pos.needsUpdate=true}
     for(const [position,rest] of glow)position.copy(rest);
     advance.value=0;active=false;
    }
    return;
   }
   active=true;advance.value=a*(speed===1?2:1);
   up.set(0,1,0).applyQuaternion(tail.parent.quaternion.clone().invert());
   for(let j=0,k=0;j<=rows;j++){
    const u=j/rows,weight=u*u,lag=a-3.44*u;
    const dx=u*speed*(.129*sin(lag)+.032*sin(lag*2-.51));
    const dz=weight*speed*(-.442+.053*cos(lag+.6));
    // Hold the mist near the floor as the torso climbs and pitches forward.
    const dy=(weight*(.037-y+.973*up.y)-dx*up.x-dz*up.z)/up.y;
    curve[k++]=dx;curve[k++]=dy;curve[k++]=dz;
   }
   for(const [pos,rest] of layers){
    for(let i=0;i<rest.length;i+=3)offset(rest,i,pos.array);
    pos.needsUpdate=true;
   }
   for(const [position,rest] of glow){
    rest.toArray(v);offset(v,0,v);position.fromArray(v);
   }
   // updateVortex rebuilds the spark transforms from scratch each sample.
   const matrix=sparks.instanceMatrix.array;
   for(let i=12;i<matrix.length;i+=16)offset(matrix,i,matrix);
  };
 }
 function create(id='djinn',gear={}){
  const root=new T.Group(),armored=!!gear.armor,armed=gear.main==='crescent';
  const c=new Character({scene:root,preview:true,race:'djinn',team:'civ',skin:0x395dbe,hairStyle:0,beard:false,equip:{}});
  for(const part of Object.values(c.segs))part.clear();
  const add=(name)=>{const g=new T.Group();g.name=name;root.add(g);return g};
  c.palmL=add('Left hand');c.palmR=add('Right hand');
  const k={...Celestial.palette,armored};
  // The original portrait matches the grip to the armor preset. Here the
  // closed hand is selected independently of the chest and the bare wrist.
  if(armored===armed)djinnBody(c,k);
  else{
   djinnBody({segs:c.segs,palmL:c.palmL},k);
   djinnBody({segs:{},palmR:c.palmR},{...k,armored:armed});
  }
  djinnHead(c,k);
  if(armored)djinnArmor(c,k);
  c.focus=gear.off?add(gear.off==='orb'?'Sun orb':'Ember'):null;
  let light=null;
  if(c.focus){
   djinnProps(c,{...k,armored:gear.off==='orb'});
   light=new T.PointLight(0xff9a29,.72,.68,2);c.focus.add(light);
  }
  c.weaponObj=armed?add('Crescent'):null;
  if(armed)djinnProps({weaponObj:c.weaponObj},{...k,armored:true});
  djinnVortex(c,k);
  const tail=c.segs.torso.children[c.segs.torso.children.length-1];
  const bounce=new T.PointLight(0x5d83ff,.92,1.1,2);bounce.position.set(0,-.35,.30);tail.add(bounce);
  const model={id,gear,root,c,armored,tail,light,wake:makeWake(tail)};
  sample(model,'idle',0);
  return model;
 }
 function sample(model,clip='idle',phase=0,elapsed){
  const {c,light,tail}=model,J=c.joints,armed=!!c.weaponObj;
  const p=min(1,max(0,phase)),a=tau*p,s=sin(a),b=cos(a),s2=sin(a*2),d=sin(a-.65);
  const L=baseL.clone(),R=(armed?grip:baseR).clone();
  const poleL=new V(.66,-.8,-.74),poleR=new V(-.66,-.8,-.74);
  const orb=new V(.019,.217,.066);
  let x=.010*s,y=1+.025*s,z=0,lean=.014*d,yaw=.034*s,roll=.014*b;
  let pitch=.022*d,turn=.093*sin(a+.35),tilt=-.015*b;
  let rx=.065*s,ry=.049*d,rz=.05*b,lx=.049*d,ly=.047*s,lz=.04*b;
  let charge=0,release=0,shrink=0,hello=0;
  L.x+=.011*b;L.y+=.024*d;L.z+=.014*s;
  R.x-=.013*b;R.y+=.017*sin(a+.8);R.z-=.015*d;
  const speed=clip==='walk'?.41:clip==='run'?1:0;
  model.strideDistance=clip==='walk'?1.48:clip==='run'?3.36:0;
  if(speed){
   // One long bank and recovery per cycle. The lead
   // shoulder rises into the turn and the trailing hand catches the airflow.
   const fast=clip==='run',bank=sin(a+.49),rise=sin(a-.72),lag=sin(a-1.03);
   x=(fast?.084:.056)*s;y=1.014+.041*speed+.034*rise-.011*sin(2*a+.6);
   z=.026*speed*cos(a+.79);lean=(fast?.295:.098)+.028*speed*cos(a-.37);
   yaw=.049+.104*speed*b;roll=(fast?.135:.076)*bank;
   turn=-.83*yaw+.051*cos(a+.67);pitch=-.89*lean+.019*lag;tilt=-.82*roll;
   R.set(-.464-.044*speed-.044*lag,.146+.043*rise,
     (armed?.242:.123)-speed*(armed?.106:.211)+.053*b);
   L.set(.494+.03*speed+.029*lag,.266+.066*speed-.052*rise,.269+.081*speed+.038*s);
   rx+=.224*speed+.085*lag;ry-=.093*speed*b;rz+=speed*(.15-.137*lag);
   lx-=lean;ly-=.077*lag;lz-=roll;orb.z-=.046*speed;
  }else if(clip==='jump'){
   const crouch=raised(p,0,.13,.13,.25),lift=ramp(p,.14,.85);
   const arc=4*lift*(1-lift),land=raised(p,.68,.85,.85,1);
   const spread=raised(p,.10,.37,.57,.90);
   y+=.295*arc-.091*crouch-.078*land;
   lean+=.16*crouch-.12*arc+.18*land;roll-=.09*arc;
   yaw+=.13*spread;turn-=yaw*.6;pitch+=.12*crouch-.07*arc+.07*land;
   L.x+=.156*spread;L.y+=.201*spread-.10*crouch-.125*land;L.z-=.15*spread;
   R.x-=.237*spread;R.y+=.25*spread-.057*crouch-.064*land;R.z-=.17*spread;
   rz+=.60*spread;ry-=.15*spread;lz+=.21*spread;
   shrink=.103*crouch+.082*land;
  }else if(clip==='attack'){
   const wind=raised(p,.015,.30,.30,.51);
   const slash=raised(p,.29,.565,.58,.99);
   const ext=raised(p,.30,.485,.51,.82);
   const follow=raised(p,.43,.64,.68,.97);
   const cut=raised(p,.31,.592,.66,.994);
   yaw+=-.40*wind+.55*slash;lean+=-.055*wind+.18*ext+.093*follow;
   pitch-=.09*ext;turn-=.75*yaw;roll+=.086*wind-.075*slash;
   x+=.052*slash-.042*wind;z+=.079*ext;y-=.043*follow;
   R.lerp(new V(-.616,.47,.121),wind);
   R.lerp(new V(-.13,.366,.544),ext);
   R.lerp(new V(.139,.155,.321),follow);
   L.lerp(new V(.608,.421,.077),max(wind,slash));
   rx+=-.37*wind+.93*ext+.38*follow;ry-=.27*wind+.169*slash;
   rz+=.72*wind-2.05*cut;lx-=.11*ext;ly+=.26*ext;
   if(!armed){rx+=.62*ext;rz*=.29}
  }else if(clip==='guard'){
   const ready=raised(p,.015,.24,.76,.99);
   y-=.042*ready;shrink=.047*ready;lean+=.126*ready;
   yaw-=.225*ready;turn-=yaw*.87;pitch+=.043*ready;
   R.lerp(new V(-.255,.275,.421),ready);
   L.lerp(new V(.359,.333+.014*s2,.408),ready);
   rx+=.15*ready;rz-=1.36*ready;ry-=.16*ready;
   if(!armed){rx+=1.18*ready;rz+=1.79*ready}
   lx-=.355*ready;lz-=.24*ready;charge=.32*ready;
  }else if(clip==='cast'){
   const draw=raised(p,0,.35,.37,.59),send=raised(p,.356,.57,.67,.99);
   charge=raised(p,.04,.402,.485,.74);release=raised(p,.427,.59,.599,.82);
   yaw+=.38*draw+.056*send;lean+=-.13*draw+.22*send;roll+=.065*draw-.116*send;
   pitch+=.215*draw-.18*send;turn+=.30*draw-.49*yaw+.16*send;
   y+=.068*draw-.038*send;z+=.085*send;shrink=.04*send;
   L.lerp(new V(.273,.428,.302),draw);
   L.lerp(new V(.341,.571,.507),send);
   R.lerp(new V(-.514,.209,.011),draw);
   R.lerp(new V(-.608,.211,-.093),send);
   rz+=.53*draw+.28*send;rx-=.29*send;
   lx+=.25*draw-.17*send;ly-=.37*draw;lz-=.19*draw;
   orb.x+=.232*release;orb.y+=.078*draw+.075*send;orb.z+=.412*release;
  }else if(clip==='wave'){
   hello=raised(p,0,.238,.768,1);
   const wave=sin(3*a+.63)*hello;
   L.lerp(new V(.50+.105*wave,.671-.03*wave*wave,.214),hello);
   poleL.x+=.17*hello;poleL.z+=.33*hello;
   lx-=1.31*hello;ly+=.32*hello;lz-=.44*wave;
   roll+=.078*hello;tilt-=.164*hello;turn+=.203*hello;
   R.x-=.053*hello;rz+=.074*hello;
   orb.x+=.172*hello;orb.y-=.111*hello;orb.z+=.043*hello;
  }
  const body=rot(lean,yaw,roll),head=body.clone().multiply(rot(pitch,turn,tilt));
  J.pelvis.set(x,y,z);
  const place=(j,q,v,base=J.pelvis)=>j.copy(v).applyQuaternion(q).add(base);
  place(J.neck,body,new V(0,.55,0));place(J.sternum,body,new V(0,.385,0));
  place(J.headTop,head,new V(0,.27,0),J.neck);
  place(J.face,head,new V(0,.151,.12),J.neck);
  c.drawJ=J;
  function pose(obj,pos,quaternion){
   obj.position.copy(pos);obj.quaternion.copy(quaternion);obj.scale.setScalar(1);
  }
  pose(c.segs.torso,J.pelvis,body);pose(c.segs.head,J.neck,head);
  function arm(s,target,pole,rest,palm){
   const code=s>0?'L':'R',el=J['el'+code],hand=J['ha'+code],sh=J['sh'+code];
   const local=new V(.224*s,.485,0),mid=new V(),tip=new V();
   ik2(local,target,.28,.28,pole,mid,tip);
   place(sh,body,local);place(el,body,mid);place(hand,body,tip);
   function set(name,j,b,direction){
    const q=new Q().setFromUnitVectors(b.vec,direction.normalize()).multiply(b.base);
    pose(c.segs[name+code],j,q.premultiply(body));
   }
   set('uArm',sh,rest[0],mid.clone().sub(local));
   set('fArm',el,rest[1],tip.sub(mid));
   pose(c['palm'+code],hand,palm.premultiply(body));
  }
  arm(1,L,poleL,leftRest,rot(lx,ly,lz,'ZXY'));
  arm(-1,R,poleR,armed?gripRest:rightRest,rot(rx,ry,rz));
  if(armed){
   const q=c.palmR.quaternion.clone().multiply(restBlade.quaternion);
   pose(c.weaponObj,J.haR,q);c.bladeDir.set(0,1,0).applyQuaternion(q);
  }
  if(c.focus){
   pose(c.focus,orb.applyQuaternion(body).add(J.haL),body);
   c.focus.scale.setScalar(1+.43*charge+.14*release-.22*hello);
   light.intensity=.72+1.2*charge+.55*release;
  }
  tail.scale.y=speed?1:1-shrink+.012*s;tail.rotation.set(speed?0:.019*d,0,speed?0:-.022*b);
  // The effects can follow a continuous playback clock or a loop-safe
  // time derived from the playhead when previewing a single pose.
  const t=Number.isFinite(elapsed)?elapsed:1.35+(.66+.18*(durations[clip]||4))*s;
  c.updateFlame(t);c.updateVortex(speed?1.35+.32*s:t);model.wake(a,speed,y);
  if(c.focus)c.updateFocus(t+charge*.81+release*.42);
  return model;
 }
 return {create,sample};
})();
