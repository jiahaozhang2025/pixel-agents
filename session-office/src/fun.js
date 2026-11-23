// Games and comforts, drawn here as pixel art (props.js writes them): for the break room a pool table, a foosball
// table, a dartboard, a pinball machine, a jukebox and a neon PLAY sign; and a stone fireplace, a coffee bar with its
// stools and bean bags, which the office no longer places (it had a lounge once) but which stay in the layout editor.
import { paint } from './cubicles.js';
import { drawText } from './signs.js';

/** Rectangles filling a disc of radius r about (cx, cy). */
const disc = (cx, cy, r, ch) => {
  const ops = [];
  for (let y = Math.ceil(cy - r); y <= Math.floor(cy + r); y++) {
    const dx = Math.floor(Math.sqrt(Math.max(0, r * r - (y - cy) ** 2)));
    ops.push([cx - dx, y, 2 * dx + 1, 1, ch]);
  }
  return ops;
};

// a pool table: mahogany rails with brass sights, green felt, six pockets, the balls racked at the far end, the cue
// ball and a cue lying on the felt
const POOL_TABLE = paint(48, 32, [
  [2, 30, 44, 2, 'z'],
  [3, 27, 3, 3, '4'], [42, 27, 3, 3, '4'], [22, 27, 4, 3, '4'],
  [1, 3, 46, 22, '2'], [1, 3, 46, 1, '1'], [1, 24, 46, 1, '3'], [1, 25, 46, 3, '3'], [1, 25, 46, 1, '4'],
  [5, 6, 38, 16, 'U'], [5, 6, 38, 1, 'V'], [5, 6, 1, 16, 'V'],
  [3, 4, 3, 3, 'k'], [42, 4, 3, 3, 'k'], [3, 21, 3, 3, 'k'], [42, 21, 3, 3, 'k'], [22, 4, 4, 2, 'k'], [22, 22, 4, 2, 'k'],
  [12, 4, 1, 1, 'O'], [34, 4, 1, 1, 'O'], [12, 23, 1, 1, 'O'], [34, 23, 1, 1, 'O'], [2, 13, 1, 1, 'O'], [45, 13, 1, 1, 'O'],
  [33, 13, 2, 2, 'y'], [35, 12, 2, 2, 'R'], [35, 14, 2, 2, 'B'], [37, 11, 2, 2, 'o'], [37, 13, 2, 2, 'k'], [37, 15, 2, 2, 'P'],
  [39, 10, 2, 2, 'L'], [39, 12, 2, 2, 'r'], [39, 14, 2, 2, 'b'], [39, 16, 2, 2, 'y'],
  [13, 13, 2, 2, 'W'], [6, 18, 16, 1, 'N'], [6, 18, 3, 1, 'k'], [21, 18, 1, 1, 'W'],
]);

// a foosball table, its pitch running away from the viewer: the rods across it, handles out either side, the red and
// blue players on them, a ball on the centre line
const FOOSBALL = paint(32, 32, [
  [6, 30, 20, 2, 'z'],
  [7, 26, 2, 4, 'k'], [23, 26, 2, 4, 'k'],
  [6, 2, 20, 24, 'N'], [6, 2, 20, 1, 't'], [6, 22, 20, 4, 'n'], [6, 22, 20, 1, 'k'],
  [8, 4, 16, 17, 'U'], [8, 12, 16, 1, 'W'], [13, 4, 6, 1, 'k'], [13, 20, 6, 1, 'k'],
  ...[6, 10, 14, 18].flatMap((y, i) => [
    [1, y, 30, 1, 'Z'], [0, y - 1, 3, 3, 'k'], [29, y - 1, 3, 3, 'k'],
    ...(i % 2 ? [[11, y - 1, 2, 3, 'B'], [19, y - 1, 2, 3, 'B']] : [[10, y - 1, 2, 3, 'R'], [15, y - 1, 2, 3, 'R'], [20, y - 1, 2, 3, 'R']]),
  ]),
  [15, 15, 2, 2, 'W'],
]);

// a dartboard on the wall: its rim, the doubles ring, the segments' wires, the bull; three darts in it
const DARTBOARD = paint(16, 32, [
  ...disc(8, 13, 7, 'K'), ...disc(8, 13, 6, 'R'), ...disc(8, 13, 5, '%'),
  ...Array.from({ length: 9 }, (_, k) => [[4 + k, 13, 1, 1, 'k'], [8, 9 + k, 1, 1, 'k'], [5 + Math.floor((k * 6) / 8), 10 + Math.floor((k * 6) / 8), 1, 1, 'k'], [11 - Math.floor((k * 6) / 8), 10 + Math.floor((k * 6) / 8), 1, 1, 'k']]).flat(),
  ...disc(8, 13, 2, 'L'), [8, 13, 1, 1, 'R'],
  [10, 11, 3, 1, 'g'], [13, 10, 2, 3, 'y'], [5, 15, 3, 1, 'g'], [3, 14, 2, 3, 'B'], [9, 8, 1, 3, 'g'], [9, 6, 1, 2, 'R'],
  [3, 22, 10, 6, 'K'], [4, 23, 8, 4, 'k'], [5, 24, 3, 1, 'W'], [5, 26, 5, 1, 'W'],
]);

