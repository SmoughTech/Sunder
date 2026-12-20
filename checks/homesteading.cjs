'use strict';
// Drive the production message handlers against a disposable world, without
// opening a network port or reading a player's save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs');
const { createServer } = http, { WebSocketServer } = ws;
let listener, game, world, debug, host;
const S = runtime.shared(), name = 'Homesteader';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-homestead-'));
const save = path.join(dir, 'plots.json');
const errors = [];

function start() {
  game = host.start({ port: 0, seed: 6244, save, log(...args) {
    if (/error|failed/i.test(args[0])) errors.push(args.join(' '));
  } });
  world = game.world;
  debug = game._debug;
}
function stop() { game.stop(); game = null; }
function join(who = name, create = true) {
  const socket = new EventEmitter();
  socket.readyState = 1;
  socket.close = () => { socket.readyState = 3; socket.emit('close'); };
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  socket.send = () => {};
  function send(msg) {
    socket.emit('message', JSON.stringify(msg));
    assert.deepEqual(errors, []);
  }
  send({ t: 'hello', acct: 'SunderLocalFixture' + who, protocol: S.PROTOCOL });
  if (create) send({ t: 'create', name: who, race: 'human', cls: 'fighter' });
  send({ t: 'play', name: who });
  const c = [...world.chars.values()].find(c => c.kind === 'player' && c.name === who && c.client);
  assert(c?.alive, 'spawn ' + who);
  return { c, send, input: action => send({ t: 'in', ...action }), leave: socket.close };
}
function move(c, x, z, yaw = 0) {
  c.x = x; c.z = z; c.gy = c.y = S.terrainH(x, z);
  c.yaw = c.faceYaw = yaw; c.onGround = true;
}
function give(c, id, n = 1) { assert.equal(debug.invAdd(c, id, n), 0, id); }
function equip(player, id) {
  const idx = player.c.inv.findIndex(s => s?.id === id);
  assert(idx >= 0, 'missing ' + id);
  player.send({ t: 'inv', op: 'equip', idx });
  player.input({ arm: true });
  assert.equal(player.c.equip.main, id);
}

