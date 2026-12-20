'use strict';
// Exercise stockpile meshes and the real wolf rig without a window or GPU.
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const THREE = require('three'), V3 = THREE.Vector3;
const SH = require('../Local/Races/server.cjs').shared();
const read = file => fs.readFileSync(require.resolve('../' + file), 'utf8').replace(/\r\n/g, '\n');
const core = read('client/src/c1_core.js');
function section(src, start, end) {
  const i = src.indexOf(start), j = src.indexOf(end, i);
  assert(i >= 0 && j > i, start);
  return src.slice(i, j);
}
const G = { time: 1, camTarget: new V3(), player: { pos: new V3() } };
const camera = new THREE.PerspectiveCamera(55, 1, .1, 100);
const Structs = { map: new Map() };
const { structModel, disposeMerged, KeepFurnish, Pens, Beast, Wildlife } = vm.runInNewContext([
  section(core, 'const rand =', 'const DIRS ='),
  section(core, 'const MATS =', 'const _d1 ='),
  section(core, 'function resourceModel(', 'function buildItemModel('),
  'const GX = {' + section(read('client/src/c1b_gfx.js'), 'rng(seed)', '\n') + '};',
  section(read('client/src/c4b_build.js'), 'function structModel(', 'function foldObj('),
  section(read('client/src/c2_fx.js'), 'const JOINTS =', ';') + ';',
  read('client/src/c3b_beast.js'),
  section(read('client/src/c5_ui.js'), 'const Pens =', '\n};') + '\n};',
  read('Local/Environment/Settlements/craft.js'),
  read('Local/Environment/Keep/furnish.js'),
  ...['stride', 'legs', 'canids', 'install'].map(name => read('Local/Environment/Wild/' + name + '.js')),
  '({structModel,disposeMerged,KeepFurnish,Pens,Beast,Wildlife})'
].join('\n'), {
  console, THREE, V3, SH, SHARED: SH, ITEMS: SH.ITEMS, G, camera, Structs,
  me: () => G.player, scene: new THREE.Scene(), GH: () => 0, Character: class {},
  WildHorse: {}, WildHerd: {}, WildFarm: {}, WildProwl: {}, WildSigns: { step() {}, update() {} }
});

const stock = inv => structModel('stockpile', false, 1, { inv });
assert.equal(stock({}).children.length, 3);
assert.equal(stock({ seed_wheat: 99 }).children.length, 3);
const full = stock({ branch: 54 });
assert.equal(full.children.length, 4);
const view = KeepFurnish.make({ type: 'stockpile', built: true, obj: full }, { inv: { branch: 54 } }, 1);
assert.equal(view.keep.length, 1);
assert.equal(view.keep[0], full.children[3]);
view.dispose();
const cargo = [];
full.children[3].traverse(o => { if (o.isMesh) cargo.push(o); });
assert.equal(cargo.length, 1);
const mesh = cargo[0];
assert(mesh.castShadow && mesh.receiveShadow && mesh.geometry.attributes.color);
assert(mesh.geometry.boundingBox.min.x < -.9 && mesh.geometry.boundingBox.max.x > .9);
let freed = 0;
mesh.geometry.addEventListener('dispose', () => freed++);
disposeMerged(full);
assert.equal(freed, 1);

const kennel = { id: 12, type: 'kennel', built: true, x: 0, z: 0, rot: 0, pen: { an: [['m', 1]] } };
Structs.map.set(kennel.id, kennel);
Pens.sync(kennel);
camera.position.set(0, 1, 10);
const wild = new Beast({ sp: 'wolf', seed: 7 });
function frame(away) {
  G.time += 1 / 60;
  Pens.update(1 / 60);
  wild.netUpdate(1 / 60);
  // In the client, updateCamera runs after the beasts move.
  camera.lookAt(0, 1, away ? 20 : 0);
  Wildlife.update();
  assert.equal(Wildlife.status().errors, 0);
  assert.equal(Wildlife.frame(wild).time, G.time, 'combat wolf keeps updating');
}
frame(false);
const wolf = Pens.list.get(kennel.id).beasts[0].b;
for (let i = 0; i < 10; ++i) {
  frame(false);
  assert.equal(Wildlife.frame(wolf).time, G.time);
}
let offscreen = 0;
for (let i = 0; i < 60; ++i) {
  frame(true);
  if (Wildlife.frame(wolf).time === G.time) offscreen++;
  assert(wolf.root.visible && wolf.root.position.x === wolf.pos.x);
}
assert(offscreen > 0 && offscreen < 20, 'offscreen pose rate');
frame(true);
frame(false);
assert.equal(Wildlife.frame(wolf).time, G.time, 'camera snap restores the pose immediately');
Structs.map.clear();
frame(false);
assert.equal(Wildlife.frame(wolf), null);
wild.dispose();
assert.equal(Wildlife.status().active, 0);
console.log('Stockpile cargo merged and freed. Pen poses in 60 offscreen frames:', offscreen);
