'use strict';
// A loopback ranch on the real server. Advance only the pen and mill clocks
// during long waits, so pregnancy, growth and save recovery run in seconds.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-cattle-')), errors = [];
const name = 'Rancher', { x, z } = S.hexCenter(-3, -2);
let listener, game, debug, socket, c;

function send(m) { socket.emit('message', JSON.stringify(m)); assert.deepEqual(errors, []); }
function start(create) {
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  debug = game._debug;
  socket = Object.assign(new EventEmitter(), { readyState: 1, send() {} });
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  send({ t:'hello', acct:'CattleFixtureRancher', protocol:S.PROTOCOL });
  if (create) send({ t:'create', name, race:'human', cls:'fighter' });
  send({ t:'play', name });
  c = [...game.world.chars.values()].find(a => a.name === name && a.client);
  assert(c?.alive);
}
function stop() {
  socket.readyState = 3; socket.emit('close');
  game.stop(); game = null;
}
function near(a) {
  c.x = a.x; c.z = a.z + (a.rad || a.r || 0) + .4;
  c.y = c.gy = S.terrainH(c.x, c.z);
}
function days(n) {
  const dt = n * game.world.dayLen;
  game.world.clock += dt;
  debug.stepPens(dt);
}
function turn(seconds) {
  for (let i=0; i < seconds * 2; i++) { game.world.clock += .5; debug.stepPower(.5); }
}
const add = (type, dx, dz, inv) => debug.addStruct({ type, owner:name, built:true, x:x+dx, z:z+dz, inv });
const myCattle = () => [...game.world.chars.values()].filter(a => a.sp === 'cattle' && a.owner === name);
const state = s => debug.structOut(s).power;

function wildPair() {
  assert(S.SPECIES.cattle.wild > 0);
  for (let X = -300; X < 300; X += 10) for (let Z = -300; Z < 300; Z += 10) {
    const herd = debug.spawnCattleHerd(X,Z,2);
    if (!herd.length) continue;
    assert.deepEqual(debug.spawnCattleHerd(X,Z,1), [], 'a single wildlife slot cannot split a pair');
    assert.equal(herd.length, 2);
    assert(herd.every(a => a.wild && a.sp === 'cattle' && !a.owner && a.ag === 1));
    for (const a of herd) {
      assert(['meadow','plains'].includes(S.BIOMES[S.biomeAt(a.x,a.z)].id));
      assert(S.terrainH(a.x,a.z) > S.WL);
    }
    assert.deepEqual(herd.map(a => a.name).sort(), ['Bull','Cow']);
    return herd;
  }
  assert.fail('No wild pair on the seeded map');
}
function tame(a, food, dx) {
  // Isolate the target, then send the actual crouch + use input for each bite.
  a.x = x + dx; a.z = z + 5;
  // The crouched approach must leave room to feed before the animal bolts.
  near(a);
  c.z = a.z + 1.85;
  c.crouch = false;
  debug.cgBuild();
  assert.equal(a.ai.threat()?.id, c.id, 'an upright player spooks wild cattle');
  c.crouch = true;
  assert.notEqual(a.ai.threat()?.id, c.id, 'a cautious player can get in feeding range');
  c.inv.fill(null);
  debug.invAdd(c, food, 3);
  const feed = () => send({ t:'in', crouch:1, use:1, mx:0, mz:0 });
  feed(); feed();
  assert(!a.owner && debug.invCount(c,food) === 1);
  feed();
  assert.equal(debug.invCount(c,food), 0);
  assert(a.owner === name && a.ai.follow);
}
function checkGear(a) {
  assert.equal(a.pet.bags, 'saddlebags');
  assert.equal(a.pet.armor, 'barding_leather');
  assert.deepEqual(a.pet.inv, {stone:a.sex === 'm' ? 2 : 3});
}
function equip(a) {
  near(a);
  for (const item of ['saddlebags','barding_leather']) {
    debug.invAdd(c,item,1);
    send({t:'pet', id:a.id, op:'gear', item});
  }
  debug.invAdd(c,'stone',a.sex === 'm' ? 2 : 3);
  send({t:'pet', id:a.id, op:'put', item:'stone', n:-1});
  assert.equal(debug.invCount(c,'stone'),0);
  checkGear(a);
}

