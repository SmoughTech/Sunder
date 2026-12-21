'use strict';
// Exercise the live, patched server at 30 Hz without binding a port or using a player save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws, random = Math.random;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-staff-'));
const errors = [];
let game;
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { close() {} };
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  const W = game.world, d = game._debug, dt = 1 / 30;
  const isle = S.genIsleLife(W.seed).find(o => o.kind === 'pirates');
  const x = isle.x + 3, z = isle.z - 7;
  Math.random = () => 0.5;
  function ground(c) {
    c.y = c.gy = S.terrainH(c.x, c.z);
    c.onGround = true;
    return c;
  }
  const arcs=()=>W.events.filter(e=>e.k==='arc' && !e.off);
  function caster() {
    W.chars.clear(); W.events.length=0;
    const cl={joined:true,acct:'TestDelver',name:'Delver',race:'human',ws:{readyState:0}};
    const c=ground(Object.assign(d.spawnPlayer(cl),{x,z,yaw:0,faceYaw:0,armed:true}));
    c.equip.main='staff'; c.equip.off=null; d.recalc(c);
    cl.charId=c.id;
    assert(c.w.twoH && !c.w.ranged && c.w.kind==='blunt');
    return c;
  }
  function dummy(rx,rz) {
    const t=ground(d.spawnNpc('bandit',x+rx,z+rz));
    t.hp=t.maxHp=500;
    return t;
  }
  function input(c,m) { d.onMessage(c.client,{t:'in',yaw:0,ax:x,az:z+6,ay:c.y+1,...m}); }
  function step(c,n=1) {
    for(let i=0;i<n;i++){
      W.clock+=dt; d.cgBuild();
      d.stepRanged(c,dt); d.updateCombat(c,dt);
      d.spellcraft.step(); d.spellcraft.wards();
    }
  }
  function swing(c,dir,hold=0) {
    input(c,{atk:dir});
    assert.equal(c.c.st,'windup'); assert.equal(c.c.dir,dir);
    step(c,hold);
    assert(!arcs().length,'no wave during windup');
    input(c,{rel:true});
    for(let i=0;i<30&&!c.c.resolved;i++) step(c);
    assert(c.c.resolved);
  }
  let tap;
  for(const dir of ['left','right','up','down']) {
    const c=caster(), close=dummy(0,1.45), far=dummy(0,5), side=dummy(1.45,5);
    const back=dummy(0,-3), outside=dummy(0,9);
    swing(c,dir);
    assert(close.hp<close.maxHp,'the shaft strikes a close enemy');
    assert.equal(far.hp,far.maxHp,'the wave needs time to travel');
    assert.equal(arcs().length,1); assert.equal(arcs()[0].dir,dir);
    assert.equal(arcs()[0].r,8);
    step(c,22);
    const hits=W.events.filter(e=>e.k==='hit'&&e.t===far.id);
    assert.equal(hits.length,1,'one hit per wave');
    assert.equal(side.hp<side.maxHp,dir==='left'||dir==='right','horizontal sweeps have wider coverage');
    assert.equal(back.hp,back.maxHp); assert.equal(outside.hp,outside.maxHp);
    if (dir==='left') tap=far.maxHp-far.hp;
    if (dir==='down') assert(far.maxHp-far.hp>tap,'vertical power');
  }
  {
    const c=caster(), far=dummy(0,5);
    swing(c,'left',38); step(c,22);
    assert(arcs()[0].power>.9 && far.maxHp-far.hp>tap,'charging improves the wave');
  }
  {
    const c=caster(), far=dummy(0,5);
    const wall=d.addStruct({type:'log_wall',built:true,owner:'Delver',rot:0,x,y:S.terrainH(x,z+3),z:z+3});
    swing(c,'right'); step(c,22);
    assert.equal(far.hp,far.maxHp);
    assert(W.events.some(e=>e.k==='arc'&&e.off));
    W.structs.delete(wall.id);
  }
  {
    const c=caster(), guard=dummy(0,1.5), far=dummy(0,5);
    guard.yaw=Math.PI; guard.equip.main='sword'; Object.assign(guard.c,{st:'block',bt:.1,bdir:'right'});
    swing(c,'left'); step(c,22);
    assert.equal(far.hp,far.maxHp);
    assert(!arcs().length,'a successful parry stops the wave');
  }
  {
    const c=caster(), far=dummy(0,5);
    swing(c,'left'); far.x+=4; step(c,22);
    assert.equal(far.hp,far.maxHp,'a sidestep can clear the slash');
  }
  {
    const c=caster();
    input(c,{blk:true}); step(c);
    assert(c.bubbleOn && c.c.st==='idle');
    input(c,{blk:true,atk:'down'}); step(c);
    assert(c.bubbleOn && c.c.st==='idle');
    input(c,{blk:false}); step(c);
    assert(!c.bubbleOn);
    input(c,{atk:'up'}); input(c,{blk:true}); step(c,3);
    assert(!c.bubbleOn && c.c.st==='windup');
    input(c,{feint:true}); step(c,24);
    assert(!arcs().length,'feint cancels wave');
  }
  {
    const c=caster(), close=dummy(0,1.45), far=dummy(0,5);
    c.silenceUntil=W.clock+4;
    swing(c,'up'); step(c,22);
    assert(close.hp<close.maxHp && far.hp===far.maxHp && !arcs().length,'silence leaves physical contact only');
  }
  assert.deepEqual(errors,[]);
  console.log('Staff passed all four swings, travel, width, charge, collision, parry, sidestep, ward, feint and silence checks.');
} finally {
  Math.random = random;
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
