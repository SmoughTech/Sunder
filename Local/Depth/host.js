// Loaded inside the local server's start() closure. The host chooses all
// coordinates, tool tests, material awards and the order of site revisions.
// A built mine shaft is the only way down. Each hex holds one shaft, and
// each shaft serves that hex's single workings level.
// A torch set in the ground is an ordinary world item, so E picks it up and
// the world save keeps it. It never expires and gives back a normal torch.
S.ITEMS.placed_torch={name:'Torch',stack:1,kind:'res'};
const workings=(()=>{
  const Rock=require('../Underworld/rock.js'),Motion=require('../Underworld/motion.js');
  const Tools=require('../Underworld/tools.js'),Lodes=require('../Local/Depth/lodes.js');
  const Car=require('../Local/Depth/car.js');
  const {sin,cos,hypot,abs,max,min,round}=Math;
  const base=S.DUN.x+2400,stride=160,stores=[],active=new Map();
  const pos=(site,c)=>({x:c.x-site.x,y:c.y-site.y,z:c.z-site.z,grounded:c.onGround,gradeY:c.workGrade});
  const tell=(c,msg)=>c.msg(msg,'info','workings');
  // A set torch stands on the ground itself. ITEM_Y is declared after this
  // module is spliced in, so register the height on first use.
  const ready=()=>{ITEM_Y.placed_torch=0};
  function load(data){
    ready();
    if(data==null)return;
    if(!Array.isArray(data)||data.some(q=>!Number.isInteger(q.seed)||!Array.isArray(q.cuts)||!Array.isArray(q.chips)||!Array.isArray(q.lights)))throw Error('Invalid saved workings');
    for(const record of data){
      // Surface pits from the earlier build are no longer part of the world.
      delete record.pits;
      stores.push(record)
    }
  }
  function tile(key){
    let n=stores.findIndex(v=>v.key===key);
    if(n<0){
      let seed=W.seed|0;
      for(const ch of key)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
      n=stores.push({key,seed:seed>>>0,rev:0,cuts:[],chips:[],lights:[]})-1
    }
    return n
  }
  function shaftAt(key){
    for(const st of W.structs.values())
      if(st.type==='mine_shaft'&&st.built&&S.hexKeyAt(st.x,st.z)===key)return st;
    return null
  }
  // The shaft's builder, their party or guild, or whoever holds the tile.
  function mayWork(c,st){
    return sameSide(st.owner,c.name)||ownsLand(c,st.x,st.z)
  }
  function barred(c,site){
    const st=shaftAt(site.data.key);
    if(!st)return 'The shaft above is gone. Return to the lift.';
    return mayWork(c,st)?'':'This mine is no longer yours to work. Return to the lift.'
  }
  const digging=c=>!!at(c.x);
  // ---- the lift ---------------------------------------------------------
  // Each shaft has one car. It rests at the pit-head or at the landing and
  // can be ridden or called from either end. Nothing about it is saved:
  // everyone rejoins on the surface, where the car waits after a restart.
  const lifts=new Map();
  const steady=c=>!(c.mount||c.deck||c.sleep||c.climb||c.roll||c.swim||c.carry||c.grab||c.heldBy||
    c.swallowedBy||c.haul||c.dash||c.band||c.drawing||c.c.st!=='idle'||c.frozenT>0||!c.onGround);
  function liftOf(key,st){
    let L=lifts.get(key);
    if(!L)lifts.set(key,L={key,at:'top',trip:null,top:null});
    // The pit-head's deck stands a little proud of the ground on its kerb.
    if(st)L.top={x:st.x,y:Math.max(st.y||0,S.terrainH(st.x,st.z))+.32,z:st.z,rot:st.rot||0,r:st.r||1.3};
    settle(L);
    return L
  }
  function carOut(L,c){
    const site=get(tile(L.key));
    return {t:'workings',op:'car',key:L.key,at:L.at,top:L.top,bottom:{x:site.x,y:site.y,z:site.z},
      trip:L.trip&&{dir:L.trip.dir,left:L.trip.t0-W.clock},
      slot:c&&c.lift&&c.lift.key===L.key&&L.trip&&L.trip.riders.has(c.id)?c.lift.slot:undefined}
  }
  function announce(L){
    for(const cl of clients)if(cl.joined)send(cl,carOut(L,W.chars.get(cl.charId)))
  }
  // Sent with the welcome, so a newcomer sees a car that is below or moving.
  function cars(cl){
    const out=[];
    for(const L of lifts.values()){settle(L);if(L.top&&(L.trip||L.at!=='top'))out.push(carOut(L,null))}
    return out
  }
  function join(c,L){
    const trip=L.trip;
    c.lift={key:L.key,slot:trip.riders.size};
    trip.riders.add(c.id);
    if(c.grab)endGrab(c);
    c.climb=null;c.roll=null;
    if(!at(c.x)){
      c.workBack={x:c.x,y:c.y,z:c.z};
      // The level loads while the car is still sinking into the pit-head.
      packet(get(tile(L.key)),c.client)
    }
  }
  // Whoever is standing on the car when it leaves the landing goes with it.
  function depart(L){
    const trip=L.trip;
    if(trip.dir!=='up')return;
    const site=get(tile(L.key));
    for(const c of W.chars.values()){
      if(!c.client||c.kind!=='player'||!c.alive||c.lift||abs(c.x-site.x)>1.45||c.z<5.2||c.z>8.1||abs(c.y-site.y)>.6||!steady(c))continue;
      join(c,L)
    }
    announce(L)
  }
  function settle(L){
    const trip=L.trip;
    if(!trip||W.clock-trip.t0<Car.total)return;
    L.at=trip.dir==='down'?'bottom':'top';L.trip=null;
    for(const id of trip.riders){
      const c=W.chars.get(id);
      if(!c||!c.lift||c.lift.key!==L.key)continue;
      c.lift=null;
      if(L.at==='top'){
        // Step off beside the pit-head, where the rider first got on if known.
        let q=c.liftHome;
        if(!q||hypot(q.x-L.top.x,q.z-L.top.z)>6)q=spawnPoint(L.top.x,L.top.z,L.top.r+.8,L.top.r+2.2)||{x:L.top.x+L.top.r+1,z:L.top.z};
        c.liftHome=null;
        teleport(c,q.x,S.terrainH(q.x,q.z),q.z)
      }else c.workGrade=undefined
    }
    announce(L)
  }
  // Runs every tick for a rider, after the game's own movement.
  function ride(c){
    const L=lifts.get(c.lift.key);
    if(!L||!L.trip||!L.trip.riders.has(c.id)){c.lift=null;return}
    const trip=L.trip,t=W.clock-trip.t0;
    if(t>=0&&!trip.left){trip.left=true;depart(L)}
    if(t>=Car.total)return settle(L);
    const s=Car.state(L.at,trip,t),site=get(tile(L.key)),below=!!at(c.x);
    const spot=s.end==='top'?Car.topSpot(L.top,c.lift.slot):Car.bottomSpot(site,c.lift.slot);
    const y=s.end==='top'?L.top.y+s.top:site.y+s.bottom;
    if(s.end==='bottom'&&!below){
      reveal(site);
      teleport(c,spot.x,y,spot.z)
    }else if(s.end==='top'&&below){
      send(c.client,{t:'workings',op:'close'});
      c.liftHome=c.workBack;c.workBack=null;
      teleport(c,spot.x,y,spot.z)
    }
    c.x=spot.x;c.z=spot.z;c.y=c.gy=y;c.vx=c.vy=c.vz=c.dx=c.dz=0;
    c.onGround=true;c.inp.mx=c.inp.mz=0
  }
  // F at the lever, at either end. With the car here it is a ride, and
  // anyone else who pulls the lever before it moves rides too. With the car
  // at the other end it is a call, and the car comes whether or not someone
  // is standing on it.
  function lever(c,L,end){
    const trip=L.trip;
    if(trip){
      if(W.clock<trip.t0&&trip.from===end&&!trip.riders.has(c.id)){join(c,L);return announce(L)}
      return tell(c,'The lift is moving.')
    }
    if(L.at===end){
      L.trip={dir:end==='top'?'down':'up',from:end,t0:W.clock+Car.BOARD,riders:new Set()};
      join(c,L);announce(L)
    }else{
      L.trip={dir:end==='top'?'up':'down',from:L.at,t0:W.clock,riders:new Set(),left:true};
      tell(c,'You haul on the rope. The lift is on its way.');
      depart(L);
      if(L.trip.dir!=='up')announce(L)
    }
  }
  // F at a built mine shaft. Replaces the original descent into the
  // six-level dungeon; the lift lands on this tile's workings instead.
  function enter(c,st){
    if(!c.client||c.kind!=='player'||c.client.match||c.moba||c.lift||at(c.x))return;
    if(c.mount)return c.msg('Get down first.','info');
    if(c.carry)return c.msg('Put down what you are carrying first.','info');
    if(!mayWork(c,st))return c.msg('This mine belongs to '+(st.owner||'someone else')+'.','info','mine');
    if(!steady(c))return tell(c,'Stand still with your hands free to work the lift.');
    lever(c,liftOf(S.hexKeyAt(st.x,st.z),st),'top')
  }
  function get(n){
    if(active.has(n))return active.get(n);
    const data=stores[n];if(!data)return null;
    ready();
    const rock=Rock.create(data.seed,true);
    data.cuts.forEach(rock.add);
    const site={x:base+stride*n,y:28,z:0,n,data,rock,gone:new Set(data.chips),live:new Map()};
    site.lodes=Lodes.layout(rock,data.seed,S.MINE.ores[1]);
    site.breached=new Set();
    for(const e of data.cuts)breach(site,e);
    site.motion=Motion.create(Lodes.solid(rock,()=>site.live.values()));
    active.set(n,site);
    // A full save also writes rocks standing outside the map. Loaded back
    // they are plain strays; the level raises its own boulders again.
    for(const r of [...W.rocks.values()])
      if(r.lode==null&&abs(r.x-site.x)<41){W.rocks.delete(r.id);gridRemovePt(r)}
    // Torches from the earlier build become the same items as new ones.
    for(const l of data.lights.splice(0))
      spawnItem('placed_torch',site.x+l.x,site.y+l.y,site.z+l.z,0,0,0,newId(),true,true);
    if(active.size>8)for(const [index,s] of active){
      if(s!==site&&![...W.chars.values()].some(c=>abs(c.x-s.x)<44)){retire(s);active.delete(index);break}
    }
    return site
  }
  // Boulders. A buried one joins the world as a native rock the moment a
  // tunnel reaches it. Mining, drops, hardness and XP are then Sunder's own.
  function breach(site,e){
    site.rock.rooms.forEach((q,i)=>{if(!site.breached.has(i)&&Lodes.breaks(q,e))site.breached.add(i)})
  }
  function reveal(site){
    for(const [k,b] of site.live)if(!W.rocks.has(b.rock.id))site.live.delete(k);
    for(const b of site.lodes){
      if(site.live.has(b.k)||site.gone.has('b'+b.k)||b.room!=null&&!site.breached.has(b.room)||!Lodes.exposed(site.rock,b))continue;
      const x=site.x+b.x,z=site.z+b.z;
      // Never raise a boulder through somebody standing on that spot.
      let crowded=false;
      for(const c of W.chars.values())if(abs(c.x-x)<2&&hypot(c.x-x,c.z-z)<b.s*.85+.75){crowded=true;break}
      if(crowded)continue;
      const r={id:newId(),x:r2(x),z:r2(z),s:b.s,rot:b.rot};
      addRock(r);r.y=site.y;r.ore=b.ore;r.lode=b.k;r.site=site.n;
      site.live.set(b.k,{x:r.x-site.x,z:r.z-site.z,s:r.s,rock:r});
      ev({k:'rock',r:rockOut(r)})
    }
  }
  function retire(site){
    for(const b of site.live.values()){
      const r=b.rock;
      if(W.rocks.delete(r.id)){gridRemovePt(r);ev({k:'rock',id:r.id,gone:1})}
    }
    site.live.clear()
  }
  // Called by the native boulder code when one breaks apart.
  function mined(r){
    if(r.lode==null)return;
    const site=active.get(r.site);if(!site)return;
    site.live.delete(r.lode);site.gone.add('b'+r.lode);site.data.chips.push('b'+r.lode)
  }
  function lodeAhead(a,site){
    const w=a.w;if(!w)return false;
    const fx=sin(a.yaw),fz=cos(a.yaw),aim=hypot(a.aimX-a.x,a.aimZ-a.z);
    for(const b of site.live.values()){
      const dx=b.rock.x-a.x,dz=b.rock.z-a.z,d=hypot(dx,dz);
      // Aiming at the ground short of a boulder digs the ground instead.
      if(aim<d-b.s*.85-.3)continue;
      if(d<=w.reach+b.s*.85+.55&&(dx*fx+dz*fz)/(d||1)>=.3)return true
    }
    return false
  }
  // Site boulders are not part of the surface's regrowing stock.
  function lodeCount(){
    let n=0;
    for(const s of active.values())n+=s.live.size;
    return n
  }
  function at(x){
    if(x<base-40)return null;
    const n=round((x-base)/stride);
    return abs(x-base-n*stride)<41?get(n):null
  }
  function packet(site,cl){
    send(cl,{t:'workings',op:'open',x:site.x,y:site.y,z:site.z,data:site.data})
  }
  function push(site,fields){
    const revision=++site.data.rev;
    for(const c of W.chars.values())if(c.client&&abs(c.x-site.x)<41)
      send(c.client,{t:'workings',x:site.x,revision,...fields})
  }
  function ground(site,x,z,start){
    const d=site.rock.density,u=x-site.x,v=z-site.z;
    let h=start-site.y;
    // Probe from the actual item, never the highest surface at this XZ.
    if(d(u,h,v)>0)for(let j=0;j<16&&d(u,h,v)>0;j++)h+=.12;
    for(;h> -23.5&&d(u,h,v)<=0;h-=.19){}
    for(let t=.095;t>.001;t*=.5)h+=d(u,h,v)>0?t:-t;
    return site.y+h
  }
  function height(site,x,z){
    let near=Infinity,h=site.y;
    for(const c of W.chars.values())if(abs(c.x-site.x)<41){
      const d=hypot(c.x-x,c.z-z);
      if(d<near){near=d;h=c.y}
    }
    return ground(site,x,z,h+.47)
  }
  function item(it,site,dt){
    const r=ITEM_Y[it.type]??.07;
    const x=it.x+it.vx*dt,z=it.z+it.vz*dt;
    if(abs(x-site.x)<31.5&&abs(z-site.z)<31.5&&site.rock.density(x-site.x,it.y-site.y+.035,z-site.z)<.02){it.x=x;it.z=z}
    else {it.vx*=-.24;it.vz*=-.24}
    it.vy-=16*dt;
    const gy=ground(site,it.x,it.z,it.y+max(.06,r))+r;
    it.y+=it.vy*dt;
    if(it.y<=gy){
      it.y=gy;it.vy*=-.3;it.vx*=.58;it.vz*=.58;
      if(abs(it.vy)<.8&&hypot(it.vx,it.vz)<.5){
        it.rest=true;it.vx=it.vy=it.vz=0;ev({k:'item',i:itemOut(it)})
      }
    }
  }
  function reachable(c,it){
    const site=at(c.x);
    if(!site)return true;
    return abs(it.x-c.x)<4&&abs(it.z-c.z)<4&&Tools.canTake(site.rock,pos(site,c),{x:it.x-site.x,y:it.y-site.y,z:it.z-site.z})
  }
  function teleport(c,x,y,z){
    c.x=x;c.y=c.gy=y;c.z=z;c.vx=c.vy=c.vz=c.dx=c.dz=0;c.onGround=true;
    c.swim=false;c.dive=0;c.workGrade=undefined;c.workMode=0;c.youDirty=true;
    c.inp.mx=c.inp.mz=0;c.client.chunks=null;
    ev({k:'tp',id:c.id});
    send(c.client,{t:'workings',op:'move',x,y,z})
  }
  function anchor(c){
    const site=at(c.x);
    return site&&c.workBack?c.workBack:c
  }
  function travel(c,recall){
    if(!steady(c))return tell(c,'Stand still with your hands free to work the lift.');
    if(c.lastHit&&W.clock-c.lastHitT<8)return tell(c,'Get clear of combat to use the lift.');
    const site=at(c.x);
    if(site){
      if(recall){
        teleport(c,site.x,site.y,6);tell(c,'You follow the rope back to the lift.');return
      }
      if(hypot(c.x-site.x,c.y-site.y,c.z-6)>3.05)return tell(c,'Stand at the lift to work its lever.');
      if(c.lift)return;
      const st=shaftAt(site.data.key);
      if(st)return lever(c,liftOf(site.data.key,st),'bottom');
      // The pit-head is gone. Climb the shaft back to where it stood.
      const home=c.workBack;if(!home)return;
      send(c.client,{t:'workings',op:'close'});
      teleport(c,home.x,Number.isFinite(home.y)?Math.max(home.y,S.terrainH(home.x,home.z)):S.terrainH(home.x,home.z),home.z);c.workBack=null;return
    }
    if(c.x<S.DUN.x&&!recall)tell(c,'Press F at a built mine shaft to descend.')
  }
  function command(c,m){
    if(!c.client||c.client.match||!c.alive||c.state!=='active')return;
    const site=at(c.x);
    if((c.workNext||0)>W.clock)return;
    c.workNext=W.clock+.36;
    if(m.op==='travel')return travel(c,m.recall===true);
    if(m.op==='torch')return plant(c,m,site);
    if(site&&m.op==='sync')packet(site,c.client)
  }
  // Right click with a torch in the off hand, on the surface or below it.
  function plant(c,m,site){
    if(c.equip.off!=='torch')return;
    ready();
    if(c.mount||c.deck||c.swim||c.sleep||c.climb||c.carry||!c.onGround)return tell(c,'Stand on solid ground to set a torch.');
    let x=+m.x,z=+m.z;
    if(!Number.isFinite(x+z))return;
    const far=hypot(x-c.x,z-c.z);
    if(far>3.2){x=c.x+(x-c.x)*3.2/far;z=c.z+(z-c.z)*3.2/far}
    let y;
    if(site){
      const no=barred(c,site);if(no)return tell(c,no);
      if(abs(x-site.x)>30.5||abs(z-site.z)>30.5)return;
      y=ground(site,x,z,c.y+.47);
      const spot={x:x-site.x,y:y-site.y,z:z-site.z};
      if(abs(y-c.y)>.7||site.rock.density(spot.x,spot.y+.9,spot.z)>0||!Tools.canTake(site.rock,pos(site,c),spot))
        return tell(c,'There is no room for a torch there.');
      let count=0;
      for(const it of W.items.values())if(it.type==='placed_torch'&&abs(it.x-site.x)<41)count++;
      if(count>=64)return tell(c,'Collect a torch before placing another.')
    }else{
      if(c.x>S.DUN.x||x>S.DUN.x)return tell(c,'A torch cannot be set here.');
      y=S.terrainH(x,z);
      if(y<S.WL+.02)return tell(c,'Torches need dry ground.');
      if(abs(y-c.y)>1.4)return tell(c,'That spot is out of reach.')
    }
    for(const it of W.items.values())
      if(it.type==='placed_torch'&&abs(it.x-x)<.7&&abs(it.z-z)<.7&&abs(it.y-y)<1.5)return tell(c,'There is already a torch there.');
    takeEq(c,'off');
    // The explicit id keeps the height chosen above, including underground.
    spawnItem('placed_torch',x,y,z,0,0,0,newId(),true,true);
    // Keep a spare ready so a passage can be lit in one walk.
    if(invCount(c,'torch')>0){invTake(c,'torch',1);setEq(c,'off',{id:'torch',n:1})}
    recalc(c);lookChanged(c)
  }
  // E beside a set torch. It goes back into the bags as a plain torch.
  function unplant(c,it){
    removeItem(it);giveOrDrop(c,'torch',1);c.youDirty=true
  }
  function impact(a,site){
    if(a.kind!=='player'||!a.client||!a.w.mine||!a.onGround||a.c.hand==='L')return;
    const no=barred(a,site);if(no)return tell(a,no);
    const p=pos(site,a),dir={x:sin(a.yaw),z:cos(a.yaw),range:min(3.2,hypot(a.aimX-a.x,a.aimZ-a.z))};
    // Start in front of the miner, on the accessible side of the cut.
    function spill(id,dx,dz){
      const k=min(.64,hypot(dx,dz)*.65)/max(.001,hypot(dx,dz));
      const x=a.x+dx*k,z=a.z+dz*k;
      spawnItem(id,x,.67,z,-dx*.28,1.65,-dz*.28)
    }
    const hit=Tools.strike(site.rock,p,dir);
    if(!hit.ok)return;
    const e=hit.edit;
    // Leave the ground under a standing boulder alone.
    if(!e.flat)for(const b of site.live.values())
      if(hypot(e.x-b.x,e.z-b.z)<e.r+b.s*.85&&abs(e.y)<e.r+b.s)return;
    if(site.data.cuts.length>=24000)return tell(a,'This working has reached its excavation limit.');
    if(hypot(p.x-hit.point.x,p.z-hit.point.z)>2.45)return;
    // Keep the hoist floor and headroom usable after a restart.
    for(let j=0;j<=5;j++){
      const x=e.x+((e.x2??e.x)-e.x)*j/5,z=e.z+((e.z2??e.z)-e.z)*j/5,y=e.y+((e.y2??e.y)-e.y)*j/5;
      if(abs(x)<1.67+e.r&&z>5.1-e.r&&z<8.3+e.r&&y+e.r>-.25&&y-e.r<2.55&&
        (!e.flat||y-e.r+.14<-.075))return tell(a,'The timber lift needs a solid foundation.')
    }
    a.workGrade=e.flat?e.y-e.r+.14:undefined;
    site.rock.add(e);site.data.cuts.push(e);breach(site,e);
    for(const it of W.items.values())if(it.rest&&abs(it.x-site.x-e.x)<4&&abs(it.z-site.z-e.z)<4&&abs(it.y-site.y-e.y)<4&&site.rock.density(it.x-site.x,it.y-site.y-.18,it.z-site.z)<0){
      it.rest=false;it.vy=it.vx=it.vz=0
    }
    spill('stone',dir.x,dir.z);
    push(site,{op:'cut',edit:e,point:hit.point,normal:hit.normal});
    reveal(site)
  }
  return {at,load,stores,command,impact,anchor,height,reachable,item,digging,enter,mined,lodeAhead,lodeCount,unplant,ride,cars}
})();
