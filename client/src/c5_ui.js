/* ================= UI, CAMERA, MAIN LOOP (client) ================= */
const $ = id => document.getElementById(id);
function spawnPickup() { } function onPlayerDeath() { } function fireProjectile() { } function castSpell() { }

/* ================= SETTINGS, MENU, HOTBAR ================= */
const Settings = {
  d: { av: 4, water: 'full', gfx: 'high', master: 80, fx: 50, steps: 35, music: 12, amb: 8, scale: 100, res: 'full', fres: 'native', dir: 'mouse', nums: 'mine' },
  load() {
    try {
      const sv = JSON.parse(localStorage.getItem('sunder.settings') || '{}');
      if (!(sv.av >= 3)) { delete sv.master; delete sv.fx; delete sv.amb; delete sv.steps; }
      // Only raise the old factory mix once. Preserve muted and customized mixes.
      if (sv.av === 3 && sv.music === 2 && sv.master === 80 && sv.fx === 50 && sv.steps === 35 && sv.amb === 8) delete sv.music;
      if (!(sv.av >= 4)) sv.av = 4;
      Object.assign(this.d, sv);
    } catch (e) { }
    try { const q = new URLSearchParams(location.search); if (q.has('full')) { const r = /^\d+x\d+$/.test(q.get('res') || '') ? q.get('res') : 'native'; this.d.fres = r; this.d.res = q.get('full') === '1' ? 'full' : (r === 'native' ? '1600x900' : r); this.fromLauncher = true; } } catch (e) { }   /* the launcher's Fullscreen box and Resolution list decide how the game opens */
    this.apply(); if (!this.fromLauncher) this.applyRes(); this.save(); },
  save() { try { localStorage.setItem('sunder.settings', JSON.stringify(this.d)); } catch (e) { } },
  apply() {
    SFX.vols.master = this.d.master / 100; SFX.vols.fx = this.d.fx / 100; SFX.vols.steps = this.d.steps / 100; SFX.vols.music = this.d.music / 100; SFX.vols.amb = this.d.amb / 100; SFX.applyVolumes();
    let pr = Math.min(window.devicePixelRatio || 1, 1.75); if (this.d.res === 'full' && /^\d+x\d+$/.test(this.d.fres || '')) pr = Math.min(pr, (+this.d.fres.split('x')[1]) / Math.max(1, innerHeight));   /* fullscreen at a chosen resolution: draw at that many lines and let the screen stretch it */
    renderer.setPixelRatio(pr * this.d.scale / 100); renderer.setSize(innerWidth, innerHeight);
  },
  applyRes() { const sh = window.sunderShell; if (!sh || !sh.setResolution) return; if (this.d.res === 'full') sh.setResolution(0, 0, true); else { const [w, h] = this.d.res.split('x').map(Number); sh.setResolution(w, h, false); } }
};
const Menu = {
  open: false,
  init() {
    const D = Settings.d;
    for (const [id, key, out] of [['sMaster', 'master', 'oMaster'], ['sFx', 'fx', 'oFx'], ['sSteps', 'steps', 'oSteps'], ['sMusic', 'music', 'oMusic'], ['sAmb', 'amb', 'oAmb'], ['sScale', 'scale', 'oScale']]) {
      const el = $(id); el.value = D[key]; $(out).textContent = D[key] + (key === 'scale' ? '%' : '');
      el.oninput = () => { D[key] = +el.value; $(out).textContent = el.value + (key === 'scale' ? '%' : ''); Settings.apply(); Settings.save(); if (key === 'fx') SFX.click(); };
    }
    { const have = new Set([...$('sRes').options].map(o => o.value)); if (!have.has(D.res)) $('sRes').add(new Option(D.res.replace('x', ' × '), D.res), 0); } $('sRes').value = D.res; $('sRes').onchange = () => { D.res = $('sRes').value; Settings.applyRes(); Settings.save(); };
    if (!window.sunderShell || !window.sunderShell.setResolution) { $('resRow').classList.add('hidden'); $('resNote').textContent = 'The game fills your browser window. Lower the render scale if it runs slowly.'; }
    else $('resNote').textContent = 'F11 also toggles fullscreen.';
    const dn = () => { $('dirNote').textContent = D.dir === 'keys' ? 'The movement key you hold when you click picks the swing: W overhead, S thrust, A left, D right. Arrow keys still work.' : 'Flick the mouse left, right, up or down before you click. Arrow keys also work.'; };
    $('sDir').value = D.dir; dn(); $('sDir').onchange = () => { D.dir = $('sDir').value; Settings.save(); dn(); };
    $('sNums').value = D.nums; $('sNums').onchange = () => { D.nums = $('sNums').value; Settings.save(); };
    $('sWater').value = D.water || 'full'; $('sWater').onchange = () => { D.water = $('sWater').value; Settings.save(); Sea.apply(); };
    $('sGfx').value = D.gfx || 'high'; $('sGfx').onchange = () => { D.gfx = $('sGfx').value; Settings.save(); };
    { const hp = document.querySelector('#helpPanel .help'); if (hp) { hp.dataset.keys = hp.innerHTML; Keys.build(); } }
    this.renderKeys(); $('mKeysReset').onclick = () => { Keys.reset(); this.renderKeys(); };
    $('mKeys').addEventListener('click', e => { const b = e.target.closest('[data-bind]'); if (!b) return; b.textContent = 'Press a key… (Esc cancels)'; b.classList.add('wait');
      Keys.capture = code => { if (code) Keys.set(b.dataset.bind, code); this.renderKeys(); }; });
    $('mResume').onclick = () => this.toggle(false);
    $('mLeave').onclick = () => { if (window.sunderShell && window.sunderShell.leave) window.sunderShell.leave(); else { try { Net.ws.close(); } catch (e) { } location.reload(); } };
    $('menu').addEventListener('pointerdown', e => { if (e.target.id === 'menu') this.toggle(false); });
  },
  renderKeys() {
    let h = '', grp = ''; for (const [id, lab, , g] of KEYBINDS) { if (g !== grp) { grp = g; h += `<div class="kgrp">${g}</div>`; } h += `<div class="krow"><span>${lab}</span><button class="kb${Keys.bind[id] ? ' changed' : ''}" data-bind="${id}">${Keys.label(id)}</button></div>`; }
    h += `<div class="kgrp">Fixed</div>` + KEYS_FIXED.map(([k, l]) => `<div class="krow"><span>${l}</span><span class="kfix">${k}</span></div>`).join(''); $('mKeys').innerHTML = h;
  },
  toggle(on) { this.open = on === undefined ? !this.open : on; if (!this.open && Keys.capture) Keys.capture = null; $('menu').classList.toggle('hidden', !this.open); if (this.open) this.renderKeys(); UI.focus(); }
};
/* floating damage numbers (Settings: off, only yours, everyone's) */
const Nums = {
  list: [], _v: new V3(),
  add(p, n, col, big) { const el = document.createElement('div'); el.className = 'dnum' + (big ? ' big' : ''); el.textContent = n; el.style.display = 'none'; el.style.color = col; $('nums').appendChild(el); this.list.push({ el, p: p.clone(), t: 0, vx: rand(-0.4, 0.4) }); if (this.list.length > 40) { const o = this.list.shift(); o.el.remove(); } },
  update(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; o.t += dt; if (o.t > 1.1) { o.el.remove(); this.list.splice(i, 1); continue; } o.p.y += dt * 1.4; o.p.x += o.vx * dt; this._v.copy(o.p); if (!this._v.project) continue; this._v.project(camera); if (this._v.z > 1) { o.el.style.display = 'none'; continue; } o.el.style.display = ''; o.el.style.transform = `translate(${((this._v.x + 1) / 2 * innerWidth).toFixed(0)}px, ${((1 - this._v.y) / 2 * innerHeight).toFixed(0)}px) translate(-50%, -50%)`; o.el.style.opacity = o.t < 0.7 ? 1 : 1 - (o.t - 0.7) / 0.4; } },
  hit(e, p) { const m = Settings.d.nums; if (m === 'off' || !(e.e > 0)) return; const mine = e.a === Net.myId, me0 = e.t === Net.myId; if (m === 'mine' && !mine && !me0) return; this.add(p, e.e, me0 ? '#ff6a5a' : mine ? '#ffd860' : '#e8e4da', e.e >= 40); }
};
/* party pings: middle-click in the world or click the map; your party sees a marker for 3 seconds */
const Pings = {
  list: [],
  send(x, z) { if ((this.at || 0) > performance.now()) return; this.at = performance.now() + 700; send({ t: 'ping', x: +x.toFixed(1), z: +z.toFixed(1) }); },
  add(m) { const g = new THREE.Group(); const col = m.from === Net.name ? 0xffd860 : 0x7ad0ff; const ring = mk(new THREE.RingGeometry(0.6, 0.85, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring); const pil = mk(new THREE.CylinderGeometry(0.07, 0.07, 8, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false })); pil.position.y = 4; g.add(pil);
    g.position.set(m.x, GH(m.x, m.z) + 0.05, m.z); scene.add(g); this.list.push({ g, ring, m, t: 0 }); SFX.tone({ f: 1174.7, f2: 1174.7, dur: 0.5, v: 0.13, type: 'sine', a: 0.004 }); SFX.tone({ f: 2349.3, f2: 2349.3, dur: 0.22, v: 0.03, type: 'sine', a: 0.004 }); setTimeout(() => { SFX.tone({ f: 1568, f2: 1568, dur: 0.75, v: 0.12, type: 'sine', a: 0.004 }); SFX.tone({ f: 3136, f2: 3136, dur: 0.3, v: 0.025, type: 'sine', a: 0.004 }); }, 110);   /* two soft bell notes, a fourth apart */ const c = me(); if (m.from !== Net.name) feed(`${m.from} pinged a spot${c ? ` ${Math.round(Math.hypot(m.x - c.pos.x, m.z - c.pos.z))} m away` : ''}.`, 'info'); },
  update(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; p.t += dt; const k = (p.t % 1); p.ring.scale.setScalar(1 + k * 0.8); const fade = Math.min(1, (3 - p.t) / 0.6); p.ring.material.opacity = 0.9 * (1 - k) * fade; p.g.children[1].material.opacity = 0.55 * fade; if (p.t > 3) { scene.remove(p.g); this.list.splice(i, 1); } } }
};
/* a jeweler's trade window: their wares, your trophies, and your jewelry they will buy */
const Shop = {
  open(m) {
    const P = $('shopPanel'); if (m.close) { P.classList.add('hidden'); return; } this.m = m; if (m.kind === 'lane') return this.openLane(m, P); if (m.kind === 'vendor') return this.openVendor(m, P);
    const T = id => { const d = ITEMS[id] || {}; const tc = d.ring ? '#' + SH.RING_TIERS[d.ring.tier].col.toString(16).padStart(6, '0') : '#e8e0c8'; return `<img src="${icon(id)}" alt=""><div class="info"><div class="nm" style="color:${tc}">${d.name || id}</div><div class="need">${d.cat || ''}${d.desc ? ' · ' + d.desc : ''}</div></div>`; };
    P.innerHTML = `<h3>${m.name.toUpperCase()}, JEWELER <span style="cursor:pointer" id="shopCl">✕</span></h3><div class="sg">Your purse: <b>${m.gold}</b> gold</div>
      <div class="sh">For sale <span class="dim">(new pieces every day)</span></div>${m.stock.length ? m.stock.map(o => `<div class="rec">${T(o.id)}<button data-buy="${o.id}" ${m.gold >= o.price ? '' : 'disabled'}>Buy · ${o.price}g</button></div>`).join('') : '<div class="dim sg">Sold out until tomorrow.</div>'}
      <div class="sh">Commission a piece <span class="dim">(trade a boss trophy for a random ring or necklace, often a fine one)</span></div>${m.trophies.length ? m.trophies.map(o => `<div class="rec">${T(o.id)}<button data-trophy="${o.id}">Trade 1 of ${o.n}</button></div>`).join('') : '<div class="dim sg">Bring a trophy from a boss camp: a knight\'s sigil, a minotaur horn, a giant\'s tooth, an eye lens or a centaur hoof.</div>'}
      <div class="sh">Sell your jewelry <span class="dim">(for about a third of its worth)</span></div>${m.sell.length ? m.sell.map(o => `<div class="rec">${T(o.id)}<button data-sell="${o.idx}">Sell · ${o.price}g</button></div>`).join('') : '<div class="dim sg">You carry no rings or necklaces to sell (unequip one first).</div>'}`;
    P.classList.remove('hidden'); $('shopCl').onclick = () => P.classList.add('hidden');
    P.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => send({ t: 'shop', id: m.id, op: 'buy', item: b.dataset.buy }));
    P.querySelectorAll('[data-trophy]').forEach(b => b.onclick = () => send({ t: 'shop', id: m.id, op: 'trophy', item: b.dataset.trophy }));
    P.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => send({ t: 'shop', id: m.id, op: 'sell', idx: +b.dataset.sell }));
  },
  openVendor(m, P) {
    const worth = m.silver + m.gold * 10, nm = id => (ITEMS[id] || {}).name || id;
    P.innerHTML = `<h3>${m.name.toUpperCase()} <span style="cursor:pointer" id="shopCl">✕</span></h3><div class="sg">Your purse: <b>${m.gold}</b> gold · <b>${m.silver}</b> silver <span class="dim">(10 silver = 1 gold)</span></div>
      <div class="sh">Goods <span class="dim">(shift-click buys five)</span></div>${m.goods.map((g, i) => `<div class="rec"><img src="${icon(g.id)}" alt=""><div class="info"><div class="nm">${nm(g.id)}${g.n > 1 ? ` ×${g.n}` : ''}</div><div class="need">${(ITEMS[g.id] || {}).desc || ''}</div></div><button data-vb="${i}" ${worth >= g.s ? '' : 'disabled'}>Buy · ${g.s} silver</button></div>`).join('')}
      ${m.buys ? `<div class="sh">He takes in trade <span class="dim">(shift-click sells all you have)</span></div>` + (m.buys.filter(b => b.have >= b.n).map(b => `<div class="rec"><img src="${icon(b.id)}" alt=""><div class="info"><div class="nm">${nm(b.id)} ×${b.n}</div><div class="need">You have ${b.have}</div></div><button data-vs="${b.id}">Sell · ${b.s} silver</button></div>`).join('') || `<div class="need" style="padding:4px 8px">Nothing of yours he wants. He takes ${m.buys.map(b => nm(b.id).toLowerCase()).join(', ')}.</div>`) : ''}
      <div class="sh">Change coin</div>
      <div class="rec"><img src="${icon('gold_coin')}" alt=""><div class="info"><div class="nm">Silver into gold</div><div class="need">10 silver for 1 gold coin</div></div><button data-x="s2g" ${m.silver >= 10 ? '' : 'disabled'}>1 gold</button><button data-x="s2g" data-all="1" ${m.silver >= 20 ? '' : 'disabled'}>All (${Math.floor(m.silver / 10)})</button></div>
      <div class="rec"><img src="${icon('silver_coin')}" alt=""><div class="info"><div class="nm">Gold into silver</div><div class="need">1 gold coin for 10 silver</div></div><button data-x="g2s" ${m.gold >= 1 ? '' : 'disabled'}>10 silver</button></div>`;
    P.classList.remove('hidden'); $('shopCl').onclick = () => P.classList.add('hidden');
    P.querySelectorAll('[data-vb]').forEach(b => b.onclick = e => send({ t: 'shop', id: m.id, op: 'vbuy', i: +b.dataset.vb, n: e.shiftKey ? 5 : 1 }));
    P.querySelectorAll('[data-vs]').forEach(b => b.onclick = e => send({ t: 'shop', id: m.id, op: 'vsell', item: b.dataset.vs, all: e.shiftKey ? 1 : 0 }));
    P.querySelectorAll('[data-x]').forEach(b => b.onclick = () => send({ t: 'shop', id: m.id, op: 'xchg', dir: b.dataset.x, all: b.dataset.all ? 1 : 0 }));
  },
  /* the lane's quartermaster: everything is paid for in match gold, by category; what you carry can be sold back for half */
  openLane(m, P) {
    const nm = id => /^(ring|neck)@/.test(id) ? `${SH.RING_TIERS[+id.split('@')[1]].name} ${id.startsWith('ring') ? 'ring' : 'amulet'} (random powers)` : (ITEMS[id] || {}).name || id, ic = id => icon(/^(ring|neck)@/.test(id) ? 'gold_coin' : id), keep = P.scrollTop, cats = [...new Set(m.goods.map(g => g.cat))];
    const stat = id => { const w = SH.WEAPONS[id], d = ITEMS[id] || {}; return w && w.dmg > 8 ? `damage ${w.dmg}` : d.armor && Object.keys(d.armor).length ? 'armour ' + Object.entries(d.armor).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ') : SH.POTIONS[id] ? (SH.POTIONS[id].desc || Object.entries(SH.POTIONS[id].mods).map(([k, v]) => `${({ res: 'less damage taken', kdres: 'harder to knock down', sta: 'stamina regen', melee: 'melee damage', knock: 'knockback', speed: 'speed', sprint: 'sprint', hp: 'health', heal: 'healing' })[k] || k} +${v < 1 ? Math.round(v * 100) + '%' : v}`).join(', ') + ` for ${Math.round(SH.POTIONS[id].t / 60)} min`) : d.desc || ''; };
    P.innerHTML = `<h3>${escH(m.name.toUpperCase())} <span style="cursor:pointer" id="shopCl">✕</span></h3><div class="sg">Match gold: <b style="color:#f0d060">${m.gold}</b>${m.mine ? '' : ' · <span class="dim">this quartermaster serves the other side</span>'}</div>`
      + cats.map(cat => `<div class="sh">${cat}</div>` + m.goods.map((g, i) => g.cat !== cat ? '' : `<div class="rec"><img src="${ic(g.id)}" alt=""><div class="info"><div class="nm">${escH(nm(g.id))}${g.n > 1 ? ` ×${g.n}` : ''}</div><div class="need">${escH(stat(g.id))}</div></div><button data-lb="${i}" ${m.mine && m.gold >= g.g ? '' : 'disabled'}>${g.g} gold</button></div>`).join('')).join('')
      + (m.sell.length ? `<div class="sh">Sell back <span class="dim">(half price)</span></div>` + m.sell.map(([i, id, n, pr]) => `<div class="rec"><img src="${icon(id)}" alt=""><div class="info"><div class="nm">${escH((ITEMS[id] || {}).name || id)}${n > 1 ? ` ×${n}` : ''}</div></div><button data-ls="${i}" ${m.mine ? '' : 'disabled'}>Sell one · ${pr} gold</button></div>`).join('') : '');
    P.classList.remove('hidden'); P.scrollTop = keep; $('shopCl').onclick = () => P.classList.add('hidden');
    P.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => send({ t: 'shop', id: m.id, op: 'lbuy', i: +b.dataset.lb }));
    P.querySelectorAll('[data-ls]').forEach(b => b.onclick = () => send({ t: 'shop', id: m.id, op: 'lsell', idx: +b.dataset.ls }));
  },
  update() { const P = $('shopPanel'); if (P.classList.contains('hidden') || !this.m) return; const e = Net.chars.get(this.m.id), c = me(); if (!e || !c || Math.hypot(e.c.pos.x - c.pos.x, e.c.pos.z - c.pos.z) > 4) P.classList.add('hidden'); }
};
/* the town's guard posts: a name and health over each, so it is clear what can be brought down */
const PostTags = {
  els: new Map(), _v: new V3(),
  update() { const c = me(); const seen = new Set();
    for (const s of Structs.map.values()) { if (s.type !== 'guard_post' || !c || Math.hypot(s.x - c.pos.x, s.z - c.pos.z) > 30) continue; seen.add(s.id); let el = this.els.get(s.id); if (!el) { el = document.createElement('div'); el.className = 'ptag'; $('nums').appendChild(el); this.els.set(s.id, el); }
      const F = Forts.near(s.x, s.z, 6), T = (F && Forts.st[F.id]) || {}, mine = F ? Forts.mine(F.id) : false, mx = s.mhp || (SH.TOWN_LV[T.level] || SH.TOWN_LV[1]).php, hp = s.built ? (s.hp != null ? s.hp : mx) : 0;
      el.innerHTML = s.built ? `<div class="pn">${mine ? 'Your guard post' : `${F ? F.name : 'Fort'} guard post`}${s.burn ? ' 🔥' : ''}</div><div class="pb"><div style="width:${(hp / mx * 100).toFixed(0)}%"></div></div><div class="ph">${mine ? 'sends out your mercenaries' : 'smash or burn it to stop mercenaries coming'}</div>` : `<div class="pn">Ruined guard post</div><div class="ph">${mine ? 'F with logs, planks and iron bars to rebuild' : T.owner ? '' : 'the mercenaries rebuild it in 10 minutes'}</div>`;
      this._v.set(s.x, 5.6, s.z); if (!this._v.project) continue; this._v.project(camera); if (this._v.z > 1) { el.style.display = 'none'; continue; } el.style.display = ''; el.style.transform = `translate(${((this._v.x + 1) / 2 * innerWidth).toFixed(0)}px, ${((1 - this._v.y) / 2 * innerHeight).toFixed(0)}px) translate(-50%, -100%)`; }
    for (const [id, el] of this.els) if (!seen.has(id)) { el.remove(); this.els.delete(id); } }
};
/* the four forts (three corners and the middle): who holds each, a capture bar while someone is taking a yard, the standard's panel */
const Forts = {
  st: {}, panelFor: null,
  list() { return SH.FORTS; },
  byId(id) { return Town.forts.find(F => F.id === id); },
  near(x, z, pad) { return Town.forts.find(F => Math.hypot(x - F.cx, z - F.cz) < F.half + (pad || 0)) || null; },
  standardNear(x, z, r) { return Town.forts.find(F => F.standard && Math.hypot(x - F.standard.x, z - F.standard.z) < r) || null; },
  mine(id) { const T = this.st[id]; if (!T || !T.owner) return false; return T.owner === Net.name || (Social.party || []).some(p => p.name === T.owner); },
  load(list) { this.st = {}; for (const f of list) this.set(f); },
  set(t) { if (!t || !t.id) return; this.st[t.id] = t; const col = !t.owner ? 0x5a2222 : this.mine(t.id) ? 0x2a7a3a : 0x8a2a22;
    const F = this.byId(t.id); if (F && F.standardObj) F.standardObj.mat.color.setHex(col);
    for (const s of Structs.map.values()) if (s.type === 'guard_post' && s.obj && F && Math.hypot(s.x - F.cx, s.z - F.cz) < F.half + 4) s.obj.traverse(o => { if (o.material && o.material === (s.obj.userData.townFlag)) o.material.color.setHex(col); });
    if (!$('townPanel').classList.contains('hidden') && this.panelFor === t.id) this.panel(t.id, true); },
  refresh() { for (const id in this.st) this.set(this.st[id]); },
  hud() {
    const c = me(), el = $('capBar'); let F = null, T = null;
    if (c) for (const f of Town.forts) { const t = this.st[f.id]; if (!t || !t.cap) continue; if (Math.hypot(c.pos.x - f.cx, c.pos.z - f.cz) < f.half + 60 || this.mine(f.id)) { F = f; T = t; break; } }
    if (!T) { el.classList.add('hidden'); return; }
    const k = Math.min(1, T.cap.t / SH.TOWN_HOLD), tm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const txt = T.cap.st === 'capturing' ? `${T.cap.by} is capturing ${F.name}` : T.cap.st === 'guards' ? `${T.cap.by} is in ${F.name}'s yard, but ${T.guards} mercenar${T.guards === 1 ? 'y' : 'ies'} still stand` : T.cap.st === 'contested' ? `${F.name}'s yard is contested` : `The capture of ${F.name} is fading`;
    el.classList.remove('hidden'); el.querySelector('.ct').textContent = `${txt} · ${tm(T.cap.t)} / ${tm(SH.TOWN_HOLD)}`; el.querySelector('.cf').style.width = (k * 100).toFixed(1) + '%'; el.classList.toggle('stall', T.cap.st !== 'capturing');
  },
  panel(id, refresh) {
    const F = this.byId(id); if (!F) return; this.panelFor = id; const T = this.st[id] || {}, P = $('townPanel'), L = SH.TOWN_LV[T.level] || SH.TOWN_LV[1], nx = SH.TOWN_LV[(T.level || 1) + 1], mine = this.mine(id), lord = T.owner === Net.name;
    const posts = (T.posts || []).map((b, i) => `<span style="color:${b ? '#9fd08a' : '#ff8070'}">${['SE', 'SW', 'NW', 'NE'][i]} ${b ? 'standing' : 'ruined'}</span>`).join(' · ');
    const cost = nx ? Object.entries(nx.cost).map(([k, n]) => `${n} ${ITEMS[k] ? ITEMS[k].name : k}`).join(', ') : '';
    const tab = T.owner && this.tab === 'arch' ? 'arch' : 'fort', tb = (k, l) => `<span data-tt="${k}" style="display:inline-block;padding:4px 12px;margin-right:4px;cursor:pointer;border-bottom:2px solid ${tab === k ? 'var(--gold)' : 'transparent'};color:${tab === k ? 'var(--gold2)' : 'var(--dim)'};letter-spacing:.08em;font-size:11px;text-transform:uppercase">${l}</span>`;
    const have = T.addons || [], gold = Net.you ? Math.floor(Net.you.inv.reduce((a, q) => a + (q ? (q.id === 'gold_coin' ? q.n : q.id === 'silver_coin' ? q.n / 10 : 0) : 0), 0)) : 0;
    const arch = `<div class="tl dim">What the lord of a town can have built in its yard. Paid in gold from your own purse (you carry ${gold}).</div>` + Object.entries(SH.TOWN_ADDONS).map(([k, A]) => `<div class="tl" style="margin-top:8px;padding:8px;border:1px solid rgba(255,255,255,.1);border-radius:4px"><b>${A.name}</b>${have.includes(k) ? ' <span style="color:#9fd08a">· built</span>' : ''}<div class="dim" style="margin:3px 0 6px">${A.desc}</div>${have.includes(k) ? '' : lord ? `<button data-addon="${k}" ${gold >= A.cost ? '' : 'disabled'}>Build · ${A.cost} gold</button>` : `<span class="dim">Only the lord of ${F.name} can build this (${A.cost} gold).</span>`}</div>`).join('');
    P.innerHTML = `<h3>${F.name.toUpperCase()} · ${T.owner ? (lord ? 'YOURS' : T.owner.toUpperCase() + "'S") : 'HELD BY MERCENARIES'} <span style="cursor:pointer" id="townCl">✕</span></h3>
      ${T.owner ? `<div style="margin-bottom:8px;border-bottom:1px solid var(--line)">${tb('fort', 'Fort')}${tb('arch', 'Town Architect')}</div>` : ''}${tab === 'arch' ? arch : `<div class="tl">Danger tier <b>${F.tier}</b> · level <b>${T.level || 1}</b> · ${L.guards} mercenaries per post · ${T.guards || 0} on watch</div><div class="tl">Guard posts: ${posts}</div>
      ${T.owner ? `<div class="tl">Taxes every 5 minutes · coffer <b>${T.coffer || 0}</b> gold</div>` : ''}
      ${mine ? `${lord ? `<button id="townCollect" ${T.coffer ? '' : 'disabled'}>Collect ${T.coffer || 0} gold</button>` : ''}${nx ? `<button id="townUp">Upgrade to level ${T.level + 1}</button><div class="tl dim">Costs ${cost}. ${nx.guards} mercenaries per post, tougher mercenaries and posts, more taxes${nx.heal ? ', and you and your party heal faster inside the walls' : ''}.</div>` : '<div class="tl dim">The fort is at its strongest.</div>'}<div class="tl dim">Ruined posts can be rebuilt: bring logs, planks and iron bars and press F at the ruin.</div>`
        : `<div class="tl dim">To take ${F.name}: kill every mercenary (bring down the guard posts so no more come), then hold the yard around the standard for 5 minutes with no defenders in it. The mercenaries attack anyone who comes near the walls.</div>`}`}`;
    P.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => { this.tab = b.dataset.tt; this.panel(id, true); }); P.querySelectorAll('[data-addon]').forEach(b => b.onclick = () => send({ t: 'town', op: 'addon', k: b.dataset.addon }));
    P.classList.remove('hidden'); $('townCl').onclick = () => P.classList.add('hidden'); if ($('townCollect')) $('townCollect').onclick = () => send({ t: 'town', op: 'collect' }); if ($('townUp')) $('townUp').onclick = () => send({ t: 'town', op: 'upgrade' });
  }
};
/* territory: whose hex you are standing in, and the watchtower's window (upkeep, stash) */
const Towers = {
  panelFor: null, hexT: 0, lastKey: '',
  hexes() { if (!this._hx || this._seed !== World.seed) { this._seed = World.seed; this._hx = new Map(SH.genHexes(World.seed).map(h => [h.key, h])); } return this._hx; },
  towerIn(key) { for (const s of Structs.map.values()) if (s.type === 'claim_tower' && s.tw && s.tw.hex === key) return s; return null; },
  side(name) { return !!name && (name === Net.name || Social.inParty(name)); },
  /* the same rule the server uses, so the build ghost can turn red with a reason */
  blocks(type, x, z) {
    if (type === 'mine_shaft') { const k = SH.hexKeyAt(x, z); for (const s of Structs.map.values()) if (s.type === 'mine_shaft' && SH.hexKeyAt(s.x, s.z) === k) return 'there is already a mine shaft on this tile'; if (Net.you && !Net.you.inv.some(q => q && q.id === 'mine_blueprint')) return 'you need a mine blueprint (peddlers sell them)'; }
    if (SH.BUILD_ANYWHERE[type] || x > SH.DUN.x) return ''; const h = this.hexes().get(SH.hexKeyAt(x, z)); if (!h) return '';
    if (h.main === 'town') return `${SH.TOWN_NAME}'s grounds belong to no one`; if (h.main) return Forts.mine(h.main) ? '' : 'this is a fort\'s land'; if (h.camp) return `this land belongs to the ${SH.CAMPS[h.camp] ? SH.CAMPS[h.camp].name : 'camp'}: no building`;
    const t = this.towerIn(h.key); if (!t) return ''; if (!t.built) return 'unclaimed land: rebuild its watchtower first'; return this.side(t.owner) ? '' : `claimed by ${t.owner}`;
  },
  label(x, z) {
    const h = this.hexes().get(SH.hexKeyAt(x, z)); if (!h) return ''; if (h.main === 'town') return `${SH.TOWN_NAME} · neutral ground`;
    if (h.main) { const F = Forts.byId(h.main), T = Forts.st[h.main] || {}; return `${F ? F.name : 'Fort'}'s land · ${T.owner ? (Forts.mine(h.main) ? 'yours' : T.owner) : 'mercenaries'}`; }
    if (h.camp) return `${SH.CAMPS[h.camp] ? SH.CAMPS[h.camp].name : 'A camp'} · no one can build here`;
    const t = this.towerIn(h.key); if (!t || !t.built) return 'Unclaimed land · ruined watchtower'; return this.side(t.owner) ? (t.owner === Net.name ? 'Your land' : `${t.owner}'s land (your party)`) : `${t.owner}${/s$/.test(t.owner) ? "'" : "'s"} land`;
  },
  hud() { const c = me(), el = $('terr'); if (!c || c.pos.x > SH.DUN.x || World.seed == null) { el.classList.add('hidden'); return; } const now = performance.now(); if (now - this.hexT < 400) return; this.hexT = now;
    const B = SH.BIOMES[SH.biomeAt(c.pos.x, c.pos.z)]; el.classList.remove('hidden'); el.textContent = `${B.name} · tier ${SH.tierAt(c.pos.x, c.pos.z)} · ${this.label(c.pos.x, c.pos.z)}`;
    if (this.panelFor && !$('townPanel').classList.contains('hidden')) { const s = Structs.map.get(this.panelFor); if (!s || !s.built || Math.hypot(s.x - c.pos.x, s.z - c.pos.z) > 5) { $('townPanel').classList.add('hidden'); this.panelFor = null; } else this.panel(s.id, true); } },
  panel(id, refresh) { if (!refresh) return UI.openStore(id); },
  panelOld(id, refresh) {
    const s = Structs.map.get(id); if (!s || !s.tw) return; this.panelFor = id; Forts.panelFor = null; const tw = s.tw, P = $('townPanel'), mine = s.owner === Net.name, side = this.side(s.owner), nm = k => (ITEMS[k] || { name: k }).name;
    const up = tw.up || {}, sh = tw.stash || {}, days = SH.upkeepHours(sh, up), ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
    const hh = Math.floor(tw.due / 3600), mm = Math.floor(tw.due % 3600 / 60), ss = tw.due % 60, hp = s.hp != null ? s.hp : SH.TOWER_HP;
    const html = `<h3>WATCHTOWER · ${mine ? 'YOURS' : s.owner.toUpperCase() + "'S"} <span style="cursor:pointer" id="townCl">✕</span></h3>
      <div class="tl">Strength <b>${Math.round(hp)}</b> / ${SH.TOWER_HP}${hp < SH.TOWER_HP ? ' · damaged' : ''}</div>
      <div class="tl">Upkeep each hour: ${Object.entries(up).filter(([, n]) => n > 0).map(([k, n]) => `<b>${n}</b> ${nm(k).toLowerCase()}`).join(', ')}</div>
      <div class="tl">In the stash: ${Object.keys(sh).length ? Object.entries(sh).map(([k, n]) => `${n} ${nm(k).toLowerCase()}`).join(', ') : 'nothing'} · covers <b style="color:${days > 0 ? '#9fd08a' : '#ff8070'}">${isFinite(days) ? days : 0} hour${days === 1 ? '' : 's'}</b> (it holds up to ${SH.UPKEEP_STASH} hours' worth)</div>
      <div class="tl dim">Next payment in ${hh ? hh + ':' + String(mm).padStart(2, '0') : mm}:${String(ss).padStart(2, '0')}. Upkeep is paid once every real hour while the server runs. Gold in the stash buys any missing material (a log ${SH.UPKEEP_GOLD.log} gold, stone or fiber ${SH.UPKEEP_GOLD.stone} gold each). Unpaid, the tower loses an eighth of its strength each hour; at zero it falls into ruin, its stash spills out in a bag, and the land is free to claim again.</div>
      <div class="tl" style="margin-top:6px"><b>Ledger</b></div>${(tw.ledger || []).length ? tw.ledger.slice().reverse().map(([t, x]) => `<div class="tl dim" style="font-size:11px">${ago(t)} · ${x.replace(/</g, '&lt;')}</div>`).join('') : '<div class="tl dim" style="font-size:11px">Nothing yet.</div>'}
      <div class="tl" style="margin-top:6px"><b>Stash</b> <span class="dim">(only upkeep materials and silver; 10 silver pays for 1 gold)</span></div>
      ${SH.STASH_ITEMS.map(k => { const have = k === 'log' ? (Net.you && Net.you.carry && Net.you.carry.type === 'log' ? Net.you.carry.n : 0) : (Net.you ? Net.you.inv.reduce((a, q) => a + (q && q.id === k ? q.n : 0), 0) : 0), inS = sh[k] || 0, cap = SH.stashCap(k, up);
        return `<div class="rec"><img src="${icon(k)}" alt=""><div class="info"><div class="nm">${nm(k)}</div><div class="need">In the stash <b>${inS}</b> / ${cap} · ${k === 'log' ? 'carrying' : 'you have'} <b>${have}</b></div></div>
          <button data-tw="put" data-k="${k}" data-n="1" ${have && inS < cap ? '' : 'disabled'}>Put 1</button><button data-tw="put" data-k="${k}" data-n="9999" ${have && inS < cap ? '' : 'disabled'}>Put all</button>${side ? `<button data-tw="get" data-k="${k}" data-n="1" ${inS ? '' : 'disabled'}>Take 1</button><button data-tw="get" data-k="${k}" data-n="9999" ${inS ? '' : 'disabled'}>Take all</button>` : ''}</div>`; }).join('')}
      <button id="twStash">Put everything it needs in</button>
      <div class="tl dim">${side ? 'You and your party can build anywhere in this hex. The more you build, the more upkeep it costs.' : 'Bring the tower down to free the land.'} Carried logs count too.</div>`;
    if (refresh && P.innerHTML === html) return; P.innerHTML = html; P.classList.remove('hidden'); $('townCl').onclick = () => { P.classList.add('hidden'); this.panelFor = null; };
    $('twStash').onclick = () => send({ t: 'tower', id, op: 'stash' }); P.querySelectorAll('[data-tw]').forEach(b => b.onclick = () => send({ t: 'tower', id, op: b.dataset.tw, item: b.dataset.k, n: +b.dataset.n }));
  }
};
/* animals kept in pens: drawn wandering the yard, pecking and grazing; rebuilt when one grows or is let out */
// set an element's HTML only when it changed, so a panel that refreshes every second doesn't eat clicks
Object.defineProperty(HTMLElement.prototype, 'hset', { set(h) { if (this._hs !== h || this.innerHTML === '' && h) { this._hs = h; this.innerHTML = h; } } });
const PEN_ICON = { chicken: '🐔', rabbit: '🐇', deer: '🦌', horse: '🐎', cattle: '🐂', lion: '🦁', wolf: '🐺' };
const Pens = {
  list: new Map(),
  sync(s) { const e = this.list.get(s.id) || { beasts: [] }; e.dirty = true; this.list.set(s.id, e); },
  // the pen whose fence you are standing at (within pad metres of it)
  at(x, z, pad) { let best = null, bd = 1e9; for (const s of Structs.map.values()) { const P = SH.PENS[s.type]; if (!P || !s.built) continue; const r = SH.towerRot(s.rot), c = Math.cos(r), sn = Math.sin(r), dx = x - s.x, dz = z - s.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      const d = Math.hypot(Math.max(0, Math.abs(lx) - P.hx), Math.max(0, Math.abs(lz) - P.hz)); if (d < pad && d < bd) { bd = d; best = s; } } return best; },
  clear(e) { for (const a of e.beasts) a.b.dispose(); e.beasts = []; },
  yardPoint(s, beasts, moving) {
    const cattle = s.type === 'cattle_pen';
    // Cattle take up most of the paddock. Check resting spots and destinations
    // when choosing a new grazing patch, never in the per-frame pose loop.
    let best, score = -1;
    for (let i = 0; i < 12; i++) {
      const w = SH.penYardPt(s.type, s.x, s.z, s.rot, Math.random(), Math.random());
      if (!cattle || !beasts.length) return w;
      const p = moving?.b.pos;
      if (p && Math.hypot(w.x - p.x, w.z - p.z) > 2) continue;
      let room = Infinity;
      for (const a of beasts) if (a !== moving) {
        const q = a.b.pos;
        room = Math.min(room, Math.hypot(w.x - q.x, w.z - q.z), Math.hypot(w.x - a.tx, w.z - a.tz));
        if (p) room = Math.min(room, Math.hypot((w.x + p.x) / 2 - q.x, (w.z + p.z) / 2 - q.z));
      }
      if (room >= 2.25) return w;
      if (room > score) { best = w; score = room; }
    }
    return moving && score < 1.8 ? moving.b.pos : best;
  },
  update(dt) {
    const c = me();
    for (const [id, e] of this.list) {
      const s = Structs.map.get(id); if (!s || !SH.PENS[s.type]) { this.clear(e); this.list.delete(id); continue; }
      const P = SH.PENS[s.type], an = (s.built && s.pen && s.pen.an) || [], near = c && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) < 80;
      if (!near || !an.length) { if (e.beasts.length) this.clear(e); continue; }
      if (e.dirty || e.beasts.length !== an.length) { e.dirty = false;
        for (let i = 0; i < an.length; i++) { const q = an[i], key = q[0] + '|' + Math.floor(q[1] * 20); let a = e.beasts[i]; if (a && a.key === key) continue;
          const p = a ? a.b.pos.clone() : (() => { const w = this.yardPoint(s, e.beasts); return new V3(w.x, 0, w.z); })(); if (a) a.b.dispose();
          const b = new Beast({ sp: P.sp, seed: id * 31 + i * 7 + 3, pos: p, yaw: Math.random() * 6.28, sex: q[0], ag: q[1] });
          b.inPen = true;
          e.beasts[i] = { b, key, t: Math.random() * 3, tx: p.x, tz: p.z }; }
        for (const a of e.beasts.splice(an.length)) a.b.dispose(); }
      const sp = SH.SPECIES[P.sp], walk = Math.min(1.1, sp.walk * 0.55);
      for (const a of e.beasts) { const b = a.b; a.t -= dt;
        if (a.t <= 0) { const w = this.yardPoint(s, e.beasts, a); a.tx = w.x; a.tz = w.z; a.t = rand(3, 9); }
        const dx = a.tx - b.pos.x, dz = a.tz - b.pos.z, d = Math.hypot(dx, dz), step = walk * (b.ks || 1) * dt;
        if (d > 0.08 && a.t < 7) { b.pos.x += dx / d * Math.min(step, d); b.pos.z += dz / d * Math.min(step, d); b.yaw = Math.atan2(dx, dz); }
        b.gy = Math.max(GH(b.pos.x, b.pos.z), (s.y || 0) + 0.03); b.netUpdate(dt); }
    }
  }
};
/* where you died: an arrow and distance at the top of the screen, a pale pillar of light over the bag, a mark on the map */
const Grave = {
  pillar: null,
  hud(y) {
    const g = y && y.grave, el = $('grave'), me0 = Net.chars.get(Net.myId), c = me0 && me0.c; if (y && y.grave !== this.last) { this.last = y.grave; this.at = performance.now() / 1000; }
    if (!g || !c) { el.classList.add('hidden'); if (this.pillar) this.pillar.visible = false; return; }
    const left = Math.max(0, g.dl - (performance.now() / 1000 - this.at)), tm = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    const here = (c.pos.x > SH.DUN.x) === !!g.dun; el.classList.remove('hidden');
    if (!here) { el.querySelector('.ga').style.transform = 'none'; el.querySelector('.ga').textContent = '✝'; el.querySelector('.ga').dataset.m = 'x'; el.querySelector('.gt').textContent = `Your belongings are ${g.dun ? 'in the arena' : 'back in the world'} · ${tm} left`; if (this.pillar) this.pillar.visible = false; return; }
    const dx = g.x - c.pos.x, dz = g.z - c.pos.z, d = Math.hypot(dx, dz), cy = G.camYaw || 0, sn = Math.sin(cy), cs = Math.cos(cy), f = -(dx * sn + dz * cs), r = dx * cs - dz * sn;
    const ga = el.querySelector('.ga'); { const mode = d < 3 ? 'x' : 'a'; if (ga.dataset.m !== mode) { ga.dataset.m = mode; if (mode === 'x') ga.textContent = '✝'; else ga.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22" style="display:block"><path d="M11 1 L19 11 H14 V21 H8 V11 H3 Z" fill="#ffd86a" stroke="#1a1408" stroke-width="1.4" stroke-linejoin="round"/></svg>'; } } ga.style.transform = d < 3 ? 'none' : `rotate(${Math.atan2(r, f)}rad)`;
    el.querySelector('.gt').textContent = d < 3 ? `Your belongings are here · ${tm} left` : `Your belongings · ${Math.round(d)} m · ${tm} left`;
    if (!this.pillar) { this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); this.pillar.renderOrder = 3; scene.add(this.pillar); }
    this.pillar.visible = d > 4; this.pillar.position.set(g.x, GH(g.x, g.z) + 20, g.z); this.pillar.material.opacity = 0.1 + 0.06 * Math.sin(performance.now() / 400);
  }
};
// A collection is one physical item. Its badge counts the cards inside,
// including duplicates. Old individual hotbar bindings still count their id.
function looseCardCount(stack, itemId) {
  return (stack?.inv || []).reduce((n, q) => n + (q && (!itemId || q.id === itemId) ? q.n : 0), 0);
}
const Hotbar = {
  slots: new Array(8).fill(null), known: new Set(), key: '',
  load() { try { const a = JSON.parse(localStorage.getItem('sunder.hotbar') || 'null'); if (Array.isArray(a)) for (let i = 0; i < 8; i++) this.slots[i] = a[i] && ITEMS[a[i]] ? a[i] : null; const k = JSON.parse(localStorage.getItem('sunder.hbknown') || '[]'); for (const id of k) this.known.add(id); } catch (e) { } },
  save() { try { localStorage.setItem('sunder.hotbar', JSON.stringify(this.slots)); localStorage.setItem('sunder.hbknown', JSON.stringify([...this.known])); } catch (e) { } },
  build() {
    $('hotbar').innerHTML = this.slots.map((_, i) => `<div class="hb" data-i="${i}"></div>`).join('');
    $('hotbar').addEventListener('contextmenu', e => { e.preventDefault(); const h = e.target.closest('.hb'); if (h) { this.slots[+h.dataset.i] = null; this.save(); this.render(true); } });
    $('hotbar').addEventListener('click', e => { const h = e.target.closest('.hb'); if (h) this.use(+h.dataset.i); });
  },
  count(id) {
    const y = Net.you; let n = 0; if (!y) return 0;
    for (const s of y.inv) {
      if (s?.id === 'card_stack' && id.startsWith('card_')) n += looseCardCount(s, id === 'card_stack' ? null : id);
      else if (s && s.id === id) n += s.n;
    }
    return n;
  },
  usable(id) { const d = ITEMS[id], sd = SH.ITEMS[id]; return !!(d && ((d.slot === 'main' || d.slot === 'off') || id === 'bandage' || (sd && (sd.kind === 'food' || sd.kind === 'key' || sd.tree)))); },
  autoAdd() {
    const y = Net.you; if (!y) return; const have = new Set(); for (const s of y.inv) if (s) have.add(s.id); for (const k of ['main', 'off']) if (y.equip[k]) have.add(y.equip[k]);
    let changed = false;
    for (const id of have) { if (this.known.has(id) || !this.usable(id)) continue; this.known.add(id); changed = true; if (this.slots.includes(id)) continue; const i = this.slots.indexOf(null); if (i >= 0) this.slots[i] = id; }
    if (changed) this.save();
  },
  render(force) {
    const y = Net.you; if (!y) return; this.autoAdd();
    const st = this.slots.map(id => id ? id + ':' + this.count(id) + ':' + (Object.values(y.equip).includes(id) ? 1 : 0) : '-').join('|'); if (st === this.key && !force) return; this.key = st;
    document.querySelectorAll('#hotbar .hb').forEach((el, i) => {
      const id = this.slots[i]; let h = `<span class="k">${typeof Lane !== 'undefined' && Lane.side ? '67890-= '[i].trim() : i + 1}</span>`; el.className = 'hb';
      if (id) { const n = this.count(id), eq = Object.values(y.equip).includes(id); h = `<img src="${icon(id)}" alt="">` + h + (n > 1 || (n === 1 && !ITEMS[id].slot) ? `<span class="n">${n}</span>` : ''); if (eq) el.classList.add('eq'); else if (!n) el.classList.add('none'); el.title = ITEMS[id].name; } else el.title = 'Drag an item here';
      el.innerHTML = h;
    });
  },
  flash(i) { const el = document.querySelectorAll('#hotbar .hb')[i]; if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } },
  use(i) {
    const id = this.slots[i], y = Net.you; if (!id || !y || y.dead) return; const d = ITEMS[id], sd = SH.ITEMS[id]; this.flash(i);
    if (id === 'bandage') { if (this.count(id)) send({ t: 'inv', op: 'bandage' }); else feed('You have no bandages.', 'info'); return; }
    const idx = y.inv.findIndex(s => s && s.id === id);
    if (sd && sd.kind === 'key') { if (idx >= 0) send({ t: 'inv', op: 'usekey', idx }); return; }
    if (sd && sd.tree) { if (idx >= 0) send({ t: 'inv', op: 'plant', idx }); else feed(`No ${d.name} left.`, 'info'); return; }
    if (sd && sd.kind === 'food') { if (idx >= 0) send({ t: 'inv', op: 'eat', idx }); else feed(`No ${d.name} left.`, 'info'); return; }
    if (d && d.slot) {
      if (y.equip[d.slot] === id) { if (d.slot === 'main' || d.slot === 'off') setArmedLocal(!Net.armed); return; }
      if (idx >= 0) { send({ t: 'inv', op: 'equip', idx }); if (d.slot === 'main' || d.slot === 'off') setArmedLocal(true); } else feed(`You don't have a ${d.name} any more.`, 'info');
    }
  }
};
function setArmedLocal(on) {
  if (Net.armed === on) return; Net.armed = on; Net.armT = performance.now(); queueAction('arm', on ? 1 : 0);
  const c = me(); if (c) { c.armed = on; if (!on && (c.combat.st === 'windup' || c.combat.st === 'block')) c.combat.st = 'idle'; }
  SFX.noise({ dur: on ? 0.3 : 0.22, f: on ? 2600 : 1400, f2: on ? 5200 : 700, q: 3, v: 0.1 });
}

