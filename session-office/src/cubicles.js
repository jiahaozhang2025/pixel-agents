// The cubicles, drawn here as pixel art (like props.js, which writes them): a desk against the block's outer
// partition with a shelf of odds and ends on it, its monitor (dark, or lit while its session works), a desk lamp, a
// grey office chair, the cork partitions with wood trim between cubicles (a few with photos pinned to them, one with
// dolls sitting on its top rail, some with a lab coat hung on them), a bunny plush for a desk, and the filing cabinets at the end of the aisle with board games or bottles on top. Each is
// drawn for a cubicle on the left wall (facing right, into the aisle); the right wall's are mirror images.

/** A sprite as rectangles: [x, y, w, h, palette letter], later ones on top. */
export function paint(w, h, ops) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const [x, y, ww, hh, ch] of ops) {
    for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (i >= 0 && j >= 0 && i < w && j < h) g[j][i] = ch;
  }
  return g.map((r) => r.join(''));
}
export const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));
/** Deterministic speckles of the cork. */
const speckles = (x0, y0, w, h, ch, seed) => {
  const out = [];
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const n = Math.sin((x * 12.9898 + y * 78.233 + seed) * 43.7) * 43758.5;
      if (n - Math.floor(n) > 0.86) out.push([x, y, 1, 1, ch]);
    }
  }
  return out;
};

// the desk's top and front, from the top of its tiles to the bottom (so that it stands right against the platform,
// the partition or the outer wall); along its outer edge the block's wooden partition (its top rail: half of it, so
// that two blocks side by side, back to back, share one) with a shelf of odds and ends hung on it; then what is on
// the desk (three kinds of clutter)
const DESK = [
  [5, 0, 25, 26, 'd'], [5, 0, 25, 1, 'x'], [5, 26, 25, 6, 'D'], [29, 0, 1, 26, 'D'],
  [0, 0, 2, 32, 'x'], [1, 0, 1, 32, 'X'],
  [2, 0, 3, 32, 'X'], [2, 0, 1, 32, 'x'],
  [2, 2, 3, 4, 'a'], [3, 1, 1, 1, 'W'], [2, 7, 3, 3, 'W'], [2, 11, 3, 2, 'b'], [2, 13, 3, 2, 'r'],
  [2, 17, 3, 3, 'L'], [3, 16, 1, 1, 'm'], [2, 22, 3, 3, 'w'], [3, 26, 2, 3, 'y'],
  [20, 6, 4, 11, 'K'], [21, 7, 2, 9, 'g'], [21, 19, 2, 3, 'G'],
];
const CLUTTER = {
  A: [[8, 18, 8, 6, 'W'], [9, 19, 6, 1, 'G'], [9, 21, 5, 1, 'G'], [25, 21, 3, 3, 'w'], [26, 22, 1, 1, 'n']],
  B: [[7, 17, 6, 6, 't'], [8, 15, 2, 2, 't'], [11, 15, 2, 2, 't'], [9, 18, 1, 1, 'k'], [11, 18, 1, 1, 'k'],
    [9, 20, 3, 2, 'i'], [15, 20, 5, 4, 'R'], [15, 20, 5, 1, 'r'], [25, 20, 3, 3, 'w'], [26, 21, 1, 1, 'n']],
  C: [[8, 19, 9, 5, 'b'], [8, 19, 9, 1, 'B'], [9, 21, 7, 1, 'W'], [24, 20, 4, 4, 'n'], [24, 18, 4, 2, 'L'], [25, 17, 2, 1, 'm']],
};
const deskRows = (k) => paint(32, 32, [...DESK, ...CLUTTER[k]]);

// the monitor: seen from the side, its screen toward the chair
const monitor = (on) => paint(16, 32, [
  [6, 21, 7, 2, 'K'], [8, 16, 2, 5, 'k'],
  [6, 3, 5, 13, 'k'], [6, 2, 6, 1, 'g'], [7, 4, 3, 11, 'K'],
  [10, 3, 3, 13, on ? 'c' : 'K'], [11, 4, 1, 4, on ? 'h' : 'g'], [10, 3, 3, 1, 'g'],
  ...(on ? [[13, 5, 1, 9, 'h'], [10, 9, 2, 1, 'B'], [10, 11, 2, 1, 'B']] : []),
]);

