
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
    const hm = new THREE.MeshLambertMaterial({ color: 0x24421f }), wall = (cx, cz, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), hm); m.position.set(cx, M.y + 2.5, cz); g.add(m); };
    wall(M.x0 + M.len / 2, -M.half - 1.5, M.len + 6, 3); wall(M.x0 + M.len / 2, M.half + 1.5, M.len + 6, 3); wall(M.x0 - 1.5, 0, 3, M.half * 2 + 6); wall(M.x0 + M.len + 1.5, 0, 3, M.half * 2 + 6);
    scene.add(g); this.g = g;
  },
  /* each frame: the field is only there while you are, and you cannot walk off it */
  tick() {
    const c = me(), on = this.in(c && c.pos); if (on) { this.ensure(); const M = SH.MOBA, p = c.pos; p.x = clamp(p.x, M.x0 + 0.6, M.x0 + M.len - 0.6); p.z = clamp(p.z, -M.half + 0.6, M.half - 0.6); }
    if (this.g) this.g.visible = on;
    if (this.backAt) { const left = Math.ceil((this.backAt - performance.now()) / 1000), b = $('respawnBtn'); if (left > 0) b.textContent = `BACK AT THE CASTLE IN ${left} s`; else { this.backAt = 0; b.textContent = 'WAKE UP AGAIN (R)'; if (Net.you && Net.you.dead) send({ t: 'respawn' }); } }
  },
  /* the server says we have joined or left a match */
  set(m) { this.side = m.on ? m.side : ''; this.backAt = 0; $('respawnBtn').textContent = 'WAKE UP AGAIN (R)'; },
  died(wait) { this.backAt = performance.now() + wait * 1000; },
  tag(e) { const s = e.look.sd; return s ? (s === 'A' ? '#7ab0ff' : '#ff7a6a') : null; }
};