/* telegraph arrows over hostile NPCs winding up */
const TELE = {};
DIRS.forEach(d => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.translate(64, 64); x.rotate({ right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[d]);
  x.beginPath(); x.moveTo(46, 0); x.lineTo(2, -36); x.lineTo(2, -15); x.lineTo(-44, -15); x.lineTo(-44, 15); x.lineTo(2, 15); x.lineTo(2, 36); x.closePath();
  x.fillStyle = '#ff3b2b'; x.strokeStyle = '#1a0805'; x.lineWidth = 8; x.stroke(); x.fill();
  TELE[d] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true });
});

/* doll + icon renderer */
const DOLL_W = 248, DOLL_H = 380;
const dollRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gfxRenderer(dollRenderer); dollRenderer.setPixelRatio(1); dollRenderer.setClearColor(0x000000, 0); dollRenderer.setSize(DOLL_W * 2, DOLL_H * 2, false);
$('dollWrap').appendChild(dollRenderer.domElement);
const dollScene = new THREE.Scene(); dollScene.environment = makeEnv(dollRenderer);
dollScene.add(new THREE.HemisphereLight(0xfff4e0, 0x403020, 0.9));
{ const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(2, 4, 3); dollScene.add(dl); const dl2 = new THREE.DirectionalLight(0xffd7a0, 0.5); dl2.position.set(-3, 2, -2); dollScene.add(dl2); }
{ const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshStandardMaterial({ color: 0x2a241c, roughness: 1 })); disc.rotation.x = -Math.PI / 2; dollScene.add(disc); }
const dollCam = new THREE.PerspectiveCamera(28, DOLL_W / DOLL_H, 0.1, 30);
const iconScene = new THREE.Scene(); iconScene.environment = dollScene.environment;
iconScene.add(new THREE.HemisphereLight(0xfff4e0, 0x403020, 0.85)); { const dl = new THREE.DirectionalLight(0xfff2dc, 1.25); dl.position.set(2, 3, 4); iconScene.add(dl); const rim = new THREE.DirectionalLight(0x9ab8ff, 0.9); rim.position.set(-3, 2.5, -4); iconScene.add(rim); const fill = new THREE.DirectionalLight(0xffd0a0, 0.35); fill.position.set(-3, -1, 2); iconScene.add(fill); }
const iconCam = new THREE.PerspectiveCamera(30, 1, 0.01, 30);
const ICONS = {};
/* the picture of a thing in your pack: its own model, posed to show its best side, lit with a key, a fill and a cool rim, framed tight,
   then set on a soft shadow (and a glow in its own colour when it has one: jewellery by tier, wands, potions) */
