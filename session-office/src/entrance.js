// The reception's entrance in the front wall: a doorway 8 tiles wide (128 x 32 px), drawn over the wooden front wall
// (row 0 its outline, 1-7 its top seen from above, 8 a shadow, 9-29 its face, 30-31 its foot) and see-through where
// the wall should show. Each design keeps its doors at door proportions in the middle (the face is only 21 px high, so
// leaves much wider than 16 px read as a cabinet) and dresses the wall either side.
//   0  glass and bronze (the office's): glass doors and side lights in dark bronze, the lit lobby and its green runner
//      seen through them, a bronze canopy with downlights, concrete planters
//   1  walnut and stone: walnut panelled doors in a limestone doorcase, coach lanterns, box balls in lead pots
//   2  stone arch: mahogany plank doors with iron straps and ring pulls under a sandstone arch, ivy, iron lanterns
//   3  walnut and oak: walnut plank doors with brass bar pulls, frosted side lights, an oak frame and canopy, grasses
//   4  green and cream: green panelled doors with brass, a cream doorcase with a pediment, bay trees, lanterns
// The layout editor has all five (SO_DOORS_8, SO_DOORS_8_1 .. _4); the floor plan places the first.
const hex = (s) => { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const noise = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 128, H = 32;

function canvas(w = W, h = H) {
  const rgba = Buffer.alloc(w * h * 4);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const set = (x, y, c, a = 255) => {
    x = Math.round(x); y = Math.round(y);
    if (!inside(x, y)) return;
    const i = (y * w + x) * 4;
    rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2]; rgba[i + 3] = a;
  };
  /** `c` at opacity a (0..255) over what is there already. */
  const blend = (x, y, c, a) => {
    x = Math.round(x); y = Math.round(y);
    if (!inside(x, y) || a <= 0) return;
    const i = (y * w + x) * 4, ea = rgba[i + 3] / 255, na = a / 255, oa = na + ea * (1 - na);
    for (let k = 0; k < 3; k++) rgba[i + k] = Math.round((c[k] * na + rgba[i + k] * ea * (1 - na)) / oa);
    rgba[i + 3] = Math.round(oa * 255);
  };
  const rect = (x, y, ww, hh, c, a) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) set(i, j, c, a); };
  return { w, h, rgba, set, blend, rect };
}

// ── shared pieces ──────────────────────────────────────────────

const LAMP_GLOW = hex('#ffd690');
const BRASS_L = hex('#f3d685'), BRASS = hex('#ddb550'), BRASS_D = hex('#9c7428');

/** Warm light from a lamp at cx, cy fading out over r px (drawn before the lamp). */
function glow(cv, cx, cy, r, maxA = 60, c = LAMP_GLOW) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = Math.hypot(x - cx, (y - cy) * 1.15);
    if (d < r) cv.blend(x, y, c, maxA * (1 - d / r) ** 2);
  }
}

/** A light falling from a downlight at cx, y0: a soft cone `len` rows long. */
function cone(cv, cx, y0, len, maxA = 45, spread = 0.45) {
  for (let dy = 1; dy <= len; dy++) {
    const half = 1 + dy * spread, a = maxA * (1 - dy / (len + 1));
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
      const edge = Math.max(0, 1 - Math.abs(x - cx) / (half + 0.5));
      cv.blend(x, y0 + dy, LAMP_GLOW, a * edge);
    }
  }
}

/** A coach lantern on the wall, 7 x 11, top left at x, y (iron, or brass trim). */
function lantern(cv, x, y, { trim = null } = {}) {
  const K = hex('#1c1917'), KH = hex('#4f4943'), G = hex('#ffd77e'), WC = hex('#fff6da'), g = hex('#e7a54c');
  const T = trim ?? K;
  glow(cv, x + 3, y + 5.5, 10, 62);
  const rows = [
    '...T...',
    '..KKK..',
    '.KKKKK.',
    'HTTTTTT',
    '.KgGgK.',
    '.KGWGK.',
    '.KGWGK.',
    '.KgGgK.',
    '.KTTTK.',
    '..KKK..',
    '...K...',
  ];
  const col = { K, H: KH, T, G, W: WC, g };
  rows.forEach((r, dy) => [...r].forEach((ch, dx) => { if (ch !== '.') cv.set(x + dx, y + dy, col[ch]); }));
}

