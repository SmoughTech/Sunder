/* ================= THE LOADING SCREEN =================
   When you join, everything that would otherwise stall the game the first time it is needed is done up front behind a
   curtain: every building already standing in the world is drawn once (so its geometry is on the graphics card before you
   walk into somebody's base), one of every kind of building and item is drawn (so their shaders are compiled), every
   inventory icon is painted, the dungeon lights are added (adding a light later recompiles every shader), and the map and
   the inventory doll are drawn once. */
const Preload = {
  ran: false, busy: false, el: null, jobs: [], i: 0, t0: 0,
  ui() {
    if (this.el) return this.el; const d = this.el = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 40%,#2a2218 0%,#0e0c09 70%);color:#e9e2d0;font:14px/1.5 Georgia,serif;transition:opacity .45s';
    d.innerHTML = '<div style="font:700 54px/1 Georgia,serif;letter-spacing:.32em;color:#f3d998;text-shadow:0 2px 18px rgba(217,178,95,.35);margin-left:.32em">SUNDER</div><style>@keyframes plspin{to{transform:rotate(360deg)}}</style><div style="margin-top:26px;width:30px;height:30px;border:3px solid rgba(217,178,95,.25);border-top-color:#f3d998;border-radius:50%;animation:plspin 1s linear infinite;will-change:transform"></div><div id="plTxt" style="margin-top:14px;opacity:.85;height:22px"></div><div style="margin-top:10px;width:380px;height:8px;border:1px solid rgba(217,178,95,.45);border-radius:4px;overflow:hidden;background:rgba(0,0,0,.5)"><div id="plBar" style="height:100%;width:0;background:linear-gradient(90deg,#8a6a2a,#f3d998)"></div></div><div style="margin-top:14px;font-size:12px;opacity:.55">Getting the world ready so it does not stutter while you play. The first launch after an update takes the longest.</div>';
    document.body.appendChild(d); return d;
  },
  /* the curtain goes up the moment the server lets you in, before the world is generated: that work stops the page for some seconds, and it should look like loading, not like a frozen game. The spinner is a CSS transform so it keeps turning while the page is busy. */
  early(text) { const d = this.ui(); d.style.display = 'flex'; d.style.opacity = '1'; const tx = document.getElementById('plTxt'), bar = document.getElementById('plBar'); if (tx) tx.textContent = text + '…'; if (bar) bar.style.width = '0'; },
  /* draw these objects once, wherever they are, so their buffers and shaders exist before they are first seen */
  warm(list) {
    const keep = []; for (const o of list) if (o) o.traverse(m => { keep.push(m, m.frustumCulled, m.visible); m.frustumCulled = false; m.visible = true; });
    try { renderWorld(); } catch (e) { }
    for (let k = 0; k < keep.length; k += 3) { keep[k].frustumCulled = keep[k + 1]; keep[k].visible = keep[k + 2]; }
  },
  /* build throwaway models, draw them once in front of the camera, and take them away again */
  once(make, ids) {
    const g = new THREE.Group(); const c = typeof me === 'function' && me(); if (c) g.position.copy(c.pos); else g.position.copy(camera.position);
    for (const id of ids) { try { const o = make(id); if (o && o.isObject3D) g.add(o); } catch (e) { } }
    scene.add(g); this.warm([g]); scene.remove(g);
  },
  start() {
    if (this.busy) return; const first = !this.ran; this.ran = true; this.busy = true; this.t0 = performance.now();
    const d = this.ui(); d.style.display = 'flex'; d.style.opacity = '1'; const J = this.jobs = [], add = (label, fn) => J.push([label, fn]), chunk = (L, n, label, fn) => { for (let k = 0; k < L.length; k += n) add(label, () => fn(L.slice(k, k + n))); };
    add('Lighting the deep places', () => { if (typeof Dungeons !== 'undefined' && !Dungeons.lights.length) for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa850, 0, 16, 1.6); scene.add(l); Dungeons.lights.push(l); } });
    if (first) add('Packing your bags', () => new Promise(r => { const quiet = SFX.play; let opened = false; let n = 0; const f = () => { if (end.done) return; if (++n < 12) return requestAnimationFrame(f); end(); }; const end = () => { if (end.done) return; end.done = true; try { pinPrograms(); } catch (e) { } try { if (opened) UI.toggleInv(false); } catch (e) { } SFX.play = quiet; r(); }; SFX.play = () => { }; let tries = 0; const open = () => { if (end.done) return; try { if (!G.invOpen && Net.you) { UI.toggleInv(true); opened = G.invOpen; } } catch (e) { return end(); } if (!opened) { if (++tries < 30) return void setTimeout(open, 150); return end(); } requestAnimationFrame(f); }; setTimeout(open, 0); setTimeout(end, 90000); }));
    add('Raising walls and roofs', () => { const objs = [...Structs.map.values()].map(s => s.obj).filter(Boolean); for (let k = objs.length - 40; k > -40; k -= 40) J.splice(this.i + 1, 0, ['Raising walls and roofs', () => this.warm(objs.slice(Math.max(0, k), k + 40))]); });
    /* one of every animal and monster, so the first wolf does not stall the game while its shader is compiled */
    if (first && typeof BEAST_DEF !== 'undefined') chunk(Object.keys(BEAST_DEF).concat(typeof MONSTER_DEF !== 'undefined' ? Object.keys(MONSTER_DEF) : []), 5, 'Waking the wildlife', L => { const c = typeof me === 'function' && me(), at = c ? c.pos.clone() : new THREE.Vector3(), made = []; for (const sp of L) { try { made.push(MONSTER_DEF[sp] ? new Monster({ sp, pos: at }) : new Beast({ sp, seed: 7, pos: at })); } catch (e) { } } this.warm(made.map(b => b.root).filter(Boolean)); for (const b of made) { try { b.dispose(); } catch (e) { } } });
    /* give the display layers a moment of real frames to put their own scenery, water and character models in place, then compile every material that now exists, seen or not */
    /* the inventory draws your character in a second graphics context, where every one of its shaders has to be compiled again: open it once behind the curtain */
    add('Letting the world settle', () => new Promise(r => setTimeout(r, 1500)));
    add('Kindling every lamp', () => { try { renderer.compile(scene, camera); } catch (e) { } try { renderWorld(); } catch (e) { } });
    add('Letting the world settle', () => new Promise(r => setTimeout(r, 600)));
    /* what you will meet first comes first (the buildings around you, your own character and bags, animals, everything now in the scene); the catalogue of every building, item and icon comes last, because on a PC where shaders compile slowly the time limit may cut the list short */
    if (first) {
      chunk(Object.keys(SH.BUILDS), 10, 'Cutting timber and stone', L => { this.once(t => structModel(t), L); this.once(t => structModel(t, true, 0.5), L); });
      chunk(Object.keys(ITEMS), 40, 'Laying out the armoury', L => this.once(id => buildItemModel(id), L));
      chunk(Object.keys(ITEMS), 6, 'Painting the inventory', L => { for (const id of L) { try { icon(id); } catch (e) { } } });
      add('Drawing the map', () => { try { Social.drawMap(); } catch (e) { } try { if (UI.renderInv) UI.renderInv(); } catch (e) { } });
    }
    add('Stepping into the world', () => { try { renderer.compile(scene, camera); } catch (e) { } try { renderWorld(); } catch (e) { } });
    this.i = 0; this.step();
  },
  step() {
    const J = this.jobs, t0 = performance.now(); let wait = null;
    if (performance.now() - this.t0 > 60000 && this.i < J.length - 1) this.i = J.length - 1;   // never hold anyone at the curtain for long: on a slow machine the rest is simply done as it comes up, as before
    while (this.i < J.length && performance.now() - t0 < 30) { const [label, fn] = J[this.i]; let res; try { res = fn(); } catch (e) { } this.i++; const tx = document.getElementById('plTxt'), bar = document.getElementById('plBar'); if (tx) tx.textContent = label + '…'; if (bar) bar.style.width = Math.round(this.i / J.length * 100) + '%'; if (res && typeof res.then === 'function') { wait = res; break; } }
    if (wait) return void wait.then(() => this.step(), () => this.step());   // a job that needs real frames to pass
    if (this.i < J.length) return void setTimeout(() => this.step(), 0);
    this.ms = Math.round(performance.now() - this.t0); const d = this.el; d.style.opacity = '0'; setTimeout(() => { d.style.display = 'none'; this.busy = false; }, 480);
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
    held = []; let done = false; try { Preload.early('Shaping the land'); } catch (e) { }
    Net.inWorld = true;   // updates are let in from the join message on (see onData): they carry the first sight of your own character, so they must be kept and replayed, not dropped while the join waits
    const go = () => { if (done) return; done = true; const q = held; try { handle(m); } finally { held = null; for (const x of q) { try { onMsg(x); } catch (e) { console.warn(e); } } } };
    requestAnimationFrame(() => setTimeout(go, 40)); setTimeout(go, 400);   // the second timer is for a window that is not being drawn (minimised)
  };
}

