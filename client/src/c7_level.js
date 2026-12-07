
/* ================= LEVELS: XP bar, character sheet, attribute points and card drafts ================= */
const Level = {
  p: null, open: false,
  onProg(m) {
    const was = this.p; this.p = m; this.bar();
    if (this.open) this.render();
  },
  bar() {
    const p = this.p, el = $('xpwrap'); if (!p) return; el.classList.remove('hidden');
    $('xplv').textContent = 'LV ' + p.lvl; $('xpfill').style.width = (p.max ? 100 : Math.min(100, p.xp / p.need * 100)) + '%';
    el.title = p.max ? 'Max level' : `${p.xp} / ${p.need} XP to level ${p.lvl + 1}`;
    const todo = (p.pts || 0) + (p.draws || 0); const b = $('xpbadge'); b.classList.toggle('hidden', !todo); b.innerHTML = `<kbd>K</kbd> ${p.pts ? p.pts + ' point' + (p.pts > 1 ? 's' : '') : ''}${p.pts && p.draws ? ' · ' : ''}${p.draws ? p.draws + ' card' + (p.draws > 1 ? 's' : '') : ''}`;
  },
  toggle(on) { this.open = on === undefined ? !this.open : on; $('charPanel').classList.toggle('hidden', !this.open); if (this.open) { Input.lDown = Input.rDown = false; this.render(); } },
  render() {
    const p = this.p; if (!p) return; const A = SH.ATTRS, cls = p.cls && SH.CLASSES[p.cls];
    $('chHead').innerHTML = `<b>Level ${p.lvl}</b>${cls ? ' ' + cls.name : ''} <span class="dim">${p.max ? 'max level' : `${p.xp} / ${p.need} XP`}</span>`;
    let h = `<div class="chsec">ATTRIBUTES ${p.pts ? `<span class="pts">${p.pts} point${p.pts > 1 ? 's' : ''} to spend</span>` : ''}</div>`;
    for (const k in A) { const v = p.attrs[k], d = v - SH.BASE_ATTR; h += `<div class="attr" title="${escH(A[k].desc)}"><span class="an">${A[k].short}</span><span class="av">${v}</span>${p.pts ? `<button class="mini plus" data-attr="${k}">+</button>` : '<span class="plus"></span>'}<span class="ad">${escH(SH.describeMods(Object.fromEntries(Object.entries(A[k].per).map(([q, x]) => [q, x]))))} per point</span></div>`; }
    h += `<div class="chsec">YOUR BONUSES</div><div class="bon">${escH(SH.describeMods(p.mods)) || '<span class="dim">None yet</span>'}</div>`;
    const owned = {}; for (const id of p.cards) owned[id] = (owned[id] || 0) + 1;
    h += `<div class="chsec">CARDS</div><div class="owned">${Object.keys(owned).length ? Object.entries(owned).map(([id, n]) => `<span class="oc" title="${escH(SH.CARDS[id].desc)}">${escH(SH.CARDS[id].name)}${n > 1 ? ' ×' + n : ''}</span>`).join('') : '<span class="dim">No cards yet. You draw one each level.</span>'}</div>`;
    $('chLeft').innerHTML = h;
    // the draft
    let d = ''; const hand = p.hand;
    if (hand) {
      const up = new Map(hand.up); const flipsLeft = hand.cls ? 0 : SH.XPL.flips - hand.up.length;
      d += `<div class="chsec">${hand.cls ? 'CHOOSE YOUR CLASS' : flipsLeft ? `TURN OVER ${flipsLeft} MORE CARD${flipsLeft > 1 ? 'S' : ''}` : 'CHOOSE ONE CARD'}</div><div class="hand">`;
      for (let i = 0; i < hand.n; i++) { const id = up.get(i);
        if (!id) { d += `<div class="card back ${flipsLeft ? 'can' : ''}" data-flip="${i}"><div class="sig">✦</div><div class="cb">${flipsLeft ? 'Turn over' : ''}</div></div>`; continue; }
        const C = hand.cls ? SH.CLASSES[id] : SH.CARDS[id]; const n = hand.cls ? 0 : p.cards.filter(x => x === id).length;
        d += `<div class="card face ${hand.cls ? 'cls cls-' + id : 'deck-' + C.deck}"><div class="ct">${escH(C.name)}</div><div class="cd">${escH(hand.cls ? C.desc + ' Class bonus: ' + SH.describeMods(C.mods) + '.' : C.desc)}</div>${n ? `<div class="have">You have ${n}</div>` : ''}<button class="mini" data-pick="${i}" ${!hand.cls && flipsLeft ? 'disabled' : ''}>Choose</button></div>`; }
      d += '</div>';
    } else if (p.draws > 0) d += `<div class="chsec">CARD DRAW</div><div class="drawrow"><button id="chDraw">${p.cls ? `Draw ${SH.XPL.handSize} cards` : 'Choose a class'}</button><span class="dim">${p.draws} draw${p.draws > 1 ? 's' : ''} waiting${p.cls ? ` · turn over ${SH.XPL.flips}, keep 1` : ''}</span></div>`;
    else d += `<div class="chsec">CARD DRAW</div><div class="dim" style="padding:6px 0">${p.cls ? `You draw from the ${SH.CLASSES[p.cls].name.toLowerCase()} deck each time you level up.` : 'At level 2 you choose a class: Fighter, Ranger or Mage.'}</div>`;
    $('chRight').innerHTML = d;
  },
  init() {
    $('charPanel').addEventListener('click', e => {
      const t = e.target; if (t.id === 'chClose') return this.toggle(false);
      if (t.dataset.attr) return send({ t: 'lvl', op: 'attr', a: t.dataset.attr });
      if (t.id === 'chDraw') return send({ t: 'lvl', op: 'draw' });
      if (t.dataset.pick != null) return send({ t: 'lvl', op: 'pick', i: +t.dataset.pick });
      const f = t.closest('[data-flip]'); if (f && f.classList.contains('can')) { f.classList.add('flipping'); send({ t: 'lvl', op: 'flip', i: +f.dataset.flip }); }
    });
  }
};
Level.init();