function exercise() {
  const herd = wildPair(), bull = herd.find(a => a.sex === 'm'), cow = herd.find(a => a.sex === 'f');
  tame(cow, 'wheat', -4); tame(bull, 'carrot', 4);
  equip(cow); equip(bull);
  const breed = S.BREED.cattle;
  assert.equal(breed.pen, 'cattle_pen');
  assert.equal(S.petBagSlots('cattle'), 16);
  assert.equal(S.fireMake('campfire','beef').out,'beef_steak');
  assert.equal(S.fireMake('fireplace','beef').out,'beef_steak');
  assert.equal(S.fireMake('smoke_rack','beef').out,'jerky');
  assert(S.RECIPES.some(r => r.needs?.cattle_hide), 'cattle hide can be used in armor');
  const pen = add('cattle_pen',0,0), stock = () => game.world.structs.get(pen.id).pen;
  function gate(op, args) { near(pen); send({t:'pen', id:pen.id, op, ...args}); }
  function feed(n) {
    debug.invAdd(c, 'wheat', n);
    gate('put', {item:'wheat', n});
  }
  gate('in', {aid:cow.id});
  assert.equal(myCattle().length,1);
  feed(20);
  days(breed.mate * 2);
  assert(!stock().an[0].p, 'a solitary cow cannot breed');
  gate('get',{item:'wheat', n:120});
  gate('in', {aid:bull.id});
  assert.equal(myCattle().length,0);
  days(breed.mate * 2);
  assert(stock().hungry && !stock().an[0].p, 'empty feed box blocks breeding');
  feed(100);
  days(breed.mate * 1.4);
  assert(stock().an[0].p > 0 && !stock().an[1].p, 'only the cow carries a calf');
  days(breed.gest * 1.2);
  assert.equal(stock().an.length,3);
  const young = stock().an[2];
  assert.equal(young.ag,0);
  gate('name',{i:2, name:'Sprout'});
  gate('out',{i:2});
  const calf = myCattle()[0];
  assert(calf && calf.petName === 'Sprout' && calf.sex === young.s && calf.ag === 0);
  console.log('Wild breeding pair, wheat and carrot taming, feeding, pregnancy and birth passed.');

  const drive = add('horse_mill',0,10), saw = add('lumber_mill',5.2,10);
  add('log_pallet',9,10,{log_birch:2});
  const boards = add('plank_pallet',12,10,{});
  function hitch(a) {
    a.x = drive.x; a.z = drive.z + 3; near(drive);
    send({t:'power', id:drive.id, op:'hitch', sp:'cattle'});
  }
  debug.spawnAnimal('horse',drive.x,drive.z+3,name,{sex:'m',ag:1});
  hitch(calf);
  assert(!state(drive).horse && game.world.chars.has(calf.id), 'a calf cannot work or select a horse instead');
  // Start another pregnancy and let the cow spend part of it outside.
  days(breed.mate * 1.4);
  days(breed.gest * .6);
  const remaining = stock().an[0].p;
  assert(remaining > 0);
  gate('in',{aid:calf.id});
  gate('out',{i:1});
  const ox = myCattle()[0];
  assert.equal(ox.sex,'m');
  checkGear(ox);
  hitch(ox);
  assert.equal(state(drive).sp,'cattle');
  assert.equal(state(drive).sex,'m');
  assert(!game.world.chars.has(ox.id));
  const initialStamina = state(drive).stamina;
  turn(.5);
  assert.equal(state(drive).stamina,initialStamina,'standing idle cannot drain stamina');
  debug.invAdd(c,'wheat',1); debug.invAdd(c,'bucket_water',1);
  for (const op of ['feed','water']) send({t:'power',id:drive.id,op});
  near(saw);
  send({t:'power',id:saw.id,op:'set',enabled:true,reserve:1,target:0});
  turn(4);
  assert.equal(state(saw).rate,1.2);
  assert.equal(state(drive).stamina,initialStamina - 2);
  assert.equal(state(saw).prog,.6);
  assert.equal(state(saw).cuts,0);
  gate('out',{i:0});
  assert.equal(myCattle()[0].pregnancy,remaining);
  days(breed.grow * .4);
  const age = stock().an[0].ag;
  assert(age > 0 && age < 1);

  stop(); start(false);
  const mill = game.world.structs.get(drive.id);
  assert.equal(state(mill).sp,'cattle');
  assert.equal(state(mill).sex,'m');
  assert.equal(myCattle().length,1);
  const mother = myCattle()[0];
  assert.equal(mother.pregnancy,remaining);
  checkGear(mother);
  assert.equal(stock().an[0].ag,age);
  turn(4);
  assert.deepEqual(game.world.structs.get(boards.id).inv,{plank_birch:4});
  assert.equal(state(game.world.structs.get(saw.id)).cuts,1,'resumed cut completes once');
  gate('in',{aid:mother.id});
  assert.equal(stock().an[1].p,remaining);
  days(breed.grow * .7);
  assert.equal(stock().an[0].ag,1);
  assert.equal(stock().an[2].ag,0,'the resumed pregnancy produces a second calf');
  gate('out',{i:1});
  const female = myCattle()[0];
  assert.equal(female.sex,'f');
  checkGear(female);
  near(mill);
  const release = () => send({t:'power', id:mill.id, op:'release'});
  release(); release();
  const male = myCattle().find(a => a.sex === 'm');
  assert(male && myCattle().length === 2, 'exactly one bull released');
  checkGear(male);
  male.x = pen.x; male.z = pen.z + 5;
  gate('in',{aid:male.id});
  assert.equal(myCattle().length,1);
  hitch(female);
  assert.equal(state(mill).sp,'cattle');
  assert.equal(state(mill).sex,'f');
  gate('out',{i:0});
  assert(myCattle().some(a => a.petName === 'Sprout' && a.sex === young.s && a.ag === 1));
  near(mill); send({t:'unbuild',id:mill.id});
  assert.equal(myCattle().length,2,'teardown frees the cow');
  const released = myCattle().find(a => a.sex === 'f' && a.petName !== 'Sprout');
  checkGear(released);
  console.log('Calf exclusion, draft work, saved pregnancy, growth, adult gear and teardown passed.');

  // Fill the last space after conception. The calf should wait for room.
  released.x = pen.x; released.z = pen.z + 5;
  gate('in',{aid:released.id});
  feed(100);
  days(breed.mate * 1.4);
  const expecting = stock().an.at(-1);
  assert(expecting.p > 0);
  const capacity = S.PENS.cattle_pen.cap;
  for (let i=stock().an.length; i < capacity; i++) {
    const other = debug.spawnAnimal('cattle',pen.x,pen.z+5,name,{sex:'m',ag:1});
    gate('in',{aid:other.id});
  }
  days(breed.gest * 1.2);
  assert.equal(stock().an.length,capacity);
  assert(!stock().hungry && expecting.p > 0);
  gate('out',{i:capacity-1});
  days(.01);
  assert.equal(stock().an.length,capacity);
  assert(!expecting.p && stock().an.at(-1).ag === 0);
  console.log('A full pen delays birth until a spot opens.');
}
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { constructor() { super(); listener = this; } close() {} };
  start(true); exercise();
  assert.deepEqual(errors, []);
} finally {
  if (game) stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive:true, force:true });
}
