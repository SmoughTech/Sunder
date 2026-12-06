/* ================= PLANTS, STRUCTURES, LIGHTS, PLACEMENT (client) ================= */
const Plants = {
  map: new Map(), parts: {}, inst: {}, counts: {}, CAP: 700,
  init() {
    const ico = r => new THREE.IcosahedronGeometry(r, 0);
    const P = (geo, color, x, y, z, sx, sy, sz, ripeOnly, rz) => { const g = geo.clone(); if (rz) g.rotateZ(rz); g.scale(sx || 1, sy || 1, sz || 1); g.translate(x, y, z); return { geo: g, mat: mat(color, { rough: 0.9 }), ripe: !!ripeOnly }; };
    const blade = new THREE.ConeGeometry(0.035, 1, 3);
    this.parts = {
      berry: [P(ico(0.5), 0x2f4f24, 0, 0.32, 0, 1, 0.75, 1), P(ico(0.32), 0x355a2a, 0.25, 0.42, 0.1)].concat([[0.3, 0.45, 0.25], [-0.25, 0.5, 0.2], [0.1, 0.62, -0.25], [-0.3, 0.35, -0.2], [0.38, 0.3, -0.1], [0, 0.55, 0.38]].map(([x, y, z]) => P(new THREE.SphereGeometry(0.045, 6, 4), 0xc0182a, x, y, z, 1, 1, 1, true))),
      fiber: [P(blade, 0x7a7a3a, 0, 0.08, 0, 1.2, 0.16, 1.2)].concat([[0, 0, 0, 0], [0.08, 0, 0.05, 0.2], [-0.07, 0, 0.04, -0.25], [0.02, 0, -0.08, 0.15], [-0.05, 0, -0.05, -0.1]].map(([x, , z, rz]) => P(blade, 0xa0a050, x, 0.5, z, 1, 1, 1, true, rz))),
      mushroom: [P(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 6), 0xe8dcc0, 0, 0.06, 0, 1, 1, 1, true), P(new THREE.SphereGeometry(0.08, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xa8402a, 0, 0.11, 0, 1, 0.9, 1, true)],
      carrot: [P(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 6), 0x5a4630, 0, 0.02, 0)].concat([-0.35, 0, 0.35].map(a => P(blade, 0x4a8a2a, Math.sin(a) * 0.06, 0.16, 0, 0.6, 0.3, 0.6, true, a))),
      onion: [P(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 6), 0x5a4630, 0, 0.02, 0)].concat([-0.15, 0.15].map(a => P(blade, 0x3a6a3a, Math.sin(a) * 0.04, 0.22, 0, 0.5, 0.42, 0.5, true, a)))
    };
    for (const t in this.parts) { this.counts[t] = 0; this.inst[t] = this.parts[t].map(pp => { const m = new THREE.InstancedMesh(pp.geo, pp.mat, this.CAP); m.count = 0; m.castShadow = t === 'berry'; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }); }
  },
  load(list) {
    this.map.clear(); for (const t in this.counts) { this.counts[t] = 0; for (const m of this.inst[t]) m.count = 0; }
    for (const r of list) {
      const [id, type, x, z, ripe] = r; if (!this.parts[type]) continue; const idx = this.counts[type]++; if (idx >= this.CAP) continue;
      const k = 0.8 + ((id * 7919) % 100) / 250; const q = new THREE.Quaternion().setFromAxisAngle(UP, (id * 2.399) % 6.28);
      const p = { id, type, x, z, ripe: !!ripe, idx, M: new THREE.Matrix4().compose(new V3(x, 0, z), q, new V3(k, k, k)) };
      this.map.set(id, p); this.apply(p);
    }
    for (const t in this.inst) for (const m of this.inst[t]) { m.count = this.counts[t]; m.instanceMatrix.needsUpdate = true; }
  },
  apply(p) { const parts = this.parts[p.type], inst = this.inst[p.type]; for (let i = 0; i < parts.length; i++) { inst[i].setMatrixAt(p.idx, (!parts[i].ripe || p.ripe) ? p.M : ZERO_M); inst[i].instanceMatrix.needsUpdate = true; } },
  set(r) { const p = this.map.get(r[0]); if (!p) return; p.ripe = !!r[4]; this.apply(p); },
  nearest(x, z, rad) { let best = null, bd = rad; for (const p of this.map.values()) { if (!p.ripe) continue; const d = Math.abs(p.x - x) + Math.abs(p.z - z); if (d > rad * 1.5) continue; const dd = Math.hypot(p.x - x, p.z - z); if (dd < bd) { bd = dd; best = p; } } return best; }
};

