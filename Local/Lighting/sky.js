// The server clock and G.night still own time, gameplay, fires and encounters.
// Interpolate light energy and colour in linear space before weather attenuation.
const Sky = (() => {
  const C = hex => new THREE.Color(hex);
  const sky = [C(0x101b32), C(0xce8c71), C(0x98b5c6)];
  const haze = [C(0x233555), C(0xe3a482), C(0xafc4d2)];
  const air = [C(0x7793cf), C(0xadbefc), C(0xc3deff)];
  const earth = [C(0x252640), C(0x8c5345), C(0x826b50)];
  const key = [C(0x94b9fd), C(0xff9851), C(0xffefd6)];
  const direction = new THREE.Vector3();
  const phase = {day:1, gold:0, weather:0, noon:1};
  function allowed() {
    const p = me();
    // The lane, dungeons, blood moons and potion vision have their own cues.
    return !(p && (p.pos.x > SH.DUN.x || Lane.in(p.pos))) &&
      !Net.you?.bm && !Net.you?.fxs?.some(f => f[2] === 'nv');
  }
  function update(h) {
    const a = (h - 6) * Math.PI/12;
    const el = Math.sin(a);
    const day = ease((el+.215)/.37), noon = ease((el-.04)/.76);
    const gold = ease((el+.2)/.28) * (1-ease((el-.11)/.51));
    const weather = clamp(Weather.dark||0,0,1);
    phase.day=day; phase.gold=gold; phase.weather=weather; phase.noon=noon;

    // A continuous track avoids a jump in shadows when the key changes hands
    // at the horizon. A minimum altitude caps the length of low-angle shadows.
    const altitude=.34+.79*Math.sqrt(el*el+.005), theta=a+.24;
    const reach=Math.cos(altitude);
    direction.set(Math.cos(theta)*reach,Math.sin(altitude),Math.sin(theta)*reach);
    sun.position.copy(sun.target.position).addScaledVector(direction,48);
    sun.color.copy(key[0]).lerp(key[1],ease((el+.12)/.21)).lerp(key[2],ease((el-.06)/.66));
    sun.intensity=.48*(1-ease((el+.23)/.235)) + 1.37*ease((el+.094)/.502);
    hemi.color.copy(air[0]).lerp(air[1],day).lerp(air[2],noon);
    hemi.groundColor.copy(earth[0]).lerp(earth[1],day).lerp(earth[2],noon);
    hemi.intensity=.42+.30*day+.06*noon+weather*.13;
    scene.background.copy(sky[0]).lerp(sky[2],day).lerp(sky[1],gold*.85);
    scene.fog.color.copy(haze[0]).lerp(haze[2],day).lerp(haze[1],gold*.85);
  }
  function atmosphere() {
    // Native Fog measures forward camera depth. As the camera climbs, move
    // the clear zone with the player while maintaining the game's weather fog.
    const {day,gold,weather}=phase;
    const z = clamp(G.zoom||1,.5,3.2);
    const start=5.5+10.6*z;
    const strength=1-clamp(Weather.haze||0,0,1);
    scene.fog.near = Math.min(scene.fog.near, start*(.62+.38*strength));
    scene.fog.far = Math.min(scene.fog.far, start+63-9*gold-3*(1-day));
    renderer.toneMappingExposure=GFX.exposure*(1.025-.041*day+.13*gold+.04*weather);
  }
  return {allowed,update,atmosphere,phase};
})();

// Sunder's reflection probe contains one static sky, even after dark. Dim
// its indirect light as the sun sets, retaining the roughness mip layout and
// metal reflections. RGBE stores the common exponent separately in alpha.
// Only refresh this small copy when the irradiance meaningfully changes.
const SkyProbe = (() => {
  const T=THREE, pass=new T.Scene(), lens=new T.Camera();
  const gain=new T.Vector3(), last=new T.Vector3(-1,-1,-1);
  const u={probe:{value:null},energy:{value:last}};
  let target=null, disabled=false;
  function build(tex) {
    const {width,height}=tex.image;
    target=new T.WebGLRenderTarget(width,height,{
      encoding:tex.encoding,format:tex.format,type:tex.type,stencilBuffer:false,depthBuffer:false,
      generateMipmaps:false,minFilter:tex.minFilter,magFilter:tex.magFilter
    });
    target.texture.mapping=tex.mapping;
    target.texture.name='Outdoor sky irradiance';
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const m=new T.ShaderMaterial({
      uniforms:u, name:'Sunder · sky reflection', depthTest:false,depthWrite:false,
      blending:T.NoBlending,toneMapped:false,
      vertexShader:'varying vec2 uvSky; void main(){uvSky=.5+.5*position.xy; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 uvSky; uniform sampler2D probe; uniform vec3 energy; void main(){vec4 v=texture2D(probe,uvSky); gl_FragColor=vec4(v.rgb*energy,v.a);}'
    });
    const tri=new T.Mesh(geo,m);
    tri.frustumCulled=false;pass.add(tri);
    renderer.domElement.addEventListener('webglcontextrestored',()=>last.set(-1,-1,-1));
  }
  function tint(tex) {
    if(disabled || !tex || tex.mapping!==T.CubeUVReflectionMapping ||
        tex.encoding!==T.RGBEEncoding || renderer.getRenderTarget())return tex;
    const {day,weather,noon}=Sky.phase;
    gain.set(.245+day*.31+noon*.18,.36+day*.27+noon*.16,.63+day*.19+noon*.09);
    gain.multiplyScalar(1-weather*.13);
    if(u.probe.value===tex && last.distanceToSquared(gain)<.00006)return target.texture;
    const pending=renderer.shadowMap.needsUpdate;
    try {
      if(!target)build(tex);
      last.copy(gain);u.probe.value=tex;
      renderer.setRenderTarget(target);
      renderer.render(pass,lens);
      return target.texture;
    } catch(err) {
      disabled=true;target?.dispose();console.warn('Sky reflection unavailable',err.message);
      return tex;
    } finally {
      renderer.setRenderTarget(null);renderer.shadowMap.needsUpdate=pending;
    }
  }
  return {tint};
})();
