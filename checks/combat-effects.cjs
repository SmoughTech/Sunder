'use strict';
// node checks/combat-effects.cjs. Exercise the real r128 attribute uploader
// against a recording GL stub, without drawing or requiring a graphics device.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('three'), V3 = THREE.Vector3;
const source = file => fs.readFileSync(path.join(__dirname, '../client/src', file), 'utf8');
const core = source('c1_core.js');
const effects = core.slice(core.indexOf('const GEOS ='), core.indexOf('/* orientation:')) +
  source('c2_fx.js').split('/* ================= SKELETON')[0] +
  '\n({ Blood, FXB, FXS, Debris, GEOS })';
const uploader = fs.readFileSync(require.resolve('three/src/renderers/webgl/WebGLAttributes.js'), 'utf8');
const WebGLAttributes = vm.runInNewContext(uploader.split('export {')[0] + '\nWebGLAttributes', { Float32Array });

for (const isWebGL2 of [false, true]) {
  const scene = new THREE.Scene(), Preload = { entering: true };
  const { Blood, FXB, FXS, Debris, GEOS } = vm.runInNewContext(effects, {
    THREE, V3, scene, Preload, Float32Array, DOT_TEX: null, GH: () => 0,
    SHARED: { WL: 1 }, rand: (a, b) => (a + b) / 2
  });
  const blood = scene.children.find(o => o.isInstancedMesh && !o.instanceColor);
  const objects = [blood, FXB.pts, FXS.pts];
  const attributes = [[blood.instanceMatrix], ...[FXB, FXS].map(f => [f.geo.attributes.position, f.geo.attributes.color])];
  const versions = () => attributes.flat().map(a => a.version);
  const transferred = [];
  const gpu = WebGLAttributes({
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {},
    bufferSubData(type, offset, data, start = 0, count = data.length) {
      assert.equal(offset, 0); assert.equal(start, 0);
      transferred.push(count * data.BYTES_PER_ELEMENT);
    }
  }, { isWebGL2 });
  const step = dt => { Blood.update(dt); FXB.update(dt); FXS.update(dt); };
  function draw(expected) {
    for (const [i, object] of objects.entries()) {
      if (object.visible) for (const attr of attributes[i]) gpu.update(attr, 1);
    }
    assert.deepEqual(transferred.splice(0), expected);
  }
  step(0);
  assert(objects.every(o => o.visible && !o.frustumCulled));
  draw([]); // Initial buffer allocation during world entry.
  Preload.entering = false;
  step(.01); assert(objects.every(o => !o.visible)); draw([]);
  assert.deepEqual(versions(), [0, 0, 0, 0, 0]);

  const p = new V3(3, 10, 7);
  Blood.burst(p, null, 4, 0);
  FXB.spawn(p, 0, 0, 0, 0xff0000, .1);
  FXB.spawn(new V3(9, 10, 7), 0, 0, 0, 0x00ff00, 1);
  FXS.spawn(p, 0, 0, 0, 0xffffff, .1);
  step(.01); assert(objects.every(o => o.visible)); draw([256, 24, 24, 12, 12]);
  step(.01); draw([256, 24, 24, 12, 12]); // r128 resets the ranges after each upload.
  step(.05); // No draw while a full-screen panel is open.
  step(.05); draw([256, 12, 12]);
  assert.equal(FXB.geo.drawRange.count, 1); assert.equal(FXB.pos[0], 9);
  assert.equal(FXB.col[0], 0); assert(FXB.col[1] > 0);
  assert.equal(FXS.geo.drawRange.count, 0); assert(!FXS.pts.visible);
  step(1); draw([]); assert(objects.every(o => !o.visible)); assert.equal(blood.count, 0);
  const idle = versions(); step(.01); draw([]); assert.deepEqual(versions(), idle);
  Blood.burst(p, null, 2, 0);
  FXS.burst(p, 4, 0, 0xffffff, .1); step(.01); draw([128, 48, 48]);
  Blood.clear(); assert(!blood.visible); assert.equal(blood.count, 0);
  step(.2); draw([]);

  for (let i = 1; i <= 310; i++) Debris.add(p, p, null, i / 1000, blood.material);
  assert.equal(Debris.list.length, 300);
  assert.equal(Object.keys(GEOS).length, 1);
  assert(Debris.list.every(m => m.geometry === blood.geometry && m.scale.x === 2 * m.userData.r));
}

// Repeated 'you' packets should only update the dynamic part of the HUD.
let builds = 0, now = 0;
const Keys = { label: k => k, ver: 1 }, Lane = { side: false };
const bar = {
  classList: { add() {}, remove() {} }, dataset: {}, children: [],
  set innerHTML(html) {
    builds++; this.html = html;
    this.children = html.match(/<button\b/g).map(() => ({
      classList: { toggle() {} }, cover: { style: {} }, label: {},
      querySelector(q) { return q === '.cdv' ? this.cover : this.label; }
    }));
  }
};
const Abil = vm.runInNewContext(source('c7_level.js').split('\nsetInterval(')[0] + '\nAbil', {
  Net: { you: {} }, Keys, Lane, $: () => bar, escH: String,
  performance: { now: () => now }, SH: { GALAXY: { col: {} }, CLASSES: {}, ABIL: { consume: { name: 'Consume', cd: 10 } } }
});
const packet = (left, blood = 1) => Abil.onYou({ blood, ab: [null, ['consume', left], null, null, null] });
packet(9);
for (let i = 1; i <= 15; i++) { now = 1000 * i / 15; packet(9 - i / 15); }
assert.equal(builds, 1);
assert.equal(bar.children[2].label.textContent, '8');
now += 1000; Abil.render(false); assert.equal(bar.children[2].label.textContent, '7');
packet(7, 2); assert.match(bar.html, /x2</); assert.equal(builds, 2);
Keys.ver++; packet(6, 2); assert.equal(builds, 3);
Lane.side = true; Abil.onYou({ blood: 2 }); assert.equal(builds, 3);
Lane.side = false; Abil.render(false); assert.equal(builds, 4); assert(!bar.html.includes('Consume'));
console.log('Combat effects, expiry, debris geometry and ability HUD passed.');