// the desk lamp: a small banker's lamp in the desk's back corner by the chair (its own tile, the desk's inner half): a
// green glass shade with a brass rim, a brass stem and foot. The office lights it after dusk at a desk someone sits at
// (its light and the glow under the shade are drawn by the office's own build, daylight.ts).
const LAMP = paint(16, 16, [
  [8, 11, 6, 1, 'z'],
  [8, 9, 5, 2, 'X'], [9, 9, 3, 1, '8'],
  [10, 5, 1, 4, '8'],
  [8, 1, 5, 1, 'l'], [7, 2, 7, 2, '9'], [8, 2, 3, 1, 'm'], [12, 2, 2, 2, 'l'],
  [7, 4, 7, 1, '8'], [13, 4, 1, 1, 'X'],
]);

// the office chair, its back away from the desk
const CHAIR = paint(16, 16, [
  [3, 14, 10, 1, 'k'], [2, 15, 3, 1, 'k'], [11, 15, 3, 1, 'k'], [7, 15, 2, 1, 'k'],
  [7, 11, 2, 3, 'K'],
  [1, 6, 10, 5, 'e'], [1, 6, 10, 1, 'E'], [1, 10, 10, 1, 'K'],
  [11, 0, 4, 11, 'e'], [11, 0, 4, 1, 'E'], [14, 0, 1, 11, 'K'],
]);

// a partition: three tiles of cork from the block's outer partition to the aisle (meeting it, and the next block's
// partition beyond, in one line), its foot on the next cubicle; at the aisle end only the cork's edge (its return,
// SO_CUBE_RETURN, goes on up along the aisle from its top)
const PANEL = [
  [0, 11, 48, 18, 'u'], [0, 8, 48, 2, 'x'], [0, 10, 48, 1, 'X'], [0, 28, 48, 1, 'q'], [0, 29, 48, 3, 'X'],
  [0, 7, 2, 25, 'x'], [1, 7, 1, 25, 'X'],
  [47, 8, 1, 24, 'X'],
];
const PANEL_EXTRA = {
  plain: [],
  photos: [[6, 14, 6, 5, 'W'], [7, 15, 4, 3, 'B'], [14, 13, 5, 6, 'W'], [15, 14, 3, 4, 'L'], [21, 15, 6, 5, 'W'], [22, 16, 4, 3, 'o'],
    [29, 14, 4, 4, 'Y'], [5, 21, 7, 4, 'W'], [6, 22, 5, 2, 'P']],
  coat: [[36, 11, 2, 2, 'G'], [33, 12, 9, 3, 'J'], [33, 15, 9, 15, 'j'], [32, 15, 2, 10, 'j'], [41, 15, 2, 10, 'j'],
    [37, 15, 1, 14, 'v'], [35, 13, 5, 2, 'W'], [34, 20, 2, 2, 'J']],
};
// dolls sitting on the top rail, their legs hanging over the cork: a teddy bear and a chick (over the desk once the
// partition is mirrored for a cubicle on the right), with photos pinned below them
const BEAR = (x) => [
  [x + 1, 0, 2, 1, 'N'], [x + 6, 0, 2, 1, 'N'], [x + 1, 1, 7, 4, 't'], [x + 1, 1, 1, 1, 'N'], [x + 7, 1, 1, 1, 'N'],
  [x + 2, 3, 1, 1, 'k'], [x + 6, 3, 1, 1, 'k'], [x + 3, 4, 3, 1, 'i'], [x + 4, 4, 1, 1, 'n'],
  [x + 2, 5, 5, 1, 't'], [x, 6, 9, 2, 't'], [x + 1, 8, 7, 1, 't'], [x + 3, 6, 3, 3, 'i'], [x + 2, 7, 5, 1, 'i'],
  [x + 1, 9, 2, 2, 't'], [x + 6, 9, 2, 2, 't'], [x + 1, 11, 2, 1, 'i'], [x + 6, 11, 2, 1, 'i'],
];
const CHICK = (x) => [
  [x + 1, 3, 3, 1, 'y'], [x, 4, 4, 5, 'y'], [x + 4, 5, 1, 4, 'y'], [x + 2, 5, 1, 1, 'k'], [x + 4, 4, 1, 1, 'o'],
  [x + 1, 6, 2, 2, 'Y'], [x + 1, 9, 1, 2, 'o'], [x + 3, 9, 1, 2, 'o'],
];
PANEL_EXTRA.dolls = [...PANEL_EXTRA.photos, ...BEAR(12), ...CHICK(23)];
const panelRows = (k) => paint(48, 32, [...PANEL, ...speckles(2, 11, 44, 16, 'q', 7), ...PANEL_EXTRA[k]]);

