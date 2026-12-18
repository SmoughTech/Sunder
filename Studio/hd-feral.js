/* Character Studio | Salt tusks, brass goggles, and the deep reef.
   Carved cross-sections define both the face and the attachment surfaces.
   Everything in the portrait is drawn in local millimetres. */
window.hdFeral=function(c,k){
 'use strict';
 const T=THREE,V=T.Vector3,{sin,cos,abs,max,min,sqrt,PI,exp,pow}=Math,tau=PI*2;
 const {patch,paint,ball,curve,loops,merge,gleam,mesh}=Celestial;
 const o=k.id==='orc',g=k.id==='goblin',t=k.id==='troglodyte',rand=GX.rng(g?414:o?842:332);
 const head=new T.Group();head.scale.setScalar(.001);c.segs.head.add(head);
 const child=(parent,x=0,y=0,z=0)=>{const p=new T.Group();p.position.set(x,y,z);parent.add(p);return p};
 const p=child(head), skin=k.skin;
 const tint=l=>{const m=paint(0xffffff,.77);m.color.copy(skin.color).multiplyScalar(l);return m};
 const sun=tint(1.25),grey=tint(.65),shade=tint(.32),black=paint(0x20171c,.84),lip=paint(t?0x595057:g?0x655037:0x564139,.74);
 const warm=paint(0xaa6750,.79),ivory=paint(0xe7d1a5,.56),dentin=paint(0xc29259,.66),brass=paint(0xdf9636,.29,.74),shine=paint(0xffde84,.26,.79);
 const copper=paint(0x945129,.43,.67),ink=paint(0x171722,.7),hair=paint(g?0x48241b:0x242131,.77),lock=paint(g?0x72351f:0x40394a,.74);
 const red=paint(0xa93223,.72),turq=paint(0x38dcd4,.28,.28,0x03b9c8,.57);
 const sides=[-1,1],sat=x=>min(1,max(0,x)),bump=(x,w)=>exp(-((x/w)**2));
 const spike=(r,h=1)=>v=>.08+r*pow(1-v,h);
 const bow=(r)=>v=>.04+r*pow(max(0,sin(v*PI)),.58);
 function track(rows,s){
  let i=0;while(i<rows.length-2&&s>rows[i+1][0])i++;
  const A=rows[max(0,i-1)],B=rows[i],C=rows[i+1],D=rows[min(i+2,rows.length-1)];
  const l=C[0]-B[0],u=sat((s-B[0])/l);
  return B.map((x,j)=>{
   const dx=C[j]-x,a=l*(C[j]-A[j])/(C[0]-A[0]),b=l*(D[j]-x)/(D[0]-B[0]);
   return x+u*(a+u*(3*dx-2*a-b+u*(a+b-2*dx)))
  });
 }
 const profile=o?[
  [9,3,70,61],[15,58,120,4],[39,90,151,-33],[72,111,155,-81],[102,116,143,-103],[126,119,131,-113],[151,124,115,-122],[179,121,105,-129],[204,120,115,-133],[239,114,98,-132],[267,103,78,-122],[290,77,49,-100],[305,39,9,-70],[309,1,-29,-30]
 ]:g?[
  [18,1,89,88],[25,32,111,27],[47,59,119,-10],[78,83,118,-47],[110,101,111,-85],[141,121,100,-112],[167,121,98,-121],[186,119,106,-125],[212,118,104,-128],[247,114,94,-119],[275,96,78,-105],[305,53,42,-62],[313,1,-10,-11]
 ]:[
  [9,2,92,86],[14,57,139,28],[38,110,161,-28],[75,135,167,-78],[109,143,149,-113],[132,144,122,-133],[164,141,106,-149],[196,134,113,-153],[225,132,112,-146],[259,119,86,-128],[289,89,43,-109],[305,48,2,-86],[311,1,-37,-41]
 ];
 const low=profile[0][0],high=profile.at(-1)[0];
 const mouthLine=x=>g?82+.0045*x*x+.061*x:o?92-11*pow(abs(x)/81,1.12):103-13*(x/94)**2;
 function relief(x,y){
  const a=abs(x),side=x<0?-1:1,r=(v,dx,w,dy,h)=>v*bump(a-dx,w)*bump(y-dy,h);
  const brows=g?207-.0036*(a-65)**2+side*6:188+a*.235;
  return r(o?17:g?10:22,53,46,brows,12)
   +r(g?6:16,0,21,191,36)
   -r(g?18:o?12:15,t?56:51,32,g?171:167,19)
   +r(g?19:15,t?90:84,24,139+.24*(a-80),15)
   -r(8,89,24,113,19)
   +r(g?11:15,0,41,159,19)
   -r(6,45+.63*(120-y),6.3,113,24)
   +r(g?7:12,22,27,mouthLine(x)+11,11)
   +r(10,0,55,mouthLine(x)-10,8)
   -r(8,0,60,mouthLine(x)-23,8)
   -r(o?7:3,0,9,39,11)
   +(t?2.6*sin(a*.14+cos(y*.085))*sin(y*.161):0)
 }
 function front(x,y,row=track(profile,y)){
  const [,w,z,back]=row,fx=abs(x)/max(.01,w),d=(z-back)*.5;
  return z-d+d*sqrt(max(0,1-pow(min(1,fx),o?2.93:g?2.42:2.66)))+relief(x,y)*sat((1-fx)*6);
 }
 const F=(x,y,d=0)=>[x,y,front(x,y)+d];
 function trace(m,xy,r,d=.7,n=12,s=5){
   const f=new T.CatmullRomCurve3(xy.map(([x,y])=>new V(x,y,0)));
   curve(p,m,f.getPoints(n).map(({x,y})=>F(x,y,d)),r,n,s)
 }
 // A single continuous face, with baked goblin freckles, under-eye tint and cheek warmth.
 const base=paint(0xffffff,.78);base.vertexColors=true;
 const colors=[];
 const sculpt=patch(head,base,76,49,(u,v)=>{
   const q=tau*u,y=low+(high-low)*v,row=track(profile,y),[,w,z,b]=row,x=w*sin(q);
   const a=abs(x),on=sat(cos(q)*2),cheek=bump(a-72,42)*bump(y-132,24)*on;
   const depth=cos(q)>0?front(x,y,row):.5*(z+b+(z-b)*cos(q));
   const pigment=skin.color.clone().multiplyScalar(1+.09*(rand()-.5)-.31*bump(a-48,31)*bump(y-168,22)*on+.09*bump(y-227,49));
   pigment.lerp(warm.color,cheek*(t?.04:g?.31:.2));
   colors.push(pigment.r,pigment.g,pigment.b);
   return [x,y,depth]
 },true);
 sculpt.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const eyes=[];
 function eye(s){
  const x0=s*(t?57:g?52:51),y0=g?171+s*2:169,rx=t?32:g?32:28,ry=t?23:g?20:10;
  const lid=(x,v)=> (v>0?ry:ry*.93)*v*pow(max(0,1-x*x),g?.63:t?.61:.70);
  const eye=child(head,0,y0,0);eyes.push(eye);
  function irisPoint(u,v,scale=1,d=0){
   const b=u*2-1,X=x0+s*b*rx*scale,Y=y0+lid(b,v)*scale+(g?s*1.84:t?1:7)*b;
   return [X,Y-y0,front(X,Y)+4+d+(d< -1.5?0:9.5)*(1-b*b)*(1-v*v)]
  }
  const mat=new T.ShaderMaterial({
   uniforms:{kind:{value:g?1:t?2:0},signX:{value:s}},
   vertexShader:'varying vec2 a;void main(){a=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 a;
    uniform float kind,signX;
    void main(){
      vec2 p=vec2(a.x*(kind<.5?1.8:1.45)+.15,a.y*pow(max(0.,1.-a.x*a.x),.64)+.05);
      float r=length(p),an=atan(p.y,p.x);
      float fibers=.11*sin(31.*an+3.*r)+.1*sin(61.*an-2.*r);
      vec3 honey=kind<.5?vec3(1.,.39,.058):vec3(1.,.78,.145);
      vec3 col=mix(vec3(1.,.94,.51),honey,clamp(.57+fibers+.34*p.y,0.,1.));
      col=mix(col,vec3(.32,.15,.055),smoothstep(.66,1.,r));
      col=mix(col,vec3(.97,.80,.46)-.18*a.y,smoothstep(.93,1.02,r));
      col=mix(vec3(.045,.027,.029),col,smoothstep(.46,.514,length(p*vec2(1.29,1.))));
      if(kind>1.5){
       col=mix(vec3(.93,.98,.92),vec3(.43,.72,.78),smoothstep(.25,1.5,r));
       col+=.033*sin(32.*r+4.*sin(3.*an));
      }
      col*=1.-.27*smoothstep(.32,1.,a.y);
      col+=.90*(1.-smoothstep(.12,.18,length(p-vec2(-.21*signX,.28))));
      col+=.49*(1.-smoothstep(.044,.083,length(p-vec2(.38*signX,-.23))));
      gl_FragColor=vec4(col,1.);
    }`
  });
  patch(eye,black,20,6,(u,v)=>irisPoint(u,2*v-1,1.15,-1.8),false,s<0);
  patch(eye,mat,20,8,(u,v)=>irisPoint(u,2*v-1),false,s<0);
  for(const j of [-1,1]){
   const path=Array.from({length:15},(_,i)=>irisPoint(i/14,j,1.14,-1));
   curve(eye,j===1?shade:grey,path,bow(j===1?5:3.2),16,6)
  }
  merge(eye);
  const brow=[[14,188],[38,195],[67,203],[87,207],[109,200]];
  const arch=g?[[18,197],[38,208],[68,215],[98,210]]:brow;
  const dy=g?s*5:0;
  const ridge=arch.map(([x,y])=>[x*s,y+dy]);
  trace(t?grey:skin,ridge,bow(t?15:g?7:10),0,18,7);
  if(!t){
    trace(hair,ridge.map(([x,y])=>[x,y-1]),q=>.15+(g?6:9)*pow(max(.001,sin(q*PI)),.7)*(1.45-q),g?6:10,18,7);
    for(let j=0;j<3;j++)trace(lock,[[s*(72+j*5),202+dy+j*2],[s*(87+j*4),208+dy+j*2],[s*(106+j),203+dy+j*5]],bow(2.3),g?5:7,7,5)
  }
  const dy2=g?0:o?6:-7;
  trace(grey,[[30*s,146+dy2],[48*s,141+dy2],[67*s,144+dy2],[85*s,156+dy2]],bow(t?3:1.8),1);
  trace(sun,[[42*s,138+dy2],[64*s,139+dy2],[90*s,154+dy2]],bow(2.3),.7)
 }
 sides.forEach(eye);

 
 // Flared, folded ear cups with separate warm cartilage and a turned helix.
 function cup(s){
  const base=g?[[103,192,0],[153,211,-19],[201,225,-21],[270,240,-48],[250,204,-45],[214,169,-27],[171,144,-21],[138,112,-4],[116,115,3],[108,139,1]]:
   o?[[105,191,0],[144,200,-19],[184,227,-42],[172,177,-19],[161,147,-15],[139,109,5],[119,109,7],[108,134,0]]:
   [[122,195,-4],[149,201,-12],[167,187,-14],[154,166,-5],[152,136,-6],[137,112,-3],[127,127,-2]];
  const outline=new T.CatmullRomCurve3(base.map(([x,y,z])=>new V(x*s,y,z)),true);
  const center=new V(s*(g?156:o?137:140),g?170:155,g?-29:-22);
  const ear=(u,v,h=0)=>{
   const d=outline.getPoint(u).sub(center).multiplyScalar(v).add(center);
   return [d.x,d.y,d.z+h+11*sin(v*PI)]
  };
  const rim=Array.from({length:31},(_,j)=>ear(j/30,.98,-2));
  patch(p,skin,32,6,ear,true,s===-1);
  patch(p,grey,32,4,(u,v)=>ear(u,v,-.32-20*sin(.5*PI*(1-v))),true,s!==-1);
  patch(p,t?shade:warm,28,4,(u,v)=>ear(u,v*.79,1.5),true,s===-1);
  curve(p,skin,rim,6.2,35,6);
  curve(p,grey,Array.from({length:19},(_,j)=>ear(j/18*.78,.731,2)),bow(4),20,5);
  curve(p,skin,[[113*s,133,6],[132*s,146,7],[146*s,172,-3],[(g?213:159)*s,g?211:196,g?-17:-18]],bow(6.9),14,6);
  if(t)return;
  const pos=g?[s*139,114,-2]:[s*136,111,7];
  ball(p,brass,pos,[9,8,8],9);
  if(s===-1||o){
   loops(p,shine,[pos[0]+s*3,pos[1]-16,pos[2]+4],18,3.5,[0,.45*s,.08*s],.78);
   if(o)curve(p,ivory,[[s*140,83,12],[s*146,66,11],[s*142,48,19]],spike(7),8,6)
  }else{
   ball(p,turq,[pos[0],pos[1],pos[2]+7],[5,6,3],8);
   for(let j=0;j<3;j++){
    const [x,y,z]=ear(.428+j*.047,.91,0);
    curve(p,j===1?copper:shine,[[x-12,y+2,z+8],[x-4,y-2,z+11],[x+6,y-5,z+4],[x+4,y-7,z-9],[x-3,y,z-14]],3.4,11,5)
   }
  }
 }
 sides.forEach(cup);
 // Nose bridge and flared nostrils.
 const nose=g?[[108,2,212,205],[114,11,221,190],[125,17,217,154],[142,21,191,114],[164,16,153,90],[181,14,140,86],[193,11,129,88],[220,6,105,98]]:
   o?[[123,2,157,148],[128,22,169,128],[141,37,173,110],[151,32,168,109],[166,19,152,95],[187,17,138,94],[209,11,128,95],[218,3,117,104]]:
   [[122,4,158,143],[125,24,164,131],[136,44,167,114],[147,43,157,108],[162,27,144,96],[201,17,124,94],[214,5,122,103]];
 const tip=(u,v)=>{
  const y=nose[0][0]+(nose.at(-1)[0]-nose[0][0])*v,a=tau*u,[,w,z,b]=track(nose,y);
  return [w*sin(a)+(g?8*(1-v)**2:0),y,(z+b+(z-b)*cos(a))*.5]
 };
 patch(p,skin,23,16,tip,true);
 for(const s of sides){
  const x=s*(g?20:t?31:26),y=g?134:t?137:141,z=g?151:t?141:148;
  ball(p,skin,[x,y,z],[g?10:17,g?11:14,16],11);
  ball(p,black,[x,y-4,z+14],[g?6.5:t?11:9,5.8,4],9,[.35,0,.55*s]);
  curve(p,grey,[[x*.61,y-6,z+15],[x*.92,y+3,z+15],[x*1.26,y+1,z+13],[x*1.24,y-5,z+13]],bow(2.3),9,5);
  trace(grey,[[s*32,132],[s*47,123],[s*54,111],[s*64,102]],bow(1.8),1);
 }
 const wide=g?78:o?82:102;
 const smile=(x,y,d=0)=>F(x,mouthLine(x)+y,d);
 const toothline=(u,v,delta=0)=>{
   const f=u*2-1,x=f*wide,amp=pow(max(0,1-f*f),.73);
   return smile(x,(2*v-1)*amp*(g?12:t?7:4)+delta,3)
 };
 patch(p,black,38,6,toothline);
 for(const s of sides){
  const coords=Array.from({length:31},(_,i)=>{
    const [x,y]=toothline(i/30,s>0?1:0,s*(s>0?1:2.4));return F(x,y,2)
  });
  curve(p,s>0?shade:lip,coords,bow(s>0?2.9:5),32,6);
 }
 if(g){
   for(let i=-4;i<=4;i++){
    const x=i*14.8,l=i===-3||i===3?15.9:8+rand()*4;
    curve(p,i===1?brass:ivory,[smile(x,9,3.8),smile(x,3,6),smile(x-.6*i,10-l,6)],spike(7.6,1.03),5,6);
    if(abs(i)<4&&i!==0)curve(p,ivory,[smile(x-5,-10,4),smile(x-5,-8,6),smile(x-6,-4+rand()*3.2,5)],spike(5.9),5,5)
   }
   for(const s of sides)for(let i=0;i<9;i++){
    const x=s*(47+rand()*37),y=123+rand()*14;
    ball(p,grey,F(x,y,.55),[1.35,1.45,1.2],5)
   }
 }else for(const s of sides){
  const x=s*(t?59:61),root=smile(x,-10,2);
  const h=t?56:85;
  const path=[root,[x*1.08,root[1]+h*.24,root[2]+23],[x*1.22,root[1]+h*.58,root[2]+22],[x*1.29,root[1]+h*(s>0?1:.91),root[2]+10]];
  const long=new T.CatmullRomCurve3(path.map(a=>new V(...a)));
  const size=t?13:19;
  curve(p,ivory,path,spike(size,.78),15,9);
  const band=(m,u,step,d)=>curve(p,m,[long.getPointAt(u).toArray(),long.getPointAt(u+step*.5).toArray(),long.getPointAt(u+step).toArray()],v=>spike(size,.78)(u+step*v)+d,4,9);
  band(dentin,.018,.09,.6);
  if(o){band(copper,.079,.073,1);band(shine,.084,.025,1.4);band(shine,.156,.024,1.3)}
  const count=t?4:1;
  for(let j=0;j<count;j++){
   const X=s*(j*12.4+7+(o?32:0));
   curve(p,j%3===2?dentin:ivory,[smile(X,-8,2),smile(X,-1,8),smile(X+s*1.75,j===3?17:9+rand()*4,7)],spike(t?7.1:6),5,6)
  }
 }

 function chip(m,x,y,z,r,dx,dy,dz){
  const b=new V(x,y,z),axis=new V(dx,dy,dz),seg=axis.clone().normalize();
  const up=new V(.5,0,1).cross(seg).normalize(),across=up.clone().cross(seg).normalize();
  const obj=patch(p,m,6,3,(u,v)=>{
    const j=Math.round(v*3),a=u*tau,d=r*[.32,.93,.69,.028][j],h=[0,.23,.78,1][j];
    return b.clone().addScaledVector(axis,h).addScaledVector(up,d*sin(a)).addScaledVector(across,d*cos(a)).toArray()
  },true);
  const flat=obj.geometry.toNonIndexed();flat.computeVertexNormals();obj.geometry=flat;
 }
 if(o){
  // Brow warpaint. Uneven ribbons lie on the head and break at the eye socket.
  const mark=(low,high,L,R)=>{
    patch(p,red,6,21,(u,v)=>{
     const y=low+(high-low)*v,x=L(v)+(R(v)-L(v))*u;
     return F(x,y,1.3)
    })
  };
  mark(214,266,v=>-6-11*v,v=>6+11*v);
  for(const side of sides)mark(230,265,v=>(19+v*9)*side-(.2+v*2.7),v=>(19+v*9)*side+(.2+v*2.7));
  for(const s of sides){
   for(let j=0;j<2;j++){
    const sx=60+j*14;
    mark(111+j*11,145+j*5,v=>s*(sx+29*(1-v))-(2+5*v),v=>s*(sx+29*(1-v))+(1+5*v));
   }
   trace(sun,[[29*s,228],[36*s,237],[53*s,235],[69*s,227]],bow(1.9));
   // Raised bone scales along the temple.
   for(let j=0;j<3;j++){
    const x=(97+j*8)*s,y=234-j*13;
    chip(ivory,x,y,front(x,y)-6,12,s*(20+j*3),28-j*6,-9)
   }
   // Small jaw braids.
   const cord=[[s*47,49,134],[s*44,21,144],[s*35,-8,154],[s*27,-24,150]];
   curve(p,hair,cord,spike(14,.55),14,7);
   ball(p,brass,[s*36,-4,152],[8,7,9],8)
  }
  loops(p,shine,[0,120,170],13,3.5,[-.24,0,0],1.03);
  for(const side of sides)ball(p,brass,[7*side,131,165],[4,4,5],7);
  if(!k.helmet){
  const cap=(a,v)=>{
    const y=250+23*cos(a)+9*pow(abs(sin(2*a)),.84),h=y+(301-y)*v;
    const [,w,f,b]=track(profile,h);
    return [(w+3)*sin(a),h,(b+f)*.5+cos(a)*((f-b)*.5+6)]
  };
  patch(p,hair,30,8,(u,v)=>cap(u*tau,v),true);
  for(let j=0;j<13;j++){
   const a=tau*j/13,s=sin(a),d=cos(a);
   const path=[[s*89,238+27*d,d*68-12],[s*88,270+15*d,d*77-27],[s*58,297,d*58-36],[s*29,327,d*28-49]];
   curve(p,hair,path,v=>18+11*sin(PI*v)-4*v,10,7);
   curve(p,lock,path.map(([x,y,z])=>[x+21*s,y+13,z+21*d]),bow(3.4),9,5)
  }
  ball(p,hair,[0,283,-33],[86,45,71],14);
  for(let i=0;i<3;i++)loops(p,i===1?brass:shine,[0,332+i*6,-48],48-i*1.5,4,[PI/2,0,0],1.05);
  ball(p,hair,[0,367,-61],[51,35,55],16);
  for(let i=0;i<9;i++){
   const x=(i-4)*10;
   curve(p,i%2?lock:hair,[[x*.46,340,-18],[x*1.1,375,-28],[x*.76,397-abs(x)*.3,-72],[x*.78,361,-106],[x*.6,255-abs(x)*.7,-153]],v=>14*(.7+sin(PI*v))*pow(1-v,.82)+.04,12,6)
  }
  }
 }else if(g){
  if(!k.helmet){
  // Blown glass goggles on a wide leather band.
  const glass=paint(0x1b6469,.13,.49,0x072e30,.39),blue=paint(0x4fc8c2,.24,.42,0x0a616a,.62);
  function band(u,v,d=0){
   const a=tau*u,y=230+29*v+4*sin(a),[,w,f,b]=track(profile,y);
   return [sin(a)*(w+4+d),y,(b+f)*.5+cos(a)*((f-b)*.5+9+d)]
  }
  patch(p,k.leather,46,4,band,true);
  for(const v of [.03,.97])curve(p,copper,Array.from({length:39},(_,j)=>band(j/38,v,1.5)),2.5,39,5);
  for(const s of sides){
   const z=child(head,s*49,254+s*4,88);z.rotation.set(-.35,s*.39,s*.103,'YXZ');
   ball(z,k.leather,[0,0,0],[50,49,26],16);
   loops(z,brass,[0,0,11],42,6);
   loops(z,shine,[0,0,24],38,3.5);
   ball(z,glass,[0,0,18],[36,36,17],16);
   for(let j=0;j<7;j++){
    const a=tau*j/7+.25;
    ball(z,copper,[42*sin(a),42*cos(a),16],[3.6,3.6,4],6)
   }
   for(const j of [0,1]){
    const a=Array.from({length:10},(_,i)=>[sin(-1.4+i*.14)*(27-j*5),cos(-1.4+i*.14)*(27-j*5),30+j*2.6]);
    curve(z,j===1?shine:blue,a,bow(j?1.1:3.2),10,5)
   }
   merge(z);
  }
  curve(p,shine,[[-16,252,118],[-11,260,125],[2,261,123],[17,257,112]],5,12,6);
  for(let j=-4;j<5;j++){
   const x=j*14,ht=(1-abs(j)/6)*58;
   const q=[[x,278,-43],[x,309,-34],[x+11,315+ht*.55,-37],[x-10,309+ht,-67]];
   curve(p,hair,q,spike(22,.68),10,6);
   curve(p,lock,q.map(([X,Y,Z])=>[X+5,Y,Z+7]),spike(14,.7),10,6)
  }
  for(let i=0;i<8;i++){
   const a=.85+i*.64;
   ball(p,brass,band(a,.5,2),[4,4,4],6)
  }
  }
 }else{
  // Mineralised brows, wet under-eye folds and a ridgeline of luminous calcite.
  const rock=paint(0x566260,.66),chalk=paint(0xa8a18b,.79),slate=paint(0x344c52,.56,.17);
  const crystal=paint(0x57d6c9,.26,.25,0x087975,.66),depth=paint(0x1c787f,.31,.36,0x094848,.65);
  for(const s of sides){
   for(let j=0;j<8;j++){
    const x=s*(21+j*12.8),y=204+5*sin(j*.55)+4*rand(),z=front(x,y)-12;
    ball(p,j%3?grey:rock,[x,y+7,z],[17+j*.84,10+rand()*10,14+j*.46],9,[0,.31*s,-.31*s])
   }
   for(let j=0;j<4;j++){
    const x=s*(72+j*14),y=238+5*sin(j*1.11),z=front(x,y)-9;
    chip(j%2?slate:rock,x,y,z,17,s*16,16,-15);
    chip(j%2?crystal:depth,x,y+7,z+5,14,s*(19+j*8),32+32*rand(),-31)
   }
   for(let j=0;j<17;j++){
    const x=s*(87+rand()*38),y=49+rand()*82,z=front(x,y),r=3+rand()*6;
    ball(p,j%6===0?crystal:j%3?grey:rock,[x,y,z-r*.37],[r,r*.77,r*.75],7)
   }
   for(let j=0;j<3;j++)trace(rock,[[s*78,118-j*8],[s*96,120-j*8],[s*124,140-j*8]],bow(2.3),1.3);
   for(let j=0;j<3;j++)chip(j%2?depth:crystal,118*s,176-18*j,-13,17,58*s,29-j*14,-51);
   for(let j=0;j<15;j++){
    const a=1.38+1.4*rand(),y=109+rand()*134,[,w,f,b]=track(profile,y),r=6+rand()*8;
    ball(p,j%3===0?slate:grey,[s*(w-r*.3)*sin(a),y,(f+b)*.5+((f-b)*.5-r*.3)*cos(a)],[r,r,r],7)
   }
  }
  for(let i=0;i<7;i++){
   const z=53-i*27,y=283-abs(z+32)*.45;
   chip(slate,0,y,z,28,0,51,-9);
   chip(i%2?depth:crystal,0,y+21,z,23,18*sin(i*4),48+sin(i*.8)*28,-28)
  }
  for(let i=0;i<3;i++)trace(grey,[[-57+i*7,228+11*i],[-29,235+i*12],[0,229+i*14],[36,238+10*i],[60-i*8,230+13*i]],bow(2.0),1.1);
 }
 const sway=t?null:StudioHair.build(p,k.id,[hair,lock]);
 merge(p);
 return (phase,clip)=>{
  if(sway)sway(phase,clip);
  const q=phase%1,b=exp(-(((q-.639)/.023)**2));
  for(const e of eyes)e.scale.y=1-.98*b
 };
};

