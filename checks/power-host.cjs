'use strict';
// Real host, two loopback players and a disposable world. Exercise normal
// ticks as well as advancing just the machines for longer production runs.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-power-')), errors = [];
let listener, game, debug;
function start() {
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  debug = game._debug;
}
function join(name, create = true) {
  const seen = new Map();
  const socket = Object.assign(new EventEmitter(), { readyState: 1, send(data) {
    const packet = JSON.parse(data);
    if (packet.t === 's') for (const e of packet.ev || []) if (e.k === 'power') seen.set(e.id, e.power);
  } });
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  function send(m) { socket.emit('message', JSON.stringify(m)); assert.deepEqual(errors, []); }
  send({ t: 'hello', acct: 'MillFixture' + name, protocol: S.PROTOCOL });
  if (create) send({ t: 'create', name, race: 'human', cls: 'fighter' });
  send({ t: 'play', name });
  const c = [...game.world.chars.values()].find(o => o.name === name && o.client);
  assert(c?.alive);
  return { c, send, seen,
    near(st) { c.x = st.x; c.z = st.z + st.r + .5; c.y = c.gy = S.terrainH(c.x, c.z); },
    power(st, op, args) { send({ t: 'power', id: st.id, op, ...args }); },
    leave() { socket.readyState = 3; socket.emit('close'); } };
}
const { x, z } = S.hexCenter(-3, -2);
const add = (type, dx, inv, opts) => debug.addStruct({ owner: 'Sawyer', type, built: true, x: x + dx, z, inv, ...opts });
const state = st => debug.structOut(st).power;
function run(seconds) {
  for (let i = 0; i < seconds * 2; i++) { game.world.clock += .5; debug.stepPower(.5); }
}
function manualTable(owner, table, wind, mill) {
  const sticks = () => owner.send({ t:'craft', id:'planks_to_sticks' });
  const count = id => debug.invCount(owner.c, id);
  owner.c.inv.fill(null);
  debug.invAdd(owner.c, 'plank_oak', 1);
  owner.near(mill);
  sticks();
  assert.equal(count('branch'), 0, 'the powered mill is not a stick workbench');
  assert.equal(count('plank_oak'), 1, 'wrong station keeps the plank');

  // Put a complete supply chain next to the table and try to start it
  // through the old power packet, then use the normal crafting request.
  wind.built = table.built = true;
  const logs = add('log_pallet', 0, {log_oak:2}, {x:wind.x,z:wind.z+5});
  const boards = add('plank_pallet', 0, {plank_birch:2}, {x:wind.x+4,z:wind.z+5});
  assert.equal(S.STATIONS.mill.build, table.type);
  assert(!S.POWER.sawmill);
  assert.equal(debug.structOut(table).poolHex, S.poolTile(boards));
  owner.near(table);
  owner.power(table,'set',{enabled:true,reserve:0,target:0});
  run(60);
  assert.equal(state(table), undefined, 'table has no power panel');
  assert.equal(state(wind).mills, 0);
  assert.deepEqual(state(wind).links, []);
  assert.deepEqual(logs.inv, {log_oak:2});
  assert.deepEqual(boards.inv, {plank_birch:2});
  sticks();
  assert.equal(count('branch'), 4);
  assert.equal(count('plank_oak'), 0, 'carried plank spent first');
  sticks();
  assert.equal(count('branch'), 8, 'another four sticks from a linked plank');
  assert.deepEqual(boards.inv, {plank_birch:1});
  assert.deepEqual(logs.inv, {log_oak:2});
  console.log('Manual sawmill uses carried and stored planks, without entering the drive network.');
}
function placement(owner) {
  // Give our fixture a claim on the chosen land before exercising the actual
  // placement handler. Keep the real terrain and obstacle checks.
  function place(type, x, z) {
    const tower = game.world.structs.get(debug.HEXES.get(S.hexKeyAt(x,z))?.towerId);
    if (tower) { tower.built = true; tower.owner = owner.c.name; }
    owner.near({x,z,r:0});
    const n = game.world.structs.size;
    owner.send({t:'place', type, x, z, rot:0});
    if (n === game.world.structs.size) return null;
    return [...game.world.structs.values()].find(st => st.type===type && st.x===x && st.z===z);
  }
  assert.equal(place('waterwheel', -400, 65), null, 'dry ground has no current');
  const wind = place('windmill', -400, 65);
  assert(wind && !wind.built);
  const table = place('sawmill', -396, 65);
  assert(table && !table.built);
  const wheel = place('waterwheel', -372, 175.7), mill = place('lumber_mill', -372, 171.2);
  assert(wheel && mill && !wheel.built && !mill.built, 'seeded riverbank');
  assert(mill.r > S.BUILDS.sawmill.r, 'the lumber mill needs a larger site');
  const logs = add('log_pallet', 0, {log_birch:1}, {x:-369,z:177});
  const output = add('plank_pallet', 0, {}, {x:-375,z:177});
  mill.built = true;
  owner.near(mill);
  owner.power(mill, 'set', {enabled:true, target:0, reserve:0});
  run(2);
  assert.equal(state(mill).rate, 0, 'pending buildings provide no power');
  wheel.built = true;
  run(1);
  assert.equal(state(mill).rate, 1);
  assert.equal(state(mill).wood, 'birch');
  assert.equal(state(mill).cuts, 0, 'a partial cut has no completion event');
  run(10);
  assert.deepEqual(logs.inv, {});
  assert.deepEqual(output.inv, {plank_birch:4});
  assert.equal(state(mill).cuts, 1, 'last log finishes even when the input empties');
  assert.equal(state(mill).lastWood, 'birch');
  assert.equal(state(mill).wood, undefined);
  assert.equal(state(mill).rate, 0);
  manualTable(owner, table, wind, mill);
  owner.near(output);
  owner.c.inv.fill(null);
  for (const id of ['plank','plank_oak','plank_birch','plank_pine','stone']) debug.invAdd(owner.c,id,3);
  const deposit = () => owner.send({t:'store',id:output.id,op:'putall'});
  deposit();
  assert.deepEqual(output.inv, {plank:3,plank_oak:3,plank_birch:7,plank_pine:3}, 'E preserves plank species');
  assert.equal(debug.invCount(owner.c,'stone'),3);
  assert.equal(debug.invCount(owner.c,'plank'),0);
  output.inv.plank_oak += 79;
  debug.invAdd(owner.c,'plank_pine',3);
  deposit();
  assert.equal(output.inv.plank_pine,4);
  assert.equal(debug.invCount(owner.c,'plank_pine'),2,'overflow stays in inventory');
  console.log('Dry site rejection, power placement and river-driven production passed.');
}
function exercise() {
  const owner = join('Sawyer'), visitor = join('Scout');
  placement(owner);
  const saw = add('lumber_mill', 0), logs = add('log_pallet', 9, { log_pine: 3 });
  const boards = add('plank_pallet', 12, {});
  const hidden = [
    add('log_pallet', 3, { log_birch: 5 }, { noPool: true, z:z+9 }),
    add('log_pallet', 6, { log_birch: 5 }, { owner: 'Scout', z:z+9 }),
    add('log_pallet', 45, { log_birch: 5 }),
    add('plank_pallet', 14, {}, { noPool: true }),
    add('stockpile', 16, {}, { owner: 'Scout' })
  ];
  const untouched = hidden.map(s => ({ ...s.inv }));
  assert.notEqual(S.poolTile(saw), S.poolTile(hidden[2]));
  const set = (enabled, reserve=0, target=0) => owner.power(saw, 'set', { enabled, reserve, target });
  visitor.near(saw); visitor.power(saw, 'set', {enabled:true,reserve:0,target:0});
  owner.near(logs); set(true); run(2);
  assert(!state(saw).enabled, 'foreign and distant requests cannot enable a saw');
  owner.near(saw);
  set(true, -1); set(true, 1.5); set(true, 0, 10000); set('true');
  assert(!state(saw).enabled, 'invalid orders leave the previous settings intact');
  set(true, 1, 3);
  const wind = add('windmill', -12);
  add('windmill', 0, null, { owner:'Scout', z:z+4 });
  run(20);
  assert.equal(state(saw).rate, 0, 'foreign and distant power are not connected');
  assert.deepEqual(logs.inv, { log_pine:3 });
  const chain = [saw, add('drive_shaft', -3), add('gearbox', -6), add('belt_drive', -9), wind];
  visitor.near({x:x+110,z,r:0});
  for (let i=0; i<30; i++) debug.tick();
  assert(owner.seen.get(saw.id)?.rate > 0, 'operator receives live power state');
  assert.equal(owner.seen.get(saw.id).cuts, 0, 'cut counter reaches nearby clients');
  assert(!visitor.seen.has(saw.id), 'distant machines do not stream');
  visitor.near(saw);
  for (let i=0; i<16; i++) debug.tick();
  assert(visitor.seen.get(saw.id)?.links.length, 'moving into range refreshes the drive');
  for (const machine of chain) {
    assert(state(machine).links.length, machine.type + ' transmits power');
    for (const id of state(machine).links) assert(state(game.world.structs.get(id)).links.includes(machine.id));
  }
  assert(state(saw).prog > 0 && state(saw).rate > 0, 'normal ticks turn the blade');
  const partial = state(saw).prog;
  owner.near(logs);
  const connect = enabled => owner.send({t:'store', id:logs.id, op:'pool', enabled});
  connect(false); run(20);
  assert.equal(state(saw).prog, partial, 'unplugging the input pallet pauses the cut');
  assert.deepEqual(logs.inv, {log_pine:3});
  assert.deepEqual(boards.inv, {});
  connect(true);
  run(40);
  assert.deepEqual(boards.inv, {plank_pine:4}, 'target can round up to one whole cut');
  assert.equal(state(saw).cuts, 1);
  assert.deepEqual(logs.inv, {log_pine:2});
  owner.near(saw); set(true, 1);
  run(40);
  assert.deepEqual(boards.inv, {plank_pine:8});
  assert.equal(state(saw).cuts, 2);
  assert.deepEqual(logs.inv, {log_pine:1}, 'respect log reserve');
  set(false); run(20);
  assert.deepEqual(logs.inv, {log_pine:1}, 'paused mill');
  boards.inv = {plank_oak:94}; set(true); run(40);
  assert.deepEqual(logs.inv, {log_pine:1}, 'partial output space never spends a log');
  assert.equal(state(saw).cuts, 2, 'full output does not trigger a plank animation');
  assert.deepEqual(hidden.map(s=>s.inv), untouched);
  const overflow = add('stockpile', 19, {stone:398});
  run(40);
  assert.deepEqual(boards.inv, {plank_oak:94, plank_pine:2});
  assert.deepEqual(overflow.inv, {stone:398, plank_pine:2}, 'cut spreads across allowed stores');
  assert.equal(state(saw).cuts, 3, 'split output still counts as one cut');
  assert.deepEqual(logs.inv, {});
  assert.deepEqual(hidden.map(s=>s.inv), untouched);
  console.log('Power links, access, target, reserve, tile limits, output capacity and wood species passed.');

  boards.inv = {}; logs.inv = {log_birch:1};
  const second = add('lumber_mill', 0, null, {z:z-5});
  owner.near(second); owner.power(second, 'set', {enabled:true, reserve:0, target:0});
  run(1);
  const one = state(saw).supply;
  assert(one > 0 && state(saw).mills === 2);
  assert.equal(one, Math.round(S.wind(game.world.clock, game.world.wx).k * 100) / 100, 'same wind as sailing');
  assert.equal(state(saw).rate, state(second).rate, 'two saws share the drive');
  const boost = add('windmill', -4.25, null, {z:z-5});
  run(1);
  assert(state(saw).supply > one, 'connected windmills supplement each other');
  run(35);
  assert.deepEqual(boards.inv, {plank_birch:4}, 'two mills cannot spend the same log');
  assert.equal(state(saw).cuts + state(second).cuts, 4);
  assert.deepEqual(logs.inv, {});
  for (const st of [wind, boost, second]) {
    owner.near(st); owner.send({t:'unbuild', id:st.id});
    assert(!game.world.structs.has(st.id));
  }
  const crank = add('hand_crank', 0, null, {z:z-3});
  logs.inv = {log_oak:4};
  owner.near(crank); owner.power(crank,'crank');
  const sta = owner.c.sta;
  run(1);
  assert(state(saw).rate > 0 && owner.c.sta < sta);
  owner.near(logs); run(2);
  assert(!state(crank).operator && !state(saw).rate, 'walking away stops cranking');

  const capstan = add('horse_mill', 5.2);
  owner.near(capstan);
  const horse = (name, ag, keeper) => debug.spawnAnimal('horse', capstan.x, capstan.z+3, keeper, {name, sex:'f', ag});
  horse('Foal', .3, 'Sawyer'); horse('Guest', 1, 'Scout');
  owner.power(capstan, 'hitch'); run(1);
  assert(!state(capstan).horse, 'foals and other players\' horses are ineligible');
  const mare = horse('Maple', 1, 'Sawyer');
  mare.hp -= 7;
  const health = mare.hp;
  mare.wagon = 123;
  owner.power(capstan, 'hitch');
  assert(game.world.chars.has(mare.id), 'horse already pulling a wagon');
  mare.wagon = 0;
  owner.power(capstan, 'hitch'); run(1);
  assert(!game.world.chars.has(mare.id));
  assert.equal(state(capstan).horse, 'Maple');
  assert(!state(saw).rate, 'feed and water needed');
  owner.c.inv.fill(null);
  debug.invAdd(owner.c, 'wheat', 1); debug.invAdd(owner.c, 'bucket_water', 1);
  owner.power(capstan, 'feed'); run(1);
  assert(!state(saw).rate && !debug.invCount(owner.c,'wheat'));
  owner.power(capstan, 'water');
  assert(!debug.invCount(owner.c,'bucket_water') && debug.invCount(owner.c,'bucket') === 1);
  owner.near(saw); set(true, 3, 20);
  run(2);
  const before = state(saw);
  assert(before.prog > 0 && before.prog < 1 && state(capstan).working);
  assert.deepEqual(logs.inv, {log_oak:4}, 'no debit mid-cut');
  visitor.near(capstan); visitor.power(capstan, 'release');
  assert.equal(state(capstan).horse, 'Maple', 'foreign release denied');
  owner.leave(); visitor.leave(); game.stop(); game = null;
  start();
  const again = join('Sawyer', false), restored = s => game.world.structs.get(s.id);
  const drive = restored(capstan), mill = restored(saw);
  run(1);
  assert.equal(state(drive).horse, 'Maple');
  assert.equal(state(mill).reserve,3);
  assert.equal(state(mill).target,20);
  assert(state(mill).enabled && state(mill).prog >= before.prog, 'resume partial work after reload');
  run(20);
  assert.deepEqual(restored(logs).inv, {log_oak:3});
  assert.deepEqual(restored(boards).inv, {plank_birch:4, plank_oak:4});
  assert(!state(drive).working, 'the horse rests when the saw reaches reserve');
  // Long enough to empty the feed box, then the horse must rest, resume
  // on its own, and stop when it finishes the remaining water.
  restored(logs).inv = {log_oak:12};
  add('log_pallet', 9, {log_pine:10}, {z:z+6});
  again.near(mill);
  again.power(mill,'set',{enabled:true,reserve:0,target:0});
  run(61);
  assert.equal(state(drive).feed, 0);
  assert(!state(drive).working && !state(mill).rate, 'feed shortage stops the saw');
  const waiting = state(mill).logs;
  run(8);
  assert.equal(state(mill).logs, waiting, 'no work without feed');
  again.near(drive);
  debug.invAdd(again.c,'wheat',3);
  for (let i=0; i<3; i++) again.power(drive,'feed');
  // A rested horse with a full trough gets a continuous shift.
  debug.invAdd(again.c,'bucket_water',1);
  again.power(drive,'water');
  run(40);
  assert(state(drive).working);
  // At full load a horse spends one point per second. Idle recharge uses
  // the character stamina cap, so run through the remaining shift.
  const remaining = state(drive).stamina;
  run(remaining + 1);
  assert(!state(drive).working && state(drive).status === 'Resting', 'tired horse takes a break');
  run(25);
  assert(state(drive).working && state(drive).stamina > 0, 'horse resumes after resting');
  restored(logs).inv = {log_birch:12};
  restored(boards).inv = {};
  run(110);
  assert.equal(state(drive).water,0);
  assert(!state(drive).working && !state(mill).rate, 'empty trough stops the saw');
  again.near(drive); again.power(drive,'release'); again.power(drive,'release');
  const findMare = () => [...game.world.chars.values()].filter(c=>c.sp==='horse' && c.petName==='Maple');
  assert.deepEqual(findMare().map(c=>[c.owner,c.sex,c.hp]), [['Sawyer','f',health]]);
  again.power(drive,'hitch');
  assert.equal(findMare().length,0);
  again.send({t:'unbuild', id:drive.id});
  assert.equal(findMare().length,1,'removing a capstan frees the animal');
  again.leave();
  console.log('Shared load, hand crank, horse care, owner safeguards and mid-cut restart passed.');
}
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { constructor() { super(); listener = this; } close() {} };
  start(); exercise();
  assert.deepEqual(errors, []);
} finally {
  if (game) game.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
