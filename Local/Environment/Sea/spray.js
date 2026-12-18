// A short, world-space history of each stern. A turn leaves a curved wake,
// and an anchored vessel eventually loses every trace of its passage.
const Spindrift=(()=>{
  const T=THREE,{sin,cos,min,max,sqrt,abs,hypot}=Math,WL=SH.WL;
  const limit=3,rows=52,cols=11,drops=640;
  const fleet=new Map(),cloud=Array.from({length:drops},()=>({life:0}));
  let ribbon,jets,stream,beads,uniforms,clock,seed,cursor=0,active=false;
  let random=GX.rng(63891);
  function buffers(size){
    const g=new T.BufferGeometry();
    for(const name of ['position','wake']){
      const data=new T.BufferAttribute(new Float32Array(size*3),3);
      data.setUsage(T.DynamicDrawUsage);g.setAttribute(name,data);
    }
    return g;
  }
  function draw(g,num){
    for(const a of Object.values(g.attributes)){
      a.updateRange.offset=0;a.updateRange.count=num*3;
      if(num)a.needsUpdate=true;
    }
  }
  function init(){
    uniforms={salt:{value:GX.tex('detail')},foamLight:{value:new T.Color()},viewScale:{value:512},phase:{value:0}};
    stream=buffers(rows*cols*limit);beads=buffers(drops);
    const ndx=[];
    for(let i=0;i<rows*limit-1;i++)for(let j=0;j<cols-1;j++){
      const a=i*cols+j;ndx.push(a,a+cols,a+1,a+1,a+cols,a+cols+1);
    }
    stream.setIndex(ndx);
    const shared=`
      varying vec3 vBreak;
      varying vec2 wakeXZ;
      varying float attenuate;
      uniform vec3 foamLight;
      uniform float phase;
      uniform sampler2D salt;
    `;
    const vertex=shared+`
      attribute vec3 wake;uniform float viewScale;
      void main(){
        vBreak=wake;wakeXZ=position.xz;
        vec4 v=modelViewMatrix*vec4(position,1.);
        attenuate=1.-smoothstep(46.,85.,length(v.xyz));
        gl_Position=projectionMatrix*v;
        #ifdef JET
          gl_PointSize=clamp(wake.x*viewScale/max(1.,-v.z),1.,46.);
        #endif
      }
    `;
    const fragment=shared+`
      void main(){
        #ifdef JET
          vec2 uv=gl_PointCoord*2.-1.;
          float radius=dot(uv,uv);
          float a=(1.-smoothstep(.0,.98,radius))*vBreak.y;
          vec3 light=foamLight*(1.05+.28*vBreak.z);
        #else
          float age=vBreak.y;
          vec2 world=wakeXZ*.088+vec2(phase*.021,phase*.008);
          vec2 warp=texture2D(salt,world*.32).rg-.5;
          vec2 n=texture2D(salt,world+warp*.17).rg-.5;
          float flake=texture2D(salt,world*3.43+warp*.25+phase*.02).r;
          float crossway=abs(vBreak.x+.13*warp.y+.084*n.y);
          float center=1.-smoothstep(.04,.68,crossway*(1.+age));
          float trail=abs(crossway-.742-.062*warp.x-.025*sin(34.*age));
          float crest=(1.-smoothstep(.032,.208,trail))*(.9+.21*sin(42.*age+warp.x*6.));
          float spray=smoothstep(.21,.76,flake+.78*n.x+.41*warp.y);
          float bubbles=.24+.30*spray+.51*smoothstep(.41,.76,flake+.52*n.y);
          float a=(1.12*crest+.92*center+.044)*bubbles*vBreak.z*(1.-smoothstep(.8,1.,abs(vBreak.x)));
          a*=smoothstep(.0,.052,age)*(1.-smoothstep(.21,1.,age));
          vec3 light=foamLight*mix(vec3(.48,.86,.94),vec3(1.),.27+.56*spray+.15*crest)*1.2;
        #endif
        if(a*attenuate<.007)discard;
        gl_FragColor=vec4(light,min(.91,a*attenuate));
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }
    `;
    function shading(jet){
      return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,defines:jet?{JET:1}:{},
        uniforms,transparent:true,depthWrite:false,side:T.DoubleSide});
    }
    ribbon=new T.Mesh(stream,[shading(false)]);jets=new T.Points(beads,shading(true));
    ribbon.name='Trailing foam';jets.name='Bow spray';
    for(const mesh of [ribbon,jets]){
      mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=mesh===jets?4:3;scene.add(mesh);
    }
  }
  function reset(){
    fleet.clear();clock=undefined;cursor=0;random=GX.rng(63891);
    for(const d of cloud)d.life=0;
    if(ribbon)ribbon.visible=jets.visible=false;
  }
  function enable(on){active=on;if(!on)reset()}
  const pixel=new T.Vector2();
  function deposit(b,track,dt,t){
    const B=SH.BOATS[b.sp],L=B.len*.5,W=B.beam*.5;
    const w=Buoyancy.sample(b);
    const fx=sin(w.yaw),fz=cos(w.yaw),x=b.pos.x,z=b.pos.z;
    const v=max(0,b.vel.x*fx+b.vel.z*fz),speed=min(1,v/B.run);
    if((track.x-x)**2+(track.z-z)**2>36){track.count=0;track.prior=null;track.spray=0}
    track.x=x;track.z=z;
    // Emit in the hull's reference frame, then leave the drops ballistic.
    const impact=w.bow-w.y+sin(w.pitch)*L*.86;
    const climb=dt>0&&track.prior!=null?clamp((impact-track.prior)/dt,-3,3):0;
    track.prior=impact;
    const surge=clamp(.32*speed+.53*max(0,impact)+.28*max(0,climb),0,1.6);
    const force=min(1,speed*3)*surge;
    track.spray+=dt*force*(B.deck?258:72);
    while(track.spray>=1){
      track.spray--;
      const sign=random()<.5?-1:1;
      const p=cloud[cursor];cursor=(cursor+1)%drops;
      const l=L*(.972-random()*.155),width=B.deck?SH.hullHalfOf(b.sp,l):W*.64;
      const across=sign*(width*(.84+random()*.21)+.09);
      const side=sign*(.56+random()*1.77)*(.63+force*.83);
      const forward=v*(.29+random()*.48);
      const drift=Weather.wind;
      p.x=x+fx*l+fz*across;p.z=z+fz*l-fx*across;
      p.y=WL+OceanSurface.height(p.x,p.z,t)+.036;
      p.dx=fx*forward+fz*side+drift.x*.28*drift.k;
      p.dz=fz*forward-fx*side+drift.z*.28*drift.k;
      p.dy=(.8+random()*1.94)*(.64+force*.92)*(B.deck?1:.57);
      p.age=0;p.life=.12+2*p.dy/9.81;p.power=.38+random()*.56;
      p.size=(.035+.205*random()**2)*(B.deck?1:.66);
    }
    const at=G.time;
    const prev=track.samples[track.last],stern=L*.94;
    if(v<.18||prev&&track.count&&at-prev.time<.078)return;
    const k=(track.last+1)%rows,m=track.samples[k]??(track.samples[k]={});
    m.x=x-fx*stern;m.z=z-fz*stern;m.s=fx;m.c=fz;m.time=at;
    m.power=min(1,speed*1.5);m.w=W*.91;m.velocity=v;
    track.last=k;track.count=min(rows,track.count+1);
  }
  function update(){
    if(!active||!Sea.on||!Sea.mesh?.visible||G.camTarget.x>SH.DUN.x||(Net.dive||0)>.44){
      if(clock!==undefined)reset();return;
    }
    const now=G.time,t=Sea.t(),p=G.camTarget;
    if(seed!==World.seed||now<clock||now-clock>.25){reset();seed=World.seed}
    const dt=clock===undefined?0:now-clock;
    clock=now;
    for(const [b] of fleet)if(b.gone||b.fow||b.root?.visible===false||b.root?.parent!==scene||
       (b.pos.x-p.x)**2+(b.pos.z-p.z)**2>84**2)fleet.delete(b);
    for(const e of Net.chars.values()){
      const b=e.c;
      if(!b?.D?.boat||b.gone||b.fow||b.state==='dead'||!b.root.visible||b.root.parent!==scene||
         (b.pos.x-p.x)**2+(b.pos.z-p.z)**2>73**2)continue;
      let m=fleet.get(b);
      if(!m){
        if(fleet.size>=limit||hypot(b.vel.x,b.vel.z)<.18)continue;
        m={samples:[],last:-1,count:0,spray:0};fleet.set(b,m);
      }
      if(m.stamp!==now){deposit(b,m,dt,t);m.stamp=now}
    }
    if(!fleet.size){
      if(ribbon)ribbon.visible=jets.visible=false;
      return;
    }
    if(!ribbon)init();
    const tint=uniforms.foamLight.value;
    tint.copy(hemi.color).multiplyScalar(.73*hemi.intensity);
    // THREE.Color does not expose the vector helpers in older revisions.
    tint.r+=.62*sun.color.r*sun.intensity+.03;
    tint.g+=.68*sun.color.g*sun.intensity+.04;
    tint.b+=.73*sun.color.b*sun.intensity+.05;
    renderer.getDrawingBufferSize(pixel);
    uniforms.viewScale.value=pixel.y*camera.projectionMatrix.elements[5]*.5;
    uniforms.phase.value=now%4000;
    stream.clearGroups();
    let count=0;
    for(const [b,m] of fleet){
      const before=count;
      for(let i=0;i<m.count;i++){
        const q=m.samples[(m.last-i+rows)%rows],age=now-q.time;
        if(age>4.03){m.count=i;break}
        const reach=q.w*(1.+.19*age)+age*(.21+q.velocity*.248);
        for(let j=0;j<cols;j++){
          const u=2*j/(cols-1)-1,d=u*reach;
          const x=q.x+q.c*d,z=q.z-q.s*d,y=WL+OceanSurface.height(x,z,t)+.022;
          stream.attributes.position.setXYZ(count,x,y,z);
          stream.attributes.wake.setXYZ(count,u,age*.25,q.power*min(1,max(0,(WL-GH(x,z))*.9)));
          count++;
        }
      }
      // Disjoint index ranges stop two ships sharing a streak of foam.
      if(count-before>=cols*2)stream.addGroup(before/cols*(cols-1)*6,((count-before)/cols-1)*(cols-1)*6,0);
      if(m.count===0&&(m.stamp!==now||hypot(b.vel.x,b.vel.z)<.18))fleet.delete(b);
    }
    ribbon.visible=stream.groups.length>0;
    draw(stream,count);
    let n=0;
    for(const d of cloud)if(d.life>0){
      d.age+=dt;
      if(d.age>d.life){d.life=0;continue}
      const a=d.age,u=a/d.life,y=d.y+a*(d.dy-4.905*a);
      if(u>.45&&y<WL+OceanSurface.height(d.x+a*d.dx,d.z+a*d.dz,t)){d.life=0;continue}
      beads.attributes.position.setXYZ(n,d.x+a*d.dx,y,d.z+a*d.dz);
      beads.attributes.wake.setXYZ(n,d.size*(.83+.78*u),d.power*(1-u*u),u);
      n++;
    }
    draw(beads,n);beads.setDrawRange(0,n);jets.visible=n>0;
  }
  return {enable,update,reset};
})();
