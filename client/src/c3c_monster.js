/* ================= BOSSES ================= */
// Big procedural monsters. They share the Beast interface (beast = true) so the net code,
// name tags and hit effects treat them like animals; only the model and animation differ.
const MONSTER_DEF = {
  minotaur: { kind: 'biped', s: 1.55 },
  giant: { kind: 'biped', s: 2.45 },
  centaur: { kind: 'centaur', s: 1.15 },
  eye: { kind: 'eye', s: 1.0, iris: 0x7a3aa8 },
  treant: { kind: 'biped', s: 2.7 }
};
const isMonster = sp => !!MONSTER_DEF[sp];
class Monster {
  constructor(o) {
    this.sp = o.sp; this.D = MONSTER_DEF[o.sp]; this.scene = scene; this.beast = true; this.monster = true; this.net = true;
    this.pos = (o.pos || new V3()).clone(); this.vel = new V3(); this.yaw = 0; this.faceYaw = 0; this.rYaw = 0; this.gy = undefined;
    this.alive = true; this.state = 'active'; this.gone = false; this.deadT = 0; this.fall = 0; this.bite = -1; this.casting = false; this.castA = 0;
    this.missing = new Set(); this.equip = {}; this.combat = { st: 'idle', dir: 'right' }; this.hp = 100; this.flinch = new V3(); this.flinchV = new V3();
    this.joints = {}; this.prevJ = {}; for (const n of JOINTS) { this.joints[n] = new V3(); this.prevJ[n] = new V3(); }
    this.rag = null; this.cape = null; this.weaponObj = null; this.offObj = null; this.ring = null; this.tag = null; this.rider = 0; this.sleeping = false;
    this.phase = 0; this.speed = 0; this.t = Math.random() * 10;
    this.build(); scene.add(this.root);
  }
  piv(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; }
  // Preserve the native animation pivots for Dread and the gameplay joints
  // used by effects. The boss mesh and its weapon attach to these pivots.
  arm(parent, side, len) {
    const sh = this.piv(parent, side * 0.27, 0.5, 0);
    const el = this.piv(sh, 0, -len, 0);
    return { sh, el, hand: this.piv(el, 0, -len * 0.95, 0) };
  }
  build() {
    const D = this.D, r = this.root = new THREE.Group(), body = this.body = this.piv(r, 0, 0, 0);
    body.scale.setScalar(D.s);
    if (D.kind === 'eye') {
      this.eyeG = this.piv(body, 0, 2.1, 0);
      this.glow = glowSprite(D.iris, 2.2); this.glow.position.set(0, 0, 0.9);
      this.eyeG.add(this.glow); this.headY = 2.9;
      return;
    }
    const horse = D.kind === 'centaur';
    this.hips = this.piv(body, 0, horse ? 1.15 : 0.95, 0);
    this.legs = [];
    for (const z of horse ? [0.55, -0.55] : [0]) for (const sd of [-1, 1]) {
      const h = this.piv(this.hips, sd * (horse ? 0.2 : 0.13), horse ? -0.15 : -0.05, z);
      this.legs.push({ h, k: this.piv(h, 0, horse ? -0.52 : -0.46, 0), front: z > 0, sd });
    }
    this.torso = this.piv(this.hips, 0, horse ? 0.25 : 0.1, horse ? 0.62 : 0);
    this.neck = this.piv(this.torso, 0, horse ? 0.68 : 0.66, 0);
    this.arms = [-1, 1].map(sd => this.arm(this.torso, sd, horse ? 0.3 : 0.36));
    this.headY = horse ? 2.3 : 1.95;
  }
  saddle(out) { return out.copy(this.pos); }
  die() { if (!this.alive) return; this.alive = false; this.state = 'dead'; this.fall = 0.001; this.deadT = 0; this.bite = -1; if (this.ring) this.ring.visible = false; }
  netUpdate(dt) {
    if (this.gone) return; this.t += dt;
    const lp = this._lp || (this._lp = this.pos.clone()); const md = Math.hypot(this.pos.x - lp.x, this.pos.z - lp.z); lp.copy(this.pos);
    const ms = dt > 0 && md < 4 ? md / dt : 0; this.speed += (Math.min(ms, 16) - this.speed) * Math.min(1, dt * 6);
    if (this.state === 'dead') { this.deadT += dt; this.fall = Math.min(1, this.fall + dt * 1.4); }
    if (this.bite >= 0) { this.bite += dt; if (this.bite > 0.6) this.bite = -1; }
    this.castA += ((this.casting ? 1 : 0) - this.castA) * Math.min(1, dt * 5);
    this.rYaw += angWrap(this.yaw - this.rYaw) * Math.min(1, dt * 6); this.pose(dt);
  }
  pose(dt) {
    const D = this.D, r = this.root, sp = this.speed, mv = clamp(sp / 2, 0, 1), s = D.s;
    const gy = this.gy ?? GH(this.pos.x, this.pos.z); r.position.set(this.pos.x, gy, this.pos.z); r.rotation.set(0, this.rYaw, 0);
    this.phase += dt * sp / (D.kind === 'centaur' ? 2.4 : 1.1 * s) * Math.PI * 2; const ph = this.phase;
    const cue = this.attackCue && EnemyTell.sample(this);
    if (cue) this.castA = cue.light; // Dread uses this for expressions and emissive inlays.
    const sw = this.bite >= 0 ? this.bite / 0.6 : -1, ca = cue ? 0 : this.castA;
    if (D.kind === 'eye') {
      const e = this.eyeG; e.rotation.z = 0; e.position.y = 2.1 + Math.sin(this.t * 1.6) * 0.15 - (this.fall > 0 ? ease(this.fall) * 1.6 : 0); e.rotation.x = this.fall > 0 ? ease(this.fall) * 1.2 : Math.sin(this.t * 0.7) * 0.06;
      this.glow.material.opacity = 0.25 + ca * 0.7; this.glow.visible = this.alive; const pul = 1 + ca * 0.08 * Math.sin(this.t * 20); e.scale.setScalar(pul);
    } else {
      const fall = this.fall > 0 ? ease(this.fall) : 0; this.body.rotation.x = -fall * Math.PI / 2 * 0.98; this.body.position.y = fall * 0.25 * s;
      if (D.kind === 'biped') {
        this.legs.forEach((L, i) => { const p = ph + i * Math.PI; L.h.rotation.x = Math.sin(p) * 0.55 * mv; L.k.rotation.x = Math.max(0, -Math.cos(p)) * 0.8 * mv; });
        this.hips.position.y = 0.95 - Math.abs(Math.sin(ph)) * 0.04 * mv; this.torso.rotation.y = Math.sin(ph) * 0.12 * mv;
        this.torso.rotation.x = 0.08 + (sw >= 0 ? (sw < 0.45 ? -0.25 * sw / 0.45 : 0.45 * Math.sin((sw - 0.45) / 0.55 * Math.PI)) : 0) + ca * -0.15;
      } else {
        this.legs.forEach(L => { const p = ph + (L.front ? 0 : Math.PI) + (L.sd > 0 ? Math.PI / 2 : 0); L.h.rotation.x = Math.sin(p) * 0.6 * mv; L.k.rotation.x = Math.max(0, Math.cos(p)) * 0.9 * mv; });
        this.torso.rotation.y = 0; this.hips.position.y = 1.15 + Math.abs(Math.sin(ph)) * 0.05 * mv; this.torso.rotation.x = -0.1 + (sw >= 0 ? 0.4 * Math.sin(sw * Math.PI) : 0);
      }
      const [aL, aR] = this.arms; const swing = Math.sin(ph) * 0.4 * mv;
      aL.sh.rotation.set(-swing - ca * 2.6, 0, -0.15 - ca * 0.3); aL.el.rotation.x = -0.3 - ca * 0.4;
      let rx = swing * 0.6 - 0.2, ez = -0.5;
      if (sw >= 0) { rx = sw < 0.45 ? -2.8 * sw / 0.45 : -2.8 + 3.6 * Math.min(1, (sw - 0.45) / 0.2); ez = -0.3; }
      aR.sh.rotation.set(rx - ca * 2.4, 0, 0.15 + ca * 0.3); aR.el.rotation.x = ez - ca * 0.3; aR.hand.rotation.x = 1.3;
      if (this.neck) this.neck.rotation.x = -0.1 + ca * -0.3;
    }
    if (cue) EnemyTell.boss(this, cue);
    // points the rest of the game uses (tags, blood, rings)
    const top = this.root.localToWorld(_mT.set(0, D.kind === 'eye' ? 2.9 : (this.headY + 0.2) * s, 0));
    this.joints.headTop.copy(top); this.joints.pelvis.set(this.pos.x, gy + (D.kind === 'eye' ? 2.1 : 1.0 * s), this.pos.z); this.joints.neck.copy(this.joints.pelvis).lerp(top, 0.75); this.joints.sternum.copy(this.joints.pelvis).lerp(top, 0.5);
    for (const n of ['face', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR']) this.joints[n].copy(this.joints.sternum); for (const n of ['hipL', 'hipR', 'knL', 'knR', 'ftL', 'ftR', 'toL', 'toR']) this.joints[n].copy(this.joints.pelvis);
  }
  applyImpulse(d, f) { } pain() { if (Math.random() < 0.4) beastCry(this); } knockdown() { } getUp() { } freeze() { } unfreeze() { } setCarry() { } rebuild() { } syncJoints() { }
  orient() { if (this.tag) this.tag.position.set(this.pos.x, this.joints.headTop.y + 0.5, this.pos.z); if (this.ring) this.ring.position.set(this.pos.x, (this.gy ?? GH(this.pos.x, this.pos.z)) + 0.02, this.pos.z); }
  dispose() { this.gone = true; scene.remove(this.root); if (this.tag) scene.remove(this.tag); if (this.ring) scene.remove(this.ring); }
}
const _mT = new V3();

/* Time the body and the hand flare from the same attack event. The network
   owns movement and damage. The poses are offsets on the normal gait, before
   the grip, hand IK and HD/Dread skinning passes. */
const EnemyTell = (() => {
  // Each pair is anticipation, release. Hand targets are relative to the
  // chest in the character's right/up/forward basis. The last three values
  // are the grip axis. A held weapon stays attached through the follow-through.
  function key(turn, lean, drop, right, left, blade) { return { turn, lean, drop, right, left, blade }; }
  function move(color, time, from, to) { return { color: new THREE.Color(color), time, from, to }; }
  const moves = {
    throw: move(0xffdb90, .53,
      key(.63,-.21,.1, [.34,.42,-.14],[-.18,.12,.52], [.31,.85,-.41]),
      key(-.42,.35,.08, [.07,.13,.61],[-.41,-.24,-.1], [-.3,.04,1])),
    aim: move(0xffdf9a, .46,
      key(.14,.14,.08, [.24,.31,.29],[-.19,.04,.38], [.12,.52,.87]),
      key(-.14,-.07,.04, [.08,.17,.58],[-.22,-.09,.1], [.02,.1,1])),
    fan: move(0xff702e, .83,
      key(.72,-.1,.13, [.61,.22,.06],[-.11,.07,.42], [.79,.59,.22]),
      key(-.61,.22,.12, [-.16,.05,.49],[-.52,-.08,.15], [-.74,.11,.66])),
    spiral: move(0xae66ff, 1,
      key(-.47,-.19,.05, [.36,.48,.16],[-.53,-.22,.12], [.38,.88,.29]),
      key(.31,.11,.05, [.64,.08,.27],[-.64,.08,.27], [.7,.28,.65])),
    pulse: move(0xff2857, 1,
      key(0,.36,.24, [.055,.08,.27],[-.055,.08,.27], [.02,1,.19]),
      key(0,-.26,.01, [.68,.18,.14],[-.68,.18,.14], [.8,.48,.36])),
    volley: move(0x83d8ff, .45,
      key(.34,-.16,.06, [.36,.36,.17],[-.21,.02,.42], [.21,.76,.64]),
      key(-.19,.19,.12, [.1,.1,.58],[-.18,.04,.47], [.04,.04,1])),
    slam: move(0xff7637, 1,
      key(.23,-.25,.04, [.2,.61,.04],[-.21,.53,.17], [.16,.74,-.65]),
      key(-.14,.73,.29, [.08,-.34,.44],[-.18,-.32,.4], [-.04,-.57,.84])),
    rings: move(0xa694ff, 1.1,
      key(-.1,-.24,.03, [.35,.53,.21],[-.35,.53,.21], [.12,1,.09]),
      key(.04,.38,.14, [.46,-.14,.43],[-.46,-.14,.43], [.23,-.48,.88])),
    charge: move(0xff582b, .78,
      key(.43,.46,.24, [.31,-.19,-.19],[-.17,.21,.42], [.22,.08,1]),
      key(.21,.53,.07, [.19,.05,.36],[-.19,.15,.49], [-.05,.06,1])),
    drain: move(0xe53477, 1,
      key(-.16,.31,.13, [.28,.13,.53],[-.28,.13,.53], [.08,.14,1]),
      key(.17,-.25,.06, [.09,.18,.22],[-.09,.18,.22], [.23,.92,.36])),
    summon: move(0x93ffb7, .8,
      key(-.14,.32,.22, [.49,-.24,.24],[-.49,-.24,.24], [.48,-.36,.82]),
      key(.17,-.23,.01, [.44,.47,.19],[-.44,.47,.19], [.26,.96,.18]))
  };
  moves.rush = moves.charge;
  const active = new Map();
  function clear(c) { active.delete(c); c.attackCue = null; }
  function start(entry, e) {
    const c = entry.c;
    if (c.isPlayer || c === G.player || entry.look.kind === 'player') return false;
    if (e.s === 'cancel') { clear(c); return false; }
    const s = e.s || 'summon', pose = moves[s];
    // Preserve sound for legacy instantaneous casts such as phase and blink.
    if (!pose?.from) return true;
    const t = Number.isFinite(e.t) && e.t > 0 ? e.t : pose.time;
    const span = Number.isFinite(e.span) ? clamp(e.span, 0, 8) : 0;
    // Free the left hand to throw while carrying a weapon. A shield or
    // second weapon keeps its grip, so use the main arm to launch instead.
    const left = s === 'throw' && !!c.weaponObj && !c.offObj && c.hasLeftHand();
    c.attackCue = { s, pose, start: G.time, t, span, left, wind: 0, hit: 0,
      dx: e.dx || 0, dz: e.dz || 0, direction: e.turn < 0 ? -1 : 1,
      interval: e.interval > 0 ? e.interval : s === 'volley' ? .14 : s === 'spiral' ? .21 : span || 1,
      minor: s === 'aim' || s === 'throw' || s === 'rush' };
    active.set(c, entry);
    return !!sample(c);
  }
  function sample(c) {
    const a = c.attackCue, age = G.time - a.start, after = age - a.t;
    const entry = active.get(c);
    if (!entry || Net.chars.get(entry.id) !== entry || entry.c !== c || entry.asleep || c.gone ||
        !c.alive || c.state !== 'active' || c.hiddenFx || c.fow || c.frozen > 0 || c.sleeping ||
        c.combat?.st === 'stagger' || (after > 0 && (c.combat?.st === 'windup' || c.combat?.st === 'strike')) ||
        age < 0 || after > a.span + .38) {
      clear(c); return null;
    }
    const p = age / a.t, release = ease((p - .72) / .28);
    // Ease back between fan rows and contract before each new pulse. The
    // host shortens the interval when enraged, so drive recoil by wave phase.
    const wave = clamp(after, 0, a.span) / a.interval;
    const reload = Math.sin(wave * Math.PI) ** 2 * (a.s === 'pulse' ? .92 : a.s === 'fan' ? .64 : 0);
    const w = a.wind = ease(p / .65) * (1 - release) + reload;
    const h = a.hit = release * (1 - reload) * (1 - ease((after - a.span - .04) / .34));
    const { from, to } = a.pose;
    a.turn = from.turn * w + to.turn * h;
    a.lean = from.lean * w + to.lean * h;
    a.drop = from.drop * w + to.drop * h;
    a.sweep = a.s === 'spiral' ? h * a.direction * Math.sin(wave * Math.PI / 3) : 0;
    a.kick = a.s === 'volley' ? h * Math.sin(2 * Math.PI * wave) : 0;
    a.turn += .59 * a.sweep;
    if (a.left) a.turn *= -1;
    a.lean -= .07 * a.kick;
    a.p = clamp(p, 0, 1);
    a.light = ease(p / .3) * (1 - ease((after - a.span) / .17));
    return a;
  }
  function blend(v, a, field, sign) {
    const u = a.pose.from[field], b = a.pose.to[field], w = a.wind, h = a.hit, rest = 1 - w - h;
    v.x = v.x * rest + (u[0] * w + b[0] * h) * sign;
    v.y = v.y * rest + u[1] * w + b[1] * h;
    v.z = v.z * rest + u[2] * w + b[2] * h;
  }
  function hands(a, right, left, blade, type) {
    // Keep the bow string and firearm sockets on their replicated draw/reload.
    if (type === 'bow' || type === 'gun' || type === 'xbow') return;
    blend(a.left ? left : right, a, 'right', a.left ? -1 : 1);
    blend(a.left ? right : left, a, 'left', a.left ? -1 : 1);
    if (!a.left) blend(blade, a, 'blade', 1);
    right.y += .24 * a.sweep; left.y -= .24 * a.sweep;
    right.z -= .08 * a.kick;
  }
  function raise(p) { return Math.atan2(Math.max(.04, p[2]), .075 - p[1]); }
  function boss(c, a) {
    const w = a.wind, h = a.hit;
    if (c.eyeG) {
      const e = c.eyeG, pulse = a.s === 'pulse';
      e.position.y += (pulse ? -.44 : .51) * w - .17 * h;
      e.rotation.x += a.lean * .55 + a.kick * .12;
      e.rotation.z = a.turn;
      e.scale.set(1 + .15 * h, 1 - (pulse ? .4 : .16) * w + .22 * h, 1 + .12 * w);
      c.glow.material.opacity = .25 + .69 * a.light;
      return;
    }
    // Fold the legs as the pelvis drops, keeping the feet under the hips.
    const bend = Math.acos(1 - a.drop / .91);
    c.hips.position.y -= Math.max(0, a.drop - .14 * Math.sin(bend));
    for (const l of c.legs) { l.h.rotation.x -= bend; l.k.rotation.x += 2 * bend; }
    c.torso.rotation.x += a.lean; c.torso.rotation.y += a.turn;
    // The club and axe run up the grip's Y axis. Roll the crown through
    // vertical on the downswing, ending with the striking end at ground level.
    if (a.s === 'slam') c.arms[1].hand.rotation.x += .73 * w + 1.04 * h;
    c.neck.rotation.x -= .59 * a.lean;
    for (let i = 0; i < 2; i++) {
      const arm = c.arms[i], side = i ? 1 : -1, field = i ? 'right' : 'left';
      const u = a.pose.from[field], v = a.pose.to[field], rest = 1 - w - h;
      // Drive these long, jointed arms from the same silhouette as the human
      // targets, interpolating angles so overhead attacks trace an arc.
      const lift = raise(u) * w + raise(v) * h + .42 * side * a.sweep - .14 * a.kick;
      const spread = (u[0] * w + v[0] * h) * side;
      arm.sh.rotation.x = arm.sh.rotation.x * rest - lift + .26 * (w + h);
      arm.sh.rotation.z = arm.sh.rotation.z * rest + side * (1.94 * spread - .15 * (w + h));
      arm.el.rotation.x = arm.el.rotation.x * rest - .68 * w - .29 * h;
    }
  }

  // All enemies share one draw. A contracting orbit marks a boss windup,
  // a small glint marks an ordinary shot, and the dark rim survives on snow.
  const p = new V3(), scale = new V3(), front = new V3(), mat4 = new THREE.Matrix4(), white = new THREE.Color(0xffffff);
  let flares;
  function buildFlares() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d'), g = ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'white'); g.addColorStop(.27,'white');
    g.addColorStop(.34,'rgba(255,255,255,.91)'); g.addColorStop(.38,'rgba(45,41,60,.77)');
    g.addColorStop(.44,'rgba(255,255,255,.43)'); g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0,0,96,96);
    const material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas),
      transparent: true, depthWrite: false, toneMapped: false });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1), material, 512);
    // Three r128 allocates the color attribute for the current live count.
    m.setColorAt(0, white); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.name = 'Enemy windups'; m.count = 0; m.frustumCulled = false; m.renderOrder = 2;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m); return m;
  }
  function glint(size, color) {
    if (flares.count >= flares.instanceMatrix.count) return;
    flares.setMatrixAt(flares.count, mat4.compose(p, camera.quaternion, scale.set(size,size,1)));
    flares.setColorAt(flares.count++, color);
  }
  function step() {
    if (flares) { flares.visible = false; flares.count = 0; }
    for (const c of active.keys()) {
      const a = sample(c);
      if (!a || !a.light) continue;
      if (!flares) flares = buildFlares();
      const j = c.drawJ || c.joints, wt = c.mainDef?.wtype;
      if (c.eyeG) c.eyeG.localToWorld(p.set(0,0,1.04));
      else if (c.monster) c.arms[1].hand.getWorldPosition(p);
      else if (c.sp === 'king_crab') c.root.localToWorld(p.set(0,1.46,1.08));
      else if (c.beast) { p.copy(j.headTop); p.y += .11; }
      else {
        p.copy(a.left || wt === 'bow' ? j.haL : j.haR);
        if (wt === 'wand' || wt === 'gun' || wt === 'xbow')
          p.addScaledVector(c.bladeDir, wt === 'wand' ? .34 : c.mainDef.twoH ? .52 : .24);
      }
      const factor = c.D?.s || (c.sp === 'king_crab' ? 1.8 : 1);
      const size = factor * (a.minor ? .49 : .8) * (.53 + .47 * a.p - .15 * a.kick) * a.light;
      // Put the center on the near side of the fist, preserving scene occlusion.
      p.addScaledVector(front.subVectors(camera.position, p).normalize(), .2 * factor);
      glint(size, a.pose.color); glint(size * .41, white);
      if (a.s === 'rush' && a.p < 1) {
        p.x += a.dx * .36; p.z += a.dz * .36; glint(size * .6, a.pose.color);
        p.x += a.dx * .29; p.z += a.dz * .29; glint(size * .33, white);
      }
      if (!a.minor && a.p < 1) {
        const r = (.58 - .45 * a.p) * factor, x = p.x, y = p.y, z = p.z;
        for (let i = 0; i < 3; i++) {
          const angle = i * 2.0944 + a.direction * a.p * (4 + a.p * 4);
          p.set(x + r * Math.cos(angle), y + .61 * r * Math.sin(angle), z + r * Math.sin(angle));
          glint(size * .32, a.pose.color);
        }
      }
    }
    if (flares?.count) {
      flares.visible = true;
      flares.instanceMatrix.needsUpdate = flares.instanceColor.needsUpdate = true;
    }
  }
  return { start, sample, hands, boss, step };
})();

