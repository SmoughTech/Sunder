// The world is drawn once at native render scale with the same MSAA sample
// count. Reuse its depth for paired-horizon obscurance and short contact rays.
// DOM, inventory doll, portraits and launcher are outside this pass.
const DepthLight = (() => {
  const T = THREE, size = new T.Vector2(), light = new T.Vector3();
  const scene2 = new T.Scene(), lens = new T.Camera();
  const u = {
    ...Air.uniforms,
    ...Shafts.uniforms,
    ...Surface.uniforms,
    ...(globalThis.PlayEnvironment?.reef?.uniforms||{}),
    image: {value:null}, zBuffer: {value:null}, pixel: {value:new T.Vector2()},
    proj: {value:new T.Vector2()}, planes: {value:new T.Vector2()},
    sunRay:{value:light}, daylight:{value:new T.Vector4()}
  };
  const gl = renderer.getContext();
  const supported = renderer.capabilities.isWebGL2 && !!T.WebGLMultisampleRenderTarget;
  const samples = supported ? Math.min(4,gl.getParameter(gl.SAMPLES)||0) : 0;
  let target=null, material=null, failed=false;
  function init(w,h) {
    const RT = samples>1 ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget;
    target = new RT(w,h,{
      depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),
      format:T.RGBAFormat, encoding:renderer.outputEncoding, stencilBuffer:false,
      generateMipmaps:false, minFilter:T.NearestFilter, magFilter:T.NearestFilter
    });
    if (samples>1) target.samples=samples;
    u.image.value=target.texture;
    u.zBuffer.value=target.depthTexture;
    if(material)return;
    material=new T.ShaderMaterial({
      name:'Sunder · contact light', uniforms:u,
      depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending,
      vertexShader:`
        varying vec2 tex;
        void main() { tex=.5+.5*position.xy; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        varying vec2 tex;
        uniform sampler2D image, zBuffer;
        uniform vec2 pixel, proj, planes;
        uniform vec3 sunRay;
        uniform vec4 daylight;
        ${Air.glsl}
        float depth(vec2 q) {
          float v=texture2D(zBuffer,q).r;
          return planes.x / (1.0 - v*planes.y);
        }
        ${Surface.glsl}
        ${globalThis.PlayEnvironment?.reef?.glsl||''}
        // A tangent surface occludes neither side. Compare opposite horizons
        // to reject slopes without an additional normals buffer.
        float horizon(float dz,float r) {
          return dz*inversesqrt(dz*dz+r*r) * (1.-smoothstep(.46,1.72,abs(dz)));
        }
        float pairAt(vec2 stepPx,float z,float scale) {
          vec2 offset=pixel*stepPx;
          float a=z-depth(tex+offset), b=z-depth(tex-offset);
          float r=length(stepPx)*scale;
          return clamp(horizon(a,r)+horizon(b,r)-.10,0.,1.);
        }
        float obscurance(float z, float scale) {
          float a=clamp(floor(.062/scale+.5),1.,5.);
          float b=clamp(floor(.168/scale+.5),2.,13.);
          float c=clamp(floor(.34/scale+.5),3.,23.);
          float nearAO=pairAt(vec2(a,0.),z,scale)+pairAt(vec2(0.,a),z,scale)
                     +pairAt(vec2(a,a),z,scale)+pairAt(vec2(a,-a),z,scale);
          float midAO=pairAt(vec2(b,0.),z,scale)+pairAt(vec2(0.,b),z,scale)
                     +pairAt(vec2(b,b),z,scale)+pairAt(vec2(b,-b),z,scale);
          float farAO=pairAt(vec2(c,c*.41),z,scale)+pairAt(vec2(-c*.41,c),z,scale)
                     +pairAt(vec2(c,-c*.41),z,scale)+pairAt(vec2(c*.41,c),z,scale);
          return (.47*nearAO+.34*midAO+.19*farAO)*.25;
        }
        // Project four short world-space steps toward the actual key. Limit
        // blocker thickness to avoid casting unrelated foreground silhouettes.
        float contact(float z,float scale) {
          vec2 dir=sunRay.xy*proj+(tex-.5)*sunRay.z;
          float hit=0.;
          for(int i=0;i<4;i++){
            float t=.054+float(i)*.073;
            float rz=z-t*sunRay.z;
            vec2 uv=tex+dir*t/rz;
            float delta=rz-depth(uv);
            float bias=.012+scale*.78;
            float occ=smoothstep(bias,bias+.038,delta)*(1.-smoothstep(.19,.45,delta));
            hit=max(hit,occ*(1.-t*1.92));
          }
          return hit;
        }
        void main() {
          vec4 nativeSample=texture2D(image,tex);
          vec3 col=nativeSample.rgb;
          float z=depth(tex);
          if(rainPlaza.w>.01 && nativeSample.a<.989)col=rainMirror(col,z,1.-nativeSample.a);
          float day=daylight.x, gold=daylight.y, overcast=daylight.z;
          // Blades and crowns have many depth layers inside a single pixel.
          // The native foliage already supplies the shading between them.
          float leaves=smoothstep(.007,.075,col.g-col.b)*smoothstep(-.089,.004,col.g-col.r);
          if(z<89. && leaves<.995){
            float scale=z*pixel.y/proj.y;
            float fade=(1.-smoothstep(24.,88.,z))*smoothstep(.36,1.3,z);
            float ao=obscurance(z,scale);
            float ray=contact(z,scale);
            float shade=(ao*.44+ray*.168*daylight.w)*fade*(1.-leaves);
            col*=1.-min(.29,shade)*vec3(1.,.987,.956);
          }
          // The native scene has already passed through ACES and sRGB. Keep
          // whites neutral, protect foliage and ease the toe under moonlight.
          float l=dot(col,vec3(.2126,.7152,.0722));
          float film=1.-.88*leaves;
          float toe=1.-smoothstep(.08,.54,l);
          float high=smoothstep(.4,.95,l);
          vec3 tint=mix(vec3(-.003,.006,.018),vec3(-.008,.003,.014),day);
          col+=toe*tint*(1.-.48*overcast)*(.65+.35*film);
          col+=high*(1.-high)*vec3(.046,.012,-.033)*film*(day+.5*gold);
          col+=.11*day*film*(col-.42)*col*(1.-col);
          if(airStrength>0.)col=outdoorAir(col,z);
          ${globalThis.PlayEnvironment?.reef?'if(reefInfo.x>0.)col=reefOptics(col,z,tex);':''}
          gl_FragColor=vec4(clamp(col,0.,1.),1.);
        }
      `
    });
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const tri=new T.Mesh(geometry,material);
    tri.frustumCulled=false;
    scene2.add(tri);
  }
  function release(){
    if(target)target.dispose();
    Shafts.release();
    target=null;u.image.value=u.zBuffer.value=null;
  }
  function draw(base) {
    if(!supported || failed || renderer.getRenderTarget() || gl.isContextLost())return base();
    renderer.getDrawingBufferSize(size);
    const w=size.x,h=size.y;
    if(w<2||h<2)return base();
    const reset=renderer.info.autoReset;
    try {
      const resizing=!target || target.width!==w || target.height!==h;
      if(resizing) {
        release();
        init(w,h);
      }
      renderer.setRenderTarget(target);
      if(resizing && gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw new Error('Unsupported multisample target');
      const wind=Air.frame.active ? Wind.prepare(Air.frame.amount) : null;
      try { ResponseFX.prepare();base(); }
      finally { ResponseFX.restore();Wind.restore(wind); }
      renderer.setRenderTarget(null);
      Air.prepare();
      if(u.rainPlaza.value.w>0 && !Air.frame.active){
        u.airEye.value.setFromMatrixPosition(camera.matrixWorld);
        u.airWorld.value.copy(camera.matrixWorld);
      }
      const p=camera.projectionMatrix.elements;
      u.proj.value.set(.5*p[0],.5*p[5]);
      u.planes.value.set(camera.near,1-camera.near/camera.far);
      u.pixel.value.set(1/w,1/h);
      light.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse);
      const phase=Sky.phase;
      u.daylight.value.set(phase.day,phase.gold,phase.weather,clamp(sun.intensity,0,1));
      // Retain the game's draw and triangle totals across all passes.
      renderer.info.autoReset=false;
      Shafts.render(u,w,h);
      renderer.render(scene2,lens);
    } catch(err) {
      renderer.setRenderTarget(null);
      renderer.info.autoReset=reset;
      failed=true;release();ResponseFX.hide();
      console.warn('Lighting depth pass unavailable',err.message);
      return base();
    } finally { renderer.info.autoReset=reset; }
  }
  return {draw,release,available:()=>supported&&!failed};
})();
