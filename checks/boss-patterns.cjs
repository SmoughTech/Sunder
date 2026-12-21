'use strict';
// Exercise the live, patched server at 30 Hz without binding a port or using a player save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws, random = Math.random;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-boss-'));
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
  function player(name, dx, dz) {
    const p = d.spawnPlayer({ name, race: 'human', ws: { readyState: 0 } });
    return ground(Object.assign(p, { x: x + dx, z: z + dz }));
  }
  function start(key, attack, enraged = false, distance = 10) {
    W.chars.clear(); W.events.length = d.projs.length = 0;
    const c = ground(d.spawnNpc('knight', x, z, null));
    if (S.SPECIES[key]) { c.sp = key; c.rad = S.SPECIES[key].r; }
    const t = player('Runner', 0, distance);
    const ai = c.ai = new d.BossAI(c, { x, z, mobs: [] }, key);
    if (enraged) c.hp = c.maxHp / 2;
    ai.target = t; d.cgBuild();
    if (attack) {
      const move = ai.moves.find(m => m.k === attack);
      assert(move);
      ai.start(move, t, 0, 1, distance);
      const tell = W.events.find(e => e.k === 'bcast' && e.s === attack);
      assert(tell && tell.t >= 0.55 && tell.dz === 1 && !d.projs.length);
    }
    return { c, t, ai };
  }
  function step(ai, physics = false) {
    W.clock += dt;
    d.cgBuild();
    ai.update(dt);
    if (physics) { d.stepProjectiles(dt); d.stepRings(); }
  }
  function release(ai, physics = false) {
    const warn = ai.cast.t;
    let frames = 0;
    while (ai.cast && frames++ < 180) {
      step(ai, physics);
      if (frames * dt < warn - 1e-5) assert.equal(d.projs.length, 0, 'honor the full windup');
    }
    assert(!ai.cast && ai.recovery > 0 && !ai.c.casting);
    return frames;
  }
  for (const [key, moves] of Object.entries(S.BOSS_MOVES)) {
    assert(moves.length >= 3 && moves.some(m => m.waves || m.k === 'volley'), key);
  }
  {
    const { ai, t } = start('black_knight', 'fan');
    t.x += 3;
    release(ai);
    assert.equal(d.projs.length, 14);
    assert(d.projs.every(p => p.pattern === 'fan' && p.type === 'spark'));
    assert(Math.abs(d.projs[3].vx) < 1e-6, 'center remains on the original aim');
    assert(Math.abs(d.projs[10].vx) > 1, 'offset the second fan');
  }
  {
    const { ai } = start('minotaur', 'pulse');
    release(ai);
    assert.equal(d.projs.length, 48);
    const directions = d.projs.slice(0, 16).map(p => Math.atan2(p.vx, p.vz)).sort((a, b) => a - b);
    directions.push(directions[0] + Math.PI * 2);
    assert.equal(directions.filter((a, i) => i && a - directions[i - 1] > 0.6).length, 2, 'opposing wide exits');
    assert(Math.abs(d.projs[16].vx) > 2, 'the exits move between pulses');
  }
  for (const enraged of [false, true]) {
    const { ai } = start('eye', 'spiral', enraged);
    const interval = ai.cast.interval;
    release(ai);
    assert.equal(d.projs.length, enraged ? 60 : 48);
    assert.equal(interval < 0.2, enraged);
    assert(Math.abs(d.projs[4].vx) > 1);
    assert.equal(W.events.filter(e => e.k === 'proj' && e.life && e.pattern === 'spiral').length, d.projs.length);
  }
  {
    const { ai, c } = start('warden5', 'spiral');
    while (!d.projs.length && ai.cast) step(ai);
    assert.equal(d.projs.length, 4);
    d.knockDown(c, 0, 1, 3);
    for (let i = 0; i < 60; i++) step(ai);
    assert(!ai.cast && d.projs.length === 4 && W.events.some(e => e.s === 'cancel'), 'stagger cancels remaining waves');
  }
  {
    const { ai, t } = start('pirate_captain', 'volley');
    while (!d.projs.length && ai.cast) step(ai);
    assert.equal(d.projs.length, 1);
    W.chars.delete(t.id);
    for (let i = 0; i < 45; i++) step(ai);
    assert(!ai.cast && d.projs.length === 1, 'losing the target stops a gun volley');
  }
  {
    const { ai, c } = start('eye', 'spiral');
    c.state = 'dead'; c.hp = 0; step(ai);
    assert(!ai.cast && !d.projs.length, 'death cancels a windup');
  }
  {
    const { ai, t } = start('black_knight', 'fan', false, 0.45);
    while (ai.cast && !ai.cast.wave) step(ai, true);
    assert(t.hp < t.maxHp && t.hp > t.maxHp - 18, 'no point-blank stacking');
  }
  for (const mode of ['clear', 'wall', 'roll']) {
    const { ai, t } = start('black_knight', 'fan');
    const ally = ground(d.spawnNpc('bandit', x, z + 3, null));
    const wall = mode === 'wall' && d.addStruct({ type: 'log_wall', built: true, owner: 'Runner', rot: 0,
      x, y: S.terrainH(x, z + 4), z: z + 4 });
    if (mode === 'roll') t.roll = { t: 0.2 };
    release(ai, true);
    for (let i = 0; i < 80; i++) { W.clock += dt; d.stepProjectiles(dt); }
    assert.equal(ally.hp, ally.maxHp);
    assert.equal(t.hp < t.maxHp, mode === 'clear', mode);
    assert(!d.projs.length);
    assert.equal(W.events.filter(e => e.k === 'phit' && e.gone).length, 14);
    if (wall) W.structs.delete(wall.id);
  }
  {
    const { ai, t } = start('warden3');
    ai.moves.forEach(m => { m.cdT = m.k === 'spiral' ? 0 : 20; });
    step(ai);
    assert.equal(ai.cast?.k, 'spiral', 'AI selects a ready attack at range');
    assert.equal(ai.target, t);
  }
  {
    // Spawn a real final-wave Warden. Confirm the fight uses the arena tier's moves,
    // projectiles hit on the dungeon floor and generated wall cells still block them.
    W.chars.clear(); W.events.length = d.projs.length = 0;
    const t = player('Delver', 0, 0);
    const room = d.makeDungeon(5, t, { x, z });
    room.twist = 'none'; room.wave = room.waves; room.next = W.clock;
    const cx = room.x0 + (room.arena.mid[0] + 0.5) * S.DUN.tile;
    const cz = room.z0 + (room.arena.mid[1] + 0.5) * S.DUN.tile;
    Object.assign(t, { x: cx, z: cz + 4, y: S.DUN.y, gy: S.DUN.y });
    d.stepDungeons();
    const c = W.chars.get(room.bossId);
    assert(c.dunBoss && c.ai.key === 'warden5');
    Object.assign(c, { x: cx, z: cz - 4, y: S.DUN.y, gy: S.DUN.y });
    const move = c.ai.moves.find(m => m.k === 'spiral');
    assert.equal(move.dmg, Math.round(1.8 * S.BOSS_MOVES.warden5.find(m => m.k === 'spiral').dmg));
    for (const m of c.ai.moves) m.cdT = m === move ? 0 : 30;
    step(c.ai);
    assert.equal(c.ai.cast?.k, 'spiral');
    release(c.ai, true);
    assert(t.hp < t.maxHp && t.alive);
    const tile = room.arena.mid[1] * S.DUN.n + room.arena.mid[0];
    room.g[tile] = 0;
    assert(!d.combatSight(c, t));
    const before = t.hp;
    d.projs.length = 0;
    c.ai.start(move, t, 0, 1, 8);
    release(c.ai, true);
    assert.equal(t.hp, before);
  }
  {
    const { ai, t } = start('eye', 'rings');
    // Centered RNG lands all five markers on the same spot.
    for (let i = 0; i < 58; i++) step(ai, true);
    assert(t.hp < t.maxHp && t.hp > t.maxHp - 40, 'stacked rings land once');
  }
  assert.deepEqual(errors, []);
  console.log('Boss attacks passed for committed aim, safe gaps, enrage, recovery, interruption, cover, rolls and damage limits.');
} finally {
  Math.random = random;
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
