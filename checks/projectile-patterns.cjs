'use strict';
// Exercise the real projectile events and r128 geometry without a game server.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('three');
const read = file => fs.readFileSync(path.join(__dirname, '../client/src', file), 'utf8');
const core = read('c1_core.js'), town = read('c4c_town.js'), effects = read('c2_fx.js');
const scene = new THREE.Scene(), G = { stuck: [], time: 0 }, Preload = { entering: true };
const GH = (x, z) => x * .25 + z;
let twangs = 0;
const Shots = vm.runInNewContext([
  core.slice(core.indexOf('function mat(color'), core.indexOf('/* two-bone IK')),
  core.slice(core.indexOf('function arrowMesh'), core.indexOf('const DOT_TEX')),
  effects.slice(0, effects.indexOf('const Blood')),
  town.slice(town.indexOf('const ShotBatch')), 'Shots'
].join('\n'), {
  THREE, scene, G, Preload, GH, V3: THREE.Vector3, UP: new THREE.Vector3(0, 1, 0),
  MATS: {}, DOT_TEX: null, DSTEEL: 0x556677, SFX: { twang() { twangs++; } },
  Net: { chars: new Map([[1, { c: { joints: {} } }]]) }
});
const shot = (id, opts = {}) => Shots.spawn({
  type: 'spark', id, o: 1, x: 5, y: 4, z: -2, vx: 8, vy: 0, vz: 0, g: 0, life: 2,
  pattern: ['spiral', 'fan', 'pulse'][id % 3], ...opts
});
const hit = id => Shots.hit({ id, gone: 1 });
const [batch] = scene.children;
assert(batch.geometry.isInstancedBufferGeometry);
Shots.step(0);
assert(batch.visible && !batch.frustumCulled && !batch.material.depthWrite);
assert.equal(batch.geometry.instanceCount, 0);
Preload.entering = false;
for (let i = 0; i < 60; ++i) shot(i);
Shots.step(.125);
assert.equal(scene.children.length, 1);
assert.equal(batch.geometry.instanceCount, 60);
const { centerFloor, tailKind } = batch.geometry.attributes;
assert.deepEqual([...centerFloor.array.slice(0, 4)], [6, 4, -2, GH(6, -2)]);
assert.deepEqual([3, 7, 11].map(i => tailKind.array[i]), [1, 2, 3]);
assert(tailKind.array[0] > 0 && tailKind.array[0] < 1);
assert.equal(centerFloor.updateRange.count, 60 * 4);
assert.equal(tailKind.updateRange.count, 60 * 4);
let disposed = 0;
batch.geometry.addEventListener('dispose', () => disposed++);
for (let i = 60; i < 180; ++i) shot(i);
Shots.step(.125);
assert.equal(disposed, 1);
assert.equal(scene.children.length, 1);
assert.equal(batch.geometry.instanceCount, 180);
assert.equal(batch.geometry.attributes.centerFloor.array[0], 7);
for (let i = 0; i < 180; i += 2) hit(i);
Shots.step(.125);
assert.equal(batch.geometry.instanceCount, 90);
assert.equal(batch.geometry.attributes.tailKind.array[3], 2);
Shots.step(2);
assert.equal(Shots.map.size, 0);
assert.equal(batch.geometry.instanceCount, 0);
assert(!batch.visible);

shot(1, { type: 'boulder', thrown: true, g: 8 });
shot(2, { type: 'arrow', thrown: true });
Shots.step(.125);
assert.equal(twangs, 0);
const stone = Shots.map.get(1).mesh, spear = Shots.map.get(2).mesh;
assert(stone.geometry.parameters.radius < .15);
assert.equal(stone.position.y, 3.875);
assert(new THREE.Box3().setFromObject(spear).getSize(new THREE.Vector3()).x > 1.2);
assert.equal(batch.geometry.instanceCount, 2);
hit(1); hit(2);
assert(!stone.parent && !spear.parent && !G.stuck.length);
shot(1, { type: 'boulder', thrown: true });
assert.equal(Shots.map.get(1).mesh.geometry, stone.geometry);
shot(1); // Repeated ID retires the old mesh.
assert.equal(scene.children.length, 1);
Shots.step(.1);
Shots.clear();
assert(!batch.visible && !batch.geometry.instanceCount && !Shots.map.size);

// Legacy boulders, spark sprites and ordinary arrows keep their models.
shot(3, { type: 'boulder' });
shot(4, { pattern: undefined });
shot(5, { type: 'arrow' });
Shots.step(.125);
assert.equal(Shots.map.get(3).mesh.children[0].geometry.parameters.radius, .55);
assert(Shots.map.get(4).mesh.children[1].isSprite);
assert.equal(twangs, 1);
assert(!batch.visible);
Shots.clear();
assert.equal(scene.children.length, 1);
console.log('Projectile batches, expiry, thrown weapons and legacy shots passed.');
