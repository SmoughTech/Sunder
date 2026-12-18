// Player-dug excavations. Keep the engine's one-metre grid intact for
// grass, roads and riverbank generation. Replace only the touched faces,
// retaining the same mesh, world material and streamed chunk lifetime.
const groundArt=(()=>{
  'use strict';
  const T=THREE,{min,max,floor,ceil,abs,hypot,cos,sin,PI}=Math;
  const native=new WeakMap(),trimmed=new WeakMap();
  const sat=t=>max(0,min(1,t)),fade=(a,b,t)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u)};
  const soil=[0x805334,0x593825,0xa16e4b,0x745749,0x534c48,0x423733,0x141012,0x090708].map(h=>new T.Color(h));
  const palette=[0x847063,0x634736,0xb18b67,0x655b56,0x8d776a,0x514339].map(h=>new T.Color(h));
  const stone=new T.IcosahedronGeometry(1,0),shape=stone.attributes.position.array.slice();
  stone.dispose();
  const rubbleMat=new T.MeshStandardMaterial({roughness:.94,vertexColors:true,flatShading:true});
  const C=World.CH,R=earth.maxRadius;
  function nearby(x,z,w){
    const h=w*.5;
    return earth.near(x+h,z+h,h*Math.SQRT2+R+.3).filter(p=>
      x-R-.3<p.x&&p.x<x+w+R+.3&&z-R-.3<p.z&&p.z<z+w+R+.3)
  }
  function release(ch){
    const ref=native.get(ch);if(!ref)return;
    const mesh=ch.ground;
    if(ref.rocks){mesh.remove(ref.rocks);ref.rocks.geometry.dispose()}
    if(mesh.geometry!==ref.geo)mesh.geometry.dispose();
    mesh.geometry=ref.geo;native.delete(ch)
  }
  // A small batch per chunk. Most fragments lie just inside the broken
  // turf. A darker ring of larger stones leads down into an open throat.
  function debris(ch,pits){
    const pos=[],col=[],x0=ch.ci*C,z0=ch.cj*C;
    const v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
    for(const pit of pits){
      if(pit.x<x0||pit.x>=x0+C||pit.z<z0||pit.z>=z0+C)continue;
      let seed=Math.imul((pit.id|0)^124371,16777619);
      const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const radius=earth.radius(pit);
      const scatter=(angle,d,r,rock,brightness)=>{
        const x=pit.x+d*sin(angle),z=pit.z+d*cos(angle),b=earth.depth(x,z);
        const sx=r*(.9+.53*rnd()),sy=r*(.52+.43*rnd()),sz=r*(.8+.34*rnd());
        q.setFromEuler(e.set(rnd()*.8-.4,angle+rnd()*.67,rnd()*.8-.4));
        if(!b||SH.hexKeyAt(x,z)!==pit.key)return;
        const y=earth.base(x,z)-b+sy*.15;
        for(let k=0;k<shape.length;k+=3){
          v.set(sx*shape[k],sy*shape[k+1],sz*shape[k+2]).applyQuaternion(q);
          pos.push(x+v.x,y+v.y,z+v.z);
          const stain=brightness*(.88+.27*v.y/sy);
          col.push(rock.r*stain,rock.g*stain,rock.b*stain)
        }
      };
      for(let i=0;i<19+pit.hits*9;i++){
        const a=rnd()*2*PI,d=radius*(.56+.39*rnd()),r=.027+.092*rnd()**2;
        scatter(a,d,r,palette[floor(6*rnd())],.7+.5*rnd())
      }
      if(pit.open)for(let i=0;i<19;i++){
        const a=pit.yaw+2*PI*(i+rnd()*.35)/19;
        if(i>7&&i<12)continue;
        scatter(a,.72+.16*rnd(),.104+.124*rnd(),palette[floor(6*rnd())],.26+.48*rnd())
      }
    }
    if(!pos.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const o=new T.Mesh(g,rubbleMat);o.name='Loose stone at the dig face';o.receiveShadow=true;
    ch.ground.add(o);
    return o
  }
  function rebuild(ch){
    release(ch);
    const x0=ch.ci*C,z0=ch.cj*C,pits=nearby(x0,z0,C);
    if(!pits.length)return;
    const mesh=ch.ground,geo=mesh.geometry,a=geo.attributes;
    const cells=new Uint8Array(C*C);
    let marked=0;
    for(const p of pits){
      const cx=p.x-x0,cz=p.z-z0,r=earth.radius(p)+.17;
      for(let j=max(0,floor(cz-r));j<=min(C-1,floor(cz+r));j++)
        for(let i=max(0,floor(cx-r));i<=min(C-1,floor(cx+r));i++){
          const k=i+C*j;if(cells[k])continue;
          if(max(0,abs(i+.5-cx)-.5)**2+max(0,abs(j+.5-cz)-.5)**2>r*r)continue;
          cells[k]=1;marked++
        }
    }
    if(!marked)return;
    // Keep at most 160k extra vertices even in a completely dug chunk.
    const sub=8,n=C+1,N=C*sub+1,id=new Map();
    const pos=Array.from(a.position.array),col=Array.from(a.color.array);
    const nor=Array.from(a.normal.array),uv=Array.from(a.uv.array),tri=[];
    const color=new T.Color(),layer=new T.Color();
    function add(i,j,u,v){
      const key=i*sub+u+(j*sub+v)*N,old=id.get(key);if(old!==undefined)return old;
      const at=pos.length/3;id.set(key,at);
      const s=u/sub,t=v/sub,x=x0+i+s,z=z0+j+t;
      const d=earth.depth(x,z),k=i+j*n;
      const get=(attr,m)=>{
        const arr=attr.array,h=attr.itemSize,j=k*h+m;
        return s+t<=1?arr[j]*(1-s-t)+arr[j+h]*s+arr[j+h*n]*t:
          arr[j+h*(n+1)]*(s+t-1)+arr[j+h*n]*(1-s)+arr[j+h]*(1-t)
      };
      const orig=get(a.position,1),h=orig-d;
      pos.push(x,h,z);uv.push(x/7,z/7);
      color.setRGB(get(a.color,0),get(a.color,1),get(a.color,2));
      let dx=get(a.normal,0),dy=get(a.normal,1),dz=get(a.normal,2);
      if(d>0){
        // Original grid slopes continue across the seam. Add the derivative
        // of the cut in metres so contact shadows meet the walkable surface.
        const e=.047,inv=1/(2*e);
        dx+=(earth.depth(x+e,z)-earth.depth(x-e,z))*inv*dy;
        dz+=(earth.depth(x,z+e)-earth.depth(x,z-e))*inv*dy;
        const length=hypot(dx,dy,dz)||1;dx/=length;dy/=length;dz/=length;
        const grit=sin(x*33+z*13)*sin(x*13-z*27);
        const stratum=d+.064*sin(x*5.3+z*2.9)+.023*grit;
        layer.copy(soil[0]).lerp(soil[1],fade(.04,.13,stratum))
          .lerp(soil[2],fade(.16,.24,stratum)).lerp(soil[3],fade(.29,.6,stratum))
          .lerp(soil[4],fade(.77,1.05,stratum)).lerp(soil[5],fade(1.27,1.72,stratum))
          .lerp(soil[6],fade(1.78,1.98,stratum)).lerp(soil[7],fade(2.03,2.14,d));
        layer.multiplyScalar(.97+.22*grit+.095*sin(stratum*26)+.073*sin(x*8-z*9));
        color.lerp(layer,fade(.001,.048,d))
      }
      col.push(color.r,color.g,color.b);nor.push(dx,dy,dz);
      return at
    }
    const quad=(a,b,c,d)=>tri.push(a,c,b,b,c,d);
    for(let j=0;j<C;j++)for(let i=0;i<C;i++){
      if(!cells[i+j*C]){
        const k=i+j*n;quad(k,k+1,k+n,k+n+1);continue
      }
      for(let v=0;v<sub;v++)for(let u=0;u<sub;u++)
        quad(add(i,j,u,v),add(i,j,u+1,v),add(i,j,u,v+1),add(i,j,u+1,v+1))
    }
    const g=new T.BufferGeometry();
    for(const [name,b,s] of [['position',pos,3],['color',col,3],['normal',nor,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(b,s));
    g.setIndex(tri);g.computeBoundingSphere();mesh.geometry=g;
    native.set(ch,{geo,rocks:debris(ch,pits)})
  }

  // A negative homogeneous w puts an instance outside the clip volume.
  // This leaves the native wind basis, position and independent road
  // height adjustments intact, even when trail rendering is toggled.
  function trim(mesh){
    if(!mesh)return;
    const attr=mesh.instanceMatrix,a=attr.array,prev=trimmed.get(mesh);
    if(prev){for(const i of prev)a[i]=1;trimmed.delete(mesh)}
    const off=[];
    if(earth.list().length)for(let i=0;i<mesh.count;i++){
      const j=i*16;
      if(earth.depth(a[j+12]+mesh.position.x,a[j+14]+mesh.position.z)>.002){
        a[j+15]=-1;off.push(j+15)
      }
    }
    if(off.length)trimmed.set(mesh,off);
    if(prev||off.length)attr.needsUpdate=true
  }
  function pristine(fn,self,args){
    const h=SH.terrainH;
    SH.terrainH=earth.base;
    try{return fn.apply(self,args)}finally{SH.terrainH=h}
  }
  const build=World.buildChunk,drop=World.dropChunk,grass=Grass.build,ferns=Grass.ferns;
  World.buildChunk=function(i,j){
    if(!earth.list().length||!nearby(i*C,j*C,C).length)return build.apply(this,arguments);
    const ch=pristine(build,this,arguments);
    rebuild(ch);trim(ch.tufts);return ch
  };
  World.dropChunk=function(ch){release(ch);return drop.apply(this,arguments)};
  Grass.build=function(i,j){
    if(!earth.list().length||!nearby(i*this.T,j*this.T,this.T).length)return grass.apply(this,arguments);
    const t=pristine(grass,this,arguments);trim(t?.im);return t
  };
  Grass.ferns=function(t){
    if(!earth.list().length||!nearby(t.i*this.T,t.j*this.T,this.T).length)return ferns.apply(this,arguments);
    const r=pristine(ferns,this,arguments);trim(t.fern);return r
  };

  // The native sea and field overlays sit above the original terrain.
  // A single moving 64 m mask cuts them out over excavations. No changes
  // to the scene, lighting, renderer state, or unloaded water surfaces.
  const N=512,span=64,scale=N/span,mask={value:null},origin={value:new T.Vector2()};
  let dirty=true,lastScan=-1,filled=false;
  const attached=new WeakSet(),coated=new WeakSet();
  function clip(mat){
    if(coated.has(mat))return;
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    const sea=mat.isShaderMaterial&&mat.fragmentShader.includes('varying vec3 vWorld;');
    if(!sea&&!mat.isMeshStandardMaterial)return;
    mat.customProgramCacheKey=()=>key+'|excavation-mask';
    mat.onBeforeCompile=function(shader,r){
      compile.call(this,shader,r);
      if(shader.fragmentShader.includes('uDigMask'))return;
      const branch='void main() {';
      if(!shader.fragmentShader.includes(branch))return;
      shader.uniforms.uDigMask=mask;shader.uniforms.uDigCorner=origin;
      const vary='varying vec2 vDigPosition;\n';
      if(!sea)shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vDigPosition=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;\n#else\n vDigPosition=(modelMatrix*vec4(position,1.)).xz;\n#endif\n');
      shader.fragmentShader=(sea?'':vary)+'uniform sampler2D uDigMask; uniform vec2 uDigCorner;\n'+
        shader.fragmentShader.replace(branch,branch+'\n vec2 mineUv = ('+(sea?'vWorld.xz':'vDigPosition')+' - uDigCorner) / 64.;\n if(min(mineUv.x,mineUv.y)>0. && max(mineUv.x,mineUv.y)<1. && texture2D(uDigMask,mineUv).r>.33) discard;\n')
    };
    mat.needsUpdate=true;coated.add(mat)
  }
  function attach(o){
    if(!o||attached.has(o))return;
    const draw=o.onBeforeRender;
    o.onBeforeRender=function(r,s,c,g,m){draw.apply(this,arguments);if(filled)clip(m)};
    attached.add(o)
  }
  function masking(x,z){
    const ox=origin.value.x,oz=origin.value.y,now=G.time;
    if(dirty||abs(x-ox-32)>13||abs(z-oz-32)>13){
      dirty=false;origin.value.set(floor(x)-32,floor(z)-32);
      const left=origin.value.x,top=origin.value.y;
      const list=nearby(left,top,span);
      if(!list.length&&!filled)return;
      if(!mask.value){
        const tex=mask.value=new T.DataTexture(new Uint8Array(N*N*4),N,N,T.RGBAFormat);
        tex.magFilter=tex.minFilter=T.LinearFilter
      }
      const bytes=mask.value.image.data;bytes.fill(0);
      for(const p of list){
        const cx=(p.x-left)*scale,cz=(p.z-top)*scale,r=earth.radius(p)*scale;
        for(let j=max(0,floor(cz-r));j<=min(N-1,ceil(cz+r));j++)
          for(let i=max(0,floor(cx-r));i<=min(N-1,ceil(cx+r));i++)
            if(earth.depth(left+(i+.5)/scale,top+(j+.5)/scale)>.0001)bytes[(j*N+i)*4]=255
      }
      mask.value.needsUpdate=true;filled=!!list.length;lastScan=-1
    }
    if(!filled)return;
    attach(World.water);attach(Sea.mesh);
    if(lastScan<0||now-lastScan>.27){
      lastScan=now;
      for(const o of scene.children){
        if(o.name==='Old post road')attach(o);
        if(o.name==='River bank / silt'){attach(o);attach(o.children[0])}
      }
    }
  }
  const step=World.stepChunks;
  World.stepChunks=function(x,z){
    const r=step.apply(this,arguments);
    if(earth.list().length&&x<SH.DUN.x)masking(x,z);
    return r
  };
  function changed(x,z){
    dirty=true;
    const touches=(i,j,w)=>x==null||(abs((i+.5)*w-x)<w*.5+R+.2&&abs((j+.5)*w-z)<w*.5+R+.2);
    for(const ch of World.chunks.values())if(touches(ch.ci,ch.cj,C)){
      rebuild(ch);trim(ch.tufts)
    }
    for(const t of Grass.tiles.values())if(touches(t.i,t.j,Grass.T)){
      trim(t.im);trim(t.fern)
    }
    if(x!=null)masking(x,z)
  }
  function reset(){
    if(mask.value){mask.value.image.data.fill(0);mask.value.needsUpdate=true}
    filled=false;changed()
  }
  function stats(){
    let chunks=0,blades=0;
    for(const ch of World.chunks.values())if(native.has(ch))chunks++;
    for(const t of Grass.tiles.values())for(const g of [t.im,t.fern])blades+=trimmed.get(g)?.length||0;
    return {chunks,blades,filled}
  }
  return {changed,reset,stats}
})();

