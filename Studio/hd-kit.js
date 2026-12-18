'use strict';
// High-detail fittings for Sunder's segmented rig. All coordinates are local metres.
// Shoulder, hand and leg scale is inherited from the race's regular segment groups.
window.HDKit=(()=>{
 const T=THREE,V=T.Vector3,{PI,cos,sin,abs,min,max,sqrt,exp,pow}=Math,tau=PI*2;
 const {paint,lit,ball,curve,patch,loops,mesh,merge,gleam}=Celestial;
 const stock={
  // skin, hair, eyes, cloth, second fabric, metal, edging, leather, light, signature prop, epithet
  human:[0xb67450,0x402720,0x599cb6,0x1d4775,0x741f30,0x7e96ac,0xe5b454,0x57352a,0x7ecaff,'sword','Falcon guard'],
  elf:[0xdba780,0x942e1c,0x42b98a,0x17604b,0x669743,0x407956,0xe9c974,0x61432a,0xa2f49d,'wand_force','Briar warden'],
  dwarf:[0xce865c,0xa74320,0x53b5bc,0x9b331a,0x62251a,0x384451,0xe1924c,0x47271c,0xff9249,'axe','Forge master'],
  orc:[0x67804f,0x211d25,0xe29c35,0x9e2124,0x51232c,0x393e42,0xcc8b40,0x482721,0xff7131,'warhammer','Iron tusk'],
  goblin:[0x8aab49,0x402c25,0xefa039,0xd07a23,0x214b48,0x396268,0xd39144,0x593426,0x9df641,'dagger','Scrap tinker'],
  halfling:[0xd99669,0xc47b35,0x648635,0xb17424,0x406741,0x587e70,0xe4b558,0x593823,0xfbe79b,'wand_heal','Hedgerow minstrel'],
  giant:[0x774336,0xccc2b3,0x88e5ff,0x1f547c,0x43758b,0x617b8b,0xb9d7dd,0x41302d,0x60daff,'mace','Glacier walker'],
  centaur:[0x965231,0xede0c2,0x57d8d9,0x136161,0x203f5d,0x39626b,0xe9b655,0x542c21,0x66e9f3,'spear','Star rider'],
  reptilian:[0x29766a,0xc25328,0xffb128,0xa43b1e,0x13716c,0x286667,0xe8b14d,0x583021,0xffae2d,'wood_spear','Sun priest'],
  troglodyte:[0x807e73,0x474746,0xb8ecdc,0x2e665e,0x405156,0x3c454c,0x83968b,0x463b2c,0x45f1ce,'club','Geode keeper'],
  undead:[0xd9c59d,0x332538,0xb373ff,0x502574,0x2b2440,0x353747,0xb58d4e,0x36272c,0xc180ff,'wand_storm','Grave herald'],
  vampire:[0xc7bbcc,0xe1e1ef,0xed1836,0x911b34,0x3e1220,0x292735,0xd9b990,0x241923,0xff263e,'cutlass','Crimson court'],
  werewolf:[0xb57856,0x352e32,0xfaa831,0x7d2d25,0x3d5160,0x465166,0xa6abbc,0x55352a,0xffa235,'iron_axe','Moon hunter'],
  'wolf-form':[0x413a40,0x302932,0xfaa831,0x792e29,0x383445,0x444858,0xb1b2bf,0x40221e,0xff9b29,'','Moon hunter transformed']
 };
 const defaultGear=id=>({armor:true,main:stock[id][9],off:''});
 const lerp=(a,b,x)=>a+(b-a)*x;
 function palette(id,armored){
  const [skin,hair,iris,accent,second,steel,trim,leather,spark]=stock[id];
  const k={id,armored,skin:paint(skin,.68),hair:paint(hair,.85),iris:paint(iris,.26,.07,iris,.19),accent:paint(accent,.73),second:paint(second,.79),steel:paint(steel,.34,.64),gold:paint(0xe4ac56,.31,.73),trim:paint(trim,.305,.71),leather:paint(leather,.68),dark:paint(0x201c24,.72),ink:paint(0x15161f,.52),cloth:paint(0xd6c6a1,.87),bone:paint(0xe7d3a9,.66),flame:paint(spark,.28,.14,spark,.84),gem:paint(spark,.21,.25,spark,.26),stitch:paint(0xd39b5c,.66),pants:paint(0x372d32,.89)};
  const shade=(m,s)=>{const b=m.clone();b.color.multiplyScalar(s);return b};
  k.deep=shade(k.steel,.435);k.deepSkin=shade(k.skin,.52);k.pale=shade(k.skin,1.46);k.vellum=shade(k.cloth,.56);k.hide=shade(k.leather,1.55);k.enamel=shade(k.accent,.6);k.bright=shade(k.trim,1.5);
  k.wolf=id==='wolf-form';k.dead=id==='undead';k.scales=id==='reptilian';k.stone=id==='troglodyte';k.giant=id==='giant';
  if(k.wolf&&window.ratFuzz)for(const m of [k.skin,k.deepSkin,k.pale,k.hair])ratFuzz(m);
  return k
 }
 const grp=(p,n)=>{const g=new T.Group();p.add(g);g.name=n;return g};
 const path=(p,m,f,r=.0025,n=24,s=5)=>curve(p,m,Array.from({length:n+1},(_,i)=>f(i/n)),r,n,s);
 const pin=(p,m,c,r=.004)=>ball(p,m,c,[r,r,r],6);
 const two=m=>{m.side=T.DoubleSide;return m};
 function loft(rows){
  return function(a,y,d=0){
   let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++;
   const A=rows[max(0,i-1)],B=rows[i],C=rows[i+1],D=rows[min(i+2,rows.length-1)],w=C[0]-B[0],t=max(0,min(1,(y-B[0])/w));
   const val=j=>{const b=B[j]||0,h=C[j]||0,z=h-b,g=(h-(A[j]||0))*w/(C[0]-A[0]),r=((D[j]||0)-b)*w/(D[0]-B[0]);return b+t*(g+t*(3*z-g*2-r+(g+r-2*z)*t))};
   return [(val(1)+d)*sin(a)+val(4),y,(val(2)+d)*cos(a)+val(3)]
  }
 }
 function shell(p,m,fn,a,b,d=0,N=24,h=9){
  patch(p,m,N,h,(u,v)=>fn(u*tau,lerp(a,b,v),d),true)
 }
 function band(p,m,fn,y,w,d=.004,bend=()=>0,n=26){
  patch(p,m,n,5,(u,v)=>{const a=u*tau;return fn(a,y+w*(v-.5)+bend(a),d+min(1,sin(PI*v)*2)*min(.0035,w*.23))},true)
 }
 function cone(p,m,a,b,r,tip=.001,s=6){
  const v=new V(...a),end=new V(...b),d=end.clone().sub(v),g=new T.CylinderGeometry(tip,r,d.length(),s);
  g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize())));g.translate(...v.lerp(end,.5).toArray());return mesh(g,m,p)
 }
 // Carved ridged leaves, lamellae, feathers and fur, with a real raised center line.
 function leaf(p,m,a,b,w,normal=[0,0,1],depth=.006){
  const q=new V(...a),e=new V(...b),d=e.clone().sub(q).normalize(),n=new V(...normal).normalize(),side=n.clone().cross(d).normalize();
  const at=(t,s,r)=>q.clone().lerp(e,t).addScaledVector(side,s*w).addScaledVector(n,r*depth).toArray();
  const pts=[a,at(.37,-1,.06),at(.73,-.7,.01),b,at(.73,.7,.01),at(.37,1,.06),at(.46,0,1),at(.45,0,-.62)];
  const idx=[];for(let i=0;i<6;i++)idx.push(i,(i+1)%6,6,i,7,(i+1)%6);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex(idx);g.computeVertexNormals();mesh(g,m,p)
 }
 function plume(p,m,a,b,w,normal=[0,0,1]){
   leaf(p,m,a,b,w,normal,w*.47)
 }
 function jewel(p,k,center,r,star=0){
  const [x,y,z]=center;
  ball(p,k.deep,center,[r*1.1,r*1.1,r*.33],12);
  const ring=new T.TorusGeometry(r*.84,r*.118,5,16);ring.translate(x,y,z+.002+r*.23);mesh(ring,k.trim,p);
  if(star)for(let j=0;j<star;j++){const a=j*tau/star;leaf(p,k.trim,[x+.19*r*sin(a),y+.19*r*cos(a),z+.34*r],[x+1.36*r*sin(a),y+1.36*r*cos(a),z+.25*r],r*.167,[0,0,1],r*.16)}
  ball(p,k.gem,[x,y,z+r*.31],[r*.397,r*.52,r*.31],8)
 }
 function fur(p,k,fn,y0,y1,rows=4,n=18,size=.04){
  const rand=GX.rng(9213+rows);
  for(let i=0;i<rows;i++)for(let j=0;j<n;j++){
    const a=(j+rand()*.6+i*.55)*tau/n,y=lerp(y0,y1,(i+rand()*.6)/rows),len=size*(1+rand()*.7);
    const nrm=[sin(a),0,cos(a)],m=[k.hair,k.deepSkin,k.pale,k.skin][(rand()*4)|0];
    const b=fn(a+(rand()-.5)*.35,y-len,len*.37);
    plume(p,m,fn(a,y,-.006),b,len*.274,nrm)
  }
 }
 function bones(p,k,part,len,side){
   const r=part==='thigh'?.023:part==='shin'?.017:.014;
   const double=part==='shin'||part==='fArm',mul=side==='L'?1:-1;
   for(let j=0;j<=(double?1:0);j++){
    const x=j?-.023*mul:.008*mul,s=j?.68:1,rr=s*r;
    curve(p,k.skin,[[x*.52,0,0],[x*.94,len*.25,-.006],[x*1.21,len*.72,-.01],[x*.61,len,0]],t=>rr*(.69+.75*pow(abs(2*t-1),4)),13,8);
    for(const y of [0,len])ball(p,k.skin,[x*.63,y,0],[rr*1.36,rr*1.18,rr*1.39],9)
   }
 }
 function ribs(p,k){
  const spine=loft([[-.021,.027,.023,-.003],[.15,.019,.016,-.048],[.35,.024,.022,-.085],[.55,.022,.02,0]]);
  shell(p,k.skin,spine,.018,.568,0,13,17);
  for(let i=0;i<18;i++)band(p,k.skin,spine,.039+.028*i,.023,.007,()=>0,12);
  for(const s of [-1,1]){
   for(let j=0;j<8;j++){
    const r=.131+.074*sin((j+.5)/8*PI),y=.211+.031*j;
    curve(p,k.skin,[[0,y,-.065],[s*.092,y+.008,-.10],[s*r,y,-.036],[s*(r-.014),y-.028,.052],[s*(.115-.007*j),y-.039,.104],[s*max(.009,.078-.019*j),y-.027,.128]],t=>.0125*(.66+.52*sin(PI*t)),17,6);
   }
   curve(p,k.skin,[[0,.449,.087],[s*.083,.464,.079],[s*.169,.479,.053],[s*.237,.484,-.008]],.018,12,7);
   ball(p,k.skin,[s*.095,.031,-.02],[.082,.071,.049],12,[0,.49*s,-s*.52]);
   curve(p,k.skin,[[s*.121,.033,.01],[s*.091,-.034,.048],[s*.03,-.053,.052],[0,.011,.024]],.022,11,7)
  }
  ball(p,k.skin,[0,.351,.125],[.026,.099,.016],12)
 }

 function upper(c,k){
  const p=c.segs.torso,id=k.id,A=k.armored,elf=id==='elf',big=k.wolf||k.giant||id==='orc'||k.stone,round=id==='halfling'||id==='dwarf'||id==='goblin';
  const b=round?.027:elf?-.008:0,s=big?.012:elf?-.01:0;
  const body=loft([[-.102,.008,.01],[-.081,.11,.084],[-.023,.151,.107],[.042,.153,.114],[.108,.142,.107+b*.43],[.185,.133+b,.098+b,.007],[.284,.147+b*.6,.106+b*.65,.006],[.354,.173+s,.133+s],[.411,.189+s,.136+s,.005],[.462,.193,.121],[.494,.162,.096],[.526,.093,.077],[.545,.068,.063],[.599,.064,.063],[.626,.046,.049]]);
  k.body=body;
  const clothed=!(big||k.scales||k.dead);
  const base=clothed?(k.outfit==='rags'?k.skin:id==='vampire'?k.ink:id==='halfling'?k.cloth:k.second):k.skin;
  if(k.dead)ribs(p,k);
  else{
   shell(p,k.skin,body,.455,.626,0,26,12);
   shell(p,base,body,-.102,.529,.002,36,27);
   if(!clothed){
    for(const l of [-1,1]){
     const pos=body(l*.46,.392);ball(p,k.skin,pos.map((v,j)=>j===2?v-.024:v),[.097,.073,.042],16,[0,.27*l,-.073*l]);
     if(id==='orc'||k.giant)for(let j=0;j<3;j++){
       const col=id==='orc'?k.accent:k.gem;
       path(p,col,v=>body(l*(.69-.51*v+.094*j),.38-.139*v+.013*j,.022-.019*v),.0066-j*.0007,10)
     }
    }
    if(k.scales){
     for(let j=0;j<7;j++){
      const h=.164+.047*j;
      band(p,k.pale,body,h,.035,.005,a=>.013*cos(2*a),26);
      for(let i=0;i<12;i++){const a=.48+i*.474+.137*(j%2);leaf(p,i%2?k.deepSkin:k.skin,body(a,h+.04,.003),body(a,h-.031,.02),.031,[sin(a),0,cos(a)])}
     }
    }
    if(k.stone)for(let i=0;i<22;i++){
      const a=2.15*sin(i*19),y=.22+.231*(.5+.5*cos(i*7));pin(p,i%3?k.deepSkin:k.pale,body(a,y,.003),.008+(i%4)*.0018)
    }
   }
   if(clothed&&!k.shared){
    band(p,k.leather,body,.509,.027,.006,a=>-.033*max(0,cos(a))**5);
    band(p,k.stitch,body,.516,.005,.01,a=>-.033*max(0,cos(a))**5);
    if(!A)for(let j=0;j<4;j++){
      const h=.33+.035*j;
      for(const l of [-1,1])curve(p,k.stitch,[body(.17*l,h,.009),body(-.17*l,h+.034,.009)],.003,4,5)
    }
   }
   if(!k.shared&&!A&&id!=='centaur'&&!k.wolf&&!['satchel','backpack','explorer_pack'].includes(c.studioGear?.back)){
    band(p,k.leather,body,.33,.059,.025,a=>.125*sin(a));
    for(let j=0;j<5;j++)pin(p,k.trim,body(-.28+.2*j,.33+.125*sin(-.28+.2*j),.031),.0055)
   }
  }
  if(A)chest(p,k);
  if(A&&['human','elf','vampire','werewolf','undead','halfling'].includes(id))mantle(p,k);
  if(!k.shared)sash(p,k);
  else if(!k.dead&&id!=='centaur')shell(p,k.pants,body,-.1,.057,.005,24,7);
  if(k.wolf||k.scales)tail(p,k);
  merge(p)
 }
 function mantle(p,k){
  if(k.id==='vampire'){
   const collar=(u,v)=>{const a=(.77+u*(tau-1.54));return [sin(a)*(.149+.116*v),.414+(.177-.101*cos(a))*v,cos(a)*(.139+.119*v)]};
   patch(p,two(k.enamel),36,9,collar);path(p,k.trim,u=>collar(u,1),.007,40);
   for(const l of [0,1])path(p,k.trim,v=>collar(l,v),.005,12)
  }
 }
 // Embroidery follows the folds of each panel. All coordinates are in cloth space.
 function emblem(p,k,f){
   const id=k.id;
   const stitch=(a,b,c,d,r=.0035,m=k.trim)=>path(p,m,t=>f(lerp(a,c,t),lerp(b,d,t),.003),r,8);
   function line(points,r=.0034,m=k.trim){
    for(let i=1;i<points.length;i++)stitch(...points[i-1],...points[i],r,m)
   }
   const ring=(x,y,w,h,m=k.trim,r=.003)=>path(p,m,t=>f(x+w*cos(t*tau),y+h*sin(t*tau),.005),r,26);
   if(id==='goblin'){
    for(let i=0;i<4;i++){
     const u=.204+i*.183,d=i%2?.38:.29;
     const a=f(u,d,.014),b=f(u+.025,.707,.016);
     cone(p,i===1?k.gem:k.deep,a,b,.014,.012,8);
     pin(p,k.trim,a,.013);pin(p,k.trim,b,.013)
    }
    for(const v of [.43,.62])stitch(.099,v,.91,v,.006,k.leather);
    return
   }
   if(id==='elf'){
    path(p,k.bright,t=>f(.5-.066*sin(t*tau),.14+.66*t,.006),.003,18);
    for(let i=0;i<6;i++){
     const y=.23+.084*i,s=i%2?1:-1;
     path(p,i%2?k.trim:k.second,t=>f(.498+s*.34*sin(PI*t),y-.175*sin(PI*t)+.085*t,.006),.004,10)
    }
    return
   }
   if(id==='orc'){
    for(let i=0;i<3;i++)line([[.15+i*.278,.193],[.27+i*.278,.49],[.22+i*.278,.607]],.007,k.bone);
    return
   }
   if(id==='werewolf'){
    for(const s of [0,1])path(p,k.trim,t=>f(.62-.38*sin(PI*t),.21+.42*t+s*.074*sin(PI*t),.005),.004,18);
    path(p,k.trim,t=>f(.62-.183*sin(PI*t),.21+.42*t,.005),.0037,18);pin(p,k.gem,f(.55,.41,.005),.011);
    return
   }
   if(k.scales||k.dead){
    ring(.5,.42,.186,.102);ring(.5,.42,.11,.068,k.bright);
    pin(p,k.gem,f(.5,.42,.006),.009);
    const rays=k.dead?4:12;
    for(let i=0;i<rays;i++){
     const a=tau*i/rays,b=cos(a),c=sin(a);stitch(.5+b*.20,.42+c*.116,.5+b*.356,.42+c*(k.dead?.222:.18));
    }
    if(k.dead)for(const j of [-1,1])line([[.5+j*.32,.465],[.5+j*.21,.59],[.5,.728]]);
    return
   }
   if(k.stone){
    for(let i=0;i<5;i++){
      const a=.17+i*.161,b=.32+.117*cos(i*7.84);
      cone(p,i%2?k.gem:k.deep,f(a,b,.022),f(a,.724,.021),.018,.002,5);
      pin(p,k.trim,f(a,b,.022),.013)
    }
    return
   }
   if(id==='human'){stitch(.5,.174,.5,.713,.006);pin(p,k.gem,f(.5,.318,.009),.014)}
   if(id==='dwarf'){stitch(.5,.151,.5,.817,.005);for(const y of [.229,.764])stitch(.38,y,.62,y,.005)}
   if(k.giant)line([[.15,.67],[.5,.19],[.85,.67],[.15,.67]],.0045);
   for(const s of [-1,1]){
    const u=t=>.5+s*t;
    if(k.giant)line([[u(.074),.55],[u(.246),.32],[u(.345),.497]]);
    if(id==='vampire'){
     const x=u(.22);
     for(const d of [-1,1])line([[x,.2],[x+d*.124,.316],[x,.704]],.003);
     pin(p,k.gem,f(x,.32,.005),.012)
    }
    if(id==='dwarf'){
     line([[.5,.374],[u(.223),.225],[u(.223),.493],[.5,.711],[u(.322),.711]],.005);
     for(const v of [.21,.42,.63])pin(p,k.trim,f(u(.375),v,.005),.009)
    }
    if(id==='human')for(let j=0;j<3;j++){
     const y=.269+.097*j;
     line([[.5,y+.085],[u(.334-j*.048),y-.048],[u(.25-j*.038),y+.036],[.5,y+.153]],.0039)
    }
   }
 }
 function sash(p,k){
  const id=k.id,dead=k.dead,A=k.armored;
  const waist=loft([[-.114,.178,.138],[-.051,.172,.134],[.023,.168,.132],[.099,.154,.129],[.149,.162,.134]]);
  const sweep=a=>.018*sin(a-.45)-.011*cos(2*a);
  band(p,k.accent,waist,.084,.114,.004,sweep);
  band(p,k.leather,waist,.071,.068,.01,sweep);
  for(const y of [.041,.102])band(p,A?k.trim:k.hide,waist,y,.007,.014,sweep);
  for(let j=0;j<16;j++){
   const a=(j+.5)*PI/8;pin(p,k.trim,waist(a,.071+sweep(a),.018),.005)
  }
  if(!k.dead&&id!=='centaur'){
   const wrap=loft([[-.099,.137,.098],[-.075,.161,.115],[-.011,.166,.124],[.048,.164,.121]]);
   shell(p,k.pants,wrap,-.093,.044,0,24,8)
  }
  if(id==='centaur'){jewel(p,k,[0,.056,.149],.042,8);return}
  if(!k.wolf&&!(A&&id==='halfling')){
   const apron=id==='dwarf'||id==='goblin',fancy=id==='vampire'||id==='elf'||k.scales||dead;
   const loose=k.stone||id==='werewolf'||id==='orc',fork=id==='vampire';
   const len=!A?.164:k.roundHaunch?.194:apron?id==='goblin'?.203:.285:k.stone?.231:id==='elf'?.466:k.giant?.294:fork?.449:fancy?.38:.318;
   const flap=(u,v,d=0)=>{
    const w=u*2-1,a=w*(apron?.67:k.stone?.63:.47)*(1-(id==='elf'?.63:fork?-.07:.15)*v)+(id==='elf'?.58*v*v:id==='werewolf'?-.28*v:0);
    const edge=fork?.37*Math.abs(Math.abs(w)-.51):loose?.13*abs(w)+.119*abs(sin((id==='orc'?3:5)*PI*u)):k.scales?.09*Math.floor(abs(w)*3):apron?.13*pow(abs(w),5):k.giant?.14*w*w:.24*abs(w);
    return [sin(a)*(.169+.057*v),.052-v*(len*(1-edge)+(dead?.056*abs(sin(4*PI*u)):0)),(.134+.037*v+.035*sin(PI*v))*cos(a)+.012*cos(3*PI*u+.34*v)+d]
   };
   patch(p,two(apron?k.hide:k.accent),24,10,flap);
   for(const x of [.047,.953])path(p,k.trim,t=>flap(x,t,.002),.0031,12);
   path(p,k.trim,t=>flap(t,.932,.001),.0035,24);
   if(A)emblem(p,k,flap);
   if(A&&!k.roundHaunch)for(const s of [-1,1]){
    const angle=s*.982;
    if(['human','dwarf','orc','reptilian','giant','vampire','undead'].includes(id)){
     for(let i=0;i<3;i++){
      const panel=(u,v,d=0)=>{const a=angle+s*(u-.38)*1.14,y=.046-i*.059-.087*v+.026*abs(u-.5),r=.167+.014*i+.017*v+d;
       return [r*sin(a),y,(r-.028)*cos(a)]};
      patch(p,two(i===1?k.deep:k.steel),14,4,panel);
      path(p,k.trim,t=>panel(t,.934,.003),.004,10)
     }
    }
   }
  }
  if(['goblin','halfling','werewolf','elf','human'].includes(id)){
   const g=grp(p,'Belt pouch');g.position.set(.147,.007,.088);g.rotation.y=.8;
   ball(g,k.leather,[0,0,0],[.065,.083,.043],13);ball(g,k.hide,[0,.03,.021],[.066,.042,.033],12);pin(g,k.trim,[0,.012,.054],.011);
   for(const x of [-.032,.032])curve(g,k.leather,[[x,.083,-.017],[x,.057,.034],[x,.02,.051],[x,-.038,.042]],.009,7,5);merge(g)
  }
  jewel(p,k,[0,.052,.152],.035,id==='dwarf'?4:id==='halfling'?6:0)
 }
 function tail(p,k){
  const h=grp(p,'Tail');h.position.set(0,-.007,-.085);
  const wolf=k.wolf;
  const pts=wolf?[[0,0,0],[.06,-.124,-.229],[.25,-.303,-.435],[.411,-.355,-.418],[.566,-.236,-.375]]:
    [[0,0,0],[-.016,-.224,-.231],[-.12,-.525,-.455],[-.319,-.674,-.483],[-.553,-.704,-.319],[-.654,-.69,-.12]];
  const path=new T.CatmullRomCurve3(pts.map(a=>new V(...a)));
  const radius=t=>wolf?.004+(.056+.061*sin(t*PI))*(1-pow(t,3)):.005+.123*pow(1-t,1.13);
  curve(h,k.skin,pts,radius,32,11);
  const rnd=GX.rng(9327);
  for(let i=1;i<20;i++){
   const t=i/20,pt=path.getPointAt(t),r=radius(t);
   if(!wolf){
    const b=pt.clone().add(new V(0,r*.64,0));cone(h,k.second,b.toArray(),b.add(new V(-.03,r*.98,-.032)).toArray(),.03*(1-t)+.005)
   }
  }
  merge(h);
 }

 function chest(p,k){
  const {id,body:b,trim,accent,second,deep,leather,steel}=k;
  const warrior=['human','dwarf','vampire'].includes(id),cloth=['halfling','goblin','elf','werewolf'].includes(id);
  const jewelY=id==='dwarf'?.265:.364;
  // One continuous curved surface, with race-specific plates, edges and folds.
  function shellPart(m,a,bottom,top,r=0,s=0){
   const fn=(u,v,d=0)=>{const t=(u-.5)*a,y=lerp(bottom(t),top(t),v);return b(t,y,d+r+s*sin(PI*v))};
   patch(p,two(m),32,9,fn);
   path(p,trim,u=>fn(u,.009,.002),.004,34);
   path(p,trim,u=>fn(u,.98,.002),.004,34);
   if(a<6.2)for(const u of [0,1])path(p,trim,v=>fn(u,v,.002),.004,10);
   return fn
  }
  const baldric=(s,c,y=.323,w=.065,d=.032)=>{
   const bias=a=>s*.136*sin(a);
   band(p,c,b,y,w,d,bias,48);
   for(const r of [-1,1])band(p,k.stitch,b,y+r*w*.405,.004,d+.004,bias,48);
   for(let j=-2;j<=2;j++)pin(p,trim,b(.32*j,y+bias(.32*j),d+.006),.0065)
  };
  if(warrior){
   const vamp=id==='vampire',dwarf=id==='dwarf';
   for(let j=0;j<3;j++){
    const y=.146+j*.043;
    shellPart(j===1?deep:steel,tau,a=>y-.016-.041*cos(2*a),a=>y+.053-.024*cos(2*a),.015-j*.001,.004)
   }
   const C=shellPart(steel,tau,a=>.26-(vamp?.079:dwarf?.027:.048)*cos(2*a),a=>.515-.047*max(0,cos(a))**4,.021,.015);
   for(const s of [-1,1]){
    for(let j=0;j<3;j++){
     const h=j*.033;
     path(p,j===2?k.bright:trim,t=>C(.5+s*(.018+(.189-h)*t),.095+j*.154+.371*t,.004),j===2?.005:.0035,10);
     if(!dwarf){
      const u=.5+s*(.011+j*.012),v=.573+j*.115;
      const start=C(u,v,.008),end=C(.5+s*(.161-j*.031),v+.15,.01);
      leaf(p,vamp?accent:k.bright,start,end,.016,[s*.34,0,1],.012)
     }
    }
    for(let i=0;i<5;i++)pin(p,trim,C(.5+s*(.061+.046*i),.915,.007),.005);
    if(dwarf)for(let j=0;j<4;j++){
     const a=s*(.34+j*.22);path(p,trim,t=>b(a,.284+.154*t,.037+.014*sin(t*PI)),.005,8);
    }
   }
   jewel(p,k,[0,jewelY,b(0,jewelY,.043)[2]],dwarf?.044:.047,vamp?4:dwarf?8:6);
   if(vamp){
    for(let i=0;i<4;i++)leaf(p,k.cloth,[0,.533-i*.019,.116+i*.02],[0,.459-i*.019,.16+i*.015],.038-i*.003,[0,0,1],.019);
    for(const s of [-1,1])for(let j=0;j<2;j++)path(p,k.trim,v=>[s*(.021+.172*v),.335+.121*v-(.055+j*.035)*sin(PI*v),.188-.119*v+.022*sin(PI*v)],.0021,20)
   }
   if(dwarf)band(p,accent,b,.185,.064,.031,a=>.02*cos(a+1));
  }else if(cloth){
   const elf=id==='elf',hal=id==='halfling',gob=id==='goblin';
   const tunic=shellPart(elf?accent:hal?k.accent:gob?k.leather:k.enamel,tau,a=>.098-.019*cos(3*a),a=>.512-.107*max(0,cos(a))**5,.009,.005);
   for(const s of [-1,1]){
    path(p,trim,t=>tunic(.5+s*(.034+.096*t*t),.01+.99*t,.003),.0034,18);
    for(let i=0;i<4;i++)pin(p,trim,tunic(.5+s*.021,.19+i*.184,.004),.0073)
   }
   if(elf){
    for(let j=0;j<4;j++)for(let i=-2;i<=2;i++){
     const a=(i+.31*(j%2))*.49,y=.211+j*.069;
     const dir=[sin(a),0,cos(a)];
     leaf(p,(i+j)%2?steel:k.second,b(a,y+.042,.021),b(a+.045,y-.074,.03),.047,dir,.015);
     path(p,trim,t=>b(a+.045*t,y+.031-.098*t,.03+.011*sin(PI*t)),.0019,8)
    }
    for(let j=0;j<3;j++)band(p,[second,accent,second][j],b,.436+j*.029,.043,.029,a=>-.065*cos(a-.27));
    jewel(p,k,b(-.74,.41,.043),.034,5)
   }else if(gob){
    baldric(-1,k.hide,.338,.068,.022);baldric(1,k.leather,.282,.056,.028);
    const box=grp(p,'Tool roll');box.position.set(0,.298,-.147);box.visible=!k.hasBack;
    ball(box,k.hide,[0,0,0],[.197,.231,.104],16);
    for(const s of [-1,1]){
     for(const y of [-.11,.105])cone(box,trim,[s*.142,y,0],[s*.142,y+.028,0],.061,.061,10);
     cone(box,steel,[s*.142,-.138,0],[s*.142,.168,0],.053,.053,12);
     ball(box,k.trim,[s*.142,.17,0],[.054,.035,.054],10);
     curve(box,k.trim,[[s*.145,.18,0],[s*.141,.238,0],[s*.078,.263,0],[s*.016,.173,0]],.011,13,6)
    }
    merge(box);
    for(let j=0;j<3;j++){
     const c=b(-.32-j*.30,.351+.032*j,.041);
     cone(p,[k.flame,k.gem,k.second][j],c,[c[0],c[1]-.077,c[2]],.017,.022,8);
     pin(p,k.trim,c,.019)
    }
    jewel(p,k,b(.45,.36,.043),.047,11)
   }else{
    baldric(1,k.leather,.303,.046,.02);
    for(let i=0;i<3;i++)band(p,hal?k.second:k.accent,b,.467+.024*i,.036,.021+i*.006,a=>-.049*cos(a-.5));
    if(hal){
     for(let j=0;j<2;j++)leaf(p,k.second,[.065,.443,.127],[.095+.068*j,.286+.076*j,.146],.036,[0,0,1],.012);
     jewel(p,k,b(.435,.428,.041),.032,5);
     // A small brass pan flute worn across the waist.
     for(let j=0;j<6;j++){
      const a=-.965+.113*j;const c=b(a,.213+.01*j,.046);
      cone(p,k.trim,c,[c[0],c[1]-.107+.011*j,c[2]],.010,.009,7)
     }
    }else{jewel(p,k,b(0,.394,.036),.045,4);fur(p,k,b,.429,.527,3,23,.073)}
   }
  }else if(k.dead){
   for(const s of [-1,1]){
    const strap=t=>b(s*(1.52-1.45*t),.492-.178*t,.024+.007*sin(t*PI));
    curve(p,k.leather,Array.from({length:8},(_,i)=>strap(i/7)),.025,19,8,.52);
    for(let i=0;i<5;i++)pin(p,trim,b(s*(1.39-i*.261),.475-i*.032,.047),.0067)
   }
   jewel(p,k,b(0,.315,.049),.05,8);
   for(let j=0;j<2;j++)path(p,trim,t=>b((t-.5)*2.38,.413-(.217+.04*j)*sin(PI*t),.027),.0033,26)
  }else if(k.scales||id==='centaur'){
   const horse=id==='centaur';
   for(let j=0;j<4;j++)shellPart(j%2?steel:accent,tau,a=>.328+.045*j-.059*cos(2*a),a=>.389+.044*j-.036*cos(2*a),.021+j*.004,.008);
   for(let i=-5;i<=5;i++){
    const a=i*.235;
    const y=.308-.048*cos(2*a);
    leaf(p,i%2?k.trim:k.bright,b(a,y+.055,.04),b(a,y-(horse?.046:.079),.038),.019,[sin(a),0,cos(a)],.009)
   }
   jewel(p,k,b(0,.356,.057),.054,horse?8:12);
   if(horse)for(const s of [-1,1])for(let j=0;j<2;j++)path(p,trim,t=>b(s*(.12+t*1.5),.347-.143*sin(t*2.8)-.03*j,.044),.003,24)
  }else{
   const orc=id==='orc';
   baldric(orc?-1:1,k.leather,.318,.093,.032);
   if(k.wolf||orc)baldric(orc?1:-1,orc?k.enamel:k.hide,.303,.058,.042);
   jewel(p,k,[0,.311,b(0,.311,.053)[2]],.049,orc?4:k.stone?5:6);
   if(k.stone||orc){
    for(let j=-4;j<=4;j++){
     const a=j*.235;const start=b(a,.459-.071*cos(a),.035);
     const to=[start[0]*.926,start[1]-.058-.026*cos(a*4),start[2]+.017];
     cone(p,k.stone?k.gem:k.bone,start,to,.014,.0006,6)
    }
    path(p,trim,t=>b((t-.5)*2.25,.459-.071*cos((t-.5)*2.25),.035),.005,23)
   }
   if(k.giant)for(let i=0;i<6;i++){
    const a=.12+.175*i,y=.321+.136*sin(a);leaf(p,k.gem,b(a,y+.027,.038),b(a,y-.032,.045),.011,[sin(a),0,cos(a)],.007)
   }
  }
 }

 // The shoulder cap, upper lames and vambrace follow different parts of
 // the joint. Keep the mail liner independent so it fills articulated gaps.
 function jointShell(parent,name,part){
   const g=grp(parent,name);g.userData.jointShell=part;
   return g
 }
 function sharedArm({g,s,b,k,upper,radius,limb,signet,col,sub,trim,iron,rim,mail}){
   const width=radius/(upper?.079:.064);
   const flex=(a,t,d=0)=>limb(a,t,d+.001*width);
   if(upper){
     // Mesh at the pivot deliberately has no rigid rim. It stays covered
     // by the cap while the elbow extends and the underarm opens.
     patch(g,mail,26,11,(u,t)=>flex(tau*u,.027+.963*t,b==='rat-king'?.002+.009*sin(PI*t):.002),true);
     ball(g,mail,[0,.253,0],[radius*.81,.067,radius*.81],14);
     if(k){shoulders(g,k,s,width);return}
     const cap=jointShell(g,'Shoulder shell','cap'),R=radius*1.53;
     const dome=(a,t,d=0)=>{
       const ph=.001+2.012*t;
       return [(R+d)*sin(a)*sin(ph),.014-(R+d)*.886*cos(ph)+.006*cos(a*2)*t,(R*.98+d)*cos(a)*sin(ph)]
     };
     patch(cap,col,32,15,(u,t)=>dome(tau*u,t),true);
     patch(cap,iron,32,3,(u,t)=>dome(tau*u,1,-.009*t),true);
     patch(cap,sub,32,4,(u,t)=>dome(tau*u,.847+.146*t,.0016),true);
     for(const t of [.846,.987])path(cap,t>.9?rim:trim,q=>dome(tau*q,t,.0023),.0033,34);
     for(let j=0;j<12;j++)pin(cap,trim,dome(j*tau/12,.765,.002),.0046);
     signet(cap,[0,.019,R*.977],.0215);
     merge(cap);
     const bars=jointShell(g,'Sliding lames','upper');
     for(let j=0;j<3;j++){
       // Overlap in height only. The next lame tucks behind the previous
       // rolled lip, with enough radial separation for the raised edge.
       const ring=(a,t,d=0)=>{
         const u=.181+.133*j+.18*t+.027*cos(2*a);
         return limb(a,u,(.012+.007*(2-j)+.0028*sin(PI*t)+.001*t)*width+d)
       };
       patch(bars,j===1?sub:col,28,7,(u,t)=>ring(tau*u,t),true);
       patch(bars,iron,28,2,(u,t)=>ring(tau*u,1,-.006*t),true);
       path(bars,rim,u=>ring(tau*u,.965,.001),.0029,32);
       for(const a of [-1.11,1.11])pin(bars,trim,ring(a,.623,.002),.0038)
     }
     merge(bars)
   }else{
     // The round elbow and a close-fitting mail sleeve remain visible when
     // the rigid inner edge slides back from a deeply folded arm.
     patch(g,mail,25,12,(u,t)=>flex(u*tau,.004+.892*t,.005),true);
     ball(g,mail,[0,.015,0],[radius*1.026,.069,radius*1.026],14);
     const bars=jointShell(g,'Elbow and forearm','fore');
     const panel=(a,t,d=0)=>limb(a,.191+.686*t-.042*pow(max(0,cos(a)),4)*(1-t),.011*width+.005*sin(t*PI)+d);
     patch(bars,sub,28,10,(u,t)=>panel(u*tau,t),true);
     path(bars,rim,u=>panel(u*tau,.985,.002),.003,31);
     patch(bars,iron,28,3,(u,t)=>panel(u*tau,1,-.011*t),true);
     const guard=(u,v,d=0)=>panel((u-.5)*(2.75-.52*v),.106+.79*v,.0045+.012*sin(PI*u)+d);
     patch(bars,col,16,10,guard);
     for(const t of [.046,.937])path(bars,trim,u=>guard(u,t,.002),.003,18);
     path(bars,rim,t=>guard(.5,.06+.86*t,.002),.0035,10);
     for(const u of [.123,.877])for(const t of [.161,.819])pin(bars,trim,guard(u,t,.003),.0046);
     const cuff=(a,v,d=0)=>limb(a,.036+.188*v,.018*width+.0048*sin(PI*v)+d);
     patch(bars,col,28,7,(u,v)=>cuff(tau*u,v),true);
     for(const v of [.028,.965])path(bars,v>.5?trim:iron,u=>cuff(tau*u,v,.002),.0034,30);
     patch(bars,iron,28,3,(u,v)=>cuff(tau*u,0,-.013*v),true);
     merge(bars)
   }
 }
 function poseArmor(m){
   let pieces=m.armPieces;
   if(!pieces){
     pieces=m.armPieces=[];
     for(const side of ['L','R']){
       const u=m.c.segs['uArm'+side],f=m.c.segs['fArm'+side];
       if(!u||!f)continue;
       for(const limb of [u,f])limb.traverse(g=>{
         const type=g.userData.jointShell;
         if(!type)return;
         const scale=g.parent===limb?1:g.parent.scale.x;
         const buffers=[];
         if(type!=='cap')for(const child of g.children){
           if(!child.isMesh)continue;
           const p=child.geometry.attributes.position;
           const base=p.array.slice(),invR=new Float32Array(p.count);
           for(let i=0;i<p.count;i++)invR[i]=1/Math.max(.046,Math.hypot(base[3*i],base[3*i+2]));
           buffers.push({p,base,invR});
           p.setUsage(T.DynamicDrawUsage);
           // Morph bounds must include the fully contracted shell on scrubs.
           child.geometry.computeBoundingSphere();child.geometry.boundingSphere.radius+=.119
         }
         pieces.push({side,limb,u,f,type,g,scale,buffers})
       })
     }
   }
   const axis=new V(0,1,0),A=new V(),B=new V(),out=new V(),q=new T.Quaternion();
   for(const {side,limb,u,f,type,g,scale,buffers} of pieces){
     const s=side==='L'?1:-1;
     q.copy(limb.quaternion).invert();
     out.set(s,0,0).applyQuaternion(m.c.segs.torso.quaternion).applyQuaternion(q);
     if(type==='cap'||type==='mantle'){
       const offset=type==='cap'?.027:.013;
       g.position.set(offset*out.x/scale,offset*out.y*.35/scale,offset*out.z/scale);
       if(type==='cap')continue
     }
     const upper=limb===u;
     // In joint coordinates the bisector of the two limb axes divides
     // the inside of the elbow. Recede only the edge facing the bend.
     A.copy(axis).applyQuaternion(u.quaternion).negate();
     B.copy(axis).applyQuaternion(f.quaternion);
     const cosine=Math.min(.998,Math.max(-1,A.dot(B))),tanHalf=sqrt((1+cosine)/(1-cosine));
     const dir=(upper?B:A).applyQuaternion(q);
     dir.y=0;dir.normalize();
     const sx=limb.scale.x*g.scale.x*scale,sy=limb.scale.y*g.scale.y*scale;
     const len=.28*limb.scale.y;
     const dx=g.position.x*limb.scale.x*scale,dz=g.position.z*limb.scale.z*scale;
     const dy=g.position.y*limb.scale.y*scale;
     // Taper the contraction over the whole row of lames. A hard cut at
     // the plane would pile the rolled rims on top of one another.
     const zone=len*(upper?.78:.91),edge=len*(upper?(type==='upper'?.332:.249):.019);
     const reach=min(len*.68,(upper?.089:.082)*sx*tanHalf);
     for(const {p,base,invR} of buffers){
       const dst=p.array;
       for(let i=0;i<base.length;i+=3){
         const x=base[i],y=base[i+1],z=base[i+2];
         const near=max(0,((x+dx/sx)*dir.x+(z+dz)*dir.z)*invR[i/3]);
         const dist=upper?len-y*sy-dy:y*sy+dy;
         const clearance=(reach*near+.004-edge)/(zone-edge);
         const compression=min(upper?.55:.47,.5*(clearance+sqrt(clearance*clearance+.0036)));
         const slide=max(0,zone-dist)*compression;
         dst[i+1]=y+(upper?-1:1)*slide/sy
       }
       p.needsUpdate=true
     }
   }
 }
 function shoulders(p,k,s,width=1){
  const {id,steel,trim,second,accent,leather}=k;
  const orc=id==='orc',elf=id==='elf',vamp=id==='vampire',wild=k.stone||k.giant||k.wolf;
  const size=(k.dead?1.39:id==='goblin'?1.15:elf?.94:1);
  const g=jointShell(p,'Mantle','mantle');g.scale.set(size*width,min(1.07,size),size*width);
  if(id==='halfling'){
   ball(g,k.cloth,[0,.067,0],[.098,.125,.101],17);
   for(let j=0;j<14;j++){
    const a=j*tau/14;
    path(g,k.vellum,t=>[.098*sin(a)*sin(PI*t),.066-.119*cos(PI*t),.101*cos(a)*sin(PI*t)],.0026,12)
   }
   merge(g);return
  }
  if((orc||k.giant||k.stone)&&s===-1){
   for(let j=0;j<2;j++){
    const a=.13+.041*j;cone(g,j?trim:accent,[0,a,0],[0,a+.032,0],.083,.077,16)
   }
   merge(g);return
  }
  const dom=(a,t,d=0)=>{
   const phi=2.07*t+.001,rr=(vamp?.117:elf?.108:.125)+d;
   return [sin(a)*sin(phi)*rr-s*.015,-.114*cos(phi)+.023+(elf||vamp?.083:.037)*s*sin(a)*sin(phi),cos(a)*sin(phi)*(rr*.92)]
  };
  if(!wild||k.giant){
    for(let i=0;i<2;i++){
     const r=.083+.012*i,y=.153-.052*i;
     const f=(a,v,d=0)=>[(r-.004*v+d)*sin(a),y+.032*v+.009*cos(2*a),(.96*r-.004*v+d)*cos(a)];
     patch(g,two(i?steel:k.deep),28,6,(u,v)=>f(u*tau,v*2-1),true);
     path(g,trim,t=>f(t*tau,.86,.002),.004,28)
    }
   }
  const plate=wild?k.deepSkin:elf?second:(id==='werewolf'?leather:steel);
  patch(g,two(plate),28,13,(u,v)=>dom(u*tau,v),true,true);
  for(let j=0;j<2;j++)path(g,j?k.deep:trim,t=>dom(t*tau,.97-.089*j,.002),j?.003:.005,31);
  for(let i=0;i<10;i++)pin(g,trim,dom(i*tau/10,.782,.004),.0052);
  if(elf||vamp||id==='centaur'){
   for(let j=0;j<5;j++){
    const z=-.094+.042*j,x=-s*(.172+.019*cos(j*1.7)),a=[0,.047,z*.79],b=[x,-.07-.026*(4-j),z];
    leaf(g,j%2?plate:vamp?accent:k.deep,a,b,.037,[s*-.35,-1,.095],.031);
    curve(g,trim,[a,[x*.56,b[1]*.44-.041,z*.9],b],.003,9,4)
   }
  }else if(k.stone||k.giant||orc||k.dead){
   for(let j=0;j<5;j++){
    const x=-(.049+.011*cos(j))*s,z=(j-2)*.041;
    const start=[x,-.036,z],end=[x*1.83,-.132-.055*cos(1.43*j),z*1.59];
    if(orc||k.dead)curve(g,k.bone,[start,[x*1.85,-.091,z*1.17],end],t=>.024*(1-t*t)+.00015,8,6);
    else{
     const mid=[x*1.59,end[1]*.83,z*1.31];
     cone(g,j%2?k.gem:k.pale,start,mid,.028,.021,5);
     cone(g,j%2?k.flame:k.gem,mid,end,.022,.0001,5)
    }
   }
  }else if(id==='werewolf'){
   const rand=GX.rng(5247);
   for(let j=0;j<64;j++){
    const a=j*2.397,st=rand()*.87;
    plume(g,j%3?k.hair:k.dark,dom(a,st,-.001),dom(a+.18,st+.376,.023),.024,[sin(a),0,cos(a)])
   }
  }else if(id==='dwarf'){
    for(let i=0;i<3;i++){
     const f=(a,v,d=0)=>dom(a,.315+i*.224+.045*v,d);
     path(g,trim,t=>f(t*tau,0,.009),.008,12,5);
    }
  }else if(id==='human'){
   for(let j=-2;j<=2;j++){
    const z=j*.036;
    leaf(g,k.trim,[0,.033,z],[-s*.148,-.054-.017*(j+2),z-.041],.016,[-s,-1,.28],.014)
   }
  }
  if(!wild)jewel(g,k,[-s*.02,.036,.108],.025,id==='goblin'?9:4);
  merge(g)
 }
 function limb(c,k,name,side){
  let p=c.segs[name+side];if(!p)return;
  const s=side==='L'?1:-1,thigh=name==='thigh',upper=name==='uArm',shin=name==='shin',arm=upper||name==='fArm',length=arm?.28:.41,armored=k.armored,id=k.id;
  const thick=id==='elf'?.94:id==='halfling'&&arm?.94:k.wolf&&arm?1.12:1;
  const r=(upper?.073:arm?.058:thigh?.088:.068)*thick,close=upper?.67:arm?.54:thigh?.705:.65;
  const profile=loft([[-.001,.90,.91],[.07,.98,1.01],[.27,1,1.06],[.48,.88,.91],[.74,close+.092,close+.078],[1,close,close]]);
  const shape=(a,y,d=0)=>{const t=y/length,v=profile(a,t);if(name==='fArm'&&t>.85){const taper=1-.71*pow((t-.85)/.15,2);v[0]*=taper;v[2]*=taper}return [r*v[0]+d*sin(a),y,r*v[2]+d*cos(a)-(shin?.016:arm?.003:.008)*sin(t*PI)]};
  const exposed=k.wolf||k.giant||k.stone||k.scales||id==='orc';
  const mat=exposed||arm&&k.outfit==='rags'?k.skin:!arm?k.pants:upper?(id==='vampire'?k.ink:id==='halfling'?k.cloth:k.second):k.skin;
  if(k.dead)bones(p,k,name,length,side);
  else{
   shell(p,mat,shape,0,length,0,18,10);
   ball(p,mat,[0,.011,0],[r*.976,r*.93,r],13);
   if(name!=='fArm')ball(p,mat,[0,length-.007,0],[r*close,r*close,r*close],11);
   else ball(p,mat,[0,length-.027,0],[r*close*.9,.020,r*close*.9],11);
   
   if(k.scales||k.stone){
    for(let i=0;i<3;i++)for(let j=-2;j<=2;j++){
     const a=j*.69+(i%2?-.21:.04),y=length*(.235+i*.215);
     if(k.stone)pin(p,j%2?k.pale:k.deepSkin,shape(a,y,.001),.008+abs(j)*.002);
     else leaf(p,j%2?k.deepSkin:k.skin,shape(a,y+.043,.002),shape(a+.08,y-.035,.009),.021,[sin(a),0,cos(a)],.009)
    }
   }
  }
  if(name==='fArm'&&armored&&!k.shared){
   merge(p);
   p=jointShell(p,'Signature bracer','fore')
  }
  if(upper){
   if(armored)shoulders(p,k,s);
   if(!k.dead&&!k.shared)for(let i=0;i<2;i++)band(p,i?k.hide:k.leather,shape,.199+i*.028,.024,.005,a=>.017*cos(a+.25))
  }else if(thigh){
   if(armored&&!k.dead){
    band(p,k.leather,shape,.241,.048,.006,a=>-.029*sin(a));
    band(p,k.trim,shape,.225,.006,.011,a=>-.029*sin(a));
    if(['human','dwarf','giant','vampire'].includes(id)){
     const z=(u,v,d=0)=>shape((u-.5)*2.84,.402-.111*v+.021*abs(u-.5),.008+.029*sin(PI*v)*sin(PI*u)+d);
     patch(p,two(k.steel),13,8,z);path(p,k.trim,u=>z(u,.08,.002),.004,14)
    }
   }
  }else if(!k.shared&&(!k.dead||armored)){
   const metal=armored&&!['elf','halfling','werewolf','wolf-form','goblin'].includes(id);
   const base=metal?k.deep:k.leather;
   const y1=(shin?.091:.069),y2=length-.026;
   if(!k.dead||armored){
    const panel=(u,v,d=0)=>{
     const a=u*tau,y=lerp(y1-(shin?.052:.016)*max(0,cos(a))**4,y2,v);
     return shape(a,y,d+.008+.007*sin(v*PI))
    };
    patch(p,two(base),20,9,panel,true);
    for(const v of [.027,.925])path(p,armored?k.trim:k.hide,u=>panel(u,v,.002),.005,23);
    if(armored){
     const blade=(u,v,d=0)=>panel((u-.5)*(.326+.117*v),.045+v*(.861-.29*abs(u-.5)),.005+sin(PI*u)*.01+d);
     patch(p,two(metal?k.steel:k.accent),14,7,blade);
     for(const v of [.035,.948])path(p,k.trim,t=>blade(t,v,.002),.0038,14);
     path(p,k.trim,t=>blade(.5,.06+t*.78,.003),.0038,8);
     pin(p,k.gem,blade(.5,.225,.006),.01);
     if(id==='orc'||k.wolf)for(let j=0;j<3;j++){
      const a=-s*PI/2,y=y1+.019+.043*j;
      cone(p,k.bone,shape(a,y,.005),shape(a,y-.026,.043-.005*j),.015)
     }
    }else if(!k.dead)for(let j=0;j<3;j++)band(p,k.hide,shape,lerp(y1,y2,.2+.25*j),.012,.016,a=>.014*cos(a+j))
   }
  }
  merge(p)
 }
 function foot(c,k,s){
  const p=c.segs['foot'+s];if(!p)return;
  const wild=k.wolf||k.scales||!k.standardPlate&&(k.giant||k.stone||k.id==='halfling'&&!k.armored);
  const floor=y=>(-.074+.285*y*c.body.foot)*c.sc/p.scale.z;
  const r=k.dead?.066:.058;
  const f=loft([[-.068,.002,.004,.042],[-.052,r*.77,.045,.057],[0,r*.92,.059,.065],[.063,r*.96,.038,.049],[.12,r*1.13,.034,.042],[.175,r*.95,.026,.037],[.204,.003,.002,.027]].map(([y,x,z,o])=>[y,x,z,o+floor(y)]));
  if(k.dead&&!k.armored&&!k.standardPlate){
   for(let i=-2;i<=2;i++)curve(p,k.skin,[[0,0,0],[i*.023,.103,floor(.103)+.027],[i*.033,.192-.009*abs(i),floor(.19)+.009]],.012,8,5)
  }else{
   shell(p,wild?k.skin:k.leather,f,-.067,wild?.156:.204,0,23,16);
   if(wild){
    for(let i=-2;i<=2;i++){
     const x=i*.023,y=.169-.01*abs(i);ball(p,k.skin,[x,y,floor(y)+.025],[.018,.051,.026],9);
     if(k.id!=='halfling')cone(p,k.wolf?k.ink:k.bone,[x,y+.026,floor(y)+.028],[x*1.12,y+.081,floor(y+.081)+.002],.015)
    }
   }else{
    shell(p,k.armored||k.standardPlate?k.steel:k.hide,f,.104,.204,.004,22,8);
    for(const y of [.059,.092,.128])band(p,k.armored||k.standardPlate?k.trim:k.stitch,f,y,.008,.007)
   }
  }
  merge(p);
  if(k.id==='halfling'&&wild&&window.HalflingFeet&&!['boots','sabatons','signature'].includes(Slots.info('feet',c.studioGear?.feet).kind))HalflingFeet.dress(c,k,s);
 }
 function dress(c,id,armored,style=armored?id:'plain',helmet=false){
  const k=palette(id,armored);k.fx=[];k.helmet=helmet;
  const gear=c.studioGear||{};
  k.shared=!!gear.torso;
  k.outfit=gear.torso?style:'plain';
  for(const part of Object.values(c.segs))part.clear();
  const maker=['human','elf','vampire','werewolf','centaur'].includes(id)?window.hdCourt:['dwarf','halfling','giant'].includes(id)?window.hdHearth:['orc','troglodyte','goblin'].includes(id)?window.hdFeral:window.hdBeasts;
  if(maker)k.fx.push(maker(c,k));else ball(c.segs.head,k.skin,[0,.163,0],[.122,.157,.119]);
  // Clothing never supplies a new body. Keep the wearer's skin, scale,
  // fabric and base anatomy even under a partial or foreign cuirass.
  k.standardPlate=false;
  upper(c,k);
  for(const s of ['R','L']){
    for(const n of ['uArm','fArm','thigh','shin']){
      const slot=n.endsWith('Arm')?'arms':'legs',part=Slots.info(slot,gear[slot]);
      limb(c,{...k,shared:!!part.id,outfit:part.style,armored:false},n,s)
    }
    foot(c,k,s)
  }
  if(id==='centaur'&&window.hdEquine)k.fx.push(hdEquine(c,{...k,armored:false,style:'plain',gear}));
  if(k.wolf&&window.StudioPelt)StudioPelt.dress(c,k);

  const anim=k.fx.filter(x=>typeof x==='function');
  return (phase,clip)=>{for(const act of anim)act(phase,clip)}
 }
 return {dress,stock,defaultGear,loft,band,path,pin,leaf,cone,jewel,palette,chest,sash,shoulders,mantle,sharedArm,poseArmor};
})();
