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
  let revision=-1,seed,townCount=-1,drainage=false;
  function update(f) {
    const g=G.camTarget, x=6*Math.round(g.x/6)-span*.5,z=6*Math.round(g.z/6)-span*.5;
    const y=4*Math.round((GH(g.x,g.z)||0)/4);
    const move=seed!==f.seed||x!==anchor.x||z!==anchor.y||y!==anchor.w;
    const needDrainage=f.active&&(f.wet>=.001||f.rain>=.01)&&(move||!drainage);
    if(!move&&!needDrainage&&revision===RoofShape.revision&&townCount===Town.roofs.length)return;
    revision=RoofShape.revision;townCount=Town.roofs.length;seed=f.seed;anchor.set(x,z,1/span,y);
    if(move)drainage=false;
    if(needDrainage){
      drainage=true;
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
    for(let i=0;i<bytes.length;i+=4)bytes[i]=bytes[i+2]=bytes[i+3]=0;
    // Transform the texel centres into the roof's own frame. Prefabs may
    // follow a neighbouring wall at any angle, including along a hillside.
    function box(cx,cz,w,d,eave,pitch,rot=0,shed=false){
      const c=Math.cos(rot),s=Math.sin(rot),pad=step*.7;
      const dx=Math.abs(c)*w+Math.abs(s)*d+pad,dz=Math.abs(s)*w+Math.abs(c)*d+pad;
      const left=Math.max(0,Math.floor((cx-dx-x)/step)),right=Math.min(n,Math.ceil((cx+dx-x)/step));
      const top=Math.max(0,Math.floor((cz-dz-z)/step)),bottom=Math.min(n,Math.ceil((cz+dz-z)/step));
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const rx=x+(i+.5)*step-cx,rz=z+(j+.5)*step-cz;
        const u=Math.abs(rx*c-rz*s),v=rx*s+rz*c;
        // Store sub-cell coverage in alpha. Blue marks valid heights even
        // for partially covered cells at the edge of a rotated roof.
        const edge=Math.min(w-u,d-Math.abs(v));
        if(edge<=-pad)continue;
        const run=shed?(d-v)*.5:w>=d?d-Math.abs(v):w-u;
        const h=eave+pitch*run,k=4*(j*n+i);
        bytes[k]=Math.max(bytes[k],clamp(Math.round((h-y+16)*8),1,255));
        bytes[k+2]=255;
        bytes[k+3]=Math.max(bytes[k+3],Math.min(255,Math.round(127.5*(1+edge/pad))));
      }
    }
    for(const {h} of Town.roofs){
      if(Math.abs(h.cx-g.x)<68 && Math.abs(h.cz-g.z)<68)
        box(h.cx,h.cz,h.w*.5+.42,h.d*.5+.42,2.67,.70);
    }
    for(const s of Structs.map.values()){
      if(!s.built||Math.abs(s.x-g.x)>56||Math.abs(s.z-g.z)>56)continue;
      const h=s.house,half=SH.GRID*.5;
      if(h){
        // The server sends widths and depths in grid cells. Cutaway opacity
        // only affects the view, so the shelter remains when the roof fades.
        const w=h.hw*half+.25,d=h.hd*half+.25,shed=h.style==='shed';
        const rise=shed?1.1:h.rmat==='tile'?1.35:1.7;
        box(s.x,s.z,w,d,s.y+SH.WALL_H,rise/(shed?d:Math.min(w,d)),s.rot,shed);
      }else if(SH.BUILDS[s.type]?.shape==='roof'){
        box(s.x,s.z,half+.12,half+.12,s.y+SH.WALL_H+.09,0,s.rot);
      }
    }
    tex.needsUpdate=true;
  }
  function covered(x,y,z){
    const i=Math.floor((x-anchor.x)/step),j=Math.floor((z-anchor.y)/step);
    if(i<0||i>=n||j<0||j>=n)return false;
    const k=4*(j*n+i);
    return bytes[k+3]>=128&&y<anchor.w+bytes[k]/8-16;
  }
  // Weather refills these world-space buffers before each draw. Cull by
  // centre without changing the simulation, swapping in the last particle.
  function clip(mesh,stride){
    if(!mesh?.visible)return;
    const g=mesh.geometry,p=g.attributes.position.array;
    let end=Math.min(g.drawRange.count*3,p.length);
    for(let i=0;i<end;){
      if(covered(p[i],p[i+1],p[i+2])){
        end-=stride;p.copyWithin(i,end,end+stride)
      }else i+=stride
    }
    g.setDrawRange(0,end/3);
  }
  const glsl=`
    #ifndef SUNDER_SHELTER
    #define SUNDER_SHELTER
    uniform sampler2D rainGrid;
    uniform vec4 rainRect;
    vec2 rainfallAt(vec3 p){
      vec2 uv=(p.xz-rainRect.xy)*rainRect.z;
      vec4 grid=texture2D(rainGrid,uv);
      float edge=1.-smoothstep(.44,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
      // Filter coverage separately so open sky never pulls the interpolated
      // roof height down to ground level at an angled eave.
      float h=rainRect.w+grid.r*31.875/max(grid.b,.01)-16.;
      float shelter=smoothstep(.15,.76,grid.a)*smoothstep(-.08,.20,h-p.y);
      return vec2(1.-edge*shelter,mix(.5,grid.g,edge));
    }
    #endif
  `;
  // Use the same map for the native snow on furniture and terrain and
  // for the enhanced weather materials. Keep a single set of uniforms.
  GFX.shelter={uniforms,glsl};
  return {uniforms,glsl,update,clip,covered};
})();
