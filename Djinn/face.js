'use strict';
window.djinnHead=function(c,k){
 const T=THREE,{sin,cos,abs,pow,PI,sqrt,exp}=Math,tau=2*PI;
 const {paint,ball,patch,curve,loops,star,merge,lit,gleam}=Celestial;
 const h=c.segs.head,{skin,dark,gold,lightGold,copper,glow,cyan,ink,pearl}=k;
 const shade=paint(0x121634,.74),shadow=paint(0x1d2d6b,.6),obsidian=paint(0x101130,.42,.22),beard=paint(0x111534,.78,.03),strand=paint(0x263069,.61),lip=paint(0x343678,.56),light=paint(0x5875ca,.49);
 const hot=lit(0xfff8bb),fire=lit(0xffac2c),ember=paint(0x9c2532,.27,.26,0xf84400,.52);
 const profile=[[.031,.023,.072,.032],[.046,.055,.102,.008],[.069,.081,.113,-.023],[.087,.102,.115,-.062],[.121,.107,.114,-.094],[.156,.117,.113,-.112],[.179,.114,.11,-.12],[.20,.112,.121,-.122],[.237,.114,.109,-.119],[.267,.104,.090,-.114],[.292,.084,.062,-.095],[.311,.052,.029,-.068],[.32,.0002,-.022,-.0222]];
 function sample(y){
   let i=0;while(i<profile.length-2&&profile[i+1][0]<y)i++;
   const a=profile[i],b=profile[i+1],t=(y-a[0])/(b[0]-a[0]);
   return a.map((v,j)=>v+(b[j]-v)*t)
 }
 const bump=(p,w)=>exp(-p*p/(w*w));
 function height(x,y){
  const [,r,z,back]=sample(y),v=Math.min(.99999,abs(x)/r),t=abs(x);
  return (z+back)*.5+(z-back)*.5*pow(1-pow(v,2.65),.46)
    +bump(t-.074,.028)*bump(y-.148,.018)*.019
    +bump(t-.045,.044)*bump(y-.204-.21*(t-.04),.015)*.017
    -bump(t-.05,.029)*bump(y-.177,.019)*.012
    -bump(t-.077,.021)*bump(y-.117,.027)*.011
    +bump(t,.041)*bump(y-.079,.059)*.01;
 }
 patch(h,skin,80,58,(u,v)=>{
  const a=u*tau,y=.031+.289*v,[,r,z,b]=sample(y),x=r*sin(a);
  return [x,y,cos(a)>0?height(x,y):(z+b)*.5+(z-b)*.5*cos(a)];
 },true);
 const round=(x,y)=>[x,y,height(x,y)];
 const across=(s,xy,d=0)=>xy.map(([x,y])=>[x*s,y,height(x*s,y)+d]);
 const tapered=(thick)=>t=>.00012+thick*pow(sin(PI*t),.63);
 // The nose bridge, nostrils and cupid's bow are continuous curved surfaces.
 const nose=[[.118,.024,.132],[.126,.027,.149],[.137,.024,.16],[.15,.019,.149],[.18,.014,.13],[.203,.013,.127],[.221,.01,.112]];
 patch(h,skin,22,24,(u,v)=>{
   const n=v*6,i=Math.min(5,n|0),t=n-i,a=nose[i],b=nose[i+1],y=a[0]*(1-t)+b[0]*t;
   const x=(u*2-1)*(a[1]*(1-t)+b[1]*t),z=a[2]*(1-t)+b[2]*t;
   return [x,y,(height(x,y)-.003)*(1-sin(PI*u)**.62)+z*sin(PI*u)**.62]
 });
 ball(h,skin,[0,.132,.144],[.018,.012,.017],20);
 for(const s of [-1,1]){
  ball(h,skin,[s*.019,.126,.13],[.013,.009,.013]);
  ball(h,shade,[s*.0165,.1218,.140],[.008,.0036,.004],12,[0,0,s*.28]);
  // Raised, angled outer canthus and a hot inner core.
  const eye=(t,v,offset,wide=1)=>{
    const x=s*(.048+(t-.5)*.065*wide);
    const y=.1685+t*.012+.002*sin(PI*t)+v*.0106*pow(sin(PI*t),.77)*wide;
    const z=height(x,y)+offset+.0037*sin(PI*t)*(1-v*v);
    return [x,y,z]
  };
  patch(h,shade,20,5,(u,v)=>eye(u,2*v-1,.003,1.27),false,s<0);
  patch(h,fire,20,5,(u,v)=>eye(u,2*v-1,.005,1),false,s<0);
  patch(h,hot,20,5,(u,v)=>eye(u,2*v-1,.006,.82),false,s<0);
  gleam(h,0xff8c16,[s*.047,.176,.113],.105,.049,.42);
  const lid=Array.from({length:12},(_,i)=>eye(i/11,-1,.004,1.27));
  curve(h,light,lid,tapered(.0023));
  curve(h,shadow,across(s,[[.018,.157],[.039,.149],[.064,.154],[.092,.169]],.002),tapered(.0027));
  curve(h,skin,across(s,[[.009,.196],[.026,.199],[.068,.212],[.101,.221]],.001),tapered(.009),22,9,.95);
  curve(h,obsidian,across(s,[[.008,.19],[.029,.193],[.06,.203],[.085,.21],[.106,.219]],.009),t=>.0002+.0095*(1-t)**.5*(.54+sin(t*PI)),26,8,.56);
  curve(h,gold,across(s,[[.031,.199],[.058,.208],[.085,.215],[.108,.225]],.011),tapered(.0018));
  // Cheek tracery runs down from the temple as a falling star.
  for(const q of [0,1]){
   const coords=q?[[.101,.168],[.093,.151],[.087,.139],[.075,.128]]:[[.091,.163],[.082,.149],[.063,.143],[.062,.119]];
   curve(h,q?gold:glow,across(s,coords,.0015),tapered(q?.0027:.0021));
  }
  ball(h,lightGold,across(s,[[.072,.134]],.002)[0],[.0035,.004,.0035],9);
  const pts=[[.092,.205,-.006],[.122,.20,-.028],[.16,.223,-.058],[.181,.24,-.072],[.158,.167,-.046],[.12,.123,-.012],[.105,.124,0],[.092,.157,.016],[.092,.205,-.006]];
  const eCurve=new T.CatmullRomCurve3(pts.slice(0,-1).map(([x,y,z])=>new T.Vector3(x*s,y,z)),true);
  const ear=(u,v)=>{const q=eCurve.getPoint(u);return [s*.124*(1-v)+q.x*v,.166*(1-v)+q.y*v,-.032*(1-v)+q.z*v+.013*sin(v*PI)]};
  patch(h,skin,32,7,ear,true,s<0);
  patch(h,dark,32,7,(u,v)=>{const a=ear(u,v*.69);a[2]+=.002;return a},true,s<0);
  patch(h,skin,32,7,(u,v)=>{const a=ear(u,v);a[2]-=.023*(1-v);return a},true,s>0);
  curve(h,skin,pts.map(([x,y,z])=>[s*x,y,z]),t=>.001+.004*sin(t*PI)**.6,36);
  curve(h,light,[[s*.112,.14,.008],[s*.134,.176,-.013],[s*.162,.206,-.048]],tapered(.0045));
  loops(h,gold,[s*.138,.109,.003],.024,.004,[0,s*.41,s*.19],.64);
  ball(h,lightGold,[s*.132,.132,.008],[.008,.009,.008],14);
  ball(h,glow,[s*.142,.081,.002],[.005,.011,.005],10);
  // Angular jawline, shaped sideburns and individually swept beard locks.
  const beardEdge=[[.111,.18,.008],[.106,.135,.038],[.093,.10,.078],[.077,.072,.10],[.042,.051,.126],[.011,.032,.136]];
  curve(h,beard,beardEdge.map(([x,y,z])=>[s*x,y,z]),t=>.004+.021*t**.6,34,10,.8);
  for(let j=0;j<7;j++){
   const a=j/6;
   const x=.105-.074*a;
   curve(h,j%4?beard:strand,[[s*x,.147-.072*a,height(x,.147-.072*a)-.003],[s*(x-.007),.097-.045*a,.084+.063*a],[s*(.066-.046*a),.047-.044*a,.118+.028*a],[s*(.029-.027*a),.017-.054*a,.141+.015*a]],tapered(.013),18,7,.68);
  }
 }
 curve(h,lip,[[-.039,.095,.115],[-.015,.1,.124],[0,.098,.125],[.015,.1,.124],[.039,.095,.115]],tapered(.005));
 curve(h,lip,[[-.038,.095,.114],[0,.088,.124],[.038,.095,.114]],tapered(.006));
 curve(h,shade,[[-.043,.092,.114],[-.02,.094,.125],[0,.092,.128],[.02,.094,.125],[.043,.092,.114]],tapered(.0021));
 for(const s of [-1,1])curve(h,beard,[[0,.108,.123],[s*.015,.109,.127],[s*.038,.103,.118],[s*.058,.088,.111],[s*.077,.082,.113]],tapered(.008),20,8,.82);
 for(let j=-4;j<=4;j++){
  const v=j/4;
  curve(h,j%3===0?strand:beard,[[v*.042,.080-.006*abs(v),.118],[v*.035,.048,.134],[v*.022,.011,.149],[v*.007,-.053+.025*abs(v),.164]],tapered(.016),20,8,.74);
 }
 loops(h,gold,[0,.006,.148],.024,.004,[1.34,0,0],1.08);
 loops(h,lightGold,[0,-.005,.152],.021,.002,[1.34,0,0],1.08);
 ball(h,glow,[0,0,.173],[.005,.008,.005],12);
 // Crown of blue fire: spiralled, blade-thin luminous locks with gold roots.
 const hair=[paint(0x163f91,.56,.08,0x0d39a0,.4),paint(0x2863bb,.48,.08,0x1771ea,.43),paint(0x3284d2,.44,.10,0x3cbcff,.64)];
 const rand=GX.rng(455);
 for(let i=0;i<23;i++){
  const a=i/23*tau,s=sin(a),d=cos(a),r=rand();
  const height=.376+.061*r+.025*sin(2*a);
  const points=[[s*.084,.194+.041*d,d*.082-.014],[s*.073,.277,d*.067-.024],[s*.05+.014,.325,d*.047-.05],[s*.057+.022,height-.02,d*.045-.091],[s*.073+.015,height+.025,d*.047-.166]];
  curve(h,hair[i%3?0:1],points,t=>.0002+(.028+.008*r)*(1-t)**.72*(.81+sin(PI*t)*.53)*Math.min(1,.17+t*6),18,8,.84);
  if(i%2===0)curve(h,hair[2],points.map(([x,y,z],j)=>[x+.016*s,y+.009,z+.018*d]),tapered(.005),19,6,.64);
 }
 for(let i=0;i<11;i++){
  const a=i/11*tau,s=sin(a),d=cos(a),r=rand(),dx=s*.076;
  const points=[[s*.042,.279,d*.05],[s*.059,.35,d*.061-.021],[.04+dx,.406+r*.03,d*.046-.085],[.032+dx*.80,.44+r*.04,d*.052-.144],[dx-.034,.47+r*.072,d*.061-.196]];
  curve(h,hair[1+i%2],points,t=>.0001+.031*(1-t)**.85,23,8,.79);
  if(i%2===0)curve(h,cyan,points.map(([x,y,z])=>[x+.008,y+.004,z+.009]),tapered(.004),21,6);
 }
 const flare=gleam(h,0x48beff,[.014,.419,-.093],.35,.36,.28);
 c.updateFlame=t=>{flare.material.opacity=.26+.06*sin(2.3*t)+.022*cos(6*t);flare.position.x=.012+.009*sin(2*t)};
 // Central brow stone and rising motifs retain the forehead silhouette from above.
 const crown=[[0,.239,.115],[.043,.246,.106],[.083,.254,.079],[.113,.265,.024],[.109,.269,-.063],[.068,.258,-.114],[0,.254,-.134]];
 for(const s of [-1,1]){
  const path=crown.map(([x,y,z])=>[s*x,y,z]);
  curve(h,gold,path,.007,32);curve(h,lightGold,path.map(([x,y,z])=>[x,y+.009,z]),.0024,32);
  if(k.armored){
   for(let j=0;j<3;j++){
    const path=[[s*(.061+j*.016),.25+.005*j,.095-j*.026],[s*(.105+j*.012),.274,.06-j*.03],[s*(.136+j*.011),.326-j*.015,.008-j*.035],[s*(.156+j*.02),.39-j*.018,-.045-j*.046]];
    curve(h,j===1?lightGold:gold,path,tapered(.018),23,6,.39);curve(h,copper,path,.0023);
   }
   curve(h,gold,[[0,.229,.12],[s*.043,.279,.1],[s*.063,.329,.053],[s*.082,.367,.012]],tapered(.009));
  }
 }
 const clasp=new T.Group();h.add(clasp);clasp.rotation.y=PI;clasp.position.set(0,.256,-.139);
 star(clasp,gold,[0,0,0],.025,.54,.006,8);ball(clasp,ember,[0,0,.008],[.007,.011,.004],14);
 for(const side of [-1,1]){
  curve(h,gold,[[0,.238,-.132],[side*.028,.215,-.12],[side*.071,.228,-.1],[side*.108,.264,-.062]],.0018,24,6);
  ball(h,lightGold,[side*.029,.216,-.12],[.004,.006,.004],10);
 }
 star(h,copper,[0,.242,.118],k.armored?.044:.026,.57,.006);
 star(h,lightGold,[0,.242,.125],k.armored?.037:.023,.54,.004);
 ball(h,ember,[0,.242,.133],[.012,.018,.008],15);
 ball(h,hot,[0,.243,.141],[.0035,.009,.0025],9);
 if(k.armored)curve(h,lightGold,[[0,.25,.12],[0,.29,.096],[0,.34,.064],[0,.387,.035]],tapered(.011),16,6,.51);
 merge(h);
};
