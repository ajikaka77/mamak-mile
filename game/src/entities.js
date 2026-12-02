// entities.js -- MAMAK MILE: Midnight Order Run -- on-road actors + HUD.
// Orders, obstacles, the boss cart, pickup bursts / crash flash, the scooter
// rider Nurul, and the HUD (score, hearts, wave, combo, speed, banners).
import { CONFIG as C, PAL, clamp, lerp } from './config.js';
import { PLAYER_Z, STATE_TITLE, STATE_OVER } from './world.js';

const W = C.W, H = C.H, HORIZON = H * 0.40, PX = 100;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeIn = (t) => t * t;

// Same projection as render.js so entities sit on the road correctly.
function proj(x, z) {
  const t = Math.max(0, Math.min(1, z));
  const c = Math.pow(t, 1.8);
  const s = 0.05 + 1.5 * Math.pow(t, 1.6);
  return { x: W / 2 + x * s * PX, y: HORIZON + c * (H - HORIZON), s };
}

// ---- local particle state (pickup bursts / crash flash) ----
let bursts = [];
let flash = 0;
let prevPick = 0, prevCrash = 0, prevPx = 0, lean = 0, displayScore = 0;

function spawnBurst(p, gained, kind) {
  const col = kind === 'rice' ? PAL.rice : kind === 'drink' ? PAL.drink : PAL.skewer;
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
    bursts.push({
      x: p.x, y: p.y, s: p.s, life: 1, max: 0.7,
      vx: Math.cos(a) * (40 + Math.random() * 60) * p.s,
      vy: Math.sin(a) * (30 + Math.random() * 50) * p.s - 40 * p.s,
      col, big: i % 3 === 0,
    });
  }
  bursts.push({ x: p.x, y: p.y, s: p.s, life: 1, max: 1.1, text: `+${gained}`, col: '#ffe9a8', vx: 0, vy: -40 * p.s, big: true });
}

export function resetFlash() {
  flash = 0;
  if (bursts.length > 40) bursts = bursts.slice(0, 40);
}

function updateParticles(w, dt) {
  if (w.pickupPulse > 0 && prevPick <= 0 && w.lastPickup) {
    const p = proj(w.lastPickup.x, w.lastPickup.z);
    spawnBurst(p, w.lastPickup.gained, w.lastPickup.kind);
  }
  if (w.crashPulse > 0 && prevCrash <= 0) flash = 0.85;
  prevPick = w.pickupPulse || 0;
  prevCrash = w.crashPulse || 0;
  flash = Math.max(0, flash - dt * 1.4);
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life -= dt / b.max;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 160 * b.s * dt;
    if (b.life <= 0) bursts.splice(i, 1);
  }
}

// ---- orders ----
function drawRice(ctx, p, t, phase) {
  const s = p.s;
  // soft glow
  const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 26 * s);
  g.addColorStop(0, 'rgba(232,228,218,0.35)');
  g.addColorStop(1, 'rgba(232,228,218,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 26 * s, 0, 7); ctx.fill();
  // steamed rice bundle (leaf wrap + white mound)
  ctx.fillStyle = '#4e7a4a';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 9 * s, 7 * s, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = PAL.rice;
  ctx.beginPath();
  ctx.ellipse(p.x - 1 * s, p.y - 4 * s, 6 * s, 5 * s, 0, 0, 7);
  ctx.fill();
  // steam puffs rising
  for (let k = 0; k < 3; k++) {
    const a = (t * 1.6 + k * 0.7 + phase) % 1;
    const sx = p.x + Math.sin(a * 9) * 4 * s;
    const sy = p.y - 12 * s - a * 22 * s;
    ctx.fillStyle = `rgba(240,240,230,${0.35 * (1 - a)})`;
    ctx.beginPath(); ctx.arc(sx, sy, 3.5 * s, 0, 7); ctx.fill();
  }
}

