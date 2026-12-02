// main.js -- MAMAK MILE: Midnight Order Run -- boot, loop, audio.
// Boots the canvas, runs the fixed game loop, wires input to the world,
// synthesizes all audio (pickup chime, crash thud, engine hum), and switches
// screens via the world state machine. Also auto-runs a staged shot when the
// URL carries ?shot=name&seed=N (see shots.js).
import { CONFIG as C, PAL } from './config.js';
import { createWorld, startRun, step as worldStep, STATE_TITLE, STATE_PLAY, STATE_OVER } from './world.js';
import { input } from './input.js';
import * as R from './render.js';
import * as E from './entities.js';

// ---- canvas boot ----
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, C.DPR_CAP);
  canvas.width = C.W * dpr;
  canvas.height = C.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

// ---- world ----
const w = createWorld(1);
const BEST_KEY = 'mamak-mile-best';
function bestScore() { return Number(localStorage.getItem(BEST_KEY) || 0); }
function saveBest() { if (w.score > bestScore()) localStorage.setItem(BEST_KEY, String(w.score)); }

// ---- audio (all synthesized, lazily after first keypress) ----
let AC = null, engineNode = null, muted = false;
function ensureAudio() {
  if (AC) return;
  AC = new (window.AudioContext || window.webkitAudioContext)();
  // soft engine hum loop: low sawtooth with slow wobble
  const osc = AC.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 55;
  const lp = AC.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 220;
  const g = AC.createGain();
  g.gain.value = 0.05;
  osc.connect(lp); lp.connect(g); g.connect(AC.destination);
  osc.start();
  engineNode = g;
}
function setEngine(active) {
  if (!engineNode) return;
  engineNode.gain.setTargetAtTime(active && !muted ? 0.05 : 0, AC.currentTime, 0.1);
}
function blip(freq, dur, type, vol) {
  if (!AC || muted) return;
  const o = AC.createOscillator();
  o.type = type || 'square';
  o.frequency.value = freq;
  const g = AC.createGain();
  g.gain.setValueAtTime(vol || 0.12, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
  o.connect(g); g.connect(AC.destination);
  o.start(); o.stop(AC.currentTime + dur + 0.02);
}
function playPickup(combo) {
  const base = 330 * Math.pow(1.09, Math.min(combo, C.COMBO_MAX));
  blip(base, 0.12, 'square', 0.12);
  blip(base * 1.5, 0.1, 'square', 0.08);
}
function playCrash() {
  blip(90, 0.3, 'triangle', 0.25);
  blip(60, 0.4, 'sawtooth', 0.15);
}
input.handlers.onFirstKey = () => { ensureAudio(); };

// ---- input plumbing per frame ----
function handleInput(dt) {
  const edges = input.consumeEdges();
  const mute = input.consumeMute();
  if (mute) { muted = !muted; if (engineNode) engineNode.gain.setTargetAtTime(muted ? 0 : 0.05, AC.currentTime, 0.1); }

  if (w.state === STATE_TITLE && (edges.has('enter') || edges.has('space'))) {
    startRun(w, { seed: (Math.random() * 1e9) | 0 });
  } else if (w.state === STATE_OVER && (edges.has('enter') || edges.has('space'))) {
    saveBest();
    startRun(w, { seed: (Math.random() * 1e9) | 0 });
  }

  if (w.state !== STATE_PLAY) return;
  const p = w.player;
  const steer = (input.held('left') ? -1 : 0) + (input.held('right') ? 1 : 0);
  p.x += steer * C.STEER_SPEED * (p.speed / C.BASE_SPEED) * dt * 60;
  p.x = Math.max(-C.MAX_X, Math.min(C.MAX_X, p.x));
  if (input.held('up')) p.speed = Math.min(C.MAX_SPEED, p.speed + C.ACCEL * dt);
  else if (input.held('down')) p.speed = Math.max(C.MIN_SPEED, p.speed - C.BRAKE_ACCEL * dt);
  else p.speed += (C.BASE_SPEED - p.speed) * Math.min(1, dt * 0.8);
  setEngine(true);
}

// ---- event hooks from world pulses (audio) ----
const prevPick = { pulse: 0 }, prevCrash = { pulse: 0 };
function watchPulses() {
  if (w.pickupPulse > 0 && prevPick.pulse <= 0) playPickup(w.combo);
  if (w.crashPulse > 0 && prevCrash.pulse <= 0) playCrash();
  prevPick.pulse = w.pickupPulse || 0;
  prevCrash.pulse = w.crashPulse || 0;
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  // FPS guard: on a huge stall, skip particle work
  const bigDelta = dt > 0.035;

  handleInput(dt);
  worldStep(w, dt);
  watchPulses();
  setEngine(w.state === STATE_PLAY);

  // draw
  R.drawSky(ctx, w, w.time);
  R.drawClouds(ctx, w.time, w);
  R.drawMoon(ctx, w.time);
  R.drawSkyline(ctx, w.time, w);
  R.drawRoad(ctx, w, w.time);
  R.drawStalls(ctx, w, w.time);
  R.drawLamps(ctx, w, w.time);
  if (!bigDelta) E.drawEntities(ctx, w, w.time);
  E.drawPlayer(ctx, w, w.time);
  R.drawRain(ctx, w, w.time);
  E.drawHud(ctx, w, w.time);

  requestAnimationFrame(frame);
}

// ---- auto-shot when a ?shot= query is present ----
const q = new URLSearchParams(location.search);
if (q.get('shot')) {
  import('./shots.js').then(({ runShot }) => runShot(q.get('shot'), Number(q.get('seed') || 1)));
} else {
  requestAnimationFrame(frame);
}
