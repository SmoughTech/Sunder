'use strict';
window.Ridge=(()=>{
  const files=window.deepFiles,ui=DeepHUD,canvas=renderer.domElement;
  const {abs,min,max,round,sqrt,sin,cos,hypot,PI}=Math;
  let save,rock,motion,view,land,vault,fx,miner,swing=null,keys=new Set(),held=0,once=0;
  let aim={x:0,z:-1,range:3},target=null,locked=false,ready=false,block=false,stopped=false;
  let p,ptr=null,jump=false,dirty=false,flushing=Promise.resolve(),cool=0,clock=0,last=0,frame=0;
  let lit={depth:0,shade:0},lastSave=0,lastStable,known=new Set(),timers;
  let ore,mining=false;
  const aimRay=new THREE.Raycaster(),plane=new THREE.Plane(new V3(0,1,0)),hitPos=new V3();
  const home={x:0,y:0,z:6};
  G.zoom=.91;G.camYaw=0;G.uiFocus=false;
  SFX.step=()=>{};
  function deposits(){
    const nodes=DeepOre.generate(rock,save.seed),gone=new Set(Object.keys(save.ore));
    const art=DeepOre.art(view.group,rock,nodes,gone),drops=new Map(),materials=new Map();
    const ring=new THREE.RingGeometry(.21,.24,32);
    const amber=new THREE.MeshBasicMaterial({color:0xffcb73,transparent:true,opacity:.85,
      side:THREE.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false});
    // Keep the client's model and item ID, but isolate the cutaway shader
    // from materials shared with characters and their equipment.
    function mount(key,item,delay=0){
      const visual=new THREE.Group(),model=resourceModel(item.item);
      model.traverse(mesh=>{
        const m=mesh.material;if(!m)return;
        if(!materials.has(m))materials.set(m,m.clone());
        mesh.material=materials.get(m)
      });
      const halo=new THREE.Mesh(ring,amber);
      model.scale.setScalar(2.36);model.position.y=.14;
      halo.rotation.x=-PI/2;halo.position.y=.047;halo.renderOrder=999;
      visual.add(halo,model);view.group.add(visual);
      const drop={key,item,visual,halo,phase:drops.size*1.7,delay};
      drops.set(key,drop);settle(drop);
    }
    function settle(d){
      const o=d.item;
      // A removed floor lets a piece fall. A backfilled wall can cover it,
      // but the original ID survives the edit and cannot be mined twice.
      let y=o.y+.1;
      while(y<o.y+1.3&&rock.density(o.x,y,o.z)>0)y+=.1;
      d.buried=rock.density(o.x,y,o.z)>0;
      if(!d.buried){
        while(y> -23.51&&rock.density(o.x,y-.1,o.z)<0)y-=.1;
        o.y=motion.floor(o.x,y,o.z);
      }
      d.visual.position.set(o.x,o.y,o.z);
      d.visual.visible=!d.buried&&d.delay<=0
    }
    for(const [key,item] of Object.entries(save.ore))if(!item.collected)mount(key,item);
    function reachable(pos){
      const a=pos.x-p.x,b=pos.y+.16-p.y-.79,c=pos.z-p.z;
      const n=Math.ceil(hypot(a,b,c)/.1);
      for(let i=1;i<=n;i++){
        const t=i/n;
        if(rock.density(p.x+a*t,p.y+.79+b*t,p.z+c*t)>.008)return false
      }
      return true
    }
    function nearest(){
      let best=null,r=1.83;
      for(const d of drops.values()){
        if(d.buried||d.delay>0)continue;
        const q=d.item,dist=hypot(q.x-p.x,q.y-p.y,q.z-p.z);
        if(dist<r&&reachable(q)){r=dist;best=d}
      }
      return best
    }
    function chip(hit){
      const key=hit.id+':'+hit.index;
      if(gone.has(key)||!reachable(hit)||hypot(p.x-hit.x,p.z-hit.z)>2.47)return;
      const n=nodes[hit.id],item=SH.ORES[hit.kind].item;
      // Prioritize open footing to either side, where the miner's body
      // won't obscure the piece. In a narrow shaft, use the closest opening.
      const angle=Math.atan2(hit.x-p.x,hit.z-p.z);
      let pos={x:p.x,y:p.y,z:p.z},best=-Infinity;
      for(let i=0;i<24;i++){
        const a=angle+i*PI/6+.09*hit.index,r=i<12?1.07:.69;
        const x=p.x+sin(a)*r,z=p.z+cos(a)*r,y=motion.floor(x,p.y,z);
        if(abs(y-p.y)>.58||rock.density(x,y-.07,z)<=0||rock.density(x,y+.13,z)>=0||!reachable({x,y,z}))continue;
        const side=a-G.camYaw;
        let score=r*(abs(sin(side))+.76*cos(side))+.59*cos(a-angle)-abs(y-p.y);
        if(hypot(x-n.x,z-n.z)<.92)score-=4;
        for(const {item:q} of drops.values())if(hypot(x-q.x,y-q.y,z-q.z)<.51)score-=3;
        if(score>best){best=score;pos={x,y,z}}
      }
      gone.add(key);save.ore[key]={item,...pos};
      art.chip(hit,pos);mount(key,save.ore[key],.30);
      fx.hit(hit,{x:n.nx,y:n.ny,z:n.nz},hit.kind,false);G.shake=.062;
      dirty=true;flush()
    }
    function collect(){
      const d=nearest();
      if(!d){ui.notify('Move closer to a loose piece of ore',1300);return}
      const item=d.item.item;
      save.ore[d.key]={item,collected:true};
      view.group.remove(d.visual);drops.delete(d.key);
      ui.stock(save);ui.notify('+1  '+SH.ORES[SH.ORE_OF_ITEM[item]].name,1200);
      dirty=true;flush()
    }
    function update(dt,hit){
      art.update(dt,p,hit||null);
      for(const d of drops.values()){
        d.delay=max(0,d.delay-dt);
        const q=d.item,r=hypot(q.x-p.x,q.y-p.y,q.z-p.z);
        d.visual.visible=!d.buried&&!d.delay&&r<13;
        // Draw the marker over uneven ground only for unobstructed pieces.
        d.halo.visible=!ui.state.hide&&d.visual.visible&&r<5&&reachable(q);
        d.halo.scale.setScalar(1+.11*sin(clock*5+d.phase))
      }
      return nearest()?.item.item
    }
    function changed(edit){art.changed(edit);for(const d of drops.values())settle(d)}
    function dispose(){
      for(const d of drops.values())view.group.remove(d.visual);
      for(const m of materials.values())m.dispose();
      drops.clear();ring.dispose();amber.dispose();art.dispose()
    }
    function target(){
      if(!p.grounded)return null;
      // A raised floor deposit appears lower on screen than a wall at
      // chest height. Test the pointer at both heights before cutting rock.
      if(ptr){
        plane.constant=-(p.y+.3);
        if(aimRay.ray.intersectPlane(plane,hitPos)){
          const dir={x:hitPos.x-p.x,z:hitPos.z-p.z};
          const low=DeepOre.target(rock,nodes,gone,p,dir);
          if(low&&nodes[low.id].ny)return low;
          // Tracking can shift the cursor to the near edge of the same
          // deposit between blows. Look across it for a remaining piece.
          for(const n of nodes){
            if(!n.ny||abs(n.y-p.y)>1||hypot(hitPos.x-n.x,hitPos.z-n.z)>.78)continue;
            const next=DeepOre.target(rock,nodes,gone,p,{x:n.x-p.x,z:n.z-p.z});
            if(next?.id===n.id)return next
          }
        }
      }
      return DeepOre.target(rock,nodes,gone,p,aim)
    }
    return {chip,collect,update,changed,dispose,target,
      status:()=>({chipped:gone.size,loose:drops.size,collected:gone.size-drops.size})}
  }
  function camp(){
    // An excavated spawn can be under a shaft or a mound. Search nearby
    // open, walkable ground before teleporting rather than assuming y=0.
    for(let n=0;n<=12;n++){
      const count=n?12:1;
      for(let i=0;i<count;i++){
        const x=n*sin(i*2*PI/count),z=6+n*cos(i*2*PI/count);
        const h=rock.surface(x,z);
        for(let y=h+3;y>h-1.2;y-=.25){
          if(rock.density(x,y,z)<=0&&rock.density(x,y-.25,z)>0){
            const fy=motion.floor(x,y,z);
            if(motion.safe(x,fy,z))return {x,y:fy,z}
          }
        }
      }
    }
    return {...home}
  }
  function setPlayer(q){
    p={x:q.x,y:q.y,z:q.z,vx:0,vy:0,vz:0,grounded:true,sprint:false};
    lastStable={...q};G.camTarget.set(p.x,p.y,p.z);
    swing=null;ptr=null;mining=false;aim={x:0,z:-1,range:3};
    keys.clear();held=once=0;jump=false;dirty=true
  }
  function changeRace(id){
    if(!DeepMiner.races.includes(id))return;
    miner?.dispose();save.race=id;
    miner=DeepMiner.create(id,p.x,p.y,p.z);
    dirty=true
  }
  function loadMap(data){
    if(view){miner.dispose();miner=null;ore.dispose();land.dispose();vault.dispose();fx.dispose();view.dispose()}
    save=data;
    known=new Set(save.seen||[]);
    rock=DeepRock.create(save.seed);
    DeepSurvey.init(rock,save,toggleSurvey);
    for(const e of save.cuts)rock.add(e);
    motion=DeepMotion.create(rock);
    const q=save.p;
    setPlayer(motion.safe(q.x,q.y,q.z)?q:camp());
    SH.terrainH=(x,z)=>motion.floor(x,p.y,z);
    view=DeepView.create(rock);
    land=DeepLandscape.create(view.group,rock,save.seed);
    vault=DeepVault.create(view.group,rock,save.seed);
    ore=deposits();
    for(const e of save.cuts){land.changed(e);vault.changed(e)}
    view.mark(save.lamps);
    fx=DeepImpact.create(view.group,rock,save.seed);fx.mute(!!save.muted);
    changeRace(save.race);
    G.camYaw=0;G.zoom=.91;
    ui.stock(save);updateCamera(.016);camera.updateMatrixWorld(true);clock=0
  }
  function saved(){
    save.p={...lastStable};save.seen=[...known];
    return save
  }
  function flush(){
    if(!save||!ready||!dirty)return flushing;
    lastSave=performance.now();dirty=false;
    const payload=structuredClone(saved());
    const promise=flushing.then(()=>files.write(payload));
    flushing=promise.then(()=>{
      ui.saveLabel('Saved locally');clearTimeout(timers);timers=setTimeout(()=>ui.saveLabel(''),1500)
    },err=>{dirty=true;console.error(err);ui.saveLabel('Save failed');ui.notify('Could not save the survey. Keep the window open.',6000)});
    return flushing
  }
  async function quit(){
    if(block||stopped)return;
    block=true;await flush();
    if(dirty){block=false;return}
    stopped=true;files.quit()
  }
  function clear(){held=once=0;mining=false;keys.clear();jump=false;Input.wheel=0}
  function pause(){
    clear();ui.toggle();fx?.mute(ui.state.paused||!!save?.muted);
    if(ui.state.paused)flush()
  }
  function toggleSurvey(){
    clear();
    if(DeepSurvey.active){
      DeepSurvey.hide();ui.toggle(false);fx.mute(!!save.muted)
    }else{
      ui.toggle(false);
      if(ui.state.hide)ui.hide();
      ui.state.paused=true;fx.mute(true);
      DeepSurvey.open(p,miner.c.yaw+PI);flush()
    }
  }
  function returnCamp(){
    setPlayer(camp());G.camYaw=0;G.zoom=.91;locked=false;
    ui.notify('Back at camp');flush()
  }
  async function fresh(){
    if(block)return;
    block=true;ui.load('Charting a new ridge…');
    try{
      await flush();const next=await files.fresh(saved());
      loadMap(next);ui.toggle(false);ui.mode(0);ui.load()
    }catch(e){fail(e)}
    block=false
  }
  function fail(e){console.error(e.stack||e);stopped=true;ui.load('Unable to continue. '+(e.message||String(e)))}
  function lamp(){
    if(!ready||block||!p.grounded)return;
    const j=save.lamps.findIndex(l=>hypot(l.x-p.x,l.y-p.y,l.z-p.z)<1.28);
    if(j>=0){save.lamps.splice(j,1);ui.notify('Torch recovered')}
    else{
      if(save.lamps.length>=100){ui.notify('Recover a torch first');return}
      const x=p.x+aim.x*.56,z=p.z+aim.z*.56,y=motion.floor(x,p.y,z);
      if(rock.density(x,y+.75,z)>0||rock.density(x,y-.12,z)<0){ui.notify('Choose a clear patch of ground');return}
      save.lamps.push({x,y,z});ui.notify('Torch placed')
    }
    view.mark(save.lamps);dirty=true;flush()
  }
  function undo(){
    if(!save.cuts.length){ui.notify('No terrain changes yet');return}
    clear();swing=null;save.cuts.pop();
    const old={...p},yaw=G.camYaw,zoom=G.zoom;
    saved();loadMap(save);G.camYaw=yaw;G.zoom=zoom;
    if(motion.safe(old.x,old.y,old.z))setPlayer({x:old.x,y:old.y,z:old.z});
    ui.notify('Last cut undone');dirty=true;flush()
  }
  function mode(i){ui.mode(i);swing=null;held=once=0;mining=false;p.gradeY=undefined}
  function start(){
    if(save.cuts.length>=60000&&!target?.ore){ui.notify('Survey limit reached');return}
    if(target?.ok){
      // A continuous swing at an exhausted node must not bore into the floor.
      if(mining&&!target.ore&&!once)return;
      mining=!!target.ore;
      swing={t:0,contact:false,plan:target,dx:aim.x,dz:aim.z,period:target.edit.fill?.495:.595,mode:ui.state.mode};
    }else if(once)ui.notify(target?.msg||'Aim at the rock face',1200);
    once=0
  }
  function strike(a){
    if(a.ore){ore.chip(a.ore);return}
    const e=a.edit;
    // Resolve against the actual position at contact. The actor may have
    // moved during wind-up, so the original fill could now be dangerous.
    if(e.fill&&hypot(e.x-p.x,e.z-p.z)<e.r+.55)return;
    if(hypot(a.point.x-p.x,a.point.z-p.z)>3.72||abs(a.point.y-p.y)>3.7)return;
    if(swing.mode===0&&!e.fill)p.gradeY=e.y-e.r+.14;
    rock.add(e);save.cuts.push(e);dirty=true;
    view.refresh(e);land.changed(e);vault.changed(e);ore.changed(e);
    const count=save.lamps.length;
    save.lamps=save.lamps.filter(l=>rock.density(l.x,l.y-.13,l.z)>0&&rock.density(l.x,l.y+.38,l.z)<0);
    if(count!==save.lamps.length)view.mark(save.lamps);
    fx.hit(a.point,a.normal,a.kind,e.fill);
    G.shake=e.fill?.039:.095;
    if(save.cuts.length===1)ui.notify('Passage started   ·   Advance as you dig',2600);
    ui.stock(save);flush()
  }
  function trackAim(){
    if(!ptr)return;
    aimRay.setFromCamera(ptr,camera);
    plane.constant=-(p.y+.96);
    if(aimRay.ray.intersectPlane(plane,hitPos)){
      const dx=hitPos.x-p.x,dz=hitPos.z-p.z,len=hypot(dx,dz);
      if(len>.035)aim={x:dx/len,z:dz/len,range:len}
    }
  }
  function step(dt){
    if(!ready||block||stopped||ui.state.paused)return;
    clock+=dt;G.time+=dt;frame++;
    const axis=(pos,neg)=>Number(keys.has(pos))-Number(keys.has(neg));
    const turn=axis('KeyQ','KeyE')*dt*1.85;
    G.camYaw+=turn;
    const sn=sin(G.camYaw),cs=cos(G.camYaw);
    const f=axis('KeyS','KeyW'),h=axis('KeyD','KeyA');
    p.sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const prev=p.x,prevZ=p.z,prevY=p.y;
    motion.step(p,{x:h*cs+f*sn,z:f*cs-h*sn,sprint:p.sprint,jump},dt);jump=false;
    if(prev!==p.x||prevZ!==p.z||abs(prevY-p.y)>.002)dirty=true;
    if(p.grounded&&motion.safe(p.x,p.y,p.z))lastStable={x:p.x,y:p.y,z:p.z};
    if(p.grounded)DeepSurvey.record(p);
    if(Math.abs(p.x)>31.01||Math.abs(p.z)>31.01||p.y< -24.4||!Number.isFinite(p.y)){returnCamp();return}
    trackAim();
    if(!ptr&&turn){aim.x=-sn;aim.z=-cs}
    const fill=(once||held)===2;
    const hit=fill?null:ore.target();
    target=hit?{ok:true,kind:hit.kind,ore:hit,point:hit,edit:{fill:false}}:DeepTools.plan(rock,p,aim,ui.state.mode,fill);
    if(!swing&&(once||held))start();
    if(swing){
      swing.t+=dt/swing.period;
      if(!swing.contact&&swing.t>=.55){swing.contact=true;strike(swing.plan)}
      if(swing.t>=1)swing=null
    }
    const focus=swing?.plan||target;
    let t=focus.ok?focus.point:{x:p.x+3*aim.x,y:p.y+.94,z:p.z+3*aim.z};
    if(swing&&(t.x-p.x)*swing.dx+(t.z-p.z)*swing.dz<.54)
      t={x:p.x+swing.dx*.54,y:t.y,z:p.z+swing.dz*.54};
    miner.step(dt,{...p,aimX:t.x,aimY:t.y,aimZ:t.z,hit:swing?swing.t:-1,fill:!!focus?.edit?.fill});
    G.zoom=min(G.zoom,1.32);
    updateCamera(dt);Input.wheel=0;
    const v=view.camera(dt,p,G.camTarget,G.zoom);
    // Shift the stock camera by the cutaway offset, preserving impact shake.
    const delta=v.zoom-G.zoom;
    camera.position.x+=v.x-G.camTarget.x+sn*8.6*delta;
    camera.position.y+=v.y-G.camTarget.y+13.5*delta;
    camera.position.z+=v.z-G.camTarget.z+cs*8.6*delta;
    camera.lookAt(v.x,v.y+.6,v.z);camera.updateMatrixWorld(true);
    lit=view.update(dt,p,miner.light,locked);
    land.update(dt,p,lit.depth);vault.update(dt,p,lit.depth);fx.update(dt,p,lit.depth);
    view.cursor(p,focus,!ui.state.hide);
    ui.update(p,target,lit,save,locked,ore.update(dt,hit));
    const room=rock.rooms.findIndex(q=>abs(p.y-q.y)<2&&hypot((p.x-q.x)/q.rx,(p.z-q.z)/q.rz)<.92);
    if(room>=0&&!known.has(room)){
      known.add(room);dirty=true;
      ui.notify(room===0?'Crystal gallery   ·   Side passages lead deeper':'Chamber discovered   ·   '+known.size+' of '+rock.rooms.length,3900)
    }
    renderWorld();
    if(performance.now()-lastSave>2200&&dirty)flush()
  }
  function loop(now){
    if(stopped)return;
    const dt=last?min(.055,max(.001,(now-last)/1000)):.016;last=now;
    try{step(dt)}catch(e){fail(e)}
    if(!stopped)requestAnimationFrame(loop)
  }
  const on=(event,fn)=>window.addEventListener(event,fn,{capture:true,passive:false});
  on('keydown',e=>{
    e.stopImmediatePropagation();
    if(e.altKey||e.metaKey||!ready||block)return;
    fx.wake();
    const k=e.code;
    if(k==='KeyM'||(k==='Escape'&&DeepSurvey.active)){if(!e.repeat)toggleSurvey();return}
    if(k==='Escape'){if(!e.repeat)pause();return}
    if(ui.state.paused||k==='F11')return;
    e.preventDefault();
    if(e.repeat)return;
    if(e.ctrlKey){if(k==='KeyZ')undo();return}
    keys.add(k);
    if(/^Digit[1-4]$/.test(k))mode(+k.slice(-1)-1);
    if(k==='KeyT')lamp();
    if(k==='KeyF')ore.collect();
    if(k==='KeyI')ui.satchel();
    if(k==='KeyH')ui.hide();
    if(k==='KeyR')returnCamp();
    if(k==='Tab'){locked=!locked;ui.notify(locked?'Cutaway locked':'Automatic cutaway',1200)}
    if(k==='Space')jump=true
  });
  on('keyup',e=>{e.stopImmediatePropagation();keys.delete(e.code)});
  function locate(e){ptr={x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2}}
  on('mousemove',e=>{if(e.target===canvas){e.stopImmediatePropagation();locate(e)}});
  on('mousedown',e=>{
    if(!ready||block)return;
    fx.wake();
    if(e.target!==canvas||ui.state.paused)return;
    e.preventDefault();e.stopImmediatePropagation();locate(e);
    if(e.button===0||e.button===2){held=e.button===0?1:2;once=held}
  });
  on('mouseup',e=>{held=0;mining=false;if(e.target===canvas)e.stopImmediatePropagation()});
  on('contextmenu',e=>e.preventDefault());
  on('wheel',e=>{
    if(e.target===canvas&&!ui.state.paused){e.stopImmediatePropagation();e.preventDefault();Input.wheel=Math.sign(e.deltaY)}
  });
  on('blur',()=>{clear();if(ready)flush()});
  files.onClose(quit);
  async function boot(){
    document.getElementById('d-map-key').onclick=toggleSurvey;
    ui.attach({mode,lamp,toggle:pause,race:changeRace,home:returnCamp,quit,fresh,
      mute(value){save.muted=value;fx.mute(value||ui.state.paused);dirty=true}});
    const data=await files.open();
    loadMap(data);
    ready=true;lastSave=performance.now();
    step(.016);ui.load();
    requestAnimationFrame(loop)
  }
  boot().catch(fail);
  return Object.freeze({status:()=>({ready,stopped,frame,p:{...p},lit,mode:ui.state.mode,target,cuts:save?.cuts.length,ore:ore?.status(),torches:save?.lamps.length,seed:save?.seed,seen:known.size,race:save?.race,playing:!ui.state.paused,hd:PlayHD.status(),triangles:renderer.info.render.triangles,gl:renderer.getContext().getError()})})
})();