function drawSkewer(ctx, p, t) {
  const s = p.s;
  const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 24 * s);
  g.addColorStop(0, 'rgba(224,106,66,0.32)');
  g.addColorStop(1, 'rgba(224,106,66,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 24 * s, 0, 7); ctx.fill();
  // two skewer sticks crossing
  ctx.strokeStyle = '#c9a05a';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(p.x - 9 * s, p.y + 7 * s);
  ctx.lineTo(p.x + 8 * s, p.y - 6 * s);
  ctx.moveTo(p.x + 9 * s, p.y + 7 * s);
  ctx.lineTo(p.x - 8 * s, p.y - 6 * s);
  ctx.stroke();
  // meat cubes
  ctx.fillStyle = PAL.skewer;
  for (let k = 0; k < 4; k++) {
    const bx = p.x - 5 * s + k * 3.2 * s;
    const by = p.y - 2 * s + (k % 2) * 2 * s;
    ctx.fillRect(bx, by, 4 * s, 3.6 * s);
  }
  ctx.fillStyle = 'rgba(255,220,160,0.5)';
  ctx.fillRect(p.x - 5 * s, p.y - 2.4 * s, 2 * s, 2 * s);
}

function drawDrink(ctx, p, t) {
  const s = p.s;
  const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 22 * s);
  g.addColorStop(0, 'rgba(94,200,224,0.32)');
  g.addColorStop(1, 'rgba(94,200,224,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 22 * s, 0, 7); ctx.fill();
  // iced drink cup with straw
  ctx.fillStyle = PAL.drink;
  ctx.fillRect(p.x - 4.5 * s, p.y - 8 * s, 9 * s, 12 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(p.x - 4.5 * s, p.y - 8 * s, 9 * s, 3 * s);
  ctx.strokeStyle = '#e8703a';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(p.x + 2 * s, p.y - 8 * s);
  ctx.lineTo(p.x + 5 * s, p.y - 13 * s);
  ctx.stroke();
  // ice cubes
  ctx.fillStyle = 'rgba(210,245,255,0.7)';
  ctx.fillRect(p.x - 3 * s, p.y - 1 * s, 3 * s, 3 * s);
  ctx.fillRect(p.x + 1 * s, p.y - 3 * s, 3 * s, 3 * s);
}

// ---- obstacles ----
function drawCart(ctx, p) {
  const s = p.s;
  ctx.fillStyle = PAL.cart;
  ctx.fillRect(p.x - 10 * s, p.y - 8 * s, 20 * s, 12 * s);
  ctx.fillStyle = '#5a3620';
  ctx.fillRect(p.x - 10 * s, p.y + 4 * s, 20 * s, 3 * s);
  // wheels
  ctx.fillStyle = '#2c1c14';
  ctx.beginPath(); ctx.arc(p.x - 6 * s, p.y + 7 * s, 3 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 6 * s, p.y + 7 * s, 3 * s, 0, 7); ctx.fill();
  // striped canopy
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = k % 2 === 0 ? PAL.awningA : PAL.awningB;
    ctx.beginPath();
    ctx.moveTo(p.x - 10 * s + k * 5 * s, p.y - 8 * s);
    ctx.lineTo(p.x - 5 * s + k * 5 * s, p.y - 8 * s);
    ctx.lineTo(p.x - 5 * s + k * 5 * s + 2.5 * s, p.y - 14 * s);
    ctx.lineTo(p.x - 10 * s + k * 5 * s + 2.5 * s, p.y - 14 * s);
    ctx.closePath();
    ctx.fill();
  }
  // goods
  ctx.fillStyle = '#e8c06a';
  ctx.fillRect(p.x - 6 * s, p.y - 6 * s, 4 * s, 3 * s);
  ctx.fillRect(p.x + 2 * s, p.y - 6 * s, 4 * s, 3 * s);
}

function drawCrate(ctx, p) {
  const s = p.s;
  ctx.fillStyle = PAL.crate;
  ctx.fillRect(p.x - 6.5 * s, p.y - 7 * s, 13 * s, 11 * s);
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 1.2 * s;
  ctx.strokeRect(p.x - 6.5 * s, p.y - 7 * s, 13 * s, 11 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - 6.5 * s, p.y - 7 * s); ctx.lineTo(p.x + 6.5 * s, p.y + 4 * s);
  ctx.moveTo(p.x + 6.5 * s, p.y - 7 * s); ctx.lineTo(p.x - 6.5 * s, p.y + 4 * s);
  ctx.stroke();
}

