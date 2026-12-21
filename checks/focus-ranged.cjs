'use strict';
// Exercise the live host at 30 Hz with no port, save or external clients.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws, random = Math.random;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-focus-'));
let game;
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { close() {} };
  const errors = [];
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  const W = game.world, d = game._debug, dt = 1 / 30;
  const isle = S.genIsleLife(W.seed).find(o => o.kind === 'pirates');
  const x = isle.x + 3, z = isle.z - 7;
  Math.random = () => 0.5; // Center the damage roll against an unarmored torso.
  function place(c, dx, dz) {
    const y = S.terrainH(x + dx, z + dz);
    return Object.assign(c, { x: x + dx, z: z + dz, y, gy: y, onGround: true });
  }
  function player(name, dz) {
    return place(d.spawnPlayer({ name, race: 'human', ws: { readyState: 0 }, acct: name, joined: true }), 0, dz);
  }
  function equip(c, id) {
    c.equip.main = id;
    d.recalc(c);
  }
  function setup(id = 'crystal_ball') {
    W.chars.clear();
    W.events.length = d.projs.length = 0;
    const c = player('Caster', 0);
    c.armed = true;
    c.faceYaw = c.yaw = 0;
    equip(c, id);
    Object.assign(c, { aimX: x, aimZ: z + 30, aimY: c.y + 1.30, aimId: 0 });
    d.cgBuild();
    return c;
  }
  function enemy(dz, dx = 0) {
    const t = place(d.spawnNpc('bandit', x + dx, z + dz), dx, dz);
    t.equip = {};
    d.cgBuild();
    return t;
  }
  function point(c, t) {
    Object.assign(c, { aimX: t.x, aimY: t.y + 1.05, aimZ: t.z, aimId: t.id });
  }
  function step(c, frames) {
    for (let i = 0; i < frames; i++) {
      W.clock += dt;
      d.cgBuild();
      d.stepRanged(c, dt);
      d.stepProjectiles(dt);
      d.spellcraft.wards();
    }
  }
  const release = c => d.onMessage(c.client, { t: 'in', rel: 1 });
  const beam = c => W.events.findLast(e => e.k === 'beam' && e.id === c.id);
  const wall = () => d.addStruct({ type: 'log_wall', built: true, owner: 'Caster', rot: 0,
    x, y: S.terrainH(x, z + 4), z: z + 4 });

  {
    const c = setup('wand'), mana = c.mana;
    assert(d.rangedPress(c));
    const p = d.projs[0], y0 = p.y;
    assert(p.wand && p.type === 'spark' && p.g === 14 && p.vy > 0);
    assert.equal(Math.hypot(p.vx, p.vz), 22);
    assert.equal(p.dmg, 13);
    assert.equal(c.cd, 0.5);
    assert(W.events.some(e => e.k === 'proj' && e.id === p.id && e.wand && e.g === p.g));
    step(c, 14);
    assert.equal(d.projs.length, 1);
    assert(p.y > y0 && p.vy < 0, 'projectile has already crested');
    step(c, 1);
    assert.equal(d.projs.length, 2, 'holding the wand fires twice per second');
    release(c);
    step(c, 7);
    assert(Math.abs(p.y - y0) < 0.1, 'bolt crosses the original height around 16 m');
    step(c, 55);
    assert.equal(c.mana, mana);
    assert.equal(d.projs.length, 0);
    assert(p.z > z + 16 && p.z < z + 30 && p.life > 0, 'falls to earth before expiring');
    assert(W.events.some(e => e.k === 'phit' && e.id === p.id && e.wand && e.gone));
  }
  for (const id of ['wand', ...S.magic.legacy]) {
    const c = setup(id), t = enemy(9);
    point(c, t);
    assert(d.rangedPress(c));
    assert(d.projs[0].wand, id);
    release(c);
    step(c, 6);
    assert.equal(t.hp, t.maxHp, 'no instant hit');
    step(c, 9);
    assert.equal(t.maxHp - t.hp, 13, id + ' applies a single bolt hit');
  }
  {
    const c = setup('wand'), t = enemy(8), cover = wall();
    point(c, t);
    d.rangedPress(c);
    release(c);
    step(c, 15);
    assert(!d.projs.length && t.hp === t.maxHp, 'a wall intercepts the bolt');
    W.structs.delete(cover.id);
    const mage = place(d.spawnNpc('mage', x, z), 0, 0);
    mage.equip.main = 'wand_fire';
    point(mage, t);
    d.tryCast(mage);
    assert.equal(d.projs[0]?.type, 'fire', 'NPC elemental wands retain their spells');
  }
  {
    const c = setup('wand'), t = enemy(8);
    point(c, t);
    d.rangedPress(c);
    release(c);
    place(t, -3, 8);
    step(c, 16);
    assert.equal(t.hp, t.maxHp, 'moving off the line dodges an aimed shot');
  }
  {
    const c = setup(), t = enemy(8), closer = enemy(3, 1), mana = c.mana;
    point(c, t);
    d.rangedPress(c);
    assert.equal(beam(c)?.t, t.id, 'explicit aim wins over a closer enemy');
    assert.equal(t.maxHp - t.hp, 4);
    place(t, -3, 7);
    c.aimId = 0;
    step(c, 3);
    assert.equal(t.maxHp - t.hp, 4);
    step(c, 1);
    assert.equal(t.maxHp - t.hp, 8, 'four simulation ticks between hits');
    assert.equal(beam(c).t, t.id);
    assert(Math.abs(beam(c).x - t.x) < 0.01, 'beam endpoint follows moving target');
    step(c, 24);
    assert.equal(t.maxHp - t.hp, 32);
    assert.equal(closer.hp, closer.maxHp, 'no damage to a second target');
    assert.equal(mana - c.mana, 8 * 1.25 * 0.9, 'apply the ball discount exactly once');
    release(c);
    step(c, 8);
    assert(beam(c).off && !beam(c).t);
    assert.equal(t.maxHp - t.hp, 32, 'no ticks after release');
  }
  {
    const c = setup(), t = enemy(1.2);
    t.equip.main = 'axe';
    t.ai = null;
    t.yaw = t.faceYaw = Math.PI;
    Object.assign(t.c, { st: 'windup', dir: 'right', held: false, t: 0, charge: 0, dur: 0.3 });
    point(c, t);
    d.rangedPress(c);
    for (let i = 0; i < 14; i++) {
      assert(Number.isFinite(t.vx) && Number.isFinite(t.vz), 'each tick leaves finite movement');
      assert.notEqual(t.c.st, 'stagger', 'a sustained beam cannot lock an opponent out of swinging');
      d.updateCombat(t, dt);
      step(c, 1);
    }
    assert(t.hp < t.maxHp && c.hp < c.maxHp, 'a melee opponent can hit back while taking beam damage');
  }
  {
    const c = setup(), mana = c.mana;
    d.rangedPress(c);
    step(c, 12);
    assert.equal(c.mana, mana, 'searching for an enemy is free');
    const t = enemy(8);
    step(c, 6);
    assert.equal(beam(c)?.t, t.id, 'auto-acquire when a hostile enters range');
    place(t, 0, 11);
    const hp = t.hp, remaining = c.mana;
    step(c, 10);
    assert(beam(c).off && !beam(c).t);
    assert.equal(c.mana, remaining);
    assert.equal(t.hp, hp);
  }
  for (const reason of ['wall', 'swap', 'roll', 'silence', 'empty']) {
    const c = setup(), t = enemy(8);
    point(c, t);
    d.rangedPress(c);
    assert.equal(beam(c)?.t, t.id);
    const cover = reason === 'wall' && wall();
    if (reason === 'swap') equip(c, 'wand');
    if (reason === 'roll') c.roll = { t: 0.1 };
    if (reason === 'silence') c.silenceUntil = W.clock + 5;
    if (reason === 'empty') c.mana = 0;
    const hp = t.hp, mana = c.mana;
    step(c, 8);
    assert(beam(c).off && !beam(c).t, reason + ' ends the beam');
    assert.equal(t.hp, hp);
    assert.equal(c.mana, mana);
    assert.equal(d.projs.length, 0, 'a held beam does not fire the new weapon');
    if (cover) W.structs.delete(cover.id);
  }
  {
    const c = setup(), t = enemy(8);
    point(c, t);
    d.rangedPress(c);
    const hp = t.hp;
    t.roll = { t: 0.2 };
    step(c, 4);
    assert.equal(t.hp, hp, 'a roll protects the target during its invulnerable window');
    t.roll = null;
    t.hideUntil = W.clock + 5;
    const mana = c.mana;
    step(c, 8);
    assert(beam(c).off && !beam(c).t);
    assert.equal(c.mana, mana, 'stealth breaks the lock even if the hover ID persists');
  }
  {
    const c = setup(), t = enemy(8);
    point(c, t);
    d.rangedPress(c);
    release(c);
    d.rangedPress(c);
    assert.equal(t.maxHp - t.hp, 4, 're-clicking cannot accelerate damage');
    c.inv[0] = { id: 'wand', n: 1 };
    d.invOp(c, { op: 'equip', idx: 0 });
    assert.equal(c.equip.main, 'wand');
    step(c, 8);
    assert(!d.projs.length, 'a press during cooldown cannot activate a subsequently equipped wand');
  }
  for (const id of ['wand', 'crystal_ball']) {
    const c = setup(id), t = enemy(7);
    c.mods.magic = 0.5;
    d.onMessage(c.client, { t: 'in', atk: 'right', ax: t.x, ay: t.y + 1, az: t.z, aid: t.id, yaw: 0 });
    release(c);
    step(c, 12);
    assert.equal(t.maxHp - t.hp, S.WEAPONS[id].dmg * 1.5, id + ' applies magic power once');
  }
  {
    const c = setup(), mate = player('Friend', 5);
    d.cgBuild();
    d.onMessage(c.client, { t: 'social', op: 'invite', kind: 'party', to: mate.id });
    d.onMessage(mate.client, { t: 'social', op: 'accept', kind: 'party', from: c.name });
    point(c, mate);
    const mana = c.mana;
    d.rangedPress(c);
    step(c, 8);
    assert.equal(mate.hp, mate.maxHp, 'explicit aim cannot select a party member');
    assert.equal(c.mana, mana);
  }
  assert.deepEqual(errors, []);
  console.log('Focus attacks passed for wand flight, cover, legacy spells, beam tracking, timing, mana, interruption and parties.');
} finally {
  Math.random = random;
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
