'use strict';
// Exercise the live, patched server at 30 Hz without binding a port or using a player save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws, random = Math.random;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-ranged-'));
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
  Math.random = () => 0.5; // Center aim error and spread so a lead is measurable.
  function ground(c) {
    c.y = c.gy = S.terrainH(c.x, c.z);
    c.onGround = true;
    return c;
  }
  function player(name, dx, dz) {
    const p = d.spawnPlayer({ name, race: 'human', ws: { readyState: 0 } });
    return ground(Object.assign(p, { x: x + dx, z: z + dz }));
  }
  function setup(kind, main, distance = 10) {
    W.chars.clear();
    W.events.length = d.projs.length = 0;
    const c = ground(d.spawnNpc(kind, x, z, null));
    if (main) c.equip.main = main;
    c.faceYaw = c.yaw = 0;
    const t = player('Runner', 0, distance);
    d.cgBuild();
    assert(d.combatSight(c, t), 'fixture starts in a clear lane on the island');
    return { c, t };
  }
  function wall() {
    return d.addStruct({ type: 'log_wall', built: true, owner: 'Runner', rot: 0,
      x, y: S.terrainH(x, z + 4), z: z + 4 });
  }
  // Run the same phases as tick(). Pin feet when measuring a fixed distance or a blocked lane.
  function step(c, move = true) {
    W.clock += dt;
    d.cgBuild();
    d.stepRanged(c, dt);
    c.ai.update(dt);
    if (move) { d.moveChar(c, dt); ground(c); }
    d.updateCombat(c, dt);
  }
  function until(c, condition, ticks, move = true) {
    for (let i = 1; i <= ticks; i++) {
      step(c, move);
      if (condition()) return i;
    }
    return Infinity;
  }
  const fired = () => d.projs.length > 0;

  {
    const { c, t } = setup('pirate_gunner');
    assert(until(c, fired, 30) <= 30, 'a gunner with a clear shot engages within one second');
    assert.equal(c.ai.target?.id, t.id);
    assert.equal(d.projs[0].type, 'ball');
    assert(!c.loaded && c.reloadT > 0);
    for (let i = 0; i < 10 && fired(); i++) d.stepProjectiles(dt);
    assert(t.hp < t.maxHp, 'a clear island shot connects');
  }
  {
    const { c, t } = setup('archer', 'shortbow', 9);
    assert(until(c, () => c.drawing && c.drawT >= c.w.draw - 0.1, 60, false) <= 60);
    const cover = wall();
    assert(!d.combatSight(c, t));
    for (let i = 0; i < 8; i++) {
      step(c, false);
      assert(c.drawing, 'brief cover should preserve the bow draw');
      assert(!fired(), 'a full draw must wait for a clear lane');
    }
    W.structs.delete(cover.id);
    assert(d.combatSight(c, t));
    assert(until(c, fired, 5, false) <= 5, 'resume promptly instead of starting the draw over');
    assert.equal(d.projs[0].type, 'arrow');
  }
  {
    const { c, t } = setup('archer', 'shortbow', 8);
    const cover = wall(), visible = player('Flanker', -5, 9);
    d.cgBuild();
    assert(!d.combatSight(c, t) && d.combatSight(c, visible));
    step(c);
    assert.equal(c.ai.target?.id, visible.id, 'prefer the exposed player over a closer one behind a wall');
    W.structs.delete(cover.id);
  }
  {
    // A birch west of the camp stands on a hill higher than the tree's own height.
    const { c, t } = setup('archer', 'crossbow');
    const tree = [...W.trees.values()].find(o => Math.hypot(o.x - (isle.x - 8), o.z - (isle.z - 1)) < 0.5);
    assert(tree?.st === 'stand' && S.terrainH(tree.x, tree.z) > tree.h);
    ground(Object.assign(c, { x: tree.x - 3, z: tree.z, yaw: Math.PI / 2 }));
    ground(Object.assign(t, { x: tree.x + 3, z: tree.z }));
    d.cgBuild();
    assert(!d.combatSight(c, t), 'a standing tree blocks sight even at high elevation');
    Object.assign(c, { aimX: t.x, aimY: t.y + 1, aimZ: t.z });
    assert(d.rangedPress(c));
    for (let i = 0; i < 15 && fired(); i++) d.stepProjectiles(dt);
    assert(!fired() && t.hp === t.maxHp, 'the same trunk stops the actual bolt');
    tree.st = 'down';
    assert(d.combatSight(c, t), 'a fallen tree clears the firing lane');
    tree.st = 'stand';
  }
  {
    const { c, t } = setup('archer', 'crossbow');
    const ally = ground(d.spawnNpc('bandit', x, z + 5, null));
    c.ai.shootT = 0;
    step(c);
    assert(!fired() && c.loaded, 'an ally in the lane should not cost a loaded bolt');
    assert(Math.abs(c.dx) > 0, 'move sideways around the ally');
    assert(until(c, fired, 60) <= 60, 'recover a firing lane beside the ally');
    assert.equal(d.projs[0].type, 'bolt');
    for (let i = 0; i < 15 && fired(); i++) d.stepProjectiles(dt);
    assert(t.hp < t.maxHp && ally.hp === ally.maxHp, 'the bolt clears the ally and hits the intended target');
  }
  {
    const { c, t } = setup('archer', 'shortbow', 9);
    t.vx = 2.7;
    assert(until(c, fired, 60, false) <= 60);
    const p = d.projs[0];
    const lead = p.x + (t.z - p.z) * p.vx / p.vz - t.x;
    assert(lead > 0.25 && lead < 0.9, 'short leads survive projectile creation inside the player aim-assist radius');
    for (let i = 0; i < 15 && fired(); i++) {
      t.x += t.vx * dt;
      ground(t);
      d.stepProjectiles(dt);
    }
    assert(t.hp < t.maxHp, 'the arrow intercepts a moving player');
  }
  {
    const { c, t } = setup('mage', 'wand_force');
    c.ai.shootT = 0;
    const range = () => Math.hypot(t.x - c.x, t.z - c.z);
    for (let i = 0; i < 90 && !c.cd; i++) {
      const before = range();
      step(c);
      if (before > 5.5) assert(!c.cd, 'do not waste force at long range');
    }
    assert(c.cd > 0 && range() <= 5.5, 'the mage closes into force range');
    assert(t.hp < t.maxHp && t.state !== 'active', 'the force push lands');
  }
  for (const [weapon, type] of [['club', 'boulder'], ['wood_spear', 'arrow']]) {
    const { c } = setup('bandit', weapon);
    const first = until(c, fired, 100, false);
    assert(first >= 30 && first <= 100, 'a kited bandit gets a delayed throw from 10 m');
    assert.equal(d.projs[0].thrown, true);
    assert.equal(d.projs[0].type, type);
    assert.equal(d.projs[0].owner?.id, c.id);
    assert(d.projs[0].vz > 0);
    assert(W.events.some(e => e.k === 'bcast' && e.id === c.id && e.s === 'throw' && e.t >= 0.5),
      'a throw is telegraphed before release');
    for (let i = 0; i < 90; i++) step(c, false);
    assert.equal(d.projs.length, 1, 'no successive throws during cooldown');
  }
  {
    const { c } = setup('bandit', 'club');
    assert(until(c, () => W.events.some(e => e.k === 'bcast' && e.s === 'throw'), 60, false) <= 60);
    const cover = wall();
    for (let i = 0; i < 120; i++) step(c, false);
    assert(!fired(), 'taking cover during a windup prevents the throw and subsequent attacks through the wall');
    W.structs.delete(cover.id);
  }
  {
    const { c, t } = setup('bandit', 'club');
    // The shooter has already retreated behind the ridge by the time the hit lands.
    t.z = z + 37; ground(t);
    const ally = ground(d.spawnNpc('archer', x, z + 3));
    const other = ground(d.spawnNpc('archer', x, z + 17));
    d.cgBuild(); c.ai.onHit(t);
    assert.equal(ally.ai.target?.id, t.id, 'a long shot alerts the immediate group');
    assert(!other.ai.target, 'the alert does not propagate across camps');
    for (let i = 0; i < 40; i++) step(ally, false);
    assert.equal(ally.ai.target?.id, t.id, 'retain the attacker outside the passive scan radius');
    t.hideUntil = W.clock + 4;
    step(ally, false);
    assert(!ally.ai.target, 'a group alert cannot see through stealth');
  }
  {
    const { c, t } = setup('bandit', 'wood_spear', 1.7);
    Object.assign(c.c, { st: 'strike', dir: 'down', t: 0.08, dur: 0.17, resolved: false, power: 1 });
    d.updateCombat(c, dt);
    assert(t.hp < t.maxHp, 'a spear in a clear island lane can also connect');
  }
  {
    const { c, t } = setup('pirate_gunner', null, 6);
    const ally = ground(d.spawnNpc('bandit', x, z + 3));
    const clear = player('Clear', 3, 8);
    step(c, false);
    assert.equal(c.ai.target?.id, clear.id, 'use a second clear shot while the nearer target is screened by an ally');
    W.chars.delete(ally.id); W.chars.delete(clear.id);
    t.state = 'kd';
    for (let i = 0; i < 40; i++) step(c, false);
    assert(c.loaded && !fired(), 'do not waste the gun on a prone target');
  }
  assert.deepEqual(errors, []);
  console.log('Ranged tactics passed for island guns, brief cover, target choice, friendly lanes, leading, force and throws.');
} finally {
  Math.random = random;
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
