'use strict';
// node checks/melee-clock.cjs. Run the multiplayer frame and server combat
// clocks together without graphics, sockets, a world, or a wall clock.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const S = require('../shared/shared.js');
function source(file) {
  const text = fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
  return (start, end) => {
    const i = text.indexOf(start), j = text.indexOf(end, i + start.length);
    assert(i >= 0 && j > i, 'Review ' + file + ' near ' + start);
    return text.slice(i, j);
  };
}
const server = source('server/server.js'), net = source('client/src/c4_net.js');
const char = source('client/src/c3_char.js'), ui = source('client/src/c5_ui.js');
const harness = new vm.Script([
  server('const TICK =', 'const SEG_PIECE ='),
  'class HostFighter {', server('    get offW()', '    spend(n)'), '}',
  server('function startAttack(', 'function blocksAgainst('),
  server('function charRow(', 'function snapshot('),
  'function receive(c, m) {', server('if (m.atk && DIRS.includes', 'if (m.feint)'), '}',
  char('class Character {', 'function damageChar('),
  net('const SH = window.SHARED', '/* ---------- ground'),
  net('function setSail(', 'function standCandsC('),
  // The end of predict() sends queued clicks and releases at the input rate.
  'function transmit(c, dt) {', net('if (Net.localAtk > 0)', 'function deckPlace('),
  ui('function playerActions()', '/* ================= MAIN LOOP'),
  '({ HostFighter, startAttack, syncNetSwing, Character, Net, playerActions, transmit, receive, updateCombat, charRow, applyRow, TICK, SNAP_EVERY })'
].join('\n'), { filename: 'melee-clock-fixture.js' });

