// The head office's and the reception's own furniture, drawn here as pixel art (props.js writes them): the head's L-shaped
// mahogany desk (its long side and its wing) and leather chairs, a big TV on a low console, and for the reception a long
// counter with a stone top and a fluted walnut front. (A big walnut desk, a wooden partition seen end on, a fountain, a
// marble pillar, a gold sculpture and a grand piano are kept for the layout editor; the floor plan uses them no more.)
import { paint } from './cubicles.js';

// the head's desk: walnut, brass handles, a green banker's lamp, papers, a name plate, pens (its PCs stand on it)
const EXEC_DESK = paint(80, 32, [
  [2, 30, 76, 2, 'z'],
  [0, 4, 80, 20, 'N'], [0, 4, 80, 1, 't'], [0, 23, 80, 1, 'n'], [0, 24, 80, 6, 'n'], [0, 24, 80, 1, 'k'],
  [4, 26, 12, 3, 'N'], [64, 26, 12, 3, 'N'], [9, 27, 2, 1, 'y'], [69, 27, 2, 1, 'y'], [34, 26, 12, 3, 'N'], [39, 27, 2, 1, 'y'],
  [3, 10, 11, 9, 'W'], [4, 12, 8, 1, 'G'], [4, 14, 7, 1, 'G'], [4, 16, 8, 1, 'G'],
  [36, 7, 9, 3, 'l'], [37, 6, 7, 1, 'L'], [39, 10, 2, 6, 'y'], [37, 16, 6, 2, 'y'],
  [66, 18, 12, 4, 'y'], [67, 19, 10, 2, 'n'],
  [70, 9, 4, 6, 'K'], [70, 7, 1, 2, 'R'], [72, 7, 1, 2, 'B'], [73, 8, 1, 1, 'Y'],
]);

// a big TV on a low console, its screen toward the room (a landscape on it)
const BIG_TV = paint(48, 32, [
  [2, 30, 44, 2, 'z'],
  [2, 22, 44, 8, 'n'], [2, 22, 44, 1, 'N'], [6, 24, 15, 5, 'N'], [27, 24, 15, 5, 'N'], [19, 26, 1, 2, 'y'], [28, 26, 1, 2, 'y'],
  [21, 19, 6, 3, 'K'],
  [3, 0, 42, 20, 'k'], [5, 2, 38, 16, 'B'], [5, 2, 38, 6, 'c'], [5, 2, 38, 2, 'h'],
  [30, 4, 4, 4, 'Y'], [5, 11, 38, 7, 'L'], [5, 10, 14, 2, 'l'], [24, 9, 12, 3, 'l'], [5, 15, 38, 3, 'm'],
  [8, 13, 3, 3, 'l'], [36, 12, 3, 4, 'l'], [3, 0, 42, 1, 'K'],
]);

// a wooden partition running away from the viewer: its top rail, and its cork end at the front
const PARTITION_V = paint(16, 32, [
  [10, 3, 2, 27, 'z'],
  [6, 0, 4, 22, 'x'], [6, 0, 1, 22, 'X'], [9, 0, 1, 22, 'X'],
  [6, 20, 4, 9, 'u'], [6, 27, 4, 2, 'X'], [6, 20, 4, 1, 'x'],
]);

