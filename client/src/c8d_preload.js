/* ================= FIRST PLAYABLE FRAME ================= */
const Preload = {
  ran: false, busy: false, el: null, t0: 0, entering: false, draws: 0,
  ui() {
    if (this.el) return this.el; const d = this.el = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 40%,#2a2218 0%,#0e0c09 70%);color:#e9e2d0;font:14px/1.5 Georgia,serif;transition:opacity .16s';
    d.innerHTML = '<div style="font:700 54px/1 Georgia,serif;letter-spacing:.32em;color:#f3d998;text-shadow:0 2px 18px rgba(217,178,95,.35);margin-left:.32em">SUNDER</div><style>@keyframes plspin{to{transform:rotate(360deg)}}</style><div style="margin-top:26px;width:30px;height:30px;border:3px solid rgba(217,178,95,.25);border-top-color:#f3d998;border-radius:50%;animation:plspin 1s linear infinite;will-change:transform"></div><div id="plTxt" style="margin-top:14px;opacity:.85;height:22px"></div><div style="margin-top:10px;width:min(380px,85vw);height:8px;border:1px solid rgba(217,178,95,.45);border-radius:4px;overflow:hidden;background:rgba(0,0,0,.5)"><div id="plBar" style="height:100%;width:0;background:linear-gradient(90deg,#8a6a2a,#f3d998)"></div></div>';
    document.body.appendChild(d); return d;
  },
  show(text, progress) {
    this.el.querySelector('#plTxt').textContent = text;
    this.el.querySelector('#plBar').style.width = progress + '%';
  },
  early() {
    clearTimeout(this.fade); clearTimeout(this.timeout);
    this.ran = false; this.entering = true; this.busy = true; this.draws = 0; this.t0 = performance.now();
    const d = this.ui();
    d.setAttribute('role', 'status');
    d.style.display = 'flex'; d.style.opacity = '1';
    this.show('Shaping the land', 15);
  },
  start() {
    this.ran = true;
    this.show('Entering the world', 70);
    // If the server never supplies a position, keep the player able to leave.
    this.timeout = setTimeout(() => {
      if (this.entering && !this.positioned()) {
        this.cancel();
        Net.ws?.close();
      }
    }, 30000);
  },
  positioned() {
    const hero = Net.chars.get(Net.myId);
    return !!(this.ran && Net.you && hero?.seen && hero.c === G.player);
  },
  // Called after the real gameplay draw. Never render hidden meshes, open
  // the inventory or compile the full item/building catalogue during a join.
  presented() {
    if (!this.entering || !this.positioned()) return;
    const hd = globalThis.PlayHD?.status();
    if (!hd?.current && G.player.alive && G.player.state === 'active' && !G.player.hiddenFx) {
      if (++this.draws < 6) return;
      this.show('Character model unavailable. Rejoin to try again.', 90);
      this.entering = false;
      this.fade = setTimeout(() => { this.cancel(); Net.ws?.close(); }, 1600);
      return;
    }
    // Only wait for work within the player's view. Cap the wait so a busy
    // town or a stream of newly arrived players cannot hold the screen open.
    if (++this.draws < 5 && hd?.pending) {
      this.show('Preparing nearby scenery', 86);
      return;
    }
    clearTimeout(this.timeout);
    this.ms = Math.round(performance.now() - this.t0);
    this.entering = false;
    this.show('Ready', 100);
    this.el.style.opacity = '0';
    this.fade = setTimeout(() => this.cancel(), 175);
  },
  cancel() {
    clearTimeout(this.fade); clearTimeout(this.timeout);
    this.entering = this.busy = false;
    if (this.el) this.el.style.display = 'none';
  }
};

/* Joining: the server's road plan is kept for the planner, the curtain goes up, the page is given a moment to paint it, and
   only then is the join message handled (generating the terrain stops the page for several seconds). Messages that arrive
   meanwhile wait their turn, in order. */
{ const handle = onMsg; let held = null;
  onMsg = function (m) {
    if (held) { held.push(m); return; }
    if (!m || m.t !== 'welcome') return handle(m);
    if (m.survey) { window.SunderSurvey = m.survey; }
    held = []; let done = false; Preload.early();
    Net.inWorld = true;   // updates are let in from the join message on (see onData): they carry the first sight of your own character, so they must be kept and replayed, not dropped while the join waits
    const go = () => {
      if (done) return;
      done = true;
      const q = held; held = null;
      if (!Preload.entering) return;
      try {
        handle(m);
        for (const x of q) onMsg(x);
      } catch (err) {
        Preload.cancel();
        console.error('Could not prepare world', err);
        Net.ws?.close();
      }
    };
    requestAnimationFrame(() => setTimeout(go, 0));
    setTimeout(go, 400); // also handle minimized windows
  };
}

