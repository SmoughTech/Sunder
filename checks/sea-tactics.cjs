'use strict';
// Simulate the host's SeaAI and movement in deep water, without opening a world.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const S = require('../shared/shared.js');
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'server.js'), 'utf8');
const start = src.indexOf('function moveSea('), end = src.indexOf('const GAL =', start);
assert(start >= 0 && end > start);
const script = new vm.Script(src.slice(start, end) + '\n({ SeaAI, moveSea })');
const dt = 1 / 30;
function sea(sp = 'shark') {
  const z = S.HALF + 100, W = { chars: new Map(), clock: 0 };
  const hits = [], events = [], SP = S.SPECIES[sp];
  const { SeaAI, moveSea } = script.runInNewContext({
    S, W, SPECIES: S.SPECIES, tickN: 0, charsNear: () => W.chars.values(),
    seaDepth: x => x < -40 ? 0 : 20, isBoat: t => !!S.BOATS[t?.sp],
    unseenBy: (c, t) => t.hidden && c.sp !== 'leviathan',
    clamp: (x, lo, hi) => Math.max(lo, Math.min(x, hi)), r2: x => x,
    angWrap: a => Math.atan2(Math.sin(a), Math.cos(a)),
    rand: (a, b) => (a + b) / 2, pick: a => a[0],
    ev: e => events.push({ ...e, time: W.clock }),
    hurt: (t, a, o) => hits.push({ t, a, ...o, time: W.clock })
  });
  function actor(data) {
    const a = { id: W.chars.size + 1, x: 0, z, vx: 0, vz: 0, y: S.WL,
      state: 'active', alive: true, rad: .3, msg() {}, ...data };
    W.chars.set(a.id, a); return a;
  }
  const c = actor({ kind: 'animal', sp, yaw: 0, hp: SP.hp, maxHp: SP.hp, kickT: -1 });
  const ai = c.ai = new SeaAI(c);
  const swim = d => actor({ kind: 'player', z: z + d, swim: true });
  function aboard(type, d, helm = false) {
    const boat = actor({ kind: 'animal', z: z + d, sp: type, rad: S.BOATS[type].r });
    const crew = actor({ kind: 'player', z: boat.z, ...(helm ? { mount: boat.id } : { deck: { id: boat.id } }) });
    return { boat, crew };
  }
  function step(n = 1) {
    for (let i = 0; i < n; ++i) {
      W.clock += dt; ai.update(dt); moveSea(c, dt);
      for (const a of W.chars.values()) if (a !== c) { a.x += a.vx * dt; a.z += a.vz * dt; }
    }
  }
  function charge(t) { ai.onHit(t); ai.mode = 'charge'; ai.t = 9; }
  return { W, c, ai, swim, aboard, step, charge, events, hits };
}

for (const type of ['galleon', 'sailboat']) for (const helm of [true, false]) {
  const f = sea(), { crew } = f.aboard(type, 1, helm), swimmer = f.swim(5);
  f.step(); assert.equal(f.ai.tgt, swimmer.id);
  f.ai.onHit(crew); assert.equal(f.ai.tgt, swimmer.id);
  f.charge(swimmer); swimmer.deck = crew.deck; swimmer.mount = crew.mount;
  f.step(90); assert(!f.ai.tgt && !f.hits.length, 'boarding protects a swimmer even mid-charge');
}
for (const change of [{ swim: false }, { hidden: true }, { alive: false }, { x: -41 }, { deck: { id: 999 } }]) {
  const f = sea(), first = f.swim(1), next = f.swim(6);
  f.charge(first); Object.assign(first, change); f.step();
  assert.equal(f.ai.tgt, next.id); assert(!f.hits.length);
}
{
  const f = sea(), { boat, crew } = f.aboard('rowboat', 1, true);
  f.charge(crew); f.step();
  assert.equal(f.hits[0].t, boat); assert.equal(f.hits[0].dmg, 14);
  boat.alive = false; const swimmer = f.swim(1);
  f.step(); f.ai.onHit(swimmer); f.step(180);
  assert.equal(f.hits.length, 1, 'switching targets cannot skip recovery');
}
{
  const f = sea('whale'), t = f.swim(10);
  f.step(180); assert(!f.ai.tgt && !f.hits.length, 'unprovoked whales cruise');
  f.ai.onHit(t); assert.equal(f.ai.mode, 'circle');
  f.c.hp *= .3; f.ai.onHit(t); f.step(60);
  assert.equal(f.ai.mode, 'flee'); assert(!f.hits.length);
}
{
  const f = sea('leviathan'), { boat } = f.aboard('galleon', 50);
  f.step(30); assert.equal(f.c.x, 0); assert(f.c.vz > 0);
  f.step(360);
  const warning = f.events.find(e => e.k === 'spout'), impact = f.hits.find(h => h.t === boat);
  assert(warning && impact && impact.time - warning.time >= 1.2);
  assert.equal(impact.dmg, 90);
  assert.equal(f.hits.filter(h => h.t === boat).length, 1);
}
{
  const f = sea('leviathan'), { boat, crew } = f.aboard('sailboat', 22);
  boat.vx = 3; crew.vx = -1; f.charge(crew);
  f.step(5);
  assert(f.ai.ram?.x > 0, 'lead the hull, not the crew');
  assert(f.events.find(e => e.k === 'splash')?.x > 0);
  f.step(65); assert(f.hits.some(h => h.t === boat), 'connect with a moving hull');
}
{
  const f = sea('leviathan'), { boat } = f.aboard('galleon', 42);
  boat.vx = 5; f.step(450);
  assert(f.hits.some(h => h.t === boat), 'wait for the projected hull to enter reach before committing');
}
{
  const f = sea('leviathan'), t = f.swim(19);
  f.charge(t); f.step();
  assert(f.ai.ram); const yaw = f.ai.ram.yaw;
  t.vx = 2.6; f.step(37);
  assert.equal(f.ai.want, yaw); f.step(55);
  assert(!f.ai.ram && !f.hits.length, 'swimming off the warned line avoids the attack');
}
console.log('Sea target selection, ship protection, whale behavior, ram warning, lead and dodge passed.');
