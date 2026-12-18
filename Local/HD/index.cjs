'use strict';
// Loaded only by the local Electron shell. Read the same mesh factories as
// Character Studio, but no preview scene, controls, camera, or editor loop.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const races=require('../Races/client.cjs');
const sources={
 Frogman:'body armor props face',
 Djinn:'forms body armor props face vortex',
 Studio:'foot-hair hand-art hand-mesh hands tails groom hd-court hd-hearth hd-feral hd-beasts hd-equine hd-heirlooms hd-kit pelt heritage cloth grip-fit armory wardrobe roster gait motion spirit rat-head rat-robe rat-regalia rat-swarm rat-king arachnid skitter arachnid-gear gorgon-face serpents gorgon-coil gorgon creatures helms wild-helms royal-helms slots hat-fit arms lower back rig',
 'Local/HD':'blades hafts arcana ranged forge loadout locomotion polearms combat grips rat-ik spider-ik coil-ik djinn-motion race-motion race-fx'
};
function read(file){return fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')}
function build(pref='hd'){
 const adapt=require('./fit-source.cjs');
 const scripts=[];
 for(const [dir,names] of Object.entries(sources))for(const n of names.split(' ')){
  const f=dir+'/'+n+'.js';
  let code=adapt(f,read(f));
  if(f==='Studio/grip-fit.js'){
    const line='const goals=plan(m,P,B,M);';
    if(!code.includes(line))throw Error('Unexpected grip solver revision');
    code=code.replace(line,'const goals=m.liveGrip?m.liveGrip(P,B,M):plan(m,P,B,M);')
  }
  // Make Studio globals private. Game references such as Character and ITEMS
  // resolve against the existing playable renderer in this same JS realm.
  const namesOut=[...new Set(Array.from(code.matchAll(/window\.(\w+)\s*=(?!=)/g),a=>a[1]))];
  scripts.push('// '+f+'\n'+code+'\n;'+namesOut.map(a=>'var '+a+'=window.'+a+';').join(''))
 }
 const js="(()=>{ 'use strict'; if(globalThis.PlayHD)return; const window=Object.create(null), preference="+JSON.stringify(pref)+";\n"+
 races.compile()+scripts.join('\n')+'\n'+read('Local/HD/render.js')+'\n})();\n//# sourceURL=sunder-local-models.js';
 new Function(js);
 return js
}
const choices={hd:'Studio HD',classic:'Original',djinn:'Djinn', 'rat-king':'Rat King',arachnid:'Arachnid',gorgon:'Gorgon'};
function launcher(labels){
 const field=document.getElementById('paddr');if(!field||document.getElementById('modelDetail'))return;
 field.style.width='169px';
 const label=document.createElement('label'),sel=document.createElement('select');
 label.textContent='Character models';sel.id='modelDetail';label.appendChild(sel);
 Object.assign(sel.style,{font:'15px system-ui',color:'var(--ink)',background:'#18140f',border:'1px solid var(--line)',padding:'8px',borderRadius:'3px',height:'40px',width:'176px',cursor:'pointer'});
 const group=document.createElement('optgroup');group.label='Visual previews';
 for(const [key,name] of Object.entries(labels)){
   const item=new Option(name,key);(key==='hd'||key==='classic'?sel:group).appendChild(item)
 }
 sel.appendChild(group);sel.add(new Option('Load Studio outfit…','outfit'));
 const input=document.createElement('input');
 input.type='file';input.accept='.json,application/json';input.hidden=true;
 label.append(input);input.style.display='none';
 field.closest('.fields').append(label);
 const hint=document.createElement('div');hint.id='modelHint';hint.className='sub';
 const slot=document.getElementById('statusSub');slot.parentElement.append(hint);
 function show(){
   const preview=sel.selectedOptions[0].parentElement===group;
   hint.textContent=sel.value==='outfit'?'Cosmetic outfit only. Your equipped items and stats stay the same.':preview?'Costume preview for your hero.':sel.value==='hd'?'Join to shape your hero or continue your journey.':'Original models for the original races. New races use their own models.';
   hint.style.color='var(--dim)';hint.style.fontSize='12px';hint.style.marginTop='3px';
 }
 // Preview forms are opt-in for this launch. Only the quality choice persists.
 try{sel.value=localStorage.getItem('sunder.local.models')==='classic'?'classic':'hd'}catch{}
 let last=sel.value;
 input.oncancel=()=>{sel.value=last;show()};
 input.onchange=async()=>{
   const f=input.files[0];input.value='';
   try{
     if(!f||f.size>8000000)throw Error();
     const o=JSON.parse(await f.text()),d=o.character;
     if(o.format!=='sunder.character-studio.v1'||!d?.gear||typeof d.gear.torso!=='string')throw Error();
     const gear={};
     for(const k of ['helmet','torso','arms','legs','feet','back','main','off']){
       const id=d.gear[k]||'';
       if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{0,70}$/.test(id))throw Error();
       gear[k]=id
     }
     sel.studioOutfit=gear;sel.value=last='outfit';show()
   }catch{sel.value=last;show();hint.textContent='Choose a Character Studio equipment JSON file.'}
 };
 sel.onchange=()=>{if(sel.value==='outfit'){sel.value=last;input.click();return}last=sel.value;show();try{localStorage.setItem('sunder.local.models',sel.value==='classic'?'classic':'hd')}catch{}};
 show()
}
async function install(wc,menu){
 let mode='hd';
 if(menu&&!menu.isDestroyed()){
   try{const choice=await menu.executeJavaScript("(()=>{const e=document.getElementById('modelDetail');return e?.value==='outfit'?e.studioOutfit:e?.value})()");if(typeof choice==='string'&&Object.hasOwn(choices,choice))mode=choice;else if(choice&&typeof choice==='object')mode={outfit:choice}}catch{}
 }
 if(wc.isDestroyed())return;
 try{
   await wc.executeJavaScript(build(mode));
   await wc.executeJavaScript(races.creator()).catch(err=>console.error('Local creator failed',err.message));
 }catch(err){
   console.warn('Studio models unavailable',err.message);
   if(!wc.isDestroyed())await wc.executeJavaScript("(()=>{const b=document.createElement('div');b.style='position:fixed;inset:16px auto auto 16px;background:#261c13;color:#f7e5be;padding:12px;z-index:2147483647;pointer-events:none';b.textContent='Studio models unavailable. Playing with original models.';document.body.append(b);setTimeout(()=>b.remove(),9500)})()").catch(()=>{})
 }
}
module.exports={build,install,creator:races.creator,launcher:'('+launcher.toString()+')('+JSON.stringify(choices)+')'};

