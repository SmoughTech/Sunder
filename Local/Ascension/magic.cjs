'use strict';

// Injected as a closure into server.start. Uses the world's simulation clock,
// combat, inventory and event stream. No module-global actors or timers.
function magicHost() {
  const M = S.magic;
  const effects = new Set(), summons = new Set(), thralls = new Set();
  const alive = a => a?.alive && W.chars.get(a.id) === a;
  const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const immune = t => isBoss(t) || t.boss || t.marshal || t.dunBoss;
  const report = (c,reason) => { c.msg(reason,'info','magic'); return false; };
  const visible = (a,b) => Math.abs(a.y-b.y) < 4 && !wallCross(a.x,a.z,b.x,b.z);
  const protectedTarget = t => t.vendor || t.settle || t.sleep || t.pen || t.laneShop || isBoat(t);
  function hostile(c,t,explicit=false) {
    if (!alive(t) || !foe(c,t) || ally(c,t) || protectedTarget(t) ||
      sameSide(c.name,t.owner || t.companion || t.conjurer?.name || t.bound?.caster.name)) return false;
    if (t.kind === 'player') return explicit || t.flagT>0 || duelOn(c.name,t.name);
    return !(t.team === 'law' || t.team === 'civ' || t.owner || t.companion || t.team === 'merc')
      || t.ai?.target === c || t.flagT>0;
  }
  function area(center,r,filter) {
    return charsNear(center.x,center.z,r+1).filter(t => alive(t) && dist(t,center)<=r &&
      filter(t) && visible(center,t));
  }
  function study(c,m) {
    if (!c?.alive || !c.prog || c.moba || c.prog.moba || typeof m.id !== 'string') return;
    const p = c.prog, id = m.id, A = M.spells[id];
    if (!A || A.cleric) return;
    M.reconcile(p);
    const learning = m.t === 'learn';
    if (learning) {
      if (trades.has(c.name)) return report(c,'Finish trading before studying an item.');
      const reason = M.canLearn(p,id);
      if (reason) return report(c,reason);
      if (!invCount(c,A.item)) return report(c,'Carry the ' + ITEMS[A.item].name + ' in your bags.');
      invTake(c,A.item,1);
      p.spells.push(id);
    } else if (typeof m.on !== 'boolean' || !M.known(p,id) || !M.cost(p,id)) return;
    const {used,max} = M.memory(p), cost = M.cost(p,id);
    let message;
    if (!learning && !m.on) {
      p.prepared = p.prepared.filter(k => k!==id);
      message = A.name + ' remains in your spellbook.';
    } else if (!M.ready(p,id) && used + cost <= max) {
      p.prepared.push(id);
      message = (learning ? 'Learned and prepared ' : 'Prepared ') + A.name + '.';
    } else if (learning) {
      message = A.name + ' is written in your spellbook. Preparing it takes ' + cost + ' spell memory and you have ' + Math.max(0,max-used) + ' free: free some or earn more, then prepare it in the spellbook.';
    } else return report(c, M.ready(p,id) ? 'Already prepared.' : 'Not enough free spell memory.');
    M.reconcile(p);
    c.msg(message,'good');
    c.youDirty = true;
    sendProg(c);
  }

  // Every biome offers its own books. A known school makes the next missing
  // page more likely, while duplicates remain tradeable and bankable.
  function loot(x,z,c,n=1,biome) {
    const region = biome || S.BIOMES[S.biomeAt(x,z)]?.id;
    const pool = M.schools.filter(g => g.biome === region);
    if (!pool.length) return [];
    const result = [];
    for (let i=0; i<n; i++) {
      const g = pick(pool);
      const next = c?.prog && g.spells.find(id => !M.known(c.prog,id));
      const preferred = next || g.spells[0];
      const id = Math.random() < (next ? .65 : .38) ? preferred : pick(g.spells);
      result.push({id:M.spells[id].item,n:1});
    }
    return result;
  }
  function drop(t,killer) {
    if (t.kind==='player' || t.side || t.owner || t.pen || t.companion || t.conjurer ||
        t.vendor || t.team==='civ' || t.team==='law' || isBoat(t) || !killer) return;
    const c = killer.kind==='player' ? killer : killer.companion ? settlerOnline(killer.companion) : null;
    if (!c?.prog || c.moba) return;
    const lucky = c.luckUntil > W.clock;
    if (lucky) c.luckUntil = 0;
    const chance = immune(t) || t.kind==='mage' ? 1 : t.sp ? .18 : .34;
    const n = Number(Math.random()<chance) + Number(lucky);
    if (!n) return;
    const pages = loot(t.x,t.z,c,n);
    if (!pages.length) return;
    if (SPECIES[t.sp]?.sea) seaBag(t.x,t.z,pages,'Drifting pages','remains');
    else lootBag(t.x,t.z,pages, lucky ? 'Lucky Find' : 'Recovered writings');
    if (lucky) c.msg('Lucky Find added a second roll.','good');
  }

  function impact(c,t,A,dmg,from=c) {
    const d=dist(from,t)||1, dx=(t.x-from.x)/d, dz=(t.z-from.z)/d;
    const element = A.burn || A.school==='pyromancy' ? 'fire' : A.school==='stormlight' ? 'storm' : undefined;
    const amount = (A.holy && EVIL(t) ? 1.5 : 1) * dmg;
    const before = Math.max(0,t.hp);
    // Physical blunt hits can randomly knock down a target before a freeze
    // applies. Reserve that outcome for spells that explicitly push.
    const hit = hurt(t,c,{src:'magic', spell:element, dmg:amount, kind:A.push&&!immune(t)?'blunt':'pierce', dism:0,
      knock:immune(t)?0:(A.push||0), dx,dz,seg:'torso'});
    if (A.lifesteal && hit>0 && alive(c)) restore(c,Math.min(hit,before)*A.lifesteal,c);
    return hit;
  }
  function restore(t,n,c) {
    t.hp = Math.min(t.maxHp,t.hp + n*healMul(t));
    t.youDirty = true;
    ev({k:'heal',id:t.id,from:c.id});
  }
  function purge(t) {
    t.burnT = t.bleed = t.slowUntil = t.weakUntil = t.silenceUntil = t.stoneUntil = 0;
    thaw(t);
    for (const E of effects) if (E.target===t) effects.delete(E);
  }
  function support(c,t,A) {
    if (A.cleanse) purge(t);
    if (A.revive) {
      if (t.state === 'down') regrow(t,true);
      if (t.state === 'kd') { t.state='active'; t.stateT=0; ev({k:'up',t:t.id}); }
    }
    if (A.heal || A.healPct) restore(t,(A.heal||0)+(A.healPct||0)*t.maxHp,c);
    if (A.stamina) t.sta = Math.min(STA.max,t.sta+A.stamina);
    if (A.manaGain) t.mana = Math.min(MANA.max,t.mana+A.manaGain);
    if (A.mods) addFx(t,A.id,A.target==='zone'?1.15:A.dur,A.mods);
    if (A.lucky) t.luckUntil = W.clock+(A.dur||60);
    if (A.reveal) {
      t.sightUntil = W.clock+(A.dur||6);
      for (const q of area(t,A.r||14,q=>hidden(q)&&hostile(c,q,true))) unhide(q);
    }
    t.youDirty=true;
  }
  function afflict(c,t,A) {
    const control = !immune(t) && !t.mount && !t.rider && t.state==='active';
    const dur = A.target==='zone' ? 1.15 : A.dur||3;
    if (A.dmg && !(impact(c,t,A,A.dmg)>0)) return;
    if (!alive(t)) return;
    if (!A.dmg) {
      if (innocent(t,c)) flag(c,'cast a hostile spell');
      t.ai?.onHit?.(c);
    }
    if (A.reveal || A.dispel) unhide(t);
    if (A.reveal) t.revealedUntil=W.clock+dur;
    if (A.dispel) {
      t.fx=(t.fx||[]).filter(f=>!M.spells[f.id] && !S.ABIL[f.id]?.mods);
      t.sightUntil=t.luckUntil=0;
      recalc(t);
    }
    if (A.poison || A.burn) {
      for (const E of effects) if (E.c===c && E.A.id===A.id && E.target===t) effects.delete(E);
      effects.add({c,A,target:t,dun:c.dun,ticks:Math.max(1,Math.floor(dur)),next:W.clock+1});
    }
    if (!control) return;
    if (A.freeze || A.petrify) {
      freeze(t,dur*(A.freeze ? 1+(c.mods?.frost||0) : 1));
      if (A.petrify) t.stoneUntil=W.clock+dur;
      t.dash=null;
    }
    if (A.slow) { t.slowUntil=W.clock+dur; t.slowK=A.slow; }
    if (A.weak) { t.weakUntil=W.clock+dur; t.weakK=A.weak; }
    if (A.mods) addFx(t,A.id,dur,A.mods);
    if (A.silence) { t.silenceUntil=W.clock+dur; t.wantCast=false; t.msg('Silenced!','bad'); }
    if (A.charm && canBind(t)) bind(c,t,A);
    t.youDirty=true;
  }

  function tickZone(E) {
    const {c,A} = E;
    const friendly = A.cleric && (A.heal || A.healPct || A.cleanse || A.mods);
    const list = area(E,A.r,t=>friendly?ally(c,t):hostile(c,t));
    for (const t of list) {
      if (friendly) support(c,t,A);
      else if (!dodging(t)) afflict(c,t,A);
    }
  }
  const dodging = t => t.roll && t.roll.t>ROLL.i0 && t.roll.t<ROLL.i1;
  function step() {
    for (const E of effects) {
      const {c,A,target}=E;
      if (!alive(c) || c.moba || E.dun!==c.dun || (target && !hostile(c,target,true))) { effects.delete(E); continue; }
      if (E.next > W.clock+1e-6) continue;
      if (target) impact(c,target,{...A,push:0},(A.poison||0)+(A.burn||0));
      else tickZone(E);
      E.next+=1;
      if (--E.ticks <= 0) effects.delete(E);
    }
    for (const t of summons) {
      const c=t.conjurer;
      if (!alive(t) || !alive(c) || c.moba || W.clock>=t.fadeAt || c.dun!==t.dun || dist(c,t)>42) {
        summons.delete(t);
        if (W.chars.get(t.id)===t) removeChar(t);
        rats(c);
      }
    }
    for (const t of thralls) {
      const {caster,until,dun}=t.bound;
      if (!alive(t) || !alive(caster) || until<=W.clock || caster.moba || dun!==caster.dun || dist(caster,t)>36) {
        thralls.delete(t); t.bound=null;
        if (alive(t)) { t.ai.target=null; t.dx=t.dz=0; }
      }
    }
  }

  // Conjured and controlled creatures share a short-lived combat controller.
  // Their original teams, ownership, inventory and AI are never reassigned.
  function canBind(t) {
    return !immune(t) && !t.sp && !t.side && !t.mount && !t.owner && !t.companion &&
      !t.bound && !t.conjurer && t.kind!=='player' && t.ai && !protectedTarget(t) &&
      (t.team==='bandit' || t.team==='undead');
  }
  function bind(c,t,A) {
    t.bound={caster:c,until:W.clock+A.dur,dun:c.dun};
    t.drawing=t.wantCast=false; t.c.st='idle'; t.ai.target=null;
    thralls.add(t);
  }
  function guide(t) {
    const c=t.bound?.caster || t.conjurer;
    const plan=t.bound || t.ai;
    if (!alive(c)) { t.dx=t.dz=0; return; }
    // Keep summons from chasing peaceful wildlife, guards or passing players.
    if (!(plan.scan>W.clock)) {
      plan.scan=W.clock+.33;
      const threats=area(t,10,v=>v!==t && hostile(c,v) && !unseenBy(c,v) &&
        (v.team==='bandit'||v.team==='undead'||v.ai?.target===c||v.ai?.target===t||SPECIES[v.sp]?.predator));
      plan.target=threats.sort((a,b)=>dist(a,t)-dist(b,t))[0];
    }
    const b=plan.target, fighting=b && hostile(c,b) && dist(c,t)<16;
    const q=fighting?b:c;
    t.yaw=t.faceYaw=Math.atan2(q.x-t.x,q.z-t.z);
    if (dist(t,q)>(fighting?1.05:1.8)+t.rad+(q.rad||0)) return pathSteer(t,plan,q.x,q.z,4.6);
    t.dx=t.dz=0;
    if (!fighting || plan.bite>W.clock || !visible(t,b) || dodging(b)) return;
    plan.bite=W.clock+1.35;
    impact(c,b,{},t.biteDamage||10,t);
    ev({k:'abil',a:'sk',fx:'strike',s:t.sourceSpell,id:t.id,x:r2(b.x),z:r2(b.z)});
  }
  function rats(c) {
    const count=[...summons].filter(q=>q.conjurer===c && q.rat && alive(q)).length;
    if (alive(c) && count!==(c.summonedRats||0)) { c.summonedRats=count; recalc(c); }
  }
  function conjure(c,A) {
    if (c.deck || c.swim || c.mount) return report(c,'Call your summons on foot on solid ground.');
    const n=A.n||1;
    if (n + [...summons].filter(t=>t.conjurer===c && alive(t)).length > 3)
      return report(c,'At most three summoned creatures may be active.');
    const places=[];
    for (let i=0; i<12 && places.length<n; i++) {
      const angle=c.yaw+i*2.4, x=c.x+Math.sin(angle)*1.65,z=c.z+Math.cos(angle)*1.65;
      const y=freeAt(x,z);
      if (y!==null && Math.abs(c.y-y)<2 && !wallCross(c.x,c.z,x,z) && places.every(p=>dist(p,{x,z})>.7)) places.push({x,y,z});
    }
    if (places.length<n) return report(c,'Find open ground for your summons.');
    const bones=A.summon==='skeleton', rat=A.summon==='rat';
    const sp=rat?'fox':A.summon, SP=SPECIES[sp];
    const factor=1+(c.mods?.comp||0);
    const hp=Math.round((rat ? 18 : 30+9*A.tier)*factor);
    for (const p of places) {
      const t=new Char({kind:bones?'bandit':'animal',team:'spirit',name:rat?'Piper rat':bones?'Bone servant':'Bound '+SP.name,
        x:p.x,z:p.z,hp,yaw:c.yaw});
      if (bones) {
        t.race='undead'; t.app={...t.app,race:'undead',skin:0xcac9bd,hairStyle:0,beard:false};
        t.equip.main='club';
      } else {
        t.sp=sp; t.rad=rat ? .22 : SP.r; t.armed=false;
        if (rat) t.ag=.15;
      }
      t.y=t.gy=p.y+(SP?.fly||0);
      t.conjurer=c; t.rat=rat; t.dun=c.dun; t.sourceSpell=A.id; t.fadeAt=W.clock+A.dur;
      t.biteDamage=(rat?5:7+A.tier*2)*factor;
      t.ai={update(){guide(t);},onHit(a){if(a && hostile(c,a))this.target=a;}};
      addChar(t);
      summons.add(t);
    }
    rats(c);
    return true;
  }
  function blink(c,A) {
    if (c.deck || c.mount || c.carry || c.lift || c.swim) return report(c,'Step from solid ground.');
    const theta=Math.atan2(c.aimX-c.x,c.aimZ-c.z);
    for (let d=Math.min(A.range,Math.hypot(c.aimX-c.x,c.aimZ-c.z));d>.55;d-=.25) {
      const x=c.x+Math.sin(theta)*d, z=c.z+Math.cos(theta)*d;
      const y=freeAt(x,z);
      if (y===null || Math.abs(y-c.y)>4 || wallCross(c.x,c.z,x,z)) continue;
      ev({k:'abil',id:c.id,a:'blinkout',x:r2(c.x),z:r2(c.z)});
      c.x=x; c.z=z; c.vx=c.vz=c.vy=0; c.y=c.gy=y;
      ev({k:'tp',id:c.id});
      return true;
    }
    return report(c,'No clear landing spot.');
  }
  function perform(c,A) {
    const {target,range,r}=A;
    const at={x:c.aimX,y:c.y,z:c.aimZ};
    let q=c,list=[];
    if (target==='summon') {
      if (!conjure(c,A)) return false;
    } else if (target==='blink') {
      if (!blink(c,A)) return false;
      support(c,c,A);
    } else if (target==='self' || target==='party') {
      list=target==='party' ? area(c,r,t=>ally(c,t)) : [c];
      if (!list.includes(c)) list.push(c);
      for (const t of list) support(c,t,A);
    } else if (target==='zone' || target==='area') {
      if (dist(c,at)>range+.01) return report(c,'Aim within '+range+' m.');
      if (!visible(c,at)) return report(c,'A wall blocks your spell.');
      q=at;
      if (target==='zone') {
        const zone={...at,c,A,dun:c.dun,ticks:Math.max(1,Math.floor(A.dur)),next:W.clock+1};
        tickZone(zone);
        if (--zone.ticks>0) effects.add(zone);
      } else {
        list=area(at,r,t=>hostile(c,t,t.id===c.aimId) && !dodging(t) &&
          (!A.charm || A.dmg || canBind(t)) && (!unseenBy(c,t) || A.reveal));
        if (!list.length && !A.reveal) return report(c,'No eligible foes in that area.');
        for (const t of list) afflict(c,t,A);
      }
    } else if (target==='enemy' || target==='ally') {
      const friendly=target==='ally';
      const eligible=t=>friendly?ally(c,t):hostile(c,t,true) && (!unseenBy(c,t)||A.reveal);
      const selected=W.chars.get(c.aimId);
      if (alive(selected) && eligible(selected)) q=selected;
      else {
        q=area(c,range,t=>eligible(t) && dist(t,at)<1.5+(t.rad||0))
          .sort((a,b)=>dist(a,at)-dist(b,at))[0] || (friendly?c:null);
      }
      if (!q || dist(c,q)>range+(q.rad||0) || !visible(c,q)) return report(c,'Aim at '+(friendly?'an ally':'a foe')+' within '+range+' m.');
      if (!friendly && dodging(q)) return report(c,'Your target dodged.');
      if (A.charm && !canBind(q)) return report(c,'Only ordinary hostile humanoids can be charmed.');
      if (!friendly && immune(q) && !A.dmg && !A.poison && !A.burn && !A.dispel && !A.reveal) return report(c,'Bosses resist control spells.');
      list=[q];
      if (friendly) support(c,q,A); else afflict(c,q,A);
    } else return false;
    if (q!==c) c.yaw=c.faceYaw=Math.atan2(q.x-c.x,q.z-c.z);
    ev({k:'abil',a:'magic',s:A.id,id:c.id,t:q.id,x:r2(q.x),y:r2(q.y),z:r2(q.z),r,dur:A.dur,targets:list.map(t=>t.id)});
    return true;
  }
  function cast(c,id) {
    const A=M.spells[id];
    if (!A || !alive(c) || !c.prog || c.moba || c.state!=='active' || c.frozenT>0 ||
        c.roll || c.climb || c.grab || c.heldBy || c.dash || c.sleep || c.carry || c.swim || c.swallowedBy) return false;
    if (!Number.isFinite(c.aimX) || !Number.isFinite(c.aimZ)) return false;
    if (!M.ready(c.prog,id)) return report(c,'Prepare that spell first.');
    if (c.silenceUntil>W.clock) return report(c,'You are silenced.');
    // Spells need no implement: any prepared spell can be cast bare-handed or with a sword in your fist.
    const wait=(c.acd[id]||0)-W.clock;
    if (wait>0) return report(c,A.name+' is ready in '+Math.ceil(wait)+' s.');
    if (c.spellLock>W.clock) return false;
    const cost=A.mana*Math.max(.1,1-(c.mods?.cost||0));
    if (c.mana<cost) return report(c,'Not enough mana.');
    if (!perform(c,A)) return false;
    unhide(c);
    c.mana=Math.max(0,c.mana-cost);
    c.manaDelay=MANA.delay;
    const cooldown=A.cd*Math.max(.12,1-(c.mods?.cdr||0))*(S.GALAXY.abilityFactor?.(c.prog,id)??1);
    c.acd[id]=W.clock+cooldown;
    (c.spellDurations ||= {})[id]=cooldown;
    c.spellLock=W.clock+.28;
    c.youDirty=true;
    c.msg(A.name+'!','good','abilok');
    return true;
  }
  // The three implements are weapons of their own now, each with its own basic attack on the left button:
  // a wand throws a quick bolt a long way, a crystal ball holds a swirling beam on one target for as long
  // as the button is down and the target stays in reach, and a staff sweeps a short arc of force like a
  // blade that carries a little way out. A staff's right button raises a ward bubble.
  function attack(c) {
    const id=c.equip.main, power=1+(c.mods?.magic||0);
    if (c.silenceUntil>W.clock || c.bubbleOn) { c.wantCast=false; return; }
    if (!Number.isFinite(c.aimX) || !Number.isFinite(c.aimZ)) return;
    if (id==='crystal_ball') {
      const cost=1.5*Math.max(.1,1-(c.mods?.cost||0)), range=10, at={x:c.aimX,y:c.y,z:c.aimZ};
      if (c.mana<cost) { c.wantCast=false; return report(c,'Not enough mana.'); }
      const eligible=t=>t!==c && hostile(c,t,t.id===c.aimId) && visible(c,t);
      const pick=W.chars.get(c.aimId);
      let t=alive(pick) && eligible(pick) && dist(c,pick)<=range+(pick.rad||0) ? pick :
        area(c,range,q=>eligible(q) && dist(q,at)<1.7+(q.rad||0)).sort((a,b)=>dist(a,at)-dist(b,at))[0];
      c.cd=c.cdTot=.2; unhide(c); if (t) { c.mana-=cost; c.manaDelay=MANA.delay; }   // the beam only drinks mana while it has something to bite
      let x,y,z;
      if (t) { x=t.x; z=t.z; y=t.y+(t.sp?Math.max(.3,(SPECIES[t.sp].h||1)*.55):1.1); c.yaw=c.faceYaw=Math.atan2(t.x-c.x,t.z-c.z);
        hurt(t,c,{dmg:7*power,kind:'blunt',src:'magic',dism:0,knock:0,seg:'torso'}); }
      else { const dx=at.x-c.x,dz=at.z-c.z,d=Math.hypot(dx,dz)||1,k=Math.min(range,d)/d; x=c.x+dx*k; z=c.z+dz*k; y=c.y+1.1; }
      ev({k:'beam',id:c.id,t:t?t.id:0,x:r2(x),y:r2(y),z:r2(z)});
    } else if (id==='staff') {
      const reach=3.8, fx=Math.sin(c.yaw), fz=Math.cos(c.yaw);
      c.cd=c.cdTot=.62; c.spend(5); unhide(c);
      ev({k:'cast',id:c.id,sp:'force'});
      ev({k:'arc',id:c.id,x:r2(c.x),z:r2(c.z),yaw:r2(c.yaw),r:reach});
      for (const t of charsNear(c.x,c.z,reach+2)) {
        if (!alive(t) || t===c || !hostile(c,t,t.id===c.aimId)) continue;
        const dx=t.x-c.x, dz=t.z-c.z, d=Math.hypot(dx,dz);
        if (d>reach+(t.rad||0) || (d>.5 && (dx*fx+dz*fz)/d<.5) || !visible(c,t)) continue;
        hurt(t,c,{dmg:15*power,kind:'blunt',src:'magic',dism:0,knock:2.6,dx:dx/(d||1),dz:dz/(d||1),seg:'torso'});
      }
    } else {
      c.cd=c.cdTot=.42; c.spend(2); unhide(c);
      ev({k:'cast',id:c.id,sp:'force'});
      fireProj(c,'spark',36,11*power);
    }
    c.youDirty=true;
  }
  // The staff's ward: hold the right button and a bubble takes every blow for you. It wears away while it is up
  // and faster under blows; let it break and you are left open until it has wholly mended.
  function ward(c,dt) {
    const B=c.bub || (c.bub={hp:60,max:60,on:false,broken:false});
    const want=c.alive && c.state==='active' && c.equip.main==='staff' && c.inp?.blk && !c.moba && !B.broken && !c.swim && !c.mount && !c.carry && !c.climb && !(c.frozenT>0);
    if (want) {
      if (!B.on) { B.on=true; ev({k:'bubble',id:c.id,f:r2(B.hp/B.max),up:1}); }
      B.hp-=7*dt; c.cd=Math.max(c.cd||0,.18);
      if (B.hp<=0) { B.hp=0; B.on=false; B.broken=true; c.cd=c.cdTot=1.5; ev({k:'bubble',id:c.id,f:0,brk:1}); c.msg('Your ward shatters. It must mend fully before you can raise it again.','bad','ward'); }
      else if (tickN%5===0) ev({k:'bubble',id:c.id,f:r2(B.hp/B.max)});
    } else {
      if (B.on) { B.on=false; ev({k:'bubble',id:c.id,f:r2(B.hp/B.max),off:1}); }
      if (B.hp<B.max) { B.hp=Math.min(B.max,B.hp+(B.broken?8:12)*dt); if (B.broken && B.hp>=B.max) { B.broken=false; c.msg('Your ward has mended.','info','ward'); } }
    }
    c.bubbleOn=B.on;
  }
  function wards() { for (const c of W.chars.values()) if (c.kind==='player' && (c.bub || c.equip.main==='staff')) ward(c,TICK); }
  function timer(c) { return c.cd>0 && c.cdTot>.3 ? [r2(c.cd), c.cdTot] : null; }
  return {step,study,cast,attack,wards,loot,drop,guide,timer};
}

