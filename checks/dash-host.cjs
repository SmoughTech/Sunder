'use strict';
// Run the real multiplayer input handler and 30 Hz simulation without a port or player save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const http = require('node:http'), { EventEmitter } = require('node:events');
const ws = require('node:module').createRequire(require.resolve('../server/server.js'))('ws');
const runtime = require('../Local/Races/server.cjs'), S = runtime.shared(), Q = S.QUICK_STEP;
const { createServer } = http, { WebSocketServer } = ws;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunder-dash-'));
const errors = [];
let listener, game;
try {
  http.createServer = () => Object.assign(new EventEmitter(), { listen(port, ready) { ready(); }, close() {} });
  ws.WebSocketServer = class extends EventEmitter { constructor() { super(); listener = this; } close() {} };
  game = runtime.load().start({ port: 0, seed: 6244, save: path.join(dir, 'world.json'),
    log(...args) { if (/error|failed/i.test(args[0])) errors.push(args.join(' ')); } });
  const socket = Object.assign(new EventEmitter(), { readyState: 1, send() {} });
  listener.emit('connection', socket, { headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  const send = m => socket.emit('message', JSON.stringify(m));
  const name = 'Stepper';
  send({ t: 'hello', acct: 'SunderDashHostFixture', protocol: S.PROTOCOL });
  send({ t: 'create', name, race: 'human', cls: 'fighter' });
  send({ t: 'play', name });
  const c = [...game.world.chars.values()].find(o => o.name === name && o.client);
  assert(c?.alive);
  let flags;
  socket.send = data => {
    const packet = JSON.parse(data);
    if (packet.t === 's') flags = packet.c.find(row => row[0] === c.id)[14];
  };
  let seq = 0;
  const input = m => send({ t: 'in', seq: ++seq, ...m });
  const step = (quickStep = [1, 0]) => input({ quickStep });
  const tick = (n = 1) => { for (let i = 0; i < n; i++) game._debug.tick(); };
  const ready = () => tick(Math.ceil(30 * Q.cooldown) + 1);
  const x = -400, z = -200, height = S.terrainH(x, z);
  function reset() {
    Object.assign(c, { x, z, y: height, gy: height, onGround: true, vx: 0, vy: 0, vz: 0, sta: S.STA.max });
    input({});
  }
  function deny(props, dir) {
    const previous = Object.fromEntries(Object.keys(props).map(k => [k, c[k]]));
    Object.assign(c, props);
    const { sta, dash } = c;
    step(dir);
    assert.equal(c.dash, dash, JSON.stringify([props, dir]));
    assert.equal(c.sta, sta, 'rejected input spent stamina');
    Object.assign(c, previous);
  }
  reset();
  for (const dir of [true, [], [0, 0], [1, 1], [0, 1, 0], [null, 1], ['Infinity', 0]]) deny({}, dir);
  assert(S.waterDepth(x, 185) > S.SWIM_DEPTH);
  for (const props of [
    { sta: Q.cost - 1 }, { onGround: false, y: height + 1 }, { z: 185, y: S.swimY(), swim: true },
    { mount: 1 }, { deck: { id: 1 } }, { climb: {} }, { frozenT: 1 }, { missing: new Set(['shinL']) },
    { carry: { type: 'log', n: 1 } }, { carry: { type: 'berry_bush' } }, { roll: {} }, { dash: { sp: 15 } }
  ]) deny(props);

  for (const [dx, dz] of [[0, -1], [-1, 0], [0, 1], [1, 0]]) {
    reset(); step([dx, dz]);
    assert(c.dash?.quick && !c.dash.hit && !c.dash.dmg && !c.roll, 'a movement dash has no attack or roll');
    assert.equal(c.sta, S.STA.max - Q.cost);
    deny({}, [-dx, -dz]);
    input({ roll: [dx, dz], jump: 1 });
    assert(!c.roll && !c.vy, 'cannot stack jump or roll with a dash');
    const speeds = [];
    while (c.dash && speeds.length <= Math.ceil(30 * Q.dur)) {
      const px = c.x, pz = c.z;
      tick(); speeds.push(Math.hypot(c.x - px, c.z - pz));
      if (speeds.length === 2) assert(flags & Q.flag, 'snapshot marks the active dash');
    }
    assert(!c.dash && speeds.at(-1) < Math.max(...speeds), 'dash tapers and ends');
    deny({}); // Cooldown still applies once movement finishes.
    tick(3);
    assert(!(flags & Q.flag), 'snapshot clears the dash');
    assert(Math.hypot(c.x - x - Q.dist * dx, c.z - z - Q.dist * dz) < .01, 'fixed distance without drift');
    assert(Math.hypot(c.vx, c.vz) < .01);
    input({ mx: -dz, mz: dx }); tick(2);
    assert(c.vz * dx - c.vx * dz > 0, 'normal steering resumes');
    input({}); ready();
  }

  reset();
  game._debug.addStruct({ type: 'log_wall', x, y: height, z: z + 1.2, rot: 0, built: true, owner: name });
  step([0, 1]); tick(3);
  assert(c.dash?.quick);
  const hp = c.hp;
  game._debug.hurt(c, null, { dmg: 4, kind: 'blunt', dx: 0, dz: 1, knock: 0, dism: 0, seg: 'torso' });
  assert(c.hp < hp, 'dash grants no invulnerability');
  tick(6);
  assert(c.z > z && c.z <= z + 1.2 - c.rad, 'dash stops against a thin wall');
  assert.deepEqual(errors, []);
  console.log('Quick step passed: four directions, taper, steering, cooldown, stamina, denied states, damage and walls.');
} finally {
  game?.stop();
  http.createServer = createServer; ws.WebSocketServer = WebSocketServer;
  fs.rmSync(dir, { recursive: true, force: true });
}
