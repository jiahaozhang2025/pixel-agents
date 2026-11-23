// The building's walls are wooden: deep brown boards across their faces, grain along their tops (Pixel Agents draws its
// own wall tiles from the office build's wooden wall set, WALL_SET, coloured WALL_PAINT; the pieces here are drawn
// from the same grey levels and coloured the same way, so the two meet without a seam). Its outer back wall is TALL
// tiles high, taller than Pixel Agents' own walls (a wall's rows plus the row above, where its face rises), and drawn
// here as wall items that cover it, `n` tiles wide:
//   wall   a plain stretch;
//   win    a long window in a light oak frame, under a band of wall for a sign, with curtains tied back at either side.
//          Its glass is left transparent: the office's own build of Pixel Agents draws the sky and the view behind it
//          (by the time of day);
//   lobby  the reception's feature wall: a living moss wall in a light oak frame with RECEPTION in brass letters on it,
//          lit from a strip light along its top, a wall light either side;
//   glass, wood, lintel  frosted glass, wooden slats, the wall over a doorway (not used by the floor plan now).
// And pieces two tiles high, `n` tiles wide:
//   ledge     the long platform under the windows (a light oak cabinet), with plants, books and odds and ends on it
//             (three mixes);
//   woodwall  wooden slats lit from above, over a plain wall (not used by the floor plan now);
//   doors     the reception's entrance, over the outer wall (entrance.js): variant 0 the office's (glass doors in dark
//             bronze), 1-4 the other designs, in the layout editor to swap in.
// They are written like the signs: assets/furniture/<id>/{manifest.json, <id>.png} in an external asset directory.
import fs from 'node:fs';
import path from 'node:path';
import { ownPath } from './paths.js';
import { ENTRANCES, entranceImage } from './entrance.js';
import { drawText, encodePng, textWidth } from './signs.js';

export const TALL = 4;
const H = TALL * 16;
/** Where a window's glass is (the office's page knows the same numbers): x from GLASS_X to w - GLASS_X, rows TOP..BOTTOM. */
export const GLASS = { x: 5, top: 32, bottom: 57 };
export const FACADE_KINDS = ['wall', 'win', 'lobby', 'glass', 'wood', 'lintel'];
export const STRIP_KINDS = ['ledge', 'woodwall', 'doors'];
/** The last row of a lintel: below it the doorway is open. */
export const LINTEL_BOTTOM = 29;
export const facadeId = (kind, tiles) => `SO_FACADE_${kind}_${tiles}`;
export const stripId = (kind, tiles, v = 0) => `SO_${kind.toUpperCase()}_${tiles}${kind === 'ledge' || (kind === 'doors' && v) ? `_${v}` : ''}`;
/** How many entrance designs there are (the doors strip's variants). */
export const ENTRANCE_COUNT = ENTRANCES.length;
/** The office build's wooden wall set (assets/walls/wall_1.png), and the colour its walls are given. */
export const WALL_SET = 1;
export const WALL_PAINT = { h: 22, s: 40, b: -60, c: 0, colorize: true };

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const noise = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };

/** A grey level (0..1) as Pixel Agents colourizes it with `paint` (its Colorize: lightness, then contrast, brightness). */
export function colorizeGrey(l, paint = WALL_PAINT) {
  let v = l;
  if (paint.c) v = 0.5 + ((v - 0.5) * (100 + paint.c)) / 100;
  v = Math.max(0, Math.min(1, v + paint.b / 200));
  const c = (1 - Math.abs(2 * v - 1)) * (paint.s / 100), hp = paint.h / 60, x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = v - c / 2;
  return [r, g, b].map((u) => Math.max(0, Math.min(255, Math.round((u + m) * 255))));
}

/**
 * The grey level of the wooden wall at x, y of a piece `h` px high, as in the wall set: its top (the first 8 rows, the
 * wall seen from above) with grain along it, the face below in boards of 4 px (a soft groove each), a shadow under the
 * top's edge, a skirting, an outline at the very top and bottom.
 */