/* A soft, bright chord for holy magic: stacked sine voices with slow attacks and a little shimmer above. */
function holyChime(pos) { const N = [392, 523.25, 659.25, 783.99]; N.forEach((f, i) => SFX.tone({ f, f2: f, dur: 2.6, v: 0.05 - i * 0.006, type: 'sine', pos, a: 0.45 + i * 0.08 })); setTimeout(() => SFX.tone({ f: 1046.5, f2: 1046.5, dur: 1.8, v: 0.022, type: 'sine', pos, a: 0.5 }), 350); }   /* a held major chord that swells in and dies away: no glide, no hiss */
{ const fx0 = Abil.fx; Abil.fx = function (e) { if (!e || !(e.s === 'sanctuary' || e.a === 'sanctuary' || e.a === 'heal_circle')) return fx0.call(this, e); const keep = {}; for (const k of ['tone', 'noise', 'whoosh', 'zap', 'boom']) { keep[k] = SFX[k]; SFX[k] = () => true; } try { fx0.call(this, e); } finally { Object.assign(SFX, keep); } const t = Net.chars.get(e.id); holyChime(t ? t.c.pos.clone() : new V3(e.x || 0, 0, e.z || 0)); }; }

/* ---- salvage: beached hulls and roadside shrines answer to F ---- */
const Salvage = { done: new Map(),
  shrines() { if (!this._s || this._seed !== (SH.terrain() && SH.terrain().seed)) { this._seed = SH.terrain() && SH.terrain().seed; this._s = []; try { for (const r of SH.trails.routes()) for (const p of r.props || []) if (p.kind === 'shrine') this._s.push(p); } catch (e) { } } return this._s; },
  near(x, z) { let best = null; const now = performance.now() / 1000;
    const sh = Ship.near(); if (sh) return sh;
    if (globalThis.SunderWrecks) for (const w of globalThis.SunderWrecks) { if (!w.obj || !w.obj.visible) continue; const d = Math.hypot(w.x - x, w.z - z); if (d < 3.6 && (!best || d < best.d)) { const k = Math.round(w.x / 14) + ',' + Math.round(w.z / 14); if ((this.done.get(k) || 0) > now) continue; best = { d: Math.max(0, d - 2.2), k: 'wreck', x: w.x, z: w.z, text: '<kbd>F</kbd> Salvage the wreck for driftwood' }; } }
    if (!best && Net.swim && typeof UI !== 'undefined' && UI.have && UI.have('crab_trap') > 0 && SH.waterDepth(x, z) >= 1.5) best = { d: 0.6, k: 'trap', x, z, text: '<kbd>F</kbd> Set a crab trap here' };
    if (SH.trails) for (const p of this.shrines()) { const d = Math.hypot(p.x - x, p.z - z); if (d < 2.6 && (!best || d - 1.2 < best.d)) best = { d: Math.max(0, d - 1.2), k: 'shrine', x: p.x, z: p.z, text: '<kbd>F</kbd> Pause at the shrine for a blessing' }; }
    return best; },
  use() { const c = typeof me === 'function' && me(); if (!c || !Net.you || Net.you.dead || Net.mountId) return false; const s = this.near(c.pos.x, c.pos.z); if (!s) return false; send({ t: 'salvage', k: s.k, d: s.k === 'sail' ? ((Input.keys.ShiftLeft || Input.keys.ShiftRight) ? -1 : 1) : undefined, x: +s.x.toFixed(2), z: +s.z.toFixed(2) }); return true; },
  on(m) { this.done.set(Math.round(m.x / 14) + ',' + Math.round(m.z / 14), performance.now() / 1000 + (m.dur || 2700)); } };
{ const handle2 = onMsg; onMsg = function (m) { if (m && m.t === 'salv') return Salvage.on(m); return handle2(m); }; }

