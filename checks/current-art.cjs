'use strict';
// Check the shipped page itself. No dev launcher injections or live server.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page=await browser.newPage({viewport:{width:960,height:640}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('did not start'))errors.push(m.text().slice(0,300))});
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem('sunder.local.models','classic');
      localStorage.setItem('sunder.local.environment.1',JSON.stringify({enabled:false,settlements:false,wildlife:false}));
      localStorage.setItem('sunder.local.light.1',JSON.stringify({enabled:false,choice:'full'}));
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const result=await page.evaluate(()=>{
      const problems=[];
      const check=(ok,what)=>{if(!ok)problems.push(what)};
      const env=PlayEnvironment.status();
      check(env.houses && env.wildlife && env.paving && env.settlements,'obsolete scenery preference');
      check(PlayLighting.status().mode!=='off','obsolete lighting preference');
      check(!PlayHD.toggle && !Preload.warm,'obsolete model switch or loading routine');
      function valid(root,label) {
        const size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
        check(size.toArray().every(n=>Number.isFinite(n)&&n>0&&n<20),label+' invalid dimensions '+size.toArray());
      }
      const counts={};
      for (const [id,d] of Object.entries(ITEMS)) {
        if (!d.slot || /^(ring_|neck_)/.test(id)) continue;
        counts[d.slot]=(counts[d.slot]||0)+1;
        try {
          check(!d.vis,id+' old art');
          const model=buildItemModel(id);
          valid(model,id);
          model.traverse(o=>o.geometry?.dispose());
        } catch(e) {problems.push(id+' '+e.message)}
      }
      const races=Object.keys(SH.RACES);
      for (const race of races) {
        let preview;
        try {
          preview=PlayHD.createRaceModel(race);
          preview.sample('idle',.1,1/60);
          valid(preview.root,race);
          const result=PlayHD.probe({race,equip:{main:'greatsword',chest:'jerkin',legs:'pants_leather'}});
          check(result==='full',race+' '+result);
        } catch(e) {problems.push(race+' '+e.message)}
        finally {preview?.release()}
      }
      const c=new Character({name:'Test',team:'player',isPlayer:true,race:'human',equip:{main:'greatsword',head:'helm_iron',chest:'plate'},pos:new THREE.Vector3(-405,0,321)});
      c.net=true;c.armed=true;c.snap();
      for(const node of [...Object.values(c.segs),c.weaponObj])node?.traverse(o=>check(!o.isMesh,'duplicate character geometry'));
      const e={id:2,c,look:{kind:'player'},seen:0,buf:[]};
      Net.myId=e.id;Net.chars.set(e.id,e);Net.connected=true;G.player=c;
      Net.you={equip:c.equip,st:'active'};
      Preload.early();Preload.start();
      check(!Preload.positioned(),'entry before first server position');
      e.seen=1;
      check(Preload.positioned(),'missing initial position');
      c.syncJoints();c.orient();
      updateCamera(1/60);
      check(Math.hypot(G.camTarget.x-c.pos.x,G.camTarget.z-c.pos.z)<.01,'camera started away from spawn');
      let drew=false;
      renderer.render=(s,cam)=>{
        if(s!==scene||cam!==camera)return;
        const body=scene.getObjectByName('Studio human-hd');
        check(!!body,'missing current character on first draw '+PlayHD.status().reason);
        if(body)valid(body,'first frame');
        drew=true;
      };
      renderWorld();Preload.presented();
      check(drew && !Preload.entering && !G.invOpen && !PlayHD.status().doll,'first frame readiness or hidden bag');
      check(PlayHD.status().errors===0,'model build errors');
      Preload.cancel();
      return {problems,counts,races:races.length};
    });
    console.log(result);
    assert.deepEqual(errors,[]);
    assert.deepEqual(result.problems,[]);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
