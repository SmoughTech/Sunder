'use strict';
// Exercise the live Studio adapter and r128 shaders without starting a renderer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const T = require('three');
const fit = require('../Local/HD/fit-source.cjs');
const read = name => fs.readFileSync(require.resolve('../' + name), 'utf8');
const forms = fit('Djinn/forms.js', read('Djinn/forms.js'));
const Celestial = new Function('THREE', forms + ';return Celestial')(T);
const source = read('Local/HD/surfaces.js');
const texture = new T.Texture();

function joint() {
  const group = new T.Group();
  for (let i = 0; i < 2; i++) {
    const mat = Celestial.paint(0xffffff, i ? .2 : .73, i ? .83 : .05);
    mat.color.setRGB(.13 + .4 * i, .261, .78 - .6 * i);
    mat.map = texture;
    const part = Celestial.mesh(new T.PlaneGeometry(1, 2, i + 1, 1), mat, group);
    part.position.x = i * 3;
    part.rotation.x = i * .6;
    assert(!part.userData.liveSolid);
  }
  Celestial.merge(group);
  assert.equal(group.children.length, 2);
  assert(group.children.every(o => o.userData.liveSolid));
  return group;
}

const base = T.MeshStandardMaterial.prototype;
const original = Object.getOwnPropertyDescriptor(base, 'onBeforeCompile');
try {
  let calls = 0;
  // The game adds grain and snow to the standard material prototype.
  base.onBeforeCompile = function (sh) {
    calls++;
    sh.uniforms.gfxGrain = { value: this.userData.grain };
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n// grain vertex');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n// grain fragment');
  };
  const PlaySurfaces = new Function('THREE', source + ';return PlaySurfaces')(T);
  const root = new T.Group(), arm = joint(), hand = joint();
  root.add(arm);
  arm.add(hand);
  hand.position.y = 2;
  const [a, b] = arm.children;
  PlaySurfaces.batch(root);
  assert.equal(hand.parent, arm);
  assert.equal(hand.children.length, 1, 'hand remains independently animated');
  assert.equal(arm.children.length, 2);
  const mesh = arm.children.find(o => o.isMesh);
  const { geometry: geo, material: mat } = mesh;
  assert(mesh.castShadow && mesh.receiveShadow && mat.vertexColors);
  assert.equal(mat.color.getHex(), 0xffffff);
  assert.equal(mat.map, texture);
  assert.equal(mat.userData.grain, a.material.userData.grain);
  for (const key of ['position', 'normal', 'uv']) {
    const data = [a, b].flatMap(o => [...o.geometry.attributes[key].array]);
    assert.deepEqual([...geo.attributes[key].array], data, key);
  }
  const n = a.geometry.attributes.position.count;
  assert.deepEqual([...geo.index.array], [...a.geometry.index.array, ...Array.from(b.geometry.index.array, i => i + n)]);
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const m = (i < n ? a : b).material;
    const color = new T.Vector3().fromBufferAttribute(geo.attributes.color, i);
    const finish = new T.Vector2().fromBufferAttribute(geo.attributes.finish, i);
    assert.deepEqual(color.toArray(), m.color.toArray().map(Math.fround));
    assert.deepEqual(finish.toArray(), [m.roughness, m.metalness].map(Math.fround));
  }
  const { vertexShader, fragmentShader } = T.ShaderLib.standard;
  const sh = { uniforms: {}, vertexShader, fragmentShader };
  mat.onBeforeCompile(sh, {});
  assert.equal(calls, 1);
  assert.equal(sh.uniforms.gfxGrain.value, a.material.userData.grain);
  assert.match(sh.vertexShader, /grain vertex/);
  assert.match(sh.fragmentShader, /grain fragment/);
  assert.match(sh.vertexShader, /attribute vec2 finish;/);
  assert.match(sh.vertexShader, /vFinish\s*=\s*finish;/);
  for (const stage of [sh.vertexShader, sh.fragmentShader]) assert.match(stage, /varying vec2 vFinish;/);
  assert.match(sh.fragmentShader, /float roughnessFactor\s*=\s*vFinish\.x;/);
  assert.match(sh.fragmentShader, /float metalnessFactor\s*=\s*vFinish\.y;/);
  assert.doesNotMatch(sh.fragmentShader, /#include <(roughness|metalness)map_fragment>/);
  assert.match(sh.fragmentShader, /#include <color_fragment>/);
  assert.notEqual(mat.customProgramCacheKey(), a.material.customProgramCacheKey());

  const exclusions = {
    untagged: o => delete o.userData.liveSolid,
    moving: o => { o.userData.dynamic = true; },
    streaming: o => o.geometry.attributes.position.setUsage(T.DynamicDrawUsage),
    hidden: o => { o.visible = false; },
    transformed: o => { o.position.x = 1; },
    attachment: o => o.add(new T.Group()),
    transparent: o => { o.material.transparent = true; },
    shader: o => { o.material.onBeforeCompile = () => {}; },
    emissive: o => o.material.emissive.setHex(0xffaa00),
    texture: o => { o.material.map = new T.Texture(); },
    grain: o => { o.material.userData.grain = .9; },
    side: o => { o.material.side = T.DoubleSide; }
  };
  for (const [reason, change] of Object.entries(exclusions)) {
    const parts = joint(), [first, second] = parts.children;
    change(second);
    PlaySurfaces.batch(parts);
    assert(first.parent === parts && second.parent === parts && parts.children.length === 2, reason);
  }
  console.log('Rig batching preserved joint borders, indexed geometry, finishes, shader hooks and exclusions.');
} finally {
  if (original) Object.defineProperty(base, 'onBeforeCompile', original);
  else delete base.onBeforeCompile;
}