/* ---- ships: work each sail at its own mast, carry the anchor to the side and throw it over ---- */
const Ship = {
  LV: ['furled', 'half set', 'full'],
  state(e) { const sp = e.look.sp, B = SH.BOATS[sp], code = e.c.sailCode || 0, L = SH.sailLevels(code, B.nsail || 1), nm = SH.SHIP_SAILS[sp] || []; return L.map((v, i) => (nm[i] || 'sail') + ' ' + this.LV[v]).join(', ') + (code >= 54 ? ' · at anchor' : code >= 27 ? ' · anchor away' : ''); },
  near() {
    const D = Net.deck; if (!D || D.lvl !== 0 || Net.mountId) return null; const e = Net.chars.get(D.id), sp = e && e.look.sp, G0 = sp && SH.SHIPS[sp]; if (!G0) return null;
    const code = e.c.sailCode || 0, L = SH.sailLevels(code, G0.masts.length), nm = SH.SHIP_SAILS[sp] || [], dh = Math.hypot(G0.wheel[0] - D.lx, G0.wheel[1] - D.lz); let best = null;
    G0.masts.forEach((M, i) => { const d = Math.hypot(M[0] - D.lx, M[1] - D.lz); if (d < 1.6 && d < dh && (!best || d < best.d)) best = { d, k: 'sail', x: 0, z: 0, text: (L[i] < 2 ? '<kbd>F</kbd> Let out the ' + nm[i] : '') + (L[i] < 2 && L[i] > 0 ? ' · ' : '') + (L[i] > 0 ? '<kbd>Shift</kbd>+<kbd>F</kbd> Haul it up' : '') + ' · ' + this.LV[L[i]] }; });
    const A = SH.SHIP_ANCHOR[sp], an = code >= 54 ? 2 : code >= 27 ? 1 : 0, da = A ? Math.hypot(A[0] - D.lx, A[1] - D.lz) : 9;
    if (da < 1.8 && an !== 1 && (!best || da < best.d) && !(Net.you && Net.you.carry)) best = { d: da, k: 'anchor', x: 0, z: 0, text: an === 2 ? '<kbd>F</kbd> Haul the anchor up' : '<kbd>F</kbd> Pick up the anchor (then <kbd>G</kbd> throws it over the side)' };
    if (best) best.d = Math.max(0, best.d - 0.9); return best; },
  /* the anchor lashed down at the bow, and its chain over the rail once it is down */
  dress(b) {
    if (b.sp === 'galleon') dressGunDeck(b);
    const sp = b.sp, A = SH.SHIP_ANCHOR[sp], G0 = SH.SHIPS[sp]; if (!A || !G0 || !b.root) return; const an = (b.sailCode || 0) >= 54 ? 2 : (b.sailCode || 0) >= 27 ? 1 : 0;
    if (!b.anchorObj) { const o = resourceModel('ship_anchor'); o.scale.setScalar(sp === 'galleon' ? 1.15 : 0.8); o.rotation.set(Math.PI / 2, 0, 0.5); o.position.set(A[0], G0.deck[0] + 0.12, A[1] - 0.4); b.root.add(o); b.anchorObj = o;
      const hw = SH.boatHalf(sp, A[1]) + 0.05, ch = mk(cyl(0.03, 0.03, 1, 5), mat(0x2a2c30, { rough: 0.7, metal: 0.5 })); ch.scale.y = G0.deck[0] + 3.2; ch.position.set(hw, (G0.deck[0] - 3.2) / 2 + 0.3, A[1]); b.root.add(ch); b.chainObj = ch;
      const lead = mk(cyl(0.03, 0.03, 1, 5), ch.material); lead.scale.y = Math.max(0.3, hw - A[0]); lead.rotation.z = Math.PI / 2; lead.position.set((hw + A[0]) / 2, G0.deck[0] + 0.32, A[1]); b.root.add(lead); b.chainLead = lead; }
    b.anchorObj.visible = an === 0; b.chainObj.visible = b.chainLead.visible = an === 2; }
};

/* the studio card is a film on its own page (game/intro.html) that plays before this one loads; tools/title-render.js and tools/title-encode.sh make it from the game's own characters */


/* ---- the spell bar: ten more slots above the hotbar, cast with F1 to F10 ----
   Any spell you have prepared can go on it (from the spellbook, or right-click a slot here). It is kept on this PC for each character. */
