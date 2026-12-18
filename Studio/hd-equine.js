'use strict';
// The HD centaur has separate walk and gallop cycles. Other actions use the original horse anchors.
// Coordinates are metres in the horse root, with the withers toward +Z.
window.hdEquine=function(c,k){
 const h=c.horse;if(!h||!h.legs)return;
 const T=THREE,{cos,sin,abs,PI,pow,max,min,sqrt}=Math,TAU=2*PI;
 const {paint,patch,ball,curve,merge}=Celestial;
 const selected=c.studioGear,selecting=selected&&typeof selected.legs==='string';
 const leg=selecting?LowerGear.palette('legs',selected.legs):null;
 const foot=selecting?LowerGear.palette('feet',selected.feet):null;
 const bodyGear=selecting&&selected.torso?Slots.info('torso',selected.torso):null;
 const armored=selecting?!!bodyGear&&bodyGear.style!=='rags':k.armored;
 const group=p=>{const g=new T.Group();p.add(g);return g};
 for(const part of [h.body,h.tailM,h.bellyM,h.tuft,h.bard,...h.legs.flatMap(l=>[l.ham,l.up,l.lo,l.hoof])])if(part)part.visible=false;
 const root=group(h.root),trunk=group(root);
 root.name='Equine';trunk.name='Barrel and caparison';
 const bay=paint(0x60372c,.68),sable=paint(0x301f23,.79),soot=paint(0x201b24,.66),hoof=paint(0x36303a,.48,.13);
 const hair=paint(0xded9cf,.69),ash=paint(0x978c8c,.72),ivory=paint(0xffe8bd,.47,.15);
 const gold=k.gold?.clone()||paint(0xd09a53,.31,.67),pale=paint(0xffd380,.29,.7),brass=paint(0xa26b35,.42,.58);
 const leather=paint(0x3b211b,.65),turquoise=paint(0x136661,.75),cloth=paint(0x0a4a55,.82),silk=paint(0x172e3c,.75);
 const enamel=paint(0x15424d,.31,.65),steel=paint(0x273744,.37,.73),gem=paint(0x49cdcb,.22,.21,0x047268,.49);
 if(k.style==='steel'){
   for(const [m,col] of [[turquoise,0x75202b],[cloth,0x4d1521],[silk,0x321220],[steel,0x748494],[enamel,0x495666],[gem,0x981326],[gold,0xc4a473],[pale,0xe7dbb4]])m.color.setHex(col);
   gem.emissive.setHex(0x360000)
 }
 if(k.style==='rags'||k.style==='plain'){
   for(const [m,col] of [[turquoise,0x856949],[cloth,0x58432b],[silk,0x544535],[gold,0x986946],[pale,0x93734f],[gem,0x532b1a]])m.color.setHex(col);
   gem.emissive.setHex(0)
 }
 if(bodyGear){
   steel.color.setHex(bodyGear.color);enamel.color.copy(steel.color).multiplyScalar(.485);
   turquoise.color.setHex(bodyGear.accent);cloth.color.copy(turquoise.color).multiplyScalar(.577);
   silk.color.copy(cloth.color).multiplyScalar(.577);gold.color.setHex(bodyGear.trim);
   pale.color.setHex(bodyGear.trim).multiplyScalar(1.36);gem.color.setHex(bodyGear.accent)
 }
 for(const m of [gold,pale,brass,turquoise,cloth,silk,steel,enamel,leather]){
   if(m!==gold)m.side=T.DoubleSide;
 }
 const sat=x=>min(1,max(0,x)),smooth=t=>sat(t)**2*(3-2*sat(t)),mix=(a,b,t)=>a+(b-a)*t;
 const samples=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));
 const thread=(p,m,fn,w=.005,n=16)=>curve(p,m,samples(n,fn),w,n,5);
 const pin=(p,m,v,r=.012)=>ball(p,m,v,[r,r,r],6);
 // Cardinal loft through measured rib, croup, chest and limb sections.
 const loft=(keys,t)=>{
   let i=1;while(i<keys.length-1&&keys[i][0]<t)i++;
   const a=keys[max(0,i-2)],b=keys[i-1],c=keys[i],d=keys[min(keys.length-1,i+1)],w=c[0]-b[0],u=sat((t-b[0])/w);
   return b.map((x,j)=>{
    const v=c[j]-x,f=(c[j]-a[j])*w/(c[0]-a[0]),r=(d[j]-b[j])*w/(d[0]-b[0]);
    return x+u*(f+u*(3*v-2*f-r+u*(f+r-2*v)))
   })
 };
 const ribs=[[-.903,.004,.006,-.018],[-.865,.149,.172,-.008],[-.764,.278,.294,.003],[-.603,.347,.352,.0],[-.458,.343,.322,-.006],[-.287,.304,.298,-.028],[-.118,.314,.333,-.055],[.11,.346,.363,-.064],[.296,.343,.36,-.055],[.48,.338,.343,-.055],[.585,.331,.311,-.074],[.69,.304,.271,-.091],[.781,.245,.212,-.104],[.868,.14,.135,-.085],[.902,.003,.006,-.075]];
 const barrel=(a,z,d=0)=>{
   const [,w,b,y]=loft(ribs,z),cs=cos(a),sn=sin(a);
   return [(w+d)*sn*(1-.115*cs),y+(b+d)*cs,z]
 };
 patch(trunk,bay,28,44,(u,v)=>barrel(u*TAU,mix(-.903,.902,v)),true,true);
 // Front breast with shaped leather martingale and an eight-point pin.
 const collar=(u,t,d=0)=>{
   const a=u*TAU,ca=cos(a),sa=sin(a);
   return [sa*(.232-.065*t+d),.073+.145*t-.041*ca*(1-t),.633+ca*(.186-.048*t+d)]
 };
 patch(trunk,armored?enamel:leather,28,7,collar,true);
 for(const v of [.08,.88])patch(trunk,gold,28,2,(u,t)=>collar(u,v+.073*t,.004),true);
 if(!selecting||bodyGear){
 const trace=[[0,0,-.13,.919],[.25,.14,-.115,.883],[.5,.258,-.08,.797],[.7,.321,-.012,.673],[.8,.304,.082,.595],[.9,.226,.163,.535],[1,.135,.211,.508]];
 for(const s of [-1,1]){
  const path=(t,b=.5,d=0)=>{
    const [,x,y,z]=loft(trace,t),w=.087*(b-.5),angle=smooth((t-.41)/.5)*PI/2,ca=cos(angle),sa=sin(angle);
    const round=d+.008*sin(b*PI);
    return [s*(x+round*sin(t*2.1)),y+w*ca+round*sa,z+w*sa+round*ca]
  };
  patch(trunk,leather,18,5,path,false,s<0);
  for(const u of [.06,.94])thread(trunk,brass,t=>path(t,u,.005),.005,12);
  for(let i=1;i<5;i++)pin(trunk,gold,path(i/5,.5,.012),.012);
  const breast=(u,v,d=0)=>{
    const a=(.65+u*.78)*s,z=.313+.459*v-.088*sin(u*PI)*v;
    const p=barrel(a,z,.047+d);
    p[0]+=s*(.018*v+.017*u);
    return p
  };
  if(armored){
   for(let j=2;j>=0;j--){
    const plate=(u,v,d=0)=>breast(u,.25*j+.42*v,.026-j*.01+d);
    patch(trunk,j===1?enamel:steel,13,6,plate,false,s>0);
    thread(trunk,gold,t=>plate(t,.98,.004),.007,12);
    for(const u of [.035,.965])thread(trunk,brass,t=>plate(u,t,.003),.005,8);
    for(const u of [.17,.5,.83])pin(trunk,pale,plate(u,.76,.008),.01);
   }
  }
 }
 const clasp=(z,a,b,r,m)=>ball(trunk,m,[0,-.127,z],[a,b,r],14);
 clasp(.917,.093,.089,.021,brass);clasp(.927,.079,.077,.02,steel);
 for(let i=0;i<8;i++){
  const a=TAU*i/8;
  ball(trunk,pale,[.045*sin(a),-.127+.045*cos(a),.946],[.009,i%2?.023:.035,.007],7,[0,0,-a])
 }
 clasp(.946,.031,.034,.016,gold);clasp(.96,.022,.026,.013,gem);
 // The rolled central seam joins the two saddle panels across the spine.
 const welt=(u,v,d=0)=>{
  const p=barrel((v-.5)*.242,mix(-.482,.322,u),.041+d);
  p[1]+=.007*sin(PI*v);return p
 };
 patch(trunk,silk,26,5,welt);
 for(const b of [.087,.913])thread(trunk,gold,t=>welt(t,b,.004),.004,22);
 for(let i=1;i<9;i++)pin(trunk,brass,welt(i/9,.5,.004),.01);
 // Each caparison half starts on the spine and falls free just past the widest rib.
 for(const s of [-1,1]){
  const clothPoint=(u,v,d=0)=>{
   const z=-.52+.876*u+(u-.5)*.086*v;
   const fall=max(0,(v-.59)/.41),angle=min(PI/2,v/.59*PI/2);
   const pos=barrel(angle*s,z,.018+d);
   pos[0]+=s*(.026+.042*sqrt(max(0,1-(u*2-1)**2))+.014*sin(8*PI*u+.27*v)+.024*cos(2*PI*u))*sin(angle)**2;
   pos[0]+=s*(.016*fall+.011*fall*sin(8*PI*u))*(1+(.5-u)*.27);
   pos[1]+=d*.46*cos(angle)-fall*(.29+.151*(1-abs(2*u-1))-.026*cos(4*u*PI));
   return pos
  };
  const panel=(m,u0,u1,v0,v1,d,n=22,b=13)=>{
   patch(trunk,m,n,b,(u,v)=>clothPoint(mix(u0,u1,u),mix(v0,v1,v),d),false,s<0)
  };
  panel(cloth,0,1,0,1,0,28,21);
  panel(silk,.039,.961,0,.939,.005);
  panel(turquoise,.095,.905,0,.866,.011);
  for(const [u0,u1,v,d,m,r] of [[.019,.981,.982,.005,brass,.008],[.057,.943,.919,.012,pale,.004],[.11,.89,.85,.016,gold,.005]]){
   thread(trunk,m,a=>clothPoint(mix(u0,u1,a),v,d),r,28);
   for(const u of [u0,u1])thread(trunk,m,a=>clothPoint(u,a*v,d),r,18)
  }
  for(let j=1;j<12;j++){
   const u=.055+.89*j/12;pin(trunk,pale,clothPoint(u,.954,.012),.0075);
  }
  // Straps wrap the barrel before the punched metal rim, with a shaped saddle pad.
  for(const u of [.075,.925]){
   const belt=(t,q,d=0)=>clothPoint(u+(q-.5)*.061,.785*t,.018+d);
   patch(trunk,leather,14,3,belt,false,s>0);
   for(const b of [.1,.9])thread(trunk,gold,t=>belt(t,b,.005),.0035,12);
   for(let j=1;j<5;j++)pin(trunk,brass,belt(j/5,.5,.003),.009);
   const buckle=belt(.87,.5,.014);
   ball(trunk,gold,buckle,[.015,.042,.041],8);ball(trunk,leather,[buckle[0]+s*.009,buckle[1],buckle[2]],[.013,.031,.029],8)
  }
  if(k.style!=='rags'&&k.style!=='plain'){
  // A hand-cut crescent on a field of turquoise. All details follow the drape.
  const emblem=(x,y,r=.023)=>clothPoint(.5+x,.628-y,r);
  const arc=(t,b)=>{const a=-2.27+t*4.54;
   return emblem(.149*sin(a)*(1-.13*b),-.136*cos(a)+.062*b*pow(max(0,sin(t*PI)),1.62),.027)
  };
  patch(trunk,pale,26,4,arc,false,s<0);patch(trunk,pale,26,4,arc,false,s>0);
  for(const b of [0,1])thread(trunk,gold,t=>arc(t,b),.003,20);
  for(let j=0;j<8;j++){
    const a=TAU*j/8,r=j%2?.043:.083;
    thread(trunk,ivory,t=>emblem(sin(a)*r*t,.066+cos(a)*r*t,.031),t=>.001+.012*(1-t),5)
  }
  pin(trunk,gold,emblem(0,.066,.032),.026);pin(trunk,gem,emblem(0,.066,.052),.017);
  for(const q of [-1,1])for(const z of [.33,.26]){
    const x=q*z,y=.055+(z===.33?.056:-.044);
    for(const b of [0,1])thread(trunk,gold,t=>emblem(x+(b?0:.039)*(t-.5),y+(b?.079:0)*(t-.5),.034),t=>.0002+.008*sin(PI*t),5)
  }
  }
  // Crupper harness over the croup, clear of the tail.
  const crupper=(u,v,d=0)=>{
   const pos=barrel(1.656*u*s,-.679+.201*u*u-.068*v,.011+d);
   pos[0]+=s*.048*u**2;return pos
  };
  patch(trunk,armored?steel:leather,22,4,crupper,false,s<0);
  for(const b of [.06,.94])thread(trunk,gold,t=>crupper(t,b,.003),.005,19);
  for(let j=1;j<=5;j++)pin(trunk,brass,crupper(j/6,.5,.007),.011);
  if(armored){
   for(let j=0;j<3;j++){
    const plate=(t,u,d=0)=>{
     const a=1.677*t;
     const z=-.524-.099*j-.122*u+.107*t*t-.023*sin(t*PI);
     const out=barrel(a*s,z,.048+.035*smooth(t)-.012*j+d);
     out[0]+=s*.046*t*t;out[2]-=.025*u;
     return out
    };
    patch(trunk,j===1?enamel:steel,14,5,plate,false,s<0);
    thread(trunk,gold,t=>plate(t,.99,.008),.007,15);
    for(const t of [.04,.963])thread(trunk,brass,u=>plate(t,u,.006),.005,9);
    for(const t of [.14,.52,.86])pin(trunk,gold,plate(t,.82,.009),.009)
   }
  }
 }
 }
 merge(trunk);

 // Touchdown order at a walk is near hind, near fore, far hind, far fore.
 // In the gallop the hind pair lead, then the fore pair, then suspension.
 h.studioStride=fast=>fast?4.02:1.46;
 const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
 const rotate=(x,y,z)=>new Q().setFromEuler(new T.Euler(x,y,z,'YXZ'));
 function carry(t,fast){
   const a=TAU*t,sw=sin(a-.23),b=cos(a),bounce=fast?.071*cos(a+.773):.018*cos(2*a-.68);
   const bank=fast?-.024*sin(a+.45):.026*cos(a+.57);
   const pitch=fast?.105*sin(a-1.257):.028*cos(a*2-.511);
   trunk.position.set((fast?.02:.032)*sw,1.294+bounce,fast?.032*sin(a+.52):.009*cos(a*2));
   trunk.quaternion.copy(rotate(pitch,(fast?.032:.046)*b,bank));
   // The human pelvis sits at the withers. Stabilize the head separately so
   // the rider absorbs the downward beat in the spine instead of seesawing.
   const S=c.segs,base=S.torso.position,body=S.torso.quaternion;
   base.set(0,.17,.631).applyQuaternion(trunk.quaternion).add(trunk.position).applyMatrix4(h.root.matrix);
   const lean=(fast?.241:.085)+pitch*.48;
   body.copy(rotate(lean,(fast?-.048:-.091)*cos(a+.412),bank*.62));
   S.head.position.set(0,.576,0).applyQuaternion(body).add(base);
   S.head.quaternion.copy(rotate(.027+pitch*.179,.042*sin(a-.95),bank*.24));
   for(const s of [-1,1]){
     const side=s>0?'L':'R',u=S['uArm'+side],f=S['fArm'+side];
     u.position.set(s*.209,.509,0).applyQuaternion(body).add(base);
     const wave=s*cos(a-.307),push=fast?.012*wave-.076*sin(a+.01):.081*wave;
     const dir=new V(.131*s,fast?-.236:-.28,(fast?-.119:-.037)+push).normalize().applyQuaternion(body);
     u.quaternion.setFromUnitVectors(up,dir);f.position.copy(u.position).addScaledVector(dir,.28*u.scale.y);
     dir.set(s*.042,fast?-.063-.087*b:-.214+.062*wave,.258+push*.44).normalize().applyQuaternion(body);
     f.quaternion.setFromUnitVectors(up,dir)
   }
 }
 // Four blended frames per leg keep the hoof rigid and let the cannons
 // swing about the carpus (front) or hock (hind), rather than shearing.
 const legsFrame=()=>Array.from({length:4},()=>new Float64Array(11));
 function frame(a,x,y,z,height,dy,dz,ny,nz){
   a[0]=x;a[1]=y-height*dy;a[2]=z-height*dz;
   a[3]=dy;a[4]=dz;a[5]=ny;a[6]=nz;
   const scale=1/max(.36,dy*dy+dz*dz);a[7]=dy*scale;a[8]=dz*scale;
 }
 function gait(L,t,fast,bones,hip){
   const s=L.side,front=L.front;
   const touch=fast?(front?.362:0)+(s>0?.136:0):(front?.247:0)+(s>0?.5:0);
   const u=(1+t-touch)%1,duration=fast?.251:.612;
   const step=sat((u-duration)/(1-duration)),lift=sin(step*PI)**2;
   const advance=h.studioStride(fast)*(.5*duration-u+smooth(step));
   const zf=front?.595:-.595;
   const z=zf+advance+(front?.048:-.035);
   // In the gathered interval a hind hoof passes underneath the folded
   // foreleg, whose toe is already rolling off the ground.
   const tucked=fast&&front?smooth((u-.269)/.136)*smooth((.646-u)/.197):0;
   // Rollover around the toe, followed by a tucked recovery and a nearly
   // flat landing. During support z decreases at constant ground speed.
   const flex=lift*((fast?.841:.562)*(front?1:.724)*cos(step*PI-.29)+.176)+.412*tucked;
   const cf=cos(flex),sf=sin(flex);
   const y=.002+.336*tucked+lift*((fast?.181:.092)*(front?1:.832)*(1+.177*cos(step*PI))+.057);
   const x=s*(.172+(front?.025:0)+lift*.019+.059*tucked);
   const sole=L.hoof.position;
   sole.set(x,y,z);
   frame(bones[0],x,y,z,0,cf,sf,-sf,cf);
   const hz=z+.128*sf,hy=y+.128*cf;
   hip.set(s*.186,-.159,zf).applyQuaternion(trunk.quaternion).add(trunk.position);
   // Protraction on the barrel gives the leg reach while preserving the
   // strong silhouette of the scapula and gluteal muscles.
   hip.z+=(front?.252:.204)*advance;
   hip.y-=.109*advance*advance;
   const dz=hip.z-hz,dy=hip.y-hy,len=sqrt(dz*dz+dy*dy);
   const sq=.284-.25*len*len;
   const bend=(front?1:-1)*sqrt(.5*(sq+sqrt(sq*sq+.0014))+.001);
   const ky=hy+.501*dy-bend*dz/len,kz=hz+.501*dz+bend*dy/len;
   const n=kz-hz,p=ky-hy,b=hip.y-ky,d=hip.z-kz;
   const lower=1/sqrt(n*n+p*p),upper=1/sqrt(b*b+d*d);
   frame(bones[1],.72*x+.28*hip.x,hy,hz,.128,p/.502,n/.502,-n*lower,p*lower);
   frame(bones[2],.25*x+.75*hip.x,ky,kz,.63,b/.51,d/.51,-d*upper,b*upper);
   hip.set(s*.186,0,zf).applyQuaternion(trunk.quaternion).add(trunk.position);
   const pitch=trunk.rotation.x,c=cos(pitch),r=sin(pitch);
   frame(bones[3],hip.x,hip.y,hip.z,1.3,c,r,-r,c)
 }
 function skinStride(buffers,bones){
   for(const {pos,rest,normal,axes,blend} of buffers){
     const out=pos.array,n=normal.array;
     for(let i=0,r=0,j=0;i<pos.count;i++,r+=3,j+=2){
       const q=blend[j],w=blend[j+1],v=1-w,A=bones[q],B=bones[q+1];
       const y=rest[r+1],z=rest[r+2],ny=axes[r+1],nz=axes[r+2];
       out[r]=rest[r]+v*A[0]+w*B[0];
       out[r+1]=v*(A[1]+A[3]*y+A[5]*z)+w*(B[1]+B[3]*y+B[5]*z);
       out[r+2]=v*(A[2]+A[4]*y+A[6]*z)+w*(B[2]+B[4]*y+B[6]*z);
       n[r+1]=v*(A[7]*ny+A[5]*nz)+w*(B[7]*ny+B[5]*nz);
       n[r+2]=v*(A[8]*ny+A[6]*nz)+w*(B[8]*ny+B[6]*nz)
     }
     pos.needsUpdate=normal.needsUpdate=true
   }
 }

 const limbs=h.legs.map(L=>{
  const seg=group(root),s=L.side,f=L.front;
  const section=f?[
   [.066,.056,.066,.018],[.15,.053,.059,-.018],[.209,.064,.071,-.034],
   [.292,.046,.054,-.021],[.43,.045,.052,-.008],[.555,.059,.066,.018],
   [.625,.069,.081,.013],[.702,.069,.077,-.021],[.834,.091,.118,-.048],
   [.934,.126,.167,-.064],[1.07,.151,.201,-.047],[1.217,.151,.21,-.053],
   [1.36,.122,.18,-.063],[1.465,.074,.111,-.087],[1.562,.005,.007,-.103]
  ]:[
   [.066,.064,.077,.017],[.144,.061,.064,-.034],[.215,.069,.073,-.053],
   [.334,.053,.059,-.048],[.446,.054,.066,-.04],[.543,.067,.082,-.037],
   [.615,.076,.09,-.036],[.686,.079,.111,.012],[.774,.097,.132,.073],
   [.922,.128,.169,.113],[1.038,.147,.198,.092],[1.142,.172,.217,.031],
   [1.264,.178,.247,-.004],[1.39,.16,.208,-.018],[1.501,.097,.144,-.001],[1.596,.001,.003,.013]
  ];
  const limb=(a,y,d=0)=>{
    const [,w,r,q]=loft(section,y);return [(w+d)*sin(a),y,q+(r+d)*cos(a)]
  };
  const skin=(m,a,b,n,d=0)=>patch(seg,m,14,n,(u,v)=>limb(u*TAU,mix(a,b,v),d),true);
  skin(bay,.656,section[section.length-1][0],19);
  skin(sable,.49,.658,5);
  skin(soot,.215,.49,6);
  skin(hair,.064,.25,6);
  const hoofRing=(a,y,d=0)=>{
   const t=y/.12,q=.097-.027*t+d;return [q*sin(a),y,.034+.018*(1-t)+q*1.16*cos(a)]
  };
  patch(seg,hoof,16,4,(u,v)=>hoofRing(u*TAU,.004+.12*v),true);
  patch(seg,brass,16,3,(u,v)=>hoofRing(u*TAU,.005+.018*v,.002),true);
  ball(seg,hoof,[0,.054,.042],[.081,.055,.081],10);
  for(let i=0;i<13;i++){
    const a=((i*5)%13)/13*TAU,reach=.153+.035*(1-cos(a))+.012*sin(i*2.21);
    const top=limb(a,.25),bottom=limb(a+.08,.25-reach,.027);
    bottom[1]=max(.028,bottom[1]);bottom[2]-=.029;
    curve(seg,i%4===0?ash:hair,[top,limb(a,.184,.009),bottom],t=>.0004+.021*pow(1-t,.87),5,5,.64)
  }
  if(leg?.metal||!selecting&&armored){
   const plate=(u,t,d=0)=>{
    const a=u*TAU;
    return limb(a,.309+.216*t+.015*cos(a+s*.61)*(1+t),.014+d+.012*cos(a)*cos(a))
   };
   patch(seg,leg?.main||enamel,22,8,plate,true);
   const trim=leg?.trim||gold;
   for(const z of [.025,.96])patch(seg,trim,22,3,(u,v)=>plate(u,z+.043*(v-.5),.004),true);
   for(const angle of [0,.5])thread(seg,trim,t=>plate(angle,t,.003),.005,6);
   ball(seg,trim,plate(s*.25,.48,.003),[.01,.034,.025],7);
   ball(seg,leg?.accent||gem,plate(s*.25,.48,.011),[.008,.021,.012],7);
   if(leg){
    const n=leg.chitin?4:2;
    for(let j=0;j<n;j++){
     const knee=(u,v,d=0)=>limb((u-.5)*3.65,.515+(.14/n)*(j+v)+.038*sin(u*PI),.011+d+.008*sin(v*PI));
     patch(seg,j%2?leg.main:leg.shadow,14,5,knee);thread(seg,trim,t=>knee(t,.926,.003),.003,13)
    }
   }
  }else if(leg){
   for(let i=0;i<6;i++){
    const wrap=(u,v,d=0)=>limb(u*TAU,.305+.046*i+.059*v+.021*cos(u*TAU+.438*i),.008+.003*sin(v*PI)+d);
    patch(seg,i%2?leg.main:leg.shadow,20,6,wrap,true);
    thread(seg,leg.trim,t=>wrap(t,.92,.001),.0024,20)
   }
  }
  if(foot){
   const shoe=(u,v,d=0)=>hoofRing(u*TAU,.011+.093*v,.004+d+.005*sin(PI*v));
   patch(seg,foot.main,20,8,shoe,true);
   for(const y of [.097,.898])thread(seg,foot.trim,u=>shoe(u,y,.003),.0038,22);
   if(foot.metal){
    for(let i=0;i<7;i++)pin(seg,foot.rim,shoe((i-3)/10,.5,.004),.006);
    const pommel=(u,v,d=0)=>limb(u*TAU,.163+.083*v+.014*sin(u*TAU),.021+.005*sin(PI*v)+d);
    patch(seg,foot.shadow,18,6,pommel,true);
    for(const y of [.097,.898])thread(seg,foot.trim,u=>pommel(u,y,.003),.0033,22)
   }else{
    for(let i=0;i<3;i++)patch(seg,i%2?foot.main:foot.shadow,17,4,(u,v)=>limb(u*TAU,.154+.032*i+.046*v+.019*cos(u*TAU+i),.019+.003*sin(PI*v)),true)
   }
  }
  merge(seg);
  // Match normals at the intersection of the muscled shoulder and the barrel.
  const field=(x,y,z)=>{
    const [,r,h,c]=loft(ribs,z),t=(y-1.3-c)/h;
    return sqrt((x/(r*(1-.115*t)))**2+t*t)-1
  };
  const slope=t=>6*sat(t)*(1-sat(t));
  const buffers=seg.children.map(o=>{
   o.frustumCulled=false;
   const {position:pos,normal}=o.geometry.attributes,rest=pos.array.slice(),ny=new Float32Array(pos.count);
   pos.setUsage(T.DynamicDrawUsage);
   normal.setUsage(T.DynamicDrawUsage);
   // Weighted deformation across hip, knee and pastern.
   const w=new Float32Array(pos.count*4);
   for(let j=0;j<pos.count;j++){
    const y=pos.getY(j);
    if(o.material===bay&&y>.79){
     const x=pos.getX(j)+s*.186,z=pos.getZ(j)+(f?.595:-.595),e=.001;
     const n=new T.Vector3(field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)).normalize();
     const v=new T.Vector3().fromBufferAttribute(normal,j).lerp(n,(.93+.26*min(0,n.y))*smooth(1-abs(field(x,y,z))/.52)).normalize();
     normal.setXYZ(j,v.x,v.y,v.z)
    }
    ny[j]=normal.getY(j);
    const u=(y-.535)/.66,v=(y-.12)/.547,a=smooth(u),b=smooth(v),da=slope(u)/.66;
    w[4*j]=a;w[4*j+1]=b*(1-a);w[4*j+2]=da;w[4*j+3]=slope(v)/.547*(1-a)-b*da
   }
   const blend=new Float32Array(pos.count*2);
   for(let j=0;j<pos.count;j++){
     const y=rest[3*j+1];
     blend[2*j]=y<.37?0:y<.889?1:2;
     blend[2*j+1]=y<.37?smooth((y-.131)/.126):y<.889?smooth((y-.526)/.196):smooth((y-.911)/.47)
   }
   return {pos,rest,w,normal,ny,axes:normal.array.slice(),blend}
  });
  const bones=legsFrame(),socket=new V();
  let active=false;
  return (phase,moving,fast)=>{
   if(moving){
     active=true;gait(L,phase,fast,bones,socket);skinStride(buffers,bones);return
   }
   if(active){for(const {normal,axes} of buffers)normal.array.set(axes);active=false}
   const hip=L.up.position,knee=L.lo.position,sole=L.hoof.position;
   const ky=knee.y-.63,kz=mix(knee.z,.5*(hip.z+sole.z),f?.67:.52);
   for(const {pos,rest,w,normal,ny} of buffers){
    const arr=pos.array,n=normal.array;
    for(let j=0,r=0;j<pos.count;j++,r+=3){
     const a=w[4*j],b=w[4*j+1],q=1-a-b;
     arr[r]=rest[r]+a*hip.x+b*knee.x+q*sole.x;
     arr[r+1]=rest[r+1]+a*(hip.y-1.14)+b*ky+q*sole.y;
     arr[r+2]=rest[r+2]+a*hip.z+b*kz+q*sole.z;
     // Inverse transpose of the local shear keeps polished metal lit correctly.
     const da=w[4*j+2],db=w[4*j+3],dq=-da-db;
     const dx=da*hip.x+db*knee.x+dq*sole.x,dy=1+da*(hip.y-1.14)+db*ky+dq*sole.y,dz=da*hip.z+db*kz+dq*sole.z;
     n[r+1]=(ny[j]-n[r]*dx-n[r+2]*dz)/max(.2,dy)
    }
    normal.needsUpdate=pos.needsUpdate=true
   }
  }
 });
 // Layered silver plume. Its tip trails the dock, with extra lift at speed.
 const tail=group(trunk);tail.name='Silver plume';tail.position.set(0,.148,-.794);
 for(let i=0;i<17;i++){
  const a=i*2.4,r=.075*sqrt(i/17),x=sin(a)*r,z=cos(a)*r;
  const length=.76+.137*cos(2*a)+.036*sin(i);
  const pts=[[.37*x,.013,0],[x,-.044,-.164+z*.6],[1.26*x+.014,-.209,-.26+z],[1.34*x+.03,-.589*length,-.277+z],[1.56*x-.022,-.804*length,-.305+z],[x*1.97-.004,-length,-.337+.05*sin(i)]];
  curve(tail,i%3===1?ash:i%3===2?ivory:hair,pts,t=>.0003+(.034+.015*sin(PI*t))*pow(1-t,.36),14,6,.72)
 }
 merge(tail);
 const plumage=tail.children.map(o=>{o.frustumCulled=false;const attr=o.geometry.attributes.position;attr.setUsage(T.DynamicDrawUsage);return {attr,rest:attr.array.slice()}});
 function animate(phase,clip){
   const fast=clip==='run',moving=fast||clip==='walk';
   if(moving)carry(phase,fast);
   else{trunk.position.copy(h.body.position);trunk.quaternion.copy(h.body.quaternion)}
   for(const update of limbs)update(phase,moving,fast);
   const a=TAU*phase,p=clip==='run'?1:clip==='walk'?.48:clip==='jump'?.51*(1-cos(a)):0;
   for(const {attr,rest} of plumage){
    for(let j=0,r=0;j<attr.count;j++,r+=3){
      const t=sat(-rest[r+1]),tr=t*t;
      attr.array[r]=rest[r]+t*.086*sin(a+.6-t*2.84)+tr*.055*cos(2*a-t*3.2);
      attr.array[r+1]=rest[r+1]+tr*(.026*cos(a-t)+p*.23);
      attr.array[r+2]=rest[r+2]-tr*(.033*cos(a*2-t*3)+p*.298)
    }
    attr.needsUpdate=true
   }
 }
 animate(0,'idle');return animate;
};
