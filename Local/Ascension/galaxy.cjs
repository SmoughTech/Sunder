'use strict';

// Hosts use the shared validator. No class, cost, inventory, or level totals
// arrive over the wire. Only a star id and, for an orb, the destination id.
function galaxyAction(c,m) {
  const p=c.prog, G=S.GALAXY;
  if(!p||p.moba||c.moba||!c.alive||typeof m.id!=='string')return;
  const finish=(message,ok)=>{
    if(ok){recalc(c);c.youDirty=true;}
    c.msg(message,ok?'good':'info','star');
    return sendProg(c);
  };
  if(m.id==='respec'){
    const st=S.starState(p);
    if(!st.spent&&!st.heritageSpent)return finish('No points to refund.');
    const price=G.respecCost(p);
    if(!payGold(c,price))return finish('Resetting your stars costs '+price+' gold.');
    G.reset(p);
    return finish('Your stars and heritage points have been returned.',true);
  }
  if(m.id==='borrowPassive'){
    if(typeof m.target!=='string')return;
    const why=G.passive(p,m.target);
    return finish(why||'You have copied the '+S.RACES[m.target].name+' passive.',!why);
  }
  if(m.id==='reclaim'){
    if(typeof m.orb!=='string')return;
    const why=G.reclaim(p,m.orb);
    return finish(why||'Orb reclaimed. Three star points returned.',!why);
  }
  const why=G.spend(p,m.id,m.target);
  if(why)return finish(why);
  const s=G.stars[m.id];
  return finish(s.name+' unlocked.',true);
}

function patch(source){
  function edit(anchor,value) {
    const parts=source.split(anchor);
    if(parts.length!==2)throw Error('Galaxy server integration changed at '+anchor);
    source=parts.join(value);
  }
  function between(start,end,value){
    const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
    if(a<0||b<0||b-a>3200)throw Error('Galaxy integration changed near '+start);
    source=source.slice(0,a)+value+source.slice(b);
  }
  between('    // the galaxy arrived after these characters:', '    return p; }',
    '    S.GALAXY.ensure(p);\n');
  between("    if (m.op === 'star') {", "    if (m.op === 'slot') {",
    "    if (m.op === 'star') return galaxyAction(c, m);\n");
  edit('  function starOp(c, m) {',galaxyAction.toString()+'\n  function starOp(c, m) {');
  edit('stars: p.stars || [],', 'stars: p.stars || [], orbs: p.orbs || {}, passive: p.passive || null, galaxyVersion: p.galaxyVersion,');
  edit("if (id !== 'vanish') unhide(c);","if (id !== 'vanish' && A.fx !== 'hide' && !A.hide) unhide(c);");
  edit('c.acd[id] = W.clock + A.cd;',`
    c.acd[id] = W.clock + A.cd * S.GALAXY.abilityFactor(c.prog,id);
    const ancestry = S.GALAXY.signature(c.prog,id);
    if(ancestry) addFx(c,'heritageSignature',6,ancestry);
    `);
  return source;
}
module.exports=patch;
module.exports.patch=patch;