/** A clipped ball of box on a short stem in a pot, centred on cx (pot rows 23-29). */
function topiary(cv, cx, { pot = 'stone', cy = 16, r = 6.4, stem = 2 } = {}) {
  const P = pot === 'black'
    ? [hex('#4a4a52'), hex('#2c2c31'), hex('#1b1b1f'), hex('#0f0f12')]
    : pot === 'lead'
      ? [hex('#8e949a'), hex('#6c7278'), hex('#50555b'), hex('#33373b')]
      : [hex('#e6dcc6'), hex('#cbbd9f'), hex('#a8997a'), hex('#6f6450')];
  // the pot: a rim, then tapering
  for (let y = 23; y <= 29; y++) {
    const half = y === 23 ? 6 : y === 24 ? 5 : 5 - Math.floor((y - 24) / 3);
    for (let x = cx - half; x < cx + half; x++) {
      const t = (x - (cx - half)) / (2 * half);
      cv.set(x, y, y === 23 ? P[0] : y === 29 ? P[3] : t < 0.25 ? P[0] : t > 0.75 ? P[2] : P[1]);
    }
    cv.set(cx - half, y, P[3]); cv.set(cx + half - 1, y, P[3]);
  }
  // the stem
  for (let y = Math.round(cy + r) - 1; y < 23; y++) { cv.set(cx - 1, y, hex('#5a3b22')); cv.set(cx, y, hex('#3e2716')); }
  // the ball, lit from the upper left, leafy
  const G = [hex('#1d3a1a'), hex('#2c5427'), hex('#3d7033'), hex('#558c40'), hex('#7cb25a')];
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - 0.5 - r); x <= cx - 0.5 + r; x++) {
    const dx = x - (cx - 0.5), dy = y - cy, d = Math.hypot(dx, dy);
    if (d > r) continue;
    const light = (-dx * 0.55 - dy * 0.75) / r + (noise(x * 3, y * 5) - 0.5) * 0.9;
    let k = light > 0.75 ? 4 : light > 0.25 ? 3 : light > -0.3 ? 2 : light > -0.8 ? 1 : 0;
    if (d > r - 1) k = Math.min(k, 1);
    cv.set(x, y, G[k]);
  }
  void stem;
}

/** A tall black planter of ornamental grass centred on cx. */
function grassPlanter(cv, cx, seed) {
  const rand = rng(seed);
  const B = [hex('#4b4b52'), hex('#2d2d33'), hex('#1c1c21'), hex('#0f0f12')];
  for (let y = 20; y <= 29; y++) for (let x = cx - 6; x < cx + 6; x++) {
    cv.set(x, y, y === 20 ? B[0] : x === cx - 6 ? B[0] : x === cx + 5 ? B[3] : y === 29 ? B[3] : B[1 + ((x + y) % 7 === 0 ? 1 : 0)]);
  }
  const GR = [hex('#5b7a2c'), hex('#7a9a3c'), hex('#9fbb55'), hex('#c8d77c')];
  for (let i = 0; i < 22; i++) {
    const x0 = cx - 5 + rand() * 10, h = 6 + Math.floor(rand() * 9), lean = (rand() - 0.5) * 1.6 + (x0 - cx) * 0.12;
    const c = GR[Math.floor(rand() * GR.length)];
    for (let t = 0; t < h; t++) cv.set(x0 + lean * t * (t / h), 19 - t, t > h - 3 ? GR[3] : c);
  }
}

