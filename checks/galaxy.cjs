'use strict';
// Run with node checks/galaxy.cjs. No world, network or user data is touched.
const assert = require('node:assert/strict');
const S = require('../shared/shared.js');
require('../Local/Races/traits.cjs').install(S);
for(const k of ['lexicon','magic','galaxy']) require('../Local/Ascension/'+k+'.js')(S);
const G=S.GALAXY, st=S.starState;
function profile(cls='fighter',race='human',lvl=60){return G.ensure({cls,race,lvl,attrs:{}});}
function take(p,id,target){assert.equal(G.spend(p,id,target),null,id+' failed for '+p.cls+' '+p.race);}
function deny(p,id,target){
  const snapshot=JSON.stringify(p);
  assert.ok(G.spend(p,id,target),id+' should have failed');
  assert.equal(snapshot,JSON.stringify(p),'Rejected command mutated progression');
}
function path(p,id){
  const s=G.stars[id];if(!s)throw Error(id);
  if(st(p).own.has(id))return;
  if(s.requires.length)path(p,s.requires[0]);
  take(p,id);
}
const stars=Object.values(G.stars);
assert.equal(stars.length,2554);
assert.equal(stars.filter(s=>!!s.race).length,306);
assert.equal(stars.filter(s=>s.kind==='orb').length,128);
assert.equal(Object.keys(G.classes).length,32);assert.equal(Object.keys(G.races).length,18);
assert.equal(S.starPointsAt(60),90);
for(const s of stars){
  assert.ok(s.name&&s.desc&&!/undefined|NaN/.test(s.name+s.desc),s.id);
  if(s.kind==='class')assert.equal(s.name,G.families[s.cls].name,s.id);
  if(s.kind==='branch')assert.equal(s.name,G.classes[s.branch].name,s.id);
  assert.ok(Number.isFinite(s.x+s.y)&&Math.hypot(s.x,s.y)<1.01,s.id);
  for(const k of s.links)assert.ok(G.stars[k].links.includes(s.id));
  for(const n of Object.values(s.mods||{}))assert.ok(Number.isFinite(n));
  if(s.skill)assert.ok(S.ABIL[s.skill],s.id);
}
for(const skill of [...Object.keys(S.SKILLS),...S.magic.cleric,...Object.values(S.CLASS_ABIL)])assert.ok(stars.find(s=>s.skill===skill),skill);
for(const b of Object.values(G.classes)){
  const p=profile(b.cls);
  const learned=stars.filter(s=>s.cls===b.cls&&(!s.branch||s.branch===b.id)&&s.skill).map(s=>s.skill);
  assert.equal(new Set(learned).size,learned.length,b.id+' repeats a skill');
  assert.equal(S.abilSlots(p)[0],S.CLASS_ABIL[b.cls]);
  path(p,b.id+':5:10');
  const q=st(p);
  assert.equal(q.main,b.id);
  assert.equal(q.spent,53);assert.equal(q.avail,37);
  assert.equal(q.memory,b.cls==='mage'?25:['paladin','cleric'].includes(b.cls)?10:5);
  assert.ok(q.skills.has(b.skill));
  assert.equal(q.slots,1);
  deny(p,b.id+':3:13');
  take(p,b.id+':2:13');take(p,b.id+':3:13');assert.equal(st(p).slots,3);
  for(let tier=2;tier<=5;tier++)take(p,b.id+':'+tier+':14');
  assert.ok(Math.abs(G.abilityFactor(p,b.skill)-.6)<1e-6);
  const n=G.families[p.cls].classes.find(x=>x!==b.id);
  deny(p,n+':5:0');
  const mods=S.calcMods(p);
  assert.ok(Object.keys(mods).length>3 && Object.values(mods).every(Number.isFinite),b.id);
  for(let tier=2;tier<=5;tier++){
    const orb=b.id+':'+tier+':11',destinations=G.targets(p,orb);
    assert.ok(destinations.every(id=>tier===2?id!==b.cls:G.classes[id].cls!==b.cls));
    const destination=destinations[0];
    take(p,orb,destination);
    assert.equal(G.reclaim(p,orb),null);
    const loan=structuredClone(p);
    take(loan,orb,destination);
    const entry=destination+(tier===2?':1':':'+(tier-1)+':0');
    take(loan,entry);
    assert.ok(!G.reclaimable(loan,orb));
    if(tier>2)deny(loan,destination+':'+(tier-1)+':11',b.id);
    assert.equal(st(loan).avail,st(p).avail-4);
  }
  for(const key of b.favored)assert.ok(S.magic.schools.some(s=>s.id===key),key);
  G.reset(p);assert.equal(st(p).avail,90);assert.equal(st(p).main,null);assert.equal(st(p).slots,1);
}
for(const [race,ids] of Object.entries(G.races)){
  assert.equal(new Set(ids.map(id=>G.stars[id].x+'/'+G.stars[id].y)).size,17,race);
  for(const end of [13,16]){
    const p=profile('fighter',race);
    deny(p,race==='human'?'elf:r2':'human:r2');
    path(p,ids[end]);deny(p,ids[end===13?14:11]);
    assert.ok(st(p).signature);
    assert.equal(G.abilityFactor(p,S.RACES[race].abil[0]),.75);
    assert.equal(st(p).legacy,G.stars[ids[end]].legacy);
    path(p,ids[7]);assert.ok(st(p).affinity && st(p).native2);
    const s=S.magic.schools.find(s=>s.race===race);assert.ok(s,race);
    assert.ok(S.magic.ready(p,s.spells[1]));
    assert.equal(st(p).heritage,0);
    deny(p,ids[end===13?10:9]);
    if(race==='human'){
      const prev=S.calcMods(p).draw||0;
      assert.equal(G.passive(p,'elf'),null);assert.ok(S.calcMods(p).draw>prev);
      assert.ok(G.passive(p,'__proto__'));
    }
    G.reset(p);assert.equal(st(p).heritage,13);assert.ok(!S.magic.ready(p,s.spells[1]));
  }
}
{
  const p=profile('fighter','vampire');
  path(p,'knight:5:10');deny(p,'berserker:5:0');
  deny(p,'knight:4:11','berserker');deny(p,'knight:4:11','constructor');
  take(p,'knight:4:11','necromancer');deny(p,'necromancer:3:3');
  for(let i=0;i<=10;i++)take(p,'necromancer:3:'+i);
  deny(p,'necromancer:3:11','priest'); deny(p,'necromancer:4:0');
  take(p,'mage:0');deny(p,'necromancer:4:0');assert.ok(G.reclaim(p,'knight:4:11'));
  path(p,'necromancer:2:10');
  assert.equal(st(p).avail,2);
  assert.equal(G.reclaim(p,'knight:4:11'),null);
  assert.equal(st(p).avail,5);
  take(p,'necromancer:4:0');assert.equal(st(p).main,'knight');
  const loaded=JSON.parse(JSON.stringify(p));G.ensure(loaded);assert.deepEqual(st(loaded),st(p));
}
{
  const p=profile();
  path(p,'knight:2:0');take(p,'knight:2:11','cleric');take(p,'cleric:1');
  assert.equal(st(p).classes,1);
  for(let i=2;i<=9;i++)take(p,'cleric:'+i);
  deny(p,'priest:2:0');take(p,'cleric:0');take(p,'priest:2:0');
  assert.equal(st(p).classes,2);
}
{
  const p=profile('rogue','elf',1);
  assert.equal(st(p).avail,0);assert.equal(st(p).heritage,1);
  deny(p,'rogue:1');deny(p,'elf:r4');take(p,'elf:r2');deny(p,'elf:r3');
  deny(p,'fighter:0');p.lvl=5;take(p,'fighter:0');deny(p,'cleric:0');
  p.lvl=11;path(p,'rogue:9');deny(p,'assassin:2:0');
  p.lvl=12;take(p,'assassin:2:0');assert.equal(st(p).main,'assassin');
  p.lvl=15;take(p,'elf:r4');take(p,'elf:r6');deny(p,'elf:r8');
  p.lvl=20;take(p,'elf:r8');deny(p,'elf:r11');
}
{
  const p={lvl:15,race:'human',cls:'fighter',sfree:1,stars:['fighter:0','fighter:1','fighter:4'],slots:['smite',null,null]};
  G.ensure(p);assert.equal(st(p).avail,S.starPointsAt(15));assert.equal(p.preGalaxy.stars.length,3);assert.equal(p.slots[0],'second_wind');
  assert.equal(p.stars.length,1); G.ensure(p);assert.equal(p.stars.length,1);
}
console.log('Galaxy checks passed: 2,554 stars, 32 main paths, 36 Legacies, class & race skills, borrow/rejoin, respec and migration.');
