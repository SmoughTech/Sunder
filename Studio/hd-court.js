// Heads for the court and the frontier. All dimensions within this file are in mm.
window.hdCourt=function(c,k){
 'use strict';
 const T=THREE,V=T.Vector3,{sin,cos,exp,min,max,sqrt,PI,abs,pow}=Math,tau=PI*2;
 const {paint,ball,curve,patch,merge,mesh}=Celestial;
 const {id,gold}=k,human=id==='human',centaur=id==='centaur',elf=id==='elf',vamp=id==='vampire',wolf=id==='werewolf';
 const face=new T.Group();face.name=id+' · portrait';face.scale.setScalar(.001);c.segs.head.add(face);
 const rgb=(m,col,t,rough=.74)=>{const q=paint(0,rough);q.color.copy(m.color).lerp(new T.Color(col),t);return q};
 const darken=(m,t)=>rgb(m,0,t), shadow=rgb(k.skin,0x410d1a,.49),pale=rgb(k.skin,0xffdcae,.27),deep=rgb(k.skin,0x300e17,.87);
 const skin=k.skin.clone(),lips=rgb(k.skin,vamp?0x521630:elf?0xba4045:0x6a2521,vamp?.88:elf?.6:.52,.51);
 const cavity=paint(0x260e17,.97),ink=paint(0x100e18,.83),enamel=paint(0xffedd5,.39),brass=paint(0xba7130,.39,.63);
 const strand=k.hair,mod=darken(strand,.31),glint=rgb(strand,elf?0xf67825:human?0xc37e43:wolf?0x767a86:0xfff3df,elf?.21:human?.11:.29,.56);
 const brow=vamp?paint(0x594354,.77):centaur?paint(0x47353a,.78):darken(strand,.68);
 const gem=paint(elf?0x12885b:vamp?0xb30a23:0x088c92,.25,.32,elf?0x06452e:vamp?0x880411:0x017f84,.48);
 const leaf=paint(0xffda77,.35,.68),rng=GX.rng(679);
 const bump=(v,w)=>exp(-v*v/(w*w)),mix=(a,b,t)=>a+(b-a)*t;
 function sample(rows,y){
  let i=0;while(i<rows.length-2&&rows[i+1][0]<y)i++;
  const b=rows[i],c=rows[i+1],a=rows[max(0,i-1)],d=rows[min(rows.length-1,i+2)];
  const f=c[0]-b[0],t=min(1,max(0,(y-b[0])/f));
  return b.map((v,j)=>{const p=f*(c[j]-a[j])/(c[0]-a[0]),q=f*(d[j]-b[j])/(d[0]-b[0]),l=c[j]-v;return v+t*(p+t*(3*l-2*p-q+t*(p+q-2*l)))})
 }
 const wire=(mat,arr,r,N=10,n=5,d=1,parent=face)=>curve(parent,mat,arr,typeof r==='number'?t=>.025+r*sin(t*PI)**.52:r,N,n,d);
 const orb=(mat,p,w,h=w,d=w,n=8,ang=[0,0,0])=>ball(face,mat,p,[w,h,d],n,ang);
 const dip=(mat,p,q,r,n=6)=>{const a=new V(...p),b=new V(...q),g=new T.ConeGeometry(r,a.distanceTo(b),n);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize())));g.translate(...a.lerp(b,.5).toArray());mesh(g,mat,face)};
 const narrow=elf||vamp,bearded=wolf||human;
 const rows=[[25,1,72,70],[31,narrow?20:33,93,23],[44,narrow?38:54,110,-21],[59,narrow?59:75,113,-50],
  [77,narrow?76:94,111,-74],[101,narrow?88:101,117,-94],[121,narrow?96:104,114,-105],
  [146,narrow?108:112,111,-115],[171,narrow?108:110,111,-120],[199,111,117,-121],[224,112,116,-121],[247,107,107,-114],[275,91,86,-100],[298,64,56,-78],[311,37,23,-52],[316,.4,-14,-15]];
 const fw=wolf?1.052:centaur?1.026:vamp?.968:human?1.01:1;
 const noseScale=elf?.77:centaur?1.18:vamp?.9:wolf?1.13:1;
 function zAt(x,y,values=sample(rows,y)){
   const [,r,front,back]=values,X=abs(x/fw),t=min(1,X/r),side=max(0,1-t**2.55)**.47;
   const cheek=12*bump(X-70,31)*bump(y-142-(X-60)*.2,17);
   const plane=(vamp?11:elf?4:8)*bump(X-72,25)*bump(y-107-(X-64)*.67,18);
   const eye=13*bump(X-45,29)*bump(y-170-(X-45)*.06,14);
   const ridge=(elf?6:11)*bump(X-47,37)*bump(y-196-(X-45)*.19,12);
   const chin=6*bump(y-55,12)*bump(X,narrow?22:37);
   const philtrum=2.3*bump(y-113,8)*(bump(X-6,4)-bump(X,3));
   const smile=3*bump(X-36-(116-y)*.38,6)*bump(y-99,17);
   const folds=1.8*bump(X-12,3)*bump(y-210,12);
   return (back+front)*.5+(front-back)*.5*side+(cheek-plane-eye+ridge+chin+philtrum-smile-folds)*min(1,side*5)
 }
 const mark=(s,p,d=1)=>p.map(([x,y,q=d])=>[x*s,y,zAt(x,y)+q]);
 // A continuous surface from under the jaw round to the nape.
 patch(face,skin,60,42,(u,v)=>{
   const a=tau*u,y=25+291*v,values=sample(rows,y),[,r,f,b]=values,x=r*fw*sin(a);
   return [x,y,cos(a)>0?zAt(x,y,values):(b+f)*.5+cos(a)*(f-b)*.5]
 },true);
 // Warmth around the cheeks, under-eye pigment and a shaded hairline.
 skin.customProgramCacheKey=()=>'court.flesh.'+id;
 skin.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 headP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nheadP=position;');
  s.fragmentShader='varying vec3 headP;\n'+s.fragmentShader.replace('#include <color_fragment>',[
   '#include <color_fragment>',
   'vec2 stCheek=vec2(abs(headP.x),headP.y);float forwardCheek=smoothstep(35.,67.,headP.z);',
   'float cheekLight=1.-smoothstep(.05,1.15,length((stCheek-vec2(66.,136.))/vec2(39.,24.)));',
   'float sockets=1.-smoothstep(.16,1.24,length((stCheek-vec2(47.,171.))/vec2(45.,22.)));',
   'float hairEdge=smoothstep(226.,269.,headP.y);',
   'diffuseColor.rgb*=1.-.13*hairEdge;',
   vamp?'diffuseColor.rgb*=1.-vec3(.50,.71,.58)*sockets*forwardCheek;':'diffuseColor.rgb*=1.-vec3(.23,.42,.40)*sockets*forwardCheek;',
   vamp?'diffuseColor.rgb*=1.-vec3(.09,.12,.06)*cheekLight*forwardCheek;':'diffuseColor.rgb*=1.+vec3(.095,-.165,-.115)*cheekLight*forwardCheek;'
  ].join('\n'));
 };
 // The nose uses a continuous changing cross-section, with shallow wings and a rolled tip.
 const nr=[[115.3,3,122],[119,14,135],[124,23,145],[132,20,156],[140,15,151],[156,12,141],[174,13,132],[191,15,126],[209,16,116],[217,17,112]];
 patch(face,skin,22,20,(u,v)=>{
   const [y,r,tip]=sample(nr,115.3+101.7*v),q=2*u-1,x=q*r*noseScale;
   const h=zAt(x,y),mid=mix(117,tip,elf?.81:vamp?.99:1);
   return [x,y,mix(h-2,mid,(1-q*q)**.81)+2*bump(x,5)*sin(v*PI)]
 });
 for(const s of [-1,1]){
   const w=noseScale;
   orb(skin,[s*17*w,125,128-(elf?3:0)],10*w,7,11,11,[.1,s*.21,s*.18]);
   orb(deep,[s*15.5*w,121.5,136-(elf?3:0)],6*w,2.5,3.5,9,[-.2,0,s*.13]);
 }
 // Upper and lower lip bands follow the contours of the muzzle.
 const width=centaur?42:elf?35:vamp?39:39,tone=elf||centaur?1.19:1;
 const smile=x=>93+(elf?4:vamp?6:human?3:-2)*x*x+(wolf?1.7:human?2.6:1)*x-1.5*bump(x,.22);
 const mouth=(x,u,upper)=>{
  const fall=max(0,1-x*x)**.7,gap=vamp?4.7:1;
  const edge=upper?(6+2.9*bump(abs(x)-.26,.16))*tone:-8*tone;
  const y=smile(x)+((upper?1:-1)*gap+u*edge)*fall;
  const z=zAt(x*width,y)+fall*(5*(1-u)+sin(PI*u)*(upper?4.2:5.4))+.48;
  return [x*width,y,z]
 };
 patch(face,cavity,22,4,(u,v)=>{const x=2*u-1,y=smile(x)+(v-.5)*(vamp?10.3:3)*max(0,1-x*x)**.7;return [x*width,y,zAt(x*width,y)+3.2]});
 for(const up of [true,false])patch(face,lips,22,5,(u,v)=>mouth(2*u-1,v,up),false,!up);
 wire(shadow,mark(1,[[-21,79],[0,76],[21,79]],.6),1.2);
 for(const s of [-1,1])if(vamp){
  dip(enamel,[s*22,99,zAt(22,99)+5],[s*24,80,zAt(24,80)+10],4.1,9);
 }

 // Each eye is a convex, almond-shaped patch. Iris spokes, limbal ring and two reflected lights
 // remain in position when the eyelid narrows.
 const iris=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{pigment:{value:k.iris.color.clone()},slit:{value:vamp?.47:wolf?.82:1}},
  vertexShader:'varying vec2 eyeUV;void main(){eyeUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 eyeUV;uniform vec3 pigment;uniform float slit;
    void main(){
      float x=eyeUV.x*2.-1.;float rise=pow(max(0.,1.-x*x),.78);
      vec2 p=vec2(2.06*x,(eyeUV.y*2.-1.)*rise-.036);
      float a=atan(p.y,p.x),r=length(p);
      float radial=.21*sin(a*61.+r*4.41)+.13*sin(a*92.-r*5.)+.098*cos(131.*a);
      vec3 color=mix(vec3(.05,.043,.065),pow(pigment,vec3(.455)),.82+radial-.27*p.y+.1*cos(8.*r));
      color+=vec3(.16,.10,.035)*(1.-smoothstep(.52,.78,r));color*=1.-.83*smoothstep(.77,.92,r);
      color=mix(vec3(.038,.021,.047),color,smoothstep(.43,.49,length(p/vec2(slit,1.))));
      color=mix(color,vec3(.99,.947,.878)-abs(x)*vec3(.19,.235,.25),smoothstep(.949,1.016,r));
      color*=1.-.40*smoothstep(.55,1.,eyeUV.y);
      color+=.95*(1.-smoothstep(.144,.193,length(p-vec2(-.32,.32))));
      color+=.75*(1.-smoothstep(.048,.083,length(p-vec2(.31,-.29))));
      gl_FragColor=vec4(color,1.);
    }`});
 const blink=[];
 for(const s of [-1,1]){
   const w=elf?31:28,eyeH=elf?15:vamp?11:wolf?10.5:12,tilt=elf?5:vamp?7:wolf?7.5:3.1;
   function eye(u,v,d=0){
    const fx=2*u-1,fall=max(0,1-fx*fx)**.78;
    const x=46*s+fx*w,y=169+tilt*s*fx+fall*(eyeH*v+1.65);
    return [x,y,zAt(x,y)+3+5.2*fall*(1-.5*v*v)+d]
   }
   const g=new T.Group();face.add(g);blink.push(g);g.position.y=169;
   patch(g,iris,20,6,(u,v)=>{const q=eye(u,2*v-1);q[1]-=169;return q});
   for(const upper of [1,-1]){
    const rim=Array.from({length:11},(_,i)=>eye(i/10,upper));
    const edge=rim.map(([x,y,z])=>[x,y-169,z]);
    if(upper>0&&narrow){
      const last=s>0?rim[10]:rim[0];
      edge[s>0?'push':'unshift']([last[0]+s*11,last[1]-162,last[2]-4]);
    }
    wire(upper>0?ink:deep,edge,upper>0?(narrow?3.6:2.7):1.55,15,6,.84,g);
    const fold=Array.from({length:11},(_,i)=>{
     const [x,y,z]=eye(i/10,upper),py=y+upper*(upper>0?7:6)*sin(i*PI/10);
     return [x,py,zAt(x,py)+1]
    });
    wire(upper>0?shadow:pale,fold,upper>0?1.3:1.65,13,5);
    if(!elf&&upper<0)wire(shadow,mark(s,[[30,152],[43,147],[63,147],[83,154]],.7),vamp?1.65:1.25);
   }
   wire(skin,mark(s,[[9,193],[28,195],[66,208],[97,201]],1),5.5,15,6);
   const lift=elf?5:human?4:vamp?0:centaur?-1:-4,h0=193+lift;
   const bw=elf?4.6:vamp?5.5:wolf?8.8:7.8;
   wire(brow,mark(s,[[11,h0],[30,h0+(human?2:4)],[60,h0+(human?9:14)],[77,h0+(human?10:15)],[98,h0+5]],5),t=>.1+bw*(.4+1.1*pow(max(0,sin(PI*t)),.56))*pow(1-t,.54),18,7,.72);
   if(elf||centaur)wire(gold,mark(s,[[37,157],[57,151],[76,156],[88,163]],1),1.06);
   if(elf){
    for(let i=0;i<13;i++){
      const x=s*(32+rng()*49),y=130+rng()*15;
      orb(shadow,[x,y,zAt(x,y)+.33],.73+rng()*.82,.84,.64,5)
    }
   }else if(human){
    for(let i=0;i<2;i++)wire(shadow,mark(s,[[77,165-4*i],[87,165-6*i],[98,167-6*i]],1),.8,7,4)
   }
   // Cupped ears, elongated for the elf and vampire.
   const outer=elf?202:vamp?157:145,top=elf?238:vamp?217:192,tip=elf?-54:vamp?-40:-17;
   const pts=[[103,175,19],[115,187,6],[outer-16,top-6,tip+8],[outer,top,tip],[outer-5,top-21,tip+6],[132,141,-8],[123,123,6],[111,122,17],[101,138,21]];
   const eCurve=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new V(s*x,y,z)),true);
   const ear=(u,v,d=0)=>{
    const p=eCurve.getPoint(u);
    return [mix(s*119,p.x,v),mix(155,p.y,v),mix(-7,p.z,v)+d]
   };
   patch(face,skin,24,6,(u,v)=>ear(u,v,5*sin(v*PI)),true,s<0);
   patch(face,skin,24,4,(u,v)=>ear(u,v,-20*(1-v)),true,s>0);
   patch(face,shadow,24,4,(u,v)=>ear(u,v*.74,5*sin(v*.74*PI)+.61),true,s<0);
   wire(skin,pts.concat([pts[0]]).map(([x,y,z])=>[s*x,y,z]),t=>2+2*sin(t*PI),26,5);
   wire(skin,[[s*112,129,17],[s*120,147,8],[s*125,165,2],[s*(outer-4),top-12,tip+4]],3.6,10,5);
   if(elf||vamp||centaur||wolf&&s===1){
    orb(gold,[s*123,128,13],6,7,6,8);
    const ring=Array.from({length:17},(_,i)=>[s*(123+9*sin(i*PI/8)),114+14*cos(i*PI/8),12-5*sin(i*PI/8)]);
    wire(gold,ring,()=>2.5,16,5);
    if(!wolf)orb(gem,[s*123,95,12],5,10,5,7)
   }
 }
 if(wolf){
   const line=[[39,239],[45,224],[56,204,14],[60,195,12],[64,187,4],[67,182,3]];
   wire(deep,mark(1,line),3.7,12,5);
   wire(pale,mark(1,line.map(([x,y,d=1])=>[x+2,y,d+1])),2.2,12,5);
   wire(shadow,mark(1,[[79,156],[85,141],[86,128]]),2.6)
 }
 if(centaur){
   for(const s of [-1,1]){
    for(let j=0;j<2;j++)wire(gold,mark(s,[[93,151-j*9],[75,143-j*7],[61,141-j*6],[54,130-j*8]],1.4),1.53);
    for(let i=0;i<3;i++)orb(gem,mark(s,[[55+i*9,119+i*2,1.8]])[0],2.3,2.3,2.3,5)
   }
 }

 // Sculpted hair follows flowing part lines. Tapered tips are thinner than the base,
 // ruling the side locks between the brow and the back of the skull.
 function lock(pts,w,mat=strand,n=11,flat=.78){
  wire(mat,pts,t=>.095+w*(1-t)**.56*(.72+.87*sin(PI*t))*min(1,.08+t*8),n,7,flat);
 }
 if(bearded||centaur){
  const c0=centaur?11:wolf?14:18;
  for(const s of [-1,1]){
   const line=[[104,219,22],[109,148,49],[95,105,62],[85,80,84],[52,59,109],[15,51,116]];
   if(!centaur){
    lock(line.map(([x,y,z])=>[x*s,y,z]),20,mod,18,1);
    for(let j=0;j<3;j++)lock([[s*(94+j*7),122+j*24,35],[s*110,105+j*14,46],[s*109,80+j*16,44],[s*(wolf?124:77),wolf?42:60,6]],12,j%2?strand:mod,9);
    for(let i=0;i<9;i++){
     const u=i/8,x=98-67*u,y=125-44*u;
     const endX=wolf?129-u*97:62-u*58;
     const points=[[s*x,y,zAt(x,y)-8],[s*(x+1),y-18,zAt(x,y-18)+7],[s*(x+endX)*.51,52-17*u,69+65*u],[s*endX,(wolf?32:48)-u*38,(wolf?18:98)+u*(wolf?114:35)]];
     lock(points,14,i%3===2?mod:strand,11);
     if(i%2===0)wire(glint,points.map(([x,y,z])=>[x+4*s,y,z+8]),2.25,8,4)
    }
    for(let j=0;j<3;j++){
     const r=102-j*5;
     lock([[0,111,119],[s*20,111-j*3,124],[s*36,106-j*3,121],[s*61,r-j*6,108]],6.9,j===1?mod:strand,12)
    }
   }
  }
  if(!wolf){
   for(let j=-4;j<=4;j++){
    const x=j*(centaur?5:9),u=abs(j)/4;
    lock([[x,82-7*u,109],[x*1.11,61,124-u*10],[x*.79,39,125],[x*.39,centaur?9+u*12:6+u*18,127+4*u]],c0*(1-.43*u),j%3?strand:mod,10,.69)
   }
   if(centaur)orb(gold,[0,25,128],13,5,12,12);
  }else{
   for(let j=-4;j<5;j++)lock([[j*7,82-abs(j)*3,113],[j*10,66,121],[j*7,41,125],[j*5,7+4*abs(j),127]],12,j%2?mod:strand);
  }
 }
 // The skull cap is continuous behind the individual locks.
 const cap=(a,t,d=0)=>{
   const b=cos(a),base=85+153*pow(max(0,.5+.5*b),.95)+(vamp?-23:elf?6:wolf?-26:-8)*bump(sin(a),.27)+29*bump(b,.28);
   const v=mix(Math.asin(max(-1,min(1,(base-191)/142))),PI*.499,t),r=cos(v);
   return [(119*fw+d)*sin(a)*r,191+(142+d)*sin(v),(129+d)*b*r-6]
 };
 if(!k.helmet){
 patch(face,mod,42,12,(u,v)=>cap(u*tau,v),true);
 // Sweep the forelocks from the temples across the crown and down the back of the head.
 const locks=19;
 for(let i=0;i<locks;i++){
   const value=i/(locks-1)*2-1,phi=value*1.34,u=sin(phi),x=u*114,raise=cos(phi),h=rng(),side=Math.sign(u);
   const sway=human?28:elf?-23:vamp?0:centaur?4:-6;
   const low=vamp?254-40*bump(u,.25):elf?245:centaur?251:wolf?257-41*bump(u,.31):244+8*h-16*bump(u+.4,.25);
   const lift=wolf?27:human?9:vamp?14:12;
   const wing=elf?12:centaur?4:human?8:wolf?28:18;
   const start=low-(wolf?51:45)*u*u;
   const pts=[[x*.9,start,zAt(x*.9,start)-13],[x*.97+sway*.26,start+23,raise*105+8],[x+sway*.55*raise,186+(136+lift*.81)*raise,raise*86],[x*1.05+sway*raise,190+(143+lift*.52)*raise,-11],
     [x*1.12+sway*.51*raise,179+128*raise,-91*raise-6],[x*1.12+wing*side*raise,144+110*raise,-145*raise-11],
     [x*(1.05+wing*.005)+wing*side*raise,81+110*raise+18*h,-137*raise-31]];
   if(wolf||vamp||human){
     const e=cap(phi,.006+h*.053,-3.5),f=cap(phi,.144,9);
     pts[0]=[e[0]*.971,e[1],e[2]-7];
     pts[1]=[f[0]+sway*.105*raise,f[1]+5*h,f[2]+4];
   }
   if(wolf){pts[4][1]+=16;pts[5][1]+=43;pts[6][1]+=94+36*h;pts[6][2]-=47}
   if(vamp){pts[6][1]-=18;pts[6][2]-=12}
   lock(pts,13+8*raise,i%4===0?mod:strand,25,.85);
   if(i%2===0){
    const p=pts.slice(0,6).map(([x,y,z],j)=>[x+u*10,y+(j===3?13:j===2||j===4?9:0),z+(j<3?10:-10)]);
    wire(glint,p,2.74,14,5)
   }
 }
 for(const s of [-1,1]){
  if(elf||vamp){
   for(let i=0;i<5;i++){
    const r=i/4,x=126-110*r,z=-51-r*76;
    const short=vamp&&k.armored&&!k.shared;
    lock([[s*x*.77,240,z*.65],[s*x,175,z],[s*(x+4),119,z-9],[s*(x+9),short?96:30,z-(short?26:53)],[s*x,short?56+9*r:-41-r*72,z-(short?38:79+r*29)]],23,i===3?mod:strand,16)
   }
  }
  if(vamp||centaur){
   lock([[s*70,267,72],[s*104,239,70],[s*112,171,67],[s*107,111,71],[s*118,55,94]],16);
   wire(glint,[[s*78,273,87],[s*102,238,87],[s*111,169,79],[s*113,101,84]],2.6,11,5)
  }
  if(human||wolf){
    // Fine layered locks at the nape turn towards the shoulders.
    for(let j=0;j<7;j++){
     const u=(j+.5)/7,a=(1.68+1.54*u)*s,b=cap(a,.71,-4);
     lock([b,cap(a,.43,5),cap(a-.11*s,.19,10),cap(a+.082*s,.03,12),cap(a+.19*s,-.072-.052*rng(),2)],wolf?19:13,j%2?strand:mod,11)
    }
   }
   if(wolf)for(let j=0;j<6;j++){
   const i=j/5;
   lock([[s*85,211,42-111*i],[s*119,213,-50-i*63],[s*(138-38*i),182,-102-i*48],[s*(137-29*i),103-i*132,-138-i*36]],23,j%2?mod:strand)
  }
 }
 if(wolf)for(let i=-5;i<=5;i++){
  const t=i/5,a=abs(t),d=rng();
  lock([[t*93,294-a*68,-63],[t*117,256-a*43,-93],[t*137,190-a*24,-130+30*a],[t*115,106+d*43,-154+a*69],[t*122,56+d*37,-112+32*a]],17-a*4,i%3?mod:strand,10);
 }
 if(human){
  for(let i=0;i<5;i++){
   const u=i/4;
   lock([[-79+17*u,242+u*13,67],[-23+19*u,266+37*u,130-u*23],[42+11*u,278+34*u,133-u*26],[99,265+29*u,98],[131,196+48*u,22],[117,169+37*u,-53]],19,i%3?strand:mod,23);
  }
  lock([[-49,296,81],[-71,262,105],[-77,237,105],[-59,221,106]],13,mod,11);
  lock([[-44,289,77],[-56,259,121],[-11,247,127],[29,252,122],[72,269,110]],15,strand,19);
  for(let j=0;j<5;j++){
   const i=j/4;
   lock([[-63+13*i,269,91],[-64+23*i,249+14*i,128],[-49+49*i,242+1*i,134],[23+25*i,259-12*i,130],[71+24*i,241-19*i,121-42*i]],6-j*.52,j%2?strand:mod,17)
  }
  for(const s of [-1,1])for(let j=0;j<3;j++)wire(glint,[[s*(85+7*j),236,89-j*13],[s*(108+j*4),210,74-j*8],[s*(108+j*2),155,55-j*5]],3,10,5);
 }
 if(elf){
  for(let j=0;j<3;j++)lock([[68,253,60],[15,267+j*17,133-j*6],[-69,264+j*15,126-j*4],[-107,211+j*19,91],[-120,148+j*11,66]],18,j%2?mod:strand,22);
  for(const s of [-1,1]){
    // Paired over-under locks form two tapered braids.
    wire(mod,[[s*99,232,60],[s*117,167,78],[s*112,135,93],[s*105,68,104],[s*111,28,121]],()=>9,13,6);
    for(let j=0;j<10;j++){
     const y=216-j*19,r=(j%2?1:-1)*s,x=s*(110+9*sin(j*.42)),z=65+6*j;
     lock([[x-r*11,y+14,z-8],[x-r*10,y+8,z+3],[x+r*9,y-3,z+3],[x+r*10,y-17,z-2]],13,j%3?strand:mod,6,.81)
    }
    orb(gold,[111*s,30,119],13,9,14);
    lock([[111*s,30,119],[112*s,9,125],[125*s,-24,137]],15);
    wire(gold,[[0,218,123],[s*32,225,129],[s*65,235,123],[s*96,233,110],[s*123,215,72]],t=>3.57,13,6);
    for(let j=0;j<5;j++){
     const x=45+j*13,y=229-3*j,z=130-j*8;
     wire(j%2?gold:leaf,[[s*x,y,z],[s*(x+15),y+12,z-1],[s*(x+28+j*4),y+22+j*4,z-17]],6.4,6,5,.45)
    }
   }
   orb(gold,[0,218,124],11,15,5,9);orb(gem,[0,219,129],7,11,4,8);
 }
 if(centaur){
  // A swept white crest and a bronze circlet with a suspended turquoise north star.
  for(let i=-5;i<=5;i++){
    const x=i*9,s=abs(i);
    lock([[x,293,-9],[x*1.2,339,16-4*s],[x*1.6,394-s*8,-59],[x*1.96,355-s*13,-143],[x*2.55,218-s*27,-181-s*8]],21,i%2?strand:mod,14)
  }
  for(const s of [-1,1]){
   const band=[[0,219,127],[43,223,132],[82,233,118],[119,237,85],[143,238,21],[125,230,-70],[66,224,-139],[0,217,-161]];
   for(let i=0;i<3;i++)wire(i===1?gem:gold,band.map(([x,y,z])=>[x*s,y+i*8,z]),t=>4,19,6);
   orb(gold,[s*138,245,32],9,13,12);orb(gem,[s*144,245,34],7,9,7);
   for(let i=0;i<6;i++){
    const x=s*(31+13*i),y=230+i*3;
    dip(leaf,[x,y,133-i*4],[x*1.22,y+23+21*bump(i-3,1.4),131-i*4],5.5);
   }
  }
  Celestial.star(face,gold,[0,233,129],29,.54,6,8);
  orb(gem,[0,233,137],10,16,6,9);orb(leaf,[0,199,126],3,5,3,8)
 }
 if(vamp){
  for(const s of [-1,1]){
   wire(gold,[[s*99,208,79],[s*119,191,65],[s*130,152,42],[s*122,128,16]],2.3,12,5);
   for(let i=0;i<3;i++)orb(gem,[s*(111+4*i),197-11*i,78-6*i],3.5,6,4,7)
  }
 }
 }else if(elf||vamp||centaur||wolf){
   // The helmet tucks away the forelocks, leaving the longer nape free.
   for(let i=-5;i<=5;i++){
    const x=i*17,y=(elf||vamp?-66:12)+abs(i)*7+(i%2)*12;
    lock([[x*.87,156,-78],[x,119,-93],[x*1.13,70,-121],[x*1.27,y+34,-142],[x*1.22,y,-172+abs(i)*4]],16,i%3?strand:mod,12)
   }
 }
 const sway=StudioHair.build(face,id,[strand,mod,glint,brow],k.helmet?null:cap);
 merge(face);for(const g of blink)merge(g);
 return (phase,clip)=>{
  sway(phase,clip);
  const h=1-.972*exp(-(((phase-.579)/.016)**2));
  for(const eye of blink)eye.scale.y=h
 }
};

