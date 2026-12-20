'use strict';

// Physical drives can span a tile boundary. Materials always belong to the
// saw's own tile and owner. Only drive settings, work and livestock are saved.
module.exports = function powerSystem({ S, W, ev, structOut, invCount, invTake, held, spawnAnimal, removeChar, spawnPoint, freeAt, lootBag }) {
  const views = new WeakMap(), sent = new WeakMap();
  let revision = 0;
  const isMachine = s => s.built && s.owner && !s.town && !s.ship && !s.moba && !s.noPool && Object.hasOwn(S.POWER, s.type);
  const round = n => Math.round(n * 100) / 100;
  const crankCost = 4, cut = S.RECIPES.find(r => r.id === 'plank');
  const logIds = S.materialIds('log'), plankIds = S.materialIds('plank');

  // The old sawmill stays a table, even in a cramped workshop. Move its
  // saved order once when the owner builds a Lumber Mill on that tile.
  // No stock is committed until a cut finishes. Let the owner start it.
  function newMill(s) {
    let source, best = Infinity;
    const tile = S.poolTile(s);
    for (const t of W.structs.values()) {
      if (t.type !== 'sawmill' || !t.built || !t.drive || t.ship || t.town ||
          t.owner !== s.owner || S.poolTile(t) !== tile) continue;
      const { enabled, reserve, target, work } = t.drive;
      if (!enabled && !reserve && !target && !work) continue;
      const distance = (s.x - t.x) ** 2 + (s.z - t.z) ** 2;
      if (distance < best) { source = t; best = distance; }
    }
    const d = { enabled: false, reserve: 0, target: 0, work: 0, cuts: 0 };
    if (source) {
      const { reserve, target, work } = source.drive;
      Object.assign(d, { reserve, target, work, inherited: true });
      delete source.drive;
    }
    return d;
  }

  function settings(s) {
    if (s.drive) return s.drive;
    if (s.type === 'lumber_mill') return s.drive = newMill(s);
    if (s.type === 'horse_mill') return s.drive = { feed: 0, water: 0, fed: 0, drank: 0 };
    return {};
  }

  function powerOut(s) {
    if (!isMachine(s)) return;
    const d = settings(s), v = views.get(s);
    const p = v ? { ...v } : { links: [], rate: 0, status: 'Waiting for connection', supply: 0, mills: 0 };
    if (s.type === 'lumber_mill') {
      p.enabled = d.enabled; p.reserve = d.reserve; p.target = d.target;
      p.prog = Math.min(.999, Math.round(d.work / cut.work * 1000) / 1000);
      p.cuts = d.cuts || 0; p.lastWood = d.lastWood; p.inherited = d.inherited;
      p.logs ??= 0; p.planks ??= 0;
    } else if (s.type === 'horse_mill') {
      p.horse = d.horse?.name || null; p.sex = d.horse?.sex;
      p.sp = d.horse ? d.horse.sp || 'horse' : null;
      p.feed = d.feed; p.water = d.water; p.stamina = Math.round(d.horse?.sta || 0);
    } else if (s.type === 'hand_crank') p.operator = W.chars.get(s.turner)?.name || null;
    return p;
  }

  function publish(s, force = false) {
    const power = powerOut(s);
    if (!power) return;
    // Keep active cuts responsive without sending every small change of
    // wind speed to every client for every shaft and gearbox.
    const old = sent.get(s);
    if (!force && old && old.until > W.clock && old.links === power.links && old.status === power.status && old.power.cuts === power.cuts) return;
    const key = JSON.stringify(power);
    if (old?.key === key) return;
    const interval = s.type === 'lumber_mill' && power.rate ? .5 : 2;
    sent.set(s, { key, until: W.clock + interval, links: power.links, status: power.status, power });
    if (force) revision++;
  }

  // The welcome packet already has all static structures. Send the moving
  // parts locally, with fresh state when a player walks back into view.
  function powerEvents(client, x, z, range, events) {
    if (client.driveRevision === revision) return events;
    client.driveRevision = revision;
    const nearby = new Map();
    let packet = events;
    for (const { s } of layout) {
      if (Math.abs(s.x - x) > range || Math.abs(s.z - z) > range || W.structs.get(s.id) !== s) continue;
      const update = sent.get(s);
      if (!update) continue;
      nearby.set(s.id, update.power);
      if (client.driveSeen?.get(s.id) === update.power) continue;
      if (packet === events) packet = events.slice();
      packet.push({ k: 'power', id: s.id, power: update.power });
    }
    client.driveSeen = nearby;
    return packet;
  }

  function hitch(c, s, d, aid, sp = 'horse') {
    if (sp !== 'horse' && sp !== 'cattle') return;
    if (d.horse) return c.msg('There is already an animal at this capstan.', 'info');
    let animal, best = 8;
    for (const a of W.chars.values()) {
      if (a.sp !== sp || a.owner !== c.name || !a.alive || (a.ag ?? 1) < 1 ||
          a.state !== 'active' || a.wagon || a.rider || a.deck || a.swim || a.heldBy || (aid != null && aid !== a.id)) continue;
      const dist = Math.hypot(a.x - s.x, a.z - s.z);
      if (dist < best) { best = dist; animal = a; }
    }
    if (!animal) return c.msg(sp === 'cattle' ? 'Bring your tame adult bull or cow within 8 m.' :
      'Bring your unmounted adult horse within 8 m and unhitch any wagon.', 'info');
    // Keep the original save key for capstans that already hold a horse.
    d.horse = { sp, name: animal.petName || animal.name, petName: animal.petName, sex: animal.sex,
      hp: animal.hp, sta: animal.sta, resting: !!animal.exh, pet: animal.pet, owner: animal.owner, pregnancy: animal.pregnancy };
    removeChar(animal);
    c.msg(d.horse.name + ' hitched to the capstan.', 'good');
  }

  function release(s, follow) {
    const h = s.drive?.horse;
    if (!h) return;
    let pos;
    for (let i = 0; i < 12; i++) {
      pos = spawnPoint(s.x, s.z, s.r + .85, s.r + 2.5);
      if (freeAt(pos.x, pos.z) !== null && Math.hypot(pos.x - s.x, pos.z - s.z) > s.r) break;
    }
    const a = spawnAnimal(h.sp || 'horse', pos.x, pos.z, h.owner, { sex: h.sex, ag: 1, name: h.petName });
    a.hp = h.hp; a.sta = h.sta; a.exh = h.resting; a.pet = h.pet; a.pregnancy = h.pregnancy;
    a.ai.follow = follow;
    delete s.drive.horse;
  }

  function removeDrive(s) {
    if (s.type !== 'horse_mill' || !s.drive) return;
    release(s, false);
    if (s.drive.feed > 0) lootBag(s.x, s.z, [{ id: 'wheat', n: s.drive.feed }], 'Capstan feed');
    s.drive.feed = 0;
  }

  function canOperate(c, s) {
    return c?.alive && c.state === 'active' && s.owner === c.name && !c.mount && !c.sleep && !c.swim &&
      !c.deck && !c.climb && !c.heldBy && !(c.frozenT > 0) && S.machineDistance(s, c) <= 2.2 &&
      Math.abs(c.y - (s.y || 0)) < 2.2;
  }
  function canTurn(c, s) {
    return canOperate(c, s) && c.client && !c.carry && !c.workAt && !c.drawing && !c.roll && !c.band &&
      !c.dash && !c.wagon && c.c.st === 'idle' && (c.hasHand('L') || c.hasHand('R')) &&
      Math.hypot(c.inp.mx, c.inp.mz) <= .05 && Math.hypot(c.x - s.turnX, c.z - s.turnZ) < .5;
  }

  function powerOp(c, m) {
    const s = W.structs.get(m.id);
    if (!s || !isMachine(s) || !canOperate(c, s)) return;
    const d = settings(s);
    if (s.type === 'lumber_mill' && m.op === 'set') {
      const valid = n => Number.isInteger(n) && n >= 0 && n <= 9999;
      if (typeof m.enabled !== 'boolean' || !valid(m.reserve) || !valid(m.target)) return;
      d.enabled = m.enabled; d.target = m.target; d.reserve = m.reserve; delete d.inherited;
    } else if (s.type === 'horse_mill') {
      if (m.op === 'hitch') hitch(c, s, d, m.aid, m.sp);
      else if (m.op === 'release') release(s, true);
      else if (m.op === 'feed') {
        if (d.feed >= 12) return c.msg('The feed box is full.', 'info');
        if (!invCount(c, 'wheat')) return c.msg('Bring wheat for the trough.', 'info');
        invTake(c, 'wheat', 1); d.feed++;
      } else if (m.op === 'water') {
        if (d.water >= 6) return c.msg('The trough is full.', 'info');
        const i = c.inv.findIndex(q => q?.id === 'bucket_water' && !held(q));
        if (i < 0) return c.msg('Bring a bucket of water.', 'info');
        c.inv[i] = { id: 'bucket', n: 1 }; c.youDirty = true; d.water++;
      } else return;
    } else if (s.type === 'hand_crank' && m.op === 'crank') {
      if (s.turner === c.id) { s.turner = 0; c.crank = 0; }
      else {
        if (c.crank && W.structs.get(c.crank)?.turner === c.id) return c.msg('Already turning a crank.', 'info');
        s.turnX = c.x; s.turnZ = c.z;
        if (!canTurn(c, s) || c.sta < 5) return c.msg('Stand still with a free hand and enough stamina.', 'info');
        s.turner = c.id; c.crank = s.id;
      }
    } else return;
    publish(s, true);
  }

  // Each tile/owner shares one count for this step. The units are still
  // physically in their stores until all four boards can be placed together.
  function binIndex(stores) {
    const bins = new Map();
    for (const s of stores) {
      const key = S.poolTile(s) + '/' + s.owner;
      let b = bins.get(key);
      if (!b) bins.set(key, b = { inputs: [], outputs: [], logs: 0, planks: 0, room: 0 });
      if (s.type === 'log_pallet') {
        b.inputs.push(s);
        for (const id of logIds) b.logs += s.inv?.[id] || 0;
      } else {
        b.outputs.push(s);
        for (const id of plankIds) b.planks += s.inv?.[id] || 0;
        b.room += S.storeRoom(S.BUILDS[s.type], s.inv || {}, 'plank');
      }
    }
    for (const b of bins.values()) {
      b.inputs.sort((a, b) => a.id - b.id);
      b.outputs.sort((a, b) => (a.type === 'stockpile') - (b.type === 'stockpile') || a.id - b.id);
    }
    return bins;
  }
  function nextLog(b, preferred) {
    // Keep the species on the carriage stable when more logs are deposited.
    // Revalidate at the kerf because players and other mills share pallets.
    if (preferred) for (const from of b.inputs) {
      if (from.inv?.[preferred] > 0) return { from, id: preferred, wood: preferred === 'log' ? 'oak' : preferred.slice(4) };
    }
    for (const from of b.inputs) for (const id of logIds) {
      if (from.inv?.[id] > 0) return { from, id, wood: id === 'log' ? 'oak' : id.slice(4) };
    }
  }
  function blocked(s, b) {
    const d = settings(s);
    if (!d.enabled) return 'Paused';
    if (!b?.inputs.length) return 'Connect a log pallet on this tile';
    if (!b.outputs.length) return 'Connect a plank pallet or stockpile';
    if (d.target && b.planks >= d.target) return 'Plank target reached';
    if (!b.logs) return 'Waiting for logs';
    if (b.logs <= d.reserve) return 'Log reserve reached';
    if (b.room < cut.out) return 'Output full';
    return '';
  }
  function finishCut(b, changed, d) {
    const { from, id, wood } = nextLog(b, d.input);
    const board = 'plank_' + wood;
    if (!--from.inv[id]) delete from.inv[id];
    b.logs--; changed.add(from);
    let left = cut.out;
    for (const to of b.outputs) {
      const inv = to.inv ||= {};
      const n = Math.min(left, S.storeRoom(S.BUILDS[to.type], inv, board));
      if (!n) continue;
      inv[board] = (inv[board] || 0) + n;
      changed.add(to); left -= n;
      if (!left) break;
    }
    b.planks += cut.out; b.room -= cut.out;
    d.lastWood = wood; d.cuts = (d.cuts || 0) + 1;
    delete d.input;
  }

  // Renewables are always available. Draft animals and the hand crank only
  // expend effort when a connected saw can actually use their extra power.
  function animalPower(d, v, need, dt) {
    const h = d.horse;
    v.working = false;
    if (!h) { v.status = 'Hitch an ox or horse'; return; }
    if (h.resting && h.sta >= 50) h.resting = false;
    if (h.resting || h.sta <= 0 || !d.feed || !d.water || !need) {
      if (h.sta <= 0) h.resting = true;
      h.sta = Math.min(S.STA.max, h.sta + dt * 2);
      v.status = !d.feed ? 'Needs wheat' : !d.water ? 'Needs water' : h.resting ? 'Resting' : 'Standing by';
      return;
    }
    const ox = h.sp === 'cattle', capacity = ox ? 1.2 : .8;
    v.rate = Math.min(capacity, need);
    v.working = true; v.status = 'Turning the capstan';
    const effort = dt * v.rate / capacity;
    h.sta = Math.max(0, h.sta - effort * (ox ? .5 : 1));
    if (!h.sta) h.resting = true;
    d.fed += effort; d.drank += effort;
    if (d.fed >= 60) { d.fed -= 60; d.feed--; }
    if (d.drank >= 120) { d.drank -= 120; d.water--; }
  }
  function manualPower(s, v, need, dt) {
    const c = W.chars.get(s.turner);
    if (!canTurn(c, s) || c.crank !== s.id || c.sta < crankCost * dt) {
      if (c?.crank === s.id) c.crank = 0;
      s.turner = 0; v.status = 'Idle';
    } else if (need) {
      v.rate = Math.min(.5, need);
      c.spend(crankCost * dt * v.rate / .5);
      c.working = s.id; c.workSeen = W.clock + .25; c.workKind = 1;
      v.status = 'Turning';
    } else v.status = 'Standing by';
  }

  // Topology is stable while supplies and weather change. Rebuild it only
  // when a machine comes online, moves, changes ownership or disappears.
  let layout = [], groups = [];
  function networks(machines) {
    const same = machines.length === layout.length && machines.every((s, i) => {
      const q = layout[i];
      return q.s === s && q.owner === s.owner && q.x === s.x && q.z === s.z && q.y === s.y && q.type === s.type;
    });
    if (!same) {
      layout = machines.map(s => ({ s, owner: s.owner, x: s.x, y: s.y, z: s.z, type: s.type }));
      groups = S.powerNetworks(machines);
    }
    return groups;
  }

  function stepPower(dt, wind = S.wind(W.clock, W.wx)) {
    const machines = [], stores = [];
    for (const s of W.structs.values()) {
      if (!s.built || !s.owner || s.ship || s.town || s.moba || s.noPool) continue;
      if (S.POWER[s.type]) machines.push(s);
      else if (s.type === 'log_pallet' || s.type === 'plank_pallet' || s.type === 'stockpile') stores.push(s);
    }
    if (machines.length || layout.length) revision++;
    const nets = networks(machines);
    if (!nets.length) return;
    const bins = binIndex(stores), changed = new Set(), jobs = [];
    for (const { nodes, links } of nets) {
      const ready = [], assisted = [];
      let supply = 0, mills = 0;
      for (const s of nodes) {
        const v = { links: links.get(s.id) || [], rate: 0, status: '' };
        views.set(s, v);
        if (s.type === 'lumber_mill') {
          mills++;
          const b = bins.get(S.poolTile(s) + '/' + s.owner);
          const job = { s, v, b };
          jobs.push(job);
          if (!blocked(s, b)) ready.push(job);
        } else if (s.type === 'windmill') {
          v.rate = wind.k; v.status = 'Catching wind';
        } else if (s.type === 'waterwheel') {
          // Recheck the river on load as well as at placement.
          if (s.onRiver == null) s.onRiver = S.waterwheelSite(s.x, s.z, s.rot);
          v.rate = s.onRiver ? 1 : 0; v.status = s.onRiver ? 'River flowing' : 'Needs moving water';
        } else if (s.type === 'horse_mill' || s.type === 'hand_crank') assisted.push(s);
        supply += v.rate;
      }
      for (const s of assisted) {
        const v = views.get(s), need = Math.max(0, 2 * ready.length - supply);
        if (s.type === 'horse_mill') animalPower(settings(s), v, need, dt);
        else manualPower(s, v, need, dt);
        supply += v.rate;
      }
      const speed = ready.length ? Math.min(2, supply / ready.length) : 0;
      for (const { s, v, b } of ready) {
        // Another saw may have just taken the final log or output slot.
        if (blocked(s, b) || !speed) continue;
        v.rate = speed;
        const d = settings(s);
        d.work += dt * speed;
        if (d.work + 1e-8 >= cut.work) {
          finishCut(b, changed, d);
          d.work = Math.max(0, d.work - cut.work);
        }
      }
      for (const s of nodes) {
        const v = views.get(s);
        v.mills = mills; v.supply = round(supply);
        if (!v.status && s.type !== 'lumber_mill') {
          v.rate = speed;
          v.status = !v.links.length ? 'Not connected' : !supply ? 'No power' : speed ? 'Transmitting' : 'Idle';
        }
        v.rate = round(v.rate);
      }
    }
    // Report final shared totals even for saws in separate drive networks.
    for (const { s, b, v } of jobs) {
      v.logs = b?.logs || 0; v.planks = b?.planks || 0;
      const d = settings(s), log = v.logs && nextLog(b, d.input);
      if (log) {
        v.wood = log.wood;
        if (d.work > 0) d.input = log.id;
      }
      v.status = blocked(s, b);
      if (v.status) v.rate = 0;
      else v.status = v.rate ? 'Sawing' : 'Connect a power source';
    }
    for (const s of changed) ev({ k: 'struct', s: structOut(s) });
    for (const s of machines) publish(s);
  }

  return { powerOut, powerOp, removeDrive, stepPower, powerEvents };
};
