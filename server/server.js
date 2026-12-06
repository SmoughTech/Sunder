/* Sunder — authoritative game server.
   Run standalone:  node server/server.js   (env: PORT, SAVE, SUNDER_ADMIN_CODE, SERVER_NAME)
   Or start() it from the desktop launcher to host a local game. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const S = require('../shared/shared.js');
const { WEAPONS, ITEMS, CARRY, RECIPES, DIRS, MIRROR, HALF, TREE_TYPES } = S;

const VERSION = '0.2.0';
const TICK = 1 / 30, SNAP_EVERY = 2, VIEW = 70, MAX_PLAYERS = 64;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const angWrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const r2 = v => Math.round(v * 100) / 100;
const ST = { active: 0, kd: 1, down: 2, dead: 3 };
const CST = { idle: 0, windup: 1, strike: 2, recover: 3, block: 4, stagger: 5 };
const SEG_PIECE = { head: 'head', uArmL: 'armL', fArmL: 'foreL', uArmR: 'armR', fArmR: 'foreR', thighL: 'legL', shinL: 'shinL', thighR: 'legR', shinR: 'shinR' };
const PIECE_SUB = { armL: ['foreL'], armR: ['foreR'], legL: ['shinL'], legR: ['shinR'] };
const PIECE_PARENT = { foreL: 'armL', foreR: 'armR', shinL: 'legL', shinR: 'legR' };
const SEG_REGION = { head: 'head', torso: 'torso', uArm: 'arms', fArm: 'arms', thigh: 'legs', shin: 'legs' };
const PART_MUL = { head: 1.8, torso: 1, uArm: 0.6, fArm: 0.55, thigh: 0.7, shin: 0.6 };
const SEG_WEIGHTS = {
  slash: [['torso', 40], ['uArm', 14], ['fArm', 12], ['head', 16], ['thigh', 10], ['shin', 8]],
  up: [['head', 45], ['torso', 30], ['uArm', 15], ['fArm', 10]],
  down: [['torso', 60], ['head', 14], ['thigh', 16], ['uArm', 10]],
  kick: [['torso', 50], ['thigh', 50]]
};
const SKINS = [0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x6b4226, 0xd9a07a];
const HAIRS = [0x2b1d14, 0x4a3020, 0x8a6a3a, 0xd9c27a, 0x111111, 0x8b3a1a, 0x9a9a9a];
const NPC_NAMES = ['Aldric', 'Brenna', 'Cedric', 'Daria', 'Edwin', 'Freya', 'Gareth', 'Hilda', 'Ivo', 'Jorah', 'Kara', 'Leof', 'Mira', 'Osric', 'Petra', 'Rolf', 'Sela', 'Tobin', 'Ulla', 'Wynn'];
const PRESETS = {
  civ: () => ({ hp: 60, equip: {}, team: 'civ' }),
  guard: () => ({ hp: 120, team: 'law', equip: { main: 'sword', off: 'shield_round', chest: 'chainmail', head: 'helm_kettle', legs: 'trousers_dark', feet: 'boots', back: 'cape_blue' }, skill: 0.6, windup: 0.6 }),
  bandit: () => ({ hp: 90, team: 'bandit', equip: { main: pick(['club', 'axe', 'dagger', 'stone_axe', 'wood_spear']), chest: 'jerkin', legs: 'pants_leather', head: Math.random() < 0.5 ? 'hood' : null }, skill: 0.4, windup: 0.68, aggr: 1.4 }),
  knight: () => ({ hp: 160, team: 'bandit', equip: { main: 'greatsword', chest: 'plate', head: 'helm_iron', legs: 'greaves', feet: 'sabatons', hands: 'gauntlets', back: 'cape_red' }, skill: 0.75, windup: 0.58 })
};

function start(opts = {}) {
  const port = opts.port != null ? opts.port : 7777;
  const savePath = opts.save || null;
  const ADMIN_CODE = String(opts.adminCode || process.env.SUNDER_ADMIN_CODE || '7771');
  const serverName = opts.name || process.env.SERVER_NAME || 'Sunder server';
  const log = opts.log || ((...a) => console.log('[sunder]', ...a));

  const W = { seed: 0, time: 8, dayLen: 1200, trees: new Map(), rocks: new Map(), items: new Map(), chars: new Map(), nextId: 1, events: [], fear: [], clock: 0, profiles: {} };
  const clients = new Set();
  const grid = new Map(); const GC = 4;
  const gkey = (x, z) => (Math.floor(x / GC) + 1000) * 4096 + (Math.floor(z / GC) + 1000);
  function gridAdd(o) { const k = gkey(o.x, o.z); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o); }
  function near(x, z, r, fn) { const x0 = Math.floor((x - r) / GC), x1 = Math.floor((x + r) / GC), z0 = Math.floor((z - r) / GC), z1 = Math.floor((z + r) / GC); for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const a = grid.get((gx + 1000) * 4096 + (gz + 1000)); if (a) for (const o of a) fn(o); } }
  const ev = e => { W.events.push(e); };
  const newId = () => W.nextId++;

  /* ---------------- world setup / persistence ---------------- */
  function freshWorld(seed) {
    W.seed = seed; const g = S.genWorld(seed); W.trees.clear(); W.rocks.clear(); W.items.clear(); grid.clear();
    W.nextId = Math.max(W.nextId, g.nextId);
    for (const t of g.trees) addTree(Object.assign(t, { st: 'stand' }));
    for (const r of g.rocks) addRock(r);
    for (const it of g.items) spawnItem(it.type, it.x, 0.3, it.z, 0, 0, 0, null, true);
  }
  function addTree(t) {
    const n = TREE_TYPES[t.type].branches;
    t.ob = 'tree'; t.hp = t.hp != null ? t.hp : S.treeHp(t); t.fallDir = t.fallDir || 0; t.ang = t.ang || 0; t.vel = 0;
    t.br = t.br != null ? t.br : (1 << n) - 1; t.logs = t.logs != null ? t.logs : S.logCount(t); t.logHits = t.logHits || 0; t.crushed = new Set();
    if (t.st === 'fall') { t.st = 'down'; t.ang = Math.PI / 2; }
    W.trees.set(t.id, t); gridAdd(t);
  }
  function addRock(r) { r.ob = 'rock'; r.hp = r.hp != null ? r.hp : Math.round(r.s * 6) + 2; W.rocks.set(r.id, r); gridAdd(r); }
  function treeOut(t) { return { id: t.id, x: t.x, z: t.z, type: t.type, h: t.h, r: t.r, st: t.st, fd: r2(t.fallDir), ang: r2(t.ang), br: t.br, logs: t.logs }; }
  function rockOut(r) { return { id: r.id, x: r.x, z: r.z, s: r.s, rot: r.rot, hp: r.hp }; }
  function itemOut(i) { const o = { id: i.id, type: i.type, x: r2(i.x), y: r2(i.y), z: r2(i.z), ry: r2(i.ry), rest: i.rest ? 1 : 0 }; if (i.type === 'bag') o.owner = i.ownerName || ''; return o; }
  function save() {
    if (!savePath) return;
    try {
      const data = {
        v: 1, seed: W.seed, time: W.time, dayLen: W.dayLen, nextId: W.nextId,
        trees: [...W.trees.values()].map(t => ({ id: t.id, x: t.x, z: t.z, type: t.type, h: t.h, r: t.r, st: t.st, hp: t.hp, fallDir: t.fallDir, br: t.br, logs: t.logs, logHits: t.logHits })),
        rocks: [...W.rocks.values()].map(r => ({ id: r.id, x: r.x, z: r.z, s: r.s, rot: r.rot, hp: r.hp })),
        items: [...W.items.values()].map(i => ({ id: i.id, type: i.type, x: i.x, y: i.y, z: i.z, ry: i.ry, inv: i.inv, owner: i.owner, ownerName: i.ownerName, ownerFlagged: i.ownerFlagged })),
        profiles: W.profiles
      };
      fs.mkdirSync(path.dirname(savePath), { recursive: true });
      fs.writeFileSync(savePath + '.tmp', JSON.stringify(data)); fs.renameSync(savePath + '.tmp', savePath);
    } catch (e) { log('save failed:', e.message); }
  }
  function load() {
    if (!savePath || !fs.existsSync(savePath)) return false;
    try {
      const d = JSON.parse(fs.readFileSync(savePath, 'utf8'));
      W.seed = d.seed; W.time = d.time; W.dayLen = d.dayLen || 1200; W.nextId = d.nextId; W.profiles = d.profiles || {};
      for (const t of d.trees) addTree(t); for (const r of d.rocks) addRock(r);
      for (const i of d.items) { const it = spawnItem(i.type, i.x, i.y, i.z, 0, 0, 0, i.id, true); it.ry = i.ry || 0; if (i.inv) { it.inv = i.inv; it.owner = i.owner; it.ownerName = i.ownerName; it.ownerFlagged = i.ownerFlagged; } }
      log(`loaded world from ${savePath}: ${W.trees.size} trees, ${W.rocks.size} rocks, ${W.items.size} items`); return true;
    } catch (e) { log('load failed, generating a new world:', e.message); return false; }
  }

  /* ---------------- items ---------------- */
  const ITEM_Y = { branch: 0.05, log: 0.16, stone: 0.06, bag: 0.16 };
  function spawnItem(type, x, y, z, vx, vy, vz, id, rest) {
    const it = { id: id || newId(), type, x, y, z, vx, vy, vz, ry: Math.random() * 6.28, rest: !!rest };
    if (rest) it.y = ITEM_Y[type] != null ? ITEM_Y[type] : 0.05;
    W.items.set(it.id, it); if (!rest || W.clock > 0) ev({ k: 'item', i: itemOut(it) }); return it;
  }
  function removeItem(it) { W.items.delete(it.id); ev({ k: 'igone', id: it.id }); }
  function stepItems(dt) {
    for (const it of W.items.values()) {
      if (it.rest) continue;
      it.vy -= 16 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      it.x = clamp(it.x, -HALF + 0.5, HALF - 0.5); it.z = clamp(it.z, -HALF + 0.5, HALF - 0.5);
      const gy = ITEM_Y[it.type] != null ? ITEM_Y[it.type] : 0.05;
      if (it.y <= gy) { it.y = gy; it.vy *= -0.3; it.vx *= 0.65; it.vz *= 0.65; if (Math.abs(it.vy) < 0.8 && Math.hypot(it.vx, it.vz) < 0.5) { it.rest = true; it.vx = it.vy = it.vz = 0; ev({ k: 'item', i: itemOut(it) }); } }
    }
  }

  /* ---------------- characters ---------------- */
  class Char {
    constructor(o) {
      this.id = newId(); this.kind = o.kind; this.name = o.name; this.team = o.team || 'player';
      this.x = o.x; this.z = o.z; this.vx = 0; this.vz = 0; this.dx = 0; this.dz = 0; this.yaw = o.yaw || 0; this.faceYaw = this.yaw;
      this.maxHp = o.hp || 100; this.hp = this.maxHp; this.state = 'active'; this.stateT = 0; this.missing = new Set(); this.bleed = 0; this.burnT = 0;
      this.inv = new Array(16).fill(null); this.equip = { head: null, chest: null, legs: null, feet: null, hands: null, back: null, main: null, off: null };
      Object.assign(this.equip, o.equip || {});
      this.carry = null; this.app = o.app || { skin: pick(SKINS), hair: pick(HAIRS), hairStyle: Math.floor(Math.random() * 3), beard: Math.random() < 0.3 };
      this.flagT = 0; this.c = { st: 'idle', t: 0, dur: 0, dir: 'right', bdir: 'left', bt: 0, resolved: false }; this.kickT = -1; this.kicked = false;
      this.inp = { mx: 0, mz: 0, run: false, yaw: 0, blk: false, bdir: 'left', seq: 0 }; this.client = null; this.ai = null; this.admin = false;
      this.cower = false; this.panic = false; this.deadT = 0; this.youDirty = true; this.lastMsg = {};
    }
    get alive() { return this.state !== 'dead'; }
    get w() { const m = this.equip.main; return (m && WEAPONS[m] && this.hasHand('R')) ? WEAPONS[m] : WEAPONS.fists; }
    get wid() { const m = this.equip.main; return (m && WEAPONS[m] && this.hasHand('R')) ? m : null; }
    hasHand(s) { return !this.missing.has('fore' + s) && !this.missing.has('arm' + s); }
    hasShield() { return !!(this.equip.off && this.hasHand('L') && !(this.wid && this.w.twoH)); }
    armor() { const a = { head: 0, torso: 0, arms: 0, legs: 0 }; for (const s in this.equip) { const id = this.equip[s]; const d = id && ITEMS[id]; if (d && d.armor) for (const k in d.armor) a[k] += d.armor[k]; } for (const k in a) a[k] = Math.min(0.85, a[k]); return a; }
    lookOut() { return { k: 'look', id: this.id, name: this.name, kind: this.kind, team: this.team, app: this.app, equip: this.equip, missing: [...this.missing], st: this.state }; }
    msg(text, cls, key) { if (!this.client) return; if (key) { const t = W.clock; if (this.lastMsg[key] && t - this.lastMsg[key] < 2) return; this.lastMsg[key] = t; } send(this.client, { t: 'msg', text, cls: cls || 'info' }); }
  }
  function lookChanged(c) { ev(c.lookOut()); c.youDirty = true; }
  function addChar(c) { W.chars.set(c.id, c); ev(c.lookOut()); return c; }
  function removeChar(c) { W.chars.delete(c.id); ev({ k: 'gone', id: c.id }); }

  function spawnPoint(cx = 0, cz = 0, r0 = 0, r1 = 8) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, d = rand(r0, r1); const x = clamp(cx + Math.cos(a) * d, -HALF + 2, HALF - 2), z = clamp(cz + Math.sin(a) * d, -HALF + 2, HALF - 2);
      let ok = true; near(x, z, 2, o => { if (o.ob === 'rock' && W.rocks.has(o.id) && Math.hypot(o.x - x, o.z - z) < o.s + 0.8) ok = false; if (o.ob === 'tree' && o.st !== 'down' && Math.hypot(o.x - x, o.z - z) < 0.9) ok = false; });
      if (ok) return { x, z };
    }
    return { x: cx, z: cz };
  }
  function moveChar(c, dt) {
    let dx = c.dx, dz = c.dz;
    if (c.state !== 'active') { dx = 0; dz = 0; }
    const acc = (c.kind === 'player' ? 22 : 15) * dt; const ex = dx - c.vx, ez = dz - c.vz; const el = Math.hypot(ex, ez);
    if (c.state === 'kd' || c.state === 'down') { c.vx *= Math.pow(0.02, dt); c.vz *= Math.pow(0.02, dt); }
    else if (el > acc) { c.vx += ex / el * acc; c.vz += ez / el * acc; } else { c.vx = dx; c.vz = dz; }
    c.x += c.vx * dt; c.z += c.vz * dt;
    if (c.state === 'active') { const tr = (c.c.st === 'strike' ? 4 : 11) * dt; c.yaw += clamp(angWrap(c.faceYaw - c.yaw), -tr, tr); }
    // static obstacles
    near(c.x, c.z, 2.5, o => {
      let R;
      if (o.ob === 'tree') { if (!W.trees.has(o.id)) return; R = o.r + 0.3; }
      else { if (!W.rocks.has(o.id)) return; R = o.s * 0.85 + 0.28; }
      const ox = c.x - o.x, oz = c.z - o.z; const d = Math.hypot(ox, oz);
      if (d < R && d > 1e-4) { c.x = o.x + ox / d * R; c.z = o.z + oz / d * R; }
    });
    c.x = clamp(c.x, -HALF + 0.5, HALF - 0.5); c.z = clamp(c.z, -HALF + 0.5, HALF - 0.5);
  }
  function speedFor(c) {
    let sp = c.inp.run ? 5.8 : 3.0;
    if (c.c.st === 'block') sp = 1.7; if (c.c.st === 'strike') sp *= 0.6;
    if (c.carry) sp *= c.carry.type === 'log' ? 0.55 : (c.carry.n > 6 ? 0.82 : 0.92);
    if (c.missing.size) sp *= 0.85; return sp;
  }

  /* ---------------- combat ---------------- */
  function startAttack(c, dir) {
    if (c.state !== 'active' || c.carry) return false; const cc = c.c;
    if (!(cc.st === 'idle' || cc.st === 'block')) return false;
    if (!c.wid && !c.hasHand('R')) return false;
    const w = c.w; cc.st = 'windup'; cc.dir = DIRS.includes(dir) ? dir : 'right'; cc.t = 0;
    cc.dur = (c.kind === 'player' ? 0.3 : (c.ai && c.ai.windup) || 0.55) / w.speed; cc.resolved = false; return true;
  }
  function setBlock(c, on, dir) {
    const cc = c.c; if (c.state !== 'active') return;
    if (on && !c.carry) { if (cc.st === 'idle') { cc.st = 'block'; cc.bt = 0; cc.t = 0; } if (cc.st === 'block') cc.bdir = DIRS.includes(dir) ? dir : cc.bdir; }
    else if (cc.st === 'block') { cc.st = 'idle'; cc.t = 0; }
  }
  function updateCombat(c, dt) {
    const cc = c.c; cc.t += dt; const w = c.w;
    if (cc.st === 'windup' && cc.t >= cc.dur) { cc.st = 'strike'; cc.t = 0; cc.dur = (c.wid ? 0.17 : 0.12) / w.speed; cc.resolved = false; }
    else if (cc.st === 'strike') { if (!cc.resolved && cc.t >= cc.dur * 0.5) { cc.resolved = true; resolveStrike(c); } if (cc.st === 'strike' && cc.t >= cc.dur) { cc.st = 'recover'; cc.t = 0; cc.dur = 0.3 / w.speed; } }
    else if ((cc.st === 'recover' || cc.st === 'stagger') && cc.t >= cc.dur) { cc.st = 'idle'; cc.t = 0; }
    else if (cc.st === 'block') cc.bt += dt;
    if (c.kickT >= 0) { c.kickT += dt; if (!c.kicked && c.kickT >= 0.2) { c.kicked = true; resolveKick(c); } if (c.kickT > 0.42) c.kickT = -1; }
  }
  function blocksAgainst(t, a) {
    const cc = t.c; if (cc.st !== 'block' || t.state !== 'active') return false;
    const dx = a.x - t.x, dz = a.z - t.z, l = Math.hypot(dx, dz) || 1; const dot = (dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw)) / l;
    if (t.hasShield()) return dot > -0.1;
    if (!t.wid && a.wid) return false;
    return dot > 0.3 && cc.bdir === MIRROR[a.c.dir];
  }
  function resolveStrike(a) {
    const w = a.w, cc = a.c; const reach = w.reach + 0.8; const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const slash = (cc.dir === 'left' || cc.dir === 'right') && a.wid && !w.spear;
    const cosLim = Math.cos((slash ? 75 : 38) * Math.PI / 180);
    const cands = [];
    for (const t of W.chars.values()) {
      if (t === a) continue; const dx = t.x - a.x, dz = t.z - a.z; const d = Math.hypot(dx, dz); if (d > reach || d < 0.01) continue;
      if ((dx * fx + dz * fz) / d < cosLim) continue; cands.push({ t, d });
    }
    cands.sort((p, q) => p.d - q.d);
    let hits = 0; const maxHits = slash ? 2 : 1;
    for (const { t } of cands) {
      if (t.alive && blocksAgainst(t, a)) {
        const parry = t.c.bt < 0.22; cc.st = 'stagger'; cc.t = 0; cc.dur = parry ? 0.85 : 0.45;
        ev({ k: 'block', a: a.id, t: t.id, p: parry ? 1 : 0 });
        if (parry) { a.msg('Parried!', 'info'); t.msg('Parry!', 'good'); }
        return;
      }
      hurt(t, a, { dmg: w.dmg, kind: w.kind, dism: w.dism, knock: w.knock, dx: fx, dz: fz, attackDir: cc.dir });
      if (++hits >= maxHits) break;
    }
    if (!hits) worldHit(a);
  }
  function resolveKick(a) {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    for (const t of W.chars.values()) {
      if (t === a) continue; const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz); if (d > 1.15 || d < 0.01 || (dx * fx + dz * fz) / d < 0.6) continue;
      if (t.alive && t.hasShield() && t.c.st === 'block' && blocksAgainst(t, a)) { t.c.st = 'stagger'; t.c.t = 0; t.c.dur = 0.9; ev({ k: 'block', a: a.id, t: t.id, p: 0, kick: 1 }); a.msg('Guard broken!', 'good'); continue; }
      hurt(t, a, { dmg: 6, kind: 'blunt', dism: 0, knock: 7, dx: fx, dz: fz, attackDir: 'kick', forceDown: true });
    }
  }
  function pickSeg(attackDir) {
    const tbl = SEG_WEIGHTS[attackDir === 'up' ? 'up' : attackDir === 'down' ? 'down' : attackDir === 'kick' ? 'kick' : 'slash'];
    let tot = 0; for (const [, w] of tbl) tot += w; let r = Math.random() * tot;
    for (const [s, w] of tbl) { r -= w; if (r <= 0) return (s === 'torso' || s === 'head') ? s : s + (Math.random() < 0.5 ? 'L' : 'R'); }
    return 'torso';
  }
  function innocent(t, a) { if (!a || a === t) return false; if (t.team === 'bandit' || t.flagT > 0) return false; if (a.team === 'law' || a.team === 'bandit') return false; return true; }
  function flag(c, why) { if (c.team === 'law' || c.team === 'bandit') return; const was = c.flagT > 0; c.flagT = 180; c.youDirty = true; if (!was) { c.msg(`You are flagged as a criminal (${why}). Guards will attack you.`, 'bad'); ev({ k: 'flag', id: c.id, on: 1 }); } }
  function hurt(t, a, o) {
    const seg = o.seg || pickSeg(o.attackDir); const base = seg.replace(/[LR]$/, '');
    const armor = t.armor()[SEG_REGION[base]] || 0;
    let kind = o.kind, dism = o.dism, dmg = o.dmg;
    if (o.attackDir === 'down' && kind === 'cut') { kind = 'pierce'; dism *= 0.15; }
    if (o.attackDir === 'up') dmg *= 1.2;
    const pen = kind === 'blunt' ? 0.45 : kind === 'pierce' ? 0.7 : 1;
    const eff = dmg * PART_MUL[base] * (1 - armor * pen) * rand(0.85, 1.15);
    const metal = armor >= 0.35 && kind !== 'blunt';
    ev({ k: 'hit', t: t.id, a: a ? a.id : 0, seg, dx: r2(o.dx), dz: r2(o.dz), e: Math.round(eff), m: metal ? 1 : 0 });
    W.fear.push({ x: t.x, z: t.z, r: 16, t: W.clock });
    if (t.alive && a && innocent(t, a)) flag(a, 'attacked an innocent');
    if (t.alive) { t.hp -= eff; t.youDirty = true; t.lastHit = a; }
    const piece = SEG_PIECE[seg];
    if (piece && !t.missing.has(piece) && !(PIECE_PARENT[piece] && t.missing.has(PIECE_PARENT[piece]))) {
      const minEff = base === 'head' ? 18 : 10;
      if ((kind === 'cut' || kind === 'pierce' || (kind === 'blunt' && dism > 0.1)) && eff > minEff) {
        let ch = dism * eff / 32 * (metal ? 0.45 : 1); if (t.alive && t.hp <= 0) ch *= 1.9; if (!t.alive) ch *= 1.6; if (base === 'head') ch *= 0.6;
        if (Math.random() < ch) sever(t, piece, o.dx, o.dz, a);
      }
    }
    if (!t.alive) return eff;
    if (t.hp <= 0) { die(t, a, o.dx, o.dz, 3 + o.knock * 0.5); return eff; }
    if (t.state === 'active') {
      if (t.c.st === 'windup' || (t.c.st === 'strike' && eff > 20)) { t.c.st = 'stagger'; t.c.t = 0; t.c.dur = 0.35; }
      t.vx += o.dx * (o.knock * 0.35 + eff * 0.05); t.vz += o.dz * (o.knock * 0.35 + eff * 0.05);
      if (o.forceDown || o.knock * eff > 230 || (kind === 'blunt' && eff > 28 && Math.random() < 0.5)) knockDown(t, o.dx, o.dz, o.knock * 0.6 + 2);
    }
    if (t.ai) t.ai.onHit(a);
    return eff;
  }
  function sever(t, piece, dx, dz, a) {
    if (t.missing.has(piece)) return; t.missing.add(piece); for (const s of PIECE_SUB[piece] || []) t.missing.add(s);
    ev({ k: 'sever', t: t.id, p: piece, dx: r2(dx), dz: r2(dz) }); t.youDirty = true;
    if (piece === 'armR' || piece === 'foreR') dropSlot(t, 'main', true);
    if (piece === 'armL' || piece === 'foreL') dropSlot(t, 'off', true);
    if (!t.alive) return;
    if (piece === 'head') { die(t, a, dx, dz, 2); return; }
    if (piece.startsWith('leg') || piece.startsWith('shin')) { if (t.state !== 'dead') { t.state = 'down'; t.stateT = 0; t.c.st = 'idle'; dropCarry(t); ev({ k: 'down', t: t.id, dx: r2(dx), dz: r2(dz), f: 3, perm: 1 }); } t.bleed = Math.max(t.bleed, t.hp / rand(3.5, 6)); }
    else { t.bleed += 2.5; if (t.ai && t.ai.onMaimed) t.ai.onMaimed(); }
    if (t.kind === 'player') t.msg(`You lost your ${piece.replace(/L$/, ' (left)').replace(/R$/, ' (right)')}!`, 'bad');
  }
  function knockDown(t, dx, dz, f) {
    if (t.state !== 'active') return; t.state = 'kd'; t.stateT = rand(1.4, 2.4); t.c.st = 'idle'; t.kickT = -1; t.cower = false;
    t.vx = dx * f * 0.5; t.vz = dz * f * 0.5; dropCarry(t);
    ev({ k: 'down', t: t.id, dx: r2(dx), dz: r2(dz), f: r2(f) });
  }
  function die(t, killer, dx, dz, f) {
    if (!t.alive) return; t.state = 'dead'; t.hp = 0; t.c.st = 'idle'; t.deadT = 0; t.bleed = 0; t.youDirty = true;
    ev({ k: 'die', t: t.id, dx: r2(dx || 0), dz: r2(dz || 0), f: r2(f || 2) });
    W.fear.push({ x: t.x, z: t.z, r: 20, t: W.clock });
    dropCarry(t);
    // death bag with everything they owned
    const inv = t.inv.filter(Boolean); for (const s in t.equip) if (t.equip[s]) { inv.push({ id: t.equip[s], n: 1 }); t.equip[s] = null; }
    t.inv.fill(null);
    if (inv.length) { const b = spawnItem('bag', t.x, 0.8, t.z, 0, 1, 0); b.inv = inv; b.owner = t.kind === 'player' ? t.name : null; b.ownerName = t.name; b.ownerFlagged = t.flagT > 0 || t.team === 'bandit'; ev({ k: 'item', i: itemOut(b) }); }
    const kn = killer ? killer.name : null;
    broadcastMsg(kn ? `${t.name} was killed by ${kn}` : `${t.name} died`, t.kind === 'player' ? 'bad' : 'info');
    if (t.kind === 'player' && t.client) { delete W.profiles[t.name]; send(t.client, { t: 'dead', by: kn || '' }); }
  }

  /* ---------------- world interaction ---------------- */
  const _p = { x: 0, y: 0, z: 0 };
  function worldHit(a) {
    const w = a.w, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); const cx = a.x + fx * (w.reach * 0.6 + 0.5), cz = a.z + fz * (w.reach * 0.6 + 0.5);
    const chop = w.chop || 0, mine = w.mine || 0;
    // standing trees
    let best = null, bd = 1e9;
    near(a.x, a.z, 3, o => {
      if (o.ob !== 'tree' || o.st !== 'stand' || !W.trees.has(o.id)) return; const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz);
      if (d > w.reach + o.r + 0.6 || (dx * fx + dz * fz) / (d || 1) < 0.3) return; if (d < bd) { bd = d; best = o; }
    });
    if (best) {
      if (chop <= 0) { a.msg('You need an axe to chop trees.', 'info', 'axe'); ev({ k: 'thud', x: r2(best.x), z: r2(best.z) }); return; }
      best.hp -= chop; ev({ k: 'chop', tr: best.id, x: r2(best.x - fx * best.r), z: r2(best.z - fz * best.r) });
      if (best.hp <= 0) { best.st = 'fall'; best.fallDir = Math.atan2(best.x - a.x, best.z - a.z) + rand(-0.25, 0.25); best.ang = 0.04; best.vel = 0.15; ev({ k: 'tree', tr: treeOut(best) }); nearbyMsg(best.x, best.z, 25, 'Timber!', 'info'); }
      return;
    }
    // fallen trees: branches first, then logs
    let bt = null, bk = -1, bdist = 1.15;
    near(cx, cz, 10, o => {
      if (o.ob !== 'tree' || o.st !== 'down' || !W.trees.has(o.id)) return; const n = TREE_TYPES[o.type].branches;
      for (let k = 0; k < n; k++) { if (!(o.br & (1 << k))) continue; S.branchPos(o, k, _p); const d = Math.hypot(_p.x - cx, _p.z - cz); if (d < bdist) { bdist = d; bt = o; bk = k; } }
    });
    if (bt) {
      if (chop <= 0) { a.msg('You need an axe to cut branches off.', 'info', 'axe'); return; }
      bt.br &= ~(1 << bk); S.branchPos(bt, bk, _p);
      const n = Math.random() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) spawnItem('branch', _p.x, 0.6, _p.z, rand(-1, 1), rand(1.5, 3), rand(-1, 1));
      ev({ k: 'chop', tr: bt.id, x: r2(_p.x), z: r2(_p.z) }); ev({ k: 'tree', tr: treeOut(bt) }); return;
    }
    let lt = null, ld = 1.0;
    near(cx, cz, 10, o => {
      if (o.ob !== 'tree' || o.st !== 'down' || !W.trees.has(o.id)) return; const L = S.trunkLen(o, o.logs); const ux = Math.sin(o.fallDir), uz = Math.cos(o.fallDir);
      const rx = cx - o.x, rz = cz - o.z; const along = clamp(rx * ux + rz * uz, 0.4, 0.4 + L); const px = o.x + ux * along, pz = o.z + uz * along; const d = Math.hypot(cx - px, cz - pz);
      if (d < ld) { ld = d; lt = o; }
    });
    if (lt) {
      if (chop <= 0) { a.msg('You need an axe to cut logs.', 'info', 'axe'); return; }
      if (lt.br) { a.msg('Chop the branches off first.', 'info', 'br'); return; }
      lt.logHits += chop; const ux = Math.sin(lt.fallDir), uz = Math.cos(lt.fallDir); const L = S.trunkLen(lt, lt.logs);
      ev({ k: 'chop', tr: lt.id, x: r2(lt.x + ux * (0.4 + L - S.LOG_LEN)), z: r2(lt.z + uz * (0.4 + L - S.LOG_LEN)) });
      if (lt.logHits >= 2) {
        lt.logHits = 0; const mid = 0.4 + L - S.LOG_LEN / 2; lt.logs--;
        const it = spawnItem('log', lt.x + ux * mid, 0.4, lt.z + uz * mid, rand(-0.3, 0.3), 1, rand(-0.3, 0.3)); it.ry = lt.fallDir;
        if (lt.logs <= 0) lt.st = 'stump'; ev({ k: 'tree', tr: treeOut(lt) });
      }
      return;
    }
    // boulders
    let rk = null, rd = 1e9;
    near(a.x, a.z, 4, o => {
      if (o.ob !== 'rock' || !W.rocks.has(o.id)) return; const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz);
      if (d > w.reach + o.s * 0.85 + 0.55 || (dx * fx + dz * fz) / (d || 1) < 0.3) return; if (d < rd) { rd = d; rk = o; }
    });
    if (rk) {
      if (mine <= 0) { a.msg('You need a pickaxe to break rocks.', 'info', 'pick'); ev({ k: 'thud', x: r2(rk.x), z: r2(rk.z), rock: 1 }); return; }
      rk.hp -= mine; const hx = rk.x - fx * rk.s * 0.7, hz = rk.z - fz * rk.s * 0.7;
      spawnItem('stone', hx, 0.6, hz, -fx * 1.5 + rand(-1, 1), rand(1.5, 3), -fz * 1.5 + rand(-1, 1));
      ev({ k: 'mine', x: r2(hx), z: r2(hz) });
      if (rk.hp <= 0) { W.rocks.delete(rk.id); for (let i = 0; i < 2; i++) spawnItem('stone', rk.x, 0.6, rk.z, rand(-2, 2), rand(2, 3), rand(-2, 2)); ev({ k: 'rock', id: rk.id, gone: 1 }); }
    }
  }
  function stepTrees(dt) {
    for (const t of W.trees.values()) {
      if (t.st !== 'fall') continue;
      const st = { ang: t.ang, vel: t.vel }; const done = S.fallStep(st, dt, t.h); t.ang = st.ang; t.vel = st.vel;
      if (t.ang > 0.7) { // crush anyone under the trunk
        const ux = Math.sin(t.fallDir), uz = Math.cos(t.fallDir); const reachH = t.h * Math.sin(t.ang);
        for (const c of W.chars.values()) {
          if (!c.alive || t.crushed.has(c.id)) continue; const rx = c.x - t.x, rz = c.z - t.z; const along = rx * ux + rz * uz; const perp = Math.abs(rx * uz - rz * ux);
          if (along < 0.6 || along > reachH || perp > 0.6) continue; const hgt = along / Math.tan(Math.max(0.01, t.ang)); if (hgt > 1.7) continue;
          t.crushed.add(c.id); hurt(c, null, { dmg: 75, kind: 'blunt', dism: 0.4, knock: 10, dx: ux, dz: uz, attackDir: 'up', seg: Math.random() < 0.4 ? 'head' : 'torso', forceDown: true });
          if (c.alive) c.msg('A falling tree hit you!', 'bad');
        }
      }
      if (done) { t.st = 'down'; t.ang = Math.PI / 2; ev({ k: 'tree', tr: treeOut(t) }); ev({ k: 'thud', x: r2(t.x + Math.sin(t.fallDir) * t.h * 0.6), z: r2(t.z + Math.cos(t.fallDir) * t.h * 0.6), big: 1 }); }
    }
  }

  /* ---------------- inventory, carrying, crafting ---------------- */
  function invAdd(c, id, n = 1) {
    const d = ITEMS[id]; if (!d) return n; const max = d.stack || 1;
    for (const s of c.inv) if (s && s.id === id && s.n < max && n > 0) { const k = Math.min(n, max - s.n); s.n += k; n -= k; }
    for (let i = 0; i < c.inv.length && n > 0; i++) if (!c.inv[i]) { const k = Math.min(n, max); c.inv[i] = { id, n: k }; n -= k; }
    c.youDirty = true; return n;
  }
  function invCount(c, id) { let n = 0; for (const s of c.inv) if (s && s.id === id) n += s.n; return n; }
  function invTake(c, id, n) { for (let i = c.inv.length - 1; i >= 0 && n > 0; i--) { const s = c.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) c.inv[i] = null; } } c.youDirty = true; }
  function frontPos(c, d = 0.7) { return { x: c.x + Math.sin(c.yaw) * d, z: c.z + Math.cos(c.yaw) * d }; }
  function dropCarry(c) {
    if (!c.carry) return; const p = frontPos(c, 0.5);
    if (c.carry.type === 'log') { const it = spawnItem('log', p.x, 1.0, p.z, Math.sin(c.yaw), 0.5, Math.cos(c.yaw)); it.ry = c.yaw + Math.PI / 2; }
    else for (let i = 0; i < c.carry.n; i++) spawnItem('branch', p.x + rand(-0.3, 0.3), 1.0 + i * 0.05, p.z + rand(-0.3, 0.3), rand(-1, 1), rand(0, 1), rand(-1, 1));
    c.carry = null; c.youDirty = true;
  }
  function dropSlot(c, slot, fling) {
    const id = c.equip[slot]; if (!id) return; c.equip[slot] = null; const p = frontPos(c, 0.4);
    const it = spawnItem(id, p.x, 1.1, p.z, rand(-1.5, 1.5), fling ? 2.5 : 1, rand(-1.5, 1.5)); it.single = true;
    lookChanged(c);
  }
  function useAction(c) {
    if (c.state !== 'active') return;
    let best = null, bd = 1.9;
    for (const it of W.items.values()) { const d = Math.hypot(it.x - c.x, it.z - c.z); if (d < bd && it.y < 1.3) { bd = d; best = it; } }
    if (!best) return;
    const it = best;
    if (it.type === 'branch') {
      if (c.carry && c.carry.type === 'log') return c.msg('Your arms are full. Drop the log first (G).', 'info', 'full');
      if (c.carry && c.carry.n >= CARRY.branch.max) return c.msg('You can only carry 12 branches.', 'info', 'full');
      if (!c.carry) { c.carry = { type: 'branch', n: 0 }; c.c.st = 'idle'; } c.carry.n++; removeItem(it); c.youDirty = true; return;
    }
    if (it.type === 'log') {
      if (c.carry) return c.msg('Drop what you are carrying first (G).', 'info', 'full');
      c.carry = { type: 'log', n: 1 }; c.c.st = 'idle'; removeItem(it); c.youDirty = true; return;
    }
    if (it.type === 'bag') {
      if (it.owner && it.owner !== c.name && !it.ownerFlagged) flag(c, 'looted someone else\'s bag');
      const left = [];
      for (const s of it.inv) { const r = invAdd(c, s.id, s.n); if (r) left.push({ id: s.id, n: r }); }
      it.inv = left; c.msg(left.length ? 'Your inventory is full; some items stayed in the bag.' : `Looted ${it.ownerName || 'a'}'s bag.`, left.length ? 'info' : 'good');
      if (!left.length) removeItem(it); return;
    }
    if (ITEMS[it.type]) {
      if (invAdd(c, it.type, 1) > 0) return c.msg('Inventory full.', 'info', 'full');
      removeItem(it);
      if (!c.equip.main && ITEMS[it.type].slot === 'main') { const i = c.inv.findIndex(s => s && s.id === it.type); if (i >= 0) equipFrom(c, i); }
      else if (it.type !== 'stone') c.msg('Picked up ' + ITEMS[it.type].name, 'good');
    }
  }
  function dropAction(c, all) {
    if (!c.carry || c.state !== 'active') return; const p = frontPos(c, 0.6);
    if (c.carry.type === 'log') { const it = spawnItem('log', p.x, 1.0, p.z, Math.sin(c.yaw) * 1.2, 0.5, Math.cos(c.yaw) * 1.2); it.ry = c.yaw + Math.PI / 2; c.carry = null; }
    else { const n = all ? c.carry.n : 1; for (let i = 0; i < n; i++) spawnItem('branch', p.x + rand(-0.2, 0.2), 1.0 + i * 0.04, p.z + rand(-0.2, 0.2), Math.sin(c.yaw) * 1 + rand(-0.4, 0.4), 0.5, Math.cos(c.yaw) * 1 + rand(-0.4, 0.4)); c.carry.n -= n; if (c.carry.n <= 0) c.carry = null; }
    c.youDirty = true;
  }
  function equipFrom(c, idx) {
    const s = c.inv[idx]; if (!s) return; const d = ITEMS[s.id]; if (!d || !d.slot) return;
    const prev = c.equip[d.slot]; c.equip[d.slot] = s.id; s.n--; if (!s.n) c.inv[idx] = null;
    if (prev) { if (!c.inv[idx]) c.inv[idx] = { id: prev, n: 1 }; else if (invAdd(c, prev, 1)) { const p = frontPos(c); spawnItem(prev, p.x, 1, p.z, 0, 1, 0); } }
    if (d.slot === 'main' && WEAPONS[s.id] && WEAPONS[s.id].twoH && c.equip.off) { const o = c.equip.off; c.equip.off = null; if (invAdd(c, o, 1)) { const p = frontPos(c); spawnItem(o, p.x, 1, p.z, 0, 1, 0); } }
    if (d.slot === 'off' && c.equip.main && WEAPONS[c.equip.main] && WEAPONS[c.equip.main].twoH) { const m = c.equip.main; c.equip.main = null; if (invAdd(c, m, 1)) { const p = frontPos(c); spawnItem(m, p.x, 1, p.z, 0, 1, 0); } }
    c.c.st = 'idle'; lookChanged(c);
  }
  function invOp(c, m) {
    if (!c.alive) return;
    if (m.op === 'equip' && Number.isInteger(m.idx)) equipFrom(c, m.idx);
    else if (m.op === 'unequip' && c.equip[m.slot]) {
      const id = c.equip[m.slot]; let ok = false;
      if (Number.isInteger(m.idx) && m.idx >= 0 && m.idx < c.inv.length && !c.inv[m.idx]) { c.inv[m.idx] = { id, n: 1 }; ok = true; } else ok = invAdd(c, id, 1) === 0;
      if (ok) { c.equip[m.slot] = null; c.c.st = 'idle'; lookChanged(c); } else c.msg('Inventory full.', 'info');
    } else if (m.op === 'move' && Number.isInteger(m.from) && Number.isInteger(m.to) && m.from >= 0 && m.to >= 0 && m.from < 16 && m.to < 16) {
      const a = c.inv[m.from], b = c.inv[m.to];
      if (a && b && a.id === b.id && ITEMS[a.id].stack > 1) { const k = Math.min(a.n, ITEMS[a.id].stack - b.n); b.n += k; a.n -= k; if (!a.n) c.inv[m.from] = null; }
      else { c.inv[m.from] = b; c.inv[m.to] = a; }
      c.youDirty = true;
    } else if (m.op === 'drop') {
      const p = frontPos(c);
      if (m.slot && c.equip[m.slot]) { const id = c.equip[m.slot]; c.equip[m.slot] = null; spawnItem(id, p.x, 1.1, p.z, Math.sin(c.yaw) * 1.5, 1.5, Math.cos(c.yaw) * 1.5); lookChanged(c); }
      else if (Number.isInteger(m.idx) && c.inv[m.idx]) { const s = c.inv[m.idx]; const n = m.all ? s.n : 1; for (let i = 0; i < n; i++) spawnItem(s.id, p.x + rand(-0.2, 0.2), 1.1, p.z + rand(-0.2, 0.2), Math.sin(c.yaw) * 1.5 + rand(-0.4, 0.4), 1.5, Math.cos(c.yaw) * 1.5 + rand(-0.4, 0.4)); s.n -= n; if (s.n <= 0) c.inv[m.idx] = null; c.youDirty = true; }
    }
  }
  function craft(c, rid) {
    const r = RECIPES.find(x => x.id === rid); if (!r || !c.alive) return;
    for (const k in r.needs) {
      const have = k === 'branch' ? (c.carry && c.carry.type === 'branch' ? c.carry.n : 0) : invCount(c, k);
      if (have < r.needs[k]) return c.msg(`Need ${r.needs[k]} ${k}${r.needs[k] > 1 ? (k === 'branch' ? 'es' : 's') : ''} (have ${have}).`, 'info');
    }
    if (invAdd({ inv: c.inv.map(s => s && { ...s }), youDirty: false }, rid, 1) > 0 && c.equip.main) return c.msg('Inventory full.', 'info');
    for (const k in r.needs) { if (k === 'branch') { c.carry.n -= r.needs[k]; if (c.carry.n <= 0) c.carry = null; } else invTake(c, k, r.needs[k]); }
    if (!c.equip.main) { c.equip.main = rid; lookChanged(c); } else if (invAdd(c, rid, 1) > 0) { const p = frontPos(c); spawnItem(rid, p.x, 1, p.z, 0, 1, 0); }
    c.msg(`Crafted ${r.name}`, 'good'); ev({ k: 'craft', id: c.id }); c.youDirty = true;
  }

  /* ---------------- AI ---------------- */
  function hostileTo(ai, t) {
    if (!t.alive || t === ai.c) return false;
    if (ai.c.team === 'law') return t.team === 'bandit' || t.flagT > 0;
    if (ai.c.team === 'bandit') return t.team !== 'bandit';
    return false;
  }
  class CivAI {
    constructor(c) { this.c = c; this.mode = 'idle'; this.t = rand(1, 3); this.tx = c.x; this.tz = c.z; this.sx = 0; this.sz = 0; this.lastFear = W.clock; this.stuck = 0; }
    fear(x, z) { this.sx = x; this.sz = z; if (this.mode === 'cower') { this.t = Math.max(this.t, 2); return; } if (this.mode !== 'flee' && Math.random() < 0.6) ev({ k: 'scream', id: this.c.id }); this.mode = 'flee'; this.t = rand(6, 10); if (Math.random() < 0.15) this.cowerNow(); }
    cowerNow() { this.mode = 'cower'; this.t = rand(3, 6); ev({ k: 'scream', id: this.c.id }); }
    onHit(a) { this.fear(a ? a.x : this.c.x, a ? a.z : this.c.z); if (Math.random() < 0.3) this.cowerNow(); }
    onMaimed() { this.mode = 'flee'; this.t = 8; }
    update(dt) {
      const c = this.c; if (c.state !== 'active') return;
      for (const f of W.fear) if (f.t > this.lastFear && Math.hypot(f.x - c.x, f.z - c.z) < f.r) this.fear(f.x, f.z);
      this.lastFear = W.clock; c.panic = false; c.cower = false;
      if (this.mode === 'idle') { c.dx = c.dz = 0; this.t -= dt; if (this.t < 0) { this.mode = 'wander'; this.t = 12; const p = spawnPoint(c.x, c.z, 2, 8); this.tx = p.x; this.tz = p.z; } }
      else if (this.mode === 'wander') { const dx = this.tx - c.x, dz = this.tz - c.z, d = Math.hypot(dx, dz); this.t -= dt; if (d < 0.5 || this.t < 0) { this.mode = 'idle'; this.t = rand(1, 5); c.dx = c.dz = 0; } else steer(c, dx / d, dz / d, 1.3); }
      else if (this.mode === 'flee') {
        let dx = c.x - this.sx, dz = c.z - this.sz; const d = Math.hypot(dx, dz) || 1; steer(c, dx / d, dz / d, 4.6); c.panic = true; this.t -= dt;
        if (Math.hypot(c.vx, c.vz) < 1.2) this.stuck += dt; else this.stuck = 0; if (this.stuck > 0.8) { this.stuck = 0; this.cowerNow(); }
        if (Math.random() < dt * 0.5) ev({ k: 'scream', id: c.id }); if (this.t < 0) this.mode = 'idle';
      } else if (this.mode === 'cower') { c.dx = c.dz = 0; c.cower = true; this.t -= dt; c.faceYaw = Math.atan2(c.x - this.sx, c.z - this.sz); if (this.t < 0) { this.mode = 'flee'; this.t = rand(3, 5); } }
      if (this.mode !== 'cower' && Math.hypot(c.dx, c.dz) > 0.3) c.faceYaw = Math.atan2(c.dx, c.dz);
    }
  }
  class FighterAI {
    constructor(c, o) { this.c = c; this.skill = o.skill || 0.5; this.windup = o.windup || 0.6; this.aggr = o.aggr || 1; this.target = null; this.re = 0; this.atkCd = rand(0.6, 1.5); this.strafe = 1; this.strafeT = 1; this.reacting = false; this.reactT = 0; this.decided = false; this.blocking = false; this.linger = 0; this.homeX = c.x; this.homeZ = c.z; this.wx = c.x; this.wz = c.z; this.wT = 0; this.fleeing = false; }
    onHit(a) { if (a && a.alive && a !== this.c && (this.c.team === 'law' ? true : a.team !== this.c.team)) this.target = a; }
    onMaimed() { if (!this.c.hasHand('R')) this.fleeing = true; }
    update(dt) {
      const c = this.c; if (c.state !== 'active') return; c.panic = false;
      if (this.fleeing) { const t = this.target; let dx = rand(-1, 1), dz = rand(-1, 1); if (t) { dx = c.x - t.x; dz = c.z - t.z; } const d = Math.hypot(dx, dz) || 1; steer(c, dx / d, dz / d, 4.2); c.faceYaw = Math.atan2(c.dx, c.dz); c.panic = true; setBlock(c, false); return; }
      this.re -= dt;
      if (this.re <= 0 || !this.target || !this.target.alive || !W.chars.has(this.target.id) || (c.team === 'law' && !(this.target.flagT > 0 || this.target.team === 'bandit'))) {
        this.re = 0.6; let best = null, bd = c.team === 'law' ? 20 : 15;
        for (const t of W.chars.values()) { if (!hostileTo(this, t)) continue; const d = Math.hypot(t.x - c.x, t.z - c.z); if (d < bd) { bd = d; best = t; } }
        if (this.target && this.target.alive && W.chars.has(this.target.id) && hostileTo(this, this.target) && Math.hypot(this.target.x - c.x, this.target.z - c.z) < 30) best = best || this.target;
        this.target = best;
      }
      const t = this.target;
      if (!t) {
        setBlock(c, false); this.wT -= dt;
        if (this.wT <= 0) { this.wT = rand(3, 7); const p = spawnPoint(this.homeX, this.homeZ, 1, c.team === 'law' ? 14 : 8); this.wx = p.x; this.wz = p.z; }
        const dx = this.wx - c.x, dz = this.wz - c.z, d = Math.hypot(dx, dz); if (d > 0.6) { steer(c, dx / d, dz / d, 1.3); c.faceYaw = Math.atan2(dx, dz); } else c.dx = c.dz = 0; return;
      }
      const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) || 0.01, tx = dx / d, tz = dz / d; c.faceYaw = Math.atan2(dx, dz);
      const reach = c.w.reach + 0.5, tc = t.c;
      const threat = t.state === 'active' && (tc.st === 'windup' || tc.st === 'strike') && d < t.w.reach + 1.3;
      if (threat) { if (!this.reacting) { this.reacting = true; this.decided = false; this.reactT = rand(0.08, 0.3) / (0.5 + this.skill); } } else this.reacting = false;
      if (this.reacting && !this.decided) { this.reactT -= dt; if (this.reactT <= 0) { this.decided = true; if (Math.random() < this.skill * (c.hasShield() ? 1.15 : 0.9) && (c.c.st === 'idle' || c.c.st === 'block')) { setBlock(c, true, Math.random() < this.skill + 0.2 ? MIRROR[tc.dir] : pick(DIRS)); this.blocking = true; } } }
      if (this.blocking) { if (!threat) { this.linger -= dt; if (this.linger <= 0) { setBlock(c, false); this.blocking = false; } } else this.linger = 0.25; }
      if (c.c.st === 'windup' || c.c.st === 'strike') { c.dx = tx * (c.c.st === 'strike' ? 1.8 : 0.5); c.dz = tz * (c.c.st === 'strike' ? 1.8 : 0.5); }
      else if (d > reach + 0.25) steer(c, tx, tz, d > 5 ? 4.2 : 2.7);
      else {
        this.strafeT -= dt; if (this.strafeT < 0) { this.strafe *= -1; this.strafeT = rand(0.8, 2.5); }
        c.dx = -tz * this.strafe * 0.9; c.dz = tx * this.strafe * 0.9; if (d < reach - 0.35) { c.dx -= tx * 1.6; c.dz -= tz * 1.6; }
        if (!this.blocking) { this.atkCd -= dt * this.aggr; if (this.atkCd <= 0 && c.c.st === 'idle') { startAttack(c, pick(DIRS)); this.atkCd = rand(0.7, 1.9); } }
      }
    }
  }
  function steer(c, dx, dz, speed) {
    let ax = dx, az = dz;
    near(c.x, c.z, 2, o => {
      let R; if (o.ob === 'tree') { if (o.st === 'down' || !W.trees.has(o.id)) return; R = o.r + 0.3; } else { if (!W.rocks.has(o.id)) return; R = o.s * 0.85 + 0.3; }
      const ox = c.x - o.x, oz = c.z - o.z, d = Math.hypot(ox, oz) - R; if (d > 1.2) return; const l = Math.hypot(ox, oz) || 1; const nx = ox / l, nz = oz / l; const w = (1.2 - d) / 1.2;
      if (dx * nx + dz * nz < 0.2) { let px = -nz, pz = nx; if (px * dx + pz * dz < 0) { px = -px; pz = -pz; } ax += px * w * 2; az += pz * w * 2; } ax += nx * w; az += nz * w;
    });
    for (const o of W.chars.values()) { if (o === c || o.state !== 'active') continue; const ox = c.x - o.x, oz = c.z - o.z, d2 = ox * ox + oz * oz; if (d2 < 0.81 && d2 > 1e-4) { const d = Math.sqrt(d2); ax += ox / d * (0.9 - d) * 1.4; az += oz / d * (0.9 - d) * 1.4; } }
    const m = HALF - 3; if (c.x > m) ax -= c.x - m; if (c.x < -m) ax += -m - c.x; if (c.z > m) az -= c.z - m; if (c.z < -m) az += -m - c.z;
    const l = Math.hypot(ax, az) || 1; c.dx = ax / l * speed; c.dz = az / l * speed;
  }
  function spawnNpc(kind, x, z) {
    const pr = PRESETS[kind](); const name = kind === 'civ' ? pick(NPC_NAMES) : kind === 'guard' ? 'Guard ' + pick(NPC_NAMES) : kind === 'knight' ? 'Black Knight' : 'Bandit';
    const c = new Char({ kind, name, team: pr.team, x, z, hp: pr.hp, equip: pr.equip, yaw: rand(-3, 3) });
    c.ai = kind === 'civ' ? new CivAI(c) : new FighterAI(c, pr); return addChar(c);
  }

  /* ---------------- networking ---------------- */
  function send(cl, obj) { if (cl.ws.readyState === 1) cl.ws.send(JSON.stringify(obj)); }
  function broadcastMsg(text, cls) { for (const cl of clients) send(cl, { t: 'msg', text, cls }); }
  function nearbyMsg(x, z, r, text, cls) { for (const cl of clients) { const c = W.chars.get(cl.charId); if (c && Math.hypot(c.x - x, c.z - z) < r) send(cl, { t: 'msg', text, cls }); } }
  function youOut(c) { return { t: 'you', id: c.id, hp: Math.max(0, Math.round(c.hp)), maxHp: c.maxHp, inv: c.inv, equip: c.equip, carry: c.carry, flag: Math.ceil(c.flagT), dead: !c.alive, st: c.state, missing: [...c.missing], bleed: c.bleed > 0 ? 1 : 0, admin: c.admin }; }
  function spawnPlayer(cl) {
    const prof = W.profiles[cl.name];
    const p = prof ? { x: prof.x, z: prof.z } : spawnPoint(0, 0, 0, 7);
    const c = new Char({ kind: 'player', name: cl.name, team: 'player', x: p.x, z: p.z, hp: 130, app: cl.app });
    if (prof) { c.inv = prof.inv.slice(0, 16); while (c.inv.length < 16) c.inv.push(null); Object.assign(c.equip, prof.equip); c.carry = prof.carry || null; c.hp = Math.max(30, prof.hp || 130); }
    c.client = cl; c.admin = !!cl.admin; cl.charId = c.id; addChar(c); send(cl, youOut(c)); return c;
  }
  function welcome(cl) {
    const chars = [...W.chars.values()].map(c => c.lookOut());
    send(cl, {
      t: 'welcome', v: VERSION, protocol: S.PROTOCOL, name: serverName, time: W.time, dayLen: W.dayLen, tm: W.clock,
      trees: [...W.trees.values()].map(treeOut), rocks: [...W.rocks.values()].map(rockOut), items: [...W.items.values()].map(itemOut), chars
    });
  }
  function onMessage(cl, m) {
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello') {
      if (cl.joined) return;
      if (m.protocol !== S.PROTOCOL) { send(cl, { t: 'kick', reason: `Version mismatch. Server is ${VERSION}; update your game.` }); cl.ws.close(); return; }
      let name = String(m.name || '').replace(/[^\w \-']/g, '').trim().slice(0, 16) || 'Wanderer';
      const taken = n => [...clients].some(o => o !== cl && o.joined && o.name.toLowerCase() === n.toLowerCase());
      if (taken(name)) { let i = 2; while (taken(name + i)) i++; name = name + i; }
      if ([...clients].filter(o => o.joined).length >= MAX_PLAYERS) { send(cl, { t: 'kick', reason: 'Server is full.' }); cl.ws.close(); return; }
      cl.name = name; cl.app = sanitizeApp(m.app); cl.joined = true; welcome(cl); spawnPlayer(cl);
      broadcastMsg(`${name} joined`, 'info'); log(`${name} joined (${clients.size} connected)`); return;
    }
    if (!cl.joined) return;
    const c = W.chars.get(cl.charId);
    if (m.t === 'respawn') { if (!c || !c.alive) { if (c) { c.client = null; c.kind = 'corpse'; } spawnPlayer(cl); } return; }
    if (m.t === 'chat') { const text = String(m.text || '').slice(0, 160).trim(); if (text) for (const o of clients) send(o, { t: 'chat', from: cl.name, text, flagged: c && c.flagT > 0 }); return; }
    if (m.t === 'cmd') { command(cl, c, String(m.text || '').trim()); return; }
    if (!c) return;
    if (m.t === 'in') {
      const I = c.inp; I.mx = clamp(+m.mx || 0, -1, 1); I.mz = clamp(+m.mz || 0, -1, 1); I.run = !!m.run; if (Number.isFinite(m.yaw)) I.yaw = m.yaw;
      I.blk = !!m.blk; I.bdir = DIRS.includes(m.bdir) ? m.bdir : I.bdir; if (Number.isFinite(m.seq)) I.seq = m.seq;
      if (c.state === 'active') {
        c.faceYaw = I.yaw;
        if (m.atk && DIRS.includes(m.atk)) startAttack(c, m.atk);
        if (m.kick && c.kickT < 0 && !c.missing.has('legR') && !c.missing.has('shinR') && !c.carry) { c.kickT = 0; c.kicked = false; }
        if (m.use) useAction(c); if (m.drop) dropAction(c, m.drop === 'all');
      }
      return;
    }
    if (m.t === 'inv') { invOp(c, m); return; }
    if (m.t === 'craft') { craft(c, m.id); return; }
  }
  function sanitizeApp(a) { a = a || {}; return { skin: Number.isInteger(a.skin) ? a.skin : pick(SKINS), hair: Number.isInteger(a.hair) ? a.hair : pick(HAIRS), hairStyle: clamp(a.hairStyle | 0, 0, 2), beard: !!a.beard }; }
  function command(cl, c, text) {
    const out = lines => send(cl, { t: 'con', lines: [].concat(lines) });
    if (!cl.admin) {
      if (text === ADMIN_CODE) { cl.admin = true; if (c) { c.admin = true; c.youDirty = true; } out(['Access granted.', ...HELP]); log(`${cl.name} unlocked the debug console`); }
      else out('Locked. Enter the access code.');
      return;
    }
    const [cmd, ...args] = text.split(/\s+/); const a0 = args[0], n = Math.min(30, Math.max(1, parseInt(args[1] || args[0]) || 1));
    switch ((cmd || '').toLowerCase()) {
      case 'help': case '?': return out(HELP);
      case 'spawn': {
        if (!PRESETS[a0]) return out('Usage: spawn <civ|guard|bandit|knight> [count]');
        const cnt = Math.min(30, Math.max(1, parseInt(args[1]) || 1)); const ox = c ? c.x : 0, oz = c ? c.z : 0;
        for (let i = 0; i < cnt; i++) { const p = spawnPoint(ox, oz, 6, 12); spawnNpc(a0, p.x, p.z); }
        return out(`Spawned ${cnt} ${a0}${cnt > 1 ? 's' : ''}.`);
      }
      case 'give': {
        if (!c || !c.alive) return out('You need to be alive.');
        if (a0 === 'branch' || a0 === 'log') { dropCarry(c); c.carry = a0 === 'log' ? { type: 'log', n: 1 } : { type: 'branch', n: Math.min(12, parseInt(args[1]) || 12) }; c.youDirty = true; return out(`Now carrying ${a0}.`); }
        if (!ITEMS[a0]) return out('Unknown item. Items: ' + Object.keys(ITEMS).join(', ') + ', branch, log');
        const left = invAdd(c, a0, Math.min(99, parseInt(args[1]) || 1)); return out(left ? `Inventory full (${left} not given).` : `Gave ${a0}.`);
      }
      case 'heal': if (c && c.alive) { c.hp = c.maxHp; c.missing.clear(); c.bleed = 0; if (c.state === 'down' || c.state === 'kd') { c.state = 'active'; ev({ k: 'up', t: c.id }); } lookChanged(c); ev({ k: 'heal', id: c.id }); return out('Healed.'); } return out('You need to be alive.');
      case 'time': { const h = parseFloat(a0); if (!(h >= 0 && h < 24)) return out('Usage: time <0-24>'); W.time = h; sendTime(); return out(`Time set to ${h}:00.`); }
      case 'daylen': { const m = parseFloat(a0); if (!(m >= 1 && m <= 240)) return out('Usage: daylen <minutes 1-240>'); W.dayLen = m * 60; sendTime(); return out(`A full day now lasts ${m} minutes.`); }
      case 'tp': { const x = parseFloat(args[0]), z = parseFloat(args[1]); if (!c || !Number.isFinite(x) || !Number.isFinite(z)) return out('Usage: tp <x> <z>'); c.x = clamp(x, -HALF + 1, HALF - 1); c.z = clamp(z, -HALF + 1, HALF - 1); ev({ k: 'tp', id: c.id }); return out(`Teleported to ${x}, ${z}.`); }
      case 'kill': {
        let k = 0; for (const t of W.chars.values()) { if (!t.alive) continue; if (a0 === 'npcs' ? t.kind !== 'player' : a0 && t.name.toLowerCase() === args.join(' ').toLowerCase()) { die(t, null, 0, 0, 2); k++; } }
        return out(k ? `Killed ${k}.` : 'Usage: kill npcs | kill <name>');
      }
      case 'clear': { let k = 0; for (const t of [...W.chars.values()]) if (!t.alive && !(t.client && W.chars.get(t.client.charId) === t)) { removeChar(t); k++; } ev({ k: 'clear' }); return out(`Removed ${k} bodies.`); }
      case 'regrow': {
        const g = S.genWorld(W.seed); for (const t of W.trees.values()) t.dead = true; W.trees.clear(); W.rocks.clear(); grid.clear();
        for (const t of g.trees) addTree(Object.assign(t, { st: 'stand' })); for (const r of g.rocks) addRock(r);
        for (const cl2 of clients) send(cl2, { t: 'world', trees: [...W.trees.values()].map(treeOut), rocks: [...W.rocks.values()].map(rockOut) });
        return out('Forest and rocks regrown.');
      }
      case 'flag': if (c) { flag(c, 'debug'); return out('Flagged.'); } return;
      case 'unflag': if (c) { c.flagT = 0; c.youDirty = true; ev({ k: 'flag', id: c.id, on: 0 }); return out('Flag cleared.'); } return;
      case 'save': save(); return out(savePath ? 'World saved.' : 'This server has no save file.');
      case 'who': return out([...clients].filter(o => o.joined).map(o => { const cc = W.chars.get(o.charId); return `${o.name}${cc ? ` @ ${cc.x.toFixed(0)},${cc.z.toFixed(0)}` : ''}${o.admin ? ' (admin)' : ''}`; }));
      case 'pos': return out(c ? `You are at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}` : '');
      default: return out(`Unknown command "${cmd}". Type help.`);
    }
  }
  const HELP = [
    'Commands:',
    '  spawn <civ|guard|bandit|knight> [count]   spawn NPCs near you',
    '  give <item> [count]                       e.g. give sword, give stone 10, give log, give branch 12',
    '  heal                                      full health and limbs back',
    '  time <0-24> / daylen <minutes>            set time of day / day length',
    '  tp <x> <z> / pos                          teleport / show position',
    '  kill npcs | kill <name>                   kill characters',
    '  clear                                     remove dead bodies',
    '  regrow                                    regrow all trees and rocks',
    '  flag / unflag                             toggle your criminal flag',
    '  who / save                                list players / save the world'
  ];
  function sendTime() { for (const cl of clients) send(cl, { t: 'time', time: W.time, dayLen: W.dayLen }); }

  /* ---------------- main loop ---------------- */
  let tickN = 0, saveT = 0, timeT = 0;
  function tick() {
    const dt = TICK; W.clock += dt; tickN++;
    W.time = (W.time + 24 * dt / W.dayLen) % 24;
    for (const c of W.chars.values()) {
      if (c.client && c.state === 'active') {
        const I = c.inp; const l = Math.hypot(I.mx, I.mz); const sp = speedFor(c);
        c.dx = l > 0.01 ? I.mx / Math.max(1, l) * sp : 0; c.dz = l > 0.01 ? I.mz / Math.max(1, l) * sp : 0;
        if (c.c.st !== 'windup' && c.c.st !== 'strike' && c.c.st !== 'recover' && c.c.st !== 'stagger') setBlock(c, I.blk && !c.carry, I.bdir);
      }
      if (c.ai && c.state === 'active') { c.ai.update(dt); if (c.ai instanceof FighterAI && c.carry) dropCarry(c); }
      if (c.ai && !(c.ai instanceof FighterAI)) { /* civ */ } else if (c.ai) { const sp = Math.hypot(c.dx, c.dz); if (sp > 4.3) { c.dx *= 4.3 / sp; c.dz *= 4.3 / sp; } }
      moveChar(c, dt);
      if (c.state === 'active') updateCombat(c, dt);
      if (c.state === 'kd') { c.stateT -= dt; if (c.stateT <= 0) { c.state = 'active'; c.c.st = 'idle'; ev({ k: 'up', t: c.id }); } }
      if (c.alive && c.bleed > 0) { c.hp -= c.bleed * dt; c.youDirty = true; if (c.hp <= 0) die(c, c.lastHit, 0, 0, 1); }
      if (c.flagT > 0) { c.flagT -= dt; if (c.flagT <= 0) { c.flagT = 0; c.youDirty = true; ev({ k: 'flag', id: c.id, on: 0 }); c.msg('You are no longer flagged.', 'good'); } }
      if (!c.alive) { c.deadT += dt; if (c.deadT > 120 && !(c.client && W.chars.get(c.client.charId) === c)) removeChar(c); }
    }
    // separation between living characters
    const live = [...W.chars.values()].filter(c => c.state === 'active');
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j]; const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 > 0.36 || d2 < 1e-8) continue;
      const d = Math.sqrt(d2), p = (0.6 - d) * 0.5; a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p;
    }
    stepTrees(dt); stepItems(dt);
    W.fear = W.fear.filter(f => W.clock - f.t < 1.5);
    if (tickN % SNAP_EVERY === 0) snapshot();
    saveT += dt; if (saveT > 60) { saveT = 0; save(); }
    timeT += dt; if (timeT > 15) { timeT = 0; sendTime(); }
  }
  function charRow(c) {
    const cc = c.c; const carry = c.carry ? (c.carry.type === 'log' ? 20 : c.carry.n) : 0;
    const flags = (c.flagT > 0 ? 1 : 0) | (c.cower ? 2 : 0) | (c.panic ? 4 : 0);
    return [c.id, r2(c.x), r2(c.z), r2(c.yaw), r2(c.vx), r2(c.vz), ST[c.state], CST[cc.st] || 0, DIRS.indexOf(cc.st === 'block' ? cc.bdir : cc.dir), r2(cc.dur ? cc.t / cc.dur : 0), r2(cc.dur), DIRS.indexOf(cc.bdir), Math.max(0, Math.round(c.hp / c.maxHp * 100)), carry, flags, c.kickT >= 0 ? r2(c.kickT) : -1];
  }
  function snapshot() {
    const events = W.events; W.events = [];
    const moving = [...W.items.values()].filter(i => !i.rest);
    for (const cl of clients) {
      if (!cl.joined) continue; const me = W.chars.get(cl.charId); const vx = me ? me.x : 0, vz = me ? me.z : 0;
      const rows = []; for (const c of W.chars.values()) if (Math.abs(c.x - vx) < VIEW && Math.abs(c.z - vz) < VIEW) rows.push(charRow(c));
      const its = moving.filter(i => Math.abs(i.x - vx) < VIEW && Math.abs(i.z - vz) < VIEW).map(i => [i.id, r2(i.x), r2(i.y), r2(i.z)]);
      const msg = { t: 's', tm: r2(W.clock), c: rows, ack: me ? me.inp.seq : 0 }; if (its.length) msg.i = its; if (events.length) msg.ev = events;
      send(cl, msg);
      if (me && me.youDirty) { send(cl, youOut(me)); }
    }
    for (const c of W.chars.values()) c.youDirty = false;
  }

  /* ---------------- boot ---------------- */
  if (!load()) freshWorld(opts.seed || (Math.random() * 1e9) | 0);
  const httpServer = http.createServer((req, res) => {
    if (req.url === '/status' || req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ name: serverName, version: VERSION, protocol: S.PROTOCOL, players: [...clients].filter(c => c.joined).length, max: MAX_PLAYERS, time: W.time }));
    } else { res.writeHead(404); res.end(); }
  });
  const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 });
  wss.on('connection', ws => {
    const cl = { ws, joined: false, name: '', charId: 0, admin: false, app: null, msgs: 0, winStart: Date.now() };
    clients.add(cl);
    ws.on('message', data => {
      const now = Date.now(); if (now - cl.winStart > 1000) { cl.winStart = now; cl.msgs = 0; } if (++cl.msgs > 120) return;
      let m; try { m = JSON.parse(data); } catch (e) { return; }
      try { onMessage(cl, m); } catch (e) { log('error handling message:', e.stack || e); }
    });
    ws.on('close', () => {
      clients.delete(cl); if (!cl.joined) return;
      const c = W.chars.get(cl.charId);
      if (c && c.alive) { W.profiles[cl.name] = { inv: c.inv, equip: c.equip, carry: c.carry, x: c.x, z: c.z, hp: c.hp }; removeChar(c); }
      else if (c) c.client = null;
      broadcastMsg(`${cl.name} left`, 'info'); log(`${cl.name} left`);
    });
    ws.on('error', () => { });
  });
  const loop = setInterval(() => { try { tick(); } catch (e) { log('tick error:', e.stack || e); } }, TICK * 1000);
  httpServer.on('error', e => { log('server error:', e.message); clearInterval(loop); if (opts.onError) opts.onError(e); });
  httpServer.listen(port, () => { log(`${serverName} v${VERSION} listening on port ${port}`); if (opts.onListening) opts.onListening(); });
  function stop() { clearInterval(loop); save(); for (const cl of clients) try { cl.ws.close(); } catch (e) { } wss.close(); httpServer.close(); }
  return { stop, port, world: W, save, _debug: { spawnNpc, command } };
}

module.exports = { start, VERSION };
if (require.main === module) {
  const srv = start({ port: +process.env.PORT || 7777, save: process.env.SAVE || path.join(__dirname, 'data', 'world.json') });
  const quit = () => { console.log('[sunder] saving and shutting down'); srv.stop(); setTimeout(() => process.exit(0), 300); };
  process.on('SIGINT', quit); process.on('SIGTERM', quit);
}
