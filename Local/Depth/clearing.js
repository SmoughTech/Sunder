// No grass grows through a building. Blades, ferns and ground tufts that
// fall inside the footprint of anything a player has placed are left out,
// and they return when the structure is removed. The game's grass meshes,
// wind and colours are kept: a covered instance is only shrunk to nothing.
const buildGrounds=(()=>{
  const {floor,abs}=Math,cell=6,grid=new Map(),hidden=new WeakMap();
  const slot=(i,j)=>(i+8192)*16384+(j+8192);
  let stamp='',next=0;
  function index(){
    grid.clear();
    for(const s of Structs.map.values()){
      if(s.ship!==undefined||s.type==='wagon')continue;
      // The lift's deck and head frame are wider than the shaft building.
      const r=(s.type==='mine_shaft'?2.4:s.r||1)+.3,o={x:s.x,z:s.z,r2:r*r};
      for(let i=floor((s.x-r)/cell);i<=floor((s.x+r)/cell);i++)
        for(let j=floor((s.z-r)/cell);j<=floor((s.z+r)/cell);j++){
          const k=slot(i,j),list=grid.get(k);
          if(list)list.push(o);else grid.set(k,[o])
        }
    }
  }
  function built(x,z){
    const list=grid.get(slot(floor(x/cell),floor(z/cell)));
    if(list)for(const o of list)if((o.x-x)**2+(o.z-z)**2<o.r2)return true;
    return false
  }
  // A hidden instance has its three basis columns set to zero, so every
  // blade collapses to a point and draws nothing. The originals are kept.
  const basis=[0,1,2,4,5,6,8,9,10];
  function trim(mesh){
    const attr=mesh?.instanceMatrix;
    if(!attr)return;
    const a=attr.array,before=hidden.get(mesh),off=[],kept=[];
    if(before){
      before.off.forEach((j,n)=>{for(let k=0;k<9;k++)a[j+basis[k]]=before.kept[n*9+k]});
      hidden.delete(mesh)
    }
    if(grid.size)for(let i=0;i<mesh.count;i++){
      const j=i*16;
      if(!built(a[j+12]+mesh.position.x,a[j+14]+mesh.position.z))continue;
      off.push(j);
      for(const k of basis){kept.push(a[j+k]);a[j+k]=0}
    }
    if(off.length)hidden.set(mesh,{off,kept});
    if(before||off.length)attr.needsUpdate=true
  }
  const grass=Grass.build,ferns=Grass.ferns,chunk=World.buildChunk;
  Grass.build=function(){const t=grass.apply(this,arguments);trim(t?.im);return t};
  Grass.ferns=function(t){const r=ferns.apply(this,arguments);trim(t?.fern);return r};
  World.buildChunk=function(){const ch=chunk.apply(this,arguments);trim(ch?.tufts);return ch};
  // Structures arrive, finish building and come down at any time. Look for
  // a change about once a second and redo the nearby greenery only then.
  function update(){
    const now=performance.now();
    if(now<next)return;
    next=now+900;
    let n=0,sum=0;
    for(const s of Structs.map.values()){n++;sum=(sum+s.id*31+floor(s.x*7)+floor(s.z*13))%1000003}
    const mark=n+':'+sum;
    if(mark===stamp)return;
    stamp=mark;index();
    for(const t of Grass.tiles.values()){trim(t.im);trim(t.fern)}
    for(const ch of World.chunks.values())trim(ch.tufts)
  }
  return {update,built}
})();
