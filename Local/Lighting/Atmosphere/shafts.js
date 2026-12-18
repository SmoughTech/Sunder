// Scatter sunlight through real gaps in the tree and building shadows.
// Integrate one ray per small group of pixels, then reconstruct across
// neighbouring rays with depth weights to keep silhouettes clear.
const Shafts=(()=>{
  const T=THREE, pass=new T.Scene(), lens=new T.Camera();
  const uniforms={beamField:{value:null},beamStep:{value:new T.Vector2()},beamOn:{value:0}};
  let material,target;
  function init(u){
    material=new T.ShaderMaterial({
      name:'Sunder · shaft visibility', uniforms:u, depthTest:false,depthWrite:false,
      toneMapped:false,blending:T.NoBlending,
      vertexShader:`
        varying vec2 screen;
        void main(){screen=.5*position.xy+.5;gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader:`
        varying vec2 screen;
        uniform sampler2D zBuffer,airShade;
        uniform vec2 planes,proj;
        uniform vec3 airEye;
        uniform mat4 airWorld,airLight;
        float visible(vec3 q){
          if(any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998))))return 1.;
          vec4 packedDepth=textureLod(airShade,q.xy,0.);
          float d=dot(packedDepth,vec4(1./16777216.,1./65536.,1./256.,1.)*(255./256.));
          return smoothstep(-.00081,.00013,d-q.z);
        }
        void main(){
          float z=planes.x/(1.-texture2D(zBuffer,screen).r*planes.y);
          vec3 ray=mat3(airWorld)*vec3((screen-.5)/proj,-1.);
          z=min(z,max(0.,(airEye.y-(${SH.WL.toFixed(3)}))/max(.01,-ray.y)));
          vec3 point=airEye+ray*z;
          float extent=min(z,8.9/max(.33,-ray.y));
          vec3 stepL=-mat3(airLight)*ray*(extent/32.);
          vec3 entry=(airLight*vec4(point,1.)).xyz;
          // One stratified offset per ray. The texture lookup is explicit LOD
          // so derivative selection never depends on the per-ray loop.
          float j=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          vec3 q=entry+stepL*(.08+.84*j);
          float low=0.,high=0.;
          for(int i=0;i<16;i++){
            low+=visible(q);
            high+=visible(q+16.*stepL);
            q+=stepL;
          }
          gl_FragColor=vec4(low/16.,high/16.,z/96.,1.);
        }
      `
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const tri=new T.Mesh(geo,material);tri.frustumCulled=false;pass.add(tri);
  }
  function release(){
    target?.dispose();target=null;
    uniforms.beamField.value=null;
    uniforms.beamOn.value=0;
  }
  function render(u,w,h){
    uniforms.beamOn.value=0;
    if(!Air.frame.active || u.airCycle.value.y===0 || u.daylight.value.w<.047 ||
        u.daylight.value.x<.02 || u.airStorm.value.x>.87)return;
    const scale=Math.min(1/2,448/h,900/w);
    const nx=Math.max(2,Math.round(w*scale)),ny=Math.max(2,Math.round(h*scale));
    if(!material)init(u);
    if(!target){
      target=new T.WebGLRenderTarget(nx,ny,{depthBuffer:false,stencilBuffer:false,
        generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
      target.texture.name='In-scattered sunlight';
    }else if(nx!==target.width||ny!==target.height)target.setSize(nx,ny);
    uniforms.beamStep.value.set(1/nx,1/ny);
    renderer.setRenderTarget(target);
    try{renderer.render(pass,lens)}finally{renderer.setRenderTarget(null)}
    uniforms.beamOn.value=1;
    uniforms.beamField.value=target.texture;
  }
  const glsl=`
    uniform sampler2D beamField;
    uniform vec2 beamStep;
    uniform float beamOn;
    vec3 beamTap(vec2 offset,float z){
      vec3 cell=texture2D(beamField,tex+beamStep*offset).rgb;
      float weight=1.-smoothstep(.56,2.7,abs(cell.b*96.-z));
      return vec3(cell.rg,1.)*weight;
    }
    vec2 inscatter(float z) {
      if(beamOn<.5)return vec2(1.);
      vec3 avg=beamTap(vec2(0.),z)*1.75;
      avg+=beamTap(vec2(1.51,.52),z);
      avg+=beamTap(vec2(.52,-1.51),z);
      avg+=beamTap(vec2(-1.51,-.52),z);
      avg+=beamTap(vec2(-.52,1.51),z);
      return (avg.xy+.21)/(avg.z+.21);
    }
  `;
  return {render,release,uniforms,glsl};
})();
