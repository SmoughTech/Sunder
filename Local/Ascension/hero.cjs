'use strict';
// Archive flags stay with progress so the original owner's account retains
// every historical name, inventory, structure, bed and companion association.
module.exports = function patch(source) {
  function edit(anchor,replacement){
    if(source.split(anchor).length!==2) throw Error('Review single-hero integration at '+anchor);
    source=source.replace(anchor,()=>replacement);
  }
  edit('const CHAR_SLOTS = 5 + Object.keys(S.playBodies.plans).length;', 'const CHAR_SLOTS = 1;');
  edit('function sanitizeApp(a) { a = a || {}; return { race:', 'function sanitizeApp(a) { a = a || {}; return { dye: Number.isInteger(a.dye) && a.dye >= 0 && a.dye <= 0xffffff ? a.dye : undefined, race:');
  edit('W.accounts[acct] = L; return L;', 'W.accounts[acct] = L; return L.filter(n => !W.progress[n].retired);');
  edit('list, max: CHAR_SLOTS, err:', 'list, choose: list.length > 1, max: CHAR_SLOTS, err:');
  edit("const own = mine.find(n => n === name);",`const own = mine.find(n => n === name);
    if (mine.length > 1) {
      if (m.t !== 'chooseHero') return sendChars(cl,'Choose your hero before continuing.');
      if (!own && m.fresh !== true) return sendChars(cl,'Select one of your heroes.');
      if (mine.some(onlineAs)) return sendChars(cl,'Leave the world before choosing a hero.');
      for (const n of mine) if (n !== own || m.fresh === true) W.progress[n].retired = true;
      return sendChars(cl);
    }
    if (m.t === 'chooseHero') return sendChars(cl);
    if (m.t === 'appearance') {
      if (!own || onlineAs(own)) return sendChars(cl,'Leave the world to change your appearance.');
      const hero = W.progress[own];
      const app = sanitizeApp(m.app);
      delete app.wolf;
      hero.app = {...app, race:hero.race};
      return sendChars(cl);
    }
    /* delete your one hero for good, to begin again (the name is free afterwards) */
    if (m.t === "delchar") {
      if (!own) return sendChars(cl,'Select your hero.');
      if (onlineAs(own)) return sendChars(cl,'Leave the world before deleting your hero.');
      W.accounts[cl.acct] = (W.accounts[cl.acct] || []).filter(n => n !== own);
      delete W.progress[own]; delete W.profiles[own]; delete W.beds[own];
      for (const it of W.items.values()) if (it.type === 'bag' && it.ownerName === own) it.owner = '';
      log(own + ' deleted');
      return sendChars(cl);
    }`);
  edit('if (mine.length >= CHAR_SLOTS) return sendChars(cl, `All ${CHAR_SLOTS} slots are full. Delete a character first.`);',
    "if (mine.length) return sendChars(cl,'You already have a hero.'); if(nm in Object.prototype) return sendChars(cl,'Please choose another name.');");
  edit('const o = ownerOf(nm); if (o && o !== cl.acct)', 'const o = ownerOf(nm); if (o)');
  edit("p.race = S.RACES[m.race] ? m.race : 'human';","p.race = Object.hasOwn(S.RACES,m.race) ? m.race : 'human';");
  edit('if (!p.cls && S.CLASSES[m.cls]) { p.cls = m.cls; progOf(nm); }',`
      delete p.app.wolf;
      const family = m.family || m.cls;
      if (!p.cls || !legacy) p.cls = Object.hasOwn(S.CLASSES,family) ? family : 'fighter';
      S.GALAXY.ensure(p);
      progOf(nm);`);
  edit('W.accounts[cl.acct] = mine.concat(nm);', 'W.accounts[cl.acct] = W.accounts[cl.acct].concat(nm);');
  edit("m.t === 'create' || m.t === 'play' || m.t === 'delchar'", "['create','play','appearance','chooseHero','delchar'].includes(m.t)");
  source=source.replace(/^    if \(m\.t === 'delchar'\).*$/m,'');
  edit('case \'rat_swarm\':', "case 'rat_swarm': addFx(c,'royalSwarm', A.dur, {});");
  edit("const R = S.RACES[c.race], L = [];",`const R = S.RACES[c.race], L = [];
    if (c.prog && !c.moba && (c.race==='rat-king' || c.race==='werewolf') && S.starState(c.prog).signature) {
      if (c.race==='werewolf' && isNight()) L.push({atk:.10,speed:.06,melee:.08});
      if (c.race==='rat-king') {
        const n = Math.min(4,(c.summonedRats||0)+((c.fx||[]).some(f=>f.id==='royalSwarm')?3:0));
        if(n) L.push({res:.025*n,sta:.06*n});
      }
    }`);
  return source;
};
