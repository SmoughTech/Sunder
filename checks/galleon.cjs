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
  const ships = new Map(), rows = new Map();
  const socket = Object.assign(new EventEmitter(), { readyState: 1, send(data) {
    const packet = JSON.parse(data);
    if (packet.t === 's') for (const row of packet.c) rows.set(row[0], row);
    for (const e of packet.ev || []) if (e.k === 'look' && e.artillery) ships.set(e.id, e.artillery);
  } });
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  function send(m) { socket.emit('message', JSON.stringify(m)); assert.deepEqual(errors, []); }
  send({ t: 'hello', acct: 'GunCrewFixture' + name, protocol: S.PROTOCOL });
  if (create) send({ t: 'create', name, race: 'human', cls: 'fighter' });
  send({ t: 'play', name });
  const c = [...game.world.chars.values()].find(o => o.name === name && o.client);
  assert(c?.alive);
  return { c, send, rows, lastShip: id => ships.get(id),
    leave() { socket.readyState = 3; socket.emit('close'); } };
}

function windChecks() {
  const base = S.wind(123), storm = {k:'storm',windAt:123,windFrom:1};
  assert.deepEqual(S.wind(123,storm), base);
  assert(S.wind(135,storm).k > S.wind(135).k * 2.4);
  const W = { x:0, z:1, k:.8 };
  const run = (yaw, wind, sail, type='galleon', fw=1) => {
    const state = { yaw, spd:0 };
    for (let i=0; i<1200; i++) S.boatStep(state,{sail,fw},1/30,S.BOATS[type],wind);
    return state.spd;
  };
  for (const [type, full] of [['galleon',26], ['sailboat',2]]) {
    const head = run(Math.PI,W,full,type), beam = run(Math.PI/2,W,full,type), following = run(0,W,full,type);
    assert(0 < head && head < beam && beam < following);
    assert(following < run(0,{...W,k:2},full,type));
    assert.equal(run(0,W,full+54,type),0);
    assert.equal(run(0,W,0,type),0);
    assert.equal(run(0,W,0,type,-1),S.BOATS[type].back);
  }
  assert.equal(run(0,W,0,'rowboat'),run(Math.PI,base,0,'rowboat'));
  assert.equal(run(0,W,1),run(0,W,9));
  assert(run(0,W,1) < run(0,W,2));
  assert(Math.abs(S.sailTrim(-Math.PI/2,W)-Math.PI/4) < 1e-6);
  console.log('Wind direction, gusts, steering, furled sails, anchor, backing and rowing passed.');
}

function deckMovement(owner) {
  const { c, send } = owner, G = S.GALLEON, st = G.stair;
  const b = debug.spawnBoat('galleon', -530, 700, 0, c.name);
  const stand = (x, z) => {
    assert(S.boatDeckFree(b.sp, 0, x, z, .3, b.furn));
    debug.deckBoard(c, b, 0, x, z);
  };
  const move = (mx, mz, ticks, jump = 0) => {
    send({t:'in', mx, mz, jump});
    for (let i = 0; i < ticks; i++) debug.tick();
  };

  // Even near the centre of the hull, a jump must not push the ship away.
  for (const [x, z] of [[1.2, .2], [0, G.nest.z - .3], [0, st.z1 - 1]]) {
    stand(x, z);
    const y = c.y;
    move(0, 0, 6, 1);
    assert(c.y > y + .4, 'jump left the deck');
    move(0, 0, 30);
    assert.equal(c.deck?.id, b.id, 'landed on the same ship');
    assert(Math.hypot(c.x - b.x - x, c.z - b.z - z, c.y - y) < .01, 'landed where the jump started');
    assert(Math.hypot(b.x + 530, b.z - 700) < .01, 'jump did not move the ship');
  }

  // Release movement over each rack, where the floor used to reject the landing.
  for (const [rx, rz] of G.racks) {
    stand(0, rz + .2);
    move(Math.sign(rx), 0, 9, 1);
    assert(Math.abs(c.x - b.x) > .6, 'jump reached the rack');
    move(0, 0, 30);
    assert.equal(c.deck?.id, b.id, 'landed aboard by the rack');
    assert(S.boatDeckFree(b.sp, 0, c.deck.lx, c.deck.lz, .3, b.furn));
    assert(Math.hypot(c.deck.lx - rx, c.deck.lz - rz) < 1.2, 'landed nearby');
  }
  stand(0, G.racks[1][1] + .2);
  move(1, 0, 30, 1);
  assert(c.deck?.id === b.id && c.deck.lx > G.racks[1][0], 'jumped clear across the rack');

  stand(.24, G.racks[0][1] - 1.6);
  move(0, 1, 30);
  assert(S.ladderReach(c.deck), 'walked between the racks to the ladder');
  send({t:'nest', ship:b.id, up:true});
  assert.equal(c.deck.lvl, 3);

  stand(st.x + 1.5, st.z0 + 1);
  move(-1, 0, 18);
  assert(c.deck.lx > st.x + st.w && c.y === S.WL + G.deck[0], 'rail blocks side entry');
  // Aim slightly into the end post. It should guide us onto the steps.
  stand(st.x + st.w + .12, st.z1 + .5);
  for (const dir of [-1, 1]) {
    send({t:'in', mx:0, mz:dir});
    for (let i = 0; i < 60; i++) {
      const y = c.y;
      debug.tick();
      assert(Math.abs(c.y - y) < .12, 'no height snap on the stairs');
    }
    assert.equal(c.y, S.WL + G.deck[dir < 0 ? 1 : 0], 'crossed the entire stairway');
  }

  stand(2.8, .2);
  move(1, 0, 40, 1);
  assert(!c.deck && c.swim, 'jumping clear of the rail still goes overboard');
  send({t:'in', mx:0, mz:0});
  console.log('Galleon jumps, rack aisle, stair rails and both stair directions passed.');
}

