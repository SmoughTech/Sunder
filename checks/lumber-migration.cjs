'use strict';
// A 0.100.37 table could have a live plank order. Its new home may not
// be built until several saves later, and must belong to the same player.
const assert = require('node:assert/strict');
const S = require('../Local/Races/server.cjs').shared();
const createPower = require('../server/power.js');
const W = { clock: 0, structs: new Map() };
const { x, z } = S.hexCenter(-3, -2);
const owner = 'Miller';
function add(type, dx, extra = {}) {
  const s = { id: W.structs.size + 1, type, r: S.BUILDS[type].r, owner,
    x: x + dx, y: 0, z, built: true, ...extra };
  W.structs.set(s.id, s);
  return s;
}
const order = { enabled: true, work: 3, reserve: 1, target: 12 };
const table = add('sawmill', -7, { drive: { ...order } });
const other = add('sawmill', 3, { owner: 'Scout', drive: { ...order, target: 20 } });
const distant = add('sawmill', 120, { drive: { ...order, target: 40 } });
const mill = add('lumber_mill', 0, { built: false });
const wind = add('windmill', -5);
const logs = add('log_pallet', 6, { inv: { log_pine: 2 } });
const boards = add('plank_pallet', 10, { inv: {} });
const system = () => createPower({ S, W, ev() {}, structOut: s => s });
let power = system();
function tick(n) {
  for (let i = 0; i < n; i++) { W.clock += .5; power.stepPower(.5, { k: 1 }); }
}
tick(20);
assert(!power.powerOut(mill) && !power.powerOut(table));
assert.deepEqual(table.drive, order);
assert.equal(logs.inv.log_pine, 2);
mill.built = true;
tick(1);
let state = power.powerOut(mill);
assert(state.inherited && !state.enabled && !state.rate);
assert.equal(state.prog, .375);
assert.equal(state.reserve, 1);
assert.equal(state.target, 12);
assert.deepEqual(state.links, [wind.id]);
assert.equal(table.type, 'sawmill');
assert.equal(table.r, .8);
assert(!table.drive && other.drive && distant.drive);
assert(!power.powerOut(add('lumber_mill', 16)).inherited, 'a saved order transfers only once');

// Recreate runtime state from the exact drive fields the world saves.
mill.drive = JSON.parse(JSON.stringify(mill.drive));
power = system();
const c = { name: owner, alive: true, state: 'active', x, y: 0, z: z + 3 };
power.powerOp(c, { id: mill.id, op: 'set', enabled: true, target: 12, reserve: 1 });
tick(3);
state = power.powerOut(mill);
assert(!state.inherited && state.rate === 1 && state.wood === 'pine');
logs.inv.log_oak = 1;  // higher pallet priority than the pine already on the rollers
tick(6);
assert.equal(power.powerOut(mill).wood, 'pine');
assert.deepEqual(boards.inv, {});
tick(1);
state = power.powerOut(mill);
assert.equal(state.cuts, 1);
assert.equal(state.lastWood, 'pine');
assert.equal(state.wood, 'oak');
assert.deepEqual(boards.inv, { plank_pine: 4 });
tick(16);
state = power.powerOut(mill);
assert.equal(state.cuts, 2);
assert.equal(state.lastWood, 'oak');
assert.equal(state.rate, 0);
assert.equal(state.status, 'Log reserve reached');
assert.deepEqual(logs.inv, { log_pine: 1 });
assert.deepEqual(boards.inv, { plank_pine: 4, plank_oak: 4 });
console.log('Legacy sawmill orders, restart, species on rollers and completed cuts passed.');