/** A concrete cube with a low shrub, centred on cx. */
function shrubCube(cv, cx, seed) {
  const rand = rng(seed);
  const C = [hex('#d2d0ca'), hex('#b5b3ad'), hex('#9a9893'), hex('#6e6c68')];
  for (let y = 21; y <= 29; y++) for (let x = cx - 7; x < cx + 7; x++) {
    let c = y <= 22 ? C[0] : C[1];
    if (x === cx - 7) c = y <= 22 ? C[0] : C[1];
    if (x === cx + 6) c = C[2];
    if (y === 29) c = C[3];
    if (y === 23) c = C[2];
    cv.set(x, y, mix(c, C[3], noise(x, y) * 0.12));
  }
  const G = [hex('#22401f'), hex('#2f5a2a'), hex('#447a38'), hex('#62a04c'), hex('#8cc46a')];
  for (let y = 13; y <= 22; y++) for (let x = cx - 8; x < cx + 8; x++) {
    const dx = (x + 0.5 - cx) / 7.5, dy = (y - 18.5) / 5.2, d = dx * dx + dy * dy + (noise(x * 7, y * 3) - 0.5) * 0.35;
    if (d > 1 || y > 21) continue;
    const light = -dx * 0.5 - dy * 0.9 + (rand() - 0.5) * 0.8;
    cv.set(x, y, G[light > 0.7 ? 4 : light > 0.2 ? 3 : light > -0.3 ? 2 : light > -0.8 ? 1 : 0]);
  }
}

/** A stone step along the foot of the doorway, x0..x1 inclusive. */
function step(cv, x0, x1, top, front, edge) {
  for (let x = x0; x <= x1; x++) { cv.set(x, 30, x === x0 || x === x1 ? front : top); cv.set(x, 31, edge); }
}

// ── A: walnut doors in a limestone surround ────────────────────

function walnutStone() {
  const cv = canvas();
  const SL = hex('#efe6d2'), S = hex('#dacdb2'), SS = hex('#bcac8d'), SD = hex('#8f8064'), SO = hex('#51473a');
  const WD = hex('#20130b'), W0 = hex('#3b2414'), W1 = hex('#573722'), W2 = hex('#714a2d'), W3 = hex('#8b5d39');
  const GL = [hex('#fff3d2'), hex('#f7dba2'), hex('#e9bb72'), hex('#cf9550')];
  topiary(cv, 14, { pot: 'lead' });
  topiary(cv, 114, { pot: 'lead' });
  lantern(cv, 30, 12);
  lantern(cv, 91, 12);
  // cornice over the doorway (its top seen from above, its face, its shadow on the frieze), the frieze
  cv.rect(39, 6, 50, 1, SO);
  cv.rect(39, 7, 50, 1, SL);
  cv.rect(39, 8, 50, 1, S);
  cv.rect(41, 9, 46, 1, SD);
  cv.rect(41, 10, 46, 1, S);
  cv.rect(41, 11, 46, 1, SS);
  cv.set(39, 7, SO); cv.set(88, 7, SO); cv.set(39, 8, SO); cv.set(88, 8, SO);
  // pilasters either side, a capital and a base
  for (const px of [42, 81]) {
    for (let y = 12; y <= 29; y++) { cv.set(px, y, SO); cv.set(px + 1, y, SL); cv.set(px + 2, y, S); cv.set(px + 3, y, S); cv.set(px + 4, y, SS); }
    for (const [y, c] of [[12, SL], [13, SS], [26, SL], [27, S], [28, S], [29, SS]]) cv.rect(px - 1, y, 7, 1, c);
    cv.set(px - 1, 12, SO); cv.set(px + 5, 12, SO); cv.set(px - 1, 13, SO); cv.set(px + 5, 13, SO);
    for (let y = 26; y <= 29; y++) { cv.set(px - 1, y, SO); cv.set(px + 5, y, SO); }
  }
  // the door frame and the two leaves, x 47..80
  for (let y = 12; y <= 29; y++) { cv.set(47, y, WD); cv.set(80, y, WD); }
  cv.rect(47, 12, 34, 1, WD);
  for (const [lx, right] of [[48, false], [64, true]]) {
    const lw = 16;
    cv.rect(lx, 13, lw, 17, W1);
    cv.rect(lx, 13, lw, 1, W2);                                   // top rail lit
    for (let y = 13; y <= 29; y++) { cv.set(lx, y, right ? W2 : W2); cv.set(lx + lw - 1, y, W0); }
    // upper glass in two lites, in a bead: the recess's top and left in shadow, bottom and right lit
    const gx = lx + 2, gw = lw - 4;
    cv.rect(gx, 15, gw, 1, W0); for (let y = 15; y <= 20; y++) cv.set(gx, y, W0);
    cv.rect(gx, 20, gw, 1, W3); for (let y = 15; y <= 20; y++) cv.set(gx + gw - 1, y, W3);
    for (let y = 16; y <= 19; y++) for (let x = gx + 1; x < gx + gw - 1; x++) cv.set(x, y, GL[y <= 16 ? 1 : y <= 18 ? 2 : 3]);
    cv.set(gx + 1, 16, GL[0]); cv.set(gx + 2, 16, GL[0]); cv.set(gx + 1, 17, GL[0]);
    const mid = gx + Math.floor(gw / 2);
    for (let y = 16; y <= 19; y++) cv.set(mid, y, W0);
    cv.set(mid + 1, 16, GL[0]);
    // lock rail, then a raised panel below
    cv.rect(lx + 1, 21, lw - 2, 1, W2);
    const px0 = lx + 3, pw = lw - 6;
    cv.rect(px0 - 1, 23, pw + 2, 1, W0); for (let y = 23; y <= 27; y++) cv.set(px0 - 1, y, W0);
    cv.rect(px0, 24, pw, 3, W2); cv.rect(px0 + 1, 25, pw - 2, 1, W1);
    cv.rect(px0 - 1, 27, pw + 2, 1, W3); for (let y = 24; y <= 27; y++) cv.set(px0 + pw, y, W3);
    cv.rect(lx, 29, lw, 1, W0);
  }
  for (let y = 13; y <= 29; y++) { cv.set(63, y, WD); cv.set(64, y, W2); }   // where the leaves meet
  for (const kx of [60, 66]) { cv.set(kx, 21, BRASS_L); cv.set(kx + 1, 21, BRASS); cv.set(kx, 22, BRASS); cv.set(kx + 1, 22, BRASS_D); }
  // the keystone over the door head
  for (const [y, x0, x1] of [[9, 61, 66], [10, 61, 66], [11, 62, 65], [12, 62, 65]]) {
    for (let x = x0; x <= x1; x++) cv.set(x, y, x === x0 ? SL : x === x1 ? SS : S);
    cv.set(x0 - 1, y, SO); cv.set(x1 + 1, y, SO);
  }
  cv.rect(62, 13, 4, 1, SO);
  step(cv, 40, 87, SL, SS, SD);
  return cv;
}

