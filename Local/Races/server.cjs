'use strict';
// Build the loopback game in memory. The upstream modules are read-only.
// A stale anchor fails before server.start can open a world or start saving.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const traits=require('./traits.cjs'),bodies=require('./bodies.cjs');
const file=path.resolve(__dirname,'../../server/server.js');
let game,definitions;
function shared(){
 if(!definitions){
   const S=require('../../shared/shared.js');
   traits.install(S);
   bodies.install(S);
   require('../Environment/Trails/network.cjs')(S);
   for (const name of ['lexicon','cards','magic','galaxy']) require('../Ascension/'+name+'.js')(S);
   definitions=S
 }
 return definitions
}
function patch(source){
 function edit(old,code){
   const at=source.indexOf(old);
   if(at<0||source.indexOf(old,at+1)!==-1)throw Error('Sunder Local server integration needs review near '+old.slice(0,60));
   source=source.slice(0,at)+code+source.slice(at+old.length)
 }
 edit("const S = require('../shared/shared.js');","const S = localShared;");
 // A profile stores horizontal coordinates only. Rejoining on a crossing
 // should put the character on its surface without overriding a ship or bed.
 edit('let onDeck = null; if (prof && prof.deck)', `
    if(prof && !prof.deck && S.trails.bridge(p.x,p.z)){
      p.y=Math.max(S.terrainH(p.x,p.z),S.trails.deck(p.x,p.z,Infinity));
    }
    let onDeck = null; if (prof && prof.deck)`);
 edit('const CHAR_SLOTS = 5;', 'const CHAR_SLOTS = 5 + Object.keys(S.playBodies.plans).length;');
 for(const assign of ['c.race = pg.race;', 'c.race = m.prog.race;']){
   edit(assign,assign+' c.rad = S.playBodies.plans[c.race]?.radius || .3;')
 }
 edit('const d = Math.hypot(dx, dz) - (t.rad - 0.3); if (d > reach || d < 0.01) continue;',`
      const plan = S.playBodies.plans[t.race];
      if (plan) {
        const d=S.playBodies.melee(plan,t,a,fx,fz,cosLim,reach);
        if(d!==null&&(d<=.9||losClear(a.x,a.z,t.x,t.z)))cands.push({t,d});
        continue;
      }
      const d = Math.hypot(dx, dz) - (t.rad - 0.3); if (d > reach || d < 0.01) continue;`);
 edit('const q = axisHit(p0, p1, c.x, c.z); if (q.d < R + c.rad',`
        const plan = S.playBodies.plans[c.race];
        if (plan) {
          const q=S.playBodies.sweep(plan,c.x,cy,c.z,c.yaw,p0,p1,Math.max(0,R-.3));
          if(q) {
            const dd=(q.x-p0.x)**2+(q.z-p0.z)**2;
            if(dd<hd){hd=dd;hit={c,q}}
          }
          continue;
        }
        const q = axisHit(p0, p1, c.x, c.z); if (q.d < R + c.rad`);
 edit('function segFromHeight(c, q) {','function segFromHeight(c, q) { if(q.zone) return q.zone;');
 // A serpent coil, a vortex and the spider leg fan use leg armour. They
 // are not a pair of human shins and cannot drop a human leg on the ground.
 edit('const piece = SEG_PIECE[seg];',`const piece = S.playBodies.plans[t.race] && t.race!=='rat-king' && /^(thigh|shin)/.test(seg) ? null : SEG_PIECE[seg];`);
 edit('tx = at.x; tz = at.z; ty = clamp(c.aimY, at.y + 0.15, at.y + H * 0.97);',`
      const plan=S.playBodies.plans[at.race];
      if(plan&&Math.hypot(c.aimX-at.x,c.aimZ-at.z)<1.48){
        tx=c.aimX;tz=c.aimZ;ty=clamp(c.aimY,at.y+.05,at.y+plan.top+(at.mount?HORSE.saddle-.35:0))
      }else{tx=at.x;tz=at.z;ty=clamp(c.aimY,at.y+.15,at.y+H*.97)}
    `);
 return traits.patch(source)
}
function load(){
 if(game)return game;
 let source=require('../Depth/server.cjs').patch(patch(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')));
 for (const name of ['cards','magic','galaxy','hero']) {
   const mod = require('../Ascension/'+name+'.cjs');
   source=(mod.patch || mod)(source);
 }
 // The live server hands its road plan to each client as it joins, so nobody's PC has to redo the survey.
 { const at="t: 'welcome', lifts: workings.cars(),";
   if(source.split(at).length!==2)throw Error('Sunder live server: review the join message');
   source=source.replace(at,at+" survey: { seed: S.terrain() && S.terrain().seed, roads: S.trails.routes() },"); }
 const mod={exports:{}};
 const run=vm.compileFunction(source,['exports','require','module','__filename','__dirname','localShared'],{filename:file});
 run(mod.exports,createRequire(file),mod,file,path.dirname(file),shared());
 if(typeof mod.exports.start!=='function')throw Error('Missing Sunder local host');
 game=mod.exports;
 return game
}
module.exports={load,shared,patch};

