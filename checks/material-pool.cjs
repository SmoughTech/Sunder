'use strict';
// Drive the actual host with two loopback players and a disposable save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-pool-'));
const errors = [];
let listener, game, debug;
function start() {
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  debug = game._debug;
}
function join(name, create = true) {
  let poolHex;
  const socket = Object.assign(new EventEmitter(), { readyState: 1, send(data) {
    if (data.startsWith('{"t":"you"')) poolHex = JSON.parse(data).poolHex;
  } });
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  function send(m) { socket.emit('message', JSON.stringify(m)); assert.deepEqual(errors, []); }
  send({ t: 'hello', acct: 'PoolFixture' + name, protocol: S.PROTOCOL });
  if (create) send({ t: 'create', name, race: 'human', cls: 'fighter' });
  send({ t: 'play', name });
  const c = [...game.world.chars.values()].find(o => o.name === name && o.client);
  assert(c?.alive);
  return { c, send, tile: () => poolHex, craft: (id, n) => send({ t: 'craft', id, n }),
    store: (s, op, args) => send({ t: 'store', id: s.id, op, ...args }),
    leave() { socket.readyState = 3; socket.emit('close'); } };
}

// All fixtures use offsets from the eastern edge of one territory tile.
const { x, z } = S.hexCenter(-4, -2), edge = x + S.HEX * Math.sqrt(3) / 2;
function move(p, offset) {
  p.c.x = edge + offset; p.c.z = z; p.c.gy = p.c.y = S.terrainH(p.c.x, z);
}
function add(type, offset, inv, extra) {
  return debug.addStruct({ owner: 'Smith', type, built: true, x: edge + offset, z, inv, ...extra });
}
function exercise() {
  const a = join('Smith'), b = join('Helper');
  a.c.inv.fill(null); b.c.inv.fill(null);
  const anvil = add('anvil', -1);
  const chest = add('chest', -55, { iron_bar: 1 });
  const pile = add('stockpile', -30, { iron_bar: 1, plank_birch: 1 });
  const across = add('chest', 3, { iron_bar: 20, plank_oak: 20 });
  move(a, 1); move(b, 1);
  assert.notEqual(S.hexKeyAt(a.c.x, z), S.hexKeyAt(anvil.x, z));
  assert.equal(debug.invAdd(a.c, 'iron_bar', 1), 0);
  a.craft('iron_head_sword');
  assert.equal(anvil.orders?.[0]?.rid, 'iron_head_sword');
  assert.equal(debug.invCount(a.c, 'iron_bar'), 0);
  assert.deepEqual([chest.inv, pile.inv], [{}, { plank_birch: 1 }], 'no wood until assembly');
  assert.deepEqual(across.inv, { iron_bar: 20, plank_oak: 20 });

  pile.inv = { iron_bar: 3, plank_oak: 1 };
  b.craft('iron_head_sword');
  assert.equal(anvil.orders.length, 1, 'no automatic theft from a stranger');
  a.send({ t: 'social', op: 'invite', kind: 'party', to: b.c.id });
  b.send({ t: 'social', op: 'accept', kind: 'party', from: a.c.name });
  chest.inv = { iron_bar: 2 }; pile.inv.iron_bar = 1;
  b.craft('iron_head_sword');
  assert.equal(anvil.orders.length, 1, 'owner-only chest stays private even in a party');
  move(a, -54);
  a.store(chest, 'perm', { perm: 'party' });
  a.store(chest, 'pool', { enabled: false });
  assert(debug.structOut(chest).noPool);
  move(a, 1);
  a.store(chest, 'pool', { enabled: true });
  assert(chest.noPool, 'cannot reconnect a distant chest');
  add('wagon', -34, { iron_bar: 1 });
  add('chest', -42, { iron_bar: 1 }, { built: false });
  assert.equal(debug.invAdd(a.c, 'iron_bar', 1), 0);
  a.craft('iron_head_sword');
  assert.equal(anvil.orders.length, 1, 'opted out chest and adjacent tile excluded');
  assert.equal(debug.invCount(a.c, 'iron_bar'), 1, 'failed order leaves bags intact');
  assert.deepEqual(pile.inv, { iron_bar: 1, plank_oak: 1 });
  move(a, -54); a.store(chest, 'pool', { enabled: true }); move(a, 1);
  // Both requests hit in the same tick. Only one player can spend the stock.
  b.craft('iron_head_sword'); a.craft('iron_head_sword');
  assert.deepEqual(anvil.orders.map(o => o.owner), ['Smith', 'Helper']);
  assert.deepEqual([chest.inv, pile.inv], [{}, { plank_oak: 1 }]);
  pile.inv = { iron_bar: 20, plank_pine: 6 };
  const beforeBatch = game.world.events.length;
  a.craft('iron_head_sword', 50);
  assert.equal(anvil.orders.length, 6);
  assert.equal(debug.invCount(a.c, 'iron_bar'), 0, 'bags used first');
  assert.deepEqual(pile.inv, { iron_bar: 9, plank_pine: 6 }, 'no spend beyond queue capacity');
  const changes = game.world.events.slice(beforeBatch).filter(e => e.k === 'struct');
  assert.deepEqual(changes.map(e => e.s.id).sort(), [pile.id, anvil.id].sort(), 'one update per structure');

  const forge = add('anvil', -47);
  move(a, -46); a.craft('iron_cannon'); a.craft('iron_cannonball');
  assert.deepEqual(forge.orders.map(o => o.rid), ['iron_cannon', 'iron_cannonball']);
  assert.deepEqual(pile.inv, { plank_pine: 2 });
  for (const order of forge.orders) order.prog = order.need - .001;
  a.send({ t: 'in', use: 1 }); debug.tick(); debug.tick();
  assert.equal(debug.invCount(a.c, 'iron_cannon'), 1);
  assert.equal(debug.invCount(a.c, 'iron_cannonball'), 2);
  move(a, -38); pile.inv.stone = 4; a.craft('stone_cannonball');
  assert.equal(debug.invCount(a.c, 'stone_cannonball'), 2);
  assert.deepEqual(pile.inv, { plank_pine: 2 });
  for (const id of ['iron_cannonball', 'stone_cannonball']) assert(!S.AMMO[id] && !S.quiverOk(id));
  console.log('Galleon cannon and dedicated ammunition crafting passed');

  // A paid part is a real item. Neither the anvil nor the wrong workbench
  // may turn it into a finished piece. Both benches use the usual tile pool.
  const weapons = add('weapons_bench', -63), armor = add('armor_bench', -65.4);
  for (const st of [weapons, armor]) assert.equal(debug.structOut(st).poolHex, S.poolTile(st));
  function finish(st, n = st.orders.length) {
    for (const o of st.orders.slice(0, n)) o.prog = o.need - .001;
    a.send({ t: 'in', use: 1, bench: st.id });
    for (let i=0; i<n; i++) debug.tick();
  }
  a.c.inv.fill(null);
  chest.inv = { steel_bar: 6, iron_bar: 3 }; pile.inv = { steel_bar: 5, plank_birch: 3 };
  move(a, -46);
  a.craft('sword'); a.craft('steel_helm_iron'); a.craft('handle_hilt_1h');
  assert.equal(forge.orders.length, 0);
  a.craft('iron_head_sword'); a.craft('steel_head_greatsword'); a.craft('steel_parts_helm_iron');
  assert.deepEqual(forge.orders.map(o=>o.rid), ['iron_head_sword','steel_head_greatsword','steel_parts_helm_iron']);
  finish(forge);
  for (const part of ['iron_head_sword','steel_head_greatsword','steel_parts_helm_iron']) assert.equal(debug.invCount(a.c, part), 1);
  assert.deepEqual(pile.inv, { plank_birch: 3 });
  move(a, -61);
  a.craft('handle_hilt_1h'); a.craft('handle_axe_2h');
  assert.deepEqual(weapons.orders.map(o=>o.rid), ['handle_hilt_1h','handle_axe_2h']);
  assert.deepEqual(pile.inv, {});
  finish(weapons);
  chest.inv = { deer_hide: 1, bear_pelt: 1, iron_head_spear: 1 };
  pile.inv = { lurker_hide: 4, handle_hilt_1h: 1 };
  a.craft('steel_helm_iron');
  assert.equal(debug.invCount(a.c,'steel_parts_helm_iron'), 1, 'wrong bench');
  a.craft('sword'); a.craft('steel_head_greatsword_axe_2h'); a.craft('iron_head_spear_hilt_1h');
  assert.equal(weapons.orders.length, 3);
  move(a, -64.2); move(b, -64.2);
  b.craft('scale_chest_lined_bear_pelt'); a.craft('scale_chest_lined_bear_pelt');
  a.craft('steel_helm_iron');
  assert.deepEqual(armor.orders.map(o=>o.rid), ['scale_chest_lined_bear_pelt','steel_helm_iron']);
  assert.deepEqual([chest.inv,pile.inv], [{},{}]);
  assert.equal(debug.invCount(a.c, 'steel_head_greatsword'), 0);
  assert.equal(debug.invCount(a.c, 'handle_axe_2h'), 0);
  assert.equal(debug.invCount(a.c, 'steel_parts_helm_iron'), 0);
  finish(armor);
  assert.equal(debug.invCount(b.c, 'scale_chest_lined_bear_pelt'), 1);
  assert.equal(debug.invCount(a.c, 'steel_helm_iron'), 1);
  assert(weapons.orders.every(o => o.prog === 0), 'F works the indicated bench');
  finish(weapons);
  for (const id of ['sword','steel_head_greatsword_axe_2h','iron_head_spear_hilt_1h']) assert.equal(debug.invCount(a.c, id), 1);
  console.log('Forging, handle carving, mixed weapons, metal and scale armor, targeted F and shared workbenches passed');

  add('crafting_table', -7); move(a, -6);
  chest.inv = { plank_oak: 1, fiber: 3 }; pile.inv = { plank_pine: 2, branch: 2, stone: 2 };
  a.craft('bucket');
  assert.equal(debug.invCount(a.c, 'bucket'), 1);
  move(a, -38); a.craft('shovel');
  assert.deepEqual([chest.inv, pile.inv], [{}, {}], 'hand crafting combines the chest and pile away from any station');
  assert.equal(debug.invCount(a.c, 'shovel') + Number(a.c.equip.main === 'shovel'), 1);
  chest.inv = { fiber: 1 }; pile.inv = { branch: 2, stone: 2 };
  const saw = add('sawhorse', -12), pallet = add('log_pallet', -45, { log_pine: 1 });
  const extra = add('log_pallet', -39, { log_birch: 1 });
  move(a, -11); a.craft('plank', 2);
  assert.deepEqual(saw.orders.map(o => o.wood), ['pine', 'birch']);
  assert.equal(saw.log, 'pine');
  assert.deepEqual(pallet.inv, {});
  assert.deepEqual(extra.inv, {});
  // Only half the four boards fit. The bench must retain just the remainder.
  a.c.inv = a.c.inv.map(() => ({ id: 'stone', n: 1 }));
  a.c.inv[0] = { id: 'plank_pine', n: S.stackOf('plank_pine') - 2 };
  saw.orders[0].prog = saw.orders[0].need - .001;
  a.send({ t: 'in', use: 1 }); debug.tick();
  assert.equal(debug.invCount(a.c, 'plank_pine'), S.stackOf('plank_pine'));
  assert.deepEqual(saw.done, [{ owner: 'Smith', id: 'plank_pine', n: 2 }]);
  assert.equal(saw.log, 'birch');
  console.log('Tile boundary, distributed recipes, permissions, competing orders, queue limits and saw timber passed');

  const first = add('chest', -16, { iron_bar: 3 }), second = add('chest', -18, { iron_bar: 4 });
  const excluded = add('chest', -20, { iron_bar: 5 });
  move(a, -19); a.store(excluded, 'pool', { enabled: false });
  const stones = add('rock_box', -23, {}), sticks = add('stick_barrel', -25, {});
  pile.inv.log_birch = 3;
  move(b, -15); b.store(first, 'pool', { enabled: false }); b.store(first, 'sortPool', { group: 'chests' });
  assert(!first.noPool);
  assert.deepEqual([first.inv, second.inv], [{ iron_bar: 3 }, { iron_bar: 4 }]);
  move(a, -15); a.store(first, 'sortPool', { group: 'chests' });
  assert.deepEqual([first.inv.iron_bar || 0, second.inv.iron_bar || 0].sort(), [0, 7]);
  assert.deepEqual(chest.inv, { fiber: 1 }, 'party storage kept separate from private storage');
  assert.deepEqual(excluded.inv, { iron_bar: 5 });
  assert.deepEqual(across.inv, { iron_bar: 20, plank_oak: 20 });
  assert.deepEqual(pile.inv, { branch: 2, stone: 2, log_birch: 3 });
  const before = JSON.stringify([first.inv, second.inv]);
  a.store(first, 'sortPool', { group: 'stockpiles' });
  assert.equal(JSON.stringify([first.inv, second.inv]), before);
  assert.deepEqual([pile.inv, stones.inv, sticks.inv, pallet.inv], [{}, { stone: 2 }, { branch: 2 }, { log_birch: 3 }]);

  // A hand recipe uses the player's tile, not the nearest bench's tile.
  stones.inv.stone = 4; sticks.inv.branch = 6; a.c.inv.fill(null);
  move(a, 1); debug.tick(); debug.tick();
  assert.equal(a.tile(), S.hexKeyAt(a.c.x, z));
  a.craft('wood_spear');
  assert.deepEqual([stones.inv, sticks.inv], [{ stone: 4 }, { branch: 6 }], 'across a border');
  move(a, -24); debug.tick(); debug.tick();
  assert.equal(a.tile(), S.poolTile(sticks), 'crossing the border updates the client tile');
  a.store(sticks, 'pool', { enabled: false });
  a.craft('wood_spear');
  assert.deepEqual([stones.inv, sticks.inv], [{ stone: 4 }, { branch: 6 }], 'opt-out leaves both bins intact');
  a.store(sticks, 'pool', { enabled: true });
  move(a, -38); a.craft('wood_spear', 2);
  assert.equal(debug.invCount(a.c, 'wood_spear') + Number(a.c.equip.main === 'wood_spear'), 2);
  assert.deepEqual([stones.inv, sticks.inv], [{ stone: 2 }, { branch: 2 }]);
  console.log('Hand crafting from linked rock boxes and stick barrels passed');

  const furnace = add('furnace', -27), hearth = add('fireplace', -29);
  const fire = (s, op, args) => a.send({ t: 'fire', id: s.id, op, ...args });
  move(a, -28); a.c.inv.fill(null);
  assert.equal(debug.invAdd(a.c, 'iron_ore', 1), 0);
  first.inv.iron_ore = 2; stones.inv.iron_ore = 1;
  fire(furnace, 'cook', { item: 'iron_ore' });
  assert.equal(furnace.slots[0].n, 4);
  assert(!first.inv.iron_ore && !stones.inv.iron_ore && !debug.invCount(a.c, 'iron_ore'));
  fire(furnace, 'fuel', { item: 'branch' });
  fire(furnace, 'fuel', { item: 'branch' });
  assert.equal(furnace.fuel, S.FUEL.branch * 2, 'stale branch request cannot burn pallet logs');
  assert.equal(pallet.inv.log_birch, 3);
  first.inv.cauldron = 1; pile.inv = { ...S.POT.vegetable_soup.needs };
  fire(hearth, 'pot'); assert(hearth.pot && !first.inv.cauldron);
  a.c.inv.fill({ id: 'stone', n: 1 });
  fire(hearth, 'stew', { r: 'vegetable_soup' });
  assert.deepEqual(pile.inv, S.POT.vegetable_soup.needs, 'no room for empty bucket');
  a.c.inv[0] = null; fire(hearth, 'stew', { r: 'vegetable_soup' });
  assert.equal(debug.invCount(a.c, 'bucket'), 1);
  assert.deepEqual(pile.inv, {});
  console.log('Smelting, fuel selection, cauldron and bucket return passed');
  // E uses the ordinary authoritative store transfer, restricted to one item.
  const deposit = s => a.store(s, 'put', { item: S.BUILDS[s.type].store.quick, n: -1 });
  a.c.inv.fill(null);
  debug.invAdd(a.c, 'stone', 6); debug.invAdd(a.c, 'iron_ore', 1);
  debug.invAdd(a.c, 'branch', 30);
  stones.inv = { clay: 98 }; sticks.inv = {};
  deposit(sticks);
  assert.deepEqual(sticks.inv, {}, 'no distant deposit');
  move(a, -24); deposit(sticks); deposit(stones);
  assert.deepEqual(sticks.inv, { branch: 30 });
  assert.deepEqual(stones.inv, { clay: 98, stone: 2 });
  assert.equal(debug.invCount(a.c, 'stone'), 4, 'keep overflow');
  assert.equal(debug.invCount(a.c, 'iron_ore'), 1, 'keep other accepted resources');
  move(a, -38); extra.inv = { log_oak: 11 };
  a.c.carry = { type: 'log', n: 2, woods: ['birch', 'pine'] };
  deposit(extra);
  assert.deepEqual(extra.inv, { log_oak: 11, log_pine: 1 });
  assert.equal(a.c.carry.n, 1);
  move(a, -44); deposit(pallet);
  assert.deepEqual(pallet.inv, { log_birch: 4 });
  assert.equal(a.c.carry, null);
  console.log('Quick deposits passed for matching resources, capacity, log species and reach');
  // Persist a queued player order, unclaimed equipment and public smithy work.
  move(a, -64.2);
  chest.inv = { iron_head_spear: 1, handle_hilt_1h: 1, steel_parts_helm_iron: 1, deer_hide: 1 };
  a.craft('iron_head_spear_hilt_1h'); a.craft('steel_helm_iron');
  a.c.inv.fill({ id:'stone', n:1 }); finish(armor);
  assert.equal(armor.done[0].id,'steel_helm_iron');
  const publicBench = type => [...game.world.structs.values()].find(s => s.town && s.type === type);
  const townBench = publicBench('weapons_bench');
  assert(townBench && publicBench('armor_bench'));
  a.c.inv.fill(null); debug.invAdd(a.c, 'plank_oak', 1);
  a.c.x = townBench.x + 1; a.c.z = townBench.z;
  a.craft('handle_hilt_1h');
  assert.equal(townBench.orders.length, 1);
  a.leave(); b.leave(); game.stop(); game = null;
  start();
  const again = join('Smith', false), restored = id => game.world.structs.get(id);
  assert(debug.structOut(restored(excluded.id)).noPool, 'opt-out persists on rejoin');
  assert(!restored(chest.id).noPool, 'reenabled chest stays connected');
  assert.deepEqual(restored(pallet.id).inv, { log_birch: 4 });
  assert.deepEqual(restored(weapons.id).orders.map(o => o.rid), ['iron_head_spear_hilt_1h']);
  assert.deepEqual(restored(armor.id).done, [{owner:'Smith',id:'steel_helm_iron',n:1}]);
  assert.deepEqual(publicBench('weapons_bench').orders.map(o => o.rid), ['handle_hilt_1h']);
  move(again, -64.2);
  again.send({ t:'in', use:1, bench:armor.id }); again.send({ t:'in', use:1, bench:armor.id });
  assert.equal(debug.invCount(again.c, 'steel_helm_iron'), 1, 'collect exactly once');
  assert(!again.c.workAt, 'stale collect does not start work at the neighboring bench');
  again.leave();
  console.log('Separate chest and stockpile sorts, opt-out and save reload passed');
}

try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { constructor() { super(); listener = this; } close() {} };
  start(); exercise();
  assert.deepEqual(errors, []);
} finally {
  if (game) game.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
