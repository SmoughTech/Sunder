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
      const p = { id, type, x, z, ripe: !!ripe, idx, M: new THREE.Matrix4().compose(new V3(x, GH(x, z) - 0.02, z), q, new V3(k, k, k)) };
      this.map.set(id, p); this.apply(p);
    }
    for (const t in this.inst) for (const m of this.inst[t]) { m.count = this.counts[t]; m.instanceMatrix.needsUpdate = true; }
  },
  apply(p) { const parts = this.parts[p.type], inst = this.inst[p.type]; for (let i = 0; i < parts.length; i++) { inst[i].setMatrixAt(p.idx, (!parts[i].ripe || p.ripe) ? p.M : ZERO_M); inst[i].instanceMatrix.needsUpdate = true; } },
  set(r) { const p = this.map.get(r[0]); if (!p) return; p.ripe = !!r[4]; this.apply(p); },
  nearest(x, z, rad) { let best = null, bd = rad; for (const p of this.map.values()) { if (!p.ripe) continue; const d = Math.abs(p.x - x) + Math.abs(p.z - z); if (d > rad * 1.5) continue; const dd = Math.hypot(p.x - x, p.z - z); if (dd < bd) { bd = dd; best = p; } } return best; }
};

/* ---------- structures ---------- */
/* log building pieces. frac (0..1) shows real logs/planks stacked on an unfinished site */
function pieceModel(type, ghost, frac) {
  const g = new THREE.Group(), mats = []; g.userData.mats = mats; const H = SH.GRID / 2;
  const M = c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }); mats.push(m); return m; };
  const logM = M(0x6a4a30), endM = M(0xc8a070), plankM = M(0xa8804e), darkM = M(0x4a3424), thatchM = M(0xc8a85a), clothM = M(0xd8ccb0), blanketM = M(0x8a3a2a);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const logRow = (y, x0, x1) => { const lg = add(cyl(0.17, 0.17, x1 - x0 + 0.16, 8), logM, (x0 + x1) / 2, y, 0); lg.rotation.z = Math.PI / 2; for (const ex of [x0 - 0.081, x1 + 0.081]) { const e = add(cyl(0.16, 0.16, 0.01, 8), endM, ex, y, 0); e.rotation.z = Math.PI / 2; } };
  const rows = ghost ? Math.round(7 * (frac || 0)) : 7;
  if (ghost) { const B = SH.BUILDS[type]; const gb = type === 'log_floor' ? [2.4, 0.22, 2.4, 0.11] : type === 'log_roof' ? [2.6, 0.25, 2.6, 2.72] : type === 'bed' ? [1, 0.5, 2.1, 0.25] : [2.4, B.h, type === 'log_fence' || type === 'log_gate' ? 0.2 : 0.3, B.h / 2]; g.add(mk(box(gb[0], gb[1], gb[2]), GHOST_MAT, 0, gb[3], 0)); }
  if (type === 'log_wall') for (let i = 0; i < rows; i++) logRow(0.17 + i * 0.34, -H, H);
  else if (type === 'log_window') for (let i = 0; i < rows; i++) { const y = 0.17 + i * 0.34; if (i === 3 || i === 4) { logRow(y, -H, -0.45); logRow(y, 0.45, H); } else logRow(y, -H, H); if (!ghost && i === 6) { add(box(0.95, 0.06, 0.4), plankM, 0, 1.03, 0); for (const sx of [-1, 1]) { const sh = add(box(0.45, 0.66, 0.04), plankM, sx * 0.7, 1.36, 0.2); sh.rotation.y = sx * 0.5; } } }
  else if (type === 'log_doorway') {
    for (let i = 0; i < rows; i++) { const y = 0.17 + i * 0.34; if (i < 6) { logRow(y, -H, -0.55); logRow(y, 0.55, H); } else logRow(y, -H, H); }
    if (!ghost) { const piv = new THREE.Group(); piv.position.set(-0.55, 0, 0); g.add(piv); const d = new THREE.Mesh(box(1.08, 2.02, 0.07), plankM); d.position.set(0.54, 1.03, 0); d.castShadow = true; piv.add(d); for (const y of [0.4, 1.65]) { const b = new THREE.Mesh(box(1.0, 0.1, 0.03), darkM); b.position.set(0.54, y, 0.05); piv.add(b); } const hd = new THREE.Mesh(sph(0.035, 6), darkM); hd.position.set(0.95, 1.05, 0.07); piv.add(hd); g.userData.door = piv; }
  }
  else if (type === 'log_fence' || type === 'log_gate') {
    const gate = type === 'log_gate', posts = gate ? [-H, -0.72, 0.72, H] : [-H, 0, H], n = ghost ? Math.round(posts.length * (frac || 0)) : posts.length;
    posts.slice(0, n).forEach(x => add(cyl(0.07, 0.08, 1.12, 6), logM, x, 0.56, 0));
    if (!ghost || frac >= 0.99) { const segs = gate ? [[-H, -0.72], [0.72, H]] : [[-H, H]]; for (const [a, b] of segs) for (const y of [0.42, 0.88]) { const r = add(cyl(0.045, 0.045, b - a, 6), logM, (a + b) / 2, y, 0); r.rotation.z = Math.PI / 2; } }
    if (gate && !ghost) { const piv = new THREE.Group(); piv.position.set(-0.7, 0, 0); g.add(piv); for (const y of [0.3, 0.6, 0.9]) { const p = new THREE.Mesh(box(1.38, 0.1, 0.05), plankM); p.position.set(0.7, y, 0); p.castShadow = true; piv.add(p); } const br = new THREE.Mesh(box(0.06, 0.8, 0.05), darkM); br.position.set(0.7, 0.6, 0.03); br.rotation.z = 1.05; piv.add(br); g.userData.door = piv; }
  }
  else if (type === 'log_floor') {
    const np = ghost ? Math.round(8 * (frac || 0)) : 8;
    if (!ghost || np > 0) for (const z of [-0.9, 0, 0.9]) { const j = add(cyl(0.08, 0.08, 2.4, 6), logM, 0, 0.08, z); j.rotation.z = Math.PI / 2; }
    for (let i = 0; i < np; i++) add(box(2.4, 0.05, 0.29), i % 2 ? plankM : M(0xb89060), 0, 0.195, -1.05 + i * 0.3);
  }
  else if (type === 'log_roof') {
    if (!ghost || frac > 0) add(box(2.5, 0.05, 2.5), plankM, 0, 2.63, 0);
    if (!ghost) { add(box(2.62, 0.22, 2.62), thatchM, 0, 2.77, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, f = add(box(2.62, 0.12, 0.1), thatchM, Math.sin(a) * 1.3, 2.62, Math.cos(a) * 1.3); f.rotation.order = 'YXZ'; f.rotation.set(0.4, a, 0); } }
  }
  else if (type === 'bed') {
    if (!ghost || frac > 0) { add(box(1.0, 0.28, 2.1), plankM, 0, 0.14, 0); add(box(1.0, 0.62, 0.08), darkM, 0, 0.31, 1.03); }
    if (!ghost) { add(box(0.9, 0.14, 1.92), clothM, 0, 0.35, -0.02); add(box(0.6, 0.1, 0.3), M(0xf0e8dc), 0, 0.47, 0.78); add(box(0.94, 0.06, 1.25), blanketM, 0, 0.44, -0.35); }
  }
  return g;
}
function structModel(type, ghost, frac) {
  if (SH.BUILDS[type] && (SH.BUILDS[type].piece || type === 'bed')) return pieceModel(type, ghost, frac);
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
  clear() { for (const s of [...this.map.values()]) this.drop(s); this.map.clear(); },
  load(list) { this.clear(); for (const d of list) this.set(d); },
  set(d) {
    let s = this.map.get(d.id); const B = SH.BUILDS[d.type]; if (!B) return;
    const piece = !!(B.piece || d.type === 'bed');
    const frac = d.built ? 1 : Object.keys(B.needs).reduce((a, k) => a + Math.min(B.needs[k], (d.have || {})[k] || 0), 0) / Object.values(B.needs).reduce((a, n) => a + n, 0);
    if (s && (s.built !== !!d.built || (piece && !d.built && Math.abs(frac - s.frac) > 1e-3))) { this.drop(s); s = null; }
    if (!s) {
      const obj = structModel(d.type, !d.built, frac); obj.position.set(d.x, d.y || 0, d.z); obj.rotation.y = d.rot || 0; scene.add(obj);
      s = { id: d.id, type: d.type, x: d.x, y: d.y || 0, z: d.z, r: B.r, obj, built: !!d.built, piece, frac, slot: d.slot, rot: d.rot || 0, cols: [], doorAng: d.open ? -1.6 : 0 };
      if (s.built && !piece) s.col = Col.add({ x: d.x, z: d.z, r: B.r, h: (d.y || 0) + B.h, top: (d.y || 0) + B.h, standR: d.type === 'crafting_table' ? B.r * 0.8 : undefined });
      if (s.built && piece && obj.userData.mats && /wall|window|doorway|roof/.test(d.type)) { const bx = SH.pieceBoxes(d.type === 'log_roof' ? 'log_floor' : d.type, d.x, d.z, d.rot)[0]; const fb = d.type === 'log_doorway' ? { x0: Math.min(...SH.pieceBoxes(d.type, d.x, d.z, d.rot).map(b => b.x0)), x1: Math.max(...SH.pieceBoxes(d.type, d.x, d.z, d.rot).map(b => b.x1)), z0: Math.min(...SH.pieceBoxes(d.type, d.x, d.z, d.rot).map(b => b.z0)), z1: Math.max(...SH.pieceBoxes(d.type, d.x, d.z, d.rot).map(b => b.z1)) } : bx; Town.faders.push({ mats: obj.userData.mats, box: fb, h: d.type === 'log_roof' ? 3.0 : 2.6, fade: 1, roof: d.type === 'log_roof', sid: d.id }); }
      this.map.set(d.id, s);
    }
    if (piece && s.built && (s.open !== !!d.open || !s.cols.length)) { s.open = !!d.open; for (const o of s.cols) Col.removeBox(o); s.cols = []; for (const b of SH.pieceBoxes(d.type, d.x, d.z, d.rot, d.y || 0)) if (!(b.door && s.open)) s.cols.push(Col.addBox(b)); }
    Object.assign(s, { have: d.have || {}, fuel: d.fuel || 0, slots: d.slots || [], owner: d.owner, at: performance.now() / 1000 });
    if (s.obj.userData.embers) s.obj.userData.embers.visible = s.fuel > 0;
    if (UI.fireId === s.id) UI.renderFire();
  },
  drop(s) { scene.remove(s.obj); if (s.col) Col.remove(s.col); for (const o of s.cols || []) Col.removeBox(o); Town.faders = Town.faders.filter(f => f.sid !== s.id); this.map.delete(s.id); },
  remove(id) { const s = this.map.get(id); if (!s) return; this.drop(s); if (UI.fireId === id) UI.closeFire(); },
  fuelNow(s) { return Math.max(0, s.fuel - (s.fuel > 0 ? performance.now() / 1000 - s.at : 0)); },
  lit(s) { return s.type === 'campfire' && s.built && this.fuelNow(s) > 0; },
  nearest(x, z, rad, fn) { let best = null, bd = rad; for (const s of this.map.values()) { if (fn && !fn(s)) continue; const d = Math.hypot(s.x - x, s.z - z) - s.r; if (d < bd) { bd = d; best = s; } } return best; },
  missing(s) { const B = SH.BUILDS[s.type]; return Object.keys(B.needs).filter(k => (s.have[k] || 0) < B.needs[k]).map(k => `${B.needs[k] - (s.have[k] || 0)} ${k}${B.needs[k] - (s.have[k] || 0) > 1 ? (k === 'branch' ? 'es' : 's') : ''}`); },
  step(dt) {
    for (const s of this.map.values()) {
      const dr = s.obj.userData.door; if (dr) { const t = s.open ? -1.6 : 0; s.doorAng += (t - s.doorAng) * Math.min(1, dt * 7); dr.rotation.y = s.doorAng; }
      if (!this.lit(s)) continue;
      const p = _sfx.set(s.x, s.y + 0.15, s.z); const k = Math.min(1, this.fuelNow(s) / 30 + 0.4);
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
    for (const s of Structs.map.values()) if (Structs.lit(s)) src.push({ x: s.x, y: s.y + 0.7, z: s.z, i: 2.4, d: (s.x - T.x) ** 2 + (s.z - T.z) ** 2 });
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
  start(type) { this.cancel(); this.type = type; this.rot = 0; this.ghost = structModel(type, true, 0); scene.add(this.ghost); UI.toggleCraft(false); feed(SH.BUILDS[type].piece ? `Placing ${SH.BUILDS[type].name}: it snaps to the building grid. Left-click to place, right-click to cancel` : `Placing ${SH.BUILDS[type].name}: left-click to place, R to rotate, right-click to cancel`, 'info'); },
  cancel() { if (this.ghost) scene.remove(this.ghost); this.ghost = null; this.type = null; },
  update() {
    if (!this.type) return; const c = me(); if (!c || !c.alive) return this.cancel();
    ndc.set(Input.mx / innerWidth * 2 - 1, -(Input.my / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera);
    groundPlane.constant = -(c.groundY || 0); const hit = raycaster.ray.intersectPlane(groundPlane, _gp); if (!hit) return;
    const dx = _gp.x - c.pos.x, dz = _gp.z - c.pos.z, d = Math.hypot(dx, dz); if (d > 5) { _gp.x = c.pos.x + dx / d * 5; _gp.z = c.pos.z + dz / d * 5; }
    const B = SH.BUILDS[this.type];
    if (B.piece || this.type === 'bed') {
      let x = _gp.x, z = _gp.z, rot = Math.round(this.rot / (Math.PI / 2)) * (Math.PI / 2); this.slot = null;
      if (B.piece) { const sn = SH.snapPiece(this.type, x, z); x = sn.x; z = sn.z; rot = sn.rot; this.slot = sn.slot; this.cell = sn; }
      const base = SH.siteBase(this.type, x, z, rot); this.pos.set(x, base ?? GH(x, z), z); this.placeRot = rot; this.ghost.position.copy(this.pos); this.ghost.rotation.y = rot;
      let ok = base !== null && Math.abs(x) < ARENA - 2 && Math.abs(z) < ARENA - 2 && !SH.inTown(x, z, 2) && Math.hypot(x - c.pos.x, z - c.pos.z) < 6; this.why = ok ? '' : base === null ? 'The ground there is too steep or too wet.' : 'Too far, or inside the town.';
      if (ok && this.slot) for (const s of Structs.map.values()) if (s.slot === this.slot) { ok = false; this.why = 'Something is already built there.'; }
      if (ok && B.piece === 'roof') { const ed = SH.cellEdges(this.cell.i, this.cell.j); let n = 0; for (const s of Structs.map.values()) if (s.built && ed.includes(s.slot) && SH.BUILDS[s.type].h >= 2.5) n++; if (n < 2) { ok = false; this.why = 'A roof needs at least two finished walls around its square.'; } }
      if (ok) for (const b of SH.pieceBoxes(this.type, x, z, rot)) Col.near((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 3, o => { if (o.box || !(o.tree || o.standR)) return; const d = Math.hypot(o.x - clamp(o.x, b.x0, b.x1), o.z - clamp(o.z, b.z0, b.z1)); if (d < (o.tree ? o.r + 0.05 : o.r)) { ok = false; this.why = 'Something is in the way.'; } });
      this.valid = ok; GHOST_MAT.color.setHex(ok ? 0x9fd0ff : 0xff6a5a); return;
    }
    const nb = SH.siteBase(this.type, _gp.x, _gp.z, this.rot); this.pos.set(_gp.x, nb ?? GH(_gp.x, _gp.z), _gp.z); this.ghost.position.copy(this.pos); this.ghost.rotation.y = this.rot; this.placeRot = this.rot;
    let ok = nb !== null && Math.abs(_gp.x) < ARENA - 1.5 && Math.abs(_gp.z) < ARENA - 1.5 && !SH.inTown(_gp.x, _gp.z, 1.5);
    Col.near(_gp.x, _gp.z, 3, o => { if (o.box) { if (Math.hypot(_gp.x - clamp(_gp.x, o.x0, o.x1), _gp.z - clamp(_gp.z, o.z0, o.z1)) < B.r + 0.1) ok = false; return; } if (Math.hypot(o.x - _gp.x, o.z - _gp.z) < o.r + B.r + 0.15) ok = false; });
    for (const s of Structs.map.values()) if (Math.hypot(s.x - _gp.x, s.z - _gp.z) < s.r + B.r + 0.1) ok = false;
    this.valid = ok; this.why = ok ? '' : nb === null ? 'The ground there is too steep or too wet.' : ''; GHOST_MAT.color.setHex(ok ? 0x9fd0ff : 0xff6a5a);
  },
  place() { if (!this.type || !this.valid) { if (this.type) feed(this.why || 'Something is in the way.', 'info'); return; } const keep = !!SH.BUILDS[this.type].piece; send({ t: 'place', type: this.type, x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2), rot: +this.placeRot.toFixed(3) }); if (!keep || !(Input.keys.ShiftLeft || Input.keys.ShiftRight)) this.cancel(); }
};