const ICON_PX = 128, iconCv = document.createElement('canvas'); iconCv.width = iconCv.height = ICON_PX;
function makeIcon(id) {
  const d = ITEMS[id] || {}; const model = buildItemModel(id), pose = new THREE.Group(); pose.add(model);
  const vis = o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; };
  const bounds = () => { pose.updateMatrixWorld(true); const b = new THREE.Box3(), t = new THREE.Box3(); pose.traverse(o => { if (!o.isMesh || !vis(o) || (o.material && o.material.visible === false) || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (isFinite(t.min.x) && t.getSize(_ic2).length() < 20) b.union(t); }); if (b.isEmpty()) b.setFromObject(pose); return b; };
  const jewel = id.startsWith('ring_') || id.startsWith('neck_'), hand = d.slot === 'main' || d.slot === 'off' || d.head || d.handle;
  let dir = new V3(0.35, 0.45, 1);
  if (id.startsWith('neck_')) { model.rotation.x = 1.25; dir.set(0.1, 0.1, 1); }
  else if (id.startsWith('ring_')) { model.rotation.set(0.25, -0.6, 0); dir.set(0, 0.25, 1); }
  else if (d.waterCap) { model.rotation.set(Math.PI / 2, 1.12, 0, 'YXZ'); dir.set(-.1, .38, 1); }
  else if (id === 'iron_cannon') { pose.rotation.z = .32; dir.set(.55, .34, 1); }
  else if (hand) {   // held things: look square at their two longest sides, and lay long ones corner to corner
    const s0 = bounds().getSize(new V3()), mn = Math.min(s0.x, s0.y, s0.z);
    if (mn === s0.x && s0.x < s0.z * 0.8) model.rotation.y = Math.PI / 2; else if (mn === s0.y && s0.y < s0.z * 0.8) model.rotation.x = Math.PI / 2;
    const s1 = bounds().getSize(new V3()), long = Math.max(s1.x, s1.y) / Math.max(0.001, Math.min(s1.x, s1.y));
    const flat = mn === s0.y && s0.y < s0.z * 0.8; if (flat) pose.rotation.z = Math.PI * 0.75; else if (long > 1.7) pose.rotation.z = s1.x > s1.y ? Math.PI / 4 : -Math.PI / 4;
    dir.set(d.slot === 'off' && long <= 1.7 ? -0.35 : 0.22, 0.2, 1);
  } else if (id === 'branch' || id === 'log' || id.startsWith('log_')) model.rotation.set(0.4, 0.5, 0.3);
  else if (id === 'beef' || id === 'beef_steak' || id === 'cattle_hide') dir.set(.55, 1.45, 1);
  else if (d.slot === 'hands') dir.set(-0.5, 0.3, 1);
  iconScene.add(pose); const b = bounds(), c = b.getCenter(new V3()); dir.normalize();
  iconCam.position.copy(c).addScaledVector(dir, 5); iconCam.lookAt(c); iconCam.updateMatrixWorld(true);
  const rt = _ic1.setFromMatrixColumn(iconCam.matrixWorld, 0), up = _ic3.setFromMatrixColumn(iconCam.matrixWorld, 1); let r = 0.01, dep = 0;
  for (let i = 0; i < 8; i++) { _ic2.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c); r = Math.max(r, Math.abs(_ic2.dot(rt)), Math.abs(_ic2.dot(up))); dep = Math.max(dep, _ic2.dot(dir)); }
  iconCam.position.copy(c).addScaledVector(dir, r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.14 + dep); iconCam.lookAt(c);
  dollRenderer.setSize(ICON_PX, ICON_PX, false); dollRenderer.render(iconScene, iconCam);
  const x = iconCv.getContext('2d'); x.clearRect(0, 0, ICON_PX, ICON_PX);
  const glow = jewel && d.ring ? SHARED.RING_TIERS[d.ring.tier].col : d.color || (id.startsWith('potion_') || id.startsWith('essence_') ? 0x8090c0 : 0);
  if (glow) { const gc = '#' + new THREE.Color().setHex(glow).getHexString(), gg = x.createRadialGradient(64, 64, 4, 64, 64, 62); gg.addColorStop(0, gc + (jewel ? '66' : '40')); gg.addColorStop(0.6, gc + '18'); gg.addColorStop(1, gc + '00'); x.fillStyle = gg; x.fillRect(0, 0, ICON_PX, ICON_PX); }
  { const sg = x.createRadialGradient(64, 108, 2, 64, 108, 46); sg.addColorStop(0, 'rgba(0,0,0,0.42)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(0, 108); x.scale(1, 0.32); x.translate(0, -108); x.fillStyle = sg; x.fillRect(0, 40, ICON_PX, 140); x.restore(); }   // a soft shadow to sit on
  x.save(); x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = 7; x.shadowOffsetY = 3; x.drawImage(dollRenderer.domElement, 0, 0, ICON_PX, ICON_PX); x.restore();
  const url = iconCv.toDataURL(); iconScene.remove(pose); dollRenderer.setSize(DOLL_W * 2, DOLL_H * 2, false);
  // The wearable and forge factories own their geometry. Their materials
  // and textures are shared with the models in the world.
  if (hand || d.armorPart || ['head','chest','legs','feet','hands','back','quiver'].includes(d.slot)) {
    model.traverse(o => o.geometry?.dispose());
  }
  ICONS[id] = url; return url;
}
const _ic1 = new V3(), _ic2 = new V3(), _ic3 = new V3();
const icon = id => ICONS[id] || makeIcon(id);
let dollChar = null;
function refreshDoll() {
  const y = Net.you; if (!y || !Net.app) return;
  const yaw = dollChar ? dollChar.yaw : 0.4; if (dollChar) dollChar.dispose();
  dollChar = new Character({ scene: dollScene, preview: true, team: 'player', name: 'doll', pos: new V3(0, 0, 0), yaw, equip: Object.assign({}, y.equip), skin: Net.app.skin, hair: Net.app.hair, hairStyle: Net.app.hairStyle, beard: Net.app.beard });
  if (y.missing && y.missing.length) { dollChar.missing = new Set(y.missing); dollChar.rebuild(); }
  dollChar.combatT = 1e9; dollChar.isPlayer = true; dollChar.snap();
}
function renderDoll(dt) {
  if (!dollChar) return;
  dollChar.yaw += dt * 0.5; dollChar.faceYaw = dollChar.yaw; dollChar.aim.set(Math.sin(dollChar.yaw) * 5, 1.1, Math.cos(dollChar.yaw) * 5);
  for (const n of JOINTS) dollChar.prevJ[n].copy(dollChar.joints[n]);
  dollChar.pose(dt); dollChar.orient();
  dollCam.position.set(0, 1.0, 4.3); dollCam.lookAt(0, 0.86, 0); dollRenderer.render(dollScene, dollCam);
}

/* ================= UI ================= */
const INV_N = SH.INV_SIZE;
const UI = {
  drag: null, hoverKey: null, craftOpen: false, conOpen: false, chatOpen: false,
  cancelDrag() {
    if (!this.drag) return;
    this.drag = null;
    $('ghost').classList.add('hidden');
    $('dropHint').classList.add('hidden');
    document.querySelectorAll('#invPanel .over, #invPanel .can, #hotbar .over').forEach(o => o.classList.remove('over', 'can'));
  },
  init() {
    const grid = $('grid'); for (let i = 0; i < INV_N; i++) { const d = document.createElement('div'); d.className = 'cell'; d.dataset.idx = i; grid.appendChild(d); }
    const panel = $('invPanel');
    panel.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !Net.you) return; const cell = e.target.closest('.cell'), slot = e.target.closest('.slot'); let id = null, src = null;
      if (cell && Net.you.inv[+cell.dataset.idx]) { id = Net.you.inv[+cell.dataset.idx].id; src = { type: 'cell', idx: +cell.dataset.idx }; }
      else if (slot && Net.you.equip[slot.dataset.slot]) { id = Net.you.equip[slot.dataset.slot]; src = { type: 'slot', slot: slot.dataset.slot }; }
      if (!id) return; e.preventDefault(); this.drag = { id, src, sx: e.clientX, sy: e.clientY, moved: false };
    });
    addEventListener('pointermove', e => {
      const dr = this.drag; if (!dr) return;
      if (!dr.moved && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) > 4) { dr.moved = true; const g = $('ghost'); g.src = icon(dr.id); g.classList.remove('hidden'); const s = (ITEMS[dr.id] || {}).slot; document.querySelectorAll('.slot').forEach(el => el.classList.toggle('can', el.dataset.slot === s || (el.dataset.slot === 'off' && SH.offhandable(dr.id)) || (SH.DOUBLE_SLOTS[el.dataset.slot] === s && SH.slotOpen(me() && me().race, el.dataset.slot)))); }
      if (!dr.moved) return; const g = $('ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      const el = document.elementFromPoint(e.clientX, e.clientY); document.querySelectorAll('.over').forEach(o => o.classList.remove('over'));
      const tg = el && (el.closest('.slot') || el.closest('.cell') || el.closest('#dollWrap') || el.closest('.hb')); if (tg) tg.classList.add('over');
      $('dropHint').classList.toggle('hidden', dr.id === 'card_stack' || el !== $('inv'));
    });
    addEventListener('pointerup', e => {
      const dr = this.drag;
      if (!dr) return;
      const target = dr.moved && document.elementFromPoint(e.clientX, e.clientY);
      this.cancelDrag();
      if (target) this.handleDrop(dr, target);
    });
    addEventListener('pointercancel', () => this.cancelDrag());
    addEventListener('blur', () => this.cancelDrag());
    panel.addEventListener('dblclick', e => { const cell = e.target.closest('.cell'), slot = e.target.closest('.slot'); const cs = cell && Net.you.inv[+cell.dataset.idx]; if (cs && cs.id === 'bandage') send({ t: 'inv', op: 'bandage' }); else if (cs && SH.ITEMS[cs.id] && SH.ITEMS[cs.id].kind === 'key') send({ t: 'inv', op: 'usekey', idx: +cell.dataset.idx }); else if (cs && ITEMS[cs.id] && ITEMS[cs.id].food) send({ t: 'inv', op: 'eat', idx: +cell.dataset.idx }); else if (cs && SH.ITEMS[cs.id] && SH.ITEMS[cs.id].tree) send({ t: 'inv', op: 'plant', idx: +cell.dataset.idx }); else if (cs) send({ t: 'inv', op: 'equip', idx: +cell.dataset.idx }); else if (slot) send({ t: 'inv', op: 'unequip', slot: slot.dataset.slot }); });
    panel.addEventListener('mouseover', e => { if (!Net.you) return; const cell = e.target.closest('.cell'), slot = e.target.closest('.slot'); const s = cell ? Net.you.inv[+cell.dataset.idx] : null; const id = s ? s.id : slot ? Net.you.equip[slot.dataset.slot] : null; const inst = s || (slot && Net.you.eqx && Net.you.eqx[slot.dataset.slot]) || null, hk = id ? id + (cell ? '#' + cell.dataset.idx : '') + (inst && inst.en ? inst.en.k + inst.en.t : '') : null; if (hk !== this.hoverKey) { this.hoverKey = hk; this.tip(id, inst); } });
    $('invClose').onclick = () => this.toggleInv(false);
    $('inv').addEventListener('pointerdown', e => { if (e.target.id === 'inv' && !this.drag) this.toggleInv(false); });
    $('inv').addEventListener('contextmenu', e => e.preventDefault());
    $('craftClose').onclick = () => this.toggleCraft(false);
    $('lootClose').onclick = () => this.closeLoot();
    this.initPower();
    $('storeClose').onclick = () => this.closeStore();
    const kindOf = () => { const s = Structs.map.get(this.storeId); return !s ? '' : s.type === 'claim_tower' ? 'tower' : SH.PENS[s.type] ? 'pen' : 'store'; };
    const move = (op, item, how) => { const k = kindOf(); if (!k) return; if (k === 'store') send({ t: 'store', id: this.storeId, op, item, n: how }); else send({ t: k, id: this.storeId, op: op === 'take' ? 'get' : 'put', item, n: how === 1 ? 1 : how === 0 ? ((ITEMS[item] || {}).stack || SH.stackOf(item) || 1) : 9999 }); }, howOf = e => e.shiftKey ? -1 : (e.ctrlKey || e.metaKey || e.button === 2) ? 0 : 1;   // click one · Ctrl or right-click a stack · Shift all of it
    $('storeIn').addEventListener('click', e => { const x = e.target.closest('[data-takex]'); if (x && this.storeId) return send({ t: 'store', id: this.storeId, op: 'takex', i: +x.dataset.takex }); const r = e.target.closest('[data-take]'); if (r && this.storeId) move('take', r.dataset.take, howOf(e)); });
    $('storeIn').addEventListener('contextmenu', e => { const r = e.target.closest('[data-take]'); if (r && this.storeId) { e.preventDefault(); move('take', r.dataset.take, 0); } });
    $('storeMine').addEventListener('contextmenu', e => { const r = e.target.closest('[data-put]'); if (r && this.storeId) { e.preventDefault(); move('put', r.dataset.put, 0); } });
    $('storeMine').addEventListener('click', e => {
      if(!e.target.closest('[data-card-view]')||kindOf()!=='store')return;
      this.storeCards=!this.storeCards;
      this.renderStore();
    });
    $('storeMine').addEventListener('click', e => { const x = e.target.closest('[data-putx]'); if (x && this.storeId) return send({ t: 'store', id: this.storeId, op: 'putx', idx: +x.dataset.putx }); const r = e.target.closest('[data-put]'); if (r && this.storeId) move('put', r.dataset.put, howOf(e)); });
    $('storeInfo').addEventListener('click', e => { if (!this.storeId) return; const o = e.target.closest('[data-out]'), b = e.target.closest('[data-pen]');
      if (o) send({ t: 'pen', id: this.storeId, op: 'out', i: +o.dataset.out }); else if (b) send({ t: kindOf(), id: this.storeId, op: b.dataset.pen }); });
    $('storeTakeAll').onclick = () => { if (!this.storeId) return; const k = kindOf(); if (k === 'store') return send({ t: 'store', id: this.storeId, op: 'takeall' }); document.querySelectorAll('#storeIn [data-take]').forEach(r => send({ t: k, id: this.storeId, op: 'get', item: r.dataset.take, n: 9999 })); };
    $('storePutAll').onclick = () => { if (!this.storeId) return; const k = kindOf(); if (k === 'store') return send({ t: 'store', id: this.storeId, op: 'putall', cardsOnly:!!this.storeCards }); if (k === 'tower') return send({ t: 'tower', id: this.storeId, op: 'stash' }); const seen = new Set(); document.querySelectorAll('#storeMine [data-put]').forEach(r => { if (seen.has(r.dataset.put)) return; seen.add(r.dataset.put); send({ t: k, id: this.storeId, op: 'put', item: r.dataset.put, n: 9999 }); }); };
    $('storePerm').onchange = e => this.storeId && send({ t: 'store', id: this.storeId, op: 'perm', perm: e.target.value }); $('lootAll').onclick = () => this.lootAll();
    $('poolEnabled').onchange = e => this.storeId && send({ t: 'store', id: this.storeId, op: 'pool', enabled: e.target.checked });
    for (const button of $('storePool').querySelectorAll('[data-sort-pool]')) {
      button.onclick = () => this.storeId && send({ t: 'store', id: this.storeId, op: 'sortPool', group: button.dataset.sortPool });
    }
    $('lootList').addEventListener('click', e => { const r = e.target.closest('.lrow[data-id]'); if (!r) return; send(r.dataset.idx != null ? { t: 'take', id: +r.dataset.id, idx: +r.dataset.idx } : { t: 'take', id: +r.dataset.id }); });
    $('fireOut').onclick = () => { const s0 = this.fireId && Structs.map.get(this.fireId); if (s0) send({ t: 'fire', id: this.fireId, op: Structs.fuelNow(s0) > 0 ? 'out' : 'light' }); };
    $('recipes').addEventListener('click', e => { { const mp = e.target.closest('span[data-metal]'); if (mp) { this.craftMetal = mp.dataset.metal; this.renderCraft(); return; } } const b = e.target.closest('button[data-r]'); if (b) send({ t: 'craft', id: b.dataset.r, n: +(b.dataset.n || (e.shiftKey ? 5 : 1)) }); const p = e.target.closest('button[data-b]'); if (p) Build.start(p.dataset.b); if (e.target.closest('button[data-rm]')) Build.startRemove(); });
    $('recipes').addEventListener('change', e => {
      const key = e.target.dataset.fit;
      if (!key || !this.fitChoices[this.craftTab]) return;
      this.fitChoices[this.craftTab][key] = e.target.value;
      this.renderCraft();
      $('recipes').querySelector('[data-fit="' + key + '"]')?.focus({preventScroll:true});
    });
    $('craftTabs').addEventListener('click', e => { const t = e.target.closest('[data-ct]'); if (t) { this.craftTab = t.dataset.ct; this.renderCraft(); } });
    $('fireClose').onclick = () => this.closeFire();
    $('fuelBtn').onclick = e => { if (this.fireId) send({ t: 'fire', id: this.fireId, op: 'fuel', item: e.currentTarget.dataset.item }); };
    $('fslots').addEventListener('click', e => { const s = e.target.closest('.fslot[data-i]'); if (s && this.fireId) send({ t: 'fire', id: this.fireId, op: 'take', slot: +s.dataset.i }); });
    $('cookList').addEventListener('click', e => { const ft = e.target.closest('[data-ftab]'); if (ft) { this.fireTab = ft.dataset.ftab; return this.renderFire(); } const pb = e.target.closest('button[data-pot]'); if (pb && this.fireId) return send({ t: 'fire', id: this.fireId, op: pb.dataset.pot }); const sb = e.target.closest('button[data-stew]'); if (sb && this.fireId) return send({ t: 'fire', id: this.fireId, op: 'stew', r: sb.dataset.stew }); const b = e.target.closest('button[data-cook]'); if (b && this.fireId) send({ t: 'fire', id: this.fireId, op: 'cook', item: b.dataset.cook }); });
    $('respawnBtn').onclick = () => { if (!Lane.backAt) send({ t: 'respawn' }); }; $('deathSel').onclick = () => send({ t: 'tosel' }); $('mChars').onclick = () => { Menu.toggle(false); send({ t: 'tosel' }); };
    $('reconnectBtn').onclick = () => { $('disc').classList.add('hidden'); connect(Net.url, Net.acct); };
    $('conInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') { const v = e.target.value.trim(); if (v && /^copy$/i.test(v)) { this.conCopy(0); e.target.value = ''; return; } if (v && /^perf\s+test$/i.test(v)) { PerfTest.start(); e.target.value = ''; return; } if (v && /^perf$/i.test(v)) { this._perfMark = $('conLog').children.length; this.conLines([`Sunder ${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'} (server ${Net.serverV || '?'}) perf report, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, at ${me() ? Math.round(me().pos.x) + ',' + Math.round(me().pos.z) : '?'}`], true); this.conLines(Lag.report(), true); this._perfWait = true; } if (v) { this.conLines(['> ' + (Net.admin || /^\d+$/.test(v) ? (Net.admin ? v : '••••') : v)], true); send({ t: 'cmd', text: v }); } e.target.value = ''; }
      if (e.key === 'Escape' || e.key === '`' || e.key === '~') { e.preventDefault(); this.toggleConsole(false); }
      e.stopPropagation();
    });
    $('chatInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') { const v = e.target.value.trim(); if (v) send({ t: 'chat', text: v }); this.toggleChat(false); }
      else if (e.key === 'Escape') this.toggleChat(false);
      e.stopPropagation();
    });
    this.initConnect();
  },
  initConnect() {
    const q = new URLSearchParams(location.search); let saved = {}; try { saved = JSON.parse(localStorage.getItem('sunder.profile') || '{}'); } catch (e) { }
    const prof = this.prof = Object.assign({ name: '', server: 'ws://localhost:7777', skin: SKINS[1], hair: HAIRS[0], hairStyle: 0, beard: false, race: 'human' }, saved);
    if (q.get('name')) prof.name = q.get('name'); if (q.get('server')) prof.server = q.get('server');
    let acct = ''; try { acct = localStorage.getItem('sunder.acct') || ''; } catch (e) { } if (!/^[A-Za-z0-9]{16,64}$/.test(acct)) { acct = ''; const C = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; for (let i = 0; i < 32; i++) acct += C[Math.floor(Math.random() * C.length)]; try { localStorage.setItem('sunder.acct', acct); } catch (e) { } }
    Net.acct = acct; $('cServer').value = prof.server;
    if (!Object.hasOwn(SH.RACES,prof.race)) prof.race = 'human';
    if (!Object.hasOwn(SH.CLASSES,prof.cls)) prof.cls = 'fighter';
    const save = () => { try { localStorage.setItem('sunder.profile', JSON.stringify(prof)); } catch (e) { } };
    const go = () => {
      // A retry supersedes a slow handshake. Its eventual close must not
      // disconnect the new character screen.
      if (Net.ws && !Net.connected) {
        Net.ws.onopen = Net.ws.onmessage = Net.ws.onclose = null;
        if (Net.ws.readyState < 2) Net.ws.close();
        Net.ws = null; Net.linked = false;
      }
      prof.server = $('cServer').value.trim() || 'ws://localhost:7777';
      if (!/^wss?:\/\//.test(prof.server)) prof.server = 'ws://' + prof.server;
      save();
      try { SFX.init(); } catch (err) { console.warn('Audio unavailable', err); }
      connect(prof.server, acct);
    };
    if (q.get('launch') && q.get('server')) {
      setTimeout(() => {
        go();
        // Let the attempt finish, but make the server field available again.
        const pending = Net.ws;
        if (pending) setTimeout(() => {
          if (Net.ws === pending && document.documentElement.classList.contains('joining') && !$('connect').classList.contains('hidden'))
            this.status('Still connecting. You can wait or try another server.', true);
        }, 15000);
      }, 0);
    }
    $('cGo').onclick = go; $('cServer').addEventListener('keydown', e => { if (e.key === 'Enter') go(); e.stopPropagation(); });
    this.autoName = q.get('auto') ? prof.name : null;
  },
  status(t, bad) {
    if (bad) document.documentElement.classList.remove('joining');
    $('connErr').textContent = t; $('connErr').style.color = bad ? '#ff8a70' : 'var(--dim)';
  },
  connected() {
    document.documentElement.classList.remove('joining');
    $('connect').classList.add('hidden'); $('disc').classList.add('hidden');
    $('hotbar').classList.remove('hidden'); Hotbar.render(true); feed(`Connected to ${Net.serverName}`, 'good');
  },
  disconnected(msg) {
    this.closePower();
    WateringCan.cancel(); WateringCan.bursts.length = 0; WateringCan.next = 0;
    document.documentElement.classList.remove('joining');
    if (!$('connect').classList.contains('hidden')) { this.status(msg, true); return; }
    $('discMsg').textContent = msg; $('disc').classList.remove('hidden');
  },
  showDeath(by) { $('deathMsg').textContent = by ? `Killed by ${by}.` : 'You died.'; setTimeout(() => { if (Net.you && Net.you.dead) $('death').classList.remove('hidden'); }, 1300); },
  hideDeath() { $('death').classList.add('hidden'); },
  chatLine(from, text, flagged) {
    const el = $('chatLog'); const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = from + ': '; if (flagged) b.className = 'flag'; d.appendChild(b); d.appendChild(document.createTextNode(text));
    el.appendChild(d); while (el.children.length > 8) el.firstChild.remove(); setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 1000); }, 12000);
  },
  /* put the console's text on the clipboard (from line `from` on), so a report can be pasted instead of screenshotted */
  conCopy(from, quiet) { const txt = [...$('conLog').children].slice(from || 0).map(d => d.textContent).join('\n'); const done = ok => { if (!quiet || ok) this.conLines([ok ? `Copied ${txt.split('\n').length} lines to the clipboard. Paste them into the chat.` : 'Could not copy by itself: type copy and press Enter.'], true); };
    const old = () => { try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); $('conInput').focus(); return ok; } catch (e) { return false; } };
    if (old()) return done(true); let fin = false; const end = ok => { if (!fin) { fin = true; done(ok); } }; setTimeout(() => end(false), 800);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => end(true), () => end(false)); else end(false); },
  /* the Players tab of the debug console: everyone connected, every character on each account, kick and ban; and the bans in force */
  dbgPlayers(m) {
    const P = $('dbgPlayers'); if (!P) return; const row = 'padding:7px 8px;margin-bottom:6px;border:1px solid rgba(255,255,255,.1);border-radius:4px;background:rgba(0,0,0,.3)';
    let h = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>${m.L.filter(p => p.name).length} playing · ${m.L.length} connected</b><button class="mini" data-p="refresh">Refresh</button></div>`;
    h += m.L.map(p => `<div style="${row}"><div style="display:flex;justify-content:space-between;gap:8px"><span><b style="color:var(--gold2)">${p.name ? escH(p.name) : '<i>choosing a character</i>'}</b>${p.me ? ' <small>(you)</small>' : ''}${p.adm ? ' <small style="color:#7ad07a">admin</small>' : ''}</span><span>${p.me ? '' : `<button class="mini" data-p="kickp" data-k="${p.k}">Kick</button> <button class="mini danger" data-p="ban" data-k="${p.k}">Ban</button>`}</span></div>
      <div class="dim" style="margin-top:3px">${escH(p.at)}${p.hp ? ' · ' + p.hp + ' hp' : ''}${p.ip ? ' · ' + escH(p.ip) : ''} · key ${p.k}</div>
      <div style="margin-top:3px">Characters: ${p.chars.length ? p.chars.map(c => `${c.n === p.name ? '<b>' : ''}${escH(c.n)}${c.n === p.name ? '</b>' : ''} <small class="dim">(${escH(c.race)} ${c.lvl})</small>`).join(', ') : '<span class="dim">none yet</span>'}</div></div>`).join('');
    h += `<div style="margin:10px 0 6px"><b>Banned</b></div>` + (m.bans.length ? m.bans.map(b => `<div style="${row}"><div style="display:flex;justify-content:space-between;gap:8px"><span>${b.names.length ? b.names.map(escH).join(', ') : '<i>no characters</i>'}</span><button class="mini" data-p="unban" data-k="${b.k}">Unban</button></div><div class="dim" style="margin-top:3px">by ${escH(b.by || '?')}${b.at ? ' on ' + new Date(b.at).toLocaleDateString() : ''}${b.reason ? ' · ' + escH(b.reason) : ''}${b.ip ? ' · address ' + escH(b.ip) + ' too' : ''}</div></div>`).join('') : '<div class="dim">Nobody is banned.</div>');
    P.innerHTML = h;
  },
  conLines(lines, isInput) { if (this._perfWait && !isInput) { this._perfWait = false; setTimeout(() => this.conCopy(this._perfMark || 0), 0); } if (Net.admin || (lines[0] && /Access granted/.test(lines[0]))) { this.buildDebug(); $('dbg').classList.remove('hidden'); } const el = $('conLog'); for (const l of lines) { const d = document.createElement('div'); d.textContent = l; if (isInput) d.className = 'in'; el.appendChild(d); } el.scrollTop = el.scrollHeight; },
  focus() { G.uiFocus = this.conOpen || this.chatOpen || Menu.open || BuildMode.searching; if (G.uiFocus) { Input.keys = {}; Input.lDown = Input.rDown = false; } },
  // First-time model renders are expensive. Only request thumbnails near the
  // visible part of the list, especially at an anvil with every metal in stock.
  watchIcons(grid) {
    const visible = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        const img = entry.target;
        img.src = icon(img.dataset.icon);
        visible.unobserve(entry.target);
      }
    }, { root: grid, rootMargin: '60px' });
    for (const img of grid.querySelectorAll('img[data-icon]')) visible.observe(img);
    return visible;
  },
  buildDebug() {
    if (this.dbgBuilt) return; this.dbgBuilt = true;
    const B = [['Civilian', 'spawn civ', 'green'], ['Crowd ×6', 'spawn civ 6', 'green'], ['Guard', 'spawn guard', 'blue'], ['Bandit', 'spawn bandit', 'red'], ['Knight', 'spawn knight', 'red'], ['Archer', 'spawn archer', 'red'], ['Battle Mage', 'spawn mage', 'red'], ['Bandits ×5', 'spawn bandit 5', 'red'], ['Battle 6v6', 'battle', ''], ['Weapon kit', 'kit weapons', ''], ['Armor kit', 'kit armor', ''], ['Loot rain', 'lootrain', ''], ['Heal me', 'heal', 'green'], ['Clear bodies', 'clear', ''], ['Kill NPCs', 'kill npcs', 'red'], ['Daytime', 'time 12', ''], ['Night', 'time 22', ''], ['Raid: basic', 'raid basic', 'warn'], ['Raid: hard', 'raid hard', 'warn'], ['Raid: brutal', 'raid brutal', 'red'], ['Raid: nightmare', 'raid nightmare', 'red'], ['Raid: insane', 'raid insane', 'danger'], ['Raid: off', 'raid off', ''], ['Weather: clear', 'weather clear', ''], ['Rain', 'weather rain', ''], ['Storm', 'weather storm', 'warn'], ['Delete all boats', 'boats clear', 'red'], ['Reveal map', 'map reveal', 'green'], ['Hide map', 'map hide', 'warn'], ['Snow', 'weather snow', ''], ['Snow storm', 'weather blizzard', 'warn'], ['Spring', 'season spring', 'green'], ['Summer', 'season summer', 'green'], ['Autumn', 'season autumn', 'warn'], ['Winter', 'season winter', 'blue'], ['Regrow forest', 'regrow', ''], ['Finish my sites', 'build', ''], ['Unflag me', 'unflag', ''], ['Save world', 'save', '']];
    B.push(['Level up', 'levelup', 'green'], ['Level up ×5', 'levelup 5', 'green'], ['Supplies kit', 'kit supplies', 'green'], ['Clear loot bags', 'clearbags', 'warn'], ['Reset world', 'resetworld confirm', 'danger']);
    $('dbgSpawn').innerHTML = B.map(([l, c, k]) => `<button class="${k}" data-c="${c}">${l}</button>`).join('');
    const ids = Object.keys(SH.ITEMS).filter(id => ITEMS[id]);
    const grid = $('dbgItems');
    grid.innerHTML = ids.map(id => `<div data-id="${id}" title="${ITEMS[id].name || id}"><img alt="" data-icon="${id}"></div>`).join('');
    this.watchIcons(grid);
    $('dbgSpawn').onclick = e => { const b = e.target.closest('button[data-c]'); if (b && b.classList.contains('danger') && !b.dataset.sure) { const t0 = b.textContent; b.dataset.sure = 1; b.textContent = 'Click again: wipes everything'; setTimeout(() => { delete b.dataset.sure; b.textContent = t0; }, 3000); return; } if (b && b.dataset.c.startsWith('map ')) { Explore.setAll(b.dataset.c === 'map reveal'); this.conLines(['> ' + b.dataset.c, b.dataset.c === 'map reveal' ? 'The whole map is revealed.' : 'The map is dark again, but for the town and where you stand.']); return; } if (b) { delete b.dataset.sure; send({ t: 'cmd', text: b.dataset.c }); this.conLines(['> ' + b.dataset.c], true); } };
    $('dbgItems').onclick = e => { const d = e.target.closest('div[data-id]'); if (d) send({ t: 'cmd', text: `give ${d.dataset.id}${e.shiftKey ? ' 5' : ''}` }); };
    document.querySelectorAll('#dbg .tabs span').forEach(t => t.onclick = () => { document.querySelectorAll('#dbg .tabs span').forEach(x => x.classList.toggle('on', x === t)); $('dbgSpawn').classList.toggle('hidden', t.dataset.tab !== 'spawn'); $('dbgItems').classList.toggle('hidden', t.dataset.tab !== 'items'); $('dbgPlayers').classList.toggle('hidden', t.dataset.tab !== 'players'); if (t.dataset.tab === 'players') send({ t: 'cmd', text: 'players' }); });
    $('dbgPlayers').onclick = e => { const b = e.target.closest('button[data-p]'); if (!b) return; const a = b.dataset.p, k = b.dataset.k; if (a === 'refresh') return send({ t: 'cmd', text: 'players' }); if ((a === 'ban' || a === 'kickp') && !b.dataset.sure) { const t0 = b.textContent; b.dataset.sure = 1; b.textContent = a === 'ban' ? 'Click again to ban' : 'Click again to kick'; setTimeout(() => { delete b.dataset.sure; b.textContent = t0; }, 3000); return; } send({ t: 'cmd', text: a + ' ' + k }); };
  },
  toggleConsole(on) { this.conOpen = on === undefined ? !this.conOpen : on; $('console').classList.toggle('hidden', !this.conOpen); if (this.conOpen) { if (!$('conLog').children.length) this.conLines(['Sunder debug console. Enter the access code to unlock commands.']); setTimeout(() => $('conInput').focus(), 0); } else $('conInput').blur(); this.focus(); },
  toggleChat(on) { this.chatOpen = on === undefined ? !this.chatOpen : on; $('chatInput').classList.toggle('hidden', !this.chatOpen); if (this.chatOpen) setTimeout(() => $('chatInput').focus(), 0); else { $('chatInput').value = ''; $('chatInput').blur(); } this.focus(); },
  toggleCraft(on) { this.toggleInv(on === undefined ? !G.invOpen : on); },
  /* F uses the same target as the prompt. Loot stays on E. */
  interactKey() {
    if (this.powerId) return this.closePower();
    if (this.storeId) return this.closeStore();
    const c = me(); if (!c) return;
    const target = useTarget(c, Net.you);
    switch (target?.kind) {
      case 'locked': return;
      case 'bench':
        $('recipes').scrollTop = 0;
        this.craftTab = target.tab;
        return this.toggleCraft(true);
      case 'benchJob':
        queueAction('bench', target.id);
        return queueAction('use', 1);
      case 'store': return this.openStore(target.id);
      case 'fire': return this.openFire(target.id);
      case 'power': return this.openPower(target.id);
      case 'fort': return Forts.panel(target.id);
      case 'lane': return send({ t: 'lane', op: 'recall', via: 1 });
      case 'nest':
      case 'artillery': return send(target.action);
      case 'salvage': return Salvage.use();
      default: queueAction('use', 1);
    }
  },
  lastE: 0,
  gatherKey() {
    if (Net.deck?.lvl >= 2) return;
    const rack = Net.deck && !this.lootOpen && useTarget(me(), Net.you);
    if (rack?.take) { this.lastE = 0; return send(rack.take); }
    const deposit = quickDeposit(me(), Net.you);
    if (deposit) {
      this.lastE = 0;
      // Plank pallets accept the whole family. The server preserves each wood species.
      if (deposit.item === 'plank') return send({ t: 'store', id: deposit.id, op: 'putall' });
      return send({ t: 'store', id: deposit.id, op: 'put', item: deposit.item, n: -1 });
    }
    const now = performance.now(), dbl = now - this.lastE < 330; this.lastE = now;
    if (dbl && (this.lootOpen || this.promptLoot || this.promptPile)) { this.lootAll(); this.closeLoot(); return; }
    if (this.lootOpen) return this.closeLoot();
    { const c = me(), fp = c && Fish.prompt(c); if (fp && fp[0] < 5) return queueAction('gather', 1); }
    if (Net.mountId && this.boatGrab) { const g0 = this.boatGrab; send({ t: 'take', id: g0.id, idx: g0.type === 'bag' ? null : undefined }); return; }
    if (this.promptLoot) { const L = this.lootItems(), ammo = L.filter(i => SH.AMMO[i.type]); if (ammo.length && !L.some(i => i.type === 'bag')) { for (const i of ammo) send({ t: 'take', id: i.id }); return; } return this.openLoot(); }
    queueAction('gather', 1);
  },
  /* storage window: what's inside on top, what you can put in below */
  storeId: null,
  openStore(id) { this.storeCards=false; this.storeId = id; $('storePanel').classList.remove('hidden'); $('townPanel').classList.add('hidden'); Towers.panelFor = null; this.renderStore(); },
  closeStore() { this.storeCards = false; this.storeId = null; $('storePanel').classList.add('hidden'); },
  /* the watchtower's stash works like a chest that only takes upkeep materials, gold and silver */
  renderTowerStore(s) {
    const tw = s.tw || {}, up = tw.up || {}, sh = tw.stash || {}, hrs = SH.upkeepHours(sh, up), side = Towers.side(s.owner), nm = k => (ITEMS[k] || { name: k }).name, hp = s.hp != null ? s.hp : SH.TOWER_HP;
    const due = tw.due || 0, ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
    $('storeTitle').textContent = `WATCHTOWER STASH`; $('storePerm').classList.add('hidden'); $('storeInL').textContent = `Stash · covers ${isFinite(hrs) ? hrs : 0} h`; $('storePutAll').textContent = 'Put in what it needs'; $('storeTakeAll').classList.toggle('hidden', !side);
    const info = $('storeInfo'); info.classList.remove('hidden');
    info.hset = `<div>${s.owner === Net.name ? 'Your tower' : escH(s.owner) + "'s tower"} · strength <b>${Math.round(hp)}</b>/${SH.TOWER_HP}</div>
      <div>Upkeep each hour: ${Object.entries(up).filter(([, n]) => n > 0).map(([k, n]) => `<b>${n}</b> ${nm(k).toLowerCase()}`).join(', ') || 'nothing'}</div>
      <div>Next payment in <b>${due >= 3600 ? Math.floor(due / 3600) + ' h ' + Math.floor(due % 3600 / 60) + ' min' : Math.floor(due / 60) + ':' + String(Math.floor(due % 60)).padStart(2, '0')}</b> · the stash holds up to ${SH.UPKEEP_STASH} hours</div>
      <div class="dim">Gold buys missing materials; 10 silver count as 1 gold. Unpaid, the tower weakens each hour and falls into ruin at zero.</div>
      <details${this.ledgerOpen ? ' open' : ''} id="twLedger"><summary>Ledger (${(tw.ledger || []).length})</summary>${(tw.ledger || []).slice().reverse().map(([t, x]) => `<div class="dim">${ago(t)} · ${escH(x)}</div>`).join('') || '<div class="dim">Nothing yet.</div>'}</details>`;
    $('twLedger').ontoggle = e => { this.ledgerOpen = e.target.open; };
    const rows = SH.STASH_ITEMS.filter(k => sh[k] > 0);
    $('storeIn').hset = rows.length ? rows.map(k => `<div class="lrow" ${side ? `data-take="${k}"` : ''}><img src="${icon(k)}" alt=""><span>${nm(k)}</span><span class="n">×${sh[k]} <span class="dim">/ ${SH.stashCap(k, up)}</span></span></div>`).join('') : '<div class="lhint" style="border:0">Empty</div>';
    const g = this.invGrid(id => SH.STASH_ITEMS.includes(id)); $('storeMine').hset = g.h; $('storeFree').textContent = '· takes gold, silver, logs, stone, plant fiber';
  },
  /* a pen: the animals (click one to let it out), eggs, and a feed box that works like a chest */
  renderPenStore(s) {
    const P = SH.PENS[s.type], BR = SH.BREED[P.sp], pn = s.pen || { an: [], food: {}, eggs: 0, nest: [], log: [] }, nm = k => (ITEMS[k] || { name: k }).name, side = Towers.side(s.owner), B = SH.BUILDS[s.type];
    const day = Net.dayLen || 1200, el = performance.now() / 1000 - (pn.rx || performance.now() / 1000), mins = t => { const m = Math.max(0, Math.round((t - el) / 60)); return m < 1 ? 'under a minute' : m + ' min'; };
    const an = pn.an || [], adult = an.filter(q => q[1] >= 1), males = adult.filter(q => q[0] === 'm').length, fem = adult.filter(q => q[0] === 'f').length, food = Object.values(pn.food || {}).reduce((a, n) => a + n, 0);
    const per = an.reduce((a, q) => a + (q[1] >= 1 ? 1 : 0.5), 0) * BR.eat, lasts = per ? food / per * day / 3600 : 0, title = (sx, ag) => SH.animalTitle(P.sp, sx, ag);
    $('storeTitle').textContent = `${B.name.toUpperCase()} · ${an.length + (pn.nest || []).length}/${P.cap}`; $('storePerm').classList.add('hidden'); $('storeInL').textContent = `Feed box · ${food}`; $('storePutAll').textContent = 'Put all feed'; $('storeTakeAll').classList.toggle('hidden', !side);
    const herd = P.sp === 'cattle' ? 'cattle' : P.sp === 'deer' ? 'deer' : P.sp === 'wolf' ? 'wolves' : SH.SPECIES[P.sp].name.toLowerCase() + 's';
    const ico = PEN_ICON[P.sp] || '🐾', near = [...Net.chars.values()].filter(e => e.look && e.look.sp === P.sp && e.look.owner === Net.name && e.c?.alive && !e.c.rider && Math.hypot(e.c.pos.x - s.x, e.c.pos.z - s.z) < 14).length;
    let breed;
    if (BR.lay) breed = fem ? (males ? `${fem} ${fem === 1 ? 'hen lays' : 'hens lay'} eggs; with a rooster they are fertile and hatch into chicks here (about ${Math.round(BR.hatch * day / 60)} min)` : `${fem} ${fem === 1 ? 'hen lays' : 'hens lay'} eggs to collect. Add a rooster and the eggs hatch into chicks instead`) : 'No hens: nothing lays. Put a hen in.';
    else if (P.sp === 'cattle') {
      const expecting = an.filter(q => q[2] > 0).length;
      if (expecting > P.cap - an.length) breed = '<b style="color:#ffb06c">Make room for the ' + (expecting === 1 ? 'calf' : 'calves') + '</b>';
      else if (expecting) breed = 'Keep expecting cows fed. Pregnancy pauses outside the pen';
      else if (!males || !fem) breed = 'Keep a grown bull and cow here to raise a calf';
      else if (an.length >= P.cap) breed = 'The pen is full. Make room for a calf';
      else breed = 'Keep the bull and cow fed. Each cow can raise one calf at a time';
    }
    else breed = males && fem ? `A ${BR.m.toLowerCase()} and ${fem === 1 ? 'a ' + BR.f.toLowerCase() : fem + ' ' + BR.f.toLowerCase() + 's'}: they will raise young (${BR.litter[0] === BR.litter[1] ? BR.litter[0] : BR.litter[0] + '–' + BR.litter[1]} at a time)` : `To breed, put in a grown ${BR.m.toLowerCase()} and a grown ${BR.f.toLowerCase()}.`;
    const info = $('storeInfo'); info.classList.remove('hidden');
    info.hset = `<div>${s.owner === Net.name ? 'Yours' : escH(s.owner) + "'s"} · ${pn.hungry ? '<b style="color:#ff8a70">Hungry: the feed box is empty</b>' : food ? `<b style="color:#9fd08a">Fed</b> · the feed lasts about ${lasts < 1 ? Math.max(1, Math.round(lasts * 60)) + ' min' : Math.round(lasts * 10) / 10 + ' h'}` : an.length ? 'Fed for now · add feed' : 'Empty'}</div>
      <div class="dim">${breed}. Eats ${BR.food.map(k => nm(k).toLowerCase()).join(', ')}.</div>
      <div class="pens">${an.map(([sex, age, due, name], i) => {
        const kind = title(sex, age), label = name ? escH(name) + (P.sp === 'cattle' && name !== kind ? ' · ' + kind : '') : kind;
        const status = age < 1 ? 'growing ' + Math.round(age * 100) + '%' : due > 0 ? 'expecting · ' + (pn.hungry ? 'paused' : P.sp === 'cattle' && due <= 1 && an.length >= P.cap ? 'needs space' : mins(due)) : 'grown';
        const tip = due > 0 && P.sp === 'cattle' ? 'Let her out. Pregnancy pauses until she returns to a pen.' : 'Click to let it out. It will follow you.';
        return `<div class="pa" ${side ? `data-out="${i}" title="${tip}"` : ''}><span class="ic">${P.sp === 'chicken' && age < 0.5 ? '🐣' : ico}</span><b>${label}</b> <span class="sx ${sex}">${sex === 'm' ? '♂' : '♀'}</span><i>${status}</i></div>`;
      }).join('')}${(pn.nest || []).map(t => `<div class="pa egg"><span class="ic">🥚</span><b>Fertile egg</b><i>hatches in ${mins(t)}</i></div>`).join('')}${an.length || (pn.nest || []).length ? '' : `<div class="dim" style="grid-column:1/-1">No animals yet.</div>`}</div>
      ${side ? `<div class="pbtn"><button class="mini" data-pen="in" ${near && an.length + (pn.nest || []).length < P.cap ? '' : 'disabled'}>Bring in nearby ${herd} (${near})</button>${BR.lay ? `<button class="mini" data-pen="eggs" ${pn.eggs ? '' : 'disabled'}>Take ${pn.eggs || 0} egg${pn.eggs === 1 ? '' : 's'}</button>` : ''}</div>` : ''}
      ${(pn.log || []).length ? `<details${this.penLogOpen ? ' open' : ''} id="penLog"><summary>Recent</summary>${pn.log.slice().reverse().map(([t, x]) => `<div class="dim">${escH(x)}</div>`).join('')}</details>` : ''}`;
    if ($('penLog')) $('penLog').ontoggle = e => { this.penLogOpen = e.target.open; };
    const rows = Object.entries(pn.food || {}).filter(([, n]) => n > 0);
    $('storeIn').hset = rows.length ? rows.map(([k, n]) => `<div class="lrow" ${side ? `data-take="${k}"` : ''}><img src="${icon(k)}" alt=""><span>${nm(k)}</span><span class="n">×${n}</span></div>`).join('') : '<div class="lhint" style="border:0">Empty: put feed in from your bag below</div>';
    const g = this.invGrid(side ? id => BR.food.includes(id) : null); $('storeMine').hset = g.h; $('storeFree').textContent = '· feed: ' + BR.food.map(k => nm(k).toLowerCase()).join(', ');
  },
  closeStoreX() { $('storeInfo').innerHTML = ''; $('storeInfo').classList.add('hidden'); $('storeTakeAll').classList.remove('hidden'); $('storeInL').textContent = 'Inside'; $('storePutAll').textContent = 'Put all'; },
  renderStorePool(s) {
    const panel = $('storePool'), show = s.owner === Net.name && SH.poolGroup(s);
    panel.classList.toggle('hidden', !show);
    if (!show) return;
    $('poolEnabled').checked = !s.noPool;
    const tile = SH.poolTile(s), counts = { chests: 0, stockpiles: 0 };
    $('poolTile').textContent = 'Tile ' + SH.hexRef(...tile.split(',').map(Number));
    for (const box of Structs.map.values()) {
      if (box.owner !== Net.name || box.noPool) continue;
      const group = SH.poolGroup(box);
      if (group && SH.poolTile(box) === tile) counts[group]++;
    }
    for (const button of panel.querySelectorAll('[data-sort-pool]')) {
      const n = counts[button.dataset.sortPool];
      button.disabled = !n;
      button.firstElementChild.textContent = '(' + n + ')';
    }
  },
  renderStore() {
    const s = Structs.map.get(this.storeId), c = me(), y = Net.you; if (!s || !c || !y || Math.hypot(s.x - c.pos.x, s.z - c.pos.z) > s.r + 2.6) return this.closeStore();
    this.renderStorePool(s);
    $('storeFree').title = '';
    if (s.type === 'claim_tower') return this.renderTowerStore(s); if (SH.PENS[s.type]) return this.renderPenStore(s); this.closeStoreX();
    const B = SH.BUILDS[s.type], inv = s.inv || {}, n = Object.values(inv).reduce((a, q) => a + q, 0), nm = id => (ITEMS[id] || { name: id }).name;
    $('storeTitle').textContent = B.name.toUpperCase() + `  ${SH.storeUsed(B, s.inv || {})}/${SH.storeCap(B)}${B.store.stacks ? ' stacks' : ''}`;
    const xi = s.xi || [], xrow = (q, i) => `<div class="lrow" data-takex="${i}"><img src="${icon(q.id)}" alt=""><span${q.en ? ` style="color:${SH.ENCH_COL[q.en.t]}"` : ''}>${escH(q.en ? SH.enchName(q.id, q.en) : nm(q.id))}${q.en ? ` <small style="opacity:.75">${escH(q.en.desc)}</small>` : ''}${q.inv && q.inv.length ? ` <small style="opacity:.75">holds ${q.inv.length}</small>` : ''}</span><span class="n">×1</span></div>`;
    $('storeIn').hset = Object.keys(inv).length || xi.length ? Object.entries(inv).map(([id, q]) => `<div class="lrow" data-take="${id}"><img src="${icon(id)}" alt=""><span>${nm(id)}</span><span class="n">×${q}</span></div>`).join('') + xi.map(xrow).join('') : '<div class="lhint" style="border:0">Empty</div>';
    const allow = id => !B.store.only || B.store.only.includes(id); const g = this.invGrid(allow);
    $('storeFree').textContent = '· ' + g.free;
    if (B.store.only) {
      $('storeFree').title = B.store.only.map(nm).join(', ');
      $('storeFree').textContent = '· ' + ({ rock_box: 'rock, clay & ore', log_pallet: 'logs only', plank_pallet: 'planks only', stick_barrel: 'branches only' }[s.type] || $('storeFree').title.toLowerCase());
    }
    const stack=y.inv.find(q=>q?.id==='card_stack');
    if(this.storeCards && stack && !B.store.only){
      const list=stack.inv.map(q=>`<div class="lrow" data-put="${q.id}" title="${escH(nm(q.id))}"><img src="${icon(q.id)}" alt=""><span>${escH(nm(q.id))}</span><span class="n">×${q.n}</span></div>`).join('');
      $('storeMine').hset=`<div style="grid-column:1/-1"><button class="mini" data-card-view>‹ Back to bag</button><div class="slist">${list}</div></div>`;
      $('storePutAll').textContent='Put all cards';
    }else {this.storeCards=false;$('storeMine').hset=g.h;}
    const pm = $('storePerm'); pm.classList.toggle('hidden', s.owner !== Net.name); pm.value = s.perm || (B.store.perm ? 'me' : 'all');
  },
  /* your 24 slots as a small grid under a container; put(id) says whether a slot can go in */
  invGrid(put) {
    const y = Net.you; if (!y) return { h: '', free: '' }; const nm = id => (ITEMS[id] || { name: id }).name; let h = '', used = 0;
    for (let i = 0; i < y.inv.length; i++) { const q = y.inv[i]; if (!q) { h += '<div class="pc"></div>'; continue; } used++; const ok = put && put(q.id), whole = !!(q.en || q.water > 0 || (q.inv && q.inv.length));
      if(q.id==='card_stack'){
        const n=looseCardCount(q);
        h+=`<div class="pc ${put?(ok?'put':'no'):''}" ${ok?'data-card-view':''} title="${n} loose cards${ok?' · Click to choose a card':''}"><img src="${icon(q.id)}" alt="Loose Cards"><i>${n}</i></div>`;
        continue;
      }
      h += `<div class="pc ${put ? (ok ? 'put' : 'no') : ''}" ${whole && q.en ? `style="box-shadow:inset 0 0 0 2px ${SH.ENCH_COL[q.en.t]}"` : ''} ${ok ? (whole ? `data-putx="${i}"` : `data-put="${q.id}"`) : ''} title="${escH(nm(q.id))}${q.n > 1 ? ' ×' + q.n : ''}"><img src="${icon(q.id)}" alt="">${q.n > 1 ? `<i>${q.n}</i>` : ''}</div>`; }
    if (y.carry && y.carry.type === 'log') { const ok = put && put('log'); h += `<div class="pc ${put ? (ok ? 'put' : 'no') : ''}" ${ok ? 'data-put="log"' : ''} title="Log (carried)"><img src="${icon('log')}" alt="">${y.carry.n > 1 ? `<i>${y.carry.n}</i>` : ''}</div>`; }
    return { h, free: `${y.inv.length - used} free` };
  },
  lootOpen: false, promptLoot: false, lootAt: null,
  lootItems() { const c = me(); if (!c) return []; const L = []; for (const it of Items.map.values()) { const d = Math.hypot(it.obj.position.x - c.pos.x, it.obj.position.z - c.pos.z); if (d < 2.2 && it.obj.position.y - Math.max(SH.WL - 0.1, GH(it.obj.position.x, it.obj.position.z)) < 1.3) L.push({ it, d }); } L.sort((a, b) => (a.it.type === 'bag') - (b.it.type === 'bag') || a.d - b.d); return L.map(o => o.it); },
  openLoot() { const c = me(); if (!c) return; this.lootOpen = true; this.lootAt = [c.pos.x, c.pos.z]; $('lootPanel').classList.remove('hidden'); this.renderLoot(); },
  closeLoot() { this.lootOpen = false; $('lootPanel').classList.add('hidden'); },
  renderLoot() {
    if (!this.lootOpen) return; const c = me(); const L = this.lootItems(); if (!c || !L.length || Math.hypot(c.pos.x - this.lootAt[0], c.pos.z - this.lootAt[1]) > 2.5) return this.closeLoot();
    const nm = id => (ITEMS[id] || { name: id }).name; let h = ''; const loose = L.filter(i => i.type !== 'bag');
    if (loose.length) { h += `<div class="lhead"><span>On the ground</span></div>`; const groups = new Map(); for (const it of loose) { const g = groups.get(it.type) || []; g.push(it); groups.set(it.type, g); }
      for (const [type, g] of groups) h += `<div class="lrow" data-id="${g[0].id}"><img src="${icon(type)}" alt=""><span>${nm(type)}${SH.ITEMS[type] && SH.ITEMS[type].heavy ? ' <span style="color:var(--dim)">(butcher with a knife)</span>' : ''}</span><span class="n">${g.length > 1 ? '×' + g.length : ''}</span></div>`; }
    for (const b of L.filter(i => i.type === 'bag')) { h += `<div class="lhead"><span>${b.chest ? escH(b.label || 'Chest') + ' chest' : b.label ? escH(b.label) : b.purse ? 'Purse' : b.owner ? escH(b.owner) + "'s bag" : 'Bag'}${b.crime && b.owner !== Net.name ? ' <span style="color:#ff8a70">· crime</span>' : ''}</span></div>`; (b.inv || []).forEach((s, i) => { const count=s.id==='card_stack'?looseCardCount(s):s.n;h += `<div class="lrow sub" data-id="${b.id}" data-idx="${i}"><img src="${icon(s.id)}" alt=""><span>${nm(s.id)}</span><span class="n">${count > 1 ? '×' + count : ''}</span></div>`; }); }
    $('lootList').innerHTML = h; const g = this.invGrid(null); $('lootInv').innerHTML = g.h; $('lootFree').textContent = '· ' + g.free;
  },
  lootAll() { for (const it of this.lootItems()) if (it.type === 'bag') send({ t: 'take', id: it.id, idx: null }); else if (!(SH.ITEMS[it.type] && SH.ITEMS[it.type].heavy) && it.type !== 'log') send({ t: 'take', id: it.id }); },
  toggleInv(on) {
    if (on === undefined) on = !G.invOpen; if (on && (!Net.you || Net.you.dead)) return;
    if (on && this.powerId) this.closePower();
    if (on && !G.invOpen) SFX.play('book_open', null, { v: 0.45, jit: 0.04 }); G.invOpen = on; $('inv').classList.toggle('hidden', !on);
    document.body.classList.toggle('inventory-open', on);
    if (!on) this.cancelDrag();
    const cr = $('craft'); if (cr.parentElement !== $('invBody')) $('invBody').appendChild(cr); this.craftOpen = on; cr.classList.toggle('hidden', !on);
    if (on) { Input.lDown = Input.rDown = false; this.refresh(); this.closeLoot(); } else this.tip(null);
  },
  powerId: null,
  initPower() {
    $('powerClose').onclick = () => this.closePower();
    // Number keys edit the order without triggering the hotbar.
    $('powerPanel').addEventListener('keydown', e => {
      if (e.code === 'Escape') return;
      if (e.target.tagName === 'INPUT' && e.code === Keys.code('use') && !/^Digit|^Numpad/.test(e.code)) {
        e.preventDefault();
        this.closePower();
      }
      if (e.target.tagName === 'INPUT' || ['Tab', 'Space', 'Enter'].includes(e.code)) e.stopPropagation();
    });
    $('powerOrder').oninput = () => {
      this.powerEditing = true;
      $('powerSave').textContent = 'Apply order';
    };
    $('powerOrder').onsubmit = e => {
      e.preventDefault();
      if (!this.powerId || Structs.map.get(this.powerId)?.owner !== Net.name) return;
      this.powerEditing = false;
      this.powerWait = performance.now() + 2000;
      $('powerSave').textContent = 'Applying…';
      send({ t: 'power', id: this.powerId, op: 'set', enabled: $('powerEnabled').checked,
        reserve: $('powerReserve').valueAsNumber, target: $('powerTarget').valueAsNumber });
    };
    for (const btn of $('powerPanel').querySelectorAll('[data-power-op]')) btn.onclick = () => {
      if (!this.powerId || Structs.map.get(this.powerId)?.owner !== Net.name) return;
      const op = btn.dataset.powerOp;
      if (op === 'ox') send({ t: 'power', id: this.powerId, op: 'hitch', sp: 'cattle' });
      else send({ t: 'power', id: this.powerId, op });
    };
  },
  openPower(id) {
    const s = Structs.map.get(id);
    if (!s?.built || !SH.POWER[s.type] || s.ship != null) return;
    this.closeLoot(); this.closeStore(); this.closeFire();
    if (BuildMode.on) BuildMode.toggle(false);
    this.powerId = id;
    this.powerEditing = false;
    this.powerWait = 0;
    this.powerT = 0;
    $('powerSave').textContent = 'Apply order';
    $('powerPanel').classList.remove('hidden');
    $('powerPanel').scrollTop = 0;
    this.renderPower();
  },
  closePower() {
    this.powerId = null;
    $('powerPanel').classList.add('hidden');
  },
  tickPower(dt) {
    if (this.powerId && (this.powerT -= dt) <= 0) {
      this.powerT = .25;
      this.renderPower();
    }
  },
  renderPower() {
    const s = Structs.map.get(this.powerId), c = me();
    if (!s?.built || !c?.alive || c.state !== 'active' || c.sleeping || Net.mountId || Net.deck ||
        Net.swim || Math.abs((Net.localY || 0) - (s.y || 0)) >= 2.2 ||
        SH.machineDistance(s, c.pos) > 1.9) return this.closePower();
    const B = SH.BUILDS[s.type], p = s.power || {}, mine = s.owner === Net.name;
    const saw = s.type === 'lumber_mill', draft = s.type === 'horse_mill', crank = s.type === 'hand_crank';
    const show = (el, on) => el.classList.toggle('hidden', !on);
    const op = k => $('powerPanel').querySelector('[data-power-op="' + k + '"]');
    const text = (id, value) => { if ($(id).textContent !== String(value)) $(id).textContent = value; };
    text('powerTitle', B.name);
    text('powerStatus', p.status || 'Checking connections…');
    $('powerStatus').classList.toggle('active', p.rate > 0);
    if (saw && !this.cutTime) this.cutTime = SH.workOf(SH.RECIPES.find(r => r.id === 'plank'));
    text('powerRate', !p.rate ? '' : saw ? (this.cutTime / p.rate).toFixed(1) + ' s per log' : Math.round(p.rate * 100) + '% speed');
    show($('powerSaw'), saw && mine);
    show($('powerHorse'), draft && mine);
    show($('powerCrank'), crank && mine);
    if (saw && mine) {
      const progress = Math.round((p.prog || 0) * 100);
      text('powerRecipe', '1 ' + (SH.WOODS[p.wood] ? SH.WOODS[p.wood].name.toLowerCase() + ' ' : '') + 'log → 4 planks');
      text('powerPercent', progress + '%');
      const bar = $('powerProgress');
      bar.style.transition = parseFloat(bar.style.width) < progress ? 'width .2s linear' : '';
      bar.style.width = progress + '%';
      text('powerLogs', p.logs || 0);
      text('powerPlanks', p.planks || 0);
      show($('powerInherited'), p.inherited);
      // A progress snapshot must never overwrite an order in the middle of an edit.
      if (!this.powerEditing) {
        if (this.powerWait && !!p.enabled === $('powerEnabled').checked &&
            p.reserve === $('powerReserve').valueAsNumber && p.target === $('powerTarget').valueAsNumber) {
          text('powerSave', 'Order saved');
          this.powerWait = 0;
        }
        if (this.powerWait && performance.now() > this.powerWait) {
          text('powerSave', 'Apply order');
          this.powerWait = 0;
        }
        if (!this.powerWait) {
          $('powerEnabled').checked = !!p.enabled;
          if (document.activeElement !== $('powerReserve')) $('powerReserve').value = p.reserve || 0;
          if (document.activeElement !== $('powerTarget')) $('powerTarget').value = p.target || 0;
        }
      }
      const tile = SH.poolTile(s);
      text('powerStorage', 'Tile ' + SH.hexRef(...tile.split(',').map(Number)) + ' · Uses your pooled log pallets. Planks fill plank pallets first, then stockpiles.');
    }
    if (draft && mine) {
      const hitched = !!p.horse, ox = p.sp === 'cattle';
      const stamina = clamp(Math.round(100 * (p.stamina || 0) / (p.maxStamina || SH.STA.max)), 0, 100);
      const title = ox && p.sex ? SH.animalTitle('cattle', p.sex, 1) : '';
      text('powerAnimal', hitched ? p.horse + (title && p.horse !== title ? ' · ' + title : '') : 'No animal hitched');
      text('powerStamina', hitched ? stamina + '% stamina' : '');
      show($('powerEnergy').parentElement, hitched);
      $('powerEnergy').style.width = stamina + '%';
      text('powerFeed', 'Wheat  ' + (p.feed || 0) + ' / 12');
      text('powerWater', 'Water  ' + (p.water || 0) + ' / 6');
      show(op('hitch'), !hitched);
      show(op('ox'), !hitched);
      show(op('release'), hitched);
      op('release').textContent = ox ? 'Unhitch ox' : 'Unhitch horse';
      op('feed').disabled = p.feed >= 12 || !this.have('wheat');
      op('water').disabled = p.water >= 6 || !this.have('bucket_water');
      text('powerHorseHint', hitched ? 'Supply wheat and buckets of water. Your ' + (ox ? 'ox' : 'horse') + ' rests when tired.' :
        'Bring your adult horse, bull or cow within 8 m. Unhitch any wagon first. Bulls and cows work as oxen and go longer between rests.');
    }
    if (crank && mine) {
      const turning = p.operator === Net.name;
      op('crank').textContent = turning ? 'Stop cranking' : 'Start cranking';
      op('crank').disabled = !!p.operator && !turning;
      text('powerOperator', turning ? Math.round(Net.sta) + ' stamina' : p.operator || '');
    }
    const links = (p.links || []).map(id => SH.BUILDS[Structs.map.get(id)?.type]?.name).filter(Boolean);
    text('powerSupply', (p.mills || 0) + (p.mills === 1 ? ' lumber mill' : ' lumber mills') + ' · ' + Math.round((p.supply || 0) * 100) + '% power');
    text('powerLinks', links.length ? 'Linked to ' + links.join(', ') : 'No direct connections');
    const reach = SH.POWER[s.type].reach;
    text('powerHint', !mine ? 'Only ' + (s.owner || 'the owner') + ' can operate this machine.' :
      !links.length ? 'Place another machine within ' + reach + ' m on level ground. Shafts and belts extend your reach.' :
      saw ? 'Active lumber mills share power. Each mill can run at up to double speed.' :
      draft || crank ? 'This drive only turns when a lumber mill needs more power.' : B.desc);
  },
  fireId: null, fireT: 0,
  openFire(id) { this.fireId = id; $('firePanel').classList.remove('hidden'); this.renderFire(); },
  closeFire() { this.fireId = null; $('firePanel').classList.add('hidden'); },
  tickFire(dt) { if (!this.fireId) return; const s = Structs.map.get(this.fireId), c = me(); if (!s || !c || Math.hypot(s.x - c.pos.x, s.z - c.pos.z) > 3.6) return this.closeFire(); this.fireT -= dt; if (this.fireT <= 0) { this.fireT = 0.25; this.renderFire(); } },
  renderFire() {
    const s = Structs.map.get(this.fireId); if (!s) return; const F = SH.FIRES[s.type]; if (!F) return; const y = Net.you; const fuel = Structs.fuelNow(s); const lit = fuel > 0; const el = lit ? performance.now() / 1000 - s.at : 0;
    const camp = SH.isCookingFire(s.type), what = F.name.toLowerCase(), rack = !!F.needFire;
    $('fireTitle').textContent = F.name.toUpperCase(); $('fireSlotsHdr').textContent = (camp ? 'Cooking' : F.verb === 'Smelt' ? 'Smelting' : 'Firing') + ' (click a finished slot to take it)';
    $('fireState').innerHTML = rack ? (s.fuel > 0 ? '<b style="color:#ffb060">Smoking</b> — a cooking fire is close enough' : '<b style="color:#9a927f">Cold</b> — needs a lit campfire or fireplace within 2.6 m') : lit ? `<b style="color:#ffb060">Burning</b> — ${Math.ceil(fuel)}s of fuel left` : s.bank > 0 ? `<b style="color:#9a927f">Out</b> — ${Math.ceil(s.bank)}s of unburnt fuel kept. Light it again, or add more` : `<b style="color:#9a927f">Out</b> — add branches or a log to light the ${what}`; $('fireOut').textContent = lit ? 'Put out' : 'Light it again'; $('fireOut').disabled = !lit && !(s.bank > 0);
    $('fuelBtn').style.display = $('fuelHint').style.display = $('fuelbar').style.display = $('fireOut').style.display = rack ? 'none' : '';
    $('fuelfill').style.width = clamp(fuel / 300 * 100, 0, 100) + '%';
    const supply = this.stationSupply(s);
    const branches = y?.carry?.type === 'log' ? 0 : Math.min(supply.have('branch'), 5);
    const fuelItem = branches ? 'branch' : 'log', nFuel = branches || Math.min(1, supply.have('log'));
    $('fuelBtn').disabled = !nFuel;
    $('fuelBtn').dataset.item = fuelItem;
    $('fuelBtn').textContent = !nFuel ? 'Add fuel' : branches ? `Add ${branches} branch${branches === 1 ? '' : 'es'}` : 'Add log';
    $('fuelHint').textContent = nFuel ? `+${SH.FUEL[fuelItem] * nFuel}s` : 'Needs branches or a log';
    let sl = ''; for (let i = 0; i < F.slots; i++) {
      const it = s.slots[i]; if (!it) { sl += '<div class="fslot">empty</div>'; continue; }
      const mk = SH.fireMake(s.type, it.id); if (!mk) continue; const n = it.n || 1; const t = it.t + (lit ? el : 0); const out = it.out || (t >= mk.t ? mk.out : null); const burnt = out === 'charcoal' || (mk.burn && t >= mk.t + SH.BURN_AFTER);
      const pct = clamp(t / mk.t * 100, 0, 100), cnt = n > 1 ? `<span class="fn">×${n}</span>` : '';
      sl += `<div class="fslot ${burnt ? 'burnt' : out ? 'done' : ''}" data-i="${i}" title="${burnt ? 'Burnt to charcoal' : out ? 'Done — click to take' : camp ? 'Cooking' : F.verb === 'Smelt' ? 'Smelting' : 'Firing'}"><img src="${icon(burnt ? 'charcoal' : out || (it.id.startsWith('pot:') ? mk.out : it.id))}" alt="">${cnt}${burnt ? 'charcoal' : out ? 'done' : Math.floor(pct) + '%'}${out ? '' : `<div class="pb"><i style="width:${pct}%"></i></div>`}</div>`;
    }
    $('fslots').innerHTML = sl;
    let pot = '';
    if (camp) { if (!s.pot) pot = supply.have('cauldron') ? '<div class="cookrow"><span>Cauldron available.</span><button class="mini" data-pot="pot">Hang it over the fire</button></div>' : '<div style="font-size:11px;color:var(--dim);margin-bottom:6px">Hang a cauldron here (forge one at an anvil) to cook soups and stews.</div>';
      else { const busy = s.slots.some(q => q.id.startsWith('pot:')); const tab = this.fireTab || 'meals', nPot = k => /^potion/.test(k); this.fireTab = tab;
        pot = `<div class="ftabs">${[['roast', 'Roast'], ['meals', 'Cauldron meals'], ['potions', 'Potions']].map(([k, n]) => `<span data-ftab="${k}" class="${tab === k ? 'on' : ''}">${n}</span>`).join('')}</div>` + (tab === 'roast' ? '' : Object.entries(SH.POT).filter(([k]) => tab === 'potions' ? nPot(k) : !nPot(k)).map(([k, P]) => { const can = Object.entries(P.needs).every(([q, n]) => supply.have(q) >= n); return `<div class="cookrow" title="${SH.describeBuff(SH.ITEMS[k].buff)}"><img src="${icon(k)}" alt=""><span>${P.name} ×${P.n}<br><small style="color:var(--dim)">${Object.entries(P.needs).map(([q, n]) => `<span style="color:${supply.have(q) >= n ? '#9fd08a' : '#e08a70'}">${n} ${ITEMS[q].name.toLowerCase()}</span>`).join(', ')}</small></span><button class="mini" data-stew="${k}" ${can && s.slots.length < F.slots ? '' : 'disabled'}>Cook</button></div>`; }).join('')) + `<div style="text-align:right;margin:2px 0 4px"><button class="mini" data-pot="unpot" ${busy ? 'disabled' : ''}>Take the cauldron down</button></div>`; } }
    const ids = new Set((y?.inv || []).filter(Boolean).map(it => it.id));
    for (const id of Object.keys(supply.stock)) ids.add(id);
    const ok = [...ids].filter(id => ITEMS[id] && SH.fireMake(s.type, id) && supply.have(id) > 0);
    const hint = rack ? 'Nothing to smoke. Add raw beef for jerky, or try venison, fish or mushrooms.' : camp ? 'Nothing to roast. Mushrooms, wild carrots, onions and raw meat roast here.' : s.type === 'furnace' ? 'Nothing to smelt. Add ore for metal bars or sand for jars.' : 'Nothing to fire. Mold clay into unfired bricks or roof tiles (I, crafting), then fire them here.';
    const roast = !(camp && s.pot) || this.fireTab === 'roast';
    const source = supply.count ? `<small style="color:var(--dim)">Bags + ${supply.count} linked container${supply.count === 1 ? '' : 's'} on this tile</small>` : '';
    $('cookList').innerHTML = source + pot + (!roast ? '' : ok.length ? ok.map(id => {
      const m = SH.fireMake(s.type, id), n = supply.have(id), take = Math.min(n, F.batch || 1);
      return `<div class="cookrow"><img src="${icon(id)}" alt=""><span>${ITEMS[id].name} ×${n}${camp ? '' : ' → ' + ITEMS[m.out].name}</span><button class="mini" data-cook="${id}" ${s.slots.length >= F.slots ? 'disabled' : ''}>${F.verb}${take > 1 ? ' ' + take : ''}</button></div>`;
    }).join('') : `<div style="font-size:12px;color:var(--dim)">${hint}</div>`);
  },
  hasKnife() { const y = Net.you; return !!y && (SH.isKnife(y.equip.main) || y.inv.some(s => s && SH.isKnife(s.id))); },
  have(k) { const y = Net.you; if (!y) return 0; if (k === 'log') return y.carry && y.carry.type === k ? y.carry.n : 0; const L = SH.CATS[k]; let n = 0; for (const s of y.inv) if (s && (s.id === k || (L && L.includes(s.id)))) n += s.n; return n; },
  craftTab: 'tools', craftMetal: '', _craftT: 0,
  recipeMetal(r) { for (const m in SH.WATER_METALS) if (r.needs[SH.WATER_METALS[m].bar]) return m; return ''; },
  /* where a recipe sits in the crafting menu: [tab, heading under that tab] */
  craftPlace(r) {
    const id = r.id, it = SH.ITEMS[id] || {}, W = SH.WEAPONS[id];
    if (/^portal_key_/.test(id)) return ['keys', 'Portal keys'];
    if (r.station === 'mill') return ['supplies', 'Sawmill'];
    if (id === 'iron_cannon') return ['smithing', 'Weapons'];
    if (id.endsWith('_cannonball')) return ['ammo', 'Cannonballs'];
    if (it.kind === 'ammo' || /^(arrow|bolt)_/.test(id) || id === 'iron_ball' || id === 'silver_shot') return ['ammo', /^arrow/.test(id) ? 'Arrows' : /^bolt/.test(id) ? 'Bolts' : 'Shot and powder'];
    if (r.assembly) return [r.station, 'Assembly'];
    if (it.head) return ['smithing', 'Weapon heads'];
    if (it.armorPart) return ['smithing', 'Armor parts'];
    if (it.handle) return ['weapons', 'Handles'];
    if (['shovel', 'stone_pick', 'stone_axe', 'stone_knife', 'wood_spear'].includes(id)) return ['tools', 'Tools'];
    if (W && /_(pick|axe)$/.test(id)) return ['tools', 'Metal tools'];
    if (it.waterCap && r.station === 'anvil') return ['smithing', 'Farm equipment'];
    if (['hoe','fishing_rod','bucket','torch','spyglass','crab_trap'].includes(id)) return ['supplies', 'Field equipment'];
    if (W) return ['weapons', 'Other weapons'];
    if (r.station === 'anvil') return ['smithing', 'Bars, parts and pots'];
    if (it.kind === 'wear' && it.slot !== 'off') return ['clothing', SH.PACKS[id] ? 'Packs' : it.slot === 'back' ? 'Capes and cloaks' : 'Clothes and armour'];
    return ['supplies', it.kind === 'med' ? 'Medicine' : it.kind === 'food' || /^(skin|pluck)_/.test(id) ? 'Food' : 'Materials'];
  },
  craftCat(r) { return this.craftPlace(r)[0]; },
  CRAFT_GROUPS: {
    tools: ['Tools', 'Metal tools'],
    weapons: ['Handles', 'Other weapons'],
    armor: [],
    smithing: ['Weapon heads', 'Armor parts', 'Bars, parts and pots', 'Farm equipment', 'Weapons'],
    ammo: ['Arrows', 'Bolts', 'Shot and powder', 'Cannonballs'],
    clothing: ['Packs', 'Clothes and armour', 'Capes and cloaks'],
    supplies: ['Sawmill', 'Field equipment', 'Materials', 'Food', 'Medicine'],
    keys: ['Portal keys']
  },
  craftNote(tab, stations, list, ready) {
    if (tab === 'supplies' && stations.mill && !list.some(r => r.station === 'mill')) {
      const note = stations.mill.have('plank') ? 'Make room in your pack for four sticks.' :
        Net.deck ? 'Bring a plank to the sawmill to cut four sticks.' : 'Bring a plank to the sawmill or put one in linked storage on this tile.';
      return '<div class="craftNote">' + note + '</div>';
    }
    if (ready || !['weapons', 'armor', 'smithing'].includes(tab)) return '';
    const station = tab === 'smithing' ? 'anvil' : tab, bench = SH.STATIONS[station].name;
    const here = stations[station];
    let text = '';
    if (here && !here.slots) text = bench + ' queue full. Finish an order with F.';
    else if (tab === 'smithing') text = here ? 'Forge parts here, then fit them at a weapons or armor workbench.' : 'Stand at an anvil with metal bars to forge heads and armor parts.';
    else if (tab === 'weapons') text = here ? 'Pair any forged head with a handle. Make handles here and heads at an anvil.' : 'Use a weapons workbench to make handles and fit forged heads.';
    else text = here ? 'Bring forged parts or hides, then add a pelt or hide for padding.' : 'Use an armor workbench to line metal parts or make hide armor.';
    return '<div class="craftNote">' + text + '</div>';
  },
  fitChoices: { weapons: {}, armor: {} },
  // Only consider combinations the player can actually order. Keep the
  // chosen head or pattern when a different handle or lining runs out.
  fitting(list, supply, orderButtons) {
    const weapon = this.craftTab === 'weapons', pick = this.fitChoices[this.craftTab];
    const first = r => weapon ? r.assembly.head : r.assembly.design;
    const second = r => weapon ? r.assembly.handle : r.assembly.padding;
    const designs = new Map();
    for (const r of list) {
      const key = first(r);
      if (!designs.has(key)) designs.set(key, []);
      designs.get(key).push(r);
    }
    if (!designs.has(pick.first)) pick.first = first(list[0]);
    const available = designs.get(pick.first);
    const r = available.find(x => second(x) === pick.second) || available.find(x => {
      const a = x.assembly;
      return weapon ? a.handle === 'handle_' + SH.HEADS[SH.ITEMS[a.head].head].handle : a.padding === 'deer_hide';
    }) || available[0];
    const a = r.assembly, piece = a.head || a.part, mate = second(r), shield = a.style === 'shield';
    const name = id => SH.ITEMS[id].name;
    const option = (value, text, selected) => `<option value="${value}"${selected ? ' selected' : ''}>${escH(text)}</option>`;
    const field = (key, label, id, qty, options) => {
      const h = supply.have(id), stored = SH.materialCount(supply.stock, id);
      const tip = `${name(id)} · ${h - stored} carried + ${stored} stored`;
      return `<label title="${escH(tip)}"><img src="${icon(id)}" alt=""><span>${label}
        <select data-fit="${key}" aria-label="${label}">${options}</select></span>
        <small>${qty} / ${h}</small></label>`;
    };
    const parts = [...designs].map(([id, entries]) => {
      const p = entries[0].assembly.part;
      const text = weapon ? name(id) : SH.ITEMS[p].armorPart ? name(p) : name(id) + ' · ' + name(p);
      return option(id, text, id === pick.first);
    }).join('');
    const options = available.map(x => option(second(x), name(second(x)), x === r)).join('');
    const w = SH.WEAPONS[r.id];
    const primary = field('first', weapon ? 'Weapon head' : 'Piece', piece, a.amount || 1, parts);
    const secondary = field('second', weapon ? 'Handle' : shield ? 'Frame' : 'Padding', mate, shield ? 4 : 1, options);
    const stats = weapon ? [w.twoH ? 'Two hands' : 'One hand', w.dmg + ' dmg', +w.speed.toFixed(2) + ' speed', +w.reach.toFixed(2) + ' m reach']
      : Object.entries(SH.ITEMS[r.id].armor).map(([zone, x]) => '+' + +(x * 100).toFixed(1) + '% ' + zone);
    if (piece === mate) stats.push(r.needs[piece] + ' ' + name(piece).toLowerCase() + ' total');
    return `<section class="fitBench"><div class="fitTitle">Assemble ${weapon ? 'weapon' : shield ? 'shield' : 'armor'}<small>Need / Have</small></div>
      ${primary}${secondary}
      <div class="rec fitResult" aria-live="polite"><img src="${icon(r.id)}" alt="">
        <div class="info"><div class="nm">${escH(r.name)}</div>
          <div class="need">${stats.join(' · ')}</div><div class="fitWork">${SH.workOf(r)} s of work</div></div>
        ${orderButtons(r, r.needs, false, supply)}</div></section>`;
  },
  // Hand recipes draw from the player's tile. A bench across a border
  // keeps drawing from its own tile even when both are in reach.
  stationSupply(s, tiles) {
    const tile = s && !s.ship ? SH.poolTile(s) : null;
    if (tile && tiles?.has(tile)) return tiles.get(tile);
    const stores = [], y = Net.you, bag = Object.create(null);
    if (tile) {
      const guild = Net.chars.get(Net.myId)?.look?.guild;
      for (const box of Structs.map.values()) {
        if (box.noPool || !SH.poolGroup(box) || SH.poolTile(box) !== tile) continue;
        if (SH.storeAllowed(box, Net.name, Social.inParty(box.owner), guild && box.og === guild, true)) stores.push(box);
      }
    }
    const stock = SH.poolStock(stores);
    for (const q of y?.inv || []) if (q && !q.en && !q.inv?.length && !q.water) bag[q.id] = (bag[q.id] || 0) + q.n;
    const personal = k => k === 'log' ? (y?.carry?.type === 'log' ? y.carry.n : 0) : SH.materialCount(bag, k);
    const supply = { count: stores.length, stock, have: k => personal(k) + SH.materialCount(stock, k) };
    if (tile && tiles) tiles.set(tile, supply);
    return supply;
  },
  stationAllowed(s) {
    const guild = Net.chars.get(Net.myId)?.look?.guild;
    return !s.perm || s.perm === 'all' || !s.owner || s.owner === 'Town' || s.owner === Net.name ||
      Social.inParty(s.owner) || (guild && s.og === guild);
  },
  // A station can still do instant recipes when its work queue is full.
  // Match the server's closest station, including its interaction radius.
  craftSupplies() {
    const c = me(), stations = {}, tiles = new Map();
    // Positions in snapshots are rounded and the local player is predicted.
    const anchor = Net.you?.poolHex ? Net.you : c?.pos;
    const hand = this.stationSupply(c?.alive && !Level.p?.moba ? anchor : null, tiles);
    if (!c?.alive) return { hand, stations };
    for (const [key, def] of Object.entries(SH.STATIONS)) {
      const s = Structs.nearest(c.pos.x, c.pos.z, 2.6, s => s.built &&
        (key === 'fire' ? SH.isCookingFire(s.type) && Structs.lit(s) : s.type === def.build) && this.stationAllowed(s));
      if (s) stations[key] = { slots: Math.max(0, 6 - (s.orders?.length || 0)), ...this.stationSupply(s, tiles) };
    }
    return { hand, stations };
  },
  craftState(supplies) {
    // A status update with an unchanged inventory must leave open selectors alone.
    const y = Net.you;
    return JSON.stringify([this.craftTab, this.craftMetal, y?.dead, me()?.alive, y?.inv, y?.equip, y?.carry, supplies]);
  },
  refreshCraft() {
    const supplies = this.craftSupplies();
    if (this._craftAt !== this.craftState(supplies)) this.renderCraft(supplies);
  },
  tickCraft(dt) {
    // Other players can also use the storage or fill the work queue.
    if (!this.craftOpen || (this._craftT -= dt) > 0) return;
    this._craftT = .2;
    this.refreshCraft();
  },
  renderCraft(supplies = this.craftSupplies()) {
    const y = Net.you;
    if (!y) return;
    const { hand, stations } = supplies, spare = Object.create(null);
    const quiverAt = y.equip.quiver ? y.inv.length - SH.QUIVER_SLOTS : Infinity;
    let free = 0, quiver = 0;
    for (const [i, item] of y.inv.entries()) {
      if (!item) { if (i < quiverAt) free++; else quiver++; continue; }
      const { id, n } = item;
      spare[id] = (spare[id] || 0) + Math.max(0, SH.stackOf(id) - n);
    }
    const can = r => {
      const supply = r.station ? stations[r.station] : hand;
      if (!supply) return false;
      if (r.tool === 'knife' && !this.hasKnife()) return false;
      for (const k in r.needs) if (supply.have(k) < r.needs[k]) return false;
      if (SH.workOf(r)) return supply.slots > 0;
      // craft1 reserves room before taking materials. Single items can
      // also go straight into an empty hand. Orders stay at the bench.
      if (!r.outs && !r.out && !y.equip.main) return true;
      let bag = free, arrows = quiver;
      for (const [id, n] of r.outs || [[r.id, r.out || 1]]) {
        const slots = Math.max(0, Math.ceil((n - (spare[id] || 0)) / SH.stackOf(id)));
        const overflow = Math.max(0, slots - bag);
        if (overflow && (!SH.quiverOk(id) || overflow > arrows)) return false;
        bag -= slots - overflow;
        arrows -= overflow;
      }
      return true;
    };
    const nm = (k, n) => SH.ITEMS[k] && !['branch', 'log', 'stone', 'fiber', 'plank'].includes(k) ? SH.ITEMS[k].name.toLowerCase() : k + (n > 1 ? (k === 'branch' ? 'es' : 's') : '');
    const orderButtons = (r, needs, build, supply) => {
      const wk = build ? 0 : SH.workOf(r);
      const attr = build ? `data-b="${r.id}"` : `data-r="${r.id}"`;
      const title = wk ? 'title="Press F at the station to work on this order, or let a crafter settler do it."' : '';
      let buttons = `<button ${attr} ${title}>${build ? 'Place' : wk ? 'Order' : 'Craft'}</button>`;
      if (!build) {
        const mx = Math.min(wk ? supply.slots : 50, ...Object.entries(needs).map(([k, n]) => Math.floor(supply.have(k) / n)));
        if (mx > 1) {
          const sm = 'style="font-size:10px;padding:1px 5px;margin-top:2px"';
          buttons = `<div style="display:flex;flex-direction:column;align-items:stretch">${buttons}${mx > 5 ? `<button ${sm} data-r="${r.id}" data-n="5">x5</button>` : ''}<button ${sm} data-r="${r.id}" data-n="${mx}" title="Craft as many as you can">All x${mx}</button></div>`;
        }
      }
      return buttons;
    };
    const row = (r, needs, build) => {
      const supply = build || !r.station ? hand : stations[r.station];
      let need = Object.entries(needs).map(([k, n]) => {
        const h = build ? this.have(k) : supply.have(k), stored = build ? 0 : SH.materialCount(supply.stock, k);
        const detail = stored ? ` title="${h - stored} carried + ${stored} stored on this tile. Carried materials are used first."` : '';
        return `<span class="${h >= n ? 'ok' : 'no'}"${detail}>${n} ${nm(k, n)}${build ? '' : ` (${h})`}</span>`;
      }).join(' · ');
      if (build && SH.BUILDS[r.id] && SH.BUILDS[r.id].tool === 'hoe') need = `<span class="${this.have('hoe') || (Net.you && Net.you.equip.main === 'hoe') ? 'ok' : 'no'}">needs a hoe</span>`;
      if (r.tool === 'knife') need += ' · <span class="ok">knife</span>';
      if (r.station) need += ` · <span class="st">at ${SH.STATIONS[r.station].name.toLowerCase()}</span>`;
      const wk = build ? 0 : SH.workOf(r); if (wk) need += ` · <span class="st">${wk} s of work</span>`;
      const id = r.icon || r.id;
      const thumb = build ? 'style="visibility:hidden;width:0"' : ICONS[id] ? `src="${ICONS[id]}"` : `data-icon="${id}"`;
      const buttons = orderButtons(r, needs, build, supply);
      return `<div class="rec" title="${(r.desc || '').replace(/"/g, '&quot;')}"><img ${thumb} alt=""><div class="info"><div class="nm">${r.name}</div><div class="need">${need}</div></div>${buttons}</div>`;
    };
    const label = { tools:'Tools', weapons:'Weapons', armor:'Armor', smithing:'Smithing', ammo:'Ammo', clothing:'Clothing', supplies:'Supplies', build:'Build', keys:'Keys' };
    const tabs = Object.fromEntries(Object.keys(label).map(k => [k, []]));
    const pairs = { weapons: [], armor: [] };
    if (!y.dead && me()?.alive) for (const r of SH.RECIPES) {
      if (!can(r)) continue;
      if (r.assembly) pairs[r.station].push(r);
      else tabs[this.craftCat(r)].push(r);
    }
    const groups = {};
    for (const [group, ids] of Object.entries(BuildMode.groups()))
      groups[group] = ids.map(id => ({ id, ...SH.BUILDS[id] }));
    $('craftTabs').innerHTML = Object.keys(label).map(k => {
      const n = tabs[k].length + (pairs[k]?.length || 0);
      return `<span data-ct="${k}" class="${k === this.craftTab ? 'on' : ''}">${label[k]}${n ? `<b>${n}</b>` : ''}</span>`;
    }).join('');
    const where = Object.entries(stations).map(([key, { count }]) => SH.STATIONS[key].name.toLowerCase() + (count ? ` (${count} linked)` : ''));
    const nearby = where.length ? 'Nearby · ' + where.join(', ') : '';
    const byHand = hand.count ? 'By hand (' + hand.count + ' linked)' : '';
    $('craftWhere').textContent = this.craftTab === 'build' ? 'Place a site, bring materials, press F' : [byHand, nearby].filter(Boolean).join(' · ') || 'Crafting by hand';
    const keepScroll = this._lastTab === this.craftTab ? $('recipes').scrollTop : 0; this._lastTab = this.craftTab;
    let html;
    if (this.craftTab === 'build') html = `<div class="rec"><div class="info"><div class="nm">Remove tool</div><div class="need">Take down your own pieces: half the materials back, everything from unfinished sites</div></div><button data-rm="1">Remove</button></div>` + [['camp', 'Camp'], ['craft', 'Kilns, furnace and workbenches'], ['power', 'Power and lumber mills'], ['house', 'Ready-made houses (one site, the whole house)'], ['log', 'Log building (snaps to a grid)'], ['brick', 'Brick building (snaps to a grid)'], ['furn', 'Furniture (a bedroom needs one per bed)'], ['settle', 'Settlement (bedrooms attract settlers)'], ['light', 'Torches, braziers and lamps'], ['farm', 'Farming (needs a hoe)'], ['pens', 'Animal pens'], ['boats', 'Boats and docks']].map(([k, t]) => `<div class="rgroup">${t}</div>` + groups[k].map(r => row(r, r.needs, true)).join('')).join('');
    else {
      let list = tabs[this.craftTab], pick = '';
      if (this.craftTab === 'smithing') {
        const metals = Object.keys(SH.WATER_METALS).filter(m => list.some(r => this.recipeMetal(r) === m));
        if (!metals.includes(this.craftMetal)) this.craftMetal = '';
        if (metals.length) pick = `<div class="metalPick">${[['', 'All'], ...metals.map(m => [m, SH.WATER_METALS[m].name])].map(([m, n]) => `<span data-metal="${m}" class="${this.craftMetal === m ? 'on' : ''}"${m ? ` style="border-bottom-color:#${SH.WATER_METALS[m].col.toString(16).padStart(6, '0')}"` : ''}>${n}</span>`).join('')}</div>`;
        if (this.craftMetal) list = list.filter(r => this.recipeMetal(r) === this.craftMetal);
      }
      const fits = pairs[this.craftTab];
      const assembly = fits?.length ? this.fitting(fits, stations[this.craftTab], orderButtons) : '';
      const note = this.craftNote(this.craftTab, stations, list, !!assembly);
      html = pick + note + assembly + this.CRAFT_GROUPS[this.craftTab].map(g => {
        const recipes = list.filter(r => this.craftPlace(r)[1] === g);
        if (this.craftTab === 'ammo') recipes.sort((a, b) => /_fire$/.test(a.id) - /_fire$/.test(b.id));
        return recipes.length ? `<div class="rgroup">${g}</div>` + recipes.map(r => row(r, r.needs, false)).join('') : '';
      }).join('');
      if (!html) html = '<div class="craftEmpty">No recipes ready here. Check your supplies, bag space and nearby stations.</div>';
    }
    this._craftAt = this.craftState(supplies);
    this._recipeIcons?.disconnect();
    $('recipes').innerHTML = html; $('recipes').scrollTop = keepScroll;
    this._recipeIcons = this.watchIcons($('recipes'));
  },
  handleDrop(dr, el) {
    const hbEl = el && el.closest('.hb'); if (hbEl) { const i = +hbEl.dataset.i; const j = Hotbar.slots.indexOf(dr.id); if (j >= 0) Hotbar.slots[j] = Hotbar.slots[i]; Hotbar.slots[i] = dr.id; Hotbar.known.add(dr.id); Hotbar.save(); Hotbar.render(true); return; }
    const slotEl = el && el.closest('.slot'), cellEl = el && el.closest('.cell'), dollEl = el && el.closest('#dollWrap'); const d = ITEMS[dr.id] || {};
    if (slotEl || dollEl) {
      if (dr.src.type !== 'cell') return;
      if (SH.enchKind(dr.id)) { const sl = slotEl && slotEl.dataset.slot, tid = sl && Net.you.equip[sl]; if (tid && SH.enchFits(dr.id, tid)) send({ t: 'inv', op: 'enhance', from: dr.src.idx, slot: sl }); else feed(SH.enchKind(dr.id) === 'whetstone' ? 'Drag a whetstone onto a weapon, at an anvil' : 'Drag a rune onto a piece of armour or a cape, at an anvil', 'info'); return; }
      if (!d.slot) { feed(`${d.name || dr.id} can't be equipped`, 'info'); return; }
      if (slotEl && slotEl.dataset.slot !== d.slot && SH.DOUBLE_SLOTS[slotEl.dataset.slot] !== d.slot && !(slotEl.dataset.slot === 'off' && SH.offhandable(dr.id))) { feed(`${d.name} goes in the ${d.slot === 'main' ? 'main hand' : d.slot === 'off' ? 'off hand' : d.slot} slot`, 'info'); return; }
      send(Object.assign({ t: 'inv', op: 'equip', idx: dr.src.idx }, slotEl ? { slot: slotEl.dataset.slot } : {}));
    } else if (cellEl) {
      const idx = +cellEl.dataset.idx;
      if (dr.src.type === 'cell') send({ t: 'inv', op: 'move', from: dr.src.idx, to: idx });
      else send({ t: 'inv', op: 'unequip', slot: dr.src.slot, idx });
    } else if (el === $('inv')) {
      // Only the exposed backdrop drops items. Hotbar gaps and other UI are safe.
      if (dr.src.type === 'cell') send({ t: 'inv', op: 'drop', idx: dr.src.idx, all: true }); else send({ t: 'inv', op: 'drop', slot: dr.src.slot });
      SFX.thunk();
    }
  },
  tip(id, inst) {
    const t = $('tip'); if (!id) { t.innerHTML = 'Hover an item to see its stats.'; return; }
    const d = ITEMS[id] || { name: id }; let s = [];
    const en = inst && inst.en;
    if (d.wtype === 'melee') s = [`Damage <b>${d.dmg}</b>`, `Speed <b>${d.speed}</b>`, `Reach <b>${d.reach}m</b>`, `Type <b>${d.kind}</b>`, d.twoH ? '<b>Two-handed</b>' : 'One-handed'];
    if (d.focus && !Level.p?.moba) {
      const w = SH.WEAPONS[id];
      if (id === 'staff') {
        s = [`Strike <b>${w.dmg} blunt</b>`, `Slash <b>${w.wave.dmg} magic</b>`, `Range <b>${w.wave.range} m</b>`, 'Two-handed'];
      } else if (id === 'crystal_ball') {
        s = [`Beam <b>${w.dmg} per tick</b>`, `Ticks <b>${+(1/w.cd).toFixed(1)}/s</b>`, `Range <b>${w.range} m</b>`];
      } else {
        const bolt = SH.WEAPONS.wand;
        s = [`Bolt <b>${bolt.dmg} magic</b>`, `Speed <b>${bolt.vel} m/s</b>`, `Recovery <b>${bolt.cd} s</b>`];
      }
    }
    if (SH.ITEMS[id]?.waterCap) s = [`Water <b>${inst?.water || 0} / ${SH.ITEMS[id].waterCap}</b>`, 'One measure per dry plot'];
    if (d.food) s.push(`Restores <b>${d.food}</b> health`, 'Double-click to eat'); if (SH.ITEMS[id] && SH.ITEMS[id].cook) s.push('Cook on a campfire or fireplace'); if (d.ring) s.push(`<b>${SH.describeRing(d.ring)}</b>`, 'Wear it in the ring slot'); if (SH.ITEMS[id] && SH.ITEMS[id].buff) s.push(`Buff: <b>${SH.describeBuff(SH.ITEMS[id].buff)}</b>`);
    if (d.armor) for (const k in d.armor) s.push(`${k[0].toUpperCase() + k.slice(1)} armor <b>+${Math.round(d.armor[k] * 100)}%</b>`);
    if (en) s.unshift(`<b style="color:${SH.ENCH_COL[en.t]}">${SH.ENCH_RARITY[en.t]} · ${en.desc}</b>`);
    if (inst && inst.inv && inst.inv.length) s.push(`Holds <b>${inst.inv.reduce((a, q) => a + (q.n || 1), 0)}</b> things: ` + inst.inv.slice(0, 6).map(q => (q.n > 1 ? q.n + ' ' : '') + ((ITEMS[q.id] || {}).name || q.id)).join(', ') + (inst.inv.length > 6 ? ' and more' : ''));
    const esc = v => String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    t.innerHTML = `<div class="n"${en ? ` style="color:${SH.ENCH_COL[en.t]}"` : ''}>${esc(en ? SH.enchName(id, en) : d.name)}</div><div class="c">${esc(d.cat || '')}</div><div class="s">${s.map(x => `<span>${x}</span>`).join('')}</div>${d.desc ? `<div style="margin-top:6px">${esc(d.desc)}</div>` : ''}`;
  },
  refreshInventory(y) {
    { const g = $('grid'); while (g.children.length < y.inv.length) { const d = document.createElement('div'); d.className = 'cell' + (g.children.length >= INV_N ? ' packed' : ''); d.dataset.idx = g.children.length; g.appendChild(d); } while (g.children.length > Math.max(INV_N, y.inv.length)) g.lastChild.remove(); const q0 = y.equip.quiver ? y.inv.length - SH.QUIVER_SLOTS : Infinity; for (let i = INV_N; i < g.children.length; i++) { const qv = i >= q0; g.children[i].classList.toggle('quiv', qv); g.children[i].classList.toggle('packed', !qv); g.children[i].title = qv && !y.inv[i] ? 'Quiver: arrows and bolts only' : ''; } }   // a pack adds rows
    document.querySelectorAll('#grid .cell').forEach(el => {
      const s = y.inv[+el.dataset.idx], stack = s?.id === 'card_stack';
      const count = stack ? looseCardCount(s) : s?.n;
      el.classList.toggle('sd-card-stack', stack);
      el.classList.toggle('filled', !!s);
      el.style.boxShadow = s?.en ? `inset 0 0 0 2px ${SH.ENCH_COL[s.en.t]}` : '';
      el.innerHTML = s ? `<img src="${icon(s.id)}" alt="">${stack || count > 1 ? `<span class="cnt">${count}</span>` : ''}${!stack && s.inv?.length ? `<span class="cnt" style="left:3px;right:auto;color:#d8c8a0">${s.inv.length}▣</span>` : ''}` : '';
      if (stack) {
        el.setAttribute('role','button');
        el.setAttribute('aria-label',`Open loose cards, ${count} total`);
        el.tabIndex=0;
      } else if (el.hasAttribute('role')) {
        el.removeAttribute('role'); el.removeAttribute('aria-label'); el.removeAttribute('tabindex');
      }
    });
    { const cen = !!(me() && me().race === 'centaur'); $('doll').classList.toggle('centaur', cen); document.querySelector('.slot[data-slot="chest"] span').textContent = cen ? 'Torso' : 'Body'; document.querySelector('.slot[data-slot="legs"] span').textContent = cen ? 'Front legs' : 'Legs'; }
    document.querySelectorAll('.slot').forEach(el => { const id = y.equip[el.dataset.slot]; const lbl = el.querySelector('span').outerHTML; el.innerHTML = (id ? `<img src="${icon(id)}" alt="">` : '') + lbl; el.classList.toggle('filled', !!id); const en = id && y.eqx && y.eqx[el.dataset.slot] && y.eqx[el.dataset.slot].en; el.style.boxShadow = en ? `inset 0 0 0 2px ${SH.ENCH_COL[en.t]}` : ''; });
    const c = me(); if (c) { const a = c.armor || { head: 0, torso: 0, arms: 0, legs: 0 }; $('armorSum').innerHTML = ['head', 'torso', 'arms', 'legs'].map(k => `<span>${k} <b>${Math.round(a[k] * 100)}%</b></span>`).join(''); }
  },
  refresh() {
    const y = Net.you; if (!y) return; if (this.storeId) setTimeout(() => this.storeId && this.renderStore(), 0);
    // The first icon request renders a model and reads back its pixels.
    // Opening the bag calls refresh() with the latest server inventory.
    if (G.invOpen) this.refreshInventory(y);
    const d = y.equip.main ? ITEMS[y.equip.main] : null; $('wicon').src = d ? icon(d.id) : ''; $('wicon').style.visibility = d ? 'visible' : 'hidden';
    $('wname').textContent = d ? d.name : 'Bare hands';
    $('whint').textContent = !d ? 'Punch, kick, carry. Craft in your inventory (I).' : y.equip.main === 'stone_axe' ? 'LMB chop trees, branches and logs' : y.equip.main === 'stone_pick' ? 'LMB break boulders into stones' : y.equip.main === 'spyglass' ? 'Hold LMB to look far out towards your pointer' : d.wtype === 'bow' ? 'Hold LMB to draw, release to shoot' : d.wtype === 'xbow' ? 'LMB to fire · reloads automatically' : y.equip.main === 'staff' ? 'LMB directional slash · Hold RMB to ward' : y.equip.main === 'crystal_ball' ? 'Hold LMB on a foe to channel · ' + SH.WEAPONS.crystal_ball.range + ' m' : d.wtype === 'wand' ? (d.focus && !Level.p?.moba ? 'Hold LMB to fire · Hold RMB to aim' : d.desc || 'LMB to cast') : d.rod ? 'Hold LMB to cast · click when the float goes under · hold to reel, let go when it runs' : 'LMB attack (hold to charge) · RMB block · Q feint';
    { const wd = y.equip.main && SH.WEAPONS[y.equip.main]; if (wd && (wd.ranged === 'bow' || wd.ranged === 'xbow' || wd.ranged === 'gun')) { const kind = wd.ranged; let n = 0; for (const q of y.inv) if (q && SH.AMMO[q.id] && SH.AMMO[q.id].for === kind) n += q.n; const sel = y.ammoSel && y.ammoSel[kind]; const sn = sel ? y.inv.reduce((a, q) => a + (q && q.id === sel ? q.n : 0), 0) : 0; $('whint').textContent += ` · ${kind === 'bow' ? 'arrows' : kind === 'gun' ? 'shot' : 'bolts'}: ${n}${n ? '' : ' (craft some!)'}${kind === 'gun' ? ` · powder: ${y.inv.reduce((a, q) => a + (q && q.id === 'powder_satchel' ? q.n : 0), 0)}` : ''}${sel && sn ? ` · shooting ${ITEMS[sel] ? ITEMS[sel].name : sel}s (B to switch)` : n ? ' · B picks ammo' : ''}${kind === 'bow' ? ' · hold to draw fully, holding drains stamina' : ''}`; } }
    const cap = SH.ITEMS[y.equip.main]?.waterCap;
    if (cap) {
      $('wname').textContent += `   ${y.eqx?.main?.water || 0} / ${cap}`;
      $('whint').textContent = 'Click beside water to fill. Tap a plot to water it or hold for a row or patch.';
    }
    if (this.craftOpen) this.refreshCraft();
    if (G.invOpen) refreshDoll();
  }
};

