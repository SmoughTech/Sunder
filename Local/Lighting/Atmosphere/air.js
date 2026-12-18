// Outdoor lighting layer. No weather events or random draws from the game.
// Sun visibility is integrated through the existing shadow volume. Clouds
// translate over the landscape in world space, independently of camera yaw.
const Air = (() => {
  const T=THREE;
  const f={hour:0,day:0,gold:0,noon:0,weather:0,moon:0,active:false,time:0,amount:1};
  const u=value=>({value});
  const uniforms={
    airNoise:u(null),airShade:u(null),
    airEye:u(new T.Vector3()),airWorld:u(new T.Matrix4()),airLight:u(new T.Matrix4()),
    airBeam:u(new T.Vector3()),airDrive:u(new T.Vector4()),airCycle:u(new T.Vector4()),
    airStorm:u(new T.Vector4()),airFront:u(new T.Vector4()),airStrength:u(0),
    ...RiverMist.uniforms
  };
  // Seamless, deterministic value noise, sampled at six octave scales in each
  // of three independent channels. Precompute so the shader takes few reads.
  function clouds(){
    const n=256, pixels=new Uint8Array(n*n*4);
    let s=0x33819e;
    const sample=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)-.5;
    for(let k=0;k<3;k++){
      const field=new Float32Array(n*n);
      for(let cells=4, gain=.76;cells<=128;cells*=2,gain*=.55) {
        const a=Float32Array.from({length:cells*cells},sample),mask=cells-1;
        for(let y=0;y<n;y++){
          const v=y*cells/n,low=(v|0)*cells,high=((v+1)&mask)*cells,b=ease(v%1);
          for(let x=0;x<n;x++){
            const q=x*cells/n,i=q|0,j=(i+1)&mask,t=ease(q%1);
            field[y*n+x]+=gain*lerp(lerp(a[low+i],a[low+j],t),lerp(a[high+i],a[high+j],t),b);
          }
        }
      }
      let avg=0, variance=0;
      for(const v of field)avg+=v/field.length;
      for(const v of field)variance+=(v-avg)**2/field.length;
      const scale=.18/Math.sqrt(variance);
      for(let i=0;i<field.length;i++){
        pixels[4*i+k]=Math.round(255*clamp(.5+(field[i]-avg)*scale,0,1));
        pixels[4*i+3]=255;
      }
    }
    const tex=new T.DataTexture(pixels,n,n,T.RGBAFormat);
    tex.name='Rolling cloud banks';
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  }
  const warm=new T.Color(0xffa24e),silver=new T.Color(0xcbe2ff),rain=new T.Color(0x8fadd5);
  const anchor=new T.Vector4();
  let edgeTime=-100,wet=false,edgeSeed,cloudTime=0;
  function setWeather(){
    // Sweep a wind-facing front through the area once when rain/snow arrives.
    // Lock its origin to the world so the player can move through the edge.
    const next=Weather.k!=='clear';
    if(edgeSeed!==World.seed||f.time<cloudTime) {
      edgeTime=-100;edgeSeed=World.seed;wet=next;
    }
    if(wet!==next){
      wet=next;edgeTime=f.time;
      anchor.set(G.camTarget.x,G.camTarget.z,f.windX,f.windZ);
    }
    cloudTime=f.time;
    const phase=clamp((f.time-edgeTime)/15,0,1);
    uniforms.airFront.value.copy(anchor);
    const rainLevel=clamp(Math.max(Weather.rain,Weather.snow,f.weather*1.6),0,1);
    const flash=Weather.flash||0;
    // Replace the stock double-step brightness with a continuous storm pulse.
    // Preserve the underlying event, thunder timer and precipitation state.
    const pulse=ease(flash/.77);
    if(flash>0) {
      const original=flash>.55||(flash>.2&&flash<.38)?1:.15;
      hemi.intensity+=.87*pulse*f.amount-1.6*original;
      // Invert just the native flash tint, preserving the original storm
      // colour, then use the same envelope for the sky, fog and reflections.
      const tint=(.31*pulse*f.amount-.45*original)/(1-.45*original);
      scene.background.lerp(Weather._bolt,tint);
      scene.fog.color.lerp(Weather._bolt,tint);
    }
    uniforms.airStorm.value.set(rainLevel,phase,wet?1:0,pulse);
    const wetLight=rainLevel*(1-f.gold*.4)*f.amount;
    hemi.color.lerp(rain,.19*wetLight);
    sun.intensity*=1-.16*wetLight;
  }
  function update(hour,enabled,amount){
    f.active=false;
    if(!Number.isFinite(hour))return;
    Wind.move(f);
    if(!enabled||Net.deck?.lvl===1||(Net.dive||0)>=.25)return;
    Object.assign(f,Sky.phase);
    f.active=true;f.hour=hour;f.amount=amount;
    // Season days increment at 20:30. Two seasons per cycle keeps the phase
    // continuous across spring/winter and midnight without a new server clock.
    const days=SH.SEASON_DAYS||6;
    const age=(Weather.season||0)*days+Math.max(0,Weather.day-1)+((hour+3.5)%24)/24;
    f.moon=.5+.5*Math.cos(Math.PI*(age-1.15)/days);
    setWeather();
    const moon=(1-f.day)*amount*(1-f.weather);
    const dawn=f.gold*f.day*(1-f.weather)*amount;
    sun.color.lerp(warm,.31*dawn).lerp(silver,moon*(.13+.46*f.moon));
    sun.intensity*=1+.24*dawn+moon*(f.moon*.69-.27);
    hemi.intensity*=1+moon*(.17*f.moon-.045);
    scene.fog.color.lerp(warm,.14*dawn);
    scene.fog.color.lerp(silver,.021*f.moon*moon);
  }
  function prepare(){
    uniforms.airStrength.value=f.active?f.amount:0;
    if(!f.active)return;
    noise();
    RiverMist.prepare(f);
    const shadow=renderer.shadowMap.enabled && !PerfTest.noShadow && sun.castShadow && sun.shadow.map;
    uniforms.airEye.value.setFromMatrixPosition(camera.matrixWorld);
    uniforms.airWorld.value.copy(camera.matrixWorld);
    uniforms.airShade.value=shadow?.texture||null;
    uniforms.airLight.value.copy(sun.shadow.matrix);
    uniforms.airBeam.value.subVectors(sun.position,sun.target.position).normalize();
    uniforms.airDrive.value.set(f.driftX,f.driftZ,Math.sin(f.time*.048),Math.cos(f.time*.037));
    uniforms.airCycle.value.set(f.moon,shadow?1:0,f.strength,clamp(G.zoom,.5,3.2));
  }
  function release(){
    uniforms.airNoise.value?.dispose();
    uniforms.airNoise.value=uniforms.airShade.value=null;
    RiverMist.release();
  }
  const glsl=`
    uniform vec3 airEye, airBeam;
    uniform mat4 airWorld, airLight;
    uniform sampler2D airNoise, airShade;
    uniform vec4 airDrive, airCycle, airStorm, airFront;
    uniform float airStrength;
    ${RiverMist.glsl}
    ${Shafts.glsl}
    vec2 cloudCover(vec3 world) {
      // Project at the height of the visible surface. A treetop enters a
      // shadow before the ground beneath it when the light is low.
      vec2 p=world.xz-world.y*airBeam.xz/max(.3,airBeam.y)-airDrive.xy;
      vec2 q=p*.00465+vec2(.56,.28);
      vec3 streak=texture2D(airNoise,q*1.47+airDrive.zw*.037).rgb;
      vec2 curl=q+.077*(streak.gb-.5);
      float density=texture2D(airNoise,curl).r*.83+streak.b*.17;
      float edge=airStorm.y;
      float front=0.;
      if(edge<1.){
        float d=dot(world.xz-airFront.xy,airFront.zw);
        float frontLine=mix(-53.,53.,edge)+13.*(streak.g-.5);
        front=(1.-smoothstep(-13.,13.,d-frontLine)) * smoothstep(0.,.14,edge)
             * (1.-smoothstep(.78,1.,edge)) * (airStorm.z*2.-1.);
      }
      float body=density+.095*airStorm.x+.15*front;
      return vec2(smoothstep(.43,.701,body),front);
    }
    vec3 outdoorAir(vec3 col,float z){
      vec3 ray=mat3(airWorld)*vec3((tex-.5)/proj,-1.);
      // Open water and rivers are transparent. Use the surface hit rather
      // than projecting the cloud field down onto an underwater bed.
      float distanceToSea=(airEye.y-(${SH.WL.toFixed(3)}))/max(.01,-ray.y);
      z=min(z,max(0.,distanceToSea));
      if(z<.1 || z>128.)return col;
      vec3 point=airEye+ray*z;
      float day=daylight.x, gold=daylight.y;
      float storm=airStorm.x,moon=airCycle.x,flash=airStorm.w;
      vec2 banks=cloudCover(point);
      float shadow=banks.x;
      float direct=day*smoothstep(.05,.66,daylight.w)*(1.-.91*storm);
      float sun=direct*(1.-.88*shadow);
      vec2 lightPath=inscatter(z);
      float sunlit=dot(lightPath,vec2(.66,.34));
      float emit=smoothstep(.67,.98,col.r)*smoothstep(.16,.45,col.r-col.b);
      float ambient=clamp(dot(col,vec3(.22,.68,.1))+.15,.15,1.);
      float amount=(.17+.095*ambient)*direct+.10*storm+.068*moon*(1.-day);
      // Cloud shade retains some sky fill and warm emissive light.
      vec3 shade=vec3(1.07,1.,.79)*(shadow*amount*(1.-emit*.8));
      vec3 lit=col*(1.-shade);
      lit+=vec3(.003,.009,.022)*shadow*day*(1.-.45*storm);
      lit*=1.-.068*banks.y;
      vec3 scatterColor=mix(vec3(1.,.944,.786),vec3(1.,.655,.292),gold);
      float through=smoothstep(.0,.79,1.-lightPath.x);
      float cone=smoothstep(.015,.98,sunlit);
      float scatter=cone*(.012+.038*gold+through*(.097+.21*gold))*sun;
      lit+=scatterColor*scatter*(1.-lit)*smoothstep(1.7,6.5,z);
      // Back-light the drizzle during the game's existing thunder event.
      if(storm>.01){
        float rainDepth=clamp(.058+.0025*z+.05*shadow,0.,.23)*storm;
        vec3 grey=mix(vec3(.18,.23,.31),vec3(.49,.575,.64),day);
        lit=mix(lit,grey,rainDepth);
        float arc=flash*(.36+.41*shadow+.23*sunlit);
        lit+=arc*vec3(.11,.15,.20)*(1.-lit);
      }
      lit=lowMist(lit,point,z,shadow,sun*sunlit);
      return mix(col,lit,airStrength*smoothstep(.48,1.92,z));
    }
  `;
  function noise(){return uniforms.airNoise.value??=clouds()}
  return {uniforms,glsl,update,prepare,release,frame:f,noise};
})();
