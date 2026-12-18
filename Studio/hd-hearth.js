/* Hearth and mountain folk. All measurements below are millimetres in the
   local head frame. The native rig handles size and orientation. */
window.hdHearth=function(c,k){
 'use strict';
 const T=THREE,{PI,sin,cos,pow,abs,sqrt,exp,min,max}=Math,TAU=2*PI;
 const {paint,patch,merge,curve,ball}=Celestial;
 const D=k.id==='dwarf',H=k.id==='halfling',G=k.id==='giant',rand=GX.rng(H?487:D?201:922);
 const root=new T.Group();root.name='Hearth portrait';root.scale.setScalar(.001);c.segs.head.add(root);
 const blink=[];
 const pal=D?[0x642919,0xa8421c,0xcd6123,0xe38a40]:H?[0x793e1c,0xad5d24,0xce843a,0xf8b961]:[0x534945,0x988f87,0xc9c0ad,0xeae3d4];
 const [deep,hair,mid,sun]=pal.map(hex=>paint(hex,.76,.025));
 const black=paint(G?0x230f14:0x381819,.65),ink=paint(0x241b23,.51,.15);
 const flesh=k.skin.clone(),fold=paint(G?0x512421:H?0xa85842:0x994833,.78);
 const warm=paint(G?0x742f2a:H?0xe38a66:0xd8815a,.78),lip=paint(G?0x8b4037:H?0xb65446:0xa54b34,.7);
 const gilt=k.gold,brass=paint(0xf1bc5f,.29,.73),mint=paint(0x217762,.42,.3),steel=paint(0x93b8cd,.29,.63);
 const glacier=paint(0x146d99,.64,.07,0x0f588a,.39),ice=paint(0x80e9ff,.36,.18,0x219adc,.7);
 const jewel=paint(0xb92c12,.22,.31,0xe03b07,.42), bone=paint(0xffedc9,.48);
 // Soft under-eye shading and naturally warmer cheeks.
 function tone(mat){
  mat.customProgramCacheKey=()=>'hearthSkin1';
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 posHT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nposHT=position;');
   s.fragmentShader='varying vec3 posHT;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 fpos=vec2(abs(posHT.x),posHT.y);
    vec2 cheekHT=(fpos-vec2(63.,131.))/vec2(26.,24.);
    vec2 shadowHT=(fpos-vec2(48.,167.))/vec2(36.,19.);
    float cheekTone=exp(-dot(cheekHT,cheekHT));
    float shadowTone=exp(-dot(shadowHT,shadowHT));
    float noseHT=smoothstep(122.,155.,posHT.z);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.095,.68,.69),.85*cheekTone+.67*noseHT);
    diffuseColor.rgb*=1.-.48*shadowTone;
   `);
  }
 }
 tone(flesh);
 const taper=(r,f=.65)=>t=>.04+r*pow(max(0,sin(PI*t)),f);
 const tip=r=>t=>.08+r*(1-t)**.67*(.86+.81*sin(t*PI))*min(1,.035+t*5.5);
 const orb=(m,p,size,n=9,rot=[0,0,0])=>ball(root,m,p,size,n,rot);
 const stroke=(m,a,r,n=9,b=5)=>curve(root,m,a,r,n,b);
 const arr=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
 function lock(m,pts,r,bright=true,n=9){
  stroke(m,pts,tip(r),n,7);
  if(bright)stroke(m===mid?sun:mid,pts.map(([x,y,z],i)=>[x+r*.13,y,z+tip(r)(i/(pts.length-1))*.94]),taper(r*.099),n,4);
 }
 function band(x,y,z,r,h,m=gilt){
  const rim=(a,b,mat)=>patch(root,mat,12,3,(u,v)=>{
    const d=r+(mat===m?0:1.4)-1.4*abs(2*v-1)**4;
    return [x+sin(u*TAU)*d,y+a+(b-a)*v,z+cos(u*TAU)*d]
  },true);
  rim(-h,h,m);rim(-h-1,-h+2,m===steel?ice:brass);rim(h-2,h+1,m===steel?ice:brass)
 }
 function hoop(x,y,z,r,metal,wire=2.5,swivel=.1){
  const g=new T.TorusGeometry(r,wire,5,18);g.rotateY(swivel);g.translate(x,y,z);Celestial.mesh(g,metal,root);
 }
 function gem(x,y,z,w,h,d,m){
  const g=new T.OctahedronGeometry(1);g.scale(w,h,d);g.translate(x,y,z);Celestial.mesh(g,m,root)
 }
 const gauss=(x,y,rx,ry)=>exp(-x*x/(rx*rx)-y*y/(ry*ry));
 const width=D?1.12:G?1.09:.99;
 // Cubic cross sections from the chin to the occiput. A broad jaw for the
 // titan, fuller high cheeks for the halfling, and a blockier brow for the smith.
 const skull=[[20,8,56,28],[32,H?34:46,89,9],[45,H?54:74,116,-34],
  [70,H?74:94,115,-68],[94,H?87:101,118,-86],[121,H?99:105,114,-100],
  [144,107,110,-112],[170,109,106,-118],[194,110,113,-123],[219,112,112,-123],
  [243,108,103,-114],[269,97,83,-98],[291,74,56,-80],[307,47,30,-58],[315,1,-12,-14]];
 function section(y){
  let i=0;while(i<skull.length-2&&skull[i+1][0]<y)i++;
  const A=skull[max(0,i-1)],B=skull[i],C=skull[i+1],E=skull[min(i+2,skull.length-1)],h=C[0]-B[0],q=min(1,max(0,(y-B[0])/h));
  const at=j=>{let a=(C[j]-A[j])*h/(C[0]-A[0]),b=(E[j]-B[j])*h/(E[0]-B[0]),d=C[j]-B[j];return B[j]+q*(a+q*(3*d-2*a-b+q*(a+b-2*d)))};
  return [width*at(1),at(2),at(3)]
 }
 const ex=D?49:G?51:46,ey=H?169:G?173:165;
 function depth(x,y){
  const [w,f,b]=section(y),u=abs(x),s=min(1,u/w);
  const z=(f+b)*.5+(f-b)*.5*pow(max(0,1-s**2.48),.47);
  return z+(1-s**7)*(
    (H?14:11)*gauss(u-61,y-134,36,23)-10*gauss(u-ex,y-ey,34,18)
    +(H?6:12)*gauss(u-51,y-194,48,12)+7*gauss(x,y-56,31,18)
    +4*gauss(x,y-94,37,14)+8*gauss(x,y-177,16,36));
 }
 const surface=(x,y,d=0)=>[x,y,depth(x,y)+d];
 const onface=(s,m,a,w,d=1,n=10,side=5)=>stroke(m,a.map(([x,y])=>surface(s*x,y,d)),taper(w),n,side);
 patch(root,flesh,56,37,(u,t)=>{
  const y=20+295*t,a=u*TAU,[w,f,b]=section(y),x=w*sin(a);
  return [x,y,cos(a)>=0?depth(x,y):(f+b)*.5+(f-b)*.5*cos(a)]
 },true);
 const iris=new T.ShaderMaterial({
  uniforms:{pigment:{value:k.iris.color.clone().convertLinearToSRGB()},aspect:{value:H?1.98:2.28}},
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec2 st;uniform vec3 pigment;uniform float aspect;
   void main(){
    float x=st.x*2.-1.,f=pow(max(0.,1.-x*x),.67);
    vec2 p=vec2(x*aspect+.093,(st.y*2.-1.)*f+.03);
    float r=length(p),a=atan(p.y,p.x);
    vec3 white=vec3(.99,.915,.83)-.31*x*x-.15*smoothstep(.35,1.,p.y);
    float bands=sin(a*37.+r*5.)*.064+sin(a*78.-r*4.)*.115;
    vec3 color=pigment*(.742+bands-.29*p.y)+vec3(.175,.119,.061)*(1.-r);
    color=mix(vec3(.072,.052,.051),color,smoothstep(.43,.49,r));
    color=mix(color,vec3(.079,.07,.064),smoothstep(.73,.9,r));
    color=mix(color,white,smoothstep(.934,.99,r));
    color+=vec3(.16,.15,.16)*smoothstep(.075,.6,p.y)*(1.-smoothstep(.54,.96,r));
    color=mix(color,vec3(1.,1.,.968),1.-smoothstep(.139,.199,length(p-vec2(.225,.305))));
    color+=vec3(.67,.54,.48)*(1.-smoothstep(.045,.093,length(p-vec2(-.32,-.28))));
    gl_FragColor=vec4(color,1.);
   }`
 });
 for(const s of [-1,1]){
  // The eye surfaces share their shape with the outer and inner lid curves.
  const eye=new T.Group();eye.position.set(0,ey,0);root.add(eye);blink.push(eye);
  const R=H?24.6:D?22:23;
  const point=(u,v,bump=0)=>{
   const l=2*u-1,f=pow(max(0,1-l*l),.67),x=s*(ex+l*R),rise=H?1.9:D?4.8:3;
   const y=l*rise+f*v*(H?11.6:D?9.7:10.4);
   return [x,y,depth(x,y+ey)+1.86+5*f*(1-v*v)+bump]
  };
  patch(eye,iris,20,7,(u,v)=>point(u,v*2-1),false,s<0);
  for(const e of [1,-1]){
   const lid=arr(12,t=>point(t,e,.5));
   curve(eye,black,lid,taper(e===1?2.7:1.55),12,5);
   curve(eye,e===1?flesh:warm,lid.map(([x,y,z],i)=>[x,y+e*3.15*sin(i/12*PI),z-1.4]),taper(3.6),11,6)
  }
  merge(eye);
  onface(s,fold,[[26,ey-11],[45,ey-16],[62,ey-13],[78,ey-6]],1.3,.9);
  if(!H)onface(s,fold,[[61,ey-16],[81,ey-12],[89,ey-5]],1,1);
  const lifted=H&&s===1?7:G?-3:0;
  const brow=[[12,ey+(H?17:7)],[28,ey+(H?26:14)+lifted],[55,ey+29+lifted],[76,ey+28+lifted],[96,ey+(H?15:24)+lifted]];
  onface(s,G?deep:hair,brow,H?7.2:D?12.6:12.3,5,14,8);
  onface(s,G?hair:mid,brow.map(([x,y])=>[x,y+4]),H?2.5:D?5:4,H?10:14,15,6);
  if(!H){
   onface(s,fold,[[5,ey+11],[8,ey+28],[16,ey+40]],1.25,.4,8);
   onface(s,fold,[[23,ey+37],[35,ey+41],[57,ey+41]],.93,.7,9);
   onface(s,G?deep:hair,[[57,ey+27],[77,ey+34],[88,ey+45]],4,8,8)
  }
 }
 // Bridge and fleshy tip share the skin and tuck into the cheeks at the sides.
 const profile=H?[[112,8,118],[119,16,133],[126,18,142],[136,17,138],[158,13,127],[178,12,120],[203,8,115]]:
  [[108,10,119],[114,20,D?151:145],[124,D?26:32,D?165:154],[135,D?25:30,D?163:151],[151,21,D?147:137],[178,16,124],[199,14,119],[214,7,110]];
 patch(root,flesh,20,(profile.length-1)*3,(u,v)=>{
   const t=v*(profile.length-1),i=min(profile.length-2,Math.floor(t)),q=t-i;
   const [y,w,z]=profile[i].map((n,j)=>n+(profile[i+1][j]-n)*q);
   const x=w*(2*u-1),d=depth(x,y)-1;
   return [x,y,d+pow(max(0,sin(u*PI)),.64)*(z-d)]
 });
 for(const s of [-1,1]){
  orb(flesh,[s*(H?14:G?25:21),H?123:119,H?121:125],[H?9:G?17:14,H?8:12,H?10:14],11,[0,0,.28*s]);
  orb(black,[s*(H?12:G?22:18),H?118:112,H?127:138],[H?5:G?8:7,H?2:2.8,3],8,[-.35,0,.24*s]);
  const px=104*width,ear=(u,v)=>{
   const a=u*TAU,w=sin(a),d=cos(a),q=H?pow(max(0,w*d*2),5)*24:0;
   return [s*(px+10+(w*(H?22:18)+q)*v),149+(36*d+q*.80+9*w)*v,1+8*v+10*sin(PI*v)-w*8*v]
  };
  patch(root,fold,24,6,ear,true,s<0);
  patch(root,flesh,24,4,(u,t)=>{let a=ear(u,t);a[2]-=13*(1-t);return a},true,s>0);
  stroke(flesh,arr(24,i=>ear(i,1)),H?4:5,26,6);
  stroke(warm,arr(9,q=>ear(.04+.57*q,.58)),taper(4),12,5);
  orb(flesh,[s*(px+9),120,6],[14,14,11],10);
  if(!H||s===-1){
   hoop(s*(px+12),107,11,H?10:G?14:13,G?steel:gilt,G?3:2.7,s*.63);
   orb(G?ice:brass,[s*(px+11),118,15],[4.3,4.3,4.3],7)
  }
 }
 // Carved lip shape with a shallow open grin for the halfling.
 const mouth=(u,v,off=0)=>{
   const t=u*2-1,x=t*(H?46:38),f=max(0,1-t*t);
   const y=H?88+12*t*t+4*t:87-3*t*t;
   return surface(x,y+f*v*(H?6.5:1.9),off+1.6+f*1.86)
 };
 patch(root,black,22,5,(u,v)=>mouth(u,v*2-1));
 if(H)patch(root,bone,19,3,(u,v)=>mouth(.07+.86*u,v*.74+.08,.7));
 for(const e of [-1,1]){
  const line=arr(12,t=>mouth(t,e,0));
  stroke(e===1?fold:lip,line.map(([x,y,z],i)=>[x,y+e*2.7*sin(PI*i/12),z]),taper(e===1?3.6:4.5),14,6)
 }
 if(H){
  for(const s of [-1,1]){
   onface(s,fold,[[43,100],[48,103],[52,107]],1.55,1.17,6);
   for(let j=0;j<14;j++){
    const y=121+rand()*18,x=(j<4?26:46)+38*rand(),r=.65+1.4*rand();
    patch(root,fold,8,1,(u,t)=>surface(s*x+r*t*sin(TAU*u),y+r*t*cos(TAU*u),.58),true)
   }
  }
 }

 // Hairline as a swept cap. Vary the topography before adding separate locks.
 const cap=(a,v,d=0)=>{
   const w=cos(a),f=pow(max(0,w),.68),s=sin(a);
   const cut=165+max(0,-w)*(-82)+(H?81:G?95:72)*f+sin(6*a)*3+sin(2*a)*5;
   const q=1-(1-v)**1.78;
   const y=cut+(315-cut)*q;
   const [r,z,b]=section(y),x=s*r,off=H?6:D?4:7;
   const d0=(off+d+sin(a*11+v*5)*1.27)*min(1,(1-v)*6);
   const zz=w>=0?depth(x,y):(b+z)/2+(z-b)*.5*w;
   return [x+s*d0,y+(H?6:G?14:6)*q,zz+w*d0];
 };
 if(!k.helmet)patch(root,H?hair:G?hair:deep,48,12,(u,t)=>cap(u*TAU,t),true);
 if(H){
  if(!k.helmet){
  // Tousled spirals and soft fringe with a lark's feather tucked behind one ear.
  for(let ring=0;ring<3;ring++){
   const n=[20,14,8][ring];
   for(let i=0;i<n;i++){
    const a=TAU*(i+.43*ring)/n,w=cos(a),v=[.046,.347,.68][ring]+.076*(rand()-.5);
    const [x,y,z]=cap(a,v,2),r=(w<.1?28:23)+rand()*9,col=i%3===0?hair:mid;
    orb(col,[x,y,z],[r*.91,r*(.76+.22*rand()),r*.89],9);
    const angle=rand()*TAU,bend=sin(a*7.1+ring*5)*.23,round=arr(20,t=>{
      const twist=t*TAU*(1.15+bend)+angle,d=r*(.97-.77*t),u=(cos(twist)+sin(2*twist)*bend)*d,h=sin(twist)*d*(.99+bend);
      const bump=r*sqrt(max(0,1-(d/r)**2))*(.98+.095*sin(twist*1.7));
      return [x+w*u+sin(a)*bump,y+h+8*sin(t*5+a),z-sin(a)*u+w*bump]
    });
    stroke((i+ring)%5===0?sun:i%3===0?mid:hair,round,tip(10.7+6*bend),18,6)
   }
  }
  orb(mid,[0,313,-15],[44,32,46],12);
  for(let i=0;i<6;i++){
   const a=(i-2.5)*.36+.034,r=i%2?14:11,twist=sin(i*2);
   const pts=arr(8,t=>{
    const [x,y,z]=cap(a+(.22+.12*twist)*cos(PI*t*1.5)-.17*t,.43*(1-t),18+15*sin(PI*t));
    return [x,y-(18+7*twist)*t**3,z+4*t]
   });
   lock(i%3===1?sun:mid,pts,r,true,10)
  }
  for(let j=0;j<16;j++){
   const a=1.12+4*(j%8)/7+sin(j*4)*.074;
   const [x,y,z]=cap(a,(j<8?.196:.482)+.026*sin(j*8),11);
   orb(j%2?mid:hair,[x,y,z],[24,25,23],8);
   stroke(j%2?hair:mid,arr(14,t=>{
    const w=(1-.92*t)*24,c=TAU*t*(.97+.26*cos(j))+a;
    const depth=23+7*sin(c*.75);
    return [x+depth*sin(a)+cos(a)*w*sin(c),y+w*cos(c)+11*sin(t*6+j),z+depth*cos(a)-sin(a)*w*sin(c)]
   }),tip(11.3),18,5);
  }
  for(const s of [-1,1]){
   lock(hair,[[s*115,211,31],[s*116,186,47],[s*109,151,52],[s*103,132,46]],12);
   lock(mid,[[s*108,244,49],[s*107,218,67],[s*93,211,87],[s*83,219,93]],12)
  }
  const vane=(u,v)=>{
   const w=(u-.5)*2,d=pow(max(0,sin(PI*v)),.62);
   return [113+68*v+16*w*d,171+96*v+37*v*v-8*d*abs(w),6-64*v+11*sin(PI*v)-5*abs(w)]
  };
  const feather=mint.clone();feather.side=T.DoubleSide;
  patch(root,feather,8,16,vane);
  stroke(brass,arr(12,v=>vane(.5,v)),t=>2.5*(1-t)+.5,12,5);
  for(let i=1;i<8;i++)for(const s of [0,1])stroke(s?gilt:mint,[vane(.5,i*.10),vane((.5+s)*.5,i*.10+.066),vane(s,i*.10+.125)],taper(1.4),4,4);
  hoop(124,194,7,9,brass);
  }else for(let i=-5;i<=5;i++){
    const a=i*.31+PI;
    const x=105*sin(a),z=-6+107*cos(a);
    orb(hair,[x,112+10*cos(5*i),z],[21,26,22],10);
    lock(mid,[[x*.78,140,z*.8],[x*1.06,112,z],[x*1.08,100,z*1.18],[x*.95,90,z*1.12]],14)
  }
 }else{
  // Carved ridges from the hairline, swept back into the nape.
  if(!k.helmet)for(let i=0;i<23;i++){
   const a=i*TAU/23;
   const strand=arr(11,t=>cap(a+(G?.87:.62)*t+.052*sin(t*PI*2+a)+.08*rand()*t,.016+.98*t,2));
   stroke(i%3?hair:mid,strand,taper(G?9:11,.51),12,6)
  }
  // Single mass beneath the jaw, then directional clumps sweeping off the cheeks.
  const beard=(a,t,d=0)=>{
   const r=sin(a),z=cos(a),s=abs(r),b=t*t*(3-2*t),front=pow(max(0,z),2);
   const top=102+39*s*s-25*front,low=(D?-99:-34)+(D?63:35)*s**2;
   const w=(D?78:97)+(D?38:22)*b;
   return [r*(w+d),low+(top-low)*t,(D?131:111)-69*t+(D?23:28)*front+z*(25+28*b+d)+s*s*(-25-24*t)]
  };
  patch(root,deep,36,9,(u,t)=>beard(TAU*u,t),true);
  for(const s of [-1,1]){
   lock(hair,[[s*102,217,20],[s*111,154,50],[s*103,104,72],[s*90,64,102]],21);
   lock(hair,[[s*98,183,33],[s*103,145,45],[s*114,77,70],[s*83,29,108]],17);
   lock(mid,[[s*88,118,60],[s*109,81,74],[s*98,45,105],[s*85,17,121]],11);
   for(let i=0;i<8;i++){
    const f=i/7,x=9+f*91,y=D?-106+92*f*f:-26+25*f*f;
    const top=[s*x,91+58*f**2,113-63*f*f];
    const edge=[s*(x+8),52+28*f*f,144-70*f*f];
    const aft=[s*x,(D?-22:18)+18*f*f,164-63*f*f];
    const end=[s*x*(D?.56:.8),y-8*rand(),(D?188:161)-60*f*f];
    lock(i%3===0?mid:hair,[top,edge,aft,end],15+rand()*5,true,10)
   }
   for(let i=0;i<3;i++){
    const q=i*5;
    lock(i===0?mid:hair,[[s*1,108-q,119],[s*21,105-q,137],[s*55,92-q,138],[s*91,75-q,120],[s*(D?126:107),D?97:55,107]],10.5,true,11)
   }
  }
  if(D){
   // Each beard plait has three interlaced strands and a flared gilded cuff.
   for(const side of [-1,0,1]){
    const q=abs(side),len=q?133:187,rad=q?9.5:13,top=q?68:61;
    const path=(t,i)=>{
      const a=i*TAU/3+t*TAU*(q?1.65:1.91);
      return [side*(78-11*t)+rad*1.14*sin(a),top-len*t, (q?133:156)+38*t+rad*.59*sin(2*a)]
    };
    for(let i=0;i<3;i++){
     stroke([hair,mid,hair][i],arr(22,t=>path(t,i)),rad*.99,22,6);
     stroke(i===1?deep:sun,arr(22,t=>{let p=path(t,i);p[2]+=rad*.95;return p}),taper(1.05),22,4);
    }
    const x=side*67,y=top-len+4,z=q?170:195,r=q?19:26;
    band(x,y,z,r,10,gilt);gem(x,y,z+r,7,9,5,ink);gem(x,y,z+r+2,4,6,4,jewel);
    for(let j=-1;j<=1;j++)lock(j===0?mid:hair,[[x+j*6,y-4,z],[x+j*9,y-21,z+1],[x+17*j,y-35+6*abs(j),z+4]],8,false,5)
   }
   if(!k.helmet){
   // Iron forge diadem, stepped gold inlay and a red-hot lozenge.
   const circ=(a,t,d=0)=>{
    const top=214+16*cos(a)*cos(a)+6*abs(sin(4*a));
    return [sin(a)*(137+d),top+29*t,-6+cos(a)*(128+d)]
   };
   patch(root,ink,42,4,(u,t)=>circ(TAU*u,t),true);
   for(const y of [0,1])stroke(brass,arr(48,t=>circ(TAU*t,y,1)),3,48,5);
   for(let j=0;j<16;j++){
    const x=j*TAU/16;
    orb(brass,circ(x,.5,2),[4,4,4],5);
    stroke(gilt,[circ(x,.18,1),circ(x+.17,.81,3),circ(x+.36,.18,1)],1.6,5,4);
   }
   gem(0,243,124,29,30,11,brass);gem(0,243,132,22,22,9,ink);gem(0,243,139,13,16,9,jewel)
   }
  }else{
   // The titan wears a high wrapped knot and blue glacial tattoos.
   if(!k.helmet){
   orb(hair,[0,344,-11],[41,37,43],14);
   band(0,343,-9,46,12,steel);
   for(let i=0;i<13;i++){
    const a=i*TAU/13,x=sin(a),z=cos(a);
    lock(i%3===1?mid:hair,[[36*x,347,-11+34*z],[53*x,377,-18+40*z],[40*x,397,-47+28*z],[14*x,346,-112+18*z]],14,true,10)
   }
   for(let i=0;i<6;i++){
    const a=TAU*(i+.5)/6;
    lock(mid,[[51*sin(a),379,-18+46*cos(a)],[32*sin(a),389,-81+45*cos(a)],[47*sin(a),317,-125+20*cos(a)],[25*sin(a),277,-160+22*cos(a)]],12,false,9);
   }
   }
   for(const s of [-1,1]){
    onface(s,glacier,[[102,191],[88,161],[62,148],[50,131],[77,139],[57,117],[73,102]],4.2,2,24);
    onface(s,ice,[[94,174],[80,157],[64,148],[56,137]],1.45,4.5,12);
    onface(s,glacier,[[101,169],[93,142],[80,127],[80,105]],3.3,1.4,12);
    for(let j=0;j<3;j++)orb(ice,surface(s*(75+5*j),117+7*j,2),[2,2,1],6);
    onface(s,glacier,[[28,231],[17,225],[8,223],[0,205]],3.6,2);
    onface(s,ice,[[15,236],[6,233],[0,221]],1.7,2)
   }
   gem(0,231,111,5,8,3,ice);
   band(0,-9,155,27,7,steel);
   for(let j=-1;j<=1;j++)lock(j===0?mid:hair,[[j*12,69,137],[j*14,41,153],[j*9,-12,155],[j*13,-53+12*abs(j),167]],15,true,9)
  }
 }
 const sway=StudioHair.build(root,k.id,[hair,mid,sun,deep]);
 merge(root);
 return (phase,clip)=>{
   sway(phase,clip);
   const t=(phase+.03)%1,closed=exp(-(((t-.701)/.012)**2));
   for(const eye of blink)eye.scale.y=1-.994*closed
 };
};