// the reception desk: a long counter, a pale stone top with a brass inlay along its edge, a fluted walnut front with a
// brass emblem in the middle, a light along its foot; flowers in a glass vase at one end, a bell at the other, the
// visitors' book in the middle (the receptionists' monitors stand on it, seen from behind)
const RECEPTION_DESK = paint(96, 32, [
  [2, 30, 92, 2, 'z'],
  [1, 3, 94, 10, 'A'], [0, 4, 96, 8, 'A'], [1, 3, 94, 1, 'C'],
  [9, 9, 3, 1, 'C'], [12, 10, 2, 1, 'C'], [33, 5, 4, 1, 'C'], [37, 6, 2, 1, 'C'], [70, 8, 3, 1, 'C'], [73, 9, 3, 1, 'C'], [58, 4, 2, 1, 'C'],
  [0, 12, 96, 1, '8'], [0, 13, 96, 1, 'O'],
  [0, 14, 96, 13, 'M'],
  ...Array.from({ length: 31 }, (_, k) => [[2 + k * 3, 15, 1, 11, 'H'], [3 + k * 3, 15, 1, 11, 'I']]).flat(),
  [0, 14, 1, 13, 'H'], [95, 14, 1, 13, 'H'],
  [40, 16, 16, 9, '8'], [41, 17, 14, 7, 'O'], [43, 19, 10, 3, '8'], [44, 20, 8, 1, 'O'],
  [0, 26, 96, 1, 'O'], [1, 27, 94, 3, 'H'],
  // on the top: flowers in a glass vase, the visitors' book and a pen, a bell
  [7, 6, 4, 6, 'c'], [8, 7, 1, 4, 'h'], [6, 5, 6, 1, 'L'], [5, 1, 8, 4, 'R'], [6, 0, 2, 2, 'a'], [9, 1, 2, 2, 'Y'], [11, 2, 2, 2, 'a'],
  [42, 7, 12, 5, 'W'], [47, 7, 1, 5, 'w'], [43, 8, 3, 1, 'G'], [43, 10, 3, 1, 'G'], [49, 8, 3, 1, 'G'], [50, 11, 5, 1, 'k'],
  [85, 6, 5, 3, '8'], [86, 5, 3, 1, 'O'], [87, 4, 1, 1, '8'], [84, 9, 7, 1, 'H'],
]);

// the head's desk, mahogany, one height all round, an L whose corner is at the bottom right: the long side across the
// room with its front (plain panels) toward the door, and a wing rising from its right end along the right-hand wall
// (HEAD_DESK_SIDE). The head sits inside the corner, behind the long side, facing the room. On the long side a
// banker's lamp, folders, an open notebook, pens, a photo, the keyboard and, on its front edge, the name plate (the
// computer stands on it, seen from behind); on the wing a desk phone, a mug, the mouse, papers and a succulent.
const HEAD_DESK_TOP = paint(112, 32, [
  [1, 30, 111, 2, 'z'],
  [0, 0, 112, 21, '2'], [0, 0, 112, 1, '3'], [0, 21, 112, 1, '1'],
  [6, 4, 22, 1, '1'], [40, 13, 30, 1, '1'], [80, 3, 12, 1, '1'], [20, 17, 16, 1, '3'], [60, 8, 8, 1, '3'],
  [0, 22, 112, 7, '3'], [0, 22, 112, 1, '4'], [0, 29, 112, 1, '4'],
  [4, 24, 24, 4, '2'], [32, 24, 44, 4, '2'], [80, 24, 28, 4, '2'],
  [0, 0, 1, 30, '4'],
  // the lamp: brass foot and stem, a green shade lit underneath
  [10, 16, 7, 2, '8'], [12, 9, 2, 7, '8'], [8, 5, 11, 4, '9'], [9, 5, 9, 1, 'm'], [8, 9, 11, 1, 'O'],
  // folders, a notebook, a pen pot, a photo
  [25, 9, 12, 9, 'y'], [25, 9, 12, 1, 'B'], [26, 11, 10, 6, 'W'], [27, 13, 7, 1, 'G'],
  [44, 7, 15, 10, 'W'], [51, 7, 1, 10, 'w'], [45, 9, 5, 1, 'G'], [45, 11, 4, 1, 'G'], [53, 9, 5, 1, 'G'], [53, 11, 4, 1, 'G'], [56, 14, 6, 1, 'k'],
  [63, 9, 4, 7, 'K'], [63, 6, 1, 3, 'R'], [65, 5, 1, 4, 'B'], [66, 7, 1, 2, 'Y'],
  [70, 4, 9, 10, 'H'], [71, 5, 7, 8, 'c'], [71, 9, 7, 4, 'L'], [74, 7, 2, 2, 'Y'],
  // the keyboard in front of the head, and the name plate on the front edge, toward the room
  [97, 4, 13, 5, 'K'], [98, 5, 11, 1, 'g'], [98, 7, 11, 1, 'g'],
  [97, 13, 13, 5, 'H'], [98, 14, 11, 3, '8'], [99, 15, 9, 1, 'O'],
]);
const HEAD_DESK_SIDE = paint(32, 64, [
  [1, 62, 27, 2, 'z'],
  [0, 0, 28, 53, '2'], [0, 0, 28, 1, '3'], [27, 0, 1, 62, '4'], [0, 0, 1, 32, '4'],
  [6, 14, 1, 16, '1'], [20, 36, 1, 14, '1'], [13, 30, 1, 10, '3'], [23, 2, 1, 12, '3'],
  [0, 53, 28, 1, '1'], [0, 54, 28, 7, '3'], [0, 54, 28, 1, '4'], [0, 61, 28, 1, '4'], [4, 56, 20, 4, '2'],
  // at the far end a desk phone and a mug; papers and the mouse on its pad by the head; a succulent in the corner
  [14, 3, 9, 7, 'K'], [15, 4, 3, 5, 'k'], [19, 4, 3, 4, 'g'], [4, 4, 4, 4, 'W'], [8, 5, 1, 2, 'W'], [5, 4, 2, 1, 'n'],
  [12, 16, 12, 10, 'W'], [13, 18, 9, 1, 'G'], [13, 20, 8, 1, 'G'], [13, 22, 9, 1, 'G'], [14, 15, 12, 1, 'w'],
  [2, 20, 8, 7, 'k'], [4, 22, 3, 3, 'W'], [5, 22, 1, 1, 'G'],
  [13, 40, 6, 5, 'W'], [13, 44, 6, 1, 'w'], [12, 36, 8, 4, 'L'], [14, 35, 4, 2, 'm'], [15, 37, 2, 2, 'l'],
]);

