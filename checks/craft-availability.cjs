'use strict';
// Exercise the packaged crafting UI without a server or a real inventory.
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
    const page=await browser.newPage({viewport:{width:960,height:640},offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
    const result=await page.evaluate(()=>{
      const issues=[],check=(ok,label)=>{if(!ok)issues.push(label)};
      const c={alive:true,pos:new THREE.Vector3()};
      Net.name='Farmer';Net.myId=1;Net.chars.set(1,{c,look:{kind:'player'}});
      const y=Net.you={inv:[],equip:{},carry:null};
      const blank=document.createElement('canvas').toDataURL();
      for(const r of SH.RECIPES)ICONS[r.icon||r.id]=blank;
      UI.craftOpen=true;
      function inventory(contents){
        y.inv=Object.entries(contents).map(([id,n])=>({id,n}));
        while(y.inv.length<SH.INV_SIZE)y.inv.push(null);
        UI.refresh();
      }
      function station(type,extra){
        const s={type,r:SH.BUILDS[type].r,x:1,z:0,built:true,at:performance.now()/1000,fuel:0,...extra};
        Structs.map.set(type,s);UI.tickCraft(.25);return s;
      }
      function rows(){
        const list=[...document.querySelectorAll('#recipes button[data-r]:not([data-n])')];
        check(list.every(b=>!b.disabled),'disabled recipe in '+UI.craftTab);
        check(list.length===+(document.querySelector('#craftTabs .on b')?.textContent||0),'count in '+UI.craftTab);
        return list.map(b=>b.dataset.r);
      }
      function tab(name){document.querySelector('#craftTabs [data-ct="'+name+'"]').click();return rows()}
      inventory({});
      check(!document.getElementById('craftOnly'),'retired checkbox');
      for(const key of Object.keys(UI.CRAFT_GROUPS))check(!tab(key).length,'empty inventory '+key);
      tab('build');
      const visible=Object.keys(SH.BUILDS).filter(id=>!SH.BUILDS[id].hidden);
      const plans=Object.values(BuildMode.groups()).flat();
      check(visible.every(id=>plans.includes(id)&&document.querySelector('#recipes [data-b="'+id+'"]:enabled')),'build plans with no supplies');
      inventory({stone:2,branch:4,fiber:4,plank_oak:2,plank_pine:1,iron_bar:2,tin_bar:2});
      const tools=tab('tools');
      check(tools.includes('shovel')&&!tools.includes('bucket')&&!tools.includes('torch')&&!tools.includes('stone_pick'),'hand crafting');
      check(tab('ammo').includes('arrow_crude'),'ammunition');
      check(!tab('smithing').length,'away from anvil');
      const anvil=station('anvil',{built:false});
      check(!rows().length,'unfinished anvil');
      anvil.built=true;UI.tickCraft(.25);
      const metal=rows();
      check(metal.includes('watering_can')&&metal.includes('tin_watering_can')&&!metal.includes('steel_watering_can'),'metal variants');
      check(!document.querySelector('[data-metal="steel"]'),'unavailable metal filter');
      document.querySelector('[data-metal="tin"]').click();
      check(!!document.querySelector('[data-r="tin_watering_can"]')&&!document.querySelector('[data-r="watering_can"]'),'tin selector');
      anvil.orders=Array(6).fill([]);UI.tickCraft(.25);
      check(!rows().length&&!document.querySelector('.metalPick'),'queue full');
      anvil.orders=[];anvil.owner='Stranger';anvil.perm='me';UI.tickCraft(.25);
      check(!rows().length,'private station');
      anvil.owner=Net.name;UI.tickCraft(.25);
      check(rows().includes('watering_can'),'owned station');
      c.pos.x=anvil.x+anvil.r+2.61;UI.tickCraft(.25);
      check(!rows().length,'walked away from station');
      c.pos.x=0;tab('tools');
      const table=station('crafting_table');
      check(rows().includes('bucket')&&rows().includes('shortbow'),'table and mixed planks');
      table.orders=Array(6).fill([]);UI.tickCraft(.25);
      check(rows().includes('bucket')&&!rows().includes('shortbow'),'full table queue still allows instant recipes');
      for(const type of ['campfire','fireplace']){
        const fire=station(type);
        check(!rows().includes('torch'),'cold '+type);
        fire.fuel=20;UI.tickCraft(.25);
        check(rows().includes('torch'),'lit '+type);
        fire.at-=21;UI.tickCraft(.25);
        check(!rows().includes('torch'),'fuel expired '+type);
      }
      inventory({carcass_rabbit:1});
      check(!tab('supplies').includes('skin_rabbit'),'knife required');
      y.equip.main='stone_knife';UI.refresh();
      check(rows().includes('skin_rabbit'),'equipped knife');
      station('sawhorse');
      check(!rows().includes('plank'),'no carried log');
      y.carry={type:'log',n:1};UI.refresh();
      check(rows().includes('plank'),'log and sawhorse');
      y.carry=null;
      inventory({essence_c1:1,essence_i1:1});
      check(tab('keys').join()==='portal_key_1','keys');
      y.inv=[{id:'branch',n:4},{id:'stone',n:2}];UI.refresh();
      check(!tab('ammo').length,'no bag space');
      y.equip.quiver='quiver';y.inv.push(...Array(SH.QUIVER_SLOTS).fill(null));UI.refresh();
      check(rows().includes('arrow_crude')&&!tab('tools').includes('hoe'),'quiver room is reserved for ammunition');
      return {issues,plans:plans.length,recipes:SH.RECIPES.length};
    });
    console.log(result);
    assert.deepEqual(errors,[]);
    assert.deepEqual(result.issues,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
