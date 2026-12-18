// The pit-head on the surface is the top of the same lift that stands at the
// landing below: the oak deck, uprights, windlass, handwheel, lantern, lever
// and counterweight, under a head frame. It replaces the picture of the
// game's mine shaft building. The building itself, its footprint, health,
// ownership and blueprint cost are untouched.
const pitHeads=(()=>{
  const T=THREE,heads=new Map(),point=new T.Vector3();
  function build(s){
    const g=new T.Group();g.name='Pit-head lift';
    g.position.set(s.x,s.y+.32,s.z);g.rotation.y=s.rot||0;
    // The lift is modelled around the landing's own origin.
    const inner=new T.Group();inner.position.z=-6.65;g.add(inner);
    scene.add(g);
    return {s,g,inner,lift:WorkLift.create(inner,null,{surface:true})}
  }
  function drop(id){
    const h=heads.get(id);if(!h)return;
    h.lift.dispose();scene.remove(h.g);
    if(h.s.obj)h.s.obj.visible=true;
    heads.delete(id)
  }
  let next=0;
  // carAt(key): height of the car at the pit-head (0 at rest, negative as it
  // sinks), or null while it is below. restsAt(key): true when it waits here.
  function update(dt,c,carAt,restsAt){
    const now=performance.now(),x=c.pos.x,z=c.pos.z;
    if(now>=next){
      next=now+500;
      const seen=new Set();
      for(const s of Structs.map.values()){
        if(s.type!=='mine_shaft'||!s.built||s.ship!==undefined||Math.abs(s.x-x)>70||Math.abs(s.z-z)>70)continue;
        seen.add(s.id);
        let h=heads.get(s.id);
        if(h&&(h.s.x!==s.x||h.s.z!==s.z||h.s.rot!==s.rot)){drop(s.id);h=null}
        if(!h)heads.set(s.id,h=build(s));
        h.s=s;
        if(s.obj)s.obj.visible=false
      }
      for(const id of [...heads.keys()])if(!seen.has(id))drop(id)
    }
    for(const h of heads.values()){
      const key=SH.hexKeyAt(h.s.x,h.s.z),y=carAt(key),deck=y==null?-2.3:y;
      h.g.updateMatrixWorld(true);
      h.inner.worldToLocal(point.set(x,c.groundY||0,z));
      // The counterweight comes up out of the shaft as the car goes down.
      h.lift.update(dt,{x:point.x,y:point.y,z:point.z},{car:y,here:restsAt(key),weight:-1.5+3.3*Math.min(1,-deck/2.3)})
    }
  }
  function clear(){for(const id of [...heads.keys()])drop(id)}
  return {update,clear}
})();
