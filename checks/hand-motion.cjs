'use strict';
// node checks/hand-motion.cjs [--bench]. Exercise the live hands and armor
// against Studio's original geometry and Three without creating a renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('three'),fit=require('../Local/HD/fit-source.cjs'),SH=require('../shared/shared.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const canvas=new Proxy({},{get:()=>()=>canvas});
const document={createElement:()=>({getContext:()=>canvas})};
function factory(live){
  const script=f=>live?fit(f,read(f)):read(f);
  let code=read('Djinn/forms.js');
  for(const [file,name] of Object.entries({'hand-mesh':'HandMesh',hands:'StudioHands','hd-kit':'HDKit',
    wardrobe:'Wardrobe',slots:'Slots'})){
    code+='\n'+script('Studio/'+file+'.js')+'\nconst '+name+'=window.'+name+';\n';
  }
  return new Function('THREE','window','document','GX','SH','ITEMS','StudioHelms',code+'return window;')(
    T,{},document,{rng:()=>()=>.5},SH,SH.ITEMS,{name:id=>id});
}
const baseline=factory(false),live=factory(true),studio=baseline.StudioHands,play=live.StudioHands;
function time(fn){
  const samples=[];
  for(let batch=0;batch<8;batch++){
    const t=performance.now();
    for(let i=0;i<100;i++)fn(i);
    if(batch)samples.push((performance.now()-t)/100);
  }
  return samples.sort((a,b)=>a-b)[3].toFixed(3);
}
function build(api,id,arms){
  const m={root:new T.Group(),id,gear:{arms},c:{segs:{fArmL:new T.Group(),fArmR:new T.Group()}}};
  m.hands=api.attach(m);
  return m;
}
function buffers(h){
  return h.root.children.filter(o=>o.isMesh&&o.userData.dynamic).map(o=>o.geometry);
}
function versions(h){
  return buffers(h).flatMap(g=>[g.attributes.position.version,g.attributes.normal.version]);
}
function compareBuffers(reference,actual){
  assert.equal(actual.length,reference.length);
  assert(actual.length>0);
  actual.forEach((g,i)=>{
    const expected=reference[i];
    for(const attr of ['position','normal'])assert.deepEqual(g.attributes[attr].array,expected.attributes[attr].array);
    assert(g.boundingSphere.equals(expected.boundingSphere));
  });
}
function compare(a,b){
  assert.equal(buffers(a).length,1+Number(!a.dead)+Number(!!a.cuff)+(a.frog?2:0));
  compareBuffers(buffers(a),buffers(b));
  assert.deepEqual(b.tips,a.tips);
}
for(const [id,arms] of [['human',''],['human','gauntlets'],['frog',''],['frog','gauntlets'],['undead','']]){
  const original=build(studio,id,arms),adapted=build(play,id,arms);
  for(const [name,grip] of [['Open',false],['Cast',false],['Grip',true],['Grip',false],['Grip',true],['Fist',false]]){
    const curl=studio.presets[name];
    original.hands.R.update(curl,grip);
    adapted.hands.R.update(curl,grip);
    compare(original.hands.R,adapted.hands.R);
  }
  // A two-handed weapon moves and rolls while all fingers stay wrapped.
  const contact={position:new T.Vector3(),rotation:new T.Quaternion()};
  adapted.contacts={L:contact,R:contact};
  play.pose(adapted,'attack',.1,{});
  const {L,R}=adapted.hands,left=versions(L),right=versions(R);
  contact.position.set(.23,.28,-.4);
  contact.rotation.setFromAxisAngle(new T.Vector3(1,0,0),.62);
  play.pose(adapted,'attack',.52,{});
  for(const hand of [L,R]){
    assert(hand.root.position.equals(contact.position));
    assert(hand.root.quaternion.equals(contact.rotation));
  }
  assert.deepEqual(versions(L),left);
  assert.deepEqual(versions(R),right);
  // Even an in-place edit to the same array accumulates against the last
  // drawn shape. A change to one hand cannot invalidate the other.
  const curl=play.presets.Grip.slice();
  for(let i=0;i<2;i++){
    curl[1]+=.12;
    R.update(curl,true);
    assert.deepEqual(versions(R),right);
  }
  curl[1]+=.12;
  R.update(curl,true);
  assert.deepEqual(versions(R),right.map(v=>v+1));
  assert.deepEqual(versions(L),left);
  original.hands.R.update(curl,true);
  compare(original.hands.R,R);
  if(process.argv.includes('--bench')){
    for(const held of [false,true]){
      original.contacts=adapted.contacts=held?{L:contact,R:contact}:null;
      console.log(id,arms,held?'gripping':'free','ms per pair, Studio',
        time(i=>studio.pose(original,'attack',(i%24)/24,{})),'live',
        time(i=>play.pose(adapted,'attack',(i%24)/24,{})));
    }
  }
}
console.log('Hand motion passed for bare, armored, webbed and skeletal hands.');

function armor(api,torso,id){
  const root=new T.Group(),segs={torso:new T.Group(),thighL:new T.Group(),thighR:new T.Group()};
  root.add(...Object.values(segs));
  segs.thighR.position.x=-.1;segs.thighL.position.x=.1;
  const m={root,id,c:{segs},gear:{torso,legs:'steel_greaves'}};
  api.Wardrobe.fit(m,api.Slots.info('torso',torso));
  const parts=[];
  root.traverse(o=>{
    if(o.geometry?.attributes.position.usage===T.DynamicDrawUsage)parts.push(o.geometry);
  });
  return {parts,step(i){
    const bend=.72*Math.sin(i*.15);
    segs.thighR.rotation.x=Math.PI+bend;
    segs.thighL.rotation.x=Math.PI-bend;
    segs.torso.rotation.y=.19*Math.sin(i*.11);
    root.updateMatrixWorld(true);
    m.fitArmor();
  }};
}
for(const [torso,id] of [['steel_plate','human-hd'],['steel_chainmail','human-hd'],['robe','frog'],['rags','undead-hd']]){
  const original=armor(baseline,torso,id),adapted=armor(live,torso,id);
  for(const i of [0,5,11,23,31,31]){
    original.step(i);adapted.step(i);
    compareBuffers(original.parts,adapted.parts);
    adapted.parts.forEach((part,j)=>assert.equal(part.attributes.normal.version,original.parts[j].attributes.normal.version));
  }
  if(process.argv.includes('--bench'))console.log(id,torso,'ms per fit, Studio',time(original.step),'live',time(adapted.step));
}
console.log('Fitted armor passed for plate, chainmail, robe and rags.');
