'use strict';
// These functions run inside the world closure. A loose card collection is
// one physical item. Inside it, rows are identified by their normal item ids.
function cardWorld() {
  function cardKnown(id) { return S.cardRules.valid(id); }
  function looseCard(id) { return S.cardRules.isLoose(id); }
  function collection(q) { return q?.id==='card_stack'; }
  function cardRows(entries) {
    const counts=new Map();
    for(const q of entries){
      if(!looseCard(q?.id)||!Number.isSafeInteger(q.n)||q.n<=0)return null;
      const n=(counts.get(q.id)||0)+q.n;
      if(!Number.isSafeInteger(n))return null;
      counts.set(q.id,n);
    }
    return Array.from(counts,([id,n])=>({id,n}));
  }
  // Keep the first occupied slot from older saves, leaving the other slots
  // empty. The same conversion runs when opening a backpack saved pre-update.
  function gatherCards(c){
    const indices=[],entries=[];
    for(let i=0;i<c.inv.length;i++){
      const q=c.inv[i];
      if(collection(q))entries.push(...q.inv);
      else if(looseCard(q?.id))entries.push(q);
      else continue;
      indices.push(i);
    }
    if(!indices.length)return;
    const rows=cardRows(entries);
    if(!rows)return;
    for(const i of indices)c.inv[i]=null;
    if(rows.length)c.inv[indices[0]]={id:'card_stack',n:1,inv:rows};
    c.youDirty=true;
  }
  // Copy on write. Previews used by swaps, traders and merchants can share
  // old nested arrays, so never edit an existing row or array in place.
  function putCards(c,entries){
    if(!Array.isArray(entries)||!entries.length)return false;
    let slot=c.inv.findIndex(collection);
    if(slot<0)slot=c.inv.findIndex((q,i)=>!q&&slotOk(c,i,'card_stack'));
    if(slot<0)return false;
    const rows=cardRows([...(c.inv[slot]?.inv||[]),...entries]);
    if(!rows)return false;
    c.inv[slot]={id:'card_stack',n:1,inv:rows};
    c.youDirty=true;
    return true;
  }
  function takeCards(c,id,n){
    const i=c.inv.findIndex(collection);
    if(i<0||!Number.isSafeInteger(n)||n<1)return;
    const rows=c.inv[i].inv,match=rows.find(q=>q.id===id);
    if(!match||match.n<n)return;
    const remaining=match.n===n?rows.filter(q=>q!==match):rows.map(q=>q===match?{id,n:q.n-n}:q);
    c.inv[i]=remaining.length?{id:'card_stack',n:1,inv:remaining}:null;
    c.youDirty=true;
  }
  function cardPackCount(c) { return (c.prog.packReserve || 0) + invCount(c, 'card_pack'); }
  function cardAward(c, p, amount=1) {
    if (c.moba || p.moba) return;
    const overflow = invAdd(c, 'card_pack', amount);
    // XP should never be lost to a full bag. An overflow pack remains in the
    // reward queue and opens straight from the pack button.
    if (overflow) p.packReserve = (p.packReserve || 0) + overflow;
  }
  function cardBootstrap(c,prof) {
    const p = c.prog;
    p.cardBank ||= {};
    // Equipment changes can shorten a saved bag or turn its last places
    // into ammo-only slots. Rescue cards there before the first update.
    const end=Math.min(c.inv.length,quivAt(c)),extra=[];
    for(let i=end;i<(prof?.inv?.length||0);i++){
      const q=prof.inv[i];
      if(collection(q))extra.push(...q.inv);
      else if(looseCard(q?.id))extra.push(q);
      else continue;
      if(i<c.inv.length)c.inv[i]=null;
    }
    gatherCards(c);
    if(extra.length&&!putCards(c,extra)){
      for(const {id,n} of extra)p.cardBank[id]=(p.cardBank[id]||0)+n;
    }
    if (p.draws > 0) cardAward(c,p,p.draws);
    delete p.draws;
    delete p.hand;
    const allowed = S.cardRules.budget(p.lvl);
    const active = [];
    // Convert legacy permanent effects into one legal deck. Do this exactly
    // once per excess copy, including on an imported character with full bags.
    for (const id of p.cards || []) {
      if (!cardKnown(id)) continue;
      if (active.includes(id) || S.cardRules.spent(active) + S.CARDS[id].cost > allowed) {
        const key = 'card_' + id;
        if (invAdd(c,key,1)) p.cardBank[key] = (p.cardBank[key]||0)+1;
      } else active.push(id);
    }
    p.cards = active;
  }
  function cardProgress(c) {
    const p = c.prog;
    return {cards:p.cards || [], packs:cardPackCount(c), packReserve:p.packReserve || 0, pack:p.pack || null};
  }
  function cardPreview(c) {
    return {inv:c.inv.map(q => q && {...q}),equip:c.equip};
  }
  function cardCommit(c, preview) {
    c.inv = preview.inv;
    c.youDirty = true;
  }
  function cardAction(c, m) {
    const p = c.prog;
    if (!p || !c.alive || c.moba || p.moba) return;
    function fail(reason) {
      c.msg(reason,'info','card');
      if (c.client) send(c.client,{...progOut(c),cardError:reason});
    }
    function success(inventory=true) {
      if (inventory && c.client) send(c.client,youOut(c));
      sendProg(c);
    }
    if (trades.has(c.name)) return fail('Finish trading before changing cards.');
    if (m.op === 'packOpen') {
      // The rolled contents are immutable until collected. Repeated opens,
      // closing the panel or reconnecting resume the same pending packet.
      if (p.pack) return success(false);
      if (invCount(c,'card_pack')) invTake(c,'card_pack',1);
      else if (p.packReserve > 0) p.packReserve--;
      else return fail('No unopened card packs.');
      p.cardSerial = (p.cardSerial || 0)+1;
      p.pack = {token:p.cardSerial, ids:S.cardRules.deal(p.cls), up:[]};
      return success();
    }
    if (m.op === 'packFlip' || m.op === 'packClaim') {
      const pack = p.pack;
      if (!pack || pack.token !== m.token) return success(false);
      if (m.op === 'packFlip') {
        if (Number.isInteger(m.i) && m.i >= 0 && m.i < pack.ids.length && !pack.up.includes(m.i)) pack.up.push(m.i);
        return success(false);
      }
      if (pack.up.length !== pack.ids.length) return fail('Turn over all five cards first.');
      if(!putCards(c,pack.ids.map(id=>({id:'card_'+id,n:1}))))
        return fail('Free one bag slot for Loose Cards and collect again. Your cards are waiting.');
      delete p.pack;
      c.msg('Five cards added to Loose Cards. Open your deck to activate them.','good','card');
      return success();
    }
    if(m.op==='cardDrop'){
      if(!cardKnown(m.id))return fail('Select a loose card first.');
      const id='card_'+m.id;
      if(!invCount(c,id))return fail('You no longer have that loose card.');
      const pos=frontPos(c);
      if(!lootBag(pos.x,pos.z,[{id,n:1}],ITEMS[id].name))return fail('Unable to set that card down.');
      invTake(c,id,1);
      return success();
    }
    if (!['deckAdd','deckRemove','deckSwap'].includes(m.op)) return;
    const add = m.op !== 'deckRemove', remove = m.op !== 'deckAdd';
    const incoming = m.id, outgoing = add ? m.out : m.id;
    const next = p.cards.slice();
    const index = remove ? next.indexOf(outgoing) : next.length;
    if (remove && (!cardKnown(outgoing) || index < 0)) return fail('That card is no longer active.');
    if (add && (!cardKnown(incoming) || invCount(c,'card_'+incoming) < 1)) return fail('You need that card in your inventory.');
    if (add && next.includes(incoming)) return fail('Only one copy of each card can be active.');
    if (remove) next.splice(index,1);
    if (add) next.splice(index,0,incoming);
    const extra = S.cardRules.spent(next) - S.cardRules.budget(p.lvl);
    if (extra > 0) return fail('This deck needs ' + extra + ' more point' + (extra===1?'':'s') + '.');
    const bag = cardPreview(c);
    // Removing the input first allows a correct one-for-one swap in a full bag.
    if (add) invTake(bag,'card_'+incoming,1);
    if (remove && invAdd(bag,'card_'+outgoing,1)) return fail('Free one bag slot before removing this card.');
    cardCommit(c,bag);
    p.cards = next;
    // Ordinary recalc heals on max-HP increases. Deck edits must never double
    // as a free heal by repeatedly removing and re-adding health cards.
    const hp = c.hp;
    recalc(c);
    c.hp = Math.min(hp,c.maxHp);
    return success();
  }

  function vaultItem(key) {
    if (typeof key !== 'string' || !Object.hasOwn(ITEMS,key)) return false;
    const d = ITEMS[key];
    return !!(d && ((key.startsWith('card_') && cardKnown(d.card) && key === 'card_'+d.card)
      || (key.startsWith('book_') && d.book) || (key.startsWith('scroll_') && d.scroll)));
  }
  function cardVault(c) {
    if (!c.prog || c.moba) return;
    const stored = c.prog.cardBank || {}, rows = [];
    const keys = new Set(Object.keys(stored));
    for (const slot of c.inv) {
      if(collection(slot))for(const q of slot.inv)keys.add(q.id);
      else if (slot && !held(slot) && vaultItem(slot.id)) keys.add(slot.id);
    }
    for (const id of keys) {
      if (!vaultItem(id)) continue;
      const have = invCount(c,id), saved = stored[id] || 0;
      if (have || saved) rows.push({id,have,stored:saved,price:ITEMS[id].card ? S.CARDS[ITEMS[id].card].price : 0});
    }
    return rows.sort((a,b) => ITEMS[a.id].name.localeCompare(ITEMS[b.id].name));
  }
  // Reached through shopOp, which already validates a living nearby NPC,
  // the open shop and the player's distance on every request.
  function vaultAction(c,m) {
    const key = m.item;
    if (!c.alive || !c.prog || c.moba || !vaultItem(key)) return;
    if (trades.has(c.name)) return c.msg('Finish trading before using the bank.','info','shop');
    const d = ITEMS[key], stored = c.prog.cardBank ||= {};
    const taking = m.op === 'vaultWithdraw';
    const available = taking ? stored[key] || 0 : invCount(c,key);
    const n = m.all ? available : Math.min(available,1);
    if (!n) return;
    const bag = cardPreview(c);
    const full = () => c.msg('Make room in your inventory. Nothing was moved.','info','shop');
    if (taking) {
      if (invAdd(bag,key,n)) return full();
      stored[key] -= n;
      if (!stored[key]) delete stored[key];
    } else if (m.op === 'vaultDeposit') {
      invTake(bag,key,n);
      stored[key] = (stored[key] || 0) + n;
    } else if (m.op === 'cardSell' && cardKnown(d.card)) {
      const silver = S.CARDS[d.card].price * n;
      invTake(bag,key,n);
      if (invAdd(bag,'silver_coin',silver)) return full();
      c.msg('Sold ' + n + ' × ' + d.name + ' for ' + silver + ' silver.','good','shop');
    } else return;
    cardCommit(c,bag);
    if (c.client) send(c.client,youOut(c));
  }
}

