'use strict';
// Gorgon portrait. All dimensions below are millimetres, measured from between the ears.
window.GorgonFace=(()=>{
 const T=THREE,V=T.Vector3,{PI,sin,cos,exp,sqrt,abs,max,min,pow}=Math,tau=2*PI;
 const {paint,patch,mesh,ball,curve,merge,loops}=Celestial;
 const bump=(x,d)=>exp(-x*x/(d*d)),unit=t=>max(0,min(1,t)),mix=(a,b,t)=>a+(b-a)*t;
 const ramp=(a,b,t)=>{let f=unit((t-a)/(b-a));return f*f*(3-2*f)};
 const bell=(t,a,b,c,d)=>ramp(a,b,t)*(1-ramp(c,d,t));
 const shape=[[-180,.2,74,70],[-175,24,97,24],[-167,42,116,-23],[-152,60,125,-56],
 [-132,82,126,-77],[-112,99,130,-101],[-87,111,134,-119],[-63,122,134,-129],
 [-37,132,133,-138],[1,138,134,-142],[25,139,137,-143],[47,139,136,-142],[73,135,130,-139],
 [105,127,114,-130],[136,106,89,-108],[158,80,58,-82],[174,45,29,-49],[180,.4,-10,-11]];
 const profile=(rows,y)=>{
   let i=0;while(i+2<rows.length&&rows[i+1][0]<y)i++;
   const b=rows[i],a=rows[max(0,i-1)],c=rows[i+1],d=rows[min(i+2,rows.length-1)];
   const w=c[0]-b[0],t=unit((y-b[0])/w);
   return b.map((p,j)=>{const f=c[j]-p,m=w*(c[j]-a[j])/(c[0]-a[0]),n=w*(d[j]-b[j])/(d[0]-b[0]);return p+t*(m+t*(3*f-2*m-n+t*(m+n-2*f)))})
 };
 const nasal=[[-74,0,5],[-69,8,10],[-64,21,14],[-57,32,16],[-49,35,16],[-39,31,15],[-16,22,14],[3,16,14],[20,10,16],[37,2,18],[47,0,20]];
 function front(x,y,row=profile(shape,y)){
   const [,w,z,b]=row,X=abs(x),edge=pow(max(0,1-pow(unit(X/w),2.46)),.49);
   const eye=12.2*bump(X-55,34)*bump(y+6-(X-52)*.21,18);
   const brow=8.4*bump(X-51,43)*bump(y-25-(X-48)*.16,15);
   const cheek=12*bump(X-79,36)*bump(y+39-(X-64)*.32,19)-5*bump(X-85,23)*bump(y+77-(X-70)*.77,19);
   const chin=5.7*bump(X,37)*bump(y+144,14)-3.5*bump(y+120,8)*bump(X,28);
   const mouth=-4.4*bump(X-47,8)*bump(y+96,13)+4.6*bump(X,36)*bump(y+94,20);
   const nostril=11*bump(X-19,9)*bump(y+58,7);
   const upper=1.7*bump(y+77,8)*(bump(X-6,3)-bump(X,3));
   const [,n,r]=profile(nasal,y);
   return (z+b+(z-b)*edge)*.5+min(1,6*edge)*(brow-eye+cheek+mouth+chin+upper+nostril+n*bump(X,r))
 }
 function build(head){
   const all=new T.Group();all.name='Gorgon / visage';all.scale.setScalar(.001);head.add(all);
   let body=new T.Group();all.add(body);
   const skin=paint(0x65ac90,.63),jade=paint(0x408c75,.47,.09),scale=paint(0x20776b,.39,.15),
     shade=paint(0x234644,.64),light=paint(0xa5cc9d,.5),lash=paint(0x110e1d,.61),hair=paint(0x113136,.67),
     lip=paint(0x592341,.48),lip2=paint(0x8f405c,.36),cavity=paint(0x210e21,.77),
     gold=paint(0xecac51,.31,.74),bright=paint(0xffdf88,.28,.69),bronze=paint(0x8e4d1a,.37,.69),
     obsidian=paint(0x162732,.25,.54),purple=paint(0x6d2a8e,.24,.37,0xb132f2,.26),crystal=paint(0xd5a3ff,.19,.24,0xc27deb,.32);
   const wire=(mat,pts,r,n=18,seg=6,container=body)=>curve(container,mat,pts,r,n,seg);
   const orb=(mat,p,x,y=x,z=x,n=8,angles=[0,0,0])=>ball(body,mat,p,[x,y,z],n,angles);
   const trace=(s,xyz,d=1)=>xyz.map(([x,y,l=d])=>[s*x,y,front(x,y)+l]);
   const raised=(x,y,z)=>[x,y,front(x,y)+z];
   // One continuous skin across the nose, eye sockets, cheek and jaw planes.
   const complexion=skin.clone();complexion.vertexColors=true;
   const palette=[];
   const cranium=patch(all,complexion,98,69,(u,v)=>{
     // Allocate more samples to the central face and eyelids than to the back of the skull.
     const a=tau*u- .615*sin(tau*u),y=-180+360*v;
     const row=profile(shape,y),[,w,f,b]=row,x=w*sin(a),X=abs(x);
     const z=cos(a)>0?front(x,y,row):.5*(b+f+cos(a)*(f-b));
     const mask=ramp(33,88,z),eye=bump(X-61,42)*bump(y+2-.24*(X-54),26)*mask;
     const cheek=bump(X-74,35)*bump(y+49-.17*(X-63),28)*mask;
     const shadow=(1-mask)*.28+ramp(58,144,y)*.34+.17*bump(y+70,7)*bump(X,23)+.31*bump(y+117,7)*bump(X,32);
     const bridge=bump(X,13)*bump(y+38,48)+.89*bump(X,26)*bump(y+145,19);
     palette.push((1-.56*eye+.28*cheek+.36*bridge)*(1-shadow),(1-.69*eye-.12*cheek+.12*bridge)*(1-shadow),1-.43*eye-.14*cheek-.64*shadow);
     return [x,y,z]
   },true);
   cranium.geometry.setAttribute('color',new T.Float32BufferAttribute(palette,3));
   for(const s of [-1,1]){
     wire(shade,trace(s,[[8,-65,.2],[13,-63,.25],[19,-62,.61],[23,-64,.5],[24,-66,.03]]),u=>2.4*sin(PI*u)**.62+.05,14);
     wire(light,trace(s,[[18,-54],[23,-55],[25,-58]],.48),u=>.1+.68*sin(PI*u),8,5);
   }
   // Tapered lips, cupid's bow and a slightly higher left corner.
   // The jaw opens to show short recurved fangs on the strike and the glare.
   const movements=[],lids=[];
   const smile=(x,b)=>-96+(3.8-6*b)*x*x+(1.85-1.5*b)*x-1.42*bump(x,.23)-2*b;
   const mouth=(u,v,top,b)=>{
     const q=2*u-1,x=48*q,f=pow(max(0,1-q*q),.71),a=top?8.8+4.2*bump(abs(q)-.255,.174):-12.8;
     const y=smile(q,b)+((top?1:-1)*(1.14+b*10.8)+v*a*(1-.16*b))*f;
     return raised(x,y,.53+f*(6.1*(1-v)+sin(PI*v)*(top?3.5:4.7)))
   };
   animateSurface(cavity,34,4,(u,v,b)=>{
     const q=2*u-1;
     return raised(48*q,smile(q,b)+(2*v-1)*((1.6+11.3*b)*pow(max(0,1-q*q),.71)+.41),3.1*(1-q*q)+.49)
   },false,movements);
   for(const top of [false,true])animateSurface(top?lip:lip2,34,6,(u,v,b)=>mouth(u,v,top,b),!top,movements);
   // A dark lip seam, a continuous crescent of enamel and the tongue sit
   // behind the longer hinged canines. The lips cover the resting geometry.
   animateSurface(paint(0xb19382,.57),26,3,(u,v,b)=>{
     const q=1.5*u-.75,x=48*q,f=pow(1-q*q,.71);
     const y=smile(q,b)+(1.18+b*(11.1-4.4*(1-v)))*f;
     return raised(x,y,.6+b*(3.52+1.32*f))
   },false,movements);
   animateSurface(paint(0x872d4f,.59),22,3,(u,v,b)=>{
     const q=1.24*u-.62,x=48*q,f=pow(1-q*q,.71);
     const y=smile(q,b)+(-1.32-b*(11.4-6.1*(1-q*q/.385)*v))*f;
     return raised(x,y,.42+b*(3.83+.61*f))
   },false,movements);
   const ivory=paint(0xffefd1,.34);
   for(const s of [-1,1]){
     animateSurface(ivory,12,6,(u,v,b)=>{
       const q=s*(.49+.089*v),x=q*48,r=b*(.1+4.19*v**.79);
       const y=smile(q,b)+(1.24+b*(11.7-18.8*(1-v)))*pow(1-q*q,.71);
       return [x+sin(tau*u)*r,y,front(x,y)+1.78+b*(2.9+3.72*(1-v))+cos(tau*u)*r*.54]
     },false,movements)
   }
   animateSurface(paint(0xe99588,.26),12,2,(u,v,b)=>{
     const p=mouth(.275+u*.185,.405+(v-.5)*sin(PI*u)*.072,false,b);p[2]+=.34;return p
   },true,movements);
   // The irises keep a fixed size as the lashes travel over each cornea.
   const gaze=new T.Vector2(),fx={value:0},focus={value:1};
   const iris=new T.ShaderMaterial({uniforms:{gaze:{value:gaze},flare:fx,dilation:focus},side:T.DoubleSide,
     vertexShader:`varying vec2 p;varying vec2 eye;
     void main(){p=position.xy;eye=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 p;varying vec2 eye;uniform vec2 gaze;uniform float flare;uniform float dilation;
     void main(){
       vec2 q=vec2(p.x-sign(p.x)*51.,p.y+4.6)-gaze;
       float a=atan(q.y,q.x);float r=length(q)/17.9;
       float spokes=.12*cos(a*75.+r*4.)+.087*sin(a*112.-r*3.)+.08*sin(a*39.-r*3.);
       float border=1.-smoothstep(.88,1.,r);
       vec3 honey=mix(vec3(1.,.82,.25),vec3(.75,.29,.022),smoothstep(.31,1.,r));
       honey+=spokes*vec3(.52,.83,.29)-q.y*.012;
       honey+=.26*vec3(1.,.84,.22)*(1.-smoothstep(.5,.64,r));
       vec3 gold=mix(vec3(.159,.082,.047),honey,border);
       vec3 pearl=mix(vec3(.99,.963,.802),vec3(.32,.55,.45),smoothstep(.15,.50,abs(eye.x-.5)));
       vec3 color=mix(gold,pearl,smoothstep(1.,1.08,r));
       float slit=length(vec2(q.x/(3.58*dilation),q.y/15.6))+abs(q.y)*.014;
       color=mix(vec3(.048,.019,.059),color,smoothstep(.88,1.063,slit));
       color*=1.-.42*smoothstep(.62,1.,eye.y);
       color+=.93*(1.-smoothstep(1.9,3.8,length(q-vec2(-5.6,5.8))));
       color+=.78*(1.-smoothstep(.8,1.9,length(q-vec2(5.5,-6.7))));
       color+=flare*vec3(.51,.44,.12)*smoothstep(.32,1.53,slit);
       gl_FragColor=vec4(color,1.);
     }`});
   // Precompute open and closed positions for the almond, lid and liner. The
   // iris shader uses deformed coordinates, so the pupil never squashes flat.
   function animateSurface(mat,n,h,fn,flip,tracks=lids){
     const obj=patch(all,mat,n,h,(u,v)=>fn(u,v,0),false,flip);
     const geo=obj.geometry,p=geo.attributes.position,rest=p.array.slice(),delta=new Float32Array(rest.length);
     for(let j=0,k=0;j<=h;j++)for(let i=0;i<=n;i++){
       const pt=fn(i/n,j/h,1);
       for(let c=0;c<3;c++,k++)delta[k]=pt[c]-rest[k]
     }
     const normals=geo.attributes.normal;
     let last=0;
     tracks.push(b=>{
       if(last===b)return;last=b;
       for(let i=0;i<rest.length;i++)p.array[i]=rest[i]+b*delta[i];
       p.needsUpdate=true;if(normals&&mat!==iris)geo.computeVertexNormals()
     })
   }
   const brows=[];
   for(const s of [-1,1]){
     const eye=(u,v,b,d=0)=>{
       const q=2*u-1,x=54+35*q,k=pow(max(0,1-q*q),.725);
       const edge=-6+8*q,y=edge+k*mix(mix(-12.4,16.7,v),-4.3+.05*v,b);
       const z=front(x,y)+2.35+k*(10-4.1*((y-edge)/16.7)**2);
       return [s*x,y,z+d]
     };
     animateSurface(iris,28,8,eye,s<0);
     for(const upper of [1,0]){
       const sign=upper?1:-1;
       animateSurface(upper?jade:skin,28,5,(u,v,b)=>{
         const [x,y,z]=eye(u,upper,b);
         const q=2*u-1,k=pow(max(0,1-q*q),.72),a=eye(u,upper,0)[1],end=a+sign*(1.6+(upper?10:6.1)*k);
         const r=mix(y,end,v),offset=front(x,r)+.1;
         return [x,r,mix(z,offset,v)+k*sin(v*PI)*(upper?2.4:1.8)]
       },s*sign<0);
       animateSurface(upper?lash:hair,28,3,(u,v,b)=>{
         const [x,y,z]=eye(u,upper,b);
         const thickness=(upper?3.8+4.65*u:2.7)*pow(max(0,sin(PI*u)),.5)+.5;
         return [x,y+sign*(v-.421)*thickness,z+1.62+.7*sin(PI*v)-v*.55]
       },s*sign<0)
     }
     // Swept kohl at the outer corners and an inset fine gold lower curve.
     const wing=trace(s,[[84,3,5.2],[89,4,4],[97,8,2.8],[112,16,.86]]);
     wire(lash,wing,t=>.06+4.2*(1-t)**.76,17);
     for(let j=0;j<3;j++){
       const a=.8+.061*j;
       animateSurface(lash,7,2,(u,v,b)=>{
         const [x,y,z]=eye(a+(v-.5)*(.05-.047*u),1,b,1.46);
         return [x+s*(8+4*j)*u,y+u*u*(12-1.7*j),z+u*(7-4.6*j)]
       },s>0)
     }
     wire(gold,trace(s,[[33,-26],[46,-28],[62,-26.8],[81,-17],[98,-2]],1.27),t=>.09+1.25*sin(t*PI)**.53,21);
     wire(shade,trace(s,[[23,5],[39,18],[62,21],[89,19],[100,18]],1),t=>.03+1.04*sin(t*PI),22);
     const brow=new T.Group();all.add(brow);brows.push({brow,s});
     const arc=trace(s,[[15,29,1.9],[29,30,2.4],[55,39,2.8],[78,46,3],[98,42,2.3],[115,35,.24]]);
     wire(hair,arc,t=>.045+7.56*min(1,.05+t*12.46)*pow(max(0,1-t),.693),28,7,brow);
     for(let j=0;j<4;j++){
       const x=16+j*3,y=28+j*.38;
       wire(hair,trace(s,[[x,y-3,3.3],[x+.9,y+4,3.1],[x+5.8,y+7.7,.12]]),t=>.08+1.36*(1-t),7,5,brow)
     }
     merge(brow);
     // Project a lattice of small overlapping scales onto each cheekbone.
     for(let row=0;row<4;row++)for(let j=0;j<4-row;j++){
       const x=70+j*12+row*7,y=-35+j*6-row*10+(row===0?3:0);
       const w=5.8-.47*row;
       const point=(u,v)=>{
         const dx=(2*u-1)*w*(.025+.98*sin(PI*v)**.75),a=(v-.47)*2.22*w;
         return raised(s*(x+dx+.57*a),y+a-.39*dx,.99+1.72*sin(PI*u)*sin(PI*v))
       };
       patch(body,row===0&&j===2||row===2&&j===1?gold:(j+row)%3===0?scale:jade,6,6,point,false,s<0)
     }
     for(const [x,y,r] of [[53,-40,1.43],[61,-46,1.6],[67,-44,.92],[78,-61,1.84],[89,-75,1.25],[104,-45,1.74]]){
       orb(bright,raised(s*x,y,1),r,r,r*.68,6)
     }
     // Small scales follow the nose and brow line, never obscuring the eyes.
     for(let j=0;j<3;j++)orb(j===0?bright:scale,raised(s*(19+5*j),48+4*j,1),1.83,3,1,7,[.1,0,s*.46]);
   }

   // Cupped pinnae and hinged, weighted temple pendants.
   const ornaments=[];
   const facet=(parent,center,r,h,d)=>{
      const [x,y,z]=center;
      const point=new T.OctahedronGeometry(1);point.scale(r,h,d);point.translate(x,y,z);
      mesh(point,purple,parent);
      const table=new T.OctahedronGeometry(1);table.scale(r*.56,h*.56,d*.58);table.translate(x-.05*r,y+.07*h,z+.5*d);
      mesh(table,crystal,parent)
   };
   for(const s of [-1,1]){
     const earPts=[[124,2,23],[142,12,9],[165,25,-15],[180,36,-21],[178,16,-19],[170,-9,-14],[160,-34,-6],[150,-48,2],[138,-50,10],[126,-33,26]];
     const edge=new T.CatmullRomCurve3(earPts.map(([x,y,z])=>new V(s*x,y,z)),true);
     const ear=(u,v,d)=>{const p=edge.getPoint(u);return [mix(s*148,p.x,v),mix(-13,p.y,v),mix(-6,p.z,v)+d]};
     patch(body,skin,32,7,(u,v)=>ear(u,v,8*sin(PI*v)),true,s<0);
     patch(body,jade,32,5,(u,v)=>ear(u,v,-18*(1-v)),true,s>0);
     patch(body,jade,32,5,(u,v)=>ear(u,v*.72,8*sin(PI*v*.72)+.51),true,s<0);
     wire(skin,earPts.concat([earPts[0]]).map(([x,y,z])=>[s*x,y,z]),t=>2.4+1.6*sin(PI*t),36);
     wire(skin,[[137,-42,14],[146,-21,7],[155,-8,3],[168,11,-9],[177,26,-16]].map(([x,y,z])=>[s*x,y,z]),t=>.32+4*sin(PI*t),19);
     const hanger=new T.Group();all.add(hanger);hanger.position.set(s*146,-43,13);ornaments.push({hanger,s});
     orb(gold,hanger.position.toArray(),7,7,8,10);
     orb(purple,[s*146,-43,19],4.5,4.5,4,8);
     loops(hanger,gold,[0,-13,0],13,2.16,[0,s*.37,0],.69);
     loops(hanger,bright,[0,-29,0],4.56,1.42,[0,.2,0],.88);
     const setting=[[0,-31,0],[9,-48,0],[0,-67,0],[-9,-48,0],[0,-31,0]];
     wire(gold,setting,1.59,24,6,hanger);facet(hanger,[0,-48,0],8.1,16,6.1);
     ball(hanger,bright,[0,-67,0],[3.3,3.4,3.3],7);
     merge(hanger)
   }
   // Keep the fillet separate so it can be removed under the fitted helmet.
   merge(body);
   body=new T.Group();body.name='Amethyst fillet';all.add(body);
   // Hammered gold fillet, Greek meanders, paired palmettes and cut amethyst.
   function circlet(u,v,d=0){
     const a=(2*u-1)*1.44,z=abs(a),mid=85+12*sin(z*2.9)-18*z;
     const y=mid+v*(14+8*exp(-z*z/.105));
     const row=profile(shape,y),x=row[1]*sin(a);
     return [x+d*sin(a),y,front(x,y)+(d+3.2)*cos(a)]
   }
   patch(body,obsidian,68,5,(u,v)=>circlet(u,2*v-1,2));
   for(const i of [-1,1]){
     wire(gold,Array.from({length:44},(_,j)=>circlet(j/43,i,2.4)),3.15,66);
     wire(bright,Array.from({length:44},(_,j)=>circlet(j/43,i*.715,2.7)),.74,66,4)
   }
   for(const sign of [-1,1]){
     for(let j=0;j<5;j++){
       const x0=.221+j*.053;
       const glyph=[[0,-.47],[.86,-.47],[.86,.47],[.19,.47],[.19,-.057],[.55,-.057]];
       for(let k=1;k<glyph.length;k++){
         const a=glyph[k-1],b=glyph[k];
         wire(gold,[0,.5,1].map(t=>circlet(.5+sign*(x0+.053*mix(a[0],b[0],t)),mix(a[1],b[1],t),3.54)),1.48,3,5)
       }
     }
     for(let j=0;j<4;j++){
       const start=new V(4+8*j,62+5*j,142-2*j);
       const tip=new V([28,63,91,113][j],[152,141,125,107][j],[101,95,78,62][j]);
       const bend=new V(10+18*j,115-j,143-3.3*j);
       const leaf=(u,v,d=0)=>{
         const t=2*u-1;
         const p=new T.QuadraticBezierCurve3(start,bend,tip).getPoint(v);
         const w=(8+j*.25)*pow(max(0,sin(PI*v)),.81);
         const q=w*t;
         return [sign*(p.x+q),p.y-q*(.23+.24*j),p.z+w*(1-abs(t))*.61-.33*q+d]
       };
       patch(body,j%2?gold:bronze,4,11,leaf,false,sign<0);
       for(const i of [0,.5,1])wire(i===.5?bright:gold,Array.from({length:12},(_,k)=>leaf(i,k/11,.85)),i===.5?1.5:1.67,12,5)
     }
     for(let j=0;j<6;j++){
       const p=circlet(.5+sign*(.078+j*.023),-.963,4.9);p[1]-=3.4;
       orb(bright,p,2.2,2.5,2.2,6)
     }
   }
   // Reverse tapered backing fills the void between the curved band and bezel.
   orb(obsidian,[0,90,122],27,40,20,18,[-.324,0,0]);
   const outline=[[0,139,120],[15,113,139],[26,86,146],[15,64,149],[0,42,150],[-15,64,149],[-26,86,146],[-15,113,139],[0,139,120]];
   const outer=new T.CatmullRomCurve3(outline.slice(0,-1).map(a=>new V(...a)),true);
   const bezel=(u,v)=>outer.getPoint(u).lerp(new V(0,89,151),v).toArray();
   patch(body,bronze,48,6,bezel,true,false);
   wire(gold,outline,3.25,48,8);
   wire(bright,Array.from({length:33},(_,i)=>bezel(i/32,.226)),1.91,36,6);
   facet(body,[0,86,149],18,32,12);
   orb(bright,[0,44,152],5.4,5.4,4,9);
   orb(crystal,[0,43,155],2.8,2.8,2.8,8);
   wire(gold,[[0,130,126],[0,141,116],[0,155,104]],t=>4*(1-t)+1,10);
   merge(body);
   // A brief saccade precedes the narrowing lids. Lock the gaze on a threat
   // during a strike or casting gesture. All signals repeat at clip boundaries.
   return function express(clip,t,seconds,dt){
     const a=tau*t,blink=clip==='idle'?bell(t,.22,.232,.244,.269):clip==='wave'?bell(t,.73,.756,.765,.793):clip==='walk'?bell(t,.275,.316,.328,.393):0,
       glare=clip==='cast'?bell(t,.09,.41,.67,.88):0,
       attack=clip==='attack'?bell(t,.068,.24,.58,.921):0,
       narrow=clip==='guard'?bell(t,.07,.23,.72,.96):attack,
       move=clip==='run'||clip==='walk',lift=clip==='wave'?bell(t,.095,.31,.78,.937):0;
     const b=max(blink,.17*narrow+.031*(1-cos(a)));
     for(const lid of lids)lid(b);
     const snarl=clip==='attack'?bell(t,.24,.41,.51,.78):glare*.622;
     for(const act of movements)act(snarl);
     const peek=clip==='idle'?bell(t,.224,.249,.411,.452)-.57*bell(t,.732,.753,.855,.89):0;
     gaze.set(5.25*peek+1.36*sin(a)*(1-glare),1.4*peek+2.9*lift+1.4*glare+.5*sin(a*2));
     focus.value=1-.34*glare-.17*attack+.051*sin(a);
     fx.value=glare;
     for(const {brow,s} of brows)brow.position.y=s*1.54*sin(a)+2.81*glare+lift*(s>0?4:1)-2*narrow-1.73*blink;
     for(const {hanger,s} of ornaments){
       const sw=move?clip==='run'?.37:.2:.047;
       hanger.rotation.x=-.09-sw*sin(a*2-.72+s*.42)-.41*attack+.14*glare;
       hanger.rotation.z=.06*s+sw*.47*sin(a-.3)+.085*lift;
     }
   }
 }
 return {build}
})();