const BOARDS = [0.73, 0.7, 0.74, 0.71, 0.72];
function wallGrey(x, y, h) {
  if (y === 0 || y === h - 1) return 0.3;
  if (y < 8) return 0.64 + (noise(x, y) - 0.5) * 0.02 + (y === 3 && x % 23 < 9 ? -0.05 : 0) + (y === 6 && (x + 11) % 29 < 7 ? 0.04 : 0);
  if (y === 8) return 0.56;
  if (y >= h - 6) return y === h - 6 ? 0.6 : y === h - 2 ? 0.4 : 0.5;
  const b = Math.floor((y - 9) / 4), row = (y - 9) % 4;
  if (row === 3) return 0.6;
  return BOARDS[b % 5] + (row === 0 ? 0.02 : 0) + (noise(x, y) - 0.5) * 0.02 - (row === 1 && (x + b * 5) % 16 < 6 ? 0.03 : 0);
}
const EDGE = colorizeGrey(0.3);
// light oak, against the walls' deep brown: the window frames, the platform's cabinet, the feature wall's frame
const FRAME_DARK = hex('#3b281c'), FRAME = hex('#c4945c'), FRAME_LIGHT = hex('#ddb47c'), FRAME_SHADOW = hex('#9a6c40');
const SILL = hex('#d2a46a');
const MOSS = ['#2b4d25', '#37602e', '#467437', '#5a8a43', '#76a855'].map(hex), BLOOM = [hex('#efe2b0'), hex('#e09aae')];
const BRASS = hex('#e2bd55'), BRASS_DARK = hex('#a7802c'), LAMP = hex('#fff1c8');
const FROST_TOP = hex('#c4d3dd'), FROST_BOTTOM = hex('#97abba'), FROST_STREAK = hex('#dce8ef'), WARM = hex('#f4dfb0');
const SLAT = [hex('#8a5a36'), hex('#a36d42')], SLAT_GAP = hex('#5a3820'), SLAT_LIGHT = hex('#f0c27a');
const CURTAIN = hex('#e9d8b8'), CURTAIN_SHADE = hex('#cfb88f'), CURTAIN_DARK = hex('#a98f68'), TIE = hex('#b8862f'), ROD = hex('#7d6038');
const GOLD = hex('#d4a837'), GOLD_DARK = hex('#9a7420');

function canvas(w, h) {
  const rgba = Buffer.alloc(w * h * 4);
  const set = (x, y, c, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2]; rgba[i + 3] = a;
  };
  const rect = (x, y, ww, hh, c, a) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) set(i, j, c, a); };
  const clear = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) rgba[(y * w + x) * 4 + 3] = 0; };
  return { rgba, set, rect, clear };
}

