'use strict';
// A survey contains the seed, excavations and the miner. No terrain mesh is saved.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function validate(input){
  const pos=(x,y,z)=>[x,y,z].every(Number.isFinite)&&Math.abs(x)<36&&Math.abs(z)<36&&y>=-27&&y<=18;
  if(input?.format!=='sunder.ridge.1'||!Number.isSafeInteger(input.seed)||!Array.isArray(input.cuts)||
     input.cuts.length>60000||!pos(input.p?.x,input.p?.y,input.p?.z)||!/^[a-z-]{2,20}$/.test(input.race)||
     !Array.isArray(input.lamps)||input.lamps.length>100)throw Error('Invalid survey record.');
  for(const e of input.cuts){
    if(!pos(e.x,e.y,e.z)||!(Number.isFinite(e.r)&&e.r>=.3&&e.r<=1.8)||
        e.x2!=null&&(!pos(e.x2,e.y2,e.z2)||Math.hypot(e.x2-e.x,e.y2-e.y,e.z2-e.z)>4)||
        typeof e.fill!=='boolean'||!['soil','stone','grass','crystal','copper','iron'].includes(e.kind))throw Error('Invalid cut.');
  }
  if(input.lamps.some(l=>!pos(l.x,l.y,l.z)))throw Error('Invalid torch.');
  // A piece stays keyed to its original node after it changes hands. Older
  // surveys only measured how many cuts the player made, with no inventory.
  input.ore??={};
  if(typeof input.ore!=='object'||Array.isArray(input.ore)||Object.keys(input.ore).length>4096)
    throw Error('Invalid ore survey.');
  for(const [id,d] of Object.entries(input.ore)){
    if(!/^\d{1,4}:\d{1,2}$/.test(id)||!d||typeof d.item!=='string'||
       !/^(coal|(?:copper|tin|iron|titanium|mythril|star)_ore)$/.test(d.item)||
       (d.collected!==true&&!pos(d.x,d.y,d.z)))throw Error('Invalid ore piece.');
  }
  return input
}
module.exports=function storage(dir){
  fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,'ridge.json'),prev=file+'.prev',buffer=file+'.new';
  const blank=()=>({format:'sunder.ridge.1',seed:crypto.randomInt(1,0x7fffffff),p:{x:0,y:0,z:6},race:'dwarf',lamps:[],cuts:[]});
  let world;
  function commit(next){
    const text=JSON.stringify(validate(next));
    if(text.length>24*1024*1024)throw Error('Survey is too large.');
    fs.writeFileSync(buffer,text,{flush:true});
    if(fs.existsSync(file))fs.copyFileSync(file,prev);
    fs.renameSync(buffer,file);
    world=next;
    return true
  }
  function open(){
    if(!world){
      if(!fs.existsSync(file))commit(blank());
      else try{world=validate(JSON.parse(fs.readFileSync(file,'utf8')))}
      catch(e){
        if(!fs.existsSync(prev))throw Error('Survey is unreadable. The file was left intact.');
        const old=validate(JSON.parse(fs.readFileSync(prev,'utf8')));
        fs.renameSync(file,file+'.unreadable-'+Date.now());
        commit(old)
      }
    }
    return world
  }
  function write(next){
    if(next.seed!==open().seed)throw Error('A different survey is active.');
    return commit(next)
  }
  function fresh(next){
    write(next);
    fs.copyFileSync(file,path.join(dir,'ridge-'+next.seed+'-'+Date.now()+'.json'),fs.constants.COPYFILE_EXCL);
    const empty=blank();empty.race=next.race;empty.muted=!!next.muted;commit(empty);
    return empty
  }
  return {open,write,fresh}
};