/* ================= CAMERA & HUD ================= */
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), aimPlane = new THREE.Plane(new V3(0, 1, 0), -1.05), _aimP = new V3();
/* what the cursor points at: the body of a character under it (and how high on it), otherwise the ground */
const _ab = new V3(), _ac = new V3(), _aw = new V3(), _ap = new V3(), _aq = new V3();
function rayToSeg(ro, rd, a, b, out) { // closest approach of the ray to segment ab; returns [distance, ray t], point on ab in out
  _ab.subVectors(b, a); _aw.subVectors(ro, a); const A = rd.dot(rd), B = rd.dot(_ab), C = _ab.dot(_ab), D = rd.dot(_aw), E = _ab.dot(_aw); const den = A * C - B * B;
  let t = den > 1e-9 ? (B * E - C * D) / den : 0, u = den > 1e-9 ? (A * E - B * D) / den : 0; u = clamp(u, 0, 1); t = Math.max(0, (_ab.dot(rd) * u - rd.dot(_aw)) / A);
  out.copy(a).addScaledVector(_ab, u); _ap.copy(ro).addScaledVector(rd, t); return [_ap.distanceTo(out), t];
}
function mouseWorld() {
  ndc.set(Input.mx / innerWidth * 2 - 1, -(Input.my / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera); Aim.hover = null;
  const ro = raycaster.ray.origin, rd = raycaster.ray.direction;
  if (!rd || !Number.isFinite(rd.x + rd.y + rd.z) || rd.lengthSq() < 0.5 || !ro || !Number.isFinite(ro.x + ro.y + ro.z)) return raycaster.ray.intersectPlane(aimPlane, _aimP) || _aimP;
  let best = Infinity; const mine = me();
  for (const e of Net.chars.values()) {
    const c = e.c; if (c === mine || !c.alive || c.gone || c.hiddenFx || !c.pos) continue; let h, rad, gy;
    if (c.beast || c.monster) { const SP = SH.SPECIES[e.look.sp] || {}; h = SP.h || 1; rad = Math.max(0.35, (SP.r || 0.4) * 1.15); gy = c.gy != null ? c.gy : GH(c.pos.x, c.pos.z); }
    else { const B = c.body || SH.bodyOf(null); h = 1.8 * SH.raceH(c.race, c.wolf); rad = 0.36 * B.sc * Math.sqrt(B.wide) * (B.horse ? 1.5 : 1); gy = c.gyS != null ? c.gyS : GH(c.pos.x, c.pos.z); }
    _ac.set(c.pos.x, gy + Math.min(0.25, h * 0.2), c.pos.z); const top = _aq.set(c.pos.x, gy + h, c.pos.z);
    const [d, t] = rayToSeg(ro, rd, _ac, top, Aim.tmp); if (d < rad && t < best) { best = t; Aim.hover = e; Aim.pt.copy(Aim.tmp); }
  }
  if (Aim.hover) return Aim.pt;
  // a fish under the mouse: aim right at it, under the surface
  if (rd.y < -0.05) for (const f of Fish.map.values()) { if (f.gone || f.st === 2) continue; const t = (f.y - ro.y) / rd.y, x = ro.x + rd.x * t, z = ro.z + rd.z * t; if (t > 0 && Math.hypot(x - f.x, z - f.z) < 0.25 + f.len * 0.4) return _aimP.set(f.x, f.y, f.z); }
  // the ground: march along the ray, then narrow down where it crosses the terrain
  let prev = 0; for (let t = 1; t < 260; t += 0.8) { const x = ro.x + rd.x * t, y = ro.y + rd.y * t, z = ro.z + rd.z * t; if (y <= GH(x, z)) { let lo = prev, hi = t; for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (ro.y + rd.y * m <= GH(ro.x + rd.x * m, ro.z + rd.z * m)) hi = m; else lo = m; } _aimP.set(ro.x + rd.x * hi, 0, ro.z + rd.z * hi); _aimP.y = GH(_aimP.x, _aimP.z); return _aimP; } prev = t; }
  return raycaster.ray.intersectPlane(aimPlane, _aimP) || _aimP;
}
const CAM_OFF = new V3(0, 13.5, 8.6), _cam = new V3();
const OTS_CAM = false;   // the over-the-shoulder zoom is switched off for now
function updateCamera(dt) {
  const c = me(); const t = _cam.set(0, 0, 0);
  if (c) { t.copy(c.state === 'active' || c.state === 'getup' ? c.pos : c.joints.pelvis).setY(c.state === 'active' || c.state === 'getup' ? (c.gyS ?? c.groundY ?? 0) : c.joints.pelvis.y - 0.6); if (c.alive && c.state === 'active') { const lk = G.spy ? 0.5 : 0.18, lm = G.spy ? 16 : 2.5; G.spyK = (G.spyK || 0) + ((G.spy ? 1 : 0) - (G.spyK || 0)) * 0.06; const kk = 0.18 + (0.5 - 0.18) * G.spyK, mm = 2.5 + 13.5 * G.spyK; t.x += clamp((c.aim.x - c.pos.x) * kk, -mm, mm); t.z += clamp((c.aim.z - c.pos.z) * kk, -mm, mm); } }
  /* the wheel zooms from high above all the way down behind your shoulder: past the closest top-down view the camera swings down and in
     (u goes 0..1), ending a little behind and to the right of you, looking the way the view faces. There, pushing the mouse to a side of the screen turns the view. */
  { /* the naked eye only pulls the camera back so far. Hold a spyglass and hold the left button to see much farther; let go and the view comes back. */
    const y0 = Net.you, spy = !!(y0 && !y0.dead && y0.equip && y0.equip.main === 'spyglass' && Input.lDown && !G.uiFocus && !G.invOpen && !Build.type), CAP = 1.92, FAR = 4.2; G.spy = spy;
    if (spy) { if (G.spyBack == null) G.spyBack = G.zoom; G.zoom += (FAR - G.zoom) * 0.045; G.zoomMax = FAR; }
    else { if (G.spyBack != null) { G.zoom += (G.spyBack - G.zoom) * 0.09; if (Math.abs(G.zoom - G.spyBack) < 0.03) { G.zoom = G.spyBack; G.spyBack = null; } } else G.zoom = clamp(G.zoom + Input.wheel * (G.zoom < 0.5 ? 0.05 : 0.08), OTS_CAM ? 0.06 : 0.5, CAP); G.zoomMax = CAP; if (G.spyBack == null && G.zoom > CAP) G.zoom += (CAP - G.zoom) * 0.06; } } const u = G.zoom < 0.5 ? ease((0.5 - G.zoom) / 0.44) : 0; G.camU = u; NEAR_R = 55 + 30 * u; if (c && c.tag && c.tag.material) c.tag.material.opacity = 1 - u;   // your own name fades out as the camera comes in behind you
  if (c && c.alive && c.state === 'active' && u > 0) { t.x -= clamp((c.aim.x - c.pos.x) * 0.18, -2.5, 2.5) * u; t.z -= clamp((c.aim.z - c.pos.z) * 0.18, -2.5, 2.5) * u; }
  // Start at the actual spawn. Interpolating from the origin takes several
  // seconds on distant islands and can expose an empty ocean during entry.
  if (c && Preload.entering) G.camTarget.copy(c.pos).setY(t.y);
  else G.camTarget.lerp(t, 1 - Math.exp(-dt * (6 + 8 * u)));
  if (u > 0.5 && !G.uiFocus && !G.invOpen && !Build.type && document.hasFocus()) { const nx = Input.mx / innerWidth; if (nx < 0.16) G.camYaw = (G.camYaw || 0) + (0.16 - nx) / 0.16 * 2.4 * dt * u; else if (nx > 0.84) G.camYaw = (G.camYaw || 0) - (nx - 0.84) / 0.16 * 2.4 * dt * u; }
  const cy = G.camYaw || 0, zz = Math.max(G.zoom, 0.5), sn = Math.sin(cy), cs = Math.cos(cy), T = G.camTarget;
  const tx = T.x + sn * CAM_OFF.z * zz, ty = T.y + CAM_OFF.y * zz, tz = T.z + cs * CAM_OFF.z * zz;   // the top-down seat
  const sx = T.x + sn * 2.7 + cs * 0.55, sy = T.y + 1.75, sz = T.z + cs * 2.7 - sn * 0.55;   // the seat behind your right shoulder
  camera.position.set(tx + (sx - tx) * u, ty + (sy - ty) * u, tz + (sz - tz) * u);
  if (u > 0) camera.position.y = Math.max(camera.position.y, GH(camera.position.x, camera.position.z) + 0.45);
  if (G.shake > 0) { camera.position.x += rand(-1, 1) * G.shake * 0.5; camera.position.y += rand(-1, 1) * G.shake * 0.3; camera.position.z += rand(-1, 1) * G.shake * 0.5; G.shake = Math.max(0, G.shake - dt * 1.8); }
  camera.lookAt(T.x - sn * 6 * u, T.y + 0.6 + 0.75 * u, T.z - cs * 6 * u); aimPlane.constant = -(G.camTarget.y + 1.05);
  // the compass: a faint strip under the clock; north is up the map (-z)
  { const el = Compass.el || (Compass.el = document.getElementById('compass')); if (el) { const head = -cy; for (const m of Compass.marks) { let d = m.a - head; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const on = Math.abs(d) < 1.25; m.el.style.display = on ? '' : 'none'; if (on) { m.el.style.left = (50 + d / 1.25 * 50) + '%'; m.el.style.opacity = String(Math.min(1, (1.25 - Math.abs(d)) * 2.2)); } } } }
}
const Compass = { el: null, marks: [] };
addEventListener('DOMContentLoaded', () => { const el = document.getElementById('compass'); if (!el) return; [['N', 0, 1], ['NE', Math.PI / 4, 0], ['E', Math.PI / 2, 1], ['SE', Math.PI * 0.75, 0], ['S', Math.PI, 1], ['SW', -Math.PI * 0.75, 0], ['W', -Math.PI / 2, 1], ['NW', -Math.PI / 4, 0]].forEach(([t, a, big]) => { const d = document.createElement('span'); d.textContent = big ? t : '·'; d.className = big ? 'c' : 'm'; if (t === 'N') d.classList.add('n'); el.appendChild(d); Compass.marks.push({ a, el: d }); }); });
let hudT = 0;
function fmtTime(h) { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); const part = h < 5 ? 'Night' : h < 7 ? 'Dawn' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 19.5 ? 'Dusk' : 'Night'; return `${part} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
// The HUD and F both resolve from the current cursor, even between HUD ticks.
// Limit checks to nearby structures on the current deck. A tower's reach isn't its pick radius.
function nearbyPanel(c) {
  let pick = null, count = 0;
  ndc.set(Input.mx / innerWidth * 2 - 1, 1 - Input.my / innerHeight * 2);
  raycaster.setFromCamera(ndc, camera);
  for (const s of Structs.map.values()) {
    if (!s.built || !Structs.sees(s)) continue;
    const B = SH.BUILDS[s.type], tower = s.type === 'claim_tower', fire = SH.FIRES[s.type];
    const power = SH.POWER[s.type] && s.ship == null && !s.town && !s.noPool && !Net.deck &&
      !Net.swim && Math.abs((Net.localY || 0) - (s.y || 0)) < 2.2;
    if (tower ? Lane.side || (Net.localY || 0) >= (s.y || 0) + 2 : !fire && !B?.store && !B?.craftTab && !power) continue;
    const edge = SH.machineDistance(s, c.pos);
    if (edge >= (tower || fire ? 2.2 : B.craftTab ? 1.4 : 1.6)) continue;
    count++;
    const y = s.y || 0, height = Math.min(B.h || 1, 1.6);
    const bottom = _ac.set(s.x, y, s.z), top = _aq.set(s.x, y + height, s.z);
    const [miss] = rayToSeg(raycaster.ray.origin, raycaster.ray.direction, bottom, top, Aim.tmp);
    const aimed = miss <= Math.min(.95, s.r);
    // Prefer the closest center under the pointer. Away from a target, keep
    // walk-up use and break close ties in favor of the smaller container.
    const d = edge + (tower ? .25 : B.craftTab ? (s.done?.some(q => q[0] === Net.name) ? -.2 : s.orders?.length ? -.1 : .1) : 0);
    const score = aimed ? miss - 1 : d;
    if (!pick || score < pick.score) pick = { s, d, aimed, score, power };
  }
  if (!pick) return null;
  const { s, d, aimed } = pick, B = SH.BUILDS[s.type];
  let kind = 'store', text, quick;
  if (s.type === 'claim_tower') {
    text = `<kbd>F</kbd> ${s.owner === Net.name ? 'Your watchtower' : escH(s.owner) + "'s watchtower"} &middot; upkeep and stash`;
  } else if (pick.power) {
    kind = 'power';
    text = '<kbd>F</kbd> ' + B.name + (s.power?.status ? ' &middot; ' + escH(s.power.status) : '');
  } else if (B.craftTab) {
    const mine = s.done?.filter(q => q[0] === Net.name), order = s.orders?.[0];
    if (mine?.length) {
      kind = 'benchJob';
      text = '<kbd>F</kbd> Collect ' + mine.map(([, id, n]) => (n > 1 ? n + ' ' : '') + (ITEMS[id]?.name || id)).join(', ');
    } else if (!UI.stationAllowed(s)) {
      kind = 'locked';
      text = B.name + ' (locked)';
    } else if (order) {
      const [rid, progress, owner] = order, job = ITEMS[rid]?.name || rid;
      kind = 'benchJob';
      text = (c.working ? 'Working' : '<kbd>F</kbd> Work') + ' &middot; ' + job + ' <b>' + Math.round(progress * 100) + '%</b>';
      if (owner !== Net.name) text += ' for ' + escH(owner);
      if (s.orders.length > 1) text += ' &middot; ' + (s.orders.length - 1) + ' more waiting';
      text += c.working ? ' &middot; Move to stop' : ' &middot; <kbd>I</kbd> Crafting';
    } else {
      kind = 'bench';
      text = '<kbd>F</kbd> Use ' + B.name + (s.type === 'sawmill' ? ' &middot; Cut planks into sticks' : '');
    }
  } else if (SH.FIRES[s.type]) {
    kind = 'fire';
    text = `<kbd>F</kbd> Open ${SH.FIRES[s.type].name.toLowerCase()}${Structs.lit(s) ? '' : ' (not lit - add fuel)'}`;
  } else {
    const guild = Net.chars.get(Net.myId)?.look?.guild, party = Social.inParty(s.owner);
    const mate = !!guild && s.og === guild;
    if (!SH.storeAllowed(s, Net.name, party, mate)) {
      kind = 'locked';
      text = `${escH(s.owner)}'s ${B.name.toLowerCase()} (locked)`;
    } else {
      const theft = !SH.storeAllowed(s, Net.name, party, mate, true);
      if (!theft && B.store.quick && SH.poolGroup(s)) quick = B.store.quick;
      text = `<kbd>F</kbd> Open ${B.name.toLowerCase()} (${SH.storeUsed(B, s.inv || {})}/${SH.storeCap(B)}${B.store.stacks ? ' stacks' : ''})${theft ? ' <span style="color:#ff8a70">(taking is theft)</span>' : ''}`;
    }
  }
  if (count > 1) text += ' &middot; Point to choose';
  return { kind, id: s.id, text, d, aimed, quick, tab: B.craftTab };
}
// Measure in the same moving deck frame as the host. E draws a single
// charge, F stows supplies or performs the displayed step on one mount.
function artilleryTarget(c, y) {
  const D = Net.deck;
  if (!D || D.lvl !== 0 || Net.mountId || !c?.alive || c.state !== 'active' || c.sleeping || G.invOpen || !y || y.carry) return null;
  const e = Net.chars.get(D.id);
  if (e?.look.sp !== 'galleon' || !e.c.artillery) return null;
  const a = e.c.artillery, ship = D.id, deck = SH.GALLEON;
  let best = deck.gunReach, index = -1, rack = false;
  for (const spots of [deck.guns, deck.racks]) {
    for (let i = 0; i < spots.length; i++) {
      const [x, z] = spots[i], d = Math.hypot(D.lx - x, D.lz - z);
      if (d < best) { best = d; index = i; rack = spots === deck.racks; }
    }
  }
  if (index < 0) return null;
  const shift = Input.keys.ShiftLeft || Input.keys.ShiftRight;
  const iron = rack ? a.iron : UI.have('iron_cannonball'), stone = rack ? a.stone : UI.have('stone_cannonball');
  const item = stone && (!iron || shift) ? 'stone_cannonball' : 'iron_cannonball';
  const select = iron && stone ? ' &middot; <kbd>Shift</kbd> for stone' : '';
  const packet = op => ({ t: 'artillery', ship, index, op });
  if (rack) {
    const powder = index === 1, n = powder ? a.powder : iron + stone;
    const title = powder ? 'Gunpowder' : `Cannonballs (${iron} iron, ${stone} stone)`;
    const controls = (n ? '<kbd>E</kbd> Take one' + (powder ? '' : select) : 'Empty') +
      (n < deck.rackCap ? ' &middot; <kbd>F</kbd> Stow all' : ' &middot; Full');
    const take = packet('take');
    if (!powder) take.item = item;
    return { kind: 'artillery', action: packet('stow'), take, text: `${title} ${n}/${deck.rackCap}<br>${controls}` };
  }
  const state = a.guns[index];
  const target = { kind: 'artillery', action: packet(state === 0 ? 'install' : state === 1 ? 'load' : 'fire') };
  if (!state) target.text = '<kbd>F</kbd> Install iron cannon' + (UI.have('iron_cannon') ? '' : ' (forge at an anvil)');
  else if (state === 1) {
    target.action.item = item;
    const ball = iron || stone ? (item === 'iron_cannonball' ? 'iron' : 'stone') + ' cannonball' : 'cannonball';
    target.text = `<kbd>F</kbd> Load ${ball} + gunpowder${select}`;
    if (!(iron || stone) || !UI.have('powder_satchel')) target.text += '<br>Take supplies between the masts';
  } else target.text = `<kbd>F</kbd> Fire ${state === 3 ? 'iron' : 'stone'} cannonball over this side`;
  return target;
}
function nestTarget(c, y) {
  const D = Net.deck;
  if (!D || D.lvl === 1 || Net.mountId || !c?.alive || c.state !== 'active' || c.sleeping || !y || G.invOpen) return null;
  if (Net.chars.get(D.id)?.look?.sp !== 'galleon') return null;
  const { nest, masts, racks } = SH.GALLEON;
  if (!SH.ladderReach(D)) return D.lvl === 2 ? { kind:'locked', text:'Move to the rope ladder to climb down' } : null;
  if (D.lvl === 0) {
    const d = Math.hypot(D.lx - nest.x, D.lz - nest.z);
    // The mainmast lines and both ammunition stores remain accessible.
    if ([masts[1], ...racks].some(([x,z]) => Math.hypot(D.lx - x, D.lz - z) < d)) return null;
  }
  const up = D.lvl === 0 || D.lvl === 4;
  const label = D.lvl === 0 ? 'Climb to the crow&#39;s nest' : D.lvl === 2 ? 'Climb down the rope ladder' :
    (up ? 'Turn around and climb up' : 'Turn around and climb down');
  return { kind:'nest', action:{ t:'nest', ship:D.id, up }, text:'<kbd>F</kbd> ' + label };
}
function useTarget(c, y) {
  const ladder = Net.deck && nestTarget(c, y);
  if (Net.deck?.lvl >= 2) return ladder;
  const target = bushUseHint(c, y) || interactPrompt(c, y);
  if (Net.deck && !target?.aimed) {
    if (ladder) return ladder;
    const station = artilleryTarget(c, y);
    if (station) return station;
  }
  return typeof target === 'string' ? { text: target } : target;
}
// Plain hints use the normal server action. Local panels also carry their action and id.
function interactPrompt(c, y) {
  UI.bedNear = null;
  { const p = Portals.nearest(c.pos.x, c.pos.z, 1.8); if (p && !Net.mountId && c.state === 'active') return p.kind === 'down' ? `<kbd>F</kbd> Go down to level ${(p.mine || 1) + 1}: ${SH.MINE.names[(p.mine || 1) + 1]}` : p.kind === 'exit' ? (p.mine ? '<kbd>F</kbd> Climb back up to the surface' : '<kbd>F</kbd> Step through the portal back to the world') : `<kbd>F</kbd> Enter the portal (tier ${p.tier} arena)`; }
  { const sh = Structs.nearest(c.pos.x, c.pos.z, 2.4, s => s.built && s.type === 'mine_shaft'); if (sh && !Net.mountId && c.state === 'active') return '<kbd>F</kbd> Climb down into the mine'; }
  if (Net.mountId) {
    { const me2 = Net.chars.get(Net.mountId); let grab = ''; if (me2 && SH.BOATS[me2.look.sp]) { let bd = 2.5; for (const it of Items.floats) { const d = Math.hypot(it.obj.position.x - c.pos.x, it.obj.position.z - c.pos.z); if (d < bd) { bd = d; UI.boatGrab = it; } } if (UI.boatGrab) { const g0 = UI.boatGrab; grab = `<kbd>E</kbd> ${g0.type === 'bag' ? (g0.label === 'Floating barrel' ? 'Haul in the barrel' : 'Haul in the ' + (g0.label || 'bag').toLowerCase()) : 'Fish out the ' + (ITEMS[g0.type] ? ITEMS[g0.type].name.toLowerCase() : 'item')} · `; } }
      if (me2 && SH.BOATS[me2.look.sp]) return grab + (Net.ride ? (SH.BOATS[me2.look.sp].sails ? `Mouse steers · <kbd>F</kbd> let go · the sails are worked at each mast  ·  ${Ship.state(me2)}` : '<kbd>W</kbd> row · <kbd>Shift</kbd> pull hard · <kbd>S</kbd> back water · mouse steers · <kbd>F</kbd> let go') : '<kbd>F</kbd> Get out'); }
    if (Net.you && Net.you.haul) return '<kbd>F</kbd> Get off (the wagon stays hitched) · <kbd>Shift</kbd> gallop';
    const yw = Net.ride ? Net.ride.yaw : 0, rx = c.pos.x - Math.sin(yw) * SH.WAGON.horseBack, rz = c.pos.z - Math.cos(yw) * SH.WAGON.horseBack;
    for (const s of Structs.map.values()) if (s.type === 'wagon' && s.built && !s.haul && Math.hypot(s.x + Math.sin(s.rot) * SH.WAGON.tongue - rx, s.z + Math.cos(s.rot) * SH.WAGON.tongue - rz) < 1.6) return '<kbd>F</kbd> Hitch the wagon · <kbd>Shift</kbd> gallop';
    return '<kbd>F</kbd> Get off · <kbd>Shift</kbd> gallop';
  }
  if (c.sleeping) return 'Sleeping (healing) · <kbd>F</kbd> or move to get up';
  if (c.state !== 'active' || G.invOpen) return null;
  if (Net.you && Net.you.pull) return '<kbd>F</kbd> Let go of the wagon';
  for (const s of Structs.map.values()) { if (!s.built || !SH.TOWERS[s.type] || Math.abs(s.x - c.pos.x) > 3 || Math.abs(s.z - c.pos.z) > 3) continue; const L = SH.towerLadder(s.type, s.x, s.z, s.rot), top = (s.y || 0) + L.deck;
    if (Math.abs((Net.localY || 0) - top) < 0.4 && Math.hypot(c.pos.x - (L.ex - L.nx * 0.45), c.pos.z - (L.ez - L.nz * 0.45)) < 1.1) return '<kbd>F</kbd> Climb down the ladder';
    if ((Net.localY || 0) < top - 1 && Math.hypot(c.pos.x - (L.ex + L.nx * 0.4), c.pos.z - (L.ez + L.nz * 0.4)) < 0.9) return '<kbd>Space</kbd> facing the ladder: climb up'; }
  let best = null, bd = Infinity;
  const put = (d, text, kind, id) => { if (d < bd) { bd = d; best = { text, kind, id }; } };
  for (const s of Structs.map.values()) { if (!s.built || Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - (s.r || 0.6) > 1.4 || !Structs.sees(s)) continue; const d = Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - (s.r || 0.6); const nm = SH.BUILDS[s.type].name.toLowerCase();
    if (s.type === 'settle_sign' && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) < 1.3) put(Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - 0.1, s.sopen ? `<kbd>F</kbd> Close to settlers · <span style="color:#9fd08a">Open for settlement</span>${s.sw ? ' · ' + escH(s.sw) : ' · a settler is on the way'}` : `<kbd>F</kbd> Open for settlement${s.sw && !/^home of/.test(s.sw) ? ' · <span style="color:#ff8a70">' + escH(s.sw) + '</span>' : s.sw ? ' · ' + escH(s.sw) : ' · ready for a settler'}`);
    if (SH.BUILDS[s.type].shape === 'window' && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) < 1.3) put(Math.hypot(s.x - c.pos.x, s.z - c.pos.z) + 0.1, `<kbd>F</kbd> ${s.shut ? 'Open' : 'Close'} the shutters`);
    if (SH.LIGHTS[s.type] && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - s.r < 1.2) put(Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - s.r + 0.05, `<kbd>F</kbd> ${s.off ? 'Light' : 'Put out'} the ${nm}`);
    if (s.type === 'death_totem') { put(d, s.owner === Net.name ? `Your death totem: ${s.xp || 0} experience. Walk into it to win it back` : `${s.owner}'s death totem (${s.xp || 0} experience). Only they can claim it`); continue; }
    if (s.type === 'wagon' && s.built && Net.you && Net.you.carry && Net.you.carry.type === 'log' && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - s.r < 1.5) put(-1, '<kbd>E</kbd> Load the logs into the wagon');
    if (s.type === 'wagon') { const td = Math.hypot(s.x + Math.sin(s.rot) * SH.WAGON.tongue - c.pos.x, s.z + Math.cos(s.rot) * SH.WAGON.tongue - c.pos.z); const hc = s.haul && Net.chars.get(s.haul); if (td < 1.1 && (!s.haul || (hc && hc.look && hc.look.sp))) put(td - 0.3, s.haul ? '<kbd>F</kbd> Unhitch the wagon' : '<kbd>F</kbd> Pull the wagon'); }
    if (SH.BUILDS[s.type].craftTab) continue; // nearbyPanel resolves the exact bench under the cursor
    const mine = (s.done || []).filter(q => q[0] === Net.name); if (mine.length) { put(d - 0.2, `<kbd>F</kbd> Take your ${mine.map(q => `${q[2] > 1 ? q[2] + ' ' : ''}${ITEMS[q[1]] ? ITEMS[q[1]].name : q[1]}`).join(', ')}`); continue; }
    if (s.type === 'sawhorse' && !(s.orders && s.orders.length) && Net.you && Net.you.carry && Net.you.carry.type === 'log') { put(d - 0.15, `<kbd>F</kbd> Lay the ${(SH.WOODS[Net.you.carry.wood || 'oak'] || {}).name.toLowerCase()} log on the sawhorse and saw it`); continue; }
    if (s.orders && s.orders.length) { const o = s.orders[0], on = o[0] === 'plank' ? `${(SH.WOODS[o[3] || 'oak'] || {}).name} planks` : ((SH.RECIPES.find(r => r.id === o[0]) || {}).name || o[0]); const meWorking = c.working; put(d - 0.1, `${meWorking ? 'Working' : `<kbd>F</kbd> Work the ${nm}`}: ${on} <b>${Math.round(o[1] * 100)}%</b>${o[2] !== Net.name ? ` (for ${o[2]})` : ''}${s.orders.length > 1 ? ` · ${s.orders.length - 1} more waiting` : ''}${meWorking ? ' · move to stop' : ''}`); } }
  for (const s of Structs.map.values()) if (s.burn && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) < 3) { put(0.05, `<kbd>F</kbd> Douse the fire${Net.you && Net.you.inv.some(q => q && q.id === 'bucket_water') ? '' : ' (you need a bucket of water)'}`); break; }
  if (Lane.side) { const w = Lane.portAt(c); if (w) put(0.1, w === 'keep' ? '<kbd>F</kbd> Teleport to your foremost tower (5 s)' : '<kbd>F</kbd> Teleport back to your castle (5 s)', 'lane'); }

  { const p = (Net.localY || 0) < GH(c.pos.x, c.pos.z) + 1.5 && Pens.at(c.pos.x, c.pos.z, 1.4); if (p) { const P = SH.PENS[p.type], an = (p.pen && p.pen.an) || [], cnt = {}; for (const q of an) { const w = SH.animalTitle(P.sp, q[0], q[1]); cnt[w] = (cnt[w] || 0) + 1; } const food = p.pen ? Object.values(p.pen.food || {}).reduce((a, n) => a + n, 0) : 0;
    put(0.3, `<kbd>F</kbd> ${SH.BUILDS[p.type].name}${Towers.side(p.owner) ? '' : ` (${escH(p.owner)}'s)`} · ${an.length ? Object.entries(cnt).map(([w, n]) => n + ' ' + (n > 1 && w === 'Calf' ? 'calves' : w.toLowerCase() + (n > 1 && !/s$/.test(w) ? 's' : ''))).join(', ') : 'empty'} · feed ${food}${p.pen && p.pen.eggs ? ' · ' + p.pen.eggs + ' eggs' : ''}${p.pen && p.pen.hungry ? ' · <span style="color:#ff8a70">hungry</span>' : ''}`, 'store', p.id); } }
  { const F = Forts.standardNear(c.pos.x, c.pos.z, 2.4); if (F) { const d = Math.hypot(c.pos.x - F.standard.x, c.pos.z - F.standard.z), T = Forts.st[F.id] || {}; put(d - 1, `<kbd>F</kbd> Standard of ${F.name} · ${T.owner ? `held by ${T.owner} (level ${T.level})` : 'held by mercenaries'}`, 'fort', F.id); } }

  const site = Structs.nearest(c.pos.x, c.pos.z, 1.8, s => !s.built); if (site) put(Math.max(0, Math.hypot(site.x - c.pos.x, site.z - c.pos.z) - site.r) + 0.2, site.type === 'claim_tower' ? `<kbd>F</kbd> Rebuild the ruined watchtower to claim this land — needs ${Structs.missing(site).join(', ')}` : `<kbd>F</kbd> Add materials — ${SH.BUILDS[site.type].name} needs ${Structs.missing(site).join(', ')}`);
  for (const s of Structs.map.values()) {
    if (s.built && (s.type === 'waystone' || (s.type === 'guildstone' && s.ship === undefined))) { const dw = Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - s.r; if (dw < 1.5) { const known = Ways.known(s);
        if (s.type === 'waystone') put(dw - 1.2, known ? `<kbd>E</kbd> Travel from ${s.wname}` : `<kbd>E</kbd> Wake ${s.wname}`);
        else if (s.way) { if (known) put(dw - 1.2, '<kbd>E</kbd> Travel by the Guild Waystone'); } else if (s.owner === Net.name) put(dw - 1.2, '<kbd>E</kbd> Raise it into a Guild Waystone (20 stone, 4 iron bars, 3 incorporeal essence)'); } }
    if (!s.built || (s.type !== 'town_banner' && s.type !== 'guildstone')) continue; const d = Math.hypot(s.x - c.pos.x, s.z - c.pos.z) - s.r; if (d >= 1.3) continue;
    if (s.type === 'guildstone') { const gn = s.gname; put(d + 0.1, gn ? `<kbd>F</kbd> Guildstone of ${gn}` : `<kbd>F</kbd> ${s.owner === Net.name ? 'Your guildstone: found a guild' : s.owner + "'s guildstone"}`); continue; }
    if (s.type === 'town_banner') put(d + 0.1, `<kbd>F</kbd> ${s.owner === Net.name ? 'Your' : s.owner + "'s"} settlement · ${s.pop || 0} settler${s.pop === 1 ? '' : 's'}`);
    else if (0) { const n = s.inv ? Object.values(s.inv).reduce((a, k) => a + k, 0) : 0; put(d + 0.1, n ? `<kbd>F</kbd> Take everything from the stockpile (${n} items)${s.owner && s.owner !== Net.name ? ' <span style="color:#ff8a70">(theft)</span>' : ''}` : 'Stockpile: empty'); }
  }
  if (typeof Salvage !== 'undefined') { const sv = Salvage.near(c.pos.x, c.pos.z); if (sv) put(sv.d, sv.text, 'salvage'); }
  for (const e of Net.chars.values()) {
    const a = e.c; if (!a.alive || a.beast || !(e.look.jeweler || e.look.vendor || e.look.comp === Net.name)) continue; const d = Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) - 0.3; if (d >= 1.4) continue;
    if (e.look.comp) put(d + 0.2, `<kbd>F</kbd> Tell ${e.look.name} to stay or follow · hold <kbd>F</kbd> to dismiss`);
    else if (e.look.vendor === 'lane') put(d + 0.2, `<kbd>F</kbd> Buy from the quartermaster: weapons, armour, potions and trinkets for match gold`);
    else if (e.look.vendor === 'alchemist') put(d + 0.2, `<kbd>F</kbd> The Alchemist: transmute a ring or necklace for gold`);
    else if (e.look.vendor) put(d + 0.2, `<kbd>F</kbd> Trade with ${e.look.name}: bread, bandages, supplies, and silver changed into gold`);
    else put(d + 0.2, `<kbd>F</kbd> Trade with ${e.look.name}, jeweler`);
  }
  for (const e of Net.chars.values()) {
    const a = e.c; if (!e.look.job || !a.alive || a.sleeping) continue; const d = Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) - 0.3; if (d >= 1.4) continue;
    const J = SH.SETTLE.jobs, nx = J[(J.indexOf(e.look.job) + 1) % J.length]; put(d + 0.2, e.look.home === Net.name ? `<kbd>F</kbd> Ask ${e.look.name} to work as a ${nx} (now: ${e.look.job})` : `${e.look.name}, ${e.look.job} of ${e.look.home}'s settlement`);
  }
  for (const s of Structs.map.values()) {
    if (!s.built || !s.piece) continue; { const rr = 3 + (s.r > 2 ? s.r : 0); if (Math.abs(s.x - c.pos.x) > rr || Math.abs(s.z - c.pos.z) > rr) continue; }
    if (s.type === 'farm_plot') continue;
    if (s.hp != null && s.mhp) { const b0 = SH.pieceBoxes(s.type, s.x, s.z, s.rot)[0]; if (b0) { const d = Math.hypot(c.pos.x - clamp(c.pos.x, b0.x0, b0.x1), c.pos.z - clamp(c.pos.z, b0.z0, b0.z1)); if (d < 2.2) put(d + 0.6, `${SH.BUILDS[s.type].name}: <b style="color:${s.hp < s.mhp * 0.35 ? '#ff8070' : '#f3d998'}">${s.hp} / ${s.mhp}</b> (it mends at dawn)`); } }
    for (const b of SH.pieceBoxes(s.type, s.x, s.z, s.rot, 0, 0, s)) { const d = Math.hypot(c.pos.x - clamp(c.pos.x, b.x0, b.x1), c.pos.z - clamp(c.pos.z, b.z0, b.z1)); if (b.door && d < 1.5 && s.owner && !s.town && s.owner !== Net.name && !((Net.you && Net.you.side) || []).includes(s.owner)) put(d - 0.1, `${s.owner}'s ${SH.BUILDS[s.type].shape === 'gate' || SH.BUILDS[s.type].pal ? 'gate' : 'door'} is barred${s.hp != null ? ` (${Math.ceil(s.hp / (s.mhp || SH.structHp(s.type)) * 100)}% left)` : ''} · break it down`); else if (b.door && d < 1.5) put(d - 0.1, `<kbd>F</kbd> ${s.open ? 'Close' : 'Open'} the ${SH.BUILDS[s.type].shape === 'gate' || SH.BUILDS[s.type].pal ? 'gate' : 'door'}`); if (s.type === 'bed' && d < 1.1) { const who = s.bh && s.bh !== Net.name ? s.bh : (!s.bh && s.owner && s.owner !== Net.name ? s.owner : ''); put(d, `<kbd>F</kbd> Sleep${who ? ` in ${who}'s bed` : ' (heals you, and you wake up here after dying)'}${(!s.owner || s.owner === Net.name) ? ' · <kbd>N</kbd> Assign bed' : ''}`); UI.bedNear = s.id; } }
  }
  for (const e of Net.chars.values()) {
    const a = e.c; if (!a.beast || !a.alive || a.monster) continue; let d = Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) - SH.SPECIES[a.sp].r;
    if (SH.BOATS[a.sp]) { if (Net.deck || Net.mountId || Net.climb || Math.abs(a.pos.x - c.pos.x) > 12 || Math.abs(a.pos.z - c.pos.z) > 12) continue; const big = !!SH.BOATS[a.sp].deck, sn = Math.sin(a.yaw), co = Math.cos(a.yaw), dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, lx = dx * co - dz * sn, lz = dx * sn + dz * co, o = e.look.owner, mine = !(o && o !== Net.name && !Towers.side(o)), patch = (e.hp < 100 ? ` · hull ${e.hp}% · <kbd>E</kbd> patch it (1 plank)` : '') + ' · <kbd>C</kbd> shove it off';
      if (big) { const G = SH.SHIPS[a.sp] || SH.GALLEON, nm = SH.BOATS[a.sp].name.toLowerCase(), dl = Math.hypot(Math.abs(lx) - (SH.hullHalfOf(a.sp, G.sideZ) + 0.45), lz - G.sideZ), dh = Math.abs(lz) > G.L ? 9 : Math.max(0, Math.abs(lx) - SH.hullHalfOf(a.sp, lz)); if (dl < 2.0 && Net.localY < SH.WL + 1.2) put(dl * 0.5 + 0.15, mine ? '<kbd>Space</kbd> Climb the ladder aboard' + patch : `${o}'s ${nm}`); else if (dh < 2.2) put(dh + 0.6, mine ? 'The boarding ladders hang amidships (or jump across from a dock)' + patch : `${o}'s ${nm}`); continue; }
      const hz = SH.BOATS[a.sp].len / 2, ds = Math.hypot(Math.max(0, Math.abs(lx) - SH.boatHalf(a.sp, clamp(lz, -hz, hz))), Math.max(0, Math.abs(lz) - hz)); if (ds < 1.3) put(ds + 0.15, mine ? `<kbd>F</kbd> Climb into the ${SH.BOATS[a.sp].name.toLowerCase()}` + patch : `${o}'s ${SH.BOATS[a.sp].name.toLowerCase()}`); continue; }
    if (a.sp === 'cattle') {
      d += SH.SPECIES.cattle.r * (1 - Math.max(.5, SH.youngScale(e.look.ag)));
      if (!e.look.owner && d >= 1.7 && d < 11 && !Net.mountId && !Net.deck)
        put(d + 2, `${SH.animalTitle(a.sp, e.look.sex, e.look.ag)} · Crouch to approach with wheat or carrots`);
    }
    if (d >= 1.7) continue;
    const SP = SH.SPECIES[a.sp], name = a.sp === 'cattle' ? SH.animalTitle(a.sp, e.look.sex, e.look.ag) : SP.name, nm = name.toLowerCase(), o = e.look.owner; let t;
    if (SP.boat) t = o && o !== Net.name && !Towers.side(o) ? `${o}'s ${nm}` : `<kbd>F</kbd> ${a.rider ? 'Get aboard as a passenger' : a.sp === 'rowboat' ? 'Take the oars' : 'Take the helm'} · ${nm}` + (e.hp < 100 ? ` · hull ${e.hp}% · <kbd>E</kbd> patch it (1 plank)` : '');
    else if (o) t = o !== Net.name ? `${escH(o)}'s ${nm}` : SP.mount && (e.look.ag == null || e.look.ag >= 1) ? (a.rider ? 'Someone is riding it' : `<kbd>F</kbd> Ride your ${nm} · ${KB('petmenu')} orders, armour and bags`) : `<kbd>F</kbd> Your ${nm}: orders, armour and bags`;
    else if (!SP.tame) t = SP.predator ? `${SP.name}: dangerous!` : SP.name;
    else {
      const f = SP.tame.food.find(k => UI.have(k) > 0);
      if (f) t = `<kbd>F</kbd> Feed the ${nm} ${ITEMS[f].name.toLowerCase()} (${SP.tame.n} to tame it)`;
      else if (a.sp === 'cattle') t = `${name} · Crouch and feed ${SP.tame.n} wheat or carrots to tame`;
      else t = `${SP.name}: tame it with ${SP.tame.food.map(k => ITEMS[k].name.toLowerCase()).join(' or ')}`;
    }
    put(d + 0.15, t);
  }
  { const fp = Fish.prompt(c); if (fp) put(fp[0], fp[1]); }
  if (Net.deck) { const D = Net.deck, be = Net.chars.get(D.id), sp = be && be.look.sp, BB = SH.BOATS[sp], G = SH.SHIPS[sp] || SH.GALLEON;   // aboard a boat
    if (BB && D.lvl === 0) { const big = !!BB.deck, H = big ? G.helm : [BB.seats[0][0], BB.seats[0][1] + 0.35], dh = Math.hypot(D.lx - H[0], D.lz - H[1]); if (dh < (big ? 1.3 : 0.8)) put(dh - 0.3, `<kbd>F</kbd> Take the ${big ? 'wheel' : sp === 'rowboat' ? 'oars' : 'helm'}`);
      const edge = SH.boatHalf(sp, D.lz) - (big ? 0.35 : 0.1) - Math.abs(D.lx); if (edge < 0.7) put(edge + (big ? 0.3 : 0.9), big ? (Math.abs(D.lz - G.sideZ) < 1.3 ? '<kbd>F</kbd> Climb down the ladder · <kbd>Space</kbd> jump overboard' : '<kbd>F</kbd> Climb over the side · <kbd>Space</kbd> jump overboard') : '<kbd>F</kbd> Step out · <kbd>Space</kbd> hop out'); }
    }
  for (const s of Structs.map.values()) { if (s.type !== 'dock' || !s.built || (s.lv || 1) >= 3 || !(s.owner === Net.name || Towers.side(s.owner)) || Net.localY < SH.DOCK.top - 0.3) continue; const L0 = SH.DOCK.lens[(s.lv || 1) - 1], ex = s.x + Math.sin(s.rot) * (L0 - SH.DOCK.len / 2 - 0.8), ez = s.z + Math.cos(s.rot) * (L0 - SH.DOCK.len / 2 - 0.8), d = Math.hypot(ex - c.pos.x, ez - c.pos.z); if (d < 1.6) { const need = SH.DOCK.up[s.lv || 1]; put(d + 0.4, `<kbd>F</kbd> ${(s.lv || 1) === 1 ? 'Lengthen the dock' : 'Make it a ship dock'} (${Object.entries(need).map(([k, n]) => n + ' ' + (SH.ITEMS[k] ? SH.ITEMS[k].name.toLowerCase() : k) + 's').join(', ')})`); } }
  const panel = nearbyPanel(c);
  return panel && (panel.aimed || panel.d < bd) ? panel : best;
}
function bushUseHint(c, y) {
  if (!c || !y || c.state !== 'active' || c.sleeping || G.invOpen || Net.mountId || y.pull) return '';
  if (y.carry?.type === 'berry_bush') return '<kbd>F</kbd> Replant berry bush in front of you';
  if (!y.carry && y.equip.main === 'shovel' && Plants.nearest(c.pos.x, c.pos.z, 1.6, true)) return '<kbd>F</kbd> Dig up berry bush';
  return '';
}
// Only transfer the resource named on the bin. A stone deposit must never
// sweep the player's ore, flint or fuel into the same box.
function quickDeposit(c, y, panel) {
  if (!c || !y || !c.alive || c.state !== 'active' || c.sleeping || Net.mountId || Net.deck || Lane.side || G.invOpen || UI.lootOpen) return;
  if (panel === undefined) panel = useTarget(c, y);
  if (!panel?.quick || panel.d >= 1.3) return;
  const s = Structs.map.get(panel.id), B = SH.BUILDS[s.type];
  const n = Math.min(UI.have(panel.quick), SH.storeRoom(B, s.inv, panel.quick));
  if (!n) return;
  // Picking up loose objects still works beside a bin. Point at it to override.
  const { x, z } = c.pos;
  if (!panel.aimed && (Items.nearest(x, z, 1.9) || Plants.nearest(x, z, 1.6) || Fish.prompt(c)?.[0] < 5)) return;
  return { id: s.id, item: panel.quick, n, name: B.name };
}
function gatherPrompt(c, y, panel) {
  if (panel?.take || Net.deck?.lvl >= 2) return '';
  const deposit = quickDeposit(c, y, panel);
  if (deposit) return `<kbd>E</kbd> Store ${deposit.n} in ${deposit.name.toLowerCase()}`;
  const pl = Plants.nearest(c.pos.x, c.pos.z, 1.6);
  if (pl?.loose) return y.carry ? 'Drop what you carry first (G)' : '<kbd>E</kbd> Pick up berry bush';
  const it = Items.nearest(c.pos.x, c.pos.z, 1.9); const pile = it ? UI.lootItems() : [];
  // a pile no longer forces the menu: E takes the closest thing, double-tap takes everything; only bags open the loot window
  UI.promptPile = pile.length > 1 && it && it.type !== 'bag';
  if (it && it.type === 'bag') { UI.promptLoot = true; const n = pile.reduce((a, i) => a + (i.type === 'bag' ? (i.inv || []).length : 1), 0); return `<kbd>E</kbd> Loot (${n} item${n === 1 ? '' : 's'}) · double-tap <kbd>E</kbd> takes all${pile.some(i => i.type === 'bag' && i.crime && i.owner !== Net.name) ? ' · <span style="color:#ff8a70">someone else\'s bag: crime unless they were flagged</span>' : ''}`; }
  if (it) {
    if (it.type === 'log') return y.carry && !(y.carry.type === 'log' && y.carry.n < 2) ? (y.carry.type === 'log' ? 'You can carry 2 logs at most' : 'Drop what you carry first (G)') : `<kbd>E</kbd> Pick up ${y.carry ? 'a second log' : 'log'}`;
    if (it.type.startsWith('carcass_')) { const nm = ITEMS[it.type].name.replace(' Carcass', '').toLowerCase(); return UI.hasKnife() ? `<kbd>E</kbd> Butcher the ${nm}` : SH.ITEMS[it.type].heavy ? `Dead ${nm}: you need a knife to butcher it` : `<kbd>E</kbd> Pick up the ${nm} (a knife lets you butcher it here)`; }
    return `<kbd>E</kbd> Pick up ${it.enn || (ITEMS[it.type] || { name: it.type }).name}` + (it.full ? ` (${it.full} thing${it.full > 1 ? 's' : ''} inside)` : '') + (UI.promptPile ? ' · double-tap <kbd>E</kbd> takes all' : '');
  }
  const cands = [];
  if (pl) cands.push({ d: Math.hypot(pl.x - c.pos.x, pl.z - c.pos.z), t: `<kbd>E</kbd> ${SH.PLANTS[pl.type].verb}` });
  const seed = y.inv.find(q => q && SH.ITEMS[q.id] && SH.ITEMS[q.id].seed), water = UI.have('bucket_water') > 0;
  for (const s of Structs.map.values()) {
    if (s.type !== 'farm_plot' || !s.built || Math.abs(s.x - c.pos.x) > 2 || Math.abs(s.z - c.pos.z) > 2) continue;
    const d = Math.hypot(c.pos.x - clamp(c.pos.x, s.x - 0.6, s.x + 0.6), c.pos.z - clamp(c.pos.z, s.z - 0.6, s.z + 0.6)) + Math.hypot(s.x - c.pos.x, s.z - c.pos.z) * 0.05; if (d >= 0.9) continue;
    const CR = s.crop && SH.CROPS[s.crop], g = s.g || 0; let t;
    if (CR && g >= 1) t = `<kbd>E</kbd> Harvest ${CR.name.toLowerCase()}`; else if (water && !s.wet) t = '<kbd>E</kbd> Water the plots around you';
    else if (!CR) t = seed ? `<kbd>E</kbd> Plant ${ITEMS[seed.id].name.toLowerCase()}` : 'Farm plot: you need seeds (wild carrots, onions and fiber grass drop them)';
    else t = `${CR.name}: ${Math.floor(g * 100)}% grown · ${s.wet ? 'wet soil' : 'dry soil (water it to grow faster)'}`;
    cands.push({ d: d + 0.3, t });
  }
  if (!Net.swim && UI.have('bucket') > 0 && (SH.waterDepth(c.pos.x, c.pos.z) > 0.05 || SH.waterDepth(c.pos.x + Math.sin(c.yaw) * 0.8, c.pos.z + Math.cos(c.yaw) * 0.8) > 0.1)) cands.push({ d: 1.7, t: '<kbd>E</kbd> Fill the bucket with water' });
  if (!Net.swim && (SH.clayAt(c.pos.x, c.pos.z) || SH.clayAt(c.pos.x + Math.sin(c.yaw) * 0.7, c.pos.z + Math.cos(c.yaw) * 0.7))) cands.push({ d: 1.75, t: '<kbd>E</kbd> Dig clay' });
  if (!Net.swim && !Net.mountId && !Net.deck && SH.sandAt(c.pos.x, c.pos.z)) cands.push({ d: 1.8, t: '<kbd>E</kbd> Dig sand' });
  { const fd = Critters.fireflyNear(c.pos.x, c.pos.z, 2.3); if (fd >= 0 && !Net.mountId) cands.push({ d: fd * 0.5, t: UI.have('jar') > 0 ? '<kbd>E</kbd> Catch fireflies in a jar' : 'Fireflies: catch them with a glass jar (sand, at a furnace)' }); }
  cands.sort((a, b) => a.d - b.d); return cands.length ? cands[0].t : '';
}
let _inSettle = null;
function settlementNotice(c) {
  let b = null; for (const s of Structs.map.values()) if (s.type === 'town_banner' && s.built && Math.hypot(s.x - c.pos.x, s.z - c.pos.z) < SH.SETTLE.r) { b = s; break; }
  const id = b ? b.id : null; if (id === _inSettle) return; _inSettle = id;
  if (b) { const n = b.pop || 0; feed(`Entering ${b.owner === Net.name ? 'your' : b.owner + "'s"} ${n >= 7 ? 'town' : n >= 3 ? 'village' : 'hamlet'}${n ? ` (${n} settler${n > 1 ? 's' : ''})` : ''}`, 'info'); }
}
let hudLootT = 0; const escH = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* the bow's draw ring round the cursor: fills yellow as the draw builds, green while it is held at full power, red once the arm starts to tire */
function drawRing(c, nowS) { const w = $('drw'), on = c.drawing && c.state === 'active'; if (!on) { if (Net.drwOn) { w.style.display = 'none'; Net.drwOn = false; } Net.drawFull = 0; } else { const f = clamp(c.drawAmt || 0, 0, 1); if (f < 1) Net.drawFull = 0; else if (!Net.drawFull) Net.drawFull = nowS; const st = f < 1 ? '' : nowS - Net.drawFull > SH.BOW.sweet ? 'over' : 'sweet'; if (!Net.drwOn) { w.style.display = 'block'; Net.drwOn = true; } if (w.getAttribute('class') !== st) w.setAttribute('class', st); w.lastChild.setAttribute('stroke-dashoffset', (207.3 * (1 - f)).toFixed(1)); } }
// Front view, so the character's left appears on the right. Every path uses
// the same part key as the hit, sever and regrowth events. The forearm includes
// its hand and the lower leg includes its foot.
const InjuryHUD = {
  shapes: {
    head: ['M24 7Q24 1 30 1Q36 1 36 7L35 12 32 16H28L25 12Z', 30, 8],
    torso: ['M27 15Q30 18 33 15L34 18 42 21Q42 28 39 32L38 37 40 44 30 50 20 44 22 37 21 32Q18 28 18 21L26 18Z', 30, 30],
    arm: ['M18 21Q12 21 12 28L10 36 16 38 20 30Q18 26 18 21Z', 15, 28],
    fore: ['M10 36L16 38Q15 43 10 49L11 53 9 52 8 56 5 56 3 53 6 47Q6 41 10 36Z', 10, 45],
    leg: ['M20 44L30 50 27 66 19 65Q16 54 20 44Z', 23, 54],
    shin: ['M19 65L27 66Q28 71 25 79L24 87 25 91 14 91 14 89 19 85Q19 80 17 74Q17 68 19 65Z', 22, 75]
  },
  // Bodies with a coil, vortex or multiple legs still have left and right
  // lower hit zones. A centaur's horse body takes torso hits.
  lower: {
    gorgon: {
      legR: ['M20 44L30 50Q28 56 37 66L30 70Q15 59 20 44Z', 25, 56],
      legL: ['M40 44L30 50Q28 56 37 66L44 62Q38 55 40 44Z', 35, 56],
      shinR: ['M30 70L37 66C49 84 14 76 13 85Q8 78 23 75Q34 73 30 70Z', 29, 76],
      shinL: ['M44 62L37 66C49 84 14 76 13 85Q15 93 35 89Q24 89 24 86C26 84 59 85 44 62Z', 42, 74]
    },
    djinn: {
      leg: ['M20 44L30 50 30 65Q15 63 13 52L19 55Z', 23, 56],
      shin: ['M18 62L30 66 30 89Q27 77 19 75L23 74 12 66Q22 72 25 69Z', 23, 70]
    },
    arachnid: {
      leg: ['M30 50L20 44 18 52 8 45 1 67 9 52 18 60 30 64Z', 20, 55],
      shin: ['M30 64L18 60 7 58 2 83 10 64 16 66 12 72 13 91 18 74 21 68 24 73 23 86 28 73Z', 16, 69]
    },
    centaur: {
      torso: ['M20 44L30 50V68L26 68 26 79 23 91H17L20 85 19 69 14 75 13 87H7L10 81 10 70Q10 61 20 44Z', 22, 57]
    }
  },
  build(form) {
    this.form = form;
    const parts = [], cuts = [], lower = this.lower[form];
    const add = (id, shape, mirror = false, mark = true) => {
      const [path, x, y] = shape;
      parts.push(`<path class="part" data-part="${id}" d="${path}"${mirror ? ' transform="translate(60 0) scale(-1 1)"' : ''}/>`);
      if (mark) cuts.push(`<use href="#cutMark" data-cut="${id}" x="${mirror ? 60 - x : x}" y="${y}" display="none"/>`);
    };
    for (const side of ['R', 'L']) {
      if (form === 'centaur') add('torso', lower.torso, side === 'L', false);
      else for (const key of ['leg', 'shin']) {
        const shape = lower?.[key + side];
        add(key + side, shape || lower?.[key] || this.shapes[key], !shape && side === 'L');
      }
      for (const key of ['arm', 'fore']) add(key + side, this.shapes[key], side === 'L');
    }
    add('torso', this.shapes.torso);
    add('head', this.shapes.head);
    $('injuryParts').innerHTML = parts.join('');
    $('injuryCuts').innerHTML = cuts.join('');
    this.parts = Array.from($('injuryParts').children, path => ({
      path, id: path.dataset.part, cut: $('injuryCuts').querySelector(`[data-cut="${path.dataset.part}"]`)
    }));
  },
  render(y, race) {
    const form = Object.hasOwn(this.lower, race) ? race : 'human';
    if (form !== this.form) this.build(form);
    let changed = false;
    for (const part of this.parts) {
      const { id, path, cut } = part;
      const lost = !!y.missing?.includes(id), bleeding = !!y.bleed && !!y.cuts?.includes(id);
      const hp = lost ? 0 : clamp(y.limbHp?.[id] ?? 100, 0, 100);
      if (hp === part.hp && lost === part.lost && bleeding === part.bleeding) continue;
      changed = true;
      part.hp = hp; part.lost = lost; part.bleeding = bleeding;
      const f = clamp((hp - SH.LIMB_CRITICAL) / (100 - SH.LIMB_CRITICAL), 0, 1);
      path.style.color = `rgb(${Math.round(175 + 80 * f)},${Math.round(12 + 243 * f)},${Math.round(17 + 238 * f)})`;
      path.classList.toggle('lost', lost);
      path.classList.toggle('critical', !lost && hp <= SH.LIMB_CRITICAL);
      cut.setAttribute('display', bleeding ? 'inline' : 'none');
    }
    if (changed) {
      const list = new Set();
      for (const { id, lost, hp, bleeding } of this.parts) {
        if (hp < 100 || bleeding) list.add((PIECE_NAME[id] || id) + (lost ? ' missing' : ' ' + Math.ceil(hp) + '%') + (bleeding ? ', bleeding' : ''));
      }
      $('injuryDoll').setAttribute('aria-label', [...list].join('. ') || 'All body parts healthy');
    }
  }
};
function updateHUD(dt, h) {
  { const F = updateHUD.fps || (updateHUD.fps = { n: 0, t: performance.now(), v: 0 }); F.n++; const tn = performance.now(); if (tn - F.t >= 500) { F.v = Math.round(F.n * 1000 / (tn - F.t)); F.n = 0; F.t = tn; } }   /* frames drawn a second, shown in the corner so a slow picture can be told from a stiff animation */
  const ret = $('reticle'); ret.style.left = Input.mx + 'px'; ret.style.top = Input.my + 'px';
  const c = me(), y = Net.you; if (!c || !y) return;
  const main = y.equip.main, focus = Net.armed && SH.WEAPONS[main]?.focus && !Level.p?.moba;
  const ball = focus && main === 'crystal_ball';
  if (focus && main === 'staff' && MagicFx.bub.has(Net.myId)) ret.className = 'blk ranged';
  else if (focus && main !== 'staff') ret.className = ball ? (MagicFx.beams.has(Net.myId) ? 'ranged focus ball channel' : 'ranged focus ball') : 'ranged focus';
  else {
    ret.className = c.combat.st === 'block' ? 'blk' : 'atk';
    const dir = c.combat.st === 'block' ? c.combat.blockDir :
      main === 'staff' && (c.combat.st === 'windup' || c.combat.st === 'strike') ? c.combat.dir : Input.dir;
    ret.querySelectorAll('.ar').forEach(a => a.classList.toggle('on', a.classList.contains(dir)));
  }
  hudT -= dt; if (hudT > 0) return; hudT = 0.1; settlementNotice(c);
  { let boss = null, bd = 28; for (const e of Net.chars.values()) { const isB = e.c.monster || e.look.name === 'The Black Knight' || e.look.boss; if (!isB || !e.c.alive) continue; const d = Math.hypot(e.c.pos.x - c.pos.x, e.c.pos.z - c.pos.z); if (d < bd) { bd = d; boss = e; } }
    const bb = $('bossBar'); if (boss) { bb.classList.remove('hidden'); bb.querySelector('.nm').textContent = boss.look.name; bb.querySelector('i').style.width = clamp(boss.hp, 0, 100) + '%'; } else bb.classList.add('hidden'); }
  { const b = y.buff, el = $('buffBox'); if (b && b.id) { if (y.buffAt == null || y._buffRef !== b) { y._buffRef = b; y.buffAt = performance.now() / 1000; } const left = Math.max(0, b.left - (performance.now() / 1000 - y.buffAt)); el.classList.remove('hidden'); const key = b.id; if (el.dataset.id !== key) { el.dataset.id = key; el.querySelector('img').src = icon(b.id); el.title = (ITEMS[b.id] || {}).name + ': ' + SH.describeBuff(SH.ITEMS[b.id].buff); } el.querySelector('.bt').textContent = left >= 60 ? Math.ceil(left / 60) + 'm' : Math.ceil(left) + 's'; el.querySelector('.bf').style.height = clamp(left / b.t * 100, 0, 100) + '%'; } else el.classList.add('hidden'); }
  /* the bow's draw ring round the cursor: fills yellow as the draw builds, green while it is held at full power, red once the arm starts to tire */
  drawRing(c, performance.now() / 1000);
  { const R = Net.rl, w = $('rlw'), tx = $('rlt'); const left = R ? R.left - (performance.now() / 1000 - R.at) : 0;
    if (left > 0.05 && R.total > 0) { w.style.display = tx.style.display = 'block'; w.classList.toggle('cd', !!focus || SH.WEAPONS[main]?.ranged === 'wand'); w.querySelector('.fg').style.strokeDashoffset = (207.3 * clamp(left / R.total, 0, 1)).toFixed(1); tx.textContent = left.toFixed(1) + 's'; } else w.style.display = tx.style.display = 'none'; }
  { const f = y.fed == null ? 100 : y.fed, H = SH.HUNGER.stages, i = Math.max(0, H.findIndex(s => f >= s.at)), fw = $('foodwrap'); $('foodfill').style.width = f + '%'; fw.className = 'h' + (H.findIndex(s => f >= s.at) < 0 ? 3 : i); fw.querySelector('span').textContent = (H.findIndex(s => f >= s.at) < 0 ? H[3] : H[i]).name.toUpperCase(); }
  { const mx0 = SH.breathOf(y.race || (Level.p && Level.p.race), (y.fxs || []).some(f => f[2] === 'tide')), mx = isFinite(mx0) ? mx0 : 999, dtB = Math.min(0.2, (performance.now() - (Net.brT || performance.now())) / 1000); Net.brT = performance.now();
    if (y.br !== undefined && y.br !== Net.brS) { Net.brS = y.br; if (Net.breath === undefined || Math.abs(Net.breath - y.br) > 2.5) Net.breath = y.br; } if (Net.breath === undefined) Net.breath = mx;
    const under = isFinite(mx0) && Net.swim && (Net.dive || 0) > SH.DIVE.head; Net.breath = under ? Math.max(0, Net.breath - dtB) : Math.min(mx, Net.breath + mx / SH.DIVE.back * dtB);
    const bw = $('breathwrap'); if (bw) { bw.classList.toggle('hidden', !(under || Net.breath < mx - 0.5)); $('breathfill').style.width = clamp(Net.breath / mx * 100, 0, 100) + '%'; bw.classList.toggle('low', Net.breath < mx * 0.25); }
    const dv = $('diveTint'); if (dv) dv.style.opacity = clamp(((Net.dive || 0) - 0.2) / 2.5, 0, 0.55) + (under && Net.breath < 6 ? 0.2 * (0.5 + 0.5 * Math.sin(performance.now() / 160)) : 0);
    if (under && Math.random() < 0.06) { const c0 = me(); if (c0) FXS.spawn(_sfx.set(c0.pos.x + rand(-0.15, 0.15), c0.pos.y + 1.5, c0.pos.z + rand(-0.15, 0.15)), rand(-0.1, 0.1), rand(0.6, 1.1), rand(-0.1, 0.1), 0xd8f0ff, rand(0.5, 0.9), -0.4); } }
  InjuryHUD.render(y, c.race || y.race || Level.p?.race);
  $('hpfill').style.width = Math.max(0, y.hp / y.maxHp * 100) + '%'; $('stafill').style.width = clamp(Net.sta / SH.STA.max * 100, 0, 100) + '%'; $('stawrap').classList.toggle('low', Net.sta < SH.STA.max * 0.25); $('manafill').style.width = clamp(Net.mana == null ? 100 : Net.mana / SH.MANA.max * 100, 0, 100) + '%';
  { const T = (id, a, b) => { const e = $(id), s = Math.max(0, Math.round(a)) + ' / ' + Math.round(b); if (e && e.textContent !== s) e.textContent = s; }; T('hpnum', y.hp, y.maxHp); T('stanum', Net.sta, SH.STA.max); T('mananum', Net.mana == null ? SH.MANA.max : Net.mana, SH.MANA.max); }
  { const ab = $('actbar'); if (Net.band > 0) { ab.classList.remove('hidden'); $('actlbl').textContent = 'Bandaging…'; $('actfill').style.width = Net.band * 100 + '%'; } else if (Net.rHold > 0.12) { ab.classList.remove('hidden'); $('actlbl').textContent = Net.armed ? 'Sheathing weapons…' : 'Drawing weapons…'; $('actfill').style.width = Math.min(1, Net.rHold) * 100 + '%'; } else ab.classList.add('hidden'); }
  Hotbar.render();
  if (WateringCan.charge && !Net.band && !(Net.rHold > 0.12)) {
    const held = G.time - WateringCan.charge.at;
    $('actbar').classList.remove('hidden');
    $('actlbl').textContent = ['Single plot', 'Three in a row', '3 × 3 patch'][SH.FARM.waterTier(held)];
    $('actfill').style.width = Math.min(1, held / SH.FARM.patchTime) * 100 + '%';
  }
  const st = []; if (y.bleed) st.push('Bleeding'); if (y.st === 'kd') st.push('Knocked down'); if (y.st === 'down') st.push('Downed');
  if (y.fxs && y.fxs.length) { const el = performance.now() / 1000 - (Net.youAt || 0); for (const f of y.fxs) { const l = Math.max(0, f[1] - el); if (l > 0) st.push(`${f[0]} ${Math.floor(l / 60)}:${String(Math.floor(l % 60)).padStart(2, '0')}`); } }
  if (y.missing && y.missing.length) st.push('Missing: ' + y.missing.map(m => PIECE_NAME[m]).join(', '));
  $('status').textContent = st.join(' · ');
  const fb = $('flagbox'); if (y.flag > 0) { fb.style.display = 'block'; fb.textContent = `⚑ Flagged criminal — ${Math.floor(y.flag / 60)}:${String(y.flag % 60).padStart(2, '0')}`; } else fb.style.display = 'none';
  Grave.hud(y); Forts.hud(); Towers.hud();
  $('carry').textContent = y.carry ? (y.carry.type === 'berry_bush' ? 'Carrying a berry bush · G to set down' : y.carry.type === 'anchor' ? 'Carrying the anchor · G throws it over the side' : y.carry.n > 1 ? `Carrying ${y.carry.n} logs · G drops one` : 'Carrying a log · G to drop') : '';
  $('clock').textContent = fmtTime(h) + ' · ' + Weather.label() + (c && c.pos.x <= SH.DUN.x ? ' · ' + SH.hexRefAt(c.pos.x, c.pos.z) : '');
  let pl = 0; for (const e of Net.chars.values()) if (e.look.kind === 'player' && e.c.alive) pl++;
  $('netinfo').textContent = `${Net.serverName} · ${pl} online${Net.admin ? ' · admin' : ''} · ${updateHUD.fps ? updateHUD.fps.v : 0} fps`;
  // context prompt: E gathers and picks things up, F uses things
  const pr = $('prompt'); let txt = ''; UI.boatGrab = null; UI.promptLoot = false; UI.promptPile = false; if (UI.lootOpen && hudLootT++ % 3 === 0) UI.renderLoot();
  const target = useTarget(c, y);
  const gT = c.state === 'active' && !G.invOpen && !Net.mountId && !c.sleeping ? gatherPrompt(c, y, target) : '';
  let uT = target?.text || '';
  if (!uT && !Net.mountId && !c.sleeping && c.state === 'active' && !G.invOpen) {
    const bench = Structs.nearest(c.pos.x, c.pos.z, 2.6, s => s.built && (SH.BUILDS[s.type].craftTab || s.type === 'crafting_table') && UI.stationAllowed(s));
    if (bench) uT = SH.BUILDS[bench.type].name + ' &middot; <kbd>I</kbd> Crafting';
  }
  txt = [gT, uT].filter(Boolean).join(' &nbsp;&nbsp;·&nbsp;&nbsp; ');
  if (WateringCan.hint) txt = WateringCan.hint + (txt && !WateringCan.charge ? '<br>' + txt : '');
  if (UI.powerId) txt = '';
  if (Build.type && Build.hint) txt = Build.hint;
  if (txt) { pr.style.display = 'block'; pr.innerHTML = Keys.relabel(txt); } else pr.style.display = 'none';
}

/* ================= INPUT ================= */
addEventListener('mousemove', e => { if (e.altKey && Net.connected && !G.uiFocus) { G.camYaw = (G.camYaw || 0) - (e.movementX || 0) * 0.006; Input.flick.set(0, 0); } });
addEventListener('keydown', e => { if (e.key === 'Alt') e.preventDefault(); });
const DIR_KEY = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
// Listen after key remapping. Use the second key's own direction, even
// when another movement key is still down or both taps occur in one frame.
const stepKeys = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] };
addEventListener('keyup', e => {
  if (Input.moveTap?.code === e.code) Input.moveTap.released = true;
});
addEventListener('blur', () => { Input.moveTap = null; });
function movementTap(e) {
  const last = Input.moveTap;
  Input.moveTap = null;
  if (!Net.connected || G.uiFocus || G.invOpen || Menu.open || BuildMode.on || e.isComposing ||
      e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
  if (last?.code === e.code && last.keys === Input.keys && last.released &&
      e.timeStamp >= last.at && e.timeStamp - last.at <= SH.QUICK_STEP.tap * 1000) {
    tryQuickStep(...stepKeys[e.code]);
  } else Input.moveTap = { code: e.code, at: e.timeStamp, keys: Input.keys, released: false };
}
function updateDir(dt) {
  if (Input.keys.AltLeft || Input.keys.AltRight) { Input.flick.set(0, 0); return; }
  if (Settings.d.dir === 'keys') {
    const K = Input.keys, P = Input.pressed; Input.flick.set(0, 0);
    for (const [d, k] of Object.entries(DIR_KEY)) if (P[k]) Input.dir = d;
    if (!K[DIR_KEY[Input.dir]]) for (const [d, k] of Object.entries(DIR_KEY)) if (K[k]) { Input.dir = d; break; }
    if (P.ArrowLeft) Input.dir = 'left'; if (P.ArrowRight) Input.dir = 'right'; if (P.ArrowUp) Input.dir = 'up'; if (P.ArrowDown) Input.dir = 'down';
    return;
  }
  const f = Input.flick; if (f.length() > 16) { Input.dir = Math.abs(f.x) > Math.abs(f.y) ? (f.x < 0 ? 'left' : 'right') : (f.y < 0 ? 'up' : 'down'); f.set(0, 0); }
  f.multiplyScalar(Math.exp(-dt * 10));
  const P = Input.pressed; if (P.ArrowLeft) Input.dir = 'left'; if (P.ArrowRight) Input.dir = 'right'; if (P.ArrowUp) Input.dir = 'up'; if (P.ArrowDown) Input.dir = 'down';
}
// Modal dialogs and text fields get first refusal. Holding Escape must
// never dismiss a second layer, including when the first one had focus.
addEventListener('keydown', e => {
  if (e.code === 'Escape' && e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
function escapeWindow() {
  const visible = id => !$(id).classList.contains('hidden');
  if ($('fbarPick')) return FBar.unpick();
  if (Menu.open) return Menu.toggle(false);
  if (UI.conOpen) return UI.toggleConsole(false);
  if (UI.chatOpen) return UI.toggleChat(false);
  if (visible('wayPanel')) return Ways.close();
  if (Alch.open) return Alch.close();
  if (Pets.open) return Pets.close();
  if (Lane.open) return Lane.toggle(false);
  if (Lane.big) { Lane.big = false; return; }
  if (Social.menuFor) return Social.closeMenu();
  if (Social.trade) return $('tCancel').click();
  if (Social.mapOpen) return Social.toggleMap(false);
  if (visible('townPanel')) return $('townCl').click();
  if (visible('bedPanel')) return $('bedCl').click();
  if (visible('shopPanel')) return $('shopCl').click();
  if (G.invOpen || UI.craftOpen) return UI.toggleInv(false);
  if (UI.lootOpen) return UI.closeLoot();
  if (UI.storeId) return UI.closeStore();
  if (UI.powerId) return UI.closePower();
  if (UI.fireId) return UI.closeFire();
  if (BuildMode.on) return BuildMode.toggle(false);
  if (Build.type) return Build.cancel();
  if (visible('helpPanel')) return $('helpPanel').classList.add('hidden');
  if (!G.uiFocus) Menu.toggle(true);
}
addEventListener('keydown', e => {
  if (!e.repeat) {
    if (Object.hasOwn(stepKeys, e.code)) movementTap(e);
    else if (e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') Input.moveTap = null;
  }
  if (!Net.connected) return;
  if (e.code === 'Backquote') { e.preventDefault(); if (Menu.open) Menu.toggle(false); UI.toggleConsole(); return; }
  if (e.code === 'Escape') { e.preventDefault(); return escapeWindow(); }
  if (G.uiFocus) return;
  if (e.code === 'Enter') { e.preventDefault(); UI.toggleChat(true); return; }
  if (e.repeat) return;
  const y = Net.you;
  if (e.ctrlKey && Lane.side && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); send({ t: 'mspend', i: +e.code.slice(5) - 1 }); return; }   // the lane: spend an ability point
  switch (e.code) {
    case 'KeyI': case 'Tab': UI.toggleInv(); break;
    case 'KeyL': BuildMode.toggle(); break;
    case 'KeyC': if (!G.invOpen && !Net.quickStep) queueAction('kick', 1); break;
    case 'KeyH': $('helpPanel').classList.toggle('hidden'); break;
    case 'KeyB': if (Lane.side) send({ t: 'lane', op: 'recall' }); else send({ t: 'inv', op: 'ammo' }); break;
    case 'KeyP': if (Net.you && Net.you.arrows) send({ t: 'inv', op: 'pull' }); else feed('There is nothing stuck in you.', 'info'); break;
    case 'KeyN': { const s = UI.bedNear && Structs.map.get(UI.bedNear); if (s && s.type === 'bed' && Net.chars.get(Net.myId) && Math.hypot(s.x - Net.chars.get(Net.myId).c.pos.x, s.z - Net.chars.get(Net.myId).c.pos.z) < 2.5) send({ t: 'bed', id: s.id, op: 'list' }); else if (!e.repeat) { Net.auto = Net.auto ? null : 1; feed(Net.auto ? 'Auto-walk on. Press N or a movement key to stop.' : 'Auto-walk off.', 'info'); } break; }
    case 'KeyV': G.camYaw = 0; break;
    case 'KeyM': if (Lane.side || Lane.in(me() && me().pos)) Lane.big = !Lane.big; else Social.toggleMap(); break;
    case 'KeyK': Level.toggle(); break;
    case 'Quote': if (!e.repeat) Pets.toggle(); break; case 'BracketLeft': if (!e.repeat) Pets.cmd('stay'); break; case 'BracketRight': if (!e.repeat) Pets.cmd('follow'); break; case 'Backslash': if (!e.repeat) Pets.cmd('attack'); break; case 'Semicolon': if (!e.repeat) Pets.cycle(); break;
    case 'KeyZ': Abil.use(Lane.side ? 5 : 0); break; case 'KeyX': Abil.use(Lane.side ? 6 : 1); break; case 'KeyT': if (!Lane.side) Abil.use(2); break; case 'KeyY': if (!Lane.side) Abil.use(3); break; case 'KeyU': if (!Lane.side) Abil.use(4); break;   // in the lane Z and X are the race's two abilities
    case 'KeyJ': Galaxy.toggle(true); break;
    case 'KeyR': if (y && y.dead) { if (!Lane.backAt) send({ t: 'respawn' }); } else if (Build.type) Build.turn(); else Net.rHold = 0.0001; break;
    case 'ControlLeft': case 'ControlRight': { const t = performance.now(); if (t - (Net.ctrlT || 0) < 300) { tryRoll(); Net.ctrlT = 0; } else Net.ctrlT = t; break; }
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': case 'Digit6': case 'Digit7': case 'Digit8': case 'Digit9': case 'Digit0': { const n = +e.code.slice(5) || 10; if (Lane.side) { if (n <= 5) Abil.use(n - 1); else Hotbar.use(n - 6); } else if (n <= 8) Hotbar.use(n - 1); break; }   // in the lane: abilities on 1 to 5, the first five hotbar slots on 6 to 0
    case 'Minus': if (Lane.side) Hotbar.use(5); break; case 'Equal': if (Lane.side) Hotbar.use(6); break;
    case 'KeyF': if (UI.powerId) { if (!e.repeat) UI.closePower(); break; } if (Build.type && Build.flipSide()) break; if (!G.invOpen && !e.repeat) { if (Social.menuFor) Social.closeMenu(); else if (UI.storeId) UI.closeStore(); else if (!Social.fDown()) UI.interactKey(); } break;
    case 'KeyE': if (!G.invOpen && !e.repeat) UI.gatherKey(); break;
    case 'Space': e.preventDefault(); if (!G.invOpen) tryJump(); break;
    case 'KeyG': if (!G.invOpen) queueAction('drop', e.shiftKey ? 'all' : 1); break;
    case 'KeyQ': if (!G.invOpen) { queueAction('feint', 1); const c = me(); if (c && c.combat.st === 'windup') { c.combat.st = 'recover'; c.combat.t = 0; c.combat.dur = 0.16; Net.localAtk = 0; } } break;
  }
});
// A pour charges on mouse down. Release chooses the currently highlighted
// tile and shape. Only the host can spend water or change the field.
const WateringCan = {
  charge: null, hint: '', nearby: [], refreshAt: 0, next: 0, bursts: [],
  cancel() {
    this.charge = null; this.hint = ''; this.refreshAt = 0; this.nearby.length = 0;
    if (this.outlines) this.outlines.visible = false;
  },
  preview(plots, color) {
    if (!this.outlines) {
      const frame = new THREE.RingGeometry(0.73, 0.8, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
      const obj = this.outlines = new THREE.InstancedMesh(frame, mat, 9);
      obj.frustumCulled = false; obj.name = 'Watering preview'; scene.add(obj);
      this.matrix = new THREE.Matrix4();
    }
    const obj = this.outlines;
    obj.visible = true; obj.count = plots.length; obj.material.color.setHex(color);
    plots.forEach((p, i) => obj.setMatrixAt(i, this.matrix.makeTranslation(p.x, p.y + 0.09, p.z)));
    obj.instanceMatrix.needsUpdate = true;
  },
  aim(c) {
    const { x, z } = c.pos;
    // Cache a small patch around the player. Refresh on either click edge
    // so a recently rebuilt or watered plot is never used for the pour.
    if (G.time >= this.refreshAt || Input.lPress || this.charge && !Input.lDown) {
      this.nearby.length = 0; this.refreshAt = G.time + 0.15;
      for (const p of Structs.map.values()) if (p.type === 'farm_plot' && p.built && Math.abs(p.x - x) < 7 && Math.abs(p.z - z) < 7) this.nearby.push(p);
    }
    ndc.set(Input.mx / innerWidth * 2 - 1, 1 - Input.my / innerHeight * 2);
    raycaster.setFromCamera(ndc, camera);
    const { origin, direction } = raycaster.ray;
    if (direction.y >= -0.01) return;
    let best, depth = Infinity;
    for (const p of this.nearby) {
      const t = (p.y + 0.06 - origin.y) / direction.y;
      if (t < 0 || t > depth || Math.abs(origin.x + t * direction.x - p.x) > SH.FARM.cell / 2 ||
          Math.abs(origin.z + t * direction.z - p.z) > SH.FARM.cell / 2) continue;
      best = p; depth = t;
    }
    return best;
  },
  use(c, y) {
    if (!c.alive || c.state !== 'active' || !c.hasRightHand() || c.sleeping || y.carry || Net.mountId || Net.deck || Net.swim ||
        Net.climb || Net.roll || Net.band || c.airY > 0.08 || c.frozen > 0 || Input.rDown) return this.cancel();
    const F = SH.FARM, { x, z } = c.pos, gear = y.equip.main, water = y.eqx?.main?.water || 0;
    const plot = this.aim(c), canFill = F.canFill(x, z, c.yaw, SH.waterDepth);
    if (this.charge && (this.charge.gear !== gear || this.charge.owner !== c || !water)) this.charge = null;
    if (this.outlines) this.outlines.visible = false;
    this.hint = '';
    if (canFill && (!plot || !water) && !this.charge) {
      this.hint = water === SH.ITEMS[gear].waterCap ? 'Watering can full' : '<kbd>LMB</kbd> Fill watering can';
      if (Input.lPress && G.time >= this.next && water < SH.ITEMS[gear].waterCap) {
        send({ t: 'water', op: 'fill' }); this.next = G.time + F.pourCd;
      }
      return;
    }
    if (!water) { if (plot || Input.lPress) this.hint = 'Empty watering can. Click beside water to refill.'; return; }
    if (Input.lPress && G.time >= this.next) {
      this.charge = { owner: c, gear, at: G.time }; send({ t: 'water', op: 'start' });
    }
    const tier = F.waterTier(this.charge ? G.time - this.charge.at : 0);
    const targets = F.waterPlots(x, z, c.yaw, plot, tier, this.nearby, water);
    if (plot) {
      const far = Math.hypot(plot.x - x, plot.z - z) > F.reach;
      this.preview(targets.length ? targets : [plot], far ? 0xff916e : targets.length ? 0x82dbff : 0x98b9ae);
      this.hint = far ? 'Move closer to water this plot' : targets.length ?
        (this.charge ? 'Release to water ' + targets.length + (targets.length === 1 ? ' plot' : ' plots') : '<kbd>LMB</kbd> Water plot · Hold for a row or patch') :
        'Already wet · Hold to reach farther plots';
    } else if (this.charge) this.hint = 'Aim at a farm plot';
    if (this.charge && !Input.lDown) {
      this.charge = null;
      if (targets.length) { send({ t: 'water', op: 'pour', id: plot.id, tier }); this.next = G.time + F.pourCd; }
    }
  },
  pour(e) {
    const c = Net.chars.get(e.id)?.c;
    if (!c || c.fow || c.hiddenFx || !me() || c.pos.distanceToSquared(me().pos) > 900) return;
    const plots = e.plots.map(id => Structs.map.get(id)).filter(Boolean);
    if (!plots.length) return;
    c.pourUntil = G.time + 0.46;
    this.bursts.push({ c, plots, start: G.time, sent: 0 });
  },
  spray() {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i], { c, plots } = b, age = G.time - b.start;
      if (c.gone || c.fow || c.hiddenFx || age > 0.5) { this.bursts.splice(i, 1); continue; }
      if (age < 0.13) continue;
      const tip = c.pourSpout || c.drawJ.haR;
      if (!b.sent) SFX.noise({ dur: 0.38, f: 2100, f2: 850, q: 0.6, v: 0.13, type: 'lowpass', pos: tip, a: 0.04 });
      const count = 16 + 4 * plots.length, n = Math.ceil(count * Math.min(1, (age - 0.13) / 0.19));
      while (b.sent < n) {
        const p = plots[b.sent++ % plots.length], t = rand(0.23, 0.32);
        FXS.spawn(tip, (p.x - tip.x + rand(-0.32, 0.32)) * 1.15 / t, (p.y + 0.1 - tip.y) / t + 8 * t,
          (p.z - tip.z + rand(-0.32, 0.32)) * 1.15 / t, 0x8dcdfc, t + 0.07, 16);
      }
      if (age > 0.4) {
        for (const p of plots) for (let j = 0; j < 5; j++)
          FXS.spawn(_sfx.set(p.x + rand(-0.35, 0.35), p.y + 0.1, p.z + rand(-0.35, 0.35)), rand(-1, 1), rand(0.4, 1.4), rand(-1, 1), 0xbbe4ff, 0.24, 10);
        this.bursts.splice(i, 1);
      }
    }
  }
};
addEventListener('blur', () => WateringCan.cancel());
function releaseHeldFocus() {
  // A hidden window can suspend frames. End a channel or ward immediately
  // instead of waiting for predict() to send its next packet.
  if (!Net.connected || !SH.WEAPONS[Net.you?.equip?.main]?.focus) return;
  if (!Net.lWas && !Net.inp?.blk && !Net.queued.atk && !Net.queued.rel) return;
  Input.lPress = Input.lDown = Input.rDown = false;
  Net.lWas = false;
  delete Net.queued.atk; delete Net.queued.rel;
  send({ t: 'in', seq: ++Net.seq, rel: 1, blk: false });
}
addEventListener('blur', releaseHeldFocus);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseHeldFocus(); });
function playerActions() {
  const c = me(), y = Net.you;
  const helm = Net.ride && Net.mountId && SH.BOATS[Net.chars.get(Net.mountId)?.look?.sp];
  const blocked = !c || !y || G.uiFocus || G.invOpen || Net.deck?.ropeAt != null;
  // Opening a panel, switching hands and taking the helm must also release a held weapon.
  if (Net.lWas && (!Input.lDown || blocked || Build.type || BuildMode.on || helm || !Net.armed || y.equip.main !== Net.holdMain)) {
    queueAction('rel', 1); Net.lWas = false;
  }
  if (blocked) return;
  if (Build.type) { if (Input.lPress) Build.place(); else if (Input.rDown && !BuildMode.on) Build.cancel(); return; }
  if (BuildMode.on || helm) return;
  if (Net.armed && SH.ITEMS[y.equip.main]?.waterCap) return WateringCan.use(c, y);
  // Quick taps can start and finish between frames. The host consumes attack first.
  if (Input.lPress && !Input.lDown) queueAction('rel', 1);
  if (Input.lPress && c.state === 'active' && !y.carry && !Net.armed && !Net.climb && !Net.roll) { setArmedLocal(true); return; }
  if (y.equip.main === 'spyglass' && Net.armed) return;   /* the left button looks through it (see the camera) */
  if (Input.lPress && c.state === 'active' && !y.carry && !Net.climb && !Net.roll) {
    if (y.equip.main === 'staff' && Input.rDown) return;
    if (Input.lDown && SH.WEAPONS[y.equip.main]?.ranged === 'wand') delete Net.queued.rel;
    Net.lWas = Input.lDown; Net.holdMain = y.equip.main;
    queueAction('atk', Input.dir);
    const d0 = c.mainDef; if (d0 && (d0.wtype !== 'melee' || d0.rod)) return;
    if (Net.sta >= 4 && (c.combat.st === 'idle' || c.combat.st === 'block')) {
      const off = c.dualOff();
      if (off && (SH.ITEMS[off]?.assembly || SH.ITEMS[c.equip.main]?.assembly)) {
        c.atkLeft = !c.hasRightHand() || G.time - (c.lastRightT ?? -Infinity) < 2.5;
      }
      const sp = c.atkLeft && off ? SH.WEAPONS[off].speed : d0 ? d0.speed : 1.7;
      c.combat.st = 'windup'; c.combat.dir = Input.dir; c.combat.t = 0; c.combat.dur = 0.3 / sp;
      Net.attackSeq = Net.seq + 1; Net.localAtk = 0.3;
    }
  }
}

/* ================= MAIN LOOP ================= */
let last = performance.now(), acc = 0;
/* build mode: one key puts you in it and you stay in it until you press the key again or Escape. A bar along the bottom has a tab for every kind of
   building; the mouse wheel steps through the pieces of the tab (and on into the next tab), and whichever is chosen hangs as a ghost at the mouse, ready
   to be placed as many times as you like. Click the search box to type a name; clicking a result goes straight back to placing. */
const BuildMode = {
  on: false, tab: 'camp', idx: 0, q: '', searching: false, last: {}, rm: false,
  TABS: [['camp', 'Camp'], ['craft', 'Crafting'], ['power', 'Power'], ['house', 'Houses'], ['log', 'Log'], ['brick', 'Brick'], ['furn', 'Furniture'], ['settle', 'Settlement'], ['light', 'Lights'], ['farm', 'Farming'], ['pens', 'Pens'], ['boats', 'Boats']],
  groupOf(id, b) { return SH.POWER[id] || id === 'plank_pallet' ? 'power' : b.prefab ? 'house' : b.boat || b.piece === 'dock' ? 'boats' : SH.LIGHTS[id] && !b.furn ? 'light' : b.piece === 'pen' ? 'pens' : b.furn && id !== 'chest' ? 'furn' : id === 'town_banner' || id === 'guildstone' || id === 'stockpile' || id === 'bed' ? 'settle' : b.piece === 'plot' ? 'farm' : b.piece ? (b.mat ? 'brick' : 'log') : (SH.FIRES[id] && id !== 'campfire') || b.craftTab ? 'craft' : 'camp'; },
  groups() {
    if (this._g) return this._g;
    const g = {};
    for (const [k] of this.TABS) g[k] = [];
    for (const [id, b] of Object.entries(SH.BUILDS)) if (!b.hidden) g[this.groupOf(id, b)].push(id);
    // Keep the original Camp location and put both pallets together in Power.
    g.power.splice(g.power.indexOf('plank_pallet'), 0, 'log_pallet');
    return (this._g = g);
  },
  list() { const q = this.q.trim().toLowerCase(); if (!q) return this.groups()[this.tab]; const out = []; for (const [k] of this.TABS) for (const id of this.groups()[k]) if (SH.BUILDS[id].name.toLowerCase().includes(q) && !out.includes(id)) out.push(id); return out; },
  toggle(on) {
    on = on === undefined ? !this.on : on; if (on === this.on) return; this.on = on; document.body.classList.toggle('building', on); $('buildBar').classList.toggle('hidden', !on);
    if (!on) { this.searching = false; this.q = ''; $('bbSearch').value = ''; $('bbSearch').blur(); this.rm = false; Build.cancel(); UI.focus(); return; }
    FBar.unpick();
    if (UI.powerId) UI.closePower();
    if (G.invOpen) UI.toggleInv(false); Build.rot = 0; this.rm = false; const L = this.groups()[this.tab]; this.idx = Math.max(0, L.indexOf(this.last[this.tab])); this.pick(L[this.idx], true);
  },
  /* choose a piece: its ghost goes to the mouse */
  pick(id, keepTab) {
    if (!id) { Build.cancel(); return this.render(); } this.rm = false;
    if (!keepTab || this.q) { const b = SH.BUILDS[id], t = this.groupOf(id, b); this.tab = t; this.q = ''; $('bbSearch').value = ''; }
    const L = this.groups()[this.tab]; this.idx = Math.max(0, L.indexOf(id)); this.last[this.tab] = id; Build.start(id, true); this.render();
  },
  /* the wheel: next or previous piece, running on into the neighbouring tab at either end */
  step(d) {
    if (!this.on) return; if (this.q) { const L = this.list(); if (!L.length) return; const i = L.indexOf(Build.type); const id = L[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + L.length) % L.length]; this.last._q = id; Build.start(id, true); this.rm = false; return this.render(); }
    let ti = this.TABS.findIndex(t => t[0] === this.tab), i = this.rm ? (d > 0 ? -1 : this.groups()[this.tab].length) : this.idx; i += d;
    for (let guard = 0; guard < 24; guard++) { const L = this.groups()[this.TABS[ti][0]]; if (i >= 0 && i < L.length) break; if (i < 0) { ti = (ti - 1 + this.TABS.length) % this.TABS.length; i = this.groups()[this.TABS[ti][0]].length - 1; } else { ti = (ti + 1) % this.TABS.length; i = 0; } }
    this.tab = this.TABS[ti][0]; this.pick(this.groups()[this.tab][i], true);
  },
  remove() { this.rm = true; this.q = ''; $('bbSearch').value = ''; Build.startRemove(); this.render(); },
  render() {
    if (!this.on) return; const L = this.list(), cur = this.rm ? null : Build.type, nm = (k, n) => (ITEMS[k] ? ITEMS[k].name : k);
    $('bbTabs').innerHTML = this.TABS.map(([k, t]) => `<span data-bt="${k}" class="${!this.q && !this.rm && k === this.tab ? 'on' : ''}">${t}</span>`).join('') + `<span data-bt="__rm" class="rm ${this.rm ? 'on' : ''}">Remove</span>`;
    $('bbItems').innerHTML = L.length ? L.map(id => `<div class="bi ${id === cur ? 'on' : ''}" data-bi="${id}">${escH(SH.BUILDS[id].name)}${this.q ? `<small>${(this.TABS.find(t => t[0] === this.groupOf(id, SH.BUILDS[id])) || ['', ''])[1]}</small>` : ''}</div>`).join('') : `<div class="none">Nothing called "${escH(this.q)}"</div>`;
    const on = $('bbItems').querySelector('.bi.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (this.rm) { $('bbName').textContent = 'Remove'; $('bbCost').textContent = 'Click one of your own pieces to take it down: half the materials back, everything from an unfinished site'; }
    else if (cur && SH.BUILDS[cur]) { const b = SH.BUILDS[cur]; $('bbName').textContent = b.name; $('bbCost').innerHTML = (b.tool === 'hoe' ? 'needs a hoe' : Object.entries(b.needs || {}).map(([k, n]) => `<span class="${UI.have(k) >= n ? 'ok' : 'no'}">${n} ${escH(nm(k, n))}</span>`).join(' · ')) + (b.desc ? ` — ${escH(b.desc)}` : ''); }
    else { $('bbName').textContent = ''; $('bbCost').textContent = ''; }
    $('bbCost').classList.toggle('powerCost', !!SH.POWER[cur] || cur === 'sawmill' || cur === 'plank_pallet');
    $('bbCost').title = $('bbCost').textContent;
    $('bbHint').innerHTML = this.searching ? 'Type a name, then click a piece (or press Enter for the first) to go back to placing · Esc leaves build mode' : `Wheel: next piece · Click: place · ${Keys.name(Keys.code('draw'))} or Shift+wheel: turn · Alt+wheel: zoom · ${Keys.name(Keys.code('build'))} or Esc: leave build mode`;
  },
  init() {
    const bar = $('buildBar'), inp = $('bbSearch');
    bar.addEventListener('mousedown', e => e.stopPropagation()); bar.addEventListener('contextmenu', e => e.preventDefault());
    bar.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); this.step(Math.sign(e.deltaY || e.deltaX)); }, { passive: false });
    $('bbTabs').addEventListener('click', e => { const t = e.target.closest('span[data-bt]'); if (!t) return; inp.blur(); if (t.dataset.bt === '__rm') return this.remove(); this.q = ''; inp.value = ''; this.tab = t.dataset.bt; const L = this.groups()[this.tab]; this.pick(L[Math.max(0, L.indexOf(this.last[this.tab]))], true); });
    $('bbItems').addEventListener('click', e => { const t = e.target.closest('.bi[data-bi]'); if (!t) return; inp.blur(); this.pick(t.dataset.bi, true); });
    inp.addEventListener('focus', () => { this.searching = true; UI.focus(); this.render(); });
    inp.addEventListener('blur', () => { this.searching = false; UI.focus(); this.render(); });
    inp.addEventListener('input', () => { this.q = inp.value; const L = this.list(); if (this.q.trim() && L.length && !L.includes(Build.type)) { Build.start(L[0], true); this.rm = false; } this.render(); });
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); this.toggle(false); } else if (e.code === 'Enter') { const L = this.list(); inp.blur(); if (L.length) this.pick(L.includes(Build.type) ? Build.type : L[0]); } });
  }
};
/* the console's 'perf test': draws the same view several ways for a couple of seconds each (one kind of thing left out at a time) and
   says what every frame cost, so it shows what the frame time is being spent on */