// ── B: an arched stone doorway with mahogany doors, iron straps, ivy ──

function archGate() {
  const cv = canvas();
  const SL = hex('#ead7ab'), S = hex('#d2bb8c'), SS = hex('#ae976c'), SD = hex('#806a48'), SJ = hex('#93805c'), SO = hex('#4d3f2a');
  const M = [hex('#6a3021'), hex('#7a3a27'), hex('#5e2a1c')], ML = hex('#91492f'), MG = hex('#3a160d'), MD = hex('#2a0f08');
  const K = hex('#1f1b18'), KH = hex('#5a534c');
  lantern(cv, 28, 12);
  lantern(cv, 93, 12);
  const top = (x) => 9 + Math.round(6 * (1 - Math.sqrt(Math.max(0, 1 - ((x - 63.5) / 17.5) ** 2))));   // an elliptical head, x 46..81
  // jambs of stone blocks (quoins: every other block reaching further into the wall)
  for (const [x0, dir] of [[42, -1], [82, 1]]) {
    for (let y = 12; y <= 29; y++) {
      const block = Math.floor((y - 12) / 4), joint = (y - 12) % 4 === 3, far = block % 2 === 0;
      const xs = dir < 0 ? (far ? [41, 42, 43, 44, 45] : [43, 44, 45]) : (far ? [82, 83, 84, 85, 86] : [82, 83, 84]);
      xs.forEach((x, i) => {
        const outer = dir < 0 ? i === 0 : i === xs.length - 1;
        cv.set(x, y, joint ? SJ : outer ? SO : (y - 12) % 4 === 0 ? SL : dir < 0 && i === 1 ? SL : dir > 0 && i === xs.length - 2 ? SS : S);
      });
    }
    void x0;
  }
  // the arch ring: three rows of voussoirs over the head, joints every 5 px, a keystone at the crown
  for (let x = 43; x <= 84; x++) {
    const t = top(Math.min(81, Math.max(46, x)));
    const joint = (x - 43) % 5 === 4;
    for (let k = 1; k <= 3; k++) cv.set(x, t - k, joint ? SJ : k === 3 ? SL : k === 2 ? S : SS);
    cv.set(x, t - 4, SO);
  }
  for (const [y, x0, x1] of [[4, 60, 67], [5, 60, 67], [6, 61, 66], [7, 61, 66], [8, 61, 66]]) {
    for (let x = x0; x <= x1; x++) cv.set(x, y, x === x0 ? SL : x === x1 ? SS : y === 4 ? SL : S);
    cv.set(x0 - 1, y, SO); cv.set(x1 + 1, y, SO);
  }
  cv.rect(60, 3, 8, 1, SO);
  // the doors: upright mahogany planks under the arch
  for (let x = 46; x <= 81; x++) {
    const k = Math.floor((x - 46) / 4), groove = (x - 46) % 4 === 3;
    for (let y = top(x); y <= 29; y++) {
      let c = groove ? MG : mix(M[k % 3], ML, (x - 46) % 4 === 0 ? 0.35 : noise(x, y) * 0.18);
      if (y === top(x)) c = MD;
      cv.set(x, y, c);
    }
  }
  for (let y = 10; y <= 29; y++) { cv.set(63, y, MD); cv.set(64, y, ML); }
  // iron strap hinges from the hinge sides, ending in a spearhead, riveted
  for (const sy of [16, 25]) {
    for (const [x0, x1, tip] of [[46, 57, 58], [70, 81, 69]]) {
      for (let x = x0; x <= x1; x++) { cv.set(x, sy, (x - x0) % 4 === 1 ? KH : K); cv.set(x, sy + 1, MD); }
      cv.set(tip, sy - 1, K); cv.set(tip, sy, K); cv.set(tip, sy + 1, K); cv.set(tip + (tip > 63 ? -1 : 1), sy, K);
    }
  }
  // ring pulls on round plates either side of the meeting
  for (const cx of [60, 67]) {
    cv.set(cx, 19, KH); cv.set(cx - 1, 19, K); cv.set(cx + 1, 19, K); cv.set(cx, 18, K);
    for (let y = 19; y <= 24; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      const d = Math.hypot(x - cx, (y - 21.5) * 1.1);
      if (d > 1.7 && d < 2.9) cv.set(x, y, y < 21 && x <= cx ? KH : K);
    }
  }
  // ivy up the left jamb and over the arch's corner, a little at the right foot
  const rand = rng(7);
  const IV = [hex('#1f3d1c'), hex('#2d5826'), hex('#3d7432'), hex('#5c9a45')];
  const leaf = (lx, ly) => { cv.set(lx, ly, IV[3]); cv.set(lx + 1, ly, IV[2]); cv.set(lx, ly + 1, IV[2]); cv.set(lx + 1, ly + 1, IV[1]); };
  const vine = (x, y, steps, drift) => {
    for (let i = 0; i < steps; i++) {
      y -= 1; x += (rand() - 0.5) * 1.2 + drift;
      cv.set(x, y, IV[0]);
      if (i % 2 === 0) leaf(Math.round(x) + (i % 4 === 0 ? -2 : 1), y - 1);
    }
  };
  vine(41, 30, 19, 0.12); vine(45, 30, 11, 0.05); vine(86, 30, 7, -0.05);
  step(cv, 39, 88, SL, SS, SD);
  return cv;
}