function patch(source) {
  function edit(find, replacement, expected=1) {
    const parts = source.split(find);
    if (parts.length !== expected+1) throw Error('Cards server anchor changed near ' + find.slice(0,55));
    source = parts.join(replacement);
  }
  const src = cardWorld.toString();
  const layer = src.slice(src.indexOf('{')+1,src.lastIndexOf('}'));
  edit('  function lvlOp(c, m) {', layer + '\n  function lvlOp(c, m) {');
  // All inventory entry points, including loot, saddle bags, trading and
  // merchant withdrawals, use the same collection. Its wrapper is never a
  // fungible item and cannot be made by giving an empty id to invAdd.
  edit('function invAdd(c, id, n = 1) {',`function invAdd(c, id, n = 1) {
    if (id==='card_stack') return n;
    if (looseCard(id)) return putCards(c,[{id,n}]) ? 0 : n;`);
  edit('function invPut(c, s) {',`function invPut(c, s) {
    if (collection(s)) return s.n===1 && putCards(c,s.inv) ? 0 : s.n;`);
  edit('function invCount(c, id) {',`function invCount(c, id) {
    if (looseCard(id)) return c.inv.find(collection)?.inv.find(q=>q.id===id)?.n||0;`);
  edit('function invTake(c, id, n) {',`function invTake(c, id, n) {
    if (looseCard(id)) return takeCards(c,id,n);`);
  edit('function sortInv(c) {','function sortInv(c) { gatherCards(c);');
  edit('c.inv = out.concat(Array(c.inv.length - out.length).fill(null));',`
    // Reserve quiver slots for ammunition. Sorting a full bag must never
    // put a collection into an arrow slot and eject it on the next tick.
    if(c.equip?.quiver && out.some(collection) && out.length>quivAt(c)){
      const extra=out.length-quivAt(c),ammo=out.filter(q=>S.quiverOk(q.id)).slice(-extra);
      if(ammo.length!==extra)return c.msg('Your bags are too full to sort.','info');
      for(const q of ammo)out.splice(out.indexOf(q),1);
      out.push(...ammo);
    }
    c.inv = out.concat(Array(c.inv.length - out.length).fill(null));`);
  // A stack in a backpack travels with that backpack. It is a single item
  // even though its data uses the same nested format as a filled pack.
  edit('(q.inv && q.inv.length ? loose : inside).push(q);',
    '(q.inv && q.inv.length && !collection(q) ? loose : inside).push(q);');
  edit('c.youDirty = true; return over;\n  }\n  /* find a home',
    'gatherCards(c); c.youDirty = true; return over;\n  }\n  /* find a home');
  edit("} else if (m.op === 'drop') {\n      const p = frontPos(c);",`} else if (m.op === 'drop') {
      if (collection(c.inv[m.idx])) return c.msg('Open Loose Cards to drop an individual card.','info','card');
      const p = frontPos(c);`);
  edit("const q = c.inv[m.idx]; if (!q || !held(q)) return;",
    "const q = c.inv[m.idx]; if (!q || collection(q) || !held(q)) return;");
  // Chests keep loaded backpacks in xi, separate from ordinary item counts.
  // Preserve the bags intact when shipboard cargo becomes wreck loot.
  edit('const tot = {}; if (b.key) for (const st of [...W.structs.values()]) { if (st.ship !== b.key) continue;',
    'const tot = {}, cargo = []; if (b.key) for (const st of [...W.structs.values()]) { if (st.ship !== b.key) continue; cargo.push(...(st.xi || []));');
  edit('const inv = Object.entries(tot).map(([id, n]) => ({ id, n })), w = seaBag(',
    'const inv = Object.entries(tot).map(([id, n]) => ({ id, n })).concat(cargo), w = seaBag(');
  edit('c.inv.filter(Boolean).map(q => q.id).concat(c.carry',
    'c.inv.filter(Boolean).flatMap(q=>collection(q)?q.inv.map(row=>row.id):[q.id]).concat(c.carry');
  edit("['log'] : []))].filter(allow) : [m.item];",
    "['log'] : []))].filter(id=>allow(id)&&(!m.cardsOnly||looseCard(id))) : [m.item];");
  edit('function storeOp(c, m) {',`function storeOp(c, m) {
    if (looseCard(m.item) && m.n!=null && !Number.isSafeInteger(m.n)) return;`);
  edit('const left = invAdd(c, k, n); for (let i = 0; i < Math.min(left, 8); i++)',
    "const left = invAdd(c, k, n); if(left && looseCard(k)) lootBag(c.x,c.z,[{id:k,n:left}],'Loose cards'); else for (let i = 0; i < Math.min(left, 8); i++)");
  const start = source.indexOf("    if (m.op === 'draw') { if (p.draws");
  const end = source.indexOf('\n  }\n  function youOut(c)',start);
  if (start<0 || end<0 || end-start>4000) throw Error('Could not remove the old draft');
  source = source.slice(0,start) + '    return cardAction(c,m);' + source.slice(end);
  edit('p.draws++;','cardAward(c,p);',3);
  edit('cards: p.cards, draws: p.draws,','...cardProgress(c),');
  edit('const p = c.prog, h = p.hand; return { t: \'prog\',', 'const p = c.prog; return { t: \'prog\',');
  edit(', hand: h ? { cls: !!h.cls, n: h.cards.length, up: h.up.map(i => [i, h.cards[i]]) } : null','');
  edit("cards: [], draws: 0, hand: null", "cards: []");
  edit('c.prog = pg;', 'c.prog = pg; cardBootstrap(c,prof);');
  edit("${p.draws} card draw${p.draws === 1 ? '' : 's'}", "${up} new card pack${up === 1 ? '' : 's'}",2);
  // The base game defines a vendor AI and a stall but spawns only a jeweler.
  // Give that vendor a regular home so the bank is available between visits
  // from the travelling peddler.
  const jeweler = "W.roles.push({ role: 'civ', home: homes[0], job: 'trader', id: 0, respawnAt: 0 });";
  edit(jeweler, "W.roles.push({role:'civ',home:homes[1] || homes[0],job:'vendor',id:0,respawnAt:0});\n    " + jeweler);
  edit("kind: 'vendor', peddler:", "kind: 'vendor', vault: cardVault(c), peddler:");
  edit('function vendorOp(c, npc, m) {', `function vendorOp(c, npc, m) {
    if (m.op==='vaultDeposit' || m.op==='vaultWithdraw' || m.op==='cardSell') return vaultAction(c,m);`);
  edit("if (m.op === 'sort') return sortInv(c);", `if (m.op === 'sort') return sortInv(c);
    if ((m.op==='use' || m.op==='equip') && Number.isInteger(m.idx) && c.inv[m.idx]) {
      const key = c.inv[m.idx].id;
      if (key==='card_pack') return cardAction(c,{op:'packOpen'});
      if (ITEMS[key] && ITEMS[key].card) return cardAction(c,{op:'deckAdd',id:ITEMS[key].card});
    }`);
  return require('./card-trade.cjs')(source);
}
module.exports = patch;
module.exports.patch = patch;
