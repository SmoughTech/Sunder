'use strict';
window.GorgonCoil=(()=>{
 const T=THREE,V=T.Vector3,{PI,sin,cos,exp,sqrt,max,min,abs,pow}=Math,TAU=2*PI;
 const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
 const N=184,L=4.60,ds=L/N,top=.085,wid=40;
 const radius=s=>.19+.035*exp(-((s-.71)**2)/.22)-.176*(s/L)**2.82;
 const height=s=>radius(s)*.845;
 const spline=()=>Array.from({length:N+1},()=>new V());
 // Trace a periodic path once in world coordinates and index it by arc
 // length. Every belly scale arrives where the previous scale has been.
 // Only the linear forward term is removed in the stationary viewer.
 const resolution=768;
 function trail(distance,amp){
   const x=new Float64Array(resolution+1),z=new Float64Array(resolution+1);
   const turn=angle=>amp*(cos(angle)-.067*cos(3*angle));
   for(let j=1;j<=resolution;j++){
     const yaw=turn(TAU*(j-.5)/resolution);
     x[j]=x[j-1]+sin(yaw);
     z[j]=z[j-1]+cos(yaw)
   }
   const unit=distance/z[resolution],length=resolution*unit;
   for(let i=0;i<=resolution;i++){
     x[i]*=unit;z[i]=unit*z[i]-i*distance/resolution
   }
   function at(p,t,offset){
     const phase=t-offset/length,a=(phase-Math.floor(phase))*resolution,i=a|0,b=a-i;
     p.x=x[i]+(x[i+1]-x[i])*b;
     p.z=z[i]+(z[i+1]-z[i])*b-offset*distance/length-.345
   }
   return {turn,at,distance,length}
 }
 const walk=trail(1.92,.974),surge=trail(2.48,1.031);
 function glide(P,state,t,run){
   const gait=run?surge:walk,a=TAU*t;
   const count=run?43:46,r=run?.432:.46;
   const entry=count*ds,cycle=2*a-.73;
   const roll=state.roll=(run?.142:.09)*sin(a+.86);
   const pitch=state.pitch=(run?.286:.087)+(run?.037:.019)*cos(cycle);
   state.yaw=(run?.283:.214)*cos(a+1.29);
   // The fast gait arches the tail tip and leads with the shoulders.
   // All load-bearing belly plates still follow the same line on the floor.
   for(let i=count;i<=N;i++){
     const p=P[i],s=i*ds,q=s-entry;
     gait.at(p,t,q);
     const arch=.012*exp(-(((s-3.50)/.272)**4))+.011*exp(-(((s-4.24)/.151)**4));
     const tip=ease((s-3.86)/.74);
     const lift=tip*((run?.079:.048)+.031*cos(2*a-2.75*q));
     p.y=height(s)+sqrt(arch*arch+lift*lift)
   }
   // Build back from the first loaded ventral plate to the waist.
   // Bend into the path tangent and counterlean on the upper third of the
   // neck. Normalize each vertebra so the curve never pumps in length.
   let correction=0;
   for(let pass=0;pass<2;pass++){
     let forward=0;
     for(let i=count-1;i>=0;i--){
       const p=P[i],next=P[i+1],s=(i+.5)*ds;
       const tilt=min(PI*.5,(entry-s)/r);
       const lead=cos(tilt),rise=sin(tilt),neck=1-ease(s/.405);
       const angle=gait.turn(a+TAU*(forward+.5*ds*lead)/gait.length);
       const lateral=sin(PI*clamp((entry-s)/entry))**1.55;
       const x=lead*sin(angle)-neck*roll+correction*lateral;
       const z=lead*cos(angle)+neck*pitch+.035*lateral*cos(cycle);
       const inv=ds/sqrt(x*x+rise*rise+z*z);
       p.x=next.x+inv*x;p.y=next.y+inv*rise;p.z=next.z+inv*z;
       forward+=lead*ds;
     }
     if(!pass)correction=((run?.213:.162)*sin(a+1.172)-P[0].x)*1.75;
   }
   state.hip.set(P[0].x+top*roll,P[0].y-top,P[0].z-top*pitch)
 }
 function spine(){
  const positions=spline(),hip=new V(),delta=new V(),next=new V(),prev=new V();
  const pose={hip,yaw:0,pitch:0,roll:0};
  return {positions,pose,update};
  function update(clip,t){
   const a=TAU*t,wave=clip==='wave'?pulse(t,.01,.25,.73,.99):0;
   if(clip==='walk'||clip==='run'){glide(positions,pose,t,clip==='run');return}
   const jump=clip==='jump';
   const guard=clip==='guard'?pulse(t,.028,.23,.735,.981):0;
   const wind=clip==='attack'?pulse(t,.01,.312,.32,.485):0;
   const strike=clip==='attack'?pulse(t,.303,.479,.528,.938):0;
   const rise=clip==='cast'?pulse(t,.02,.317,.68,.996):0;
   const cast=clip==='cast'?pulse(t,.388,.567,.623,.933):0;
   const load=jump?pulse(t,.01,.132,.155,.243):0;
   const land=jump?pulse(t,.679,.767,.798,.996):0;
   const passed=jump?clamp((t-.23)/.49):0,flight=4*passed*(1-passed);
   const sway=sin(a-.55),breath=cos(a-.083);
   const h=1.03+.018*breath
     -.143*guard-.064*wind-.089*strike+.087*rise-.075*cast
     -.215*load-.19*land+.102*flight;
   const idleLean=.079*wind-.148*strike-.077*cast;
   // The upper trunk falls vertically, then rolls onto the ventral scutes
   // along a circular bend. Solve where that bend starts for fixed arc length.
   const rad=.456+.062*guard+.045*strike-.054*flight+.039*load;
   const arc=rad*PI*.5;
   let bend=h+top-height(1.29)-rad;
   for(let j=0;j<3;j++)bend=h+top-height(bend+arc)-rad;
   pose.yaw=.061*sway-.181*wind+.119*strike+.19*rise-.214*cast+.145*wave;
   const pitch=pose.pitch=.023*breath+.123*strike-.064*wind+.067*guard+.139*load+.117*land-.046*flight+.058*cast;
   const roll=pose.roll=.026*sway-.097*wave+.073*wind-.054*strike+.041*rise;
   const hop=.336*flight;
   hip.set(.046*sway-.058*wind+.068*strike+.03*wave,h+hop,
       .022*breath-idleLean-.042*guard+.069*flight);
   positions[0].set(hip.x-roll*top,hip.y+top,hip.z+pitch*top);
   for(let i=1;i<=N;i++){
    const p=positions[i],prev=positions[i-1],s=(i-.5)*ds;
    const tilt=clamp((s-bend)/arc)*PI*.5,v=sin(tilt);
    const curl=1-ease((s-.22)/.59);
    let heading;
    {
      const q=s-1.33;
      heading=-1.08+2.53*(s-.51)-.55*max(0,q)-1.77*max(0,s-3.12)-2.99*max(0,s-4.09);
      heading+=(1-.7*ease((s-.94)/1.47))*(.064*sin(a-s*.83)+.112*wind-.154*strike+.12*guard+.113*rise-.059*cast-.17*wave+.114*flight);
      heading+=ease((s-2.96)/1.6)*(.317*sin(a*2-2.6*s+.5)+.86*wave-.639*cast+.557*guard+.315*land);
    }
    const alongX=sin(heading)*v+roll*curl;
    const alongZ=-cos(heading)*v-pitch*curl;
    const next=i*ds,q=clamp((next-bend)/arc)*PI*.5;
    const y=hip.y+top-min(next,bend)-sin(q)*rad+(height(next)-height(bend+arc))*sin(q)**2;
    p.y=y;
    // The tapered tail rises from the floor in a restrained hook.
    if(next>bend+arc){
     const tip=ease((s-3.8)/.8);
     const lift=.18+.054*sin(a*2-1.33)+.133*guard+.201*wave+.103*cast;
     const airborne=max(0,hop-.133*flight*ease((s-1.62)/1.91));
     // The cuffs bear weight locally, keeping their gold edges above the floor.
     const rest=.012*exp(-(((next-3.50)/.272)**4))+.011*exp(-(((next-4.24)/.151)**4));
     const up=lift*tip+airborne;
     p.y=height(i*ds)+sqrt(rest*rest+up*up);
    }
    const advance=sqrt(max(0,ds*ds-(p.y-prev.y)**2));
    const f=ds+(advance/max(.001,v)-ds)*ease(v/.33);
    p.x=prev.x+f*alongX;p.z=prev.z+f*alongZ;
   }
   // The central ground coil braces against the floor. Absorb most of the
   // translation in the muscular upper third while leaving the tip free.
   delta.set(.856,0,-.177).sub(positions[93]);delta.y=0;
   for(let i=8;i<=N;i++)positions[i].addScaledVector(delta,.91*ease((i-8)/85));
   // A subtle lateral arch carries the hips into the belly without displacing
   // any planted rings of the tail.
   const arch=-.066+.034*sway+.021*wave;
   for(let i=4;i<50;i++){
     const w=sin((i-4)*PI/46)**2;
     positions[i].x+=w*arch;
     positions[i].z+=w*.038;
   }
   // Blend axial flexion across adjacent vertebrae near the load-bearing bend.
   for(let pass=0;pass<3;pass++){
    prev.copy(positions[0]);
    for(let i=1;i<62;i++){
      next.copy(positions[i]);
      positions[i].lerp(prev.add(positions[i+1]).multiplyScalar(.5),.51);
      prev.copy(next)
    }
   }
  }
 }
 

 // Single non-repeating atlas. Offset rows overlap like real scales, with the
 // chocolate seams recessed into a separate linear height field.
 let surface;
 function hide(){
  if(surface)return surface;
  const W=1024,H=4096,cols=26,rows=172,cw=W/cols,ch=H/rows;
  const canvas=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c.getContext('2d')};
  const g=canvas(),b=canvas();
  const rnd=GX.rng(4072),co=(x,y,z)=>'rgb('+[x,y,z].map(v=>min(255,max(0,Math.round(v)))).join(',')+')';
  const grad=(ctx,x,y,u,v,stops)=>{
   const a=ctx.createLinearGradient(x,y,u,v);
   for(const [t,c] of stops)a.addColorStop(t,c);
   return a
  };
  g.fillStyle='#042526';g.fillRect(0,0,W,H);
  b.fillStyle='#181818';b.fillRect(0,0,W,H);
  const relief=grad(b,0,-ch,0,ch*1.56,[[0,'#171717'],[.48,'#959595'],[.8,'#eeeeee'],[1,'#393939']]);
  const keel=grad(b,-cw*.42,0,cw*.42,0,[[0,'#191919'],[.37,'#909090'],[.51,'#e0e0e0'],[.65,'#909090'],[1,'#191919']]);
  const shield=new Path2D('M0 -31 C7 -30 18 -10 21 2 C21 15 10 29 0 34 C-10 29 -21 15 -21 2 C-18 -10 -7 -30 0 -31Z');
  const gleam=new Path2D('M-15 14 Q-8 29 0 31 Q6 28 12 21');
  for(let j=rows+2;j>=-2;j--)for(let i=-1;i<=cols+1;i++){
   const cell=i+(j&1)*.5,x=cell*cw,y=j*ch;
   if(abs(cell-cols*.5)<2)continue;
   const lateral=abs(cell-cols*.5),dorsal=cols*.5-lateral;
   const offset=.5+.5*sin(j*.143+1.24);
   const phase=abs(((j+303)%20)-10);
   const diamond=phase/7+abs(dorsal)/4.35;
   const ocellus=abs(((j+313)%20)-10)/5+abs(dorsal-4.5)/2.23;
   const lt=rnd()*.22+.88;
   let R=15+7*offset,G=98+57*offset,B=85+51*(1-offset);
   if(diamond<1.28||ocellus<1){
    R=13;G=43;B=49;
    if(diamond<.945||ocellus<.644){R=30;G=118;B=103}
    if(diamond<.69||ocellus<.428){R=11;G=52;B=47}
    if(diamond<.32||ocellus<.235){R=214;G=163;B=65}
    if((diamond>1&&diamond<1.2&&phase<5)||abs(ocellus-.85)<.12){R=195;G=141;B=57}
   }
   if(lateral<3.82){R=9;G=57;B=59}
   if(abs(lateral-3.5)<.16&&j%6>0){R=168;G=119;B=50}
   const tint=(v,shine=0)=>co(R*lt*v+shine,G*lt*v+shine,B*lt*v+shine*.82);
   g.save();g.translate(x,y);
   g.fillStyle=grad(g,0,-30,0,34,[[0,tint(.3)],[.52,tint(.72)],[.84,tint(1.08,6)],[1,tint(.78,12)]]);
   g.fill(shield);g.lineWidth=1.8;g.strokeStyle='#041f24c8';g.stroke(shield);
   g.strokeStyle='#d0e7bd57';g.lineWidth=1.34;g.stroke(gleam);
   g.beginPath();g.moveTo(-2,4);g.lineTo(.5,27);g.lineTo(2,12);g.fillStyle='#dbfde12d';g.fill();
   g.restore();
   b.save();b.translate(x,y);b.fillStyle=relief;b.fill(shield);
   b.globalAlpha=.34;b.fillStyle=keel;b.fill(shield);
   b.globalAlpha=1;b.strokeStyle='#191919';b.lineWidth=2;b.stroke(shield);b.restore()
  }
  const hw=2.74*cw;
  const plate=new Path2D();
  plate.moveTo(0,20);plate.bezierCurveTo(.36*hw,19,.81*hw,13,hw,-5);
  plate.bezierCurveTo(hw,-18,hw,-45,.94*hw,-70);
  plate.lineTo(-.94*hw,-70);plate.bezierCurveTo(-hw,-45,-hw,-18,-hw,-5);
  plate.bezierCurveTo(-.81*hw,13,-.36*hw,19,0,20);
  const rim=new Path2D();
  rim.moveTo(-hw,-5);rim.bezierCurveTo(-.81*hw,13,-.36*hw,19,0,20);
  rim.bezierCurveTo(.36*hw,19,.81*hw,13,hw,-5);
  for(let j=rows+3;j>=-2;j-=2){
   const y=j*ch;
   for(const ctx of [g,b]){
    const ink=ctx===g;
    ctx.save();ctx.translate(W/2,y);
    ctx.fillStyle=grad(ctx,-hw,0,hw,0,ink?
     [[0,'#65451f'],[.13,'#b68849'],[.34,'#e0b564'],[.64,'#eac27c'],[.87,'#bf904b'],[1,'#705329']]:
     [[0,'#555555'],[.12,'#afafaf'],[.87,'#afafaf'],[1,'#555555']]);
    ctx.fill(plate);ctx.strokeStyle=ink?'#5e3c26':'#131313';ctx.lineWidth=2;ctx.stroke(plate);
    for(const [w,col] of (ink?[[20,'#70432a3b'],[8,'#32201749'],[3,'#5c351c']]:[[18,'#888888'],[10,'#6d6d6d'],[4,'#232323']])){
     ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke(rim)
    }
    ctx.translate(0,-6);ctx.lineWidth=ink?2.2:6;ctx.strokeStyle=ink?'#fff6c389':'#eeeeee';ctx.stroke(rim);
    ctx.restore()
   }
  }
  const tex=ctx=>{const t=new T.CanvasTexture(ctx.canvas);t.anisotropy=6;t.wrapS=T.RepeatWrapping;return t};
  const map=tex(g);map.encoding=T.sRGBEncoding;
  surface=new T.MeshPhysicalMaterial({map,bumpMap:tex(b),bumpScale:.0024,metalness:.183,roughness:.376,clearcoat:.255,clearcoatRoughness:.396,vertexColors:true});
  return surface
 }
 function strips(count,width){
  const g=new T.BufferGeometry(),a=[],idx=[],stride=width+1;
  for(let j=0;j<=count;j++)for(let i=0;i<=width;i++){
   a.push(i/width,1-j/count);
   const n=j*stride+i;
   if(j<count&&i<width)idx.push(n,n+stride,n+1,n+1,n+stride,n+stride+1)
  }
  g.setIndex(idx);
  g.setAttribute('uv',new T.Float32BufferAttribute(a,2));
  for(const k of ['position','color'])g.setAttribute(k,new T.BufferAttribute(new Float32Array((count+1)*stride*3),3).setUsage(T.DynamicDrawUsage));
  return g
 }
 function shadow(root){
  // Soft occlusion follows actual contact through the off-centre slither.
  const g=strips(N,8),mat=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,color:0x010408});
  mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','diffuseColor.a *= vColor.r;')};
  const m=new T.Mesh(g,mat);m.name='Coil contact';m.frustumCulled=false;m.renderOrder=-2;
  root.add(m);const {position:pos,color}=g.attributes;
  return (P,X)=>{
   m.visible=window.LabScene?.stage?.children.some(o=>o.isMesh&&o.material?.isShadowMaterial&&o.visible)??true;
   if(!m.visible)return;
   for(let i=0;i<=N;i++){
    const p=P[i],x=X[i],r=radius(i*ds),lift=max(0,p.y-r*.845);
    const w=1.77*r+.088;
    const a=.88*exp(-lift*10)*ease((N-i)/4);
    for(let j=0;j<=8;j++){
     const u=(j-4)*.25,k=9*i+j;
     pos.setXYZ(k,p.x+u*w*x.x,.0007,p.z+u*w*x.z);color.setXYZ(k,a*(1-u*u)**3,1,1)
    }
   }
   pos.needsUpdate=color.needsUpdate=true
  }
 }


 function ornaments(root){
  const {paint,patch,ball,merge}=Celestial;
  const gold=paint(0xe3b156,.245,.81),pale=paint(0xffdf91,.29,.73);
  const bronze=paint(0x926029,.418,.75),ink=paint(0x25232b,.37,.61);
  const jewel=paint(0x942860,.226,.28,0x4a0e39,.5);
  const trim=[];
  for(const [k,w,rich] of [[136,.013],[140,.033,1],[144,.013],[168,.014],[171,.011]]){
   const g=new T.Group();root.add(g);g.name='Golden tail ring';
   const at=(a,z,l=0)=>{
    const r=radius(k*ds+z)+.004+l;
    const c=cos(a);
    return [r*sin(a),-r*(.934-.082*ease(-c))*c-.002,z]
   };
   patch(g,rich?ink:bronze,36,4,(u,v)=>at(TAU*u,(v*2-1)*w,.003*sin(PI*v)),true);
   for(const s of [-1,1])patch(g,gold,36,8,(u,v)=>at(TAU*u,s*w+.005*sin(v*TAU),.002+.005*cos(v*TAU)),true);
   if(rich)for(let j=0;j<12;j++){
    if(j===6)continue; // Smooth clasp under the ventral plates.
    const theta=TAU*j/12;
    patch(g,pale,12,6,(u,v)=>at(theta+(.21+.029*cos(v*TAU))*sin(u*TAU),.021*cos(u*TAU),.006+.003*sin(v*TAU)),true);
    ball(g,j%3===0?jewel:pale,at(theta,0,.007),j%3===0?[.012,.012,.015]:[.005,.005,.006],8)
   }
   merge(g);
   trim.push({g,k})
  }
  const mat=new T.Matrix4();
  return (P,X,B,D)=>{for(const {g,k} of trim){
    g.position.copy(P[k]);g.quaternion.setFromRotationMatrix(mat.makeBasis(X[k],B[k],D[k]))
   }}
 }
 function build(root){
  const curve=spine(),P=curve.positions,X=spline(),B=spline(),D=spline();
  const floor=shadow(root),bands=ornaments(root);
  const geometry=strips(N,wid),body=new T.Mesh(geometry,hide());
  body.castShadow=body.receiveShadow=true;body.frustumCulled=false;body.userData.dynamic=true;
  body.name='Emerald coils';root.add(body);
  const {position:pos,color,uv}=geometry.attributes,t=new V(),down=new V(0,-1,0);
  const rx=[],ry=[],span=[];
  let arclen=0;
  for(let i=0;i<=N;i++){if(i)arclen+=ds*pow(.19/radius(i*ds),.46);span.push(arclen)}
  for(let j=0;j<=wid;j++){
   const a=(j/wid-.5)*TAU;rx[j]=sin(a);ry[j]=cos(a)
  }
  for(let i=0;i<=N;i++)for(let j=0;j<=wid;j++)uv.setY(i*(wid+1)+j,1-span[i]/arclen);
  function pose(clip,phase,seconds,dt){
   curve.update(clip,phase);
   const {yaw}=curve.pose;
   for(let i=0;i<=N;i++){
    const p=P[i],d=D[i],x=X[i],b=B[i];
    d.subVectors(P[min(N,i+1)],P[max(0,i-1)]).normalize();
    const face=ease((d.y+1)*1.93);
    b.set(sin(yaw),0,cos(yaw)).lerp(down,face);
    x.crossVectors(b,d).normalize();b.crossVectors(d,x);
    // Tuck the top of the first four rings into the moving waist.
    const rad=i===N?.00012:radius(i*ds)-.043*(1-ease(i/4)),lateral=rad*1.013;
    const depth=rad*(.891+.043*face);
    for(let j=0;j<=wid;j++){
     const u=rx[j]*lateral,v=ry[j]*depth;
     const y=p.y+x.y*u+b.y*v;
     // Flatten the weight-bearing scutes on contact with the stage.
     const gap=max(0,y-.003),py=gap<.019?.003+gap*ease(gap/.019):gap+.003;
     const k=i*(wid+1)+j;
     pos.setXYZ(k,p.x+x.x*u+b.x*v,py,p.z+x.z*u+b.z*v);
     const dark=.515+.485*ease(py/(rad*.91));
     color.setXYZ(k,dark,dark,dark)
    }
   }
   pos.needsUpdate=color.needsUpdate=true;
   geometry.computeVertexNormals();
   const normal=geometry.attributes.normal;
   for(let i=0;i<=N;i++){
     const u=i*(wid+1),v=u+wid;
     t.fromBufferAttribute(normal,u);
     t.set(t.x+normal.getX(v),t.y+normal.getY(v),t.z+normal.getZ(v)).normalize();
     normal.setXYZ(u,t.x,t.y,t.z);normal.setXYZ(v,t.x,t.y,t.z)
   }
   normal.needsUpdate=true;
   bands(P,X,B,D);floor(P,X);
   return curve.pose
  }
  pose('idle',0,0,0);
  return {pose,positions:P,body}
 }
 return {build,distance:clip=>clip==='run'?surge.distance:clip==='walk'?walk.distance:0}
})();
