'use strict';
// node checks/pool-sort.cjs
const assert = require('node:assert/strict');
const S = require('../shared/shared.js');
const box = (type, inv) => ({ type, built: true, inv });
const logs = ['log', ...Object.keys(S.WOODS).map(w => 'log_' + w)];
const accepted = type => type === 'log_pallet' ? logs : S.BUILDS[type].store.only;
function totals(inventories) {
  const all = {};
  for (const inv of inventories) for (const [id, n] of Object.entries(inv || {})) all[id] = (all[id] || 0) + n;
  return all;
}
function check(stores) {
  const before = JSON.stringify(stores), plan = S.sortPool(stores);
  assert.equal(JSON.stringify(stores), before);
  assert.equal(plan.length, stores.length);
  assert.deepEqual(totals(plan), totals(stores.map(s => s.inv)));
  for (const [i, inv] of plan.entries()) {
    const { type } = stores[i], B = S.BUILDS[type], only = accepted(type);
    assert.notEqual(inv, stores[i].inv);
    assert(S.storeUsed(B, inv) <= S.storeCap(B));
    for (const [id, n] of Object.entries(inv)) {
      assert(Number.isSafeInteger(n) && n > 0);
      assert(!only || only.includes(id));
    }
    if (only && S.storeUsed(B, inv) < S.storeCap(B)) {
      for (let j = i + 1; j < plan.length; j++) if (stores[j].type === type) assert.deepEqual(plan[j], {});
      for (const [j, s] of stores.entries()) if (s.type === 'stockpile') assert(!only.some(id => plan[j][id]));
    }
  }
  const again = S.sortPool(stores.map((s, i) => box(s.type, plan[i])));
  assert.equal(JSON.stringify(again), JSON.stringify(plan));
  return plan;
}
const chest = check([
  { ...box('chest', { stone: 17, sword: 21, branch: 8 }), xi: [{ id: 'watering_can', n: 1, water: 12 }] },
  box('chest', { branch: 12, boots: 1, stone: 6 }), box('chest')
]);
assert.deepEqual(chest, [{ sword: 21, boots: 1, branch: 20, stone: 20 }, { stone: 3 }, {}]);
assert.deepEqual(Object.keys(chest[0]), ['sword', 'boots', 'branch', 'stone']);
const piles = check([
  box('stockpile', { log_oak: 2, log_birch: 3, log_pine: 1, log: 1, branch: 83, stone: 98, iron_ore: 7, plank_oak: 4 }),
  box('rock_box'), box('log_pallet'), box('stick_barrel'), box('stockpile', { plank_oak: 3 })
]);
assert.deepEqual(piles, [
  { branch: 3, plank_oak: 7, stone: 5 }, { iron_ore: 7, stone: 93 },
  { log: 1, log_birch: 3, log_oak: 2, log_pine: 1 }, { branch: 80 }, {}
]);
check([box('stockpile', { fiber: 400 }), box('log_pallet', { log_oak: 12 }), box('stick_barrel', { branch: 80 })]);
for (const invalid of [box('stockpile', { fiber: 401 }), box('chest', { sword: 25 }), box('log_pallet', { stone: 1 }),
  box('rock_box', { stone: -1 }), box('rock_box', { stone: 1.5 }), box('chest', { ['__proto__']: 1 })]) {
  const before = JSON.stringify(invalid);
  assert.equal(S.sortPool([invalid]), null);
  assert.equal(JSON.stringify(invalid), before);
}
const rand = S.rng(673), pick = a => a[Math.floor(rand() * a.length)];
const ids = [...Object.keys(S.ITEMS), ...logs], types = ['stockpile', 'log_pallet', 'rock_box', 'stick_barrel'];
for (let trial = 0; trial < 500; trial++) {
  const stores = Array.from({ length: 1 + Math.floor(rand() * 10) }, () => {
    const type = trial % 2 ? 'chest' : pick(types), B = S.BUILDS[type], inv = {};
    for (let k = 0; k < 40 && S.storeUsed(B, inv) < S.storeCap(B); k++) {
      const id = pick(accepted(type) || ids), room = S.storeRoom(B, inv, id);
      if (room) inv[id] = (inv[id] || 0) + 1 + Math.floor(rand() * room);
    }
    return box(type, inv);
  });
  check(stores);
}
console.log('Pool sort passed for chests, specialist and general stockpiles, overflow and 500 randomized layouts.');
