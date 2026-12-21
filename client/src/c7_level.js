/* Level progress and HUD. The full-screen progression atlas is installed in Local/Ascension/level-ui.js. */
const Level = {
  p:null, open:false,
  onProg(m) {
    const previous=this.p;
    this.p=m;
    this.bar();
    this.atlas?.refresh(previous);
    if (typeof Abil!=='undefined') Abil.render(true);
    if (typeof Lane!=='undefined') Lane.ui();
  },
  bar() {
    const p=this.p, el=$('xpwrap');
    if(!p) return;
    el.classList.remove('hidden');
    $('xplv').textContent='LV '+p.lvl;
    $('xpfill').style.width=(p.max ? 100 : Math.min(100,p.xp/Math.max(1,p.need)*100))+'%';
    el.title=(p.max ? 'Max level' : p.xp+' / '+p.need+' XP to level '+(p.lvl+1))+'  |  Progression';
    const h=SH.GALAXY.races && !p.moba ? SH.starState(p).heritage : 0;
    this.lastPacks=this.atlas?.packCount(p)??p.packs;
    const b=$('xpbadge'), pack=p.pack || this.lastPacks, stars=(p.spts||0)+(h||0);
    b.classList.toggle('hidden',!!p.moba || !(pack || stars || p.pts));
    b.innerHTML=['<kbd>'+escH(Keys.lab.K||'K')+'</kbd>',p.pts && p.pts+' stat'+(p.pts===1?'':'s'),stars && stars+' star'+(stars===1?'':'s'),pack && (p.pack?'Reveal pack':this.lastPacks+' pack'+(this.lastPacks===1?'':'s'))].filter(Boolean).join(' &middot; ');
  },
  toggle(on) { this.atlas?.show((on ?? !this.open) ? 'stats' : null); },
  render() { this.atlas?.syncGear(); }
};