const FBar = {
  slots: new Array(10).fill(null), who: null, sig: '', el: null, cd: {},
  M() { return typeof SH !== 'undefined' && SH.magic; },
  load() { const who = Net.name || ''; if (who === this.who) return; this.who = who; this.slots = new Array(10).fill(null); try { const v = JSON.parse(localStorage.getItem('sunder.fbar.' + who) || '[]'); for (let i = 0; i < 10; i++) if (typeof v[i] === 'string') this.slots[i] = v[i]; } catch (e) { } },
  set(i, id) { this.load(); if (id) for (let k = 0; k < 10; k++) if (this.slots[k] === id) this.slots[k] = null; this.slots[i] = id || null; try { localStorage.setItem('sunder.fbar.' + this.who, JSON.stringify(this.slots)); } catch (e) { } this.sig = ''; this.paint(); },
  group(id) { const M = this.M(); return M && M.groups.find(g => g.spells.includes(id)); },
  /* everything you can cast right now: the skills your stars have taught you, then your prepared spells */
  skills() { const p = typeof Level !== 'undefined' && Level.p; if (!p || p.moba) return []; try { return [...SH.starState(p).skills].filter(id => SH.ABIL[id] && !(SH.magic && SH.magic.spells[id])); } catch (e) { return []; } },
  usable(id) { const M = this.M(), p = typeof Level !== 'undefined' && Level.p; if (!p || !id) return false; return M && M.spells[id] ? M.ready(p, id) : this.skills().includes(id); },
  def(id) { const M = this.M(); return (M && M.spells[id]) || SH.ABIL[id] || null; },
  ready() { const M = this.M(), p = typeof Level !== 'undefined' && Level.p, o = this.skills(); if (!M || !p) return o; for (const g of M.groups) for (const id of g.spells) if (M.ready(p, id) && !o.includes(id)) o.push(id); return o; },
  cast(i) { const M = this.M(), p = typeof Level !== 'undefined' && Level.p, id = this.slots[i]; if (!M || !p || !id || !Net.you || Net.you.dead || G.invOpen) return; const A = this.def(id); if (!A) return;
    if (M.spells[id]) { if (!M.known(p, id)) return feed('You no longer know ' + A.name + '.', 'info'); if (!M.ready(p, id)) return feed(A.name + ' is in your spellbook but not prepared. Prepare it there first (it takes spell memory).', 'info'); } else if (!this.usable(id)) return feed('You no longer have ' + A.name + '.', 'info');
    send({ t: 'fcast', id }); const b = this.el && this.el.children[i]; if (b) { b.style.transform = 'translateY(2px)'; setTimeout(() => { b.style.transform = ''; }, 110); } },
  pick(i, ev) { this.unpick(); const M = this.M(), L = this.ready(), m = document.createElement('div'); m.id = 'fbarPick'; m.style.cssText = 'position:fixed;z-index:60;min-width:190px;max-height:46vh;overflow:auto;background:#14110dee;border:1px solid #8a7446;border-radius:4px;padding:4px;font:13px Georgia,serif;color:#eadfc8;box-shadow:0 8px 26px #000a';
    m.innerHTML = '<div style="padding:4px 8px;color:#a8936a;font-size:11px;letter-spacing:.08em">F' + (i + 1) + ' · SKILLS AND PREPARED SPELLS</div>' + (L.length ? L.map(id => '<div data-id="' + id + '" style="padding:5px 8px;cursor:pointer;border-radius:3px"><span style="color:' + ((this.group(id) || {}).color || '#e8c880') + '">' + ((this.group(id) || {}).glyph || '✦') + '</span> ' + escH(this.def(id).name) + '</div>').join('') : '<div style="padding:5px 8px;color:#a8936a">Nothing prepared yet. Open your spellbook.</div>') + (this.slots[i] ? '<div data-id="" style="padding:5px 8px;cursor:pointer;color:#d89a8a;border-top:1px solid #3a3020;margin-top:3px">Clear this slot</div>' : '');
    document.body.appendChild(m); const r = this.el.children[i].getBoundingClientRect(); m.style.left = Math.max(6, Math.min(innerWidth - 210, r.left - 60)) + 'px'; m.style.bottom = (innerHeight - r.top + 6) + 'px';
    m.addEventListener('pointerdown', e => { e.stopPropagation(); const d = e.target.closest('[data-id]'); if (d) { this.set(i, d.dataset.id || null); this.unpick(); } }); m.addEventListener('mouseover', e => { for (const d of m.querySelectorAll('[data-id]')) d.style.background = d === e.target.closest('[data-id]') ? '#3a2f1c' : ''; });
    setTimeout(() => addEventListener('pointerdown', this._un = () => this.unpick(), { once: true }), 0); },
  unpick() { const m = document.getElementById('fbarPick'); if (m) m.remove(); if (this._un) { removeEventListener('pointerdown', this._un); this._un = null; } },
  paint() {
    const M = this.M(), p = typeof Level !== 'undefined' && Level.p; if (!this.el) { const el = document.createElement('div'); el.id = 'fbar'; el.style.cssText = 'position:fixed;left:50%;bottom:122px;transform:translateX(-50%);display:none;gap:4px;z-index:5;pointer-events:auto'; document.body.appendChild(el); this.el = el;
      el.addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; if (e.button === 2 || !this.slots[i]) this.pick(i, e); else this.cast(i); }); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('mousedown', e => e.stopPropagation()); }
    this.load(); const inWorld = M && p && Net.you && !p.moba && document.getElementById('hotbar') && !document.getElementById('hotbar').classList.contains('hidden'), any = inWorld && (this.slots.some(Boolean) || this.ready().length > 0);
    /* the first time, the skills that sat on the old slot keys move up here */
    if (inWorld && !this.slots.some(Boolean) && !this.seeded) { this.seeded = true; try { if (!localStorage.getItem('sunder.fbar.' + this.who)) { let k = 0; for (const id of (p.slots || [])) if (id && this.usable(id) && k < 10) this.slots[k++] = id; if (k) localStorage.setItem('sunder.fbar.' + this.who, JSON.stringify(this.slots)); } } catch (e) { } }
    const sig = any ? this.slots.map(id => id + ':' + (this.usable(id) ? 1 : 0)).join() : 'off'; if (sig === this.sig) return; this.sig = sig; this.el.style.display = any ? 'flex' : 'none';
    document.body.style.setProperty('--spellbar-clearance', any ? '176px' : ''); if (!any) return;
    this.el.innerHTML = this.slots.map((id, i) => { const A = id && this.def(id), g = A && this.group(id), ok = A && this.usable(id), ico = A && A.item && typeof ICONS !== 'undefined' && ICONS[A.item];
      return '<div data-i="' + i + '" title="' + (A ? escH(A.name) + (ok ? ' · F' + (i + 1) + ' casts it · right-click to change' : ' · not prepared') : 'F' + (i + 1) + ' · click to put a skill or prepared spell here') + '" style="position:relative;width:44px;height:44px;border-radius:4px;border:1px solid ' + (A ? (g && g.color) || '#8a7446' : '#4a4030') + ';background:rgba(16,13,10,.72);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .08s;opacity:' + (A && !ok ? 0.45 : 1) + '">' +
        (ico ? '<img src="' + ico + '" style="width:34px;height:34px;pointer-events:none" draggable="false">' : A ? '<span style="font-size:22px;color:' + ((g && g.color) || '#e8c880') + ';pointer-events:none">' + ((g && g.glyph) || '✦') + '</span>' : '') +
        '<span style="position:absolute;left:3px;top:1px;font:600 10px system-ui;color:#d8c9a0;text-shadow:0 1px 2px #000;pointer-events:none">F' + (i + 1) + '</span>' + (A ? '<span style="position:absolute;left:0;right:0;bottom:0;font:9px system-ui;color:#eadfc8;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(0,0,0,.55);border-radius:0 0 3px 3px;pointer-events:none">' + escH(A.name) + '</span>' : '') + '</div>'; }).join('');
  }
};
setInterval(() => { try { FBar.paint(); } catch (e) { } }, 400);
addEventListener('keydown', e => { const m = /^F(\d+)$/.exec(e.code || ''); if (!m || +m[1] > 10 || e.ctrlKey || e.altKey || e.metaKey) return; const d = document.querySelector('dialog[open]'); if (d || (typeof G !== 'undefined' && G.uiFocus)) return; e.preventDefault(); if (e.repeat) return; try { FBar.cast(+m[1] - 1); } catch (err) { } }, true);
addEventListener('resize', () => { try { if (typeof Settings !== 'undefined' && Settings.d) Settings.apply(); } catch (e) { } });