/* A soft, bright chord for holy magic: stacked sine voices with slow attacks and a little shimmer above. */
function holyChime(pos) { const N = [523.25, 659.25, 783.99, 1046.5, 1318.5]; N.forEach((f, i) => setTimeout(() => SFX.tone({ f, f2: f * 1.004, dur: 2.1 - i * 0.18, v: 0.075 - i * 0.008, type: 'sine', pos, a: 0.28 }), i * 70)); setTimeout(() => SFX.tone({ f: 2093, f2: 2637, dur: 1.2, v: 0.03, type: 'sine', pos, a: 0.4 }), 300); if (SFX.noise) SFX.noise({ dur: 1.6, f: 5200, f2: 7800, q: 3, v: 0.035, type: 'bandpass', pos, a: 0.5 }); }
{ const fx0 = Abil.fx; Abil.fx = function (e) { if (!e || !(e.s === 'sanctuary' || e.a === 'sanctuary')) return fx0.call(this, e); const keep = {}; for (const k of ['tone', 'noise', 'whoosh', 'zap', 'boom']) { keep[k] = SFX[k]; SFX[k] = () => true; } try { fx0.call(this, e); } finally { Object.assign(SFX, keep); } const t = Net.chars.get(e.id); holyChime(t ? t.c.pos.clone() : new V3(e.x || 0, 0, e.z || 0)); }; }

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
    const sp = b.sp, A = SH.SHIP_ANCHOR[sp], G0 = SH.SHIPS[sp]; if (!A || !G0 || !b.root) return; const an = (b.sailCode || 0) >= 54 ? 2 : (b.sailCode || 0) >= 27 ? 1 : 0;
    if (!b.anchorObj) { const o = resourceModel('ship_anchor'); o.scale.setScalar(sp === 'galleon' ? 1.15 : 0.8); o.rotation.set(Math.PI / 2, 0, 0.5); o.position.set(A[0], G0.deck[0] + 0.12, A[1] - 0.4); b.root.add(o); b.anchorObj = o;
      const hw = SH.boatHalf(sp, A[1]) + 0.05, ch = mk(cyl(0.03, 0.03, 1, 5), mat(0x2a2c30, { rough: 0.7, metal: 0.5 })); ch.scale.y = G0.deck[0] + 3.2; ch.position.set(hw, (G0.deck[0] - 3.2) / 2 + 0.3, A[1]); b.root.add(ch); b.chainObj = ch;
      const lead = mk(cyl(0.03, 0.03, 1, 5), ch.material); lead.scale.y = Math.max(0.3, hw - A[0]); lead.rotation.z = Math.PI / 2; lead.position.set((hw + A[0]) / 2, G0.deck[0] + 0.32, A[1]); b.root.add(lead); b.chainLead = lead; }
    b.anchorObj.visible = an === 0; b.chainObj.visible = b.chainLead.visible = an === 2; }
};

