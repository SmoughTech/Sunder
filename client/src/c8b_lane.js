
/* ================= THE LANE (battleground instance) ================= */
const Lane = {
  g: null, side: '', backAt: 0,
  in(p) { return !!p && SH.inMoba(p.x, p.z); },
  /* the land itself (ground, grass, trees, boulders) is drawn by the same code as the rest of the world, from the lane's own terrain. What is added here:
     the rock walls made solid, and a painted ring on the ground round each castle and the Champion's pit. */
  ensure() {
    if (this.g) return; const M = SH.MOBA, g = new THREE.Group();
    const ring = (x, z, r0, r1, col) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, M.y + 0.05, z); m.renderOrder = 2; g.add(m); };
    ring(M.castle.A.x, 0, 12.6, 13.2, 0x4a7ad8); ring(M.castle.B.x, 0, 12.6, 13.2, 0xd0483c); for (const c of M.camps) if (c.big) ring(c.x, c.z, 8.2, 8.7, 0xe8c040);
    /* a ring on the ground round each tower at the reach of its archers (24 m), laid over the lie of the land. Enemy towers show red, and brighter once you are inside; your own show faint blue. */
    this.rings = M.towers.map(tw => { const N = 120, R = 24, pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (const r of [R - 0.15, R + 0.15]) { const x = tw.x + Math.cos(a) * r, z = tw.z + Math.sin(a) * r; pos.push(x, SH.terrainH(x, z) + 0.09, z); } if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; m.frustumCulled = false; g.add(m); return { tw, m }; });
    scene.add(g); this.g = g; this.cols = [];
  },
  /* which rings to show: only towers still standing; and say so when you step into an enemy tower's reach */
  reach(c) {
    if (!this.rings) return; let inside = null;
    for (const q of this.rings) { let up = false; for (const s of Structs.map.values()) if (s.type === 'claim_tower' && s.built && Math.abs(s.x - q.tw.x) < 1 && Math.abs(s.z - q.tw.z) < 1) { up = true; break; }
      const foe = !!this.side && q.tw.side !== this.side, d = Math.hypot(c.pos.x - q.tw.x, c.pos.z - q.tw.z), near = d < 60; q.m.visible = up && near; if (!q.m.visible) continue;
      const inR = d < 24; q.m.material.color.setHex(foe ? 0xff4a3a : 0x5a90ff); q.m.material.opacity = foe ? (inR ? 0.85 : 0.45) : 0.22; if (foe && inR) inside = q; }
    if (!this.warn) { const w = this.warn = document.createElement('div'); w.textContent = '⚠ In reach of an enemy tower'; w.style.cssText = 'position:fixed;left:50%;top:118px;transform:translateX(-50%);z-index:20;padding:4px 12px;border-radius:5px;background:rgba(90,18,12,0.85);border:1px solid #ff6a5a;color:#ffd8d0;font:700 13px Georgia,serif;pointer-events:none;display:none'; document.body.appendChild(w); }
    this.warn.style.display = inside ? 'block' : 'none';
  },
  solid(on) { if (on === !!this.walled) return; this.walled = on; if (on) { const M = SH.MOBA; for (const w of M.walls.concat(M.rim)) this.cols.push(Col.addBox({ x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, y0: M.y - 1, h: 12 })); } else { for (const o of this.cols) Col.removeBox(o); this.cols = []; } },
  /* each frame: the field is only there while you are, and you cannot walk off it */
  tick() {
    const c = me(), on = this.in(c && c.pos); if (on) { this.ensure(); const M = SH.MOBA, p = c.pos; p.x = clamp(p.x, M.x0 + 2.6, M.x0 + M.len - 2.6); p.z = clamp(p.z, -M.half + 2.6, M.half - 2.6); }
    if (this.g) { this.g.visible = on; this.solid(on); if (on) this.reach(c); else if (this.warn) this.warn.style.display = 'none'; } if (on && typeof Dungeons !== 'undefined' && Dungeons.dark) Dungeons.dark.visible = false; else if (!on && typeof Dungeons !== 'undefined' && Dungeons.dark) Dungeons.dark.visible = true;
    if (this.side && (this.uiT = (this.uiT || 0) + 1) % 30 === 0) this.ui();
    if ((this.dT = (this.dT || 0) + 1) % 30 === 0 && (this.open || !this.btn || (this.q && this.q.found))) this.draw();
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
  /* ---- the Instances window (O): pick a class, queue, answer the call, leave ---- */
  q: null, cls: '', open: false,
  panel() {
    if (this.win) return this.win; const w = this.win = document.createElement('div');
    w.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;width:460px;max-width:92vw;padding:16px 18px;border-radius:8px;background:rgba(20,17,12,0.96);border:1px solid rgba(232,200,120,0.5);color:#e8e0cc;font:14px/1.45 Georgia,serif;display:none;box-shadow:0 8px 40px rgba(0,0,0,0.6)'; document.body.appendChild(w);
    w.addEventListener('mousedown', e => { e.stopPropagation(); const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'x') return this.toggle(false); if (a === 'cls') { this.cls = b.dataset.c; return this.draw(); } if (a === 'ok') { this.res = null; return this.draw(); }
      send({ t: 'lane', op: a, cls: this.cls }); });
    const b = this.btn = document.createElement('div'); b.textContent = '⚔ Instances (O)'; b.style.cssText = 'position:fixed;left:18px;top:92px;z-index:19;padding:4px 10px;border-radius:5px;background:rgba(18,16,12,0.8);border:1px solid rgba(232,200,120,0.35);color:#e8d8a8;font:600 12px Georgia,serif;cursor:pointer'; b.addEventListener('mousedown', e => { e.stopPropagation(); this.toggle(); }); document.body.appendChild(b);
    return w;
  },
  toggle(on) { this.panel(); this.open = on == null ? !this.open : on; if (this.open) { if (!this.cls) this.cls = (typeof Level !== 'undefined' && Level.p && !Level.p.moba && Level.p.cls) || 'fighter'; send({ t: 'lane', op: 'state' }); } this.draw(); },
  onLane(m) { this.panel(); if (m.result) { this.res = m; this.open = true; this.draw(); return; } const was = this.q; this.q = m; if (m.found && !(was && was.found)) { this.open = true; this.foundAt = performance.now() + m.found * 1000; } if (!m.found) this.foundAt = 0; this.draw(); },
  draw() {
    const w = this.panel(); this.btn.style.display = typeof Net !== 'undefined' && Net.you ? 'block' : 'none'; this.btn.style.borderColor = this.q && (this.q.q || this.q.found) ? '#f0d060' : 'rgba(232,200,120,0.35)'; this.btn.textContent = this.q && this.q.found ? '⚔ Match found!' : this.q && this.q.q ? '⚔ In queue… (O)' : '⚔ Instances (O)';
    w.style.display = this.open ? 'block' : 'none'; if (!this.open) return; const q = this.q || {}, B = (a, label, extra) => `<span data-a="${a}" ${extra || ''} style="display:inline-block;margin:4px 6px 0 0;padding:7px 14px;border-radius:4px;cursor:pointer;background:linear-gradient(#3a2f1c,#241c10);border:1px solid #c8a858;color:#f0dca0;font:600 13px Georgia,serif">${label}</span>`;
    let h = `<div style="display:flex;justify-content:space-between;font:700 15px Georgia,serif;letter-spacing:1px;color:#f0dca0"><span>INSTANCES</span><span data-a="x" style="cursor:pointer">✕</span></div>`;
    if (this.res) { const r = this.res; h += `<div style="margin-top:10px;font:700 20px Georgia,serif;color:${r.win ? '#9fd08a' : r.drawn ? '#e8e0cc' : '#e08a70'}">${r.win ? 'VICTORY' : r.drawn ? 'MATCH ENDED' : 'DEFEAT'}</div><div style="margin:6px 0 10px;color:#c8c0ac">${r.mins} min · level ${r.lvl} · ${r.k} kill${r.k === 1 ? '' : 's'} · ${r.d} death${r.d === 1 ? '' : 's'}<br>${r.gold || r.xp ? `You take home <b style="color:#f0d060">${r.gold} gold</b> and <b>${r.xp} experience</b>.` : 'Too short a match for a reward.'}<br>Your own character is back where it stood.</div>${B('ok', 'Done')}`; w.innerHTML = h; return; }
    h += `<div style="margin-top:10px;padding:10px 12px;border-radius:6px;background:rgba(255,255,255,0.04)"><b style="color:#f0dca0;font-size:15px">The Lane</b> · 3 against 3<div style="color:#b8b0a0;font-size:12.5px;margin-top:3px">One lane, a castle at each end, two towers a side and jungle camps. You go in as a fresh level 1 character of any class; your own character waits where you leave it. Empty places are filled by bots.</div>`;
    if (q.inMatch) h += `<div style="margin-top:8px">You are in a match.</div>${B('leave', 'Leave the match')}`;
    else if (q.found) { const left = Math.max(0, Math.ceil((this.foundAt - performance.now()) / 1000)); h += `<div style="margin-top:8px;color:#f0d060;font-weight:700">A match is ready${q.ok ? ': waiting for the others…' : '!'} (${left} s)</div>${q.ok ? '' : B('accept', 'Enter the Lane')}${B('unqueue', 'Not now')}`; }
    else { h += `<div style="margin-top:8px">Class: ${Object.keys(SH.CLASSES).map(c => `<span data-a="cls" data-c="${c}" style="display:inline-block;margin:3px 4px 0 0;padding:4px 9px;border-radius:4px;cursor:pointer;border:1px solid ${this.cls === c ? '#f0d060' : 'rgba(232,200,120,0.3)'};color:${this.cls === c ? '#f0d060' : '#c8c0ac'};font-size:12.5px">${SH.CLASSES[c].name}</span>`).join('')}</div><div style="color:#9a9282;font-size:12px;margin-top:5px">${SH.MOBA_LV.kits[this.cls].map(id => SH.ABIL[id].name).join(' · ')}</div>`;
      h += q.q ? `<div style="margin-top:8px">In the queue as a ${SH.CLASSES[q.cls].name.toLowerCase()}… ${q.n > 1 ? q.n + ' waiting' : ''}</div>${B('unqueue', 'Leave the queue')}` : `<div style="margin-top:6px">${B('queue', q.running ? 'Join the match in progress' : 'Queue')}</div>`; }
    w.innerHTML = h + '</div>';
  },

  tag(e) { const s = e.look.sd; return s ? (s === 'A' ? '#7ab0ff' : '#ff7a6a') : null; }
};
