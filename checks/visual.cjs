'use strict';
const {chromium}=require('playwright'), fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),run=fs.mkdtempSync(path.join(__dirname,'desktop-'));
let browser;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const log=(...args)=>fs.appendFileSync(path.join(run,'run.log'),args.join(' ')+'\n');
let game,win,issues=0,finished=false;
const js=s=>win.evaluate(s);
const snap=async id=>{
 await pause(450);
 await win.screenshot({path:path.join(run,id+'.png')});
 log('capture',id)
};
const wait=async(s,limit=125000)=>{
 const end=Date.now()+Math.max(limit,26000);
 while(Date.now()<end){if(await js(s))return;await pause(200)}
 throw Error('Timeout: '+s)
};
async function end(err){
 if(finished)return;finished=true;
 if(err){log('ERROR',err.stack||err);issues++;try{await snap('failure')}catch{}}
 if(game)game.stop();log(issues?'FAIL':'PASS');await browser?.close();process.exit(issues?1:0)
}
process.on('uncaughtException',end);process.on('unhandledRejection',end);
setTimeout(()=>end(Error('desktop timeout')),470000);
(async()=>{
 const api=require('../Local/Races/server.cjs'),S=api.shared(),port=20000+Math.floor(Math.random()*20000);
 await new Promise((resolve,reject)=>{game=api.load().start({name:'Sunder test',port:{host:'127.0.0.1',port},save:path.join(run,'test.json'),log,onError:reject,onListening:resolve})});
 log('Listening',port);
 browser=await chromium.launch({headless:true, executablePath:process.env.CHROME_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 win=await browser.newPage({viewport:{width:+process.env.QAW||1440,height:+process.env.QAH||850}});
 win.on('console',msg=>{if(msg.type()==='error')log('console',msg.text().slice(0,350))});
 win.on('pageerror',e=>{issues++;if(issues<10)log('pageerror',e.stack)});
 await win.goto(require('node:url').pathToFileURL(path.join(root,'game/index.html')).href+'?launch=1&server=ws://127.0.0.1:'+port);
 await wait("document.querySelector('#csCreate')?.offsetWidth>0",15000);
 const click=sel=>js("document.querySelector("+JSON.stringify(sel)+").click()");
 await click('[data-race="djinn"]');await snap('creation');await click('#csCreate');await snap('appearance');
 await click('#csCreate');await click('[data-cls="mage"]');await js("document.getElementById('cName').value='Iona'");
 await snap('calling');await click('#csCreate');
 await wait("Net.connected&&G.player?.state==='active'&&Preload.ran&&!Preload.busy");
 const first=await js("({model:PlayHD.status().current,inv:G.invOpen,bag:PlayHD.status().doll,distance:Math.hypot(G.camTarget.x-G.player.pos.x,G.camTarget.z-G.player.pos.z)})");
 if(!first.model||first.inv||first.bag||first.distance>4)throw Error('Unready world '+JSON.stringify(first));
 await snap('arrival');
 const c=[...game.world.chars.values()].find(o=>o.name==='Iona'&&o.kind==='player');
 log('Created',c.race,c.prog.cls,c.prog.lvl);
 if(c.race!=='djinn'||c.prog.cls!=='mage')throw Error('Creator submitted wrong hero');
 const d=game._debug;
 d.invAdd(c,'book_pyromancy',2);d.invAdd(c,'scroll_pyromancy_2',1);d.invAdd(c,'wand',1);
 d.gainXp(c,5000,'admin',true);c.youDirty=true;
 await wait("Level.p?.lvl>1 && Net.you.inv.some(i=>i?.id==='book_pyromancy')");
 await js("Level.toggle(true)");await snap('level');
 await js("Level.atlas.show('galaxy')");await snap('galaxy');
 if(!await js("Level.atlas.dots.length===2248&&Level.atlas.labels.filter(b=>b.family).length===6"))throw Error('Spiral missing arms');
 if(!await js(`(()=>{
   const a=Level.atlas,crusader=a.byId['crusader:2:0'],templar=a.byId['templar:2:0'];
   const start=a.dots.find(q=>q.s===crusader).radius;
   a.camera=a.spiral.initial();a.centerAt(crusader,6);a.draw();
   return [crusader,templar].every(s=>{
     const dot=a.dots.find(q=>q.s===s),label=a.labels.find(b=>b.s===s);
     return dot&&dot.radius>start*2&&label&&label.y>dot.y+dot.radius&&Math.abs(label.x-dot.x)<label.w/2;
   });
 })()`))throw Error('Galaxy focus stars or captions missing on zoom');
 await snap('galaxy-focus');
 await js("Level.atlas.show(null);openSpellbook()");
 if(await js("/pyromancy|firebolt/i.test(document.querySelector('#grimoire').textContent)"))throw Error('Unlearned tome appeared in spellbook');
 await snap('native');await click('#grimoire [data-action=close]');
 await js("Level.atlas.show('heritage')");await snap('heritage');
 await js("Level.atlas.show(null);UI.toggleInv(true);document.querySelector('#invPanel .cell[data-idx=\"0\"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");await snap('book');
 await click('#study-manuscript [data-action="learn"]');
 await wait("Level.p.spells.includes('spell_pyromancy_1')&&document.querySelector('#grimoire[open] [data-fslot]')!==null",6000);
 await click('#grimoire [data-fslot="0"]');
 await wait("FBar.slots[0]==='spell_pyromancy_1'",5000);await snap('prepared');
 await js("document.querySelector('#grimoire [data-action=close]').click()");
 await wait('G.invOpen');
 await snap('inventory');
 await js("document.getElementById('sd-packs').click()");await snap('pack');
 await click('#sd-modal [data-act=rip]');
 await wait("document.querySelectorAll('#sd-modal [data-turn]').length===5",8000);
 await pause(1000);await snap('deal');
 for(let i=0;i<5;i++){await click('[data-turn="'+i+'"]');await pause(390)}
 const looseCount="Net.you.inv.find(i=>i?.id==='card_stack')?.inv.reduce((n,i)=>n+i.n,0)";
 await wait("!Level.p.pack&&Net.you.inv.filter(i=>i?.id.startsWith('card_')&&i.id!=='card_pack').length===1&&"+looseCount+"===5",9500);
 await wait("document.querySelectorAll('#sd-modal .sd-settled .sd-face').length===5",9000);
 log('Visible cards', await js("JSON.stringify([...document.querySelectorAll('#sd-modal .sd-face')].map(s=>[s.querySelector('strong').innerText,s.clientWidth,s.clientHeight,getComputedStyle(s).transform]))"));
 await snap('flipped');
 await pause(750);await js("document.querySelector('#sd-modal [data-act=close]')?.click();if(!G.invOpen)UI.toggleInv(true)");
 await wait("document.querySelector('#grid .cell.sd-card-stack .cnt')?.textContent==='5'",9500);
 await snap('stack');
 await win.locator('#grid .cell.sd-card-stack').click({timeout:12000});
 await wait(`document.querySelectorAll('#sd-modal [data-card][data-bag="1"]').length===5`,9500);
 await snap('loose');
 await click('#sd-modal [data-act=move]');await wait('Level.p.cards.length===1&&'+looseCount+'===4',9000);
 await snap('deck');
 await click('#sd-modal [data-card][data-bag="0"]');
 await click('#sd-modal [data-act=swap]');
 await click('#sd-modal [data-bag="1"].sd-target');
 await pause(450);
 await click('#sd-modal [data-card][data-bag="0"]');
 await click('#sd-modal [data-act=move]');await wait('Level.p.cards.length===0&&'+looseCount+'===5',9000);
 await click('#sd-modal [data-card][data-bag="1"]');
 await click('#sd-modal [data-act=drop]');
 await click('#sd-modal [data-act=confirmDrop]');
 await wait(looseCount+'===4',9000);
 log('Verified one inventory stack, add, swap, remove and single-copy drop');
 await js("document.querySelector('#sd-modal [data-act=close]').click();UI.toggleInv(false);send({t:'inv',op:'equip',idx:Net.you.inv.findIndex(i=>i?.id==='wand')})");
 await wait("Net.you.equip.main==='wand'",8000);
 await js("FBar.set(0,'spell_wishcraft_1')");
 await wait("FBar.slots[0]==='spell_wishcraft_1'",8000);
 await js("FBar.cast(0)");await pause(1200);
 if(!c.acd.spell_wishcraft_1)throw Error('Native cast failed');log('Native spell cast verified');
 log('Completed',await js("JSON.stringify({lvl:Level.p.lvl,items:Net.you.inv.filter(Boolean).map(o=>o.id),book:Level.p.spells})"));
 await end()
})().catch(end);
