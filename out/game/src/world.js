// world.js -- MAMAK MILE: Midnight Order Run -- full game logic.
//
// Pseudo-3D lane-dodging delivery runner through Pasar Gitana. World units:
// lateral x in metres (road centre 0, half-width ~ C.MAX_X), depth z in [0,1]
// where 0 is the horizon and PLAYER_Z (0.5) is the rider's depth. The road is
// made of C.ROAD_SEGMENTS segments walked from the horizon toward the camera;
// each carries a curve (lateral drift) and a hill (vertical y offset).
//
// Export surface (used by render.js, main.js and shots.js):
//   STATE_TITLE / STATE_PLAY / STATE_OVER
//   KIND_ORDER / KIND_OBSTACLE
//   PLAYER_Z
//   createWorld(seed)   -> fresh world (road built, state TITLE)
//   resetWorld(w, opts) -> rebuild road + clear entities (keeps best score)
//   startRun(w, opts)   -> begin a run: state PLAY, wave 1, fresh stats
//   step(w, dt)         -> advance one frame
//   spawnWave(w, n)     -> re-exported from waves.js

import { CONFIG as C } from './config.js';
import { Rng } from './random.js';
import { clamp } from './config.js';
import { spawnWave } from './waves.js';
export { spawnWave };

export const STATE_TITLE = 'TITLE';
export const STATE_PLAY = 'PLAY';
export const STATE_OVER = 'OVER';
export const KIND_ORDER = 'order';
export const KIND_OBSTACLE = 'obstacle';
export const PLAYER_Z = 0.5;   // the rider's fixed depth on the road

// ---------------------------------------------------------------------------
// Road
// ---------------------------------------------------------------------------

function buildRoad(w) {
  const n = C.ROAD_SEGMENTS;
  const segs = new Array(n);
  let curve = 0;
  let hill = 0;
  for (let i = 0; i < n; i++) {
    curve = clamp(curve + w.rng.around(0, 0.5), -0.09, 0.09);
    hill = clamp(hill + w.rng.around(0, 0.7), -1.6, 1.6);
    segs[i] = { curve, hill };
  }
  const offset = new Array(n);
  let acc = 0;
  for (let i = n - 1; i >= 0; i--) {
    acc += segs[i].curve;
    offset[i] = acc;
  }
  w.road = { segments: segs, offset, length: n };
}

// ---------------------------------------------------------------------------
// Spawn tables
// ---------------------------------------------------------------------------

const ORDER_KINDS = ['rice', 'skewer', 'drink'];
const SPAWN_Z_NEAR = 0.02;
const SPAWN_Z_FAR = 0.24;
const DESPAWN_Z = 0.85;

function laneX(w) {
  const half = C.MAX_X - 0.6;
  return w.rng.range(-half, half);
}

function makeOrder(w, kind) {
  const t = C.ORDER_TABLE[kind];
  return {
    kind, entKind: KIND_ORDER,
    x: laneX(w), z: w.rng.range(SPAWN_Z_NEAR, SPAWN_Z_FAR),
    w: t.w, l: t.l, score: t.score,
    steamPhase: w.rng.range(0, Math.PI * 2),
  };
}

function makeObstacle(w, kind, override = {}) {
  const t = C.OBSTACLE_TABLE[kind];
  const o = {
    kind, entKind: KIND_OBSTACLE,
    x: laneX(w), z: w.rng.range(SPAWN_Z_NEAR, SPAWN_Z_FAR),
    w: t.w, l: t.l, speedFactor: t.speedFactor,
    dartDir: w.rng.chance(2) ? 1 : -1,
    dartTimer: 0,
    dartTarget: laneX(w),
    ...override,
  };
  return o;
}

// ---------------------------------------------------------------------------
// Collision + scoring
// ---------------------------------------------------------------------------

function collides(w, e) {
  const dz = Math.abs(e.z - PLAYER_Z);
  if (!(dz < (e.l + C.SCOOTER_L * 2) / 24 + 0.012)) return false;
  const dx = Math.abs(e.x - w.player.x);
  return dx < e.w * 0.5 + C.SCOOTER_W * 0.5;
}

