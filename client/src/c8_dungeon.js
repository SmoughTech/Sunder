
/* ================= ARENAS (dungeon instances) AND PORTALS ================= */
const Dungeons = {
  list: new Map(), lights: [], dark: null,
  set(d) {
    if (this.list.has(d.id)) return; const g = new THREE.Group(), T = d.tile, n = d.n, y = SH.DUN.y;
    if (!this.dark) { this.dark = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: 0x050405 })); this.dark.rotation.x = -Math.PI / 2; this.dark.position.set(SH.DUN.x + 1800, y - 0.06, 0); scene.add(this.dark); }
    // floor tiles: one plane per floor tile, slightly varied stone
    const fg = new THREE.PlaneGeometry(T * 0.98, T * 0.98); fg.rotateX(-Math.PI / 2); const fm = [0x4a4540, 0x433e3a, 0x504a44].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (d.g[j * n + i] === '1') { const m = new THREE.Mesh(fg, fm[(i * 7 + j * 13) % 3]); m.position.set(d.x0 + (i + 0.5) * T, y + 0.005, d.z0 + (j + 0.5) * T); m.receiveShadow = true; g.add(m); }
    const wm = new THREE.MeshStandardMaterial({ color: 0x5a544c, roughness: 0.92 }), cols = [], torches = [];
    for (const [x0, z0, x1, z1] of d.boxes) { const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 4.5, z1 - z0), wm); w.position.set((x0 + x1) / 2, y + 2.25, (z0 + z1) / 2); w.castShadow = w.receiveShadow = true; g.add(w); cols.push(Col.addBox({ x0, z0, x1, z1, y0: y, h: 4.5 })); }
    // a torch in every room, and lights that follow you to the nearest ones
    for (const [gi, gj] of d.gates || []) { const gx = d.x0 + (gi + 0.5) * T, gz = d.z0 + (gj + 0.5) * T; const gate = mk(new THREE.CircleGeometry(1.2, 20), new THREE.MeshBasicMaterial({ color: 0x1a0c14 }), 0, 0, 0); gate.rotation.x = -Math.PI / 2; gate.position.set(gx, y + 0.02, gz); g.add(gate); }
    for (const [li, lj] of d.lights || []) { const x = d.x0 + (li + 0.5) * T, z = d.z0 + (lj + 0.5) * T; const t = new THREE.Group(); t.add(mk(cyl(0.04, 0.05, 0.5, 6), mat(0x3a2a1a), 0, 0, 0)); t.add(mk(sph(0.09, 7), new THREE.MeshBasicMaterial({ color: 0xffb050 }), 0, 0.3, 0)); t.position.set(x, y + 2.3, z); g.add(t); torches.push(new V3(x, y + 2.6, z)); }
    scene.add(g); this.list.set(d.id, { d, g, cols, torches });
  },
  remove(id) { const o = this.list.get(id); if (!o) return; scene.remove(o.g); for (const c of o.cols) Col.removeBox(c); this.list.delete(id); },
  load(L) { for (const id of [...this.list.keys()]) this.remove(id); for (const d of L || []) this.set(d); },
  inside(x) { return x > SH.DUN.x; },
  update(dt) {
    if (!this.lights.length) for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa850, 0, 16, 1.6); scene.add(l); this.lights.push(l); }
    const c = me(); const inD = c && this.inside(c.pos.x); let ts = [];
    if (inD) for (const o of this.list.values()) for (const t of o.torches) ts.push(t); ts.sort((a, b) => a.distanceToSquared(c.pos) - b.distanceToSquared(c.pos));
    this.lights.forEach((l, i) => { const t = ts[i]; if (t && t.distanceTo(c.pos) < 30) { l.position.copy(t); l.intensity = 1.6 + Math.sin(G.time * 9 + i) * 0.15; } else l.intensity = 0; });
    Portals.update(dt);
  }
};
const Portals = {
  list: new Map(),
  set(p) { if (this.list.has(p.id)) return; const g = new THREE.Group(), col = p.kind === 'exit' ? 0x7ad8ff : [0, 0x9a7aff, 0xa86aff, 0xc05ae8, 0xe04ab8, 0xff3a6a][p.tier] || 0xa86aff;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 10, 36), new THREE.MeshBasicMaterial({ color: col })); ring.position.y = 1.15; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); disc.position.y = 1.15; g.add(disc);
    g.position.set(p.x, GH(p.x, p.z), p.z); scene.add(g); this.list.set(p.id, { p, g, ring, disc, col }); SFX.zap(g.position); },
  remove(id) { const o = this.list.get(id); if (o) { scene.remove(o.g); this.list.delete(id); } },
  load(L) { for (const id of [...this.list.keys()]) this.remove(id); for (const p of L || []) this.set(p); },
  nearest(x, z, r) { let best = null, bd = r; for (const o of this.list.values()) { const d = Math.hypot(o.p.x - x, o.p.z - z); if (d < bd) { bd = d; best = o.p; } } return best; },
  update(dt) { const cam = camera.position; for (const o of this.list.values()) { o.g.rotation.y = Math.atan2(cam.x - o.p.x, cam.z - o.p.z); o.disc.material.opacity = 0.35 + 0.15 * Math.sin(G.time * 3); o.ring.rotation.z += dt * 0.8; if (Math.random() < 0.5) { const a = rand(0, 6.28); FXS.spawn(new V3(o.p.x + Math.cos(a) * 0.9, o.g.position.y + 1.15 + Math.sin(a) * 0.9, o.p.z), -Math.cos(a) * 0.8, -Math.sin(a) * 0.8, 0, o.col, 0.8); } } }
};
