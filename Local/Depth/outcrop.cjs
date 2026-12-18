'use strict';
// The host already saves boulder HP and sends it when chunks are loaded.
// Attach HP to the existing clink, too. The normal loot roll, item, XP,
// hardness, collision shape and lifetime remain entirely under Sunder's control.
const fs=require('node:fs'),path=require('node:path');

function patch(source){
  function swap(before,after){
    if(source.split(before).length!==2)throw Error('Check the local ore integration near '+before.slice(0,46));
    source=source.replace(before,()=>after);
  }
  // Mine dungeons scale the original hit count by depth. Their rocks are
  // temporary, so no extra world data is needed to remember that starting HP.
  swap('r.hp = Math.round(r.hp * (1 + 0.25 * depth));','r.hp = Math.round(r.hp * (1 + 0.25 * depth)); r.lodeCap = r.hp;');
  swap("hp: r.hp, ore: r.ore || ''","hp: r.hp, ore: r.ore || '', lodeCap: r.lodeCap");
  swap("ev({ k: 'mine', x: r2(hx), z: r2(hz), ore: O ? 1 : 0 });",
       "ev({ k: 'mine', x: r2(hx), z: r2(hz), ore: O ? 1 : 0, rockId: O ? rk.id : undefined, hp: O ? rk.hp : undefined });");
  return source;
}

function client(){
  return fs.readFileSync(path.join(__dirname,'facets.js'),'utf8').replace(/^\uFEFF/,'')+'\n';
}
module.exports={patch,client};