const PerfTest = {
  on: false, i: 0, t0: 0, last: 0, acc: null, out: [], hid: [], qs: [], ext: null, mark: 0,
  inst(f) { const L = []; scene.traverse(o => { if (o.isInstancedMesh && f(o)) L.push(o); }); return L; },
  isGrass: o => o.geometry === Grass.geo || o.geometry === Grass.fernGeo,
  trees() { const L = []; for (const t in Trees.inst || {}) for (const m of Trees.inst[t] || []) L.push(m); return L; },
  phases() { return [
    ['as it is now', null],
    ['no shadow pass', { on() { PerfTest.noShadow = true; }, off() { PerfTest.noShadow = false; } }],
    ['no grass or ferns', { hide: () => this.inst(this.isGrass) }],
    ['no trees', { hide: () => this.trees() }],
    ['no rocks, plants or building pieces', { hide: () => { const T = new Set(this.trees()); return this.inst(o => !this.isGrass(o) && !T.has(o)); } }],
    ['no creatures or people', { hide: () => { const L = []; for (const e of Net.chars.values()) { const c = e.c; if (!c) continue; if (c.root) L.push(c.root); else for (const k in c.segs || {}) L.push(c.segs[k]); } return L; } }],
    ['no rain or snow', { hide: () => [Weather.rainM, Weather.snowM].filter(Boolean) }],
    ['no water', { hide: () => [Sea.mesh, World.water].filter(Boolean) }],
    ['half resolution', { on() { renderer.setPixelRatio(renderer.getPixelRatio() * 0.5); }, off() { Settings.apply(); } }],
    ['nothing drawn at all', { hide: () => scene.children.filter(o => !o.isLight) }]
  ]; },
  start() {
    if (this.on) return; this.P = this.phases(); this.on = true; this.i = 0; this.out = []; this.acc = null; this.qs = []; this.mark = $('conLog').children.length;
    try { const gl = renderer.getContext(); this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (e) { this.ext = null; }
    const m = me(); UI.conLines([`Sunder ${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'} perf test, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, at ${m ? Math.round(m.pos.x) + ',' + Math.round(m.pos.z) : '?'}`, `Stand still for about ${Math.round(this.P.length * 3)} seconds. The picture will flicker as things are switched off and on.`], true);
    this.begin(performance.now());
  },
  begin(now) { const ph = this.P[this.i][1]; if (ph && ph.on) ph.on(); this.t0 = now; this.last = 0; this.acc = { n: 0, gap: 0, max: 0, parts: {}, gpu: 0, gn: 0, calls: 0, tris: 0, skip: 0 }; },
  /* just before the picture is drawn */
  pre() {
    if (!this.on) return; const ph = this.P[this.i][1]; this.hid.length = 0;
    if (ph && ph.hide) { try { for (const o of ph.hide()) if (o && o.visible) { o.visible = false; this.hid.push(o); } } catch (e) { } }
    if (this.ext) { try { const gl = renderer.getContext(), q = gl.createQuery(); gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.q = q; } catch (e) { this.ext = null; } }
  },
  /* just after: put everything back, and count the frame */
  post(now) {
    if (!this.on) return; for (const o of this.hid) o.visible = true; this.hid.length = 0; const a = this.acc, gl = renderer.getContext();
    if (this.ext && this.q) { try { gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.qs.push({ q: this.q, a }); this.q = null; } catch (e) { this.ext = null; } }
    while (this.qs.length) { const h = this.qs[0]; let ok = false; try { ok = gl.getQueryParameter(h.q, gl.QUERY_RESULT_AVAILABLE); } catch (e) { ok = true; } if (!ok) break; this.qs.shift(); try { if (!gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { h.a.gpu += gl.getQueryParameter(h.q, gl.QUERY_RESULT) / 1e6; h.a.gn++; } gl.deleteQuery(h.q); } catch (e) { } }
    const el = now - this.t0;
    if (el > 900 && a.skip >= 12) { if (this.last) { const g = now - this.last; a.n++; a.gap += g; a.max = Math.max(a.max, g); for (const k in Lag.s) a.parts[k] = (a.parts[k] || 0) + Lag.s[k]; a.calls += renderer.info.render.calls; a.tris += renderer.info.render.triangles; } this.last = now; } else a.skip++;
    if (el > 2900 && a.n >= 5 || el > 9000) { const ph = this.P[this.i][1]; if (ph && ph.off) ph.off(); this.out.push({ name: this.P[this.i][0], a }); this.i++; if (this.i >= this.P.length) return this.finish(); this.begin(now); }
  },
  finish() {
    this.on = false; const L = [], f = v => v.toFixed(1), base = this.out[0].a, n0 = Math.max(1, base.n);
    const row = r => { const a = r.a, n = Math.max(1, a.n), ren = (a.parts.render || 0) / n, rest = Object.entries(a.parts).filter(([k]) => k !== 'render').reduce((q, [, v]) => q + v, 0) / n;
      return `  ${r.name}: frame ${f(a.gap / n)} ms (worst ${a.max.toFixed(0)}) · drawing ${f(ren)} ms on the processor${a.gn ? ', ' + f(a.gpu / a.gn) + ' ms on the graphics card' : ''} · everything else ${f(rest)} ms · ${Math.round(a.calls / n)} draws, ${Math.round(a.tris / n)} triangles`; };
    for (const r of this.out) L.push(row(r));
    L.push('  where the time goes before drawing, as it is now: ' + (Object.entries(base.parts).filter(([k, v]) => k !== 'render' && v / n0 >= 0.05).sort((x, y) => y[1] - x[1]).map(([k, v]) => k + ' ' + (v / n0).toFixed(2)).join(', ') || 'nothing measurable') + ' ms');
    try { const gl = renderer.getContext(), di = gl.getExtension('WEBGL_debug_renderer_info'), sz = renderer.getSize(new THREE.Vector2()); let objs = 0, vis = 0, cast = 0; scene.traverse(o => { objs++; if (o.isMesh) { vis++; if (o.castShadow) cast++; } });
      L.push(`  ${di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : 'card unknown'} · ${sz.x}×${sz.y} at pixel ratio ${renderer.getPixelRatio().toFixed(2)} · settings: detail ${Settings.d.gfx}, water ${Settings.d.water}, scale ${Settings.d.scale}% · screen refresh about ${Math.round(1000 / Math.max(1, this.out[this.out.length - 1].a.gap / Math.max(1, this.out[this.out.length - 1].a.n)))} a second · ${objs} objects in the scene, ${vis} meshes, ${cast} casting shadows, ${Park.children.length} far things put away, ${Net.chars.size} creatures known` + (this.ext ? '' : ' · this graphics driver gives no card timings')); } catch (e) { }
    UI.conLines(L, true); setTimeout(() => UI.conCopy(this.mark), 0);
  }
};
/* hitch recorder: what each frame spent its time on; the console's 'perf' prints the slow ones */
const Lag = {
  t: 0, s: {}, prev: null, rec: [], msg: 0, last: 0, n: 0, sum: 0, worst: 0, sn: 0, sb: 0, smax: 0, big: 0, bigT: '',
  gaps: [], busy: 0, busy0: 0, gmax: 0, snapGap(ms, srv) { const b = this.gmax; this.gmax = 0; this.busy0 = this.busy; if (ms > 250) { this.gaps.push({ at: (performance.now() / 1000).toFixed(0), ms: Math.round(ms), srv: Math.round(srv), busy: Math.round(b) }); if (this.gaps.length > 10) this.gaps.shift(); } },
  begin(now) { const gap = this.last ? now - this.last : 0; this.last = now; if (gap > this.gmax) this.gmax = gap; if (gap) { this.n++; this.sum += gap; this.worst = Math.max(this.worst, gap); }
    if (gap > 24 && this.prev && this.n > 300) { this.slowN = (this.slowN || 0) + 1; const SB = this.slowBy || (this.slowBy = {}); let bk = 'nothing the game measured (graphics driver, memory clean-up or another program)', bv = 6; for (const k in this.prev) if (this.prev[k] > bv) { bv = this.prev[k]; bk = k; } if (this.msg > bv) bk = 'handling server messages'; SB[bk] = (SB[bk] || 0) + 1; }
    { const I = renderer.info || {}, pn = I.programs ? I.programs.length : 0, tx = I.memory ? I.memory.textures : 0, ge = I.memory ? I.memory.geometries : 0; this.dNew = { sh: pn - (this.pn0 || pn), tx: tx - (this.tx0 || tx), ge: ge - (this.ge0 || ge) }; this.pn0 = pn; this.tx0 = tx; this.ge0 = ge; if (!this.bgHook) { this.bgHook = true; const mark = () => { this.bgAt = performance.now(); }; document.addEventListener('visibilitychange', mark); window.addEventListener('blur', mark); window.addEventListener('focus', mark); } }
    const bg = gap > 60 && (document.hidden || (this.bgAt || 0) > now - gap - 50) ? (document.hidden || this.wasHidden ? 'hidden' : 'unfocused') : ''; this.wasHidden = document.hidden;
    if (gap > 60 && this.prev) { this.rec.push({ bg, nw: this.dNew, at: (now / 1000).toFixed(0), gap: Math.round(gap), parts: this.prev, msg: Math.round(this.msg), calls: renderer.info && renderer.info.render ? renderer.info.render.calls : 0, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0 }); if (this.rec.length > 12) this.rec.shift(); }
    this.prev = this.s; this.s = {}; this.msg = 0; this.t = performance.now(); },
  mark(k) { const t = performance.now(), d = t - this.t; this.s[k] = (this.s[k] || 0) + d; this.busy += d; this.t = t; },
  report() {
    const L = [`client: ${this.n} frames, avg ${(this.sum / Math.max(1, this.n)).toFixed(1)} ms, worst ${this.worst.toFixed(0)} ms, ${renderer.info && renderer.info.render ? renderer.info.render.calls : '?'} draw calls, ${renderer.info && renderer.info.render ? renderer.info.render.triangles : '?'} triangles` + (performance.memory ? `, js heap ${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : '')];
    for (const r of this.rec.slice(-8)) { const parts = Object.entries(r.parts).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v.toFixed(0)).join(', '); const known = Object.values(r.parts).reduce((a, b) => a + b, 0) + r.msg; L.push(`  hitch ${r.gap} ms: ${parts || 'nothing measured'}${r.msg ? ', network ' + r.msg : ''}, unaccounted ${Math.max(0, r.gap - known).toFixed(0)} (graphics card or garbage collection) · ${r.calls} draws, heap ${r.heap} MB` + (r.bg === 'hidden' ? ' · THE WINDOW WAS MINIMISED OR HIDDEN (not a real freeze)' : r.bg ? ' · the window lost or gained focus during this (alt-tab)' : '') + (r.nw && r.nw.sh > 0 ? ` · ${r.nw.sh} new shader${r.nw.sh > 1 ? 's' : ''} compiled just before` : '') + (r.nw && r.nw.tx > 3 ? ` · ${r.nw.tx} new textures` : '') + (r.nw && r.nw.ge > 20 ? ` · ${r.nw.ge} new models` : '')); }
    if (!this.rec.length) L.push('  no frames over 60 ms since the last check');
    L.push(`skipped frames (over 24 ms): ${this.slowN || 0} of ${this.n}` + (this.slowN ? '; biggest cost in each: ' + Object.entries(this.slowBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + ' ' + k).join(', ') : ''));
    try { const out = [], seen = new Set(), sz = v => Array.isArray(v) ? v.length : v instanceof Map || v instanceof Set ? v.size : -1;   // what is holding memory: the biggest lists the game keeps
      for (const [n, o] of [['Net', Net], ['Trees', Trees], ['Rocks', Rocks], ['Plants', Plants], ['Items', Items], ['Structs', Structs], ['Chunks', Chunks], ['World', World], ['Lag', Lag], ['Explore', Explore], ['Towers', Towers], ['Critters', Critters], ['Fish', Fish], ['Decals', Decals], ['Blood', Blood], ['Debris', Debris], ['Shots', Shots], ['Weather', Weather], ['Flames', Flames], ['Social', Social], ['UI', UI], ['G', G], ['Nums', Nums]]) { if (!o || typeof o !== 'object') continue;
        for (const k of Object.keys(o)) { const v = o[k], s = sz(v); if (s >= 300) out.push([n + '.' + k, s]); else if (v && typeof v === 'object' && !v.isObject3D && !seen.has(v)) { seen.add(v); const ks = Object.keys(v); if (ks.length < 60) for (const k2 of ks) { const s2 = sz(v[k2]); if (s2 >= 300) out.push([n + '.' + k + '.' + k2, s2]); } } } }
      out.sort((a, b) => b[1] - a[1]); L.push(`memory: heap ${performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : '?'} MB, scene objects ${scene.children.length}, geometries ${renderer.info.memory.geometries}, textures ${renderer.info.memory.textures}, models ${Net.chars.size} of ${Net.chars.size + Net.looks.size} creatures; biggest lists: ` + out.slice(0, 12).map(q => q[0] + ' ' + q[1]).join(', ')); } catch (e) { L.push('memory: could not be read (' + e.message + ')'); }
    if (this.errs) { L.push(`errors while handling server messages: ${this.errs}; last: ${this.lastErr}`); this.errs = 0; }
    try { const gl = renderer.getContext(), di = gl.getExtension('WEBGL_debug_renderer_info'), sz = renderer.getDrawingBufferSize(new THREE.Vector2()); let lights = 0, shad = 0; scene.traverse(o => { if (o.isLight && o.visible && o.intensity > 0 && !o.isAmbientLight && !o.isHemisphereLight) { lights++; if (o.castShadow) shad++; } });
      L.push(`graphics: ${di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : 'card unknown'}; drawing ${sz.x}×${sz.y} (window ${innerWidth}×${innerHeight}, pixel ratio ${renderer.getPixelRatio().toFixed(2)}); lights on ${lights}, casting shadows ${shad}, shadows ${renderer.shadowMap.enabled ? 'on' : 'off'}; shader programs ${renderer.info.programs ? renderer.info.programs.length : '?'}`); } catch (e) { L.push('graphics: could not be read'); }
    if (this.rtN) { L.push(`round trip to the server and back: ${Math.round(this.rtSum / this.rtN)} ms on average, worst ${Math.round(this.rtMax)} ms, over 400 ms ${this.rtBad || 0} times out of ${this.rtN}`); this.rtN = this.rtSum = this.rtMax = this.rtBad = 0; }
    L.push(`second connection: ${Net.ws2 && Net.ws2.readyState === 1 ? 'open' : 'not open'}; it delivered ${this.s2n || 0} updates before the main one did`); this.s2n = 0;
    if (this.sn) L.push(`updates from the server: ${this.sn}, ${Math.round(this.sb / this.sn)} bytes each on average before squeezing, largest ${this.smax}; biggest other message: ${this.bigT || 'none'} ${this.big} bytes`); this.sn = this.sb = this.smax = this.big = 0; this.bigT = '';
    if (this.gaps.length) { L.push(`server updates arrived late ${this.gaps.length} times:`); for (const g of this.gaps.slice(-6)) L.push(`  ${g.ms} ms with no update (the server sent the next one ${g.srv} ms after the last; this PC's longest frame in that time was ${g.busy} ms` + (g.srv > g.ms * 0.7 ? ': the server itself paused)' : g.busy > g.ms * 0.6 ? ': this PC froze for a frame and could not read them)' : ': the server sent them on time and this PC was running, so the connection held them back, most likely a lost packet being sent again)')); } else L.push('  no late server updates since the last check');
    this.gaps = [];
    this.rec = []; this.n = 0; this.sum = 0; this.worst = 0; return L;
  }
};
function frame(now) {
  try { LightBudget.tick(); if (((frame.n = (frame.n || 0) + 1) & 7) === 0) pinPrograms(); } catch (e) { }
  requestAnimationFrame(frame); Lag.begin(performance.now());
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  let h = 12;
  if (Net.connected) {
    G.time += dt; if (!G.uiFocus) updateDir(dt);
    stepSleep(dt); for (const e of Net.chars.values()) if (!e.asleep) for (const n of JOINTS) e.c.prevJ[n].copy(e.c.joints[n]);
    if (Net.rHold > 0) { if (Input.keys.KeyR && !G.uiFocus && !Build.type) { Net.rHold += dt; if (Net.rHold >= 1) { setArmedLocal(!Net.armed); Net.rHold = 0; } } else Net.rHold = 0; }
    if (!Net.armed || !SH.ITEMS[Net.you?.equip?.main]?.waterCap || G.uiFocus || G.invOpen || Build.type || BuildMode.on || !me()) WateringCan.cancel();
    playerActions(); predict(dt); interpolate(); deckPlace(); Sea.ride(); Lag.mark('net');
    if (WateringCan.bursts.length) WateringCan.spray();
    for (const e of Net.chars.values()) if (!e.asleep) e.c.netUpdate(dt);
    acc += dt; let n = 0;
    while (acc >= RAG_H && n < 4) { for (const e of Net.chars.values()) if (e.c.rag && !e.c.gone && !e.asleep) e.c.rag.step(); for (const g of G.gibs) g.rag.step(); acc -= RAG_H; n++; }
    if (n >= 4) acc = 0;
    for (const e of Net.chars.values()) { if (e.asleep) continue; e.c.syncJoints(); }
    for (const g of G.gibs) g.update(dt); while (G.gibs.length > 70) G.gibs.shift().dispose();
    if (G.gibs.some(g => g.age > GIB_LIFE)) G.gibs = G.gibs.filter(g => { if (g.age <= GIB_LIFE) return true; g.dispose(); return false; }); Lag.mark('animation');
    Lane.tick(); Pets.tick(); Alch.tick(); Chunks.pump(2.5); Lag.mark('loading'); Pens.update(dt); TowerFade.update(dt); if (UI.storeId && (UI._stT = (UI._stT || 0) + dt) > 1) { UI._stT = 0; UI.renderStore(); } Aim.update(dt); Nums.update(dt); Pings.update(dt); PostTags.update(); Shop.update(); Dungeons.update(dt); Blood.update(dt); FXB.update(dt); FXS.update(dt); Smoke.update(dt); Debris.update(dt); Decals.update(dt); Items.step(dt); Trees.step(dt); Structs.step(dt); Tele.step(dt); Build.update(); UI.tickFire(dt); Town.update(dt); Camps.update(dt); Shots.step(dt); fxStep(dt); { const mc = me(); if (mc) { Trees.updateFade(mc.pos.x, mc.pos.z, dt); World.stepChunks(mc.pos.x, mc.pos.z); Explore.step(mc.pos.x, mc.pos.z); Trees.pack(mc.pos.x, mc.pos.z, dt); Guild.tick(); Plants.pack(mc.pos.x, mc.pos.z, dt); Litter.pack(mc.pos.x, mc.pos.z, dt); } } Music.step(dt); Amb.step(dt); Lag.mark('world');
    UI.tickCraft(dt);
    UI.tickPower(dt);
    // keep the number of corpses bounded on the client
    const dead = [...Net.chars.values()].filter(e => !e.c.alive && e.id !== Net.myId); if (dead.length > 45) removeChar(dead.sort((a, b) => b.c.deadT - a.c.deadT)[0].id);
    for (const e of Net.chars.values()) {
      if (e.asleep) continue; const c = e.c; c.orient();
      if (e.look.team === 'bandit' && c.weaponObj) {
        const mc = me(); const show = c.alive && c.state === 'active' && c.combat.st === 'windup' && mc && c.pos.distanceTo(mc.pos) < 14;
        if (show) { if (!c.tele) { c.tele = new THREE.Sprite(TELE.left); c.tele.scale.set(0.55, 0.55, 0.55); c.tele.renderOrder = 5; scene.add(c.tele); } c.tele.material = TELE[MIRROR[c.combat.dir]]; c.tele.visible = true; c.tele.position.copy(c.joints.headTop).y += 0.75; }
        else if (c.tele) c.tele.visible = false;
      }
      if (c.tag) c.tag.visible = c.alive && !(c.hiddenFx && !c.isPlayer);   // a vanished character's name goes with them
      if (c.charging > 0.3 && c.weaponObj && Math.random() < 0.3) {
        const off = c.atkLeft && c.bladeDirL && c.dualOff();
        FXS.spawn(_sfx.copy(off ? c.joints.haL : c.joints.haR).addScaledVector(off ? c.bladeDirL : c.bladeDir, (off ? c.offDef.reach : c.reach) * 0.9), rand(-0.3, 0.3), rand(0, 0.6), rand(-0.3, 0.3), 0xffe0a0, 0.25);
      }
    }
    MagicFx.tick(dt);
    for (const g of G.gibs) g.sync(); Fish.update(dt); Lag.mark('bodies');
    if (Preload.entering && G.player) G.camTarget.copy(G.player.pos).setY(G.player.gyS || 0);
    Weather.update(dt); h = applyDayNight(); Sea.update(); Grass.update(dt); Structs.pulse(); Ways.tick(dt); Critters.update(dt); if (GFX.uSnow.value > 0.01 && (G.nsT = (G.nsT || 0) + dt) > 0.5) { G.nsT = 0; for (const e of Net.chars.values()) { const c = e.c; if (SH.BOATS[c.sp]) continue; if (c.root) GX.noSnow(c.root); else for (const k in c.segs) GX.noSnow(c.segs[k]); } } MoonGlint.update(dt); Lights.update(); Lag.mark('lights');
  }
  flashT = Math.max(0, flashT - dt * 1.5); $('flash').style.opacity = flashT;
  updateCamera(dt); updateHUD(dt, h); Lag.mark('hud');
  if (G.camTarget) { Far.step(G.camTarget.x, G.camTarget.z); Far.cull(camera); }
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = !PerfTest.noShadow && (Preload.entering || ((G.shN = (G.shN || 0) + 1) & 1) === 0);   // shadows are redrawn every other frame: the picture keeps the last ones in between
  // Full-screen progression panels own the view. Keep network, combat and the
  // simulation running without submitting a hidden 3D scene behind every flip.
  const covered = Level.open || Galaxy.open || $('sd-modal')?.open || $('grimoire')?.open;
  if (Net.connected && (!Preload.entering || Preload.positioned()) && (!covered || Preload.busy)) {
    PerfTest.pre(); renderWorld(); Preload.presented(); Lag.mark('render'); PerfTest.post(now);
    if (G.invOpen) { renderDoll(dt); Lag.mark('bag'); }
  }
  Input.lPress = false; Input.rPress = false; Input.pressed = {}; Input.wheel = 0;
}

/* ================= INIT ================= */
// The environment layer registers the existing town and forts at window load.
// Seed-specific terrain is generated later when the server welcomes the player.
World.build();
UI.init(); BuildMode.init();
Settings.load(); Menu.init(); Hotbar.load(); Hotbar.build();
camera.position.set(0, 14, 9); camera.lookAt(0, 0, 0);
requestAnimationFrame(frame);

$('invSort').onclick = () => send({ t: 'inv', op: 'sort' });
$('invStack').onclick = () => send({ t: 'inv', op: 'qstack', keep: Hotbar.slots.filter(Boolean) });
cvs.addEventListener('mousedown', e => { if (e.button === 1 && Net.connected) { e.preventDefault(); const w = mouseWorld(); if (w) Pings.send(w.x, w.z); } });
{ // map: wheel or +/- to zoom (kept for the session), drag to look around, click to ping
  const cv = $('mapCanvas'); let drag = null;
  cv.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); Social.zoomMap(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  cv.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY, px: Social.mapPan.x, pz: Social.mapPan.z, moved: 0 }; });
  addEventListener('mousemove', e => { if (!drag) return; const r = cv.getBoundingClientRect(), V = Social.mapView(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); if (Social.mapZoom > 1 && drag.moved > 4) { Social.mapPan.x = drag.px - dx / r.width * V.span; Social.mapPan.z = drag.pz - dy / r.height * V.span; Social.drawMap(); } });
  addEventListener('mouseup', () => { setTimeout(() => { drag = null; }, 0); });
  cv.addEventListener('click', e => { if (drag && drag.moved > 4) return; const r = cv.getBoundingClientRect(), V = Social.mapView(); const px = (e.clientX - r.left) / r.width, pz = (e.clientY - r.top) / r.height; Pings.send(V.x0 + px * V.span, V.z0 + pz * V.span); });
  $('mapZin').onclick = () => Social.zoomMap(1); $('mapZout').onclick = () => Social.zoomMap(-1);
}

