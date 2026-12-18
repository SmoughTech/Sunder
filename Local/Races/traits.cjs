'use strict';

// This function also runs in the local game's renderer. Keep it self-contained.
function install(S) {
  const races = {
    djinn: {
      name:'Djinn', attrs:{str:3, con:4, dex:5, int:8, wis:6, chr:4},
      mods:{magic:.10, mana:.20}, scale:1, bald:1,
      skins:[0x4e95bc,0x73bfd9,0x478589,0x8971bb],
      abil:['wind_step','gale_burst'],
      desc:'Ride the wind and scatter close attackers. +10% spell damage and +20% mana regeneration.'
    },
    'rat-king': {
      name:'Rat King', attrs:{str:4, con:5, dex:6, int:4, wis:4, chr:7},
      mods:{comp:.20, speed:.05}, scale:1, bald:1,
      skins:[0x80634d,0x645046,0x9b8975,0x564648],
      abil:['rat_swarm','rat_scurry'],
      desc:'Call a swarm and escape a crowd. +5% speed. Recruited companions gain 20% health and damage.'
    },
    arachnid: {
      name:'Arachnid', attrs:{str:5, con:6, dex:8, int:4, wis:4, chr:3},
      mods:{res:.04, speed:.05}, scale:1, bald:1,
      skins:[0x49382c,0x705039,0x4d3535,0x383a43],
      abil:['web_snare','venom_fang'],
      desc:'+5% speed. Your carapace reduces damage by 4%, gaining 1% every five levels up to 16%.'
    },
    gorgon: {
      name:'Gorgon', attrs:{str:5, con:6, dex:5, int:4, wis:7, chr:3},
      mods:{hp:15, kdres:.25}, scale:1, bald:1,
      skins:[0x649375,0x788c53,0x47938d,0x92904c],
      abil:['stone_gaze','serpent_lash'],
      desc:'Turn foes to stone and strike with living serpents. +15 health and +25% knockdown resistance.'
    }
  };
  const abilities = {
    wind_step:{name:'Tailwind', ico:'↠', cd:10, dur:.32, sp:17,
      desc:'Surge forward about 5 m. Terrain and walls stop the dash.'},
    gale_burst:{name:'Gale Burst', ico:'✧', cd:20, r:4.5, dmg:16,
      desc:'Deal 16 magic damage and push enemies within 4.5 m away from you.'},
    rat_swarm:{name:'Rat Swarm', ico:'♛', cd:25, r:3, dur:4, dmg:6,
      desc:'A swarm follows you for 4 s, biting enemies within 3 m for 6 damage each second.'},
    rat_scurry:{name:'Slip the Net', ico:'↯', cd:25, dur:4, mods:{speed:.30,evade:.22},
      desc:'Shake off slows and gain 30% speed and 22% evasion for 4 s.'},
    web_snare:{name:'Web Snare', ico:'✳', cd:12, r:1.25, dur:30, hold:2.5,
      desc:'Set an invisible web at your feet for 30 s. The first foe within 1.25 m is slowed by 85% for 2.5 s.'},
    venom_fang:{name:'Venom Fang', ico:'⚕', cd:12, r:2.2, dur:4, dmg:14, venom:4,
      desc:'Bite a foe in front of you for 14 damage, then poison them for 4 damage per second for 4 s.'},
    stone_gaze:{name:'Stone Gaze', ico:'◉', cd:32, r:6, dur:2,
      desc:'Petrify non-boss enemies in a 6 m cone for 2 s. The next hit breaks the stone and deals 50% more damage.'},
    serpent_lash:{name:'Serpent Lash', ico:'ϟ', cd:14, r:3, dmg:21,
      desc:'Sweep a wide arc in front of you. Serpents deal 21 piercing damage to enemies within 3 m.'}
  };
  for (const ability of Object.values(abilities)) ability.localRace = true;
  Object.assign(S.RACES,races);
  Object.assign(S.ABIL,abilities);
  // Add eligibility to generated families in place. Changing the generation
  // sequence would silently give different rewards to previously spent stars.
  const kin = {djinn:'elf', 'rat-king':'goblin', arachnid:'frogfolk', gorgon:'dwarf'};
  for (const star of Object.values(S.GALAXY.stars)) {
    if (!star.races) continue;
    for (const [race, ancestor] of Object.entries(kin)) {
      if (star.races.includes(ancestor) && !star.races.includes(race)) star.races.push(race);
    }
  }
  return S;
}