// ── C: walnut plank doors in a light oak frame, frosted side lights, an oak canopy ──

function walnutOakModern() {
  const cv = canvas();
  const FD = hex('#3b281c'), F = hex('#c4945c'), FL = hex('#ddb47c'), FS = hex('#9a6c40'), FT = hex('#ecc890');
  const D = [hex('#2b1a10'), hex('#3c2618'), hex('#4b301f'), hex('#5a3a25')];
  const FROST_TOP = hex('#cad8e1'), FROST_BOTTOM = hex('#97abba'), WARM = hex('#f4dfb0');
  grassPlanter(cv, 13, 3);
  grassPlanter(cv, 115, 11);
  // a brass plaque on the wall at the left
  cv.rect(24, 14, 9, 6, BRASS);
  cv.rect(24, 14, 9, 1, BRASS_L); cv.rect(24, 19, 9, 1, BRASS_D); cv.set(32, 15, BRASS_D); cv.set(32, 16, BRASS_D);
  for (const [y, x0, x1] of [[16, 26, 30], [18, 26, 29]]) for (let x = x0; x <= x1; x++) cv.set(x, y, BRASS_D);
  // the frame: oak posts and head round the whole doorway
  for (let y = 10; y <= 29; y++) { cv.set(38, y, FL); cv.set(39, y, F); cv.set(88, y, F); cv.set(89, y, FS); }
  cv.rect(38, 10, 52, 1, FL); cv.rect(38, 11, 52, 1, F);
  // side lights: frosted glass, warm at the top, two thin bars
  for (const [x0, x1] of [[40, 48], [79, 87]]) {
    for (let y = 12; y <= 29; y++) for (let x = x0; x <= x1; x++) {
      let c = mix(FROST_TOP, FROST_BOTTOM, (y - 12) / 17);
      if (y < 15) c = mix(WARM, c, (y - 12) / 3);
      if ((x + y) % 9 === 0) c = mix(c, hex('#e6f0f5'), 0.5);
      cv.set(x, y, c);
    }
    for (const y of [18, 24]) cv.rect(x0, y, x1 - x0 + 1, 1, FS);
  }
  for (let y = 12; y <= 29; y++) { cv.set(49, y, F); cv.set(78, y, FS); }
  // the doors: dark walnut planks, a shadow under the head
  for (let x = 50; x <= 77; x++) {
    const k = Math.floor((x - 50) / 4), groove = (x - 50) % 4 === 3;
    for (let y = 12; y <= 29; y++) {
      let c = groove ? D[0] : mix(D[1 + (k % 2)], D[3], (x - 50) % 4 === 0 ? 0.5 : noise(x, y * 2) * 0.25);
      if (y === 12) c = D[0];
      cv.set(x, y, c);
    }
  }
  for (let y = 13; y <= 29; y++) { cv.set(63, y, D[0]); cv.set(64, y, D[3]); }
  // long brass bar pulls, a shadow beside each
  for (const bx of [60, 66]) for (let y = 14; y <= 26; y++) {
    const end = y === 14 || y === 26;
    cv.set(bx, y, end ? BRASS : BRASS_L); cv.set(bx + 1, y, end ? BRASS_D : BRASS); cv.set(bx + 2, y, D[0]);
  }
  // an oak canopy over it all, three downlights under it
  cv.rect(34, 6, 60, 1, FD);
  cv.rect(34, 7, 60, 1, FT);
  cv.rect(34, 8, 60, 1, F);
  cv.rect(34, 9, 60, 1, FD);
  cv.set(34, 7, FD); cv.set(93, 7, FD); cv.set(34, 8, FD); cv.set(93, 8, FD);
  for (const lx of [44, 63.5, 83]) {
    cone(cv, lx, 9, 14, 40, 0.5);
    cv.set(Math.floor(lx), 9, hex('#fff1c8')); if (lx % 1) cv.set(Math.ceil(lx), 9, hex('#fff1c8'));
  }
  step(cv, 36, 91, hex('#b9b5ad'), hex('#94908a'), hex('#5f5c57'));
  return cv;
}

