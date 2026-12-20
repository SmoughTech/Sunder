'use strict';
// Offline 1080p replay for profiling the packaged renderer. No timing gate.
// node checks/base-combat.cjs [--mixed]   ANGLE and CHROME_EXE select the test browser.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

function replay(){
  $('connect').classList.add('hidden');
  const X=-405,Z=321,Y=GH(X,Z);let sid=1000;
  Object.assign(Net,{connected:true,myId:1,name:'Spar',ws:{readyState:1,send(){}}});
  Level.p=SH.GALAXY.ensure({cls:'paladin',lvl:12,race:'human',attrs:{}});
  Net.you={inv:Array(SH.INV_SIZE).fill(null),equip:{},st:'active',hp:100,sta:100,maxHp:100,maxSta:100,food:80,gold:0};
  G.camTarget.set(X,Y,Z);
  const field=new THREE.Mesh(new THREE.PlaneGeometry(96,96),new THREE.MeshStandardMaterial({color:0x829655}));
  field.rotation.x=-Math.PI/2;field.receiveShadow=true;field.position.set(X,Y-.04,Z);scene.add(field);
  window.setup=(n,base,mix)=>{
    if (base&&!Structs.map.size) {
       const put=(type,x,z,rot=0,extra={})=>{if(!SH.BUILDS[type])throw Error('Unknown '+type);Structs.set({id:++sid,type,x:X+x,z:Z+z,y:Y,rot,built:true,owner:'Spar',...extra})};
       put('palisade_ring',0,0);
       put('kennel',5,-.25,0,{pen:{an:[['m',1],['f',1],['m',.7],['f',.8]]}});
       ['crafting_table','weapons_bench','armor_bench','anvil','sawmill','furnace','brick_kiln','smoke_rack'].forEach((k,i)=>{const a=(i-3.5)*.37;put(k,-Math.cos(a)*6,Math.sin(a)*6,-a)});
       ['chest','stockpile','log_pallet','stick_barrel','rock_box','chest','stockpile'].forEach((k,i)=>{const [x,z]=[[3.7,-3.6],[5.3,-3.7],[5.7,3],[4.1,3],[2.6,3.8],[3.8,5],[1.7,5.7]][i];
         put(k,x,z,0,{inv:{log:23,stone:19,branch:25,ore_iron:10,plank:40,iron_bar:60}})});
       const h=SH.prefabPlan('cabin'),x=0,z=-5;
       for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2)put(h.floor,x+i*h.hw/2,z+j*h.hd/2);
       for(const q of h.edges){const hor=q.o==='h';put(q.type,x-h.hw+(q.u+(hor?.5:0))*h.hw,z-h.hd+(q.v+(hor?0:.5))*h.hd,(hor?0:Math.PI/2)+(q.flip?Math.PI:0))}
       for(const [k,dx,dz,r] of h.P.furn)put(k,x+dx,z+dz,r);
       put('house_roof',x,z,0,{hw:h.hw,hd:h.hd,style:h.P.roof,rmat:h.roofMat,y:Y});
    }
    for(let i=Net.chars.size;i<n;i++){
      const id=i+1,r=i===0?0:i<8?2.1:3.8, a=i*(2*Math.PI/7);
      const equip={main:'greatsword',head:'helm_iron',chest:'plate',legs:'pants_leather'};
      const race=mix?['human','frogfolk','elf','orc','gorgon','rat-king','djinn','arachnid'][i%8]:'human';
      if(!SH.RACES[race])throw Error('Unknown race '+race);
      const c=new Character({name:'Spar'+i,team:'player',isPlayer:true,race,equip,pos:new V3(X+Math.sin(a)*r,Y,Z+Math.cos(a)*r),yaw:a+Math.PI});
      c.net=true;c.armed=true;c.gy=c.gyS=Y;c.snap();
      Net.chars.set(id,{id,c,look:{kind:'player',team:'player',race,equip},seen:1,buf:[],a,r});
      if(!i){G.player=c;Net.you.equip=c.equip}
    }
    $('hotbar').classList.remove('hidden');Hotbar.render(true);
  };
  window.sim=(i)=>{for(const e of Net.chars.values()){
    const {c,a,r,id}=e,t=(i+60)/60,phase=(t+id*.121)%.86;
    if(r){c.pos.x=X+Math.sin(a+.16*Math.sin(t*2))*r;c.pos.z=Z+Math.cos(a+.16*Math.sin(t*2))*r;c.yaw=a+Math.PI+.16*Math.sin(t*2);c.vel.x=.32*Math.cos(t*2)*r;c.vel.z=-.32*Math.cos(t*2)*r;}
    if(phase>=.36&&phase<.36+1/60){
      const p=c.pos.clone();p.y+=1.2;Blood.burst(p,null,10);sparks(p,8)
    }
    Object.assign(c.combat,{dir:['left','up','right','down'][id%4],st:phase<.36?'windup':phase<.53?'strike':'recover',dur:phase<.36?.36:phase<.53?.17:.33,t:phase<.36?phase:phase<.53?phase-.36:phase-.53});
  }};
  window.tick=(i)=>{sim(i); frame(last+1000/60)};
  const gl=renderer.getContext(),di=gl.getExtension('WEBGL_debug_renderer_info');
  return {device:di&&gl.getParameter(di.UNMASKED_RENDERER_WEBGL),quality:Settings.d.gfx};
}