// the head's chair: dark leather, a high back with buttons. EXEC_CHAIR faces the room (the head sits behind the
// desk); EXEC_CHAIR_R, toward the right, is kept for the editor.
const EXEC_CHAIR = paint(16, 16, [
  [3, 14, 10, 1, 'k'], [2, 15, 3, 1, 'k'], [11, 15, 3, 1, 'k'], [7, 15, 2, 1, 'k'], [7, 12, 2, 2, 'K'],
  [3, 0, 10, 9, '6'], [3, 0, 10, 1, '7'], [3, 0, 1, 9, '5'], [12, 0, 1, 9, '5'],
  [5, 3, 1, 1, '5'], [10, 3, 1, 1, '5'], [7, 5, 2, 1, '5'], [5, 7, 1, 1, '5'], [10, 7, 1, 1, '5'],
  [2, 8, 12, 4, '6'], [2, 8, 12, 1, '7'], [2, 11, 12, 1, '5'], [1, 7, 2, 5, '5'], [13, 7, 2, 5, '5'], [1, 7, 2, 1, '7'], [13, 7, 2, 1, '7'],
]);
const EXEC_CHAIR_R = paint(16, 16, [
  [3, 14, 10, 1, 'k'], [2, 15, 3, 1, 'k'], [11, 15, 3, 1, 'k'], [7, 15, 2, 1, 'k'], [7, 11, 2, 3, 'K'],
  [5, 6, 10, 5, '6'], [5, 6, 10, 1, '7'], [5, 10, 10, 1, '5'], [6, 8, 8, 1, '5'],
  [1, 0, 5, 11, '6'], [1, 0, 5, 1, '7'], [1, 0, 1, 11, '5'], [3, 3, 1, 1, '5'], [3, 6, 1, 1, '5'], [5, 1, 1, 9, '5'],
]);

// a fountain: a round stone basin, a spout, water
const FOUNTAIN = (() => {
  const ops = [[2, 28, 28, 4, 'z']];
  const ellipse = (cx, cy, rx, ry, ch) => {
    for (let y = Math.ceil(cy - ry); y <= Math.floor(cy + ry); y++) {
      const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)));
      ops.push([Math.round(cx - dx), y, dx * 2 + 1, 1, ch]);
    }
  };
  ellipse(15.5, 20, 15, 9, 'G');
  ellipse(15.5, 19, 14, 8, 'w');
  ellipse(15.5, 19, 11, 6, 'B');
  ellipse(15.5, 18, 10, 5, 'c');
  ops.push([14, 6, 3, 12, 'W'], [15, 6, 1, 12, 'w'], [11, 5, 9, 2, 'w'], [11, 4, 9, 1, 'W']);
  ops.push([10, 2, 1, 3, 'h'], [20, 2, 1, 3, 'h'], [12, 1, 7, 1, 'h'], [15, 0, 1, 1, 'h'], [9, 5, 1, 4, 'h'], [21, 5, 1, 4, 'h']);
  ops.push([7, 16, 2, 1, 'h'], [22, 19, 2, 1, 'h'], [12, 21, 3, 1, 'h']);
  return paint(32, 32, ops);
})();