function patch(source) {
  const edit = (anchor, replacement) => {
    const parts = source.split(anchor);
    if (parts.length !== 2) throw Error('Sunder magic hook needs review: ' + anchor.slice(0,60));
    source=parts.join(replacement);
  };
  const after = (a,b)=>edit(a,a+b);
  const before=(a,b)=>edit(a,b+a);
  after('const clients = new Set();', '\n  const spellcraft = (' + magicHost.toString() + ')();\n');
  after('c.prog = pg;', ' S.magic.reconcile(pg);');
  after('slots: p.slots || [],', ' spells: p.spells || [], prepared: p.prepared || [],');
  before("if (m.t === 'social') { socialOp(c, m); return; }",
    "if (m.t === 'learn' || m.t === 'prepare') return spellcraft.study(c,m);\n    if (m.t === 'fcast') { if (c && c.alive && !c.moba && typeof m.id === 'string' && S.magic.spells[m.id]) { if (c.silenceUntil>W.clock) c.msg('You are silenced.','info','magic'); else spellcraft.cast(c,m.id); } else if (c && c.alive && c.prog && !c.moba && typeof m.id === 'string' && S.ABIL[m.id] && S.starState(c.prog).skills.has(m.id)) { c._abilId = m.id; try { useAbility(c, 9); } finally { c._abilId = null; } } return; }\n    ");
  before("if (m.op === 'sort') return sortInv(c);",
    "if ((m.op==='use'||m.op==='equip') && Number.isInteger(m.idx)) { const id=ITEMS[c.inv[m.idx]?.id]?.learn; if(id) return spellcraft.study(c,{t:'learn',id}); }\n    ");
  edit('if (sk && !st.skills.has(sk)) return;', 'if (sk && !st.skills.has(sk) && !S.magic.ready(p,sk,st)) return;');
  after('function extraMods(c) { const R = S.RACES[c.race], L = [];',
    " if(c.equip.main==='staff') L.push({magic:.10}); if(c.equip.main==='crystal_ball') L.push({cost:.10});");
  after('c.equip[sl] = rid; lookChanged(c);', ' if(WEAPONS[rid]?.focus) recalc(c);');
  before("if (id === 'wolf' && c.wolf)", `
    if(!c.moba && c.silenceUntil>W.clock && (A.mana || S.magic.spells[id])) return c.msg('You are silenced.','info','magic');
    if(!c.moba && S.magic.spells[id]) return spellcraft.cast(c,id);
    `);
  before('const cost = (w.mana || 0) * (1 - ((c.mods && c.mods.cost) || 0));',
    "if (c.silenceUntil>W.clock) { c.wantCast=false; return; } if(c.kind==='player' && !c.moba && w.focus && !w.spell) return spellcraft.attack(c);\n    ");
  after('function timerOut(c) { const w = c.w;', ' if(w.focus && c.prog && !c.moba) return spellcraft.timer(c);');
  after('stepCircles(TICK);', ' spellcraft.step(); spellcraft.wards();');
  before("if (t.phaseUntil > W.clock && o.dmg > 0 && o.src !== 'magic')", "if (t.bubbleOn && t.bub && o.dmg > 0) { t.bub.hp -= o.dmg * 0.55; ev({ k: 'bubble', id: t.id, f: r2(Math.max(0, t.bub.hp) / t.bub.max), hit: 1 }); return 0; }\n    ");
  edit('const hidden = c => c.hideUntil > W.clock;', 'const hidden = c => c.hideUntil > W.clock && !(c.revealedUntil>W.clock);');
  after("const seesHidden = c => !!c && (", "c.sightUntil>W.clock || ");
  after('function animalUse(c, a) {', " if(a.conjurer) return c.msg('Conjurations vanish when their spell ends.','info','pet');");
  before("c.ai.update(c.lod ? dt * 3 : dt);", "if(c.bound) spellcraft.guide(c); else ");
  after("function die(t, killer, dx, dz, f) {", `
    if(t.conjurer) { t.state='dead';t.hp=0;removeChar(t);return; }`);
  before("killXp(t, killer); dropEssence(t, killer);", "spellcraft.drop(t,killer); ");
  after('ch.inv = treasureLoot(t.q.tier);', ' ch.inv.push(...spellcraft.loot(ch.x,ch.z,null,2));');
  after('ch.inv = loot; ch.chest = true;', ' ch.inv.push(...spellcraft.loot(ch.x,ch.z));');
  after('function seaBag(x, z, inv, label, kind) {', " if(kind==='barrel') inv=inv.concat(spellcraft.loot(x,z,null,1,'sea'));");
  after('return { stop, port, world: W, save, _debug: {', ' spellcraft,');
  return source;
}
module.exports={patch};

