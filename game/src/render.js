// render.js -- MAMAK MILE: Midnight Order Run -- world/environment layer.
// Deep-teal night sky over a warm, wet night-market street: parallax skyline,
// projected pseudo-3D road, striped-awning stalls, paper-lamp strings, rain.
import { CONFIG as C, PAL, clamp, lerp } from './config.js';

const W = C.W, H = C.H;
const HORIZON = H * 0.40;
const PX = 100;            // pixels per world metre at scale 1

export const SCREEN_TITLE = 'TITLE';
export const SCREEN_PLAY = 'PLAY';
export const SCREEN_OVER = 'OVER';

// ---- projection: world (x metres, z depth 0=horizon..1=camera) -> screen ----
// Shared shape with entities.js so actors sit exactly on the road.
export function proj(x, z) {
  const t = clamp(z, 0, 1);
  const c = Math.pow(t, 1.8);            // compression near the horizon
  const s = 0.05 + 1.5 * Math.pow(t, 1.6);
  return { x: W / 2 + x * s * PX, y: HORIZON + c * (H - HORIZON), s };
}
const roadHalf = (t) => (C.ROAD_WIDTH / 2) * (0.05 + 1.5 * Math.pow(clamp(t, 0, 1), 1.6)) * PX;

// pre-rendered static gradients (built once)
let skyGrad = null, glowGrad = null, fogGrad = null;
function ensureGradients(ctx) {
  if (skyGrad) return;
  skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON);
  skyGrad.addColorStop(0, PAL.skyTop);
  skyGrad.addColorStop(0.62, PAL.skyMid);
  skyGrad.addColorStop(1, PAL.horizonGlow);
  glowGrad = ctx.createRadialGradient(W / 2, HORIZON, 10, W / 2, HORIZON, 430);
  glowGrad.addColorStop(0, 'rgba(255,154,90,0.34)');
  glowGrad.addColorStop(1, 'rgba(255,154,90,0)');
  fogGrad = ctx.createLinearGradient(0, HORIZON - 30, 0, HORIZON + 190);
  fogGrad.addColorStop(0, 'rgba(36,84,100,0.55)');
  fogGrad.addColorStop(1, 'rgba(36,84,100,0)');
}

export function drawSky(ctx) {
  ensureGradients(ctx);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, HORIZON + 1);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, HORIZON + 1);
  // wet asphalt ground base (the road paints over it)
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, '#24505c');
  g.addColorStop(1, '#17333c');
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
}

