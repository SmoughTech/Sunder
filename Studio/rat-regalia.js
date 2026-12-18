/* The king's hoard. Each part is made in millimetres, then baked in local
   metres so the pose editor can move both attachment points independently. */
(() => {
 'use strict';
 const T=THREE, {sin,cos,PI,abs}=Math, tau=PI*2;
 const {paint,mesh,curve,merge}=Celestial;
 const brass=paint(0xd49a45,.36,.74);
 const rim=paint(0xffda80,.27,.78), bronze=paint(0x88502b,.45,.68);
 const coal=paint(0x331e1c,.59,.37),wine=paint(0x8f1735,.71,.04);
 const ruby=paint(0xe31230,.18,.26,0xb50615,.61);
 const fire=paint(0xffad72,.23,.13,0xff8e5a,.59);
 // Sparse dark pits in the old cast brass, unweathered polished edging.
 brass.customProgramCacheKey=()=>'rat-hoard';
 brass.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 hoardPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhoardPos=position;');
  shader.fragmentShader='varying vec3 hoardPos;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 hp=hoardPos*120.;
    float wash=.5+.25*sin(hp.x+sin(hp.y*.7))*sin(hp.z*1.6)+.25*cos(hp.y+hp.z+sin(1.9*hp.x));
    vec3 specks=fract(hp*vec3(.9136,.832,.9674)*3.3);
    specks+=dot(specks,specks.yzx+33.33);
    float rub=fract((specks.x+specks.y)*specks.z);
    float pit=smoothstep(.77,.95,wash*.7+rub*.3);
    diffuseColor.rgb*=.94+rub*.11-.18*wash;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.032,.05,.032),.69*pit);
    roughnessFactor+=.22*pit+.08*wash;
  `);
 };
 const v=p=>p.map(x=>x*.001);
 function put(p,m,g){
  g.scale(.001,.001,.001);
  return mesh(g,m,p);
 }
 function lathe(p,m,path,n=28){
  return put(p,m,new T.LatheGeometry(path.map(q=>new T.Vector2(...q)),n));
 }
 function ridge(p,m,path,r,n=10,detail=5){
  return curve(p,m,path.map(v),.001*r,n,detail);
 }
 function stud(p,m,point,r){
  return put(p,m,new T.IcosahedronGeometry(r,0).translate(...point));
 }
 function relief(points,depth,b=1.2,hole){
  const shape=new T.Shape(points.map(q=>new T.Vector2(...q)));
  if(hole)shape.holes.push(new T.Path(hole.map(q=>new T.Vector2(...q))));
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:1,steps:1});
 }
 const kite=(w,y,h)=>[[0,y-h],[-w,y],[0,y+h],[w,y]];
 function torus(p,m,x,y,z,r,t,q=1,n=28,s=6,angle=0){
  return put(p,m,new T.TorusGeometry(r,t,s,n).scale(q,1,1).rotateZ(angle).translate(x,y,z));
 }
 // Local projection wraps each flared tine around the crown's circular seat.
 const flare=y=>231+.18*(y-62)+.00044*(y-62)**2;
 function radial(a,r,y){return [sin(a)*r,y,cos(a)*r]}
 function at(a,x,y,d){return radial(a+x/229,flare(y)+d,y)}
 function wrapped(p,m,geo,a,z=0){
  const pts=geo.attributes.position;
  for(let i=0;i<pts.count;i++)pts.setXYZ(i,...at(a,pts.getX(i),pts.getY(i),pts.getZ(i)+z));
  geo.computeVertexNormals();return put(p,m,geo)
 }
 window.makeRatCrown=function(group,k){
  const p=new T.Group();group.add(p);
  // An inner velvet lining, milled hoops and a dark recessed channel.
  lathe(p,wine,[[210,72],[205,64],[203,-1],[210,-5],[222,-4],[226,8],[220,65],[210,72]],48);
  // Eight stitched panels gather beneath the button at the crown of the cap.
  const loft=[[211,45],[218,78],[208,108],[183,134],[143,149],[84,157],[27,153],[0,150]];
  const lobe=(a,i)=>{
   const [r,y]=loft[i],flute=sin(PI*i/(loft.length-1))*sin(4*a)**2;
   return radial(a,r+11*flute,y+7*flute)
  };
  Celestial.patch(p,wine,64,7,(u,t)=>v(lobe(u*tau,Math.round(7*t))),true);
  for(let i=0;i<8;i++){
   const a=i*PI/4;
   ridge(p,brass,loft.slice(0,-1).map(([r,y],j)=>radial(a,r+2,y+2)),2.9,11,4)
  }
  lathe(p,rim,[[36,151],[34,160],[18,164],[0,164]],16);
  stud(p,ruby,[0,166,0],16);
  lathe(p,brass,[[216,0],[231,1],[231,11],[227,18],[230,54],[236,63],[231,68],[217,65],[216,0]],48);
  lathe(p,rim,[[228,1],[234,4],[234,10],[229,14]],48);
  lathe(p,bronze,[[226,16],[231,20],[233,51],[231,54]],48);
  lathe(p,rim,[[228,52],[238,56],[239,63],[233,67]],48);
  const heights=[272,195,233,165,184,191,216,204];
  const bends=[-3,11,-17,6,1,-13,19,-7];
  for(let i=0;i<8;i++){
   const a=i*tau/8,h=heights[i],b=bends[i],wide=i===0;
   const pitch=h-61;
   const profile=[[-90,57],[-90,75],[-60,87],[-39,106],[-21,61+pitch*.55],
    [-14+b*.4,61+pitch*.74],[b-17,h-26],[b,h],[b+17,h-26],
    [14+b*.4,61+pitch*.74],[21,61+pitch*.55],[39,106],[60,87],[90,75],[90,57]];
   const aperture=wide?[[0,153],[-12,176],[-3,217],[10,176]]:undefined;
   wrapped(p,brass,relief(profile,14,2,aperture),a,-12);
   // Soldered bevels and two darker lines of incised filigree.
   for(const s of [-1,1]){
    const path=[[86*s,76],[60*s,87],[39*s,106],[21*s,61+pitch*.55],[14*s+b*.4,61+pitch*.74],[b+16*s,h-26],[b,h]];
    ridge(p,rim,path.map(([x,y])=>at(a,x,y,2.6)),3,13);
    ridge(p,bronze,[[68*s,76],[35*s,88],[13*s,61+pitch*.5],[b*.6+7*s,61+pitch*.72]].map(([x,y])=>at(a,x,y,3)),2,9,4);
   }
   const y=wide?88:77,W=wide?47:29,H=wide?63:41;
   wrapped(p,bronze,relief(kite(W+6,y,H+5),8,2),a,5);
   wrapped(p,rim,relief(kite(W,y,H),8,2.3),a,13);
   wrapped(p,coal,relief(kite(W*.76,y,H*.76),5,1.5),a,21);
   if(wide||i%2===0){
    const gem=new T.OctahedronGeometry(1,0).scale(W*.74,H*.74,wide?24:16).translate(0,y,26);
    wrapped(p,ruby,gem,a);
    stud(p,fire,at(a,-W*.19,y+H*.22,wide?38:33),wide?4.7:2.8);
   }else{
    wrapped(p,brass,relief(kite(11,77,20),4,1.6),a,25);
    stud(p,ruby,at(a,0,77,31),7);
   }
   // The split and crooked tips give the band a battered, scavenged outline.
   if(i!==2&&i!==5)stud(p,rim,at(a,b,h,0),wide?9:7);
   const mid=a+PI/8;
   for(const j of [-1,0,1])stud(p,j===0?rim:brass,radial(mid+j*.183,234,35),j===0?8:5);
   const notch=[[-12,3],[-5,17],[6,8],[10,0]];
   ridge(p,coal,notch.map(([x,y])=>radial(mid+(x+18)/232,233,26+y)),.95,4,4);
  }
  merge(p);return p
 };
 window.makeRatKey=function(group,k){
  const p=new T.Group();group.add(p);
  lathe(p,brass,[[0,-559],[22,-559],[30,-550],[30,-534],[26,-524],[26,-191],[28,-180],[28,253],[21,279],[21,348],[26,370],[31,384],[28,411],[0,421]],16);
  for(const y of [-526,-382,-179,-122,117,248,351,400]){
   lathe(p,bronze,[[25,y-8],[34,y-6],[34,y+7],[25,y+9]],16);
   lathe(p,rim,[[33,y-5],[36,y-2],[36,y+2],[33,y+5]],16)
  }
  for(let n=0;n<8;n++){
   const a=n*PI/4;
   ridge(p,bronze,[radial(a,25,-366),radial(a,26,-339),radial(a,26,-218),radial(a,25,-194)],2.5,4,4)
  }
  // Four blocky wards and a cross-shaped cutout at the bit.
  const teeth=[[-14,-392],[-158,-392],[-158,-422],[-120,-422],[-120,-440],[-149,-440],[-149,-469],[-108,-469],[-108,-490],[-160,-490],[-160,-518],[-60,-518],[-60,-489],[-42,-489],[-42,-518],[-14,-518]];
  const hole=[[-64,-413],[-64,-431],[-46,-431],[-46,-451],[-64,-451],[-64,-471],[-82,-471],[-82,-451],[-101,-451],[-101,-431],[-82,-431],[-82,-413]];
  put(p,brass,relief(teeth,32,3,hole).translate(0,0,-16));
  for(const z of [-18,18])for(const h of [-409,-455,-504])stud(p,rim,[-132,h,z],5);
  lathe(p,coal,[[26,-131],[32,-126],[32,122],[24,127]],14);
  const wrap=Array.from({length:73},(_,i)=>radial(16*PI*i/72,31,-114+228*i/72));
  ridge(p,bronze,wrap,3.5,92,5);
  lathe(p,bronze,[[25,269],[30,278],[41,302],[41,322],[30,342],[22,345]],14);
  lathe(p,rim,[[40,302],[44,306],[44,318],[40,322]],14);
  // Three lobes, engraved outer rails, and an inset lock face.
  for(const [x,y,r,q,ang] of [[0,642,81,.87,0],[-99,552,74,1,-.44],[99,552,74,1,.44]]){
   torus(p,brass,x,y,0,r,16,q,32,8,ang);
   for(const s of [-1,1])torus(p,rim,x,y,s*13,r+6,3.5,q,28,5,ang);
   const ax=x*1.7,ay=x?553:720;
   stud(p,rim,[ax,ay,0],17);stud(p,ruby,[ax,ay,13],10);
  }
  for(const s of [-1,1]){
   const spiral=[[0,377],[44,425],[115,474],[138,519],[115,552],[96,544],[99,532]].map(([x,y])=>[x*s,y,2]);
   ridge(p,brass,spiral,11,19,7);
   ridge(p,rim,spiral.map(([x,y,z])=>[x,y,z+8]),4,18,5);
   stud(p,rim,spiral.at(-1),13);
  }
  put(p,bronze,new T.CylinderGeometry(67,67,45,24).rotateX(PI/2).translate(0,548,0));
  for(const s of [-1,1]){
   torus(p,rim,0,548,22*s,61,7);
   put(p,brass,new T.CylinderGeometry(53,53,6,22).rotateX(PI/2).translate(0,548,24*s));
   const slot=[[0,581],[-12,577],[-18,565],[-16,553],[-9,547],[-19,515],[19,515],[9,547],[16,553],[18,565],[12,577]];
   put(p,coal,relief(slot,2,1.1).translate(0,0,s*28-1));
   for(let i=0;i<8;i++)stud(p,rim,[sin(tau*i/8)*44,548+cos(tau*i/8)*44,29*s],4);
  }
  // Knotted ribbon and a dangling garnet tag: a lockkeeper's livery.
  lathe(p,wine,[[25,165],[33,172],[35,207],[30,220],[22,224]],16);
  const cloth=wine.clone();cloth.side=T.DoubleSide;
  for(const j of [0,1]){
   const silk=(u,t)=>{
    const s=u-.5;
    return v([-25-(104+34*j)*t-29*sin(PI*t)+31*s,192-t*(218-66*j)+abs(s)*t*38+16*s,18+21*sin(t*7+j*1.8)+6*sin(PI*2*u)-26*j])
   };
   Celestial.patch(p,cloth,6,13,silk);
   for(const side of [0,1])curve(p,rim,Array.from({length:10},(_,i)=>silk(side,i/9)),.0017,12,4)
  }
  torus(p,rim,-26,194,24,21,5,.84,18,5);
  stud(p,ruby,[-26,194,26],19);
  merge(p);return p
 };
})();
