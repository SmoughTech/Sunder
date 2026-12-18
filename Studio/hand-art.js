'use strict';
// Dorsal details are in the unmirrored hand's millimetre frame. All of
// them sample the actual palm skin so that a narrow hand still fits.
window.HandArt=(()=>{
 const T=THREE,C=T.Color,V=T.Vector3,{PI,sin,cos,abs,max,min,pow}=Math,tau=PI*2;
 const clamp=(x,a=0,b=1)=>min(b,max(a,x));
 function layer(hand,name,material){
  // GX normally projects its procedural grain in metres. These vertices
  // are in millimetres, so keep the extra relief almost imperceptible.
  material.userData.grain=.001;
  material.userData.noSnow=1;
  const positions=[],colors=[],tri=[],uv=[],normal=[];
  function put(pos,color,u=0,v=0,n){
   const i=positions.length/3;
   positions.push(...pos);colors.push(color.r,color.g,color.b);uv.push(u,v);
   if(n)normal.push(n.x,n.y,n.z);
   return i
  }
  function finish(){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geo.setIndex(tri);
   if(normal.length)geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
   else geo.computeVertexNormals();
   const mesh=new T.Mesh(geo,material);
   mesh.name=name;mesh.userData.dynamic=true;mesh.receiveShadow=true;
   hand.root.add(mesh);
   return mesh
  }
  return {put,tri,finish}
 }
 // Each cell contains an independent comb of tapered fibres. The lower
 // rows are sparse, so short human hairs do not look like a felt glove.
 let atlas;
 function strands(){
  if(atlas)return atlas;
  const rand=GX.rng(33461),sz=192,cv=document.createElement('canvas');
  cv.width=sz*4;cv.height=sz*3;
  const g=cv.getContext('2d');
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){
   g.save();g.translate(col*sz,(2-row)*sz);
   // Keep the fade local to this swatch when compositing the root alpha.
   g.beginPath();g.rect(4,4,sz-8,sz-8);g.clip();
   const sweep=rand()*23-11,amount=[79,10,4][row];
   for(let j=0;j<amount;j++){
    const x=27+rand()*134,base=162+22*rand(),end=10+58*rand()+.0045*(x-96)**2;
    const tip=clamp(96+(x-96)*(.58+.46*rand())+sweep+(rand()-.5)*37,9,183);
    const bend=(rand()-.5)*21,thick=(.65+rand())*(row===0?1.09:.79);
    const grey=125+Math.floor(rand()*130);
    g.fillStyle='rgb('+grey+','+grey+','+grey+')';
    g.beginPath();g.moveTo(x-thick,base);
    g.quadraticCurveTo(x+bend-1.3*thick,base*.49,tip,end);
    g.quadraticCurveTo(x+bend+1.3*thick,base*.49,x+thick,base);g.fill()
   }
   const grad=g.createLinearGradient(0,122,0,188);
   grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(1,'rgba(255,255,255,0)');
   g.globalCompositeOperation='destination-in';g.fillStyle=grad;g.fillRect(0,0,sz,sz);
   g.restore()
  }
  atlas=new T.CanvasTexture(cv);atlas.anisotropy=4;
  return atlas
 }
 function groom(hand){
  const wolf=hand.id==='wolf-form',rat=hand.id==='rat-king',rng=GX.rng(98347);
  const r=()=>rng()-.5;
  const num=wolf?547:rat?363:290;
  const material=new T.MeshStandardMaterial({vertexColors:true,map:strands(),side:T.DoubleSide,
    alphaTest:wolf?.26:.12,roughness:.86,metalness:0,envMapIntensity:.24});
  material.alphaToCoverage=true;
  const {put,tri,finish}=layer(hand,'Metacarpal coat',material);
  const deep=new C(wolf?0x2f262b:rat?0x583934:0x623828);
  const light=new C(wolf?0x89807a:rat?0xba9582:0xb16e43);
  const maxY=wolf?62:rat?48:56;
  for(let i=0;i<num;i++){
   const lateral=2*r(),edge=abs(lateral);
   const y=.2+(maxY-(wolf?18:13)*edge*edge+(wolf?7*sin(11*lateral):3*cos(10*lateral)))*(i+rng())/num+5*r();
   const x=lateral*(22+min(1,y/47)*(wolf?14:10));
   const t=y/maxY;
   const border=clamp(max(t*t,edge**4));
   const kind=wolf?(rng()<border*(.58+.72*t)?1:0):rat?(rng()<border*1.12+.18?2:1):2;
   const len=min(79-y,(wolf?25:rat?16:11.9)*(1-.44*border)*(1+.72*r()));
   const w=(wolf?12:rat?10:9)*(.98+.46*r())*(1-.16*t);
   const dx=lateral*.34+sin(y*.098+x*.056)*.14+.32*r();
   const rise=wolf?.41:rat?.22:.18,bend=.19*r();
   const shade=deep.clone().lerp(light,clamp((wolf?.41:rat?.55:.54)+r()*.6+(wolf?.09:.33)*border));
   const col=i%4,flip=i%2?1:0;
   for(let j=0;j<3;j++){
    const u=j*.5,b=y+u*len,roll=sin(u*PI);
    const a=x+len*(u*dx+roll*bend);
    const d=-.13+len*(rise*u+.064*roll)*(1-.29*edge*edge);
    const n=new V(lateral*.57,.14*u,-1).normalize();
    const tint=shade.clone().multiplyScalar(.62+1.14*u);
    for(let f=0;f<2;f++){
     const X=clamp(a+(f-.5)*w,-min(35,25+.22*b),min(35,26+.28*b));
     const P=hand.surface(X,b,d);
     const index=put(P,tint,(col+(flip?1-f:f))/4,(kind+u)/3,n);
     if(f&&j)tri.push(index-3,index-1,index-2,index-2,index-1,index)
    }
   }
  }
  finish()
 }
 function plates(hand){
  const rock=hand.id==='troglodyte',rand=GX.rng(2489);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:rock?.76:.48,metalness:.035,flatShading:rock});
  const {put,tri,finish}=layer(hand,rock?'Stone nodules':'Dorsal scutes',material);
  const dark=new C(rock?0x4a5854:0x134941),pale=new C(rock?0xa9a28b:0x53a38b);
  function scute(x,y,rx,ry,h,color,slope=0){
   const count=rock||rx<3?6:8,rings=rock||rx<3?2:3;
   const rot=rock?rand():0,skew=rock?.43*rand():.39;
   const uneven=Array.from({length:count},()=>1+(rock?.24:.065)*(rand()-.5));
   let index;
   for(let j=0;j<rings;j++){
    const q=j/rings,d=h*pow(q,.69)-.23,amount=1-pow(q,1.76);
    for(let i=0;i<count;i++){
     const a=tau*i/count+rot,A=cos(a)*uneven[i],B=sin(a)*uneven[i];
     const u=x+rx*amount*A*(1-skew*B)+ry*B*slope,v=y+ry*(B*amount+q*.18);
     const bump=rock?1+.21*(rand()-.5):1-.24*abs(A);
     const here=put(hand.surface(u,v,d*bump),color.clone().multiplyScalar(.54+.58*q+.11*B));
     if(!i)index=here;
     if(j){
      const next=index+(i+1)%count;
      tri.push(here-count,here,next-count,here,next,next-count)
     }
    }
   }
   const peak=put(hand.surface(x,y+ry*.28,h),color.clone().multiplyScalar(1.1));
   for(let i=0;i<count;i++)tri.push(index+i,peak,index+(i+1)%count)
  }
  if(rock){
   // A few small translucent-looking mineral flecks echo the brow ridge.
   for(const [x,y,sz] of [[-9,10,6],[8,14,4],[1,28,7],[-17,24,5],[-23,39,6],[16,31,6],[-8,45,5],[10,49,4],[23,56,5],[-22,58,4],[-4,61,3]]){
    scute(x,y,sz,sz*1.08,sz*.66,dark.clone().lerp(pale,.36+.52*rand()));
    scute(x+sz*1.3,y-sz*.86,1.8,2.2,1.32,dark.clone().lerp(pale,rand()))
   }
   scute(1,11,3.85,6,5.1,new C(0x52cfc0));scute(-11,32,2.8,4.2,3.4,new C(0x387975))
  }else{
   for(let j=0;j<6;j++){
    const count=4+(j%2),width=10.4+.39*j;
    for(let i=0;i<count;i++){
     const x=(i-(count-1)*.5)*width+.83*sin(.95*j)+.62*(rand()-.5);
     const y=10.5+10*j+abs(x)*.16+1.82*(rand()-.5);
     const ratio=1-abs(x)*.011+.074*(rand()-.5);
     scute(x,y,ratio*width*.47,ratio*(7+rand()),ratio*2.83,
      dark.clone().lerp(pale,.31+rand()*.33+.083*cos(j*2+i)),-x*.007);
     if(i<count-1){
      const mid=x+width*.5;
      scute(mid,y+1.15,1.3+abs(mid)*.039,2.2+abs(mid)*.027,1.4,
          dark.clone().lerp(pale,.41+rand()*.44))
     }
     if(!i||i===count-1)scute(x+Math.sign(x)*6.1,y+3,2.28,3.43,1.58,dark.clone().lerp(pale,.21+rand()*.44))
    }
   }
  }
  finish()
 }
 function djinn(hand){
  const gold=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.31,metalness:.67,emissive:0x5e2a06,emissiveIntensity:.36});
  const blue=new T.MeshStandardMaterial({color:0xb2faff,side:T.DoubleSide,roughness:.27,metalness:.18,emissive:0x249fff,emissiveIntensity:1.28});
  const metal=layer(hand,'Solar inlay',gold),light=layer(hand,'Star glass',blue);
  const amber=new C(0xffbc43),pale=new C(0xffe7ad),white=new C(0xffffff);
  // Bevel both edges to reflect light as the wrist turns.
  function stroke(batch,fn,width,n,d){
   for(let i=0;i<=n;i++){
    const t=i/n,[x,y]=fn(t),a=fn(clamp(t-.002)),b=fn(clamp(t+.002));
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),w=width*(.19+.81*pow(sin(t*PI),.59));
    for(let j=-1;j<=1;j++){
     const p=hand.surface(x-j*sin(angle)*w,y+j*cos(angle)*w,d+(j===0?.62:0));
     const k=batch.put(p,j===0?pale:amber);
     if(j>-1&&i)batch.tri.push(k-4,k-3,k-1,k-3,k,k-1)
    }
   }
  }
  for(const s of [-1,1]){
   stroke(metal,t=>[s*13*sin(t*PI),13+t*48],1.12,28,.89);
   const arc=t=>8*sin(t*PI)+7+9*t;
   stroke(metal,t=>[s*arc(t),4+43*t],1.03,24,.91);
   stroke(metal,t=>[s*(16-14*t+9*sin(t*PI)),47+21*t],.75,24,.91);
   stroke(light,t=>[s*(arc((6+28*t)/43)+3.1),10+28*t],.57,16,1.01)
  }
  function jewel(batch,x,y,w,h,z){
   const o=batch.put(hand.surface(x,y,z+1.28),white);
   for(const [dx,dy] of [[0,h],[w,0],[0,-h],[-w,0]])batch.put(hand.surface(x+dx,y+dy,z),amber);
   for(let i=0;i<4;i++)batch.tri.push(o,o+i+1,o+(i+1)%4+1)
  }
  jewel(metal,0,37,9.7,16.6,1.52);jewel(light,0,37,7.27,13.4,2.84);
  for(const s of [-1,1])for(let i=0;i<3;i++)jewel(metal,s*(16.9-i*3.8),52+i*4.7,1.26-i*.18,1.72-i*.12,.85);
  for(const y of [8,65])jewel(light,0,y,1.6,3,.98);
  metal.finish();light.finish()
 }
 function add(hand){
  switch(hand.id){
   case 'wolf-form':case 'rat-king':case 'werewolf':groom(hand);break;
   case 'gorgon':case 'troglodyte':case 'reptilian':plates(hand);break;
   case 'djinn':djinn(hand);break
  }
 }
 return {add}
})();