function rigging(owner, mate) {
  const G = S.GALLEON, N = G.nest, c = owner.c;
  const x = -500, z = 700, yaw = .4;
  const b = debug.spawnBoat('galleon', x, z, yaw, c.name);
  const climb = up => owner.send({ t:'nest', ship:b.id, up });
  const sail = d => owner.send({ t:'salvage', k:'sail', d });
  const step = n => { for (let i = 0; i < n; i++) debug.tick(); };
  debug.deckBoard(mate.c, b, 0, 1, 7.2);
  debug.deckBoard(c, b, 0, 1, G.masts[0][1]);
  climb(true);
  assert.equal(c.deck.lvl, 0, 'cannot board a distant ladder');
  sail(1);
  assert.deepEqual(b.sails, [1,0,0]);
  debug.deckBoard(c, b, 0, 1, G.masts[1][1]); sail(1); sail(1);
  debug.deckBoard(c, b, 0, 1, G.masts[2][1]); sail(1); sail(-1);
  assert.deepEqual(S.sailLevels(b.sail,3), [1,2,0]);
  debug.deckBoard(c, b, 0, 0, N.z - .3);
  climb(true); climb(true);
  assert.equal(c.deck.lvl, 3, 'climb is not a toggle on repeated messages');
  step(24);
  assert(c.deck.rope > 0 && c.deck.rope < 1);
  assert.equal(mate.rows.get(c.id)[26], 3);
  // 30 Hz simulation, 15 Hz snapshots. A packet can trail one step.
  assert(Math.abs(mate.rows.get(c.id)[19] - c.y) <= N.speed / 30 + .005);
  assert.equal(mate.rows.get(b.id)[27], 7);
  assert(Math.hypot(b.x - x, b.z - z) > .05, 'ship underway');
  climb(false); step(29);
  assert.equal(c.deck.lvl, 0);
  climb(true);
  owner.send({t:'in', mx:1, mz:1, jump:1});
  step(90);
  assert.equal(c.deck.lx, 0);
  assert(Math.abs(c.y - S.WL - G.deck[0] - 3 * N.speed) < .001);
  b.yaw += .25;
  owner.send({t:'in', mx:0, mz:0});
  step(115);
  assert.equal(c.deck.lvl, 2);
  assert.equal(c.y, S.WL + N.y);
  assert.equal(mate.rows.get(c.id)[26], 2);
  assert(Math.abs(c.x - b.x - Math.sin(b.yaw) * c.deck.lz) < .001);
  sail(-1); assert.equal(b.sail, 7, 'no working the mainsail from aloft');
  assert(!S.boatDeckFree('galleon', 2, 2, N.z, .3));
  climb(false); step(205);
  assert.equal(c.deck.lvl, 0);
  assert.equal(c.y, S.WL + G.deck[0]);
  assert(S.boatDeckFree('galleon', 0, c.deck.lx, c.deck.lz, .3));
  // Jump in place after coming down the ladder while the ship is still underway.
  const bx = b.x, bz = b.z, { lx, lz } = c.deck;
  owner.send({t:'in', mx:0, mz:0, jump:1});
  step(6);
  assert(c.y > S.WL + G.deck[0] + .4);
  b.yaw += .08;
  step(30);
  assert(Math.hypot(b.x - bx, b.z - bz) > .05);
  assert.equal(c.deck?.id, b.id);
  assert(Math.hypot(c.deck.lx - lx, c.deck.lz - lz) < .05, 'jump stayed with the moving ship');
  console.log('Independent mast settings and moving ladder ascent, reversal, lookout, descent and replication passed.');
}

function exercise() {
  const owner = join('Captain'), mate = join('Gunner');
  rigging(owner, mate);
  deckMovement(owner);
  const ship = debug.spawnBoat('galleon', -675, 720, .4, owner.c.name);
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
  windChecks(); start(); exercise();
  assert.deepEqual(errors, []);
} finally {
  if (game) game.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
