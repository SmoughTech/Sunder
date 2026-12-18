'use strict';

// Installed identically on the loopback host and the playable renderer.
// The game's terrain, support and water functions close over separate
// height queries. Supplying supportAt's optional base floor keeps the
// existing bridge decks, placed floors and climbable object tests intact.
function installDigFloor(S,earth){
  const {terrainH,supportAt,waterDepth,waterSpeed,steepAt}=S;
  const depth=(x,z)=>x>S.DUN.x?0:earth.depth(x,z);
  S.terrainH=function(x,z){
    return x>S.DUN.x?terrainH(x,z):earth.height(x,z)
  };
  S.supportAt=function(x,z,y,candidates,base){
    if(base===undefined&&x<=S.DUN.x)base=earth.height(x,z);
    return supportAt(x,z,y,candidates,base)
  };
  // The waterline is a global plane. Do not fill a new dry excavation
  // with an imaginary lake when it crosses that plane.
  S.waterDepth=function(x,z){
    const wet=waterDepth(x,z);
    return wet>0&&depth(x,z)>0?0:wet
  };
  S.waterSpeed=function(x,z){
    const factor=waterSpeed(x,z);
    return factor<1&&depth(x,z)>0?1:factor
  };
  S.steepAt=function(x0,z0,x1,z1,y){
    // Compare with the pre-cut grade. An excavated bank can be walked
    // back out of, including when opened beside an existing hillside.
    const start=depth(x0,z0);
    if(!steepAt(x0,z0,x1,z1,y+start))return false;
    const end=depth(x1,z1);
    return !(start>0&&start>=end||end>0&&earth.height(x1,z1)<=y+.04)
  }
}

function host(){
  return `
  if(typeof earth!=='undefined')(${installDigFloor.toString()})(S,earth);
  function dryCut(x,z){
    return typeof earth!=='undefined'&&x<=S.DUN.x&&earth.depth(x,z)>0
  }
  function surfaceShift(x,z){
    // Wake resting resources only where the supporting floor has fallen.
    // The original item tick handles gravity, bounce, expiry and replication.
    const r=earth.maxRadius;
    for(const it of W.items.values()){
      if(!it.rest||it.wreck||it.st||Math.abs(x-it.x)>r||Math.abs(z-it.z)>r)continue;
      if(!dryCut(it.x,it.z)||it.y<=earth.height(it.x,it.z)+(ITEM_Y[it.type]??.07)+.002)continue;
      it.rest=false;it.vx=it.vy=it.vz=0
    }
  }
  `
}

function patch(input){
  function edit(before,after,count=1){
    const parts=input.split(before);
    if(parts.length!==count+1)throw Error('Review local ground hook near '+before.slice(0,64));
    input=parts.join(after)
  }
  // Scope the facade to this one world. Starting another save in the same
  // process must not capture a previous world's excavation as its baseline.
  const start='function start(opts = {}) {';
  edit(start,'const digShared=S;\n'+start+'\n  const S=Object.create(digShared);');
  edit('ITEMS[it.type] && ITEMS[it.type].float ? S.WL - 0.02',
    'ITEMS[it.type] && ITEMS[it.type].float && !dryCut(it.x,it.z) ? S.WL - 0.02');
  edit('const pg = S.terrainH(p.x, p.z); let tw = (p.y <= Math.max(pg + 0.02, S.WL)',
    'const pg = S.terrainH(p.x, p.z), seaY=dryCut(p.x,p.z)?-Infinity:S.WL; let tw = (p.y <= Math.max(pg + 0.02, seaY)');
  edit('if (p.y <= S.WL && pg < S.WL) p.wet = true;', 'if (p.y <= seaY && pg < seaY) p.wet = true;');
  edit('p.y <= S.WL + 0.05 && S.terrainH(p.x, p.z) < S.WL',
    'p.y <= S.WL + 0.05 && !dryCut(p.x,p.z) && S.terrainH(p.x, p.z) < S.WL',2);
  return input
}

function client(){
  return `
;(()=>{
  if(typeof earth==='undefined')return;
  (${installDigFloor.toString()})(SH,earth);
  if(typeof Items==='undefined')return;
  const set=Items.set;
  Items.set=function(d){
    const result=set.call(this,d);
    if(d.rest&&d.y<SH.WL+.1&&d.x<=SH.DUN.x&&earth.depth(d.x,d.z)>0){
      const it=this.map.get(d.id);
      if(it?.float){this.floats.delete(it);it.float=0}
    }
    return result
  };
})();
`
}

module.exports={client,host,patch};