/* ground telegraphs: rings fill in, then land; a charge shows its lane */
const Tele = {
  list: [],
  ring(e) {
    const g = new THREE.Group(), col = e.zap ? 0x9a8aff : e.fire ? 0xffa020 : 0xff5a2a; const y = GH(e.x, e.z) + 0.06; if (e.fire) setTimeout(() => { for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = rand(0, e.r); FXS.spawn(new V3(e.x + Math.cos(a) * r, y + 0.1, e.z + Math.sin(a) * r), rand(-0.3, 0.3), rand(1.5, 3), rand(-0.3, 0.3), pick([0xff7a20, 0xffb040, 0xff5010]), rand(0.5, 0.9)); } }, (e.t || 1) * 1000);
    const out = new THREE.Mesh(new THREE.RingGeometry(e.r * 0.96, e.r, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(e.r, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
    for (const m of [out, fill]) { m.rotation.x = -Math.PI / 2; g.add(m); } g.position.set(e.x, y, e.z); scene.add(g);
    this.list.push({ g, fill, out, t: 0, dur: e.t, kind: 'ring' });
  },
  lane(e) {
    const g = new THREE.Group(); const len = e.len, w = e.w; const geo = new THREE.PlaneGeometry(w, 1); geo.translate(0, 0.5, 0);
    const base = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); base.scale.y = len;
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })); fill.scale.y = 0.01;
    for (const m of [base, fill]) { m.rotation.x = -Math.PI / 2; g.add(m); } g.position.set(e.x, GH(e.x, e.z) + 0.07, e.z); g.rotation.y = Math.atan2(e.dx, e.dz) + Math.PI; scene.add(g);
    this.list.push({ g, fill, out: base, t: 0, dur: e.t, kind: 'lane', len });
  },
  step(dt) {
    EnemyTell.step();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const T = this.list[i]; T.t += dt; const f = clamp(T.t / T.dur, 0, 1);
      if (T.kind === 'ring') { T.fill.scale.setScalar(0.05 + 0.95 * f); T.fill.material.opacity = 0.1 + 0.5 * f; T.out.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(T.t * (6 + f * 14))); }
      else { T.fill.scale.y = Math.max(0.01, T.len * f); }
      if (T.t > T.dur + 0.15) { scene.remove(T.g); this.list.splice(i, 1); }
    }
  }
};

