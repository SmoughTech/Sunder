'use strict';
// Run offline against the packaged page. Exercise the actual pose, lighting
// and terrain paths, skipping unrelated GPU draws during the walking loops.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage({viewport:{width:640,height:480},offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{
      if(m.type()==='error'||/did not start|depth pass unavailable/.test(m.text()))errors.push(m.text().slice(0,400));
    });
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const report=await page.evaluate(()=>{
      const problems=[],check=(ok,label)=>{if(!ok)problems.push(label)};
      const draw=renderer.render.bind(renderer);
      renderer.render=()=>{};
      G.time=5;G.uiFocus=G.invOpen=false;Net.myId=2;Net.armed=false;
      Sea.t=()=>G.time;
      SH.setTerrain(SH.genTerrain(186));
      // A gently sloped stretch of snow clear of roads and buildings.
      const x=-358,z=-400,dt=1/30;
      check(SH.BIOMES[SH.biomeAt(x,z)].id==='snow','fixture biome');
      function spawn(form,id=2,offset=0){
        const wolf=form==='wolf-form',race=wolf?'werewolf':form;
        const c=new Character({team:'player',isPlayer:id===2,name:form,race,wolf,
          equip:{main:'greatsword'},pos:new THREE.Vector3(x+offset,0,z),yaw:0});
        c.net=true;c.armed=false;c.alive=true;c.yaw=c.faceYaw=0;
        c.groundY=c.gyS=GH(c.pos.x,c.pos.z);c.snap();
        Net.chars.set(id,{id,c,look:{kind:'player',team:'player',name:form},seen:1,buf:[],hp:100});
        if(id===2){G.player=c;Net.you={equip:c.equip,st:'active'};G.time+=.5;applyDayNight()}
        return c;
      }
      function clear(){
        for(const {c} of Net.chars.values())c.dispose();
        Net.chars.clear();G.player=null;
      }
      function walk(speed=2.6,frames=38){
        for(let i=0;i<frames;i++){
          G.time+=dt;
          for(const {c} of Net.chars.values()){
            c.vel.set(0,0,speed);c.pos.z+=speed*dt;c.groundY=GH(c.pos.x,c.pos.z);
            for(const j of JOINTS)c.prevJ[j].copy(c.joints[j]);
            c.netUpdate(dt);c.syncJoints();c.orient();
          }
          updateCamera(dt);applyDayNight();renderWorld();
        }
        check(PlayLighting.status().responseActive,'world effects disabled');
      }
      const mesh=()=>scene.getObjectByName('Footfall');
      function prints(){
        if(!mesh()?.visible)return [];
        const geo=mesh().geometry,{uv,position,aStep}=geo.attributes;
        const out=[];
        for(let i=0;i<geo.drawRange.count/24;i++){
          const k=i*9+4;
          const tile=Math.floor(uv.getX(k)*8)+8*Math.floor((1-uv.getY(k))*4);
          out.push({tile,x:position.getX(k),z:position.getZ(k),left:uv.getX(k+1)>uv.getX(k-1),soil:aStep.getZ(k)});
        }
        return out;
      }
      function expect(marks,tile,label){
        if(tile===null){check(!marks.length,label+' floated');return}
        check(marks.length&&marks.every(p=>p.tile===tile&&p.soil===0&&Number.isFinite(p.x+p.z)),
          label+' expected snow '+tile+' got '+marks.map(p=>p.tile));
        if(tile!==6)check(marks.some(p=>p.left)&&marks.some(p=>!p.left),label+' both sides');
      }
      function checkFrogPrint(mark){
        // Render a real impression overhead, including the atlas sampling
        // and bevel shader. The tips are separate with lighter webbing.
        const s=new THREE.Scene(),cam=new THREE.OrthographicCamera(-.3,.3,.3,-.3,.1,50);
        s.background=new THREE.Color(0xffffff);
        s.add(new THREE.Mesh(mesh().geometry,mesh().material));
        cam.position.set(mark.x,GH(mark.x,mark.z)+10,mark.z);cam.up.set(0,0,1);
        cam.lookAt(mark.x,GH(mark.x,mark.z),mark.z);
        const target=new THREE.WebGLRenderTarget(128,128),pixels=new Uint8Array(128*128*4);
        renderer.setRenderTarget(target);draw(s,cam);
        renderer.readRenderTargetPixels(target,0,0,128,128,pixels);
        renderer.setRenderTarget(null);target.dispose();
        check(pixels.filter((v,i)=>i%4===0&&v<200).length>800,'empty frog render');
        const sheet=mesh().material.uniforms.sheet.value.image;
        const alpha=sheet.getContext('2d').getImageData(4*128,128,128,128).data;
        const at=(x,y)=>alpha[(Math.round(y*1.28)*128+Math.round(x*1.28))*4+3];
        for(const [x,y] of [[15,25],[37,14],[64,11],[86,21]])check(at(x,y)>190,'frog toe '+x);
        check(at(50,20)===0&&at(50,30)>60&&at(50,30)<150,'frog webbing');
      }
      const bare={human:8,elf:8,vampire:8,werewolf:8,dwarf:9,halfling:9,orc:9,goblin:8,undead:10,
        frogfolk:12,'wolf-form':17,reptilian:22,giant:22,troglodyte:22,'rat-king':27,
        arachnid:4,centaur:5,gorgon:6,djinn:null};
      const forms=[...Object.keys(SH.RACES),'wolf-form'];
      for(const form of forms){
        const c=spawn(form);
        if(form==='dwarf'||form==='halfling')walk(.6,72);else walk();
        const before=prints(),base=bare[form];
        expect(before,base,form+' bare');
        if(form==='frogfolk'&&before.length)checkFrogPrint(before[0]);
        c.equip.feet='sabatons';walk(3.2,42);
        const after=prints();
        check(JSON.stringify(before)===JSON.stringify(after.slice(0,before.length)),form+' old prints changed');
        expect(after.slice(before.length),base>=12?base+2:base>=8?1:base,form+' plate');
        clear();
      }
      // Simultaneous local and remote footprints, including live gear swaps.
      const frog=spawn('frogfolk'),human=spawn('human',3,2);
      human.equip.feet='boots';
      walk(2.6,55);
      const both=prints();
      expect(both.filter(p=>p.x<x+1),12,'local frog');
      expect(both.filter(p=>p.x>x+1),0,'remote boots');
      human.hiddenFx=true;
      let start=both.length;
      for(const [feet,tile] of [['boots',13],['sandals',15],['fiber_wraps',16],['steel_sabatons',14],['',12]]){
        frog.equip.feet=feet;walk();
        const now=prints();
        expect(now.slice(start),tile,'frog with hidden neighbor '+feet);
        start=now.length;
      }
      human.hiddenFx=false;Net.chars.get(3).dk={id:456};
      frog.missingS.add('footR');walk();
      const single=prints().slice(start);
      check(single.length&&single.every(p=>p.left&&p.tile===12),'missing foot or crew on deck');
      clear();
      const footwear=Object.keys(SH.ITEMS).filter(k=>SH.ITEMS[k].slot==='feet');
      for(const feet of footwear){
        check(ITEMS[feet]?.slot==='feet',feet+' absent from client footwear');
        const c=spawn('human');
        c.equip.feet=feet;c.armed=true;walk(4.8,30);
        const sole=SH.ITEMS[feet]?.base||feet;
        expect(prints(),({boots:0,sabatons:1,sandals:2,fiber_wraps:3})[sole],feet);
        clear();
      }
      SH.sandAt=SH.clayAt=()=>false;
      for(const [biome,soil,tile] of [['tide',1,12],['swamp',2,12],['plains',3,7]]){
        SH.biomeAt=()=>SH.BIOMES.findIndex(b=>b.id===biome);
        spawn('frogfolk');walk(5.8,42);
        const marks=prints();
        check(marks.length&&marks.every(p=>p.tile===tile&&p.soil===soil),biome+' footprints or dust');
        clear();
      }
      check(!PlayHD.status().errors,'model errors');
      return {forms:forms.length,footwear:footwear.length,problems};
    });
    console.log(report);
    assert.deepEqual(errors,[]);
    assert.deepEqual(report.problems,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
