'use strict';
const fs=require('node:fs'),path=require('node:path');
// Patch the local in-memory host only. Exact anchors make a changed engine
// fail during startup, before an existing world could be loaded and rewritten.
exports.patch=function patch(input){
  let src=require('./movement.cjs').patch(require('./outcrop.cjs').patch(input));
  const replace=(a,b,n=1)=>{
    if(src.split(a).length!==n+1)throw Error('Review the workings hook at '+a.slice(0,53));
    src=src.split(a).join(b)
  };
  const profiles='carry: c.carry, x: c.x, z: c.z, deck: deckSave(c)';
  replace(profiles,'carry: c.carry, x: workings.anchor(c).x, z: workings.anchor(c).z, deck: deckSave(c)',3);
  replace('v: 1, tv: 2, hw:','v: 1, tv: 2, workings: workings.stores, hw:');
  replace('S.setTerrain(S.genTerrain(d.seed)); syncIsleFort();','workings.load(d.workings); S.setTerrain(S.genTerrain(d.seed)); syncIsleFort();');
  replace("if (m.t === 'social') { socialOp(c, m); return; }","if(m.t==='workings'){ workings.command(c,m);return }\n    if (m.t === 'social') { socialOp(c, m); return; }");
  // Underground, a boulder in reach is mined by the original code below.
  // Only a swing that finds no boulder cuts into the rock face.
  replace('function worldHit(a) {','function worldHit(a) { const site=workings.at(a.x); if(site&&!workings.lodeAhead(a,site))return workings.impact(a,site);');
  replace('W.rocks.delete(rk.id); navDirty(rk.x, rk.z, rk.s + 1);','workings.mined(rk); W.rocks.delete(rk.id); navDirty(rk.x, rk.z, rk.s + 1);');
  // Their collision is part of the tunnel's own walking test on both sides.
  replace('else { if (!W.rocks.has(o.id) || (o.y || 0) + o.s * 0.95 <= c.y + CLIMB.step) return; R = o.s * 0.85 + c.rad - 0.02; }',
    'else { if (!W.rocks.has(o.id) || o.lode != null || (o.y || 0) + o.s * 0.95 <= c.y + CLIMB.step) return; R = o.s * 0.85 + c.rad - 0.02; }');
  replace('[...W.rocks.values()].map(SV.rocks)','[...W.rocks.values()].filter(r => r.lode == null).map(SV.rocks)');
  // Uncovered boulders must not raise the surface's regrowth target.
  replace('if (!W.rockGoal || W.rockGoal < W.rocks.size) W.rockGoal = Math.max(W.rocks.size, 300); if (W.rocks.size >= W.rockGoal ||',
    'const rockN = W.rocks.size - workings.lodeCount(); if (!W.rockGoal || W.rockGoal < rockN) W.rockGoal = Math.max(rockN, 300); if (rockN >= W.rockGoal ||');
  const attack='const cc = c.c; cc.t += dt; const w = c.w;';
  replace(attack,attack+' if(w?.mine && !c.aimId && cc.st==="windup" && workings.digging(c))cc.held=false;');
  replace('if (m.atk && DIRS.includes(m.atk)) startAttack(c, m.atk);',
    'if (m.atk && DIRS.includes(m.atk)) { if(m.arm && !c.armed && WEAPONS[c.equip.main]?.mine && !c.aimId && workings.digging(c))setArmed(c,true); startAttack(c, m.atk); }');
  // A lift rider is carried by the car. Place them after the game's own
  // movement each tick, and tell newcomers where each car is.
  const steps="if (c.state === 'active' && c.frozenT <= 0 && !c.sp) updateCombat(c, dt);";
  replace(steps,steps+' if(c.lift)workings.ride(c);');
  replace("t: 'welcome', s2: cl.s2tok,", "t: 'welcome', lifts: workings.cars(), s2: cl.s2tok,");
  // The built mine shaft is the way down. F at the pit-head rides the lift
  // to this tile's workings in place of the original six-level dungeon.
  replace('function mineEnter(c, st) {','function mineEnter(c, st) { return workings.enter(c, st);');
  // The original native item packets and E pickup logic are retained. Limit
  // interaction to the current floor when two passages share the same X/Z.
  replace('it.y += S.terrainH(x, z); if (rest) it.y = S.terrainH(x, z) + (ITEM_Y[type] != null ? ITEM_Y[type] : 0.07);',
    'const ground=workings.at(x); if(ground && rest && id){it.y=y} else {const gy=ground?workings.height(ground,x,z):S.terrainH(x,z);it.y=gy+(rest?(ITEM_Y[type]??.07):y)}');
  replace('it.vy -= 16 * dt; it.x += it.vx * dt;', 'const site=workings.at(it.x);if(site){workings.item(it,site,dt);continue} it.vy -= 16 * dt; it.x += it.vx * dt;');
  replace('if (d < 1.9 && it.y - c.y < 1.3)', 'if (d < 1.9 && it.y - c.y < 1.3 && workings.reachable(c,it))');
  replace('function takeItem(c, it, idx) {','function takeItem(c, it, idx) { if(!workings.reachable(c,it))return; if(it.type===\'placed_torch\')return workings.unplant(c,it);');
  replace('const clients = new Set();','const clients = new Set();\n'+fs.readFileSync(path.join(__dirname,'host.js'),'utf8')+'\n');
  return src
};
