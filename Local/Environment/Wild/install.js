// Keep all simulation and targeting on the original Beast. The local pose
// renders as one additional group, leaving the native scene root intact.
const Wildlife=(()=>{
  const T=THREE,V=T.Vector3;
  const species={horse:WildHorse,elk:WildHerd,deer:WildHerd,goat:WildHerd,boar:WildHerd,
    wolf:WildCanids,snow_wolf:WildCanids,ash_hound:WildCanids,fox:WildCanids,
    rabbit:WildFarm,chicken:WildFarm,bear:WildProwl,lion:WildProwl,lurker:WildProwl};
  const live=new Map(),reserved=new WeakSet(),failed=new Set();
  let enabled=false,errors=0,buildTime=-1;
  function release(b){
    const o=live.get(b);
    if(!o)return;
    live.delete(b);
    for(const node of o.hidden)node.visible=true;
    if(b.D.bird&&b.legs)for(const L of b.legs)L.up.visible=!b.sleeping;
    o.model.root.parent?.remove(o.model.root);
    if(o.legs){o.legs.mesh.parent?.remove(o.legs.mesh);o.legs.dispose()}
    o.model.dispose();
  }
  function mount(b){
    const model=species[b.sp].make(b),hidden=[];
    const state={model,frame:WildStride.create(b),hidden};
    live.set(b,state);
    if(!b.D.bird){
      state.legs=WildLegs.make(b,model);
      model.root.add(state.legs.mesh);
    }
    for(const node of b.root.children){
      if(node===b.gearG&&b.sp!=='horse')continue;
      if(node.visible){hidden.push(node);node.visible=false}
    }
    b.root.add(model.root);
    return state;
  }
  function rider(b){
    if(G.player?.mountC===b)return G.player;
    return b.rider&&Net.chars.get(b.rider)?.c||null;
  }
  function pose(b,dt){
    if(!enabled||!species[b.sp]||b.scene!==scene||reserved.has(b)||b.gone||failed.has(b.sp))return;
    const p=G.camTarget,x=b.pos.x-p.x,z=b.pos.z-p.z,d2=x*x+z*z;
    let state=live.get(b);
    if(b.root.parent!==scene||b.fow||d2>(state?52*52:45*45)){
      if(state)release(b);return
    }
    try{
      // When entering a herd in play, upgrade one animal per frame. The
      // others keep animating normally until their detailed rig is ready.
      if(!state){
        if(Net.connected&&G.player?.mountC!==b){
          if(buildTime===G.time)return;
          buildTime=G.time
        }
        state=mount(b)
      }
      const f=state.frame,t=G.time;
      f.rider=b.sp==='horse'?rider(b):null;
      f.near=!!f.rider||d2<(f.near?20*20:17*17);
      if(!f.near&&t>=f.time&&t-f.time<(d2>900?.062:.031)&&dt>0)return;
      const h=t>f.time&&f.time>=0?Math.min(.09,t-f.time):Math.min(.09,dt||0);
      WildStride.update(b,f,h);
      state.model.update(f,h);
      state.legs?.update(f);
      if(b.D.bird)for(const L of b.legs)L.up.visible=false;
      if(b.gearG&&b.sp!=='horse'){
        b.gearG.position.copy(f.body);b.gearG.quaternion.copy(f.rotation);
      }
      if(f.near&&b.alive&&!b.sleeping)WildSigns.step(b,f,h);
    }catch(err){
      errors++;failed.add(b.sp);release(b);
      console.error('Local animal fallback',b.sp,err?.stack||err)
    }
  }
  const old=Beast.prototype.pose,dispose=Beast.prototype.dispose,gear=Beast.prototype.setGear;
  Beast.prototype.pose=function(dt){
    const first=!this._head;
    const result=old.apply(this,arguments);
    if(!first)pose(this,dt);
    return result
  };
  Beast.prototype.dispose=function(){release(this);return dispose.apply(this,arguments)};
  Beast.prototype.setGear=function(pg){
    if(this.sp==='horse'&&(pg?pg.join(','):'')!==(this.gearSig||''))release(this);
    return gear.apply(this,arguments)
  };
  // A centaur's horse is an internal, headless rig with a separate wardrobe.
  const centaur=Character.prototype.makeHorse;
  Character.prototype.makeHorse=function(){
    const ret=centaur.apply(this,arguments);
    if(this.horse)reserved.add(this.horse);
    return ret
  };
  function frame(b){return enabled&&live.get(b)?.frame||null}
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
    failed.clear();buildTime=-1;WildSigns.reset();
  }
  function enable(on){
    if(enabled===on)return;
    enabled=on;
    if(!on)reset()
  }
  function update(){
    if(!enabled)return;
    for(const [b,r]of live){
      if(b.gone||b.root.parent!==scene||b.fow){release(b);continue}
      if(r.frame.time<0)pose(b,0)
    }
    WildSigns.update();
  }
  function status(){
    let near=0;for(const r of live.values())if(r.frame.near)near++;
    return {enabled,types:Object.keys(species).length,active:live.size,near,errors,failed:[...failed],effects:{...WildSigns.counts}}
  }
  return {enable,reset,update,status,frame};
})();
