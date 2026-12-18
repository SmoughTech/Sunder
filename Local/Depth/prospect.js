// This projection is a preview only. The game host handles every hit, checks
// the current owner, then sends everyone the authoritative surface change.
const prospect=(()=>{
  const {hypot,sin,cos,PI}=Math;
  const verts=new Float32Array(32*2*3),geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(verts,3));
  const mat=new THREE.LineBasicMaterial({color:0xfcd38c,transparent:true,opacity:.9,depthWrite:false});
  const arc=new THREE.LineSegments(geo,mat);
  arc.name='Pickaxe reach';arc.frustumCulled=false;arc.visible=false;scene.add(arc);
  let current=null,hold=null;
  function own(key){
    const h=Towers.hexes().get(key);
    if(!h||h.main==='town')return false;
    if(h.main)return Forts.st[h.main]?.owner===Net.name;
    const t=Towers.towerIn(key);return !!(t?.built&&t.owner===Net.name)
  }
  function reset(){
    current=hold=null;arc.visible=false
  }
  function sync(pits){
    reset();earth.reset(pits);groundArt.reset()
  }
  function changed(p){
    earth.put(p);groundArt.changed(p.x,p.z);
    if(hold&&hypot(p.x-hold.x,p.z-hold.z)<.3)hold.pit=p.id
  }
  function allowed(c){
    return !Net.mountId&&!Net.deck&&!Net.climb&&!Net.roll&&!Net.swim&&!Net.you?.carry&&c.pos.x<SH.DUN.x
  }
  function plan(c){
    const {x,z}=c.pos,key=SH.hexKeyAt(x,z);
    const q=earth.aim(x,z,c.aim.x,c.aim.z,c.faceYaw);
    const owned=own(key),inside=q.key===key?owned:own(q.key);
    const dry=SH.WL-earth.base(q.x,q.z)<=.08;
    let rock=false;
    const reach=SH.WEAPONS[Net.you?.equip?.main]?.reach||.56;
    const sn=sin(c.faceYaw),cs=cos(c.faceYaw);
    for(const b of Rocks.map.values()){
      const dx=b.x-x,dz=b.z-z;
      if(Math.abs(dx)>4||Math.abs(dz)>4)continue;
      const d=hypot(dx,dz);
      if(d<reach+b.s*.85+.55&&(dx*sn+dz*cs)>.3*d){rock=true;break}
    }
    return {...q,owned,inside,dry,rock,ok:owned&&inside&&dry&&!rock}
  }
  function grip(q){
    hold={x:q.x,z:q.z,mx:Input.mx,my:Input.my,pit:q.pit?.id};
  }
  function target(c,point){
    // The cursor stays on the same strike point as the ground recedes. A
    // deliberate aim change or a step out of reach releases that point.
    if(!hold||!Input.lDown||Input.rDown||Aim.hover||hypot(Input.mx-hold.mx,Input.my-hold.my)>22||
      hypot(c.pos.x-hold.x,c.pos.z-hold.z)>2.45){hold=null;return point}
    return point.set(hold.x,earth.height(hold.x,hold.z),hold.z)
  }
  function draw(q){
    const {x,z,pit}=q;
    const r=pit?.open?.55:.36;
    mat.color.setHex(pit?.open?0x9be3c7:0xffce76);
    let j=0;
    for(let i=0;i<32;i++)for(let n=0;n<2;n++){
      const a=(i+n*.97)*PI/16;
      const u=x+cos(a)*r,v=z+sin(a)*r;
      verts[j++]=u;verts[j++]=earth.height(u,v)+.065;verts[j++]=v
    }
    geo.attributes.position.needsUpdate=true;arc.visible=true
  }
  function update(c,show,hide){
    arc.visible=false;current=null;
    if(!allowed(c)||Aim.hover)return hide();
    const q=current=plan(c);
    if(q.rock)return hide();
    if(!q.owned||!q.inside)return show('EXCAVATION','Digging requires your own tile',q.owned?'Aim inside your boundary':'');
    if(!q.dry)return show('EXCAVATION','Aim at dry ground','');
    draw(q);
    const p=q.pit;
    if(p?.open)return show('PASSAGE OPEN','Walk into the opening to descend','E   Collect loose stone');
    if(p)return show('DIGGING   /   '+p.depth.toFixed(1)+' M','Hold LMB to dig deeper',p.hits+' of '+earth.maxHits+' strikes     E   Collect stone');
    show('YOUR LAND','Hold LMB to dig','Aim at ground within reach')
  }
  function status(){return {aim:current,pits:earth.list().length}}
  return {reset,sync,changed,plan,target,grip,allowed,update,status,clear(){arc.visible=false;current=null}}
})();