function drawCat(ctx, p, t) {
  const s = p.s;
  // body
  ctx.fillStyle = PAL.cat;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 7 * s, 5 * s, 0, 0, 7);
  ctx.fill();
  // head + ears
  ctx.beginPath(); ctx.arc(p.x + 6 * s, p.y - 2 * s, 3.5 * s, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p.x + 4 * s, p.y - 5 * s);
  ctx.lineTo(p.x + 5.5 * s, p.y - 8 * s);
  ctx.lineTo(p.x + 7 * s, p.y - 5 * s);
  ctx.fill();
  // glowing eyes
  const blink = Math.sin(t * 3 + p.x) > 0.85 ? 0.2 : 1;
  ctx.fillStyle = `rgba(120,255,170,${0.9 * blink})`;
  ctx.beginPath(); ctx.arc(p.x + 5 * s, p.y - 2.5 * s, 1.2 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 7.5 * s, p.y - 2.5 * s, 1.2 * s, 0, 7); ctx.fill();
  // tail
  ctx.strokeStyle = PAL.cat;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(p.x - 7 * s, p.y);
  ctx.quadraticCurveTo(p.x - 11 * s, p.y - 3 * s, p.x - 10 * s, p.y - 8 * s);
  ctx.stroke();
}

function drawPuddle(ctx, p, t) {
  const s = p.s;
  const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 16 * s);
  g.addColorStop(0, 'rgba(30,70,85,0.85)');
  g.addColorStop(1, 'rgba(30,70,85,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, 16 * s, 9 * s, 0, 0, 7); ctx.fill();
  // oily sheen highlights
  ctx.fillStyle = 'rgba(120,180,200,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x - 4 * s, p.y - 2 * s, 4 * s, 2 * s, 0, 0, 7); ctx.fill();
}

// boss: giant food cart with a lantern string
function drawBoss(ctx, b, t) {
  const p = proj(b.x, b.z);
  const s = p.s * 2.6;
  // big cart body
  ctx.fillStyle = '#8a3a22';
  ctx.fillRect(p.x - 26 * s, p.y - 16 * s, 52 * s, 26 * s);
  ctx.fillStyle = '#5e2a18';
  ctx.fillRect(p.x - 26 * s, p.y + 10 * s, 52 * s, 6 * s);
  // wheels
  ctx.fillStyle = '#241610';
  ctx.beginPath(); ctx.arc(p.x - 14 * s, p.y + 16 * s, 6 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 14 * s, p.y + 16 * s, 6 * s, 0, 7); ctx.fill();
  // striped canopy (wide)
  for (let k = 0; k < 8; k++) {
    ctx.fillStyle = k % 2 === 0 ? PAL.awningA : PAL.awningB;
    ctx.fillRect(p.x - 26 * s + k * 6.5 * s, p.y - 26 * s, 6.5 * s, 10 * s);
  }
  // lantern string along the canopy
  for (let k = 0; k < 6; k++) {
    const lx = p.x - 22 * s + k * 9 * s;
    const ly = p.y - 16 * s;
    const fl = 0.6 + 0.4 * Math.sin(t * 7 + k * 1.7);
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 10 * s);
    g.addColorStop(0, `rgba(255,222,154,${0.7 * fl})`);
    g.addColorStop(1, 'rgba(255,222,154,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, 10 * s, 0, 7); ctx.fill();
    ctx.fillStyle = PAL.paperLamp;
    ctx.beginPath(); ctx.arc(lx, ly, 2.6 * s, 0, 7); ctx.fill();
  }
  // glowing food mound
  ctx.fillStyle = '#f0a050';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - 8 * s, 16 * s, 8 * s, 0, 0, 7); ctx.fill();
}

