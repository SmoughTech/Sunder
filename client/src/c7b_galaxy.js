/* ================= THE GALAXY (J): a spinning spiral, one arm per class, a hundred stars on each ================= */
const Galaxy = {
  open: false, spin: 0, zoom: 1, pan: { x: 0, y: 0 }, hover: null, sel: null, bg: null, last: 0, drag: null, dpr: 1, cache: null,
  KIND_R: { class: 10, keystone: 8.5, skill: 6.5, slot: 6.5, notable: 5.2, race: 5.2, attr: 3.4, minor: 2.8 },
  ARM_ICO: { fighter: '⚔', ranger: '➶', mage: '✧', rogue: '🗡', paladin: '✠', cleric: '✚' },
  p() { return Level.p; },
  state() { const p = this.p(); return p ? SH.starState({ lvl: p.lvl, race: p.race, stars: p.stars || [], sfree: p.sfree || 0, sbonus: p.sbonus || 0 }) : null; },
  block(id) { const p = this.p(); return p ? SH.starBlock({ lvl: p.lvl, race: p.race, stars: p.stars || [], sfree: p.sfree || 0, sbonus: p.sbonus || 0 }, id) : 'Not ready'; },
  toggle(on) {
    this.open = on === undefined ? !this.open : on; $('galaxy').classList.toggle('hidden', !this.open);
    if (this.open) { Input.lDown = Input.rDown = false; Input.keys = {}; G.uiFocus = true; this.resize(); this.last = performance.now(); this.renderSide(); this.renderSlots(); requestAnimationFrame(t => this.frame(t)); }
    else UI.focus();
  },
  resize() { const cv = $('galCanvas'), r = cv.getBoundingClientRect(); this.dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(1, r.width * this.dpr); cv.height = Math.max(1, r.height * this.dpr); this.bg = null; },
  /* galaxy space -> screen pixels */
  toScreen(x, y) { const cv = $('galCanvas'), S = Math.min(cv.width, cv.height) * 0.46 * this.zoom, c = Math.cos(this.spin), s = Math.sin(this.spin); const rx = x * c - y * s, ry = x * s + y * c; return [cv.width / 2 + this.pan.x * this.dpr + rx * S, cv.height / 2 + this.pan.y * this.dpr + ry * S * 0.82]; },
  starAt(mx, my) { let best = null, bd = 14 * this.dpr; for (const s of Object.values(SH.GALAXY.stars)) { const [x, y] = this.toScreen(s.x, s.y), d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = s; } } return best; },
  background(w, h) {
    const b = document.createElement('canvas'); b.width = w; b.height = h; const x = b.getContext('2d'), R = SH.rng(99);
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, '#1a1430'); g.addColorStop(0.5, '#0b0a18'); g.addColorStop(1, '#04040a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const cx = R() * w, cy = R() * h, r = (0.15 + R() * 0.3) * Math.max(w, h), cols = ['80,40,120', '30,60,120', '120,40,70', '30,90,100']; const ng = x.createRadialGradient(cx, cy, 0, cx, cy, r); ng.addColorStop(0, `rgba(${cols[i % 4]},0.10)`); ng.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = ng; x.fillRect(0, 0, w, h); }
    for (let i = 0; i < 700; i++) { const a = R() * 0.7 + 0.1; x.fillStyle = `rgba(${200 + R() * 55},${200 + R() * 55},255,${a})`; const s = R() < 0.06 ? 1.6 : 0.8; x.fillRect(R() * w, R() * h, s * this.dpr, s * this.dpr); }
    return b;
  },
  frame(t) {
    if (!this.open) return; requestAnimationFrame(tt => this.frame(tt)); const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.spinK = (this.spinK ?? 1) + ((this.hover ? 0 : 1) - (this.spinK ?? 1)) * Math.min(1, dt * 8); this.spin += dt * 0.018 * this.spinK;   // holds still while a star is under the mouse, so it can be read and clicked
    const cv = $('galCanvas'), x = cv.getContext('2d'), w = cv.width, h = cv.height; if (!this.bg || this.bg.width !== w || this.bg.height !== h) this.bg = this.background(w, h); x.drawImage(this.bg, 0, 0);
    const p = this.p(); if (!p) return; const own = new Set(p.stars || []), G = SH.GALAXY, pulse = 0.5 + 0.5 * Math.sin(t / 300), Z = Math.sqrt(this.zoom) * this.dpr;
    // the core and a faint haze along each arm
    { const [cx, cy] = this.toScreen(0, 0), r = Math.min(w, h) * 0.12 * this.zoom, cg = x.createRadialGradient(cx, cy, 0, cx, cy, r); cg.addColorStop(0, 'rgba(255,236,200,0.55)'); cg.addColorStop(0.3, 'rgba(200,160,255,0.18)'); cg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = cg; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
    x.globalCompositeOperation = 'lighter';
    for (const s of Object.values(G.stars)) { if (s.i % 4 || s.i >= 64) continue; const [sx, sy] = this.toScreen(s.x, s.y), r = 26 * Z * (1 - s.i / 90), hg = x.createRadialGradient(sx, sy, 0, sx, sy, r); hg.addColorStop(0, G.col[s.arm] + '22'); hg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = hg; x.fillRect(sx - r, sy - r, r * 2, r * 2); }
    x.globalCompositeOperation = 'source-over';
    // links
    x.lineWidth = 1 * this.dpr;
    for (const s of Object.values(G.stars)) { const [ax, ay] = this.toScreen(s.x, s.y); for (const l of s.links) { if (l < s.id) continue; const o = G.stars[l], [bx, by] = this.toScreen(o.x, o.y), lit = own.has(s.id) && own.has(l); x.strokeStyle = G.col[s.arm]; x.globalAlpha = lit ? 0.9 : 0.22; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); } }
    x.globalAlpha = 1;
    // stars
    const st = this.state();
    for (const s of Object.values(G.stars)) {
      const [sx, sy] = this.toScreen(s.x, s.y); if (sx < -30 || sy < -30 || sx > w + 30 || sy > h + 30) continue; const r = this.KIND_R[s.kind] * Z * 0.62, mine = own.has(s.id), can = !mine && !this.block(s.id), col = G.col[s.arm];
      if (mine || can || s === this.hover || s === this.sel) { const gr = r * (mine ? 3.2 : 2.4), gg = x.createRadialGradient(sx, sy, 0, sx, sy, gr); gg.addColorStop(0, mine ? col + 'cc' : col + Math.round(40 + pulse * 60).toString(16)); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.beginPath(); x.arc(sx, sy, gr, 0, 7); x.fill(); }
      x.fillStyle = mine ? '#fff8e8' : can ? col : (s.races && !s.races.includes(p.race) ? '#3a3040' : col); x.globalAlpha = mine || can ? 1 : 0.42; x.beginPath();
      if (s.kind === 'skill' || s.kind === 'slot') { x.moveTo(sx, sy - r * 1.3); x.lineTo(sx + r * 1.1, sy); x.lineTo(sx, sy + r * 1.3); x.lineTo(sx - r * 1.1, sy); x.closePath(); } else if (s.kind === 'keystone') { for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.55 : r * 1.4; k ? x.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr) : x.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } x.closePath(); } else x.arc(sx, sy, r, 0, 7);
      x.fill(); x.globalAlpha = 1; if (can) { x.strokeStyle = col; x.lineWidth = 1.5 * this.dpr; x.beginPath(); x.arc(sx, sy, r + (3 + pulse * 3) * this.dpr, 0, 7); x.stroke(); }
      if (s === this.sel) { x.strokeStyle = '#ffe9a8'; x.lineWidth = 2 * this.dpr; x.beginPath(); x.arc(sx, sy, r + 7 * this.dpr, 0, 7); x.stroke(); }
      if (s.kind === 'class') { x.font = `${Math.round(13 * Z)}px Georgia`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = mine ? '#3a2a10' : '#100c18'; x.fillText(this.ARM_ICO[s.arm], sx, sy + 1);
        x.font = `600 ${Math.round(12 * Math.max(1, Z * 0.8))}px Georgia`; const [ox, oy] = this.toScreen(0, 0), dl = Math.hypot(sx - ox, sy - oy) || 1; x.fillStyle = col; x.fillText(SH.CLASSES[s.arm].name.toUpperCase(), sx + (sx - ox) / dl * 46 * this.dpr, sy + (sy - oy) / dl * 26 * this.dpr); }
      else if (this.zoom > 2.2 && (s.kind === 'skill' || s.kind === 'keystone' || s.kind === 'notable' || s.kind === 'slot')) { x.font = `${Math.round(10 * this.dpr)}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillStyle = mine ? '#f3e2b0' : 'rgba(220,210,240,.7)'; x.fillText(s.name, sx, sy + r + 4 * this.dpr); }
    }
    // tooltip
    const hv = this.hover; if (hv) { const [sx, sy] = this.toScreen(hv.x, hv.y), why = own.has(hv.id) ? 'Yours' : this.block(hv.id); const lines = [hv.name, hv.desc, why ? why : 'Click to take it (1 star point)'].filter(Boolean); x.font = `${Math.round(12 * this.dpr)}px system-ui`; const tw = Math.max(...lines.map(l => x.measureText(l).width)) + 16 * this.dpr, th = lines.length * 16 * this.dpr + 10 * this.dpr; let tx = sx + 16 * this.dpr, ty = sy - th / 2; if (tx + tw > w) tx = sx - tw - 16 * this.dpr; x.fillStyle = 'rgba(12,10,20,.92)'; x.strokeStyle = G.col[hv.arm]; x.lineWidth = 1; x.fillRect(tx, ty, tw, th); x.strokeRect(tx, ty, tw, th); x.textAlign = 'left'; x.textBaseline = 'top'; lines.forEach((l, i) => { x.fillStyle = i === 0 ? '#ffe9b8' : i === lines.length - 1 ? (why && !own.has(hv.id) ? '#ff9a80' : '#9fd08a') : '#cfc6e0'; x.fillText(l, tx + 8 * this.dpr, ty + 6 * this.dpr + i * 16 * this.dpr); }); }
  },
  renderSide() {
    const p = this.p(); if (!p) return; const s = this.sel, st = this.state(), E = escH, G = SH.GALAXY;
    $('galHead').innerHTML = `<b>THE GALAXY</b> · Level ${p.lvl} · <span style="color:#ffe08a">${st.avail} star point${st.avail === 1 ? '' : 's'}</span> · ${st.own.size} stars · ${st.classes ? [...st.own].filter(id => G.stars[id].kind === 'class').map(id => `<span style="color:${G.col[G.stars[id].arm]}">${G.stars[id].name}</span>`).join(' / ') : '<span style="color:#ff9a80">choose your class: click a glowing class star</span>'}`;
    let h = '';
    if (!s) h = `<div class="gdim">Each arm is a class. Your first class star is free; a second arm opens at level 5 (then 20, 35, 45, 55).<br><br>Take stars linked to ones you already have. You earn 1 star point a level, 3 at every fifth level and 10 at level 60.<br><br><b>Diamonds</b> are skills you can put in Z (and Y, U once a Discipline star opens them). <b>Big stars</b> are notable bonuses, the <b>spiked star</b> at each arm's tip is its keystone. Some stars only open to certain races.<br><br>Drag to look around, scroll to zoom.</div>`;
    else {
      const mine = st.own.has(s.id), why = mine ? null : this.block(s.id), kindName = { class: 'Class', skill: 'Skill', slot: 'Discipline', keystone: 'Keystone', notable: 'Notable', race: 'Bloodline', attr: 'Attribute', minor: 'Minor star' }[s.kind];
      h += `<div class="gk" style="color:${G.col[s.arm]}">${kindName} · ${E(SH.CLASSES[s.arm].name)} arm</div><div class="gn">${E(s.name)}</div><div class="gd">${E(s.desc)}</div>`;
      if (s.kind === 'skill') { const A = SH.ABIL[s.skill]; h += `<div class="gdim">Cooldown ${A.cd} s${A.mana ? ` · ${A.mana} mana` : ''}</div>`; }
      if (s.lvl) h += `<div class="gdim">Needs level ${s.lvl}</div>`; if (s.races) h += `<div class="gdim">Only ${s.races.map(r => SH.RACES[r] ? SH.RACES[r].name + 's' : r).join(', ')}</div>`;
      if (mine) { h += `<div class="gok">✦ Yours</div>`; if (s.kind === 'skill') h += `<div class="gslots">${['Z', 'Y', 'U'].slice(0, st.slots).map((k, i) => `<button data-gslot="${i}" data-gsk="${s.skill}">Put on ${k}</button>`).join(' ')}</div>`; }
      else if (why) h += `<div class="gno">${E(why)}</div>`; else h += `<button id="galTake" data-gstar="${s.id}">Take this star${s.kind === 'class' && !st.classes ? ' (free)' : ' (1 star point)'}</button>`;
    }
    $('galSide').innerHTML = h;
  },
  renderSlots() {
    const p = this.p(); if (!p) return; const st = this.state(), sl = p.slots || [], skills = [...st.skills];
    $('galSlots').innerHTML = ['Z', 'Y', 'U'].map((k, i) => { const open = i < st.slots, cur = sl[i];
      if (!open) return `<div class="gslot locked"><kbd>${k}</kbd><span>${i === 1 ? 'Second' : 'Third'} Discipline star opens this slot</span></div>`;
      return `<div class="gslot"><kbd>${k}</kbd><select data-gsel="${i}"><option value="">${skills.length ? '— empty —' : 'take a skill star'}</option>${skills.map(id => `<option value="${id}" ${id === cur ? 'selected' : ''}>${escH(SH.ABIL[id].name)}</option>`).join('')}</select></div>`; }).join('');
  },
  onProg() { if (this.open) { this.renderSide(); this.renderSlots(); } },
  init() {
    const cv = $('galCanvas'), pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * this.dpr, (e.clientY - r.top) * this.dpr]; };
    cv.addEventListener('mousemove', e => { const [mx, my] = pos(e); if (this.drag) { const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) this.drag.moved = true; this.pan.x = this.drag.px + dx; this.pan.y = this.drag.py + dy; } this.hover = this.starAt(mx, my); cv.style.cursor = this.hover ? 'pointer' : this.drag ? 'grabbing' : 'grab'; });
    cv.addEventListener('mousedown', e => { this.drag = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y, moved: false }; });
    addEventListener('mouseup', e => { if (!this.drag) return; const d = this.drag; this.drag = null; if (!d.moved && this.open && e.target === cv) { const [mx, my] = pos(e), s = this.starAt(mx, my); this.sel = s; this.renderSide(); } });
    cv.addEventListener('dblclick', e => { const [mx, my] = pos(e), s = this.starAt(mx, my); if (s && !this.block(s.id)) send({ t: 'lvl', op: 'star', id: s.id }); });
    cv.addEventListener('wheel', e => { e.preventDefault(); const [mx, my] = pos(e), old = this.zoom; this.zoom = clamp(this.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 0.6, 6); const k = this.zoom / old, cx = cv.width / 2, cy = cv.height / 2; this.pan.x = (this.pan.x * this.dpr - (mx - cx)) * k / this.dpr + (mx - cx) / this.dpr; this.pan.y = (this.pan.y * this.dpr - (my - cy)) * k / this.dpr + (my - cy) / this.dpr; }, { passive: false });
    $('galaxy').addEventListener('click', e => { const t = e.target; if (t.id === 'galClose') return this.toggle(false); if (t.dataset.gstar) return send({ t: 'lvl', op: 'star', id: t.dataset.gstar }); if (t.dataset.gslot != null) return send({ t: 'lvl', op: 'slot', i: +t.dataset.gslot, skill: t.dataset.gsk }); if (t.id === 'galReset') { this.zoom = 1; this.pan.x = this.pan.y = 0; } });
    $('galaxy').addEventListener('change', e => { const t = e.target; if (t.dataset.gsel != null) send({ t: 'lvl', op: 'slot', i: +t.dataset.gsel, skill: t.value || null }); });
    addEventListener('keydown', e => { if (!this.open) return; if (e.code === 'Escape' || e.code === 'KeyJ') { e.preventDefault(); e.stopPropagation(); this.toggle(false); } }, true);
    addEventListener('resize', () => { if (this.open) this.resize(); });
  }
};
Galaxy.init();
