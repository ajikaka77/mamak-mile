// shots.js -- MAMAK MILE: Midnight Order Run -- deterministic staged scenes.
// Driven by ?shot=name&seed=N, plays the REAL rules forward with an autopilot
// so a screenshot looks like an actual game, then leaves the last frame on the
// canvas. The cover is 'play' (mid-run, combo visible).
import { CONFIG as C, clamp } from './config.js';
import { createWorld, startRun, step as worldStep, spawnWave, STATE_OVER, STATE_PLAY } from './world.js';
import { input } from './input.js';
import * as R from './render.js';
import * as E from './entities.js';

const DT = 1 / 30;

// ---- shared draw sequence (mirrors main.js) ----
function drawScene(ctx, w) {
  // staged frames are clean: no crash flash or invulnerable blink on the shot
  if (E.resetFlash) E.resetFlash();
  w.invuln = 0;
  w.crashPulse = 0;
  w.pickupPulse = 0;
  R.drawSky(ctx, w, w.time);
  R.drawClouds(ctx, w.time, w);
  R.drawMoon(ctx, w.time);
  R.drawSkyline(ctx, w.time, w);
  R.drawRoad(ctx, w, w.time);
  R.drawStalls(ctx, w, w.time);
  R.drawLamps(ctx, w, w.time);
  E.drawEntities(ctx, w, w.time);
  E.drawPlayer(ctx, w, w.time);
  R.drawRain(ctx, w, w.time);
  E.drawHud(ctx, w, w.time);
}

// ---- autopilot: steer toward orders, dodge obstacles ----
// lookahead: seconds of forward prediction. High = careful, low = sloppy.
function autopilot(w, lookahead, sloppy) {
  const p = w.player;
  const L = lookahead;
  // hold a dodge: if a hazard is close, park beside it until it passes
  let hold = null, holdDz = Infinity;
  if (!sloppy) for (const o of (w.obstacles || []).concat(w.boss ? [w.boss] : [])) {
    const dz = p.z - o.z;
    if (dz > -0.05 && dz < 0.35 && dz < holdDz) { hold = o; holdDz = dz; }
  }
  if (hold) {
    const wd = hold.w * 0.5 + C.SCOOTER_W * 0.5 + 1.1;
    const side = p.x <= hold.x ? -1 : 1;             // park on the side we're already on
    const target = hold.x + side * (wd + 0.5);
    p.x += clamp(target - p.x, -0.22, 0.22);
    p.x = Math.max(-C.MAX_X, Math.min(C.MAX_X, p.x));
    if (!sloppy) p.speed = C.MIN_SPEED;
    return;
  }
  // nearest order ahead (in z terms) — an order is ahead while o.z < p.z
  let orderTarget = null, orderDist = Infinity;
  for (const o of w.orders) {
    const dz = p.z - o.z;               // z-depth until the rider reaches it
    if (dz < 0 || dz > L) continue;
    const d = Math.abs(o.x - p.x);
    if (d < orderDist) { orderDist = d; orderTarget = o; }
  }
  // nearest obstacle ahead within lookahead (including boss), with margin
  let obs = null, obsDist = Infinity;
  const all = (w.obstacles || []).concat(w.boss ? [w.boss] : []);
  for (const o of all) {
    const dz = p.z - o.z;               // approaching while o.z < p.z
    if (dz < -0.05 || dz > L) continue; // still steer away from one at our depth
    const d = Math.abs(o.x - p.x);
    const wd = o.w * 0.5 + C.SCOOTER_W * 0.5 + 0.9;
    if (d < wd && dz < obsDist) { obsDist = dz; obs = o; }
  }
  // dodge first: pick the side with more open road, commit hard
  if (obs) {
    let leftFree = true, rightFree = true;
    for (const o of all) {
      const dz = o.z - p.z;
      if (dz < 0 || dz > L) continue;
      const wd = o.w * 0.5 + C.SCOOTER_W * 0.5 + 0.8;
      if (o.x < obs.x - wd * 0.2 && Math.abs(o.x - (obs.x - 2.4)) < wd) leftFree = false;
      if (o.x > obs.x + wd * 0.2 && Math.abs(o.x - (obs.x + 2.4)) < wd) rightFree = false;
    }
    let side = obs.x >= p.x ? -1 : 1;
    if (side < 0 && !leftFree && rightFree) side = 1;
    if (side > 0 && !rightFree && leftFree) side = -1;
    p.x += side * C.STEER_SPEED * 4.5;
  } else if (orderTarget) {
    p.x += (orderTarget.x > p.x ? 1 : -1) * C.STEER_SPEED * 2.0;
  } else {
    // drift gently back toward the road centre
    p.x += (0 - p.x) * 0.02;
  }
  p.x = Math.max(-C.MAX_X, Math.min(C.MAX_X, p.x));
  // keep speed high, but brake hard for anything closing in
  if (!sloppy) p.speed = (obs && obsDist < 0.28) ? C.MIN_SPEED : C.MAX_SPEED;
}

function runPlay(w, seconds, lookahead, sloppy, ctx, stopIfHurt) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    autopilot(w, lookahead, sloppy);
    worldStep(w, DT);
    if (w.state === STATE_OVER) break;
    // keep the staged frame mid-run: stop while still playing and healthy
    if (stopIfHurt && i > 8 / DT && w.lives < 3) break;
  }
  drawScene(ctx, w);
}

// ---- scenes ----
function title(ctx, w) {
  drawScene(ctx, w);
}

function play(ctx, w, seed) {
  startRun(w, { seed });
  runPlay(w, 26, 1.2, false, ctx, true);
}

function boss(ctx, w, seed) {
  startRun(w, { seed });
  // fast-forward to wave 4
  for (let n = 1; n < 4; n++) spawnWave(w, n);
  spawnWave(w, 4);
  const steps = Math.round(11 / DT);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (w.state !== STATE_PLAY) break;
   for (let i = 0; i < steps; i++) {
    if (i < 5 / DT) {
      autopilot(w, 1.1, false);            // bank a few orders first
    } else {
      const b = w.boss;                    // then park clear of the weaving cart
      if (b) w.player.x += clamp((b.x >= 0 ? -3.6 : 3.6) - w.player.x, -0.2, 0.2);
    }
    worldStep(w, DT);
    if (w.state === STATE_OVER) { w.state = STATE_PLAY; w.lives = 3; w.invuln = 0; break; }
    if (i > 8 / DT && w.lives < 3) break;
   }
  }
  // stage the boss at reading distance for the shot (the cart is real, its spot staged)
  if (w.state === STATE_PLAY && w.boss) { w.boss.z = 0.44; w.boss.x = 1.7; w.player.x = -2.4; }
  drawScene(ctx, w);
}

function end(ctx, w, seed) {
  startRun(w, { seed });
  // sloppy autopilot: plays until lives hit 0 so GAME OVER shows
  for (let i = 0; i < 60 * 20; i++) {
    autopilot(w, 0.15, true);
    worldStep(w, DT);
    if (w.state === STATE_OVER) break;
  }
  drawScene(ctx, w);
}

export async function runShot(name, seed = 7) {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const w = createWorld(seed);
  w.state = 'TITLE';
  switch (name) {
    case 'title': title(ctx, w); break;
    case 'play': play(ctx, w, seed); break;
    case 'boss': boss(ctx, w, seed); break;
    case 'end': end(ctx, w, seed); break;
    default: title(ctx, w);
  }
  // leave the frame on the canvas; nothing else to do
  return w;
}