// ---- master draw: every order, obstacle and the boss, depth-sorted far -> near ----
export function drawEntities(ctx, w, t) {
  const items = [];
  for (const o of w.orders) items.push({ z: o.z, draw: () => drawOrder(ctx, o, t) });
  for (const o of w.obstacles) items.push({ z: o.z, draw: () => drawObstacle(ctx, o, t) });
  if (w.boss) items.push({ z: w.boss.z, draw: () => drawBoss(ctx, w.boss, t) });
  items.sort((a, b) => a.z - b.z);
  for (const it of items) it.draw();
  updateParticles(w, 1 / 30);
  // bursts above everything
  for (const b of bursts) {
    const a = Math.max(0, Math.min(1, b.life));
    ctx.globalAlpha = a;
    if (b.text) {
      ctx.font = `bold ${Math.round(15 * b.s)}px system-ui, sans-serif`;
      ctx.fillStyle = b.col;
      ctx.textAlign = 'center';
      ctx.fillText(b.text, b.x, b.y);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.arc(b.x, b.y, (b.big ? 3.5 : 2) * b.s, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,120,90,${flash * 0.4})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawOrder(ctx, o, t) {
  const p = proj(o.x, o.z);
  const q = { ...p, s: p.s * 2.0 };
  if (o.kind === 'rice') drawRice(ctx, q, t, o.steamPhase || 0);
  else if (o.kind === 'skewer') drawSkewer(ctx, q, t);
  else drawDrink(ctx, q, t);
}

function drawObstacle(ctx, o, t) {
  const p = proj(o.x, o.z);
  const q = { ...p, s: p.s * 2.0 };
  if (o.kind === 'cart') drawCart(ctx, q);
  else if (o.kind === 'crate') drawCrate(ctx, q);
  else if (o.kind === 'cat') drawCat(ctx, q, t);
  else drawPuddle(ctx, q, t);
}

// ---- the rider: Nurul on her scooter, easing into the steering lean ----
export function drawPlayer(ctx, w, t) {
  const p = proj(w.player ? w.player.x : 0, PLAYER_Z);
  const s = p.s * 3.0;
  const steer = clamp(w.steerLean !== undefined ? w.steerLean : 0, -1, 1);
  lean = lerp(lean, steer, 0.15);
  // invulnerable blink
  if (w.invuln > 0 && Math.floor(t * 10) % 2 === 0) return;
  // headlight cone on the road ahead
  const cone = ctx.createRadialGradient(p.x, p.y - 20 * s, 4, p.x, p.y - 20 * s, 90 * s);
  cone.addColorStop(0, 'rgba(255,232,180,0.30)');
  cone.addColorStop(1, 'rgba(255,232,180,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 22 * s);
  ctx.lineTo(p.x - 55 * s, p.y + 42 * s);
  ctx.lineTo(p.x + 55 * s, p.y + 42 * s);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(lean * 0.16);
  // wheels
  ctx.fillStyle = '#1a1210';
  ctx.beginPath(); ctx.ellipse(0, -4 * s, 6 * s, 9 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -26 * s, 5 * s, 8 * s, 0, 0, 7); ctx.fill();
  // scooter body
  ctx.fillStyle = '#d8486b';
  ctx.beginPath();
  ctx.moveTo(-7 * s, -6 * s); ctx.quadraticCurveTo(0, -2 * s, 7 * s, -6 * s);
  ctx.lineTo(5 * s, -24 * s); ctx.lineTo(-5 * s, -24 * s);
  ctx.closePath(); ctx.fill();
  // handlebar + lamp
  ctx.strokeStyle = '#2a2020'; ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.moveTo(4 * s, -24 * s); ctx.lineTo(10 * s, -30 * s); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(10 * s, -30 * s, 2.6 * s, 0, 7); ctx.fill();
  // rider: teal kurt, coral dupatta, helmet
  ctx.fillStyle = '#2e8f8f';
  ctx.beginPath(); ctx.ellipse(0, -38 * s, 7 * s, 10 * s, lean * 0.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#f27457';
  ctx.beginPath();
  ctx.moveTo(2 * s, -46 * s); ctx.quadraticCurveTo(14 * s, -36 * s, 10 * s, -20 * s);
  ctx.lineTo(4 * s, -30 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4c04c';
  ctx.beginPath(); ctx.arc(0, -52 * s, 6.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a2020';
  ctx.fillRect(-6.5 * s, -54 * s, 13 * s, 3 * s);
  ctx.restore();
}

// ---- HUD: score top, hearts top-right, wave top-center, combo, speed, screens ----
export function drawHud(ctx, w, t) {
  displayScore = Math.abs(displayScore - w.score) < 1 ? w.score : lerp(displayScore, w.score, 0.14);
  // SCORE — top center, eased ticker
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(255,190,80,0.55)'; ctx.shadowBlur = 12;
  ctx.fillText(`SCORE ${Math.round(displayScore).toLocaleString('en-US')}`, W / 2, 40);
  ctx.shadowBlur = 0;
  // WAVE — under the score
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8d0';
  ctx.fillText(`WAVE ${w.wave}`, W / 2, 64);
  // LIVES — hearts top-right corner
  ctx.textAlign = 'right';
  for (let i = 0; i < C.LIVES; i++) {
    const hx = W - 26 - i * 30;
    const alive = i < w.lives;
    ctx.fillStyle = alive ? '#f27457' : 'rgba(255,255,255,0.16)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('♥', hx, 42);
  }
  // COMBO — right, under hearts
  if (w.combo > 1) {
    const frac = clamp(w.comboTimer / C.COMBO_WINDOW, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(W - 116, 58, 90, 8);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(W - 116, 58, 90 * frac, 8);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(`COMBO x${w.combo}`, W - 116, 80);
  }
  // SPEED — bottom-left corner
  ctx.textAlign = 'left';
  const kmh = Math.round((w.player.speed || C.BASE_SPEED) * 14);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,233,168,0.75)';
  ctx.fillText(`${kmh} KM/H`, 20, H - 18);
  // WAVE BANNER — typewriter reveal, center
  if (w.banner && w.state === 'PLAY' && w.banner.t < w.banner.hold) {
    const shown = w.banner.text.slice(0, Math.ceil(w.banner.text.length * (w.banner.reveal || 0)));
    const fade = w.banner.t > w.banner.hold - 0.6 ? clamp((w.banner.hold - w.banner.t) / 0.6, 0, 1) : 1;
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = 'rgba(255,170,60,0.6)'; ctx.shadowBlur = 14;
    ctx.fillText(shown + ((Math.floor(t * 3) % 2 && w.banner.reveal < 1) ? '▌' : ''), W / 2, H * 0.30);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  // TITLE SCREEN
  if (w.state === STATE_TITLE) {
    ctx.fillStyle = 'rgba(10,14,20,0.55)';
    ctx.fillRect(0, H * 0.18, W, H * 0.34);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffce6b';
    ctx.shadowColor = 'rgba(255,150,50,0.7)'; ctx.shadowBlur = 24;
    ctx.fillText('MAMAK MILE', W / 2, H * 0.30);
    ctx.shadowBlur = 0;
    ctx.font = 'italic 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Midnight Order Run', W / 2, H * 0.36);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#9fd8d0';
    ctx.fillText('Pasar Gitana night market — deliver every order, dodge the lane', W / 2, H * 0.42);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.globalAlpha = pulse;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PRESS ENTER', W / 2, H * 0.49);
    ctx.globalAlpha = 1;
  }
  // GAME OVER — final score, big
  if (w.state === STATE_OVER) {
    ctx.fillStyle = 'rgba(8,10,16,0.66)';
    ctx.fillRect(0, H * 0.20, W, H * 0.36);
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillStyle = '#f27457';
    ctx.fillText('GAME OVER', W / 2, H * 0.30);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`FINAL SCORE ${Math.round(w.score).toLocaleString('en-US')}`, W / 2, H * 0.38);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#9fd8d0';
    ctx.fillText(`BEST ${Math.round(w.bestScore || w.score).toLocaleString('en-US')}   ·   WAVE ${w.wave}`, W / 2, H * 0.44);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.globalAlpha = pulse;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PRESS ENTER TO RIDE AGAIN', W / 2, H * 0.51);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'left';
}
