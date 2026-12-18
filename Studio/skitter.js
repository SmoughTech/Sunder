'use strict';
// Four walking pairs. Index zero is the forward pair. Coordinates are in the
// preview root, with the cephalothorax at 61 cm and the animal facing +Z.
window.Skitter=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,{sin,cos,PI,max,min,sqrt}=Math,tau=2*PI;
 const clamp=x=>min(1,max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 const ramp=(x,a,b)=>ease((x-a)/(b-a)),pulse=(x,a,b,c,d)=>ramp(x,a,b)*ramp(x,d,c);
 const rest=[
  [[.46,.58,.61],[.83,1.01,1.01],[.98,.947,1.16],[1.12,.32,1.43],[1.18,.105,1.54],[1.21,.015,1.65]],
  [[.593,.564,.39],[1.21,.998,.557],[1.385,.91,.636],[1.61,.32,.685],[1.71,.095,.728],[1.79,.015,.774]],
  [[.576,.542,.036],[1.22,.94,-.17],[1.398,.874,-.23],[1.634,.32,-.422],[1.71,.095,-.472],[1.789,.015,-.542]],
  [[.466,.52,-.19],[.92,1.02,-.81],[1.05,.948,-.985],[1.21,.32,-1.27],[1.25,.095,-1.372],[1.296,.015,-1.501]]
 ];
 const rot=(row,q)=>row?q.setFromEuler(new T.Euler(...row.slice(0,3).map(x=>x*PI/180),'YXZ')):q.identity();
 function silk(root){
  const positions=[],n=16;
  function at(i,j){
    const a=tau*i/n, b=.011*sin(2*a+3*j), h=.011+.008*cos(a*3)*cos(a*3);
    const r=(j===0?.07:.15+j*.196)*(1+.036*cos(5*a)+.079*sin(a*2.0));
    return [1.04*r*cos(a+b),h,r*sin(a+b)]
  }
  for(let i=0;i<n;i++){
   positions.push(...at(i,0),...at(i,9));
   for(let j=1;j<=7;j++){
    const a=at(i,j),b=at(i+1,j),c=[(a[0]+b[0])*.475,.012,(a[2]+b[2])*.475];
    positions.push(...a,...c,...c,...b)
   }
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const thread=new T.LineSegments(geom,new T.LineBasicMaterial({color:0xc5f5ff,transparent:true,opacity:.64,depthWrite:false}));
  thread.name='Silk snare';root.add(thread);
  return (clip,t)=>{
    const v=clip==='cast'?pulse(t,.13,.59,.81,.995):0;
    thread.visible=v>.001;
    if(thread.visible){thread.scale.setScalar(.08+.92*ramp(t,.125,.604));thread.material.opacity=v*(.68+.19*sin(t*9))}
  }
 }
 function build(g){
  const spider=Arachnid.build(),{root,body,abdomen}=spider,segs={carapace:body,abdomen};
  const slot=k=>{if(!g[k])return null;const o=new T.Group();root.add(o);return o};
  const c={segs,sc:1,weaponObj:slot('main'),offObj:slot('off')};
  for(const leg of spider.legs){
    const {i,sign,hip}=leg,side=sign===1?'L':'R';
    leg.key='leg'+(i+1)+side;
    const foot=[hip.clone().add(new V(0,.61,0)),...rest[i].map(([x,y,z])=>new V(sign*x,y,z))];
    leg.stand=foot;leg.ik=foot.map(v=>v.clone());
    leg.lengths=foot.slice(1).map((v,i)=>v.distanceTo(foot[i]));
    const anchor=leg.parts?.[1]||new T.Group();
    if(!leg.parts)root.add(anchor);
    segs[leg.key]=anchor;
    leg.shadow=new T.Mesh(new T.PlaneGeometry(.286,.24),new T.MeshBasicMaterial({map:GX.tex('blob'),transparent:true,depthWrite:false,opacity:.76}));
    leg.shadow.rotation.x=-PI/2;leg.shadow.renderOrder=-2;root.add(leg.shadow)
  }
  root.name='Arachnid';root.updateMatrixWorld(true);
  return {id:'arachnid',spider,root,c,gear:g,web:silk(root)}
 }
 // The rear foot leaves slightly before the front foot on each tetrapod.
 // A stalk transfers load progressively. A scuttle compresses those contacts
 // into two much quicker thrusts while preserving diagonal support.
 const walk={distance:1.02,contact:.638,phase:[0,.594,.197,.792],arc:[.219,.148,.127,.152]};
 const runGait={distance:1.54,contact:.483,phase:[0,.536,.073,.605],arc:[.263,.204,.183,.199]};
 const lateral=new V(),heightAxis=new V(0,1,0);
 function footfall(leg,t,g){
  const {sign:s,i}=leg;
  const u=(t+(s>0?.5:0)+g.phase[i])%1;
  const v=clamp((u-g.contact)/(1-g.contact)),ahead=.5*g.contact-u+ease(v);
  // The pad stays still in the world for the entire support interval.
  // On recovery, break contact heel first and uncurl before touchdown.
  const lift=sin(PI*v)**2,swing=sin(tau*v);
  const fast=g===runGait;
  tip.z+=g.distance*ahead;
  tip.y+=lift*g.arc[i]*(1+.218*cos(PI*v));
  tip.x+=s*(lift*((i===0?.127:i===3?.084:-.048)-.024*swing)-(fast?.035:.014));
  leg.sweep=ahead*g.distance;
  leg.curl=lift*(.77+.52*swing);
  return lift
 }
 const delta=new V(),bend=new V(),tip=new V(),joint=new V(),ankle=new V(),q=new Q();
 function solve(leg,B,feet,lift,data,gait){
  const p=leg.ik,r=leg.stand,L=leg.lengths;
  p[0].copy(leg.hip).applyQuaternion(B.quaternion).add(B.position);
  p[1].copy(r[1]).sub(r[0]).applyQuaternion(B.quaternion).add(p[0]);
  // The terminal pads track the surface through stance and curl under on lift.
  p[6].copy(feet);p[5].copy(r[5]).sub(r[6]);p[5].y-=.064*lift;p[5].setLength(L[5]).add(p[6]);
  p[4].copy(r[4]).sub(r[5]);p[4].z-=.092*lift;p[4].y-=.082*lift;p[4].setLength(L[4]).add(p[5]);
  if(gait){
    // Roll the coxa with the reaching leg. Transport both ankle segments
    // around the planted tip so the knee can rise without stretching.
    const s=leg.sign,turn=leg.sweep*s;
    p[1].sub(p[0]).applyAxisAngle(heightAxis,-.86*turn);
    p[1].y+=.056*lift-.023*leg.sweep;p[1].setLength(L[0]).add(p[0]);
    lateral.subVectors(r[4],r[1]);lateral.y=0;lateral.normalize().cross(heightAxis);
    p[5].subVectors(r[5],r[6]).applyAxisAngle(lateral,.35*leg.curl+.24*leg.sweep);
    p[5].applyAxisAngle(heightAxis,-.42*turn).add(p[6]);
    p[4].subVectors(r[4],r[5]).applyAxisAngle(lateral,.48*leg.curl+.24*leg.sweep);
    p[4].applyAxisAngle(heightAxis,-.54*turn).add(p[5])
  }
  // Keep the patella in a preferred plane. Solve femur and tibia as an
  // analytical two-link chain around that short, angled middle segment.
  joint.subVectors(p[4],p[1]);joint.y*=.26;joint.normalize().multiplyScalar(L[2]);
  joint.y-=.058+.054*lift;joint.setLength(L[2]);
  ankle.copy(p[4]).sub(joint);
  delta.subVectors(ankle,p[1]);
  const d=max(.0001,delta.length()),reach=L[1]+L[3];
  delta.multiplyScalar(1/d);
  const k=min(reach-.001,d),x=(k*k+L[1]*L[1]-L[3]*L[3])/(2*k);
  bend.set(leg.sign*.106,1,[.12,.04,-.048,-.14][leg.i]).projectOnPlane(delta).normalize();
  p[2].copy(p[1]).addScaledVector(delta,x).addScaledVector(bend,sqrt(max(0,L[1]*L[1]-x*x)));
  p[3].copy(p[2]).add(joint);
  // Where a strike would out-reach the joint limits, recruit the ankle.
  if(d>reach){
    const pivot=ankle.copy(p[1]);
    for(let pass=0;pass<8;pass++){
      for(let j=5;j>0;j--)p[j].sub(p[j+1]).setLength(L[j]).add(p[j+1]);
      p[1].copy(pivot);
      for(let j=2;j<6;j++)p[j].sub(p[j-1]).setLength(L[j-1]).add(p[j-1])
    }
  }
  if(data[leg.key]){
   rot(data[leg.key],q);for(let j=2;j<7;j++)p[j].sub(p[1]).applyQuaternion(q).add(p[1])
  }
  leg.set(p);
  leg.shadow.position.copy(p[6]);leg.shadow.position.y=.002;
  leg.shadow.material.opacity=.72*clamp(1-p[6].y*2.6);
 }
 function sample(m,clip,t,seconds,dt,data={}){
  const {spider:S}=m,B=S.body,A=S.abdomen,a=t*tau,run=clip==='run',move=run||clip==='walk',jump=clip==='jump',cast=clip==='cast',idle=clip==='idle';
  const air=jump?sin(PI*clamp((t-.202)/.507)):0;
  const load=jump?pulse(t,0,.151,.151,.226)+pulse(t,.674,.76,.774,1):0;
  const defense=clip==='guard'?pulse(t,0,.276,.741,1):0;
  const wind=clip==='attack'?pulse(t,0,.236,.277,.429):0;
  const strike=clip==='attack'?pulse(t,.254,.426,.517,.969):0;
  const spin=cast?pulse(t,.025,.308,.712,.992):0,signal=clip==='wave'?pulse(t,0,.23,.731,1):0;
  const gait=move?(run?runGait:walk):null;
  const loadPhase=2*a-(run?.59:.31);
  const sway=move?(run?-.036:-.055)*cos(a-.57):.024*sin(a);
  const bob=move?(run?-.031-.035*cos(loadPhase):-.018*cos(loadPhase)):.013*sin(a+.35);
  B.position.set(sway+.134*sin(a*2)*spin,.61+bob+.646*air-.147*load+.22*defense-.083*wind-.106*strike+.06*spin+.065*signal,
    (move?(run?.068:.009)-(run?.024:.012)*sin(loadPhase):.013*cos(a))-.204*wind+.325*strike-.088*defense);
  B.rotation.set((move?(run?.044:.014)+(run?.033:.021)*cos(loadPhase-.63):.016*cos(a))-.28*defense-.119*signal-.176*air*cos(t*6.08)+.136*strike+.155*spin,
    (move?(run?.073:.084)*cos(a-.189):.04*sin(a))+.22*spin*sin(a)-.11*signal,(move?(run?.058:.043)*cos(a-.728):-sway*.84)+.045*signal*sin(a*3),'YXZ');
  B.quaternion.multiply(rot(data.carapace,q));
  S.animate(clip,t,seconds,dt);
  if(move)for(let k=0;k<2;k++){
   const s=k*2-1,palp=S.palps[k],probe=a+(s>0?PI:0);
   palp.rotation.x=(run?-.255:-.162)+(run?.108:.164)*sin(probe-.422)+.043*sin(2*probe+.24);
   palp.rotation.y=s*((run?.125:.166)+.105*cos(probe+.421));
   palp.rotation.z=.063*s*sin(probe-.531)
  }
  A.rotation.set(.023*sin(a-.92)+.104*load-.113*strike+.128*spin,(move?.096:.046)*sin(a-.85)+.134*spin*sin(a*2-.79),-.036*cos(a));
  if(move)A.rotation.set((run?.046:.023)*sin(loadPhase-.84),-(run?.111:.096)*cos(a-.971),-(run?.08:.059)*cos(a-.96));
  A.quaternion.multiply(rot(data.abdomen,q));
  A.scale.set(1+.016*sin(a-.39),1+.024*sin(a-.73),1+.012*sin(a-.5));
  for(const leg of S.legs){
    const {i,sign:s}=leg,front=i===0,second=i===1;
    tip.copy(leg.stand[6]);
    let lift=move?footfall(leg,t,gait):0;
    if(idle&&front){
     const test=pulse(t,s===1?.57:.07,s===1?.74:.184,s===1?.762:.216,s===1?.936:.402);
     tip.y+=.105*test;tip.z+=.095*test;lift=test*.47
    }
    if(front||second){
     const raise=front?defense+.24*signal:0;
     tip.y+=raise*(1.867+.054*cos(3*a+s))+(second?.14:.34)*strike;
     tip.z+=-.393*raise+(second?.238:.284)*strike;
     tip.x+=s*(raise*-.246+.055*strike);
     if(front&&s<0){
       tip.x+=signal*(-.04+.184*sin(a*3));tip.y+=signal*(.898+.113*cos(a*3));tip.z+=signal*.025
     }
     lift=max(lift,raise,signal*(s<0&&front?1:0),strike*.72)
    }else if(i===3){
      tip.z+=.124*strike;tip.x-=s*.165*spin;tip.y+=spin*(.108+.095*sin(4*a+s));lift=max(lift,spin*.55)
    }
    if(jump){
      const arch=air**1.36;
      tip.x*=1-.211*arch;tip.z*=1-.18*arch;
      tip.y+=air*(.607+.122*sin(i*2+1))+arch*.152;
      lift=max(lift,air)
    }
    solve(leg,B,tip,lift,data,gait);
    if(!leg.parts)m.c.segs[leg.key].position.copy(leg.ik[1])
  }
  m.web(clip,t);m.root.updateMatrixWorld(true);
  m.mount?.(clip,t,seconds,dt);
 }
 return {build,sample,distance:clip=>clip==='run'?runGait.distance:clip==='walk'?walk.distance:0}
})();
