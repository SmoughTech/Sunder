/* Sunder — shared rules used by both the server (Node) and the game client (browser). */
(function (root) {
  'use strict';
  const PROTOCOL = 3;
  const HALF = 80;            // world is 160 x 160 m
  const SPAWN_R = 12;         // clear area around the origin
  const DIRS = ['left', 'right', 'up', 'down'];
  const MIRROR = { left: 'right', right: 'left', up: 'up', down: 'down' };

  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash2(x, z, s) { let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, z, s) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi; const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* Main-hand weapons/tools: combat stats (server) — visuals live in the client */
  const WEAPONS = {
    fists: { dmg: 7, speed: 1.7, reach: 0.12, kind: 'blunt', dism: 0, knock: 3 },
    stone_axe: { dmg: 16, speed: 1.0, reach: 0.56, kind: 'cut', dism: 0.7, knock: 3, chop: 1 },
    stone_pick: { dmg: 14, speed: 0.9, reach: 0.56, kind: 'pierce', dism: 0.2, knock: 3, mine: 1 },
    stone_knife: { dmg: 11, speed: 1.5, reach: 0.26, kind: 'cut', dism: 0.45, knock: 2 },
    wood_spear: { dmg: 20, speed: 1.0, reach: 1.3, kind: 'pierce', dism: 0.2, knock: 4, twoH: true, spear: true },
    club: { dmg: 16, speed: 1.1, reach: 0.56, kind: 'blunt', dism: 0.04, knock: 6 },
    dagger: { dmg: 15, speed: 1.6, reach: 0.28, kind: 'cut', dism: 0.5, knock: 2 },
    sword: { dmg: 24, speed: 1.15, reach: 0.74, kind: 'cut', dism: 0.75, knock: 3, chop: 0.3 },
    axe: { dmg: 30, speed: 0.95, reach: 0.64, kind: 'cut', dism: 1.3, knock: 4, chop: 1.6 },
    mace: { dmg: 28, speed: 1.0, reach: 0.5, kind: 'blunt', dism: 0.12, knock: 7 },
    greatsword: { dmg: 40, speed: 0.82, reach: 1.12, kind: 'cut', dism: 1.4, knock: 6, twoH: true, chop: 0.5 },
    warhammer: { dmg: 46, speed: 0.7, reach: 0.9, kind: 'blunt', dism: 0.3, knock: 13, twoH: true, mine: 1 },
    execaxe: { dmg: 50, speed: 0.66, reach: 0.95, kind: 'cut', dism: 2.2, knock: 7, twoH: true, chop: 2 },
    spear: { dmg: 30, speed: 1.05, reach: 1.45, kind: 'pierce', dism: 0.2, knock: 4, twoH: true, spear: true }
  };
  /* Everything that can sit in an inventory slot */
  const ITEMS = {
    stone: { name: 'Stone', stack: 20, kind: 'res' },
    stone_axe: { name: 'Stone Axe', slot: 'main', stack: 1, kind: 'tool' },
    stone_pick: { name: 'Stone Pickaxe', slot: 'main', stack: 1, kind: 'tool' },
    stone_knife: { name: 'Stone Knife', slot: 'main', stack: 1, kind: 'tool' },
    wood_spear: { name: 'Wooden Spear', slot: 'main', stack: 1, kind: 'tool' },
    club: { name: 'Wooden Club', slot: 'main', stack: 1, kind: 'tool' },
    dagger: { name: 'Dagger', slot: 'main', stack: 1, kind: 'tool' }, sword: { name: 'Arming Sword', slot: 'main', stack: 1, kind: 'tool' },
    axe: { name: 'Battle Axe', slot: 'main', stack: 1, kind: 'tool' }, mace: { name: 'Flanged Mace', slot: 'main', stack: 1, kind: 'tool' },
    greatsword: { name: 'Greatsword', slot: 'main', stack: 1, kind: 'tool' }, warhammer: { name: 'War Hammer', slot: 'main', stack: 1, kind: 'tool' },
    execaxe: { name: "Executioner's Axe", slot: 'main', stack: 1, kind: 'tool' }, spear: { name: 'Spear', slot: 'main', stack: 1, kind: 'tool' },
    shield_round: { name: 'Round Shield', slot: 'off', stack: 1, kind: 'wear', armor: { arms: 0.05 } },
    shield_kite: { name: 'Kite Shield', slot: 'off', stack: 1, kind: 'wear', armor: { arms: 0.1 } },
    cap_leather: { name: 'Leather Cap', slot: 'head', stack: 1, kind: 'wear', armor: { head: 0.15 } },
    helm_kettle: { name: 'Kettle Hat', slot: 'head', stack: 1, kind: 'wear', armor: { head: 0.42 } },
    helm_iron: { name: 'Great Helm', slot: 'head', stack: 1, kind: 'wear', armor: { head: 0.62 } },
    hood: { name: 'Hood', slot: 'head', stack: 1, kind: 'wear', armor: { head: 0.05 } },
    jerkin: { name: 'Leather Jerkin', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.2, arms: 0.1 } },
    chainmail: { name: 'Chainmail', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.42, arms: 0.3 } },
    plate: { name: 'Plate Cuirass', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.66, arms: 0.38 } },
    trousers: { name: 'Brown Trousers', slot: 'legs', stack: 1, kind: 'wear', armor: {} },
    trousers_dark: { name: 'Dark Trousers', slot: 'legs', stack: 1, kind: 'wear', armor: {} },
    pants_leather: { name: 'Leather Pants', slot: 'legs', stack: 1, kind: 'wear', armor: { legs: 0.15 } },
    greaves: { name: 'Plate Greaves', slot: 'legs', stack: 1, kind: 'wear', armor: { legs: 0.55 } },
    boots: { name: 'Leather Boots', slot: 'feet', stack: 1, kind: 'wear', armor: { legs: 0.05 } },
    sabatons: { name: 'Iron Sabatons', slot: 'feet', stack: 1, kind: 'wear', armor: { legs: 0.12 } },
    gauntlets: { name: 'Gauntlets', slot: 'hands', stack: 1, kind: 'wear', armor: { arms: 0.15 } },
    cape_red: { name: 'Red Cape', slot: 'back', stack: 1, kind: 'wear', armor: {} },
    cape_blue: { name: 'Blue Cape', slot: 'back', stack: 1, kind: 'wear', armor: {} },
    fiber: { name: 'Plant Fiber', stack: 30, kind: 'res' },
    charcoal: { name: 'Charcoal', stack: 20, kind: 'res' },
    berries: { name: 'Berries', stack: 20, kind: 'food', food: 6 },
    mushroom: { name: 'Mushroom', stack: 10, kind: 'food', food: 3, cook: 'mushroom_cooked', cookT: 10 },
    mushroom_cooked: { name: 'Roasted Mushroom', stack: 10, kind: 'food', food: 14 },
    carrot: { name: 'Wild Carrot', stack: 10, kind: 'food', food: 6, cook: 'carrot_cooked', cookT: 14 },
    carrot_cooked: { name: 'Roasted Carrot', stack: 10, kind: 'food', food: 13 },
    onion: { name: 'Wild Onion', stack: 10, kind: 'food', food: 4, cook: 'onion_cooked', cookT: 12 },
    onion_cooked: { name: 'Roasted Onion', stack: 10, kind: 'food', food: 10 },
    torch: { name: 'Torch', slot: 'off', stack: 1, kind: 'wear', armor: {} },
    fiber_shirt: { name: 'Fiber Shirt', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.05 } },
    fiber_pants: { name: 'Fiber Trousers', slot: 'legs', stack: 1, kind: 'wear', armor: { legs: 0.04 } },
    fiber_wraps: { name: 'Foot Wraps', slot: 'feet', stack: 1, kind: 'wear', armor: { legs: 0.02 } },
    straw_hat: { name: 'Straw Hat', slot: 'head', stack: 1, kind: 'wear', armor: { head: 0.02 } }
  };
  const CARRY = { branch: { name: 'Branch', max: 12 }, log: { name: 'Log', max: 1 } };
  const RECIPES = [
    { id: 'stone_axe', name: 'Stone Axe', needs: { branch: 1, stone: 2 }, desc: 'Chops trees, branches and logs.' },
    { id: 'stone_pick', name: 'Stone Pickaxe', needs: { branch: 1, stone: 3 }, desc: 'Breaks boulders into stones.' },
    { id: 'stone_knife', name: 'Stone Knife', needs: { stone: 2 }, desc: 'Fast and short. Skinning comes later.' },
    { id: 'club', name: 'Wooden Club', needs: { branch: 2 }, desc: 'A heavy stick that knocks people down.' },
    { id: 'wood_spear', name: 'Wooden Spear', needs: { branch: 2, stone: 1 }, desc: 'Long reach, two-handed thrusts.' },
    { id: 'fiber_wraps', name: 'Foot Wraps', needs: { fiber: 3 }, desc: 'Better than bare feet.' },
    { id: 'torch', name: 'Torch', needs: { branch: 1, fiber: 2 }, station: 'fire', desc: 'Held in the off hand. Lights up the night.' },
    { id: 'fiber_shirt', name: 'Fiber Shirt', needs: { fiber: 8 }, station: 'table', desc: 'Woven from plant fiber.' },
    { id: 'fiber_pants', name: 'Fiber Trousers', needs: { fiber: 6 }, station: 'table', desc: 'Woven from plant fiber.' },
    { id: 'straw_hat', name: 'Straw Hat', needs: { fiber: 4 }, station: 'table', desc: 'Keeps the sun off.' }
  ];
  const STATIONS = { table: { name: 'Crafting Table', build: 'crafting_table' }, fire: { name: 'lit Campfire', build: 'campfire' } };
  const BUILDS = {
    campfire: { name: 'Campfire', needs: { branch: 6, stone: 4 }, r: 0.6, h: 0.35, desc: 'Burns branches and logs. Cooks food and lights the night.' },
    crafting_table: { name: 'Crafting Table', needs: { log: 2, branch: 4, fiber: 2 }, r: 0.75, h: 0.85, desc: 'Unlocks clothing and other table recipes.' }
  };
  const FUEL = { log: 150, branch: 30 };
  const COOK_SLOTS = 3, BURN_AFTER = 45;
  const PLANTS = {
    berry: { name: 'Berry bush', verb: 'Pick berries', give: 'berries', n: [2, 4], regrow: 240 },
    fiber: { name: 'Fiber grass', verb: 'Gather fiber', give: 'fiber', n: [2, 3], regrow: 180 },
    mushroom: { name: 'Mushroom', verb: 'Pick mushroom', give: 'mushroom', n: [1, 2], regrow: 300 },
    carrot: { name: 'Wild carrot', verb: 'Pull carrot', give: 'carrot', n: [1, 2], regrow: 360 },
    onion: { name: 'Wild onion', verb: 'Pull onion', give: 'onion', n: [1, 2], regrow: 360 }
  };
  const STA = { max: 100, regen: 20, regenBlock: 7, delay: 0.9, sprint: 14, jump: 12, kick: 12, jumpVel: 4.6, grav: 16, attack: w => 5 + w.dmg * 0.22, blocked: dmg => 6 + dmg * 0.35 };
  const SLOTS = ['head', 'chest', 'legs', 'feet', 'hands', 'back', 'main', 'off'];

  /* Trees */
  const TREE_TYPES = {
    pine: { branches: 6, color: 0x2f4f2a }, oak: { branches: 7, color: 0x3d5a2a }, birch: { branches: 5, color: 0x6a8a3a }
  };
  const LOG_LEN = 1.5;
  function treeHp(t) { return Math.round(4 + t.r * 14); }
  function logCount(t) { return Math.max(2, Math.floor((t.h - 1) / LOG_LEN)); }
  function trunkLen(t, logs) { return logs * LOG_LEN; }
  /* world position of branch k of a fallen tree (on the ground), base at (t.x,t.z) */
  function branchPos(t, k, out) {
    const n = TREE_TYPES[t.type].branches; const f = 0.45 + 0.5 * (k / Math.max(1, n - 1));
    const along = 0.4 + f * (t.h - 0.4); const side = (k % 2 ? 1 : -1) * (0.35 + 0.15 * ((k * 7) % 3));
    const dx = Math.sin(t.fallDir), dz = Math.cos(t.fallDir);
    out.x = t.x + dx * along + dz * side; out.z = t.z + dz * along - dx * side; out.y = 0.35; return out;
  }
  /* falling: rigid rod about its base */
  function fallStep(st, dt, h) {
    const acc = 1.5 * 9.8 / Math.max(2, h) * Math.sin(st.ang);
    st.vel += acc * dt; st.ang += st.vel * dt;
    if (st.ang >= Math.PI / 2) { st.ang = Math.PI / 2; st.vel = st.vel > 0.6 ? -st.vel * 0.18 : 0; return st.vel === 0; }
    return false;
  }

  function genWorld(seed) {
    const R = rng(seed); const trees = [], rocks = [], items = [];
    let id = 1;
    for (let gx = -HALF + 2; gx < HALF - 2; gx += 3.4) for (let gz = -HALF + 2; gz < HALF - 2; gz += 3.4) {
      const x = gx + (R() - 0.5) * 2.8, z = gz + (R() - 0.5) * 2.8; const d = Math.hypot(x, z);
      if (d < SPAWN_R) continue;
      const dens = noise(x / 22, z / 22, seed) * 0.8 + noise(x / 7, z / 7, seed + 7) * 0.35;
      if (R() > (dens - 0.35) * 1.25 + (d < SPAWN_R + 10 ? -0.15 : 0)) continue;
      const tn = noise(x / 30, z / 30, seed + 3); const type = tn < 0.38 ? 'birch' : tn < 0.62 ? 'oak' : 'pine';
      const h = type === 'pine' ? 6 + R() * 4 : type === 'oak' ? 5 + R() * 3 : 5 + R() * 3.5;
      const r = (type === 'oak' ? 0.24 : type === 'pine' ? 0.2 : 0.15) + R() * 0.1;
      trees.push({ id: id++, x: +x.toFixed(2), z: +z.toFixed(2), type, h: +h.toFixed(2), r: +r.toFixed(3) });
    }
    for (let i = 0; i < 170; i++) {
      const a = R() * Math.PI * 2, d = 8 + Math.sqrt(R()) * (HALF - 10); const x = Math.cos(a) * d, z = Math.sin(a) * d;
      rocks.push({ id: id++, x: +x.toFixed(2), z: +z.toFixed(2), s: +(0.55 + R() * 1.0).toFixed(2), rot: +(R() * 6.28).toFixed(2) });
    }
    for (let i = 0; i < 260; i++) {
      const a = R() * Math.PI * 2, d = 3 + Math.pow(R(), 1.6) * (HALF - 6);
      items.push({ type: i % 2 ? 'branch' : 'stone', x: +(Math.cos(a) * d).toFixed(2), z: +(Math.sin(a) * d).toFixed(2) });
    }
    const plants = [];
    const tooClose = (x, z, r) => { for (const t of trees) if (Math.abs(t.x - x) < r && Math.abs(t.z - z) < r && Math.hypot(t.x - x, t.z - z) < r) return true; for (const k of rocks) if (Math.abs(k.x - x) < k.s + r && Math.hypot(k.x - x, k.z - z) < k.s + r) return true; return false; };
    const place = (type, count, accept) => {
      let made = 0;
      for (let tries = 0; tries < count * 30 && made < count; tries++) {
        const a = R() * Math.PI * 2, d = 4 + Math.sqrt(R()) * (HALF - 6); const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
        const dens = noise(cx / 22, cz / 22, seed) * 0.8 + noise(cx / 7, cz / 7, seed + 7) * 0.35;
        if (!accept(dens, d)) continue;
        const cluster = type === 'fiber' ? 3 + Math.floor(R() * 4) : type === 'berry' ? 1 + Math.floor(R() * 2) : 1 + Math.floor(R() * 3);
        for (let k = 0; k < cluster && made < count; k++) {
          const x = cx + (R() - 0.5) * 3, z = cz + (R() - 0.5) * 3;
          if (Math.hypot(x, z) < 3 || tooClose(x, z, type === 'berry' ? 0.9 : 0.5)) continue;
          plants.push({ id: id++, type, x: +x.toFixed(2), z: +z.toFixed(2) }); made++;
        }
      }
    };
    place('fiber', 300, dn => dn < 0.6);
    place('berry', 110, dn => dn > 0.35 && dn < 0.75);
    place('mushroom', 120, dn => dn > 0.6);
    place('carrot', 60, dn => dn < 0.5);
    place('onion', 60, dn => dn < 0.5);
    return { trees, rocks, items, plants, nextId: id };
  }

  const SHARED = { PROTOCOL, HALF, SPAWN_R, DIRS, MIRROR, WEAPONS, ITEMS, CARRY, RECIPES, SLOTS, STATIONS, BUILDS, FUEL, COOK_SLOTS, BURN_AFTER, PLANTS, STA, TREE_TYPES, LOG_LEN, treeHp, logCount, trunkLen, branchPos, fallStep, genWorld, rng, noise };
  root.SHARED = SHARED;
  if (typeof module !== 'undefined' && module.exports) module.exports = SHARED;
})(typeof self !== 'undefined' ? self : globalThis);
