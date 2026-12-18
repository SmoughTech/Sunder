// Surface shading runs only on selected outdoor materials. Rain fills the
// lowest grooves first. Normal maps, masonry joints and grain stay visible
// through a thin film. The alpha channel of opaque plaza paving is free in
// the intermediate target and carries the water mask to the reflection pass.
const Glaze=(()=>{
  const T=THREE, sources=Array.from({length:12},()=>new T.Vector4());
  const uniforms={
    ...Catchment.uniforms,
    rainNoise:{value:null}, rainWeather:{value:new T.Vector4()}, rainSky:{value:new T.Color()},
    rainSources:{value:sources},rainCount:{value:0}
  };
  const u=uniforms;
  function update(f){
    Catchment.update(f);
    u.rainNoise.value=Air.noise();
    u.rainWeather.value.set(f.wet,f.pool,f.rain,f.snow);
    u.rainSky.value.copy(scene.background).convertLinearToSRGB();
    let n=0;
    for(const l of Lights.pool)if(l.intensity>.01 && n<8){
      const p=l.position;
      sources[n++].set(p.x,p.y,p.z,clamp(l.intensity*.69,0,1.55));
    }
    for(const l of Hearth.lights){
      if(n>=12)break;
      if(l.power>.01)sources[n++].set(l.x,l.y,l.z,l.power*.7);
    }
    u.rainCount.value=n;
    u.rainTime.value=f.time%2048;
  }
  u.rainTime={value:0};
  const header=`
    uniform sampler2D rainNoise;
    uniform vec4 rainWeather;
    uniform vec3 rainSky;
    uniform float rainTime;
    uniform vec4 rainSources[12];
    uniform int rainCount;
    ${Catchment.glsl}
    // Birth, expansion and decay are continuous in two staggered grids.
    // The long period of the clock is an integer number of cycles for both.
    vec2 dropWave(vec2 q,float t) {
      vec2 tile=floor(q);
      vec3 seed=texture2D(rainNoise,(tile+.5)*.209,-6.).rgb;
      float age=fract(t+seed.b*6.1);
      vec2 d=fract(q)-.5-.36*(seed.rg-.5);
      float r=length(d);
      float v=(r-.047-age*.30)*29.;
      float a=(1.-age)*(1.-age)*smoothstep(0.,.095,age)*smoothstep(.18,.54,seed.g);
      return vec2(v*exp(-v*v*.72),exp(-v*v*1.3))*a;
    }
  `;
  const weather=`
    vec3 rainP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 rainN=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz);
    float rainUp=max(0.,rainN.y);
    vec2 rq=rainP.xz+vec2(.173,.536)*rainP.y;
    vec3 wide=texture2D(rainNoise,rq*.063).rgb;
    vec3 closeGrain=texture2D(rainNoise,rq*.291).rgb;
    float fine=texture2D(rainNoise,rq*.87).b;
    float grain=.53*wide.b+.30*closeGrain.g+.17*fine;
    float rainFar=1.-smoothstep(50.,97.,vViewPosition.z);
    vec2 relief=rainfallAt(rainP);
    float openSky=relief.x;
    #ifdef RAIN_ROOF
      openSky=1.;
    #endif
    float soak=rainWeather.x*openSky*rainFar*(1.-.89*rainWeather.w);
    soak=clamp(soak*(1.18+.62*(grain-.5))-.065,0.,1.);
    #ifdef RAIN_TERRAIN
      soak*=smoothstep(${(SH.WL+.025).toFixed(3)},${(SH.WL+.35).toFixed(3)},rainP.y);
    #else
      float drift=grain+.17*(wide.r-.5);
      float settle=rainWeather.w*openSky;
      float cover=smoothstep(.57,1.04,drift*.65+settle*.77)*smoothstep(.23,.83,rainUp)*smoothstep(.01,.13,settle);
      float stoneL=dot(diffuseColor.rgb,vec3(.23,.65,.12));
      #ifdef RAIN_ROAD
        // Raised stones shed snow before the joints. Leave the design of
        // the plaza legible even when neighbouring ground is buried.
        float crest=smoothstep(.084,.31,stoneL);
        cover*=.83-.26*crest-.14*wide.g;
      #endif
      #ifdef RAIN_TRAIL
        // Snow fills loose earth first. Polished crests and the two wheel
        // cuts keep just enough contrast to follow the road in a whiteout.
        cover*=.95-.11*wide.g-.16*smoothstep(.006,.033,abs(trHeight));
      #endif
      #ifdef RAIN_GROUND
      if(cover>.01){
        float thaw=0.;
        for(int j=0;j<8;j++){
          if(j>=rainCount)break;
          vec3 source=rainSources[j].xyz-rainP;
          thaw+=rainSources[j].w*max(0.,1.-dot(source,source)*.14);
        }
        cover*=1.-min(.56,.48*thaw);
      }
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.515,.566,.64)*(.64+.57*sqrt(stoneL)+.2*grain),cover);
    #endif
    float pond=0.;
    float roughFilm=0.;
    #ifdef RAIN_GROUND
      float level=.46*wide.r+.25*closeGrain.r+.15*closeGrain.b+.08*fine+.06*grain;
      float pores=dot(diffuseColor.rgb,vec3(.3,.6,.1));
      #ifdef RAIN_TRAIL
        // Water collects in the wheel ruts before it spreads across the bed.
        level+=clamp(5.9*trHeight,-.163,.09);
      #endif
      #ifdef RAIN_ROAD
        level+=clamp((pores-.19)*.38,-.06,.052);
        float catchment=.38;
      #else
        float catchment=.327+.28*(relief.y-.5);
      #endif
      float edge=catchment-.29*(1.-rainWeather.y)-level;
      float groundFlat=smoothstep(.989,.9995,rainUp);
      float depthFactor=smoothstep(.02,.22,rainWeather.y)*groundFlat*soak;
      float aa=.012+min(.075,.46*fwidth(edge));
      pond=smoothstep(-aa,aa,edge)*depthFactor;
      float tide=smoothstep(-.065,-.01,edge)*depthFactor;
      diffuseColor.rgb*=1.-.18*tide;
      roughFilm=soak*(.45+.55*grain);
      #ifdef RAIN_TERRAIN
        roughFilm*=.23;
      #endif
      diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.5,.53),soak);
      roughnessFactor=mix(roughnessFactor,.49,roughFilm);
      roughnessFactor=mix(roughnessFactor,.30,pond);
    #else
      float damp=soak*(.48+.52*rainUp);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.58,.62),damp);
      roughnessFactor=mix(roughnessFactor,.53,damp);
    #endif
  `;
  const glints=`
    #ifdef RAIN_GROUND
    if(soak>.01){
      vec3 eye=cameraPosition-rainP;
      vec3 view=normalize(eye);
      float fres=pow(1.-max(view.y,0.),3.);
      float speckle=smoothstep(.32,.71,fine);
      float closeFade=1.-smoothstep(18.,42.,vViewPosition.z);
      vec2 ring=vec2(0.);
      if(rainWeather.z>.015 && pond>.015 && closeFade>.01){
        ring=dropWave(rainP.xz*1.74,rainTime*1.625)
          +dropWave(rainP.zx*2.36+vec2(41.4,18.2),rainTime*1.9375);
        ring*=rainWeather.z*closeFade;
      }
      float film=roughFilm*(.035+.057*speckle+fres*.14);
      vec3 sky=mix(rainSky,vec3(.41,.55,.70),.25);
      sky*=.89+.21*wide.g;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,film);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,pond*(.36+.36*fres));
      gl_FragColor.rgb+=pond*(ring.x*.41+ring.y*.166)*(.21+sky);
      // Reflect each light across the wet plane. Rough stone breaks up
      // its glint lengthwise, the small pools have a brighter inner core.
      vec2 aim=view.xz/max(.25,view.y);
      vec2 along=normalize(aim+vec2(.00001,.00002));
      vec2 across=vec2(-along.y,along.x);
      vec2 wobble=vec2(closeGrain.g-.5,fine-.5)*.24;
      float power=0.;
      for(int j=0;j<12;j++) {
        if(j>=rainCount)break;
        vec4 l=rainSources[j];
        vec3 rel=l.xyz-rainP;
        if(rel.y<.08 || dot(rel,rel)>27.)continue;
        vec2 o=rel.xz+aim*rel.y+wobble;
        vec2 gap=vec2(dot(o,along),dot(o,across));
        float rr=dot(gap*gap,vec2(1.29,10.6))/(.59+.27*rel.y);
        float veil=1./(1.+rr);
        float streak=veil*veil;
        float fire=(.29+.71*speckle)*roughFilm*(.46*veil+.68*streak);
        float core=pond*(.36*veil+.75*streak+.48*pow(streak,6.));
        power+=(fire+core)*l.w*(1.-smoothstep(1.9,5.,length(o)));
      }
      vec3 reflection=vec3(1.,.527,.152)*power+vec3(.15,.18,.11)*power*power;
      gl_FragColor.rgb+=reflection*(1.-gl_FragColor.rgb);
      #ifdef RAIN_PLAZA
        gl_FragColor.a=1.-.88*pond;
      #endif
    }
    #endif
  `;
  function coat(m,type){
    const clone=m.clone();
    const base=m.onBeforeCompile, key=m.customProgramCacheKey()+'-rain-'+type;
    const flags={
      terrain:'#define RAIN_GROUND\n#define RAIN_TERRAIN\n',
      // Ribbon edges use alpha for coverage. Keep the plaza's reflection
      // mask out of this material so rain never reveals a square verge.
      trail:'#define RAIN_GROUND\n#define RAIN_TRAIL\n',
      paving:'#define RAIN_GROUND\n#define RAIN_ROAD\n#define RAIN_PLAZA\n',
      earth:'#define RAIN_GROUND\n#define RAIN_PLAZA\n',
      roof:'#define RAIN_ROOF\n',
      solid:''
    };
    clone.customProgramCacheKey=()=>key;
    clone.onBeforeCompile=function(shader,r){
      base.call(this,shader,r);
      Object.assign(shader.uniforms,uniforms);
      if(type!=='terrain')shader.uniforms.gfxSnow=GFX.uZero;
      shader.fragmentShader=flags[type]+header+shader.fragmentShader
        .replace('#include <lights_physical_fragment>',weather+'\n#include <lights_physical_fragment>')
        .replace('#include <dithering_fragment>',glints+'\n#include <dithering_fragment>');
    };
    return clone;
  }
  return {coat,update};
})();
