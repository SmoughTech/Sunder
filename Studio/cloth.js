'use strict';
// Sunder Studio: independently fitted, simulated mantle. All solver coordinates
// are in the actor's root, so rotating the preview never disturbs the fabric.
window.StudioCloth=(()=>{
 const T=THREE,{sin,cos,sqrt,max,min,abs,exp,PI}=Math,tau=2*PI;
 const maps=new Map(),clamp=x=>max(0,min(1,x));
 const hex=c=>'#'+c.toString(16).padStart(6,'0');
 const pelt=kind=>/^cape_(wolf|bear|lion|lurker)$/.test(kind);
 // The arms of each house are embroidered from vector outlines so the
 // fabric can follow either the upright rig or the tarantula's saddle.
 const arms={
   human:'M0 -43L-75 -98L-42 -28L-113 -61L-72 2L-105 -4L-20 46L0 122L20 46L105 -4L72 2L113 -61L42 -28L75 -98ZM0 -7L15 25L0 69L-15 25Z',
   elf:'M0 -123Q90 -16 9 85L8 126H-8L-9 85Q-90 -16 0 -123ZM0 -78L-9 30L-38 -18L0 57L38 -18L9 30ZM-43 74Q-98 42 -101 -28Q-58 -14 -43 74M43 74Q98 42 101 -28Q58 -14 43 74',
   dwarf:'M-94 -72H94L110 -10L91 8H23V117L0 139L-23 117V8H-91L-110 -10ZM0 -63L-25 -32L0 -1L25 -32ZM-15 -32L0 -50L15 -32L0 -16Z',
   orc:'M-109 -103Q-83 53 -10 -24L0 -44L10 -24Q83 53 109 -103Q122 16 53 54L0 117L-53 54Q-122 16 -109 -103M0 1L27 33L0 77L-27 33Z',
   goblin:'M-79 -80H-31L0 -119L31 -80H79V-35L118 0L79 35V80H31L0 119L-31 80H-79V35L-118 0L-79 -35ZM0 -65A65 65 0 1 0 1 -65M0 -38L38 0L0 38L-38 0Z',
   halfling:'M-42 -80Q-20 -130 0 -88Q20 -130 42 -80Q50 -54 0 -12Q-50 -54 -42 -80ZM-14 8Q-64 -59 -94 -22Q-125 3 -88 20Q-108 59 -65 61ZM14 8Q64 -59 94 -22Q125 3 88 20Q108 59 65 61ZM-8 14L8 14Q3 85 48 106Q-13 103 -8 14',
   giant:'M-115 44L-79 -75L-43 -11L0 -139L43 -11L79 -75L115 44L0 117ZM-44 39L0 77L44 39L0 -59ZM0 -31L27 35L0 57L-27 35Z',
   centaur:'M-87 -83L-39 -107Q-123 35 0 86Q123 35 39 -107L87 -83Q148 58 0 130Q-148 58 -87 -83M0 -77L11 -27L59 -16L11 -5L0 45L-11 -5L-59 -16L-11 -27Z',
   reptilian:'M0 -118L90 -60L33 112L0 73L-33 112L-90 -60ZM-66 -44Q-28 -45 -12 -12Q-53 -5 -66 -44M66 -44Q28 -45 12 -12Q53 -5 66 -44M-14 20L14 20L0 54Z',
   troglodyte:'M0 -113L32 -11L0 77L-32 -11ZM-93 -46L-51 -23L-14 83L-76 46ZM93 -46L51 -23L14 83L76 46ZM-101 57L0 106L101 57L0 134Z',
   undead:'M-88 -16Q-88 -109 0 -109Q88 -109 88 -16L83 30L47 46V96H26V69H10V96H-10V69H-26V96H-47V46L-83 30ZM-68 -40Q-65 22 -11 -4ZM68 -40Q65 22 11 -4ZM0 9L-12 38H12Z',
   vampire:'M0 -25L24 -89L31 -36L124 -85Q69 -31 104 13Q74 -13 53 52Q17 32 0 121Q-17 32 -53 52Q-74 -13 -104 13Q-69 -31 -124 -85L-31 -36L-24 -89ZM0 -7L-10 9L0 47L10 9Z',
   werewolf:'M18 -113A114 114 0 1 0 109 24Q32 92 -26 27Q-70 -42 18 -113ZM39 -89L52 -45L92 -33L52 -21L39 23L26 -21L-14 -33L26 -45Z',
   'wolf-form':'M-95 -115L-30 -61H30L95 -115L74 -28L112 25L74 13L0 122L-74 13L-112 25L-74 -28ZM-67 -24L-12 7L-33 14ZM67 -24L12 7L33 14ZM-20 58L0 92L20 58Z',
   frog:'M0 -98Q-58 -5 0 54Q58 -5 0 -98M-13 61Q-81 30 -78 -58Q-47 -33 -13 61M13 61Q81 30 78 -58Q47 -33 13 61M0 109Q-84 106 -112 4Q-62 57 0 82Q62 57 112 4Q84 106 0 109Z',
   'rat-king':'M-97 -82L-37 -19L0 -112L37 -19L97 -82L68 53H-68ZM0 -11L-19 17L0 38L19 17ZM-70 66H70V94H-70Z',
   djinn:'M-68 -84Q-76 -15 -40 -25Q18 -80 -23 -137Q104 -89 47 -7Q84 -25 85 -73Q135 26 0 112Q-121 49 -68 -84ZM0 -17Q-43 33 0 79Q43 33 0 -17Z',
   gorgon:'M-120 0Q0 -134 120 0Q0 134 -120 0ZM-86 0Q0 84 86 0Q0 -84 -86 0ZM0 -41L16 0L0 41L-16 0ZM-37 -75L0 -126L37 -75L0 -95ZM-37 75L0 126L37 75L0 95Z',
   arachnid:'M0 -69L29 -44L76 -96L104 -9L76 -57L42 -18L106 -28L122 45L94 -6L37 6L87 34L89 114L66 48L33 29L0 98L-33 29L-66 48L-89 114L-87 34L-37 6L-94 -6L-122 45L-106 -28L-42 -18L-76 -57L-104 -9L-76 -96L-29 -44ZM0 -12L-15 19L0 55L15 19Z'
 };
 function weave(color,split,info={}){
  const {kind,id,owner}=info,key=[id,color,split].join('/'),rag=kind==='rags',fur=pelt(kind);
  if(maps.has(key))return maps.get(key);
  const cv=document.createElement('canvas'),W=cv.width=512,H=cv.height=768,g=cv.getContext('2d');
  g.fillStyle='#'+color.toString(16).padStart(6,'0');g.fillRect(0,0,W,H);
  const shade=g.createLinearGradient(0,0,0,H);
  for(const [s,a] of [[0,.36],[.21,.04],[.55,0],[.95,.19],[1,.38]])shade.addColorStop(s,'rgba(19,1,12,'+a+')');
  g.fillStyle=shade;g.fillRect(0,0,W,H);
  function line(path,w,col,fill=false){
   const p=new Path2D(path);
   if(fill){g.fillStyle=col;g.fill(p,'evenodd')}
   else {g.strokeStyle=col;g.lineWidth=w;g.stroke(p)}
  }
  const gilt=hex(info.trim??0xedc584),shine='#ffe6a3',aged='#bb834f';
  if(rag||fur){
   const rand=GX.rng(1317);
   if(rag){
     for(const [x,y,w,h,a] of [[113,151,96,131,.25],[387,457,120,88,-.24],[90,632,86,63,-.12],[311,303,59,112,.06]]){
       g.save();g.translate(x,y);g.rotate(a);g.fillStyle=x>180?'#36221577':'#ddd3ba66';g.fillRect(-w/2,-h/2,w,h);
       g.setLineDash([8,5]);g.lineWidth=3;g.strokeStyle='#f0d6a7';g.strokeRect(4-w/2,4-h/2,w-8,h-8);g.restore()
     }
     for(let i=0;i<72;i++){
       const x=rand()*W,y=rand()*H;
       g.fillStyle='#25171433';g.fillRect(x,y,1+rand()*2,15+rand()*49)
     }
   }else{
     const z=g.createLinearGradient(0,0,W,0);
     for(const [t,col] of [[0,'#fff6d838'],[.18,'#fff2d316'],[.43,'#110f1048'],[.5,'#140f0b79'],[.57,'#110f1048'],[.82,'#fff2d316'],[1,'#fff6d838']])z.addColorStop(t,col);
     g.fillStyle=z;g.fillRect(0,0,W,H);
     if(kind==='cape_lurker'){
       for(let j=0;j<27;j++)for(let i=-1;i<18;i++){
         const x=34*i+17*(j&1),y=j*30;g.save();g.translate(x,y);line('M-16 -5Q-18 13 0 20Q18 13 16 -5',4,'#1b2d32aa');line('M-14 -7Q-13 9 0 17Q14 9 14 -7',2,'#afffea87');g.restore()
       }
     }else for(let i=0;i<12400;i++){
       const x=rand()*W,y=rand()*H,f=(x-W/2)*.062+7*sin(y*.067)+12*(rand()-.5);
       g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+f*.3,y+16,x+f,y+16+20*rand());
       g.lineWidth=.7+rand()*1.8;g.strokeStyle=rand()>.49?'#25191540':'#fff7db30';g.stroke()
     }
   }
   g.beginPath();g.moveTo(0,0);
   for(let i=0;i<=40;i++)g.lineTo(rand()*(rag?14:9),H*i/40);
   for(let i=0;i<=76;i++)g.lineTo(W*i/76,H-(rag?(i%11===1?92:28)*rand():16*rand()));
   for(let i=40;i>=0;i--)g.lineTo(W-rand()*(rag?14:9),H*i/40);
   g.closePath();g.globalCompositeOperation='destination-in';g.fillStyle='#fff';g.fill();g.globalCompositeOperation='source-over'
  }else{
  for(let a=0;a<2;a++){
   g.save();if(a){g.translate(W,0);g.scale(-1,1)}
   line('M4 0V764H257',8,'#441625');line('M10 0V758H257',5,gilt);
   line('M22 0V720L48 746H257',2.2,gilt);
   line('M15 659L48 713L97 753M24 711L36 712L26 691L26 718L56 740L37 722L37 735L17 716',2,aged);
   line('M21 667L13 647L21 629L29 647Z M21 654L18 647L21 640L24 647Z',2,gilt,true);
   for(let i=0;i<11;i++){g.fillStyle=aged;g.fillRect(15,62+50*i,2,14)}
   g.restore()
  }
  // Layered spear-like rays with an open central diamond and a broken halo.
  if(split){
   line('M227 755V378H285V755',6,gilt);
   line('M220 747V370H292V747',2,aged)
  }
  g.save();g.translate(W*.5,H*(split?.293:.391));g.scale(1,split?.67:.86);
  const badge=kind==='cape_royal'?arms['rat-king']:kind==='cloak_dark'?arms.werewolf:arms[owner];
  if(badge){
    g.beginPath();g.arc(0,0,143,0,tau);g.strokeStyle=gilt;g.lineWidth=2;g.stroke();
    g.beginPath();g.arc(0,0,151,0,tau);g.strokeStyle=aged;g.lineWidth=3;g.setLineDash([7,8]);g.stroke();g.setLineDash([]);
    line(badge,1,gilt,true);line(badge,1.5,shine)
  }else{
  for(let i=0;i<4;i++){
   g.rotate(PI/2);g.beginPath();g.arc(0,0,73,.33,1.242);g.strokeStyle=aged;g.lineWidth=3;g.stroke();
   g.beginPath();g.arc(0,0,81,.38,1.188);g.strokeStyle=gilt;g.lineWidth=1.7;g.stroke();
   line('M14 -12L57 -57L31 -5L24 -11L42 -40L20 -9Z',1,aged,true);
  }
  line('M-105 0L-25 -19L0 -111L25 -19L105 0L25 19L0 142L-25 19Z M-13 0L0 -28L13 0L0 28Z',1,gilt,true);
  line('M0 -82L0 -28L-13 0L-81 0L-18 -12Z M0 108L0 28L13 0L81 0L18 12Z',1,shine,true);
  line('M0 8L6 0L0 -8L-6 0Z M0 148L7 164L0 196L-7 164Z',1,gilt,true)
  }
  g.restore()
  }
  const texels=g.getImageData(0,0,W,H),data=texels.data;
  let seed=4521;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   seed=(1664525*seed+1013904223)>>>0;
   const j=4*(y*W+x),r=1+.095*(seed/4294967296-.5)+((x+y)%4===1?.05:-.015)+((x%3)===1?.02:-.01);
   data[j]*=r;data[j+1]*=r;data[j+2]*=r
  }
  g.putImageData(texels,0,0);
  const t=new T.CanvasTexture(cv);t.anisotropy=4;t.encoding=T.sRGBEncoding;maps.set(key,t);return t
 }
 // Anchor the guard hairs to the actual triangles of the moving textile.
 // The two barycentric coordinates are constant even when the cape folds.
 function groom(root,shape,res,split,info,length){
   const fur=new T.BufferGeometry(),rand=GX.rng(42221),n=6300,cols=res-1,rows=shape.attributes.position.count/res-1;
   const p=new Float32Array(n*9),rgb=p.slice(),normals=p.slice(),params=new Float32Array(n*8);
   const color=new T.Color(info.color),pale=new T.Color(info.kind==='cape_wolf'?0xeee7d5:0xe7bd7e);
   const pos=new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage),normal=new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage);
   fur.setAttribute('position',pos);fur.setAttribute('normal',normal);fur.setAttribute('color',new T.BufferAttribute(rgb,3));
   for(let i=0;i<n;i++){
     const end=i%8===0,x=end?(rand()<.5?.001:.999)*cols:rand()*cols,y=rand()*rows*.995,side=x/cols*2-1;
     const c=Math.floor(x),r=Math.floor(y),u=x-c,v=y-r,flip=u+v>1;
     const k=i*8,h=(r*res+c+(flip?res+1:0))*3;
     params[k]=h;params[k+1]=flip?-3:3;params[k+2]=flip?1-u:u;params[k+3]=flip?1-v:v;
     const hair=length*(.031+rand()*.045)*(info.kind==='cape_bear'?1.29:1);
     params[k+4]=(split&&r>=rows/2&&abs(c+.5-cols*.5)<2)?0:hair;
     params[k+5]=.003+rand()*.0035;params[k+6]=side*.24+(rand()-.5)*.353;params[k+7]=.12+rand()*.37;
     const col=color.clone().lerp(pale,.03+abs(side)**2*.36+rand()*.15).multiplyScalar(.78+.38*rand()-exp(-side*side*11)*.41);
     for(let j=0;j<3;j++)col.clone().multiplyScalar(j===2?1.28:.52).toArray(rgb,i*9+j*3)
   }
   const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.92,vertexColors:true});
   const mesh=new T.Mesh(fur,mat);mesh.frustumCulled=false;mesh.name='Pelt guard hairs';mesh.userData.dynamic=true;root.add(mesh);
   const P=shape.attributes.position.array;
   return ()=>{
     const N=shape.attributes.normal.array;
     for(let i=0;i<n;i++){
       const k=i*8,a=params[k],d=params[k+1],b=a+d,c=a+res*d,u=params[k+2],v=params[k+3],len=params[k+4];
       if(!len)continue;
       const w=params[k+5],lean=params[k+6],lift=params[k+7];
       const tx=P[b]-P[a],ty=P[b+1]-P[a+1],tz=P[b+2]-P[a+2];
       const ux=P[c]-P[a],uy=P[c+1]-P[a+1],uz=P[c+2]-P[a+2];
       const f=(d/3)/sqrt(tx*tx+ty*ty+tz*tz+1e-10),g=(d/3)/sqrt(ux*ux+uy*uy+uz*uz+1e-10);
       for(let j=0;j<3;j++){
         const h=i*9+j,x=P[b+j]-P[a+j],y=P[c+j]-P[a+j],z=N[a+j]*(1-u-v)+N[b+j]*u+N[c+j]*v;
         const base=P[a+j]+x*u+y*v;
         p[h]=base-x*w*f;p[h+3]=base+x*w*f;p[h+6]=base+len*(x*f*lean+y*g+z*lift);
         normals[h]=normals[h+3]=normals[h+6]=z
       }
     }
     pos.needsUpdate=normal.needsUpdate=true
   }
 }
 function attach(model,color=0x8c152b,info={},profile={}){
  const standOff=profile.depth||0;
  const {c,id,root}=model,torso=c.segs.torso;
  const rat=id==='rat-king',djinn=id==='djinn',horse=!!c.horse,beast=id.startsWith('wolf-form'),lizard=id.startsWith('reptilian');
  const sc=rat||djinn?1:c.sc||1,leg=sc*(c.body?.leg||1);
  const sx=torso.scale.x,sy=torso.scale.y,sz=torso.scale.z;
  const heavy=beast||['giant','troglodyte','orc'].includes(id.replace(/-hd$/,''));
  const split=beast||lizard,steel=!!model.gear.armor,rag=info.kind==='rags',fur=pelt(info.kind),royal=info.kind==='cape_royal';
  const height=rat?.575:.527,top=rat?.293:djinn?.198:.184;
  const depth=max(standOff*.87,rat?(steel?.369:.258):steel?.168:beast?.18:.149);
  const L=(id==='gorgon'?.763:rat?.82:horse?.812:djinn?1.033:beast||lizard?.806*sy:.52*sy+.562*leg)*(rag?.83:fur?.87:royal?1.095:1);
  const flare=(rat?.134:.112*sc+.069*sx)*(royal?1.19:rag?.77:1);
  const bodyYoke=new T.Group();bodyYoke.name='Gathered yoke';torso.add(bodyYoke);
  const cloth=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.79,metalness:.02});
  const gold=new T.MeshStandardMaterial({color:fur?0x76462c:info.trim??0xe5ba78,side:T.DoubleSide,roughness:rag||fur?.84:.44,metalness:rag||fur?0:.4});
  for(const s of [-1,1]){
   const strap=(u,v)=>{
    const a=(v-.5)*PI,b=clamp((v-.576)*3.12),slim=clamp((v-.73)*4);
    const x=top-(rat?.153:.092)+(rat?.138:.083)*(u+(.5-u)*slim*.56);
    const fold=.006*cos(3*PI*u)-.024*(u-.5);
    const Y=height-(rat?.074:.058)+((rat?.126:.092)+fold)*cos(a)-.016*sin(a)-.024*slim;
    const z=(v<.5?depth-.018:rat?.277:.126)*sin(a);
    const face=profile.front?.(s*x,Y)??z;
    const Z=z+(face+.014-z)*b+.004*cos(u*tau);
    return [s*x,Y,Z]
   };
   Celestial.patch(bodyYoke,cloth,10,16,strap);
   for(const u of [.075,.925])Celestial.curve(bodyYoke,gold,Array.from({length:17},(_,i)=>strap(u,i/16)),.00265,16,5);
   const [x,y,z]=strap(.5,.968),r=rat?.037:.023;
   Celestial.ball(bodyYoke,gold,[x,y,z+.005],[r,r,r*.55],14);
   Celestial.ball(bodyYoke,cloth,[x,y,z+r*.61],[r*.7,r*.7,.004],11);
   if(!rag)Celestial.star(bodyYoke,gold,[x,y,z+r*.73],r*.566,.487,.003,6);
   else for(const h of [-1,1])Celestial.ball(bodyYoke,gold,[x+h*.006,y,z+r*.76],[.003,.003,.003],6)
  }
  // A single gathered back band joins the two shoulder pieces directly to
  // the pinned edge, including the broader neckline of the Rat King.
  const seam=u=>[top*u,height-.021-.019*u*u,-depth+.036*u*u+.013*cos(4*PI*u)+.007*sin(7*PI*u)];
  const rear=(t,v)=>{
   const u=t*2-1,[x,y,z]=seam(u),ease=sin(v*PI);
   return [x*(.793+.207*v),y+(1-v)*(rat?.087:.052)+ease*(.005*cos(5*PI*u)+.011),
      z*v-(1-v)*((rat?.259:.109)-.045*u*u)-.024*ease]
  };
  Celestial.patch(bodyYoke,cloth,36,8,rear);
  for(const v of [.27,.938])Celestial.curve(bodyYoke,gold,Array.from({length:37},(_,i)=>rear(i/36,v)),v>.5?.0032:.0028,36,5);
  Celestial.merge(bodyYoke);
  const nx=18,ny=16,cols=nx+1,total=cols*(ny+1),pinEnd=cols*3,row=cols*3;
  const attr=n=>new Float32Array(n*3),q=attr(total),prior=attr(total),target=attr(total),start=attr(total);
  const geometry=new T.BufferGeometry(),resolution=nx*2+1,lines=ny*2+1;
  const surface=attr(resolution*lines),uv=new Float32Array(2*resolution*lines),index=[];
  const position=new T.BufferAttribute(surface,3).setUsage(T.DynamicDrawUsage);
  for(let y=0;y<lines;y++)for(let x=0;x<resolution;x++){
   const i=y*resolution+x;uv[2*i]=x/(resolution-1);uv[2*i+1]=1-y/(lines-1);
   if(y<lines-1&&x<resolution-1&&!(split&&y>=ny&&x>=nx-2&&x<nx+2))index.push(i,i+1,i+resolution,i+1,i+resolution+1,i+resolution)
  }
  geometry.setAttribute('position',position);geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setIndex(index);
  const silk=new T.MeshStandardMaterial({map:weave(color,split,info),side:T.DoubleSide,alphaTest:rag||fur?.37:0,roughness:royal?.53:fur?.97:.82,metalness:royal?.145:.045});
  const cloak=new T.Mesh(geometry,silk);cloak.name=info.name||'Simulated cape';cloak.frustumCulled=false;
  cloak.castShadow=cloak.receiveShadow=true;cloak.userData.dynamic=true;root.add(cloak);
  const fluff=fur&&info.kind!=='cape_lurker'?groom(root,geometry,resolution,split,info,L):null;
  // A gathered shoulder line opens into a bell-shaped hem. Rest distances
  // come from the sewn pattern, including the extra cloth packed into pleats.
  const powVent=(u,v)=>Math.sign(u)*sx*clamp((v-.49)*3.2)**.71*(1-.76*abs(u))*.151;
  const tailor=(u,v)=>{
   const scallop=(.009*cos(4*PI*u)+(rag?.028*sin(7*PI*u)+.031*cos(11*PI*u):fur?.021*cos(9*PI*u):0))*v**4;
   const pleat=(.013+.012*v)*cos(4*PI*u+.41*sin(4*v))+.007*sin(7*PI*u+v);
   const vent=split?powVent(u,v):0;
   return [
    u*(top*sx+flare*v**.81)+vent,
    (height-.021-.019*u*u)*sy-L*v*(1-.076*u*u)+scallop*sy,
    sz*(-depth+.036*u*u+pleat-(rat?(steel?.145:.196):heavy?.106:steel?.084:.072)*(1-exp(-9*v)))-L*.091*v*v
   ]
  };
  const segments=[];
  function link(a,b,t){
   const dx=q[a]-q[b],dy=q[a+1]-q[b+1],dz=q[a+2]-q[b+2];
   segments.push(a,b,sqrt(dx*dx+dy*dy+dz*dz),t*(a<pinEnd?1:.5))
  }
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const k=3*(j*cols+i);q.set(tailor(2*i/nx-1,j/ny),k);
   if(split&&j>ny/2&&i===nx/2)continue;
   if(j)link(k-row,k,1);
   if(split&&j>ny/2&&i===nx/2+1){link(k-row+3,k,.58);link(k-2*row,k,.56);continue}
   if(i&&j)link(k-3,k,.85);
   if(j&&i)link(k-row-3,k,.58);
   if(j&&i<nx&&!(split&&j>ny/2&&i===nx/2-1))link(k-row+3,k,.58);
   if(j>=2)link(k-row*2,k,.56);
   if(j&&i>=2)link(k-6,k,.32)
  }
  const links=new Float32Array(segments),cut=q.slice();
  // Build a relaxed silhouette in root coordinates. Upper folds track the
  // shoulder rotation. The hem is allowed to hang independently under gravity.
  function guide(beat,wind,lift){
   const e=torso.matrix.elements;
   for(let j=0;j<=ny;j++){
    const v=j/ny,free=v*v,fall=1-.69*v,angle=horse?1.13*(1-exp(-3*v))+.46*wind:wind*.599+lift*.33;
    const wave=beat-2.96*v,dx=L*free*(.056+.045*wind)*sin(wave);
    for(let i=0;i<=nx;i++){
     const k=3*(j*cols+i),u=i/nx*2-1;
     const x=cut[k],y=cut[k+1],z=cut[k+2];
     const drop=(height-.021-.019*u*u)*sy-y;
     const flutter=free*L*(.018+.032*wind)*sin(beat*2-5*v+u*4);
     const localX=x/sx,localY=y/sy,localZ=z/sz;
     target[k]=e[12]+x+fall*((e[0]-sx)*localX+e[4]*localY+e[8]*localZ)+dx;
     target[k+1]=e[13]+y+fall*(e[1]*localX+(e[5]-sy)*localY+e[9]*localZ)+drop*(1-cos(angle))+flutter;
     target[k+2]=e[14]+z+fall*(e[2]*localX+e[6]*localY+(e[10]-sz)*localZ)-drop*sin(angle)+flutter
    }
   }
  }
  // Fit a chain of rounded contact volumes to the live rig instead of testing
  // against the full high-detail mesh. Outside-facing contacts remain one-sided.
  const hits=new Float32Array(4*40);let count=0;
  // The vent lets the two corners separate. Rounded contacts following the
  // animated tail lift either half when the tail swings outside the opening.
  const tail=split&&torso.getObjectByName('Tail'),live=model.tailMotion?.joints;
  const tailJoints=live||[],tailFrame=new T.Matrix4();
  if(tail&&!live){
   const pts=beast?[[0,0,0],[.06,-.124,-.229],[.25,-.303,-.435],[.411,-.355,-.418],[.566,-.236,-.375]]:
      [[0,0,0],[-.016,-.224,-.231],[-.12,-.525,-.455],[-.319,-.674,-.483],[-.553,-.704,-.319],[-.654,-.69,-.12]];
   const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
   for(let i=0;i<12;i++){
    const t=i*(beast?.062:.043),r=beast?.017+(.079+.064*sin(PI*t))*(1-t*t*t):.015+.129*(1-t)**1.13;
    tailJoints.push({p:path.getPointAt(t),v:new T.Vector3(),radius:r*max(sx,sz)})
   }
  }
  function collider(x,y,z,r){
   hits[count++]=x;hits[count++]=y;hits[count++]=z;hits[count++]=r*r
  }
  function colliders(){
   count=0;
   if(tail&&!live){
    tailFrame.multiplyMatrices(torso.matrix,tail.matrix);
    for(const j of tailJoints)j.v.copy(j.p).applyMatrix4(tailFrame)
   }
   const e=torso.matrix.elements;
   for(let i=0;i<5;i++){
    const h=.394-.111*i;
    collider(e[12]+e[4]*h,e[13]+e[5]*h,e[14]+e[6]*h,rat?.34+.052*i/4:sz*(i===0?.174:.176))
   }
   for(const s of ['R','L']){
    const S=c.segs;
    const sweep=(a,b,r,n)=>{
     if(!a||!b)return;
     const A=a.position,B=b.position;
     for(let j=0;j<n;j++){
      const f=j/n;
      collider(A.x+f*(B.x-A.x),A.y+f*(B.y-A.y),A.z+f*(B.z-A.z),r)
     }
    };
    sweep(S['uArm'+s],S['fArm'+s],sz*.102,3);
    if(!horse&&!djinn){
     sweep(S['thigh'+s],S['shin'+s],sz*.121,4);
     sweep(S['shin'+s],S['foot'+s],sz*.092,4)
    }
   }
  }
  const withers=new T.Vector3(),inverse=new T.Matrix4();
  function contacts(){
   const bx=torso.position.x,by=torso.position.y,bz=torso.position.z;
   const e=torso.matrix.elements,inv=inverse.elements;
   for(let k=pinEnd;k<q.length;k+=3){
    const x=q[k],y=max(.012,q[k+1]);let z=q[k+2];
    for(let i=0;i<count;i+=4){
     const h=hits[i+1]-y,rr=hits[i+3]-h*h;
     if(rr<=0)continue;
     const w=hits[i]-x,r=rr-w*w;
     if(r>0&&z>hits[i+2]-sqrt(r))z=hits[i+2]-sqrt(r)
    }
    // Resolve the breastplate and belt in their actual oriented frame.
    // The radius varies along the spine, including bulky chest variants.
    const x0=inv[0]*x+inv[4]*y+inv[8]*z+inv[12];
    const h0=inv[1]*x+inv[5]*y+inv[9]*z+inv[13];
    const z0=inv[2]*x+inv[6]*y+inv[10]*z+inv[14];
    const px=rat?x0/1.89:x0,py=rat?(h0+.069)/1.24:h0;
    if(abs(px)<.286&&py>-.276&&py<.55){
     const r=max(standOff/(rat?2.14:1)+.012,steel?(.166+(heavy?.082:rat||id==='frog-hd'?.079:.059)*clamp((.516-py)*12.5)):(beast?.236:.202));
     const edge=r*sqrt(max(0,1-px*px/(.286*.286)));
     const dz=min(0,-(rat?edge*2.14+.023:edge)-z0);
     q[k]+=e[8]*dz;
     q[k+1]=y+e[9]*dz;
     z+=e[10]*dz
    }else q[k+1]=y;
    if(rat&&y<by+.06*sy){
     // Let the bottom folds ride on the tail without sewing the cloth to it.
     const t=clamp((by+.06*sy-y)/(.34*sy));
     z=min(z,bz-(.38+.30*t*clamp(1.18-abs(x-bx)*3.4)))
    }
    if(horse)q[k+1]=max(q[k+1],withers.y+.423-.17*min(1,((x-withers.x)/.354)**2));
    q[k+2]=z;
    if(tail&&k>=row*6)for(const j of tailJoints){
     const dx=q[k]-j.v.x,dy=q[k+1]-j.v.y,dz=q[k+2]-j.v.z;
     // Leave room for interpolated cloth between simulated particles.
     const d2=dx*dx+dy*dy+dz*dz,r=j.radius+(live?.013:0);
     if(d2<r*r){
      const t=.81*(r/sqrt(d2+1e-12)-1);
      q[k]+=dx*t;q[k+1]+=dy*t;q[k+2]+=dz*t
     }
    }
   }
  }
  // Verlet integration with drag, directional air pressure, and weak shape
  // memory for the pressed folds. Pins move continuously across the substeps.
  let previousStep=0;
  function integrate(h,f,beat,wind,lift){
   const drag=exp(-4.4*h)*(previousStep>0?h/previousStep:1),a=h*h;
   previousStep=h;
   for(let j=0;j<=ny;j++){
    const v=j/ny,kick=sin(beat-2*v),gust=cos(2*beat-v*4);
    const spring=21+255*(1-v)**4,side=(1.96+wind*2.81)*kick,Lg=L*(.6+.4*sc);
    const gravity=Lg*(9.81-wind*2.8-6.2*lift);
    for(let i=0;i<=nx;i++){
     const k=3*(j*cols+i),u=2*i/nx-1;
     if(!j){
      for(let n=k;n<k+3;n++)q[n]=start[n]+(target[n]-start[n])*f;
      continue
     }
     const x=q[k],y=q[k+1],z=q[k+2],pressure=.72+wind*(7.5+gust*1.82)+lift*5.3+1.34*v*sin(beat*2.0+u*4-v*5);
     // Fluctuating cross-flow rolls from the shoulders to the free edge.
     const gustForce=(1.64+10.9*wind+4.5*lift)*v*sin(beat*2+u*2.6-v*8.7);
     const s=(i===0||i===nx)?spring*1.36:spring;
     q[k]+=(x-prior[k])*drag+a*(s*(target[k]-x)+Lg*(side+1.84*u));
     q[k+1]+=(y-prior[k+1])*drag+a*(spring*(target[k+1]-y)-gravity+.87*v*gust+gustForce*Lg*(.42+.68*wind));
     q[k+2]+=(z-prior[k+2])*drag+a*(spring*(target[k+2]-z)-Lg*(pressure+gustForce*.72));
     prior[k]=x;prior[k+1]=y;prior[k+2]=z
    }
   }
   // Alternating passes prevent the shear links from biasing the hem to one side.
   for(let pass=0;pass<6;pass++){
    const odd=pass&1,step=odd?-4:4;
    for(let j=odd?links.length-4:0;j>=0&&j<links.length;j+=step){
     const a=links[j],b=links[j+1],x=q[b]-q[a],y=q[b+1]-q[a+1],z=q[b+2]-q[a+2];
     const t=links[j+3]*(1-links[j+2]/sqrt(x*x+y*y+z*z+1e-13));
     if(a>=pinEnd){q[a]+=t*x;q[a+1]+=t*y;q[a+2]+=t*z}
     q[b]-=t*x;q[b+1]-=t*y;q[b+2]-=t*z
    }
    if(odd)contacts()
   }
  }
  // Cubic midpoints in each axis remove faceted edges without multiplying
  // the number of particles that the constraint solver has to integrate.
  function upload(){
   const stride=3*resolution;
   for(let j=0;j<=ny;j++){
    let k=2*j*stride;
    for(let i=0;i<=nx;i++,k+=6){
     const a=(j*cols+i)*3;
     for(let n=0;n<3;n++){
      const t=a+n;surface[k+n]=q[t];
      if(i<nx){
       const gap=split&&j>=ny/2;
       const left=i>0&&!(gap&&i===nx/2+1),right=i<nx-1&&!(gap&&i===nx/2-2);
       surface[k+n+3]=(9*(q[t]+q[t+3])-q[left?t-3:t]-q[right?t+6:t+3])/16
      }
     }
    }
   }
   for(let j=0;j<ny;j++){
    const a=2*j*stride,b=a+2*stride,p=j?a-2*stride:a,d=j<ny-1?b+2*stride:b;
    for(let n=0;n<stride;n++)surface[a+stride+n]=(9*(surface[a+n]+surface[b+n])-surface[p+n]-surface[d+n])/16
   }
   position.needsUpdate=true;geometry.computeVertexNormals();if(fluff)fluff()
  }
  let lastClip='',lastPhase=-1,tailRevision;
  const lastMatrix=new T.Matrix4();
  function tick(clip,phase,dt=0){
   const delta=abs(phase-lastPhase);
   if(!dt&&lastPhase===phase&&lastClip===clip&&lastMatrix.equals(torso.matrix)&&tailRevision===model.tailMotion?.revision)return;
   tailRevision=model.tailMotion?.revision;
   const reset=!dt||dt>.18||clip!==lastClip||min(delta,1-delta)>.245;
   const beat=phase*tau;
   const lift=clip==='jump'?sin(PI*clamp((phase-.21)/.54))**2:0;
   const wind=clip==='run'?1:clip==='walk'?.315:clip==='attack'?.265*(1-cos(beat)):clip==='cast'?.135*(1-cos(beat)):0;
   lastMatrix.copy(torso.matrix);lastClip=clip;lastPhase=phase;
   if(horse)c.horse.body.getWorldPosition(withers);
   inverse.copy(torso.matrix).invert();guide(beat,wind,lift);colliders();
   if(reset){q.set(target);contacts();prior.set(q);previousStep=0}
   start.set(q.subarray(0,pinEnd));
   const N=reset?3:max(1,min(16,Math.ceil(dt*82))),h=reset?1/90:dt/N;
   for(let j=1;j<=N;j++)integrate(h,j/N,beat,wind,lift);
   upload()
  }
  return tick
 }
 return {attach,weave,arms:Object.freeze(arms)}
})();