const PILLAR = paint(16, 32, [
  [3, 29, 12, 3, 'z'],
  [4, 6, 8, 22, 'W'], [6, 6, 1, 22, 'w'], [9, 6, 1, 22, 'w'], [11, 6, 1, 22, 'G'],
  [2, 2, 12, 4, 'y'], [2, 2, 12, 1, 'Y'], [2, 26, 12, 4, 'y'], [2, 26, 12, 1, 'Y'],
]);

const SCULPTURE = paint(16, 32, [
  [3, 30, 11, 2, 'z'],
  [3, 18, 10, 12, 'W'], [3, 18, 10, 2, 'w'], [12, 18, 1, 12, 'G'], [3, 28, 10, 2, 'G'],
  [7, 6, 3, 12, 'y'], [4, 7, 4, 3, 'Y'], [9, 10, 4, 3, 'o'], [6, 2, 4, 4, 'y'], [7, 3, 2, 2, 'Y'], [10, 13, 2, 3, 'y'],
]);

// a black grand piano, its lid's curve away to the right, the keys toward the room
const PIANO = (() => {
  const ops = [[3, 29, 42, 3, 'z']];
  for (let y = 3; y <= 22; y++) {
    const t = (y - 12.5) / 9.5, right = 44 - Math.round(10 * (1 - t * t) ** 0.5 * (y > 12 ? 1 : 0.3));
    ops.push([2, y, right - 2, 1, 'k']);
    if (y === 3 || y % 5 === 0) ops.push([4, y, right - 8, 1, 'K']);
  }
  ops.push([2, 23, 30, 4, 'W'], [2, 23, 30, 1, 'G']);
  for (let x = 4; x < 31; x += 3) if (x % 21 !== 10) ops.push([x, 23, 1, 2, 'k']);
  ops.push([2, 27, 30, 1, 'k'], [5, 28, 2, 3, 'k'], [27, 28, 2, 3, 'k'], [38, 21, 2, 9, 'k'], [14, 19, 6, 2, 'y']);
  return paint(48, 32, ops);
})();

/** The sprites, in props.js's format. */
export const FANCY_SPRITES = {
  SO_EXEC_DESK: { name: 'Big desk', category: 'desks', foot: [5, 2], bg: 0, rows: EXEC_DESK },
  SO_BIG_TV: { name: 'Big TV', category: 'electronics', foot: [3, 2], bg: 1, rows: BIG_TV },
  SO_PARTITION_V: { name: 'Partition', category: 'misc', foot: [1, 2], bg: 0, rows: PARTITION_V },
  SO_RECEPTION_DESK: { name: 'Reception desk', category: 'desks', foot: [6, 2], bg: 0, rows: RECEPTION_DESK },
  SO_HEAD_DESK_TOP: { name: "Head's desk", category: 'desks', foot: [7, 2], bg: 0, rows: HEAD_DESK_TOP },
  SO_HEAD_DESK_SIDE: { name: "Head's desk: wing", category: 'desks', foot: [2, 4], bg: 0, rows: HEAD_DESK_SIDE },
  SO_EXEC_CHAIR: { name: 'Leather chair', category: 'chairs', foot: [1, 1], bg: 0, rows: EXEC_CHAIR },
  SO_EXEC_CHAIR_R: { name: 'Leather chair', category: 'chairs', foot: [1, 1], bg: 0, rows: EXEC_CHAIR_R },
  SO_FOUNTAIN: { name: 'Fountain', category: 'decor', foot: [2, 2], bg: 0, rows: FOUNTAIN },
  SO_PILLAR: { name: 'Pillar', category: 'decor', foot: [1, 2], bg: 1, rows: PILLAR },
  SO_SCULPTURE: { name: 'Sculpture', category: 'decor', foot: [1, 2], bg: 1, rows: SCULPTURE },
  SO_PIANO: { name: 'Grand piano', category: 'decor', foot: [3, 2], bg: 1, rows: PIANO },
};
