
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict');
const here=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(here,p),'utf8');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'sunder-atlas-'));

const head=read('client/head.html').split('<script src=')[0];
const css=['creation','level-ui','card-ui','spellbook'].map(id=>read('Local/Ascension/'+id+'.css')).join('\n');
const html=head.replace('</head>',()=>'<style>'+css+'</style></head>')+'<script>\n'+
 read('shared/shared.js')+'\n;const SH=window.SHARED;\n('+require('../Local/Races/traits.cjs').install.toString()+')(SH);\n'+
 ['lexicon','cards','magic','galaxy'].map(n=>';('+require('../Local/Ascension/'+n+'.js').toString()+')(SH);').join('\n')+
 `\nconst $=id=>document.getElementById(id),G={},UI={focus(){}},Keys={lab:{},label:k=>({ab1:'Z',ab2:'X',ab3:'T',ab4:'Y',ab5:'U'})[k]},Input={},Net={name:"Aryk",you:{}},escH=s=>String(s),send=m=>{window.last=m;};\n`+
 read('client/src/c7_level.js').split('/* ================= AIM:')[0]+
 read('client/src/c7b_galaxy.js')+'\n'+read('Local/Ascension/spiral.js')+'\n'+read('Local/Ascension/level-ui.js')+'\n'+
 `const p={lvl:31,cls:"fighter",race:"human",attrs:SH.RACES.human.attrs,stars:[],slots:[],xp:1652,need:3877,pts:3,cards:[],packs:2};SH.GALAXY.ensure(p); Level.onProg(p); Level.toggle(true);\n</script></body></html>`;
const file=path.join(temp,'atlas.html');
fs.writeFileSync(file,html);
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('console',msg=>console.log(msg.text().slice(0,150)));
  page.on('pageerror',e=>errors.push(e));
  await page.goto(require('url').pathToFileURL(file).href);
  const run=s=>page.evaluate(s);
  const shot=async(name,s)=>{
    await run(s+';true');
    await new Promise(r=>setTimeout(r,260));
    
    const out=path.join(temp,name+'.png');
    await page.screenshot({path:out});
    console.log(out);
  };
  await shot('stats','Level.toggle(true);Abil.onYou({ab:[["second_wind",0],["resolve",0],["rally",0],null,null]})');
  await shot('galaxy','Galaxy.toggle(true)');
  const cam=()=>run('({...Level.atlas.camera})');
  const waitFrame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  const button=act=>page.locator('#sundAtlas [data-act="'+act+'"]').first().click();
  const box=await page.locator('#sundAtlas canvas').boundingBox();
  const point=async query=>{
    const v=await run("(()=>{const q="+query+";return [q.x,q.y]})()");
    return [box.x+v[0],box.y+v[1]];
  };
  assert.equal(await run('Level.atlas.dots.length'),2248);
  assert.equal(await run('Level.atlas.labels.filter(l=>l.family).length'),6);
  const start=await cam();
  await page.waitForFunction(spin=>Level.atlas.camera.spin>spin,start.spin);
  await button('spin');
  const still=await cam();
  await waitFrame();
  assert.equal((await cam()).spin,still.spin);
  const drag=async(button,dx,dy)=>{
    const x=box.x+77,y=box.y+71;
    await page.mouse.move(x,y);
    await page.mouse.down({button});
    await page.mouse.move(x+dx,y+dy,{steps:3});
    await page.mouse.up({button});await waitFrame();
  };
  await drag('left',80,-50);
  const rotated=await cam();
  assert(Math.abs(rotated.spin-still.spin)>.4&&rotated.tilt<still.tilt);
  await drag('right',41,21);
  const moved=await cam();
  assert(moved.x<rotated.x&&moved.y<rotated.y&&moved.spin===rotated.spin);
  const rootPoint=()=>point("Level.atlas.dots.find(q=>q.s.id==='fighter:0')");
  const [px,py]=await rootPoint();
  await page.mouse.move(px,py);await page.mouse.wheel(0,-120);await waitFrame();
  assert((await cam()).z>1);
  const [xx,yy]=await rootPoint();
  assert(Math.hypot(px-xx,py-yy)<1.1,'keep the star under the pointer when zooming');
  await page.mouse.click(xx,yy);
  assert.equal(await run('Level.atlas.sel.id'),'fighter:0');
  await button('fit');
  assert.equal((await cam()).z,1);
  await page.mouse.click(...await point("Level.atlas.labels.find(q=>q.family==='mage')"));
  assert.equal(await run('Level.atlas.family'),'mage');
  await button('fit');
  await button('spin');
  await page.mouse.move(...await rootPoint());await waitFrame();
  assert.equal(await run('Level.atlas.hover.s.id'),'fighter:0');
  const hover=await cam();await waitFrame();assert.equal((await cam()).spin,hover.spin);
  await page.mouse.click(...await point('Level.atlas.labels.find(q=>q.race)'));
  assert.equal(await run('Level.atlas.page'),'heritage');
  assert.equal(await run('Level.atlas.queued'),null);
  await shot('heritage',`Level.atlas.show('heritage')`);
  await shot('family',`Level.atlas.branchView('fighter','trunk')`);
  await shot('branch',`Level.atlas.branchView('fighter','knight')`);
  await run(`for(let i=1;i<=9;i++){SH.GALAXY.spend(p,'fighter:'+i)}SH.GALAXY.spend(p,'knight:2:0');Level.atlas.refresh();Level.atlas.jump(Level.atlas.stars.find(s=>s.branch==='knight' && s.tier===2 && s.kind==='orb'));true`);
  await shot('orb',`Level.atlas.draw()`);
  await run(`const select=document.querySelector('#sundAtlas select[data-orb]');select.value='mage';select.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#sundAtlas [data-act="buy"]').click();if(last.target!=='mage')throw Error('Orb target failed');true`);
  await run(`for(const race of Object.keys(SH.GALAXY.races)){p.race=race;Level.atlas.show('heritage');if(Level.atlas.dots.length<17)throw Error(race+' missing stars')};true`);
  await run(`p.race='human';for(const [family,obj] of Object.entries(SH.GALAXY.families)){Level.atlas.branchView(family,null);for(const id of obj.classes)Level.atlas.branchView(family,id)};true`);
  await run(`Level.atlas.show('stats');document.querySelector('#sundAtlas [data-key="str"]').click();if(last.a!=='str')throw Error('Attribute button failed');Level.atlas.show('galaxy');Level.atlas.jump(SH.GALAXY.stars["human:r2"]);document.querySelector('#sundAtlas [data-act="buy"]').click();if(last.id!=='human:r2')throw Error('Star button failed');true`);
  await page.setViewportSize({width:960,height:600});
  await shot('small',`Level.toggle(true)`);
  await shot('small-map',`Galaxy.toggle(true)`);
  await page.keyboard.press('Escape');
  if(!await run(`document.querySelector('#sundAtlas').classList.contains('hidden')`))throw Error('Escape failed');
  assert.equal(await run('Level.atlas.queued'),null);
  if(errors.length)throw errors[0];
  console.log('OK');
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

