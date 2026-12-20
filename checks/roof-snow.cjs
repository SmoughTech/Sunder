'use strict';
// Verify the client shader on real WebGL pixels as well as the precipitation
// buffers. Rotate each plan to catch swapped dimensions and axis-aligned masks.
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
    const page=await browser.newPage({viewport:{width:480,height:320},offline:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{
      if(m.type()==='error'||/did not start|depth pass unavailable/.test(m.text()))errors.push(m.text().slice(0,900));
    });
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const result=await page.evaluate(()=>{
      function check(ok,label){if(!ok)throw Error(label)}
      const T=THREE,x=-781,z=-358,rot=.57,c=Math.cos(rot),s=Math.sin(rot);
      World.setTerrain(123);
      const y=Math.max(GH(x,z),SH.WL+1),base={x,y,z,built:true,rot};
      G.time=5;G.camTarget.set(x,y+1,z);camera.position.set(x,y+8,z+10);camera.lookAt(G.camTarget);
      renderer.shadowMap.enabled=false;
      Weather.init();
      const snow=Weather.snowM, rain=Weather.rainM;
      const local=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c];
      function frame(){
        G.time+=.05;Weather.cover=GFX.uSnow.value=1;applyDayNight();
      }
      function flakes(positions){
        snow.visible=true;
        const g=snow.geometry;
        positions.forEach((p,i)=>g.attributes.position.setXYZ(i,...p));
        g.setDrawRange(0,positions.length);
        frame();snow.visible=false;
        return g.drawRange.count;
      }
      const inside=local(0,1,0),above=local(0,6,0),outside=local(7,1,0);
      for(const name of Object.keys(SH.PREFABS)){
        const {P,hw,hd,roofMat}=SH.prefabPlan(name);
        const roof={...base,id:1,type:'house_roof',hw:P.w,hd:P.d,style:P.roof,rmat:roofMat};
        Structs.set(roof);
        const corner=local(hw-.3,1,hd-.3);
        check(flakes([inside,corner,above,outside])===2,name+' room, corner, roof and yard');
        const pos=snow.geometry.attributes.position;
        check(Math.max(pos.getY(0),pos.getY(1))>y+5&&Math.max(pos.getX(0),pos.getX(1))>x+5,name+' wrong flakes');
        Structs.map.get(1).obj.userData.mats[0].opacity=.06;
        check(flakes([inside,local(hw+.7,1,0)])===1,name+' cutaway and rotated edge');
        Structs.remove(1);Structs.set({...roof,x:x+12});
        check(flakes([inside])===1&&flakes([[x+12,y+1,z]])===0,name+' moved roof');
        Structs.remove(1);
      }
      Structs.set({...base,id:1,type:'log_roof'});
      check(flakes([inside,local(1.85,1,0)])===1,'custom roof');
      Structs.set({...base,id:2,type:'log_floor'});
      for(const [mode,response] of [['full',true],['full',false],['sky',true]]){
        PlayLighting.setMode(mode);PlayLighting.response(response);
        check(flakes([inside,above])===1,mode+' snow');
        Lights.update();renderWorld();
        check(PlayLighting.status().responseActive===(response&&mode==='full'),mode+' effects');
        if(mode==='sky'){
          const g=rain.geometry;
          g.attributes.position.array.set([...inside,...local(0,1.5,0),...outside,...local(7,1.5,0)]);
          g.setDrawRange(0,4);rain.visible=true;frame();rain.visible=false;
          check(g.drawRange.count===2&&g.attributes.position.getX(0)>x+5,'rain segments');
        }
      }
      const target=new T.WebGLRenderTarget(32,32),rgb=new Uint8Array(4);
      const test=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,12);
      cam.up.set(0,0,-1);
      const plane=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
      plane.setAttribute('color',new T.Float32BufferAttribute(new Array(12).fill(.12),3));
      const panel=new T.Mesh(plane,new T.MeshStandardMaterial({color:0x362212}));
      test.add(panel,new T.AmbientLight(0xffffff,2));
      function sample(dx,dy,cover){
        GFX.uSnow.value=cover;
        panel.position.set(x+dx,y+dy,z);cam.position.set(x+dx,y+dy+6,z);cam.lookAt(panel.position);
        renderer.setRenderTarget(target);renderer.render(test,cam);
        renderer.readRenderTargetPixels(target,16,16,1,1,rgb);
        renderer.setRenderTarget(null);
        return rgb[2];
      }
      for(const [name,mat] of [['wood',panel.material],['terrain',World.groundMat]]){
        panel.material=mat;
        const dry=sample(0,.2,0),room=sample(0,.2,1),yard=sample(6,.2,1),high=sample(0,5,1);
        check(Math.abs(room-dry)<=2&&yard>room+20&&high>room+20,name+' blue channel '+[dry,room,yard,high]);
      }
      Structs.remove(1);frame();
      check(sample(0,.2,1)>sample(0,.2,0)+20,'removed roof left a dry patch');
      return Object.keys(SH.PREFABS);
    });
    assert.deepEqual(errors,[]);
    console.log('Snow shelter, precipitation and WebGL pixels passed for custom roofs and '+result.join(', '));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
