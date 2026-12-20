'use strict';
// The real 30 Hz projectile loop, with a private save and no network port.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared();
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-broadside-'));
let game;
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { close() {} };
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'), log() {} });
  const d = game._debug, W = game.world;
  const player = { name: 'Gunner', race: 'human', ws: { readyState: 0 } };
  d.spawnPlayer(player);
  const c = W.chars.get(player.charId);
  const x = -500, z = 700;
  const b = d.spawnBoat('galleon', x, z, 0, c.name);
  d.deckBoard(c, b, 0, 2, -5.2);
  const target = d.spawnBoat('galleon', x + 26, z, 0, 'Rival');
  function shot(index, iron = false) {
    const first = W.events.length;
    d.fireBroadside(c, b, index, iron);
    const p = d.projs.at(-1);
    assert.equal(p.owner, c);
    assert.equal(p.ship, b.id);
    assert.equal(p.y, S.WL + S.GALLEON.deck[0] + 1);
    assert(W.events.slice(first).some(e => e.k === 'cannon' && e.ship === b.id && e.gun === index));
    assert(W.events.slice(first).some(e => e.k === 'proj' && e.id === p.id && e.o === c.id));
    for (let i = 0; i < 60 && d.projs.length; i++) d.stepProjectiles(1 / 30);
    assert.equal(d.projs.length, 0);
    const events = W.events.slice(first);
    assert.equal(events.filter(e => e.k === 'phit' && e.id === p.id).length, 1);
    assert.equal(b.hp, b.maxHp);
    return events;
  }
  let stone;
  for (const [index, [lx, lz]] of S.GALLEON.guns.entries()) {
    b.yaw = index * Math.PI / 2;
    const side = Math.sign(lx), co = Math.cos(b.yaw), sn = Math.sin(b.yaw);
    // Hit the forward hull, well outside the center-radius character test.
    target.x = x + side * co * 26 + sn * (lz - 9);
    target.z = z - side * sn * 26 + co * (lz - 9);
    target.yaw = b.yaw;
    const before = target.hp, iron = index % 2 === 1;
    const events = shot(index, iron);
    assert.equal(target.lastHit, c);
    assert(events.some(e => e.k === 'hit' && e.t === target.id && e.a === c.id));
    const loss = before - target.hp;
    if (iron) assert(loss > stone); else { assert(loss > 0); stone = loss; }
  }
  b.yaw = 0;
  Object.assign(target, { x: x + 38, z, yaw: 0 });
  const screen = d.spawnBoat('galleon', x + 17, z, 0, c.name), before = target.hp;
  shot(1);
  assert.equal(screen.hp, screen.maxHp);
  assert.equal(target.hp, before, 'a friendly hull blocks shots');
  screen.owner = 'Rival';
  shot(1);
  assert(screen.hp < screen.maxHp);
  assert.equal(target.hp, before, 'one impact only');
  screen.z += 25;
  const npc = d.spawnNpc('guard', x + 23, z + S.GALLEON.guns[1][1]);
  npc.y = S.WL + 1.45;
  shot(1);
  assert.equal(npc.lastHit, c);
  assert.equal(target.hp, before, 'a character in the line of fire blocks the shot');
  assert(shot(0).some(e => e.k === 'splash'), 'open-water miss');
  const dinghy = d.spawnBoat('rowboat', x - 52, z + S.GALLEON.guns[0][1], Math.PI / 2, 'Rival');
  shot(0);
  assert(dinghy.hp < dinghy.maxHp, 'a descending shot can hit a low rowboat');

  // A fortress cannon has no ship or gunner and uses its original damage.
  dinghy.hp = dinghy.maxHp;
  d.projs.push({ id: -1, type: 'cannon', owner: null, x: dinghy.x - 1, y: S.WL + .6, z: dinghy.z,
    vx: 34, vy: 0, vz: 0, g: 9.8, life: 5, dmg: 45 });
  d.stepProjectiles(1 / 30);
  assert.equal(d.projs.length, 0);
  assert(dinghy.maxHp - dinghy.hp >= 38 && dinghy.maxHp - dinghy.hp <= 52, 'fortress shot damage');
  assert.equal(dinghy.lastHit, null);
  console.log('Broadside checks passed for all four mounts, rotated hulls, shot weights, crew, attribution, interception and water.');
} finally {
  if (game) game.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
