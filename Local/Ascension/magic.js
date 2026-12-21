'use strict';

// Runs in the game client as well as the host. Learned pages are persistent.
// Prepared pages occupy memory. Innate and Faith grants are always derived
// from the current build, so a respec cannot duplicate or lose a paid scroll.
function installMagic(S) {
  if (S.magic) return S.magic;
  const spells = Object.create(null), heritage = Object.create(null);
  const schoolById = Object.create(null), cleric = [], groups = [], schools = [];
  for (const entry of S.lexicon) {
    const {id, name, race, biome} = entry;
    const group = {...entry, place:entry.place || S.BIOMES.find(b => b.id === biome)?.name, spells:[]};
    groups.push(group);
    schoolById[id] = group;
    if (!entry.cleric) schools.push(group);
    if (race) heritage[race] = id;
    for (let i = 0; i < entry.spells.length; i++) {
      const source = entry.spells[i], tier = i + 1;
      const key = source.id || 'spell_' + id + '_' + tier;
      if (spells[key]) throw Error('Duplicate spell ' + key);
      const A = spells[key] = {
        ico:entry.glyph || (entry.cleric ? '✦' : '✧'), color:entry.color,
        range:16, r:4, ...source, tier, school:id, id:key, cleric:!!entry.cleric,
        item:entry.cleric ? null : i ? 'scroll_' + id + '_' + tier : 'book_' + id
      };
      group.spells.push(key);
      if (A.cleric) cleric.push(key);
      else S.ITEMS[A.item] = {
        stack:10, kind:'material', learn:key, book:i === 0, scroll:i !== 0,
        name:i ? 'Scroll of ' + A.name : name + ' Tome',
        desc:'Learn ' + A.name + ' (' + name + ' ' + tier + ') by studying this item. ' + A.desc
      };
      // Lane ranks still use the original six kits and their original effects.
      // The regular host resolves spells against the spell registry below.
      S.ABIL[key] = {...S.ABIL[key], ...A, magicSpell:true};
    }
  }
  const focuses = [
    ['wand','Wand',{branch:1, fiber:1},'Hold left click to flick arcing bolts. Aim with right click to preview the drop beyond 16 m.'],
    ['staff','Staff',{branch:3, fiber:2, stone:1},'Swing with both hands to strike and launch a force slash up to 8 m. Side swings sweep wide. Vertical blows concentrate the force. Hold right click to ward. +10% spell damage.'],
    ['crystal_ball','Crystal Ball',{fae_crystal:1, sand:3, iron_bar:1},'Hold left click to channel a beam into one visible foe within 10 m. The beam follows its target and spends mana only while connected. Spells cost 10% less mana.']
  ];
  const legacy = ['wand_fire','wand_frost','wand_storm','wand_force','wand_heal'];
  for (const [id, name, needs, desc] of focuses) {
    S.ITEMS[id] = {name, desc, slot:'main', kind:'tool', stack:1, focus:true};
    S.WEAPONS[id] = id === 'staff'
      ? {focus:true, twoH:true, kind:'blunt', dmg:31, speed:.81, reach:1.08, dism:0, knock:4.5,
          wave:{range:8, speed:14, wide:1.85, narrow:.50, dmg:12}}
      : {...S.WEAPONS.wand_fire, focus:true, spell:null, ...(id === 'wand'
          ? {vel:22, gravity:14, cd:.50, dmg:13, mana:0, sta:2, zero:16}
          : {cd:4/30, dmg:4, mana:1.25, range:10})};
    S.RECIPES.push({id, name, needs, desc});
  }
  // Keep old save ids and AI attack parameters valid. Every player-held
  // legacy wand uses exactly the same free selection as a crafted focus.
  for (const id of legacy) {
    Object.assign(S.ITEMS[id], {focus:true, name:'Heirloom Wand', desc:focuses[0][3]});
    S.WEAPONS[id].focus = true;
  }
  S.KITS.weapons = S.KITS.weapons.filter(id => !legacy.includes(id)).concat(focuses.map(f => f[0]));

  // Shared with the aiming guide. Compensate gravity through the sighted distance,
  // then let the projectile fall. The host applies gravity before each 30 Hz step.
  function wandShot(origin, target) {
    const w=S.WEAPONS.wand, dx=target.x-origin.x, dz=target.z-origin.z;
    const d=Math.hypot(dx,dz), duration=Math.min(w.zero,Math.max(.5,d))/w.vel;
    const rise=(target.y-origin.y)/Math.max(.5,d)*w.vel;
    const vy=Math.max(-11,Math.min(11,rise+w.gravity*(duration+1/30)*.5));
    return {vx:dx/(d||1)*w.vel, vy, vz:dz/(d||1)*w.vel, g:w.gravity, life:2.2};
  }

  function native(p) { return heritage[p?.race || 'human']; }
  function innate(p, A, state) {
    return A.school === native(p) && (A.tier === 1 || A.tier === 2 && !!state.native2);
  }
  function known(p, id, state) {
    const A = spells[id];
    if (!A || !p || p.moba) return false;
    state ||= S.starState(p);
    return A.cleric ? state.skills.has(id) : innate(p, A, state) || !!p.spells?.includes(id);
  }
  function ready(p, id, state) {
    const A = spells[id];
    if (!A || !p || p.moba) return false;
    state ||= S.starState(p);
    return known(p, id, state) && (A.cleric || innate(p, A, state) || !!p.prepared?.includes(id));
  }
  function cost(p, id, state) {
    const A = spells[id];
    if (!A || A.cleric) return 0;
    state ||= S.starState(p);
    if (innate(p, A, state)) return 0;
    const favored = state.favored?.includes(A.school);
    return Math.max(1, A.tier - (favored || (state.affinity && A.school === native(p)) ? 1 : 0));
  }
  function memory(p, state) {
    state ||= S.starState(p);
    const used = (p.prepared || []).reduce((n, id) => n + cost(p, id, state), 0);
    return {used, max:state.memory ?? 0};
  }
  function canLearn(p, id) {
    const A = spells[id];
    if (!A || !p || p.moba) return 'Unavailable.';
    if (A.cleric) return 'Unlock this spell in the Faith family.';
    const state = S.starState(p);
    if (known(p, id, state)) return 'You already know ' + A.name + '.';
    // A tome or innate grant opens the whole school. Each scroll stands alone.
    const school = schoolById[A.school];
    if (A.tier > 1 && !known(p, school.spells[0], state)) return 'Study the ' + school.name + ' Tome first.';
    return null;   // reading only writes the spell into your book. Preparing it is what takes spell memory.
  }
  function reconcile(p) {
    if (!p || p.moba) return;
    const state = S.starState(p);
    p.spells = [...new Set((Array.isArray(p.spells) ? p.spells : []).filter(k => spells[k] && !spells[k].cleric))];
    const ordered = new Set(Array.isArray(p.prepared) ? p.prepared : []);
    p.prepared = [];
    let left = state.memory ?? 0;
    for (const id of ordered) {
      if (!p.spells.includes(id)) continue;
      const n = cost(p, id, state);
      if (n > left) continue;
      p.prepared.push(id);
      left -= n;
    }
    if (p.slots) for (let i = 0; i < p.slots.length; i++) {
      if (spells[p.slots[i]] && !ready(p, p.slots[i], state)) p.slots[i] = null;
    }
  }
  function primary(p) {
    const state = S.starState(p);
    return (p.slots || []).slice(0,state.slots).find(id => spells[id] && ready(p, id, state))
      || schoolById[native(p)]?.spells[0];
  }
  S.magic = {schools, groups, spells, cleric, native, known, ready, cost, canLearn, memory,
    reconcile, primary, wandShot, focuses:focuses.map(f => f[0]), legacy};
  return S.magic;
}
if (typeof module !== 'undefined' && module.exports) module.exports = installMagic;