function check(fps, parity, lag) {
  const G = { time: 0 }, W = { clock: 0 }, Input = { dir: 'right' };
  const equip = { main: 'greatsword' }, w = S.WEAPONS.greatsword, noop = () => {};
  const actor = { id: 1, state: 'active', kind: 'player', client: {}, armed: true, equip,
    wid: equip.main, w, sta: 100, hp: 100, maxHp: 100, c: { st: 'idle', t: 0 }, kickT: -1, msg: noop, spend: noop };
  let acknowledged = 0;
  const api = harness.runInNewContext({
    S, W, G, Input, window: { SHARED: S }, DIRS: S.DIRS, STA: S.STA,
    ITEMS: { greatsword: { ...w, wtype: 'melee' } }, Level: { p: { mods: {} } },
    Build: {}, BuildMode: {}, lines: new Map(), performance: { now: () => G.time * 1000 },
    send(m) { api.receive(actor, m); acknowledged = m.seq; }, ringOf: noop, NO_RING: {}, unhide: noop,
    ev: noop, fishRelease: noop, resolveStrike: noop, hidden: noop, refreshTag: noop
  });
  const { Net, TICK, SNAP_EVERY } = api, dt = 1 / fps;
  const c = Object.assign(Object.create(api.Character.prototype), {
    id: 1, isPlayer: true, armed: true, equip, weaponObj: {}, state: 'active', alive: true,
    combat: { st: 'idle', dir: 'right', t: 0, dur: 0.3, hit: new Set() },
    vel: { set: noop }, aim: { set: noop }, pos: { x: 0, z: 0, set: noop }, setHidden: noop, setCarry: noop,
    springs: noop, pose: noop, effects: noop
  });
  const entry = { c, flagged: false };
  Object.assign(Net, { myId: 1, armed: true, you: { equip } });
  Net.chars.set(1, entry);
  const packets = [];
  let tick = 0, packet;
  // Repeat on the same player. A quick click can start and end between frames.
  for (const hold of [0.1, 0, 0.8, 0.1]) {
    const label = fps + ' fps, parity ' + parity + ', lag ' + lag + ' snapshots, hold ' + hold;
    const samples = { windup: new Set(), strike: new Set(), recover: new Set() };
    let last = -1;
    for (let i = 0; i < 2 * fps; i++) {
      G.time += dt;
      if (packet) {
        Net.ackSeen = packet.ack;
        api.applyRow(entry, packet.row, true);
        packet = null;
      }
      Input.lPress = i === 0;
      Input.lDown = i < hold * fps;
      api.playerActions();
      api.transmit(c, dt);
      c.netUpdate(dt);
      const { st, t, dur } = c.combat;
      if (Input.lDown) assert.equal(st, 'windup', label + ' released early');
      const phase = ['windup', 'strike', 'recover', 'idle'].indexOf(st);
      assert(phase >= 0, label + ' unexpected phase ' + st);
      const u = st === 'idle' ? 0 : Math.min(1, t / dur);
      assert(phase + u >= last - 1e-6, label + ' rewound at frame ' + i + ' (' + st + ')');
      last = phase + u;
      if (samples[st]) samples[st].add(u.toFixed(4));
      if ((i + 1) % Math.round(fps * TICK) === 0) {
        W.clock += TICK;
        api.updateCombat(actor, TICK);
        if (++tick % SNAP_EVERY === parity) {
          packets.push({ row: api.charRow(actor), ack: acknowledged });
          if (packets.length > lag) packet = packets.shift();
        }
      }
    }
    assert.equal(actor.c.st, 'idle', label + ' server missed release');
    assert.equal(c.combat.st, 'idle', label + ' client stuck after recovery');
    for (const [st, values] of Object.entries(samples)) {
      assert(values.size >= Math.ceil(0.11 * fps), label + ' only ' + values.size + ' distinct ' + st + ' poses');
    }
  }
  // A pending click may outlive the last idle packet. Once the server has
  // seen and refused it, the client must immediately stop predicting.
  actor.sta = 0;
  Input.lPress = true; Input.lDown = false;
  Net.sta = 100;
  api.playerActions();
  assert.equal(c.combat.st, 'windup');
  api.applyRow(entry, api.charRow(actor), true);
  assert.equal(c.combat.st, 'windup', 'Stale idle cancelled a new swing');
  api.transmit(c, 1 / 30);
  Net.ackSeen = acknowledged;
  api.applyRow(entry, api.charRow(actor), true);
  assert.equal(c.combat.st, 'idle', 'Ignored a rejected click');
  Net.sta = 0;
  api.playerActions();
  assert.equal(c.combat.st, 'idle', 'Predicted attack without stamina');

  // Spectators cannot see a release until it reaches them over the network.
  c.isPlayer = false;
  c.combat.st = 'windup'; c.combat.t = 0; c.combat.dur = 0.37;
  for (let i = 0; i < fps; i++) c.netUpdate(dt);
  assert.equal(c.combat.st, 'windup', 'Remote charge released by local mouse');
  actor.c.st = 'strike'; actor.c.t = 0; actor.c.dur = 0.17 / w.speed;
  api.applyRow(entry, api.charRow(actor), false);
  c.netUpdate(dt);
  assert.equal(c.combat.st, 'strike');
  assert(c.combat.t > 0);
  actor.c.st = 'stagger';
  api.applyRow(entry, api.charRow(actor), false);
  assert.equal(c.combat.st, 'stagger', 'A server interruption must cancel a swing');
}
// Use two differently paced weapons with the head and grip sizes reversed.
// Check prediction against the actual hand selected by the host before each ack.
function checkAssembly() {
  const G = { time: 10 }, W = { clock: 10 }, Input = { lPress: true, lDown: true, dir: 'left' };
  const equip = { main: 'steel_head_greatsword_spear_1h', off: 'steel_head_spear_hilt_1h' };
  const ITEMS = { ...S.ITEMS }, noop = () => {};
  for (const id of Object.values(equip)) ITEMS[id] = { ...ITEMS[id], ...S.WEAPONS[id], wtype: 'melee' };
  const api = harness.runInNewContext({
    S, W, G, Input, SHARED: S, window: { SHARED: S }, DIRS: S.DIRS, STA: S.STA, ITEMS, WEAPONS: S.WEAPONS,
    Build: {}, BuildMode: {}, lines: new Map(), performance: { now: () => G.time * 1000 },
    ringOf: noop, NO_RING: {}, unhide: noop, hidden: noop
  });
  const { Net } = api;
  const actor = Object.assign(new api.HostFighter(), { id: 1, state: 'active', kind: 'player', armed: true, equip,
    missing: new Set(), sta: 100, c: {}, spend: noop });
  const c = Object.assign(Object.create(api.Character.prototype), { isPlayer: true, armed: true, equip,
    weaponObj: {}, offObj: {}, state: 'active', combat: {}, missing: actor.missing });
  Object.assign(Net, { myId: 1, armed: true, you: { equip } });
  Net.chars.set(1, { c });
  for (const [pause, left] of [[0, false], [1, true], [1, false], [3, false]]) {
    W.clock = G.time += pause;
    c.combat.st = actor.c.st = 'idle';
    api.playerActions();
    assert(api.startAttack(actor, Input.dir));
    assert.equal(actor.wid, left ? equip.off : equip.main);
    assert.equal(c.atkLeft, left);
    assert.equal(c.combat.dur, actor.c.dur);
    Net.ackSeen = Net.seq = Net.attackSeq;
    api.syncNetSwing(c, 'windup', api.charRow(actor));
  }
  equip.off = 'steel_shield_round';
  assert(actor.hasShield());
  equip.main = 'steel_head_greatsword_axe_2h';
  assert(!actor.hasShield());
  equip.off = 'steel_head_spear_hilt_1h';
  assert(!actor.offW && !c.dualOff());
}
checkAssembly();
for (const fps of [30, 60, 120]) {
  for (const parity of [0, 1]) for (const lag of [0, 1, 2, 3, 4]) check(fps, parity, lag);
}
console.log('Greatsword clock passed: 120 swings at 30/60/120 fps, both snapshot phases, 0–267 ms delay, rejected inputs, remote holds and staggers.');
