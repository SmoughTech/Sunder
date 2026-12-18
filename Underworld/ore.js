// Shared lode layout and pick targeting. Only the visual layer needs THREE.
// Stable node and piece ordinals let an excavated site remember each strike.
(function(root,build) {
  const api=build();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DeepOre=api;
})(globalThis, function() {
  'use strict';
  const {sin,cos,PI,hypot,abs,max,min,imul,floor}=Math, tau=2*PI;
  function random(key) {
    let state=key|0;
    return ()=>{
      state=(state+0x6d2b79f5)|0;
      let t=imul(state^(state>>>15),state|1);
      t^=t+imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296
    }
  }
  // Lodes are tied to the seed, never to rock added by a player. The seed
  // sampler excludes the history so an uphill cut cannot respawn nuggets.
  function generate(rock,seed) {
    const nodes=[],rand=random(seed^0x5875349);
    const field=rock.pristine||rock.density;
    function place(kind,x,y,z,nx,ny,nz,count) {
      const id=nodes.length,salt=imul(id+173,1197821)^seed,roll=random(salt);
      const pieces=[],node={id,kind,x,y,z,nx,ny,nz,salt,pieces};
      nodes.push(node);
      const offset=roll()*tau;
      for(let i=0;i<count;i++) {
        const a=offset+(i-1+.2*(roll()-.5))*tau/(count-1);
        const width=i===0?.06:.34+.058*roll();
        const u=width*cos(a),v=width*sin(a);
        const w=i===0?.465+.05*roll():.222+.108*roll();
        const r=i===0?.304+.037*roll():.23+.064*roll();
        // Local u,v run across the stone. w points out of the wall/floor.
        pieces.push({x:x+u*ny+nz*u+w*nx,y:y+v*(1-ny)+ny*w,z:z+v*ny-nx*u+nz*w,r,a});
      }
    }
    function foot(q,theta,dist){
      const x=q.x+q.rx*dist*cos(theta),z=q.z+q.rz*dist*sin(theta);
      let hi=q.y+1.7,lo=q.y-2.1;
      for(let i=0;i<11;i++){
        const h=(hi+lo)/2;
        if(field(x,h,z)>0)lo=h;else hi=h
      }
      return {x,y:hi,z}
    }
    function floorNode(kind,q,theta,dist=.46) {
      const p=foot(q,theta,dist);
      place(kind,p.x,p.y-.022,p.z,0,1,0,4+floor(4*rand()))
    }
    // A pair on the approach leaves the excavation line down the middle clear.
    place('copper',-1.4,-.017,3.6,0,1,0,5);
    place('tin',1.4,-.017,3.6,0,1,0,4);
    // These seams start buried, only exposed once the tunnel cuts into them.
    place('coal',-1.49,.99,-.34,1,0,0,5);
    place('copper',1.48,1.02,-1.45,-1,0,0,4);
    for(const q of rock.rooms){
      if(q.y===0&&q.z>0)continue;
      if(q.y===0){
        floorNode('iron',q,-.36,.415);
        floorNode('coal',q,PI-.18,.423);
        continue
      }
      // Deeper chambers improve the odds rather than changing entire layers.
      const pool=q.y<-17?['coal','iron','titanium','mythril','mythril','titanium']:
        q.y<-9?['iron','coal','titanium','copper','iron','titanium']:
        ['copper','iron','tin','coal','iron'];
      const roll=()=>pool[floor(rand()*pool.length)];
      const a=rand()*tau;
      const rare=q.y<=-20&&rand()<.12;
      floorNode(rare?'star':roll(),q,a,.46);
      floorNode(roll(),q,a+PI+.7*(rand()-.5),.465);
      // A blind seam below the edge of some chambers rewards prospecting.
      if(rand()<.62){
        const t=a+PI*.55;
        place(roll(),q.x+q.rx*.84*cos(t),max(-23.03,q.y-1.45),q.z+q.rz*.84*sin(t),0,1,0,4);
      }
    }
    return nodes
  }
  function supported(rock,n){
    // Only the exposed, connected part of a lode may be struck. Remove
    // unsupported deposits from sight and targeting after cutting under them.
    const d=rock.density;
    return d(n.x-.22*n.nx,n.y-.22*n.ny,n.z-.22*n.nz)>0 ||
      d(n.x-.46*n.nx,n.y-.46*n.ny,n.z-.46*n.nz)>0
  }
  function target(rock,nodes,gone,p,dir){
    const len=hypot(dir.x,dir.z);
    if(!(len>.001&&Number.isFinite(len)))return null;
    const dx=dir.x/len,dz=dir.z/len,sy=p.y+1.03;
    let best=null,score=Infinity;
    for(const n of nodes){
      if(abs(n.y-sy)>2.2||abs(n.x-p.x)>2.8||abs(n.z-p.z)>2.8)continue;
      if(!supported(rock,n))continue;
      for(let index=0;index<n.pieces.length;index++){
        const {x,y,z,r}=n.pieces[index],u=x-p.x,v=y-sy,w=z-p.z;
        const dot=dx*u+dz*w;
        if(dot<.02||dot>2.15||abs(v)>1.36)continue;
        const cross=abs(dx*w-dz*u),dist=hypot(u,v,w);
        if(cross>r+.12+.14*dot||dist>2.38||dot<.58*hypot(u,w))continue;
        const quality=cross+.22*dist+.08*abs(v);
        if(quality>=score||gone.has(n.id+':'+index))continue;
        const steps=max(1,Math.ceil(dist/.092));
        let clear=true;
        for(let k=1;k<=steps;k++){
          const t=k/steps;
          if(rock.density(p.x+t*u,sy+t*v,p.z+t*w)>.005){clear=false;break}
        }
        if(!clear)continue;
        best={id:n.id,index,kind:n.kind,x,y,z};score=quality
      }
    }
    return best
  }
  // Each mineral has its own fracture profile [height,radius]. Hues run
  // from dark inclusions and tarnish to the narrow polished edge.
  const ores={
    copper:{palette:[0x542a21,0xa7411d,0xe97331,0xffb059,0xffdf9c],sides:6,h:1,
      shape:[[-.84,.62],[-.21,1.08],[.53,.98],[.76,.72],[.91,.48]]},
    tin:{palette:[0x333949,0x77838c,0xb0c4cb,0xe4edef,0xfff6e1],sides:5,h:.92,
      shape:[[-.93,.51],[-.49,.89],[.16,1.03],[.68,.86],[.84,.61]]},
    coal:{palette:[0x0f0f18,0x171923,0x252536,0x474658,0x8e8894],sides:5,h:1.04,
      shape:[[-.8,.83],[-.3,.91],[.42,1.11],[.86,.54]]},
    iron:{palette:[0x2b2021,0x673429,0xb25a34,0xca8c60,0xf3c28d],sides:6,h:.97,
      shape:[[-.77,.7],[-.28,1.01],[.53,.97],[.87,.63]]},
    titanium:{palette:[0x313945,0x6a7e95,0xb7d1ee,0xe7f0fb,0xf8fbff],sides:5,h:1.18,
      shape:[[-.83,.74],[.06,.89],[.65,.72],[.89,.5]]},
    mythril:{palette:[0x134864,0x276499,0x32a6d9,0x8ceeff,0xe0fcff],sides:6,h:1.34,
      shape:[[-.79,.57],[-.34,.94],[.64,.79],[1.08,.23]]},
    star:{palette:[0x483675,0x8e64c4,0xb08fff,0xe0ccff,0xfffdff],sides:5,h:1.48,
      shape:[[-.85,.48],[.06,.77],[.77,.59],[1.12,.14]]}
  };
  function art(group,rock,nodes,gone){
    const T=THREE,V=T.Vector3,up=new V(0,1,0),origin=new T.Group();
    origin.name='Ore outcrops';
    group.add(origin);
    const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:.06});
    const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.38});
    const burst=new T.MeshBasicMaterial({vertexColors:true});
    const talus=[0x191821,0x302a2b,0x474145,0x605754,0x94847a];
    const rubble=[0x26232a,0x39353a,0x56525b,0x77717b,0xb7ad9b];
    const cache=new Map(),flying=[],feet=new V();
    const color=hex=>{
      if(!cache.has(hex))cache.set(hex,new T.Color(hex));
      return cache.get(hex)
    };
    let time=0,current=null,quantity=gone.size;
    // Build flat-shaded asymmetric wedges. A split ridge and an inclined
    // cap give each chunk a readable outline at the elevated game camera.
    function build(n){
      const pos=[],rgb=[],bands=[];
      const rand=random(n.salt^0x22506),axis=new V(n.nx,n.ny,n.nz);
      const alignment=new T.Quaternion().setFromUnitVectors(up,axis);
      const at=new V(n.x,n.y,n.z);
      const local=(x,y,z)=>new V(x,y,z).applyQuaternion(alignment).add(at);
      function tri(a,b,c,shade,lum){
        const {r,g,b:blue}=color(shade);
        rgb.push(r*lum,g*lum,blue*lum,r*lum,g*lum,blue*lum,r*lum,g*lum,blue*lum);
        pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
      }
      function wedge(p,r,h,ratio,angle,count,shape,pal,metallic=false){
        const a=cos(angle),b=sin(angle);
        const plane=(x,y,z)=>new V(a*x-b*z,y,b*x+a*z).applyQuaternion(alignment).add(p);
        const lean=(rand()-.5)*.45,pitch=(rand()-.5)*.62,slant=(rand()-.5)*.32;
        const around=Array.from({length:count},(_,i)=>{
          const ang=(i+.29*(rand()-.5))*tau/count,w=.82+.36*rand();
          return [r*cos(ang)*w,r*sin(ang)*w*ratio,.16*(rand()-.5),rand()]
        });
        let prev;
        for(let layer=0;layer<shape.length;layer++){
          const [y,scale]=shape[layer];
          const ring=around.map(([x,z,hue])=>{
            const k=scale*(.94+.12*rand());
            return plane(x*k+lean*y*h,(y+hue)*h+(x*pitch+z*slant)*k,z*k)
          });
          if(!prev&&metallic){
            // A vein is seen from below as the detached chunk tumbles.
            const base=plane(lean*y*h,(y-.05)*h,0);
            for(let i=0;i<count;i++)tri(ring[i],ring[(i+1)%count],base,pal[1],.82);
          }
          if(prev){
            const bevel=layer===shape.length-1;
            for(let i=0;i<count;i++){
              const j=(i+1)%count;
              const v=around[i][3];
              const idx=min(4,(layer===1?0:1)+(bevel?1:0)+floor(v*2.4));
              const lum=.8+rand()*.28;
              tri(prev[i],ring[i],prev[j],pal[idx],lum);
              tri(prev[j],ring[i],ring[j],pal[min(4,idx+(rand()<.3?1:0))],lum+.05);
              if(metallic&&bevel&&v>.25){
                // Small, sharply polished slivers. These stay attached to
                // the struck fragment when the piece leaves its stone socket.
                const u=ring[i].clone().lerp(prev[i],.29);
                const t=ring[j].clone().lerp(ring[i],.16);
                const shift=axis.clone().multiplyScalar(.003);
                tri(u.add(shift),ring[i].clone().add(shift),t.add(shift),pal[4],1.3)
              }
            }
          }
          prev=ring
        }
        const top=shape[shape.length-1][0];
        const center=plane(lean*top*h,(top+.105)*h,0);
        for(let i=0;i<count;i++){
          const index=metallic?(rand()<.78?3:4):2;
          tri(prev[i],center,prev[(i+1)%count],pal[index],.84+rand()*.31)
        }
      }
      const type=ores[n.kind];
      const base=[[-.95,.71],[-.18,1],[.53,.82],[.75,.54]];
      wedge(at,.66,.40,.83,rand()*tau,9,base,talus);
      for(let i=0;i<10;i++){
        const t=(i+rand()*.5)*tau/10,d=.448+.11*rand(),r=.124+.104*rand();
        wedge(local(d*cos(t),0,d*sin(t)),r,.14+.15*rand(),.78,t+.35,5,base,i%3?talus:rubble)
      }
      const count=pos.length/3;
      for(const piece of n.pieces){
        const p=new V(piece.x,piece.y,piece.z),start=pos.length/3;
        const {r,a}=piece;
        wedge(p,r,r*type.h,.82+rand()*.13,a,type.sides,type.shape,type.palette,true);
        const side=local(.84*r*cos(a-.78),.16*r,.84*r*sin(a-.78)).sub(at);
        wedge(p.clone().add(side),r*.37,.51*r*type.h,.84,a+1.42,5,type.shape,type.palette,true);
        bands.push({start,end:pos.length/3,p,shown:false})
      }
      const geo=new T.BufferGeometry();
      const colors=new T.Float32BufferAttribute(rgb,3);
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',colors);geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,[stone,metal]);
      mesh.name=n.kind+' '+n.id;
      mesh.receiveShadow=true;mesh.castShadow=true;origin.add(mesh);
      // One fixed buffer per outcrop. Mining only rewrites active indices.
      geo.setIndex(new T.BufferAttribute(new Uint16Array(pos.length/3),1));
      const index=geo.index.array;
      for(let i=0;i<count;i++)index[i]=i;
      geo.addGroup(0,count,0);geo.addGroup(count,0,1);
      function refresh(){
        const fixed=supported(rock,n);
        let k=count;
        for(let i=0;i<bands.length;i++){
          const band=bands[i],p=band.p;
          band.shown=fixed&&!gone.has(n.id+':'+i)&&rock.density(p.x,p.y,p.z)<=.005;
          if(band.shown)for(let j=band.start;j<band.end;j++)index[k++]=j
        }
        geo.groups[1].count=k-count;geo.index.needsUpdate=true;
        mesh.visible=k>count
      }
      function light(i,h){
        const b=bands[i];if(!b)return;
        for(let k=b.start*3;k<b.end*3;k+=3){
          colors.array[k]=rgb[k]*(1+h)+h*.58;
          colors.array[k+1]=rgb[k+1]*(1+h)+h*.32;
          colors.array[k+2]=rgb[k+2]*(1+h)+h*.09
        }
        colors.needsUpdate=true
      }
      function knock(i,drop){
        const b=bands[i];if(!b)return;
        const chunk=new T.BufferGeometry();
        chunk.setAttribute('position',new T.Float32BufferAttribute(pos.slice(b.start*3,b.end*3),3));
        chunk.setAttribute('color',new T.Float32BufferAttribute(rgb.slice(b.start*3,b.end*3),3));
        chunk.translate(-b.p.x,-b.p.y,-b.p.z);
        const part=new T.Mesh(chunk,burst);
        part.position.copy(b.p);origin.add(part);
        const to=drop?new V(drop.x,drop.y+.13,drop.z):b.p.clone().lerp(feet,.62);
        flying.push({part,from:b.p,to,age:0})
      }
      refresh();
      return {mesh,refresh,light,knock}
    }
    const all=new Map();
    function changed(edit){
      for(const [id,item] of all){
        const n=nodes[id];
        if(edit&&abs(edit.x-n.x)>edit.r+abs((edit.x2??edit.x)-edit.x)+1.65)continue;
        if(edit&&abs(edit.z-n.z)>edit.r+abs((edit.z2??edit.z)-edit.z)+1.65)continue;
        item.refresh()
      }
    }
    function chip(hit,drop){
      const item=all.get(hit.id);
      if(item){item.knock(hit.index,drop);item.refresh()}
    }
    function update(dt,p,hit){
      dt=min(.1,max(0,dt));time+=dt;
      feet.set(p.x,p.y+.19,p.z);
      if(gone.size!==quantity){changed();quantity=gone.size}
      for(const n of nodes){
        const near=abs(n.y-p.y)<4.2&&(n.x-p.x)**2+(n.z-p.z)**2<18**2;
        let item=all.get(n.id);
        if(!item&&near){item=build(n);all.set(n.id,item)}
        if(item)item.mesh.visible=near&&item.mesh.geometry.groups[1].count>0
      }
      if(current&&(!hit||current.id!==hit.id||current.index!==hit.index)){
        all.get(current.id)?.light(current.index,0)
      }
      current=hit;
      if(hit)all.get(hit.id)?.light(hit.index,.64+.16*sin(time*6));
      for(let i=flying.length-1;i>=0;i--){
        const q=flying[i],t=(q.age+=dt)/.30;
        if(t>=1){
          origin.remove(q.part);q.part.geometry.dispose();flying.splice(i,1);
          continue
        }
        q.part.position.lerpVectors(q.from,q.to,t);
        q.part.position.y+=1.82*t*(1-t);
        q.part.rotation.set(4.2*t,3*t,1.38*t);
        q.part.scale.setScalar(1-.71*t*t)
      }
    }
    function dispose(){
      group.remove(origin);
      for(const item of all.values())item.mesh.geometry.dispose();
      for(const q of flying)q.part.geometry.dispose();
      stone.dispose();metal.dispose();burst.dispose();
      all.clear();flying.length=0
    }
    return {update,changed,chip,dispose}
  }
  return {generate,target,art}
});
