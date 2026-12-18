/* Sunder • Suncrest, the Hollow Regent, and the Night Wolf.
   Local sculpt coordinates are in millimetres. The game supplies each race's bone scale. */
window.hdBeasts=function(c,k){
 'use strict';
 const T=THREE,{PI,sin,cos,sqrt,max,min,pow,abs,exp,sign}=Math,tau=PI*2;
 const {ball,paint,gleam,lit,patch,curve,loops,merge}=Celestial;
 const group=(p,at=[0,0,0])=>{const g=new T.Group();p.add(g);g.position.set(...at);return g};
 const root=group(c.segs.head);root.scale.setScalar(.001);
 const rand=GX.rng(57291),sides=[1,-1],animate=[];
 const ink=paint(0x100b16,.65),ivory=paint(0xf1d19b,.43),brass=paint(0xcf883b,.35,.79),gold=paint(0xf6d580,.28,.73);
 const point=(s,a)=>[s*a[0],a[1],a[2]];
 const arc=(m,ps,d=2,n=12,r=1,p=root,j=6)=>curve(p,m,ps,d,n,j,r);
 const fade=d=>t=>d*pow(max(.000001,sin(PI*t)),.56)+.04;
 const taper=d=>t=>d*pow(1-t,.8)+.06;
 const ridge=(m,s,ps,d,n=12,r=.85,p=root)=>arc(m,ps.map(q=>point(s,q)),fade(d),n,r,p,7);
 const tuft=(m,s,ps,d,n=6,r=.52,p=root)=>arc(m,ps.map(q=>point(s,q)),t=>d*(.43+.94*pow(max(.00001,sin(PI*t)),.7))*pow(1-t,.62)+.056,n,r,p,6);
 const oval=(m,s,a,b,tilt=[0,0,0],n=11,p=root)=>ball(p,m,point(s,a),b,n,[tilt[0],tilt[1]*s,tilt[2]*s]);
 function ungroup(g){
  g.updateMatrix();
  for(const child of g.children.slice()){child.applyMatrix4(g.matrix);root.add(child)}
  root.remove(g)
 }
 function profile(rows,v){
   const t=v*(rows.length-1),i=min(rows.length-2,t|0),f=t-i,A=rows[max(0,i-1)],B=rows[i],C=rows[i+1],D=rows[min(i+2,rows.length-1)];
   return B.map((b,j)=>b+.5*f*(C[j]-A[j]+f*(2*A[j]-5*b+4*C[j]-D[j]+f*(3*(b-C[j])+D[j]-A[j]))))
 }
 const superellipse=(x,p)=>sign(x)*pow(abs(x),p);
 function loft(m,rows,ex=.84,warp=null,vert=false,n=36,h=22,p=root){
   return patch(p,m,n,h,(u,v)=>{
     const [axis,w,low,hi]=profile(rows,v),sn=sin(u*tau),cs=cos(u*tau);
     const x=w*superellipse(vert?sn:cs,ex),q=(hi+low+(hi-low)*superellipse(vert?cs:sn,ex))*.5;
     const pt=vert?[x,axis,q]:[x,q,axis];return warp?warp(...pt,u,v):pt
   },true)
 }
 // Small changes in roughness, diffuse color and relief keep the silhouette clear at distance.
 function grain(hex,type){
  const mat=paint(hex,type===0?.56:type===1?.89:.68);
  mat.customProgramCacheKey=()=>('sunder.beasts.'+type);
  mat.onBeforeCompile=q=>{
    q.vertexShader='varying vec3 beastP;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbeastP=position;');
    q.fragmentShader=`
    varying vec3 beastP;
    float bHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float bNoise(vec3 p){
     vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 b=vec2(1.,0.);
     return mix(mix(mix(bHash(i),bHash(i+b.xyy),f.x),mix(bHash(i+b.yxy),bHash(i+b.xxy),f.x),f.y),
     mix(mix(bHash(i+b.yyx),bHash(i+b.xyx),f.x),mix(bHash(i+b.yxx),bHash(i+b.xxx),f.x),f.y),f.z);
    }
    `+q.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 pB=beastP;
    float bl=bNoise(pB*.042),bHi=bNoise(pB*.56),bb=0.;
    ${type===0?`
    vec2 cells=vec2((pB.x*.74+pB.z*.84)*.096,(pB.y+.12*pB.z)*.132)+bl*.29;
    cells.x+=mod(floor(cells.y),2.)*.5;
    vec2 cell=fract(cells)-.5;
    bb=.6+.45*bl-.42*smoothstep(.26,.57,length(cell))+.21*bHi;
    diffuseColor.rgb*=.56+.55*bb;
    diffuseColor.rgb+=vec3(.039,.053,.029)*smoothstep(.88,1.04,bb);
    `:type===1?`
    vec3 streak=vec3(pB.x,(pB.y-108.)*.78,pB.z*.057)/max(.27,(310.-pB.z)*.004);
    bb=.25*bl+.51*bNoise(streak*.57+bl)+.24*bNoise(streak*1.31+bHi*.25);
    diffuseColor.rgb*=.57+.82*bb;
    diffuseColor.rgb+=vec3(.077,.066,.06)*smoothstep(.665,.91,bb);
    `:`
    bb=.48*bl+.32*bNoise(pB*.21)+.2*bHi;
    diffuseColor.rgb*=.74+.42*bb;
    diffuseColor.rgb*=1.-vec3(.25,.43,.55)*(1.-smoothstep(.19,.43,bb));
    `}
    vec3 dxb=dFdx(-vViewPosition),dyb=dFdy(-vViewPosition);
    vec3 bx=cross(dyb,normal),by=cross(normal,dxb);
    float bd=dot(dxb,bx);
    normal=normalize(normal-sign(bd)*.00062*(dFdx(bb)*bx+dFdy(bb)*by)/max(.00000001,abs(bd)));
    `)
  };
  return mat
 }
 function eyes(s,at,turn,angle,w,h,slit,rim){
   const anchor=group(root,point(s,at));anchor.rotation.order='YXZ';anchor.rotation.y=s*turn;anchor.rotation.z=s*angle;anchor.rotation.x=-.09;
   const glow=new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;
     void main(){
      vec2 q=v*2.-1.;q.y*=pow(max(0.,1.-q.x*q.x),.66);
      vec2 z=q*vec2(${(w/h).toFixed(3)},1.)+vec2(.14,.02);
      float r=length(z),a=atan(z.y,z.x),f=.5+.3*sin(a*49.+r*5.)+.2*sin(a*67.-r*3.);
      vec3 ir=mix(vec3(1.,.39,.027),vec3(1.,.97,.42),.29+.36*f+.32*(1.-r)-.42*z.y);
      ir=mix(ir,vec3(.85,.135,.022),smoothstep(.67,1.14,r));
      ir*=1.-.70*smoothstep(1.01,1.74,r);
      float pupil=${slit?'length(vec2(4.*z.x,z.y))':'r'};
      ir=mix(vec3(.05,.015,.014),ir,smoothstep(${slit?'.81,.90':'.45,.52'},pupil));
      ir+=vec3(.36,.18,.05)*smoothstep(.21,.87,z.y);
      ir=mix(ir,vec3(1.,1.,.91),1.-smoothstep(.117,.16,length(z-vec2(${s*.28},.36))));
      ir+=vec3(.8,.64,.27)*(1.-smoothstep(.05,.101,length(z-vec2(${s*-.28},-.27))));
      gl_FragColor=vec4(ir,1.);
     }`
   });
   const almond=(t,v,r=1,d=0)=>{const u=t*2-1;return [s*u*w*r,v*h*pow(max(0,1-u*u),.66)*r,(1-u*u)*(10.-4*v*v)-6.*u*u+d]};
   patch(anchor,ink,20,7,(u,v)=>almond(u,v*2-1,1.18,-1.25),false,s<0);
   patch(anchor,glow,22,8,(u,v)=>almond(u,v*2-1),false,s<0);
   for(const i of sides){
    const pts=Array.from({length:13},(_,j)=>almond(j/12,i,1.05,.5));
    arc(i===1?ink:rim,pts,fade(i===1?4:3),14,.95,anchor)
   }
   merge(anchor);
   animate.push(f=>{anchor.scale.y=1-.974*exp(-(((f-.717)/.019)**2))})
 }
 function reptile(){
  const teal=grain(0x29766a,0),shade=grain(0x123839,0),aqua=grain(0x53a38b,0),belly=grain(0xbfc489,0);
  const scarlet=paint(0x9b2524,.73),orange=paint(0xe65925,.67),yellow=paint(0xffae37,.5),umber=paint(0x601921,.76);
  loft(teal,[[-136,2,146,149],[-123,53,87,231],[-82,99,57,272],[-29,119,52,289],[26,126,78,270],[68,112,93,239],[99,91,92,206],[137,68,98,174],[184,55,106,157],[224,56,103,162],[248,49,102,157],[261,28,105,139],[266,2,117,123]],.78,(x,y,z)=>{
   const hollow=exp(-(((z-94)/34)**2+((y-178)/25)**2));
   return [x*(1-.093*hollow),y,z]
  },false,48,33);
  loft(shade,[[-27,81,44,114],[20,108,53,103],[69,102,54,101],[116,67,57,111],[170,52,59,119],[220,51,62,118],[250,42,79,106],[259,1,91,97]],.75,null,false,27,13);
  loft(belly,[[-95,5,75,79],[-57,74,22,80],[6,98,9,86],[62,103,25,89],[122,67,37,95],[181,53,48,92],[222,51,63,91],[250,38,70,90],[257,2,81,84]],.78,null,false,32,20);
  const ribs=[[28,289,-100],[85,332,-122],[145,323,-128],[200,281,-119],[227,224,-119],[231,169,-111],[218,110,-125],[180,58,-122],[124,35,-103]];
  const fan=(s,u,t,d=0)=>{
    const v=u*(ribs.length-1),i=min(ribs.length-2,Math.floor(v)),q=v-i,A=ribs[i],B=ribs[i+1],b=sin(PI*q),r=t*(1-.142*b*t*t);
    return [s*((49+19*sin(PI*u))*(1-r)+r*(A[0]*(1-q)+B[0]*q)),(232-163*u)*(1-r)+r*(A[1]*(1-q)+B[1]*q),-21*(1-r)+(A[2]*(1-q)+B[2]*q)*r-15*b*t+d]
  };
  for(const m of [scarlet,orange,yellow,umber])m.side=T.DoubleSide;
  for(const s of sides){
    for(const [mat,lo,hi] of [[umber,0,.44],[scarlet,.44,.69],[orange,.69,.884],[yellow,.884,.925],[scarlet,.925,1]]){
      patch(root,mat,48,4,(u,v)=>fan(s,u,lo+v*(hi-lo)),false,s<0)
    }
    for(let i=0;i<ribs.length;i++){
      const a=i/(ribs.length-1),pts=[.0,.51,.85,1.1].map(t=>fan(s,a,t,1));
      arc(shade,pts,t=>10*(1-t)**.74+.07,9,.97);
      arc(gold,pts.map(([x,y,z])=>[x,y,z+4]),taper(3),7,.9)
    }
    for(let j=0;j<8;j++){
      const u=(j+.5)/8;
      arc(umber,[.48,.69,.844].map(t=>fan(s,u,t,2)),fade(6),6,.6);
      arc(yellow,[.53,.65,.77].map(t=>fan(s,u,t,5)),fade(2.5),6,.8)
    }
    eyes(s,[83,179,105],.799,.31,31,18,true,shade);
    ridge(shade,s,[[23,188,135],[63,210,124],[97,219,95],[133,242,10]],17);
    tuft(aqua,s,[[31,199,134],[67,216,126],[105,234,85],[151,270,-9]],19,12,.75);
    ridge(belly,s,[[41,146,144],[76,141,116],[110,155,74],[128,178,28]],7);
    ridge(shade,s,[[53,144,135],[96,133,99],[128,134,26]],6);
    const offset=root.children.length;
    for(let j=0;j<5;j++){
     const t=j/4;
     tuft(j===0?belly:j%2?teal:aqua,s,[[88,104+27*j,69],[124+6*t,117+24*j,25],[153+9*t,128+27*j,-38]],16,7,.83)
    }
    const scutes=root.children.slice(offset),fin=group(root);fin.name='Cheek fin';
    fin.add(...scutes);merge(fin);
    ridge(shade,s,[[12,145,261],[37,163,225],[55,155,165],[53,177,131]],4.7);
    oval(aqua,s,[29,153,237],[15,10,13],[-.16,s*.0,.21]);
    oval(ink,s,[30,158,242],[7,5,8],[.31,.45,.33]);
    for(let i=0;i<7;i++){
      const z=226-i*21,x=[54,55,55,58,65,76,91][i],y=110-i*2,d=[23,14,17,14,25,17,14][i];
      arc(ivory,[[s*(x-6),y+3,z],[s*(x-.6),y-d*.3,z+2],[s*x,y-d,z-1]],taper(6.5),6,.86)
    }
    for(let i=0;i<3;i++)arc(ivory,[[s*(9+i*15),110,260-i*3],[s*(10+i*15),100,263-i*3],[s*(10+i*15),94-i,260-i*3]],taper(5),5);
    for(let i=0;i<7;i++)oval(aqua,s,[56+2*max(0,i-1)**1.53,125-i*2,220-i*22],[5,8,10],[.12,.18,0],7);
    for(let i=0;i<4;i++)tuft(shade,s,[[72,75+i*11,-64],[102,70+i*12,-84],[131,67+i*12,-132]],11,5);
    loops(root,brass,[s*127,97,8],18,3,[0,s*.61,.1],.67)
  }
  for(let i=0;i<7;i++){
   const x=i/6,z=112-i*41,y=277-134*(x-.35)**2-53*x,ht=[39,65,77,83,81,67,44][i];
   const pts=[[0,y-74,z*(i===0?.67:i===6?.72:.85)],[0,y,z-6],[0,y+ht*.56,z-25],[0,y+ht,z-56]];
   arc(shade,pts,taper(22),11,.57);
   arc(i%2?orange:scarlet,pts.map(([a,b,c],j)=>[a,b+3,c+11-j*3]),taper(14),9,.78);
   for(const s of sides)ridge(gold,s,[[10,y-49,z*.86],[11,y+6,z-5],[6,y+ht*.56,z-24],[0,y+ht,z-56]],2.7,8)
  }
  for(let i=0;i<5;i++)oval(i%2?aqua:teal,1,[0,157+i**1.47*6.1,211-i*24],[17-i,6,18],[.21+.105*i,0,0],10)
 }


 function undead(){
  const bone=grain(0xe1cda8,2),old=grain(0xb99870,2),cream=grain(0xf4e4c4,2),crack=paint(0x654233,.85);
  const brass=paint(0xa97439,.47,.75),black=paint(0x34253c,.58,.41),amethyst=paint(0x971fe0,.22,.33,0x7e05c1,.51);
  const night=paint(0x0f0819,.97),violet=lit(0x8e21ff),fire=lit(0xe095ff),white=lit(0xfffffc);
  const cranium=[[28,5,-39,-27],[49,51,-77,12],[79,76,-105,46],[101,91,-116,82],[132,95,-127,94],[162,100,-131,100],[203,109,-122,104],[243,103,-104,95],[268,89,-84,81],[292,60,-57,58],[304,11,-4,17],[305,1,5,7]];
  loft(bone,cranium,.87,(x,y,z)=>{
   const e=exp(-(((abs(x)-54)/32)**2+((y-162)/32)**2)),nose=exp(-((x/16)**2+((y-112)/35)**2));
   const temple=exp(-(((y-161)/31)**2+((z-3)/45)**2));
   return [x*(1-.08*temple),y,z-max(0,z*.01)*(e*19+nose*18)]
  },true,50,33);
  loft(old,[[2,4,65,71],[6,35,41,95],[19,48,30,110],[32,54,27,109],[47,57,24,99],[51,48,39,91]],.74,null,true,27,12);
  loft(cream,[[71,49,44,108],[83,54,38,114],[100,59,33,113],[124,57,34,105],[141,30,39,101],[159,9,65,94]],.73,null,true,32,16);
  loft(night,[[25,53,24,100],[52,58,26,106],[76,54,31,107],[88,41,37,93]],.72,null,true,22,8);
  for(let i=-8;i<=8;i++){
   const A=abs(i),d=.169*A,x=sign(i)*60*sin(d),z=111.4-(1-cos(d))*65,r=d*sign(i);
   const at=54+1.2*cos(i*1.4),dy=A===3?14:9;
   for(const s of sides){
    const size=4.9+rand()*.85;
    const base=at+s*(13+rand()*1.4);
    const jawBottom=base-(s>0?dy:15),jawTop=base+(s>0?18:10);
    const p=group(root,[x,0,z-(s===1?0:3)]);p.rotation.y=.95*r;
    const mat=s>0&&i===-3?gold:(rand()<.35?bone:cream);
    loft(mat,[[jawBottom,size*.61,-3,2],[jawBottom+3,size,-6,5],[base+3,size+.4,-5,6],[jawTop-4,size-.4,-6,6],[jawTop,size*.5,-2,2]],.53,null,true,10,6,p);
    ungroup(p)
   }
  }
  for(const s of sides){
   ridge(bone,s,[[19,11,97],[57,20,65],[73,31,27],[78,76,14],[84,113,9]],13,14);
   ridge(old,s,[[59,31,50],[64,62,47],[79,96,35]],10);
   oval(ink,s,[58,134,81],[39,31,21],[0,.34,.33],14);
   oval(night,s,[52,161,88],[42,44,23],[0,.35,.21],18);
   ridge(old,s,[[14,145,110],[32,123,114],[63,119,105],[91,136,89],[105,167,44],[97,205,35]],13,19);
   ridge(cream,s,[[18,123,106],[49,110,109],[86,118,88],[108,132,52],[104,130,12],[86,112,-15]],14,17);
   oval(old,s,[89,176,57],[13,27,22],[0,.51,.1],11);
   ridge(bone,s,[[95,127,69],[81,113,86],[53,91,99],[47,78,101]],12,12);
   ridge(bone,s,[[83,130,86],[95,167,69],[93,192,49]],10,12);
   ridge(cream,s,[[4,152,105],[16,181,110],[39,194,108],[78,205,89],[99,194,44]],18,19);
   ridge(old,s,[[15,167,111],[41,183,117],[79,198,98],[100,177,72]],8,13);
   ridge(bone,s,[[10,111,112],[17,139,117],[16,174,107],[7,196,102]],8,12);
   // Paired tapered nasal fossae.
   loft(night,[[91,2,113,117],[92,7,109,121],[102,8.4,106,122],[115,7.5,106,118],[137,2,103,115],[144,.4,106,110]],.8,(x,y,z)=>[x+s*(8-.101*(y-98)),y,z],true,13,9);
   // The wisps animate independently in the empty orbits.
   const wisp=group(root,[49*s,158,109]);
   wisp.rotation.order='YXZ';wisp.rotation.y=s*.315;wisp.rotation.z=s*.29;
   oval(violet,s,[0,0,0],[22,13,5],[0,0,0],12,wisp);
   oval(fire,s,[0,-1,4],[12,10,5],[0,0,0],11,wisp);
   oval(white,s,[0,0,8],[6,8,2],[0,0,0],10,wisp);
   const wick=group(wisp,[13*s,1,-3]);
   for(let i=0;i<3;i++){
    const t=i/2;
    tuft(i===1?fire:violet,s,[[4*t,-2,3],[10+6*t,5,0],[14-8*t,12+2*t,-2],[21-13*t,18+8*t,-2]],i===1?5:7,8,.64,wick)
   }
   const flare=gleam(wisp,0xbe2cff,[0,0,13],107,92,.74);
   animate.push(u=>{const f=sin(4*PI*u+s*.3);wick.scale.y=1+.19*f+.13*cos(u*tau*5+s);wick.scale.x=1+.2*sin(u*tau*3);flare.material.opacity=.64+.16*f;wisp.scale.setScalar(1+.074*f)});
   merge(wick);merge(wisp)
  }
  // Broken brass halo, inset with obsidian and a single violet lodestone.
  const oldParts=root.children.length;
  const ring=(a,y,r=0)=>[sin(a)*(110+r),y+9*sin(a+.2)-8*cos(2*a),cos(a)*(121+r)-13];
  const band=(mat,v,depth,size)=>{
    for(const [a,b] of [[-.85,1.53],[1.58,4.45],[4.57,5.36]]){
     patch(root,mat,23,6,(u,t)=>{
      const j=a+(b-a)*u;return ring(j,v+sin(t*tau)*size,depth+cos(t*tau)*3)
     },false,true)
    }
  };
  band(black,228,1,16);band(brass,216,4,4);band(gold,239,2,3);
  for(let i=0;i<17;i++){
   const a=i*tau/17;
   if(i===4||i===12||i===15)continue;
   const p=group(root,ring(a,228,4));p.rotation.y=a;p.rotation.z=.105*cos(a);
   const tall=i===0?85:[1,16,8,3,13].includes(i)?57:20+rand()*20;
   const shape=(m,w,h,d,z)=>{
    loft(m,[[-11,w*.28,-3,6],[4,w,-4,7],[22,w*.7,-3,6],[h,w*.05,-2,1]],.84,(x,y,b)=>[x,y,z+b+d*pow(max(0,y)/h,2)],true,7,6,p)
   };
   shape(brass,13,tall,14,0);
   if(tall>40)shape(black,7,tall*.76,12,3);
   if(i===0){
    meshStone(amethyst,p,[0,8,13],[13,21,7]);
    for(const s of sides)arc(gold,[[0,-17,10],[15*s,6,11],[0,34,12]],2,8,.8,p);
    arc(gold,[[0,-16,8],[0,-25,6],[0,-35,4]],2,5,1,p);
    meshStone(amethyst,p,[0,-37,5],[5,10,4])
   }else oval(i%3===0?amethyst:gold,1,[0,2,6],[4,4,3],[0,0,0],8,p);
   ungroup(p)
  }
  function meshStone(mat,g,pt,sz){const a=new T.OctahedronGeometry(1);a.scale(...sz);a.translate(...pt);return Celestial.mesh(a,mat,g)}
  // Keep the circlet separate so another headpiece can take its place.
  const crownParts=root.children.slice(oldParts),circlet=group(root);
  circlet.name='Hollow circlet';circlet.add(...crownParts);merge(circlet);
  // Fine age fissures follow the front of the cranium.
  for(const s of sides){
   const fx=(x,y)=>{
    let i=1;while(cranium[i+1]&&cranium[i+1][0]<y)i++;
    const A=cranium[i],B=cranium[i+1],a=(y-A[0])/(B[0]-A[0]),c=A.map((u,j)=>u+(B[j]-u)*a);
    return [s*x,y,(c[2]+c[3]+(c[3]-c[2])*pow(max(0,1-pow(x/c[1],2/.87)),.435))*.5+1]
   };
   arc(crack,[fx(16,298),fx(32,281),fx(26,268),fx(47,251),fx(44,233)],fade(1.1),18);
   arc(crack,[fx(29,280),fx(46,273),fx(50,264)],fade(.91),9)
  }
 }
 function wolf(){
   const outer=grain(0x413a40,1),shadow=grain(0x251f2a,1),gray=grain(0x635866,1),pale=grain(0xb2a49c,1),cream=grain(0xd9cab0,1);
   const whisker=paint(0x9a8374,.74),nose=paint(0x201c26,.31),line=paint(0x110f1b,.66),ear=paint(0x70444b,.87),pink=paint(0xad6f64,.85),gash=paint(0x5d262d,.84);
   k.wolfHead={root,outer,shadow,pale,cream};
   // The cheek arches pinch in under each eye and taper into a long, high nasal bridge.
   loft(outer,[[-138,1,149,152],[-121,70,55,253],[-75,111,16,291],[-18,133,12,307],[35,142,20,284],[75,120,46,255],[105,100,62,223],[136,72,75,189],[164,59,82,155],[207,55,82,137],[229,49,87,132],[247,29,96,120],[252,2,105,111]],.86,(x,y,z)=>{
    const socket=exp(-(((z-121)/31)**2+((y-171)/23)**2)),nose=exp(-(((z-141)/56)**2+((y-173)/48)**2));
    return [x*(1-.128*socket),y,z+13*nose*exp(-((x/32)**2))]
   },false,42,29);
   loft(pale,[[-12,34,33,69],[70,87,22,75],[124,65,27,69],[173,53,37,70],[211,47,43,70],[233,31,51,68],[238,3,56,61]],.78,null,false,24,14);
   loft(ink,[[42,55,43,89],[76,74,48,95],[111,66,47,97],[145,56,48,91],[185,48,53,90],[217,43,60,90],[235,32,69,89],[246,2,79,87]],.83,null,false,28,14);
   for(const s of sides){
    oval(pale,s,[30,105,199],[33,27,53],[-.09,.015,.08],16);
    oval(cream,s,[22,103,227],[27,20,28],[-.21,.12,-.31],12);
    arc(line,[[s*95,96,83],[s*60,92,145],[s*58,84,200],[s*41,81,232],[s*12,87,248],[0,100,250]],fade(4.3),16);
    ridge(cream,s,[[7,95,245],[36,90,235],[51,91,215],[56,92,182],[63,98,143],[85,103,108]],6.3,13);
    for(let i=0;i<5;i++){
     const z=216-i*22,x=[51,52,60,67,73][i],d=i===0?45:i===4?25:19,y=90+(i*1.55);
     arc(ivory,[[s*(x-3),y+7,z],[s*x,y-d*.44,z+2],[s*x,y-d,z-4]],taper(i===0?12:6.9),7,.86)
    }
    for(let j=0;j<3;j++){
     const x=j*10+6;
     arc(ivory,[[s*x,95,244],[s*x,82,246],[s*x,73,245]],taper(5.6),5)
    }
    arc(ivory,[[s*40,58,195],[s*51,66,196],[s*55,80,196]],taper(6.7),7);
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
     const x=59-4*j+2*sin(i*2),y=99+10*j,z=216-i*12;
     oval(gray,s,[x,y,z],[3,2,2.8],[0,0,0],6);
     arc(whisker,[[s*x,y,z],[s*(x+25),y+5,z+10],[s*(x+77-9*i),y-14*j+9*i-3,z+10-5*i]],taper(.77),7,.79,root,4)
    }
    // Deep external ear cups, rims and ragged silver guard hairs.
    const earPoint=(u,t,delta=0)=>{
     const w=55*pow(max(.0001,1-t),.77)*(1+.23*sin(t*PI)),x=82+57*t+7*sin(t*PI),z=-16-32*t+8*sin(PI*t);
     return [s*(x+w*(u*2-1)),216+164*t+16*u*(1-t),z+40*(1-t)*pow(abs(2*u-1),1.7)+delta]
    };
    patch(root,shadow,14,16,(u,v)=>earPoint(u,v),false,s<0);
    patch(root,outer,14,14,(u,v)=>earPoint(u,v,-59*sin(u*PI)*(1-v)),false,s>0);
    patch(root,ear,12,10,(u,v)=>earPoint(.14+.72*u,.09+.805*v,2.4),false,s<0);
    for(const u of [.07,.93]){
      const ps=Array.from({length:7},(_,j)=>earPoint(u,.015+j*.16,5));
      arc(outer,ps,t=>.07+13*(1-t),13,.95,root,7);
      const ps2=Array.from({length:6},(_,j)=>earPoint(u,.16+j*.14,10));
      arc(gray,ps2,fade(3.7),10,.68,root,5)
    }
    // Black lid, silver streak below the eye, flared brow and cheek ruff.
    eyes(s,[67,172,125],.65,.341,32,15,false,line);
    ridge(shadow,s,[[19,179,158],[38,192,157],[80,213,124],[119,220,77]],15.5,16);
    ridge(line,s,[[29,176,157],[58,183,148],[94,196,115],[115,209,77]],4.3,15);
   }
   loft(nose,[[222,18,119,135],[241,37,108,144],[258,41,102,144],[268,29,106,137],[274,9,114,126],[275,2,118,120]],.72,null,false,23,13);
   for(const s of sides){
    oval(line,s,[22,121,267],[12,6,5],[-.12,.49,s*.1+.36],10);
    ridge(nose,s,[[8,120,274],[17,128,273],[25,130,269],[35,122,262]],2.5,9)
   }
   arc(line,[[0,122,274],[0,108,266],[0,102,257],[0,94,245]],1.35,8);
   // A pair of old cuts in the left brow match the human form.
   for(const j of [0,1]){
    const scar=[[37+j*18,261-j*11,95],[44+j*15,228-j*7,135],[58+j*15,208,159-j*9],[65+j*15,191+j*1.5,147-j*8]];
    ridge(gash,1,scar,j?2.7:4,11);
    ridge(pink,1,scar.map(([x,y,z])=>[x+1,y,z+2]),j?1.5:2.1,11);
    if(!j)ridge(gash,1,[[90,164,122],[103,143,116],[118,125,93]],2.9,11)
   }
 }
 if(k.id==='reptilian')reptile();else if(k.id==='undead')undead();else wolf();
 merge(root);
 return t=>{for(const fn of animate)fn(t)}
};
