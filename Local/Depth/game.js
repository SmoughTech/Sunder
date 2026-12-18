// Adapt the shared excavation geometry to Sunder's actual networked actor.
// The mine has no panel and no extra keys: a pickaxe, one ring showing where
// it will land, F at the lift, and torches set with the right mouse button.
const workings=(()=>{
  let site=null,info=null,repeat=0,surfaceHint=null;
  // How far a torch or the lift lantern lights the mine, in metres.
  const REACH=4;
  const shrouded=new Map();
  function unshroud(o){
    const hidden=shrouded.get(o);
    if(!hidden)return;
    for(const m of hidden)m.visible=true;
    shrouded.delete(o)
  }
  const {hypot,sin,cos,abs,min,max,PI}=Math;
  if(SH.BUILDS?.mine_shaft)SH.BUILDS.mine_shaft.desc='A timbered shaft with a lift down to the workings beneath this tile. Press F to ride down and F at the lift to return. Tunnel through the rock with a pickaxe to uncover boulders of copper, tin and coal. Needs a mine blueprint in your bags (travelling peddlers sell them), which is used up. One shaft to a tile.';
  // A torch set in the ground is a world item of its own type. E picks it
  // up as an ordinary torch again.
  SH.ITEMS.placed_torch={name:'Torch',stack:1,kind:'res'};
  defItem('placed_torch',{name:'Torch',slot:null,cat:'Light',desc:'A torch set in the ground. Pick it up to carry it again.'});
  const mine=()=>SH.WEAPONS[Net.you?.equip?.main]?.mine||0;
  const playing=()=>Net.connected&&!!me()?.alive&&me()?.state==='active'&&!G.uiFocus&&!G.invOpen&&!Build.type&&!BuildMode.on;
  function close(){
    if(site){
      site.lift?.dispose();site.fx?.dispose();site.view?.dispose();
      if(site.env&&!scene.environment)scene.environment=site.env
    }
    for(const o of [...shrouded.keys()])unshroud(o);
    site=info=null;repeat=0
  }
  const at=x=>site&&abs(site.x-x)<41?site:null;

  // ---- the lift -------------------------------------------------------
  // The host owns each car. A message gives where it rests or how its trip
  // is timed; from that every client plays the same motion at both ends.
  const cars=new Map(),clock=()=>performance.now()/1000;
  let aboard=null;
  function carMsg(m){
    cars.set(m.key,{at:m.at,top:m.top,bottom:m.bottom,trip:m.trip&&{dir:m.trip.dir,t0:clock()+m.trip.left},slot:m.slot});
    if(m.slot!==undefined&&m.trip)aboard=m.key;
    else if(aboard===m.key)stepOff()
  }
  function stepOff(){
    aboard=null;Net.snapNext=true;Net.hist=[]
  }
  function carNow(key){
    const L=cars.get(key);
    if(!L)return {top:0,bottom:null,end:'top',done:true,resting:true};
    if(!L.trip)return {...WorkCar.state(L.at,null,0),resting:true};
    const s=WorkCar.state(L.at,L.trip,clock()-L.trip.t0);
    if(s.done){L.at=s.end;L.trip=null;L.slot=undefined;if(aboard===key)stepOff();s.resting=true}
    return s
  }
  // While this player is on a moving car, prediction holds them to it.
  const hold={x:0,y:0,z:0};
  const carried={x:0,y:0,z:0,motion:{sweep(p){
    p.x=hold.x;p.y=hold.y;p.z=hold.z;p.vx=p.vy=p.vz=0;p.grounded=true;p.impact=0;return p
  }}};
  function ride(){
    const L=aboard&&cars.get(aboard);
    if(!L||!L.trip||L.slot===undefined||!L.top||!L.bottom)return null;
    const s=carNow(aboard);
    if(s.done)return null;
    const spot=s.end==='top'?WorkCar.topSpot(L.top,L.slot):WorkCar.bottomSpot(L.bottom,L.slot);
    hold.x=spot.x;hold.z=spot.z;hold.y=s.end==='top'?L.top.y+s.top:L.bottom.y+s.bottom;
    return carried
  }
  function leverPrompt(key,end,way){
    const L=cars.get(key),s=carNow(key);
    if(L?.trip)return aboard===key?'':'The lift is moving';
    return (end==='top'?s.top:s.bottom)!=null?'<kbd>F</kbd> Pull the lever to ride the lift '+way:
      '<kbd>F</kbd> Pull the lever to call the lift '+(end==='top'?'up':'down')
  }

  // ---- boulders -------------------------------------------------------
  // The host adds an uncovered boulder as a normal rock. Stand it on the
  // tunnel floor, keep the surface colouring, and let the walking test see it.
  const addRock=Rocks.add,dropRock=Rocks.remove;
  function seat(s,d){
    s.pinY=s.y;
    try{addRock.call(Rocks,d)}finally{s.pinY=null}
    const r=Rocks.map.get(d.id);
    if(!r)return;
    s.lodes.set(d.id,{x:d.x-s.x,z:d.z-s.z,s:d.s});
    if(!r.ore){
      const m=Rocks.meshes[r.v||0];
      m.setColorAt(r.idx,ROCK_GREY);
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
  Rocks.add=function(d){
    const s=at(d.x);
    if(!s||this.map.has(d.id))return addRock.call(this,d);
    seat(s,d)
  };
  Rocks.remove=function(id){
    if(site)site.lodes.delete(id);
    return dropRock.call(this,id)
  };
  function lodeAhead(s,c){
    const reach=SH.WEAPONS[Net.you?.equip?.main]?.reach||.56,yaw=c.faceYaw??c.yaw;
    const fx=sin(yaw),fz=cos(yaw),px=c.pos.x-s.x,pz=c.pos.z-s.z;
    const aim=hypot(c.aim.x-c.pos.x,c.aim.z-c.pos.z);
    let best=null,near=1e9;
    for(const b of s.lodes.values()){
      const dx=b.x-px,dz=b.z-pz,d=hypot(dx,dz);
      // Aiming at the ground short of a boulder digs the ground instead.
      if(aim<d-b.s*.85-.3)continue;
      if(d>reach+b.s*.85+.55||(dx*fx+dz*fz)/(d||1)<.3)continue;
      if(d<near){near=d;best=b}
    }
    return best&&{x:best.x-fx*best.s*.7,y:best.s*.55,z:best.z-fz*best.s*.7}
  }

  function open(m){
    close();
    const {x,y,z,data}=m,rock=DeepRock.create(data.seed,true);
    data.cuts.forEach(rock.add);
    const s=site={x,y,z,data,rock,lodes:new Map(),view:null,entered:false,until:performance.now()+9000};
    s.motion=DeepMotion.create(WorkLodes.solid(rock,()=>s.lodes.values()));
    // Boulders that were already streamed keep their place after a resync.
    for(const r of [...Rocks.map.values()]){
      if(abs(r.x-x)>=41)continue;
      if(abs(r.y-y)>.01){
        const d={id:r.id,x:r.x,z:r.z,s:r.s,rot:r.rot,hp:r.hp,ore:r.ore};
        dropRock.call(Rocks,r.id);seat(s,d)
      }else s.lodes.set(r.id,{x:r.x-x,z:r.z-z,s:r.s})
    }
  }
  function mount(s){
    const {data,rock}=s;
    const view=s.view=DeepView.create(rock,s,{dark:true,plain:true});
    s.fx=DeepImpact.create(view.group,rock,data.seed);
    s.lift=WorkLift.create(view.group,rock);
    s.lantern=s.lift.lantern;
    // The lift's lantern is the only light the mine itself provides.
    if(s.lantern)s.lantern.distance=REACH+.5;
    s.entered=true
  }
  function pickup(s,p,it){
    return DeepTools.canTake(s.rock,p,{x:it.tx-s.x,y:it.ty-s.y,z:it.tz-s.z})
  }
  const nearest=Items.nearest,loot=UI.lootItems;
  Items.nearest=function(x,z,r){
    if(!at(x)||!info)return nearest.apply(this,arguments);
    let best=null;
    for(const it of this.map.values()){
      const d=hypot(it.tx-x,it.tz-z);
      if(d<r&&pickup(site,info.p,it)){r=d;best=it}
    }
    return best
  };
  UI.lootItems=function(){
    const pile=loot.apply(this,arguments);
    return site&&info?pile.filter(it=>pickup(site,info.p,it)):pile
  };
  // Loose items behind a wall stay out of sight until the passage opens.
  function fragments(s){
    for(const it of Items.map.values()){
      if(!it.obj||!at(it.tx))continue;
      it.obj.visible=s.view.visible(it.tx-s.x,it.ty-s.y,it.tz-s.z)
    }
    // The same goes for boulders: one that stands in a passage the miner
    // cannot see into is not drawn, however it is lit.
    for(const [id,b] of s.lodes){
      const r=Rocks.map.get(id);
      if(!r)continue;
      const reach=b.s*.95+.25;
      let seen=s.view.visible(b.x,.5,b.z);
      for(let i=0;i<6&&!seen;i++)seen=s.view.visible(b.x+reach*cos(i*PI/3),.5,b.z+reach*sin(i*PI/3));
      if(seen===b.seen)continue;
      b.seen=seen;
      const m=Rocks.meshes[r.v||0];
      m.setMatrixAt(r.idx,seen?r.M:ZERO_M);m.instanceMatrix.needsUpdate=true;
      if(r.ore){
        if(!seen)OreDecor.remove(r);
        else if(r.dec==null)OreDecor.add(r)
      }
    }
  }
  function receive(m){
    if(m.op==='car')return carMsg(m);
    if(m.op==='open')return open(m);
    if(m.op==='close')return close();
    if(m.op==='move'){
      Net.snapNext=true;Net.hist=[];Net.auto=null;repeat=0;
      Input.lDown=Input.lPress=false;
      if(site)site.grade=undefined;
      return
    }
    const s=site;
    if(!s||s.x!==m.x||m.revision<=s.data.rev)return;
    if(m.revision!==s.data.rev+1){
      if(!s.sync){s.sync=true;setTimeout(()=>{if(s===site)send({t:'workings',op:'sync'})},490)}
      return
    }
    s.data.rev=m.revision;
    if(m.op==='cut'){
      const e=m.edit;
      s.rock.add(e);s.data.cuts.push(e);
      s.view?.refresh(e);
      s.fx?.hit(m.point,m.normal,e.kind,e.fill);
      s.grade=e.flat?e.y-e.r+.14:undefined;
      SFX.clink(new V3(s.x+m.point.x,s.y+m.point.y,s.z+m.point.z))
    }
  }
  const message=onMsg,worldReset=resetWorld,event=onEvent;
  onMsg=function(m){
    if(m.t==='workings')return receive(m);
    if(m.t==='welcome'){cars.clear();aboard=null;for(const l of m.lifts||[])carMsg(l)}
    return message(m)
  };
  onEvent=function(e){if(e.k==='mine')outcropEvent(e);return event(e)};
  resetWorld=function(...args){close();cars.clear();aboard=null;pitHeads.clear();return worldReset(...args)};
  // The lift works like the shaft above it: F rides it back to the surface.
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyF'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!site||!info?.near||!playing()||
      /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)send({t:'workings',op:'travel',recall:false})
  },true);
  const prompt=interactPrompt;
  interactPrompt=function(c,y){
    if(site&&info?.near&&at(c.pos.x)&&c.state==='active')return leverPrompt(site.data.key,'bottom','up');
    if(!at(c.pos.x)&&c.pos.x<SH.DUN.x&&!Net.mountId&&c.state==='active'){
      const head=Structs.nearest(c.pos.x,c.pos.z,2.4,s=>s.built&&s.type==='mine_shaft');
      if(head)return leverPrompt(SH.hexKeyAt(head.x,head.z),'top','down')
    }
    return prompt(c,y)
  };
  const actions=playerActions;
  playerActions=function(...args){
    const c=me();
    if(site&&c&&at(c.pos.x)&&mine()&&Input.lDown&&!Input.rDown&&playing()&&!Aim.hover){
      if(Net.armed&&G.time>=repeat&&c.combat.st==='idle'&&info?.repeatable)Input.lPress=true;
      if(Input.lPress)repeat=G.time+.5
    }
    return actions(...args)
  };
  // Keep the native hover ray for other actors, then aim at the local floor
  // plane. Marching over a height map can otherwise hit the storey above us.
  const mouse=mouseWorld;
  mouseWorld=function(){
    const point=mouse();
    if(!site?.entered||Aim.hover)return point;
    aimPlane.constant=-Net.localY;
    return raycaster.ray.intersectPlane(aimPlane,_aimP)||point
  };

  // ---- torches --------------------------------------------------------
  // With a torch in the off hand a small ring follows the pointer, up to
  // three metres out. Right click sets the torch there. This works the
  // same above and below ground; the host makes the final checks.
  const torches=new Map();
  const setItem=Items.set,itemModel=Items.model;
  Items.set=function(d){
    const result=setItem.call(this,d);
    if(d.type==='placed_torch'){const it=this.map.get(d.id);if(it)torches.set(d.id,it)}
    return result
  };
  Items.model=function(id){
    if(id!=='placed_torch')return itemModel.call(this,id);
    const g=new THREE.Group(),t=weaponModel('torch');
    t.position.y=.13;g.add(t);g.scale.setScalar(1.5);
    g.traverse(o=>{if(o.isMesh)o.castShadow=false});
    return g
  };
  const torchHeld=()=>Net.you?.equip?.off==='torch';
  const spot=new THREE.Mesh(new THREE.RingGeometry(.105,.135,28),new THREE.MeshBasicMaterial({
    color:0xffb347,transparent:true,opacity:.92,toneMapped:false,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));
  spot.name='Torch placement';spot.rotation.x=-PI/2;spot.renderOrder=1002;spot.visible=false;spot.frustumCulled=false;
  scene.add(spot);
  function torchAim(c){
    if(!torchHeld()||!playing()||Net.mountId||Net.deck||Net.swim||Net.climb||Aim.hover)return null;
    let dx=c.aim.x-c.pos.x,dz=c.aim.z-c.pos.z;
    const d=hypot(dx,dz);
    if(!Number.isFinite(d))return null;
    if(d>3){dx*=3/d;dz*=3/d}
    const x=c.pos.x+dx,z=c.pos.z+dz,s=at(c.pos.x);
    let y,ok;
    if(s){
      const here=Number.isFinite(Net.localY)?Net.localY:s.y;
      y=s.y+s.motion.floor(x-s.x,here-s.y+.3,z-s.z);
      ok=abs(y-here)<.7&&s.rock.density(x-s.x,y-s.y+.9,z-s.z)<0&&
        DeepTools.canTake(s.rock,{x:c.pos.x-s.x,y:here-s.y,z:c.pos.z-s.z},{x:x-s.x,y:y-s.y,z:z-s.z})
    }else{
      if(c.pos.x>SH.DUN.x)return null;
      y=SH.terrainH(x,z);ok=y>=SH.WL+.02
    }
    return {x,y,z,ok}
  }
  // Take the right button before the game reads it as a block.
  window.addEventListener('mousedown',e=>{
    if(e.button!==2||e.target?.tagName!=='CANVAS')return;
    const c=me();
    if(!c||!torchHeld()||!playing())return;
    const q=torchAim(c);
    if(!q)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(q.ok)send({t:'workings',op:'torch',x:+q.x.toFixed(2),z:+q.z.toFixed(2)})
  },true);
  // Set torches burn through the game's own light pool, beside campfires,
  // torch posts and torches carried in the hand.
  const lightPool=Lights.update;
  Lights.update=function(){
    const kept=Town.lights.length,power=1.9/(.35+.65*(G.night||0));
    for(const [id,it] of torches){
      if(!Items.map.has(id)){torches.delete(id);continue}
      if(!it.rest||it.obj?.visible===false)continue;
      Town.lights.push({x:it.tx,y:it.ty+1.05,z:it.tz,i:power,fire:1,fy:it.ty+.92,fw:.2,fh:.4})
    }
    try{lightPool.call(this)}finally{Town.lights.length=kept}
    // Underground a flame reaches a few metres and no further. Past that
    // the rock gets no light at all.
    if(site?.entered)for(const l of this.pool)if(l.intensity>0){
      l.distance=REACH;l.intensity*=1.35
    }
  };

  function draw(s,c,dt){
    const data=s.data;
    const p={x:c.pos.x-s.x,y:Net.localY-s.y,z:c.pos.z-s.z,grounded:Net.onGround,
      vx:c.vel.x,vz:c.vel.z,gradeY:s.grade};
    const T=G.camTarget,angle=G.camYaw||0;
    // Keep the user's wheel position and camera shake. At neutral zoom a
    // small pocket is framed more closely than a cavern with open exits.
    const v=s.view.camera(dt,p,{x:T.x-s.x,y:T.y-s.y,z:T.z-s.z},G.zoom);
    const frame=min(1,max(0,(G.zoom-.5)*2));
    const space=max(0,min(1,((s.open??0)-345)/740));
    s.spread=(s.spread||0)+(space-(s.spread||0))*(1-Math.exp(-dt*3.25));
    v.zoom-=(.385-.36*s.spread)*frame;
    const x=s.x+v.x,y=s.y+v.y,z=s.z+v.z,d=v.zoom-G.zoom;
    camera.position.x+=x-T.x+sin(angle)*8.6*d;
    camera.position.y+=y-T.y+13.5*d;
    camera.position.z+=z-T.z+cos(angle)*8.6*d;
    camera.lookAt(x,y+.6,z);camera.updateMatrixWorld(true);
    const light=s.view.update(dt,p,null,false);
    s.open=light.visibleCells;
    fragments(s);
    const lift=carNow(data.key);
    s.fx.update(dt,p,light.depth);s.lift.update(dt,p,{car:lift.bottom,here:lift.resting&&lift.bottom!=null});
    // No daylight reaches the workings. Only the lift lantern and torches
    // light the rock: turn off the sky, the fill lights and crystal glow.
    hemi.intensity=0;sun.intensity=0;
    // Sunder also lights every surface from a sky reflection probe and adds
    // a sky-coloured edge light in its shaders. Neither needs a lamp, so
    // both have to go or the miner and floor stay visible in the dark.
    if(scene.environment){s.env=scene.environment;scene.environment=null}
    GFX.uRim.value=0;
    scene.background.setHex(0);scene.fog.color.setHex(0);
    s.view.group.traverse(o=>{if(o.isLight&&o!==s.lantern)o.intensity=0});
    const lamps=[];
    if(s.lantern&&s.lantern.intensity>0)lamps.push({x:-1.7,y:1.5,z:6.9,r:REACH+.5});
    for(const it of torches.values())
      if(it.rest&&at(it.tx)&&it.obj?.visible!==false)lamps.push({x:it.tx-s.x,y:it.ty-s.y+1.05,z:it.tz-s.z,r:REACH});
    for(const e of Net.chars.values()){
      const o=e.c;
      if(o?.offObj&&o.offDef?.id==='torch'&&o.offObj.visible&&at(o.pos.x))
        lamps.push({x:o.pos.x-s.x,y:(o===c?p.y:(o.groundY??s.y)-s.y)+1.3,z:o.pos.z-s.z,r:REACH})
    }
    // Past the reach of every flame a figure is not drawn at all. Some
    // character materials keep a faint glow of their own without any light.
    for(const e of Net.chars.values()){
      const o=e.c;
      if(!o?.segs||!at(o.pos.x))continue;
      const ox=o.pos.x-s.x,oz=o.pos.z-s.z;
      const lit=lamps.some(l=>(l.x-ox)**2+(l.z-oz)**2<l.r*l.r);
      if(lit){unshroud(o);continue}
      // The game shows name tags afresh each frame. Another miner's name
      // must not give them away in the dark; your own stays as a marker.
      if(o!==c&&o.tag)o.tag.visible=false;
      // A character is a set of loose parts in the world scene, not a group.
      let hidden=shrouded.get(o);
      for(const m of Object.values(o.segs).concat([o.weaponObj,o.offObj,o.cape?.mesh,o.horse?.root])){
        if(!m?.visible)continue;
        if(!hidden)shrouded.set(o,hidden=new Set());
        m.visible=false;hidden.add(m)
      }
    }
    for(const l of lamps)l.d=(l.x-p.x)**2+(l.z-p.z)**2;
    lamps.sort((a,b)=>a.d-b.d);
    s.view.lamps(lamps);
    const yaw=c.faceYaw??c.yaw,dir={x:sin(yaw),z:cos(yaw),range:min(3.2,hypot(c.aim.x-c.pos.x,c.aim.z-c.pos.z))};
    const ready=playing()&&mine()&&Net.armed&&!Aim.hover;
    const lode=ready&&lodeAhead(s,c);
    const plan=ready&&!lode&&DeepTools.strike(s.rock,p,dir);
    if(plan?.ok&&hypot(plan.point.x-p.x,plan.point.z-p.z)>2.45)plan.ok=false;
    const strike=lode?{ok:true,point:{x:lode.x,y:p.y+lode.y,z:lode.z},edit:{}}:plan;
    s.view.cursor(p,strike,!!strike);
    info={p,near:hypot(p.x,p.y,p.z-6)<3.05,repeatable:!!lode||!!plan?.ok}
  }
  const track=updateCamera;
  updateCamera=function(dt){
    track(dt);
    const c=me();
    if(site&&(!Net.connected||!c||!at(c.pos.x)&&(site.entered||performance.now()>site.until)))close();
    if(site&&c&&at(c.pos.x)&&Number.isFinite(Net.localY)){
      if(!site.view)mount(site);
      draw(site,c,dt)
    }
    if(c&&c.pos.x<SH.DUN.x){
      pitHeads.update(dt,c,key=>carNow(key).top,key=>{const s=carNow(key);return s.resting&&s.top!=null});
      buildGrounds.update()
    }
    const q=c&&torchAim(c);
    spot.visible=!!q;
    if(q){
      spot.position.set(q.x,q.y+.04,q.z);
      spot.material.color.setHex(q.ok?0xffb347:0x9a968a);
      spot.material.opacity=q.ok?.92:.45
    }
    // Borrow the weapon hint underground and hand the game's own text back
    // on the surface, where a pickaxe only breaks boulders.
    const hint=$('whint'),text='LMB dig or break boulders';
    if(hint){
      if(site&&mine()){
        if(hint.textContent!==text){surfaceHint=hint.textContent;hint.textContent=text}
      }else if(hint.textContent===text&&surfaceHint!=null)hint.textContent=surfaceHint
    }
  };
  function status(){
    return site?{active:site.entered,x:site.x,y:site.y,z:site.z,key:site.data.key,
      cuts:site.data.cuts.length,boulders:site.lodes.size,torches:torches.size,...info}:{active:false,torches:torches.size}
  }
  return {at,status,ride}
})();
window.PlayWorkings={status:workings.status};
