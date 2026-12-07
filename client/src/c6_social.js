/* ================= SOCIAL: map, hold-F menu, parties, duels, trades ================= */
const Social = {
  party: [], duel: null, trade: null, hold: null, menuFor: null, mapOpen: false, mapImg: null, mapSeed: null,
  inParty(name) { return this.party.some(p => p.name === name); },
  /* the player the cursor is on (or the one right in front of you) */
  lookTarget() {
    const c = me(); if (!c) return null; const mw = mouseWorld(); let best = null, bd = 1.4;
    for (const e of Net.chars.values()) { if (e.id === Net.myId || !(e.look.kind === 'player' || e.look.recruit || e.look.comp === Net.name) || !e.c.alive) continue; const d0 = Math.hypot(e.c.pos.x - c.pos.x, e.c.pos.z - c.pos.z); if (d0 > 6) continue; const d = Math.hypot(e.c.pos.x - mw.x, e.c.pos.z - mw.z); if (d < bd) { bd = d; best = e; } }
    if (!best) { bd = 2.2; for (const e of Net.chars.values()) { if (e.id === Net.myId || !(e.look.kind === 'player' || e.look.recruit || e.look.comp === Net.name) || !e.c.alive) continue; const dx = e.c.pos.x - c.pos.x, dz = e.c.pos.z - c.pos.z, d = Math.hypot(dx, dz); if (d < bd && (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / (d || 1) > 0.3) { bd = d; best = e; } } }
    return best;
  },
  fDown() { const t = this.lookTarget(); if (!t) return false; this.hold = { t0: performance.now(), id: t.id }; $('holdRing').classList.remove('hidden'); return true; },
  fUp() { if (!this.hold) return; const el = performance.now() - this.hold.t0; this.hold = null; $('holdRing').classList.add('hidden'); if (el < 500) UI.interactKey(); },
  step() {
    if (this.hold) { const f = (performance.now() - this.hold.t0) / 500; $('holdRing').style.left = Input.mx + 'px'; $('holdRing').style.top = Input.my + 'px'; $('holdRing').style.setProperty('--p', Math.min(1, f) * 360 + 'deg'); if (f >= 1) { const id = this.hold.id; this.hold = null; $('holdRing').classList.add('hidden'); this.openMenu(id); } }
    if (this.menuFor) { const e = Net.chars.get(this.menuFor), c = me(); if (!e || !c || Math.hypot(e.c.pos.x - c.pos.x, e.c.pos.z - c.pos.z) > 8) this.closeMenu(); }
    if (this.duel) { const left = Math.max(0, this.duel.left - (performance.now() / 1000 - this.duel.at)); $('duelBox').textContent = `⚔ Duel with ${this.duel.with} · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; if (left <= 0) { this.duel = null; $('duelBox').classList.add('hidden'); } }
    if (this.mapOpen && (this._mt = (this._mt || 0) + 1) % 8 === 0) this.drawMap();
  },
  openMenu(id) {
    const e = Net.chars.get(id); if (!e) return; this.menuFor = id; const m = $('imenu'); m.querySelector('.who').textContent = e.look.name;
    const npc = e.look.kind !== 'player'; for (const b of m.querySelectorAll('button[data-k]')) b.style.display = npc ? 'none' : ''; for (const b of m.querySelectorAll('button[data-n]')) b.style.display = 'none';
    if (npc) { const b = m.querySelector(e.look.comp === Net.name ? '[data-n="dismiss"]' : '[data-n="recruit"]'); b.style.display = ''; }
    else { m.querySelector('[data-k="ride"]').style.display = me() && me().race === 'centaur' && e.c.race !== 'centaur' ? '' : 'none'; m.querySelector('[data-k="party"]').textContent = this.inParty(e.look.name) ? 'In your party' : 'Invite to party'; m.querySelector('[data-k="party"]').disabled = this.inParty(e.look.name); }
    m.style.left = Math.min(innerWidth - 200, Input.mx + 12) + 'px'; m.style.top = Math.min(innerHeight - 170, Input.my - 20) + 'px'; m.classList.remove('hidden');
  },
  closeMenu() { this.menuFor = null; $('imenu').classList.add('hidden'); },
  request(m) {
    const box = document.createElement('div'); box.className = 'req'; const what = m.kind === 'party' ? 'invites you to their party' : m.kind === 'duel' ? 'challenges you to a duel' : m.kind === 'ride' ? 'offers you a ride on their back' : 'wants to trade with you';
    box.innerHTML = `<div><b>${escH(m.from)}</b> ${what}</div><button class="mini" data-a="accept">Accept</button> <button class="mini" data-a="decline">Decline</button>`;
    box.onclick = ev => { const b = ev.target.closest('button[data-a]'); if (!b) return; send({ t: 'social', op: b.dataset.a, kind: m.kind, from: m.from }); box.remove(); };
    $('reqBox').appendChild(box); SFX.tone({ f: 660, f2: 880, dur: 0.15, v: 0.12, type: 'triangle' }); setTimeout(() => box.remove(), 30000);
  },
  onParty(m) {
    const before = new Set(this.party.map(p => p.name)); this.party = m.members.filter(p => p.name !== Net.name); const after = new Set(this.party.map(p => p.name));
    for (const e of Net.chars.values()) { const nm = e.look.kind === 'player' ? e.look.name : e.look.comp; if (nm && before.has(nm) !== after.has(nm)) refreshTag(e); }
    const pb = $('partyBox'); if (!this.party.length) { pb.classList.add('hidden'); return; } pb.classList.remove('hidden');
    pb.innerHTML = '<div class="ph">PARTY <span id="pLeave">leave</span></div>' + this.party.map(p => `<div class="pm ${p.off ? 'off' : ''}"><span>${escH(p.name)}${p.dead ? ' ☠' : ''}</span><div class="pb"><i style="width:${p.off ? 0 : p.hp}%"></i></div></div>`).join('');
    $('pLeave').onclick = () => send({ t: 'social', op: 'leave' });
  },
  onDuel(m) { if (m.left > 0) { this.duel = { with: m.with, left: m.left, at: performance.now() / 1000 }; $('duelBox').classList.remove('hidden'); } else { if (this.duel) feed(`Your duel with ${m.with} is over.`, 'info'); this.duel = null; $('duelBox').classList.add('hidden'); } },
  onTrade(m) {
    const P = $('tradePanel'); if (m.closed) { this.trade = null; P.classList.add('hidden'); if (m.why) feed(m.why, 'info'); return; }
    this.trade = m; P.classList.remove('hidden'); P.querySelector('.with').textContent = m.with;
    const row = q => `<div class="trow"><img src="${icon(q.id)}" alt=""><span>${escH((ITEMS[q.id] || { name: q.id }).name)}</span><b>${q.n > 1 ? '×' + q.n : ''}</b></div>`;
    $('tMine').innerHTML = m.mine.map(row).join('') || '<div class="tempty">Click items below to offer them</div>'; $('tTheirs').innerHTML = m.theirs.map(row).join('') || '<div class="tempty">Nothing yet</div>';
    $('tOkMine').textContent = m.okMine ? '✔ You accepted' : ''; $('tOkTheirs').textContent = m.okTheirs ? `✔ ${m.with} accepted` : '';
    const offered = new Set(m.mine.map(q => q.idx)); const inv = Net.you ? Net.you.inv : [];
    $('tInv').innerHTML = inv.map((s, i) => s ? `<div class="tslot ${offered.has(i) ? 'on' : ''}" data-i="${i}" title="${escH((ITEMS[s.id] || { name: s.id }).name)}"><img src="${icon(s.id)}" alt="">${s.n > 1 ? `<b>${s.n}</b>` : ''}</div>` : '').join('');
  },
  toggleMap(on) {
    this.mapOpen = on === undefined ? !this.mapOpen : on; $('mapPanel').classList.toggle('hidden', !this.mapOpen); if (this.mapOpen) this.drawMap();
  },
  baseMap() {
    if (this.mapImg && this.mapSeed === World.seed) return this.mapImg; const T = SH.setTerrain && World.seed != null ? true : false; const S = 300, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), img = x.createImageData(S, S), H = SH.HALF;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const wx = -H + (i + 0.5) / S * 2 * H, wz = -H + (j + 0.5) / S * 2 * H, h = SH.terrainH(wx, wz), k = (j * S + i) * 4; let r, g, b;
      if (h < SH.WL) { const d = Math.min(1, (SH.WL - h) / 2); r = 40 - d * 15; g = 80 - d * 25; b = 110 - d * 20; }
      else { const sl = SH.slopeAt(wx, wz), t = clamp((h + 1) / 8, 0, 1); r = 70 + t * 60; g = 95 + t * 45; b = 55 + t * 40; if (sl > 0.9) { r = g = b = 120 + t * 40; } else if (sl > 0.55) { r += 18; g += 6; } if (h < SH.WL + 0.4) { r = 170; g = 160; b = 120; } }
      img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0); this.mapImg = cv; this.mapSeed = World.seed; return cv;
  },
  drawMap() {
    const cv = $('mapCanvas'), x = cv.getContext('2d'), S = cv.width, H = SH.HALF, P = (wx, wz) => [(wx + H) / (2 * H) * S, (wz + H) / (2 * H) * S];
    x.imageSmoothingEnabled = true; x.drawImage(this.baseMap(), 0, 0, S, S);
    const t = SH.TOWN_HALF, [tcx, tcz] = P(0, 0), [tex] = P(t, 0); x.strokeStyle = '#3a2a1a'; x.lineWidth = 3; x.fillStyle = 'rgba(160,130,90,.55)'; x.beginPath(); x.arc(tcx, tcz, Math.abs(tex - tcx), 0, Math.PI * 2); x.fill(); x.stroke();
    x.font = '600 12px system-ui'; x.textAlign = 'center'; const label = (s, px, py, col) => { x.fillStyle = 'rgba(0,0,0,.65)'; x.fillText(s, px + 1, py + 1); x.fillStyle = col || '#f3e2b0'; x.fillText(s, px, py); };
    { const T = TownCap.st; if (T) label(T.owner ? `${T.owner}'s town (lv ${T.level})${T.cap ? ' · under attack' : ''}` : `Old Town${T.cap ? ' · under attack' : ''}`, tcx, tcz + Math.abs(tex - tcx) + 14, T.cap ? '#ff9070' : TownCap.mine() ? '#9fd08a' : '#f3e2b0'); }
    label('Town', tcx, tcz - Math.abs(tex - tcx) - 6);
    for (const c of Camps.list.values()) { const p = c.poi, [px, py] = P(p.x, p.z); x.fillStyle = p.state === 'open' ? '#9fd08a' : '#d0402a'; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#fff'; x.fillText('☠', px, py + 4); label(p.name + (p.state === 'open' ? ' (chest open)' : ''), px, py - 11, '#ffb8a0'); }
    for (const s of Structs.map.values()) if (s.type === 'town_banner' && s.built) { const [px, py] = P(s.x, s.z); x.fillStyle = s.owner === Net.name ? '#9fd08a' : '#d8d0b8'; x.fillRect(px - 2, py - 10, 2, 12); x.fillRect(px, py - 10, 7, 5); label(`${s.owner}'s settlement`, px, py - 13, s.owner === Net.name ? '#b8f0a0' : '#e8e0cc'); }
    { const g = Net.you && Net.you.grave; if (g && !g.dun) { const [px, py] = P(g.x, g.z); x.fillStyle = '#cfe0f0'; x.strokeStyle = '#000'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px - 5, py + 6); x.lineTo(px - 5, py - 3); x.arc(px, py - 3, 5, Math.PI, 0); x.lineTo(px + 5, py + 6); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#4a5a6a'; x.fillRect(px - 0.75, py - 5, 1.5, 7); x.fillRect(px - 2.5, py - 3, 5, 1.5); label('Your belongings', px, py - 10, '#cfe0f0'); } }
    for (const pg of Pings.list) { const [px, py] = P(pg.m.x, pg.m.z), k = (pg.t % 1); x.strokeStyle = pg.m.from === Net.name ? '#ffd860' : '#7ad0ff'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 5 + k * 10, 0, Math.PI * 2); x.stroke(); x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(px, py, 3, 0, Math.PI * 2); x.fill(); }
    for (const p of this.party) { if (p.off || p.x == null) continue; const [px, py] = P(p.x, p.z); x.fillStyle = p.dead ? '#888' : '#6ae06a'; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); x.strokeStyle = '#000'; x.stroke(); label(p.name, px, py - 9, '#b8f0a0'); }
    const c = me(); if (c) { const [px, py] = P(c.pos.x, c.pos.z); x.save(); x.translate(px, py); x.rotate(-c.yaw + Math.PI); x.fillStyle = '#f3d998'; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(0, 3); x.lineTo(-6, 7); x.closePath(); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1.5; x.stroke(); x.restore(); }
  }
};
// wiring
$('imenu').addEventListener('click', e => { const nb = e.target.closest('button[data-n]'); if (nb && Social.menuFor) { send({ t: 'social', op: nb.dataset.n, to: Social.menuFor }); Social.closeMenu(); return; } const b = e.target.closest('button[data-k]'); if (!b || !Social.menuFor) return; send({ t: 'social', op: 'invite', kind: b.dataset.k, to: Social.menuFor }); Social.closeMenu(); });
$('imClose').onclick = () => Social.closeMenu();
$('tInv').addEventListener('click', e => { const s = e.target.closest('.tslot[data-i]'); if (s) send({ t: 'trade', op: 'offer', idx: +s.dataset.i }); });
$('tAccept').onclick = () => send({ t: 'trade', op: 'accept' }); $('tCancel').onclick = () => send({ t: 'trade', op: 'cancel' });
$('mapClose').onclick = () => Social.toggleMap(false);
addEventListener('keyup', e => { if (e.code === 'KeyF') Social.fUp(); });
setInterval(() => Social.step(), 50);
