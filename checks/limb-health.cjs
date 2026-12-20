'use strict';
// Drive the live combat code and the private player packets without opening a port.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-limbs-'));
const errors = [];
let listener, game, debug, socket, you;
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { constructor() { super(); listener = this; } close() {} };
  const name = 'Medic';
  function start() {
    game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
      log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
    debug = game._debug;
  }
  function send(msg) { socket.emit('message', JSON.stringify(msg)); assert.deepEqual(errors, []); }
  function connect(create = false) {
    you = null;
    socket = Object.assign(new EventEmitter(), { readyState: 1, send(data) {
      if (data.startsWith('{"t":"you"')) you = JSON.parse(data);
    } });
    listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
    send({ t: 'hello', acct: 'SunderLimbFixture', protocol: S.PROTOCOL });
    if (create) send({ t: 'create', name, race: 'human', cls: 'fighter' });
    send({ t: 'play', name });
    assert(you && !you.dead);
  }
  let c;
  const health = part => you.limbHp?.[part] ?? 100;
  function fresh() {
    if (c) {
      assert(!c.alive);
      send({ t: 'respawn' });
      assert.notEqual(you.id, c.id);
    }
    c = game.world.chars.get(you.id);
    assert(c.alive && !you.dead && !you.bleed);
    assert.deepEqual(you.missing, []);
    assert.deepEqual(you.cuts || [], []);
    assert(Object.values(you.limbHp || {}).every(v => v === 100));
    Object.assign(c, { hp: 100, maxHp: 100, mods: {}, equip: {} });
  }
  function update() {
    const previous = you;
    debug.tick(); debug.tick();
    assert.notEqual(you, previous, 'an injury or change to treatment must reach the client');
  }
  function hit(seg, dmg, dism = 1, kind = 'cut') {
    // At .5 the damage variance is exactly 1 and the sever roll is predictable.
    const random = Math.random;
    Math.random = () => .5;
    try { return debug.hurt(c, null, { src: 'melee', seg, dmg, dism, kind, knock: 0, dx: 0, dz: 0 }); }
    finally { Math.random = random; }
  }
  function bandage() {
    debug.invAdd(c, 'bandage', 1);
    send({ t: 'inv', op: 'bandage' });
    assert(c.band);
    c.band.t = S.BANDAGE.dur;
    update();
    assert(!you.bleed);
    assert.deepEqual(you.cuts || [], []);
  }

  start();
  connect(true);
  fresh();
  // With 100 total HP each upper arm can absorb 40. Both of these arms
  // take a hit hard enough to win a sever roll, only one reaches 20%.
  hit('uArmR', 31.6 / .6);
  hit('uArmL', 10 / .6);
  update();
  assert.equal(health('armR'), 21);
  assert.equal(health('armL'), 75);
  assert.equal(health('foreL'), 100);
  assert(!you.bleed && !you.missing.length);
  hit('uArmL', 22 / .6);
  update();
  assert.deepEqual(you.missing.slice().sort(), ['armL', 'foreL']);
  assert(!c.hasHand('L') && c.hasHand('R'));
  assert(you.bleed && you.cuts.includes('armL'));
  assert.equal(health('armR'), 21);
  bandage();
  assert(health('armR') > 21, 'bandaging helps injured parts');
  assert(!c.hasHand('L'), 'bandaging does not regrow missing parts');

  // Move to the end of one frogfolk regrowth period. Only the parent
  // returns on this tick. A potion restores the rest immediately.
  c.race = 'frogfolk';
  c.regrowT = 18;
  for (let i = 0; i < 60; i++) debug.tick();
  assert.deepEqual(you.missing, ['foreL']);
  assert.equal(health('armL'), 100);
  assert(!c.hasHand('L'));
  debug.invAdd(c, 'potion_regrowth', 1);
  send({ t: 'inv', op: 'eat', idx: c.inv.findIndex(s => s?.id === 'potion_regrowth') });
  update();
  assert(c.hasHand('L'));
  assert.deepEqual(you.missing, []);
  assert.equal(health('armL'), 100);
  assert.equal(health('foreL'), 100);
  c.race = 'human';

  // Pulling arrows should mark their original locations, including two
  // different cuts on one player. A later bandage clears both.
  c.arrows = [{ pid: 11, seg: 'thighR' }, { pid: 12, seg: 'fArmL' }];
  send({ t: 'inv', op: 'pull' });
  update();
  assert(you.bleed);
  assert.deepEqual(you.cuts, ['foreL']);
  c.pullAt = 0;
  send({ t: 'inv', op: 'pull' });
  update();
  assert.deepEqual(you.cuts.slice().sort(), ['foreL', 'legR']);
  bandage();

  // Armor mitigates both damage pools. A failed roll leaves a critical
  // forearm attached, even though it is now eligible to come off.
  c.equip.head = 'helm_iron';
  const damage = hit('head', 40);
  assert(damage > 0 && damage < 40);
  c.equip.head = null;
  hit('fArmR', 28 / .55, .01);
  update();
  assert(Math.abs(health('head') - (100 - damage * 100 / 75)) < 1);
  assert.equal(health('foreR'), 20);
  assert(!you.bleed && !you.missing.length);
  bandage();

  // A sever-capable one-shot ignores the otherwise losing chance roll.
  c.hp = c.maxHp;
  hit('head', 60, .01);
  update();
  assert(you.dead && you.missing.includes('head'));
  fresh();
  hit('head', 60, 0, 'blunt');
  assert(!c.alive && !c.missing.size, 'non-severing attack');
  fresh();
  c.hp = 5;
  hit('uArmR', 20);
  assert(!c.alive && !c.missing.size, 'finishing a wounded player is not a one-shot');

  fresh();
  c.mods.undying = true;
  hit('head', 100);
  assert(c.alive && !c.missing.size, 'undying');
  c.mods = {};
  c.hp = c.maxHp;
  c.fx = [{ flag: 'undeath', until: game.world.clock + 30 }];
  hit('head', 100);
  assert(c.alive && !c.missing.size && !c.fx.length, 'undeath');
  c.side = 'A';
  hit('head', 100);
  assert(!c.alive && !c.missing.size, 'lane immunity');

  fresh();
  c.marshal = true;
  hit('uArmL', 150);
  assert(c.alive && !c.missing.size, 'marshal');
  c.marshal = false;
  c.dunBoss = true;
  hit('thighL', 65);
  assert(c.alive && !c.missing.size, 'living boss');
  c.dunBoss = false;
  c.race = 'centaur';
  hit('shinL', 10);
  update();
  assert(health('torso') < 100 && health('shinL') === 100, 'centaur leg protection');

  // A reconnect cannot stand up a player who has lost a leg or erase
  // the separate arm injury. Exercise each way a profile gets saved.
  hit('torso', 100, 0, 'blunt');
  fresh();
  hit('uArmR', 10 / .6);
  hit('thighL', 45 / .7);
  update();
  function checkInjuries() {
    assert.equal(you.st, 'down');
    assert.equal(health('armR'), 75);
    assert.equal(health('legL'), 0);
    assert.equal(health('shinL'), 0);
    assert.deepEqual(you.missing.slice().sort(), ['legL', 'shinL']);
    assert(you.bleed);
    assert.deepEqual(you.cuts, ['legL']);
  }
  checkInjuries();
  send({ t: 'tosel' });
  you = null;
  send({ t: 'play', name });
  checkInjuries();
  socket.readyState = 3;
  socket.emit('close');
  connect();
  checkInjuries();
  game.stop();
  start();
  connect();
  checkInjuries();
  assert.deepEqual(errors, []);
  console.log('Limb HP, 20% gate, one-shot kills, cuts, healing, regrowth, respawn, protections and save/reconnect passed.');
} finally {
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
