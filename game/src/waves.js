// waves.js -- MAMAK MILE: Midnight Order Run -- wave system.
// Pure helpers plus spawnWave(w, n), which stamps a typewriter banner on the
// world and sets up the boss cart for waves 4 and 8.

import { CONFIG as C } from './config.js';
import { clamp } from './config.js';

export const BOSS_NAMES = {
  4: 'SUSHI BAZAAR CART',
  8: 'THE GOLDEN NIGHT HORSE',
};

export function waveTitle(n) {
  if (BOSS_NAMES[n]) return `WAVE ${n}  //  ${BOSS_NAMES[n]}`;
  return `WAVE ${n}  //  RUSH HOUR IN LORONG RIMBA`;
}

export function waveDuration(n) {
  return clamp(15 + n * 1.6, 16, 26) + (C.BOSS_WAVES.includes(n) ? 7 : 0);
}

export function waveDensity(n) {
  return Math.min(1.0 + n * 0.14, 2.6);
}

export function spawnWave(w, n) {
  w.wave = n;
  w.waveT = 0;
  w.waveDuration = waveDuration(n);
  w.waveDensity = waveDensity(n);
  w.banner = {
    text: waveTitle(n),
    reveal: 0,               // 0..1 typewriter progress
    t: 0,
    hold: C.WAVE_BANNER_TIME,
  };
  w.spawnTimer = 1.0;        // brief breath before the first spawn
  w.boss = null;

  if (C.BOSS_WAVES.includes(n)) {
    // a giant food cart that weaves across the lanes for the whole wave
    w.boss = {
      kind: 'boss',
      x: 0,
      z: 0.16,
      w: 3.6,
      l: 3.2,
      speedFactor: 1,
      phase: w.rng.range(0, Math.PI * 2),
      amp: 2.4,              // metres either side of centre
      freq: 0.45,             // weaves per second
      alive: true,
    };
  }
}
