'use strict';
// node checks/hand-detail.cjs. Exercise the actual Studio hand assets and
// gameplay detail changes in memory, without opening a window or renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('three'),fit=require('../Local/HD/fit-source.cjs'),SH=require('../shared/shared.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const canvas=new Proxy({},{get:()=>()=>canvas});
const document={createElement:()=>({getContext:()=>canvas})};
let code=read('Djinn/forms.js');
for(const [file,name] of Object.entries({'hand-art':'HandArt','hand-mesh':'HandMesh',hands:'StudioHands',
  'hd-kit':'HDKit',wardrobe:'Wardrobe',slots:'Slots'})){
  const f='Studio/'+file+'.js';
  code+='\n'+fit(f,read(f))+'\nconst '+name+'=window.'+name+';\n';
}
const {StudioHands,PlayHandDetail}=new Function('THREE','window','document','GX','SH','ITEMS','StudioHelms',
  code+read('Local/HD/hand-detail.js')+'\nreturn {StudioHands,PlayHandDetail};')(
  T,{},document,{rng:()=>()=>.5},SH,SH.ITEMS,{name:id=>id});

function visible(hand){
  const meshes=[];
  hand.root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)});
  return meshes;
}
function triangles(meshes){
  return meshes.reduce((n,{geometry:g})=>{
    const len=(g.index??g.attributes.position).count;
    return n+Math.min(g.drawRange.count,len-g.drawRange.start)/3;
  },0);
}
function silhouette(hand){
  const found=visible(hand).filter(o=>o.name==='Hand silhouette');
  assert.equal(found.length,1);
  const g=found[0].geometry,{position:p,normal:n,color:c}=g.attributes;
  assert(p.count>0&&p.count===n.count);
  assert(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite));
  assert(c.count===p.count&&c.array.every(Number.isFinite));
  assert(n.array.some(v=>Math.abs(v)>.5),'Missing shading normals');
  if(g.index)assert(g.index.array.every(i=>i<p.count),'Invalid hand index');
  return g;
}
function checkTips(reference,g){
  // Full-detail fingertip positions are in millimetres in the hand frame.
  // Ensure each has a distinct corresponding vertex on the open silhouette.
  const p=g.attributes.position,v=new T.Vector3(),nearest=new Set();
  for(const tip of reference.tips){
    let distance=Infinity,best=-1;
    for(let i=0;i<p.count;i++){
      const d=v.fromBufferAttribute(p,i).distanceTo(tip);
      if(d<distance){distance=d;best=i}
    }
    assert(distance<16,reference.id+' missing fingertip, nearest vertex '+distance+' mm away');
    nearest.add(best);
  }
  assert.equal(nearest.size,reference.frog?4:5);
}
function test(id,arms){
  const m={id,root:new T.Group(),gear:{arms},c:{segs:{fArmL:new T.Group(),fArmR:new T.Group()}}};
  m.hands=StudioHands.attach(m);
  const {R,L}=m.hands,contact={position:new T.Vector3(),rotation:new T.Quaternion()};
  const {Open,Relax,Grip}=StudioHands.presets;
  R.update(Open,false);L.update(Open,false);
  const full=visible(R),fullIDs=full.map(o=>o.id),initial=triangles(full);
  const counts=[initial],cached=[];
  for(const level of [1,2,1]){
    PlayHandDetail.set(R,level);
    R.update(Open,false);
    const g=silhouette(R),meshes=visible(R);
    if(cached[level])assert(cached[level]===g,'Rebaked a cached open hand');
    cached[level]=g;
    assert(!meshes.some(o=>o.name==='Flexor surfaces'),'Full fingers still drawn');
    if(arms)assert(meshes.some(o=>o.name==='Wrist silhouette'&&o.parent===R.cuff));
    const count=triangles(meshes);
    assert(count>0&&count<initial/2,id+' expensive detail '+level+' '+count);
    if(counts[level])assert.equal(count,counts[level]);
    counts[level]=count;
    const clone={root:R.root.clone(true)};
    assert.equal(triangles(visible(clone)),count);
    silhouette(clone);
    if(level===1){L.update(Open,false);checkTips(L,g)}
    const open=g.attributes.position.array.slice();
    R.update(Relax,false);
    const resting=silhouette(R),relaxed=resting.attributes.position.array.slice();
    if(level===2)assert(g===resting,'Far hand should reuse its open pose');
    else assert.notDeepEqual(open,relaxed);
    // Moving the weapon should update wrist and cuff without rewriting a
    // fixed grip or re-allocating the current silhouette's geometry.
    m.contacts={R:contact};
    contact.position.set(.02,.3,-.1);contact.rotation.identity();
    StudioHands.pose(m,'attack',.12,{});
    const held=silhouette(R),cuff=R.cuff?.quaternion.clone();
    assert.notDeepEqual(held.attributes.position.array,open);
    assert.notDeepEqual(held.attributes.position.array,relaxed);
    const {position,normal}=held.attributes,versions=[position.version,normal.version];
    PlayHandDetail.set(R,level);
    contact.position.set(.4,.55,-.3);contact.rotation.setFromAxisAngle(new T.Vector3(1,0,0),.74);
    StudioHands.pose(m,'attack',.56,{});
    assert(R.root.position.equals(contact.position)&&R.root.quaternion.equals(contact.rotation));
    if(arms)assert(!R.cuff.quaternion.equals(cuff),'Cuff stopped following the wrist');
    assert(silhouette(R)===held&&held.attributes.position===position&&held.attributes.normal===normal);
    assert.deepEqual([position.version,normal.version],versions);
    assert.equal(triangles(visible(L)),initial,'Changing one hand affected the other');
    // Normal detail distinguishes casting, fists and three variants of
    // weapon contact. Far detail shares a relaxed and a gripping shape.
    const shapes=new Set([g,resting,held]);
    for(const pose of ['Cast','Fist']){
      R.update(StudioHands.presets[pose],false);
      shapes.add(silhouette(R));
    }
    for(const kind of ['support','wide','string']){
      m.contacts.R={...contact,[kind]:true};
      StudioHands.pose(m,'attack',.58,{});
      shapes.add(silhouette(R));
    }
    assert.equal(shapes.size,level===1?8:2);
    R.update(Grip,true);
    assert(silhouette(R)===held,'Cached grip lost on weapon change');
    assert.equal(triangles(visible({root:R.root.clone(true)})),count);
  }
  assert(counts[2]<counts[1]);
  if(id==='human'&&!arms)assert(counts[1]<1500&&counts[2]<400,'Human hand triangle counts '+counts);
  // No curl change on returning to full detail. Compare against the
  // opposite hand, which stayed at full detail throughout.
  PlayHandDetail.set(R,0);
  R.update(Grip,true);L.update(Grip,true);
  assert.deepEqual(visible(R).map(o=>o.id),fullIDs);
  const fingers=h=>h.root.getObjectByName('Flexor surfaces').geometry.attributes;
  for(const key of ['position','normal'])assert.deepEqual(fingers(R)[key].array,fingers(L)[key].array);
  console.log(id,arms||'bare','triangles per hand at full, normal and far',counts.join(', '));
}
for(const id of ['human','frog','undead','wolf-form','reptilian'])test(id,'');
for(const id of ['human','frog'])test(id,'gauntlets');
