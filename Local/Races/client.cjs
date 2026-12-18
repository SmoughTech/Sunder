'use strict';
// Only evaluated inside the local game window. Install the same definitions
// on each side of the socket. Leave the bundled client and shared file alone.
const fs=require('node:fs'),path=require('node:path');
const traits=require('./traits.cjs'),bodies=require('./bodies.cjs');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8').replace(/^\uFEFF/,'').replace(/\r/g,'');
function compile(){
 const source=read('../../client/src/c5_ui.js');
 const begin=source.indexOf('function mouseWorld() {'),end=source.indexOf('\nconst CAM_OFF',begin);
 const anchor='if (c.beast || c.monster) {';
 const aim=source.slice(begin,end);
 if(begin<0||end<=begin||!aim.includes(anchor))throw Error('Review local mouse targeting for updated Sunder.');
 const improved=aim.replace(anchor,`const form=SH.playBodies.plans[c.race];
    if(form){
      const base=(c.gyS??GH(c.pos.x,c.pos.z))+(c.mountC?SH.HORSE.saddle-.35:0)+(c.airY||0);
      const hit=SH.playBodies.sweep(form,c.pos.x,base,c.pos.z,c.yaw,ro,Aim.tmp.copy(ro).addScaledVector(rd,260),.025);
      if(hit&&260*hit.t<best){
        best=260*hit.t;Aim.hover=e;Aim.pt.set(hit.x,hit.y,hit.z);
      }
      continue
    }
    `+anchor);
 return `if(!SH.playBodies){
   if (!SH.RACES.gorgon) (${traits.install.toString()})(SH);
   (${bodies.install.toString()})(SH);
   mouseWorld=${improved};
   const resolveWalls=circleObstaclesY;
   circleObstaclesY=function(p,r,y){
     const player=G.player,plan=player?.pos===p&&SH.playBodies.plans[player.race];
     return resolveWalls(p,plan&&r===.3?plan.radius:r,y)
   };
 }\n`
}
function creator(){
 // Portraits were rendered from the same Studio meshes as the live preview.
 // Keep the stock creator available for client builds without the new shell.
 const catalog=JSON.parse(read('../../Studio/portraits.json'));
 return 'if(globalThis.SunderCreator){globalThis.SunderCreator.modelsLoaded('+JSON.stringify(catalog)+')}else{'+read('creator.js')+'\n}';
}
module.exports={compile,creator};

