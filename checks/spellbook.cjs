'use strict';
// Renderer regression with live Sunder rules and simulated item/progression packets.
// Optional Playwright test. Set SUNDER_SHOTS to an existing directory to inspect captures.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const script=[read('shared/shared.js'),
  'const SH=window.SHARED;('+require('../Local/Races/traits.cjs').install.toString()+')(SH);',
  ...['lexicon','cards','magic','galaxy'].map(id=>'('+require('../Local/Ascension/'+id+'.js').toString()+')(SH);'),
  'const $=id=>document.getElementById(id),G={},Input={},escH=String,ICONS={},Abil={},SFX={play(){}},Keys={label:k=>({ab1:"Z",ab4:"Y",ab5:"U"})[k]},sent=[],send=m=>sent.push(m);',
  'const Net={connected:true,you:{equip:{main:"wand"},inv:[{id:"book_pyromancy",n:1},{id:"scroll_pyromancy_2",n:1},{id:"book_runecraft",n:1},{id:"scroll_pyromancy_4",n:1}]}};',
  'const FBar={slots:Array(10).fill(null),set(i,id){this.slots[i]=id},def(id){return SH.ABIL[id]}};',
  'const UI={focus(){G.uiFocus=false},tip(){},toggleInv(v){G.invOpen=v}}, Level={p:null,onProg(p){this.p=p},atlas:{page:null,show(tab){this.page=tab}}};',
  'const hero=cls=>{const p={race:"human",cls,lvl:60,stars:[],slots:[]};SH.GALAXY.ensure(p);return p};',
  read('Local/Ascension/spellbook.js')
].join('\n;\n');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
   const page=await browser.newPage({viewport:{width:1280,height:720}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e));
   await page.setContent(read('client/head.html').split('<script src=')[0]+'</body></html>');
   await page.addStyleTag({content:read('Local/Ascension/spellbook.css')});
   await page.addScriptTag({content:script});
   const js=expr=>page.evaluate(expr);
   const click=sel=>page.locator(sel).click({timeout:3000});
   const shot=async n=>{if(process.env.SUNDER_SHOTS)await page.screenshot({path:path.join(process.env.SUNDER_SHOTS,n+'.png')})};
   const book=page.locator('#grimoire'),study=page.locator('#study-manuscript');
   const spells=()=>book.locator('.gr-chain [data-sel] strong').allTextContents();
   const tiers=()=>book.locator('.gr-chain strong').allTextContents();
   const query=book.locator('input');
   const item=i=>js('UI.toggleInv(true); $("invPanel").innerHTML="<div class=cell data-idx='+i+'></div>"; $("invPanel").firstElementChild.dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))');
   await js('Level.onProg(hero("fighter"));openSpellbook("spell_pyromancy_1")');
   assert.deepEqual(await spells(),['Halt']);
   assert.deepEqual(await tiers(),['Halt','???','???','???']);
   assert.equal(await book.locator('.gr-list button').count(),1);
   assert.doesNotMatch(await book.textContent(),/Pyromancy|Fireball|Runecraft|Edict|Faith|In bag|\/ 4/);
   await shot('native');
   await query.fill('Edict');
   assert.equal(await book.locator('.gr-list button').count(),0);
   assert.deepEqual(await spells(),[]);
   assert.match(await book.textContent(),/No matching spells/);
   await click('#grimoire [data-action="clear"]');
   await page.keyboard.press('Escape');
   await item(1);
   assert(await study.isVisible());assert(!(await book.isVisible()));
   assert(await study.locator('[data-action=learn]').isDisabled());
   assert.match(await study.textContent(),/Pyromancy Tome/);
   await page.keyboard.press('Escape');
   assert(await js('G.invOpen&&!G.uiFocus'));
   await item(0);
   await shot('study');
   await click('#study-manuscript [data-action=learn]');
   assert.deepEqual(await js('sent.at(-1)'),{t:'learn',id:'spell_pyromancy_1'});
   assert(!(await book.isVisible()));
   await js('Net.you.inv[0]=null;Level.onProg({...Level.p,spells:["spell_pyromancy_1"],prepared:["spell_pyromancy_1"]})');
   assert(!(await study.isVisible()));assert(await book.isVisible());
   assert.deepEqual(await spells(),['Ember']);
   assert.deepEqual(await tiers(),['Ember','???','???','???']);
   assert.equal(await book.locator('.gr-chain button:disabled:not([data-sel])').count(),3);
   assert.doesNotMatch(await book.textContent(),/Fireball|Firebreak|Runecraft/);
   await click('#grimoire [data-fslot="0"]');
   assert.equal(await js('FBar.slots[0]'),'spell_pyromancy_1');
   await click('#grimoire [data-action="unprepare"]');
   assert.deepEqual(await js('sent.at(-1)'),{t:'prepare',id:'spell_pyromancy_1',on:false});
   await js('Level.onProg({...Level.p,prepared:[]})');
   assert.deepEqual(await spells(),['Ember']);
   await click('#grimoire [data-action="prepare"]');
   assert.deepEqual(await js('sent.at(-1)'),{t:'prepare',id:'spell_pyromancy_1',on:true});
   await page.setViewportSize({width:960,height:600});
   await shot('learned');
   await page.keyboard.press('Escape');
   assert(await js('G.invOpen&&!G.uiFocus'));
   await item(3);
   assert(await study.locator('[data-action=learn]').isEnabled());
   await click('#study-manuscript [data-action=learn]');
   assert.deepEqual(await js('sent.at(-1)'),{t:'learn',id:'spell_pyromancy_4'});
   await js('Net.you.inv[3]=null;Level.onProg({...Level.p,spells:["spell_pyromancy_1","spell_pyromancy_4"]})');
   assert.deepEqual(await tiers(),['Ember','???','???','Falling Sun']);
   assert.equal(await book.locator('article h3').textContent(),'Falling Sun');
   assert.equal(await book.locator('.gr-list [aria-pressed=true] em').textContent(),'2');
   assert.doesNotMatch(await book.innerHTML(),/Fireball|Firebreak|spell_pyromancy_[23]/);
   await shot('skipped-tiers');
   await query.fill('Fireball');
   assert.equal(await book.locator('.gr-list button').count(),0);
   await query.fill('Pyromancy');
   assert.deepEqual(await tiers(),['Ember','???','???','Falling Sun']);
   await page.keyboard.press('Escape');
   await js('UI.toggleInv(false); Level.onProg(hero("cleric"));openSpellbook("sanctuary")');
   assert.deepEqual(await spells(),['Sanctuary']);
   assert.doesNotMatch(await book.textContent(),/Ember|Pyromancy/);
   await js('Level.onProg({...hero("fighter"),slots:["sanctuary",null,null]})');
   assert.deepEqual(await spells(),['Halt']);
   assert.doesNotMatch(await book.textContent(),/Sanctuary|Protection/);
   await js('Level.onProg({...Level.p,stars:["fighter:0","human:r7"]})');
   assert.deepEqual(await spells(),['Halt','Edict']);
   await query.fill('Edict');
   assert.deepEqual(await spells(),['Edict']);
   await js('Level.onProg(hero("fighter"))');
   assert.doesNotMatch(await book.textContent(),/Edict/);
   await query.fill('');
   assert.deepEqual(await spells(),['Halt']);
   await js('Level.onProg({...hero("fighter"),race:"unknown"})');
   assert.match(await book.textContent(),/Your spellbook is empty/);
   await js('Level.onProg(hero("fighter")); $("death").classList.remove("hidden")');
   assert(!(await book.isVisible()));
   assert.deepEqual(errors,[]);
   console.log('Spellbook passed. Learned-only schools, missing tiers, search, inventory study, slots, memory controls, grant loss and empty state.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
