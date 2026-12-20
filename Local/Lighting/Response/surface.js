// Transient material substitutions during the world draw only. The inventory,
// original world assets, shadow animation and cutaway controls keep their own
// materials. Only architecture and ground receive water or snow.
const Surface=(()=>{
  const T=THREE, coats=new WeakMap(), moved=[],originals=[], townPieces=[];
  let lastTown, lastSeed, next=0, originX=NaN, originZ=NaN,lastCount=-1,lastRoof=-1;
  const uniforms={rainPlaza:{value:new T.Vector4()}};
  function put(o,type){
    const m=o?.material;
    if(!o?.visible||!m?.isMeshStandardMaterial||m.userData.noSnow||m.metalness>.3)return;
    let variants=coats.get(m);
    if(!variants){
      variants={};coats.set(m,variants);
      const clean=()=>{
        for(const layer of Object.values(variants))layer.dispose();
        m.removeEventListener('dispose',clean);
        coats.delete(m);
      };
      m.addEventListener('dispose',clean);
    }
    let layer=variants[type];
    if(!layer)layer=variants[type]=Glaze.coat(m,type);
    if(layer.map!==m.map||layer.normalMap!==m.normalMap||layer.transparent!==m.transparent){
      layer.map=m.map;layer.normalMap=m.normalMap;layer.transparent=m.transparent;layer.needsUpdate=true;
    }
    layer.color.copy(m.color);
    layer.normalScale.copy(m.normalScale);
    layer.roughness=m.roughness;layer.opacity=m.opacity;
    layer.depthWrite=m.depthWrite;
    moved.push(o);originals.push(m);o.material=layer;
  }
  function collect(f,place){
    const p=G.camTarget;
    if(place===lastTown && f.seed===lastSeed && Math.abs(p.x-originX)<12 &&
       Math.abs(p.z-originZ)<12 && Structs.map.size===lastCount && RoofShape.revision===lastRoof && f.time<next && f.time>next-2)return;
    lastSeed=f.seed;lastTown=place;next=f.time+1.5;originX=p.x;originZ=p.z;lastCount=Structs.map.size;lastRoof=RoofShape.revision;
    townPieces.length=0;
    const target=(o,type)=>{if(o.isMesh&&o.material?.isMeshStandardMaterial)townPieces.push({o,type})};
    if(place){
      const {cx,cz,half}=place;
      const walls=new Set();
      for(const {mats,box:b} of Town.faders)if(Math.abs(b.x0-cx)<half+8&&Math.abs(b.z0-cz)<half+8)
        for(const m of mats)walls.add(m);
      for(const r of Town.roofs)if(place.houses.includes(r.h))
        for(const o of r.roof.children)target(o,'roof');
      for(const o of scene.children){
        if(walls.has(o.material)){target(o,'solid');continue}
        if(o.name==='Greenmeadow stone well'){target(o,'solid');continue}
        if(Math.abs(o.position.x-cx)>.001||Math.abs(o.position.z-cz)>.001)continue;
        if(o.name==='Gateworks')for(const part of o.children)target(part,'solid');
        for(const sheet of o.children)if(sheet.name.startsWith('Paving · '))target(sheet,'paving');
        const shape=o.geometry?.parameters;
        if(!shape||!o.material?.map)continue;
        if(shape.radius===5.6||shape.width===4.6&&shape.height===2*half+14)target(o,'paving');
        else if(Math.abs(shape.radius-half-.6)<.01)target(o,'earth');
      }
    }
    for(const s of Structs.map.values()){
      const b=SH.BUILDS[s.type];
      if(!s.built || !(s.piece||b?.pal||SH.TOWERS[s.type]||s.type==='dock') ||
          Math.abs(p.x-s.x)>74||Math.abs(p.z-s.z)>74)continue;
      if(!/roof|wall|window|fence|doorway|gate|floor|pal|dock|tower|steps/.test(b?.shape||s.type))continue;
      s.obj.traverse(o=>target(o,s.house||b?.shape==='roof'?'roof':'solid'));
    }
  }
  // Retain the native particle positions, lengths and wind. Feather individual
  // drops, fade streaks next to the lens and clip their feet beneath eaves.
  const streaks=new T.ShaderMaterial({
    name:'Sunder · rain against glass and stone',
    uniforms:{...Catchment.uniforms, daylightRain:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 worldRain;
      varying float tip,brightness;
      void main(){
        worldRain=position;
        tip=float(gl_VertexID%2);
        vec4 p=modelViewMatrix*vec4(position,1.);
        float seed=fract(float(gl_VertexID/2)*.754877);
        brightness=(.48+.52*seed)*smoothstep(1.4,8.,-p.z)*(1.-smoothstep(36.,76.,-p.z)*.43);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec2 daylightRain;
      varying vec3 worldRain;
      varying float tip,brightness;
      ${Catchment.glsl}
      void main(){
        float a=(1.-tip*.92)*brightness*rainfallAt(worldRain).x;
        vec3 color=mix(vec3(.50,.64,.81),vec3(.75,.84,.93),daylightRain.y);
        gl_FragColor=vec4(color,a*(.22+.39*daylightRain.x));
      }`
  });
  function prepare(f){
    uniforms.rainPlaza.value.w=0;
    if(f.wet<.001 && f.rain<.01 && f.snow<.001)return;
    Glaze.update(f);
    const p=G.camTarget;
    const near=t=>Math.abs(t.cx-p.x)<t.half+74 && Math.abs(t.cz-p.z)<t.half+74;
    const place=near(TOWN)?TOWN:FORTS_C.find(near);
    if(place && f.pool>.01)uniforms.rainPlaza.value.set(place.cx,place.cz,place.half+9,f.pool);
    collect(f,place);
    for(const ch of World.chunks.values())put(ch.ground,'terrain');
    globalThis.PlayEnvironment?.weather?.(put);
    for(const o of Rocks.meshes)if(o.count)put(o,'solid');
    for(const {o,type} of townPieces)put(o,type);
    if(Weather.rainM?.visible&&f.rain>.01){
      streaks.uniforms.daylightRain.value.set(f.rain,f.day);
      moved.push(Weather.rainM);originals.push(Weather.rainM.material);Weather.rainM.material=streaks;
    }
  }
  function restore(){
    for(let i=moved.length-1;i>=0;i--)moved[i].material=originals[i];
    moved.length=originals.length=0;
  }
  function hide(){
    uniforms.rainPlaza.value.w=0;
    lastSeed=null;townPieces.length=0;
  }
  // Trace a reflected ray in the existing scene depth. A sky fallback is
  // already in the wet material, so an offscreen or uncertain hit fades out.
  const glsl=`
    uniform vec4 rainPlaza;
    vec3 rainMirror(vec3 col,float z,float mask) {
      vec3 v=vec3((tex-.5)/proj,-1.);
      vec3 p=airEye+mat3(airWorld)*v*z;
      if(abs(p.y-.006)>.027 || length(p.xz-rainPlaza.xy)>rainPlaza.z || z>70.)return col;
      vec3 up=vec3(0.,1.,0.)*mat3(airWorld);
      vec3 r=reflect(normalize(v),up);
      float last=.04;
      for(int i=0;i<13;i++){
        float t=.16+float(i)*(.135+float(i)*.043);
        vec3 w=v*z+t*r;
        vec2 q=.5+proj*w.xy/(-w.z);
        if(min(q.x,q.y)<.0 ||max(q.x,q.y)>1.)break;
        float d=-w.z-depth(q);
        if(d>0.){
          float a=last,b=t;
          for(int j=0;j<3;j++){
            float m=.5*(a+b);w=v*z+m*r;
            q=.5+proj*w.xy/(-w.z);
            d=-w.z-depth(q);
            if(d>0.)b=m;else a=m;
          }
          vec2 border=min(q,1.-q);
          float confidence=(1.-smoothstep(.07,.58,abs(d)))*smoothstep(.0,.08,min(border.x,border.y));
          float blend=confidence*mask*.41*(1.-smoothstep(3.8,8.,b));
          vec3 hit=(texture2D(image,q).rgb*2.+texture2D(image,q+pixel*1.4).rgb+texture2D(image,q-pixel*1.4).rgb)*.25;
          return mix(col,hit*vec3(.89,.935,.99),blend*(1.-smoothstep(.12,.52,col.r-col.b)));
        }
        last=t;
      }
      return col;
    }`;
  return {uniforms,glsl,prepare,restore,hide};
})();