/* the Esc menu's two pages: settings, and the key bindings on a page of their own */
{ const tabs = document.querySelectorAll('#mTabs button'); const show = k => { tabs.forEach(b => b.classList.toggle('on', b.dataset.tab === k)); $('mPageSet').classList.toggle('hidden', k !== 'set'); $('mPageKeys').classList.toggle('hidden', k !== 'keys'); }; tabs.forEach(b => b.addEventListener('click', () => show(b.dataset.tab))); if (tabs.length) show('set'); }

/* ---------- waystones: which ones you know, the travel list, and the light in the gates you have woken ---------- */
const Ways = {
  t: 0,
  list() { return (Net.you && Net.you.ways) || []; },
  known(s) { const k = s.type === 'waystone' ? s.wkey : 'g' + s.id; return this.list().some(w => w[0] === k); },
  tick(dt) { this.t += dt; if (this.t < 0.5) return; this.t = 0; const K = new Set(this.list().map(w => w[0])); for (const s of Structs.map.values()) { const u = s.obj && s.obj.userData; if (u && u.wayFilm) u.wayFilm.visible = K.has(u.wayKey); } },
  open(m) { const p = $('wayPanel'); this.at = m.at; p.classList.remove('hidden'); G.uiFocus = true;
    $('wayBody').innerHTML = `<div class="note">You stand at <b>${m.here}</b>. A crossing burns incorporeal essence: one for every 500 m. You carry <b>${m.fuel}</b>.</div>` + (m.list.length ? m.list.map(w => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:5px 0;border-top:1px solid rgba(255,255,255,.08)"><span>${w.wild ? '◈' : '⚑'} ${w.name}</span><button class="mini" data-way="${w.k}" ${m.fuel < w.cost ? 'disabled' : ''}>Go · ${w.cost} essence</button></div>`).join('') : '<div class="note">You know no other waystone yet. Wake the old ones you find in the wild, or raise a guildstone into one.</div>'); },
  close() { $('wayPanel').classList.add('hidden'); UI.focus(); },
  fx(e) { const p = new V3(e.x, GH(e.x, e.z) + 1.4, e.z); for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = 0.9 + Math.random() * 0.4; FXB.spawn(_sfx.set(p.x + Math.sin(a) * r, p.y + Math.cos(a) * r * 0.9, p.z), rand(-0.6, 0.6), rand(0.2, 1.6), rand(-0.6, 0.6), pick([0x7fd8ff, 0xb8e8ff, 0x9fb8ff]), rand(0.5, 1.1), -0.6); } if (SFX.noise) SFX.noise({ dur: 0.9, f: 300, f2: 1800, q: 2, v: 0.2, type: 'bandpass', pos: p }); }
};
$('wayPanel').addEventListener('click', e => { const b = e.target.closest('button[data-way]'); if (b) { send({ t: 'way', at: Ways.at, to: b.dataset.way }); Ways.close(); } else if (e.target.id === 'wayClose') Ways.close(); });
