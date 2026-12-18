'use strict';
// Neutral right hand in millimeters. +Y runs down the digits and +Z faces the palm.
// The other side mirrors this frame. Each ring is transported through the flexion
// arcs so the outer knuckles stay round when the inner skin is compressed.
window.HandMesh=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,{sin,cos,exp,max,min,abs,sqrt,PI,pow}=Math,tau=PI*2;
 const {paint,patch,curve,ball,merge,star}=Celestial;
 const mix=(a,b,t)=>a+(b-a)*t,sat=t=>min(1,max(0,t)),smooth=t=>sat(t)**2*(3-2*sat(t)),gauss=(x,w)=>exp(-((x/w)**2));
 const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
 function layer(p,name){const o=new T.Group();o.name=name;p.add(o);return o}
 function side(m){m.side=T.DoubleSide;return m}
 function shade(m,f){const c=m.clone();c.color.multiplyScalar(f);return c}
 let grain;
 function texture(){
  if(grain)return grain;
  const r=GX.rng(379),n=256,buf=new Uint8Array(n*n*4);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const a=.5+.5*cos(1.13*i+.64*j+sin(i*.107)*2+sin(j*.051)*5);
    buf[k]=buf[k+1]=buf[k+2]=181+41*r()+21*a+11*r();buf[k+3]=255
  }
  grain=new T.DataTexture(buf,n,n,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true;return grain
 }
 function skinMat(color,rough,amount){
  const m=side(paint(color,rough,0));m.bumpMap=texture();m.bumpScale=amount*.0038;m.vertexColors=true;
  return m
 }
 // Draw joint folds in skin space so detail follows each phalanx through flexion.
 let wrinkles;
 function folds(){
   if(wrinkles)return wrinkles;
   const cv=document.createElement('canvas');cv.width=384;cv.height=768;
   const g=cv.getContext('2d'),rng=GX.rng(3608);
   g.fillStyle='#fff';g.fillRect(0,0,384,768);
   for(let i=0;i<10500;i++){
    const r=rng()*1.68+.24;
    g.fillStyle='rgba(67,27,21,'+(.012+rng()*.067)+')';
    g.beginPath();g.ellipse(384*rng(),768*rng(),r,1.15*r,0,0,tau);g.fill()
   }
   for(const k of [0,1,2])for(const cx of [0,192,384]){
    const back=cx===192,center=768*(1-(k+.41)/3.41);
    for(let j=-2;j<=2;j++){
     const y=center+j*(back?7:10)+rng()*3,span=(back?51:65)*(1-.134*abs(j))*(.9+rng()*.21);
     const weight=(back?.235:.33)*(1-abs(j)*.34);
     const line=g.createLinearGradient(cx-span,0,cx+span,0);
     const ink=v=>'rgba(74,28,19,'+v+')';
     line.addColorStop(0,ink(0));line.addColorStop(.45,ink(weight));line.addColorStop(.64,ink(weight*.86));line.addColorStop(1,ink(0));
     g.lineCap='round';g.strokeStyle=line;g.lineWidth=1.23+rng()*1.61;g.beginPath();
     g.moveTo(cx-span,y);g.bezierCurveTo(cx-span*.75,y+6, cx-4,y-3,cx,y+1);
     g.bezierCurveTo(cx+3,y+4,cx+span*.78,y+2,cx+span,y-2);g.stroke()
    }
   }
   wrinkles=new T.CanvasTexture(cv);wrinkles.wrapS=wrinkles.wrapT=T.RepeatWrapping;wrinkles.anisotropy=4;return wrinkles
 }
 function tint(mesh,fn){
  const G=mesh.geometry,v=G.attributes.position,c=new Float32Array(v.count*3);
  for(let i=0;i<v.count;i++){const a=fn(v.getX(i),v.getY(i),v.getZ(i),i); c.set(a,3*i)}
  G.setAttribute('color',new T.BufferAttribute(c,3));return mesh
 }
 const table={
  // breadth, length, padding, fingertip length, claw color
  gorgon:[.946,1.052,.952,6,0x372047],human:[1,1,1],elf:[.908,1.036,.925,2.2,0xf6d6b1],dwarf:[1.06,.96,1.1],
  orc:[1.065,1,1.065,5,0x443a29],goblin:[.96,1.055,.946,6,0x5d4b28],halfling:[1.015,.985,1.04],
  giant:[1.07,1,1.09],centaur:[.99,1,.98],reptilian:[1.051,1.034,1.02,10,0xf4cb86],
  troglodyte:[1.091,1.01,1.096,5,0xbcab84],undead:[1,1.054,1],vampire:[.956,1.084,.953,7,0x491126],
  werewolf:[1.045,1,1.025,3,0x9d7c64],'wolf-form':[1.164,1.065,1.103,13,0x32242a],
  frog:[1.056,1.047,1.051],'rat-king':[1.145,1.121,1.04,5,0xf0c484],djinn:[1.028,1.06,1.012,3,0xffca67]
 };
 const colors={gorgon:0x65ac90,frog:0x75a249,'rat-king':0xc47868,djinn:0x395dbe,'wolf-form':0x443938};
 function build(m,s){
  const piece=Slots.info('arms',m.gear.arms);
  const steel=piece.kind==='gauntlets'||piece.kind==='signature',glove=steel||piece.kind==='gloves';
  const id=Wardrobe.base(m.id),frog=id==='frog',dead=id==='undead'&&!glove;
  const [width,len,fat,claw=0,ncol]=table[id],tintColor=colors[id]??HDKit.stock[id][0];
  const root=layer(m.root,s==='R'?'Right hand':'Left hand'),base=layer(root,'Carpals');
  const flat=paint(tintColor,dead?.7:.61,0),skin=skinMat(tintColor,frog?.38:.67,frog?.065:.034);
  const lining=steel?0x372b26:0x543429;
  const palm=glove?skinMat(lining,.74,.093):skin,solid=glove?paint(lining,.75):flat;
  const polish=side(paint(piece.color,.29,.81)),darkSteel=shade(polish,.39),gold=paint(piece.trim,.333,.69);
  const nails=ncol?paint(ncol,.312,.064):shade(flat,1.14);
  if(!ncol)nails.color.lerp(new T.Color(0xf9d5b6),.234);
  nails.roughness=.34;nails.side=T.DoubleSide;
  const seam=shade(solid,glove?.45:.708),light=shade(solid,glove?1.94:1.084);
  const hand={root,id,s,frog,dead,width,len,fat,glove},fingers=[], tips=[];
  const warm=!glove&&!dead&&['human','elf','dwarf','giant','halfling','centaur','werewolf','rat-king','vampire'].includes(id);
  const bone=side(paint(0xd8c59f,.67)),boneEdge=shade(bone,.824);
  const loc=frog?[28,0,-28]:[29.7,9.7,-10.6,-29.66];
  const long=frog?[84,90,78]:[85,89,85,76];
  // The palm is hollowed between the thenar and hypothenar pads, with the
  // four extensor tendons raising narrow ridges on the dorsal surface.
  const dims=[[-24,13,11,0],[-16,25,19,0],[0,28.7,20.7,0],[12,30.5,18,0],[30,35.6,18.24,2.1],[48,39.68,16.1,1],[66,41.89,14.02,.1],[79,40.58,12.92,1.1],[86,37.1,10.65,3.22],[92,26.6,6.56,5.9],[95,.2,.2,8.49]];
  function profile(y){
   let i=1;while(i<dims.length-1&&y>dims[i][0])i++;
   const b=dims[i-1],c=dims[i],a=dims[max(i-2,0)],d=dims[min(dims.length-1,i+1)],w=c[0]-b[0],t=sat((y-b[0])/w);
   const at=n=>{let l=(c[n]-a[n])*w/(c[0]-a[0]),r=(d[n]-b[n])*w/(d[0]-b[0]),v=c[n]-b[n];return b[n]+t*(l+t*(3*v-2*l-r+t*(l+r-2*v)))};
   return [at(1),at(2),at(3)]
  }
  function surface(x,y,d=0,palmar=false){
   const [rx,rz,mx]=profile(y),a=max(-.999,min(.999,(x-mx)/rx)),w=pow(max(.0001,1-pow(abs(a),2.7)),.475);
   let z=rz*fat;
   if(palmar){
    z+=6*gauss(x-17,14)*gauss(y-34,20)+4.1*gauss(x+23,13)*gauss(y-39,24)-4.7*gauss(x,15)*gauss(y-56,17)+2.68*gauss(y-74,9)
   }else{
    z+=1.42*gauss(x,14)*gauss(y-43,32);
    for(let j=0;j<loc.length;j++){
      const cx=loc[j]*(.43+.57*sat(y/77));
      z+=1.52*gauss(x-cx,2.58)*gauss(y-48,29)+3.79*gauss(x-loc[j],6.95)*gauss(y-long[j]+4,8.6)
    }
   }
   return [x,y,(palmar?1:-1)*(z*w+d)+1.96*a*a+1.51*gauss(y-27,22)]
  }
  hand.surface=surface;
  const line=(points,r,mat=seam,n=13)=>curve(base,mat,points,t=>r*(.07+.93*pow(sin(PI*t),.42)),n,4);
  if(!dead){
   const shape=(u,t)=>{
    const a=t*tau,h=-24+119*u;
    const [rx,rz,mx]=profile(h);let x=mx+sin(a)*rx;
    const pos=surface(x,h,0,cos(a)>0);
    pos[1]-=smooth((h-64)/29)*(5.5*pow(max(0,-x/37),1.3)+1.6*sin(x*.31));
    return pos
   };
   const obj=patch(base,palm,72,58,(u,v)=>shape(v,u),true);
   obj.userData.dynamic=true;
   tint(obj,(x,y,z)=>{
    const f=gauss(y-79,10)*.9+gauss(y-42,18)*.33,d=(z>1?.96:1)-.135*gauss(y-9,12);
    let ao=1-.13*gauss(y-80,8)*pow(cos((x-.4)*PI/20),4)-.07*gauss(y-26,13)*gauss(x-17,8);
    if(warm&&z<0){
     for(let j=0;j<4;j++){
      const dx=x-loc[j],dy=y-long[j]+7-.038*dx*dx;
      ao-=(.16*gauss(dy,1.02)+.09*gauss(dy+3.2,1.18))*gauss(dx,4.36)
     }
    }
    return (warm?[d+f*.11,d-f*.137,d-f*.125]:[d,d,d]).map(v=>v*ao)
   });
   const crease=(points,r=.398,mat=seam,front=true)=>{
     const path=new T.CatmullRomCurve3(points.map(([x,y])=>new V(x,y,0)));
     line(path.getPoints(22).map(p=>surface(p.x,p.y,.06,front)),r,mat,24)
   };
   if(!glove){
    crease([[-28,68],[-17,66],[-3,68],[10,71],[23,76]],.45);
    crease([[-19,45],[-3,52],[12,57],[25,62],[33,65]],.482);
    crease([[4,13],[.2,25],[3,42],[8,53],[19,60],[28,62]],.472);
    crease([[-21,4],[-9,1],[2,1],[17,3],[23,6]],.465);
    crease([[-14,8],[-7,5],[5,5],[13,7]],.31);
    crease([[-25,55],[-15,51],[-10,44]],.267);
   }else{
    for(const a of [-1,1])crease([[19*a,5],[25*a,16],[32*a,42],[33*a,61],[29*a,73]],.84,light,false);
    crease([[-31,54],[-19,58],[-2,58],[12,62],[29,67]],.92,light);
    for(let j=0;j<3;j++)crease([[-14+j*13,15],[-17+j*15,35],[-21+j*20,62]],.84,light,false)
   }
   if(steel){
    const plate=(u,v,d=0)=>{
     const w=u*2-1,x=w*(24+12*v),y=12+v*65+4*w+6*(1-abs(w))*(2*v-1);
     return surface(x,y,2.4+2.2*(1-abs(w))*sin(PI*v)+d)
    };
    patch(base,polish,20,18,plate);
    for(const t of [.035,.93])curve(base,gold,Array.from({length:15},(_,i)=>plate(i/14,t,.6)),.84,18,5);
    for(const u of [.017,.5,.982])curve(base,darkSteel,Array.from({length:12},(_,i)=>plate(u,i/11,.5)),.77,12,5);
    for(const s of [.105,.895])for(const v of [.132,.832])ball(base,gold,plate(s,v,.4),[1.8,1.8,1.5],7)
   }
  }else{
   ball(base,bone,[0,1,0],[23,14,10],14);
   for(let i=0;i<4;i++){
    const x=loc[i],y=long[i]-3;
    ball(base,boneEdge,[x*.7,11,0],[8.62,9,8],9);
    curve(base,bone,[[x*.625,10,0],[x*.782,30,-3],[x*.92,54,-3],[x,y,0]],t=>5.21+3.6*pow(abs(2*t-1),3),13,9);
    ball(base,bone,[x,y,0],[8.85,9.13,8.5],10)
   }
  }
  // A narrow rolled cuff follows the joint, overlapping the forearm even in extension.
  if(piece.id){
   const base=hand.cuff=layer(root,'Wrist binding');
   const wrap=side(paint(steel?0x2e3039:glove?0x4a3023:piece.color,.742)),edge=paint(piece.trim,.56,steel?.6:.05);
   const scale=['dwarf','rat-king','djinn'].includes(id)?1.095:1;
   const band=(a,t,d=0)=>{
    const q=sin(a),z=cos(a),h=-27+39*t,r=scale*(43.5-11.5*t+.98*sin(t*9))+d;
    return [q*r,h+1.55*q+1.5*sin(2*a)*t,z*(r-6.4*t*t)+.7]
   };
   patch(base,wrap,38,12,(s,t)=>band(s*tau,t),true);
   for(const j of [0,1]){
    patch(base,wrap,38,4,(s,t)=>band(s*tau,j,-24*t),true);
    curve(base,edge,Array.from({length:33},(_,i)=>band(i*tau/32,j,.23)),1.07,38,6)
   }
   if(steel)patch(base,darkSteel,32,7,(s,t)=>band(s*tau,.177+.639*t,1.5),true);
   else for(let j=0;j<31;j++){
    const a=j*tau/31;
    curve(base,edge,[band(a,.79,.29),band(a+.069,.81,.57),band(a+.126,.83,.26)],.49,3,4)
   }
   merge(base)
  }
  if(!dead&&!glove&&window.HandArt)HandArt.add({...hand,root:layer(root,'Surface detail')});
  merge(base);
  // One buffer per hand for all bending phalanges. Plates, nails and claws
  // are rigid on the distal frame rather than deforming with the fingertip.
  const xyz=[],ind=[],rgb=[],tex=[],N=16;
  const slices=[-.41,-.31,-.2,-.125,0,.12,.25,.48,.69,.808,.882,.937,1,1.077,1.137,1.26,1.48,1.69,1.80,1.893,1.948,2,2.076,2.167,2.3,2.52,2.684,2.79,2.873,2.952,2.991,3];
  for(let i=0;i<=loc.length;i++){
    const thumb=i===loc.length;
    const rad=(thumb?11.47:frog?12.12:[10.01,10.15,9.432,8.42][i])*fat;
    const measures=thumb?[43,31,24.4]:frog?[[43,25,25],[46,27,29],[39,24,26]][i]:[[39,23.8,22.5],[42,27.2,23.5],[40,25,22.1],[32.4,18,18.6]][i];
    const a=new V(thumb?17:loc[i],thumb?15:long[i],thumb?5:i===3?3:1);
    const group=layer(root,thumb?'Thumb tip':['Index tip','Middle tip','Ring tip','Little tip'][i]);
    const points=[a,new V(),new V(),new V()],rotation=[new Q(),new Q(),new Q()];
    const digit={i,thumb,rad,measures,a,group,points,rotation,frames:[],joints:[]};fingers.push(digit);tips.push(points[3]);
    if(!dead&&!frog&&(!glove||claw>=4)){
     const l=measures[2],nailL=thumb?13.5:i===3?9.8:12.6;
     if(claw>=4){
       const f=(u,v)=>{const a=u*tau,r=rad*.721*pow(max(.0001,1-v),.674);
        return [r*sin(a),l-9+(claw+10.2)*v,-rad*.49+rad*.46*v*v+.25*claw*v*v+r*.74*cos(a)]};
       patch(group,nails,13,11,f,true);
     }else{
       const nail=(u,v,d=0)=>{
        const x=2*u-1,h=abs(x)**2.7;
        return [rad*.651*x*(.8+.16*sin(v*PI)+.076*v),l-nailL-2.5+v*(nailL+claw*.34)+h*(1.88-v*3.35),-rad*(.911-.291*x*x-.126*v*v-.056*(1-v)**3)-d]
       };
       patch(group,nails,13,8,nail);
       const crescent=shade(nails,1.19);
       patch(group,crescent,12,3,(u,v)=>nail(u,.89+.11*v,.097));
       curve(group,shade(flat,.86),Array.from({length:9},(_,i)=>nail(i/8,0,.08)),.38,10,4)
     }
    }
    if(frog){
     const tipColor=paint(0xb6cc64,.36);
     ball(group,tipColor,[0,measures[2]-3,0],[rad*1.21,rad*1.18,rad*.886],13);
     ball(group,paint(0xcfdc7b,.39),[0,measures[2]-3,rad*.61],[rad*.946,rad*.93,rad*.368],12)
    }
    merge(group);
    for(let l=0;l<slices.length;l++){
     const t=slices[l],start=xyz.length/3,kk=min(2,max(0,Math.floor(t)));
     let r=1.083-.132*t+.113*gauss(t-.32,.32)+.122*gauss(t-1,.167)+.099*gauss(t-2,.165)+.112*gauss(t-2.6,.31);
     if(t<0)r*=max(.035,sqrt(max(0,1-(t/.418)**2)));
     if(thumb&&t<1)r*=1+.345*gauss(t-.27,.49);
     if(t>2.66)r*=sqrt(max(.0009,1-((t-2.66)/.34)**2));
     if(dead)r*=.63+.271*pow(abs(2*(t-kk)-1),2);
     const ring={t,k:kk,start,local:[],q:new Q(),P:new V()};digit.frames.push(ring);
     if(l&&l<slices.length-1){
      for(let a=0;a<N;a++){const p=start+a,d=start+(a+1)%N;ind.push(p-N,d-N,p,d-N,d,p)}
     }
     for(let a=0;a<N;a++){
      const angle=tau*a/N,ux=sin(angle),vz=cos(angle),pad=gauss(t-2.6,.302)*max(0,vz);
      const hinge=gauss(t-1,.086)+gauss(t-2,.093);
      const wrinkle=hinge*max(0,vz)+.63*(gauss(t-.882,.05)+gauss(t-1.137,.047)+gauss(t-1.893,.04))*max(0,-vz);
      const d=rad*(r-.06*wrinkle-.031*gauss(t-1.58,.32));
      ring.local.push(new V(d*ux,0,d*vz*(.988+.164*pad)+.145*pad*rad));
      const tint=1-.285*wrinkle-.042*hinge-.231*gauss(t+.19,.265)-.055*gauss(t-2.36,.127)*max(0,-vz),warmth=(gauss(t-1,.228)+gauss(t-2,.162)+gauss(t-2.7,.372))*.133;
      rgb.push(tint+(warm?warmth*.53:0),tint-(warm?warmth:0),tint-(warm?warmth*.92:0));
      tex.push(a/N,(t+.41)/3.41);xyz.push(0,0,0)
     }
    }
    // Caps close both ends, including the thumb base visible on an open palm.
    const f=digit.frames;
    for(const l of [0,f.length-2]){
     for(let a=0;a<N;a++){
      const p=f[l].start+a,d=f[l].start+(a+1)%N;
      if(l)ind.push(p,d,p+N,d,d+N,p+N);
      if(a&&a<N-1){if(l)ind.push(f[l+1].start,p+N,p+N+1);else ind.push(f[0].start,p+1,p)}
     }
    }
  }

  const geometry=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geometry.setIndex(ind);
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const digitSkin=dead?bone:palm.clone();if(!dead&&!frog)digitSkin.map=folds();
  const digits=new T.Mesh(geometry,digitSkin);digits.name='Flexor surfaces';digits.frustumCulled=false;digits.userData.dynamic=true;root.add(digits);
  // Split the back of each digit into three small lames. Their inside
  // edges share the same transported frames as the leather, keeping clear
  // of the palm side when the fingers wrap around a grip.
  let lames;
  if(steel){
    const verts=[],indices=[],tints=[],bindings=[],rows=[[5,11],[13,20],[22,claw>=4||frog?25:28]];
    for(const finger of fingers)for(const [start,end] of rows){
      for(let i=start;i<=end;i++){
        const ring=finger.frames[i],t=(i-start)/(end-start),edge=i===start||i===end;
        const j0=frog?6:5,j1=N-j0,cols=j1-j0+1;
        for(let j=j0;j<=j1;j++){
          const along=(j-j0)/(j1-j0),middle=sin(PI*along),idx=verts.length/3;
          const v=ring.local[j].clone().multiplyScalar(1.08+.092*middle+.05*sin(PI*t));
          v.y+=edge?(i===start?-1:1)*middle*.71:0;
          bindings.push({ring,v});verts.push(0,0,0);
          const c=edge?.712:j===8?1.28:1;tints.push(c,c,c);
          if(i>start&&j<j1)indices.push(idx-cols,idx-cols+1,idx,idx-cols+1,idx+1,idx)
        }
      }
    }
    const g=new T.BufferGeometry(),v=new T.Float32BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',v);g.setAttribute('color',new T.Float32BufferAttribute(tints,3));g.setIndex(indices);
    const finish=polish.clone();finish.vertexColors=true;
    const armor=new T.Mesh(g,finish);armor.name='Articulated finger plates';
    armor.userData.dynamic=true;armor.frustumCulled=false;root.add(armor);
    const point=new V();
    lames=()=>{
      for(let i=0;i<bindings.length;i++){
        const b=bindings[i];
        point.copy(b.v).applyQuaternion(b.ring.q).add(b.ring.P);v.setXYZ(i,point.x,point.y,point.z)
      }
      v.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
    }
  }
  const membranes=[];
  if(frog){
   const web=side(paint(0x93b448,.52));
   for(let j=0;j<2;j++){
    const sheet=patch(root,web,12,9,()=>[0,0,0]);sheet.frustumCulled=false;sheet.userData.dynamic=true;membranes.push(sheet.geometry)
   }
  }
  // Flexible first web space. The inner thumb and the base of the index
  // slide relative to one another during opposition.
  const thenar=!dead&&patch(root,side((glove?solid:flat).clone()),20,12,()=>[0,0,0],true);
  if(thenar){thenar.frustumCulled=false;thenar.userData.dynamic=true}
  function thumbWeb(){
   const g=thenar.geometry,a=g.attributes.position,[A,B,C]=fingers.at(-1).points;
   const start=A.clone().lerp(B,.36),tip=B.clone().lerp(C,.304),end=fingers[0].a.clone();
   end.y-=3;end.x+=.5;
   const n=new V().subVectors(tip,start).cross(new V().subVectors(end,start)).normalize();
   const p=new V(),q=new V(),point=new V();
   for(let j=0;j<=12;j++)for(let i=0;i<20;i++){
    const u=j/12,theta=tau*i/20,v=.5+.5*cos(theta);
    q.lerpVectors(start,tip,u);
    p.lerpVectors(A,end,u);
    point.lerpVectors(p,q,v).addScaledVector(n,(10.1-5.5*u)*sin(theta)*fat*sqrt(1-pow(u,12)));
    point.y-=sin(PI*v)*u*u*10.7;point.x-=sin(PI*v)*u*1.06;
    a.setXYZ(j*20+i,point.x,point.y,point.z)
   }
   a.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  }
  const temp=new V(),normal=new V(),tangent=new V(),later=new V(),bend=new Q(),twist=new Q(),frame=new T.Matrix4();
  function setDigit(d,flex,spread,grip){
   const {a,i,thumb,measures:l,rotation:q,points:P,frames,group}=d;
   const u=sat(flex),splay=spread*(1-.94*u);
   if(thumb){
    // The thumb rotates across the palm at the saddle joint. Its pad opposes
    // the fingertips rather than bending about another finger's hinge.
    const target=[
     [52+11*splay,40-15*splay,8],[64+22*splay,68-23*splay,12],[67+27*splay,91-28*splay,13]
    ],rest=[[45,38,25],[53,67,33],[55,90,35]],
    close=grip?[[42,36,40],[29,61,62],[6,76,67]]:[[40,37,34],[25,63,59],[4,77,61]];
    for(let j=0;j<3;j++){
     const v=temp.fromArray(u<.35?target[j]:rest[j]).lerp(later.fromArray(u<.35?rest[j]:close[j]),u<.35?u/.35:(u-.35)/.65);
     tangent.copy(v).sub(P[j]).normalize();
     P[j+1].copy(P[j]).addScaledVector(tangent,l[j]);
     normal.set(-.88,.32,-.09-.59*u);
     later.crossVectors(tangent,normal).normalize();normal.crossVectors(later,tangent);
     q[j].setFromRotationMatrix(frame.makeBasis(later,tangent,normal));
    }
   }else{
    const fan=frog?[.434,-.021,-.432][i]:[.217,.048,-.112,-.307][i];
    const roll=frog?.032*i:[-.039,-.017,.048,.122][i];
    const spreadAngle=fan*splay-(i-1.5)*.014+((i===0?.049:i===3?-.076:0)*u);
    const f=grip?min(1,u*1.06):u;
    const tight=smooth((u-.74)/.237);
    const angles=[1.41*f-.035*(1-f)+.159*tight,1.82*u+.033*tight,1.165*u+.067*tight];
    let sum=0;
    for(let j=0;j<3;j++){
     sum+=angles[j];
     q[j].setFromAxisAngle(Z,-spreadAngle).multiply(twist.setFromAxisAngle(Y,roll*(.5+u))).multiply(bend.setFromAxisAngle(X,sum));
     P[j+1].copy(P[j]).addScaledVector(tangent.copy(Y).applyQuaternion(q[j]),l[j]);
    }
   }
   group.position.copy(P[2]);group.quaternion.copy(q[2]);
   for(const ring of frames){
    const {k,t,start,local}=ring;
    ring.P.lerpVectors(P[k],P[k+1],t-k);
    const j=Math.round(t),fraction=t-j,radial=sat(1-abs(fraction)*2.93);
    if(j>0&&j<3&&radial>0){
     ring.q.copy(q[j-1]).slerp(q[j],smooth(.5+1.48*fraction));
     const overlap=radial*radial*min(l[j-1],l[j])*.072;
     ring.P.addScaledVector(tangent.copy(Y).applyQuaternion(q[j]),overlap)
       .addScaledVector(tangent.copy(Y).applyQuaternion(q[j-1]),-overlap)
    }else if(!thumb&&t<.29){
      ring.q.identity().slerp(q[0],smooth((t+.314)/.604));
      if(t<0)ring.P.copy(a).addScaledVector(tangent.copy(Y).applyQuaternion(ring.q),t*l[0])
    }else ring.q.copy(q[k]);
    for(let u=0;u<N;u++){
     const f=temp.copy(local[u]).applyQuaternion(ring.q).add(ring.P);pos.setXYZ(start+u,f.x,f.y,f.z)
    }
   }
  }
  function update(curl,grip){
    for(const d of fingers)setDigit(d,curl[d.thumb?0:d.i+1]/100,curl[5]/100,grip);
    if(lames)lames();
    if(thenar)thumbWeb();
    pos.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
    if(frog)for(let j=0;j<2;j++){
     const web=membranes[j],p=web.attributes.position;
     for(let y=0;y<=9;y++)for(let x=0;x<=12;x++){
      const s=x/12,t=y/9,edge=sin(PI*s),q=t*(1.7-.49*edge);
      const point=(i,v)=>{const vtx=fingers[i].points,k=q<1?0:1;return v.lerpVectors(vtx[k],vtx[k+1],q-k)};
      const loc=point(j,temp).lerp(point(j+1,later),s);loc.z+=edge*(3+sin(PI*t)*3);p.setXYZ(y*13+x,loc.x,loc.y,loc.z)
     }
     p.needsUpdate=true;web.computeVertexNormals();web.computeBoundingSphere()
    }
  }
  root.traverse(o=>{if(o.isMesh){o.material.userData.grain=.001;o.receiveShadow=true;o.castShadow=!o.material.transparent}});
  return Object.assign(hand,{fingers,tips,update})
 }
 return {build}
})();