/* ================= ABILITIES: Z = class, X / T = race ================= */
const Abil = {
  slots: [null, null, null, null, null], at: 0, night: false,
  onYou(m) {
    // Bleeding can send a fresh 'you' every snapshot. Keep cooldowns current
    // without replacing the buttons unless their content changed.
    const blood=m.blood||0, slots=m.ab||[null,null,null,null,null];
    const changed=blood!==this.blood || slots.length!==this.slots.length ||
      slots.some((s,i)=>s?.[0]!==this.slots[i]?.[0]);
    this.blood=blood; this.slots=slots;
    this.at=performance.now()/1000; this.night=!!m.night;
    if(Level.p&&Level.atlas&&Level.lastPacks!==Level.atlas.packCount(Level.p))Level.bar();
    this.render(changed);
  },
  use(i) { if (!Net.you || Net.you.dead || G.invOpen) return; send({ t: 'abil', slot: i }); },
  render(full){
    const bar=$('abilbar');
    if(full)this.dirty=true; // Keep changes pending while the lane HUD is active.
    if(!Net.you)return;
    if(typeof Lane!=='undefined' && Lane.side){bar.classList.add('hidden'); return;}
    bar.classList.remove('hidden');
    const order=[2,5,6,3,4],elapsed=performance.now()/1000-this.at,p=Level.p;
    if(this.dirty || bar.children.length!==6 || bar.dataset.kv!==String(Keys.ver)){
      bar.dataset.kv=String(Keys.ver);
      const st=p?SH.starState(p):null, open=st?.slots||1;
      const home=p?.cls, branch=SH.GALAXY.classes?.[st?.main],cls=branch||SH.CLASSES[home];
      const ico=(k,n)=>Level.atlas?.icon(k,n)||'&#10022;';
      const color=SH.GALAXY.col[home]||'#dec086';
      const crest=`<button class="ab clsb" style="order:1;color:${color};border-color:${color}" title="Develop your class in the Galaxy (${escH(Keys.label('galaxy'))})"><span>${ico(home,20)}<br>${escH(cls?.name||'Class')}</span></button>`;
      bar.innerHTML=crest+this.slots.map((s,i)=>{
        const locked=(i===3&&open<2)||(i===4&&open<3),A=s&&SH.ABIL[s[0]],key=escH(Keys.label('ab'+(i+1)));
        if(i===0||i>2)return `<button class="ab empty" style="order:${order[i]};display:none"></button>`;   /* the assignable skill slots now live on the F1-F10 bar */
        if(!A)return `<button class="ab empty" style="order:${order[i]};${locked?'display:none':''}" title="Assign a skill in the Galaxy"><kbd>${key}</kbd></button>`;
        const art=i===1||i===2?'heritage':SH.magic?.spells[s[0]]?'spellbook':A.mana?'mage':A.fx==='heal'?'con':home;
        const cd=Math.round(A.cd*(1-(st?.upgrades[s[0]]||0))*100)/100;
        const blood=s[0]==='consume'&&this.blood?`<span style="position:absolute;right:2px;top:1px;font:700 10px system-ui;color:#ff6a5a">x${this.blood}</span>`:'';
        return `<button class="ab" data-i="${i}" style="order:${order[i]}" title="${escH(A.name+' - '+A.desc+' Cooldown '+cd+' s.')}"><kbd>${key}</kbd><span>${ico(art,17)}<br>${escH(A.name)}</span><div class="cdv"></div><span class="cdt"></span>${blood}</button>`;
      }).join('');
      this.dirty=false;
    }
    this.slots.forEach((s,i)=>{
      const def=s&&SH.ABIL[s[0]],cell=bar.children[i+1],cover=cell?.querySelector('.cdv');
      if(!def||!cover)return;
      const left=Math.max(0,s[1]-elapsed);
      cell.classList.toggle('night',!!def.night&&!this.night);
      cover.style.height=(left>0?Math.min(100,left/Math.max(.01,def.cd)*100):0)+'%';
      cover.style.top='auto';
      const label=cell.querySelector('.cdt'), text=left>0?String(Math.ceil(left)):'';
      if(label.textContent!==text)label.textContent=text;
    });
  },
  fx(e) {
    const t = Net.chars.get(e.id); const p = t ? t.c.pos.clone() : new V3(e.x || 0, 0, e.z || 0); p.y = GH(p.x, p.z) + 0.1; const me = e.id === Net.myId;
    switch (e.a) {
      case 'phase': if (t) { const ms = []; const fade = o => { if (o.isMesh && o.material && !o.material.isArray) { ms.push([o, o.material]); o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.18; o.material.depthWrite = false; } }; for (const k in t.c.segs) t.c.segs[k].traverse(fade); for (const w of [t.c.weaponObj, t.c.offObj]) if (w) w.traverse(fade); setTimeout(() => { for (const [o, m0] of ms) o.material = m0; }, (e.t || 2.5) * 1000); for (let i = 0; i < 25; i++) FXS.spawn(p.clone().setY(p.y + rand(0.5, 2.4)), rand(-1, 1), rand(0, 1), rand(-1, 1), 0xcfe4ff, rand(0.4, 0.8)); SFX.tone({ f: 900, f2: 300, dur: 0.6, v: 0.18, type: 'sine', pos: p }); } break;
      case 'drainup': { const r = e.r || 6; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.28; FXS.spawn(new V3(e.x + Math.cos(a) * r, GH(e.x, e.z) + 0.2, e.z + Math.sin(a) * r), 0, rand(0.3, 0.8), 0, 0xa01818, rand(0.6, 1.0)); } SFX.tone({ f: 140, f2: 90, dur: 1.1, v: 0.3, type: 'sawtooth', pos: p }); break; }
      case 'drain': { const r = e.r || 6; for (const o of Net.chars.values()) { if (o === t || !o.c.alive) continue; const q = o.c.pos; if (Math.hypot(q.x - e.x, q.z - e.z) > r) continue; for (let i = 0; i < 12; i++) { const s0 = new V3(q.x, GH(q.x, q.z) + rand(0.6, 1.6), q.z); FXS.spawn(s0, (e.x - q.x) * rand(1.2, 1.8), rand(0.3, 1), (e.z - q.z) * rand(1.2, 1.8), 0xc01818, rand(0.4, 0.7)); } } break; }
      case 'split': for (let i = 0; i < 40; i++) FXB.spawn(p.clone().setY(p.y + 1.2), rand(-3, 3), rand(1, 4), rand(-3, 3), 0x8aa040, rand(0.5, 1), 1); G.shake = Math.max(G.shake, 0.3); break;
      case 'sk': { const A = SH.ABIL[e.s] || {}, col = A.fire ? 0xff7a30 : A.mana ? 0x8ab8ff : e.fx === 'buff' ? 0xffe08a : 0xf0e6d0, q = new V3(e.x, GH(e.x, e.z) + 0.15, e.z);
        if (e.fx === 'nova') { for (let i = 0; i < 70; i++) { const a = i / 70 * 6.28; FXS.spawn(q.clone().setY(q.y + 0.4), Math.cos(a) * e.r * 2.6, rand(0.2, 1.2), Math.sin(a) * e.r * 2.6, col, rand(0.4, 0.8)); } SFX.whoosh(q); if (me) G.shake = Math.max(G.shake, 0.15); }
        else if (e.fx === 'cone') { const f = new V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)); for (let i = 0; i < 50; i++) { const a = e.yaw + rand(-0.8, 0.8), sp = rand(4, 9) * e.r / 3; FXS.spawn(q.clone().setY(q.y + 0.9).addScaledVector(f, 0.6), Math.sin(a) * sp, rand(-0.2, 0.8), Math.cos(a) * sp, col, rand(0.3, 0.6)); } SFX.whoosh(q); }
        else if (e.fx === 'strike') { for (let i = 0; i < 14; i++) FXS.spawn(q.clone().setY(q.y + 1.1), rand(-2, 2), rand(0, 2), rand(-2, 2), 0xfff2c8, rand(0.2, 0.4)); }
        else if (e.fx === 'buff') { for (let i = 0; i < 34; i++) FXS.spawn(p.clone().add(new V3(rand(-0.5, 0.5), rand(0.2, 1.8), rand(-0.5, 0.5))), 0, rand(0.6, 1.4), 0, col, rand(0.6, 1.1)); if (e.r > 1) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; FXS.spawn(q.clone().setY(q.y + 0.2), Math.cos(a) * e.r, 0.3, Math.sin(a) * e.r, col, 0.7); } SFX.tone({ f: 392, f2: 784, dur: 0.45, v: 0.18, type: 'triangle', pos: p }); }
        break; }
      case 'second_wind': case 'shed': case 'resolve': for (let i = 0; i < 30; i++) FXS.spawn(p.clone().add(new V3(rand(-0.4, 0.4), rand(0.2, 1.6), rand(-0.4, 0.4))), 0, rand(0.6, 1.6), 0, e.a === 'resolve' ? 0xf3d998 : 0x8ae07a, rand(0.6, 1.1)); SFX.tone({ f: 330, f2: 660, dur: 0.5, v: 0.2, type: 'triangle', pos: p }); break;
      case 'vanish': Smoke.plume(p.clone().setY(p.y + 0.8), new V3(0, 0.3, 0), 0.6, 10); SFX.whoosh(p); break;
      case 'unhide': for (let i = 0; i < 14; i++) FXS.spawn(p.clone().setY(p.y + 1), rand(-1, 1), rand(0, 1), rand(-1, 1), 0xd8d4cc, 0.5); break;
      case 'blinkout': { const q = new V3(e.x, GH(e.x, e.z) + 1, e.z); for (let i = 0; i < 30; i++) FXS.spawn(q, rand(-1.5, 1.5), rand(-1, 2), rand(-1.5, 1.5), 0x9ab8ff, rand(0.3, 0.7)); SFX.zap(q); break; }
      case 'blink': for (let i = 0; i < 30; i++) FXS.spawn(p.clone().setY(p.y + 1), rand(-1.5, 1.5), rand(-1, 2), rand(-1.5, 1.5), 0x9ab8ff, rand(0.3, 0.7)); break;
      case 'slam': { const q = new V3(e.x, GH(e.x, e.z) + 0.1, e.z); SFX.boom(q); G.shake = Math.max(G.shake, me ? 0.4 : 0.2); for (let i = 0; i < 60; i++) { const a = i / 60 * 6.28; FXS.spawn(q, Math.cos(a) * e.r * 2.2, rand(0.5, 1.5), Math.sin(a) * e.r * 2.2, pick([0x6a5a40, 0x8a7a5a, 0x4a3a28]), rand(0.5, 0.9), 4); } Decals.add && Decals.add(e.x, e.z, e.r * 0.5, 0x2a2218, 0.006); break; }
      case 'stench': { const q = new V3(e.x, GH(e.x, e.z) + 0.6, e.z); for (let i = 0; i < 26; i++) { const pq = q.clone().add(new V3(rand(-2.5, 2.5), rand(0, 1.2), rand(-2.5, 2.5))); Smoke.puff(pq, rand(-0.3, 0.3), rand(0.1, 0.4), rand(-0.3, 0.3), rand(1.2, 2.2), rand(2.5, 4), 0.55); } SFX.noise({ dur: 1.2, f: 180, f2: 90, q: 0.8, v: 0.4, pos: q, a: 0.2 }); break; }
      case 'howl': case 'wolf': SFX.tone({ f: 260, f2: 520, dur: 0.6, v: 0.3, type: 'sawtooth', pos: p, a: 0.15 }); setTimeout(() => SFX.tone({ f: 520, f2: 300, dur: 1.4, v: 0.25, type: 'sawtooth', pos: p, a: 0.05 }), 550); if (me) G.shake = Math.max(G.shake, 0.15); break;
      case 'bite': { const v = Net.chars.get(e.t); if (v) { const q = v.c.joints.neck.clone(); SFX.squish(q); Blood.burst(q, new V3(0, 1, 0), 26, 1.6); } break; }
      case 'consume': { if (me) Abil.blood = (Abil.blood || 0); const q = new V3(e.x, GH(e.x, e.z) + 0.3, e.z); SFX.squish(q); Blood.burst(q, new V3(0, 1, 0), 30, 1.2); for (let i = 0; i < 20; i++) FXS.spawn(q, (p.x - q.x) * 2 + rand(-0.3, 0.3), rand(0.5, 1.5), (p.z - q.z) * 2 + rand(-0.3, 0.3), 0xb01818, rand(0.4, 0.7)); break; }
      case 'charge': case 'leap': for (let i = 0; i < 20; i++) FXS.spawn(p, rand(-1.5, 1.5), rand(0.3, 1.5), rand(-1.5, 1.5), pick([0x6a5a40, 0x8a7a5a]), rand(0.4, 0.8), 4); SFX.whoosh(p); break;
      case 'smite': { const q = new V3(e.x, GH(e.x, e.z), e.z); SFX.boom(q); for (let i = 0; i < 50; i++) FXS.spawn(q.clone().add(new V3(rand(-0.3, 0.3), rand(0, 3), rand(-0.3, 0.3))), 0, rand(1, 4), 0, pick([0xfff2c0, 0xffe080, 0xffffff]), rand(0.4, 0.9)); flashLight.position.copy(q).setY(q.y + 2); flashLight.intensity = 5; flashLight.color.set(0xfff0b0); break; }
      case 'heal_circle': { const q = new V3(e.x, GH(e.x, e.z) + 0.05, e.z); const ring = new THREE.Mesh(new THREE.RingGeometry(e.r - 0.18, e.r, 48), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(q); scene.add(ring);
        const fill = new THREE.Mesh(new THREE.CircleGeometry(e.r, 40), new THREE.MeshBasicMaterial({ color: 0xa8ff90, transparent: true, opacity: 0.16, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.copy(q); scene.add(fill); SFX.tone({ f: 523, f2: 784, dur: 0.8, v: 0.2, type: 'sine', pos: q });
        const t0 = performance.now(), iv = setInterval(() => { const k = (performance.now() - t0) / 1000; for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), rr = rand(0, e.r); FXS.spawn(new V3(e.x + Math.cos(a) * rr, GH(e.x, e.z) + 0.1, e.z + Math.sin(a) * rr), 0, rand(0.8, 1.6), 0, pick([0xb8ff9a, 0xffef9a]), 0.9); } if (k > e.dur) { clearInterval(iv); scene.remove(ring); scene.remove(fill); } }, 100); break; }
      case 'dirty_trick': { const q = new V3(e.x, GH(e.x, e.z) + 1.2, e.z), fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); for (let i = 0; i < 40; i++) FXS.spawn(q, fx * rand(3, 8) + rand(-2, 2), rand(-0.5, 1), fz * rand(3, 8) + rand(-2, 2), pick([0x8a7a5a, 0xb8a888, 0x6a5a40]), rand(0.4, 0.8), 6); SFX.whoosh(q); break; }
      case 'boulder': SFX.whoosh(p); G.shake = Math.max(G.shake, me ? 0.15 : 0.05); break;
      case 'rear': { SFX.boom(p); G.shake = Math.max(G.shake, me ? 0.25 : 0.1); for (let i = 0; i < 30; i++) FXS.spawn(p, rand(-2, 2), rand(0.5, 2), rand(-2, 2), pick([0x6a5a40, 0x8a7a5a]), rand(0.4, 0.9), 5); break; }
      case 'tail_whip': { const q = new V3(e.x, GH(e.x, e.z) + 0.3, e.z); SFX.whoosh(q); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; FXS.spawn(q, Math.cos(a) * 5, rand(0.2, 1), Math.sin(a) * 5, pick([0x6a5a40, 0x8a7a5a]), 0.5, 4); } break; }
      case 'tongue': { const v = Net.chars.get(e.t), q = new V3(e.x, e.y !== undefined ? e.y : GH(e.x, e.z) + 1.2, e.z), from = p.clone().setY(p.y + 1.3); const g = new THREE.BufferGeometry().setFromPoints([from, q]); const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xd05a6a })); scene.add(ln); setTimeout(() => scene.remove(ln), 220); SFX.squish(q); break; }
      case 'bone_chill': { const q = new V3(e.x, GH(e.x, e.z) + 0.3, e.z); SFX.frost(q); for (let i = 0; i < 70; i++) { const a = rand(0, 6.28); FXS.spawn(q, Math.cos(a) * rand(2, e.r * 2), rand(0, 1.5), Math.sin(a) * rand(2, e.r * 2), pick([0xc8f0ff, 0x9ad8ff, 0xffffff]), rand(0.5, 1), 1); } break; }
      case 'rally': SFX.tone({ f: 392, f2: 587, dur: 0.5, v: 0.25, type: 'square', pos: p }); for (let i = 0; i < 30; i++) FXS.spawn(p.clone().setY(p.y + 1.5), rand(-2, 2), rand(1, 3), rand(-2, 2), 0xf3d998, rand(0.5, 1)); break;
      case 'wail': { const q = new V3(e.x, GH(e.x, e.z) + 1.4, e.z); SFX.tone({ f: 620, f2: 380, dur: 1.4, v: 0.25, type: 'sine', pos: q, a: 0.3 }); SFX.tone({ f: 640, f2: 410, dur: 1.3, v: 0.15, type: 'triangle', pos: q, a: 0.25 }); for (let i = 0; i < 40; i++) { const a = rand(0, 6.28); FXS.spawn(q, Math.cos(a) * 6, rand(-0.5, 0.5), Math.sin(a) * 6, 0xc8dcff, 0.6); } break; }
      case 'portal': { SFX.zap(p); for (let i = 0; i < 40; i++) FXS.spawn(p.clone().setY(p.y + 1), rand(-1.5, 1.5), rand(-1, 2), rand(-1.5, 1.5), 0xb08aff, rand(0.4, 0.8)); break; }
      case 'snack': case 'stubborn': case 'cave_rage': case 'triple': case 'fey_step':
      default: for (let i = 0; i < 16; i++) FXS.spawn(p.clone().setY(p.y + 1), rand(-1, 1), rand(0, 1.5), rand(-1, 1), 0xf3d998, rand(0.4, 0.8));
    }
  }
};
setInterval(() => { if (Net.you) Abil.render(false); }, 200);

