'use strict';
// Exercise the shipped keyboard handlers, prediction and input packets.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' }),
    args: ['--disable-background-networking', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 640 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../game/index.html')).href);
    await page.evaluate(() => {
      const check = (b, msg) => { if (!b) throw Error(msg); };
      const Q = SH.QUICK_STEP, sent = [];
      const c = G.player = new Character({ pos: new V3(), name: 'Runner', team: 'player', isPlayer: true, race: 'frogfolk', equip: {} });
      c.net = true;
      const e = { id: 1, c, look: { kind: 'player' }, flagged: false };
      Net.myId = 1; Net.connected = true; Net.chars.set(1, e);
      Net.you = { st: 'active', inv: [], equip: {} };
      Net.ws = { readyState: 1, send: s => sent.push(JSON.parse(s)) };
      SH.terrainH = SH.supportAt = () => 5;
      SH.waterDepth = () => 0; SH.steepAt = () => false;
      camera.position.set(0, 12, 7); camera.lookAt(0, 5, 0);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      let ms = 1000;
      function key(code, down = true, repeat = false, target = window) {
        const event = new KeyboardEvent(down ? 'keydown' : 'keyup', { code, repeat, bubbles: true });
        Object.defineProperty(event, 'timeStamp', { value: ms });
        target.dispatchEvent(event); ms += 30;
      }
      function tap(k) { key(k); key(k, false); }
      function reset() {
        cancelQuickStep(); sent.length = 0;
        G.camYaw = 0; G.uiFocus = G.invOpen = false;
        Input.keys = {}; Input.pressed = {};
        Object.assign(Net, { quickReady: 0, hist: [], queued: {}, sendT: 0, sta: SH.STA.max, localY: 5,
          localVy: 0, ground: 5, onGround: true, swim: false, auto: null, roll: null, dash: null });
        c.pos.set(0, 0, 0); c.vel.set(0, 0, 0); c.rollU = -1;
      }
      const dirs = { KeyW: [0,-1], KeyA: [-1,0], KeyS: [0,1], KeyD: [1,0] };
      for (const fps of [20, 30, 60, 120]) for (const yaw of [0, Math.PI / 2, -.72]) {
        for (const [code, [x, z]] of Object.entries(dirs)) {
          reset(); G.camYaw = yaw; Net.auto = { x: 1, z: 0 };
          tap(code); tap(code);
          check(Net.quickStep && !Net.auto && Net.sta === SH.STA.max - Q.cost, 'immediate dash ' + code);
          for (let n = 0; n < fps / 3; n++) predict(1 / fps);
          const dx = x * Math.cos(yaw) + z * Math.sin(yaw), dz = z * Math.cos(yaw) - x * Math.sin(yaw);
          const packets = sent.filter(p => p.quickStep);
          check(packets.length === 1 && Math.hypot(packets[0].quickStep[0]-dx, packets[0].quickStep[1]-dz) < .001, 'one packet');
          check(Math.hypot(c.pos.x - dx * Q.dist, c.pos.z - dz * Q.dist) < .001, code + ' at ' + fps + ' fps');
          check(!Net.quickStep && c.vel.length() === 0 && c.rollU < 0, 'no slide or roll');
          tap(code); tap(code); check(!Net.quickStep, 'cooldown');
        }
      }
      reset(); key('KeyW'); key('KeyW', true, true); key('KeyW', true, true);
      check(!Net.quickStep, 'held key'); predict(.03); check(c.pos.z < 0, 'ordinary walking');
      reset(); tap('KeyD'); ms += Q.tap * 1000; tap('KeyD'); check(!Net.quickStep, 'slow press');
      reset(); tap('KeyS'); tap('KeyA'); check(!Net.quickStep, 'different keys');
      reset(); tap('KeyW'); window.dispatchEvent(new Event('blur')); tap('KeyW'); check(!Net.quickStep, 'blur');
      reset(); G.uiFocus = true; tap('KeyD'); tap('KeyD'); check(!Net.quickStep, 'chat');
      reset(); G.invOpen = true; tap('KeyD'); tap('KeyD'); check(!Net.quickStep, 'inventory');
      reset(); Net.sta = Q.cost - 1; tap('KeyS'); tap('KeyS'); check(!Net.quickStep, 'stamina');
      reset(); key('KeyW'); tap('KeyA'); tap('KeyA'); check(Net.quickStep?.dx === -1 && !Net.quickStep.dz, 'strafe');
      reset(); tap('KeyA'); key('KeyA');
      for (let i = 0; i < 12; i++) predict(1/60);
      check(!Net.quickStep && c.vel.x <= -2.49 && c.pos.x < -Q.dist, 'hold second press to keep walking');
      key('KeyA', false);
      reset(); Keys.set('up', 'KeyO'); tap('KeyO'); tap('KeyO');
      check(Net.quickStep?.dz === -1, 'rebound movement'); Keys.reset();
      reset(); tap('KeyD'); tap('KeyD');
      for (let i = 0; i < 7; i++) predict(1 / 30);
      const row = Array(28).fill(0);
      Object.assign(row, { 0: 1, 1: .6, 4: 16, 12: 100, 14: Q.flag, 15: -1, 16: 5, 17: -1, 19: 5, 20: -1, 21: -1 });
      applyRow(e, row, true); reconcile(row, sent[0].seq); predict(.03);
      check(Math.abs(c.pos.x - Q.dist) < .001 && !c.vel.x, 'late snapshot replayed a dash');
      reset(); tap('KeyD'); tap('KeyD'); predict(1/30);
      Net.ackSeen = sent[0].seq; row[1] = row[4] = row[14] = 0;
      applyRow(e, row, true); check(!Net.quickStep, 'server denial');
      reset(); Col.addBox({ x0: -1, x1: 1, z0: .55, z1: .6, y0: 5, h: 3 });
      tap('KeyS'); tap('KeyS'); for (let i = 0; i < 6; i++) predict(.05);
      check(c.pos.z > 0 && c.pos.z <= .251, 'thin wall at low frame rate');
    });
    assert.deepEqual(errors, []);
    console.log('Dash input, 48 direction/camera/FPS combinations, rebind, cooldown, delayed snapshots and wall sweep passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
