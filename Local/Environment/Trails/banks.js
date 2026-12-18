// Copy a thin strip of the rendered triangles where a river meets land.
// The vanilla terrain, biome palette, grass, collision and Sea are unchanged.
const Riverbanks=(()=>{
  const T=THREE,level=SH.WL,tiles=new Map(),flow={value:0},full={value:0};
  const clip=new T.Frustum(),view=new T.Matrix4();
  const clamp=x=>Math.min(1,Math.max(0,x));
  let active=false,land,streams=[],silt,slate,texture,stone;
  // A seamless mixture of worn pebbles, fine grit and dark pockets between
  // them. Pair a relief map with the albedo so glancing light catches edges.
  function gravel(){
    return GX.pair(256,93271,(a,h,n,r)=>{
      a.fillStyle='#97846a';a.fillRect(0,0,n,n);
      function oval(ctx,x,y,w,d,angle,color){
        ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,d,angle,0,6.29);ctx.fill()
      }
      for(let i=0;i<140;i++){
        const x=r()*n,y=r()*n,w=6+r()*27,d=w*(.34+r()*.66),angle=r()*3.14;
        const shade=r()<.52?'rgba(54,46,37,.14)':'rgba(218,210,171,.12)';
        for(const u of [x,x+(x>128?-n:n)])for(const v of [y,y+(y>128?-n:n)])oval(a,u,v,w,d,angle,shade)
      }
      for(let i=0;i<7300;i++){
        const x=r()*n,y=r()*n,l=r();
        a.fillStyle=l<.5?'rgba(49,40,28,.32)':'rgba(221,200,158,.28)';
        a.fillRect(x,y,.75+r()*1.3,.7+r());
        h.fillStyle=l<.5?'#757575':'#888888';h.fillRect(x,y,1,1)
      }
      const colors=['#bfac8a','#847565','#827968','#c4b79d','#756755','#555043','#908d80'];
      for(let j=0;j<43;j++){
        const x=n*r(),y=n*r(),angle=r()*3.14;
        for(let k=0;k<9;k++){
          const u=(x+42*(r()-.5)+n)%n,v=(y+16*(r()-.5)+n)%n;
          const w=1.2+3.7*r()**3,d=w*(.41+.54*r()),q=angle+(r()-.5)*2;
          const c=colors[Math.floor(r()*colors.length)];
          for(const px of [u,u+(u>128?-n:n)])for(const py of [v,v+(v>128?-n:n)]){
            if(px<-7||py<-7||px>n+7||py>n+7)continue;
            oval(a,px,py,w+.8,d+.8,q,'rgba(37,31,29,.6)');
            oval(a,px,py,w,d,q,c);
            oval(h,px,py,w,d,q,'#a7a7a7');
            oval(h,px,py,w*.6,d*.6,q,'#c9c9c9')
          }
        }
      }
    },1.64)
  }
  function materials(){
    if(silt)return;
    texture??=gravel();
    texture.map.needsUpdate=texture.normalMap.needsUpdate=true;
    silt=new T.MeshStandardMaterial({...texture,transparent:true,depthWrite:false,roughness:.83,
      polygonOffset:true,polygonOffsetFactor:-.6,polygonOffsetUnits:-2});
    silt.name='Bank / wet shingle';silt.normalScale.setScalar(.56);
    silt.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{barNoise:{value:GX.tex('detail')},barTime:flow,barFull:full,barSnow:GFX.uSnow});
      sh.vertexShader='varying vec3 barP; attribute vec2 bank; varying vec2 barMask;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nbarP=position; barMask=bank;');
      sh.fragmentShader=`
        varying vec3 barP;
        varying vec2 barMask;
        uniform float barSnow,barTime,barFull;
        uniform sampler2D barNoise;
      `+sh.fragmentShader.replace('#include <lights_physical_fragment>',`
        float barY=barP.y-(${level});
        vec2 barQ=barP.xz;
        vec3 barPatch=texture2D(barNoise,barQ*.074).rgb;
        vec3 barFine=texture2D(barNoise,barQ*.41).rgb;
        float barGrit=barPatch.g*.59+barPatch.r*.19+barFine.g*.22;
        // An irregular margin above the water and a darker band of saturated
        // earth under it, leaving room for snow to settle on the higher edge.
        float barEdge=barY+.57*(.48-barGrit)+.085*(barFine.r-.5);
        float barBlend=(1.-smoothstep(.14,.57,barEdge))*smoothstep(-.57,-.19,barY);
        float barWet=1.-smoothstep(.018,.23,barEdge);
        float barCover=smoothstep(.07,.36,barY)*barSnow;
        float barFade=1.-smoothstep(48.,84.,length(vViewPosition));
        float barAmount=barMask.x*barFade*(1.-barCover*.93);
        diffuseColor.rgb*=mix(vec3(.65,.62,.56),vec3(.35,.33,.30),barWet)*(.48+.8*barGrit);
        roughnessFactor=mix(.86,.44,barWet);
        // Break the existing broad shore wash into strands of brighter lace
        // where moving water brushes the stone. Branches drift south or east.
        if(barFull>.0){
          vec2 barD=mix(barQ.yx,barQ,barMask.y);
          float barMoving=texture2D(barNoise,barD*vec2(.23,.47)-vec2(.09,.01)*barTime).g;
          float barCrest=barY+.089+.043*sin(barTime*1.69+barD.x*1.26+barPatch.g*4.)+.15*(barMoving-.5)+.064*(barFine.r-.5);
          float barSpread=.016+min(.038,.52*fwidth(barY));
          float barFoam=1.-smoothstep(.0,barSpread+.035,abs(barCrest));
          float barLace=barFoam*smoothstep(.34,.75,barMoving*.57+barFine.r*.43)
                  *smoothstep(.24,.56,barPatch.g)*(.73-.35*smoothstep(16.,55.,length(vViewPosition)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.73,.69),barLace);
          roughnessFactor=mix(roughnessFactor,.76,barLace);
        }
        diffuseColor.a=barBlend*barAmount*.79;
        #include <lights_physical_fragment>
      `)
    };
    slate=new T.MeshStandardMaterial({roughness:.64,vertexColors:true});
    slate.name='Bank / water-worn stone';
    // A broad crown and worn bevel, with a darker toe embedded in the bed.
    const poly=new T.IcosahedronGeometry(1,1),a=poly.attributes.position;
    const colors=[];
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i),q=.97+.087*Math.sin(x*5.73-z*3.87+y*2);
      a.setXYZ(i,x*q+.13*y,Math.min(y*.93,.63+.16*x)+.06*z,z*q);
      const light=.48+.57*clamp(y+.39);colors.push(light,light,light)
    }
    poly.computeVertexNormals();poly.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    stone=poly
  }

  // One deterministic pocket of exposed stone along a cut. Largest slabs
  // occupy the waterline, progressively smaller shingle trails downriver.
  const colors=[0x827663,0x554c43,0x655f54,0x746e67,0x777772,0x9b9180,0x535458];
  function scatter(out,x,z,east,R){
    const span=.21+.27*R(),n=7+Math.floor(6*R());
    const flowDir=east?0:1.571;
    for(let i=0;i<n;i++){
      const f=i/n,a=flowDir+(R()-.5)*3.25;
      const size=i===0?span:span*(.23+.65*R())*(1-f*.64);
      const d=i===0?0:span*(1.1+2.9*f)*(.44+R());
      const u=x+d*Math.cos(a),v=z+d*Math.sin(a),y=GH(u,v);
      if(y<level-size*.56||y>level+.24||SH.slopeAt(u,v)>1.04||SH.trails?.bridge?.(u,v))continue;
      const q=new T.Quaternion().setFromEuler(new T.Euler((R()-.5)*.36,flowDir+(R()-.5)*2.4,(R()-.5)*.3,'YXZ'));
      const scale=new T.Vector3(size,size*(.38+.22*R()),size*(.51+.35*R()));
      const m=new T.Matrix4().compose(new T.Vector3(u,y-.01,v),q,scale);
      const c=new T.Color(colors[Math.floor(R()*colors.length)]).multiplyScalar(.79+.28*R()+clamp((y-level)*5)*.19);
      out.push([m,c])
    }
  }
  function make(ch){
    const C=World.CH,x0=ch.ci*C,z0=ch.cj*C;
    const nearby=streams.filter(r=>{
      const along=r.axis==='x'?x0:z0,across=r.axis==='x'?z0:x0;
      return along+C>r.from-9&&along<r.to+9&&across+C>r.base-r.reach&&across<r.base+r.reach
    });
    if(!nearby.length)return;
    const stride=C+1,mask=new Float32Array(stride*stride),axis=new Uint8Array(mask.length);
    let intersects=false;
    // Restrict the overlay to channel corridors. The terrain, rather than
    // nominal river width, determines the precise shoreline in a confluence.
    for(const r of nearby){
      const east=r.axis==='x',v=east?z0:x0;
      for(let i=0;i<=C;i++){
        const t=(east?x0:z0)+i,over=Math.max(r.from-t,t-r.to,0);
        if(over>8)continue;
        const center=r.f(t)-v,w=(r.w+2.2)*Math.hypot(1,r.f(t+.5)-r.f(t-.5));
        const start=Math.max(0,Math.floor(center-w-2)),end=Math.min(C,Math.ceil(center+w+2));
        for(let j=start;j<=end;j++){
          const k=east?i+j*stride:j+i*stride;
          const f=clamp((w+2-Math.hypot(j-center,over))*.5);
          if(f>mask[k]){mask[k]=f;axis[k]=east?1:0;intersects=true}
        }
      }
    }
    if(!intersects)return;
    const src=ch.ground.geometry.attributes,pos=src.position.array,nor=src.normal.array;
    const p=[],n=[],uv=[],weights=[],ix=[],batch=[],id=new Int32Array(mask.length).fill(-1);
    const R=GX.rng(land.seed^Math.imul(ch.ci,41189)^Math.imul(ch.cj,499979));
    function put(k){
      if(id[k]===-1){
        const j=3*k,x=pos[j],z=pos[j+2];
        id[k]=p.length/3;p.push(x,pos[j+1],z);n.push(nor[j],nor[j+1],nor[j+2]);
        uv.push((x*.91+z*.41)*.32,(z*.91-x*.41)*.32);
        weights.push(mask[k],axis[k])
      }
      ix.push(id[k])
    }
    for(let j=0;j<C;j++)for(let i=0;i<C;i++){
      const a=i+j*stride,b=a+1,c=a+stride,d=c+1;
      if(!(mask[a]||mask[b]||mask[c]||mask[d]))continue;
      const ha=pos[3*a+1],hb=pos[3*b+1],hc=pos[3*c+1],hd=pos[3*d+1];
      const low=Math.min(ha,hb,hc,hd),high=Math.max(ha,hb,hc,hd);
      if(low>level+.84||high<level-.58)continue;
      put(a);put(c);put(b);put(b);put(c);put(d);
      if(mask[a]<.75||R()>.18||low>=level||high<level)continue;
      // A crossing of either leading edge belongs to exactly one cell.
      const dx=(ha<level)!==(hb<level),dz=(ha<level)!==(hc<level);
      if(!dx&&!dz)continue;
      scatter(batch,x0+i+(dx?(level-ha)/(hb-ha):0),z0+j+(dx?0:(level-ha)/(hc-ha)),axis[a],R)
    }
    if(!ix.length)return;
    materials();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('bank',new T.Float32BufferAttribute(weights,2));
    g.setIndex(ix);g.computeBoundingSphere();g.computeBoundingBox();
    g.boundingBox.expandByScalar(3);
    const bar=new T.Mesh(g,silt);
    bar.name='River bank / silt';bar.renderOrder=1;bar.receiveShadow=true;
    if(batch.length){
      const pieces=new T.InstancedMesh(stone,slate,batch.length);
      for(let i=0;i<batch.length;i++){
        pieces.setMatrixAt(i,batch[i][0]);pieces.setColorAt(i,batch[i][1])
      }
      pieces.name='River bank / stones';pieces.receiveShadow=true;
      bar.add(pieces)
    }
    scene.add(bar);return bar
  }
  function release(bar){
    if(!bar)return;
    scene.remove(bar);bar.geometry.dispose();bar.children[0]?.dispose()
  }
  function flush(){
    for(const bar of tiles.values())release(bar);
    tiles.clear()
  }
  function enable(on){
    if(active===!!on)return;
    active=!!on;
    // Prepare the relief canvases in idle time, before the player walks
    // up to a river. On a display toggle keep just the two small canvases
    // and release the GL allocation, as with the other environment layers.
    if(active){
      if(!texture)globalThis.requestIdleCallback?.(()=>{if(active)texture??=gravel()});
    }else{
      flush();land=null;streams=[];
      silt?.dispose();slate?.dispose();stone?.dispose();texture?.map.dispose();texture?.normalMap.dispose();
      silt=slate=stone=null
    }
  }
  function update(){
    if(!active)return;
    const next=SH.terrain(),p=G.camTarget;
    if(land!==next){
      flush();land=next;
      streams=land?Array.from(new Set([...(land.rivers||[]),...(land.wrivers||[]),...(land.masses||[]).flatMap(m=>m.rivers||[])])):[]
    }
    if(!land)return;
    full.value=Sea.on&&Sea.mesh?.visible?1:0;
    flow.value=GFX.uTime.value;
    for(const [ch,bar] of tiles)if(!ch.ground.parent){release(bar);tiles.delete(ch)}
    const C=World.CH;let updated=false;
    for(const ch of World.chunks.values()){
      const dx=(ch.ci+.5)*C-p.x,dz=(ch.cj+.5)*C-p.z;
      const close=dx*dx+dz*dz<125*125&&p.x<SH.DUN.x;
      if(close&&!tiles.has(ch))tiles.set(ch,make(ch));
      const bar=tiles.get(ch);
      if(!bar)continue;
      if(!updated){
        camera.updateMatrixWorld();clip.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));updated=true
      }
      bar.visible=close&&ch.ground.visible&&clip.intersectsBox(bar.geometry.boundingBox);
      if(bar.children.length)bar.children[0].visible=dx*dx+dz*dz<106*106
    }
  }
  return {enable,update}
})();