/* ================= AIM: preview a shot with the right mouse button ================= */
const Aim = {
  hover: null, pt: new V3(), tmp: new V3(), on: false, line: null, mark: null, dir: new V3(),
  init() {
    this.origin = new V3(); this.guidePoint = new V3(); this.guideHit = new V3();
    this.guideRay = new THREE.Ray(); this.guideBox = new THREE.Box3();
    const n = 360; this.buf = new Float32Array(n * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.buf, 3));
    this.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xd0d0d0, transparent: true, opacity: 0.75, depthWrite: false })); this.line.frustumCulled = false; this.line.renderOrder = 6; this.line.visible = false; scene.add(this.line);
    this.mark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf3d998, transparent: true, opacity: 0.85, depthWrite: false })); this.mark.visible = false; this.mark.renderOrder = 6; scene.add(this.mark);
  },
  // Use the host's launch velocity and 30 Hz gravity steps, including drop
  // beyond the zeroed distance. The endpoint stays on the terrain or cover.
  wandGuide(c) {
    const sx = Math.sin(c.yaw), sz = Math.cos(c.yaw);
    const saddle = SH.HORSE.saddle - .35;
    const origin = this.origin.set(c.pos.x + sx * .45,
      (Net.localY ?? 0) + 1.3 * SH.raceH(c.race, c.wolf) + (Net.mountId ? saddle : 0), c.pos.z + sz * .45);
    const target = this.tmp.copy(c.aim), actor = this.hover?.c;
    if (actor) {
      const sp = SH.SPECIES[this.hover.look.sp];
      const chest = sp ? clamp(sp.h * .55, .28, 2.2) : 1.05 * SH.raceH(actor.race, actor.wolf);
      const floor = actor.gyS ?? actor.gy ?? GH(actor.pos.x, actor.pos.z);
      target.set(actor.pos.x, floor + (actor.airY || 0) + chest + (actor.mountC ? saddle : 0), actor.pos.z);
    }
    if ((target.x - c.pos.x) * sx + (target.z - c.pos.z) * sz < .5)
      target.set(c.pos.x + sx * 10, origin.y, c.pos.z + sz * 10);
    const shot = SH.magic.wandShot(origin, target), dt = 1 / 30;
    this.on = true;
    c.launchDir = this.dir.set(shot.vx, shot.vy, shot.vz).normalize();
    const p = this.guidePoint.copy(origin), ray = this.guideRay, box = this.guideBox, hit = this.guideHit;
    const targetD = actor ? Math.hypot(target.x - origin.x, target.z - origin.z) : Infinity;
    let n = 1, color = 0x86f8e6, capped = false, closest;
    p.toArray(this.buf, 0);
    const cover = o => {
      if (o.box) {
        if (o.kind === 'rail' && Math.hypot(clamp(origin.x, o.x0, o.x1) - origin.x, clamp(origin.z, o.z0, o.z1) - origin.z) < 2.6) return;
        box.min.set(o.x0, (o.y0 ?? -Infinity) - .05, o.z0);
        box.max.set(o.x1, (o.y0 || 0) + o.h, o.z1);
        if (!ray.intersectBox(box, hit)) return;
      } else {
        // Trees, rocks and freestanding furniture use upright cylinders.
        if (!o.r) return;
        const a = ray.direction, b = ray.origin, x = b.x - o.x, z = b.z - o.z;
        const dot = a.x * x + a.z * z, len = a.x * a.x + a.z * a.z;
        const disc = dot * dot - len * (x * x + z * z - o.r * o.r);
        if (disc < 0 || !len) return;
        ray.at(Math.max(0, (-dot - Math.sqrt(disc)) / len), hit);
        if (hit.y >= o.h || (hit.x - o.x) ** 2 + (hit.z - o.z) ** 2 > o.r * o.r + .001) return;
      }
      const d = ray.origin.distanceToSquared(hit);
      if (d <= closest) { closest = d; p.copy(hit); capped = true; }
    };
    for (let i = 0; i < Math.ceil(shot.life / dt) && n < this.buf.length / 3; i++) {
      ray.origin.copy(p);
      shot.vy -= shot.g * dt;
      ray.direction.set(shot.vx, shot.vy, shot.vz).multiplyScalar(dt);
      p.add(ray.direction);
      closest = ray.direction.lengthSq();
      ray.direction.normalize();
      Col.near(p.x, p.z, 2.5, cover);
      const floor = Math.max(GH(p.x, p.z) + .02, SH.WL);
      if (p.y <= floor) { p.y = floor; capped = true; }
      if (!capped && Math.hypot(p.x - origin.x, p.z - origin.z) >= targetD && Math.abs(p.y - target.y) < .65) {
        color = 0xffd060; capped = true;
      }
      p.toArray(this.buf, n++ * 3);
      if (capped) break;
    }
    this.n = n; this.line.geometry.setDrawRange(0, n); this.line.geometry.attributes.position.needsUpdate = true;
    this.line.material.color.setHex(color); this.mark.material.color.setHex(color);
    this.line.visible = this.mark.visible = true; this.mark.position.copy(p);
  },
  update() {
    if (!this.line) this.init(); const c = me(), y = Net.you; this.on = false; if (c) c.launchDir = null;
    const w = y && SH.WEAPONS[y.equip.main]; const kind = w && w.ranged;
    const wand = kind === 'wand' && w.focus && !Level.p?.moba && y.equip.main !== 'crystal_ball';
    const ready = c && y && !y.dead && c.state === 'active' && Net.armed !== false && (wand || (kind === 'bow' ? c.drawing : (kind === 'xbow' || kind === 'gun') && c.loaded));
    if (!ready || !Input.rDown || G.invOpen || G.uiFocus || Build.type || BuildMode.on || Net.swim) { this.line.visible = this.mark.visible = false; return; }
    if (wand) return this.wandGuide(c);
    this.on = true; const type = kind === 'bow' ? 'arrow' : kind === 'xbow' ? 'bolt' : 'ball', g = kind === 'gun' ? 2.5 : 9.8;
    const T = c.aim, yaw = Math.atan2(T.x - c.pos.x, T.z - c.pos.z), fx = Math.sin(yaw), fz = Math.cos(yaw);
    const o = new V3(c.pos.x + fx * 0.45, (Net.localY || 0) + (type === 'ball' ? 1.3 : 1.35) * SH.raceH(c.race, c.wolf), c.pos.z + fz * 0.45);
    const tgt = T.clone(); if (this.hover) { const hc = this.hover.c; tgt.x = hc.pos.x; tgt.z = hc.pos.z; }
    const v = kind === 'bow' ? w.vel * (0.35 + 0.65 * clamp(c.drawAmt || 0, 0, 1)) : w.vel;
    // same aiming maths as the server
    const dx = tgt.x - o.x, dz = tgt.z - o.z, dy = tgt.y - o.y, d = Math.hypot(dx, dz) || 0.01, v2 = v * v, disc = v2 * v2 - g * (g * d * d + 2 * dy * v2), far = disc < 0;
    const th = far ? Math.PI / 4 : Math.atan((v2 - Math.sqrt(disc)) / (g * d)); this.dir.set(dx / d * Math.cos(th), Math.sin(th), dz / d * Math.cos(th)); c.launchDir = this.dir;
    const p = o.clone(), vel = this.dir.clone().multiplyScalar(v); let n = 0, hit = false; const B = this.buf;
    for (let i = 0; i < 359; i++) {
      B[n * 3] = p.x; B[n * 3 + 1] = p.y; B[n * 3 + 2] = p.z; n++; const st = 1 / 90; vel.y -= g * st; p.addScaledVector(vel, st);
      if (!far && Math.hypot(p.x - o.x, p.z - o.z) >= d) { B[n * 3] = tgt.x; B[n * 3 + 1] = tgt.y; B[n * 3 + 2] = tgt.z; n++; hit = true; break; }
      if (p.y < GH(p.x, p.z)) { B[n * 3] = p.x; B[n * 3 + 1] = GH(p.x, p.z); B[n * 3 + 2] = p.z; n++; break; }
    }
    this.n = n; this.line.geometry.setDrawRange(0, n); this.line.geometry.attributes.position.needsUpdate = true; this.line.visible = true;
    this.line.material.color.set(far ? 0xc08070 : this.hover ? 0xf3d998 : 0xd0d0d0);
    this.mark.visible = hit || n > 1; this.mark.position.set(B[(n - 1) * 3], B[(n - 1) * 3 + 1], B[(n - 1) * 3 + 2]); this.mark.material.color.set(this.hover ? 0xffd060 : 0xd0d0d0);
  }
};

// Single-hero state. The creator installs show() before opening the socket.
const CharSel = {list: [], pendingPlay: null};