/** RGBA pixels of one tall piece: { w, h, rgba }. */
export function facadeImage(kind, tiles) {
  const w = tiles * 16, { rgba, set, clear } = canvas(w, H);
  // the wall: its top, its face, the line where it meets the floor
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) set(x, y, colorizeGrey(wallGrey(x, y, H)));
  if (kind === 'lobby') { lobbyWall(w, set); return { w, h: H, rgba }; }
  if (kind === 'lintel') {
    for (let y = LINTEL_BOTTOM + 1; y < H; y++) for (let x = 0; x < w; x++) clear(x, y);
    for (let x = 0; x < w; x++) { set(x, LINTEL_BOTTOM - 1, FRAME_SHADOW); set(x, LINTEL_BOTTOM, EDGE); }
    return { w, h: H, rgba };
  }
  if (kind === 'wood') {
    for (let y = 9; y < H - 2; y++) {
      for (let x = 1; x < w - 1; x++) {
        const k = x % 4, slat = SLAT[Math.floor(x / 4) % 2];
        set(x, y, k === 3 ? SLAT_GAP : mix(slat, SLAT_LIGHT, Math.max(0, 0.55 - (y - 9) / 40)));
      }
    }
    return { w, h: H, rgba };
  }
  if ((kind !== 'win' && kind !== 'glass') || tiles < 2) return { w, h: H, rgba };
  const x0 = 3, x1 = w - 4, gx0 = GLASS.x, gx1 = w - 1 - GLASS.x, gy0 = GLASS.top, gy1 = GLASS.bottom;
  // frame: a dark outline, a white frame lit from the top left
  for (let x = x0; x <= x1; x++) { set(x, gy0 - 3, FRAME_DARK); set(x, gy0 - 2, FRAME_LIGHT); set(x, gy0 - 1, FRAME); }
  for (let y = gy0 - 3; y <= gy1 + 1; y++) {
    set(x0, y, FRAME_DARK); set(x0 + 1, y, FRAME_LIGHT);
    set(x1, y, FRAME_DARK); set(x1 - 1, y, FRAME_SHADOW);
  }
  // the glass, and mullions about every two tiles
  const mullions = new Set();
  const panes = Math.max(1, Math.round((gx1 - gx0 + 1) / 32));
  for (let k = 1; k < panes; k++) { const m = gx0 + Math.round(((gx1 - gx0 + 1) * k) / panes) - 1; mullions.add(m); mullions.add(m + 1); }
  for (let y = gy0; y <= gy1; y++) {
    for (let x = gx0; x <= gx1; x++) {
      if (mullions.has(x)) { set(x, y, mullions.has(x - 1) ? FRAME_SHADOW : FRAME); continue; }
      if (kind === 'win') { clear(x, y); continue; }
      const t = (y - gy0) / (gy1 - gy0);
      let c = mix(FROST_TOP, FROST_BOTTOM, t);
      if (y - gy0 < 3) c = mix(WARM, c, (y - gy0) / 3);
      if (((x + y) % 23 === 0 || (x + y) % 23 === 1) && y - gy0 > 2) c = FROST_STREAK;
      set(x, y, c);
    }
  }
  // the sill
  for (let x = x0 - 1; x <= x1 + 1; x++) { set(x, gy1 + 2, SILL); set(x, gy1 + 3, FRAME_SHADOW); set(x, gy1 + 4, FRAME_DARK, 120); }
  if (kind === 'win') {
    // a curtain rod over the window, and a curtain at either side, tied back halfway down
    const top = gy0 - 5, tieY = gy0 + 11, bottom = gy1 + 1;
    for (let x = x0 - 2; x <= x1 + 2; x++) { set(x, top, ROD); set(x, top + 1, ROD, 160); }
    for (const x of [x0 - 3, x1 + 3]) for (let y = top - 1; y <= top + 1; y++) set(x, y, GOLD_DARK);
    for (let y = top + 1; y <= bottom; y++) {
      const wy = y <= tieY ? 9 - Math.round((5 * (y - top)) / (tieY - top)) : 4 + Math.round((4 * (y - tieY)) / (bottom - tieY));
      for (let k = 0; k < wy; k++) {
        const c = y === tieY || y === tieY + 1 ? TIE : k === wy - 1 ? CURTAIN_DARK : k % 3 === 1 ? CURTAIN_SHADE : CURTAIN;
        set(x0 - 2 + k, y, c);
        set(x1 + 2 - k, y, c);
      }
    }
  }
  return { w, h: H, rgba };
}

/**
 * The reception's feature wall over a plain stretch `w` px wide: a moss wall in a walnut frame (two tiles in from either
 * end) with RECEPTION in brass letters, a strip light along its top, and a wall light either side of it.
 */
function lobbyWall(w, set) {
  const x0 = 32, x1 = w - 33, y0 = 11, y1 = 56;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y);
      if (edge === 0) { set(x, y, FRAME_DARK); continue; }
      if (edge === 1) { set(x, y, y === y0 + 1 ? FRAME_LIGHT : FRAME); continue; }
      // moss in little clumps (2 px cells), lit toward the strip light along the top, a few flowers
      const n = noise(Math.floor(x / 2), Math.floor(y / 2)), k = Math.min(4, Math.floor(n * 4 + noise(x, y) * 1.2));
      let c = MOSS[k];
      if (noise(x * 3, y * 7) > 0.985) c = BLOOM[(x + y) % 2];
      const glow = Math.max(0, 1 - (y - y0 - 3) / 12);
      set(x, y, mix(c, LAMP, 0.32 * glow));
    }
  }
  for (let x = x0 + 2; x <= x1 - 2; x++) { set(x, y0 + 2, BRASS_DARK); set(x, y0 + 3, LAMP); }
  // RECEPTION in brass letters, twice the signs' size, a shadow on the moss
  const tw = textWidth('RECEPTION', 2), tx = Math.floor((w - tw) / 2), ty = y0 + Math.floor((y1 - y0 + 1 - 14) / 2) + 1;
  drawText(set, 'RECEPTION', tx + 1, ty + 2, hex('#16240f'), 2);
  drawText(set, 'RECEPTION', tx, ty, BRASS, 2);
  // a wall light either side: its light on the wall, a cream shade with a brass rim, a brass arm
  for (const cx of [16, w - 17]) {
    for (let y = 8; y < 44; y++) {
      for (let x = cx - 12; x <= cx + 12; x++) {
        const d = Math.hypot(x - cx, (y - 22) * 1.4);
        if (d < 12) set(x, y, mix(colorizeGrey(wallGrey(x, y, H)), LAMP, 0.28 * (1 - d / 12)));
      }
    }
    for (let y = 25; y <= 30; y++) { set(cx - 1, y, BRASS_DARK); set(cx, y, BRASS); }
    for (let y = 17; y <= 24; y++) {
      const half = 2 + Math.floor((y - 17) / 2);
      for (let x = cx - half; x <= cx + half; x++) set(x, y, x === cx - half || x === cx + half ? BRASS_DARK : y === 24 ? BRASS : LAMP);
    }
    for (let x = cx - 2; x <= cx + 2; x++) set(x, 16, BRASS);
  }
}