async function measure({n,base,mix,frames}){
  setup(n,base,mix);
  const next=()=>new Promise(resolve=>raf(resolve));
  for(let i=-48;i<0;i++){tick(i);await next()}
  const gaps=[],cpu=[];
  let posed=0;
  for(let i=0;i<frames;i++){
    const at=performance.now();
    tick(i);
    cpu.push(performance.now()-at);
    const live=PlayHD.status();
    if(live.players!==n||live.errors||live.pending)throw Error('Unexpected rig state '+JSON.stringify(live));
    posed+=live.posed;
    await next();
    gaps.push(performance.now()-at)
  }
  // Count actual submissions only after timing. renderer.info may contain
  // multiple passes, including the shadow map every other frame.
  const draw=renderer.renderBufferDirect;
  let main=0,shadow=0,handDraws=0,handTriangles=0;
  const seen=new Set(),gear=new Set();
  renderer.renderBufferDirect=function(cam,sc,g,m,o){
    let root=o;
    while(root.parent&&root.parent!==scene)root=root.parent;
    if(root.name.startsWith('Studio ')){
      if(cam===camera){
        main++;seen.add(root.id);
        for(let p=o;p&&p!==root;p=p.parent){
          if(p.name==='Greatsword')gear.add(root.id);
          if(p.name==='Right hand'||p.name==='Left hand'){
            handDraws++;
            handTriangles+=Math.min(g.drawRange.count,g.index?.count||g.attributes.position.count)/3;
            break
          }
        }
      }else shadow++;
    }
    return draw.apply(this,arguments)
  };
  try{tick(frames);await next();tick(frames+1);await next()}finally{renderer.renderBufferDirect=draw}
  const quant=(v,q)=>+v.sort((a,b)=>a-b)[Math.floor(q*v.length)].toFixed(2);
  return {players:seen.size,weapons:gear.size,structures:Structs.map.size,frames,
    fps:+(1000*frames/gaps.reduce((a,b)=>a+b)).toFixed(1),medianMs:quant(gaps,.5),p95Ms:quant(gaps,.95),
    cpuMs:quant(cpu,.5),remoteFits:+(posed/frames).toFixed(2),fighterDraws:main/2,handDraws:handDraws/2,handTriangles:handTriangles/2,shadowDrawsInTwoFrames:shadow}
}

(async()=>{
  const mix=process.argv.includes('--mixed');
  const angle=process.env.ANGLE||(process.platform==='win32'?'d3d11':'swiftshader');
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXE?{executablePath:process.env.CHROME_EXE}:{channel:'chrome'}),
    args:['--disable-background-networking','--mute-audio','--use-angle='+angle,
      // On headless Windows Chrome, keep the compositor off the GL test context.
      ...(angle==='gl'?['--disable-gpu-compositing']:angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]
  });
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1920,height:1080}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&errors.length<5)errors.push(m.text().slice(0,300))});
    await page.addInitScript(()=>{
      window.raf=requestAnimationFrame;
      window.requestAnimationFrame=()=>0;
      let seed=1701;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    console.log(await page.evaluate(replay));
    // The scene is cumulative, with identical fighters before and after construction.
    for(const [n,base] of [[1,false],[8,false],[8,true],[12,true]]){
      const result=await page.evaluate(measure,{n,base,mix,frames:angle==='swiftshader'?12:180});
      console.log(JSON.stringify(result));
      assert.deepEqual(errors,[]);
      assert.equal(result.players,n);
      assert.equal(result.weapons,n);
      assert.equal(result.structures,base?37:0);
      assert.ok(result.fighterDraws>=n&&result.p95Ms>0&&Number.isFinite(result.fps));
      if(n>1)assert.ok(result.remoteFits>0)
    }
    // Zoom all the way in and out, then return to the normal grip.
    // Both representations must never appear in the same draw.
    const details=await page.evaluate(()=>{
      const render=renderer.render,counts=[];
      renderer.render=function(s,cam){
        if(s===scene&&cam===camera){
          const hand=s.getObjectByName('Studio human-hd')?.getObjectByName('Right hand');
          const row={full:0,small:0,triangles:0};
          hand?.traverseVisible(o=>{
            if(o.name==='Flexor surfaces')row.full++;
            if(o.name==='Hand silhouette')row.small++;
            if(o.isMesh)row.triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
          });
          counts.push(row)
        }
        return render.apply(this,arguments)
      };
      try{for(const zoom of [1,.5,1.9,1,.5]){G.zoom=zoom;tick(201)}}finally{renderer.render=render}
      return counts
    });
    console.log('Right hand through zoom',details);
    assert.deepEqual(details.map(r=>[r.full,r.small]),[[0,1],[1,0],[0,1],[0,1],[1,0]]);
    const [normal,full,far,back,close]=details.map(r=>r.triangles);
    assert.ok(far>0&&far<400&&far<normal&&normal<1500&&full>10000);
    assert.equal(back,normal);
    assert.equal(close,full);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