/* ---- the studio card: shown once when the game window opens, over whatever is loading underneath ----
   "Kinematic Games presents" fades up; a man with no arms, bleeding from both shoulders, runs across the bottom of the screen, and a swordsman runs after him.
   They are the game's own characters, posed by the game's own run. Click or press a key to skip. */
const TitleCard = {
  Z: 500, done: false,
  start(force) {
    if (this.done || (!force && navigator.webdriver)) return; this.done = true;
    const o = document.createElement('div'); o.id = 'kgCard'; o.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#050403;display:flex;align-items:center;justify-content:center;opacity:1;transition:opacity .9s';
    o.innerHTML = '<div id="kgText" style="text-align:center;opacity:0;transition:opacity 1.8s;transform:translateY(-9vh)"><div style="font:600 clamp(34px,5.2vw,84px)/1.1 Georgia,\'Palatino Linotype\',serif;letter-spacing:.2em;color:#e8c880;text-shadow:0 0 34px rgba(232,180,90,.35)">KINEMATIC GAMES</div><div style="margin-top:1.4vh;font:italic clamp(15px,1.7vw,26px) Georgia,serif;letter-spacing:.34em;color:#a8936a">presents</div></div><canvas id="kgRun" style="position:absolute;left:0;bottom:0;width:100%;height:38vh"></canvas>';
    document.body.appendChild(o); this.o = o; requestAnimationFrame(() => { const t = document.getElementById('kgText'); if (t) t.style.opacity = '1'; });
    this.t0 = performance.now(); this.last = this.t0; this.skip = () => this.end(); addEventListener('keydown', this.skip, true); o.addEventListener('pointerdown', this.skip);
    try { this.cast(); } catch (e) { console.warn('title card cast', e && e.message); this.chars = null; }
    const loop = () => { if (!this.o) return; const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; const t = (now - this.t0) / 1000; try { this.frame(t, dt); } catch (e) { console.warn('title card', e && e.message); this.chars = null; } if (t > 8.4) return this.end(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  },
  cast() {
    const cv = document.getElementById('kgRun'), w = Math.min(1600, Math.max(640, innerWidth)), h = Math.round(w * (innerHeight * 0.38) / innerWidth); cv.width = w; cv.height = h; this.cv = cv; this.ctx = cv.getContext('2d'); this.w = w; this.h = h;
    this.cam = new THREE.PerspectiveCamera(17, w / h, 1, 60); this.span = 2.9 * (w / h) / 2 + 1.2;   /* how far off-centre the edge of the picture is, plus a margin */
    const mkc = (equip, app) => { const c = new Character(Object.assign({ scene: dollScene, preview: true, team: 'player', name: '', isPlayer: true, pos: new V3(-99, 0, this.Z), yaw: Math.PI / 2, equip }, app)); c.combatT = 1e9; c.snap(); return c; };
    const victim = mkc({ legs: 'trousers', feet: 'boots' }, { skin: SKINS[0], hair: HAIRS[0], hairStyle: 1, beard: false }), hunter = mkc({ head: 'helm_kettle', chest: 'chainmail', legs: 'pants_leather', feet: 'boots', main: 'sword' }, { skin: SKINS[1 % SKINS.length], hair: HAIRS[2 % HAIRS.length], hairStyle: 0, beard: true }); hunter.combatT = 5;
    this.chars = [{ c: victim, armless: true, at: 2.4, v: 5.3 }, { c: hunter, at: 3.35, v: 5.3 }];
    this.drops = []; this.dropGeo = new THREE.SphereGeometry(1, 6, 5); this.dropMat = new THREE.MeshBasicMaterial({ color: 0x9a0a08 }); this.size0 = dollRenderer.getSize(new THREE.Vector2());
    dollRenderer.setSize(w, h, false);
  },
  bleed(c, dt) {
    for (const j of ['shL', 'shR']) { const p = c.joints[j]; if (!p) continue; const sd = j === 'shL' ? 1 : -1, pulse = 0.5 + 0.5 * Math.max(0, Math.sin(G.time * 11 + sd));
      for (let k = 0; k < 3; k++) { if (Math.random() > dt * 60 * (0.35 + 0.65 * pulse)) continue; const m = new THREE.Mesh(this.dropGeo, this.dropMat); m.scale.setScalar(0.018 + Math.random() * 0.03); m.position.copy(p); m.position.y += 0.03; dollScene.add(m);
        this.drops.push({ m, vx: c.vel.x * 0.55 + (Math.random() - 0.5) * 1.6, vy: 1.2 + Math.random() * 2.6 * pulse, vz: sd * (0.5 + Math.random() * 1.6), life: 0 }); } }
  },
  frame(t, dt) {
    if (!this.chars) return; const Z = this.Z;
    for (const a of this.chars) { const c = a.c, x = -this.span + Math.max(0, t - a.at) * a.v, run = t > a.at && x < this.span + 1; c.pos.set(x, 0, Z + (a.armless ? 0 : 0.25)); c.vel.set(run ? a.v : 0, 0, 0); c.yaw = c.faceYaw = Math.PI / 2; c.aim.set(x + 6, 1.2, c.pos.z);
      for (const n of JOINTS) c.prevJ[n].copy(c.joints[n]); c.pose(dt); if (c.cape) c.cape.update(dt); c.orient(); if (a.armless && run) this.bleed(c, dt); }
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i], m = d.m; d.life += dt; if (!d.land) { d.vy -= 9.8 * dt; m.position.x += d.vx * dt; m.position.y += d.vy * dt; m.position.z += d.vz * dt; if (m.position.y <= 0.012) { d.land = true; m.position.y = 0.012; const s = m.scale.x * (1.6 + Math.random() * 1.6); m.scale.set(s, 0.004, s); } } }
    this.cam.position.set(0, 1.25, Z + 9.6); this.cam.lookAt(0, 1.05, Z);
    const draw = () => dollRenderer.render(dollScene, this.cam), list = this.chars.filter(a => Math.abs(a.c.pos.x) < this.span + 1.5);
    if (typeof PlayHD !== 'undefined' && PlayHD.stage) PlayHD.stage(list, dt, draw); else draw();
    this.ctx.clearRect(0, 0, this.w, this.h); this.ctx.drawImage(dollRenderer.domElement, 0, 0, this.w, this.h);
  },
  end() {
    if (!this.o || this.ending) return; this.ending = true; removeEventListener('keydown', this.skip, true); this.o.style.opacity = '0'; this.o.style.pointerEvents = 'none';
    setTimeout(() => { try { if (this.chars) for (const a of this.chars) a.c.dispose(); for (const d of this.drops || []) dollScene.remove(d.m); if (this.size0) dollRenderer.setSize(this.size0.x, this.size0.y, false); if (this.dropGeo) { this.dropGeo.dispose(); this.dropMat.dispose(); } } catch (e) { } this.chars = null; this.o.remove(); this.o = null; }, 950);
  }
};
addEventListener('load', () => setTimeout(() => TitleCard.start(), 120));
