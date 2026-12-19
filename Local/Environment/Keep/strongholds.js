// Client-side fixtures. The original object stays in charge of collision,
// storage, placements, hinge angles, interaction prompts and sight lines.
const Strongholds=(()=>{
  const supported=new Map(),records=new Map(),nearby=new Set(),pending=new Set(),failed=new Set();
  const add=(kit,names)=>{for(const name of names.split(' '))supported.set(name,kit)};
  add(KeepTowers,'claim_tower lookout guard_post town_banner');
  add(KeepPalings,'palisade_gate palisade_wall palisade_short palisade_ring palisade_curve');
  add(KeepJoinery,'log_floor log_wall log_window log_doorway log_roof log_steps log_fence log_gate brick_floor brick_wall brick_window brick_doorway tile_roof house_roof');
  for(const name of KeepFurnish.types)supported.set(name,KeepFurnish);
  const lens=new THREE.Frustum(),matrix=new THREE.Matrix4(),bounds=new THREE.Sphere(new THREE.Vector3(),10);
  let clock,scanAt=-1,px=Infinity,pz=Infinity,dirty=true,errors=0;
  const limit=(a)=>Math.min(1,Math.max(0,a));
  // Finished fixtures are rendered by the kits below. Preserve the simulation
  // state used by Structs.step and Town.update without building a second mesh.
  // Stockpiles still supply their cargo and guard posts their ownership flag.
  function structureRoot(d){
    const kit=supported.get(d.type);
    if(!kit||!d.built||d.preview||d.type==='stockpile'||d.type==='guard_post')return;
    if(d.ship!==undefined&&!(d.user&&kit===KeepFurnish))return;
    const root=new THREE.Group(),b=SH.BUILDS[d.type];
    if(kit===KeepJoinery&&/wall|window|doorway|roof/.test(b.shape))
      root.userData.mats=[{opacity:1,transparent:false,depthWrite:true}];
    if(b.shape==='doorway'||b.shape==='gate'||b.pal?.gate)root.userData.door=new THREE.Object3D();
    if(d.type==='brick_kiln')root.userData.smokeY=1.7;
    if(d.type==='furnace')root.userData.smokeY=2.4;
    if(d.type==='smoke_rack')root.userData.smokeY=1.3;
    return root;
  }
  function health(s){
    const cap=s.mhp||(s.type==='claim_tower'?SH.TOWER_HP:SH.structHp(s.type));
    return cap&&Number.isFinite(s.hp)?limit(s.hp/cap):1;
  }
  function ratio(s){
    if(s.built)return 1;
    const items=SH.BUILDS[s.type].needs;
    let total=0,count=0;
    for(const k in items){total+=items[k];count+=Math.min(items[k],s.have?.[k]||0)}
    return limit(count/(total||1));
  }
  function close(r,rad){
    const p=G.camTarget,s=r.s;
    return p&&s.obj.parent===scene&&(p.x-s.x)**2+(p.z-s.z)**2<rad*rad;
  }
  function report(e,key){
    ++errors;
    if(!failed.has(key)){failed.add(key);console.warn('Stronghold rendering · '+key,e?.stack||e)}
  }
  // Keep simulation nodes for interaction and placement. A piece can move
  // between Park and the scene without ever showing its old render mesh.
  function conceal(r){
    for(const child of r.s.obj.children){
      if(!child.visible||child===r.view?.root||r.view?.keep?.includes(child))continue;
      child.visible=false;r.hidden.add(child)
    }
  }
  function reveal(r,keep){
    for(const child of keep)if(r.hidden.delete(child))child.visible=true;
  }
  function release(r){
    pending.delete(r);
    const v=r.view;
    if(!v)return;
    nearby.delete(r);
    v.root.parent?.remove(v.root);
    r.view=null;
    try{KeepScars.clear(r);v.dispose?.()}catch(e){report(e,r.s.type+' cleanup')}
    conceal(r);
  }
  function mount(r){
    if(r.disabled)return;
    const s=r.s;
    try{
      const v=supported.get(s.type).make(s,r.d,r.progress);
      if(!v){r.disabled=true;reveal(r,r.hidden);return}
      r.view=v;
      if(v.keep)reveal(r,v.keep);
      s.obj.add(v.root);
      nearby.add(r);
    }catch(e){release(r);r.disabled=true;reveal(r,r.hidden);report(e,s.type)}
  }
  function track(s,d){
    if(!s||!supported.has(s.type)||d.preview||!s.obj)return;
    // A ship's original bunks are part of the hull itself. Only attach to
    // the independent objects placed on deck by a player.
    if(s.ship!==undefined&&!(s.real&&s.user&&KeepFurnish.types.has(s.type)))return;
    let r=records.get(s.id);
    const progress=ratio(s);
    if(r&&(r.s!==s||Math.abs(progress-r.progress)>.0001||r.d.bend!==d.bend||r.d.ins!==d.ins)){
      release(r);reveal(r,r.hidden);r=null;
    }
    if(!r){
      records.set(s.id,r={s,d,progress,hidden:new Set(),view:null,point:null});
      dirty=true;
    }
    if(!r.disabled)conceal(r);
    r.d=d;r.health=health(s);
    if(r.health>=1&&!s.burn)r.point=null;
  }
  function hit(e){
    const r=records.get(e.id);
    if(!r?.s.built)return;
    if(e.mx>0&&Number.isFinite(e.hp))r.health=limit(e.hp/e.mx);
    r.hit=e;
    if(!close(r,70))return;
    try{
      KeepScars.aim(r,e);
      KeepCollapse.hit(r.s,r.d,e);
    }catch(err){report(err,'impact')}
  }
  function fall(r){
    if(!r?.s.built||r.s.ship!==undefined||!close(r,80))return;
    try{KeepCollapse.fall(r.s,r.d,r.hit||{x:r.s.x,z:r.s.z,id:r.s.id})}
    catch(err){report(err,'collapse')}
  }
  const baseSet=Structs.set,baseDrop=Structs.drop,remove=Structs.remove,clear=Structs.clear;
  Structs.set=function(d){
    const prev=records.get(d.id);
    // Guard posts and territorial watchtowers keep the same ID as a ruin.
    if(prev?.s.built&&!d.built&&(d.type==='guard_post'||d.type==='claim_tower'))fall(prev);
    const result=baseSet.apply(this,arguments);
    if(supported.has(d.type))track(this.map.get(d.id),d);
    return result;
  };
  Structs.drop=function(s){
    const r=records.get(s.id);
    if(r){release(r);records.delete(s.id)}
    return baseDrop.apply(this,arguments);
  };
  // In-place rebuilds, loading another area and clearing the world all use
  // drop(). Only an actual removal packet can collapse an ordinary wall.
  Structs.remove=function(id){
    fall(records.get(id));return remove.apply(this,arguments);
  };
  Structs.clear=function(){
    reset();
    return clear.apply(this,arguments);
  };
  const priorEvent=onEvent;
  onEvent=function(e){
    if(e.k==='bash')hit(e);
    return priorEvent.apply(this,arguments);
  };
  for(const s of Structs.map.values())track(s,s);
  function reset(){
    clock=undefined;dirty=true;
    pending.clear();
    KeepCollapse.reset();
  }
  function update(){
    if(!G.camTarget)return;
    const t=G.time||0,p=G.camTarget,dt=clock===undefined?0:Math.min(.1,Math.max(0,t-clock));
    if(t<clock)reset();
    clock=t;
    if(dirty||t>scanAt||(p.x-px)**2+(p.z-pz)**2>7**2){
      scanAt=t+.38;px=p.x;pz=p.z;dirty=false;
      const range=Far.R+12;
      for(const r of nearby)if(!close(r,range+15))release(r);
      pending.clear();
      for(const r of records.values()){
        if(!r.disabled&&!r.view&&close(r,range))pending.add(r);
      }
    }
    if(pending.size){
      camera.updateMatrixWorld();
      lens.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const until=performance.now()+2.5;
      for(const r of pending){
        if(r.s.obj.parent!==scene)continue;
        // Visible pieces are ready for this draw. Warm nearby pieces outside
        // the camera only when their construction fits the frame budget.
        bounds.center.copy(r.s.obj.position);bounds.center.y+=3;
        if(!lens.intersectsSphere(bounds)&&(!close(r,42)||performance.now()>until))continue;
        pending.delete(r);
        mount(r);
      }
    }
    for(const r of nearby){
      if(!r.s.obj.visible)continue;
      try{
        r.view.update?.(dt,r.health);
        if(r.s.built&&(r.health<1||r.s.burn||r.scars))KeepScars.update(r);
      }catch(e){release(r);r.disabled=true;reveal(r,r.hidden);report(e,r.s.type+' update')}
    }
    try{KeepCollapse.update(dt)}catch(e){report(e,'debris')}
  }
  // A piece whose shape depends on its neighbours (a pitched roof) is made again when they change.
  function refresh(id){const r=records.get(id);if(!r)return;release(r);r.disabled=false;dirty=true}
  return {update,hit,reset,refresh,structureRoot,status:()=>({active:true,entries:records.size,nearby:nearby.size,types:supported.size,errors})};
})();
