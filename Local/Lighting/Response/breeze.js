// Brush only the tips of the existing instanced tufts. A short trail of swept
// capsules keeps pressure continuous through turns and over grass tile seams.
const Breeze = (() => {
  const T=THREE, cadence=.105, count=11, touched=[];
  const points=Array.from({length:count},()=>new T.Vector4());
  const path=Array.from({length:count},()=>new T.Vector4());
  const bounds=new T.Vector4();
  // A short swept capsule under each of the five closest moving animals.
  // Use the already smoothed render velocity, including turns and stops.
  const limit=5, nearby=new Float32Array(limit);
  const trails=Array.from({length:limit},()=>new T.Vector4());
  const motion=Array.from({length:limit},()=>new T.Vector4());
  const animals={value:0};
  function gather(actor,p) {
    animals.value=0;
    const frame=globalThis.PlayEnvironment?.animalFrame;
    if(!frame || !Net.chars?.size)return;
    for(const e of Net.chars.values()){
      const b=e.c;
      if(!b?.sp || b===actor.mountC || b===actor.horse || e.asleep || b.fow ||
         b.gone || b.sleeping || !b.alive || !b.root?.visible || b.swimming)continue;
      const at=b.root.position,x=at.x-p.x,z=at.z-p.z,d=x*x+z*z;
      if(!(d<15*15) || (animals.value===limit && d>=nearby[limit-1]))continue;
      const r=frame(b);
      if(!r?.near || !(r.speed>.075) || r.rider===actor || Math.abs(G.time-r.time)>.22)continue;
      if(Math.abs(at.y-GH(at.x,at.z))>.28)continue; // bridges and raised pens
      const vx=r.velocity.x,vz=r.velocity.z,s=Math.hypot(vx,vz);
      if(!(s>.055))continue;
      let i=Math.min(animals.value,limit-1);
      while(i && d<nearby[i-1]){
        nearby[i]=nearby[i-1];
        trails[i].copy(trails[i-1]);motion[i].copy(motion[i-1]);i--;
      }
      if(animals.value<limit)animals.value++;
      nearby[i]=d;
      const size=b.ks||1,dx=vx/s,dz=vz/s;
      const width=.14+1.48*size*(b.D.bw||.095);
      const lag=Math.min(.59,s*.082),half=r.L*size*.26+lag;
      const press=clamp(.23+.7*width,.31,.67)*clamp((r.speed-.075)/1.14,0,1)*clamp((225-d)/98,0,1);
      trails[i].set(at.x-dx*lag,at.z-dz*lag,1/(width*width),press);
      motion[i].set(dx,dz,half,half+width+.33);
    }
  }
  function intersects(im,half){
    const p=im.position;
    if(Math.abs(p.x-bounds.x)<=half+bounds.z && Math.abs(p.z-bounds.y)<=half+bounds.w)return true;
    for(let i=0;i<animals.value;i++){
      const a=trails[i],d=half+motion[i].w;
      if(Math.abs(p.x-a.x)<=d && Math.abs(p.z-a.y)<=d)return true;
    }
    return false;
  }
  let stock, brushed, owner, seed, elapsed=0;
  function material(source) {
    if(stock===source)return brushed;
    brushed?.dispose();
    stock=source;
    const m=brushed=source.clone();
    m.name='Sunder · brushed grass';
    m.color=source.color;
    m.customProgramCacheKey=()=> 'sunder-brushed-grass-2';
    m.onBeforeCompile=(shader,r)=>{
      source.onBeforeCompile.call(source,shader,r);
      const at='mat3 gM = mat3(instanceMatrix);';
      if(!shader.vertexShader.includes(at))return;
      shader.uniforms.brushBounds={value:bounds};
      shader.uniforms.brushPath={value:path};
      shader.uniforms.animalCount=animals;
      shader.uniforms.animalTrail={value:trails};
      shader.uniforms.animalMotion={value:motion};
      shader.vertexShader=`uniform vec4 brushBounds, brushPath[${count}];
        uniform int animalCount;
        uniform vec4 animalTrail[${limit}], animalMotion[${limit}];
        `+shader.vertexShader.replace(at,at+`
        if(position.y>0. && all(lessThan(abs(gO.xz-brushBounds.xy),brushBounds.zw))){
          vec2 root=gO.xz+(gM*position).xz*.30;
          vec2 brush=vec2(0.);
          float press=0.;
          vec4 a=brushPath[0];
          for(int k=1;k<${count};k++){
            vec4 b=brushPath[k];
            vec2 segment=b.xy-a.xy;
            float len2=dot(segment,segment);
            float u=clamp(dot(root-a.xy,segment)/max(.00001,len2),0.,1.);
            vec4 p=mix(a,b,u);
            vec2 away=root-p.xy;
            float q=dot(away,away)/(p.w*p.w);
            float push=p.z*(1.-smoothstep(.015,1.,q));
            // Fan blades to either side and carry a little of the momentum
            // of the legs forward. Never add more force for repeated steps.
            vec2 impulse=away*inversesqrt(dot(away,away)+.009)
                         -.65*segment*inversesqrt(len2+.005);
            brush+=impulse*push*push;
            press=max(press,push);
            a=b;
          }
          float roll=press*press;
          vec2 direction=brush*inversesqrt(dot(brush,brush)+.004);
          gd=gd*(1.-press)+vec3(direction.x,0.,direction.y)*(position.y*gM[1].y*.85*press);
          transformed.y*=1.-.57*roll;
          vColor.xyz*=1.-.13*press;
        }
        if(position.y>0. && animalCount>0){
          float pressure=0.;
          vec2 sweep=vec2(0.);
          for(int j=0;j<${limit};j++){
            if(j>=animalCount)break;
            vec4 a=animalTrail[j], v=animalMotion[j];
            vec2 offset=gO.xz-a.xy;
            if(dot(offset,offset)>v.w*v.w)continue;
            offset+=(gM*position).xz*.30;
            float along=clamp(dot(offset,v.xy),-v.z,v.z);
            vec2 away=offset-v.xy*along;
            float push=a.w*(1.-smoothstep(.015,1.,dot(away,away)*a.z))*(.78+.22*along/v.z);
            if(push>pressure){
              pressure=push;
              sweep=away*inversesqrt(dot(away,away)+.01)+.39*v.xy;
            }
          }
          gd.xz+=sweep*(position.y*gM[1].y*.69*pressure);
          transformed.y*=1.-.45*pressure*pressure;
        }`);
    };
    return m;
  }
  function lean(f,pos) {
    const c=f.actor, riding=c.horse||c.mountC;
    const bulk=riding ? 1.35 : clamp((c.sc||1)*(c.wide||1),.77,1.42);
    const hovering=!riding && (c.body?.float || c.race==='djinn');
    const up=(c.airY||0)+Math.max(0,(c.groundY||0)-GH(pos.x,pos.z));
    const force=Net.deck || c.swimming || c.gone || c.hiddenFx || c.climbU>=0 ? 0 :
      clamp(1-(up-.035)*4,0,1)*(hovering ? .23 : .98);
    const head=points[0];
    if(!owner) {
      for(const p of points)p.set(pos.x,pos.z,0,.54*bulk);
      elapsed=0;
    } else elapsed+=f.dt;
    const pace=Math.hypot(head.x-pos.x,head.y-pos.z)/Math.max(.001,f.dt);
    const target=bulk*(.54+.20*clamp(pace/2,0,1));
    const width=head.w+(target-head.w)*(1-Math.exp(-f.dt*12));
    if(elapsed>=cadence) {
      elapsed-=cadence;
      for(let i=count-1;i>1;i--)points[i].copy(points[i-1]);
      const t=1-elapsed/f.dt;
      points[1].set(head.x+t*(pos.x-head.x),head.y+t*(pos.z-head.y),
        head.z+t*(force-head.z),head.w+t*(width-head.w));
    }
    head.set(pos.x,pos.z,force,width);
    if(!Grass.level || !Grass.mat)return;
    let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
    for(let i=0;i<count;i++) {
      const p=path[i].copy(points[i]);
      // Cubic release, independent of frame rate. Last sample is a zero tail.
      const age=i===0 ? 0 : Math.min(1,(i-1+elapsed/cadence)/(count-2));
      p.z*=1-age*age*(3-2*age);
      if(!p.z)continue;
      const d=p.w+.33;
      l=Math.min(l,p.x-d);r=Math.max(r,p.x+d);
      b=Math.min(b,p.y-d);t=Math.max(t,p.y+d);
    }
    gather(c,pos);
    if(l>r){
      if(!animals.value)return;
      bounds.set(0,0,-Grass.T,-Grass.T);
    }else bounds.set((l+r)*.5,(b+t)*.5,(r-l)*.5,(t-b)*.5);
    const half=Grass.T*.5;
    for(const {im} of Grass.tiles.values()) {
      if(!im || im.material!==Grass.mat || !intersects(im,half))continue;
      im.material=material(Grass.mat);
      touched.push(im);
    }
  }

  // A single dynamic batch of folded leaves and dry split blades. Autumn
  // leaves originate in real standing oak/birch crowns, never at the camera.
  const cap=16, litter=[], axis=new T.Vector3(), face=new T.Vector3(), side=new T.Vector3();
  const shape=[[-.52,0,0],[-.12,.53,1],[.28,.37,.45],[.52,0,.28],[.16,-.35,.6],[-.19,-.42,.91],[0,0,-.31]];
  let rand, timer=0, batch;
  function makeBatch(){
    const geo=new T.BufferGeometry(), indices=[];
    for(const name of ['position','color','normal'])geo.setAttribute(name,
      new T.BufferAttribute(new Float32Array(cap*shape.length*3),3).setUsage(T.DynamicDrawUsage));
    for(let i=0;i<cap;i++)for(let j=0;j<6;j++)indices.push(i*7+6,i*7+(j+1)%6,i*7+j);
    geo.setIndex(indices);
    const m=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
    batch=new T.Mesh(geo,m);
    batch.name=m.name='Sunder · windfall';
    batch.frustumCulled=false;
    batch.visible=false;
    batch.userData.noMerge=true;
  }
  function release(f,p,w) {
    const autumn=Weather.season===2;
    timer=(autumn ? .49+rand()*.54 : 1.1+rand()*1.7)/clamp(.55+w.k*.62,.6,1.45);
    if(Weather.season===3 || f.snow>.12 || f.rain>.75 || Net.deck || litter.length===cap)return;
    let tree=null;
    if(autumn) {
      let n=0;
      Col.near(p.x,p.z,12,o=>{
        const t=o.tree;
        if(t?.st==='stand' && (t.type==='oak'||t.type==='birch') &&
           (t.x-p.x)**2+(t.z-p.z)**2<144) {
          n++;
          if(rand()*n<1)tree=t;
        }
      });
    }
    if(!tree && (w.k<.54 || f.wet>.24 || !Grass.level || rand()<.22))return;
    const x=tree ? tree.x : p.x+rand()*11-5.5-w.x*3;
    const z=tree ? tree.z : p.z+rand()*11-5.5-w.z*3;
    if(!tree && (SH.BIOMES[SH.biomeAt(x,z)].grass<.5 || GH(x,z)<SH.WL+.27 || SH.settlementAt(x,z,2)))return;
    const n=tree && rand()<.5 ? 2 : 1;
    for(let i=0;i<n && litter.length<cap;i++) {
      const a=rand()*6.283, d=tree ? tree.h*(tree.type==='oak' ? .21 : .14) : .26;
      const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
      const floor=GH(px,pz), lift=tree ? tree.h*(.49+.22*rand()) : .26+.28*rand();
      const hue=rand();
      litter.push({x:px,z:pz,y:floor+lift,age:0,life:tree ? 6.5 : 1.8,phase:a,
        speed:.82+.53*rand(),leaf:!!tree,len:.14+rand()*.064,
        r:tree ? .48+.32*hue : .48,g:tree ? .10+.21*hue : .42,b:tree ? .018 : .14});
    }
  }
  function flutter(f,p) {
    const dt=f.dt,w=Weather.wind;
    timer-=dt;
    if(timer<=0)release(f,p,w);
    if(!litter.length)return;
    if(!batch)makeBatch();
    if(!batch.parent)scene.add(batch);
    const {position,normal,color}=batch.geometry.attributes;
    let k=0;
    for(let i=litter.length-1;i>=0;i--) {
      const q=litter[i];
      q.age+=dt;
      const phase=q.phase+q.age*q.speed*4.3, sway=Math.sin(phase);
      const drift=w.k*(q.leaf?1.45:2.8)*q.speed;
      q.x+=dt*(w.x*drift+w.z*sway*.68);
      q.z+=dt*(w.z*drift-w.x*sway*.68);
      q.y-=dt*(q.leaf ? .86*q.speed+.42*Math.sin(phase*1.9) : .046+.69*Math.sin(phase*1.3));
      const ground=Math.max(SH.WL,GH(q.x,q.z));
      const lift=q.y-ground;
      if(q.age>=q.life || lift<.02 || SH.settlementAt(q.x,q.z,0)) {
        litter.splice(i,1);continue;
      }
      const span=q.len*clamp(Math.min(q.age,q.life-q.age,lift)*4,0,1);
      const width=span*(q.leaf ? .69 : .157);
      const roll=phase*.67+.46*sway, lean=.79*sway;
      axis.set(Math.cos(roll),lean,Math.sin(roll)).normalize();
      side.set(-axis.z,.89*Math.cos(phase*1.38),axis.x).normalize();
      face.crossVectors(axis,side).normalize();
      side.crossVectors(face,axis);
      for(const [a,b,c] of shape) {
        const x=span*a,z=width*b,y=c*width*.13;
        position.setXYZ(k,q.x+axis.x*x+side.x*z+face.x*y,q.y+axis.y*x+side.y*z+face.y*y,q.z+axis.z*x+side.z*z+face.z*y);
        normal.setXYZ(k,face.x,face.y,face.z);
        const h=.84+b*.26+a*.2;
        color.setXYZ(k++,q.r*h,q.g*h,q.b*h);
      }
    }
    batch.visible=k>0;
    batch.geometry.setDrawRange(0,litter.length*18);
    position.needsUpdate=color.needsUpdate=normal.needsUpdate=true;
  }
  function restore() {
    for(const im of touched)if(im.material===brushed)im.material=stock;
    touched.length=0;
    if(batch)batch.visible=false;
  }
  function hide() {
    restore();
    if(batch?.parent)batch.parent.remove(batch);
    owner=null;litter.length=0;timer=0;
  }
  function update(f) {
    restore();
    const p=f.actor?.pos;
    if(!p || !Number.isFinite(p.x+p.z) || f.seed==null){hide();return}
    if(owner!==f.actor || seed!==f.seed || Math.hypot(points[0].x-p.x,points[0].y-p.z)>3) {
      hide();seed=f.seed;
      rand=GX.rng(seed^0xc428d1);
    }
    lean(f,p);
    owner=f.actor;
    flutter(f,p);
  }
  return {update,hide,restore};
})();