// Installed in the local host's start() scope. Timers use simulation time and
// belong to this world. No actor, trap or scheduled hit outlives its session.
function racialActions() {
  const ongoing = [];
  const present = c => c.alive && W.chars.get(c.id) === c;
  function hostile(c,t) {
    if (!present(t) || !foe(c,t) || ally(c,t) || t.laneShop || isBoat(t)) return false;
    if (sameSide(c.name,t.owner || t.companion)) return false;
    // Do not turn a passive aura or trap into an attack on a bystander.
    if (!t.side && t.kind !== 'player' && !t.flagT && t.ai?.target !== c &&
        (t.team === 'law' || t.team === 'civ' || t.vendor || t.sleep || t.owner || t.companion)) return false;
    return true;
  }
  const dodging = t => t.roll && t.roll.t>ROLL.i0 && t.roll.t<ROLL.i1;
  function nearby(c,r,center=c,angle=180) {
    const list = [], limit=Math.cos(angle*Math.PI/180);
    for (const t of charsNear(center.x,center.z,r+2)) {
      const dx=t.x-center.x,dz=t.z-center.z,d=Math.hypot(dx,dz);
      if (d>r+(center===c?t.rad||0:0) || Math.abs(t.y-center.y)>2.2 || !hostile(c,t)) continue;
      if (angle<180 && d>.001 && (dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))/d<limit) continue;
      if (!wallCross(center.x,center.z,t.x,t.z)) list.push(t);
    }
    return list;
  }
  function hit(c,t,dmg,knock=0,src='melee',kind='pierce') {
    const dx=t.x-c.x,dz=t.z-c.z,d=Math.hypot(dx,dz)||1;
    return hurt(t,c,{src,dmg,kind,dism:0,knock:isBoss(t)?0:knock,dx:dx/d,dz:dz/d,seg:'torso'});
  }
  function alert(c,t) {
    if (innocent(t,c)) flag(c,'attacked an innocent');
    t.ai?.onHit?.(c);
  }
  function trap(a) {
    const c=a.owner,A=a.ability;
    if (W.clock>=a.until) return true;
    if (W.clock<a.next) return false;
    a.next=W.clock+.1;
    for (const t of nearby(c,A.r,a)) {
      if (isBoss(t) || t.state!=='active' || dodging(t) || Math.abs(t.y-a.y)>1 || t.mount) continue;
      t.slowUntil=W.clock+A.hold; t.slowK=.85;
      t.msg('Entangled in silk!', 'bad','silk');
      alert(c,t);
      ev({k:'abil',id:c.id,a:'web_trip',t:t.id,x:r2(a.x),z:r2(a.z),r:A.r,dur:A.hold});
      return true;
    }
    return false;
  }
  function step() {
    for(let i=ongoing.length-1;i>=0;i--){
      const a=ongoing[i], c=a.owner;
      if(!present(c) || c.side!==a.side || c.dun!==a.dun || a.target && !hostile(c,a.target)) {
        ongoing.splice(i,1); continue;
      }
      if(a.id==='web_snare'){
        if(trap(a)) ongoing.splice(i,1);
      }else if(W.clock+1e-6>=a.next){
        if(a.id==='venom_fang') hit(c,a.target,a.ability.venom,0,'magic');
        else for(const t of nearby(c,a.ability.r)) hit(c,t,a.ability.dmg);
        a.next+=1;
        if(--a.ticks<=0) ongoing.splice(i,1);
      }
    }
  }
  function cast(c,A,id) {
    if(c.heldBy || c.grab || c.sleep || c.roll || c.dash) return false;
    const fail=msg=>{c.msg(msg,'info','abil');return false};
    const action={owner:c,side:c.side,dun:c.dun,id,ability:A,next:W.clock+1};
    if(['stone_gaze','serpent_lash','venom_fang'].includes(id)){
      const dx=c.aimX-c.x,dz=c.aimZ-c.z;
      if(Number.isFinite(dx+dz) && Math.hypot(dx,dz)>.3) c.yaw=c.faceYaw=Math.atan2(dx,dz);
    }
    const event={k:'abil',id:c.id,a:id,x:r2(c.x),z:r2(c.z),yaw:r2(c.yaw),r:A.r,dur:A.dur};
    switch(id) {
      case 'wind_step': {
        if(c.mount || c.carry || c.deck || c.swim) return fail('Use Tailwind on foot with your hands free.');
        const dx=Math.sin(c.yaw),dz=Math.cos(c.yaw);
        c.dash={t:0,dur:A.dur,dx,dz,sp:A.sp};
        c.drawing=false; c.c.st='idle';
        Object.assign(event,{dx:r2(dx),dz:r2(dz),sp:A.sp});
        break;
      }
      case 'gale_burst':
        for(const t of nearby(c,A.r)) hit(c,t,A.dmg,13,'magic','blunt');
        break;
      case 'rat_swarm':
        for(const t of nearby(c,A.r)) hit(c,t,A.dmg);
        ongoing.push({...action,ticks:A.dur-1});
        break;
      case 'rat_scurry':
        c.slowUntil=0; c.slowK=0;
        addFx(c,id,A.dur,A.mods);
        break;
      case 'web_snare':
        if(c.mount || c.deck || c.swim || c.y>c.gy+.15) return fail('Set your web on solid ground.');
        ongoing.push({...action,x:c.x,z:c.z,y:c.y,until:W.clock+A.dur,next:W.clock+.25});
        // No placement coordinates leave the host. Reveal only when triggered.
        return true;
      case 'venom_fang': {
        const distance=t=>Math.hypot(t.x-c.x,t.z-c.z);
        const [t]=nearby(c,A.r,c,60).sort((a,b)=>distance(a)-distance(b));
        if(!t) return fail('Face a target within 2.2 m to bite.');
        if(hit(c,t,A.dmg)>0 && t.alive) ongoing.push({...action,target:t,ticks:A.dur});
        event.t=t.id;
        break;
      }
      case 'stone_gaze':
        event.targets=[];
        for(const t of nearby(c,A.r,c,45)){
          if(isBoss(t)||t.marshal||t.state!=='active'||dodging(t)||t.mount) continue;
          // Reuse the frozen combat state, including the next-hit shatter bonus.
          t.frozenT=Math.max(t.frozenT||0,A.dur);
          if(t.sp) t.stoneUntil=W.clock+A.dur;
          t.c.st='idle'; t.drawing=false; t.wantCast=false; t.dash=null;
          t.msg('Petrified! The next hit breaks the stone.', 'bad','stone');
          alert(c,t);
          event.targets.push(t.id);
        }
        break;
      case 'serpent_lash':
        event.targets=[];
        for(const t of nearby(c,A.r,c,70)){
          if(hit(c,t,A.dmg,5)>0) event.targets.push(t.id);
        }
        break;
      default: return false;
    }
    ev(event);
    return true;
  }
  return {step,cast};
}

