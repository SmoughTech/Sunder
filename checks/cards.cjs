'use strict';
// Run with node checks/cards.cjs. Uses the actual world closure and its real
// inventory, vendor, death, modifier, XP and dispatch code, with no save file.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {createRequire} = require('node:module');
const local = require('../Local/Races/server.cjs');
const file = require.resolve('../server/server.js');
const S = local.shared(), rules = require('../Local/Ascension/cards.js')(S);
const base = require('../Local/Depth/server.cjs').patch(local.patch(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')));
const code = require('../Local/Ascension/cards.cjs')(base)
  .replace('_debug: { tick,','_debug: { shipWreck, tradeOp, trades, clients, invTake, tick,');
const mod = {exports:{}};
vm.compileFunction(code,['exports','require','module','__filename','__dirname','localShared'],{filename:file})
  (mod.exports,createRequire(file),mod,file,path.dirname(file),S);
const families = ['fighter','ranger','mage','rogue','paladin','cleric'];
assert.equal(Object.keys(S.CARDS).length,78);
let seed=1287;
const rnd = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
const found = new Set();
for (let i=0;i<12000;i++) {
  const family = families[i%6];
  const ids = rules.deal(family,rnd);
  assert.equal(ids.length,5);
  assert.equal(new Set(ids).size,5);
  assert(ids.some(id=>S.CARDS[id].cost>=3));
  assert(ids.some(id=>S.CARDS[id].deck===family));
  for (const id of ids) { assert.equal(S.ITEMS['card_'+id].card,id); found.add(id); }
}
assert.equal(found.size,78);
assert.equal(rules.budget(1),5);
assert.equal(rules.budget(60),17);

const server = mod.exports.start({seed:7244,port:{host:'127.0.0.1',port:0},log:()=>{},onListening:() => {
  try { test(); } finally { server.stop(); }
}});

function test() {
  const d=server._debug, w=server.world, received=[];
  function player(name) {
    const cl={name, joined:true, admin:true, race:'human',app:{race:'human'}, ws:{readyState:1,send:str=>received.push(JSON.parse(str)),close(){}}};
    d.clients.add(cl);
    return d.spawnPlayer(cl);
  }
  const c = player('Tester');
  const count = id => d.invCount(c,id);
  const action = (op,more) => d.lvlOp(c,{op,...more});
  const getProg = () => received.findLast(m=>m.t==='prog');
  function expectLoose(who, expected){
    const stacks=who.inv.filter(q=>q?.id==='card_stack');
    assert.equal(stacks.length,Object.keys(expected).length?1:0,'A single slot, freed when empty');
    assert(!who.inv.some(q=>q&&S.ITEMS[q.id]?.card),'No loose card outside the stack');
    if(!stacks.length)return;
    assert.equal(stacks[0].n,1);
    const rows=stacks[0].inv;
    assert.equal(rows.length,Object.keys(expected).length,'Each card type appears once');
    const actual={};
    for(const {id,n} of rows){
      assert(S.ITEMS[id]?.card,'Only loose cards belong in this slot');
      assert(Number.isSafeInteger(n)&&n>0);
      assert.equal(d.invCount(who,id),n);
      actual[id]=n;
    }
    assert.deepEqual(actual,expected);
  }
  const fillBag=who=>{who.inv=who.inv.map(obj=>obj||{id:'stone',n:1});};
  // Some old saves can have more slots than their current equipment permits.
  const oversized=Array(S.invSizeOf({})).fill(null);
  oversized[1]={id:'card_zeal',n:2};
  oversized.push({id:'card_zeal',n:3});
  w.profiles.OldBag={inv:oversized,equip:{}};
  expectLoose(player('OldBag'),{card_zeal:5});
  const fullOldBag=Array.from({length:S.invSizeOf({})},()=>({id:'stone',n:1}));
  fullOldBag.push({id:'card_bulwark',n:4});
  w.profiles.FullBag={inv:fullOldBag,equip:{quiver:'quiver'}};
  const restored=player('FullBag');
  expectLoose(restored,{});
  assert.equal(restored.prog.cardBank.card_bulwark,4);
  // Quiver places cannot hold a stack. Once a normal slot opens, it can
  // hold every type and more duplicates than the previous limit of 99.
  const quiver={equip:{quiver:'quiver'},inv:Array.from({length:S.invSizeOf({quiver:'quiver'})},()=>null)};
  const firstArrow=quiver.inv.length-S.QUIVER_SLOTS;
  for(let i=0;i<firstArrow;i++) quiver.inv[i]={id:'stone',n:1};
  assert.equal(d.invAdd(quiver,'card_bulwark',2),2);
  quiver.inv[0]=null;
  const allCards={};
  for(const id of found){
    const item='card_'+id;
    assert.equal(d.invAdd(quiver,item,99),0);
    assert.equal(d.invPut(quiver,{id:item,n:18}),0);
    allCards[item]=117;
  }
  expectLoose(quiver,allCards);
  assert(quiver.inv.slice(firstArrow).every(v=>v===null));
  for(const [id,n] of Object.entries(allCards)) d.invTake(quiver,id,n);
  expectLoose(quiver,{});
  assert.equal(quiver.inv[0],null);
  quiver.msg=()=>{};quiver.alive=true;
  for(let i=1;i<firstArrow;i++)quiver.inv[i].n=S.ITEMS.stone.stack;
  for(let i=firstArrow;i<quiver.inv.length;i++)quiver.inv[i]={id:'arrow_crude',n:S.ITEMS.arrow_crude.stack};
  d.invAdd(quiver,'card_zeal',1);
  d.invOp(quiver,{op:'sort'});
  expectLoose(quiver,{card_zeal:1});
  assert(quiver.inv.slice(firstArrow).every(v=>v?.id==='arrow_crude'));

  // Legacy loose copies in a backpack join the existing stack when worn.
  // An actual stack in one of its extra places travels with the pack.
  const pack={equip:{},inv:Array(S.INV_SIZE).fill(null)};
  d.invAdd(pack,'card_marathon',2);
  assert.deepEqual(d.packOn(pack,{id:'satchel',n:1,inv:[{id:'card_marathon',n:3},{id:'card_zeal',n:4}]}),[]);
  expectLoose(pack,{card_marathon:5,card_zeal:4});
  pack.inv[S.INV_SIZE]=pack.inv[0];pack.inv[0]=null;
  const detached=d.packOff(pack);
  assert.deepEqual(detached.loose,[]);
  expectLoose(pack,{});
  expectLoose(detached.item,{card_marathon:5,card_zeal:4});
  const cargo={id:999997,ship:'cargo-test',inv:{card_zeal:2},xi:[structuredClone(detached.item)]};
  w.structs.set(cargo.id,cargo);
  const wreck=d.shipWreck({key:cargo.ship,name:'Tester',sp:'sailboat',x:0,z:0,yaw:0});
  assert(!w.structs.has(cargo.id));
  assert.deepEqual(wreck.inv.find(q=>q.id==='satchel'),detached.item);
  assert.equal(wreck.inv.find(q=>q.id==='card_zeal').n,2);
  w.items.delete(wreck.id);
  d.invAdd(pack,'card_zeal',2);
  d.packOn(pack,detached.item);
  expectLoose(pack,{card_marathon:5,card_zeal:6});
  c.prog.cls = 'fighter';
  d.recalc(c);
  c.inv.fill(null);
  assert.equal(getProg().packs,0);
  d.gainXp(c, S.XPL.need(1) + S.XPL.need(2) + 1,'test');
  assert.equal(c.prog.lvl,3);
  assert.equal(count('card_pack'),2);
  assert.equal(getProg().packs,2);
  action('packOpen');
  const {token,ids} = c.prog.pack;
  action('packOpen');
  assert.equal(count('card_pack'),1);
  assert.deepEqual(getProg().pack.ids,ids);
  action('packClaim',{token});
  assert(getProg().cardError);
  action('packFlip',{token:token+1,i:1});
  action('packFlip',{token,i:-1});
  action('packFlip',{token,i:1});
  action('packFlip',{token,i:1});
  assert.deepEqual(getProg().pack.up,[1]);
  // Restore a serialized progress record between reveals.
  c.prog = w.progress[c.name] = JSON.parse(JSON.stringify(c.prog));
  for(const i of [0,2,4,3]) action('packFlip',{token,i});
  fillBag(c);
  const snapshot = structuredClone(c.inv);
  action('packClaim',{token});
  assert(getProg().cardError);
  assert.deepEqual(c.inv,snapshot);
  assert.equal(c.prog.pack.token,token,'A full inventory keeps the pending reveal');
  c.inv[1]=null;
  action('packClaim',{token});
  action('packClaim',{token});
  assert.equal(getProg().pack,null);
  const dealt=Object.fromEntries(ids.map(id=>['card_'+id,1]));
  expectLoose(c,dealt);
  assert.equal(count('card_pack'),1);
  assert(!c.inv.includes(null),'Exactly one new slot is used');
  d.invOp(c,{op:'sort'});
  expectLoose(c,dealt);
  const chest={id:999998,type:'chest',built:true,r:1,x:c.x,z:c.z,slots:[],inv:{},rot:0};
  w.structs.set(chest.id,chest);
  d.storeOp(c,{id:chest.id,op:'putall',cardsOnly:true});
  assert.deepEqual(chest.inv,dealt,'Put cards transfers by type, without packs or other items');
  expectLoose(c,{});
  assert.equal(count('card_pack'),1);
  d.storeOp(c,{id:chest.id,op:'takeall'});
  expectLoose(c,dealt);
  assert.deepEqual(chest.inv,{});
  w.structs.delete(chest.id);
  action('packOpen');
  const second=c.prog.pack;
  for(let i=0;i<5;i++)action('packFlip',{token:second.token,i});
  fillBag(c);
  action('packClaim',{token:second.token});
  assert.equal(getProg().pack,null,'Existing stack can grow with a full bag');
  for(const key of second.ids){
    const id='card_'+key;
    dealt[id]=(dealt[id]||0)+1;
  }
  expectLoose(c,dealt);
  assert.deepEqual(c.prog.cards,[]);
  action('deckAdd',{id:'__proto__'});
  assert.deepEqual(c.prog.cards,[]);
  // A one-for-one swap can reuse the last loose card's space. Removing
  // without a stack requires one free place and must fail cleanly otherwise.
  c.inv.fill(null);
  d.invAdd(c,'card_champion',1);
  action('deckAdd',{id:'champion'});
  expectLoose(c,{});
  fillBag(c);
  action('deckRemove',{id:'champion'});
  assert(getProg().cardError);
  assert.deepEqual(c.prog.cards,['champion']);
  c.inv[0]=null;
  d.invAdd(c,'card_bulwark',1);
  action('deckSwap',{id:'bulwark',out:'champion'});
  assert.deepEqual(c.prog.cards,['bulwark']);
  expectLoose(c,{card_champion:1});
  action('deckRemove',{id:'bulwark'});
  assert.deepEqual(c.prog.cards,[]);
  expectLoose(c,{card_champion:1,card_bulwark:1});
  c.inv.fill(null);
  d.invAdd(c,'card_bulwark',2);
  d.invAdd(c,'card_champion',1);
  d.invAdd(c,'card_zeal',1);
  c.hp=42;
  const before=c.maxHp;
  action('deckAdd',{id:'bulwark'});
  assert.deepEqual(c.prog.cards,['bulwark']);
  assert.equal(c.maxHp,before + 25);
  assert.equal(c.hp,42);
  action('deckAdd',{id:'bulwark'});
  action('deckAdd',{id:'champion'});
  assert.equal(count('card_bulwark'),1);
  assert.equal(count('card_champion'),1);
  assert.deepEqual(c.prog.cards,['bulwark']);
  fillBag(c);
  action('deckSwap',{id:'champion',out:'bulwark'});
  assert.deepEqual(c.prog.cards,['champion']);
  assert.equal(count('card_bulwark'),2);
  assert.equal(count('card_champion'),0);
  action('deckRemove',{id:'champion'});
  assert.deepEqual(c.prog.cards,[]);
  expectLoose(c,{card_zeal:1,card_bulwark:2,card_champion:1});
  action('deckAdd',{id:'champion'});
  action('deckSwap',{id:'zeal',out:'champion'});
  assert.deepEqual(c.prog.cards,['zeal']);
  assert.equal(count('card_champion'),1);
  assert.equal(count('card_zeal'),0);
  assert.equal(c.hp,42);
  d.gainXp(c,S.XPL.need(3)+1,'test');
  assert.equal(getProg().packReserve,1);
  action('packOpen');
  assert.equal(getProg().packReserve,0);
  assert(getProg().pack);

  const merchant = {name:'Merchant',id:999999,vendor:'town',alive:true,x:c.x,z:c.z};
  w.chars.set(merchant.id,merchant);
  c.shopId=merchant.id;
  const bank=(op,item,all=false) => d.shopOp(c,{id:merchant.id,op,item,all});
  bank('vaultDeposit','card_bulwark',true);
  assert.equal(c.prog.cardBank.card_bulwark,2);
  assert.equal(count('card_bulwark'),0);
  bank('vaultWithdraw','card_bulwark');
  assert.equal(count('card_bulwark'),1);
  assert.equal(c.prog.cardBank.card_bulwark,1);
  const beforeSale=structuredClone(c.inv);
  bank('cardSell','card_bulwark');
  assert.deepEqual(c.inv,beforeSale,'If payment cannot fit, the sold card stays in the stack');
  assert.equal(count('silver_coin'),0);
  c.inv[c.inv.findIndex(q=>q?.id==='stone')]=null;
  bank('cardSell','card_bulwark');
  assert.equal(count('silver_coin'),S.CARDS.bulwark.price);
  expectLoose(c,{card_champion:1});
  bank('vaultDeposit','card_champion',true);
  expectLoose(c,{});
  fillBag(c);
  bank('vaultWithdraw','card_champion');
  assert.equal(c.prog.cardBank.card_champion,1,'No room to withdraw the first loose card');
  c.inv[c.inv.findIndex(q=>q?.id==='stone')]=null;
  bank('vaultWithdraw','card_champion');
  expectLoose(c,{card_champion:1});
  bank('vaultDeposit','card_zeal');
  assert.deepEqual(c.prog.cards,['zeal']);
  assert(!c.prog.cardBank.card_zeal);
  merchant.x += 20;
  bank('vaultWithdraw','card_bulwark');
  assert.equal(c.prog.cardBank.card_bulwark,1);
  w.chars.delete(merchant.id);

  const other = player('Partner');
  other.x=c.x; other.z=c.z;
  const beginTrade=()=>{
    const t = {a:c.name,b:other.name,off:{Tester:[],Partner:[]},ok:{}};
    for (const name of [c.name,other.name]) d.trades.set(name,t);
    return t;
  };
  const accept=()=>{
    d.tradeOp(c,{op:'accept'});d.tradeOp(other,{op:'accept'});
  };
  d.invAdd(c,'card_champion',2);
  d.invAdd(c,'card_marathon',2);
  other.inv.fill(null);fillBag(other);
  const t = beginTrade();
  const index = c.inv.findIndex(x=>x?.id==='card_stack');
  const hidden=index===0?1:0,original=c.inv[hidden];
  c.inv[hidden]=structuredClone(detached.item);
  d.tradeOp(c,{op:'offer',idx:hidden});
  assert.deepEqual(t.off[c.name],[],'A loaded backpack must not silently trade the entire collection');
  c.inv[hidden]=original;
  d.tradeOp(c,{op:'offer',idx:index});
  for(const item of ['card_stack','card_pack','card_zeal','card___proto__'])
    d.tradeOp(c,{op:'offer',item,all:true});
  assert.deepEqual(t.off[c.name],[],'Neither the entire stack nor active cards may be offered');
  d.tradeOp(c,{op:'offer',item:'card_champion'});
  const offer=received.findLast(m=>m.t==='trade'&&m.with===other.name);
  assert.deepEqual(offer.mine,[{id:'card_champion',n:1}]);
  action('deckSwap',{id:'champion',out:'zeal'});
  assert.deepEqual(c.prog.cards,['zeal']);
  const beforeTrade=structuredClone([c.inv,other.inv]);
  accept();
  assert.deepEqual([c.inv,other.inv],beforeTrade,'Failed trade leaves both bags untouched');
  assert(!t.ok[c.name]&&!t.ok[other.name]);
  other.inv[0]=null;
  d.invAdd(other,'card_zeal',1);
  accept();
  assert(!d.trades.has(c.name));
  expectLoose(c,{card_champion:2,card_marathon:2});
  expectLoose(other,{card_champion:1,card_zeal:1});
  beginTrade();
  d.tradeOp(c,{op:'offer',item:'card_champion',all:true});
  d.tradeOp(c,{op:'accept'});
  d.invAdd(c,'card_champion',1);
  d.tradeOp(other,{op:'accept'});
  assert(!d.trades.has(c.name),'A changed offer cancels rather than gifting unapproved items');
  expectLoose(c,{card_champion:3,card_marathon:2});
  expectLoose(other,{card_champion:1,card_zeal:1});
  beginTrade();
  d.tradeOp(c,{op:'offer',item:'card_champion',all:true});
  d.tradeOp(other,{op:'offer',item:'card_zeal'});
  accept();
  expectLoose(c,{card_marathon:2,card_zeal:1});
  expectLoose(other,{card_champion:4});
  d.invOp(c,{op:'drop',idx:index,all:true});
  expectLoose(c,{card_marathon:2,card_zeal:1});
  action('cardDrop',{id:'zeal'});
  expectLoose(c,{card_marathon:2});
  const dropped=[...w.items.values()].find(it=>it.type==='bag'&&it.inv?.some(row=>row.id==='card_zeal'));
  assert(dropped);
  assert.deepEqual(dropped.inv,[{id:'card_zeal',n:1}]);
  d.takeItem(other,dropped,'all');
  expectLoose(other,{card_champion:4,card_zeal:1});
  d.die(c,null,0,0,0);
  const grave = w.items.get(w.graves[c.name]);
  expectLoose(grave,{card_marathon:2});
  assert.deepEqual(w.progress[c.name].cards,['zeal']);
  const reborn = d.spawnPlayer(c.client);
  assert.deepEqual(reborn.prog.cards,['zeal']);
  assert.equal(reborn.prog.cardBank.card_bulwark,1);
  expectLoose(reborn,{});
  d.invAdd(reborn,'card_marathon',2);
  d.invAdd(reborn,'card_shieldwall',1);
  fillBag(reborn);
  d.takeItem(reborn,grave,grave.inv.findIndex(it=>it.id==='card_stack'));
  expectLoose(reborn,{card_marathon:4,card_shieldwall:1});
  assert(!grave.inv.some(it=>it.id==='card_stack'));
  console.log('Cards passed: 12,000 packs, 78 types sharing one slot, full bags, quiver, deck, bank, sales, trade rollback, drops, death and recovery.');
}
