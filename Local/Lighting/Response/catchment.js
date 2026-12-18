// A small overhead map follows the play area. Each cell holds eave height
// above its local datum, along with a terrain basin weight. No extra camera,
// world traversal per raindrop or modifications to the collision mesh.
const Catchment=(()=>{
  const T=THREE, n=256, step=.375, span=n*step;
  const bytes=new Uint8Array(n*n*4);
  const tex=new T.DataTexture(bytes,n,n,T.RGBAFormat);
  tex.name='Rain shelter and drainage';
  tex.minFilter=tex.magFilter=T.LinearFilter;
  const anchor=new T.Vector4(0,0,1/span,0);
  const uniforms={rainGrid:{value:tex},rainRect:{value:anchor}};
  const heights=new Float32Array(129*129);
  let stamp=-1,seed,buildCount=-1,lastCheck=-1;
  function update(f) {
    const g=G.camTarget, x=6*Math.round(g.x/6)-span*.5,z=6*Math.round(g.z/6)-span*.5;
    const y=4*Math.round((GH(g.x,g.z)||0)/4);
    const move=seed!==f.seed||x!==anchor.x||z!==anchor.y||y!==anchor.w;
    const count=Structs.map.size;
    if(!move && stamp===count && f.time>=lastCheck && f.time-lastCheck<1.5)return;
    lastCheck=f.time;
    let hash=0;
    const roofs=[];
    for(const s of Structs.map.values()){
      if(!s.built || SH.BUILDS[s.type]?.shape!=='roof'||Math.abs(s.x-g.x)>56||Math.abs(s.z-g.z)>56)continue;
      roofs.push(s);hash=(Math.imul(hash,31)+s.obj.id)|0;
    }
    stamp=count;
    if(!move && buildCount===hash)return;
    buildCount=hash;seed=f.seed;anchor.set(x,z,1/span,y);
    if(move){
      // Compare a patch to its neighbours. Bowls retain runoff and convex
      // ridges shed it. Terrain normals reject steep facets in the shader.
      for(let j=0;j<=128;j++)for(let i=0;i<=128;i++){
        heights[j*129+i]=GH(x+i*.75,z+j*.75);
      }
      for(let j=0;j<128;j++)for(let i=0;i<128;i++){
        const k=j*129+i;
        let bias=.5;
        if(i>=2&&i<127&&j>=2&&j<127){
          const rim=heights[k-2]+heights[k+2]+heights[k-258]+heights[k+258];
          bias=clamp(.5+3*(rim*.25-heights[k]),0,1);
        }
        const a=(j*n+i)*8;
        bytes[a+1]=bytes[a+5]=bytes[a+4*n+1]=bytes[a+4*n+5]=Math.round(255*bias);
      }
    }
    for(let i=0;i<bytes.length;i+=4)bytes[i]=0;
    function box(cx,cz,w,d,eave,pitch){
      const left=Math.max(0,Math.floor((cx-w-x)/step)),right=Math.min(n,Math.ceil((cx+w-x)/step));
      const top=Math.max(0,Math.floor((cz-d-z)/step)),bottom=Math.min(n,Math.ceil((cz+d-z)/step));
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const h=eave+pitch*(w>d?d-Math.abs(z+(j+.5)*step-cz):w-Math.abs(x+(i+.5)*step-cx));
        const k=4*(j*n+i);
        bytes[k]=Math.max(bytes[k],clamp(Math.round((h-y+16)*8),1,255));
      }
    }
    for(const {h} of Town.roofs){
      if(Math.abs(h.cx-g.x)<68 && Math.abs(h.cz-g.z)<68)
        box(h.cx,h.cz,h.w*.5+.42,h.d*.5+.42,2.67,.70);
    }
    for(const s of roofs)box(s.x,s.z,1.24,1.24,s.y+2.72,0);
    tex.needsUpdate=true;
  }
  const glsl=`
    uniform sampler2D rainGrid;
    uniform vec4 rainRect;
    vec2 rainfallAt(vec3 p){
      vec2 uv=(p.xz-rainRect.xy)*rainRect.z;
      vec2 grid=texture2D(rainGrid,uv).rg;
      float edge=1.-smoothstep(.44,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
      float h=rainRect.w+grid.r*31.875-16.;
      float shelter=smoothstep(.02,.24,grid.r)*smoothstep(-.08,.20,h-p.y);
      return vec2(1.-edge*shelter,mix(.5,grid.g,edge));
    }
  `;
  return {uniforms,glsl,update};
})();
