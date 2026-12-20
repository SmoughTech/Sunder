'use strict';
// Drive the actual host with two loopback players and a disposable save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-guncrew-'));
const errors = [];
let listener, game, debug;
function start() {
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  debug = game._debug;
}
function join(name, create = true) {
  const ships = new Map();
  const socket = Object.assign(new EventEmitter(), { readyState: 1, send(data) {
    for (const e of JSON.parse(data).ev || []) if (e.k === 'look' && e.artillery) ships.set(e.id, e.artillery);
  } });
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  function send(m) { socket.emit('message', JSON.stringify(m)); assert.deepEqual(errors, []); }
  send({ t: 'hello', acct: 'GunCrewFixture' + name, protocol: S.PROTOCOL });
  if (create) send({ t: 'create', name, race: 'human', cls: 'fighter' });
  send({ t: 'play', name });
  const c = [...game.world.chars.values()].find(o => o.name === name && o.client);
  assert(c?.alive);
  return { c, send, lastShip: id => ships.get(id),
    leave() { socket.readyState = 3; socket.emit('close'); } };
}

function exercise() {
  const owner = join('Captain'), mate = join('Gunner');
  const ship = debug.spawnBoat('galleon', -500, 700, .4, owner.c.name);
  const gun = ship.artillery, G = S.GALLEON;
  const count = (p, id) => debug.invCount(p.c, id);
  const give = (p, id, n) => assert.equal(debug.invAdd(p.c, id, n), 0);
  const op = (p, op, index, item) => p.send({ t: 'artillery', ship: ship.id, op, index, item });
  const stand = (p, [x, z], rack = false) => {
    x += (rack ? 1 : -1) * Math.sign(x);
    assert(S.boatDeckFree('galleon', 0, x, z, .3, ship.furn));
    debug.deckBoard(p.c, ship, 0, x, z);
  };
  for (const p of [owner, mate]) p.c.inv.fill(null);
  assert.deepEqual(gun.guns, [0, 0, 0, 0]);
  assert(!debug.spawnBoat('sailboat', -580, 700, 0, owner.c.name).artillery);
  give(owner, 'iron_cannon', 5);
  give(mate, 'iron_cannon', 1);
  stand(mate, G.guns[0]);
  op(mate, 'install', 0);
  assert.equal(gun.guns[0], 0, 'unaffiliated passenger');
  stand(owner, G.guns[0]);
  op(owner, 'install', 2);
  owner.c.deck.lvl = 1; op(owner, 'install', 0); owner.c.deck.lvl = 0;
  owner.send({ t:'artillery', ship: -1, op:'install', index: 0 });
  assert.deepEqual(gun.guns, [0, 0, 0, 0], 'range, deck and ship checks');
  owner.send({ t:'social', op:'invite', kind:'party', to:mate.c.id });
  mate.send({ t:'social', op:'accept', kind:'party', from:owner.c.name });
  for (const [i, spot] of G.guns.entries()) {
    stand(owner, spot); op(owner, 'install', i); op(owner, 'install', i);
    assert(!S.boatDeckFree('galleon', 0, ...spot, .3, ship.furn));
  }
  op(owner, 'install', 4);
  assert.equal(count(owner, 'iron_cannon'), 1);
  assert.deepEqual(gun.guns, [1, 1, 1, 1]);
  give(owner, 'iron_cannonball', 10); give(owner, 'stone_cannonball', 20); give(owner, 'powder_satchel', 26);
  stand(owner, G.racks[0], true); op(owner, 'stow', 0);
  assert.deepEqual([gun.iron, gun.stone, gun.powder], [10, 14, 0]);
  assert.equal(count(owner, 'stone_cannonball'), 6, 'keep overflow');
  stand(owner, G.racks[1], true); op(owner, 'stow', 1);
  assert.equal(gun.powder, G.rackCap); assert.equal(count(owner, 'powder_satchel'), 2);
  stand(mate, G.racks[0], true);
  const bag = mate.c.inv;
  mate.c.inv = bag.map(() => ({id:'iron_cannon',n:1}));
  op(mate, 'take', 0, 'iron_cannonball');
  assert.equal(gun.iron, 10, 'full bags leave supplies in place');
  mate.c.inv = bag;
  op(mate, 'take', 0, 'iron_bar'); op(mate, 'take', 0, 'iron_cannonball');
  assert.equal(count(mate, 'iron_cannonball'), 1); assert.equal(count(mate, 'iron_bar'), 0);
  stand(mate, G.guns[3]); op(mate, 'load', 3, 'iron_cannonball');
  assert.equal(count(mate, 'iron_cannonball'), 1, 'missing powder');
  stand(mate, G.racks[1], true); op(mate, 'take', 1);
  assert.equal(count(mate, 'powder_satchel'), 1);
  stand(mate, G.guns[3]); stand(owner, G.guns[3]);
  op(mate, 'load', 3, 'iron_cannonball'); op(owner, 'load', 3, 'stone_cannonball');
  assert.equal(gun.guns[3], 3);
  assert.equal(count(mate, 'iron_cannonball') + count(mate, 'powder_satchel'), 0);
  assert.equal(count(owner, 'stone_cannonball'), 6, 'second loader keeps their ammo');
  assert.equal(debug.projs.length, 0);
  debug.tick(); debug.tick();
  assert.equal(owner.lastShip(ship.id).guns[3], 3, 'load replicated to another player');
  op(owner, 'fire', 3); op(mate, 'fire', 3);
  assert.equal(debug.projs.length, 1, 'one projectile per charge');
  assert.equal(debug.projs[0].owner.name, owner.c.name);
  assert.equal(gun.guns[3], 1);
  op(owner, 'load', 3, 'stone_cannonball');
  assert.equal(gun.guns[3], 2);
  const key = ship.key;
  owner.leave(); mate.leave(); game.stop(); game = null;
  start();
  const restored = debug.shipByKey(key);
  assert.deepEqual(restored.artillery, { guns:[1, 1, 1, 2], stone:14, iron:9, powder:23 });
  const wreck = debug.shipWreck(restored);
  const salvaged = id => wreck.inv.find(q => q.id === id)?.n;
  assert.equal(salvaged('iron_cannon'), 4);
  assert.equal(salvaged('powder_satchel'), 24);
  assert.equal(salvaged('stone_cannonball'), 15);
  assert.equal(salvaged('iron_cannonball'), 9);
  console.log('Galleon crew, all four mounts, racks, simultaneous loading/firing, replication, save/reload and salvage passed.');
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
