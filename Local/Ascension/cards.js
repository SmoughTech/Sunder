'use strict';

// One catalogue for the host, the deck screen, inventory and character sheet.
// The existing modifier pipeline reads p.cards. Loose articles never enter it.
function installCards(S) {
  if (S.cardRules) return S.cardRules;
  const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const prices = [2, 5, 12, 30, 75];
  const colors = ['#e3d9c6','#86d6a1','#79b8ff','#d39aff','#ffd178'];
  const assignments = [
    'secondbreath shieldwall marathon quickdraw nimble fletcher strongarms survivor deepwell ' +
      'forcemaster healgift tumble pickpocket bastion vigil mending prayer fasting',
    'brawler heavyhands thickblood berserker surefoot steadyaim deadeye hunter lightstep ' +
      'focus pyro stormcall frostbind backstab cutthroat hardtokill zeal devotion steadfast ' +
      'purity smiter halo pilgrim blessing',
    'ironhide quickstrikes bulwark executioner fleet pouch powder quickcast frugal scholar ' +
      'swift slippery bleeder thrower aegis crusader judgement sanctuary grace temperance',
    'veteran medic ward battlemage ley shadowstep poisoner oath holyfire martyr',
    'bloodthirst evasion manashield nightblade champion shepherd'
  ];
  const pools = assignments.map(line => line.split(/\s+/));
  // Top-rank cards have a second theme or a payoff for a related play style.
  // Keep all historical modifiers, including conditional effects.
  const signatures = {
    bloodthirst: {leech:.08, rage:.16},
    evasion: {res:.08, sprint:.18, speed:.04},
    manashield: {shield:.2, mana:.25},
    nightblade: {melee:.10, atk:.10, exec:.15},
    champion: {dmg:.09, res:.06, hp:12},
    shepherd: {comp:.35, party:.25, heal:.12}
  };
  const byID = new Set();
  pools.forEach((pool, rank) => {
    for (const id of pool) {
      const card = S.CARDS[id];
      if (!card || byID.has(id)) throw new Error('Invalid card entry ' + id);
      byID.add(id);
      if (signatures[id]) {
        card.mods = {...card.mods, ...signatures[id]};
        card.desc = S.describeMods(card.mods);
      }
      const cost = rank + 1, rarity = rarities[rank], color = colors[rank];
      Object.assign(card, {rarity, cost, color, price:prices[rank]});
      const title = rarity[0].toUpperCase() + rarity.slice(1);
      S.ITEMS['card_' + id] = {
        name:card.name, kind:'res', cat:'Cards', stack:99, card:id, cost, rarity, color, col:color,
        desc:title + ' card · ' + cost + ' deck point' + (cost===1 ? '' : 's') + ' · ' + card.desc +
          '. Place in your deck to activate. Merchants bank or buy loose cards.'
      };
    }
  });
  if (byID.size !== Object.keys(S.CARDS).length) throw new Error('Give every card a rarity.');
  S.ITEMS.card_pack = {name:'Sealed Card Pack', kind:'res', cat:'Cards', stack:99, cardPack:true,
    color:'#ffd178', col:'#ffd178', desc:'Break the seal to reveal five cards, including at least one rare or better.'};
  S.ITEMS.card_stack = {name:'Loose Cards', kind:'res', cat:'Cards', stack:1, color:'#eacd8e', col:'#eacd8e',
    desc:'Open to browse your cards. Only cards in your active deck are safe on death.'};

  // One draw from the home family, one rare-or-better draw and three open
  // draws. Shuffle the order so that the glint is a surprise. No duplicate
  // names inside one pack, but copies from different packs stack as usual.
  function deal(family, random = Math.random) {
    const result = [];
    for (let i=0; i<5; ++i) {
      const roll = random();
      const tier = i===1
        ? (roll < .82 ? 2 : roll < .97 ? 3 : 4)
        : (roll < .53 ? 0 : roll < .80 ? 1 : roll < .94 ? 2 : roll < .99 ? 3 : 4);
      const available = pools[tier].filter(id => !result.includes(id));
      const home = i===0 ? available.filter(id => S.CARDS[id].deck === family) : [];
      const pool = home.length ? home : available;
      result.push(pool[Math.floor(random() * pool.length)]);
    }
    for (let i=result.length-1; i>0; --i) {
      const j = Math.floor(random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }

  // Merchants keep a private vault for loose cards, books and scrolls.
  // Their panel already verifies distance and closes as the player leaves.
  function bindShop(Shop, send, icon) {
    if (Shop._vaultInstalled) return;
    const previous = Shop.openVendor;
    Shop._vaultInstalled = true;
    Shop.openVendor = function (m, panel) {
      const last = panel.querySelector('.sunderVault');
      const expanded = last && last.open && last.dataset.id === String(m.id) && !panel.classList.contains('hidden');
      const scroll = panel.scrollTop;
      previous.call(this, m, panel);
      if (!m.vault) return;
      const vault = document.createElement('details');
      vault.className = 'sunderVault';
      vault.dataset.id = String(m.id);
      vault.style.cssText = 'margin:6px 0 10px;padding:8px;background:#101820;border:1px solid #746345;border-radius:5px';
      vault.open = !!expanded;
      function el(type, cls, parent, text) {
        const node = document.createElement(type);
        node.className = cls;
        if (text != null) node.textContent = text;
        parent.appendChild(node);
        return node;
      }
      const count = m.vault.reduce((total,q)=>total+q.stored,0);
      const head = el('summary','',vault,'Merchant bank  ·  ' + count + ' stored');
      head.style.cssText = 'cursor:pointer;color:#f0d8a0;font:bold 15px Georgia,serif;padding:4px';
      const tip = el('div','need',vault,'Store cards, spellbooks and scrolls here. Retrieve them at any merchant. Hold Shift to move a stack.');
      tip.style.cssText = 'font-size:12px;line-height:1.5;color:#c9c0ad;margin:6px 4px';
      for (const row of m.vault) {
        const item = S.ITEMS[row.id];
        if (!item) continue;
        const rec = el('div','rec',vault);
        rec.style.flexWrap = 'wrap';
        rec.style.gap = '4px';
        rec.title = item.desc || '';
        const img = el('img','',rec); img.alt = ''; img.src = icon(row.id);
        const info = el('div','info',rec);
        info.style.minWidth = '105px';
        const name = el('div','nm',info,item.name);
        name.style.color = item.color || '#ede2c4';
        el('div','need',info,'Bag ' + row.have + '  ·  Bank ' + row.stored);
        function action(op, label) {
          const button = el('button','',rec,label);
          button.style.cssText = 'padding:5px 7px;font-size:12px';
          button.onclick = e => send({t:'shop',op,id:m.id,item:row.id,all:e.shiftKey});
        }
        if (row.have) action('vaultDeposit','Bank');
        if (row.stored) action('vaultWithdraw','Take');
        if (row.have && row.price) action('cardSell','Sell · ' + row.price + 's');
      }
      const purse = panel.querySelector('.sg');
      if (purse) purse.after(vault); else panel.appendChild(vault);
      if (expanded) panel.scrollTop = scroll;
    };
  }

  S.cardRules = {
    packSize:5, maxCopies:1, rarities, colors, deal, bindShop,
    valid:id => typeof id === 'string' && byID.has(id),
    isLoose:id => typeof id === 'string' && id.startsWith('card_') && byID.has(id.slice(5)),
    budget:level => 5 + Math.floor(Math.max(1,Math.min(60,Number(level)||1)) / 5),
    spent:ids => (ids || []).reduce((sum,id) => sum + (byID.has(id) ? S.CARDS[id].cost : 0), 0)
  };
  return S.cardRules;
}
if (typeof module !== 'undefined' && module.exports) module.exports = installCards;