// Clearings in seed 6244, away from settlements and other workstations.
function claim(c, x, z) {
  const h = debug.HEXES.get(S.hexKeyAt(x, z)), tower = world.structs.get(h?.towerId);
  if (tower) { tower.owner = c.name; tower.built = true; }
  assert.equal(debug.claimBlocks(c, 'log_floor', x, z), null);
}
function first(type, x, z) {
  return [...world.structs.values()].find(o => o.type === type && Math.hypot(x-o.x, z-o.z) < .1);
}
function gardening(p) {
  const { c, send, input } = p;
  for (const [k, n] of Object.entries(S.RECIPES.find(r => r.id === 'shovel').needs)) give(c, k, n);
  send({ t: 'craft', id: 'shovel' });
  assert.equal(c.equip.main, 'shovel');
  input({ arm: true }); input({ atk: 'right' });
  assert.equal(c.c.st, 'windup');
  assert.equal(c.w.dmg, S.WEAPONS.shovel.dmg);
  input({ rel: 1 });
  for (let i = 0; i < 35; i++) debug.tick();
  assert.equal(c.c.st, 'idle');
  const bush = [...world.plants.values()].find(q => q.type === 'berry' && q.x === -426.08 && q.z === -107.42);
  assert(bush);
  move(c, bush.x, bush.z);
  const size = world.plants.size;
  input({ gather: 1 });
  assert(!bush.ripe && debug.invCount(c, 'berries') > 0);
  const regrow = bush.regrowAt;
  input({ use: 1 });
  assert(bush.loose && !bush.held);
  input({ gather: 1 });
  assert.equal(c.carry?.id, bush.id);
  assert.equal(bush.held, c.id);
  const peer = join('Neighbor');
  move(peer.c, bush.x, bush.z);
  peer.input({ gather: 1 });
  assert(!peer.c.carry, 'already carried');
  peer.leave();
  input({ drop: 1 });
  assert(!c.carry && !bush.held && bush.loose);
  input({ gather: 1 });
  const x = -400, z = -120;
  claim(c, x, z);
  move(c, x, z - 1.2);
  debug.addStruct({ type: 'farm_plot', x, z, owner: name, built: true });
  input({ use: 1 });
  assert.equal(c.carry?.id, bush.id, 'occupied ground refused');
  move(c, x + 2, z - 1.2);
  input({ use: 1 });
  assert(!bush.loose && !bush.held && !c.carry);
  assert.deepEqual([bush.x, bush.z], [x + 2, z]);
  assert.equal(world.plants.size, size);
  assert(!bush.ripe && bush.regrowAt === regrow, 'moving must not generate new fruit');
  console.log('Shovel combat, harvest, dig, carry, drop, occupied site and replant passed');
  return bush.id;
}
function water(p) {
  const { c, send, input } = p;
  const bars = Object.keys(S.ITEMS).filter(id => id.endsWith('_bar'));
  for (const bar of bars) {
    const recipes = S.RECIPES.filter(r => S.ITEMS[r.id]?.waterCap && r.needs[bar]);
    assert.equal(recipes.length, 1, bar);
    assert.equal(recipes[0].station, 'anvil');
    assert.deepEqual(recipes[0].needs, { [bar]: 2 });
  }
  const x = -400, z = -200, id = 'tin_watering_can';
  move(c, x, z);
  give(c, 'tin_bar', 2);
  send({ t: 'craft', id });
  assert.equal(debug.invCount(c, 'tin_bar'), 2, 'no anvil');
  const anvil = debug.addStruct({ type: 'anvil', x: x+1, z, built: true, owner: name });
  send({ t: 'craft', id });
  const order = anvil.orders?.[0];
  assert.equal(order?.rid, id);
  assert.equal(debug.invCount(c, 'tin_bar'), 0);
  order.prog = order.need - .001;
  input({ use: 1 }); debug.tick();
  equip(p, id);
  const can = (op, data) => send({ t: 'water', op, ...data });
  input({ atk: 'right' });
  assert.equal(c.c.st, 'idle');
  can('fill');
  assert(!c.eqx.main?.water, 'dry land refill');
  let shore = false;
  for (let a = -420; a < 400 && !shore; a += 8) for (let b = -430; b < 390; b += .5) {
    if (S.waterDepth(a, b) < 0 && S.waterDepth(a, b+.8) > .1) { move(c, a, b); shore = true; break; }
  }
  assert(shore);
  can('fill');
  const cap = S.ITEMS[id].waterCap;
  assert.equal(c.eqx.main?.water, cap);
  const plots = [];
  move(c, x, z+8);
  for (let row = 1; row <= 3; row++) for (let col = -1; col <= 1; col++)
    plots.push(debug.addStruct({ type: 'farm_plot', x: x+1.2*col, z: c.z+1.2*row, built: true, owner: name }));
  function pour(tier, elapsed, target = plots[1]) {
    world.clock += .5; can('start'); world.clock += elapsed; can('pour', { tier, id: target.id });
  }
  pour(2, 1.1, plots[7]);
  assert.equal(c.eqx.main.water, cap, 'far target');
  const wet = () => plots.filter(q => q.wetT > 0).length;
  pour(2, 0); assert.equal(wet(), 1, 'cannot charge instantly');
  pour(0, 0); assert.equal(c.eqx.main.water, cap-1, 'wet plots cost nothing');
  pour(1, .55); assert.equal(wet(), 3);
  pour(2, 1.1); assert.equal(wet(), 9);
  assert.equal(c.eqx.main.water, cap-9);
  equip(p, 'shovel'); equip(p, id);
  assert.equal(c.eqx.main.water, cap-9, 'can keeps its water when stowed');
  give(c, 'carrot_seed');
  input({ gather: 1 });
  const crop = plots[1];
  assert.equal(crop.crop, 'carrot');
  crop.g = 1;
  const xp = c.prog.xp;
  input({ gather: 1 });
  assert(!crop.crop && debug.invCount(c, 'carrot') >= 2 && c.prog.xp > xp, 'gather a mature crop for XP');
  crop.wetT = 0; give(c, 'bucket_water');
  input({ gather: 1 });
  assert(crop.wetT > 0 && debug.invCount(c, 'bucket') === 1, 'bucket still waters crops');
  console.log(bars.length + ' metal recipes, anvil order, fill, tap, row, patch and stowing passed');
}