// a pinball machine: its lit backbox, the playfield with bumpers and flippers, legs
const PINBALL = paint(16, 32, [
  [2, 30, 12, 2, 'z'],
  [3, 26, 1, 5, 'g'], [12, 26, 1, 5, 'g'],
  [2, 1, 12, 10, 'k'], [3, 2, 10, 7, 'p'], [4, 3, 8, 2, 'Q'], [5, 5, 6, 2, 'Y'], [4, 8, 8, 1, 'o'],
  [2, 11, 12, 13, 'K'], [3, 12, 10, 11, 'b'], [5, 13, 2, 2, 'R'], [9, 14, 2, 2, 'y'], [7, 17, 2, 2, 'T'],
  [4, 20, 3, 1, 'W'], [9, 20, 3, 1, 'W'], [8, 18, 1, 1, 'Z'],
  [2, 23, 12, 3, 'P'], [7, 24, 2, 1, 'o'],
]);

// a jukebox: a lit arch over records behind glass, the song buttons, the speaker, neon down its sides
const JUKEBOX = paint(16, 32, [
  [2, 30, 12, 2, 'z'],
  [2, 9, 12, 21, 'n'], [2, 27, 12, 3, 'N'],
  [3, 5, 10, 5, 'o'], [4, 4, 8, 1, 'Y'], [5, 3, 6, 1, 'y'], [5, 4, 6, 1, 'Q'],
  [3, 6, 1, 20, 'Q'], [12, 6, 1, 20, 'Q'],
  [4, 8, 8, 6, 'c'], [5, 9, 6, 1, 'k'], [5, 11, 6, 1, 'k'], [6, 10, 4, 1, 'R'], [6, 12, 4, 1, 'y'],
  [4, 15, 8, 3, 'W'], [5, 16, 1, 1, 'R'], [7, 16, 1, 1, 'B'], [9, 16, 1, 1, 'y'],
  [4, 19, 8, 7, 'K'], [4, 20, 8, 1, 'g'], [4, 22, 8, 1, 'g'], [4, 24, 8, 1, 'g'],
]);

// a neon sign on the wall: PLAY in pink inside a blue tube, high on the wall (the lower part of the piece left clear,
// for what stands under it)
const NEON_SIGN = (() => {
  const ops = [[2, 6, 28, 1, 'T'], [2, 21, 28, 1, 'T'], [1, 7, 1, 14, 'T'], [30, 7, 1, 14, 'T']];
  const lit = [];
  drawText((x, y) => lit.push([x, y]), 'PLAY', 5, 10, null, 1);
  for (const [x, y] of lit) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ops.push([x + dx, y + dy, 1, 1, 'a']);
  for (const [x, y] of lit) ops.push([x, y, 1, 1, 'Q']);
  return paint(32, 48, ops);
})();

// a bean bag, seen from behind (whoever sits in it faces away, toward the TV)
const BEANBAG = (m, d, l) => paint(16, 16, [
  [3, 15, 10, 1, 'z'],
  [2, 7, 12, 8, m], [3, 6, 10, 1, m], [4, 5, 8, 1, m], [1, 9, 1, 5, m], [14, 9, 1, 5, m],
  [2, 12, 12, 3, d], [1, 12, 1, 2, d], [14, 12, 1, 2, d], [5, 6, 5, 2, l], [4, 8, 3, 1, l],
]);

// a stone fireplace against the wall: its chimney breast in courses of stone, a walnut mantel with candles, a clock and
// a plant, the fire on its logs, a stone hearth, a basket of logs beside it
const FIREPLACE = (() => {
  const ops = [[1, 46, 46, 2, 'z'], [4, 0, 40, 42, '&']];
  for (let y = 0; y < 42; y += 6) {
    ops.push([4, y + 5, 40, 1, '+']);
    for (let x = 4 + ((y / 6) % 2) * 5; x < 44; x += 10) ops.push([x, y, 1, 5, '+'], [x + 1, y, 3, 1, '=']);
  }
  ops.push([4, 0, 1, 42, '+'], [43, 0, 1, 42, '+']);
  ops.push([1, 14, 46, 4, 'M'], [1, 14, 46, 1, 'I'], [1, 17, 46, 1, 'H']);
  ops.push([7, 8, 2, 6, 'W'], [7, 6, 2, 2, 'y'], [10, 10, 2, 4, 'W'], [10, 8, 2, 2, 'y'],
    [20, 5, 8, 9, 'N'], [21, 6, 6, 6, '%'], [23, 7, 1, 3, 'k'], [24, 9, 2, 1, 'k'],
    [37, 10, 5, 4, 'o'], [36, 5, 7, 5, 'L'], [38, 4, 3, 2, 'm']);
  ops.push([12, 21, 24, 20, 'k'], [13, 22, 22, 18, 'K'], [14, 20, 20, 1, 'k']);
  ops.push([16, 31, 16, 7, '@'], [18, 27, 12, 10, '#'], [20, 24, 3, 4, '#'], [26, 23, 3, 5, '#'], [20, 30, 8, 7, 'y'], [22, 33, 4, 4, 'Y']);
  ops.push([15, 37, 18, 3, 'n'], [17, 36, 6, 1, 'N'], [25, 36, 6, 1, 'N']);
  ops.push([0, 41, 48, 5, '='], [0, 41, 48, 1, '%'], [0, 45, 48, 1, '+']);
  ops.push([1, 34, 9, 7, 'N'], [1, 34, 9, 1, 'n'], [2, 31, 3, 3, 'n'], [5, 30, 3, 4, 'n'], [3, 30, 2, 1, 't'], [6, 29, 1, 1, 't']);
  return paint(48, 48, ops);
})();