function collect(w, e) {
  const gained = e.score * w.combo;
  w.score += gained;
  w.gained = gained;
  w.combo = Math.min(C.COMBO_MAX, w.combo + 1);
  w.comboTimer = C.COMBO_WINDOW;
  w.pickupPulse = 1;
  w.lastPickup = { kind: e.kind, x: e.x, z: e.z, gained };
}

function crash(w, e) {
  w.lives -= 1;
  w.invuln = C.INVULN_TIME;
  w.speed = Math.max(C.MIN_SPEED, w.speed * 0.45);
  w.crashPulse = 1;
  w.lastCrash = { kind: e.kind, x: e.x, z: e.z };
  if (w.lives <= 0) {
    w.state = STATE_OVER;
    w.bestScore = Math.max(w.bestScore, w.score);
    w.gameOverT = 0;
  }
}

// ---------------------------------------------------------------------------
// Construction / lifecycle
// ---------------------------------------------------------------------------

export function createWorld(seed = 1) {
  const w = { rng: new Rng(seed), state: STATE_TITLE, time: 0, seed };
  buildRoad(w);
  resetWorld(w, { seed });
  return w;
}

export function resetWorld(w, opts = {}) {
  if (opts.seed !== undefined) w.seed = opts.seed;
  w.rng = new Rng(w.seed);
  buildRoad(w);
  w.orders = [];
  w.obstacles = [];
  w.player = { x: 0, z: PLAYER_Z, speed: C.BASE_SPEED };
  w.lives = C.LIVES;
  w.invuln = 0;
  w.score = 0;
  w.gained = 0;
  w.bestScore = w.bestScore || 0;
  w.combo = 1;
  w.comboTimer = 0;
  w.pickupPulse = 0;
  w.crashPulse = 0;
  w.lastPickup = null;
  w.lastCrash = null;
  w.distance = 0;
  w.wave = 1;
  w.waveT = 0;
  w.waveDuration = 16;
  w.waveDensity = 1;
  w.banner = null;
  w.spawnTimer = 1.0;
  w.boss = null;
  w.gameOverT = 0;
  w.state = STATE_TITLE;
  spawnWave(w, 1);
  w.state = STATE_TITLE;
}

export function startRun(w, opts = {}) {
  resetWorld(w, opts);
  w.state = STATE_PLAY;
  w.gameOverT = 0;
}

// ---------------------------------------------------------------------------
// Stepping
// ---------------------------------------------------------------------------

function updateBanner(w, dt) {
  if (!w.banner) return;
  w.banner.t += dt;
  const revealTime = w.banner.hold * 0.62;
  w.banner.reveal = w.banner.t < revealTime ? clamp(w.banner.t / revealTime, 0, 1) : 1;
}

function updateCombo(w, dt) {
  if (w.comboTimer > 0) {
    w.comboTimer -= dt;
    if (w.comboTimer <= 0) {
      w.comboTimer = 0;
      w.combo = Math.max(1, w.combo - 1);
    }
  }
}

function updateSpawn(w, dt) {
  if (w.banner && w.banner.t < w.banner.hold * 0.5) return;
  w.spawnTimer -= dt;
  const gap = Math.max(0.42, C.SPAWN_GAP_BASE - w.wave * C.SPAWN_GAP_STEP);
  if (w.spawnTimer <= 0) {
    w.spawnTimer = gap / w.waveDensity;
    spawnGroup(w);
  }
}

function weightedObstacle(w) {
  const table = ['cart', 'crate', 'cat', 'puddle'];
  const weights = [2, 2, 1, 1];
  let total = 6;
  let r = w.rng.f() * total;
  for (let i = 0; i < table.length; i++) {
    r -= weights[i];
    if (r <= 0) return table[i];
  }
  return 'crate';
}

