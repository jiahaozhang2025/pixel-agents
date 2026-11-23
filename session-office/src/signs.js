// The name sign on each room's wall: a framed board in the room's colour with the group name in a 5 x 7 pixel font,
// written as a Pixel Agents furniture item (assets/furniture/<id>/manifest.json + <id>.png) in a folder that Pixel
// Agents loads as an external asset directory. Wall items are 32 px tall with their face at about y 10..26, like the
// bundled paintings.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ownPath } from './paths.js';

const G = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  '/': ['.....', '....#', '...#.', '..#..', '.#...', '#....', '.....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
};
const ADVANCE = 6;           // 5 px glyph + 1 px gap
const PAD = 4;               // board edge to text, each side

/** The text as the font can draw it: capitals, accents dropped, dashes made '-', anything else '?'. */
export function signText(text) {
  return String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    .replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim()
    .split('').map((c) => (G[c] ? c : '?')).join('');
}

/** Tiles a sign needs for this text (at least 2), and the most characters `tiles` tiles can hold. */
export const signTiles = (text) => Math.max(2, Math.ceil((signText(text).length * ADVANCE - 1 + 2 * PAD + 2) / 16));
export const signCapacity = (tiles) => Math.floor((tiles * 16 - 2 * PAD - 2 + 1) / ADVANCE);

/** Draw `text` (as signText makes it) from its top left at x, y, each pixel of the font `scale` px square. */
export function drawText(set, text, x, y, color, scale = 1) {
  [...signText(text)].forEach((c, k) => {
    G[c].forEach((row, dy) => {
      for (let dx = 0; dx < 5; dx++) {
        if (row[dx] !== '#') continue;
        for (let j = 0; j < scale; j++) for (let i = 0; i < scale; i++) set(x + (k * ADVANCE + dx) * scale + i, y + dy * scale + j, color);
      }
    });
  });
}
/** How wide drawText draws `text`. */
export const textWidth = (text, scale = 1) => (signText(text).length * ADVANCE - 1) * scale;

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/**
 * RGBA pixels of a sign `tiles` tiles wide: { w, h, rgba }. `tall`: `tall` tiles high, for a tall wall (walls.js).
 * `hang`: hung from the ceiling on two cords (over a block of cubicles, which has no wall of its own). `inset`: the
 * board half a tile in from either end (a tile narrower than the piece), so that it can be centred on an odd span.
 */
export function signImage(text, tiles, color, tall = 0, hang = false, inset = false) {
  const w = tiles * 16, h = tall ? tall * 16 : 32, rgba = Buffer.alloc(w * h * 4);
  const set = (x, y, c, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2]; rgba[i + 3] = a;
  };
  const fill = rgb(color), frame = [83, 46, 61], light = mix(fill, [255, 255, 255], 0.35), ink = [38, 28, 24];
  const m = inset ? 8 : 0, top = tall ? 11 : 10, bottom = top + 15, left = 1 + m, right = w - 2 - m;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const edge = y === top || y === bottom || x === left || x === right;
      set(x, y, edge ? frame : y === top + 1 ? light : fill);
    }
  }
  if (hang) for (const x of [left + 3, right - 3]) for (let y = 0; y < top; y++) set(x, y, [70, 66, 80]);
  else for (let x = left + 1; x <= right + 1; x++) set(x, bottom + 1, [0, 0, 0], 80);      // a soft shadow on the wall
  let s = signText(text);
  const cap = signCapacity(tiles - (inset ? 1 : 0));
  if (s.length > cap) s = s.slice(0, Math.max(1, cap - 1)).trimEnd() + '.';
  const tw = s.length * ADVANCE - 1, x0 = Math.floor((w - tw) / 2), y0 = top + Math.floor((bottom - top + 1 - 7) / 2);
  [...s].forEach((c, k) => {
    G[c].forEach((row, dy) => { for (let dx = 0; dx < 5; dx++) if (row[dx] === '#') set(x0 + k * ADVANCE + dx, y0 + dy, ink); });
  });
  return { w, h, rgba };
}

// ---- PNG ---------------------------------------------------------------------------------------------------------

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const head = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, 'ascii'), data]), crc = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, crc]);
}

export function encodePng({ w, h, rgba }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;       // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Replace the signs in `root` (an external asset directory) with these: [{ id, text, tiles, color, tall?, hang? }]. */
export function writeSignAssets(root, signs, guard = ownPath) {
  const dir = path.join(root, 'assets', 'furniture');
  fs.rmSync(guard(root), { recursive: true, force: true });
  for (const s of signs) {
    const d = path.join(dir, s.id);
    fs.mkdirSync(guard(d), { recursive: true });
    const img = signImage(s.text, s.tiles, s.color, s.tall, s.hang, s.inset);
    fs.writeFileSync(guard(path.join(d, `${s.id}.png`)), encodePng(img));
    fs.writeFileSync(guard(path.join(d, 'manifest.json')), JSON.stringify({
      id: s.id, name: `Sign: ${s.text}`, category: 'wall', type: 'asset', file: `${s.id}.png`,
      width: img.w, height: img.h, footprintW: s.tiles, footprintH: img.h / 16,
      // walk-through: a tall one may span a door, a hanging one hangs over the floor
      canPlaceOnWalls: !s.hang, canPlaceOnSurfaces: false, backgroundTiles: s.tall || s.hang ? img.h / 16 : 1,
    }, null, 1));
  }
}
