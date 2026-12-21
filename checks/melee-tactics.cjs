'use strict';
// Exercise the live FighterAI and strike resolver without a listening port or a player save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs');
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-melee-'));
let game;
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { close() {} };
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'), log() {} });
  const S = runtime.shared(), W = game.world;
  const { spawnNpc, spawnPlayer, cgBuild, tick, combatSight, moveChar, updateCombat } = game._debug;
  function ground(o) { o.gy = o.y = S.terrainH(o.x, o.z); o.onGround = true; }
  const x = -400, z = -200, dt = 1 / 30;
  const a = spawnNpc('bandit', x - 0.55, z), b = spawnNpc('bandit', x + 0.55, z);
  const t = spawnNpc('guard', x, z + 3.8);
  ground(t);
  t.ai = null; t.equip.main = 'axe'; t.equip.off = null; t.yaw = t.faceYaw = Math.PI;
  for (const c of [a, b]) {
    c.equip.main = 'axe'; c.yaw = c.faceYaw = 0;
    Object.assign(c.ai, { target: t, re: 5, atkCd: 0.3 });
    ground(c); assert(combatSight(c, t));
  }
  cgBuild();
  for (let i = 0; i < 10; i++) { a.ai.update(dt); b.ai.update(dt); }
  assert(a.dx < 0 && b.dx > 0 && a.dz > 3 && b.dz > 3, 'two fighters split on approach');
  assert.equal(a.ai.atkCd, 0, 'approach counts toward the next attack');
  assert.equal(a.c.st, 'idle', 'no attack outside weapon reach');

  b.x += 10; a.x = x; t.z = z + 1.25; t.vz = 2.5;
  ground(a); ground(t);
  cgBuild(); a.ai.update(dt);
  assert.equal(a.c.st, 'windup');
  assert(a.dz >= 2.5, 'follow a walking retreat');
  t.vz = 5.8; a.ai.update(dt);
  assert(a.dz < t.vz && a.ai.holdT === 0, 'sprints can still escape a committed swing');

  // A skilled shield user can respond, but cannot instantly block or cancel a stagger.
  a.equip.off = 'shield_round'; a.ai.skill = 1; a.ai.atkCd = 1.4;
  Object.assign(a.c, { st: 'idle', t: 0 });
  t.vz = 0; Object.assign(t.c, { st: 'windup', dir: 'left' });
  a.ai.update(dt); assert.equal(a.c.st, 'idle');
  for (let i = 0; i < 7; i++) a.ai.update(dt);
  assert.equal(a.c.st, 'block'); assert.equal(a.c.bdir, 'right');
  t.c.st = 'stagger'; a.ai.update(dt);
  assert.equal(a.c.st, 'idle'); assert(a.ai.atkCd <= 0.12, 'a successful defense opens a counter');
  a.c.st = 'stagger'; a.ai.atkCd = 0; a.ai.update(dt);
  assert.equal(a.c.st, 'stagger');

  // A single thrust can pass a body and a nearer immune ally. The opponent can still parry.
  a.equip.main = 'wood_spear'; a.equip.off = null;
  const body = spawnNpc('guard', x, z + 0.55);
  body.ai = null; body.state = 'dead';
  b.ai = null; b.x = x; b.z = z + 0.85; b.yaw = b.faceYaw = Math.PI;
  Object.assign(b.c, { st: 'block', bt: 0.1, bdir: 'down' });
  t.z = z + 1.7; Object.assign(t.c, { st: 'block', bt: 0.1, bdir: 'down' });
  ground(body); ground(b); ground(t);
  const hp = t.hp, allyHp = b.hp;
  function thrust() {
    Object.assign(a.c, { st: 'strike', dir: 'down', t: 0.08, dur: 0.17, resolved: false, power: 1 });
    cgBuild(); tick();
  }
  thrust();
  assert.equal(a.c.st, 'stagger'); assert.equal(t.hp, hp, 'the guard can parry');
  t.c.st = 'idle'; thrust();
  assert.equal(a.c.resolved, true); assert.equal(b.hp, allyHp);
  assert(t.hp < hp, 'an immune ally does not eat the thrust');

  // Run the first swing through the real acceleration, windup, release and hit checks.
  function pursuit(sprintOnWindup) {
    W.chars.clear();
    const c = spawnNpc('bandit', x, z);
    const p = spawnPlayer({ name: 'Runner', race: 'human', ws: { readyState: 0 } });
    Object.assign(p, { x, z: z + 2, vz: 2.5, yaw: Math.PI, faceYaw: Math.PI });
    c.equip.main = 'axe'; c.yaw = c.faceYaw = 0;
    ground(c); ground(p);
    Object.assign(c.ai, { target: p, re: 5, atkCd: 0 });
    const hp = p.hp;
    for (let i = 0; i < 90; i++) {
      W.clock += dt; cgBuild(); c.ai.update(dt); moveChar(c, dt); updateCombat(c, dt);
      if (c.c.resolved) return p.hp < hp;
      if (sprintOnWindup && c.c.st === 'windup') { p.vz = 5.8; p.faceYaw = p.yaw = 0; }
      p.z += dt * p.vz; ground(p);
    }
    assert.fail('no swing resolved within three seconds');
  }
  assert.equal(pursuit(false), true, 'a walking backpedal alone no longer defeats an axe');
  assert.equal(pursuit(true), false, 'turning to sprint on the telegraph evades the axe');
  console.log('Melee tactics passed: pursuit, separation, windup, defense, counterattack, corpses and immune allies.');
} finally {
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
