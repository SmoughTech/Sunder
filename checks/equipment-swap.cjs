'use strict';
// Exercise look/you packets and the shipped Studio renderer. Check work counts
// and object lifetimes, independent of the speed of the local graphics driver.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

function replay(){
  function check(ok,why){if(!ok)throw Error(why)}
  $('connect').classList.add('hidden');
  Object.assign(Net,{connected:true,myId:1,name:'Smith',ws:{readyState:1,send(){}}});
  Level.p=SH.GALAXY.ensure({cls:'paladin',lvl:12,race:'human',attrs:{}});
  const app={race:'human',hairStyle:1,skin:0xcdab76,hair:0x553311};
  const sword={main:'greatsword'},axe={main:'stone_axe'},plate={...axe,chest:'plate'};
  const look={k:'look',id:1,app,missing:[],kind:'player',name:'Smith',team:'player',equip:sword};
  const you={t:'you',id:1,inv:Array(SH.INV_SIZE).fill(null),st:'active',hp:100,maxHp:100,sta:100,maxSta:100};
  onLook(look);onMsg({...you,equip:sword});
  const c=G.player,torso=c.segs.torso,dt=1/60;
  camera.position.set(0,3,6);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  let bag,refreshes=0;
  const add=dollScene.add,refresh=UI.refresh;
  dollScene.add=function(o){if(o.name.startsWith('Studio '))bag=o;return add.apply(this,arguments)};
  UI.refresh=function(){refreshes++;return refresh.apply(this,arguments)};
  const props=root=>root.children.filter(o=>o.userData.forge&&o.visible);
  function verify(root,ids){
    const visible=props(root).map(o=>o.userData.forge).sort();
    check(visible.join()===ids.sort().join(),'Expected '+ids+' saw '+visible+' on '+root.name);
    for(const o of props(root))check(o.matrixWorld.elements.every(Number.isFinite),'non-finite grip');
  }
  function draw(actor){
    actor.pose(dt);actor.orient();
    let root;
    const inspect=()=>{
      const models=scene.children.filter(o=>o.name.startsWith('Studio '));
      check(models.length===1,'duplicate or missing rig');
      root=models[0]
    };
    if(actor===G.player){
      renderer.render=(s,cam)=>{if(s===scene&&cam===camera)inspect()};
      renderWorld()
    }else PlayHD.stage([{c:actor}],dt,inspect);
    check(!root.parent,'model left in scene');
    return root
  }
  function swap(equip,ids=[equip.main,equip.off].filter(Boolean)){
    G.time+=dt;
    const before=refreshes;
    onEvent({...look,equip});
    onMsg({...you,equip});
    check(refreshes===before+1,'redundant UI refresh');
    check(c.segs.torso===torso,'gameplay skeleton was rebuilt');
    const root=draw(c);
    verify(root,ids);
    if(G.invOpen){
      bag=null;renderDoll(dt);
      check(bag&&bag!==root&&!bag.parent,'missing or shared portrait');
      verify(bag,ids)
    }
    return root
  }

  const body=swap(sword),blade=props(body)[0],start=PlayHD.status();
  check(swap(axe)===body,'first axe rebuilt the body');
  const tool=props(body)[0],socket=c.weaponObj;
  const armored=swap(plate);
  check(armored!==body&&c.weaponObj===socket&&c.armor.torso>0,'armor or socket did not update');
  check(swap(axe)===body&&!c.armor.torso,'armor stayed on');
  check(PlayHD.status().builds===start.builds+1,'unexpected body rebuilds');
  UI.toggleInv(true);
  swap(axe);const plainBag=bag;
  swap(plate);const armoredBag=bag;
  check(plainBag!==armoredBag,'armor preview did not update');
  swap(sword);
  const warm=PlayHD.status(),size=scene.children.length;
  const programs=[...dollRenderer.info.programs],buffers=dollRenderer.info.memory.geometries;
  for(let i=0;i<48;i++){
    const next=[axe,plate,axe,sword][i%4];
    const root=swap(next);
    check(root===(next===plate?armored:body),'repeated armor rebuild');
    check(bag===(next===plate?armoredBag:plainBag),'repeated preview rebuild');
    if(root===body)check(props(root)[0]===(next===axe?tool:blade),'prop was reforged');
    check(scene.children.length===size,'scene grew on swap')
  }
  const end=PlayHD.status();
  check(end.builds===warm.builds&&end.forges===warm.forges,'repeated work on warm swaps');
  check(programs.length&&programs.length===dollRenderer.info.programs.length&&
    programs.every(p=>dollRenderer.info.programs.includes(p)),'recompiled portrait shaders');
  check(buffers===dollRenderer.info.memory.geometries,'portrait geometry count changed');
  swap({...axe,off:'shield_round'});
  const off=c.offObj;
  swap({main:'sword',off:'shield_round'});
  check(c.offObj===off,'unchanged shield replaced');
  swap({...sword,off:'shield_round'},['greatsword']);
  check(!c.offObj,'two-handed weapon allowed a shield');
  swap({});
  c.drawing=true;c.drawAmt=.7;
  swap({main:'longbow'});
  c.drawing=false;
  swap(axe);
  UI.toggleInv(false);

  // Evict both the old prop and the original outfit. Shared resources still
  // used in the second view must survive until its owner also leaves.
  let propDisposed=0,bodyDisposed=0;
  const shared=new Set();
  armored.traverse(o=>{if(o.material?.bumpMap)shared.add(o.material.bumpMap)});
  let watched=0,disposed=0;
  armoredBag.traverse(o=>{
    if(shared.delete(o.material?.bumpMap)){
      watched++;
      o.material.bumpMap.addEventListener('dispose',()=>disposed++)
    }
  });
  check(watched,'no shared armor texture under test');
  function geometry(root){
    let g;root.traverse(o=>{if(o.isMesh&&!g)g=o.geometry});return g
  }
  geometry(blade).addEventListener('dispose',()=>propDisposed++);
  geometry(body.getObjectByName('Right hand')).addEventListener('dispose',()=>bodyDisposed++);
  for(const main of ['crossbow','shovel','dagger','mace','spear','stone_pick','iron_axe','sword','longbow'])swap({main});
  check(propDisposed===1,'old weapon leaked or disposed twice');
  for(const head of ['helm_iron','helm_kettle','steel_helm_iron'])swap({...axe,head});
  check(bodyDisposed===1&&PlayHD.status().spares<=4,'unbounded outfit storage');
  check(disposed===0,'eviction invalidated a texture still in the portrait');
  const rig=swap(axe);
  c.missing.add('foreR');c.rebuild();
  const lost=draw(c);
  check(lost===rig&&!props(lost).length,'lost limb still holding an axe');
  onLook({...look,equip:axe});
  check(draw(c)===rig&&c.weaponObj&&props(rig).length===1,'restored arm lost its weapon');

  // A remote frog has independent state even with the same tool. A frozen
  // sculpted character must also resume a previously worn outfit correctly.
  const localFits=PlayHD.status().spares;
  const peer={...look,id:2,app:{...app,race:'frogfolk'},equip:axe};
  onLook(peer);const e=wakeChar(2),other=e.c;
  const frog=draw(other);
  setAsleep(e,true);onLook({...peer,equip:sword});
  check(!other.weaponObj.parent,'sleeping character left a prop in the scene');
  setAsleep(e,false);check(draw(other)===frog,'frog weapon rebuilt the body');
  verify(frog,['greatsword']);
  const djinn={...peer,app:{...app,race:'djinn'}};
  onLook(djinn);const spirit=draw(other);
  onLook({...djinn,equip:sword});draw(other);
  other.frozen=1;onLook(djinn);
  check(draw(other)===spirit,'custom outfit not restored');
  removeChar(2);
  renderer.render=()=>{};
  renderWorld();
  check(PlayHD.status().spares===localFits,'retired remote fits were retained');
  removeChar(1);G.player=null;renderWorld();
  check(PlayHD.status().spares===0&&disposed===watched,'session retained an outfit or texture');
  check(!PlayHD.status().errors,'Studio fallback');
  return {warmSwaps:48,rebuilds:end.builds-warm.builds,forges:end.forges-warm.forges,propDisposed,bodyDisposed}
}

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    console.log(await page.evaluate(replay));
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
