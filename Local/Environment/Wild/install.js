// The simulation owns the scene root, collision joints and mount sockets.
// Attach a single visual rig when an animal first comes into view.
const Wildlife=(()=>{
  const T=THREE,V=T.Vector3;
  const species={horse:WildHorse,cattle:WildHerd,elk:WildHerd,deer:WildHerd,goat:WildHerd,boar:WildHerd,
    wolf:WildCanids,snow_wolf:WildCanids,ash_hound:WildCanids,fox:WildCanids,
    rabbit:WildFarm,chicken:WildFarm,bear:WildProwl,lion:WildProwl,lurker:WildProwl};
  const live=new Map(),pending=new Set(),carcasses=new Map(),failed=new Set();
  const lens=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Sphere(new V(),3);
  let errors=0;
  function discard(o){
    o.model.root.parent?.remove(o.model.root);
    if(o.legs){o.legs.mesh.parent?.remove(o.legs.mesh);o.legs.dispose()}
    o.model.dispose();
  }
  function release(b){
    pending.delete(b);
    const o=live.get(b);
    if(!o)return;
    live.delete(b);
    discard(o);
  }
  function make(b){
    const model=species[b.sp].make(b);
    const state={model,frame:WildStride.create(b)};
    if(!b.D.bird){
      state.legs=WildLegs.make(b,model);
      model.root.add(state.legs.mesh);
    }
    return state;
  }
  function applyPose(b,state,dt){
    WildStride.update(b,state.frame,dt);
    state.model.update(state.frame,dt);
    state.legs?.update(state.frame);
  }
  function dressCarcass(b){
    if(!species[b.sp])return;
    let state=carcasses.get(b.sp);
    if(!state){
      state=make(b);
      state.frame.near=true;
      applyPose(b,state,0);
      carcasses.set(b.sp,state)
    }
    b.root.add(state.model.root.clone());
  }
  function rider(b){
    if(G.player?.mountC===b)return G.player;
    return b.rider&&Net.chars.get(b.rider)?.c||null;
  }
  function pose(b,dt){
    const p=G.camTarget,x=b.pos.x-p.x,z=b.pos.z-p.z,d2=x*x+z*z;
    let state=live.get(b);
    try{
      if(!state){
        state=make(b);
        b.root.add(state.model.root);
        live.set(b,state);
      }
      const f=state.frame,t=G.time;
      f.rider=b.sp==='horse'?rider(b):null;
      f.near=!!f.rider||d2<(f.near?20*20:17*17);
      if(!f.near&&t>=f.time&&t-f.time<(d2>900?.062:.031)&&dt>0)return;
      const h=t>f.time&&f.time>=0?Math.min(.09,t-f.time):Math.min(.09,dt||0);
      applyPose(b,state,h);
      if(b.gearG&&b.sp!=='horse'){
        b.gearG.position.copy(f.body);b.gearG.quaternion.copy(f.rotation);
      }
      if(f.near&&b.alive&&!b.sleeping)WildSigns.step(b,f,h);
    }catch(err){
      errors++;failed.add(b.sp);release(b);
      if(errors<4)console.error('Animal rendering failed',b.sp,err?.stack||err)
    }
  }
  const old=Beast.prototype.pose,dispose=Beast.prototype.dispose,gear=Beast.prototype.setGear;
  Beast.prototype.pose=function(dt){
    const result=old.apply(this,arguments);
    if(!this.rigOnly&&species[this.sp]&&this.scene===scene&&!this.gone&&!this.fow&&this.root.parent===scene){
      // Pen animals have no riders or combat sockets. Defer only their visual
      // rig until the camera for this frame is available.
      const state=live.get(this);
      if(state&&this.inPen&&dt>0)state.penStep=dt;
      else if(state||G.player?.mountC===this)pose(this,dt);
      else pending.add(this)
    }
    return result
  };
  Beast.prototype.dispose=function(){release(this);return dispose.apply(this,arguments)};
  Beast.prototype.setGear=function(pg){
    if(this.sp==='horse'&&!this.rigOnly&&(pg?pg.join(','):'')!==(this.gearSig||'')){
      release(this);
      pending.add(this);
    }
    return gear.apply(this,arguments)
  };
  function frame(b){return live.get(b)?.frame||null}
  const seat=Character.prototype.ridePose;
  const forward=new V(),right=new V(),up=new V();
  Character.prototype.ridePose=function(){
    const o=seat.call(this),b=this.mountC,f=frame(b);
    if(!f||b.sp!=='horse'||this.horse)return o;
    const q=b.root.quaternion;
    forward.set(0,0,1).applyQuaternion(q);
    right.set(-1,0,0).applyQuaternion(q);
    up.set(0,1,0).applyQuaternion(q);
    const move=Math.min(1,f.speed*.52);
    const sway=.018*Math.sin(f.phase)*move;
    const post=.026*move*Math.max(0,-Math.cos(f.phase*2))*(1-f.run*.4);
    const world=(v,x,y,z)=>v.set(x,y,z).applyQuaternion(f.rotation).add(f.body)
      .multiplyScalar(b.ks||1).applyQuaternion(q).add(b.root.position);
    world(o.pel,sway,b.D.bh+.13+post,-.06);
    o.tu.copy(up).addScaledVector(forward,.064+.22*f.run+.045*move*Math.sin(f.phase))
      .addScaledVector(right,.057*f.turn).normalize();
    o.knee.copy(forward).addScaledVector(up,.37);
    o.kOut=1.22;(o.kR??=new V()).copy(right);
    // The stock joint scaler multiplies the lower leg about the saddle.
    // Keep short riders' ankles outside the barrel after that pass.
    const leg=Math.max(.51,(this.sc||1)*(this.body?.leg||1));
    const width=.39+Math.min(.202,Math.max(0,.81-leg)*.67);
    world(o.ftL,width,-.088,.075);world(o.ftR,-width,-.088,.075);
    if(this.armed===false){
      world(o.haL,.113,.735,.365);world(o.haR,-.113,.735,.365);
      o.hw=1;
    }else o.hw=0;
    return o
  };
  function reset(){
    for(const b of live.keys())release(b);
    for(const state of carcasses.values())discard(state);
    pending.clear();carcasses.clear();failed.clear();WildSigns.reset();
  }
  let lensReady=false;
  function inView(b){
    if(!lensReady){
      camera.updateMatrixWorld();
      lens.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      lensReady=true;
    }
    bounds.center.copy(b.root.position);bounds.center.y+=1;
    return lens.intersectsSphere(bounds)
  }
  function update(){
    lensReady=false;
    for(const b of live.keys()){
      if(b.gone||b.root.parent!==scene||b.fow)release(b);
      else if(b.inPen){
        const state=live.get(b),dt=state.penStep;
        if(!dt)continue;
        state.penStep=0;
        // Keep offscreen shadows moving. The generous sphere restores full
        // cadence before the animal crosses the edge, even on a camera snap.
        const elapsed=G.time-state.frame.time;
        if(elapsed<0||elapsed>=.08||inView(b))pose(b,dt);
      }
    }
    if(pending.size){
      for(const b of pending){
        if(b.gone||b.fow||b.root.parent!==scene||live.has(b)){pending.delete(b);continue}
        if(G.player?.mountC!==b&&!inView(b))continue;
        pending.delete(b);
        pose(b,0)
      }
    }
    WildSigns.update();
  }
  function status(){
    let near=0;for(const r of live.values())if(r.frame.near)near++;
    return {enabled:true,types:Object.keys(species).length,active:live.size,near,errors,failed:[...failed],effects:{...WildSigns.counts}}
  }
  return {reset,update,status,frame,dressCarcass};
})();