/** RGBA pixels of a two-tile-high piece: { w, h, rgba }. v: which mix of things stands on a ledge. */
export function stripImage(kind, tiles, v = 0) {
  const w = tiles * 16, h = 32, { rgba, set, rect } = canvas(w, h);
  if (kind === 'ledge') {
    // a light oak cabinet along the wall, under the windows, a door to each tile with a brass knob, its front down to
    // the floor of its row (the blocks stand right against it); its top a lighter oak
    rect(0, 20, w, 12, FRAME);
    for (let x = 0; x < w; x += 16) {
      rect(x, 21, 1, 10, FRAME_DARK);
      rect(x + 3, 22, 10, 7, FRAME_SHADOW);
      rect(x + 4, 23, 8, 5, hex('#b5854f'));
      rect(x + 13, 24, 1, 2, BRASS);
    }
    rect(0, 31, w, 1, FRAME_DARK);
    rect(0, 14, w, 6, FRAME_LIGHT);
    rect(0, 14, w, 1, hex('#ecc890'));
    rect(0, 19, w, 1, FRAME_SHADOW);
    // what stands on it, every 10 px or so: plants, books, bottles, a lamp, a globe, a photo, a mug
    const things = [
      (x) => { rect(x + 1, 13, 6, 4, hex('#c0643a')); rect(x + 1, 13, 6, 1, hex('#d98a5a')); rect(x, 5, 8, 8, hex('#4f9a4a')); rect(x + 1, 3, 3, 3, hex('#2f6b3a')); rect(x + 5, 4, 2, 4, hex('#84c46a')); },
      (x) => { rect(x + 2, 13, 4, 4, hex('#e8e4dc')); for (const [dx, hh] of [[2, 10], [3, 12], [4, 9], [5, 11]]) rect(x + dx, 13 - hh, 1, hh, hex(dx % 2 ? '#2f6b3a' : '#5ea852')); },
      (x) => { for (const [dx, c, hh] of [[0, '#a83a3a', 9], [2, '#2d5c8a', 8], [4, '#e8c04a', 10], [6, '#3f8a5a', 7]]) rect(x + dx, 17 - hh, 2, hh, hex(c)); },
      (x) => { rect(x, 14, 8, 3, hex('#2d5c8a')); rect(x + 1, 11, 7, 3, hex('#a83a3a')); rect(x, 9, 8, 2, hex('#e8c04a')); },
      (x) => { rect(x + 1, 8, 2, 9, hex('#f4f4f8')); rect(x + 1, 7, 2, 1, hex('#4f8fc7')); rect(x + 4, 6, 2, 11, hex('#e9a0b8')); rect(x + 4, 5, 2, 1, hex('#f4f4f8')); },
      (x) => { rect(x + 2, 15, 5, 2, hex('#5c5868')); rect(x + 4, 7, 1, 8, hex('#5c5868')); rect(x + 1, 3, 7, 4, hex('#e8c04a')); rect(x + 2, 3, 5, 1, hex('#fff09a')); },
      (x) => { rect(x + 3, 15, 3, 2, hex('#7d6038')); rect(x + 4, 13, 1, 2, hex('#7d6038')); rect(x + 1, 5, 7, 8, hex('#4f8fc7')); rect(x + 2, 6, 3, 3, hex('#4f9a4a')); rect(x + 5, 9, 2, 3, hex('#4f9a4a')); },
      (x) => { rect(x + 1, 7, 7, 10, hex('#3a3644')); rect(x + 2, 8, 5, 7, hex('#8fd0f0')); rect(x + 2, 11, 5, 4, hex('#4f9a4a')); },
      (x) => { rect(x + 2, 12, 4, 5, hex('#f4f4f8')); rect(x + 6, 13, 1, 2, hex('#f4f4f8')); rect(x + 3, 12, 2, 1, hex('#6b4a32')); },
    ];
    let seed = 2166136261 ^ (v * 7919 + tiles * 31);
    const rnd = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0; seed = Math.imul(seed ^ (seed >>> 13), 3266489909) >>> 0; return ((seed ^= seed >>> 16) >>> 0) / 4294967296; };
    for (let x = 2; x <= w - 10; x += 9 + Math.floor(rnd() * 6)) {
      const k = Math.floor(rnd() * (things.length + 2));
      if (k < things.length) things[k](x);
    }
    return { w, h, rgba };
  }
  if (kind === 'woodwall') {
    // over a plain wall: its own top shows above; wooden slats lit from above, a gold rail at their foot
    for (let y = 8; y < 30; y++) {
      for (let x = 0; x < w; x++) {
        const k = x % 4, slat = SLAT[Math.floor(x / 4) % 2];
        set(x, y, k === 3 ? SLAT_GAP : mix(slat, SLAT_LIGHT, Math.max(0, 0.6 - (y - 8) / 18)));
      }
    }
    rect(0, 8, w, 1, SLAT_LIGHT);
    rect(0, 29, w, 1, GOLD);
    rect(0, 30, w, 1, GOLD_DARK);
    return { w, h, rgba };
  }
  // doors: the entrance design `v` (entrance.js)
  return entranceImage(v, tiles);
}

