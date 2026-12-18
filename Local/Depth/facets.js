// The original boulder remains the foot support, collider and dark host rock.
// Replace only the mineral decoration. Fragments are embedded in the actual
// fractures of its mesh and have a stable order for each boulder ID.
const outcropEvent=(()=>{
  const T=THREE, {PI,cos,sin,sqrt,min,max,ceil,round}=Math;
  const groups=new Map(),links=new Map(),white=new T.Color(1,1,1);
  const ores={
    copper:  ['lump',0xd57233,0xf4a358,0x48a589],
    iron:    ['plate',0xc35a32,0xe78649,0x8d4227],
    tin:     ['plate',0xced5dc,0xf3f7ff,0xaebdc6],
    coal:    ['lump',0x292735,0x32333d,0x16191f],
    flint:   ['lump',0x47516d,0x737b93,0x313d58],
    titanium:['spire',0xd9e2fa,0xf3faff,0x9faec1],
    mythril: ['prism',0x62d8ff,0xb3f2ff,0x7aaff7],
    crystal: ['prism',0xc899ff,0xeecbff,0xa575ee],
    star:    ['prism',0xc3b6ff,0xfff5ff,0xa388ff],
    obsidian:['spire',0x221431,0x392353,0x180f25],
    magmite: ['ember',0xff702a,0xffb139,0xe33e17]
  };
  const q=new T.Quaternion(),m=new T.Matrix4(),axis=new V3(0,1,0);
  const spin=new T.Quaternion(),size=new V3(),color=new T.Color();
  function geometry(kind){
    const pos=[],colors=[];
    function facet(a,b,c,k){
      pos.push(...a,...b,...c);
      for(let n=0;n<3;n++)colors.push(k,k,k);
    }
    const spike=kind==='spire'||kind==='prism',slab=kind==='plate'||kind==='ember';
    function shard(x,z,s,rise,tilt,phase){
      const n=spike?5:6;
      const ring=(y,r)=>Array.from({length:n},(_,i)=>{
        const a=phase+2*PI*i/n+.07*sin(i*17),k=r*s*(1+.14*cos(i*23+phase));
        return [x+cos(a)*k+y*tilt*s,rise*(y+.074*cos(i*15+phase)),z+sin(a)*k]
      });
      const base=ring(-.42,.91),waist=ring(spike?.66:.36,1),rim=ring(.82,spike?.79:.59);
      const top=[x+s*tilt,rise*(spike?1.36:.98),z+s*.08];
      for(let i=0;i<n;i++){
        const j=(i+1)%n,v=.86+.14*cos(i*13+phase*3);
        facet(base[i],waist[i],base[j],v*.51);
        facet(base[j],waist[i],waist[j],v*.66);
        facet(waist[i],rim[i],waist[j],v*.94);
        facet(waist[j],rim[i],rim[j],v*1.16);
        facet(top,rim[j],rim[i],v*1.63);
        if(i>0&&j>0)facet(base[0],base[i],base[j],.38)
      }
    }
    shard(0,0,1,1,spike?.21:.09,.27);
    if(!slab)shard(-.63,-.38,.53,spike?.68:.59,-.64,.73);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();return g;
  }
  // Dense pools keep a single draw per shape. Swap the last slot into a
  // vacant one when a rock is chipped or a 50 m chunk is unloaded.
  function pool(kind){
    if(groups.has(kind))return groups.get(kind);
    const bright=kind==='prism'||kind==='ember',slots=[];
    const mat=bright?new T.MeshBasicMaterial({vertexColors:true}):
      new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='lump'?.49:.35,metalness:.31});
    const geo=geometry(kind);
    let mesh;
    function reserve(n){
      const old=mesh;
      mesh=new T.InstancedMesh(geo,mat,n);mesh.name='Sunder minerals · '+kind;
      mesh.setColorAt(0,white);mesh.count=slots.length;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      if(old){
        mesh.instanceMatrix.array.set(old.instanceMatrix.array);
        mesh.instanceColor.array.set(old.instanceColor.array);
        scene.remove(old);old.dispose();
      }
      scene.add(mesh);
    }
    reserve(256);
    function add(matrix,tint){
      const n=slots.length;
      if(n===mesh.instanceMatrix.count)reserve(n*2);
      const entry={i:n};slots.push(entry);
      mesh.setMatrixAt(n,matrix);mesh.setColorAt(n,tint);mesh.count=n+1;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      return entry;
    }
    function remove(entry,contact){
      const i=entry.i,last=slots.pop();
      if(contact)contact.setFromMatrixPosition(m.fromArray(mesh.instanceMatrix.array,i*16));
      if(last!==entry){
        const j=last.i;
        mesh.instanceMatrix.array.copyWithin(i*16,j*16,j*16+16);
        mesh.instanceColor.array.copyWithin(i*3,j*3,j*3+3);
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
        last.i=i;slots[i]=last;
      }
      mesh.count=slots.length;
    }
    const group={add,remove,clear(){slots.length=0;mesh.count=0}};
    groups.set(kind,group);return group;
  }
  // Ray cast toward the origin from the exposed upper hemisphere in world
  // space, then solve the surface normal in the boulder's non-uniform scale.
  const ray=new T.Ray(),a=new V3(),b=new V3(),c=new V3(),p=new V3(),N=new V3(),P=new V3();
  const inv=new T.Matrix4(),normal=new T.Matrix3();
  function anchor(rock,angle,up){
    const vertices=Rocks.meshes[0].geometry.attributes.position;
    const k=sqrt(1-up*up);
    ray.direction.set(-cos(angle)*k,-up,-sin(angle)*k).transformDirection(inv);
    ray.origin.copy(ray.direction).multiplyScalar(-2);
    let best=Infinity;
    for(let i=0;i<vertices.count;i+=3){
      a.fromBufferAttribute(vertices,i);b.fromBufferAttribute(vertices,i+1);c.fromBufferAttribute(vertices,i+2);
      if(!ray.intersectTriangle(a,b,c,false,p))continue;
      const d=p.distanceToSquared(ray.origin);
      if(d>=best)continue;
      best=d;P.copy(p);N.crossVectors(b.sub(a),c.sub(a));
      if(N.dot(ray.direction)>0)N.negate();
    }
    if(!Number.isFinite(best))throw Error('Ore boulder has no anchor face');
    P.applyMatrix4(rock.M);N.applyNormalMatrix(normal);
  }
  const legacy={add:OreDecor.add,remove:OreDecor.remove,clear:OreDecor.clear};
  function install(r){
    const palette=ores[r.ore];
    if(!palette)return legacy.add.call(OreDecor,r);
    const cap=r.lodeCap||round(r.s*6)+2,count=min(cap,max(0,ceil(r.hp??cap)));
    const kind=palette[0],batch=pool(kind),pieces=[];
    const spike=kind==='prism'||kind==='spire',slab=kind==='plate'||kind==='ember';
    const scale=r.s*min(1.14,sqrt(8/cap));
    let seed=Math.imul(r.id,2654435761)>>>0;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const turn=rnd()*2*PI;
    inv.copy(r.M).invert();normal.getNormalMatrix(r.M);
    for(let i=0;i<count;i++){
      const yaw=turn+i*2.399963+(.5-rnd())*.24;
      const h=.975-.69*((i*.427+.24)%1);
      anchor(r,yaw,h);
      if(P.y<GH(P.x,P.z)+.025)anchor(r,yaw,.96);
      const sz=scale*(.84+rnd()*.31);
      if(spike)size.set(.088*sz,(.226+.125*rnd())*sz,.104*sz);
      else if(slab)size.set(.235*sz,.111*sz,.104*sz);
      else size.set(.152*sz,.139*sz,.148*sz);
      q.setFromUnitVectors(axis,N);
      q.premultiply(spin.setFromAxisAngle(N,rnd()*PI));
      m.compose(P,q,size);
      color.setHex(palette[1+i%3]).multiplyScalar(.88+.26*rnd());
      pieces.push(batch.add(m,color));
    }
    links.set(r.id,{pieces,batch,cap});
  }
  OreDecor.add=install;
  OreDecor.remove=function(r){
    const l=links.get(r.id);
    if(!l)return legacy.remove.call(this,r);
    for(const e of l.pieces)l.batch.remove(e);
    links.delete(r.id);
  };
  OreDecor.clear=function(){
    links.clear();
    for(const g of groups.values())g.clear();
    legacy.clear.call(this)
  };
  for(const r of Rocks.map.values())if(ores[r.ore]){
    legacy.remove.call(OreDecor,r);install(r)
  }
  return function onChip(e){
    if(e.k!=='mine'||e.rockId==null||!Number.isFinite(e.hp))return;
    const r=Rocks.map.get(e.rockId);
    if(!r){
      // A mining event can arrive after chunk sync but before its build pump.
      const pending=Chunks.pend.get('1:'+e.rockId);
      if(pending)pending[1].hp=min(pending[1].hp,e.hp);
      return
    }
    const l=links.get(r.id);
    if(!l||e.hp>=r.hp)return;
    r.hp=e.hp;
    const remaining=max(0,ceil(e.hp));
    while(l.pieces.length>remaining){
      l.batch.remove(l.pieces.pop(),P);
      if(G.player&&G.player.pos.distanceToSquared(P)<28*28){
        // Small non-collectible facets flick off the face. The original
        // item packet owns the actual pickup, its trajectory and lifetime.
        const tone=ores[r.ore][2];
        FXS.spawn(P,(e.x-P.x)*2+.4,1.62,(e.z-P.z)*2+.1,tone,.31,12);
        FXS.spawn(P,(e.x-P.x)*2-.3,1.83,(e.z-P.z)*2-.22,tone,.35,12)
      }
    }
  }
})();