// a pink bunny plush sitting on a desk (its own piece, standing on the desk's lower half): long ears, a cream tummy and
// feet
const BUNNY = paint(16, 32, [
  [7, 25, 9, 1, 'z'],
  [8, 12, 1, 4, 'a'], [12, 12, 1, 4, 'a'], [7, 13, 1, 3, 'a'], [11, 13, 1, 3, 'a'], [8, 13, 1, 2, 'Q'], [12, 13, 1, 2, 'Q'],
  [7, 16, 7, 4, 'a'], [6, 17, 9, 2, 'a'], [8, 17, 1, 1, 'k'], [12, 17, 1, 1, 'k'], [10, 18, 1, 1, 'Q'],
  [7, 20, 7, 4, 'a'], [6, 21, 9, 2, 'a'], [8, 20, 5, 4, 'i'], [7, 24, 2, 1, 'i'], [12, 24, 2, 1, 'i'],
]);

// a partition's return: a short length of partition along the aisle beside the chair, from the partition's top (or the
// block's foot against the outer wall) up to the chair, so that the cubicle is wrapped round on three sides; seen
// from above, its top rail
const RETURN = (h) => paint(16, 16, [[12, 0, 3, h, 'x'], [15, 0, 1, h, 'X'], [12, 0, 4, 1, 'X']]);
// the foot of a block against the outer wall: the top rail of a low partition along it, from one side to the other
const FOOT = paint(160, 16, [[0, 13, 160, 2, 'x'], [0, 15, 160, 1, 'X']]);

// a filing cabinet at the end of the aisle, and what is on it
const CABINET = [
  [1, 30, 14, 2, 'z'],
  [2, 13, 12, 17, 'f'], [2, 11, 12, 2, 'W'], [13, 13, 1, 17, 'F'], [2, 21, 12, 1, 'F'], [2, 29, 12, 1, 'F'],
  [6, 16, 4, 1, 'g'], [6, 25, 4, 1, 'g'],
];
const ON_TOP = {
  GAMES: [[3, 8, 10, 3, 'r'], [3, 8, 10, 1, 'R'], [4, 5, 8, 3, 'B'], [4, 5, 8, 1, 'c'], [3, 2, 10, 3, 'y'], [3, 2, 10, 1, 'Y'], [5, 3, 3, 1, 'r']],
  BOTTLES: [[3, 4, 2, 7, 'W'], [3, 3, 2, 1, 'B'], [6, 4, 2, 7, 'h'], [6, 3, 2, 1, 'r'], [9, 4, 2, 7, 'W'], [9, 3, 2, 1, 'B'],
    [11, 6, 2, 5, 'a'], [11, 5, 2, 1, 'W']],
};
const cabinetRows = (k) => paint(16, 32, [...CABINET, ...ON_TOP[k]]);

