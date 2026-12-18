'use strict';
// HD biped locomotion is evaluated in the displayed skeleton's dimensions.
// No clock, integrator or game state is needed to scrub a contact frame.
window.StudioGait=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion;
 const {sin,cos,PI,max,min,sqrt,abs}=Math,tau=PI*2;
 // Walk and run periods, stride factor, hip drop, toe-out, knee spread, arm drive, weight shift
 const build={
  human:[1.08,.70,1,0,.107,.106,1,1],
  elf:[1.064,.67,1.058,0,.077,.071,.91,.82],
  dwarf:[.959,.635,.935,.027,.17,.23,1.13,1.23],
  halfling:[.909,.604,.955,.013,.135,.123,1.02,1.09],
  orc:[1.144,.72,1.017,.032,.147,.173,1.12,1.14],
  goblin:[.89,.58,.974,.061,.18,.234,1.13,1.07],
  giant:[1.347,.85,.969,.029,.129,.147,1.04,1.18],
  troglodyte:[1.101,.675,.978,.093,.201,.291,1.11,1.22],
  reptilian:[1.12,.699,1.027,.043,.166,.215,.933,1.26],
  frog:[.973,.61,.951,.122,.234,.48,1.04,1.25],
  undead:[1.217,.736,.914,.039,.089,.117,.71,1.04],
  vampire:[1.087,.658,1.035,.004,.082,.081,.81,.76],
  werewolf:[1.062,.658,1.016,.01,.121,.133,1.09,1.08],
  'wolf-form':[1.027,.62,1.083,.107,.161,.266,1.16,1.11]
 };
 const supports=id=>id?.endsWith('-hd')&&Object.hasOwn(build,id.slice(0,-3));
 function seconds(id,clip){
  if((clip==='walk'||clip==='run')&&supports(id))return build[id.slice(0,-3)][clip==='walk'?0:1]
 }
 const clamp=(x,a=0,b=1)=>max(a,min(b,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 const up=new V(0,1,0),down=new V(0,-1,0),forward=new V(0,0,1);
 const downQ=new Q().setFromAxisAngle(forward,PI);
 const step=.0075,low=-.54,N=328,clearance=.0016;
 function interpolate(table,angle){
  const x=clamp((angle-low)/step,0,N-.00001),i=x|0;
  return table[i]+(table[i+1]-table[i])*(x-i)
 }
 // A shoe is rolled over its actual lower envelope, including claws and
 // toe pads. h(angle) is the support height at that pitch. Integrating h
 // gives the ankle's forward excursion while the contact stays planted.
 function sole(foot){
  const h=new Float64Array(N+1),arc=new Float64Array(N+1),points=[];
  foot.updateWorldMatrix(true,true);
  const inv=foot.matrixWorld.clone().invert(),M=new T.Matrix4(),v=new V();
  foot.traverseVisible(o=>{
   if(!o.isMesh||!o.geometry?.attributes.position)return;
   const p=o.geometry.attributes.position;
   M.multiplyMatrices(inv,o.matrixWorld);
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(M);
    points.push(v.y*foot.scale.y,v.z*foot.scale.z)
   }
  });
  const P=Float32Array.from(points);
  let best=Infinity,flat=.234;
  for(let i=0;i<=N;i++){
   const a=low+i*step,dy=sin(a),dz=-cos(a);
   let v=-Infinity;
   for(let j=0;j<P.length;j+=2)v=max(v,dy*P[j]+dz*P[j+1]);
   h[i]=v+clearance;
   if(i)arc[i]=arc[i-1]+step*((h[i-1]+h[i])*.5-clearance);
   if(a>=-.11&&a<=.411&&v<best){best=v;flat=a}
  }
  return {h,arc,flat,base:interpolate(h,flat),z:interpolate(arc,flat)}
 }
 function prepare(m){
  const s=m.c.segs,b=m.c.body,id=m.id.slice(0,-3),params=build[id];
  const L=s.thighL.scale.y*.82,sc=m.c.sc,bulk=s.thighL.scale.x;
  const feet=['L','R'].map(side=>{
   const sign=side==='L'?1:-1,shoe=sole(s['foot'+side]);
   return {shoe,sign,side,hip:new V(),knee:new V(),ankle:new V(),arm:new V(),lower:new V(),A:s['uArm'+side].scale.y,B:s['fArm'+side].scale.y}
  });
  return {id,params,L,sc,bulk,feet,base:.5*(feet[0].shoe.base+feet[1].shoe.base),
    hipWidth:.1*b.wide*sc,shoulder:.19*b.wide*sc,swivel:b.hunch||0,
    footSize:s.footL.scale.y/L,torso:.55*s.torso.scale.y}
 }
 const twirl=new Q(),turn=new Q(),ax=new V(),kneeAxis=new V();
 const hermite=(p,v,end,w,t)=>p+t*(v+t*(3*(end-p)-2*v-w+t*(2*(p-end)+v+w)));
 const key=(a,b,t)=>a+(b-a)*ease(t);
 function footfall(m,G,f,t,run){
   const {L,params,bulk,sc,hipWidth,footSize,id}=G;
   const {shoe,side,sign,ankle}=f;
   const boot=m.c.segs['foot'+side];
   const spread=params[4]*(run?.71:1),yaw=spread*sign;
   const coast=G.contact,stride=m.strideDistance;
   const web=id==='frog',bestial=web||id==='wolf-form'||id==='reptilian';
   const swing=clamp((t-coast)/(1-coast));
   // Left heel meets the ground at 0. The right foot repeats at +1/2.
   // Reduce roll as foot length grows relative to the available leg.
   const flex=clamp(1.36/footSize,.65,1);
   const heel=run?(bestial?.166:.057):bestial?-.067:-.21;
   const push=(run?1.038:.715)*flex;
   const peak=(run?1.357:.967)*flex;
   let angle;
   if(t<coast){
    const q=t/coast;
    const plant=run?.282:.187,unroll=run?.391:.693;
    angle=q<=plant?key(heel,0,q/plant):key(0,push,(q-unroll)/(1-unroll))
   }else{
    const rising=run?.179:.131,last=run?.794:.777;
    angle=swing<rising?key(push,peak,swing/rising):
      swing<last?key(peak,heel-.027,(swing-rising)/(last-rising)):key(heel-.027,heel,(swing-last)/(1-last))
   }
   const pitch=angle+shoe.flat;
   const arc=interpolate(shoe.arc,pitch)-shoe.z;
   const lane=max(hipWidth*(run?.688:.893),bulk*(run?.087:.096))+(web?.051*sc:0);
   let z=stride*((run?.085:.248)-t)+arc*cos(yaw);
   let x=sign*lane+arc*sin(yaw),lift=0;
   if(swing>0){
     // Shape recovery about a high rear pass and a leading knee, with
     // matched incoming/outgoing velocity at lift-off and touchdown.
     const a=run?.218:.138,b=run?.521:.541,d=run?.872:.865;
     const s=1-coast,vel=-stride*s;
     const from=stride*((run?.085:.248)-coast)+(interpolate(shoe.arc,push+shoe.flat)-shoe.z)*cos(yaw);
     const to=stride*(run?.085:.248)+(interpolate(shoe.arc,heel+shoe.flat)-shoe.z)*cos(yaw);
     const trail=min(from-.022*L,(run?-.606:-.537)*L),reach=to+(run?.086:.051)*L;
     const pass=(run?-.053:-.043)*L,passV=(run?1.934:1.526)*L;
     if(swing<a)z=hermite(from,vel*a,trail,0,swing/a);
     else if(swing<b)z=hermite(trail,0,pass,passV*(b-a),(swing-a)/(b-a));
     else if(swing<d)z=hermite(pass,passV*(d-b),reach,0,(swing-b)/(d-b));
     else z=hermite(reach,0,to,vel*(1-d),(swing-d)/(1-d));
     const bend=sin(PI*swing);
     x+=sign*L*(run?.042:.025)*bend*bend;
     lift=run?
       (swing<.273?key(0,.278,swing/.273):swing<.705?key(.278,.129,(swing-.273)/.432):key(.129,0,(swing-.705)/.295))*L:
       (.038+.037*cos(PI*swing*2)**2+.022*sin(PI*swing*2))*sin(PI*swing)**1.64*L;
   }
   ankle.set(x,interpolate(shoe.h,pitch)+lift,z);
   f.contact=t<=coast;
   f.pitch=pitch;
   // +Y points ankle-to-toe, +Z toward the top of the boot.
   boot.position.copy(ankle);boot.rotation.set(pitch-PI*.5,yaw,PI,'YXZ')
 }
 function legs(m,G,f,hipPos){
   const {L,params}=G,{sign,side,hip,ankle,knee}=f;
   const A=m.c.segs['thigh'+side],B=m.c.segs['shin'+side];
   hip.add(hipPos);ax.subVectors(ankle,hip);
   const len=ax.length(),radius=sqrt(max(0,L*L-len*len))*.5;
   ax.multiplyScalar(1/len);
   kneeAxis.set(sign*params[5],.078,1).projectOnPlane(ax).normalize();
   knee.lerpVectors(hip,ankle,.5).addScaledVector(kneeAxis,radius);
   A.position.copy(hip);B.position.copy(knee);
   // Lower leg may pass through horizontal during a run. Transport the
   // patella's facing rather than projecting forward onto a vanishing axis.
   turn.setFromAxisAngle(up,sign*params[4]);
   for(const bone of [A,B]){
    const end=bone===A?knee:ankle;
    ax.subVectors(end,bone.position).normalize();
    twirl.setFromUnitVectors(down,ax);
    bone.quaternion.copy(twirl).multiply(turn).multiply(downQ)
   }
 }


 // Build a moving support frame first. Body height is bounded by the
 // shorter of the two reachable arcs, eased near full extension.
 const softMinimum=(a,b,width)=>min(a,b)-.25*max(0,width-abs(a-b))**2/width;
 function sample(m,id,t){
   const G=m.gait||(m.gait=prepare(m));
   const {L,sc,params,feet,torso,swivel,hipWidth}=G;
   const c=m.c,s=c.segs,body=s.torso,head=s.head,run=id==='run';
   const a=t*tau,bounce=cos(2*a-(run?1.8:.48)),lean=sin(a-.313),undead=G.id==='undead';
   G.run=run;
   G.contact=run?.311:.609;
   m.strideDistance=L*(run?2.97:1.559)*params[2];
   c.vel.set(0,0,m.strideDistance/seconds(m.id,id));c.phase=a;c.crouch=0;
   c.drawing=false;c.drawAmt=0;c.castT=0;c.combatT=0;
   const sway=sin(a-.035);
   const X=(run?.022:.041)*sc*params[7]*sway;
   const Z=(run?-.061:-.012)*L+.008*L*sin(2*a-.48);
   const pitch=(run?.207:.048)+swivel*.438+.291*params[3]+(run?.026:.012)*bounce;
   const hunch=swivel*.057,weight=undead?.019*sin(a+.4):0;
   const twist=cos(a-.181);
   let Y=G.base+L*((run?.888:.955)-params[3]*(run?.47:1)-(run?.079:.032)*bounce+weight);
   for(const f of feet){
     const sign=f.sign;
     footfall(m,G,f,(t+(sign<0?.5:0))%1,run);
     const az=sign*(run?.17:.114)*twist;
     const drop=sign*(run?.008:.013)*lean*L;
     f.hip.set(sign*hipWidth*cos(az),drop,hipWidth*sin(az));
     const dx=f.hip.x+X-f.ankle.x,dz=f.hip.z+Z-f.ankle.z;
     const reach=sqrt(max(0,L*L*.993-dx*dx-dz*dz));
     Y=softMinimum(Y,f.ankle.y+reach-drop,.027*L)
   }
   body.position.set(X,Y,Z);
   const carrying=!!c.weaponObj||!!c.offObj;
   const yaw=(run?.203:.134)*cos(a-.24)*(carrying?.672:1);
   const roll=(run?.037:.024)*sin(a-.41)*params[7];
   body.rotation.set(pitch,yaw,roll,'YXZ');
   for(const f of feet)legs(m,G,f,body.position);
   head.position.set(0,torso,0).applyQuaternion(body.quaternion).add(body.position);
   // Let the shoulders work beneath the gaze. A small layer of neck
   // compression damps footfall, keeping the sight line mostly level.
   head.position.y+=(run?.012:.007)*L*bounce;
   head.position.x-=.198*X;
   head.rotation.set(hunch+(run?.047:.01)+.016*cos(2*a-.84),yaw*.177+.023*sin(a+.17),roll*.354,'YXZ');
   for(const f of feet){
    const {sign,side}=f,U=s['uArm'+side],F=s['fArm'+side];
    const power=-sign*cos(a-(run?-.282:.087));
    const lag=-sign*cos(a-(run?-.084:.265));
    U.position.set(sign*G.shoulder,-.065*body.scale.y,0).applyQuaternion(body.quaternion).add(head.position);
    if(run)U.position.y+=.013*L*power;
    const focus=side==='L'&&m.gearFX?.focus;
    const backswing=run?-.65:-.257;
    const drive=(run?.69:.397)*params[6];
    const upper=focus?-.38+.16*power:backswing+drive*power+pitch*.647;
    const fore=focus?1.39+.13*lag:upper+(run?1.32:.419)+(run?.124:.113)*lag+(undead?.168:0);
    f.arm.set(sign*.206,-cos(upper),sin(upper)).normalize();
    f.lower.set(sign*(.014-.129*power),-cos(fore),sin(fore)).normalize();
    F.position.copy(U.position).addScaledVector(f.arm,.28*U.scale.y);
    U.quaternion.setFromUnitVectors(down,f.arm).multiply(downQ);
    F.quaternion.setFromUnitVectors(down,f.lower).multiply(downQ);
    c['palm'+side]?.position.copy(F.position).addScaledVector(f.lower,.28*f.B)
   }
   return m
 }
 // Equipment solves each occupied hand against the prop. A free arm should
 // continue its pendulum without switching IK poles as it passes the hip.
 function freeArms(m){
   const G=m.gait,{run}=G,S=m.c.segs,P=m.fitProfile;
   for(const f of G.feet){
    const {side,sign,arm,lower}=f;
    if(m.contacts?.[side])continue;
    const U=S['uArm'+side],F=S['fArm'+side];
    const reach=.28*f.A;
    const x=Math.abs(U.position.x-m.fitOrigin.x);
    const minGap=(P.W+.105*U.scale.x-x)/reach;
    const angle=clamp(max(minGap,(run?.244:.179)),.116,.495);
    // Broad chests and short arms need some travel from the shoulder
    // girdle once the upper arm reaches its comfortable outward angle.
    U.position.x+=sign*clamp((minGap-angle)*reach*.52,0,.03*G.sc);
    arm.x=0;arm.normalize().multiplyScalar(sqrt(1-angle*angle));arm.x=sign*angle;
    U.scale.y=f.A;F.scale.y=f.B;
    F.position.copy(U.position).addScaledVector(arm,reach);
    U.quaternion.setFromUnitVectors(down,arm).multiply(downQ);
    F.quaternion.setFromUnitVectors(down,lower).multiply(downQ);
    m.c['palm'+side]?.position.copy(F.position).addScaledVector(lower,.28*f.B);
    if(side==='L'&&m.gearFX?.focus&&m.c.offObj){
     const p=m.c.offObj.position.copy(F.position).addScaledVector(lower,.28*f.B);
     p.y+=.21*G.sc;p.z+=.052*G.sc
    }
   }
 }
 return {supports,seconds,sample,freeArms}
})();
