'use strict';
// The packaged client and the local shell share the same mesh factories as
// Character Studio, but no preview scene, controls, camera, or editor loop.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const races=require('../Races/client.cjs');
const sources={
 Frogman:'body armor props face',
 Djinn:'forms body armor props face vortex',
 Studio:'foot-hair hand-art hand-mesh hands tails groom hd-court hd-hearth hd-feral hd-beasts hd-equine hd-heirlooms hd-kit pelt heritage cloth grip-fit armory wardrobe roster gait motion spirit rat-head rat-robe rat-regalia rat-swarm rat-king arachnid skitter arachnid-gear gorgon-face serpents gorgon-coil gorgon creatures helms wild-helms royal-helms slots hat-fit arms lower back rig',
 'Local/HD':'surfaces hand-detail blades hafts arcana ranged forge loadout wearables locomotion polearms combat grips rat-ik spider-ik coil-ik djinn-motion race-motion race-fx'
};
function read(file){return fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')}
function build(){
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
 const js="(()=>{ 'use strict'; if(globalThis.PlayHD)return; const window=Object.create(null);\n"+
 races.compile()+scripts.join('\n')+'\n'+read('Local/HD/render.js')+'\n})();\n//# sourceURL=sunder-local-models.js';
 new Function(js);
 return js
}
module.exports={build,creator:races.creator};
