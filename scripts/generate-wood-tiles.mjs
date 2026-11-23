// session-office branch: writes the wooden floor patterns (floor_9: narrow planks, floor_10: basket-weave parquet,
// floor_11: wide planks) and the wooden wall set (wall_1: horizontal boards on the face, grain along the top) into
// webview-ui/public/assets. Grey levels are the lightness a tile gets with brightness and contrast 0, so a colour's
// hue and saturation alone make a wood of it. Run: node scripts/generate-wood-tiles.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PNG } from 'pngjs';

const ROOT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'webview-ui',
  'public',
  'assets',
);

/** A small seeded generator, so the patterns are the same on every run. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function image(w, h) {
  const png = new PNG({ width: w, height: h });
  png.data.fill(0);
  const set = (x, y, g, a = 255) => {
    const i = (y * w + x) * 4;
    const v = Math.max(0, Math.min(255, Math.round(g)));
    png.data[i] = v;
    png.data[i + 1] = v;
    png.data[i + 2] = v;
    png.data[i + 3] = a;
  };
  const get = (x, y) => {
    const i = (y * w + x) * 4;
    return png.data[i + 3] ? png.data[i] : -1;
  };
  return { png, set, get };
}
const write = (png, rel) => {
  fs.writeFileSync(path.join(ROOT, rel), PNG.sync.write(png));
  console.log('wrote', rel);
};
const L = (l) => l * 255;

/**
 * Long planks running across, `boardH` px each (the last row a soft seam). joints[b]: where board b has its butt joint
 * in the tile, or null for none (a board that runs on into the next tile). Grain: thin darker lines along the board,
 * wandering a pixel up or down, and lighter flecks.
 */
function planks(boardH, joints, seed) {
  const { png, set } = image(16, 16),
    r = rng(seed);
  for (let b = 0; b < 16 / boardH; b++) {
    const base = 0.5 + (r() - 0.5) * 0.08,
      y0 = b * boardH,
      inner = boardH - 2;
    const lines = Array.from({ length: Math.max(1, Math.floor(inner / 2)) }, (_, k) => ({
      y: 1 + Math.floor(((k + 0.5) * inner) / Math.max(1, Math.floor(inner / 2))),
      from: Math.floor(r() * 16),
      n: 6 + Math.floor(r() * 9),
    }));
    for (let y = y0; y < y0 + boardH; y++) {
      for (let x = 0; x < 16; x++) {
        let l = base + (r() - 0.5) * 0.02;
        const dy = y - y0;
        if (dy === 0) l += 0.03; // the board's lit edge
        for (const g of lines) {
          const along = (x - g.from + 16) % 16,
            wy = g.y + (along > g.n / 2 ? 1 : 0);
          if (along < g.n && dy === Math.min(boardH - 2, wy)) l -= 0.045;
        }
        if (r() < 0.06) l += 0.03;
        if (dy === boardH - 1) l = 0.41; // the seam
        if (joints[b] !== null && dy < boardH - 1) {
          if (x === joints[b])
            l = 0.42; // the butt joint
          else if (x === (joints[b] + 1) % 16) l += 0.025;
        }
        set(x, y, L(l));
      }
    }
  }
  return png;
}

/** Basket-weave parquet: 8 px squares of two slats each, across and down by turns. */
function parquet(seed) {
  const { png, set } = image(16, 16),
    r = rng(seed);
  for (let q = 0; q < 4; q++) {
    const qx = (q % 2) * 8,
      qy = Math.floor(q / 2) * 8,
      across = q % 2 === Math.floor(q / 2);
    for (let s = 0; s < 2; s++) {
      const base = 0.5 + (r() - 0.5) * 0.09;
      for (let a = 0; a < 4; a++) {
        for (let k = 0; k < 8; k++) {
          // a: across the slat (0 its lit edge, 3 the seam), k: along it
          let l = base + (r() - 0.5) * 0.03;
          if (a === 0) l += 0.04;
          if (a === 3) l = 0.42;
          if (k === 7) l = Math.min(l, 0.44);
          const x = across ? qx + k : qx + s * 4 + a,
            y = across ? qy + s * 4 + a : qy + k;
          set(x, y, L(l));
        }
      }
    }
  }
  return png;
}

/**
 * The wooden wall set: wall_0's 16 pieces with their top (the wall seen from above) and face (where it has no wall
 * below it) painted as wood. Outline 0.30; top 0.64 with grain along the wall; face boards 0.72 with grooves, a
 * shadow under the top's edge and a darker skirting.
 */
function woodWalls() {
  const src = PNG.sync.read(fs.readFileSync(path.join(ROOT, 'walls', 'wall_0.png')));
  const { png, set } = image(64, 128),
    r = rng(7);
  const kind = (x, y) => {
    const i = (y * 64 + x) * 4;
    if (src.data[i + 3] === 0) return '.';
    return src.data[i] < 100 ? 'A' : src.data[i] > 240 ? 'C' : 'B';
  };
  const boardBase = [0.73, 0.7, 0.74, 0.71, 0.72];
  for (let m = 0; m < 16; m++) {
    const px = (m % 4) * 16,
      py = Math.floor(m / 4) * 32,
      across = m & 2 || m & 8 || !(m & 1 || m & 4);
    const grain = Array.from({ length: 6 }, () => ({
      a: Math.floor(r() * 16),
      b: Math.floor(r() * 32),
      n: 3 + Math.floor(r() * 7),
      d: r() < 0.5 ? -0.05 : 0.04,
    }));
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 16; x++) {
        const k = kind(px + x, py + y);
        if (k === '.') continue;
        let l;
        if (k === 'A') l = 0.3;
        else if (k === 'B') {
          l = 0.64 + (r() - 0.5) * 0.02;
          for (const g of grain) {
            if (
              across
                ? y === 1 + (g.b % 7) && (x - g.a + 16) % 16 < g.n
                : x === 1 + (g.a % 14) && (y - g.b + 32) % 32 < g.n
            )
              l += g.d;
          }
        } else {
          // the face, rows 8..30: a shadow under the top, boards of 4 (a groove each), the skirting
          if (y === 8) l = 0.56;
          else if (y >= 26) l = y === 26 ? 0.6 : y === 30 ? 0.4 : 0.5;
          else {
            const b = Math.floor((y - 9) / 4),
              row = (y - 9) % 4;
            l = row === 3 ? 0.6 : boardBase[b] + (row === 0 ? 0.02 : 0) + (r() - 0.5) * 0.02;
            if (row === 1 && (x + b * 5) % 16 < 6) l -= 0.03; // a grain line along the board
          }
        }
        set(px + x, py + y, L(l));
      }
    }
  }
  return png;
}

write(planks(4, [5, null, 12, null], 11), 'floors/floor_9.png');
write(parquet(23), 'floors/floor_10.png');
write(planks(8, [null, null], 37), 'floors/floor_11.png');
write(woodWalls(), 'walls/wall_1.png');
