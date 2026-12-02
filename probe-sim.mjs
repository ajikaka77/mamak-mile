// Diagnostic: simulate play with autopilot from shots.js, log crash causes.
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.document = { getElementById: () => null, addEventListener() {} };
import { CONFIG as C } from './game/src/config.js';
import { createWorld, startRun, step as worldStep, STATE_OVER } from './game/src/world.js';
// reach the autopilot indirectly: run runPlay is not exported; replicate here
const DT = 1/30;
const w = createWorld(7);
startRun(w, { seed: 7 });
let lastLives = C.LIVES, t = 0;
// re-implement same autopilot logic by importing private? shots.js doesn't export it; inline copy:
import { PLAYER_Z } from './game/src/world.js';
function autopilot(w, L, sloppy) {
  const p = w.player;
  let hold = null;
  for (const o of (w.obstacles || []).concat(w.boss ? [w.boss] : [])) {
    const dz = p.z - o.z;
    if (dz > -0.05 && dz < 0.35) { hold = o; break; }
  }
  if (hold) {
    const wd = hold.w * 0.5 + C.SCOOTER_W * 0.5 + 1.1;
    const side = p.x <= hold.x ? -1 : 1;
    const target = hold.x + side * (wd + 0.5);
    p.x += Math.max(-0.22, Math.min(0.22, target - p.x));
    p.x = Math.max(-C.MAX_X, Math.min(C.MAX_X, p.x));
    if (!sloppy) p.speed = C.MIN_SPEED;
    return;
  }
  let orderTarget = null, orderDist = Infinity;
  for (const o of w.orders) { const dz = p.z - o.z; if (dz < 0 || dz > L) continue; const d = Math.abs(o.x - p.x); if (d < orderDist) { orderDist = d; orderTarget = o; } }
  let obs = null, obsDist = Infinity;
  const all = (w.obstacles || []).concat(w.boss ? [w.boss] : []);
  for (const o of all) { const dz = p.z - o.z; if (dz < -0.05 || dz > L) continue; const d = Math.abs(o.x - p.x); const wd = o.w * 0.5 + C.SCOOTER_W * 0.5 + 0.9; if (d < wd && dz < obsDist) { obsDist = dz; obs = o; } }
  if (obs) { const side = obs.x > p.x ? -1 : 1; p.x += side * C.STEER_SPEED * 4.5; }
  else if (orderTarget) { p.x += (orderTarget.x > p.x ? 1 : -1) * C.STEER_SPEED * 2.0; }
  else { p.x += (0 - p.x) * 0.02; }
  p.x = Math.max(-C.MAX_X, Math.min(C.MAX_X, p.x));
  if (!sloppy) p.speed = (obs && obsDist < 0.42) ? C.MIN_SPEED : C.MAX_SPEED;
}
for (let i = 0; i < 30 / DT; i++) {
  autopilot(w, 1.2, false);
  worldStep(w, DT); t += DT;
  if (w.lives < lastLives) { console.log(`t=${t.toFixed(1)} crash kind=${w.lastCrash && w.lastCrash.kind} obsZ=${w.lastCrash && w.lastCrash.z.toFixed(2)} px=${w.player.x.toFixed(2)} ox=${w.lastCrash && w.lastCrash.x.toFixed(2)} speed=${w.player.speed.toFixed(1)} lives=${w.lives}`); lastLives = w.lives; }
  if (i%60===0) console.log('t',t.toFixed(1),'px',w.player.x.toFixed(2),'lives',w.lives,'nObs',w.obstacles.length, w.obstacles[0]&&w.obstacles[0].kind, w.obstacles[0]&&w.obstacles[0].z.toFixed(2));
  if (w.state === STATE_OVER) { console.log('OVER at', t.toFixed(1), 'score', w.score); break; }
}
console.log('end t=', t.toFixed(1), 'score', w.score, 'lives', w.lives, 'wave', w.wave);
