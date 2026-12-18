'use strict';
// The laurel of serpents. The rig's axes are +Z forward and +Y up.
// Measurements here use millimetres, with zero midway between the ears.
window.Serpents=(()=>{
 const T=THREE,V=T.Vector3,Mat=T.Matrix4,Q=T.Quaternion;
 const {PI,cos,sin,exp,sqrt,abs,min,max,floor,ceil}=Math,tau=2*PI;
 const v=(x=0,y=0,z=0)=>new V(x,y,z),clamp=(x,l=0,h=1)=>max(l,min(x,h));
 const mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 const circle=(x,w)=>exp(-(x*x)/(w*w)),pulse=(t,a,b,c,d)=>step(a,b,t)*(1-step(c,d,t));
 const N=16,rings=N*2,side=16;
 // Roots, arches and look directions. The crown is a distinct asymmetrical
 // silhouette even with no motion. Lower snakes curl forward around the ears.
 const locks=[
  [1.10, .04,-.19, [[-14,136,-5],[-52,206,-4],[16,256,-22],[49,315,-16],[15,337,34],[-19,326,96],[-15,309,136]]],
  [1.02, .47,-.16, [[38,110,63],[98,168,22],[93,219,-31],[145,266,-39],[175,282,9],[155,263,69],[176,242,119]]],
  [1.04, .69,-.13, [[108,52,31],[178,88,20],[206,170,-23],[271,187,-6],[296,153,37],[262,121,78],[288,110,122]]],
  [ .94, .35, .08, [[111,-22,-65],[148,-43,-103],[221,-31,-91],[232,23,-38],[198,27,26],[201,-21,81],[229,-27,138]]],
  [ .96,2.43,-.07, [[50,106,-82],[117,166,-108],[120,217,-158],[86,215,-206],[106,173,-228],[149,151,-231],[177,147,-272]]],
  [ .92,2.84, .13, [[22,11,-118],[75,73,-161],[133,38,-170],[115,-24,-203],[70,-45,-242],[66,-15,-280],[85,-6,-326]]]
 ];
 function makeChains(){
  const all=[];
  for(let j=0;j<locks.length;j++)for(const sign of (j?[1,-1]:[1])){
   const [size,yaw,pitch,path]=locks[j],id=all.length,seed=2.399963*id+.51;
   const shape=new T.CatmullRomCurve3(path.map(([x,y,z],i)=>v(sign*x,y+(sign<0?i*(j===1?-3.1:j===2?2.3:1.67):0),z+(sign<0?i*1.4:0))));
   const rest=shape.getSpacedPoints(N),nodes=rest.map((p,i)=>({
    rest:p,p:p.clone(),target:p.clone(),vel:v(),prev:v(),len:i?p.distanceTo(rest[i-1]):0,
    radius:size*(i===N?33:i>=N-3?25:i>N*.58?21:23)
   }));
   all.push({id,j,sign,size,yaw:sign*yaw,pitch,seed,nodes,tip:nodes[N].p,reach:v(),aim:v(),frame:new Mat(),
    colors:[0xfff3cf,0xb7f4ed,0xfff6bb,0xa6e8db,0xd7e8ff,0x77bcaf][j],rib:(j===0||j===2||j===4)})
  }
  return all
 }
 // Scutes overlap in staggered rows, with wide ventral shields and a chain
 // of broken gold-edged diamonds on the spine. Each scale has a relief map.
 let maps;
 function skinMaps(){
  if(maps)return maps;
  const canvas=()=>{const c=document.createElement('canvas');c.width=512;c.height=1024;return c.getContext('2d')};
  const col=canvas(),bump=canvas(),rnd=GX.rng(9237);
  for(const g of [col,bump]){g.fillStyle=g===col?'#06373d':'#333';g.fillRect(0,0,512,1024)}
  const tile=(g,x,y,w,h,a,b,c)=>{
   const grad=g.createLinearGradient(x,y-h*.62,x,y+h*.39);
   grad.addColorStop(0,a);grad.addColorStop(.67,b);grad.addColorStop(1,c);g.fillStyle=grad;
   g.beginPath();g.moveTo(x,y-h*.68);g.bezierCurveTo(x+w*.31,y-h*.5,x+w*.51,y-h*.3,x+w*.50,y+h*.02);
   g.quadraticCurveTo(x+w*.22,y+h*.32,x,y+h*.43);g.quadraticCurveTo(x-w*.17,y+h*.34,x-w*.50,y+h*.02);
   g.bezierCurveTo(x-w*.5,y-h*.3,x-w*.3,y-h*.5,x,y-h*.68);g.fill()
  };
  for(let i=-1;i<=41;i++){
   let y=i*25.6;
   for(let j=2;j<=22;j++){
    const x=(j+(i&1)*.5)*512/24,d=abs(x-256)*24/512;
    let b=(i+71)%8-3,mid=d+abs(b)*1.38,ch=rnd();
    const palette=d>8.8?['#372b22','#a87641','#fff2a5']:
      (d>7.4&&d<8.4&&abs(b)===1)?['#944e25','#ffbe52','#fff8b5']:
      d>7.4?['#102f32','#093335','#157972']:
      mid<3.9?['#071929','#08242e','#09514e']:
      mid<5.0?['#504a1a','#d7b642','#ffdf73']:
      ch>.62?['#083d4a','#007767','#41bd91']:['#082e37','#0b655a','#2b9d80'];
    tile(col,x,y,21.4,29,...palette);tile(bump,x,y,21.4,29,'#262626','#eee','#888')
   }
   for(const g of [col,bump]){
    const z=g.createLinearGradient(0,y-14,0,y+14);
    z.addColorStop(0,g===col?'#88501d':'#323232');z.addColorStop(.38,g===col?'#e0a34c':'#f6f6f6');z.addColorStop(.94,g===col?'#ffd780':'#afafaf');
    g.fillStyle=z;
    for(const x of [0,512]){
     g.beginPath();g.moveTo(x-56,y-15);g.quadraticCurveTo(x,y-24,x+56,y-15);g.lineTo(x+54,y+12);
     g.quadraticCurveTo(x,y+4,x-54,y+12);g.fill()
    }
   }
  }
  const map=new T.CanvasTexture(col.canvas),bumpMap=new T.CanvasTexture(bump.canvas);
  bumpMap.encoding=T.LinearEncoding;
  for(const tex of [map,bumpMap]){tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.flipY=false}
  return maps={map,bumpMap}
 }
 // Build the coloured sculpture once. Each moving part is one instanced draw
 // across every snake. All colour decisions here are made in linear space.
 function batch(){
  const P=[],C=[],I=[];
  function push(p,c){
   P.push(...p);C.push(c.r,c.g,c.b)
  }
  function surface(n,h,point,color){
   const start=P.length/3,q=new T.Color();
   for(let j=0;j<=h;j++)for(let i=0;i<n;i++){
    const u=i/n,t=j/h,k=start+j*n+i,next=start+j*n+(i+1)%n;
    const pt=point(u*tau,t,j);
    push(pt,typeof color==='number'?q.setHex(color):color(u*tau,t,j,pt,q));
    if(j<h)I.push(k,next,k+n,next,next+n,k+n)
   }
  }
  function ball(col,x,y,z,w,h,d,n=8,m=5,yaw=0,roll=0){
   surface(n,m,(a,t)=>{
    let b=PI*(t-.5),xx=w*cos(b)*sin(a),v=h*sin(b),zz=d*cos(b)*cos(a);
    const r=xx*cos(roll)-v*sin(roll);
    return [x+r*cos(yaw)+zz*sin(yaw),y+xx*sin(roll)+v*cos(roll),z+zz*cos(yaw)-r*sin(yaw)]
   },col)
  }
  function curve(col,path,r,n=8,m=5){
   const c=new T.CatmullRomCurve3(path.map(p=>v(...p))),axes=c.computeFrenetFrames(n,false),p=c.getSpacedPoints(n);
   surface(m,n,(a,t,j)=>{const h=typeof r==='number'?r:r(t);return p[j].clone().addScaledVector(axes.normals[j],h*cos(a)).addScaledVector(axes.binormals[j],h*sin(a)).toArray()},col)
  }
  function geo(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
   return g
  }
  return {surface,ball,curve,geo}
 }
 function carving(){
  const head=batch(),jaw=batch(),eyes=batch(),tongue=batch(),gold=batch(),fang=batch(),mouth=batch();
  // Stations are depth, half-width, crown height, lip line. The taper from
  // the wide venom sacs to the nose is much stronger than the neck taper.
  const rows=[[-23,4,7,-3],[-12,19,17,-9],[0,27,20,-9],[12,35,21,-9],[24,37,22,-9],[34,33,21,-8],[42,27,18,-7],[53,22,13,-6],[64,19,11,-6],[69,15,9,-5],[72,9,6,-4],[73,1,3,0]];
  function loft(part,profile,ink){
   part.surface(18,profile.length-1,(a,t,i)=>{
    const [z,w,top,bot]=profile[i],ca=cos(a),sa=sin(a);
    return [w*Math.sign(sa)*abs(sa)**.81,mix(bot,top,.5+.5*Math.sign(-ca)*abs(ca)**.65),z]
   },ink)
  }
  loft(head,rows,(a,t,i,[x,y,z],q)=>q.setHex(y< -4?0x8f6635:y<1&&z>10?0xf4c464:y<2?0x153e3a:y<7&&z>5?0x102327:y<10?0x036155:0x13916e));
  loft(jaw,[[-10,2,-4,-7],[1,21,-7,-14],[14,32,-9,-20],[27,31,-9,-21],[42,24,-7,-20],[58,20,-6,-16],[68,16,-6,-14],[72,9,-6,-11],[73,1,-6,-7]],
   (a,t,i,[x,y,z],q)=>q.setHex(y>-10?0x39152a:y<-16?0xe9bc70:0xba7a42));
  jaw.ball(0x441226,0,-8.6,32,25,4.4,32,10,4);
  mouth.ball(0x431327,0,0,25,24,10,13,10,5);
  jaw.ball(0x9b253e,0,-10,40,19,3.6,27,10,4);
  head.ball(0x450f26,0,-7,41,20,2.6,28,10,4);
  for(const s of [-1,1]){
   const a=s*.75;
   mouth.ball(0xa4404d,s*21,-.5,29,4,10,9,8,4,-s*.34);
   // Lid rim, amber glass, slit pupil and pinpoint highlight.
   head.ball(0x08212a,s*27,9,38,11.9,10,7.5,10,6,a,.16*s);
   eyes.ball(0xffac18,s*29.6,9,41.1,8.6,7.3,5.6,10,6,a,.23*s);
   eyes.ball(0x0b0b12,s*32.4,9.2,45.2,2.45,6.65,1.98,7,5,a,.095*s);
   eyes.ball(0xfff8d6,s*33.5,12.5,45.8,1.7,1.6,1.7,5,3);
   head.curve(0x055747,[[s*17,14,46],[s*26,18,40],[s*31,19,29],[s*36,16,13]],t=>1+4.4*sin(PI*t)**.7,6,5);
   head.curve(0xcd9b39,[[s*19,16,43],[s*26,21,39],[s*31,22,26],[s*39,20,12]],t=>.2+1.9*sin(PI*t)**.58,6,4);
   head.curve(0x071923,[[s*33,7,33],[s*37,7,22],[s*36,3,14],[s*30,-1,4]],2.45,6,4);
   head.ball(0x012327,s*12,5.5,68,2.5,2.6,2.2,6,4,s*.56);
   for(let j=0;j<3;j++)head.ball(0x34271d,s*(17.5+j*2),-1.1,66-j*6,1.72,1.48,1.58,5,3);
   fang.curve(0xffecc0,[[s*14,-6,61],[s*14,-14,61],[s*13,-22,56]],t=>3.35*(1-t)+.2,5,6);
   tongue.curve(0xf86179,[[0,0,21],[s*2.7,1,30],[s*8,3,44]],t=>1.35*(1-t)+.15,6,4)
  }
  head.curve(0x074b44,[[0,19,6],[0,20.4,23],[0,18,38],[0,12,51]],t=>6.2*sin(PI*t)**.67,8,6);
  head.curve(0xfcc54e,[[0,22,11],[0,26,23],[0,22,35],[0,17,42]],t=>.18+3.24*sin(PI*t)**.93,6,5);
  tongue.curve(0xdb3757,[[0,0,0],[0,-2,10],[0,0,22]],t=>2.35-.8*t,5,5);
  // A stepped gold manacle on a few of the snakes, aligned to its moving ring.
  const bevel=[[-7,.94],[-6,1.11],[-4,1.12],[-3,1.05],[3,1.05],[4,1.12],[6,1.11],[7,.94]];
  gold.surface(16,bevel.length-1,(a,t,j)=>[sin(a)*bevel[j][1],-cos(a)*bevel[j][1],bevel[j][0]],(a,t,j,p,q)=>q.setHex(j===3||j===4?0xb56b24:0xffd179));
  return {head:head.geo(),mouth:mouth.geo(),eyes:eyes.geo(),jaw:jaw.geo(),fang:fang.geo(),tongue:tongue.geo(),gold:gold.geo()}
 }
 // Opaque, tapering curls between the mobile bodies and the parting.
 // These also close the back of the scalp when the outer snakes fan open.
 function roots(group){
  const b=batch();
  b.surface(36,14,(a,t)=>{
    const theta=mix(-.075+.685*cos(a)+.057*cos(a)**2,1.571,t);
    const width=mix(.73,1,step(0,.09,t));
    return [159*sin(a)*cos(theta)*width,193*sin(theta),159*cos(a)*cos(theta)*width-6]
  },(a,t,i,p,q)=>q.setHex(i===0?0x074136:0x052b2f));
  const paths=[];
  function plait(points,rad){
   const line=new T.CatmullRomCurve3(points.map(a=>v(...a)));
   const seg=23,steps=10,path=line.getSpacedPoints(seg),axes=line.computeFrenetFrames(seg,false),roll=PI*.5;
   const g=new T.BufferGeometry(),P=[],N=[],I=[],U=[];
   for(let i=0;i<=seg;i++)for(let j=0;j<=steps;j++){
    const a=j*tau/steps+roll;
    const n=axes.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(axes.binormals[i],sin(a));
    const p=path[i].clone().addScaledVector(n,rad(i/seg));
    P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);U.push(.79*j/steps+.105,1.66*i/seg);
    const k=i*(steps+1)+j;
    if(j<steps&&i<seg)I.push(k,k+1,k+steps+1,k+1,k+steps+2,k+steps+1)
   }
   for(const [name,buffer,k] of [['position',P,3],['normal',N,3],['uv',U,2]])g.setAttribute(name,new T.Float32BufferAttribute(buffer,k));
   g.setIndex(I);paths.push(g)
  }
  for(const s of [-1,1]){
   for(let j=0;j<4;j++){
    const x=j*35,z=j*27;
    const path=[[s*(4+x*.81),115-j*22,90-j*20],[s*(28+x),160-j*25,88-j*21],[s*(60+x),172-j*27,34-j*27],[s*(58+x),172-j*34,-29-j*24],[s*(31+x),127-j*42,-106-j*12],[s*(37+x),50-j*34,-145+j*6],[s*(24+x),-36-j*19,-136+j*10],[s*(10+x*.75),-71-j*2,-48]];
    plait(path,t=>6+19*sin(PI*t)**.46);
   }
   for(let j=0;j<3;j++){
    plait([[s*105,50+j*21,6+j*7],[s*(152+j*8),10+j*29,-32],[s*(157+j*9),0+j*19,-82],[s*(145+j*10),-51+j*12,-126],[s*90,-80+j*20,-148],[s*50,-46+j*22,-141]],t=>6+15*sin(PI*t)**.58);
   }
  }
  plait([[0,114,66],[-2,176,74],[8,188,4],[-18,168,-77],[2,115,-140],[-6,43,-165],[2,-54,-153],[-12,-105,-77]],t=>10+17*sin(PI*t)**.49);
  const base=new T.Group(),mat=new T.MeshStandardMaterial({...skinMaps(),color:0xadcaba,roughness:.47,metalness:.12,bumpScale:.0008});
  for(const g of paths)base.add(new T.Mesh(g,mat));
  Celestial.merge(base);group.add(base);
  const m=new T.Mesh(b.geo(),new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.1}));
  m.castShadow=m.receiveShadow=true;group.add(m);m.name='Scalp coils'
 }
 let heads;
 function build(head){
  const group=new T.Group();group.name='Serpents';group.scale.setScalar(.001);head.add(group);
  const chains=makeChains(),n=chains.length,touched=[];
  roots(group);heads=heads||carving();
  function copies(name,mat,count=n){
   const obj=new T.InstancedMesh(heads[name],mat,count);
   obj.castShadow=obj.receiveShadow=true;obj.frustumCulled=false;obj.name='Serpent '+name;
   obj.instanceMatrix.setUsage(T.DynamicDrawUsage);touched.push(obj);group.add(obj);
   return obj
  }
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.09});
  const skull=copies('head',enamel),jaw=copies('jaw',enamel),mouth=copies('mouth',enamel.clone());
  const eyes=copies('eyes',new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const tongue=copies('tongue',new T.MeshStandardMaterial({vertexColors:true,roughness:.4}));
  const fangs=copies('fang',new T.MeshStandardMaterial({vertexColors:true,roughness:.29}));
  const cuffs=copies('gold',new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.69}),chains.filter(c=>c.rib).length);
  const verts=(rings+1)*(side+1)*n;
  const attr=k=>new T.BufferAttribute(new Float32Array(verts*k),k),pos=attr(3),normal=attr(3),uv=attr(2),tint=attr(3);
  pos.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  const indices=[],geo=new T.BufferGeometry(),rhs=new Float32Array(side+1),dorsal=new Float32Array(side+1);
  for(let i=0;i<=side;i++){rhs[i]=sin(i*tau/side);dorsal[i]=-cos(i*tau/side)}
  const X=new V(),Y=new V(),Z=new V(),tang=new V(),norm=new V(),q=new Q(),up=v(0,1,0),u=v(),d=v(),extra=new Mat(),transform=new Mat();
  for(const c of chains){
   const shade=new T.Color(c.colors);
   skull.setColorAt(c.id,shade);jaw.setColorAt(c.id,shade);
   c.frames=Array.from({length:rings+1},()=>({pos:v(),rx:0,ry:0}));
   c.start=(rings+1)*(side+1)*c.id;
   for(let j=0;j<=rings;j++){
    const t=j/rings,occlusion=mix(.47,1.15,step(.16,.72,t));
    for(let i=0;i<=side;i++){
     const k=c.start+(side+1)*j+i;
     tint.setXYZ(k,shade.r*occlusion,shade.g*occlusion,shade.b*occlusion);
     uv.setXY(k,i/side,c.id*.37+t*1.47);
     if(j<rings&&i<side)indices.push(k,k+1,k+1+side,k+1,k+2+side,k+1+side)
    }
   }
  }
  geo.setAttribute('position',pos);geo.setAttribute('normal',normal);geo.setAttribute('uv',uv);geo.setAttribute('color',tint);geo.setIndex(indices);
  const coat=new T.MeshStandardMaterial({...skinMaps(),vertexColors:true,bumpScale:.00078,roughness:.40,metalness:.19});
  const body=new T.Mesh(geo,coat);body.name='Living coils';body.castShadow=body.receiveShadow=true;
  body.userData.dynamic=true;body.frustumCulled=false;group.add(body);
  // Retain a continuous phase through clip loops. Each muscular wave travels
  // up the spine. An anticipatory fan is followed by a coordinated lunge.
  function steer(c,clip,t,time){
   const {nodes,seed,sign,j}=c,running=clip==='run',walking=clip==='walk';
   const crest=j===0,front=j<=3;
   const wave=time*(1.62+.26*sin(seed)),cycle=tau*t,coil=cycle-seed*.24;
   const flare=clip==='attack'?pulse(t,.04,.23,.29,.52):clip==='cast'?pulse(t,.06,.31,.66,.95):clip==='guard'?pulse(t,0,.25,.7,.97)*.58:0;
   const strike=clip==='attack'?pulse(t,.31,.47,.52,.83):clip==='cast'?pulse(t,.39,.54,.63,.84)*.44:0;
   const heed=clip==='wave'?pulse(t,.02,.19,.70,.96):0;
   const leap=clip==='jump'?pulse(t,.07,.34,.59,.93):0;
   const trot=running?.93:walking?.49:0;
   // A slower, larger saccade across an uneven orbit, with brief rests.
   const gaze=Math.tanh(1.82*sin(.71*wave+seed*1.32+.96*sin(.96*wave+seed)));
   const lift=sin(.8*wave+seed+.29*sin(wave*2.2)),spring=sin(coil*2);
   for(let i=1;i<=N;i++){
    const node=nodes[i],s=i/N,b=step(.15,1.11,s),w=step(.1,.7,s);
    const a=wave+seed-5.38*s,phase=sin(a)+.33*sin(wave*1.82+seed-7.25*s);
    const x=w*(crest?24:16)*phase+b*(13*gaze+sign*(crest?0:35*flare-21*strike)-trot*17*sin(coil-2.28*s)+heed*26*sin(3*cycle-s));
    const y=w*11*sin(a*1.31+1.25)+b*(15*lift+flare*(j===3?12:28)-strike*(j===3?2:28)-trot*(13+23*spring)-26*leap);
    const z=w*(11*cos(a)+6*lift)+b*(front?87*strike-26*flare:24*flare)-b*(trot*57+20*leap);
    node.target.copy(node.rest);node.target.x+=x;node.target.y+=y;node.target.z+=z
   }
   let yaw=c.yaw+.387*gaze+.081*sin(1.73*wave+seed)-.15*trot*sin(coil);
   if(front)yaw=mix(yaw,crest?-.08:.09*sign,max(strike,flare*.41));
   const pitch=c.pitch+.156*lift+.048*sin(2.71*wave+seed)+flare*.19-strike*.16-trot*.076;
   c.aim.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
   c.roll=.16*sin(wave*.94+seed)+.13*sign*flare;
   const mark=(time*(.31+.054*cos(seed))+seed*1.298)%1;
   const liftTongue=pulse(mark,.03,.079,.172,.20);
   c.flick=max(liftTongue,clip==='cast'?flare*.58*max(0,sin(6*wave+seed)):0);
   c.twitch=.21*sin(138*mark)+.17*sin(69*mark);
   c.snarl=front?max(strike,.29*flare):.18*flare;c.flare=flare;
  }

  // Length constraints, head/neck clearance, and light repulsion at the tips.
  // Positions live in the skull frame. The previous frame supplies the impulse
  // from a turn or landing rather than adding artificial random wobble.
  function clear(p,i){
   const a=p.x/166,b=p.y/196,z=p.z/168,r=a*a+b*b+z*z;
   if(r<1&&i>2)p.multiplyScalar(mix(1,1/sqrt(max(.01,r)),step(2,6,i)));
   if(i>4){
    if(abs(p.x)<174&&p.z>33&&p.y<100){
     if(abs(p.x)>110)p.x=Math.sign(p.x)*max(abs(p.x),166);
     else p.y=max(p.y,102)
    }
    p.y=max(p.y,abs(p.x)>130?-94:-125)
   }
  }
  function separate(){
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const a=chains[i],b=chains[j];
    if(a.nodes[12].p.distanceToSquared(b.nodes[12].p)>320*320)continue;
    for(let k=5;k<=N;k++){
     const x=a.nodes[k];
     for(let l=5;l<=N;l++){
      const y=b.nodes[l],r=x.radius+y.radius;
      const h=x.p.distanceToSquared(y.p);
      if(h<r*r){
       d.subVectors(x.p,y.p).multiplyScalar(.31*(r/sqrt(max(.001,h))-1));
       x.p.add(d);y.p.sub(d)
      }
     }
    }
   }
  }
  function advance(h,reset,transport,substeps){
   for(const c of chains){
    const nodes=c.nodes;
    for(let i=1;i<=N;i++){
     const {p,target,vel,prev}=nodes[i],s=i/N;
     if(reset){
      p.copy(target);prev.copy(p);vel.set(0,0,0)
     }else{
      const frequency=17+31*(1-s)**2;
      // Partial entrainment in the moving skull frame. As the torso changes
      // direction, the free ends preserve more of their previous momentum.
      d.copy(p).applyMatrix4(transport).sub(p).clampLength(0,145);
      p.addScaledVector(d,(.48*s*s)/substeps);
      prev.copy(p);
      vel.addScaledVector(d.subVectors(target,p),h*frequency*frequency);
      vel.y-=h*1120*s;vel.multiplyScalar(1/(1+1.43*h*frequency));
      p.addScaledVector(vel,h)
     }
    }
   }
   const iterations=reset?12:7;
   for(let k=0;k<iterations;k++){
    if(k===0||k===iterations-2)separate();
    // Bound the sagitta of each triple. The mobile neighbours share the
    // correction, so a hard turn rounds off over the adjacent links.
    for(const c of chains)for(let i=1;i<N;i++){
     const a=c.nodes[i-1].p,b=c.nodes[i],z=c.nodes[i+1].p;
     u.lerpVectors(a,z,.5).sub(b.p);
     const len=u.length(),limit=b.len*.272;
     if(len>limit){
      u.multiplyScalar(.73*(1-limit/len));
      b.p.add(u);z.addScaledVector(u,-.42);
      if(i>1)a.addScaledVector(u,-.42)
     }
    }
    for(const c of chains)for(let j=1;j<=N;j++){
     const i=k%2?N+1-j:j,cur=c.nodes[i],p=cur.p,prev=c.nodes[i-1].p;
     d.subVectors(p,prev);
     const r=d.length()||1;
     d.multiplyScalar(1-cur.len/r);
     if(i===1)p.sub(d);
     else {p.addScaledVector(d,-.58);prev.addScaledVector(d,.42)}
     clear(p,i)
    }
   }
   for(const c of chains)for(let i=1;i<=N;i++){
    const {p,prev,vel,len}=c.nodes[i],anchor=c.nodes[i-1].p;
    d.subVectors(p,anchor).normalize();
    p.copy(anchor).addScaledVector(d,len);
    if(!reset)vel.lerp(d.subVectors(p,prev).divideScalar(h),1-exp(-140*h)).clampLength(0,750)
   }
  }
  function draw(c,ringIndex){
   const {nodes,frames,frame,aim,size,id,tip}=c;
   // The upper skull looks around independent of its curved supporting neck.
   // The last section of neck shares its orientation instead of forming a kink.
   Z.subVectors(tip,nodes[N-1].p).normalize().lerp(aim,.78).normalize();
   X.crossVectors(up,Z).normalize().applyAxisAngle(Z,c.roll);Y.crossVectors(Z,X).normalize();
   frame.makeBasis(X,Y,Z).scale(u.setScalar(size)).setPosition(tip);
   skull.setMatrixAt(id,frame);eyes.setMatrixAt(id,frame);
   const gape=.026+c.flick*.133+c.snarl*.49;
   extra.makeRotationX(gape).setPosition(0,-.46,0);
   jaw.setMatrixAt(id,transform.multiplyMatrices(frame,extra));
   extra.makeRotationX(gape*.5).scale(u.set(1,.36+gape*2,1)).setPosition(0,-7.1,0);
   mouth.setMatrixAt(id,transform.multiplyMatrices(frame,extra));
   extra.makeScale(1,max(.10,c.snarl*.91+.06),1).setPosition(0,-6*(1-max(.10,c.snarl*.91+.06)),0);
   fangs.setMatrixAt(id,transform.multiplyMatrices(frame,extra));
   extra.makeRotationX(gape*.41+c.twitch).scale(u.set(1,1,max(.001,c.flick))).setPosition(0,-8.4-19*gape,69);
   tongue.setMatrixAt(id,transform.multiplyMatrices(frame,extra));
   // Cubic interpolation, then parallel transport down the spine to maintain
   // volume on the inside of each bend and keep the belly scutes continuous.
   for(let j=0;j<=rings;j++){
    const f=frames[j],i=j>>1,t=j/rings;
    if(j&1){
     f.pos.lerpVectors(nodes[i].p,nodes[i+1].p,.5);
     f.pos.multiplyScalar(1.125).addScaledVector(nodes[max(0,i-1)].p,-.0625).addScaledVector(nodes[min(N,i+2)].p,-.0625)
    }else f.pos.copy(nodes[i].p);
    const hood=circle(t-.84,.081)*(c.j<=2?.8+c.flare*.5:.35);
    const diam=size*(26.5-8.8*t+2.15*sin(PI*t)+1.6*circle(t-1,.047));
    f.rx=diam*(1+.58*hood);f.ry=diam*(1-.18*hood)
   }
   tang.copy(Z);
   for(let j=rings;j>=0;j--){
    const {pos:center,rx,ry}=frames[j];
    Z.subVectors(frames[min(j+1,rings)].pos,frames[max(0,j-1)].pos).normalize();
    if(j>rings-4)Z.lerp(aim,.66*step(rings-4,rings,j)).normalize();
    X.applyQuaternion(q.setFromUnitVectors(tang,Z));Y.crossVectors(Z,X).normalize();X.crossVectors(Y,Z).normalize();
    tang.copy(Z);
    if(c.rib&&j===(c.j===0?13:19)){
     extra.makeBasis(X,Y,Z).scale(u.set(rx,ry,1)).setPosition(center);cuffs.setMatrixAt(ringIndex,extra)
    }
    const offset=c.start+j*(side+1);
    const delta=frames[min(j+1,rings)].rx-frames[max(0,j-1)].rx;
    for(let i=0;i<=side;i++){
     const x=rhs[i],y=dorsal[i],k=offset+i;
     u.copy(center).addScaledVector(X,x*rx).addScaledVector(Y,y*ry);
     norm.copy(X).multiplyScalar(x/rx).addScaledVector(Y,y/ry).normalize();
     norm.addScaledVector(Z,-delta*.032*(x*x-.3*y*y)).normalize();
     pos.setXYZ(k,u.x,u.y,u.z);normal.setXYZ(k,norm.x,norm.y,norm.z)
    }
   }
  }
  let last=-1,which='',clock=0;
  const before=new Mat(),transport=new Mat(),skullFrame=new Mat(),scale=new Mat().makeScale(.001,.001,.001);
  function pose(clip,t,seconds,dt=0){
   skullFrame.multiplyMatrices(head.matrixWorld,scale);
   if(!dt&&which===clip&&last===t&&before.equals(skullFrame))return;
   let delta=t-last;
   if(delta<-.5)delta++;if(delta>.5)delta--;
   const reset=!(dt>0&&dt<=.2&&last>=0&&which===clip&&abs(delta)<.35);
   if(reset)clock=seconds||0;
   else clock+=dt;
   const count=reset?1:ceil(90*dt),h=reset?1/90:dt/count;
   transport.copy(skullFrame).invert().multiply(before);
   for(let k=1;k<=count;k++){
    const f=1-k/count,phase=(1+t-(reset?0:delta*f))%1;
    for(const c of chains)steer(c,clip,phase,clock-dt*f);
    advance(h,reset,transport,count)
   }
   let ring=0;
   for(const c of chains){draw(c,ring);if(c.rib)ring++}
   pos.needsUpdate=normal.needsUpdate=true;
   for(const obj of touched)obj.instanceMatrix.needsUpdate=true;
   last=t;which=clip;before.copy(skullFrame)
  }
  pose('idle',0,0,0);
  return {pose,group,chains}
 }
 return {build}
})();

