// config.js -- MAMAK MILE: Midnight Order Run
// Central tunables. The game is a pseudo-3D lane-dodging delivery scooter run
// through the night-market street of Pasar Gitana (stall row "Lorong Rimba").

export const CONFIG = {
  // ---- canvas / display ----
  W: 1280,
  H: 720,
  DPR_CAP: 2,
  FPS_MIN: 45,

  // ---- pseudo-3D road ----
  // The road is a strip of "segments" walked from the horizon (z = 0) toward
  // the camera (z = 1). Each segment carries a curve amount (0 = straight) and
  // a hill (y offset of the road centre at that depth).
  ROAD_SEGMENTS: 96,
  SEGMENT_LENGTH: 6,            // world units per segment
  ROAD_WIDTH: 12,               // world units across the road surface
  CAMERA_Z: 96,                 // how far ahead the camera sits (world units)
  DRAW_DISTANCE: 90,            // max segments drawn from the camera
  FOV: 0.34,                    // horizontal field-of-view coefficient
  LANES: 3,

  // ---- scooter ----
  PLAYER_X: 0,                  // current lateral position
  PLAYER_Z: 0.5,                // player's depth along the road
  STEER_SPEED: 0.042,           // lateral units per frame (fast tap steer)
  MAX_X: 4.1,                   // lateral clamp (~road half width - margin)
  SCOOTER_W: 1.5,               // collision half-width
  SCOOTER_L: 1.1,               // collision half-length (depth)

  // ---- speed ----
  BASE_SPEED: 6,                // world units per second at speed 0
  MAX_SPEED: 17,                // top speed (throttle)
  MIN_SPEED: 2.2,               // brake floor
  ACCEL: 6.2,                   // units/s^2 toward throttle target
  BRAKE_ACCEL: 11,

  // ---- lives ----
  LIVES: 3,
  INVULN_TIME: 1.5,

  // ---- waves ----
  WAVE_BANNER_TIME: 2.1,        // seconds a wave banner stays up
  TYPEWRITER_CPS: 22,           // characters per second for the banner reveal
  BOSS_WAVES: [4, 8],
  // one spawn group (density 1..4) every ~SPAWN_GAP seconds, spacing shrinks each wave
  SPAWN_GAP_BASE: 1.55,
  SPAWN_GAP_STEP: 0.13,

  // ---- entities ----
  // obstacle kinds: cart | crate | cat | puddle
  OBSTACLE_TABLE: {
    cart:   { w: 1.7, l: 2.2, speedFactor: 0.30 },
    crate:  { w: 1.3, l: 1.3, speedFactor: 0.35 },
    cat:    { w: 0.7, l: 0.9, speedFactor: 0.50 },
    puddle: { w: 2.4, l: 1.6, speedFactor: 1.00 },
  },
  // collectible kinds: rice | skewer | drink
  ORDER_TABLE: {
    rice:   { w: 0.9, l: 0.9, score: 40 },
    skewer: { w: 1.0, l: 0.9, score: 60 },
    drink:  { w: 0.9, l: 0.9, score: 80 },
  },
  COMBO_MAX: 8,
  COMBO_DECAY: 4.2,             // seconds at max before combo drops a tier
  COMBO_WINDOW: 3.0,            // seconds to grab the next order before decay starts

  // ---- rain / weather ----
  RAIN: true,
  RAIN_STREAKS: 140,

  // ---- misc timings ----
  GAME_OVER_DELAY: 1.0,

  // ---- world names / flavour ----
  CITY: 'PASAR GITANA',
  RIDER: 'NURUL',
  STALL_ROW: 'LORONG RIMBA',

  // ---- shots autopilot (see shots.js) ----
  SHOT_NAMES: ['play', 'boss', 'title', 'end'],
};

// Palette. Warm amber/coral shopfronts, deep teal night, magenta accents.
// Deliberately NO dark-purple space / neon-void look.
export const PAL = {
  skyTop:      '#0a2a3a',
  skyMid:      '#123c4a',
  skyBottom:   '#1c4a54',
  horizonGlow: '#ff9a5a',
  fogFar:      '#22404a',
  fogNear:     '#1a3a44',

  roadBase:   '#3a3f46',
  roadEdge:   '#b06a4a',
  roadDash:   '#e8d8a8',

  stallBase:   '#8c4a30',
  stallTrim:   '#3a2a20',
  awningA:     '#e8703a', // coral
  awningB:     '#f7c04a', // amber
  lampGlow:    '#ffd98a',
  lampFilament:'#ffdf9e',
  paperLamp:   '#ffce7a',

  skylineA:   '#0d2e40',
  skylineB:   '#10384a',
  windowLit:  '#ffc56a',
  moon:       '#f3e9c8',

  playerBody: '#e8623a',
  playerDark: '#5a2418',
  headlight:  '#fff3c0',
  headlightBeam:'#ffe9a8',

  rice:   '#e8e4da',
  skewer: '#e06a42',
  drink:  '#5ec8e0',

  cart:   '#7a4a2a',
  crate:  '#9a6a3a',
  cat:    '#3a3a44',
  puddle: '#2e5a6a',
};

export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeIn = (t) => t * t;
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