/* ---------- structures ---------- */
function structModel(type, ghost) {
  const g = new THREE.Group(); const m = c => ghost ? GHOST_MAT : mat(c);
  if (type === 'campfire') {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const s = mk(GEOS.ico || (GEOS.ico = new THREE.IcosahedronGeometry(1, 0)), m(0x7d7a74), Math.cos(a) * 0.48, 0.07, Math.sin(a) * 0.48); s.scale.set(0.13, 0.09, 0.11); s.rotation.y = a; g.add(s); }
    for (let i = 0; i < 4; i++) { const l = mk(cyl(0.05, 0.06, 0.75, 6), m(0x4a3424), 0, 0.2, 0); l.rotation.set(0.95, i * Math.PI / 2 + 0.4, 0); g.add(l); }
    if (!ghost) { const ash = mk(cyl(0.3, 0.32, 0.02, 10), mat(0x2a2420), 0, 0.01, 0); g.add(ash); const emb = mk(sph(0.14, 8), mat(0xff5a10, { emissive: 0xff4a00 }), 0, 0.06, 0); emb.scale.y = 0.4; emb.visible = false; g.add(emb); g.userData.embers = emb; }
  } else if (type === 'crafting_table') {
    const top = mk(box(1.25, 0.08, 0.72), m(0x9a7448), 0, 0.82, 0); g.add(top);
    for (const [x, z] of [[-0.55, -0.28], [0.55, -0.28], [-0.55, 0.28], [0.55, 0.28]]) g.add(mk(box(0.09, 0.8, 0.09), m(0x6a4a2a), x, 0.4, z));
    g.add(mk(box(1.1, 0.06, 0.06), m(0x6a4a2a), 0, 0.25, -0.28)); g.add(mk(box(1.1, 0.06, 0.06), m(0x6a4a2a), 0, 0.25, 0.28));
    if (!ghost) { const ax = weaponModel('stone_axe'); ax.rotation.set(Math.PI / 2, 0, 0.6); ax.position.set(-0.25, 0.88, 0.05); g.add(ax); const fb = resourceModel('fiber'); fb.position.set(0.35, 0.87, -0.1); g.add(fb); g.add(mk(box(0.3, 0.12, 0.2), mat(0x7d7a74), 0.25, 0.92, 0.15)); }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = !ghost; o.receiveShadow = !ghost; } });
  return g;
}
const GHOST_MAT = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.35, depthWrite: false });
const Structs = {
  map: new Map(),
  clear() { for (const s of this.map.values()) { scene.remove(s.obj); if (s.col) Col.remove(s.col); } this.map.clear(); },
  load(list) { this.clear(); for (const d of list) this.set(d); },
  set(d) {
    let s = this.map.get(d.id); const B = SH.BUILDS[d.type]; if (!B) return;
    if (s && s.built !== !!d.built) { scene.remove(s.obj); if (s.col) Col.remove(s.col); this.map.delete(d.id); s = null; }
    if (!s) {
      const obj = structModel(d.type, !d.built); obj.position.set(d.x, 0, d.z); obj.rotation.y = d.rot || 0; scene.add(obj);
      s = { id: d.id, type: d.type, x: d.x, z: d.z, r: B.r, obj, built: !!d.built };
      if (s.built) s.col = Col.add({ x: d.x, z: d.z, r: B.r, h: B.h });
      this.map.set(d.id, s);
    }
    Object.assign(s, { have: d.have || {}, fuel: d.fuel || 0, slots: d.slots || [], owner: d.owner, at: performance.now() / 1000 });
    if (s.obj.userData.embers) s.obj.userData.embers.visible = s.fuel > 0;
    if (UI.fireId === s.id) UI.renderFire();
  },
  remove(id) { const s = this.map.get(id); if (!s) return; scene.remove(s.obj); if (s.col) Col.remove(s.col); this.map.delete(id); if (UI.fireId === id) UI.closeFire(); },
  fuelNow(s) { return Math.max(0, s.fuel - (s.fuel > 0 ? performance.now() / 1000 - s.at : 0)); },
  lit(s) { return s.type === 'campfire' && s.built && this.fuelNow(s) > 0; },
  nearest(x, z, rad, fn) { let best = null, bd = rad; for (const s of this.map.values()) { if (fn && !fn(s)) continue; const d = Math.hypot(s.x - x, s.z - z) - s.r; if (d < bd) { bd = d; best = s; } } return best; },
  missing(s) { const B = SH.BUILDS[s.type]; return Object.keys(B.needs).filter(k => (s.have[k] || 0) < B.needs[k]).map(k => `${B.needs[k] - (s.have[k] || 0)} ${k}${B.needs[k] - (s.have[k] || 0) > 1 ? (k === 'branch' ? 'es' : 's') : ''}`); },
  step(dt) {
    for (const s of this.map.values()) {
      if (!this.lit(s)) continue;
      const p = _sfx.set(s.x, 0.15, s.z); const k = Math.min(1, this.fuelNow(s) / 30 + 0.4);
      if (Math.random() < 0.9 * k) FXB.spawn(p, rand(-0.25, 0.25), rand(1, 2.2), rand(-0.25, 0.25), pick([0xff7a1a, 0xffa030, 0xff5010, 0xffc060]), rand(0.35, 0.8), -1.2);
      if (Math.random() < 0.15) FXS.spawn(p, rand(-0.5, 0.5), rand(2, 4), rand(-0.5, 0.5), 0xffd080, rand(0.6, 1.2), 1);
    }
  }
};
const _sfx = new V3();

