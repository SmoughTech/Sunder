'use strict';
// Production server integration. Ephemeral loopback world. No player files.
const assert=require('node:assert/strict');
const runtime=require('../Local/Races/server.cjs');
const S=runtime.shared(), G=S.GALAXY, host=runtime.load();
const game=host.start({seed:53793,port:{host:'127.0.0.1',port:0},log:()=>{},onListening(){
  try{exercise();}finally{game.stop();}
}});
function exercise(){
  const d=game._debug,w=game.world,packets=[];
  w.progress ||= {};
  const player=(name,race,cls)=>{
    const cl={name,app:{race},joined:true,admin:true,race,ws:{readyState:1,send:s=>packets.push(JSON.parse(s)),close(){}}};
    w.progress[name]={race,cls,attrs:{},lvl:60,xp:0,cards:[],pts:0};
    const c=d.spawnPlayer(cl);
    c.state='active';c.frozenT=0;
    return c;
  };
  const frame=()=>packets.findLast(e=>e.t==='prog');
  const exec=(c,id,target)=>d.lvlOp(c,{op:'star',id,target});
  function take(c,id,target){
    exec(c,id,target);
    assert.ok(frame().stars.includes(id),'Host rejected '+id);
    assert.equal(S.starState(frame()).avail,frame().spts);
  }
  function buy(c,id){
    if(S.starState(c.prog).own.has(id))return;
    const par=G.stars[id].requires[0];if(par)buy(c,par);
    take(c,id);
  }
  const c=player('Finn','human','fighter');
  assert.equal(c.prog.slots[0],'second_wind');
  const hp0=c.maxHp;
  buy(c,'knight:5:10');
  assert.equal(frame().spts,37);
  assert.ok(c.maxHp>hp0);
  take(c,'knight:2:13');
  take(c,'knight:2:14');
  d.lvlOp(c,{op:'slot',i:1,skill:'stellar_knight'});
  assert.equal(S.abilSlots(frame())[3],'stellar_knight');
  d.useAbility(c,3);
  assert.ok(Math.abs(c.acd.stellar_knight-w.clock-42*.9)<1e-5,'Technique cooldown upgrade');
  take(c,'knight:4:11','necromancer');
  assert.equal(frame().orbs['knight:4:11'],'necromancer');
  for(let i=0;i<=10;i++)take(c,'necromancer:3:'+i);
  exec(c,'necromancer:3:11','priest');
  exec(c,'necromancer:4:0');
  assert.ok(!c.prog.stars.includes('necromancer:3:11')&&!c.prog.stars.includes('necromancer:4:0'));
  buy(c,'human:r8');exec(c,'borrowPassive','elf');
  assert.equal(frame().passive,'elf');
  assert.ok(c.mods.draw>0);
  c.inv.fill(null);
  exec(c,'respec');
  assert.equal(S.starState(c.prog).main,'knight');
  d.invAdd(c,'gold_coin',G.respecCost(c.prog));
  exec(c,'respec');
  assert.equal(d.invCount(c,'gold_coin'),0);
  assert.equal(frame().spts,90);assert.deepEqual(frame().stars,['fighter:0']);assert.equal(frame().passive,null);
  const v=player('Daria','elf','mage');
  buy(v,'elf:r8');
  d.useAbility(v,1);
  assert.ok(v.fx.some(a=>a.id==='heritageSignature'));
  const X=S.RACES.elf.abil[0];
  assert.ok(Math.abs(v.acd[X]-w.clock-S.ABIL[X].cd*.75)<1e-5,'Racial cooldown upgrade');
  buy(v,'elementalist:5:10');
  assert.equal(S.magic.memory(frame()).max,25);
  assert.ok(S.magic.known(frame(),S.magic.groups.find(g=>g.race==='elf').spells[0]));
  const m=player('Kieran','dwarf','cleric');
  assert.equal(m.prog.slots[0],'sanctuary');
  assert.ok(S.magic.known(m.prog,'sanctuary'));
  buy(m,'cleric:10');
  assert.ok(S.magic.known(frame(),'mend'));
  console.log('Live Galaxy host checks passed. Stats, spend validation, techniques, orb lock, racial and Faith abilities, paid respec and memory verified.');
}
