// Air and water read the existing wind vector. Displacing the ripple field
// keeps it continuous when the wind turns. No change to wave heights or boats.
const Wind = (() => {
  const T=THREE, layers=new WeakMap();
  const drift=new T.Vector2(), direction=new T.Vector3();
  const amount={value:0}, offset={value:drift}, vector={value:direction};
  let previous=NaN, seed;
  function move(frame) {
    const now=Sea.t();
    const w=Weather.wind;
    const step=now-previous;
    if(seed!==World.seed || !Number.isFinite(previous)) {
      seed=World.seed;
      drift.set(0,0);
    } else if(step>0 && step<5) {
      const speed=3.65*Math.pow(clamp(w.k,.08,2.6),.82);
      drift.x+=w.x*speed*step;
      drift.y+=w.z*speed*step;
    }
    previous=now;
    direction.set(w.x,w.z,w.k);
    frame.windX=w.x;frame.windZ=w.z;frame.strength=w.k;
    frame.driftX=drift.x;frame.driftZ=drift.y;
    frame.time=now;
  }
  function prepare(strength) {
    const mesh=Sea.mesh, source=mesh?.material;
    if(!Sea.on || !mesh?.visible || !source?.isShaderMaterial)return null;
    let layer=layers.get(source);
    if(!layer) {
      const marker='vec3 N = normalize(vN + rip ';
      if(!source.fragmentShader.includes(marker))return null;
      const shader=source.fragmentShader.replace(marker,`
        vec2 waveSpace=p-airAdvection*.286;
        vec2 windRidge = vec2(
          sin(dot(waveSpace,vec2(7.4,2.2))+.58*sin(dot(waveSpace,vec2(-2.7,4.1)))),
          sin(dot(waveSpace,vec2(-1.6,6.1))+.71*cos(dot(waveSpace,vec2(2.1,2.8))))
        );
        vec2 swept=windRidge+airBreeze.xy*dot(windRidge,airBreeze.xy)*.68;
        rip2.xz=mix(rip2.xz, swept, min(.85,airAmount*(.3+.34*airBreeze.z)));
        rip.xz+=swept*airAmount*min(.71,.32*airBreeze.z);
      `+marker);
      const coated=new T.ShaderMaterial({
        name:source.name+' · wind',vertexShader:source.vertexShader,
        fragmentShader:'uniform vec2 airAdvection; uniform vec3 airBreeze; uniform float airAmount;\n'+shader,
        uniforms:{...source.uniforms,airAdvection:offset,airBreeze:vector,airAmount:amount},
        depthTest:source.depthTest,depthWrite:source.depthWrite,transparent:source.transparent,
        side:source.side,fog:source.fog,blending:source.blending,lights:source.lights,toneMapped:source.toneMapped
      });
      layer={mesh,source,coated};layers.set(source,layer);
      const clear=()=>{coated.dispose();layers.delete(source);source.removeEventListener('dispose',clear)};
      source.addEventListener('dispose',clear);
    }
    amount.value=strength;
    mesh.material=layer.coated;
    return layer;
  }
  function restore(layer){
    if(layer && layer.mesh.material===layer.coated)layer.mesh.material=layer.source;
  }
  return {move,prepare,restore};
})();