// ── D: deep green panelled doors in a cream doorcase with a pediment ──

function greenTownhouse() {
  const cv = canvas();
  const C0 = hex('#fffaf0'), C1 = hex('#f0e7d3'), C2 = hex('#d8cbae'), C3 = hex('#b2a588'), CO = hex('#655a48');
  const G = { O: hex('#0b1f16'), D: hex('#143426'), M: hex('#1f4b37'), L: hex('#2c6349'), H: hex('#4a8a68') };
  topiary(cv, 14, { pot: 'black', cy: 15, r: 6 });
  topiary(cv, 114, { pot: 'black', cy: 15, r: 6 });
  lantern(cv, 30, 12, { trim: BRASS });
  lantern(cv, 91, 12, { trim: BRASS });
  // a low pediment (rising over the wall's top), its cornice, the frieze
  for (let y = 2; y <= 7; y++) {
    const hw = ((y - 2) / 5.5) * 22.5, x0 = Math.round(63.5 - hw), x1 = Math.round(63.5 + hw);
    for (let x = x0; x <= x1; x++) cv.set(x, y, x <= x0 + 1 ? C0 : x >= x1 - 1 ? C3 : C2);
    cv.set(x0 - 1, y, CO); cv.set(x1 + 1, y, CO);
  }
  cv.set(63, 1, CO); cv.set(64, 1, CO);
  cv.rect(39, 8, 50, 1, C0); cv.rect(39, 9, 50, 1, C1); cv.rect(39, 10, 50, 1, C3);
  cv.set(38, 8, CO); cv.set(89, 8, CO); cv.set(38, 9, CO); cv.set(89, 9, CO); cv.set(38, 10, CO); cv.set(89, 10, CO);
  cv.rect(40, 11, 48, 1, CO);
  // fluted pilasters
  for (const px of [42, 81]) {
    for (let y = 12; y <= 29; y++) { cv.set(px, y, CO); cv.set(px + 1, y, C0); cv.set(px + 2, y, y > 13 && y < 26 ? C2 : C1); cv.set(px + 3, y, C1); cv.set(px + 4, y, C3); }
    for (const [y, c] of [[12, C0], [13, C3], [26, C0], [27, C1], [28, C1], [29, C3]]) cv.rect(px - 1, y, 7, 1, c);
    for (const y of [12, 13, 26, 27, 28, 29]) { cv.set(px - 1, y, CO); cv.set(px + 5, y, CO); }
  }
  // the doors: four raised panels each, brass knob, letter plate, kick plates
  cv.rect(47, 12, 34, 1, C3);
  for (let y = 12; y <= 29; y++) { cv.set(47, y, C2); cv.set(80, y, C3); }
  for (const lx of [48, 64]) {
    const lw = 16;
    cv.rect(lx, 13, lw, 17, G.M);
    cv.rect(lx, 13, lw, 1, G.L);
    for (let y = 13; y <= 29; y++) { cv.set(lx, y, G.L); cv.set(lx + lw - 1, y, G.D); }
    for (const [py, ph] of [[15, 5], [22, 4]]) for (const pxx of [lx + 2, lx + 9]) {
      const pw = 5;
      cv.rect(pxx, py, pw, ph, G.L);
      cv.rect(pxx, py, pw, 1, G.H); for (let y = py; y < py + ph; y++) cv.set(pxx, y, G.H);
      cv.rect(pxx, py + ph - 1, pw, 1, G.D); for (let y = py; y < py + ph; y++) cv.set(pxx + pw - 1, y, G.D);
      cv.rect(pxx + 1, py + 1, pw - 2, ph - 2, G.M);
    }
    cv.rect(lx + 1, 27, lw - 2, 2, BRASS); cv.rect(lx + 1, 27, lw - 2, 1, BRASS_L); cv.rect(lx + 1, 29, lw, 1, G.O);
  }
  for (let y = 13; y <= 29; y++) { cv.set(63, y, G.O); cv.set(64, y, G.L); }
  cv.rect(51, 21, 6, 1, BRASS_L); cv.rect(51, 22, 6, 1, BRASS_D);                 // letter plate
  cv.set(66, 21, BRASS_L); cv.set(67, 21, BRASS); cv.set(66, 22, BRASS); cv.set(67, 22, BRASS_D);   // knob
  step(cv, 40, 87, C1, C3, hex('#8a7e66'));
  return cv;
}