// the coffee bar: a walnut top, a front of cream tiles with a brass foot rail; on it an espresso machine with cups on
// top, a glass case of pastries, a tip jar and a stack of cups
const COFFEE_BAR = (() => {
  const ops = [[1, 30, 46, 2, 'z'], [0, 15, 48, 12, '%']];
  for (const y of [18, 22]) ops.push([0, y, 48, 1, 'C']);
  for (let row = 0; row < 3; row++) for (let x = (row % 2) * 4; x < 48; x += 8) ops.push([x, 15 + row * 4, 1, 3, 'C']);
  ops.push([0, 9, 48, 6, 'I'], [0, 9, 48, 1, 'O'], [0, 14, 48, 1, 'H'], [0, 25, 48, 1, '8'], [0, 27, 48, 3, 'H']);
  ops.push([3, 2, 12, 8, 'Z'], [3, 2, 12, 1, 'W'], [4, 4, 10, 4, 'K'], [6, 8, 2, 1, 'k'], [10, 8, 2, 1, 'k'],
    [4, 0, 3, 2, 'W'], [8, 0, 3, 2, 'W'], [6, 9, 2, 1, 'W'], [5, 5, 2, 1, 'R'], [11, 5, 2, 1, 'L']);
  ops.push([20, 1, 14, 9, 'c'], [20, 1, 14, 1, 'h'], [20, 9, 14, 1, 'Z'], [22, 5, 3, 2, 'o'], [26, 5, 3, 2, 't'], [30, 5, 2, 2, 'y'], [23, 7, 4, 1, 'N'], [28, 7, 3, 1, 'a']);
  ops.push([37, 5, 3, 5, 'c'], [37, 8, 3, 2, 'y'], [42, 3, 4, 7, 'W'], [42, 5, 4, 1, 'w'], [42, 7, 4, 1, 'w']);
  return paint(48, 32, ops);
})();

// a bar stool, seen from behind: a red seat on a chrome post
const BAR_STOOL = paint(16, 16, [
  [4, 15, 8, 1, 'z'],
  [4, 14, 8, 1, 'Z'], [7, 8, 2, 6, 'Z'], [5, 11, 6, 1, 'Z'],
  [4, 4, 8, 4, 'R'], [5, 3, 6, 1, 'R'], [4, 7, 8, 1, 'r'], [6, 4, 3, 1, 'a'],
]);

/** The sprites, in props.js's format. `orientation`: the way whoever sits there faces ('back': up, away from the viewer). */
export const FUN_SPRITES = {
  SO_POOL_TABLE: { name: 'Pool table', category: 'decor', foot: [3, 2], bg: 0, rows: POOL_TABLE },
  SO_FOOSBALL: { name: 'Foosball table', category: 'decor', foot: [2, 2], bg: 1, rows: FOOSBALL },
  SO_DARTBOARD: { name: 'Dartboard', category: 'wall', wall: true, foot: [1, 2], bg: 0, rows: DARTBOARD },
  SO_PINBALL: { name: 'Pinball machine', category: 'electronics', foot: [1, 2], bg: 1, rows: PINBALL },
  SO_JUKEBOX: { name: 'Jukebox', category: 'electronics', foot: [1, 2], bg: 1, rows: JUKEBOX },
  SO_NEON_SIGN: { name: 'Neon sign: PLAY', category: 'wall', wall: true, foot: [2, 3], bg: 0, rows: NEON_SIGN },
  SO_BEANBAG_R: { name: 'Bean bag', category: 'chairs', foot: [1, 1], bg: 0, orientation: 'back', rows: BEANBAG('R', 'r', 'a') },
  SO_BEANBAG_B: { name: 'Bean bag', category: 'chairs', foot: [1, 1], bg: 0, orientation: 'back', rows: BEANBAG('B', 'b', 'c') },
  SO_BEANBAG_Y: { name: 'Bean bag', category: 'chairs', foot: [1, 1], bg: 0, orientation: 'back', rows: BEANBAG('y', 'o', 'Y') },
  SO_FIREPLACE: { name: 'Fireplace', category: 'decor', foot: [3, 3], bg: 2, rows: FIREPLACE },
  SO_COFFEE_BAR: { name: 'Coffee bar', category: 'desks', foot: [3, 2], bg: 0, rows: COFFEE_BAR },
  SO_BAR_STOOL: { name: 'Bar stool', category: 'chairs', foot: [1, 1], bg: 0, orientation: 'back', rows: BAR_STOOL },
};