export function drawMoon(ctx, t) {
  const mx = W * 0.78, my = H * 0.15;
  const g = ctx.createRadialGradient(mx, my, 4, mx, my, 110);
  g.addColorStop(0, 'rgba(243,233,200,0.9)');
  g.addColorStop(0.22, 'rgba(243,233,200,0.28)');
  g.addColorStop(1, 'rgba(243,233,200,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(mx, my, 110, 0, 7); ctx.fill();
  ctx.fillStyle = PAL.moon;
  ctx.beginPath(); ctx.arc(mx, my, 26, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(210,196,164,0.55)';
  ctx.beginPath(); ctx.arc(mx - 9, my - 4, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 8, my + 7, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 2, my + 10, 3, 0, 7); ctx.fill();
}

export function drawClouds(ctx, t, w) {
  for (let i = 0; i < 5; i++) {
    const speed = 7 + i * 4;
    const baseX = ((w.seed * 137 * (i + 3)) % 1400) - 150;
    const x = ((baseX + t * speed) % (W + 340)) - 170;
    const y = H * (0.06 + 0.045 * i) + 12 * Math.sin(t * 0.18 + i * 2.1);
    ctx.fillStyle = `rgba(16,36,48,${0.40 - i * 0.05})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 92 + i * 20, 22 + i * 4, 0, 0, 7);
    ctx.ellipse(x + 55, y - 9, 55, 17, 0, 0, 7);
    ctx.fill();
  }
}

// Two parallax skyline rows whose buildings RISE from the horizon (warm windows).
export function drawSkyline(ctx, t, w) {
  const sway = (w.road && w.road.offset ? w.road.offset[Math.floor(w.road.length / 2)] || 0 : 0) * 260;
  const layers = [
    { base: HORIZON + 1, col: PAL.skylineA, win: 0.30, par: 0.25, seed: 11, hMax: 128, step: 64 },
    { base: HORIZON + 3, col: PAL.skylineB, win: 0.55, par: 0.55, seed: 29, hMax: 84, step: 52 },
  ];
  for (const L of layers) {
    const off = ((w.distance || 0) * L.par + sway * L.par) % L.step;
    ctx.fillStyle = L.col;
    for (let i = -1; i * L.step < W + L.step * 2; i++) {
      const idx = i + Math.floor((w.distance || 0) * L.par / L.step) + L.seed;
      const bw = 30 + ((idx * 37) % 34);
      const bh = 26 + ((idx * 61) % (L.hMax - 26));
      const x = i * L.step - off;
      ctx.fillRect(x, L.base - bh, bw, bh);
      // rooftop water tank on some
      if ((idx * 13) % 5 === 0) ctx.fillRect(x + bw * 0.3, L.base - bh - 8, 10, 8);
      // warm lit windows, occasional flicker
      const rows = Math.floor(bh / 16), cols = Math.floor(bw / 14);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((idx * 31 + r * 17 + c * 7) % 4 === 0) continue;   // some dark windows
          const flick = Math.sin(t * 3.1 + idx * 7.3 + r * 2.1 + c) > -0.35 ? 1 : 0.3;
          ctx.fillStyle = `rgba(255,197,106,${L.win * flick})`;
          ctx.fillRect(x + 5 + c * 14, L.base - bh + 5 + r * 16, 5, 7);
        }
      }
      ctx.fillStyle = L.col;
    }
  }
}

// ---------------------------------------------------------------------------
// Road
// ---------------------------------------------------------------------------

export function drawRoad(ctx, w, t) {
  const STEPS = 64;
  // sample the road's centreline far -> near; camera follows the rider laterally
  const camX = w.player ? w.player.x * 0.42 : 0;
  const ring = [];
  for (let i = STEPS; i >= 0; i--) {
    const z = i / STEPS;                      // 1 = horizon first? build far->near
    const zz = z * 1.0;                       // 0..1, 0 horizon, 1 camera
    const idx = Math.floor((1 - zz) * (w.road.length - 1));
    const off = w.road.offset[idx] || 0;
    const p = proj(off, zz);
    ring.push({ x: p.x - camX * p.s * PX, y: p.y, s: p.s, z: zz });
  }
  const half = ring.map(p => roadHalf(p.z));
  // asphalt band, far -> near, alternating subtle shades for motion feel
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    const shade = (i + Math.floor((w.distance || 0) * 2)) % 6 < 3 ? '#333a42' : '#3a4149';
    ctx.beginPath();
    ctx.moveTo(a.x - half[i], a.y); ctx.lineTo(a.x + half[i], a.y);
    ctx.lineTo(b.x + half[i + 1], b.y); ctx.lineTo(b.x - half[i + 1], b.y);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.fill();
  }
  // rumble strips (amber near-curb + teal inner edge), drawn as short quads
  for (let i = 0; i < ring.length - 1; i += 2) {
    const a = ring[i], b = ring[i + 1];
    const colA = (i + Math.floor((w.distance || 0) * 2)) % 4 < 2 ? PAL.roadEdge : '#e8c07a';
    const colB = (i + Math.floor((w.distance || 0) * 2)) % 4 < 2 ? '#3a9a9a' : '#2c7a7a';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(a.x + side * half[i], a.y);
      ctx.lineTo(a.x + side * (half[i] + 7 * a.s), a.y);
      ctx.lineTo(b.x + side * (half[i + 1] + 7 * b.s), b.y);
      ctx.lineTo(b.x + side * half[i + 1], b.y);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? colA : colB;
      ctx.fill();
    }
  }
  // centre dashes: short quads every other step
  for (let i = 0; i < ring.length - 1; i += 4) {
    const a = ring[i], b = ring[i + 2] || ring[i + 1];
    if (!b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x - 2.2 * a.s, a.y); ctx.lineTo(a.x + 2.2 * a.s, a.y);
    ctx.lineTo(b.x + 2.2 * b.s, b.y); ctx.lineTo(b.x - 2.2 * b.s, b.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(232,216,168,0.8)';
    ctx.fill();
  }
  // wet-road reflections: vertical warm streaks under the lamp strings
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const z = 0.18 + (i / 8) * 0.72;
    const p = proj(0, z);
    const refl = ctx.createLinearGradient(0, p.y, 0, Math.min(H, p.y + 120 * p.s));
    refl.addColorStop(0, `rgba(255,200,120,${0.10 * p.s})`);
    refl.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(p.x - 26 * p.s, p.y, 52 * p.s, 120 * p.s);
  }
  ctx.globalCompositeOperation = 'source-over';
  // fog: fade the far road into the sky glow
  ensureGradients(ctx);
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, HORIZON - 30, W, 150);
}

// Roadside stalls, projected on both sides with depth-scaled size.
export function drawStalls(ctx, w, t) {
  for (let k = 0; k < 12; k++) {
    const z = 0.16 + ((k * 0.41 + Math.floor((w.distance || 0) / 6) * 0.13) % 0.8);
    const side = k % 2 === 0 ? -1 : 1;
    const idx = Math.floor((1 - z) * (w.road.length - 1));
    const off = w.road.offset[idx] || 0;
    const p = proj(off + side * (C.ROAD_WIDTH / 2 + 2.6), z);
    const s = p.s * 1.9;
    if (p.x < -140 || p.x > W + 140) continue;
    const sw = 64 * s, sh = 62 * s, by = p.y;
    const fade = clamp((1 - z) * 1.6 - 0.15, 0.15, 1);
    ctx.globalAlpha = fade;
    // stall body
    ctx.fillStyle = PAL.stallBase;
    ctx.fillRect(p.x - sw / 2, by - sh, sw, sh);
    // glowing counter (warm light spills)
    ctx.fillStyle = 'rgba(255,214,138,0.75)';
    ctx.fillRect(p.x - sw / 2 + 4 * s, by - 26 * s, sw - 8 * s, 16 * s);
    // goods silhouettes
    ctx.fillStyle = '#d98850';
    ctx.fillRect(p.x - sw / 2 + 8 * s, by - 32 * s, 12 * s, 7 * s);
    ctx.fillRect(p.x - sw / 2 + 26 * s, by - 34 * s, 12 * s, 9 * s);
    // striped awning with scalloped edge
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? PAL.awningA : PAL.awningB;
      const ax = p.x - sw / 2 + (i * sw) / 7;
      ctx.beginPath();
      ctx.moveTo(ax, by - sh);
      ctx.lineTo(ax + sw / 7, by - sh);
      ctx.lineTo(ax + sw / 7, by - sh - 14 * s + 5 * s * Math.cos(i * 2.2));
      ctx.lineTo(ax, by - sh - 14 * s + 5 * s * Math.cos(i * 2.2 + 2.2));
      ctx.closePath();
      ctx.fill();
    }
    // glow puddle spilling toward the road
    const gg = ctx.createRadialGradient(p.x - side * sw * 0.5, by, 2, p.x - side * sw * 0.5, by, 60 * s);
    gg.addColorStop(0, `rgba(255,214,138,${0.30 * fade})`);
    gg.addColorStop(1, 'rgba(255,214,138,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(p.x - side * sw * 0.5, by, 60 * s, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// Strings of glowing paper lamps strung across the road, eased flicker.
export function drawLamps(ctx, w, t) {
  const STEPS = 64;
  const camX = w.player ? w.player.x * 0.42 : 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) {
    const z = 0.20 + ((k * 0.37 + Math.floor((w.distance || 0) / 9) * 0.17) % 0.72);
    const idx = Math.floor((1 - z) * (w.road.length - 1));
    const off = w.road.offset[idx] || 0;
    const p = proj(off, z);
    const cx = p.x - camX * p.s * PX;
    const halfw = roadHalf(z) + 26 * p.s;
    const sag = 18 * p.s;
    // catenary of tiny glow dots
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const lx = cx - halfw + u * 2 * halfw;
      const ly = p.y - 60 * p.s + Math.sin(u * Math.PI) * sag * -1 - 8 * Math.sin(t * 2 + k);
      const fl = 0.55 + 0.45 * Math.sin(t * 6 + k * 1.7 + i * 0.9);
      const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16 * p.s);
      g.addColorStop(0, `rgba(255,222,154,${0.55 * fl * p.s})`);
      g.addColorStop(1, 'rgba(255,222,154,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(lx, ly, 16 * p.s, 0, 7); ctx.fill();
      ctx.fillStyle = PAL.paperLamp;
      ctx.beginPath(); ctx.arc(lx, ly, 2.6 * p.s, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// Rain streaks + splash particles (cheap, culled when the frame is slow).
export function drawRain(ctx, w, t) {
  if (!C.RAIN) return;
  ctx.strokeStyle = 'rgba(190,220,235,0.35)';
  ctx.lineWidth = 1.1;
  const n = C.RAIN_STREAKS;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const sx = (i * 97 + w.seed * 53) % W;
    const sy = ((i * 211 + t * (430 + (i % 7) * 55)) % (H + 60)) - 30;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 7, sy + 17);
  }
  ctx.stroke();
  // splashes along the bottom
  ctx.fillStyle = 'rgba(200,230,240,0.28)';
  for (let i = 0; i < 26; i++) {
    const sx = (i * 173 + w.seed * 31) % W;
    const ph = (t * 2.4 + i * 0.37) % 1;
    ctx.beginPath();
    ctx.ellipse(sx, H - 8 - ph * 6, 3 + ph * 7, 1.6 + ph * 2, 0, 0, 7);
    ctx.fill();
  }
}
