'use strict';
// node checks/beast-tactics.cjs. Exercise the actual brains, sight and movement
// on a flat clearing with a gate that can close during a lunge.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const S = require('../shared/shared.js');
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'server.js'), 'utf8');
function section(a, b) {
  const i = src.indexOf(a), j = src.indexOf(b, i + a.length);
  assert(i >= 0 && j > i, 'Review fixture for ' + a);
  return src.slice(i, j);
}
const script = new vm.Script([
  section('function boxPush(', 'function near('),
  section('function moveChar(', 'function speedFor('),
  section('function segBox(', 'function segMill('),
  section('function projectileObstacle(', 'function stepProjectiles('),
  section('function losClear(', 'function nearestFree('),
  section('class FaeAI {', 'function stepIsleWild('),
  section('const HORSE_CALM =', '/* ---------------- AI ---------------- */'),
  '({ AnimalAI, FaeAI, moveChar })'
].join('\n'));
function fight(sp = 'wolf', distance = 5) {
  const SP = S.SPECIES[sp], z = SP.fae ? 850 : 0, dt = 1 / 30;
  const W = { clock: 1, fear: [], chars: new Map() }, events = [], hits = [], obstacles = [];
  const actor = { alive: true, state: 'active', x: 0, z, y: 0, yaw: 0, faceYaw: 0, vx: 0, vz: 0, dx: 0, dz: 0, kickT: -1 };
  const c = { ...actor, id: 1, sp, c: { st: 'idle' }, kind: 'animal', rad: SP.r, hp: SP.hp, maxHp: SP.hp };
  const t = { ...actor, id: 2, c: { st: 'idle' }, kind: 'player', name: 'Prey', x: distance, rad: 0.3, sta: 100, mana: 100,
    spend(n) { this.sta -= n; }, msg() {} };
  const map = { ...S, terrainH: () => 0, steepAt: () => false, slopeAt: () => 0, waterDepth: () => 0 };
  const { AnimalAI, FaeAI, moveChar } = script.runInNewContext({
    S: map, SPECIES: S.SPECIES, W, ROLL: S.ROLL, HORSE: S.HORSE, isNight: () => false,
    rand: (a, b) => (a + b) / 2, pick: a => a[0], clamp: (x, l, h) => Math.max(l, Math.min(x, h)),
    r2: x => x, angWrap: x => x, isBoat: () => false, isSea: () => false, grown: o => o.ag == null || o.ag >= 1,
    hidden: o => !!o.hidden, unseenBy: (a, b) => !!b.hidden, faeSwallow: () => false,
    charsNear: () => [t], ev: e => events.push(e), hurt: (b, a, o) => hits.push(o),
    navIdx: (x, z) => z > S.HALF ? -1 : 1, blockedAt: (x, z) => z > S.HALF || map.waterDepth(x, z) > 0.95,
    near: (x, z, r, fn) => obstacles.forEach(fn), boxLive: () => true,
    pathSteer(o, ai, x, z, speed) {
      const l = Math.hypot(x - o.x, z - o.z) || 1;
      o.dx = speed * (x - o.x) / l; o.dz = speed * (z - o.z) / l;
    }
  });
  const ai = SP.fae ? new FaeAI(c) : new AnimalAI(c);
  ai.target = t; ai.mode = 'hunt'; ai.t = 25; ai.cd = 0; ai.scanT = 5;
  function step(n = 1) {
    for (let i = 0; i < n; i++) {
      W.clock += dt; ai.update(dt); moveChar(c, dt);
      t.x += t.vx * dt; t.z += t.vz * dt;
    }
  }
  const gate = x => obstacles.push({ ob: 'box', x0: x, x1: x + 0.05, z0: z - 4, z1: z + 4, y0: 0, h: 3 });
  return { c, t, W, map, ai, events, hits, gate, step };
}

