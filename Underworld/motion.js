// Volumetric collision for the Underworld test. Positions are at the soles.
// The same functions run in the browser and in the standalone motion checks.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeepMotion = api;
})(globalThis, function () {
  'use strict';
  const WALK = 3, RUN = 5.8, ACCEL = 22, JUMP = 5.7, GRAVITY = 16;
  const BOUND = 31, BASE = -23.5, HEIGHT = 1.84, STEP = .32, SNAP = .49;
  const EPS = .001, R = .31;
  const rim = Array.from({length: 8}, (_, i) => [R * Math.cos(i * Math.PI / 4), R * Math.sin(i * Math.PI / 4)]);
  // The central contact holds feet on the true floor. The lower rim prevents
  // leaning into a steep bank and still allows a boot to clear a normal stair.
  const soles = [[0, 0, 0]], crown = [[0, HEIGHT, 0]], body = [];
  for (const [x, z] of rim) {
    soles.push([x, STEP, z]);
    crown.push([x, 1.56, z], [x * .6, 1.775, z]);
  }
  for (const y of [1.06, .56, .81, 1.31]) {
    for (const [x, z] of rim) body.push([x, y, z]);
    body.push([0, y, 0]);
  }
  body.push([0, STEP, 0], [0, 1.56, 0], ...crown);
  const clamp = x => Math.max(-BOUND, Math.min(BOUND, x));

  function create(rock) {
    const d = (x, y, z) => rock.density(x, y, z);
    let bx, by, bz, lift;
    // Keep the air end of a signed bracket, even for downward-facing rock.
    function edge(x, z, air, solid) {
      for (let i = 0; i < 10 && Math.abs(air - solid) > .00025; i++) {
        const mid = (air + solid) * .5;
        if (d(x, mid, z) > 0) solid = mid;
        else air = mid;
      }
      return air;
    }
    // Feet may straddle a tunnel wall. Search near the body, never up to
    // the original surface, and ignore the underside of any overhang.
    function floor(x, y, z) {
      const mid = d(x, y, z);
      if (Math.abs(mid) < .0001 && d(x, y + .008, z) < 0) return y;
      let best = Infinity, lower = mid, upper = mid;
      for (let i = 1; i <= 10 && best > (i - 1) * .15; i++) {
        const drop = i * .15, h = y - drop, next = d(x, h, z);
        if (lower <= 0 && next > 0) {
          const hit = edge(x, z, h + .15, h);
          if (y - hit < best) best = y - hit;
        }
        lower = next;
        if (i <= 4) {
          const rise = Math.min(.48, drop), up = d(x, y + rise, z);
          if (upper > 0 && up <= 0) {
            const hit = edge(x, z, y + rise, y + (i - 1) * .15);
            if (hit - y < best) return hit;
          }
          upper = up;
        }
      }
      return Number.isFinite(best) ? y - best : y;
    }
    function blocked(x, y, z) {
      bx = x; by = y; bz = z;
      return false;
    }
    function clear(x, y, z) {
      for (const [a, b, c] of body) {
        if (d(x + a, y + b, z + c) > 0) return blocked(x + a, y + b, z + c);
      }
      return true;
    }
    function safe(x, y, z) {
      if (![x, y, z].every(Number.isFinite) || Math.abs(x) > BOUND || Math.abs(z) > BOUND || y < BASE) return false;
      let supported = y <= BASE + .04;
      for (const [a, b, c] of soles) {
        if (d(x + a, y + b + .01, z + c) > 0) return false;
        if (d(x + a, y + b - .06, z + c) > 0) supported = true;
      }
      return supported && clear(x, y, z);
    }
    function place(x, y, z, p) {
      lift = y;
      if (d(x, y + EPS, z) > 0) {
        if (!p.grounded || d(x, y + STEP + EPS, z) > 0) return blocked(x, y + EPS, z);
        lift = edge(x, z, y + STEP + EPS, y);
      }
      for (let i = 1; i < soles.length; i++) {
        const [a, b, c] = soles[i];
        if (d(x + a, lift + b + EPS, z + c) > 0) {
          // At the far lip of a tunnel the trailing heel may still cross
          // the crest after the body starts descending into the chamber.
          // Lift over that contact only when the rock is behind the centre.
          const foot = lift + b, heel = y + b + .135;
          if (!p.grounded || a * (x - p.x) + c * (z - p.z) >= 0 ||
              foot >= heel || d(x + a, heel, z + c) > 0)
            return blocked(x + a, foot, z + c);
          lift = edge(x + a, z + c, heel, foot) - b;
        }
      }
      return clear(x, lift, z);
    }
    function move(p, dx, dz) {
      if (Math.abs(dx) + Math.abs(dz) < 1e-10) return;
      const x = p.x, z = p.z;
      if (place(x + dx, p.y, z + dz, p)) {
        p.x += dx; p.z += dz; p.y = lift;
        return;
      }
      // Resolve tangential motion against the local density gradient first.
      // Falling back to axis-only motion on oblique faces causes sticky walls.
      const h = .035;
      let nx = d(bx + h, by, bz) - d(bx - h, by, bz);
      let nz = d(bx, by, bz + h) - d(bx, by, bz - h);
      const len = Math.hypot(nx, nz);
      if (len > 1e-6) {
        nx /= len; nz /= len;
        const dot = nx * dx + nz * dz;
        if (dot > 0) {
          const tx = dx - dot * nx, tz = dz - dot * nz;
          if (Math.abs(tx) + Math.abs(tz) < 1e-6 || place(x + tx, p.y, z + tz, p)) {
            p.x += tx; p.z += tz;
            if (Math.abs(tx) + Math.abs(tz) >= 1e-6) p.y = lift;
            const toward = p.vx * nx + p.vz * nz;
            p.vx -= toward * nx; p.vz -= toward * nz;
            return;
          }
        }
      }
      if (dx && dz && place(x + dx, p.y, z, p)) {
        p.x += dx; p.y = lift; p.vz = 0;
      } else if (dx && dz && place(x, p.y, z + dz, p)) {
        p.z += dz; p.y = lift; p.vx = 0;
      } else p.vx = p.vz = 0;
    }
    function descend(p, target) {
      const low = p.grounded ? Math.min(target, p.y - SNAP) : target;
      let top = low <= BASE ? BASE : -Infinity;
      for (const [a, b, c] of soles) {
        const x = p.x + a, z = p.z + c, from = p.y + b + EPS;
        let air = from, limit = Math.max(low, top) + b;
        while (limit < air) {
          const h = Math.max(limit, air - .2);
          if (d(x, h, z) > 0) {
            top = Math.max(top, edge(x, z, air, h) - b);
            break;
          }
          air = h;
        }
        if (top >= p.y - .0002) break;
      }
      p.grounded = Number.isFinite(top);
      if (p.grounded) { p.y = Math.max(BASE, top); p.vy = 0; }
      else p.y = target;
    }
    function vertical(p, dt, gravity) {
      p.vy -= gravity * dt;
      let target = p.y + p.vy * dt;
      if (p.vy <= 0) {
        const speed = p.vy;
        descend(p, target);
        if (p.grounded) p.impact = Math.min(p.impact, speed);
        return;
      }
      for (const [a, b, c] of crown) {
        const x = p.x + a, z = p.z + c;
        if (d(x, target + b, z) > 0) {
          target = edge(x, z, p.y + b, target + b) - b;
          p.vy = 0;
        }
      }
      p.y = target;
    }
    // The game supplies velocity after stamina, load, active weapon, roll
    // and other effects. Only the standalone test needs a speed controller.
    function sweep(p, dt, gravity=GRAVITY, desiredX, desiredZ) {
      p.impact = 0;
      if (!(dt > 0)) return p;
      dt = Math.min(dt, .1);
      if (p.vy > 0) p.grounded = false;
      // Keep individual sweeps below 10 cm, even after long falls or a slow frame.
      const n = Math.ceil(dt * Math.max(60, 10 * Math.hypot(p.vx,p.vz), 10 * (Math.abs(p.vy) + dt * gravity)));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        if (desiredX !== undefined) {
          const ex = desiredX - p.vx, ez = desiredZ - p.vz;
          const k = Math.min(1, ACCEL * h / (Math.hypot(ex, ez) || 1));
          p.vx += k * ex; p.vz += k * ez;
        }
        const x = clamp(p.x + p.vx * h), z = clamp(p.z + p.vz * h);
        if (Math.abs(x) === BOUND) p.vx = 0;
        if (Math.abs(z) === BOUND) p.vz = 0;
        move(p, x - p.x, z - p.z);
        p.x = clamp(p.x); p.z = clamp(p.z);
        vertical(p, h, gravity);
      }
      return p;
    }
    function step(p, input, dt) {
      if (!(dt > 0)) return p;
      const ix = input.x || 0, iz = input.z || 0;
      const speed = (input.sprint ? RUN : WALK) / Math.max(1, Math.hypot(ix, iz));
      if (input.jump && p.grounded) { p.vy = JUMP; p.grounded = false; }
      return sweep(p,dt,GRAVITY,speed*ix,speed*iz);
    }
    return {step, sweep, floor, safe};
  }
  return {create};
});