function patch(source) {
  function edit(marker,replacement) {
    const pos=source.indexOf(marker);
    if(pos<0 || source.indexOf(marker,pos+1)>=0) throw Error('Check Sunder local trait hook: '+marker);
    source=source.slice(0,pos)+replacement+source.slice(pos+marker.length);
  }
  // Reuse native class/race slot checks, state checks, cooldowns and replication.
  const use='function useAbility(c, slot) {';
  edit(use,'const localTraits = (' + racialActions.toString() + ')();\n  '+use);
  const fallback='default: if (A.fx) ok = castSkill(c, A, id);';
  edit(fallback,"default: if (A.localRace) ok = localTraits.cast(c,A,id); else if (A.fx) ok = castSkill(c, A, id);");
  const event="if (!A.fx && !['slam',";
  edit(event,"if (!A.localRace && !A.fx && !['slam',");
  edit('stepCircles(TICK);','stepCircles(TICK); localTraits.step();');
  // Animals branch off before the host's standard frozen-hit bonus. Apply
  // the same shatter to animals affected by this gaze only.
  const animal='if (t.sp) return hurtAnimal(t, a, o);';
  edit(animal,`if (t.sp && t.stoneUntil > W.clock && t.frozenT>0 && o.dmg>0) {
    o={...o,dmg:o.dmg*1.5}; t.stoneUntil=0; thaw(t);
  }
  `+animal);
  // Recalculate resistance inside the same cap as other sources. A level
  // gained by XP is normally sent without recalculating attribute modifiers.
  const mods='L.push(R.mods);';
  edit(mods,mods+" if(c.race==='arachnid'){c.shellLevel=c.prog.lvl; L.push({res:Math.min(12,Math.floor(c.shellLevel/5))*.01});}");
  const send='function sendProg(c) {';
  edit(send,send+" if(c.race==='arachnid' && c.prog && c.shellLevel!==c.prog.lvl) recalc(c);");
  return source;
}

module.exports = {install,patch};