/** The pieces these furniture types name (SO_FACADE_win_8, SO_LEDGE_30_0, ...): those the layout editor's own use needs. */
export function piecesNamed(types) {
  const out = new Map();
  for (const t of types) {
    let m = /^SO_FACADE_([a-z]+)_(\d+)$/.exec(t);
    if (m && FACADE_KINDS.includes(m[1])) { out.set(t, { id: t, kind: m[1], tiles: +m[2] }); continue; }
    m = /^SO_(LEDGE|WOODWALL|DOORS)_(\d+)(?:_(\d+))?$/.exec(t);
    if (m) out.set(t, { id: t, kind: m[1].toLowerCase(), tiles: +m[2], v: m[3] ? +m[3] : 0 });
  }
  return [...out.values()];
}

/** Write these pieces ([{ id, kind, tiles, v? }]) into `root`, an external asset directory (next to the signs). */
export function writeWallAssets(root, pieces, guard = ownPath) {
  for (const p of pieces) {
    const strip = STRIP_KINDS.includes(p.kind);
    const d = path.join(root, 'assets', 'furniture', p.id), img = strip ? stripImage(p.kind, p.tiles, p.v) : facadeImage(p.kind, p.tiles);
    fs.mkdirSync(guard(d), { recursive: true });
    fs.writeFileSync(guard(path.join(d, `${p.id}.png`)), encodePng(img));
    const onWall = !strip || p.kind !== 'ledge';
    fs.writeFileSync(guard(path.join(d, 'manifest.json')), JSON.stringify({
      id: p.id, name: p.kind === 'doors' ? `Entrance: ${ENTRANCES[p.v ?? 0]?.name.toLowerCase() ?? 'doors'}` : `Wall: ${p.kind} ${p.tiles}`, category: onWall ? 'wall' : 'misc', type: 'asset', file: `${p.id}.png`,
      width: img.w, height: img.h, footprintW: p.tiles, footprintH: img.h / 16,
      // a tall piece and what hangs on walls are all walk-through; a ledge blocks the floor row it stands on
      canPlaceOnWalls: onWall, canPlaceOnSurfaces: false, backgroundTiles: onWall ? img.h / 16 : 1,
    }, null, 1));
  }
}
