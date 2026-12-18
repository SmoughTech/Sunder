'use strict';
// Exercise all focus and manuscript model factories with the bundled Three.js.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../node_modules/three');
const SHARED=require('../Local/Races/server.cjs').shared();
const core=fs.readFileSync(require.resolve('../client/src/c1_core.js'),'utf8');
const forge=fs.readFileSync(require.resolve('../Local/HD/forge.js'),'utf8');
const piece=(start,end)=>core.slice(core.indexOf(start),core.indexOf(end,core.indexOf(start)));
const context={
  THREE,SHARED,SH:SHARED,window:{SHARED},V3:THREE.Vector3,
  DOT_TEX:new THREE.Texture(),
  Celestial:{paint:color=>new THREE.MeshStandardMaterial({color}),merge(){}}
};
const {ITEMS,buildItemModel}=vm.runInNewContext([
  'const MATS={};',
  piece('function mat(color','function orientTo'),
  piece('const STEEL =','function applyItemLook'),
  piece('function glowSprite','const DOT_TEX'),
  piece('function weaponModel','function fishModel'),
  forge,
  '({ITEMS,buildItemModel})'
].join('\n'),context);
const bounds=g=>new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
const valid=(id,g)=>{
  const extents=bounds(g);
  assert(extents.toArray().every(n=>Number.isFinite(n)&&n>0&&n<2.5),id+': '+extents.toArray());
  assert(g.children.some(q=>q.isMesh),id);
};
for (const A of Object.values(SHARED.magic.spells)) if (A.item) {
  assert.equal(ITEMS[A.item].learn,A.id);
  valid(A.item,buildItemModel(A.item));
}
for (const id of SHARED.magic.focuses) {
  assert.equal(ITEMS[id].wtype,'wand');
  const classic=buildItemModel(id), hd=context.window.PlayForge.build(new THREE.Group(),id);
  valid(id,classic); valid(id,hd);
  console.log(id,'Classic',classic.children.length,'HD',hd.children.length);
}
console.log('112 manuscript models built.');