function spawnGroup(w) {
  // Fair-play spawn: at most ONE obstacle per group, snapped to a lane centre,
  // and never spawned while another obstacle is still near the player's band.
  const LANE_CENTRES = [-2.6, 0, 2.6];
  const crowded = w.obstacles.some((o) => Math.abs(o.z - 0.28) < 0.16);
  const nOrders = w.rng.chance(2) ? 1 : w.rng.chance(2) ? 2 : 0;
  const wantObs = !crowded && !w.boss && w.rng.chance(1 + Math.floor(w.waveDensity));
  const used = new Set();
  for (let i = 0; i < nOrders; i++) {
    const o = makeOrder(w, w.rng.pick(ORDER_KINDS));
    o.x = LANE_CENTRES[(w.rng.int(0, 2)) | 0];
    used.add(o.x);
    w.orders.push(o);
  }
  if (wantObs) {
    const free = LANE_CENTRES.filter((lx) => !used.has(lx) || w.rng.chance(4));
    const lane = free.length > 0 ? free[(w.rng.int(0, free.length - 1)) | 0] : laneX(w);
    const kind = weightedObstacle(w);
    if (kind !== 'puddle' || !w.boss) w.obstacles.push(makeObstacle(w, kind, { x: lane }));
  }
  if (!w.boss && w.rng.chance(9) && !crowded) {
    // a rare lane-blocking pair: two crates in the SAME lane, one lane free
    const lane = LANE_CENTRES[(w.rng.int(0, 2)) | 0];
    w.obstacles.push(makeObstacle(w, 'crate', { x: lane }));
    w.obstacles.push(makeObstacle(w, 'crate', { x: lane, z: 0.22 }));
  }
}

function updateCat(w, e, dt) {
  if (e.z < 0.30) return;
  e.dartTimer -= dt;
  if (e.dartTimer <= 0) {
    e.dartTarget = clamp(laneX(w), -C.MAX_X, C.MAX_X);
    e.dartTimer = 0.5 + w.rng.f() * 0.9;
  }
  const step = 3.0 * dt;
  e.x += clamp(e.dartTarget - e.x, -step, step);
}

function updateBoss(w, dt) {
  if (!w.boss) return;
  const b = w.boss;
  b.z += w.player.speed * 0.012 * dt;
  b.phase += dt * b.freq * Math.PI * 2;
  b.x = Math.sin(b.phase) * b.amp;
  if (b.z > DESPAWN_Z) {
    b.z = SPAWN_Z_NEAR + w.rng.f() * 0.06;
    b.x = 0;
  }
}

function updateEntities(w, dt) {
  w.obstacles = w.obstacles.filter((e) => e.z < DESPAWN_Z);
  w.orders = w.orders.filter((e) => e.z < DESPAWN_Z && e.z > -0.05);
  const zRate = w.player.speed * 0.012 * dt;
  for (const e of w.obstacles) e.z += zRate;
  for (const e of w.orders) e.z += zRate;
  for (const e of w.obstacles) if (e.kind === 'cat') updateCat(w, e, dt);
  updateBoss(w, dt);

  if (w.invuln > 0) w.invuln -= dt;
  if (w.state !== STATE_PLAY) return;

  for (let i = w.orders.length - 1; i >= 0; i--) {
    const e = w.orders[i];
    if (collides(w, e)) {
      collect(w, e);
      w.orders.splice(i, 1);
    }
  }
  if (w.invuln <= 0) {
    for (let i = w.obstacles.length - 1; i >= 0; i--) {
      const e = w.obstacles[i];
      if (collides(w, e)) {
        crash(w, e);
        if (w.state === STATE_OVER) return;
      }
    }
    if (w.boss && collides(w, w.boss)) {
      crash(w, w.boss);
      if (w.state === STATE_OVER) return;
    }
  }
}

export function step(w, dt) {
  if (dt > 0.05) dt = 0.05;
  w.time += dt;
  if (w.state === STATE_TITLE) return;
  if (w.state === STATE_OVER) {
    w.gameOverT += dt;
    return;
  }
  // PLAY
  w.distance += w.player.speed * 0.012 * dt * 10;
  updateBanner(w, dt);
  updateCombo(w, dt);
  updateSpawn(w, dt);
  updateEntities(w, dt);
  if (w.state === STATE_OVER) return;
  w.waveT += dt;
  if (w.waveT >= w.waveDuration) {
    spawnWave(w, w.wave + 1);
  }
}
