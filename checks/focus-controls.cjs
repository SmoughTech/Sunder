'use strict';
// Exercise actual input edges, predictions, item panels and aim rendering in the packaged game.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

function replay() {
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  const packets = [], equip = { main: 'staff' };
  const c = G.player = new Character({ pos: new V3(), name: 'Test', team: 'player', isPlayer: true, race: 'human', equip });
  c.net = c.armed = true; c.snap(); c.syncJoints(); c.orient();
  Object.assign(Net, { connected: true, myId: 1, armed: true, localY: 2, sta: 100,
    ws: { readyState: 1, send(s) { packets.push(JSON.parse(s)); } },
    you: { equip, inv: [], st: 'active' } });
  Net.chars.set(1, { id: 1, c, look: { kind: 'player' } });
  G.uiFocus = G.invOpen = false;
  const click = (lPress, lDown, rDown = false) => {
    Object.assign(Input, { lPress, lDown, rDown });
    Net.queued = {}; playerActions(); return Net.queued;
  };
  const switchTo = id => {
    c.equip.main = equip.main = id;
    c.combat.st = 'idle';
    UI.refresh(); UI.tip(id);
    const tip = $('tip').textContent;
    check(!/undefined|NaN/.test(tip) && tip.includes(ITEMS[id].name), id + ' tooltip');
    return $('whint').textContent;
  };
  const reticle = () => {
    hudT = 1; updateHUD(0, 12);
    return $('reticle');
  };
  check(switchTo('staff').includes('ward'), 'staff ward hint');
  for (const dir of ['right','left','up','down']) {
    Input.dir = dir;
    c.combat.st = 'idle';
    const tap = click(true, false);
    check(tap.atk === dir && tap.rel && c.combat.st === 'windup' && c.combat.dir === dir, 'staff ' + dir);
    Input.dir = dir === 'left' ? 'right' : 'left';
    check(reticle().querySelector('.ar.on')?.classList.contains(dir), 'staff keeps committed direction');
    check(Math.abs(c.combat.dur - .3 / SH.WEAPONS.staff.speed) < 1e-6, 'staff prediction speed');
  }
  c.combat.st = 'idle';
  check(!click(true, true, true).atk && c.combat.st === 'idle', 'no staff swing while warding');
  MagicFx.bub.set(1, {});
  check(reticle().classList.contains('blk'), 'ward reticle');
  MagicFx.bub.clear();
  check(switchTo('crystal_ball').includes('10 m'), 'beam hint');
  MagicFx.beams.set(1, {});
  check(reticle().classList.contains('channel'), 'connected beam reticle');
  MagicFx.beams.clear();
  check(click(true, true).atk && !click(false, true).atk, 'one press while channeling');
  G.invOpen = true;
  check(click(false, true).rel, 'inventory releases the held beam');
  G.invOpen = false;
  click(true, true);
  dispatchEvent(new Event('blur'));
  check(packets.at(-1)?.rel && !Net.queued.atk && !Input.lDown, 'blur cannot leave a cast active');
  check(switchTo('wand').includes('RMB'), 'wand trajectory hint');
  click(true, true);
  BuildMode.on = true;
  check(click(false, true).rel, 'building releases the wand');
  BuildMode.on = false;
  c.yaw = 0; c.aim.set(0, 2, 50);
  SH.terrainH = () => 2; Col.clear();
  Input.rDown = true; Aim.update();
  check(Aim.line.visible && Aim.mark.visible && Aim.n > 10, 'wand trajectory');
  check(Aim.mark.position.z > SH.WEAPONS.wand.zero && Aim.mark.position.z < 30, 'distant shots land short');
  const p = Aim.line.geometry.attributes.position;
  check(p.getY(6) > p.getY(0) && p.getY(Aim.n - 1) < p.getY(0), 'rising and falling arc');
  Col.addBox({ x0: -2, x1: 2, y0: 2, h: 4, z0: 6, z1: 6.06 });
  Aim.update();
  check(Math.abs(Aim.mark.position.z - 6) < .001, 'thin wall clips wand preview');
  switchTo('wand_fire');
  Aim.update();
  check(Aim.line.visible && reticle().classList.contains('focus'), 'heirloom wand guide');
  Input.rDown = false; Aim.update();
  check(!Aim.line.visible && !Aim.mark.visible && !c.launchDir, 'preview clears on release');
  return 'Focus controls passed for four staff directions, ward, beam release, tooltips, arcing aim and walls.';
}

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? {executablePath: process.env.CHROME_EXE} : {channel: 'chrome'}),
    args: ['--disable-background-networking','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 640 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || path.join(__dirname, '../game/index.html'))).href);
    console.log(await page.evaluate(replay));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
