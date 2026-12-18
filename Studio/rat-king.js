'use strict';
window.LabKing=(()=>{
 const {paint,lit,ball,curve,patch,star,loops,merge,gleam,mesh}=Celestial;
 const T=THREE,V=T.Vector3,Q=T.Quaternion,E=T.Euler,{PI,sin,cos,min,max,abs,sqrt,pow,exp}=Math,tau=PI*2;
 const clips={
 idle:{name:'Idle',seconds:5,help:'The king sniffs the air while his court mills around him.'},
 walk:{name:'Prowl',seconds:1.7,help:'The rats move at a cautious pace.'},
 run:{name:'Scurry',seconds:1.15,help:'The court runs together.'},
 jump:{name:'Scatter',seconds:3.6,help:'The king sounds the alarm and the swarm disperses.'},
 attack:{name:'Swarm',seconds:3.4,help:'The swarm surges ahead of the king.'},
 guard:{name:'Circle',seconds:5.2,help:'The rats form a moving perimeter.'},
 cast:{name:'Split',seconds:4.4,help:'Two scouting parties peel away from the king.'},
 wave:{name:'Rally',seconds:4,help:'The king calls the swarm back around his feet.'}
 };
 const gear={main:[{id:'',name:'Empty'},{id:'key',name:'Vault key'}],off:[{id:'',name:'Empty'},{id:'lantern',name:'Ghostlight lantern'}]};
 function icon(n){
  const paths={jump:'M9 9 3 3M3 8V3H8M15 9 21 3M16 3H21V8M15 15 21 21M16 21H21V16M9 15 3 21M3 16V21H8',attack:'M8 8 12 3 16 8M12 3V16M2 14 5 10 8 14M5 10V21M16 14 19 10 22 14M19 10V21',guard:'M4 10A8 8 0 0 1 19 8L20 4M19 8 15 7M20 14A8 8 0 0 1 5 16L4 20M5 16 9 17M13.5 12A1.5 1.5 0 1 1 10.5 12A1.5 1.5 0 1 1 13.5 12',cast:'M12 21V14Q12 10 4 4M4 9V4H9M12 14Q12 10 20 4M15 4H20V9',wave:'M3 3 9 9M9 4V9H4M21 3 15 9M20 9H15V4M21 21 15 15M20 15H15V20M3 21 9 15M4 15H9V20'};
  if(!paths[n])return LabIcon(n);
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
 }
 const rot=(x=0,y=0,z=0)=>new Q().setFromEuler(new E(x,y,z,'YXZ'));
 const group=(p,n)=>{const g=new T.Group();g.name=n;p.add(g);return g};
 const smooth=t=>(t=max(0,min(1,t)),t*t*(3-2*t));
 const profile=[[-.28,.01,.01,-.086],[-.205,.24,.23,-.074],[-.08,.335,.295,-.05],[.09,.355,.345,-.018],[.235,.312,.293,.006],[.42,.304,.262,.035],[.51,.285,.232,.052],[.62,.206,.189,.086],[.685,.15,.146,.109]];
 function surface(a,y,d=0){
   let i=0;while(i<profile.length-2&&profile[i+1][0]<y)i++;
   const A=profile[max(0,i-1)],B=profile[i],C=profile[i+1],D=profile[min(i+2,profile.length-1)],w=C[0]-B[0],t=min(1,max(0,(y-B[0])/w));
   const dim=j=>{const b=B[j],d=C[j]-B[j],g=w*(C[j]-A[j])/(C[0]-A[0]),h=w*(D[j]-b)/(D[0]-B[0]);return b+t*(g+t*(3*d-2*g-h+t*(g+h-2*d)))};
   return [sin(a)*(dim(1)+d),y,dim(3)+cos(a)*(dim(2)+d)]
 }
 function palette(){
  const k={surface,fur:paint(0x584b48,.87),shadow:paint(0x302832,.94),light:paint(0x948079,.89),cream:paint(0xd8bfa0,.91),gold:paint(0xd5933c,.34,.77),shine:paint(0xffdc85,.27,.74),
   skin:paint(0xb7655b,.67),ink:paint(0x19151c,.53),red:paint(0x871b35,.81),garnet:paint(0x9d1029,.22,.34,0x660713,.4),glow:paint(0xffb359,.25,.2,0xff6512,.8),
   russet:paint(0x7c4941,.75),bronze:paint(0x8c5424,.43,.65),ebony:paint(0x271e1c,.58,.16),claw:paint(0xe0b996,.52),belt:paint(0x462622,.8),taupe:paint(0x70605a,.92)};
  if(window.ratFuzz)for(const mat of [k.fur,k.shadow,k.cream,k.taupe,k.light])ratFuzz(mat);
  return k
 }
 function trunk(m,k){
  const p=m.c.segs.torso,rand=GX.rng(891);
  patch(p,k.fur,48,25,(u,v)=>surface(tau*u,-.28+v*.965),true);
  const bib=(u,v,d=.005)=>{
   const a=(u-.5)*2*(.64+.29*v+.047*sin(v*19)+.016*cos(41*v))*pow(max(.001,sin(PI*v*.86)),.42);
   const y=-.229+.883*v;
   return surface(a,y,d)
  };
  patch(p,k.cream,22,23,(u,v)=>bib(u,v));
  for(let j=0;j<120;j++){
   const a=(rand()-.5)*tau,y=-.158+.69*rand(),dev=rand()*.044+.021,b=surface(a,y,.001),end=surface(a+.055*sin(a),y-dev,.005+rand()*.007);
   const color=abs(a)<.74?(rand()<.72?k.cream:k.light):rand()<.42?k.fur:k.taupe;
   curve(p,color,[b,surface(a+.03*sin(a),y-dev*.45,.011),end],t=>.0001+.008*sin(PI*t)**.7,4,4,.55)
  }
  if(m.gear.torso){merge(p);return}
  // A braided strap, coin studs and a scavenger's leather pouch.
  const strap=(a,v,d=0)=>surface(a,.025+.051*cos(a+.86)+.093*v,.011+.007*sin(PI*v)+d);
  patch(p,k.belt,48,5,(u,v)=>strap(u*tau,v),true);
  for(const v of [.07,.91])curve(p,k.bronze,Array.from({length:45},(_,i)=>strap(i/44*tau,v,.002)),.004,48,5);
  for(let i=0;i<20;i++)ball(p,k.gold,strap(i/20*tau,.5,.006),[.009,.009,.009],7);
  const clasp=group(p,'Seal');clasp.position.set(...strap(-.03,.5,.009));
  loops(clasp,k.gold,[0,0,.001],.058,.009);ball(clasp,k.ebony,[0,0,.003],[.057,.057,.017],15);
  star(clasp,k.shine,[0,0,.019],.039,.56,.005,5);ball(clasp,k.garnet,[0,0,.026],[.014,.015,.009],10);merge(clasp);
  const bag=group(p,'Purse');bag.position.set(...strap(.72,.43,.035));bag.rotation.y=.69;
  ball(bag,k.belt,[0,-.055,0],[.106,.113,.056],15);ball(bag,k.ebony,[0,-.006,.023],[.099,.058,.044],12);
  ball(bag,k.gold,[0,-.034,.064],[.018,.018,.009],10);
  for(let i=-3;i<=3;i++)curve(bag,k.bronze,[[.019*i-.004,-.092+.004*i*i,.053-.002*i*i],[.019*i+.005,-.092+.004*i*i,.053-.002*i*i]],.0023,3,5);
  curve(bag,k.bronze,[[-.09,-.017,.038],[0,-.058,.058],[.09,-.017,.038]],.004,12,5);merge(bag);
  merge(p);
  if(m.gear.armor&&window.makeRatRobe)makeRatRobe(p,k,false)
 }
 function limb(p,k,kind,s){
  const hind=kind==='thigh',shin=kind==='shin',fore=kind==='fArm',r=hind?.179:shin?.098:fore?.078:.101,len=hind?.291:shin?.27:fore?.28:.288;
  const shape=(u,t,d=0)=>{
    const a=tau*u,f=hind?1-.34*t:fore?.99-.53*t-.26*Math.pow(t,15):shin?1-.395*t:1-.20*t,R=r*f*(.915+.155*sin(t*PI))+d;
    return [R*sin(a),len*t,R*cos(a)*(hind?1.23:.87)]
  };
  patch(p,fore?k.taupe:k.fur,18,9,(u,v)=>shape(u,v),true);
  ball(p,k.fur,[0,.016,0],[r*.94,r*.92,r*(hind?1.2:.88)],13);
  ball(p,fore?k.russet:k.fur,[0,len*(fore?.889:.96),0],[r*(fore?.386:.68),r*(fore?.412:.655),r*(fore?.399:.77)],12);
  const rand=GX.rng(305+s*2);
  for(let j=0;j<17;j++){
    const u=rand(),v=rand()*.6;
    curve(p,j%3?k.taupe:k.fur,[shape(u,v),shape(u+.016,v+.115,.003),shape(u+.031,v+.22,-.003)],t=>.0001+.004*sin(PI*t),4,4)
  }
  if(fore){
   patch(p,k.belt,26,6,(u,v)=>shape(u,.53+v*.36,.009),true);
   for(const t of [.545,.868])patch(p,k.gold,24,4,(u,v)=>shape(u,t+v*.031,.01+.004*sin(v*PI)),true);
   for(let i=0;i<8;i++)ball(p,k.gold,shape(i/8,.69,.009),[.008,.008,.008],7)
  }
  merge(p)
 }
 function paw(p,k,s,foot,closed){
  if(foot){
    ball(p,k.shadow,[0,.019,-.028],[.086,.077,.111],14);
    ball(p,k.russet,[0,-.016,.070],[.085,.048,.142],13);
    for(let j=-2;j<=2;j++){
     const b=.219-.013*abs(j)**2,x=j*.042;
     curve(p,k.skin,[[j*.024,-.02,.096],[j*.038,-.033,.142],[x,-.037,b-.022],[x,-.046,b]],t=>.023-.011*t,8,7);
     curve(p,k.claw,[[x,-.044,b-.01],[x,-.044,b+.009],[x+.003*j,-.061,b+.034]],t=>.012*(1-t)+.0001,5,6)
    }
  }else{
    ball(p,k.russet,[.025*s,0,-.012],[.047,.075,.049],13);
    for(let i=0;i<4;i++){
     let u=(i-1.5)*.032;
     const f=closed?[[.05*s,u,-.015],[.052*s,u,.023],[.011*s,u,.049],[-.02*s,u,.036],[-.034*s,u-.004,.014]]:
      [[.036*s,u,-.016],[.048*s,u,.03],[.025*s,u-.015,.083],[-.005*s,u-.041,.10],[-.033*s,u-.057,.084]];
     curve(p,k.skin,f.slice(0,4),t=>.017-.004*t,9,7);
     curve(p,k.claw,f.slice(3),t=>.012*(1-t)+.0002,5,6)
    }
    curve(p,k.skin,[[.024*s,-.02,-.019],[-.039*s,.006,-.024],[-.046*s,.049,.003]],t=>.022-.009*t,9,7)
  }
  merge(p)
 }
 function lantern(parent,k){
  const p=group(parent,'Lantern'),light=lit(0xc1fff0),aqua=paint(0x49c9af,.19,.11,0x24ffae,.82);
  loops(p,k.gold,[0,-.028,0],.068,.011,[0,.25,.02],.86);
  const tier=(top,r,h,mat,b=1)=>{
   const g=new T.CylinderGeometry(r*b,r,h,8);g.translate(0,top-h*.5,0);mesh(g,mat,p)
  };
  tier(-.083,.035,.054,k.gold,.61);tier(-.111,.108,.068,k.bronze,.26);
  tier(-.172,.115,.021,k.shine);tier(-.189,.087,.157,aqua);
  tier(-.34,.11,.025,k.gold);tier(-.364,.042,.042,k.bronze,2.47);
  for(let i=0;i<8;i++){
   const angle=tau*i/8,x=.094*sin(angle),z=.094*cos(angle);
   curve(p,k.gold,[[x,-.183,z],[x*1.04,-.27,z*1.04],[x,-.361,z]],.007,5,6);
   const t=angle+PI/8;
   ball(p,light,[sin(t)*.082,-.266,cos(t)*.082],[.011,.055,.011],8)
  }
  ball(p,k.gold,[0,-.405,0],[.022,.025,.022],10);merge(p);
  gleam(p,0x47ffcb,[0,-.27,.045],.59,.61,.43);
  const lamp=new T.PointLight(0x70ffc3,1,.96,2);lamp.position.set(0,-.24,.035);p.add(lamp);
  return lamp
 }

 function makeTail(p,k){
  const path=new T.CatmullRomCurve3([[0,.38,-.182],[.028,.259,-.447],[.092,.102,-.604],[.265,.052,-.666],[.565,.046,-.583],[.806,.041,-.436],[.945,.045,-.233],[.934,.124,-.076],[.853,.198,-.055]].map(a=>new V(...a)));
  const a=curve(p,k.russet,path.points.map(x=>x.toArray()),t=>(.071*(1-t)**.72+.003)*(.958+.043*cos(t*32*tau)),98,9);
  const attr=a.geometry.attributes.position;attr.setUsage(T.DynamicDrawUsage);
  const rest=attr.array.slice();a.frustumCulled=false;
  return (t,pelvis,pace=0)=>{
    for(let j=0;j<=98;j++){
     const q=j/98,l=(1-q)**3;
     const slip=pace*smooth((q-.24)/.76);
     const x=pelvis.x*l+.12*q*sin(t-q*PI)-slip*.137*cos(t-q*4.11);
     const y=(pelvis.y-.55)*l+.106*q**6*(1+cos(2*t+q*5))+slip*(.111+.043*sin(4*t-q*7.73));
     const z=pelvis.z*l+.119*q*sin(t*2-3*q)-slip*(.392-.083*sin(t*2-5*q));
     for(let i=j*9;i<j*9+9;i++)attr.setXYZ(i,rest[i*3]+x,max(.006,rest[i*3+1]+y),rest[i*3+2]+z)
    }
    attr.needsUpdate=true
  }
 }
 function create(id,gear){
  const k=palette(),root=new T.Group(),S={},c={segs:S},m={root,c,id,gear};
  for(const name of ['head','torso','uArmR','fArmR','uArmL','fArmL','thighR','thighL','shinR','shinL','footL','footR'])S[name]=group(root,name);
  trunk(m,k);
  m.face=makeRatHead(S.head,k);
  if(gear.armor){
   const crown=group(S.head,'Gutter crown');crown.position.set(0,.388,.035);crown.rotation.z=-.095;makeRatCrown(crown,k)
  }
  if(gear.main){c.weaponObj=group(root,'Vault key');makeRatKey(c.weaponObj,k)}
  if(gear.off){c.offObj=group(root,'Ghostlight');m.lamp=lantern(c.offObj,k)}
  for(const s of [-1,1]){
   const side=s<0?'R':'L';
   for(const part of ['uArm','fArm','thigh','shin'])limb(S[part+side],k,part,s);
   paw(S['foot'+side],k,s,true);
   const palm=c['palm'+side]=group(root,'palm'+side);paw(palm,k,s,false,s===1?gear.off:gear.main)
  }
  m.tail=makeTail(root,k);m.pack=group(root,'Court');
  m.swarm=makeRatSwarm(m.pack,gear.count);
  m.pack.traverse(o=>{if(o.isInstancedMesh&&!o.instanceColor){const white=new T.Color(0xffffff);for(let i=0;i<o.count;i++)o.setColorAt(i,white)}});
  sample(m,'idle',0);
  return m
 }
 function setLimb(o,a,b,len){
  const v=b.clone().sub(a);o.position.copy(a);o.scale.y=v.length()/len;
  o.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize())
 }
 function sample(m,id,phase){
  const {c}=m,S=c.segs,t=phase*tau,b=sin(t),d=sin(2*t),e=cos(t),step=id==='walk'||id==='run',run=id==='run',f=step?1:0;
  const ease=(start,peak,off,end)=>smooth((phase-start)/(peak-start))*(1-smooth((phase-off)/(end-off)));
  const call=id==='wave'?ease(.04,.29,.64,.96):0,scatter=id==='jump'?ease(.02,.24,.49,.9):0;
  const rush=id==='attack'?ease(.15,.35,.62,.95):0,split=id==='cast'?ease(.06,.33,.68,.96):0;
  const guard=id==='guard'?ease(0,.19,.82,1):0,raise=call+split*.7+scatter;
  // Two short, purposeful strides in one court cycle. Pelvis leads the
  // shoulders, with a low loaded beat before the spring of the trailing paw.
  const stride=2*t,period=run?.992:.625,plant=run?.353:.627;
  const load=cos(stride-PI*plant),sway=sin(stride-.245);
  const press=cos(2*stride-(run?.31:.097)*tau),walking=-cos(stride-.19);
  m.strideDistance=step?2*period:0;
  const p=step?new V((run?.024:.055)*load+.006*b,
    (run?.536:.548)-(run?.036:.015)*press+.006*b,.008*sway):
    new V(.016*b,.55+.011*d+.021*raise-.094*guard-.068*rush,.063*rush);
  const angle=step?rot((run?.239:.105)+.016*sin(2*stride+.54),
    (run?.138:.095)*cos(stride-.3),-(run?.049:.067)*cos(stride-.84)):
    rot(.046+.025*d-.095*raise+.184*rush,.057*b+.106*guard-.125*rush,.021*e-.08*call+.049*split);
  S.torso.position.copy(p);S.torso.quaternion.copy(angle);
  const point=(x,y,z)=>new V(x,y,z).applyQuaternion(angle).add(p);
  S.head.position.copy(point(0,.59,.11));
  if(step)S.head.quaternion.copy(rot(-.046+.028*cos(2*stride-.4)+.013*sin(3*t),.096*sin(t+.42)+.034*cos(stride-.67),-.022*sin(stride+.42)));
  else S.head.quaternion.copy(angle).multiply(rot(-.116+.041*sin(3*t)-.05*raise-.2*rush-.11*guard,.09+.137*b-.28*split*cos(t)+.238*guard*sin(t*2),.022*d-.056*call));
  for(const s of [-1,1]){
   const side=s===1?'L':'R',left=s===1;
   const sh=point(s*.291,.444,.028),el=new V(),hand=new V(),target=point(
     s*(.517+.083*split+.08*scatter-.054*rush+.03*guard),
     (left?.35:.307)+.018*sin(2*t+s)+raise*(left?.381:.259)+rush*(left?-.11:.185)+.053*guard+.026*call*sin(t*4+s),
     .409+.022*e+(left?-.038:.025)+s*(run?.161:.092)*walking*f-.174*split+.071*rush-.139*scatter);
   if(step){
     target.y+=.056*s*walking+(run?.009:-.104)+.034*press;
     target.z-=run?.048:.084;
   }
   ik2(sh,target,.286,.293,new V(s*.71,-.82,-.52),el,hand);
   setLimb(S['uArm'+side],sh,el,.288);setLimb(S['fArm'+side],el,hand,.28);
   const palm=c['palm'+side];palm.position.copy(hand);
   if(!left){
    const r=rot(.034+.034*d+.883*rush+.101*guard-.11*call,-.033+.101*b,.174-.049*b+.186*scatter-.056*rush-.244*guard);
    palm.quaternion.copy(r);if(c.weaponObj){c.weaponObj.position.copy(hand);c.weaponObj.quaternion.copy(r)}
   }else{
    palm.rotation.set(.069-.24*raise,.22*sin(t),-.216-.21*call);
    if(c.offObj){
     c.offObj.position.copy(hand);c.offObj.rotation.set(.076*d+.127*raise-.225*f*walking,.243*b,.119*sin(t*3)+.142*split+.11*call*sin(4*t));
     m.lamp.intensity=1.16+.18*sin(7*t)+1.45*raise
    }
   }
   const hip=new V(s*.217,.49,.008).add(p).sub(new V(0,.55,0)),knee=new V(),foot=new V();
   const targetFoot=new V(s*(.264+.052*guard),.071,.022+.059*s+s*.086*rush);
   let flex=0;
   if(step){
    const u=(phase*2+(left?0:.5))%1,v=max(0,(u-plant)/(1-plant));
    const lift=sin(PI*v)**2,reach=period*(plant*.5-u+smooth(v));
    // Swing is fast out of the hole, then a measured heel placement. Forefoot
    // rolls on the long central claw just before the paw leaves support.
    const push=smooth((u-plant+.112)/.112)*smooth((plant+.245-u)/.245);
    flex=push*(run?.384:.214)+lift*((run?.409:.21)*cos(PI*v)-.081);
    const pivot=.248*sin(flex)+.061*(cos(flex)-1);
    const dz=.248*(1-cos(flex))+.061*sin(flex);
    const yaw=s*(run?.119:.154);
    hip.x+=.011*s*sway;hip.z+=.035*s*cos(stride+.061);
    targetFoot.set(s*(run?.236:.247)+s*.026*lift+sin(yaw)*dz,
      .067+max(0,pivot)+lift*(run?.112:.071),reach+.011+cos(yaw)*dz);
   }
   ik2(hip,targetFoot,.291,.268,new V(.317*s,.01,1),knee,foot);
   setLimb(S['thigh'+side],hip,knee,.291);setLimb(S['shin'+side],knee,foot,.27);
   const o=S['foot'+side];o.position.copy(foot);o.rotation.set(flex,s*(step?(run?.119:.154):.235),0,'YXZ')
  }
  m.tail(t,p,step?(run?1:.58):0);m.face(4*phase);m.swarm(id,phase);
  return m
 }
 return {clips,gear,icon,create,sample,lantern,palette}
})();
