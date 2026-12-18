// Render the exact same grid and b-c diagonals as the streamed ground.
// Project its vertices onto the surveyed centerline to get across/along UVs;
// the road never floats off a slope or cuts through a terrain triangle.
const Roads=(()=>{
  const T=THREE,C=World.CH,{min,max,floor,abs}=Math;
  const index=new Map(),tiles=new Map(),blades=new Map(),models=[];
  let network,material,enabled=false;
  const key=(x,z)=>x*256+z;
  function clear(){
    for(const tile of tiles.values())if(tile.mesh){scene.remove(tile.mesh);tile.mesh.geometry.dispose()}
    tiles.clear();index.clear();
    for(const {obj} of models)if(obj){
      scene.remove(obj);obj.traverse(o=>{
        o.geometry?.dispose();
        if(o.name==='Destination')o.material.map.dispose();
        o.material?.dispose();
      });
    }
    models.length=0;restoreGrass();
  }
  function prepare(roads){
    clear();network=roads;
    for(const r of roads){
      const P=r.points;
      for(let i=1;i<P.length;i++){
        const a=P[i-1],b=P[i],length=b.d-a.d;
        if(length<1e-5)continue;
        const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
        const s={a,b,dx,dz,length,r};
        for(let x=floor((min(a.x,b.x)-4)/C);x<=floor((max(a.x,b.x)+4)/C);x++)
          for(let z=floor((min(a.z,b.z)-4)/C);z<=floor((max(a.z,b.z)+4)/C);z++){
            const k=key(x,z);
            if(!index.has(k))index.set(k,[]);
            index.get(k).push(s);
          }
      }
      for(const b of r.bridges)models.push({p:b,bridge:true});
      for(const p of r.props)models.push({p});
    }
  }
  const fade=(a,b,t)=>{const v=min(1,max(0,(t-a)/(b-a)));return v*v*(3-2*v)};
  function build(ch){
    const {ci,cj,ground}=ch,lines=index.get(key(ci,cj));
    if(!lines)return {};
    const n=C+1,x0=ci*C,z0=cj*C,near=new Float32Array(n*n).fill(32);
    const u=new Float32Array(n*n),v=new Float32Array(n*n),pave=new Float32Array(n*n),alpha=new Float32Array(n*n);
    for(const {a,b,dx,dz,length,r} of lines){
      const i0=max(0,Math.ceil(min(a.x,b.x)-4)-x0),i1=min(C,floor(max(a.x,b.x)+4)-x0);
      const j0=max(0,Math.ceil(min(a.z,b.z)-4)-z0),j1=min(C,floor(max(a.z,b.z)+4)-z0);
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const k=j*n+i,x=x0+i-a.x,z=z0+j-a.z;
        const t=max(0,min(length,x*dx+z*dz)),d2=(x-dx*t)**2+(z-dz*t)**2;
        if(d2>16||d2>=near[k])continue;
        near[k]=d2;
        const d=a.d+t,edge=r.distance-d,dist=r.coast?d:min(d,edge);
        v[k]=d;
        u[k]=.5+Math.sign(x*dz-z*dx||1)*Math.sqrt(d2)/4.4;
        pave[k]=1-fade(9,45,dist);
        alpha[k]=fade(0,1.8,d)*(r.coast?fade(0,6,edge):fade(0,1.8,edge));
        if(a.span)alpha[k]*=1-fade(0,.92,min(t,length-t));
      }
    }
    const remap=new Int16Array(n*n).fill(-1),position=[],normal=[],uv=[],paving=[],end=[],tri=[];
    const g=ground.geometry.attributes;
    function vertex(k){
      if(remap[k]>=0)return remap[k];
      remap[k]=end.length;
      position.push(g.position.getX(k),g.position.getY(k)+.009,g.position.getZ(k));
      normal.push(g.normal.getX(k),g.normal.getY(k),g.normal.getZ(k));
      uv.push(u[k],v[k]);paving.push(pave[k]);end.push(alpha[k]);
      return remap[k];
    }
    for(let j=0;j<C;j++)for(let i=0;i<C;i++){
      const a=j*n+i,b=a+1,c=a+n,d=c+1;
      if(min(near[a],near[b],near[c],near[d])>5.76)continue;
      tri.push(vertex(a),vertex(c),vertex(b),vertex(b),vertex(c),vertex(d));
    }
    if(!tri.length)return {};
    const geo=new T.BufferGeometry();
    for(const [k,arr,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['paving',paving,1],['fade',end,1]])
      geo.setAttribute(k,new T.Float32BufferAttribute(arr,size));
    geo.setIndex(tri);geo.computeBoundingSphere();
    if(!material)material=TrailFinish.make();
    const mesh=new T.Mesh(geo,material);
    mesh.name='Old post road';mesh.renderOrder=-12;mesh.receiveShadow=true;
    scene.add(mesh);
    return {mesh,near,pave,x0,z0};
  }
  // Only flatten individual blades inside the travelled surface, restoring
  // the original instance matrices byte-for-byte when comparisons are off.
  function restoreGrass(){
    for(const [mesh,arr] of blades)if(arr.length&&mesh.parent){
      const m=mesh.instanceMatrix;
      for(let i=0;i<arr.length;i+=2)m.array[arr[i]]=arr[i+1];
      m.needsUpdate=true;
    }
    blades.clear();
  }
  function trim(mesh,tile){
    if(!mesh||blades.has(mesh))return;
    const arr=[];blades.set(mesh,arr);
    if(!tile?.mesh)return;
    const mat=mesh.instanceMatrix,a=mat.array;
    for(let i=0;i<mesh.count;i++){
      const k=i*16,x=a[k+12]+mesh.position.x-tile.x0,z=a[k+14]+mesh.position.z-tile.z0;
      if(x<0||x>=C||z<0||z>=C)continue;
      const n=C+1,l=floor(x)+floor(z)*n,q=x-floor(x),s=z-floor(z),d=tile.near;
      if(d[l]>11)continue;
      const dist=(d[l]*(1-q)+d[l+1]*q)*(1-s)+(d[l+n]*(1-q)+d[l+n+1]*q)*s;
      const shoulder=1.33+.47*tile.pave[l]+.33*((i*53%107)/107-.5);
      if(dist<shoulder*shoulder){
        arr.push(k+13,a[k+13]);
        a[k+13]-=2.6;
      }
    }
    if(arr.length)mat.needsUpdate=true;
  }
  function enable(on){
    if(enabled===on)return;
    enabled=on;
    if(!on)restoreGrass();
    for(const t of tiles.values())if(t.mesh)t.mesh.visible=on;
    for(const m of models)if(!m.bridge&&m.obj)m.obj.visible=on;
  }
  function update(){
    const roads=SH.trails.routes();
    if(roads!==network)prepare(roads);
    if(!network.length)return;
    for(const [ch,t] of tiles)if(!ch.ground.parent){
      if(t.mesh){scene.remove(t.mesh);t.mesh.geometry.dispose()}
      tiles.delete(ch);
    }
    if(enabled){
      for(const ch of World.chunks.values()){
        if(!tiles.has(ch))tiles.set(ch,build(ch));
        const t=tiles.get(ch);
        if(t.mesh)t.mesh.visible=ch.ground.visible;
        trim(ch.tufts,t);
      }
      for(const g of Grass.tiles.values()){
        const t=tiles.get(World.chunks.get(floor(g.i/2)+','+floor(g.j/2)));
        trim(g.im,t);trim(g.fern,t);
      }
      for(const m of blades.keys())if(!m.parent)blades.delete(m);
    }
    const center=G.camTarget;
    for(const m of models){
      const p=m.p;
      const near=(p.x-center.x)**2+(p.z-center.z)**2<(m.bridge?143:115)**2;
      // The walking surface remains visible in comparison mode, even when
      // someone switches settings while standing in the middle of a span.
      const show=near&&(m.bridge||enabled);
      if(show&&!m.obj){
        const obj=m.bridge?SpanArt.make(p):TrailArt.make(p.kind,p.seed,p);
        obj.position.set(p.x,m.bridge?0:GH(p.x,p.z)-.023,p.z);
        obj.rotation.y=m.bridge?Math.atan2(p.dx,p.dz):p.yaw;
        if(p.kind==='cart'||p.kind==='ruin'){
          const {x,z}=p;
          const slope=new T.Vector3(GH(x-1,z)-GH(x+1,z),2,GH(x,z-1)-GH(x,z+1)).normalize();
          obj.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),slope));
        }
        scene.add(obj);m.obj=obj;
      }
      if(m.obj)m.obj.visible=show;
    }
  }
  function weather(put){
    if(enabled)for(const t of tiles.values())if(t.mesh?.visible)put(t.mesh,'trail');
    for(const m of models)if(m.bridge&&m.obj?.visible)put(m.obj.children[0],'solid');
  }
  return {update,enable,weather};
})();

// Mounted prediction normally uses the river bed directly instead of supportAt.
// Keep the rider and mount on the same deck as the local host.
const originalPredict=predict;
predict=function(dt){
  const y=Net.localY;
  originalPredict(dt);
  if(!Net.ride||!Net.mountId||!Net.you||Net.deck||Net.swim)return;
  const c=me(),mount=c?.mountC;
  if(!mount||SH.BOATS[mount.sp]||!Number.isFinite(y))return;
  const h=SH.trails.deck(c.pos.x,c.pos.z,y);
  if(h>Net.localY)c.groundY=Net.localY=Net.ground=mount.gy=h;
};