/* ---------- dynamic lights: nearest fires and torches ---------- */
const Lights = {
  pool: [],
  init() { for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xff9a40, 0, 10, 2); scene.add(l); this.pool.push(l); } },
  update() {
    const src = []; const T = G.camTarget;
    for (const s of Structs.map.values()) if (Structs.lit(s)) src.push({ x: s.x, y: 0.7, z: s.z, i: 2.4, d: (s.x - T.x) ** 2 + (s.z - T.z) ** 2 });
    const nk = 0.35 + 0.65 * (G.night || 0); for (const l of Town.lights) src.push({ x: l.x, y: l.y, z: l.z, i: l.i * nk, d: (l.x - T.x) ** 2 + (l.z - T.z) ** 2 });
    for (const e of Net.chars.values()) { const c = e.c; if (c.offObj && c.offDef && c.offDef.id === 'torch' && c.offObj.visible) { const p = c.offObj.localToWorld(_sfx.set(0, 0.55, 0)); src.push({ x: p.x, y: p.y, z: p.z, i: 1.6, d: (p.x - T.x) ** 2 + (p.z - T.z) ** 2, torch: c }); } }
    src.sort((a, b) => a.d - b.d);
    const flick = 0.85 + Math.sin(performance.now() * 0.013) * 0.08 + Math.random() * 0.07;
    for (let i = 0; i < this.pool.length; i++) { const l = this.pool[i], s = src[i]; if (s) { l.position.set(s.x, s.y, s.z); l.intensity = s.i * flick; } else l.intensity = 0; }
    for (const s of src) if (s.torch && Math.random() < 0.6) FXB.spawn(_sfx.set(s.x, s.y, s.z), rand(-0.1, 0.1), rand(0.4, 1), rand(-0.1, 0.1), pick([0xff7a1a, 0xffa030]), rand(0.2, 0.4), -1);
  }
};

/* ---------- placement mode ---------- */
const groundPlane = new THREE.Plane(new V3(0, 1, 0), 0), _gp = new V3();
const Build = {
  type: null, rot: 0, ghost: null, valid: false, pos: new V3(),
  start(type) { this.cancel(); this.type = type; this.rot = 0; this.ghost = structModel(type, true); scene.add(this.ghost); UI.toggleCraft(false); feed(`Placing ${SH.BUILDS[type].name}: left-click to place, R to rotate, right-click to cancel`, 'info'); },
  cancel() { if (this.ghost) scene.remove(this.ghost); this.ghost = null; this.type = null; },
  update() {
    if (!this.type) return; const c = me(); if (!c || !c.alive) return this.cancel();
    ndc.set(Input.mx / innerWidth * 2 - 1, -(Input.my / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.ray.intersectPlane(groundPlane, _gp); if (!hit) return;
    const dx = _gp.x - c.pos.x, dz = _gp.z - c.pos.z, d = Math.hypot(dx, dz); if (d > 5) { _gp.x = c.pos.x + dx / d * 5; _gp.z = c.pos.z + dz / d * 5; }
    this.pos.set(_gp.x, 0, _gp.z); this.ghost.position.copy(this.pos); this.ghost.rotation.y = this.rot;
    const B = SH.BUILDS[this.type]; let ok = Math.abs(_gp.x) < ARENA - 1.5 && Math.abs(_gp.z) < ARENA - 1.5 && !SH.inTown(_gp.x, _gp.z, 1.5);
    Col.near(_gp.x, _gp.z, 3, o => { if (o.box) { if (Math.hypot(_gp.x - clamp(_gp.x, o.x0, o.x1), _gp.z - clamp(_gp.z, o.z0, o.z1)) < B.r + 0.1) ok = false; return; } if (o.h >= 0.3 && Math.hypot(o.x - _gp.x, o.z - _gp.z) < o.r + B.r + 0.15) ok = false; });
    for (const s of Structs.map.values()) if (Math.hypot(s.x - _gp.x, s.z - _gp.z) < s.r + B.r + 0.1) ok = false;
    this.valid = ok; GHOST_MAT.color.setHex(ok ? 0x9fd0ff : 0xff6a5a);
  },
  place() { if (!this.type || !this.valid) { if (this.type) feed('Something is in the way.', 'info'); return; } send({ t: 'place', type: this.type, x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2), rot: +this.rot.toFixed(2) }); this.cancel(); }
};
