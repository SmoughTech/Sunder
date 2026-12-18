/* The live version of the studio card: the game's own characters run across a strip at the bottom of the page.
   It is no longer shipped (the card plays a film rendered from this), but tools/title-render.js loads it to render that film again. */
/* ---- the studio card: shown once when the game window opens, over whatever is loading underneath ----
   "Kinematic Games presents" fades up; a man with no arms, bleeding from both shoulders, runs across the bottom of the screen, and a swordsman runs after him.
   They are the game's own characters, posed by the game's own run. Click or press a key to skip. */
const TitleCard = {
  Z: 500, done: false,
  start(force) {
    if (this.done || (!force && navigator.webdriver)) return; this.done = true;
    let o = document.getElementById('kgCard'); if (!o) { if (!force) return; o = document.createElement('div'); o.id = 'kgCard'; o.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#050403;display:flex;align-items:center;justify-content:center;opacity:1;transition:opacity .9s'; o.innerHTML = '<div id="kgText" style="text-align:center;transform:translateY(-9vh)"><div style="font:600 clamp(34px,5.2vw,84px)/1.1 Georgia,serif;letter-spacing:.2em;color:#e8c880">KINEMATIC GAMES</div><div style="margin-top:1.4vh;font:italic clamp(15px,1.7vw,26px) Georgia,serif;letter-spacing:.34em;color:#a8936a">presents</div></div><canvas id="kgRun" style="position:absolute;left:0;bottom:0;width:100%;height:38vh"></canvas>'; document.body.appendChild(o); }
    this.o = o;
    this.t0 = performance.now(); this.last = this.t0; this.skip = () => this.end(); addEventListener('keydown', this.skip, true); o.addEventListener('pointerdown', this.skip);
    try { this.cast(); } catch (e) { console.warn('title card cast', e && e.message); this.chars = null; }
    const loop = () => { if (!this.o) return; const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; const t = (now - this.t0) / 1000; try { this.frame(t, dt); } catch (e) { console.warn('title card', e && e.message); this.chars = null; } if (t > 6.6) return this.end(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  },
  cast() {
    const cv = document.getElementById('kgRun'), w = Math.min(1920, Math.max(640, innerWidth)), h = Math.round(w * (innerHeight * 0.38) / innerWidth); cv.width = w; cv.height = h; this.cv = cv; this.ctx = cv.getContext('2d'); this.w = w; this.h = h;
    this.cam = new THREE.PerspectiveCamera(17, w / h, 1, 60); this.span = 2.9 * (w / h) / 2 + 1.2;   /* how far off-centre the edge of the picture is, plus a margin */
    const mkc = (equip, app) => { const c = new Character(Object.assign({ scene: dollScene, preview: true, team: 'player', name: '', isPlayer: true, pos: new V3(-99, 0, this.Z), yaw: Math.PI / 2, equip }, app)); c.combatT = 1e9; c.snap(); return c; };
    const victim = mkc({ legs: 'trousers', feet: 'boots' }, { skin: SKINS[0], hair: HAIRS[0], hairStyle: 1, beard: false }), hunter = mkc({ head: 'helm_kettle', chest: 'chainmail', legs: 'pants_leather', feet: 'boots', main: 'sword' }, { skin: SKINS[1 % SKINS.length], hair: HAIRS[2 % HAIRS.length], hairStyle: 0, beard: true }); hunter.combatT = 5;
    this.chars = [{ c: victim, armless: true, at: 1.1, v: 5.3 }, { c: hunter, at: 2.05, v: 5.3 }];   /* the card itself has been up since the page first drew, so the chase starts soon after the cast is ready */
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
      for (const n of JOINTS) c.prevJ[n].copy(c.joints[n]); c.pose(dt); if (c.cape) c.cape.update(dt); c.orient(); if (a.armless && run) this.bleed(c, dt);
      if (run && Math.abs(x) < this.span) { a.ft = a.ft || [1, 1]; c.feet.forEach((ft, i) => { if (ft.t >= 1 && a.ft[i] < 1) { const pan = 1 - Math.min(1, Math.abs(x) / this.span) * 0.55; try { a.armless ? SFX.noise({ dur: 0.05, f: 300, f2: 140, q: 1, v: 0.11 * pan, type: 'lowpass' }) : (SFX.noise({ dur: 0.06, f: 220, f2: 110, q: 1, v: 0.14 * pan, type: 'lowpass' }), SFX.noise({ dur: 0.03, f: 2600, f2: 1800, q: 3, v: 0.022 * pan, type: 'bandpass' })); } catch (e) { } } a.ft[i] = ft.t; }); } }   /* a footfall for every step: bare and quick for the runner, heavier with a clink of mail for the swordsman */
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
