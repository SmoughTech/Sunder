// Two fixed, shared instance buffers. A contact is written once and the GPU
// handles the rest of its life, even after the animal has left view.
const WildSigns=(()=>{
  const T=THREE,{min,max,abs,sin,cos,PI}=Math;
  const patterns={horse:[0,.225,.245],cattle:[1,.206,.246],elk:[1,.176,.235],deer:[1,.128,.186],
    goat:[1,.112,.142],boar:[1,.162,.192],wolf:[2,.157,.179],fox:[2,.103,.126],
    snow_wolf:[2,.18,.206],ash_hound:[2,.176,.21],lion:[3,.183,.184],bear:[4,.265,.31],
    rabbit:[5,.066,.124],chicken:[6,.119,.139],lurker:[7,.186,.226]};
  function atlas(){
    const c=document.createElement('canvas');c.width=512;c.height=256;
    const g=c.getContext('2d');
    function pad(x,y,w,h,a=0){
      g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fill()
    }
    function cut(x,y,w,h,a){
      g.globalCompositeOperation='destination-out';pad(x,y,w,h,a);g.globalCompositeOperation='source-over'
    }
    for(let i=0;i<8;i++){
      g.setTransform(1,0,0,1,(i%4)*128+64,Math.floor(i/4)*128+64);
      if(i===0){
        pad(0,0,43,49);cut(0,15,31,41);pad(0,-8,24,28);
        pad(0,9,9,23);cut(0,32,4,17)
      }else if(i===1){
        for(const s of [-1,1]){
          pad(18*s,-5,13,39,.163*s);pad(21*s,4,15,26);
          pad(26*s,39,6,8,.33*s)
        }
      }else if(i===2||i===3||i===4){
        const n=i===4?5:4;
        pad(0,17,n===5?36:28,19);pad(0,4,16,14);
        for(const s of [-1,1])pad(15*s,26,13,12,.3*s);
        if(i===4)pad(1,32,24,16);
        for(let j=0;j<n;j++){
          const k=j-(n-1)/2,x=k*(n===5?19:22),y=-28+k*k*4;
          pad(x,y,9.1,i===3?12:13.5,-k*.2);
          if(i!==3)pad(x*.98,y-20,2.4,5.4,k*.11)
        }
      }else if(i===5){
        pad(0,13,24,32);for(let j=-1;j<=1;j++)pad(18*j,-23+7*abs(j),8,17)
      }else{
        const n=i===6?3:5;
        for(let j=0;j<n;j++){
          const a=(j-(n-1)/2)*(n===3?.8:.44);
          pad(24*sin(a),8-24*cos(a),n===3?4:6,29,a)
        }
        pad(0,12,n===3?6:24,14);pad(-6,26,4,18,.35)
      }
    }
    const tex=new T.CanvasTexture(c);tex.flipY=false;return tex;
  }
  let marks,puffs,material,now=0,last=-1,wet=0,seq=419;
  const counts={prints:0,splashes:0,dust:0,snow:0,mud:0,frost:0,embers:0};
  const point=new T.Vector3();
  function rand(){seq=Math.imul(1664525,seq)+1013904223|0;return (seq>>>0)/4294967296}
  function batch(n){
    const g=new T.InstancedBufferGeometry();
    g.setIndex([0,1,2,2,3,0]);
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    for(const name of ['start','params','drift','tint']){
      g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage))
    }
    const mesh=new T.Mesh(g,material);
    mesh.frustumCulled=false;mesh.name='Wilderness / '+(n===320?'Tracks':'Spray');
    mesh.visible=false;mesh.renderOrder=2;scene.add(mesh);
    return {mesh,g,n,i:0,total:0,end:0,dirty:false};
  }
  function init(){
    material=new T.ShaderMaterial({
      uniforms:{stamp:{value:atlas()},clock:{value:0},sunlight:{value:1}},
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        uniform float clock;
        attribute vec4 start,params,drift,tint;
        varying vec2 loc;varying vec4 colorA;varying float effect,age;
        void main(){
          float t=max(0.,clock-start.w);
          age=clamp(t/params.w,0.,1.);effect=params.z;loc=position.xy;
          vec3 root=start.xyz;
          vec2 size=params.xy;
          if(effect<9.){
            float s=sin(drift.z),c=cos(drift.z);
            if(effect>7.5)size*=.12+age*(1.88-age);
            vec2 d=loc*size*.5;
            vec2 off=vec2(c*d.x+s*d.y,c*d.y-s*d.x);
            root+=vec3(off.x,dot(off,drift.xy),off.y);
          }else root+=t*drift.xyz-vec3(0.,drift.w*t*t,0.);
          vec4 p=modelViewMatrix*vec4(root,1.);
          if(effect>8.5)p.xy+=loc*size*(effect>9.5?.22+age*.76:.5);
          colorA=tint;
          gl_Position=age>=1.?vec4(2.,2.,2.,1.):projectionMatrix*p;
        }
      `,
      fragmentShader:`
        uniform sampler2D stamp;
        uniform float sunlight;
        varying vec2 loc;varying vec4 colorA;varying float effect,age;
        void main(){
          vec3 c=colorA.rgb;
          float a=colorA.a,r=length(loc);
          if(effect<7.5){
            vec2 uv=(vec2(mod(effect,4.),floor(effect*.25))+vec2(.5)+loc*vec2(.49,-.49))*vec2(.25,.5);
            float core=texture2D(stamp,uv).a;
            float edge=texture2D(stamp,uv+vec2(.005,.012)).a;
            float lip=max(edge-core,0.)*.7;
            c=mix(c,vec3(.97,.93,.86),lip/(core+lip+.001));
            a*=(core+lip)*(1.-smoothstep(.37,1.,age));
          }else if(effect<8.5){
            a*=(1.-smoothstep(.03,.15,abs(r-.82+.044*sin(loc.x*18.)*cos(loc.y*9.))))*(1.-age);
          }else if(effect<9.5){
            a*=(1.-smoothstep(.3,1.,r))*(1.-age*age);
          }else{
            a*=pow(max(0.,1.-r*r),3.)*(1.-age)*smoothstep(0.,.08,age);
          }
          gl_FragColor=vec4(c*(c.g<.52&&c.r>.99?1.:sunlight),a);
        }
      `
    });
    marks=batch(320);puffs=batch(640)
  }
  function emit(pool,x,y,z,w,h,id,life,dx,dy,dz,g,r,b,c,alpha){
    const i=pool.i,A=pool.g.attributes;
    A.start.setXYZW(i,x,y,z,now);A.params.setXYZW(i,w,h,id,life);
    A.drift.setXYZW(i,dx,dy,dz,g);A.tint.setXYZW(i,r,b,c,alpha);
    pool.i=(i+1)%pool.n;pool.total=min(pool.total+1,pool.n);
    pool.end=max(pool.end,now+life);pool.dirty=true;
  }
  function contact(b,f,a){
    const {x,z}=a.point,y=GH(x,z),k=b.ks||1;
    if(abs(a.point.y-y)>.09&&a.point.y>SH.WL+.025)return;
    const [pattern,w,len]=patterns[b.sp],force=min(1,f.speed/6),scale=w*k/.2;
    const water=y<SH.WL+.006&&Sea.on&&Sea.mesh?.visible;
    let snow=false,mud=false,sand=false;
    if(water){
      const level=SH.WL+OceanSurface.height(x,z,Sea.t())+.026;
      const size=(.62+force*.56)*scale;
      emit(puffs,x,level,z,size,size,8,.57,0,0,0,0,.79,.94,1,.61);
      counts.splashes++
    }else{
      if(y<=SH.WL||SH.slopeAt(x,z)>.72)return;
      const biome=SH.BIOMES[SH.biomeAt(x,z)].id;
      snow=biome==='snow'||Weather.cover>.28;
      sand=biome==='tide'||SH.sandAt(x,z);
      mud=biome==='swamp'||SH.clayAt(x,z)||wet>.36;
      if(snow||sand||mud){
        const dx=(GH(x+.075,z)-GH(x-.075,z))/.15,dz=(GH(x,z+.075)-GH(x,z-.075))/.15;
        const life=snow?13-6*Weather.snow:sand?9:6;
        emit(marks,x,y+.015,z,w*k*a.side,len*k*(pattern===5&&a.front?.63:1),pattern,life,
          dx,dz,a.angle,0,snow?.17:sand?.27:.105,snow?.26:sand?.17:.062,snow?.37:sand?.09:.035,.59+.11*force);
        counts.prints++
      }
      if(f.speed<1.85||(!snow&&!mud&&(Weather.rain>.08||wet>.21)))return;
      if(!mud||snow||sand){
        const size=scale*(.27+.38*force);
        emit(puffs,x,y+.036,z,size,size*.84,10,.54,0,.31,0,.08,
          snow?.94:.85,snow?.96:.74,snow?1:.56,(.15+.24*force)*min(1,scale));
        if(snow)counts.snow++;else counts.dust++;
        if(!snow)return
      }else counts.mud++
    }
    const h=water?SH.WL+OceanSurface.height(x,z,Sea.t())+.03:y+.02;
    const n=Math.ceil((water?5:2)*scale*(.4+force));
    for(let i=0;i<n;i++){
      const u=rand()*2*PI,v=(.15+.73*rand())*(.4+force),vy=(.52+rand())*(.78+force)*min(1,scale+.12);
      const size=(.024+rand()*.046)*scale;
      emit(puffs,x,h,z,size,size*(water?1.53:1),9,vy*.217,cos(u)*v,vy,sin(u)*v,4.7,
        water?.79:snow?.94:.24,water?.94:snow?.98:.158,water||snow?1:.088,.77)
    }
  }
  function step(b,f,h){
    if(!h||G.camTarget.x>SH.DUN.x||Net.dive>.42||b.fall)return;
    if(!material)init();
    if(f.bite<.04)for(const a of f.feet)if(a.landed)contact(b,f,a);
    if(b.sp==='snow_wolf'&&f.time>=(f.nextFrost||0)){
      f.nextFrost=f.time+.078;
      if(sin(f.time*3.5+b.seed)<.28)return;
      point.copy(f.nose).multiplyScalar(b.ks||1).applyQuaternion(b.root.quaternion).add(b.root.position);
      emit(puffs,point.x,point.y,point.z,.44,.34,10,.72,sin(f.yaw)*.43+.11,.16+rand()*.09,cos(f.yaw)*.43,-.07,
        .74,.91,1,.48);counts.frost++
    }
    if(b.sp==='ash_hound'&&f.time>=(f.nextEmber||0)){
      f.nextEmber=f.time+.045+.083*rand();
      point.set(.16*(rand()-.5),b.D.bh*.93,b.D.len*(rand()-.53))
        .applyQuaternion(f.rotation).add(f.body).multiplyScalar(b.ks||1).applyQuaternion(b.root.quaternion).add(b.root.position);
      const size=.016+.022*rand();
      emit(puffs,point.x,point.y,point.z,size,size*1.45,9,.68,(rand()-.33)*.39,.42+.52*rand(),(rand()-.5)*.58,.28,
        1,.22+.28*rand(),.055,.99);counts.embers++
    }
  }
  function reset(){
    if(material){
      for(const pool of [marks,puffs]){
        scene.remove(pool.mesh);pool.g.dispose()
      }
      material.uniforms.stamp.value.dispose();material.dispose();material=marks=puffs=null
    }
    last=-1;now=0;wet=0;
    for(const k in counts)counts[k]=0
  }
  function update(){
    if(!material)return;
    if(G.time<last){reset();return}
    if(last>=0)now+=min(.25,G.time-last);
    last=G.time;wet=globalThis.PlayLighting?.status().wet||0;
    material.uniforms.clock.value=now;
    material.uniforms.sunlight.value=.34+.66*min(1,max(0,(sun.intensity-.14)*.94));
    for(const pool of [marks,puffs]){
      pool.mesh.visible=now<pool.end&&G.camTarget.x<SH.DUN.x;
      if(!pool.dirty)continue;
      pool.dirty=false;pool.g.instanceCount=pool.total;
      const A=pool.g.attributes;
      A.start.needsUpdate=A.params.needsUpdate=A.drift.needsUpdate=A.tint.needsUpdate=true
    }
  }
  return {step,reset,update,counts}
})();