/* boss camps: tents, a banner, and the chest that stays locked while the boss lives */
const CAMP_COL = { crab: 0x8a3a20, fae: 0x4a3a7a, pirate: 0x16141a, knight: 0x2a2a30, minotaur: 0x7a2a1a, giant: 0x5a6a3a, eye: 0x4a2a6a, centaur: 0x8a6a2a };
const Camps = {
  list: new Map(),
  load(pois) { for (const c of this.list.values()) scene.remove(c.g); this.list.clear(); for (const p of pois) this.set(p); },
  set(p) {
    let c = this.list.get(p.id);
    if (!c && p.type === 'crab') { const cf = CrabIsle.build(p); if (cf) { scene.add(cf.g); c = { g: cf.g, chest: cf.chest, poi: p }; this.list.set(p.id, c); } }
    if (!c && p.type === 'fae') { const ff = FaeIsle.build(p); if (ff) { scene.add(ff.g); c = { g: ff.g, chest: ff.chest, poi: p }; this.list.set(p.id, c); } }
    if (!c && p.type === 'pirate') { const pf = PirateFort.build(p); if (pf) { scene.add(pf.g); c = { g: pf.g, chest: pf.chest, poi: p }; this.list.set(p.id, c); } }
    if (!c) {
      const g = new THREE.Group(); const y0 = GH(p.x, p.z); g.position.set(p.x, y0, p.z); const cloth = mat(CAMP_COL[p.type] || 0x5a4a3a, { rough: 1 }), wd = mat(0x4a3424);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5, x = Math.cos(a) * 8, z = Math.sin(a) * 8, tent = mk(new THREE.ConeGeometry(1.6, 2.2, 4), cloth, x, GH(p.x + x, p.z + z) - y0 + 1.1, z); tent.rotation.y = a + Math.PI / 4; tent.castShadow = true; g.add(tent); }
      const pole = mk(cyl(0.05, 0.06, 3.6, 6), wd, -2.2, 1.8, -1.2); g.add(pole); const ban = mk(box(0.8, 1.2, 0.02), cloth, -1.8, 2.8, -1.2); g.add(ban); g.add(mk(sph(0.14, 8), mat(0xe8dcc0), -2.2, 3.7, -1.2));
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; const st = mk(GEOS.ico || (GEOS.ico = new THREE.IcosahedronGeometry(1, 0)), mat(0x6d6a64), 3 + Math.cos(a) * 0.5, 0.08, 2 + Math.sin(a) * 0.5); st.scale.set(0.12, 0.09, 0.11); g.add(st); }
      for (const [x, z] of [[-3.5, 2.5], [3.2, -2.8]]) g.add(mk(box(0.7, 0.6, 0.7), mat(0x7a5a3a), x, GH(p.x + x, p.z + z) - y0 + 0.3, z));
      const chest = resourceModel('chest'); chest.scale.setScalar(1.3); const lock = new THREE.Group(); for (const x of [-0.25, 0.25]) lock.add(mk(box(0.05, 0.05, 0.9), mat(0x3a3a3e, { metal: 0.7 }), x, 0.5, 0)); lock.add(mk(box(0.16, 0.18, 0.08), mat(0x8a8a90, { metal: 0.8 }), 0, 0.42, 0.42)); chest.add(lock); g.add(chest);
      scene.add(g); c = { g, chest, poi: p }; this.list.set(p.id, c);
    }
    c.poi = p; c.at = performance.now() / 1000; c.chest.visible = p.state === 'idle' || p.state === 'fight' || p.state === 'boss' || p.state === 'empty' || p.state === 'locked';
    if (p.state === 'open' || p.state === 'cool') this.ring(c); else if (c.ring) c.ring.visible = false;
  },
  /* the cooldown ring: a circle on the ground around the camp that empties as the camp's quiet time runs out, with the time in the middle */
  ring(c) {
    if (!c.ring) { c.cv = document.createElement('canvas'); c.cv.width = c.cv.height = 256; const tex = new THREE.CanvasTexture(c.cv); c.ring = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); c.ring.rotation.x = -Math.PI / 2; c.ring.position.set(c.poi.x, GH(c.poi.x, c.poi.z) + 0.25, c.poi.z); c.ring.renderOrder = 3; scene.add(c.ring); }
    c.ring.visible = true; c.drawnSec = -1; this.drawRing(c);
  },
  leftOf(c) { return Math.max(0, (c.poi.left || 0) - (performance.now() / 1000 - (c.at || 0))); },
  drawRing(c) {
    const left = this.leftOf(c), sec = Math.ceil(left); if (sec === c.drawnSec) return; c.drawnSec = sec; const f = Math.min(1, left / (c.poi.cd || 600)); const x = c.cv.getContext('2d'); x.clearRect(0, 0, 256, 256);
    x.lineWidth = 9; x.strokeStyle = 'rgba(10,8,6,0.5)'; x.beginPath(); x.arc(128, 128, 118, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 6; x.strokeStyle = 'rgba(243,217,152,0.85)'; x.beginPath(); x.arc(128, 128, 118, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); x.stroke();
    x.font = '600 26px Georgia, serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.6)'; const t = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; x.fillText(t, 129, 51); x.fillStyle = '#f3d998'; x.fillText(t, 128, 50);
    if (c.ring.material.map) c.ring.material.map.needsUpdate = true;
  },
  seen: null, seenKey: '',
  /* the map only shows a camp's quiet time if you were there while it was quiet */
  seenCool() { const key = (Explore.key || '') + '.camps'; if (this.seenKey !== key) { this.seenKey = key; try { this.seen = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { this.seen = {}; } } return this.seen; },
  update(dt) {
    FaeIsle.update(); CrabIsle.update();
    const me0 = me(); const S0 = this.seenCool(); let dirty = false, near = null;
    for (const c of this.list.values()) {
      if (c.ring && c.ring.visible) { this.drawRing(c); if (this.leftOf(c) <= 0) c.ring.visible = false; }
      if (!me0) continue; const d = Math.hypot(c.poi.x - me0.pos.x, c.poi.z - me0.pos.z);
      if (d < 45 && (c.poi.state === 'open' || c.poi.state === 'cool')) { const until = Date.now() + this.leftOf(c) * 1000; if (!S0[c.poi.id] || Math.abs(S0[c.poi.id] - until) > 3000) { S0[c.poi.id] = until; dirty = true; } }
      if (d < 60 && (c.poi.state === 'fight' || c.poi.state === 'boss')) near = c;
    }
    if (dirty) try { localStorage.setItem(this.seenKey, JSON.stringify(S0)); } catch (e) { }
    const el = $('waveTag'); if (near) { el.classList.remove('hidden'); el.textContent = `${near.poi.name} · tier ${near.poi.tier} · ${near.poi.state === 'boss' ? 'the boss is out!' : `wave ${near.poi.wave} of ${near.poi.waves}`}`; } else el.classList.add('hidden');
  }
};
/* the pirate fortress, drawn from the same layout the server collides with: stone walls with battlements, gun towers flying black flags,
   an open gate, the treasure vault, the pier and the pirates' black-sailed ship */
const PirateFort = {
  cols: [],
  build(p) {
    for (const o of this.cols) Col.removeBox(o); this.cols = [];
    const F = SH.pirateFort(World.seed), g = new THREE.Group(); if (!F) return null; g.position.set(p.x, 0, p.z);
    const stone = mat(0x8a8478, { rough: 1 }), stoneD = mat(0x6e695f, { rough: 1 }), wood = mat(0x5a4028, { rough: 0.9 }), iron = mat(0x2a2a2e, { metal: 0.6 }), black = mat(0x16141a, { rough: 1 }), bone = mat(0xe8e2d0);
    const U = GEOS.box1 || (GEOS.box1 = new THREE.BoxGeometry(1, 1, 1)), B = (m, x, y, z, sx, sy, sz, ry) => { const o = mk(U, m, x - p.x, y, z - p.z); o.scale.set(sx, sy, sz); if (ry) o.rotation.y = ry; o.receiveShadow = true; g.add(o); return o; };
    for (const b of F.boxes) {
      this.cols.push(Col.addBox(b)); const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0, y0 = b.y0 || 0, top = y0 + b.h;
      if (b.kind === 'wall' || b.kind === 'tower') { B(b.kind === 'tower' ? stoneD : stone, cx, (y0 + top) / 2, cz, w, b.h, d);
        const long = w > d, n = Math.floor((long ? w : d) / 1.3); for (let i = 0; i <= n; i++) { if (i % 2) continue; const t = n ? i / n : 0.5; B(stone, long ? b.x0 + 0.3 + t * (w - 0.6) : cx, top + 0.3, long ? cz : b.z0 + 0.3 + t * (d - 0.6), long ? 0.6 : w, 0.6, long ? d : 0.6); } }
      else if (b.kind === 'eave') B(wood, cx, y0 + 0.2, cz, w + 0.6, 0.35, d + 0.6);
      else if (b.kind === 'floor') { const tp = top; for (let z = b.z0; z < b.z1; z += 0.5) B(Math.round(z * 2) % 2 ? wood : mat(0x6a4c30, { rough: 0.9 }), cx, tp - 0.04, z + 0.25, w, 0.08, 0.47); for (let z = b.z0 + 0.3; z < b.z1; z += 2.6) for (const sx of [b.x0 + 0.15, b.x1 - 0.15]) { const ps = mk(cyl(0.13, 0.15, tp - y0 + 0.4, 7), wood, sx - p.x, (tp + y0) / 2 + 0.2, z - p.z); g.add(ps); } }
    }
    // the gun towers: a cannon on each, pointing out to sea, and a black flag with a skull
    F.towers.forEach(([tx, tz, ty], i) => { const out = Math.atan2(tx - F.x, tz - F.z), cg = new THREE.Group(); cg.position.set(tx - p.x, ty, tz - p.z); cg.rotation.y = out; g.add(cg);
      const br = mk(cyl(0.18, 0.24, 1.7, 10), iron, 0, 0.55, 0.3); br.rotation.x = Math.PI / 2 - 0.12; cg.add(br); cg.add(mk(box(0.7, 0.35, 0.9), wood, 0, 0.25, -0.1)); for (const sd of [-1, 1]) { const wh = mk(cyl(0.22, 0.22, 0.08, 10), wood, sd * 0.4, 0.22, 0); wh.rotation.z = Math.PI / 2; cg.add(wh); }
      for (let k = 0; k < 4; k++) cg.add(mk(sph(0.1, 6), iron, -0.25 + (k % 2) * 0.18, 0.1, -0.6 - Math.floor(k / 2) * 0.18));
      if (i % 2 === 0) { const pole = mk(cyl(0.05, 0.06, 4, 6), wood, 0, 2, -1.2); cg.add(pole); const fl = new THREE.Group(); fl.position.set(0, 3.5, -1.2); cg.add(fl); const cl = mk(box(0.02, 0.8, 1.3), black, 0, 0, -0.65); fl.add(cl); fl.add(mk(sph(0.14, 8), bone, 0.02, 0.1, -0.62)); for (const r of [0.6, -0.6]) { const b2 = mk(box(0.02, 0.05, 0.5), bone, 0.02, -0.15, -0.62); b2.rotation.x = r; fl.add(b2); } (this.flags = this.flags || []).push(cl); } });
    // the gate: two heavy doors swung open, a beam across the top
    const gx = F.gate[0], gz = F.gate[1], gy = F.g; B(wood, gx, gy + F.WH + 0.25, gz, 5.4, 0.5, 1.1); for (const sd of [-1, 1]) { const dr = B(wood, gx + sd * 2.6 + sd * 0.1, gy + 1.9, gz - 1.25, 0.22, 3.8, 2.4); for (const y of [0.8, 2.8]) B(iron, gx + sd * 2.7 + sd * 0.05, gy + y, gz - 1.25, 0.26, 0.12, 2.4); }
    // the vault's iron-bound door frame and a lantern; crates, barrels and a cooking fire in the yard
    { const [vx, vz, , vd] = F.vault; B(iron, vx, F.g + 2.6, vz - vd, 2.2, 0.2, 0.7); g.add(mk(sph(0.14, 8), mat(0xffd890, { emissive: 0xffb040 }), vx + 1.3 - p.x, F.g + 2.4, vz - vd - 0.45 - p.z)); }
    const R = n => (Math.sin(n * 12.9898) * 43758.5453) % 1; for (let i = 0; i < 14; i++) { const a = R(i + 1) * 6.28, r = 6 + Math.abs(R(i + 7)) * 5, x = F.x + Math.cos(a) * r, z = F.z + Math.sin(a) * r; if (Math.abs(x - F.vault[0]) < 4.5 && Math.abs(z - F.vault[1]) < 3.5) continue; const crate = i % 3 === 0; if (crate) B(wood, x, F.g + 0.35, z, 0.8, 0.7, 0.8, a); else { const b = resourceModel('sea_barrel'); b.rotation.z = Math.PI / 2; b.position.set(x - p.x, F.g + 0.4, z - p.z); g.add(b); } }
    { const fire = mk(cyl(0.6, 0.7, 0.2, 10), stoneD, -5 + F.x - p.x, F.g + 0.1, -4 + F.z - p.z); g.add(fire); g.add(mk(sph(0.3, 8), mat(0xff8030, { emissive: 0xff5010 }), -5 + F.x - p.x, F.g + 0.3, -4 + F.z - p.z)); }
    // the pirates' ship, moored beside the pier, sails furled black
    { const sh = new THREE.Group(), P = galleonModel(sh, c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); if (P.sailMat) { P.sailMat.color.setHex(0x26221e); P.sailMat.transparent = false; } sh.position.set(F.ship.x - p.x, SH.WL, F.ship.z - p.z); sh.rotation.y = Math.PI; g.add(sh); }
    const chest = resourceModel('chest'); chest.scale.setScalar(1.3); chest.position.set(F.chest[0] - p.x, GH(F.chest[0], F.chest[1]), F.chest[1] - p.z); g.add(chest);
    return { g, chest };
  }
};
/* the Fae Isle: giant glowing mushrooms, violet crystal spires, and a ring of standing stones round the grove where the Elder Treant waits */
const FaeIsle = {
  cols: [], caps: [],
  /* a cap you are standing under turns see-through, so it doesn't hide you */
  update() { const c = me(); if (!c || !this.caps.length) return; for (const q of this.caps) { const near = Math.hypot(q.x - c.pos.x, q.z - c.pos.z) < q.r; const o = near ? 0.22 : 1; if (Math.abs(q.m.opacity - o) > 0.01) { q.m.opacity += (o - q.m.opacity) * 0.15; q.m.depthWrite = q.m.opacity > 0.9; } } },
  build(p) {
    for (const o of this.cols) Col.removeBox(o); this.cols = []; this.caps = [];
    const F = SH.faeIsle(World.seed), g = new THREE.Group(); if (!F) return null; g.position.set(p.x, 0, p.z);
    for (const b of F.boxes) this.cols.push(Col.addBox(b));
    const stem = mat(0xd8d8c8, { rough: 0.8 }), gill = mat(0x8a7a9a), caps = [mat(0x6a4ab0, { emissive: 0x2a1a60 }), mat(0x2a9aa8, { emissive: 0x0a4a58 }), mat(0xc04a8a, { emissive: 0x501a3a })], dot = mat(0xf0f8ff, { emissive: 0x9ad8ff });
    const crys = mat(0xb890ff, { emissive: 0x4a2aa0, rough: 0.15 }), stone = mat(0x6a6a78, { rough: 1 }), rune = mat(0x8affd8, { emissive: 0x3ab89a });
    const at = (x, z) => [x - p.x, GH(x, z), z - p.z];
    for (const [x, z, h, r, ci] of F.shrooms) { const [lx, ly, lz] = at(x, z), cap = caps[ci % 3];
      const st = mk(cyl(r * 0.8, r * 1.15, h, 8), stem, lx, ly + h / 2, lz); st.rotation.z = Math.sin(x) * 0.06; g.add(st);
      const cr = h * 0.42 + 1.2, cm = cap.clone(); cm.transparent = true; const cp = mk(sph(cr, 12), cm, lx, ly + h, lz); cp.scale.y = 0.45; g.add(cp); const gl = mk(cyl(cr * 0.95, r, 0.2, 12), gill, lx, ly + h - 0.05, lz); g.add(gl); this.caps.push({ x, z, r: cr + 1.5, m: cm, dots: [] });
      for (let k = 0; k < 7; k++) { const a = k * 2.4 + x, rr = cr * (0.3 + (k % 3) * 0.22); const d = mk(sph(0.12 + (k % 2) * 0.06, 6), dot, lx + Math.cos(a) * rr, ly + h + cr * 0.42 * Math.sqrt(Math.max(0, 1 - (rr / cr) ** 2)), lz + Math.sin(a) * rr); g.add(d); } }
    for (const [x, z, s, ry] of F.crystals) { const [lx, ly, lz] = at(x, z); for (let k = 0; k < 5; k++) { const a = ry + k * 1.26, c = mk(cone(0.22 * s, (1.4 - k * 0.18) * s * 1.4, 5), crys, lx + Math.cos(a) * 0.3 * s * (k ? 1 : 0), ly + (1.4 - k * 0.18) * s * 0.6, lz + Math.sin(a) * 0.3 * s * (k ? 1 : 0)); c.rotation.set(Math.sin(a) * 0.3 * (k ? 1 : 0), 0, Math.cos(a) * 0.3 * (k ? 1 : 0)); g.add(c); } }
    for (const [x, z, ry] of F.stones) { const [lx, ly, lz] = at(x, z), s = mk(box(0.8, 3.2, 0.5), stone, lx, ly + 1.4, lz); s.rotation.y = ry; g.add(s); const r2 = mk(box(0.3, 0.5, 0.52), rune, lx, ly + 1.9, lz); r2.rotation.y = ry; g.add(r2); }
    { const [lx, ly, lz] = at(F.grove[0], F.grove[1]); const ring = mk(cyl(7.2, 7.2, 0.04, 40, true), mat(0x9affd8, { emissive: 0x3ab89a }), lx, ly + 0.05, lz); g.add(ring); }
    const chest = resourceModel('chest'); chest.scale.setScalar(1.3); chest.position.set(0, GH(p.x, p.z), 0); g.add(chest);
    return { g, chest };
  }
};
/* Crab Isle: a horseshoe of great rocks with a slab roof, the Tide Cave, where the King Crab's chest lies; tide pools and old whale bones on the sand */
const CrabIsle = {
  cols: [], roof: null,
  update() { const c = me(), q = this.roof; if (!c || !q) return; const o = Math.hypot(q.x - c.pos.x, q.z - c.pos.z) < 9 ? 0.2 : 1; if (Math.abs(q.m.opacity - o) > 0.01) { q.m.opacity += (o - q.m.opacity) * 0.15; q.m.depthWrite = q.m.opacity > 0.9; } },
  build(p) {
    for (const o of this.cols) Col.removeBox(o); this.cols = [];
    const F = SH.crabIsle(World.seed), g = new THREE.Group(); if (!F) return null; g.position.set(p.x, 0, p.z); for (const b of F.boxes) this.cols.push(Col.addBox(b));
    const rock = mat(0x6a645a, { rough: 1 }), rock2 = mat(0x7a7266, { rough: 1 }), weed = mat(0x2a5a3a), pool = new THREE.MeshStandardMaterial({ color: 0x2a8aa0, roughness: 0.1, transparent: true, opacity: 0.8 }), bone = mat(0xe8e0cc, { rough: 0.8 });
    const at = (x, z) => [x - p.x, GH(x, z), z - p.z], D12 = GEOS.dodec || (GEOS.dodec = new THREE.DodecahedronGeometry(1, 0));
    F.boulders.forEach(([x, z, s, ry], i) => { const [lx, ly, lz] = at(x, z), b = mk(D12, i % 2 ? rock : rock2, lx, ly + s * 0.7, lz); b.scale.set(s * 0.75, s * 1.05, s * 0.7); b.rotation.set(0.3, ry, 0.2); g.add(b); for (let k = 0; k < 3; k++) { const w = mk(sph(0.25, 6), weed, lx + Math.cos(ry + k * 2) * s * 0.6, ly + 0.15, lz + Math.sin(ry + k * 2) * s * 0.6); w.scale.y = 0.4; g.add(w); } });
    { const [lx, ly, lz] = at(F.roof[0], F.roof[1]), rm = rock.clone(); rm.transparent = true; this.roof = { x: F.roof[0], z: F.roof[1], m: rm }; const r = mk(D12, rm, lx, ly + 4.6, lz); r.scale.set(6.2, 1.1, 5.6); r.rotation.y = F.open; g.add(r); }   // the cave roof: walk under it into the dark
    for (const [x, z, s] of F.pools) { const [lx, ly, lz] = at(x, z), q = mk(cyl(s, s * 0.9, 0.08, 14), pool, lx, ly + 0.06, lz); g.add(q); for (let k = 0; k < 5; k++) { const a = k * 1.3, st = mk(D12, rock2, lx + Math.cos(a) * s * 1.1, ly + 0.15, lz + Math.sin(a) * s * 1.1); st.scale.setScalar(0.25 + (k % 2) * 0.12); g.add(st); } }
    for (const [x, z, ry, s] of F.bones) { const [lx, ly, lz] = at(x, z); for (let k = 0; k < 5; k++) { const rib = mk(torus(1.2 * s, 0.06 * s), bone, lx + Math.cos(ry) * (k - 2) * 0.6 * s, ly, lz - Math.sin(ry) * (k - 2) * 0.6 * s); rib.rotation.set(0, ry + Math.PI / 2, 0); rib.scale.y = 1.2; g.add(rib); } }
    const chest = resourceModel('chest'); chest.scale.setScalar(1.3); chest.position.set(0, GH(p.x, p.z), 0); g.add(chest);
    return { g, chest };
  }
};