// ── E: glass doors in dark bronze, the lit lobby inside, a bronze canopy ──

function glassBronze() {
  const cv = canvas();
  const B = { O: hex('#0e0a07'), D: hex('#1d1712'), M: hex('#2f261f'), L: hex('#4a3d31'), H: hex('#6b5a48') };
  const IN_TOP = hex('#f6dca6'), IN_BOTTOM = hex('#cf9853');
  shrubCube(cv, 13, 5);
  shrubCube(cv, 115, 9);
  // glass: the warm lobby behind it, the green runner through the doors, a fig's leaves by each side light
  const pane = (x0, x1, y0, y1, door) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let c = mix(IN_TOP, IN_BOTTOM, (y - y0) / (y1 - y0 + 1));
      if (door && y >= y1 - 4) c = (x === 50 || x === 77) ? hex('#c9a24a') : mix(hex('#3f8560'), IN_BOTTOM, 0.25);
      cv.set(x, y, c);
    }
  };
  pane(32, 45, 12, 27, false); pane(82, 95, 12, 27, false);
  pane(48, 61, 12, 26, true); pane(66, 79, 12, 26, true);
  // reflections: two thin diagonal streaks across every pane
  for (let y = 12; y <= 27; y++) for (let x = 32; x <= 95; x++) {
    const m = (x + y * 1.2) % 26;
    if (m < 1.2) cv.blend(x, y, [255, 255, 255], 95); else if (m > 3.5 && m < 4.5) cv.blend(x, y, [255, 255, 255], 50);
  }
  // the bronze frame: head, sill, mullions, the doors' stiles and bottom rails
  const v = (x, c) => { for (let y = 10; y <= 29; y++) cv.set(x, y, c); };
  cv.rect(30, 10, 68, 1, B.H); cv.rect(30, 11, 68, 1, B.M);
  for (const [x, c] of [[30, B.L], [31, B.M], [46, B.L], [47, B.D], [62, B.L], [63, B.D], [64, B.L], [65, B.D], [80, B.L], [81, B.D], [96, B.L], [97, B.D]]) v(x, c);
  cv.rect(32, 28, 14, 2, B.M); cv.rect(32, 28, 14, 1, B.L); cv.rect(82, 28, 14, 2, B.M); cv.rect(82, 28, 14, 1, B.L);
  cv.rect(48, 27, 14, 3, B.M); cv.rect(48, 27, 14, 1, B.L); cv.rect(66, 27, 14, 3, B.M); cv.rect(66, 27, 14, 1, B.L);
  // steel pulls by the meeting stiles
  for (const px of [59, 68]) for (let y = 15; y <= 24; y++) { cv.set(px, y, hex('#e6eaef')); cv.set(px + 1, y, hex('#8b9199')); }
  // a bronze canopy, four downlights washing the glass
  cv.rect(26, 5, 76, 1, B.O); cv.rect(26, 6, 76, 1, B.H); cv.rect(26, 7, 76, 1, B.L); cv.rect(26, 8, 76, 1, B.M); cv.rect(26, 9, 76, 1, B.O);
  cv.set(26, 6, B.O); cv.set(101, 6, B.O); cv.set(26, 7, B.O); cv.set(101, 7, B.O); cv.set(26, 8, B.O); cv.set(101, 8, B.O);
  for (const lx of [38, 55, 72, 89]) { cone(cv, lx + 0.5, 9, 12, 30, 0.45); cv.set(lx, 9, hex('#fff1c8')); cv.set(lx + 1, 9, hex('#fff1c8')); }
  step(cv, 28, 99, hex('#b9b5ad'), hex('#94908a'), hex('#5f5c57'));
  return cv;
}

/** The designs, in the order of their variant number (the first is the office's). */
export const ENTRANCES = [
  { name: 'Glass and bronze', draw: glassBronze },
  { name: 'Walnut and stone', draw: walnutStone },
  { name: 'Stone arch', draw: archGate },
  { name: 'Walnut and oak', draw: walnutOakModern },
  { name: 'Green and cream', draw: greenTownhouse },
];

/** Entrance design `v` for a doorway `tiles` wide: the design centred in it (cut at the sides when narrower). */
export function entranceImage(v, tiles) {
  const art = (ENTRANCES[v] ?? ENTRANCES[0]).draw(), w = tiles * 16, dx = Math.floor((w - W) / 2);
  const rgba = Buffer.alloc(w * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const sx = x - dx;
    if (sx < 0 || sx >= W) continue;
    art.rgba.copy(rgba, (y * w + x) * 4, (y * W + sx) * 4, (y * W + sx) * 4 + 4);
  }
  return { w, h: H, rgba };
}