const melee = Object.keys(S.SPECIES).filter(k => S.SPECIES[k].predator || (S.SPECIES[k].fae && S.SPECIES[k].dmg));
for (const sp of melee) {
  const f = fight(sp); f.step();
  const cue = f.events.find(e => e.k === 'bcast' && e.s === 'rush');
  assert(cue && cue.id === f.c.id && cue.dx === 1 && cue.dz === 0 && cue.t >= 0.3, sp + ' must warn');
  f.step(Math.ceil(cue.t * 30) - 1); assert.equal(f.c.x, 0); assert.equal(f.hits.length, 0);
  f.step(18); assert.equal(f.hits.length, 1, sp + ' must hit on contact');
  assert(f.c.x > 1 && f.ai.cd > 0 && !f.ai.rush);
  f.t.x = f.c.x + 5; f.step(8); assert.equal(f.hits.length, 1); assert(!f.ai.rush);
  const blocked = fight(sp); blocked.gate(2); blocked.step(30);
  assert(!blocked.events.some(e => e.s === 'rush')); assert.equal(blocked.hits.length, 0); assert(blocked.c.x < 2);
}
{
  const f = fight(); f.t.vx = 5.8; f.step();
  assert(!f.ai.rush && f.c.dx === S.SPECIES.wolf.run, 'close the gap before committing');
  f.step(90); assert(f.events.some(e => e.s === 'rush')); assert.equal(f.hits.length, 1, 'catch a straight sprint');
}
{
  const f = fight(); f.step(); f.t.vz = 5; f.step(20);
  assert.equal(f.c.z, 0); assert(f.ai.rush.running); f.step(6);
  assert(!f.ai.rush && f.ai.cd > 0); assert.equal(f.hits.length, 0, 'sidestep');
}
{
  const f = fight(); f.t.c.st = 'block'; f.t.yaw = -Math.PI / 2; f.step(30);
  assert.equal(f.t.sta, 86); assert.equal(f.hits.length, 0);
}
for (const sp of ['bear', 'crab']) {
  const f = fight(sp); f.t.roll = { t: 0.2 }; f.step(30);
  assert(f.events.some(e => e.k === 'dodge')); assert.equal(f.hits.length, 0);
  for (const timing of [3, 20]) {
    const g = fight(sp); g.step(timing); g.gate(3.8); g.step(20);
    assert(g.c.x < 3.8); assert.equal(g.hits.length, 0, 'closed gate');
  }
  const pool = fight(sp); pool.map.waterDepth = x => x > 1 && x < 2 ? 2 : 0;
  pool.step(); assert(!pool.ai.rush, 'deep pool');
  const vanish = fight(sp); vanish.step(); vanish.t.hidden = true; vanish.step(30);
  assert(!vanish.ai.rush && !vanish.hits.length);
}
for (const target of [{ mount: 1 }, { deck: 1 }, { y: 3 }, { kind: 'animal' }]) {
  const f = fight(); Object.assign(f.t, target); f.step(); assert(!f.ai.rush);
}
for (const inherit of [{ owner: 'Rancher' }, { ag: 0.2 }, { rider: 2 }, { hp: 1 }, { slowUntil: 5 }]) {
  const f = fight(); Object.assign(f.c, inherit); f.step(); assert(!f.ai.rush);
}
for (const sp of ['rabbit', 'deer', 'cattle', 'horse', 'goat']) {
  const f = fight(sp); f.ai.mode = 'idle'; f.ai.target = null; f.ai.onHit(f.t); f.step(12);
  assert(f.ai.mode === 'flee' && !f.ai.rush && !f.hits.length);
}
{
  const f = fight('wolf', 1.3); f.step();
  assert(f.ai.biteT > 0 && !f.hits.length && !f.ai.rush); f.step(7); assert.equal(f.hits.length, 1);
  const g = fight('wolf', 1.3); g.step(); g.gate(0.8); g.step(7); assert(!g.hits.length);
  const h = fight('wolf', 1.3); h.step(); h.c.owner = h.t.name; h.step(7); assert(!h.hits.length);
}
{
  const f = fight(); f.step(); f.c.owner = f.t.name; f.step(); assert(!f.ai.rush);
  const g = fight(); g.ai.calmT = 5; g.ai.calmBy = g.t.name; g.step(); assert(!g.ai.rush);
  const wisp = fight('wisp', 2); wisp.gate(1); wisp.step(10); assert.equal(wisp.t.mana, 100);
  const spore = fight('sporeling', 2); spore.gate(1); spore.ai.scd = 0; spore.step(8); assert.equal(spore.t.sta, 100);
}
console.log(melee.length + ' wild melee species passed warning, pursuit, contact, counterplay and cover checks.');