/* One dynamic mesh for every focus. Continuous strips share vertices at joins,
   so a beam can wind around itself without bright knots at every sample. */
const FocusRibbons = (() => {
  function geometry(n) {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'flow', 'aura']) {
      const size = name === 'position' ? 3 : 4;
      g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
    }
    g.setIndex(new THREE.BufferAttribute(new (n > 65535 ? Uint32Array : Uint16Array)(n * 3), 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    return g;
  }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `
      attribute vec4 flow, aura;
      varying vec4 ink;
      void main() {
        vec4 p = viewMatrix * vec4(position, 1.);
        if (aura.y > 1.5) {
          vec2 d = (mat3(viewMatrix) * flow.xyz).xy;
          p.xy += vec2(-d.y, d.x) / max(.00001, length(d)) * aura.x * flow.w;
        } else p.xy += aura.xy * flow.w;
        ink = aura;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec4 ink;
      void main() {
        vec3 tint = ink.z < .5 ? vec3(.15,.98,.88) : ink.z < 1.5 ? vec3(.61,.22,1.)
                  : ink.z < 2.5 ? vec3(.26,.80,1.) : ink.z < 3.5 ? vec3(.98,.29,.79)
                  : ink.z < 4.5 ? vec3(1.,.64,.14) : vec3(1.,.31,.12);
        bool flare = ink.y < 1.5;
        float radius = flare ? length(ink.xy) : abs(ink.x);
        float hot = 1.-smoothstep(.06,.22,radius);
        float body = 1.-smoothstep(.18,.40,radius);
        float glow = 1.-smoothstep(.23,1.,radius);
        // Saturated edge between the white core and the bloom stays visible on snow.
        vec3 color = mix(tint*.36, tint, body);
        color = mix(color, vec3(1.), hot);
        float alpha = body*.71 + glow*glow*.29;
        if (flare) {
          float star = (1.-smoothstep(.0,.055,min(abs(ink.x),abs(ink.y))))*(1.-smoothstep(.18,.94,radius));
          color = mix(color,vec3(1.),star);
          alpha = max(alpha,star);
        }
        gl_FragColor = vec4(color, ink.w*alpha);
      }`
  });
  const mesh = new THREE.Mesh(geometry(2048), material);
  mesh.name = 'Focus ribbons';
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 6;
  scene.add(mesh);
  let vertices = 0, indices = 0, g = mesh.geometry;
  const trace = new Float32Array(96 * 5);
  function pair(x, y, z, dx, dy, dz, r, color, alpha, v, link) {
    if (link) {
      const i = g.index.array, n = vertices;
      i[indices++] = n-2; i[indices++] = n-1; i[indices++] = n;
      i[indices++] = n; i[indices++] = n-1; i[indices++] = n+1;
    }
    const a = g.attributes;
    for (let side = -1; side <= 1; side += 2) {
      a.position.setXYZ(vertices,x,y,z);
      a.flow.setXYZW(vertices,dx,dy,dz,r);
      a.aura.setXYZW(vertices++,side,v,color,alpha);
    }
  }
  return {
    begin(max) {
      vertices = indices = 0;
      if (max > g.attributes.position.count) {
        g.dispose();
        mesh.geometry = g = geometry(2 ** Math.ceil(Math.log2(max)));
      }
    },
    point(i, p, radius, alpha) {
      const j = i * 5;
      trace[j] = p.x; trace[j+1] = p.y; trace[j+2] = p.z; trace[j+3] = radius; trace[j+4] = alpha;
    },
    strip(last, color) {
      for (let i = 0; i <= last; i++) {
        const j = i * 5, a = i ? j-5 : j, b = i < last ? j+5 : j;
        pair(trace[j],trace[j+1],trace[j+2],trace[b]-trace[a],trace[b+1]-trace[a+1],trace[b+2]-trace[a+2],
          trace[j+3],color,trace[j+4],2,i);
      }
    },
    flare(p, radius, color, alpha = 1) {
      pair(p.x,p.y,p.z,0,0,0,radius,color,alpha,-1,false);
      pair(p.x,p.y,p.z,0,0,0,radius,color,alpha, 1,true);
    },
    flush() {
      g.setDrawRange(0, indices);
      mesh.visible = !!indices || Preload.entering;
      if (!indices) return;
      uploadParticles(g.index,indices);
      for (const attr of Object.values(g.attributes)) uploadParticles(attr,vertices);
    }
  };
})();
const MagicFx = {
  bub: new Map(), beams: new Map(), arcs: new Map(), geo: null,
  a: new V3(), b: new V3(), d: new V3(), u: new V3(), v: new V3(), p: new V3(),
  tip(c, out) {
    if (c.focusTip) return out.copy(c.focusTip);
    const w = c.weaponObj;
    if (w?.userData?.focusTip) {
      w.updateWorldMatrix(true,false);
      return w.localToWorld(out.copy(w.userData.focusTip));
    }
    return c.joints?.haR ? out.copy(c.joints.haR) : out.copy(c.pos).setY(c.gyS + 1.2);
  },
  beam(e) {
    const c = Net.chars.get(e.id)?.c;
    if (!c || e.off || !e.t) {
      this.beams.delete(e.id);
      if (c) FocusMotion.channel(c,false);
      return;
    }
    FocusMotion.channel(c,true);
    const s = this.beams.get(e.id) || { hum: 0 };
    s.event = e; s.age = 0; s.sparked = false;
    this.beams.set(e.id,s);
    const now = performance.now();
    if (now >= s.hum) {
      s.hum = now + 360;
      const pos = this.tip(c,this.a);
      SFX.tone({ f: 240, f2: 263, dur: .45, v: .028, type: 'sine', pos, a: .075 });
      SFX.tone({ f: 495, f2: 475, dur: .44, v: .012, type: 'triangle', pos, a: .07 });
    }
  },
  drawBeam(s) {
    const e = s.event, c = Net.chars.get(e.id)?.c, t = Net.chars.get(e.t)?.c;
    if (!c || !t) return;
    const a = this.tip(c,this.a), { b, d, u, v, p } = this;
    if (!t.sp && t.joints?.sternum) b.lerpVectors(t.joints.pelvis,t.joints.sternum,.72);
    else b.set(t.pos.x,e.y,t.pos.z);
    const len = d.subVectors(b,a).length();
    if (len < .03) return;
    d.normalize();
    if (Math.abs(d.y) < .98) u.crossVectors(d,UP).normalize();
    else u.set(1,0,0);
    v.crossVectors(d,u).normalize();
    const n = clamp(Math.ceil(len * 7),16,88), time = G.time, pulse = Math.exp(-s.age * 20);
    const spread = Math.min(1,len/3);
    // A restless bright filament and three strands twisting independently around it.
    // Pin both ends to the live skeletons, regardless of the network tick cadence.
    for (let layer = 0; layer < 4; layer++) {
      for (let i = 0; i <= n; i++) {
        const f = i/n, x = len*f, w = spread*Math.sin(Math.PI*f);
        const phase = x*2.75-time*12 + Math.sin(x*2-time*8)*.55 + layer*2.0944;
        const radius = layer ? (.145+.04*Math.sin(x*4-time*11+layer))*w : 0;
        const side = .088*Math.sin(1.7*x-time*8) + .028*Math.sin(7*x-time*19);
        const lift = .07*Math.sin(x*2.3-time*6) + .021*Math.cos(9*x-time*15);
        p.lerpVectors(a,b,f).addScaledVector(u,side*w+radius*Math.cos(phase)).addScaledVector(v,lift*w+radius*Math.sin(phase));
        const wave = .5+.5*Math.cos(x*5.4-time*36);
        FocusRibbons.point(i,p,layer ? .066+.036*wave : .145+.045*wave,layer ? .72+.24*wave : 1);
      }
      FocusRibbons.strip(n,layer === 0 ? 1 : layer === 1 ? 2 : layer === 2 ? 3 : 1);
    }
    FocusRibbons.flare(a,.29+.055*pulse,1);
    FocusRibbons.flare(b,.28+.12*pulse,2);
    if (!s.sparked) { s.sparked = true; FXS.burst(b,4,1.65,0xe2bdff,.2,3); }
  },
  arc(e) {
    if (e.off) { this.arcs.delete(e.id); return; }
    const y = e.y ?? GH(e.x,e.z)+1;
    this.arcs.set(e.id,{ ...e, y, age: 0 });
    const pos = new V3(e.x,y,e.z);
    SFX.whoosh(pos);
    SFX.tone({ f: 550, f2: 155, dur: .31, v: .05, type: 'triangle', pos });
  },
  drawArc(e) {
    const speed = e.speed || 14, range = e.r || 3.8, travel = e.age*speed;
    const vertical = e.dir === 'up' || e.dir === 'down', width = e.width || (vertical ? .5 : 1.85);
    const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw), sign = e.dir === 'right' || e.dir === 'down' ? -1 : 1;
    const fade = clamp((range-travel)/.8,0,1), power = .83 + .52*clamp(e.power ?? .4,0,1);
    const front = Math.min(1,travel/1.9), p = this.p;
    // Left and right swing across the actor's body. The other cuts roll upright
    // into a narrow blade. The bright edge travels ahead of two tapering wakes.
    for (let layer = 2; layer >= 0; layer--) {
      for (let i = 0; i <= 32; i++) {
        const f = i/32, w = f*2-1, a = w*sign, mid = 1-w*w;
        const side = -a*width*(vertical ? .6 : 1);
        const height = vertical ? a*.98 : -w*.17;
        const along = travel-.55*w*w-layer*(.085+.09*mid+.095*f);
        const alpha = fade*clamp(1+(front-f)*4,0,1)*clamp(mid*6,0,1);
        p.set(e.x+dx*along+dz*side,e.y+height+(e.vy||0)*e.age,e.z+dz*along-dx*side);
        FocusRibbons.point(i,p,(layer === 2 ? .08 : layer ? .26 : .155)*power*(.4+.9*mid),alpha*(layer ? .41 : 1));
      }
      FocusRibbons.strip(32,layer ? 5 : 4);
    }
    if (e.age >= (e.sparkAt || 0)) {
      e.sparkAt = e.age+.038;
      const a = rand(-.8,.8), side = -a*width*(vertical ? .6 : 1);
      p.set(e.x+dx*travel+dz*side,e.y+(vertical ? a : -.17*a*sign)+(e.vy||0)*e.age,e.z+dz*travel-dx*side);
      FXS.spawn(p,dx*1.4,rand(-.75,1.1),dz*1.4,0xffdc85,.16,2);
    }
  },
  drawWand(s) {
    const p = this.p, tail = Math.min(s.age,.135);
    for (let i = 0; i <= 12; i++) {
      const f = i/12;
      wandPoint(s,s.age-tail*f,p);
      FocusRibbons.point(i,p,.16*(1-.77*f),1-f*f);
    }
    FocusRibbons.strip(12,0);
    FocusRibbons.flare(s.pos,.39,0);
    if (s.age >= (s.sparkAt || 0)) {
      s.sparkAt = s.age+.03;
      FXS.spawn(s.pos,rand(-.5,.5),rand(-.6,.5),rand(-.5,.5),0x84fdea,.22,4);
    }
  },
  bubble(e) {
    const s = Net.chars.get(e.id); if (!s) return; let b = this.bub.get(e.id);
    FocusMotion.ward(s.c,!e.brk && !e.off);
    if (e.brk) { if (b) { this.removeWard(b); this.bub.delete(e.id); } const p = new V3(s.c.pos.x, (s.c.gy || GH(s.c.pos.x, s.c.pos.z)) + 1, s.c.pos.z); for (let i = 0; i < 46; i++) { const a = rand(0, 6.28), h = rand(-1, 1); FXS.spawn(p.clone().add(new V3(Math.cos(a) * 0.9, h * 0.9, Math.sin(a) * 0.9)), Math.cos(a) * rand(2, 5), h * 3 + 1, Math.sin(a) * rand(2, 5), 0x9fd8ff, rand(0.3, 0.6), 4); } SFX.noise({ dur: 0.3, f: 3200, f2: 900, q: 1.2, v: 0.2, type: 'bandpass', pos: p }); SFX.tone({ f: 900, f2: 200, dur: 0.35, v: 0.1, type: 'triangle', pos: p }); return; }
    if (e.off) { if (b) b.until = performance.now() + 120; return; }
    if (!b) { const geo = this.geo || (this.geo = new THREE.SphereGeometry(1, 28, 18)), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.26, depthWrite: false })); const rim = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.BackSide })); rim.scale.setScalar(1.03); m.add(rim); m.renderOrder = 3; scene.add(m); b = { m, f: e.f, flash: 0 }; this.bub.set(e.id, b); if (e.up) SFX.tone({ f: 420, f2: 760, dur: 0.18, v: 0.07, type: 'sine', pos: s.c.pos }); }
    b.f = e.f; b.until = performance.now() + 600; if (e.hit) { b.flash = 1; SFX.tone({ f: 1250, f2: 820, dur: 0.12, v: 0.09, type: 'sine', pos: s.c.pos }); }
  },
  removeWard(b) {
    scene.remove(b.m);
    b.m.material.dispose(); b.m.children[0].material.dispose();
  },
  clear() {
    for (const b of this.bub.values()) this.removeWard(b);
    this.bub.clear(); this.beams.clear(); this.arcs.clear();
    FocusRibbons.begin(0); FocusRibbons.flush();
  },
  present() {
    // Vertex budgets include two vertices per strip point and four per glint.
    FocusRibbons.begin(720*this.beams.size + 198*this.arcs.size + 30*Shots.wands.size);
    for (const s of this.beams.values()) this.drawBeam(s);
    for (const e of this.arcs.values()) this.drawArc(e);
    for (const s of Shots.wands) this.drawWand(s);
    FocusRibbons.flush();
  },
  tick(dt) {
    for (const s of this.beams.values()) {
      const e = s.event, c = Net.chars.get(e.id)?.c, t = Net.chars.get(e.t)?.c;
      s.age += dt;
      if (!c?.alive || !t?.alive || s.age > .32 || c.hiddenFx && !c.isPlayer) {
        if (c) FocusMotion.channel(c,false);
        this.beams.delete(e.id);
      }
    }
    for (const e of this.arcs.values()) {
      e.age += dt;
      if (e.age*(e.speed || 14) >= (e.r || 3.8)) this.arcs.delete(e.id);
    }
    const now = performance.now();
    for (const [id,b] of this.bub) {
      const c = Net.chars.get(id)?.c;
      if (!c || now > b.until) {
        if (c) FocusMotion.ward(c,false);
        this.removeWard(b); this.bub.delete(id); continue;
      }
      const k = .72+.5*b.f;
      b.flash = Math.max(0,b.flash-dt*4.8);
      b.m.position.set(c.pos.x,(c.joints?.pelvis?.y ?? c.gyS+.95)+.05,c.pos.z);
      b.m.scale.setScalar(k*(1+.02*Math.sin(now/90)));
      b.m.material.opacity = .2+.1*b.f+.35*b.flash;
      b.m.material.color.setHex(b.f < .3 ? 0xffa08a : 0x8fd0ff);
    }
  }
};

