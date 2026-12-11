
/* ================= THE LANE (battleground instance) ================= */
const Lane = {
  g: null, side: '', backAt: 0,
  in(p) { return !!p && SH.inMoba(p.x, p.z); },
  /* the field: grass, the worn lane down the middle, the trampled ground of each castle, and a dark hedge round the edge */
  ensure() {
    if (this.g) return; const M = SH.MOBA, W = M.len + 60, D = (M.half + 30) * 2, g = new THREE.Group();
    /* small tiling textures keep the ground sharp underfoot: speckled grass, darker jungle floor, worn earth */
    const tile = (base, spots, m) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) { const u = Math.random() * 256, v = Math.random() * 256, r = 1 + Math.random() * 3.5; x.fillStyle = spots[i % spots.length]; for (const [du, dv] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { x.beginPath(); x.arc(u + du, v + dv, r, 0, 6.3); x.fill(); } }
      const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(m[0], m[1]); t.anisotropy = 4; return new THREE.MeshLambertMaterial({ map: t }); };
    const flat = (geo, mat, cx, cz, dy) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(cx, M.y - 0.03 + dy, cz); m.receiveShadow = true; g.add(m); return m; };
    const cxm = M.x0 + M.len / 2, jw = M.half + 30 - (M.lane + 4), earth = ['rgba(120,100,68,0.6)', 'rgba(150,128,92,0.5)', 'rgba(104,88,60,0.5)', 'rgba(96,120,64,0.25)'];
    flat(new THREE.PlaneGeometry(W, D), tile('#4f8a3c', ['rgba(70,120,50,0.55)', 'rgba(100,150,70,0.4)', 'rgba(58,104,44,0.5)', 'rgba(128,160,84,0.3)'], [W / 6, D / 6]), cxm, 0, 0);
    for (const sgn of [-1, 1]) flat(new THREE.PlaneGeometry(W, jw), tile('#3c6e30', ['rgba(40,84,36,0.6)', 'rgba(64,104,48,0.45)', 'rgba(30,66,30,0.5)', 'rgba(84,76,48,0.3)'], [W / 6, jw / 6]), cxm, sgn * (M.lane + 4 + jw / 2), 0.004);
    flat(new THREE.PlaneGeometry(M.castle.B.x - M.castle.A.x, M.lane * 1.2), tile('#8a7350', earth, [(M.castle.B.x - M.castle.A.x) / 5, M.lane * 1.2 / 5]), cxm, 0, 0.008);
    for (const sd of ['A', 'B']) { flat(new THREE.CircleGeometry(13, 40), tile('#8a7350', earth, [5, 5]), M.castle[sd].x, 0, 0.012); const ring = new THREE.Mesh(new THREE.RingGeometry(14.2, 15, 48), new THREE.MeshBasicMaterial({ color: sd === 'A' ? 0x4a7ad8 : 0xd0483c, transparent: true, opacity: 0.7 })); ring.rotation.x = -Math.PI / 2; ring.position.set(M.castle[sd].x, M.y - 0.012, 0); g.add(ring); }
    for (const t of M.towers) flat(new THREE.CircleGeometry(4.5, 24), tile('#7d6a4c', earth, [2, 2]), t.x, t.z, 0.012);
    for (const c of M.camps) { flat(new THREE.CircleGeometry(c.big ? 8 : 5.5, 32), tile(c.big ? '#6e5a44' : '#74684a', earth, [c.big ? 3 : 2, c.big ? 3 : 2]), c.x, c.z, 0.012); if (c.big) { const ring = new THREE.Mesh(new THREE.RingGeometry(8, 8.6, 40), new THREE.MeshBasicMaterial({ color: 0xe8c040, transparent: true, opacity: 0.6 })); ring.rotation.x = -Math.PI / 2; ring.position.set(c.x, M.y - 0.012, c.z); g.add(ring); } }
    const hm = new THREE.MeshLambertMaterial({ color: 0x24421f }), wall = (cx, cz, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), hm); m.position.set(cx, M.y + 2.5, cz); g.add(m); };
    wall(M.x0 + M.len / 2, -M.half - 1.5, M.len + 6, 3); wall(M.x0 + M.len / 2, M.half + 1.5, M.len + 6, 3); wall(M.x0 - 1.5, 0, 3, M.half * 2 + 6); wall(M.x0 + M.len + 1.5, 0, 3, M.half * 2 + 6);
    scene.add(g); this.g = g;
  },
  /* each frame: the field is only there while you are, and you cannot walk off it */
  tick() {
    const c = me(), on = this.in(c && c.pos); if (on) { this.ensure(); const M = SH.MOBA, p = c.pos; p.x = clamp(p.x, M.x0 + 0.6, M.x0 + M.len - 0.6); p.z = clamp(p.z, -M.half + 0.6, M.half - 0.6); }
    if (this.g) this.g.visible = on;
    if (this.side && (this.uiT = (this.uiT || 0) + 1) % 30 === 0) this.ui();
    if (this.backAt) { const left = Math.ceil((this.backAt - performance.now()) / 1000), b = $('respawnBtn'); if (left > 0) b.textContent = `BACK AT THE CASTLE IN ${left} s`; else { this.backAt = 0; b.textContent = 'WAKE UP AGAIN (R)'; if (Net.you && Net.you.dead) send({ t: 'respawn' }); } }
  },
  /* the server says we have joined or left a match, or the score has changed */
  set(m) { const was = this.side; this.side = m.on ? m.side : ''; this.st = m.on ? m : null; this.t0At = performance.now(); if (was !== this.side) { this.backAt = 0; $('respawnBtn').textContent = 'WAKE UP AGAIN (R)'; } this.ui(); },
  /* the match's own bits of screen: the score in the top right corner, and above the hotbar the abilities a point can be spent on */
  ui() {
    if (!this.hud) { const h = this.hud = document.createElement('div'); h.style.cssText = 'position:fixed;top:92px;right:18px;z-index:20;padding:7px 12px;border-radius:6px;background:rgba(18,16,12,0.82);border:1px solid rgba(232,200,120,0.35);color:#e8e0cc;font:600 13px/1.5 Georgia,serif;text-align:right;pointer-events:none'; document.body.appendChild(h);
      const u = this.up = document.createElement('div'); u.style.cssText = 'position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:20;display:flex;gap:6px;align-items:stretch'; document.body.appendChild(u);
      u.addEventListener('mousedown', e => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); e.stopPropagation(); send({ t: 'mspend', i: +b.dataset.i }); } }); }
    const on = !!this.side, st = this.st, p = typeof Level !== 'undefined' && Level.p, P = on && p && p.moba; this.hud.style.display = on ? 'block' : 'none'; this.up.style.display = P && P.pts > 0 && $('shopPanel').classList.contains('hidden') ? 'flex' : 'none'; if (!on) return;
    const t = Math.max(0, st.t0 || 0) + (this.t0At ? (performance.now() - this.t0At) / 1000 : 0), mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, '0');
    this.hud.innerHTML = `<span style="color:${this.side === 'A' ? '#7ab0ff' : '#ff7a6a'}">Team ${escH(st.name || '')}</span> · ${mm}:${ss}<br><span style="color:#f0d060">${st.gold || 0} gold</span> · ${st.k || 0} kill${st.k === 1 ? '' : 's'} · ${st.d || 0} death${st.d === 1 ? '' : 's'}`;
    if (!P || P.pts <= 0 || this.up.style.display === 'none') return; const keys = 'ZXTYU';
    this.up.innerHTML = `<div style="align-self:center;color:#f0d060;font:700 13px Georgia,serif;margin-right:4px;text-shadow:0 1px 2px #000">${P.pts} point${P.pts === 1 ? '' : 's'}:</div>` + P.kit.map((id, i) => { const A = SH.ABIL[id], r = P.rank[id] || 0, need = r < 4 ? SH.mobaGate(i, r) : 0, ok = r < 4 && p.lvl >= need;
      return `<div data-i="${i}" title="${escH(A.desc || '')}" style="cursor:${ok ? 'pointer' : 'default'};opacity:${ok ? 1 : 0.5};min-width:104px;padding:5px 8px;border-radius:6px;background:rgba(24,20,14,0.9);border:1px solid ${ok ? '#e8c878' : 'rgba(232,200,120,0.25)'};color:#e8e0cc;font:12px/1.35 Georgia,serif;text-align:center"><b>${A.ico || ''} ${escH(A.name)}</b>${i === 4 ? ' ★' : ''}<br><span style="letter-spacing:2px;color:#f0d060">${'●'.repeat(r)}${'○'.repeat(4 - r)}</span><br><span style="color:#b8b0a0">${r >= 4 ? 'full' : ok ? (r ? 'raise' : 'learn') + ' · Ctrl+' + (i + 1) + ' · ' + keys[i] : 'needs level ' + need}</span></div>`; }).join('');
  },
  died(wait) { this.backAt = performance.now() + wait * 1000; },
  tag(e) { const s = e.look.sd; return s ? (s === 'A' ? '#7ab0ff' : '#ff7a6a') : null; }
};
