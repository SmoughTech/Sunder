'use strict';
// node checks/magic.cjs. A throwaway, loopback-only adventure using the real
// server's inventory, talent state, AI and damage pipeline. No profile saves.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const {createRequire}=require('node:module');
const local=require('../Local/Races/server.cjs');
const file=require.resolve('../server/server.js');
const S=local.shared();
if (!S.lexicon) require('../Local/Ascension/lexicon.js')(S);
if (!S.magic) require('../Local/Ascension/magic.js')(S);
if (!S.GALAXY.ensure) require('../Local/Ascension/galaxy.js')(S);
const M=S.magic;
const base=require('../Local/Depth/server.cjs').patch(local.patch(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')));
const code=['cards','magic','galaxy','hero'].reduce((src,name)=>{
  const part=require('../Local/Ascension/'+name+'.cjs');
  return (part.patch || part)(src);
},base).replace('_debug: { spellcraft,','_debug: { cgBuild, removeChar, tryCast, spellcraft,');
const mod={exports:{}};
vm.compileFunction(code,['exports','require','module','__filename','__dirname','localShared'],{filename:file})
  (mod.exports,createRequire(file),mod,file,path.dirname(file),S);
assert.equal(M.schools.length,28);
assert.equal(M.cleric.length,24);
assert.equal(Object.keys(M.spells).length,136);
assert.equal(new Set(M.schools.map(a=>a.biome)).size,12);
for (const race of Object.keys(S.RACES)) {
  const p={race,lvl:1,stars:[]};
  const native=M.groups.find(g=>g.id===M.native(p));
  assert.equal(native.race,race);
  assert(M.ready(p,native.spells[0]));
  assert(!M.known(p,native.spells[1]));
  assert.equal(M.canLearn(p,native.spells[3]),null);
  assert.equal(M.cost(p,native.spells[0]),0);
  p.stars.push(race+':r7');
  assert(M.ready(p,native.spells[1]));
  assert.equal(M.cost(p,native.spells[1]),0);
}
for (const A of Object.values(M.spells)) {
  assert(S.ABIL[A.id]);
  if (!A.cleric) {
    assert.equal(S.ITEMS[A.item].learn,A.id);
    assert(S.ITEMS[A.item].stack>1);
  } else {
    assert(!A.item);
    assert(Object.values(S.GALAXY.stars).some(s=>s.skill===A.id),A.id+' missing star');
  }
}
const server=mod.exports.start({seed:7244,port:{host:'127.0.0.1',port:0},log:()=>{},onListening:()=>{
  try { run(); } finally { server.stop(); }
}});
function run() {
  const W=server.world,d=server._debug,H=d.spellcraft,packets=[];
  const c=d.spawnPlayer({name:'Scribe',app:{race:'human'},race:'human',ws:{readyState:1,send:s=>packets.push(JSON.parse(s))}});
  const p=c.prog;
  p.cls='mage';
  S.GALAXY.ensure(p);
  c.inv.fill(null);
  for(const id of M.focuses){
    const recipe=S.RECIPES.find(r=>r.id===id);
    for(const [key,n] of Object.entries(recipe.needs)){
      assert(S.ITEMS[key]);
      assert.equal(d.invAdd(c,key,n),0);
    }
    d.craft(c,id,1);
    assert.equal(d.invCount(c,id)+Number(c.equip.main===id),1);
    assert(S.WEAPONS[id].focus);
  }
  for(const id of M.legacy) assert(S.WEAPONS[id].focus);
  const [one,two,three,four]=M.groups.find(g=>g.id==='pyromancy').spells;
  const study=(id)=>H.study(c,{t:'learn',id});
  const prepare=(id,on)=>H.study(c,{t:'prepare',id,on});
  const give=(id,n=1)=>d.invAdd(c,M.spells[id].item,n);
  study(one); assert(!M.known(p,one));
  give(two); study(two); assert(!M.known(p,two));
  assert.equal(d.invCount(c,M.spells[two].item),1);
  give(four); study(four);
  assert(!M.known(p,four));
  assert.match(M.canLearn(p,four),/Pyromancy Tome/);
  assert.equal(d.invCount(c,M.spells[four].item),1);
  give(one,2); study(one); study(one);
  assert(M.ready(p,one));
  assert.equal(d.invCount(c,M.spells[one].item),1);
  study(four);
  assert(M.known(p,four)&&!M.ready(p,four));
  assert(!M.known(p,two)&&!M.known(p,three));
  assert.equal(d.invCount(c,M.spells[four].item),0);
  assert.equal(M.canLearn(p,three),null);
  p.prepared=[]; p.slots[0]=null;
  d.lvlOp(c,{op:'slot',skill:one,i:0});
  assert.equal(p.slots[0],null);
  prepare(one,true);
  d.lvlOp(c,{op:'slot',skill:one,i:0});
  assert.equal(p.slots[0],one);
  // Reading always writes the spell into the book; only preparing it takes memory.
  study(two);
  assert(M.known(p,two),'A scroll can be read with no free memory'); assert(!M.ready(p,two),'but the spell is not usable until memory is committed');
  assert.equal(d.invCount(c,M.spells[two].item),0,'Reading uses the scroll');
  assert.match(M.canLearn(p,two),/already know/);
  p.lvl=15;
  prepare(two,true);
  assert(!M.ready(p,two),'Need free memory even when total capacity is sufficient');
  prepare(one,false); assert(!p.slots[0]); assert(M.known(p,one));
  assert.equal(M.primary(p),'spell_command_1');
  prepare(two,true); assert(M.ready(p,two));
  prepare(two,false);
  p.lvl=60;
  prepare(two,true);assert(M.ready(p,two));
  assert(!M.ready(p,one));
  assert.equal(M.memory(p).used,2);
  const latest=packets.findLast(q=>q.t==='prog');
  assert(latest.prepared.includes(two)&&latest.spells.includes(one));
  assert(latest.spells.includes(four)&&!latest.spells.includes(three));
  study('__proto__'); study('unknown'); study(M.cleric[0]);
  assert(!p.spells.includes(M.cleric[0]));
  // Locate an unobstructed meadow in the procedural world for grounded spells.
  let spot;
  search: for(let x=-100; x<100; x+=5) for(let z=-100; z<100; z+=5) {
    if(![0,1,2,3,4].every(dx=>d.freeAt(x+dx,z)!==null))continue;
    if(d.wallCross(x,z,x+4,z))continue;
    spot={x,y:d.freeAt(x,z),z};break search;
  }
  assert(spot);
  const enemy=d.spawnNpc('bandit',spot.x+3,spot.z,{post:[spot.x+3,spot.z,0]});
  function reset(A){
    Object.assign(c,spot,{gy:spot.y,aimX:spot.x+3,aimZ:spot.z,aimId:enemy.id,mana:100,acd:{},spellLock:0,armed:true,cd:0,hp:77,fx:[],sta:55});
    c.equip.main='wand'; d.recalc(c);
    Object.assign(enemy,{x:c.aimX,y:spot.y,z:c.aimZ,gy:spot.y,hp:5000,maxHp:5000,state:'active',mods:{},frozenT:0,slowUntil:0,silenceUntil:0,fx:[]});
    d.cgBuild();
    if (A.cleric) {
      c.aimId=0;
      const node=Object.values(S.GALAXY.stars).find(q=>q.skill===A.id);
      p.stars=[node.id];
    } else {
      p.stars=[];
      p.spells=[A.id];p.prepared=[A.id];
    }
    p.slots=[A.id,null,null];
    M.reconcile(p);
    assert(M.ready(p,A.id),A.id+' must be ready');
  }
  const first=M.spells[one];
  reset(first);
  c.equip.main='sword';
  // Spells need no implement: a sword in the fist is no bar to casting.
  d.useAbility(c,0); assert(c.mana<100,'cast with a sword in hand'); assert(enemy.hp<5000);
  const damaged=enemy.hp,spent=c.mana;
  d.useAbility(c,0);
  assert.equal(c.mana,spent);
  W.clock+=1.1; H.step(); assert(enemy.hp<damaged);
  W.clock+=10; H.step();
  reset(M.spells[three]);
  c.aimX+=30;
  assert(!H.cast(c,three));assert.equal(c.mana,100);
  reset(M.spells[three]);
  assert(H.cast(c,three)); assert(enemy.hp<5000);
  const pulse=enemy.hp;
  W.clock+=1.1;H.step();assert(enemy.hp<pulse);
  enemy.x+=15;d.cgBuild(); const after=enemy.hp;
  for(let i=0;i<10;i++){W.clock+=1.1;H.step();}
  assert.equal(enemy.hp,after);
  reset(M.spells.spell_petrimancy_2);
  enemy.dunBoss=true;
  assert(!H.cast(c,'spell_petrimancy_2'));assert.equal(enemy.frozenT,0);
  enemy.dunBoss=false;
  for (const A of Object.values(M.spells)) {
    reset(A);
    const messages=packets.length;
    assert(H.cast(c,A.id),A.id+' did not cast '+JSON.stringify(packets.slice(messages)));
    assert(c.acd[A.id]>W.clock,A.name);
    assert(Number.isFinite(c.mana)&&c.mana>=0);
    if (A.summon) {
      const creatures=[...W.chars.values()].filter(q=>q.conjurer===c);
      assert.equal(creatures.length,A.n);
      assert.equal(c.summonedRats||0,A.summon==='rat'?A.n:0);
      if(A.n===3){
        c.spellLock=0;c.acd={};c.mana=100;
        assert(!H.cast(c,A.id));assert.equal(c.mana,100);
      }
      d.cgBuild();
      for (const t of creatures) t.ai.update(1/30);
      d.die(creatures[0],enemy,0,0,0);
      assert(!W.chars.has(creatures[0].id));
    }
    if (A.charm) { assert(enemy.bound); H.guide(enemy); }
    if (A.heal || A.healPct) assert(c.hp>77,A.name);
    if (A.reveal) assert(enemy.revealedUntil>W.clock);
    if (A.dmg) assert(enemy.hp<5000,A.id);
    if (A.petrify || A.freeze) assert(enemy.frozenT>0,A.id);
    if (A.silence) assert(enemy.silenceUntil>W.clock,A.id);
    for(let i=0;i<12;i++) { W.clock+=1.1;H.step(); }
    W.clock+=90; H.step();
    assert.equal(c.summonedRats||0,0);assert(!enemy.bound);
  }
  const regions=new Map();
  for(let x=S.XMIN+2;x<S.HALF;x+=8) for(let z=-S.HALF+2;z<S.ZMAX;z+=8){
    if(!S.inWorld(x,z))continue;
    const key=S.BIOMES[S.biomeAt(x,z)].id;
    if(regions.has(key)||key!=='sea' && S.waterDepth(x,z)>.3)continue;
    regions.set(key,{x,z});
  }
  for (const region of S.BIOMES) {
    assert(regions.has(region.id),region.id+' must have a spawn region');
    const {x,z}=regions.get(region.id);
    const pages=H.loot(x,z,c,4);
    assert.equal(pages.length,4);
    for(const item of pages)assert(M.groups.find(g=>g.id===M.spells[S.ITEMS[item.id].learn].school).biome===region.id);
  }
  console.log('Magic OK: 136 casts, 18 innate schools, 3 focus recipes, all 12 biome loot pools, learning, swaps, cooldowns, summons, zones and control.');
}

