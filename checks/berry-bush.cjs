'use strict';
// Simulate a carry packet and plant events racing a streamed chunk.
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
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const result=await page.evaluate(()=>{
      const check=(ok,what)=>{if(!ok)throw Error(what)};
      Net.myId=1;G.time=1;G.invOpen=G.uiFocus=false;
      const equip={main:'shovel'},y=Net.you={equip,inv:[],st:'active'};
      const c=G.player=new Character({pos:new V3(),name:'Test',team:'player',race:'human',isPlayer:true,equip});
      c.net=true;c.snap();c.syncJoints();c.orient();
      const e={id:1,c,look:{kind:'player'},flagged:false};Net.chars.set(1,e);
      Plants.init();Plants.load([]);Chunks.reset(50);
      const plant=(x,ripe,state)=>[12,'berry',x,0,ripe,state];
      const event=(...args)=>onEvent({k:'plant',p:plant(...args)});
      Chunks.onMsg({add:['0,0'],plants:[plant(.8,1),[13,'berry',.4,0,0]]});Chunks.pump(100);
      check(gatherPrompt(c,y).includes('Pick berries'),'ordinary harvest');
      check(bushUseHint(c,y).includes('Dig up'),'shovel action on a harvested bush');
      y.equip.main=null;check(!bushUseHint(c,y),'no digging without shovel');
      y.equip.main='shovel';
      event(.8,1,1);Plants.pack(0,0,.1);
      check(Plants.inst.berry.at(-1).count===1,'exposed root ball');
      check(gatherPrompt(c,y).includes('Pick up berry bush'),'loose bush pickup takes priority');
      event(.8,1,2);
      const row=[1,0,0,0,0,0,0,0,0,0,0,0,100,97,0,-1,0,-1,0,0,-1,-1,0];
      applyRow(e,row,true);
      check(!Plants.map.has(12)&&c.carry?.type==='berry_bush'&&c.carry.ripe,'one carried bush');
      const ripeCount=c.carryObj.children[0].children.length;
      row[13]=96;applyRow(e,row,true);
      check(c.carryObj.children[0].children.length<ripeCount,'picked berries hidden on carried model');
      y.carry=c.carry;UI.interactKey();
      check(bushUseHint(c,y).includes('Replant')&&Net.queued.use===1,'replant action');
      row[13]=0;applyRow(e,row,true);check(!c.carryObj,'empty hands');
      event(51,0);check(!Plants.map.has(12),'ignore unloaded destination');
      Chunks.onMsg({add:['1,0'],plants:[plant(51,0)]});
      event(51,0,2);Chunks.pump(100);
      check(!Plants.map.has(12),'stale chunk cannot restore a held bush');
      event(52,0);Chunks.onMsg({drop:['0,0']});
      check(Plants.map.size===1&&Plants.map.get(12).x===52,'moved plant survives old chunk drop');
      event(52,1);check(Plants.map.get(12).ripe,'regrowth at new location');
      return 'Berry bush prompts, rendering, snapshots and chunk transitions passed.';
    });
    assert.deepEqual(errors,[]);
    console.log(result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