/* ---- spider folk on the water: they skate on its skin like pond-skaters ----
   Every footfall leaves a ring that spreads and fades, a faint V of ripples trails behind when they run, the body rides the swell a little
   low so the legs dimple the surface, and each step makes a tiny plip. All of it is drawing only: the server already keeps them on top. */
const WaterStride = {
  rings: [], pool: [], geo: null, st: new Map(),
  ring(x, z, r0, r1, life, a) { let o = this.pool.pop(); if (!o) { const geo = this.geo || (this.geo = new THREE.RingGeometry(0.82, 1, 28)); o = { m: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })) }; o.m.rotation.x = -Math.PI / 2; o.m.renderOrder = 2; } o.x = x; o.z = z; o.r0 = r0; o.r1 = r1; o.life = life; o.t = 0; o.a = a; scene.add(o.m); this.rings.push(o); if (this.rings.length > 90) this.drop(0); },
  drop(i) { const o = this.rings[i]; scene.remove(o.m); this.rings.splice(i, 1); this.pool.push(o); },
  tick() {
    const now = performance.now(), dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    try {
      const wave = (x, z) => SH.WL + (typeof Sea !== 'undefined' && Sea.h ? Sea.h(x, z) : 0);
      if (typeof Net !== 'undefined' && Net.chars) for (const e of Net.chars.values()) { const c = e.c; if (!c || c.race !== 'arachnid' || !c.joints) continue; const x = c.pos.x, z = c.pos.z, gy = c.groundY || 0;
        const on = c.alive && c.state === 'active' && !c.swimming && !c.mountC && SH.waterDepth(x, z) > 0.05 && Math.abs(gy - (SH.WL + 0.14)) < 0.12 && (c.airY || 0) < 0.08; let s = this.st.get(c);
        if (!on) { if (s && s.on) s.on = false; continue; }
        if (!s) this.st.set(c, s = { d: 0, side: 1, idle: 0, on: false }); s.on = true; const w = wave(x, z);
        const sp = Math.hypot(c.vel.x, c.vel.z), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = fz, rz = -fx; s.d += sp * dt;
        if (sp > 0.3) { s.idle = 0; if (s.d > 0.42) { s.d = 0; s.side = -s.side; for (const [lat, fore] of [[0.62, 0.45], [0.7, -0.25]]) { const px = x + rx * lat * s.side + fx * fore, pz = z + rz * lat * s.side + fz * fore; this.ring(px, pz, 0.05, 0.42 + Math.min(0.3, sp * 0.05), 0.85, 0.55); }
            const p = new V3(x - fx * 0.5, w + 0.04, z - fz * 0.5); if (sp > 3) for (let i = 0; i < 2; i++) FXS.spawn(p, -fx * sp * 0.25 + rand(-0.5, 0.5), rand(0.3, 0.9), -fz * sp * 0.25 + rand(-0.5, 0.5), 0xdff2fa, rand(0.2, 0.4), 6);
            if (SFX.noise) SFX.noise({ dur: 0.035, f: 2100, f2: 900, q: 2, v: 0.018 * (SFX.zoomK ? SFX.zoomK() : 1), type: 'bandpass', pos: p, bus: 'step' }); }
          s.wk = (s.wk || 0) + dt; if (sp > 2.2 && s.wk > 0.16) { s.wk = 0; for (const sd of [-1, 1]) this.ring(x - fx * 0.7 + rx * sd * 0.35, z - fz * 0.7 + rz * sd * 0.35, 0.12, 0.75, 1.1, 0.28); } }   /* the trailing V */
        else { s.idle += dt; if (s.idle > 1.5) { s.idle = 0; this.ring(x, z, 0.35, 1.15, 1.6, 0.3); } } }
      for (let i = this.rings.length - 1; i >= 0; i--) { const o = this.rings[i]; o.t += dt; const k = o.t / o.life; if (k >= 1) { this.drop(i); continue; } const r = o.r0 + (o.r1 - o.r0) * (1 - (1 - k) * (1 - k)); o.m.position.set(o.x, wave(o.x, o.z) + 0.03, o.z); o.m.scale.set(r, r, 1); o.m.material.opacity = o.a * (1 - k) * (1 - k); }
    } catch (err) { }
    requestAnimationFrame(() => this.tick());
  }
};
requestAnimationFrame(() => WaterStride.tick());