function homes(p) {
  const { c, send, input } = p;
  const x = -400, z = -64;
  claim(c, x, z); move(c, x, z+1);
  const place = () => send({ t: 'place', type: 'fireplace', x, z, rot: 0 });
  place();
  assert(!first('fireplace', x, z), 'no floating hearth');
  debug.addStruct({ type: 'log_floor', x, z, built: true, owner: name });
  place();
  const fire = first('fireplace', x, z);
  assert(fire && !fire.built, 'plan without materials');
  for (const [k, n] of Object.entries(S.BUILDS.fireplace.needs)) give(c, k, n);
  input({ use: 1 });
  assert(fire.built && fire.fuel > 0, 'completed hearth');
  const op = (action, rest) => send({ t: 'fire', id: fire.id, op: action, ...rest });
  const beforeCooking = debug.invCount(c, 'carrot');
  assert(beforeCooking > 0);
  op('cook', { idx: c.inv.findIndex(s => s?.id === 'carrot') });
  const meal = S.fireMake('fireplace', 'carrot');
  assert.equal(fire.slots[0]?.id, 'carrot');
  fire.slots[0].t = meal.t - .01;
  op('out'); debug.tick();
  assert(!fire.slots[0].out && fire.fuel === 0, 'cold hearth pauses cooking');
  const xp = c.prog.xp;
  op('light'); debug.tick(); op('take', { slot: 0 });
  assert.equal(debug.invCount(c, meal.out), 1);
  assert(c.prog.xp > xp, 'cooking XP');
  const credited = c.prog.xp;
  op('take', { slot: 0 });
  assert.equal(c.prog.xp, credited, 'no double credit');
  give(c, 'cauldron'); op('pot'); assert(fire.pot);
  const [r, stew] = Object.entries(S.POT)[0];
  const buckets = debug.invCount(c, 'bucket');
  for (const [k, n] of Object.entries(stew.needs)) give(c, k, n);
  op('stew', { r });
  assert.equal(fire.slots[0]?.id, 'pot:' + r);
  assert.equal(debug.invCount(c, 'bucket'), buckets+1);
  const homes = [];
  for (const [i, type] of Object.keys(S.PREFABS).entries()) {
    const x = -392, z = [-232, -72, -40][i], rot = i * .6;
    move(c, x, z);
    const have = { ...S.BUILDS[type].needs };
    have.branch--; give(c, 'branch');
    const site = debug.addStruct({ type, x, z, rot, y: S.prefabLevel(type, x, z, rot).y, have, owner: name });
    input({ use: 1 });
    assert(!world.structs.has(site.id), type + ' finished');
    const parts = [...world.structs.values()].filter(o => Math.hypot(o.x-x, o.z-z) < 5 && o.built);
    const fires = parts.filter(o => o.type === 'fireplace');
    assert.equal(fires.length, 1, type + ' fireplace');
    assert(fires[0].fuel > 0 && parts.some(o => o.type === 'house_roof'));
    homes.push(fires[0]);
  }
  console.log('House placement, fire controls, cooking, cauldron and all prefab builds passed');
  return { homes, fire };
}
function exercise() {
  const p = join();
  const berry = gardening(p);
  water(p);
  const { homes: prefabs, fire } = homes(p);
  const pending = debug.addStruct({ type: 'cabin', x: -392, z: 72, owner: name, have: { branch: 1, log: 1 } });
  p.leave(); stop();
  // Simulate a pre-upgrade save with an unfinished kit and all three styles
  // of prefab. Leave the hand-built hearth in place to check its pot and fuel.
  const data = JSON.parse(fs.readFileSync(save, 'utf8'));
  delete data.prefabHearths;
  data.structs = data.structs.filter(o => !prefabs.some(h => h.id === o.id));
  fs.writeFileSync(save, JSON.stringify(data));
  start();
  const again = join(name, false);
  assert.equal(again.c.eqx.main.water, S.ITEMS.tin_watering_can.waterCap-9, 'refill survives rejoin');
  const plant = world.plants.get(berry);
  assert(plant && !plant.ripe && plant.regrowAt > world.clock);
  assert.deepEqual([plant.x, plant.z], [-398, -120]);
  const restored = world.structs.get(fire.id);
  assert(restored.pot && restored.fuel > 0 && restored.slots[0].id.startsWith('pot:'));
  for (const h of prefabs) assert(first('fireplace', h.x, h.z)?.built, 'upgrade rotated ' + h.rot);
  const have = world.structs.get(pending.id).have;
  assert.equal(have.branch, 1 + S.BUILDS.cabin.hearthCredit.branch);
  assert.equal(have.log, 1);
  again.leave();
  console.log('Rejoin, replanted berries, stored water, cooking and prefab save upgrade passed');
}

function run() {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter {
    constructor() { super(); listener = this; }
    close() {}
  };
  host = runtime.load();
  start();
  exercise();
  assert.deepEqual(errors, []);
}
try { run(); }
finally {
  if (game) stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
