'use strict';
// Exercise the real structure and lighting hooks, including roof edits in an
// already loaded world. The fixture sits clear of the settlement chimneys.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage({viewport:{width:640,height:480},offline:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{
      if(m.type()==='error'||/did not start|depth pass unavailable/.test(m.text()))errors.push(m.text().slice(0,350));
    });
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const result=await page.evaluate(()=>{
      const check=(ok,label)=>{if(!ok)throw Error(label)};
      const x=-781,z=-358,base={x,z,y:0,built:true,rot:0};
      const hearth={...base,type:'fireplace',id:1,y:.22,fuel:120},roof={...base,type:'log_roof',id:2};
      G.time=5;G.camTarget.set(x,1,z);camera.position.set(x,8,z+10);camera.lookAt(G.camTarget);
      renderer.render=()=>{};
      const fire=()=>Structs.map.get(1).obj;
      const cap=()=>fire().userData.flue;
      function frame(fade=false,effects=true){
        G.time+=.08;
        if(!fade)Town.update(.3);
        applyDayNight();Lights.update();renderWorld();
        check(PlayLighting.status().responseActive===effects,'unexpected world effects state');
        const mesh=scene.children.find(q=>q.name.includes('plume and firelight'));
        if(!mesh?.visible)return 0;
        const g=mesh.geometry,{axisMode,centerRadius,energy}=g.attributes;
        let puffs=0,peak=0;
        for(let i=0;i<g.instanceCount;i++){
          if(axisMode.getW(i)!==3||Math.abs(centerRadius.getX(i)-x)>10||Math.abs(centerRadius.getZ(i)-z)>10)continue;
          check(centerRadius.getY(i)>=cap().y-.01,'smoke below cap');puffs++;
          if(Weather.cover===1){
            peak=Math.max(peak,energy.getW(i));
            check(energy.getX(i)<.5,'smoke washed out by midday snow');
          }
        }
        if(puffs&&Weather.cover===1)check(peak>.17,'faint smoke');
        return puffs;
      }
      Structs.set({...base,type:'log_floor',id:3});Structs.set(hearth);frame();
      const low=cap().y,vertices=()=>fire().getObjectByName('fireplace').geometry.attributes.position.count;
      const bare=vertices();
      Structs.set(roof);check(frame()>5&&cap().y>low+1,'pitched roof');
      const pitched=cap().y;
      for(const [i,[dx,dz]] of [[1,0],[-1,0],[0,1],[0,-1]].entries())
        Structs.set({...roof,id:4+i,x:x+dx*SH.GRID,z:z+dz*SH.GRID});
      frame();check(cap().y>pitched+.1,'joined roof ridge');
      for(const i of [2,4,5,6,7])Structs.remove(i);
      frame();check(cap().y===low,'removed roof');
      Structs.set({...roof,type:'flat_roof'});frame();check(cap().y>low&&cap().y<pitched,'flat roof');
      Structs.set({...hearth,pot:true});frame();check(vertices()>bare,'cauldron');
      Structs.set({...hearth,fuel:0});check(!frame()&&!Lights.flues.length,'out of fuel');
      const plans=Object.keys(SH.PREFABS);
      for(const type of plans){
        Structs.clear();
        const {P,roofMat}=SH.prefabPlan(type),entry=P.furn.find(([t])=>t==='fireplace');
        check(entry,type+' missing fireplace');
        const [,dx,dz,a]=entry,rot=.57,c=Math.cos(rot),s=Math.sin(rot);
        Structs.set({...hearth,x:x+dx*c+dz*s,z:z-dx*s+dz*c,rot:rot+a});
        Structs.set({...roof,type:'house_roof',rot,hw:P.w,hd:P.d,rmat:roofMat,style:P.roof});
        check(frame()>5&&cap().y>4.4,type+' smoke');
        fire().updateMatrixWorld(true);
        const rim=new THREE.Box3().setFromObject(fire().getObjectByName('Chimney')).max.y;
        check(Math.abs(cap().y-rim)<.02,type+' smoke outlet at chimney rim');
        const preview=new THREE.Box3().setFromObject(ghostModel(type));
        check(Math.abs(preview.max.y-cap().y)<.08,type+' preview');
        Structs.map.get(2).obj.userData.mats[0].opacity=.06;
        check(!frame(true)&&!fire().getObjectByName('Chimney').visible,type+' interior fade');
      }
      Structs.map.get(2).obj.userData.mats[0].opacity=1;
      Object.assign(Net,{time:12,timeAt:performance.now()/1000,connected:true});
      Weather.cover=1;
      check(frame()>5,'midday snow');
      PlayLighting.response(false);
      check(frame(false,false)>5,'world effects disabled');
      PlayLighting.response(true);PlayLighting.setMode('sky');
      check(frame(false,false)>5,'sun and sky');
      Net.dive=1;check(!frame(false,false),'diving');Net.dive=0;
      check(frame(false,false)>5,'resurfacing');
      Structs.clear();check(!frame(false,false),'removed fireplace in sky mode');
      // Fill the shared sprite batch from farther away before adding the
      // closest chimney. It still gets a plume regardless of load order.
      PlayLighting.setMode('full');
      for(let i=0;i<30;i++)Structs.set({...hearth,id:i+10,x:x+18+i%6*2,z:z+2*Math.floor(i/6)});
      Structs.set(hearth);check(frame()>5&&Lights.flues.length===31,'nearby chimney priority');
      Structs.clear();frame();
      check(!scene.getObjectByName('Chimney')&&!PlayEnvironment.fortStatus().errors,'cleanup');
      return plans;
    });
    assert.deepEqual(errors,[]);
    console.log('Fireplaces passed for custom roofs and '+result.join(', '));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
