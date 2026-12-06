/* Sunder — shared rules used by both the server (Node) and the game client (browser). */
(function (root) {
  'use strict';
  const PROTOCOL = 6;
  const INV_SIZE = 24;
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
    spear: { dmg: 30, speed: 1.05, reach: 1.45, kind: 'pierce', dism: 0.2, knock: 4, twoH: true, spear: true },
    shortbow: { ranged: 'bow', dmg: 30, draw: 0.55, vel: 34, twoH: true, speed: 1, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    longbow: { ranged: 'bow', dmg: 50, draw: 1.0, vel: 46, twoH: true, speed: 1, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    crossbow: { ranged: 'xbow', dmg: 58, reload: 1.2, vel: 52, twoH: true, speed: 1, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    arbalest: { ranged: 'xbow', dmg: 90, reload: 2.3, vel: 64, twoH: true, speed: 1, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    wand_heal: { ranged: 'wand', spell: 'heal', cd: 1.3, mana: 28, speed: 1, dmg: 6, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    wand_fire: { ranged: 'wand', spell: 'fire', cd: 1.0, mana: 18, speed: 1, dmg: 6, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    wand_frost: { ranged: 'wand', spell: 'frost', cd: 0.45, mana: 9, speed: 1, dmg: 6, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    wand_storm: { ranged: 'wand', spell: 'storm', cd: 0.9, mana: 22, speed: 1, dmg: 6, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 },
    wand_force: { ranged: 'wand', spell: 'force', cd: 1.1, mana: 15, speed: 1, dmg: 6, reach: 0.12, kind: 'blunt', dism: 0, knock: 2 }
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
    plank: { name: 'Plank', stack: 20, kind: 'res' },
    carcass_rabbit: { name: 'Rabbit Carcass', stack: 5, kind: 'res' }, carcass_chicken: { name: 'Chicken Carcass', stack: 5, kind: 'res' },
    carcass_deer: { name: 'Deer Carcass', stack: 1, kind: 'res', heavy: true }, carcass_lion: { name: 'Mountain Lion Carcass', stack: 1, kind: 'res', heavy: true }, carcass_horse: { name: 'Horse Carcass', stack: 1, kind: 'res', heavy: true },
    skinned_rabbit: { name: 'Skinned Rabbit', stack: 5, kind: 'food', food: 5, cook: 'cooked_rabbit', cookT: 20 }, cooked_rabbit: { name: 'Roast Rabbit', stack: 5, kind: 'food', food: 30 },
    plucked_chicken: { name: 'Plucked Chicken', stack: 5, kind: 'food', food: 5, cook: 'roast_chicken', cookT: 22 }, roast_chicken: { name: 'Roast Chicken', stack: 5, kind: 'food', food: 35 },
    venison: { name: 'Raw Venison', stack: 10, kind: 'food', food: 5, cook: 'venison_steak', cookT: 18 }, venison_steak: { name: 'Venison Steak', stack: 10, kind: 'food', food: 25 },
    lion_meat: { name: 'Raw Lion Meat', stack: 10, kind: 'food', food: 4, cook: 'lion_steak', cookT: 18 }, lion_steak: { name: 'Lion Steak', stack: 10, kind: 'food', food: 22 },
    horse_meat: { name: 'Raw Horse Meat', stack: 10, kind: 'food', food: 4, cook: 'horse_steak', cookT: 18 }, horse_steak: { name: 'Horse Steak', stack: 10, kind: 'food', food: 22 },
    rabbit_pelt: { name: 'Rabbit Pelt', stack: 10, kind: 'res' }, feather: { name: 'Feather', stack: 30, kind: 'res' }, deer_hide: { name: 'Deer Hide', stack: 10, kind: 'res' },
    lion_pelt: { name: 'Lion Pelt', stack: 5, kind: 'res' }, horse_hide: { name: 'Horse Hide', stack: 10, kind: 'res' },
    cape_lion: { name: 'Lion Pelt Cape', slot: 'back', stack: 1, kind: 'wear', armor: { torso: 0.04 } },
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
    straw_hat: { name: 'Straw Hat', slot: 'head', stack: 1, kind: 'wear', armor: { head: 0.02 } },
    shortbow: { name: 'Short Bow', slot: 'main', stack: 1, kind: 'tool' }, longbow: { name: 'Longbow', slot: 'main', stack: 1, kind: 'tool' },
    crossbow: { name: 'Crossbow', slot: 'main', stack: 1, kind: 'tool' }, arbalest: { name: 'Arbalest', slot: 'main', stack: 1, kind: 'tool' },
    wand_fire: { name: 'Wand of Fire', slot: 'main', stack: 1, kind: 'tool' }, wand_frost: { name: 'Frost Wand', slot: 'main', stack: 1, kind: 'tool' },
    wand_heal: { name: 'Healing Wand', slot: 'main', stack: 1, kind: 'tool' }, bandage: { name: 'Bandage', stack: 10, kind: 'med', heal: 40 },
    wand_storm: { name: 'Storm Wand', slot: 'main', stack: 1, kind: 'tool' }, wand_force: { name: 'Wand of Force', slot: 'main', stack: 1, kind: 'tool' },
    hat_wizard: { name: 'Wizard Hat', slot: 'head', stack: 1, kind: 'wear', armor: {} }, crown: { name: 'Crown', slot: 'head', stack: 1, kind: 'wear', armor: {} },
    robe: { name: 'Wizard Robe', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.05 } }, doublet: { name: 'Noble Doublet', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.06 } },
    kilt: { name: 'Kilt', slot: 'legs', stack: 1, kind: 'wear', armor: {} }, sandals: { name: 'Sandals', slot: 'feet', stack: 1, kind: 'wear', armor: {} },
    gloves: { name: 'Leather Gloves', slot: 'hands', stack: 1, kind: 'wear', armor: { arms: 0.05 } },
    cloak_dark: { name: 'Traveler Cloak', slot: 'back', stack: 1, kind: 'wear', armor: { torso: 0.03 } }, cape_royal: { name: 'Royal Cape', slot: 'back', stack: 1, kind: 'wear', armor: {} },
    quiver: { name: 'Quiver', slot: 'back', stack: 1, kind: 'wear', armor: {} },
    tunic_red: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x8a3b2b },
    tunic_blue: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x3b5d8f },
    tunic_green: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x4f7a3a },
    tunic_brown: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x7a6a3a },
    tunic_yellow: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0xb08a3a },
    tunic_purple: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x5a3a6a },
    tunic_teal: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x2f5f6f },
    tunic_grey: { name: 'Tunic', slot: 'chest', stack: 1, kind: 'wear', armor: { torso: 0.02 }, color: 0x666a72 }
  };
  const KITS = {
    weapons: ['sword', 'dagger', 'axe', 'mace', 'club', 'greatsword', 'warhammer', 'execaxe', 'spear', 'shortbow', 'longbow', 'crossbow', 'arbalest', 'wand_fire', 'wand_frost', 'wand_storm', 'wand_force', 'wand_heal', 'shield_round', 'shield_kite'],
    supplies: [['bandage', 10], ['berries', 10], ['carrot_cooked', 5]],
    armor: ['cap_leather', 'helm_iron', 'helm_kettle', 'hat_wizard', 'hood', 'crown', 'jerkin', 'chainmail', 'plate', 'robe', 'doublet', 'pants_leather', 'greaves', 'kilt', 'boots', 'sabatons', 'sandals', 'gloves', 'gauntlets', 'cape_red', 'cloak_dark', 'cape_royal', 'quiver']
  };
  const CARRY = { branch: { name: 'Branch', max: 12 }, log: { name: 'Log', max: 1 } };
  const RECIPES = [
    { id: 'stone_axe', name: 'Stone Axe', needs: { branch: 1, stone: 2 }, desc: 'Chops trees, branches and logs.' },
    { id: 'stone_pick', name: 'Stone Pickaxe', needs: { branch: 1, stone: 3 }, desc: 'Breaks boulders into stones.' },
    { id: 'stone_knife', name: 'Stone Knife', needs: { stone: 2 }, desc: 'Fast and short. Skinning comes later.' },
    { id: 'club', name: 'Wooden Club', needs: { branch: 2 }, desc: 'A heavy stick that knocks people down.' },
    { id: 'bandage', name: 'Bandage', needs: { fiber: 3 }, desc: 'Takes a few seconds to apply. Stops bleeding and heals 40.' },
    { id: 'wood_spear', name: 'Wooden Spear', needs: { branch: 2, stone: 1 }, desc: 'Long reach, two-handed thrusts.' },
    { id: 'fiber_wraps', name: 'Foot Wraps', needs: { fiber: 3 }, desc: 'Better than bare feet.' },
    { id: 'torch', name: 'Torch', needs: { branch: 1, fiber: 2 }, station: 'fire', desc: 'Held in the off hand. Lights up the night.' },
    { id: 'fiber_shirt', name: 'Fiber Shirt', needs: { fiber: 8 }, station: 'table', desc: 'Woven from plant fiber.' },
    { id: 'fiber_pants', name: 'Fiber Trousers', needs: { fiber: 6 }, station: 'table', desc: 'Woven from plant fiber.' },
    { id: 'straw_hat', name: 'Straw Hat', needs: { fiber: 4 }, station: 'table', desc: 'Keeps the sun off.' },
    { id: 'plank', name: 'Planks ×4', needs: { log: 1 }, out: 4, station: 'table', desc: 'Saw a carried log into four planks.' },
    { id: 'skin_rabbit', name: 'Skin a Rabbit', icon: 'skinned_rabbit', needs: { carcass_rabbit: 1 }, outs: [['skinned_rabbit', 1], ['rabbit_pelt', 1]], tool: 'knife', desc: 'Needs a knife. Gives meat and a pelt.' },
    { id: 'pluck_chicken', name: 'Pluck a Chicken', icon: 'plucked_chicken', needs: { carcass_chicken: 1 }, outs: [['plucked_chicken', 1], ['feather', 4]], tool: 'knife', desc: 'Needs a knife. Gives meat and feathers.' },
    { id: 'cap_leather', name: 'Leather Cap', needs: { deer_hide: 1, fiber: 2 }, station: 'table', desc: 'Stitched from deer hide.' },
    { id: 'boots', name: 'Leather Boots', needs: { deer_hide: 1, fiber: 2 }, station: 'table', desc: 'Stitched from deer hide.' },
    { id: 'pants_leather', name: 'Leather Pants', needs: { deer_hide: 2, fiber: 3 }, station: 'table', desc: 'Stitched from deer hide.' },
    { id: 'jerkin', name: 'Leather Jerkin', needs: { deer_hide: 3, fiber: 4 }, station: 'table', desc: 'Stitched from deer hide.' },
    { id: 'hood', name: 'Fur Hood', needs: { rabbit_pelt: 3 }, station: 'table', desc: 'Sewn from rabbit pelts.' },
    { id: 'cape_lion', name: 'Lion Pelt Cape', needs: { lion_pelt: 1, fiber: 2 }, station: 'table', desc: 'Proof you won.' }
  ];
  const STATIONS = { table: { name: 'Crafting Table', build: 'crafting_table' }, fire: { name: 'lit Campfire', build: 'campfire' } };
  const BUILDS = {
    campfire: { name: 'Campfire', needs: { branch: 6, stone: 4 }, r: 0.6, h: 0.35, desc: 'Burns branches and logs. Cooks food and lights the night.' },
    crafting_table: { name: 'Crafting Table', needs: { log: 2, branch: 4, fiber: 2 }, r: 0.75, h: 0.85, desc: 'Unlocks clothing and other table recipes.' },
    bed: { name: 'Bed', needs: { plank: 4, fiber: 8, log: 1 }, r: 0.7, h: 0.5, desc: 'E to sleep: heals you and sets where you wake up after dying.' },
    log_floor: { name: 'Log Floor', needs: { plank: 6 }, r: 1.2, h: 0.22, piece: 'cell', desc: 'Plank floor on log joists. 2.4 m square, snaps to the grid.' },
    log_wall: { name: 'Log Wall', needs: { log: 3 }, r: 1.2, h: 2.6, piece: 'edge', desc: 'Stacked logs, one carried log at a time.' },
    log_window: { name: 'Log Wall, Window', needs: { log: 2, plank: 2 }, r: 1.2, h: 2.6, piece: 'edge', desc: 'A log wall with a shuttered window.' },
    log_doorway: { name: 'Log Wall, Door', needs: { log: 2, plank: 4 }, r: 1.2, h: 2.6, piece: 'edge', desc: 'A log wall with a plank door. E opens and closes it.' },
    log_roof: { name: 'Thatch Roof', needs: { plank: 4, fiber: 6 }, r: 1.2, h: 0.3, piece: 'roof', desc: 'Sits on top of walls. Needs at least two walls around its square.' },
    log_fence: { name: 'Fence', needs: { branch: 4, log: 1 }, r: 1.2, h: 1.05, piece: 'edge', desc: 'Keeps animals in. People can climb over.' },
    log_gate: { name: 'Fence Gate', needs: { plank: 3, branch: 3 }, r: 1.2, h: 1.05, piece: 'edge', desc: 'A gate for your fence. E opens and closes it.' }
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
  const STA = { max: 100, regen: 20, regenBlock: 7, delay: 0.9, sprint: 14, jump: 12, kick: 12, roll: 16, jumpVel: 5.7, grav: 16, attack: w => 5 + w.dmg * 0.22, blocked: dmg => 6 + dmg * 0.35 };
  const MANA = { max: 100, regen: 6, delay: 1.2 };
  const ROLL = { dur: 0.55, dist: 3.4, i0: 0.04, i1: 0.38 };
  const BANDAGE = { dur: 3.0, heal: 40 };
  const BAG_LIFE = 300;
  /* climbing and standing on things. Boxes: {x0,z0,x1,z1,h,kind}; circles: {x,z,r,top,standR} */
  const CLIMB = { minH: 0.45, maxH: 2.7, reach: 0.62, step: 0.32 };
  const cl01 = (v, a, b) => v < a ? a : v > b ? b : v;
  function climbMode(b) { return (b.kind === 'palisade' || b.kind === 'fence') ? 'over' : (b.kind === 'prop' || b.kind === 'stall' || b.kind === 'well' || b.kind === 'floor' || b.kind === 'bed') ? 'top' : null; }
  /* building pieces on a 2.4 m grid */
  const GRID = 2.4, WALL_H = 2.6, WALL_T = 0.3;
  function snapPiece(type, px, pz) {
    const k = BUILDS[type] && BUILDS[type].piece; if (!k) return null;
    if (k === 'cell' || k === 'roof') { const i = Math.floor(px / GRID), j = Math.floor(pz / GRID); return { x: (i + 0.5) * GRID, z: (j + 0.5) * GRID, rot: 0, slot: (k === 'cell' ? 'f:' : 'r:') + i + ':' + j, i, j }; }
    const i = Math.round(px / GRID), j = Math.round(pz / GRID), ci = Math.floor(px / GRID), cj = Math.floor(pz / GRID);
    if (Math.abs(pz - j * GRID) <= Math.abs(px - i * GRID)) return { x: (ci + 0.5) * GRID, z: j * GRID, rot: 0, slot: 'e:' + ci + ':' + j + ':h' };
    return { x: i * GRID, z: (cj + 0.5) * GRID, rot: Math.PI / 2, slot: 'e:' + i + ':' + cj + ':v' };
  }
  /* edges around grid cell i,j */
  const cellEdges = (i, j) => ['e:' + i + ':' + j + ':h', 'e:' + i + ':' + (j + 1) + ':h', 'e:' + i + ':' + j + ':v', 'e:' + (i + 1) + ':' + j + ':v'];
  function pieceBoxes(type, x, z, rot) {
    const al = Math.abs(Math.sin(rot || 0)) < 0.5, H = GRID / 2;
    const seg = (a0, a1, t, h, kind, door) => { const o = al ? { x0: x + a0, x1: x + a1, z0: z - t, z1: z + t } : { x0: x - t, x1: x + t, z0: z + a0, z1: z + a1 }; o.h = h; o.kind = kind; if (door) o.door = true; return o; };
    switch (type) {
      case 'log_wall': case 'log_window': return [seg(-H, H, WALL_T / 2, WALL_H, 'logwall')];
      case 'log_doorway': return [seg(-H, -0.55, WALL_T / 2, WALL_H, 'logwall'), seg(0.55, H, WALL_T / 2, WALL_H, 'logwall'), seg(-0.55, 0.55, 0.08, 2.1, 'logwall', true)];
      case 'log_fence': return [seg(-H, H, 0.1, 1.05, 'fence')];
      case 'log_gate': return [seg(-H, -0.7, 0.1, 1.05, 'fence'), seg(0.7, H, 0.1, 1.05, 'fence'), seg(-0.7, 0.7, 0.08, 1.05, 'fence', true)];
      case 'log_floor': return [{ x0: x - H, x1: x + H, z0: z - H, z1: z + H, h: 0.22, kind: 'floor' }];
      case 'bed': return [al ? { x0: x - 0.5, x1: x + 0.5, z0: z - 1.05, z1: z + 1.05, h: 0.5, kind: 'bed' } : { x0: x - 1.05, x1: x + 1.05, z0: z - 0.5, z1: z + 0.5, h: 0.5, kind: 'bed' }];
    }
    return [];
  }
  /* wildlife */
  const SPECIES = {
    chicken: { name: 'Chicken', hp: 12, r: 0.2, h: 0.5, walk: 0.9, run: 4.2, flee: 6, tame: { food: ['berries'], n: 2 }, carcass: 'carcass_chicken', butcher: [['plucked_chicken', 1], ['feather', 4]], wild: 8, herd: 3 },
    rabbit: { name: 'Rabbit', hp: 8, r: 0.18, h: 0.35, walk: 1.1, run: 6.5, flee: 9, tame: { food: ['carrot'], n: 2 }, carcass: 'carcass_rabbit', butcher: [['skinned_rabbit', 1], ['rabbit_pelt', 1]], wild: 14, herd: 1 },
    deer: { name: 'Deer', hp: 55, r: 0.42, h: 1.45, walk: 1.4, run: 7.8, flee: 14, tame: { food: ['berries', 'carrot'], n: 4 }, carcass: 'carcass_deer', butcher: [['venison', 4], ['deer_hide', 2]], wild: 10, herd: 3 },
    lion: { name: 'Mountain Lion', hp: 90, r: 0.42, h: 1.0, walk: 1.6, run: 7.2, flee: 0, predator: true, dmg: [7, 12], tame: { food: ['venison', 'skinned_rabbit', 'plucked_chicken', 'horse_meat', 'lion_meat'], n: 2 }, carcass: 'carcass_lion', butcher: [['lion_meat', 2], ['lion_pelt', 1]], wild: 3, herd: 1 },
    horse: { name: 'Horse', hp: 140, r: 0.5, h: 1.75, walk: 1.5, run: 7.5, flee: 10, ride: true, tame: { food: ['carrot', 'onion'], n: 3 }, carcass: 'carcass_horse', butcher: [['horse_meat', 5], ['horse_hide', 2]], wild: 6, herd: 3 }
  };
  const HORSE = { walk: 3.3, gallop: 8.6, back: -1.2, turn: 2.9, acc: 5, dec: 7, saddle: 1.12 };
  const angW = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  /* one riding step: state {yaw, spd}; mx,mz world-space input; returns velocity */
  function rideStep(s, mx, mz, run, dt) {
    const il = Math.hypot(mx, mz); let target = 0;
    if (il > 0.1) {
      const da = angW(Math.atan2(mx, mz) - s.yaw);
      if (Math.abs(da) > 2.5) target = HORSE.back;
      else { const tr = HORSE.turn * (1 - 0.45 * Math.max(0, s.spd) / HORSE.gallop) * dt; s.yaw = angW(s.yaw + Math.max(-tr, Math.min(tr, da))); target = (run ? HORSE.gallop : HORSE.walk) * Math.max(0.3, Math.cos(Math.min(Math.abs(da), 1.25))); }
    }
    const a = (Math.abs(target) > Math.abs(s.spd) ? HORSE.acc : HORSE.dec) * dt; s.spd += Math.max(-a, Math.min(a, target - s.spd));
    return [Math.sin(s.yaw) * s.spd, Math.cos(s.yaw) * s.spd];
  }
  function blocksAt(o, y) { if (o.x0 !== undefined) return o.h > y + CLIMB.step; return o.top === undefined || o.top > y + CLIMB.step; }
  function supportAt(x, z, y, cands) {
    let g = 0;
    for (const o of cands) {
      if (o.x0 !== undefined) { if (climbMode(o) !== 'top' || o.h > y + CLIMB.step || o.h <= g) continue; if (x >= o.x0 - 0.05 && x <= o.x1 + 0.05 && z >= o.z0 - 0.05 && z <= o.z1 + 0.05) g = o.h; }
      else if (o.standR && o.top <= y + CLIMB.step && o.top > g && Math.hypot(x - o.x, z - o.z) <= o.standR) g = o.top;
    }
    return g;
  }
  function findLedge(x, z, y, fx, fz, cands, freeAt) {
    let best = null, bd = 1e9;
    for (const o of cands) {
      let top, ex, ez, dx, dz, d, mode, depth, latC = null;
      if (o.x0 !== undefined) {
        mode = climbMode(o); if (!mode) continue; top = o.h;
        const inX = x >= o.x0 && x <= o.x1, inZ = z >= o.z0 && z <= o.z1;
        ex = cl01(x, o.x0, o.x1); ez = cl01(z, o.z0, o.z1); d = Math.hypot(ex - x, ez - z); if (d > CLIMB.reach) continue;
        let xf = !inX && (inZ || Math.abs(ex - x) >= Math.abs(ez - z));
        if (xf) { dx = x < o.x0 ? 1 : -1; dz = 0; depth = o.x1 - o.x0; latC = [o.z0, o.z1]; } else { dx = 0; dz = z < o.z0 ? 1 : -1; depth = o.z1 - o.z0; latC = [o.x0, o.x1]; }
      } else {
        if (!o.standR) continue; mode = 'top'; top = o.top; const cx = o.x - x, cz = o.z - z, cd = Math.hypot(cx, cz) || 1e-4;
        d = cd - o.r; if (d > CLIMB.reach) continue; dx = cx / cd; dz = cz / cd; ex = o.x - dx * o.r; ez = o.z - dz * o.r; depth = o.r * 2;
      }
      const dh = top - y; if (dh < CLIMB.minH || dh > CLIMB.maxH) continue;
      if (dx * fx + dz * fz < 0.5) continue;
      let x1, z1, y1;
      if (mode === 'over') { x1 = ex + dx * (depth + 0.5); z1 = ez + dz * (depth + 0.5); y1 = freeAt ? freeAt(x1, z1) : 0; if (y1 === null) continue; }
      else if (o.x0 !== undefined) {
        const inset = Math.min(0.45, depth / 2); x1 = ex + dx * inset; z1 = ez + dz * inset;
        if (dx) { z1 = latC[1] - latC[0] < 0.4 ? (latC[0] + latC[1]) / 2 : cl01(z1, latC[0] + 0.2, latC[1] - 0.2); } else { x1 = latC[1] - latC[0] < 0.4 ? (latC[0] + latC[1]) / 2 : cl01(x1, latC[0] + 0.2, latC[1] - 0.2); }
        y1 = top;
      } else { x1 = o.x - dx * Math.min(o.standR * 0.5, 0.3); z1 = o.z - dz * Math.min(o.standR * 0.5, 0.3); y1 = top; }
      if (d < bd) { bd = d; best = { mode, ex: +ex.toFixed(2), ez: +ez.toFixed(2), dx, dz, top: +top.toFixed(2), x0: +x.toFixed(2), z0: +z.toFixed(2), y0: +y.toFixed(2), x1: +x1.toFixed(2), z1: +z1.toFixed(2), y1: +y1.toFixed(2), dur: +(0.6 + 0.22 * dh + (mode === 'over' ? 0.25 : 0)).toFixed(2) }; }
    }
    return best;
  }
  const easeIO = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  /* feet position along a climb, u in 0..1 */
  function climbPath(cl, u) {
    const hx = cl.ex - cl.dx * 0.32, hz = cl.ez - cl.dz * 0.32, hy = Math.max(cl.y0, cl.top - 0.8);
    if (u < 0.5) { const k = easeIO(u / 0.5), kk = Math.min(1, u / 0.18); return { x: cl.x0 + (hx - cl.x0) * kk, z: cl.z0 + (hz - cl.z0) * kk, y: cl.y0 + (hy - cl.y0) * k }; }
    const mx = cl.ex + cl.dx * 0.15, mz = cl.ez + cl.dz * 0.15;
    if (u < 0.8) { const k = easeIO((u - 0.5) / 0.3); return { x: hx + (mx - hx) * k, z: hz + (mz - hz) * k, y: hy + (cl.top - hy) * k }; }
    const k = easeIO((u - 0.8) / 0.2); const hop = cl.mode === 'over' ? Math.sin(Math.PI * k) * 0.15 : 0;
    return { x: mx + (cl.x1 - mx) * k, z: mz + (cl.z1 - mz) * k, y: cl.top + (cl.y1 - cl.top) * k * k + hop };
  }
  /* roll distance travelled at progress u (ease-out) */
  const rollSpeed = u => ROLL.dist * 2 * (1 - u) / ROLL.dur;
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

  /* ---------- the starter town (fixed layout, shared by server and client) ---------- */
  const TOWN_HALF = 24;
  function inTown(x, z, pad) { const h = TOWN_HALF + (pad || 0); return Math.abs(x) < h && Math.abs(z) < h; }
  function genTown() {
    const T = TOWN_HALF, gate = 2.2, boxes = [], houses = [], props = [];
    const B = (x0, z0, x1, z1, h, kind) => { const b = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h, kind }; boxes.push(b); return b; };
    for (const s of [-1, 1]) {
      B(-T, s * T - 0.35, -gate, s * T + 0.35, 2.6, 'palisade'); B(gate, s * T - 0.35, T, s * T + 0.35, 2.6, 'palisade');
      B(s * T - 0.35, -T, s * T + 0.35, -gate, 2.6, 'palisade'); B(s * T - 0.35, gate, s * T + 0.35, T, 2.6, 'palisade');
    }
    for (const [x, z] of [[-gate - 0.7, -T], [gate + 0.7, -T], [-gate - 0.7, T], [gate + 0.7, T], [-T, -gate - 0.7], [-T, gate + 0.7], [T, -gate - 0.7], [T, gate + 0.7]]) B(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 4.2, 'tower');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx * T - 1, sz * T - 1, sx * T + 1, sz * T + 1, 4.6, 'tower');
    const house = (name, cx, cz, w, d, door, kind) => {
      const t = 0.22, hw = w / 2, hd = d / 2, g = 0.68, H = 2.5; const h = { name, cx, cz, w, d, door, kind, walls: [] };
      const wall = (x0, z0, x1, z1) => h.walls.push(B(x0, z0, x1, z1, H, 'wall'));
      const side = (nm, x0, z0, x1, z1, horiz) => {
        if (door === nm.toUpperCase()) return; // fully open side
        if (door === nm) { if (horiz) { const m = (x0 + x1) / 2; wall(x0, z0, m - g, z1); wall(m + g, z0, x1, z1); } else { const m = (z0 + z1) / 2; wall(x0, z0, x1, m - g); wall(x0, m + g, x1, z1); } }
        else wall(x0, z0, x1, z1);
      };
      side('n', cx - hw - t, cz - hd - t, cx + hw + t, cz - hd + t, true); side('s', cx - hw - t, cz + hd - t, cx + hw + t, cz + hd + t, true);
      side('w', cx - hw - t, cz - hd, cx - hw + t, cz + hd, false); side('e', cx + hw - t, cz - hd, cx + hw + t, cz + hd, false);
      const dd = door.toLowerCase(); h.doorPt = { n: [cx, cz - hd - 1.3], s: [cx, cz + hd + 1.3], w: [cx - hw - 1.3, cz], e: [cx + hw + 1.3, cz] }[dd];
      h.inPt = { n: [cx, cz - hd + 0.9], s: [cx, cz + hd - 0.9], w: [cx - hw + 0.9, cz], e: [cx + hw - 0.9, cz] }[dd];
      houses.push(h); return h;
    };
    let hn = 1;
    for (const x of [-15, -7.5, 7.5, 15]) { house('House ' + hn++, x, -13, 5.5, 4.5, 's', 'house'); house('House ' + hn++, x, 13, 5.5, 4.5, 'n', 'house'); }
    house('The Split Log Tavern', 14.5, 0, 7, 6, 'w', 'tavern');
    house('Smithy', -14.5, 0, 6, 5, 'E', 'smithy');
    B(-0.85, -0.85, 0.85, 0.85, 0.95, 'well');
    const stalls = [[-6.5, -6.5, 0], [6.5, -6.5, 0], [-6.5, 6.5, Math.PI], [6.5, 6.5, Math.PI]];
    for (const [x, z, r] of stalls) { B(x - 1.1, z - 0.4, x + 1.1, z + 0.4, 1.0, 'stall'); props.push({ kind: 'stall', x, z, rot: r }); }
    props.push({ kind: 'anvil', x: -14.2, z: 0.8 }); B(-14.5, 0.55, -13.9, 1.05, 0.7, 'prop');
    props.push({ kind: 'forge', x: -16.2, z: -1.2 }); B(-17, -2, -15.4, -0.4, 1.1, 'prop');
    for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6], [-2.9, -21.8], [2.9, -21.8], [-2.9, 21.8], [2.9, 21.8], [-21.8, -2.9], [-21.8, 2.9], [21.8, -2.9], [21.8, 2.9]]) { props.push({ kind: 'brazier', x, z }); B(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.2, 'prop'); }
    for (const [x, z, k] of [[-18, -18, 'barrels'], [18, -19, 'crates'], [-19, 18, 'hay'], [19, 19, 'barrels'], [10.2, -3.6, 'barrels'], [-11, 4.2, 'crates'], [-8.6, -6.2, 'crates'], [8.6, 6.2, 'barrels']]) { props.push({ kind: k, x, z }); B(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 1.0, 'prop'); }
    for (const [x, z, r] of [[-4.5, 0, Math.PI / 2], [4.5, 0, Math.PI / 2], [0, -4.5, 0], [0, 4.5, 0]]) props.push({ kind: 'bench', x, z, rot: r });
    const pois = [[0, -2.6], [2.6, 0], [0, 2.6], [-2.6, 0], [-2, -2.2], [2.2, 2], [-6.5, -5.4], [6.5, -5.4], [-6.5, 5.4], [6.5, 5.4], [9.6, 0.8], [9.6, -0.8], [-11.5, 1], [0, -9], [0, 9], [-9, 0]];
    const posts = [[-1.9, -21.7, Math.PI], [1.9, -21.7, Math.PI], [-1.9, 21.7, 0], [1.9, 21.7, 0], [-21.7, -1.9, -Math.PI / 2], [-21.7, 1.9, -Math.PI / 2], [21.7, -1.9, Math.PI / 2], [21.7, 1.9, Math.PI / 2]];
    const patrols = [[[-10, -8.5], [10, -8.5], [10, 8.5], [-10, 8.5]], [[-20.5, -20.5], [20.5, -20.5], [20.5, 20.5], [-20.5, 20.5]]];
    const publicStructs = [{ type: 'campfire', x: 3.2, z: -8.6, eternal: true }, { type: 'crafting_table', x: -3.4, z: -8.6 }];
    return { half: T, gate, boxes, houses, props, pois, posts, patrols, publicStructs };
  }

  function genWorld(seed) {
    const R = rng(seed); const trees = [], rocks = [], items = [];
    let id = 1;
    for (let gx = -HALF + 2; gx < HALF - 2; gx += 3.4) for (let gz = -HALF + 2; gz < HALF - 2; gz += 3.4) {
      const x = gx + (R() - 0.5) * 2.8, z = gz + (R() - 0.5) * 2.8; const d = Math.hypot(x, z);
      if (d < SPAWN_R || inTown(x, z, 5)) continue;
      const dens = noise(x / 22, z / 22, seed) * 0.8 + noise(x / 7, z / 7, seed + 7) * 0.35;
      if (R() > (dens - 0.35) * 1.25 + (d < SPAWN_R + 10 ? -0.15 : 0)) continue;
      const tn = noise(x / 30, z / 30, seed + 3); const type = tn < 0.38 ? 'birch' : tn < 0.62 ? 'oak' : 'pine';
      const h = type === 'pine' ? 6 + R() * 4 : type === 'oak' ? 5 + R() * 3 : 5 + R() * 3.5;
      const r = (type === 'oak' ? 0.24 : type === 'pine' ? 0.2 : 0.15) + R() * 0.1;
      trees.push({ id: id++, x: +x.toFixed(2), z: +z.toFixed(2), type, h: +h.toFixed(2), r: +r.toFixed(3) });
    }
    for (let i = 0; i < 170; i++) {
      const a = R() * Math.PI * 2, d = 8 + Math.sqrt(R()) * (HALF - 10); const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (inTown(x, z, 5)) continue;
      rocks.push({ id: id++, x: +x.toFixed(2), z: +z.toFixed(2), s: +(0.55 + R() * 1.0).toFixed(2), rot: +(R() * 6.28).toFixed(2) });
    }
    for (let i = 0; i < 320; i++) {
      const a = R() * Math.PI * 2, d = 30 + Math.pow(R(), 1.5) * (HALF - 33);
      const ix = Math.cos(a) * d, iz = Math.sin(a) * d; if (inTown(ix, iz, 2)) continue;
      items.push({ type: i % 2 ? 'branch' : 'stone', x: +ix.toFixed(2), z: +iz.toFixed(2) });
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
          if (inTown(x, z, 3) || tooClose(x, z, type === 'berry' ? 0.9 : 0.5)) continue;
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

  const SHARED = { PROTOCOL, INV_SIZE, KITS, TOWN_HALF, inTown, genTown, HALF, SPAWN_R, DIRS, MIRROR, WEAPONS, ITEMS, CARRY, RECIPES, SLOTS, STATIONS, BUILDS, FUEL, COOK_SLOTS, BURN_AFTER, PLANTS, STA, MANA, ROLL, BANDAGE, BAG_LIFE, CLIMB, climbMode, GRID, WALL_H, snapPiece, cellEdges, pieceBoxes, SPECIES, HORSE, rideStep, blocksAt, supportAt, findLedge, climbPath, rollSpeed, TREE_TYPES, LOG_LEN, treeHp, logCount, trunkLen, branchPos, fallStep, genWorld, rng, noise };
  root.SHARED = SHARED;
  if (typeof module !== 'undefined' && module.exports) module.exports = SHARED;
})(typeof self !== 'undefined' ? self : globalThis);
