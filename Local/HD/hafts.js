'use strict';
// The origin is the game's weapon pivot. All lengths are in metres, with
// the haft pointing along local Y and the leading edge of an axe on +X.
window.PlayHafts=({root,base,T,mat,add,cyl,box,gem,path,plate,grip,part,size})=>{
 const {face,edge,shade,black,gold,brass,wood,grain,leather,wrap,stone,bone,accent,jewel}=mat;
 const {PI,cos,sin}=Math, sides=[-1,1];
 const chisel=[[1,0],[.73,.69],[0,1],[-.73,.69],[-1,0],[-.73,-.69],[0,-1],[.73,-.69]];
 const bevel=[[1,-.75],[1,.75],[.75,1],[-.75,1],[-1,.75],[-1,-.75],[-.75,-1],[.75,-1]];
 // Closed lofts. Sections give axial position, offset, two radii and
 // optional second offset. A separate bevel finish survives mesh batching.
 function loft(axis,rows,finish,outline=chisel){
   const buffers=new Map(),n=outline.length;
   const point=(t,u,v)=>axis==='y'?[u,t,v]:axis==='x'?[t,u,v]:[u,v,t];
   const rings=rows.map(([t,c,w,d,l=0])=>outline.map(([u,v])=>point(t,c+u*w,l+v*d)));
   const tri=(m,a,b,c)=>{
     if(!buffers.has(m))buffers.set(m,[]);
     const arr=buffers.get(m);
     if(axis==='y')arr.push(...a,...c,...b);else arr.push(...a,...b,...c)
   };
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     for(let k=1;k<rings.length;k++){
       const p=rings[k-1],q=rings[k],m=typeof finish==='function'?finish(k,i):finish;
       tri(m,p[i],p[j],q[j]);tri(m,p[i],q[j],q[i])
     }
     for(const k of [0,rings.length-1]){
       const [t,c,,,l=0]=rows[k],m=typeof finish==='function'?finish(k||1,i):finish;
       tri(m,point(t,c,l),rings[k][k?i:j],rings[k][k?j:i])
     }
   }
   for(const [m,arr] of buffers){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();add(g,m)
   }
 }
 function band(m,y,r,h,rt=r){
   return cyl(m,rt,r,h,[0,y,0],undefined,12)
 }
 function stud(x,y,z,r,material=gold){
   for(const s of sides)gem(material,[r,r,r*.54],[x,y,s*z])
 }
 function diamond(x,y,z,w,h,m){
   for(const s of sides)plate(m,[[x,y-h],[x+w,y],[x,y+h],[x-w,y]],.002,s*z,.0006)
 }
 function cuff(y,r,h){
   band(shade,y,r,h);
   for(const s of sides)band(brass,y+s*h*.43,r*1.07,h*.14);
   stud(0,y,r,r*.19)
 }
 function shaft(lo,hi,a,b,r=.019,crude=false){
   const tip=r*.91;
   band(wood,(lo+hi)/2,r,hi-lo,tip);
   // Long streaks in the exposed ash. Stop before the grip wraps.
   if(hi-b>.13)for(let i=0;i<5;i++){
     const q=PI*i*.4;
     const at=(t,u)=>{
       const y=b+(hi-b)*t,l=r+(tip-r)*(y-lo)/(hi-lo)-.0003;
       return [l*cos(q+u),y,l*sin(q+u)]
     };
     path(grain,[at(.05+i*.028,0),at(.41,.12),at(.74+i*.039,-.05)],.00125,4)
   }
   grip(a,b,r+.0015,crude?wrap:leather,crude?leather:wrap);
   for(const y of [a,b])band(crude?leather:brass,y,r+.004,.011);
   if(crude){
     band(wrap,lo+.012,r*1.12,.018);
     band(grain,lo+.003,r*.94,.006,r*1.18)
   }else{
     band(shade,lo+.014,r*1.16,.028,r*1.35);
     band(gold,lo+.025,r*1.37,.006);
     band(brass,lo+.004,r*.83,.008,r*1.21)
   }
 }
 function lash(y,r,h){
   // Both diagonals close around the haft, in front of and behind the stone.
   for(const s of sides)for(let i=-1;i<=1;i++){
     const lo=y-h+i*.005,hi=y+h+i*.005,k=.019+i*.003;
     const z=r+.005+s*.002;
     path(i===0?bone:wrap,[
       [0,lo,0],[-k,lo,.006],[-.021,y-.028,r],[i*.007,y,z],[.021,y+.026,r],
       [k,hi,.006],[k,hi,-.006],[.021,y+.026,-r],[i*.007,y,-z],[-.021,y-.028,-r],[-k,lo,-.006],[0,lo,0]
     ].map(([x,v,d])=>[s*x,v,d]),.0036,5)
   }
 }
 if(part==='handle'){
   const pole=base==='spear',two=size.twoH,hi=size.socket,lo=hi-size.length;
   const r=pole?.0175:two?.022:.019;
   const start=two&&!pole?-.178:-.084,end=two?(pole?.41:.19):.117;
   shaft(lo,hi,start,end,r);
   // Socket ferrule and a chased band under the join. A second coloured
   // wrap on the pole distinguishes the long spear haft from an axe.
   cuff(hi-.023,r+.006,.046);
   if(pole){
     const y=two?.593:.297;
     for(let i=0;i<5;i++)band(i%2?gold:accent,y+i*.013,r+.002,.011);
     band(shade,lo+.033,r*1.34,.041);
     for(let i=0;i<3;i++)band(brass,lo+.036+i*.016,r+.006,.007)
   }else{
     for(let i=0;i<3;i++)band(i===1?accent:brass,hi-.088+i*.013,r+.002,.009);
     if(two)grip(lo+.067,lo+.218,r+.0015,leather,wrap)
   }
   return
 }
 if(base==='spear'||base==='wood_spear'){
   const crude=base==='wood_spear',neck=crude?1.08:1.2;
   if(part==='head')band(shade,neck+.019,.024,.039,.028);
   else{
     shaft(crude?-.5:-.525,neck+.038,-.065,.407,.0175,crude);
     band(crude?leather:shade,neck-.016,.021,.139,.027);
   }
   if(crude){
     // Flaked flint point seated in a split shaft.
     loft('y',[[1.08,0,.019,.013],[1.117,.002,.042,.016],[1.133,-.002,.038,.016],
       [1.151,.004,.039,.015],[1.193,-.004,.025,.011],[1.265,.002,.0008,.0006]],
       (k,i)=>((k+i)%4===1?shade:stone));
     for(let i=0;i<5;i++)band(i===3?leather:wrap,1.004+i*.016,.026+i*.0006,.014).rotation.z=i%2?.1:-.09;
     lash(1.09,.021,.045);
     return
   }
   // Lanceolate blade, raised spine and split wings of the socket.
   loft('y',[[1.212,0,.019,.018],[1.268,0,.061,.018],[1.322,0,.05,.016],
     [1.412,0,.025,.011],[1.52,0,.0006,.0006]],(k,i)=>i%4===0||i%4===3?edge:face);
   for(const s of sides){
     plate(brass,[[0,1.19],[s*.049,1.218],[s*.080,1.263],[s*.041,1.241],[0,1.213]],.015,0,.003);
   }
   loft('y',[[1.22,0,.005,.018],[1.272,0,.012,.021],[1.414,0,.001,.011]],accent);
   if(part!=='head')cuff(1.162,.028,.067);
   band(gold,1.218,.033,.012,.026);
   diamond(0,1.25,.02,.014,.026,brass);stud(0,1.25,.024,.008,jewel);
   if(part!=='head'){band(accent,1.093,.023,.043);band(gold,1.069,.024,.008)}
   return
 }
 if(base==='stone_axe'||base==='stone_pick'){
   const axe=base==='stone_axe',u=axe?.445:.464;
   shaft(-.11,.51,-.069,.117,.018,true);
   // Asymmetric knapped stone and rawhide crossed over the haft.
   const sections=axe?
     [[-.048,u,.021,.021],[-.016,u,.042,.035],[.058,u-.006,.034,.03],[.112,u,.065,.022],
      [.142,u-.009,.067,.009],[.153,u-.01,.054,.003]]:
     [[-.151,.436,.003,.002],[-.094,.457,.023,.02],[-.042,.469,.032,.029],
      [.003,u,.037,.035],[.062,.461,.031,.023],[.086,.452,.019,.023],[.161,.417,.002,.003]];
   const flint=mat.paint(0xaca997,.72,.09);
   loft('x',sections,(k,i)=>k>=sections.length-(axe?2:1)?flint:(k*5+i)%6===3?shade:stone,
     [[1,-.45],[.78,.69],[.24,1],[-.68,.83],[-1,.12],[-.95,-.54],[-.16,-1],[.56,-.92]]);
   band(leather,u-.049,.026,.064);
   for(let i=0;i<4;i++)band(i===2?leather:wrap,u-.095+.012*i,.029,.011);
   lash(u,.032,axe?.05:.043);
   return
 }
 if(base==='iron_pick'){
   shaft(-.12,.541,-.079,.155);
   // The inner edge of the long pick curves back toward the handle.
   loft('x',[[-.206,.426,.006,.028],[-.184,.445,.011,.027],[-.14,.473,.018,.022],
      [-.067,.493,.023,.024],[0,.499,.034,.033],[.079,.489,.025,.023],
      [.153,.464,.015,.014],[.219,.413,.001,.001]],
      (k,i)=>k===1||k===7?edge:i===1||i===6?face:shade,bevel);
   cuff(.491,.042,.088);band(gold,.541,.028,.006);
   band(shade,.372,.024,.075,.028);band(brass,.331,.025,.009);
   return
 }
 if(base==='shovel'){
   // A forked ash handle, cord lashings and a cupped, knapped spade.
   shaft(-.11,.527,-.071,.113,.02,true);
   for(const s of sides){
     path(wood,[[0,-.077,0],[s*.018,-.125,0],[s*.065,-.183,0],[s*.076,-.233,0],[s*.071,-.247,0]],.014,8);
     gem(grain,[.017,.022,.019],[s*.072,-.243,0]);
   }
   cyl(wrap,.019,.019,.148,[0,-.244,0],[0,0,PI/2]);
   for(const s of sides)cyl(leather,.021,.021,.011,[s*.053,-.244,0],[0,0,PI/2]);
   const lip=mat.paint(0xc2bdb0,.68,.05),slate=mat.paint(0x484952,.82,.03);
   const scoop=[[1,.78],[.81,.74],[.54,.4],[0,.16],[-.54,.4],[-.81,.74],[-1,.78],[-.87,.03],[0,-.77],[.87,.03]];
   loft('y',[[.455,0,.089,.021,-.015],[.473,0,.111,.034,-.018],
      [.553,0,.108,.04,-.012],[.612,0,.099,.035,0],[.666,0,.073,.021,.015],
      [.688,0,.053,.011,.023],[.714,0,.002,.003,.034]],
      (k,i)=>k>=6||k===5&&(i===0||i===5)?lip:i===6||i===9||k===1?slate:stone,scoop);
   // Taper the socket down the inner face and bind it through the shoulders.
   loft('y',[[.422,0,.023,.021],[.492,0,.024,.02],[.605,0,.011,.006,.007]],wood);
   for(let i=0;i<6;i++)band(i%2?wrap:bone,.372+i*.013,.023+i*.0008,.012).rotation.z=i%2?.073:-.073;
   for(const s of sides){
     path(wrap,[[0,.428,.018],[s*.052,.47,.012],[s*.051,.474,-.029],[0,.5,-.044],[-s*.051,.474,-.029],[-s*.052,.47,.012],[0,.44,.018]],.006);
     path(bone,[[s*.017,.44,.018],[-s*.02,.469,.015],[s*.018,.502,.015]],.004);
   }
   return
 }
 if(base==='watering_can'){
   // Grip at the origin. +Y points along the spout, +Z down to the base.
   // The metal barrel has a rolled lip, a recessed mouth and a riveted seam.
   const center=.059,vertical=[PI/2,0,0];
   const drum=(m,a,b,r,t=r)=>cyl(m,t,r,b-a,[0,center,(a+b)/2],vertical,24);
   const profile=[[.106,.213],[.106,.119],[.111,.113],[.121,.113],[.13,.127],[.143,.358]];
   add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24),face,[0,center,0],vertical);
   drum(black,.211,.214,.108);
   drum(shade,.344,.368,.148,.144);
   for(const [z,r,m] of [[.115,.121,gold],[.142,.131,edge],[.32,.142,edge],[.346,.146,gold],[.366,.143,brass]]){
     add(new T.TorusGeometry(r,.005,5,24),m,[0,center,z]);
   }
   for(const s of sides){
     // Curved hinge ears hold the wooden bail clear of the knuckles.
     path(shade,[[0,s*.065,0],[0,s*.092,.008],[0,center+s*.128,.093],[0,center+s*.134,.168]],.012,8);
     gem(gold,[.019,.012,.02],[0,center+s*.134,.156]);
     for(let i=0;i<4;i++)gem(brass,[.007,.007,.007],[s*(.097+.002*i),-.033-.002*i,.17+i*.04]);
     // Stamped droplet motif on both sides of the can.
     cyl(accent,.058,.058,.012,[s*.135,center,.232],[0,0,PI/2],16);
     add(new T.TorusGeometry(.057,.004,5,16),gold,[s*.142,center,.232],[0,PI/2,0]);
     gem(gold,[.007,.024,.025],[s*.142,center,.245]);
     cyl(gold,.002,.023,.049,[s*.143,center,.218],[-PI/2,0,0],9).scale.x=.23;
   }
   band(grain,0,.018,.15);
   for(const s of sides)band(brass,s*.07,.021,.016);
   // Tapered pipe braced to the lip, finishing in a perforated brass rose.
   const pipe=(m,a,b,r,t)=>{
     const p=new T.Vector3(...a),v=new T.Vector3(...b).sub(p);
     const part=cyl(m,t,r,v.length(),p.addScaledVector(v,.5).toArray());
     part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
   };
   pipe(face,[0,.168,.299],[0,.45,.087],.043,.019);
   pipe(shade,[0,.176,.293],[0,.215,.264],.047,.041);
   pipe(gold,[0,.209,.269],[0,.219,.261],.044,.043);
   pipe(brass,[0,.184,.136],[0,.323,.183],.008,.008);
   const tilt=-.38;
   const point=(d,x=0,z=0)=>[x,.444+d*cos(tilt)-z*sin(tilt),.091+d*sin(tilt)+z*cos(tilt)];
   cyl(brass,.059,.019,.059,point(.026),[tilt,0,0],16);
   cyl(gold,.061,.061,.012,point(.057),[tilt,0,0],16);
   for(let i=0;i<13;i++){
     const q=i<8?i*PI/4:i*PI/2,r=i<8?.044:i<12?.021:0;
     cyl(black,.0048,.0048,.003,point(.063,r*cos(q),r*sin(q)),[tilt,0,0],6)
   }
   root.userData.spout=point(.064);
   return
 }
 if(base==='hoe'){
   shaft(-.155,.808,-.101,.103);
   grip(.518,.652,.02);
   cuff(.774,.027,.073);
   loft('z',[[-.011,0,.024,.018,.793],[.032,0,.029,.016,.79],[.077,0,.074,.012,.769],
     [.125,0,.089,.009,.74],[.148,0,.084,.002,.722]],(k,i)=>k===4?edge:i%2?shade:face,bevel);
   for(const s of sides)gem(gold,[.007,.006,.007],[s*.022,.792,.061]);
   return
 }
 if(base==='club'){
   shaft(-.068,.168,-.031,.116,.021,true);
   const bark=[[.098,0,.021,.021],[.19,.006,.032,.028],[.292,-.005,.038,.036],
      [.367,-.009,.052,.046],[.449,.005,.062,.06],[.506,.009,.065,.06],[.552,.006,.054,.055]];
   loft('y',bark,(k,i)=>i===3||i===6?grain:wood);
   for(const i of [0,1,3,5,7]){
     const [u,v]=chisel[i];
     path(grain,bark.slice(i%3,7).map(([y,x,r,t])=>[x+r*u,y,t*v]),.0023,4)
   }
   for(const s of sides){
     const y=s>0?.452:.332;
     cyl(wood,.021,.031,.061,[s*.051,y,0],[0,0,-s*.97],8);
     cyl(grain,.017,.019,.004,[s*.077,y+.018,0],[0,0,-s*.97],8)
   }
   cyl(grain,.046,.049,.008,[.006,.556,0],undefined,9);
   add(new T.TorusGeometry(.025,.002,5,15),wood,[.005,.56,0],[PI*.5,0,0]);
   for(let i=0;i<4;i++)band(i===2?leather:wrap,.224+i*.014,.038+i*.001,.012).rotation.z=i%2?.12:-.12;
   return
 }
 if(base==='axe'||base==='execaxe'||base==='iron_axe'){
   const large=base==='execaxe',tool=base==='iron_axe';
   const y=large?.728:tool?.477:.56;
   // Full-size and one-handed axe heads share the smith's crest, but the
   // executioner's edge has a pierced beard and a much deeper return hook.
   if(part!=='head')shaft(large?-.17:tool?-.12:-.14,y+.057,large?-.14:-.088,large?.209:.103,large?.022:.018);
   const head=large?[
     [-.021,.789],[.064,.804],[.121,.847],[.16,.904],[.24,.944],[.277,.899],
     [.309,.822],[.322,.739],[.321,.632],[.292,.532],[.247,.449],[.184,.475],
     [.111,.468],[.152,.533],[.158,.593],[.115,.632],[.054,.668],[-.025,.67]
   ]:tool?[
     [-.048,.504],[.032,.505],[.141,.536],[.164,.52],[.172,.47],
     [.165,.405],[.14,.383],[.083,.385],[.092,.405],[.073,.426],[-.048,.444]
   ]:[
     [-.023,.592],[.037,.604],[.117,.656],[.16,.652],[.194,.603],[.204,.552],
     [.195,.492],[.174,.441],[.145,.408],[.103,.425],[.053,.412],[.091,.466],
     [.092,.503],[.049,.518],[-.023,.521]
   ];
   const aperture=large?[[.108,.746],[.153,.789],[.216,.812],[.178,.728],[.206,.623],[.146,.673]]:
     [[.067,.563],[.09,.585],[.116,.587],[.104,.556],[.109,.526],[.085,.537]];
   const half=large?.013:.009;
   const vec=pts=>pts.map(([x,y])=>new T.Vector2(x,y));
   const shape=new T.Shape(vec(head));
   if(!tool)shape.holes.push(new T.Path(vec(aperture)));
   const g=new T.ExtrudeGeometry(shape,{depth:2*half,bevelEnabled:true,bevelSize:.002,bevelThickness:.0025,bevelSegments:1});
   add(g,face,[0,0,-half]);
   const line=large?head.slice(4,11):tool?head.slice(2,7):head.slice(3,9);
   const inner=line.map(([x,v],i)=>{
     const p=i/(line.length-1);
     return [x-(large?.042:.022)*(.6+.4*sin(PI*p)),v+(p-.5)*(large?.08:.04)]
   });
   // Polished convex cutting band on both faces, with a dark separator.
   for(const s of sides){
     plate(edge,[...line,...inner.slice().reverse()],.004,s*(half+.0012),.0012);
     path(shade,inner.map(([x,v])=>[x,v,s*(half+.003)]),large?.003:.0018,5);
     if(!tool){
       const cx=large?.168:.092,cy=large?.725:.56;
       const contour=[...aperture,aperture[0]].map(([x,v])=>[cx+(x-cx)*1.17,cy+(v-cy)*1.13,s*(half+.002)]);
       path(brass,contour,large?.0032:.002,5);
       const engraving=large?
         [[.214,.791],[.248,.834],[.251,.767],[.218,.71],[.239,.651],[.209,.678],[.192,.727]]:
         [[.114,.595],[.14,.612],[.13,.582],[.118,.557],[.124,.531],[.113,.544],[.11,.562]];
       plate(accent,engraving,.003,s*(half+.002),.00045);
       plate(shade,inner.map(([x,v])=>[x-.005,v]).concat(inner.slice().reverse().map(([x,v])=>[x-.009,v])),.003,s*(half+.002));
       plate(shade,[[-.008,y+.027],[.03,y+.04],[large?.091:.054,y],[.03,y-.04],[-.008,y-.027]],.008,s*(half+.004),.002)
     }
   }
   if(!tool){
     const span=large?.126:.095;
     loft('x',[[-span,y+.004,.001,.001],[-.052,y,.031,.025],[0,y,.042,.033]],(k,i)=>i%2?edge:shade);
     diamond(large?.055:.043,y,half+.011,large?.015:.009,large?.022:.013,gold);
     stud(large?.055:.043,y,half+.014,large?.01:.007,jewel);
     if(large){
       plate(shade,[[0,.744],[-.046,.806],[0,.88],[.046,.806]],.023,0,.004);
       diamond(0,.834,.017,.012,.023,accent);
       for(let i=-1;i<=1;i++)stud(.217-.008*Math.abs(i),.537+i*.027,.016,.006,brass)
     }
   }
   cuff(y,large?.043:.034,large?.145:.096);
   band(shade,y-(large?.162:.107),.022,large?.19:.119,large?.032:.027);
   const end=y-(large?.254:.165);
   band(brass,end,.025,.011);
   for(let i=1;i<=3;i++)band(i===2?accent:brass,end+.014*i,.023+i*.001,.006);
   return
 }
 if(base==='mace'){
   if(part!=='head'){
     shaft(-.12,.398,-.083,.114,.018);
     band(shade,.24,.0225,.232,.017);
     for(const s of sides){
       const y=.24+s*.089;
       band(brass,y,.024,.013);
       band(gold,y-s*.014,.023,.005)
     }
   }else band(shade,.357,.033,.024);
   band(black,.431,.035,.134,.034);
   // Six forged flanges, each with a raised central rib.
   for(let i=0;i<6;i++){
     const rot=PI*i/3;
     const flange=plate(face,[[.018,.348],[.06,.375],[.077,.412],[.077,.466],[.061,.484],[.027,.501],[.019,.466]],.01,0,.003);
     flange.rotation.y=rot;
     plate(edge,[[.061,.38],[.077,.412],[.077,.466],[.058,.484],[.066,.449],[.064,.411]],.017,0,.00085).rotation.y=rot;
     for(const s of sides){
       const ray=plate(brass,[[.031,.389],[.048,.425],[.047,.46],[.032,.48]],.002,s*.009,.0007);
       ray.rotation.y=rot
     }
   }
   band(brass,.359,.034,.018,.044);band(gold,.494,.041,.012,.033);
   gem(jewel,[.027,.027,.027],[0,.501,0]);
   return
 }
 if(base==='warhammer'){
   if(part!=='head')shaft(-.165,.839,-.137,.228,.022);
   band(shade,.674,.023,.211,.041);
   cuff(.576,.029,.034);cuff(.749,.044,.053);
   // Faceted peen, raised saddle, striking face and chamfered impact rim.
   const slab=(rows,m)=>loft('x',rows.map(([x,a,b=a])=>[x,.84,a,b]),m,bevel);
   loft('x',[[-.202,.831,.002,.002],[-.137,.84,.031,.027],[-.091,.84,.044,.042]],
      (k,i)=>i%4===1||i%4===2?edge:shade);
   slab([[-.107,.048],[-.089,.062],[-.071,.056],[.094,.054],[.113,.069],[.146,.069],[.155,.059]],
     (k,i)=>k===6?edge:k===5?face:k===3&&i%2===0?face:shade);
   for(const x of [-.086,.108])slab([[x-.006,.065],[x,.069],[x+.006,.066]],brass);
   for(const x of [-.053,.052])slab([[x-.005,.057],[x+.005,.057]],shade);
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const t=cyl(shade,.013,.018,.01,[.158,.84+i*.035,j*.035],[0,0,-PI/2],4);
     t.rotateY(PI/4)
   }
   diamond(0,.84,.057,.045,.051,black);
   diamond(0,.84,.059,.034,.04,gold);
   diamond(0,.84,.061,.026,.03,accent);
   stud(0,.84,.066,.015,jewel);
   band(shade,.908,.039,.028,.03);band(brass,.92,.033,.009);
   band(edge,.95,.025,.06,.001);
   return
 }
 if(base==='spyglass'){
   // Brass draw tubes, bound leather grip, recessed blue objective.
   grip(-.085,.068,.034);
   for(const y of [-.09,.07])band(gold,y,.039,.012);
   band(black,-.112,.027,.035);
   band(brass,-.134,.031,.012);
   band(black,-.141,.022,.003);
   band(brass,.124,.032,.1);
   band(gold,.17,.036,.012);
   band(black,.211,.039,.074);
   band(brass,.255,.047,.025,.051);
   band(gold,.272,.052,.01);
   band(black,.278,.045,.004);
   band(mat.paint(0x3382aa,.12,.35,0x15475a,.32),.281,.039,.003);
   return
 }
 if(base==='fishing_rod'){
   // The line leaves the eye exactly at the gameplay casting socket.
   root.userData.tip=2.1;
   band(wood,.02,.018,.32,.017);
   grip(-.118,.067,.021,bone,wrap);
   for(const y of [-.123,.072,.159])band(brass,y,.024,.014);
   band(shade,-.133,.019,.014,.024);
   band(grain,1.129,.014,1.925,.0035);
   // Brass fly reel with perforated cheeks, wound line and crank.
   box(shade,[.021,.051,.05],[0,.119,-.033],[.24,0,0]);
   const axle=[0,0,PI*.5];
   cyl(wrap,.037,.037,.042,[0,.117,-.067],axle,18);
   for(const s of sides){
     cyl(brass,.046,.046,.005,[s*.022,.117,-.067],axle,20);
     cyl(shade,.039,.039,.004,[s*.026,.117,-.067],axle,20);
     cyl(gold,.013,.013,.006,[s*.029,.117,-.067],axle,12);
     for(let i=0;i<8;i++){
       const q=i*PI*.25;
       cyl(brass,.006,.006,.003,[s*.029,.117+.028*cos(q),-.067+.028*sin(q)],axle,7)
     }
   }
   box(gold,[.006,.046,.009],[.032,.134,-.067]);
   cyl(wood,.009,.008,.022,[.043,.153,-.067],axle,9);
   const line=[[.012,.122,-.093]];
   for(const y of [.28,.603,1.04,1.42,1.704,1.944,2.098]){
     const t=y/2.1,r=.014-.01*t;
     const z=y===2.098?0:-r-.011;
     band(leather,y-.012,r+.003,.033);band(brass,y-.024,r+.0036,.008);
     add(new T.TorusGeometry(.009,.0023,5,12),gold,[0,y,z],[PI*.5,0,0]);
     line.push([0,y,z])
   }
   path(bone,line,.0013,4)
 }
};