/** The sprites, in props.js's format. `member`: part of a group below, not an item of its own. */
export const CUBICLE_SPRITES = {
  ...Object.fromEntries(['A', 'B', 'C'].flatMap((k) => [
    [`SO_CUBE_DESK_${k}`, { name: 'Cubicle desk', category: 'desks', foot: [2, 2], bg: 0, rows: deskRows(k) }],
    [`SO_CUBE_DESK_${k}_R`, { name: 'Cubicle desk', category: 'desks', foot: [2, 2], bg: 0, rows: mirror(deskRows(k)) }],
  ])),
  SO_MONITOR_L_OFF: { name: 'Monitor', category: 'electronics', foot: [1, 2], bg: 1, surface: true, member: true, rows: monitor(false) },
  SO_MONITOR_L_ON: { name: 'Monitor', category: 'electronics', foot: [1, 2], bg: 1, surface: true, member: true, rows: monitor(true) },
  SO_MONITOR_R_OFF: { name: 'Monitor', category: 'electronics', foot: [1, 2], bg: 1, surface: true, member: true, rows: mirror(monitor(false)) },
  SO_MONITOR_R_ON: { name: 'Monitor', category: 'electronics', foot: [1, 2], bg: 1, surface: true, member: true, rows: mirror(monitor(true)) },
  SO_DESK_LAMP: { name: 'Desk lamp', category: 'decor', foot: [1, 1], bg: 0, surface: true, rows: LAMP },
  SO_DESK_LAMP_R: { name: 'Desk lamp', category: 'decor', foot: [1, 1], bg: 0, surface: true, rows: mirror(LAMP) },
  SO_CHAIR_L: { name: 'Office chair', category: 'chairs', foot: [1, 1], bg: 0, rows: CHAIR },
  SO_CHAIR_R: { name: 'Office chair', category: 'chairs', foot: [1, 1], bg: 0, rows: mirror(CHAIR) },
  SO_DOLL_BUNNY: { name: 'Bunny plush', category: 'decor', foot: [1, 2], bg: 1, surface: true, rows: BUNNY },
  ...Object.fromEntries(['plain', 'photos', 'dolls', 'coat'].flatMap((k) => [
    [`SO_PARTITION_${k.toUpperCase()}`, { name: 'Partition', category: 'misc', foot: [3, 2], bg: 1, rows: panelRows(k) }],
    [`SO_PARTITION_${k.toUpperCase()}_R`, { name: 'Partition', category: 'misc', foot: [3, 2], bg: 1, rows: mirror(panelRows(k)) }],
  ])),
  SO_CUBE_RETURN: { name: 'Partition return', category: 'misc', foot: [1, 1], bg: 0, rows: RETURN(9) },
  SO_CUBE_RETURN_R: { name: 'Partition return', category: 'misc', foot: [1, 1], bg: 0, rows: mirror(RETURN(9)) },
  SO_CUBE_RETURN_WALL: { name: 'Partition return', category: 'misc', foot: [1, 1], bg: 0, rows: RETURN(16) },
  SO_CUBE_RETURN_WALL_R: { name: 'Partition return', category: 'misc', foot: [1, 1], bg: 0, rows: mirror(RETURN(16)) },
  SO_CUBE_FOOT: { name: 'Block foot', category: 'misc', foot: [10, 1], bg: 1, rows: FOOT },
  SO_CABINET_GAMES: { name: 'Filing cabinet', category: 'storage', foot: [1, 2], bg: 1, rows: cabinetRows('GAMES') },
  SO_CABINET_BOTTLES: { name: 'Filing cabinet', category: 'storage', foot: [1, 2], bg: 1, rows: cabinetRows('BOTTLES') },
};

/** On/off pairs Pixel Agents switches by itself (a monitor lights up while the session at its desk works). */
export const CUBICLE_GROUPS = {
  SO_MONITOR_L: { name: 'Monitor', category: 'electronics', foot: [1, 2], bg: 1, surface: true, off: 'SO_MONITOR_L_OFF', on: 'SO_MONITOR_L_ON' },
  SO_MONITOR_R: { name: 'Monitor', category: 'electronics', foot: [1, 2], bg: 1, surface: true, off: 'SO_MONITOR_R_OFF', on: 'SO_MONITOR_R_ON' },
};
