// random.js -- seeded PRNG for MAMAK MILE
// mulberry32: tiny, fast, deterministic per seed. Everything that affects the
// layout of a run (road shape, spawns, lamp flicker, clouds) draws from this
// so ?shot=play&seed=7 always produces the same world.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small PRNG wrapper that also gives named helpers, so call sites read well.
export class Rng {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }
  // float in [0, 1)
  f() {
    return this.next();
  }
  // float in [lo, hi)
  range(lo, hi) {
    return lo + this.f() * (hi - lo);
  }
  // int in [lo, hi] inclusive
  int(lo, hi) {
    return Math.floor(this.range(lo, hi + 1));
  }
  // pick one of items
  pick(list) {
    return list[Math.floor(this.f() * list.length)];
  }
  // 1 in n chance
  chance(n) {
    return this.f() < 1 / n;
  }
  // gaussian-ish around centre (sum of 3 uniforms)
  around(centre, spread) {
    return centre + (this.f() + this.f() + this.f() - 1.5) * spread;
  }
}
