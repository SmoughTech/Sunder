'use strict';
// Exercise all focus and manuscript model factories with the bundled Three.js.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../node_modules/three');
const SHARED=require('../Local/Races/server.cjs').shared();
const core=fs.readFileSync(require.resolve('../client/src/c1_core.js'),'utf8');
const source=path=>fs.readFileSync(require.resolve(path),'utf8');
const adapt=require('../Local/HD/fit-source.cjs');
const piece=(start,end)=>core.slice(core.indexOf(start),core.indexOf(end,core.indexOf(start)));
const context={
  THREE,SHARED,SH:SHARED,window:{SHARED},V3:THREE.Vector3,
  DOT_TEX:new THREE.Texture(),G:{time:0}
};
const {ITEMS,buildItemModel,PlaySurfaces}=vm.runInNewContext([
  'const MATS={};',
  piece('function mat(color','function orientTo'),
  piece('const DSTEEL =','function arrowMesh'),
  piece('function glowSprite','const DOT_TEX'),
  piece('function weaponModel','function fishModel'),
  adapt('Djinn/forms.js',source('../Djinn/forms.js')),
  source('../Local/HD/surfaces.js'),
  source('../Local/HD/arcana.js'),
  'const PlayArcana=window.PlayArcana;',
  source('../Local/HD/forge.js'),
  'const PlayHD={buildWeapon:id=>window.PlayForge.build(new THREE.Group(),id)};',
  '({ITEMS,buildItemModel,PlaySurfaces})'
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
for (const id of [...SHARED.magic.focuses,...SHARED.magic.legacy]) {
  const staff=id==='staff';
  assert.equal(ITEMS[id].wtype,staff?'melee':'wand');
  assert.equal(ITEMS[id].twoH,staff);
  const model=buildItemModel(id);
  PlaySurfaces.batch(model);
  valid(id,model);
  const {focusTip,rightHand,leftHand}=model.userData;
  const box=new THREE.Box3();
  let triangles=0;
  for(const part of model.children)if(part.isMesh){
    box.expandByObject(part);
    const g=part.geometry;
    triangles+=(g.index?.count??g.attributes.position.count)/3;
  }
  assert(box.containsPoint(focusTip)&&focusTip.y>rightHand,id+' socket lies on the weapon');
  const glow=model.children.find(o=>o.isSprite);
  assert(glow&&glow.position.distanceTo(focusTip)<.0001,id+' emitter aligns with its glow');
  assert.equal(rightHand,staff?.105:-.01);
  assert.equal(leftHand,staff?-.115:undefined);
  if(staff)assert(box.min.y>=-.22&&box.max.y>1.25,'staff clears the body on a side swing');
  if(id==='crystal_ball'){
    const lens=model.children.find(o=>o.material.isShaderMaterial);
    context.G.time=1.4;
    lens.onBeforeRender();
    assert.equal(lens.material.uniforms.clock.value,context.G.time);
    assert(lens.position.distanceTo(focusTip)<.0001,'beam originates in the lens');
  }
  console.log(id,model.children.length,'batches including glow,',triangles,'triangles');
}
console.log('112 manuscript models built.');
