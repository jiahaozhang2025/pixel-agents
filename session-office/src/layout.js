// The office: an open-plan floor in a wooden building (wooden floors, panelled walls), like a floor plan, low and long.
// At one end the reception runs
// the building's whole depth (its wide glass doors in the front wall); beside it the head office stands against the
// back wall, with an alley along the front wall below it that turns up into the corridor down the middle of the open
// floor. The corridor runs between two rows of cubicle blocks, each block directly across from another, and at the far
// end turns down into the alley below the break room, which ends the building. A couple of blocks stand empty, ready
// for groups not made yet.
//
// A block is four cubicles, two down each side of an aisle, wrapped in wooden partitions and nothing else; blocks side
// by side share the partition between them, and those along the back wall stand right against the long platform under
// its windows (plants and things on it, curtains tied back at the windows' sides), those across the corridor right
// against the front wall. Each cubicle is a desk against the block's outer partition (a shelf of odds and ends on it),
// a monitor, a desk lamp and an office chair, one partition between it and the next. A group with more than four
// sessions takes as many blocks as it needs, side by side, in place of the empty ones. Sessions sit in the order of
// their session tree (the desktop app's sub-sessions after the session that started them), from the back. The group's
// name is on a sign over its window, or (the front row) on the outer wall below it.
//
// The head office has the head's desk: a plain mahogany desk, one height all round, an L with its corner at the
// bottom right (its long side across the room, its wing rising along the right-hand wall), the head's chair inside the
// corner facing the room; and by its door a couch and a big TV; the manager's session, when there is one, sits in the head's chair and has the office to itself.
// The reception is laid out round a moss wall with the counter in front of it, the receptionist's session behind it
// (see below). What
// there is to do off work is in the break room (a fish tank, pool, foosball, darts, ping-pong,
// treadmills, dumbbells, a yoga mat). Every room has the same wooden floor, every wall the same deep brown boards. Every cubicle is its own Pixel Agents Area, so each session gets its own seat (areaMappings: the folder
// a character is named after -> its cubicle's Area).
import { PROP_FOOT } from './props.js';
import { signCapacity, signText, signTiles } from './signs.js';
import { ENTRANCE_COUNT, TALL, WALL_PAINT, WALL_SET, facadeId, stripId } from './walls.js';
import { collectionKey } from './edits.js';

const WALL = 0, VOID = 255;
// Pixel Agents' editor stops at 64 x 64; its office draws larger ones, and session-office's office is never edited
const MAX_COLS = 130, MAX_ROWS = 80;
const BW = 10;                  // a block: desk (2), chair, aisle (4: room for the labels), chair, desk (2)
const CUBE = 3;                 // rows a cubicle takes: its desk (the chair beside its top row), and a partition
const SIDE = 2;                 // cubicles down each side of a block
const PER_BLOCK = 2 * SIDE, BLOCK_H = CUBE * SIDE;
const LOBBY_W = 12, HEAD_W = 11, BREAK_W = 11;
const CORRIDOR = 2;             // between the two rows of blocks; the alleys and their turns into it are as wide
const VACANT_BLOCKS = 2;
const VACANT_COLOR = '#a0a8b8';
export const HEAD_COLOR = '#d8b46a', RECEPTION_COLOR = '#7cc8a8';   // the staff's Areas (the head's matches its sign)
// the floor: the same wood in every room (the office build's narrow walnut planks, pattern 10), darker than the desks
// and partitions and of another wood than they are
const FLOOR = { tile: 10, color: { h: 24, s: 34, b: -28, c: 0 } };
// the reception's runner, the mat inside its doors, its sitting corners' rugs, sofas and armchairs
const RUNNER = { h: 150, s: 40, b: -32, c: 0 }, RUNNER_EDGE = { h: 45, s: 60, b: 8, c: 0 };
const MAT = { h: 30, s: 8, b: -46, c: 0 };
const SEAT_RUG = { h: 40, s: 25, b: 22, c: -20 }, SEAT_RUG_EDGE = { h: 150, s: 35, b: -25, c: 0 };
const SOFA_GREEN = { h: 160, s: -15, b: -8, c: 0 }, ARMCHAIR_TAN = { h: -95, s: 0, b: 4, c: 0 };

/** [w, h, rows at the top characters walk through, a seat?, stands on a surface?] for everything placed here. */
const FURN = {
  DESK_FRONT: [3, 2, 1], PC_BACK: [1, 2, 1, false, true], PC_FRONT_OFF: [1, 2, 1, false, true], CUSHIONED_BENCH: [1, 1, 0, true],
  CUSHIONED_CHAIR_FRONT: [1, 1, 0, true], CUSHIONED_CHAIR_BACK: [1, 1, 0, true],
  PLANT: [1, 2, 1], PLANT_2: [1, 2, 1], CACTUS: [1, 2, 1], BIN: [1, 1, 0],
  COFFEE_TABLE: [2, 2, 0], SOFA_FRONT: [2, 1, 0, true], SOFA_BACK: [2, 1, 0, true], SOFA_SIDE: [1, 2, 0, true],
  'SOFA_SIDE:left': [1, 2, 0, true], COFFEE: [1, 1, 0, false, true], SMALL_TABLE_SIDE: [1, 3, 1],
  SMALL_TABLE_FRONT: [2, 2, 0], CUSHIONED_CHAIR_SIDE: [1, 1, 0, true], 'CUSHIONED_CHAIR_SIDE:left': [1, 1, 0, true],
  LARGE_PLANT: [2, 3, 2], DOUBLE_BOOKSHELF: [2, 2, 2],
  ...PROP_FOOT,
};
const POTTED = ['PLANT', 'PLANT_2', 'CACTUS', 'SO_MONSTERA', 'SO_FLOWERS'];
const PANELS = [['PLAIN', 5], ['COAT', 1]];

export const GROUP_COLORS = ['#e8915a', '#5aa9e8', '#7cc87a', '#c58be0', '#e8c65a', '#5ad1c4', '#e86a7a', '#a0a8b8'];

/** A small seeded generator (mulberry32 over the text's hash): the same block gets the same furniture. */
function seeded(text) {
  let a = 2166136261;
  for (const ch of String(text)) a = Math.imul(a ^ ch.codePointAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, weighted) => {
  let x = rng() * weighted.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of weighted) if ((x -= w) < 0) return v;
  return weighted[weighted.length - 1][0];
};

/**
 * Tiles characters cannot walk on, as Pixel Agents works them out: footprints less their walk-through top rows.
 * (Signs, ledges and the tall walls are given their own dims where they are placed; unknown types block nothing.)
 */
function blockedTiles(furniture, dimsOf) {
  const out = new Set();
  for (const f of furniture) {
    const d = dimsOf(f.type);
    if (!d) continue;
    const [w, h, bg] = d;
    for (let dr = bg; dr < h; dr++) for (let dc = 0; dc < w; dc++) out.add(`${f.col + dc},${f.row + dr}`);
  }
  return out;
}

const SEATS = /^(CUSHIONED_BENCH|CUSHIONED_CHAIR_(FRONT|BACK)|SO_CHAIR_[LR]|SO_EXEC_CHAIR(_R)?|SO_BEANBAG_[RBY]|SO_BAR_STOOL)$/;
/** The footprint of what this module places: its table, and the ledges (n wide, blocking their lower row). */
const dimsOf = (type) => FURN[type] ?? (/^SO_LEDGE_(\d+)_\d$/.test(type) ? [+type.split('_')[2], 2, 1] : null);

/**
 * The seats and doors the office floor does not reach (a seat counts as reached when a tile beside it is). The office
 * floor is the largest stretch of tiles one can walk between; a pocket closed off by furniture is not part of it.
 */
export function unreachable({ cols, rows, tiles, furniture }, doors = []) {
  const blocked = blockedTiles(furniture, dimsOf);
  const walk = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && tiles[r * cols + c] !== WALL && tiles[r * cols + c] !== VOID && !blocked.has(`${c},${r}`);
  const done = new Set();
  let seen = new Set();
  for (let i = 0; i < tiles.length; i++) {
    const c0 = i % cols, r0 = Math.floor(i / cols);
    if (done.has(`${c0},${r0}`) || !walk(c0, r0)) continue;
    const part = new Set([`${c0},${r0}`]), queue = [[c0, r0]];
    while (queue.length) {
      const [c, r] = queue.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${c + dc},${r + dr}`;
        if (!part.has(k) && walk(c + dc, r + dr)) { part.add(k); queue.push([c + dc, r + dr]); }
      }
    }
    for (const k of part) done.add(k);
    if (part.size > seen.size) seen = part;
  }
  const near = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => seen.has(`${c + dc},${r + dr}`));
  return [
    ...furniture.filter((f) => SEATS.test(f.type) && !near(f.col, f.row)).map((f) => f.uid),
    ...doors.filter(([c, r]) => !seen.has(`${c},${r}`)).map(([c, r]) => `door ${c},${r}`),
  ];
}

// The layout editor's Collection (the office's own build of Pixel Agents shows it as a tab): every piece this office
// is built from, in its colour (the cubicles' first, then the other furniture, then the walls' pieces and signs), its
// floors, carpets and wall paint, each once
const PIECE_ORDER = [/^SO_(CUBE|MONITOR|CHAIR|PARTITION|CABINET)/, /^SO_(?!FACADE|LEDGE|SIGN|WOODWALL|DOORS)/, /^(?!SO_)/, /./];
function collectionOf(layout) {
  const seen = new Set(), out = [];
  const add = (item) => { const k = collectionKey(item); if (!seen.has(k)) { seen.add(k); out.push(item); } };
  const rank = (t) => PIECE_ORDER.findIndex((re) => re.test(t));
  const pieces = layout.furniture.map((f, i) => ({ f, i })).sort((a, b) => rank(a.f.type) - rank(b.f.type) || a.i - b.i);
  for (const { f } of pieces) add({ kind: 'furniture', type: f.type, color: f.color ?? null });
  for (let i = 0; i < layout.tiles.length; i++) {
    const t = layout.tiles[i];
    if (t === VOID) continue;
    add(t === WALL ? { kind: 'wall', color: layout.tileColors[i] ?? null } : { kind: 'floor', tile: t, color: layout.tileColors[i] ?? null });
    const c = layout.carpetTiles[i];
    if (c) add({ kind: 'carpet', variant: c.variant, color: c.color ?? null, accentColor: c.accentColor ?? null });
  }
  return out;
}

/**
 * rooms: [{ label, color, people: [{ id, parent }] }] in the order they should appear (labels unique, people in tree
 * order). Returns { layout, rooms, signs, walls, doors, vacant, building }: each group's block with its place and
 * desks ([{ id, col, row, w, h, area, head }]), the signs to draw ([{ id, text, tiles, color, tall, hang }]), the
 * wall pieces and ledges ([{ id, kind, tiles, v }]) and the building's size, empty blocks and shared rooms. A group with
 * more than four sessions has a block for each four (each its own entry in rooms, with the same label). When the
 * building would be too big it gets fewer empty blocks, then no break room; throws when it does not fit.
 * opts.staff: { head, reception }, the session ids (or none) that sit at the head's desk (the manager) and behind the
 * reception counter; their seats come back in `staff` ([{ id, role, col, row, w, h, area, head }]).
 */
export function buildLayout(rooms, opts = {}) {
  let last;
  for (const fun of [true, false]) {
    for (let vacant = VACANT_BLOCKS; vacant >= 0; vacant--) {
      try {
        return build(rooms, { ...opts, vacant, fun });
      } catch (e) {
        if (!/too many desks/.test(e.message)) throw e;
        last = e;
      }
    }
  }
  throw last;
}

function build(rooms, { revision = 1, vacant: spare, fun, staff = {} }) {
  // each group's blocks, four desks a block: a group with more sessions takes over empty blocks, as many as it needs;
  // then as many empty blocks as are left (one more when it evens the two rows up)
  const groups = rooms.map((r) => ({ ...r, n: Math.max(1, Math.ceil(r.people.length / PER_BLOCK)), seats: 0 }));
  const taken = groups.reduce((s, g) => s + g.n, 0);
  let vacant = Math.max(0, spare - (taken - groups.length));
  if ((taken + vacant) % 2) vacant++;
  const P = (taken + vacant) / 2;                          // blocks a row
  const blocksOf = (g) => Array.from({ length: g.n }, (_, k) => ({
    group: g, part: k, label: g.label, color: g.color, sign: g.label, people: g.people.slice(k * PER_BLOCK, (k + 1) * PER_BLOCK),
  }));
  const spares = Array.from({ length: vacant }, (_, k) => ({
    group: null, part: 0, label: `(empty block ${k + 1})`, sign: 'VACANT', color: VACANT_COLOR, people: [], vacant: true,
  }));
  // the groups in order along the back row while they fit in it whole, the rest along the front row, the empty
  // blocks at the ends; when a group cannot be kept in one row, round the rows (back left to right, front right to
  // left) so its blocks end up across the corridor from each other
  let top = [], low = [];
  for (const g of groups) (top.length + g.n <= P ? top : low).push(...blocksOf(g));
  if (low.length > P) {
    const all = [...groups.flatMap(blocksOf), ...spares];
    top = all.slice(0, P);
    low = all.slice(P).reverse();
  } else {
    for (const sp of spares) (top.length < P ? top : low).push(sp);
  }

  // rows: the outer back wall (TALL - 1 rows, its face rising a row above) over the platform's row; the back row of
  // blocks; the corridor; the front row of blocks against the outer front wall, and a row of void below it (the
  // office's own Pixel Agents draws an outer front wall a tile lower, over the void, so it hides nothing behind it).
  // The head office and the break room reach down to the alley along the front wall.
  const y1 = TALL, topY = y1 + 1, c0 = topY + BLOCK_H, lowY = c0 + CORRIDOR, b = lowY + BLOCK_H, rows = b + 2;
  const hb = b - CORRIDOR - 1;                             // the head office's and the break room's front wall
  // columns: the reception, the head office (wide by its window, narrower where the alley turns up beside it), the
  // blocks, the break room (the same, mirrored), the end wall
  const HX = LOBBY_W + 2, X0 = HX + HEAD_W + 1, XE = X0 + P * BW;
  const breakW = fun ? BREAK_W : 0;
  const cols = fun ? XE + breakW + 2 : XE + 1;
  if (cols > MAX_COLS || rows > MAX_ROWS) {
    throw new Error(`too many desks for one office (${cols} x ${rows} tiles; the limit is ${MAX_COLS} x ${MAX_ROWS})`);
  }
  top.forEach((r, j) => Object.assign(r, { x: X0 + j * BW, band: 'top', top: topY }));
  low.forEach((r, j) => Object.assign(r, { x: X0 + j * BW, band: 'low', top: lowY }));
  const all = [...top, ...low];
  all.forEach((r, i) => { r.i = i; r.rng = seeded(r.part ? `${r.label} ${r.part + 1}` : r.label); });

  const N = cols * rows, at = (c, r) => r * cols + c;
  const tiles = new Array(N).fill(VOID), tileColors = new Array(N).fill(null), areaTiles = new Array(N).fill(null);
  const carpetTiles = new Array(N).fill(null), furniture = [], areas = [], signs = [], optional = [], walls = [];
  // tiles a footprint already covers. As in Pixel Agents, an item's walk-through top rows may overlap other things,
  // and surface items stand on their desk or table.
  const used = new Set();
  const fits = (type, c, r, dims = FURN[type]) => {
    const [w, h, bg, , surface] = dims;
    if (surface) return true;
    for (let dr = bg; dr < h; dr++) for (let dc = 0; dc < w; dc++) if (used.has(`${c + dc},${r + dr}`)) return false;
    return true;
  };
  const put = (uid, type, c, r, { decor = false, dims = FURN[type], color = null } = {}) => {
    if (decor && !fits(type, c, r, dims)) return false;
    const [w, h, bg, , surface] = dims;
    if (!surface) for (let dr = bg; dr < h; dr++) for (let dc = 0; dc < w; dc++) used.add(`${c + dc},${r + dr}`);
    const it = { uid, type, col: c, row: r, ...(color ? { color } : {}) };
    furniture.push(it);
    if (decor) optional.push(it);
    return true;
  };
  const paint = (c, r, fl) => { tiles[at(c, r)] = fl.tile; tileColors[at(c, r)] = fl.color; };
  const floor = (cx, r0, w, h, fl) => { for (let r = r0; r < r0 + h; r++) for (let c = cx; c < cx + w; c++) paint(c, r, fl); };
  const rug = (cx, r0, w, h, variant, color, accentColor = null) => {
    for (let r = r0; r < r0 + h; r++) for (let c = cx; c < cx + w; c++) carpetTiles[at(c, r)] = { variant, color, ...(accentColor ? { accentColor } : {}) };
  };
  const mark = (cx, r0, w, h, label) => { for (let r = r0; r < r0 + h; r++) for (let c = cx; c < cx + w; c++) areaTiles[at(c, r)] = label; };
  const keepClear = (cx, r0, w, h) => { for (let r = r0; r < r0 + h; r++) for (let c = cx; c < cx + w; c++) used.add(`${c},${r}`); };
  // a staff seat (the head's chair, the receptionist's): its tile is the session's own Area, '<room> · desk 1'
  const staffSeats = [];
  const sit = (id, role, room, color, c, r) => {
    const area = `${room} · desk 1`;
    mark(c, r, 1, 1, area);
    if (!areas.some((a) => a.label === room)) areas.push({ label: room, color });
    areas.push({ label: area, color });
    staffSeats.push({ id, role, col: c, row: r, w: 1, h: 1, area, head: role === 'head' });
  };
  const pieces = new Map();                          // wall pieces and ledges to draw: id -> { id, kind, tiles, v }
  const spareEntrances = [];                         // entrance designs not placed (ids)
  const piece = (kind, n, v) => {
    const id = kind === 'ledge' || kind === 'woodwall' || kind === 'doors' ? stripId(kind, n, v) : facadeId(kind, n);
    pieces.set(id, { id, kind, tiles: n, v });
    return id;
  };

  // the building: white walls all round; the rooms' floors; the open floor; the alleys and their turns into the corridor
  for (let r = 1; r <= b; r++) for (let c = 0; c < cols; c++) { tiles[at(c, r)] = WALL; tileColors[at(c, r)] = WALL_PAINT; }
  const wideH = c0 - 1 - y1, narrowH = hb - (c0 - 1), alleyH = b - hb - 1;
  floor(1, y1, LOBBY_W, b - y1, FLOOR);
  floor(HX, y1, HEAD_W, wideH, FLOOR);
  floor(HX, c0 - 1, HEAD_W - 2, narrowH, FLOOR);
  floor(X0, y1, P * BW, b - y1, FLOOR);
  floor(X0 - 2, c0, 2, b - c0, FLOOR);
  floor(HX, hb + 1, X0 - HX, alleyH, FLOOR);
  if (fun) {
    floor(XE + 1, y1, breakW, wideH, FLOOR);
    floor(XE + 3, c0 - 1, breakW - 2, narrowH, FLOOR);
    floor(XE, c0, 2, b - c0, FLOOR);
    floor(XE, hb + 1, breakW + 1, alleyH, FLOOR);
  }

  // doorways: the reception opens onto the alley; the head office's and the break room's doors are in their front
  // walls, by the turns
  const doors = [];
  const doorway = (cs, rs, fl) => { for (const c of cs) for (const r of rs) { paint(c, r, fl); doors.push([c, r]); } };
  const alleyRows = Array.from({ length: alleyH }, (_, k) => hb + 1 + k);
  doorway([LOBBY_W + 1], alleyRows, FLOOR);
  doorway([X0 - 5, X0 - 4], [hb], FLOOR);
  keepClear(X0 - 5, c0 - 1, 2, narrowH);
  if (fun) {
    doorway([XE + 3, XE + 4], [hb], FLOOR);
    keepClear(XE + 3, c0 - 1, 2, narrowH);
  }

  // the outer back wall: plain, or a window (curtains either side) over each back block, the head office and the break
  // room; the long platform under the windows of the open floor and the head office
  const outer = new Array(cols).fill('wall');
  const win = (a, z) => { for (let c = a; c <= z; c++) outer[c] = 'win'; };
  win(HX + 1, HX + HEAD_W - 2);
  for (const r of top) win(r.x + 1, r.x + BW - 2);
  if (fun) win(XE + 2, XE + breakW - 1);
  const ledge = (c, w, key, v) => put(`so-ledge-${key}`, piece('ledge', w, v), c, y1 - 1, { dims: [w, 2, 1] });
  ledge(X0, P * BW, 'open', 0);
  ledge(HX, HEAD_W, 'head', 1);

  // signs: over a window on the tall wall, or on a plain wall (the outer front wall, below the front row of blocks)
  // centred over its span: when the board is a tile narrower or wider than an even split allows, it takes a tile more
  // and is drawn half a tile in from either end of it
  const sign = (key, text, color, lo, hi, kind) => {
    const span = hi - lo + 1, tilesN = Math.min(signTiles(text), span);
    if (tilesN < 2) return null;
    const inset = (span - tilesN) % 2 === 1, foot = tilesN + (inset ? 1 : 0);
    const s0 = lo + (span - foot) / 2;
    const id = `SO_SIGN_${key}`, shown = signText(text);
    signs.push({ id, text: shown, tiles: foot, inset, color, tall: kind === 'tall' ? TALL : 0, hang: kind === 'hang' });
    return { id, s0, tilesN, foot, shown };
  };
  const hangSign = (sg, row, h) => { if (sg) put(`so-${sg.id}`, sg.id, sg.s0, row, { dims: [sg.foot, h, h] }); };

  // the blocks
  const marked = new Set();
  for (const r of all) {
    const upper = r.band === 'top', bx = r.x;
    const sg = sign(r.i, r.sign, r.color, bx, bx + BW - 1, upper ? 'tall' : 'plain');
    hangSign(sg, upper ? y1 - TALL : b, upper ? TALL : 2);
    r.signOut = sg ? { col: sg.s0 + (sg.foot - sg.tilesN) / 2, tiles: sg.tilesN, text: sg.shown.length > signCapacity(sg.tilesN) ? `${sg.shown.slice(0, signCapacity(sg.tilesN) - 1)}.` : sg.shown } : null;
    mark(bx, r.top, BW, BLOCK_H, r.label);
    if (!marked.has(r.label)) { marked.add(r.label); areas.push({ label: r.label, color: r.color }); }
    // cubicle k from the back (the platform, or the outer wall); its partition on the side away from the back
    r.desks = [];
    for (let k = 0; k < SIDE; k++) {
      const u = upper ? k : SIDE - 1 - k;                                // its place from the block's top row
      const deskTop = upper ? r.top + CUBE * u : r.top + CUBE * u + 1;
      const panelRow = upper ? deskTop + 2 : deskTop - 1;
      for (const rightSide of [false, true]) {
        const n = 2 * k + (rightSide ? 1 : 0), person = r.people[n];
        // the cubicles with photos pinned up: the right-hand ones of the first block in the front row; the lower one,
        // by the outer wall, has dolls on its partition and a bunny on its desk (which is kept tidy for it)
        const photos = !upper && r.x === X0 && rightSide, dolls = photos && u === SIDE - 1;
        const kind = dolls ? (r.rng(), 'A') : ['A', 'B', 'C'][Math.floor(r.rng() * 3)];
        const deskCol = rightSide ? bx + BW - 2 : bx, chairCol = rightSide ? bx + BW - 3 : bx + 2;
        put(`so-${r.i}-desk-${n}`, `SO_CUBE_DESK_${kind}${rightSide ? '_R' : ''}`, deskCol, deskTop);
        put(`so-${r.i}-pc-${n}`, rightSide ? 'SO_MONITOR_R_OFF' : 'SO_MONITOR_L_OFF', rightSide ? bx + BW - 1 : bx, deskTop);
        // the desk lamp in the desk's back corner by the chair (lit after dusk while someone sits here)
        put(`so-${r.i}-lamp-${n}`, rightSide ? 'SO_DESK_LAMP_R' : 'SO_DESK_LAMP', rightSide ? deskCol : deskCol + 1, deskTop);
        put(`so-${r.i}-seat-${n}`, rightSide ? 'SO_CHAIR_R' : 'SO_CHAIR_L', chairCol, deskTop);
        const panel = pick(r.rng, PANELS);
        put(`so-${r.i}-panel-${n}`, `SO_PARTITION_${dolls ? 'DOLLS' : photos ? 'PHOTOS' : panel}${rightSide ? '_R' : ''}`, rightSide ? bx + BW - 3 : bx, panelRow - 1);
        if (dolls) put(`so-${r.i}-doll-${n}`, 'SO_DOLL_BUNNY', rightSide ? deskCol : deskCol + 1, deskTop);
        // the return of the partition below the cubicle (or of the block's foot, against the outer wall) up along the
        // aisle to the chair
        const byWall = !upper && u === SIDE - 1;
        put(`so-${r.i}-return-${n}`, `SO_CUBE_RETURN${byWall ? '_WALL' : ''}${rightSide ? '_R' : ''}`, chairCol, deskTop + 1);
        if (person) {
          const area = `${r.label} · desk ${++r.group.seats}`, c = rightSide ? chairCol : bx;
          mark(c, deskTop, 3, 2, area);
          areas.push({ label: area, color: r.color });
          r.desks.push({ id: person.id, col: c, row: deskTop, w: 3, h: 2, area, head: r.part === 0 && k === 0 && !rightSide && !person.parent });
        }
      }
    }
    if (!upper) put(`so-${r.i}-foot`, 'SO_CUBE_FOOT', bx, r.top + BLOCK_H - 1);
  }

  // the head office: the head's desk, a plain mahogany desk one height all round, an L with its corner at the bottom
  // right: its long side across the room (a walk in front of it) and its wing rising along the right-hand wall; the
  // head's leather chair inside the corner, behind the long side, facing the room, the computer beside it; by the door,
  // in the narrower part, a couch facing a big TV
  {
    const hx = HX, hy = y1;
    hangSign(sign('head', 'Head office', '#d8b46a', hx, hx + HEAD_W - 1, 'tall'), y1 - TALL, TALL);
    rug(hx + 1, hy + 1, HEAD_W - 1, 5, 2, { h: 150, s: 30, b: -36, c: 0 }, { h: 45, s: 55, b: 0, c: 0 });
    put('so-head-desk', 'SO_HEAD_DESK_TOP', hx + 2, hy + 3);
    put('so-head-desk-wing', 'SO_HEAD_DESK_SIDE', hx + 9, hy + 1);
    put('so-head-pc', 'PC_BACK', hx + 7, hy + 2);
    put('so-head-seat', 'SO_EXEC_CHAIR', hx + 8, hy + 2);
    // the manager's own office once a session sits at the head's desk (no one else takes a break in it)
    if (staff.head) {
      mark(hx, hy, HEAD_W, wideH, 'Head office');
      mark(hx, c0 - 1, HEAD_W - 2, narrowH, 'Head office');
      sit(staff.head, 'head', 'Head office', HEAD_COLOR, hx + 8, hy + 2);
    }
    // the narrower part (its last row is behind the front wall, as seen)
    const ty = c0 - 1;
    put('so-head-tv', 'SO_BIG_TV', hx + 3, ty);
    for (const [t, c, rr] of [['SOFA_SIDE', hx + 2, ty + 2], ['COFFEE_TABLE', hx + 3, ty + 2], ['SOFA_SIDE:left', hx + 5, ty + 2],
      ['SOFA_BACK', hx + 3, ty + 4], ['COFFEE', hx + 4, ty + 3]]) put(`so-head-lounge-${t}-${c}`, t, c, rr, { decor: true });
    rug(hx + 2, ty + 1, 4, 4, 1, { h: 210, s: 25, b: -35, c: 0 });
    for (const [q, t, c, rr] of [[0, 'SO_MONSTERA', hx, hy], [1, 'SO_FLOOR_LAMP', hx, hy + 3],
      [3, 'SO_FLOOR_LAMP', hx, ty + 2], [4, 'PLANT', hx, ty + 3], [5, 'SO_FLOWERS', hx + 6, ty + 3],
    ]) put(`so-head-decor-${q}`, t, c, rr, { decor: true });
  }

  // the reception, the building's whole depth, laid out evenly about its middle: on its back wall a moss wall with
  // RECEPTION in brass letters (walls.js), a bookcase either side; in front of it the long counter with two seats
  // behind it, a plant at either end; a green runner from the oak doors in the front wall up to the counter, a mat
  // inside the doors; either side of the runner a sitting corner on its rug (a green sofa against the
  // side wall, a low table, two tan armchairs, a lamp at either end of the sofa) and, nearer the doors, a fig tree;
  // flowers in the front corners. The alley leaves it by the doors.
  {
    const rx = 1, ry = y1, W = LOBBY_W;
    for (let c = rx; c < rx + W; c++) outer[c] = 'lobby';
    for (const [q, c] of [[0, rx], [1, rx + W - 2]]) put(`so-lobby-shelf-${q}`, 'DOUBLE_BOOKSHELF', c, y1 - 2, { dims: [2, 2, 2] });
    const dx = rx + Math.floor((W - 6) / 2);
    put('so-lobby-desk', 'SO_RECEPTION_DESK', dx, ry + 2);
    for (const c of [dx + 1, dx + 4]) {
      put(`so-lobby-seat-${c}`, 'CUSHIONED_CHAIR_FRONT', c, ry + 1);
      put(`so-lobby-pc-${c}`, 'PC_BACK', c, ry + 2);
    }
    // the bell on the counter: in the office, clicking it opens a box to leave the reception a message
    put('so-lobby-bell', 'SO_ASK_BELL', dx + 2, ry + 2);
    // the receptionist (a session the user asks things of, which passes them on) at the left of the counter
    if (staff.reception) sit(staff.reception, 'reception', 'Reception', RECEPTION_COLOR, dx + 1, ry + 1);
    const doorW = W - 4, dc = rx + 2, run0 = rx + Math.floor((W - 4) / 2);
    put('so-lobby-doors', piece('doors', doorW), dc, b, { dims: [doorW, 2, 2] });
    // the other entrance designs: not placed, but in the editor (its Wall tab and the Collection) to swap in
    for (let v = 1; v < ENTRANCE_COUNT; v++) spareEntrances.push(piece('doors', doorW, v));
    keepClear(dc, b - 2, doorW, 2);
    keepClear(rx + W - 1, b - 2, 1, 2);
    rug(run0, ry + 4, 4, b - ry - 6, 0, RUNNER, RUNNER_EDGE);
    rug(dc + 1, b - 2, doorW - 2, 2, 1, MAT);
    for (const [q, left] of [[0, true], [1, false]]) {
      const x = left ? rx : rx + W - 4, y = ry + 6, wallC = left ? x : x + 3, armC = left ? x + 3 : x;
      rug(x, y - 1, 4, 4, 2, SEAT_RUG, SEAT_RUG_EDGE);
      put(`so-lobby-sofa-${q}`, left ? 'SOFA_SIDE' : 'SOFA_SIDE:left', wallC, y, { decor: true, color: SOFA_GREEN });
      put(`so-lobby-table-${q}`, 'COFFEE_TABLE', x + 1, y, { decor: true });
      put(`so-lobby-cup-${q}`, 'COFFEE', left ? x + 2 : x + 1, y + 1, { decor: true });
      for (const k of [0, 1]) {
        put(`so-lobby-arm-${q}-${k}`, left ? 'CUSHIONED_CHAIR_SIDE:left' : 'CUSHIONED_CHAIR_SIDE', armC, y + k, { decor: true, color: ARMCHAIR_TAN });
        put(`so-lobby-lamp-${q}-${k}`, 'SO_FLOOR_LAMP', wallC, k ? y + 2 : y - 2, { decor: true });
      }
    }
    for (const [q, c] of [[0, run0 - 2], [1, run0 + 4]]) put(`so-lobby-fig-${q}`, 'LARGE_PLANT', c, b - 5, { decor: true });
    for (const [q, t, c, rr] of [[0, 'SO_MONSTERA', dx - 1, ry + 1], [1, 'SO_MONSTERA', dx + 6, ry + 1],
      [2, 'SO_FLOWERS', rx + 1, b - 2], [3, 'SO_FLOWERS', rx + W - 2, b - 2]]) put(`so-lobby-decor-${q}`, t, c, rr, { decor: true });
  }

  // the break room (wide by its window, narrower by its door): along its back wall a fish tank, a plant, the snack
  // machine and the water cooler, a dartboard on the wall at the far end; a pool table on a rug in the middle and a foosball table beside it; by the door a
  // ping-pong table and a little gym (two treadmills, a yoga mat, dumbbells). [key, type, column, row] from the room's
  // top left
  if (fun) {
    hangSign(sign('break', 'Break room', '#e8d8b0', XE + 1, XE + breakW, 'tall'), y1 - TALL, TALL);
    const n0 = c0 - 1 - y1;                               // the break room's narrower part's first row
    for (const [key, type, dc, dr] of [
      ['aquarium', 'SO_AQUARIUM', 0, -1],
      ['plant', 'SO_MONSTERA', 7, -1], ['vending', 'SO_VENDING', 8, -1], ['cooler', 'SO_WATER_COOLER', 9, -1],
      ['darts', 'SO_DARTBOARD', 10, -2], ['lamp', 'SO_FLOOR_LAMP', 10, 3],
      ['pool', 'SO_POOL_TABLE', 4, 2], ['foosball', 'SO_FOOSBALL', 1, 3],
      ['pingpong', 'SO_PINGPONG', 6, n0],
      ['treadmill-0', 'SO_TREADMILL', 4, n0 + 3], ['treadmill-1', 'SO_TREADMILL', 5, n0 + 3], ['yoga', 'SO_YOGA_MAT', 7, n0 + 3],
      ['dumbbells', 'SO_DUMBBELLS', 9, n0 + 3], ['plant-2', 'PLANT', 10, n0 + 3],
    ]) put(`so-break-${key}`, type, XE + 1 + dc, y1 + dr, { decor: true });
    rug(XE + 4, y1 + 1, 5, 4, 2, { h: 355, s: 45, b: -30, c: 0 }, { h: 45, s: 55, b: 0, c: 0 });
  }

  // wall lights on the front walls of the head office and the break room (their faces look onto the alleys)
  for (let c = HX + 1; c < cols - 1; c += 3) {
    if (tiles[at(c, hb)] === WALL && tiles[at(c, hb + 1)] !== WALL && tiles[at(c, hb - 1)] !== WALL) {
      put(`so-light-${c}`, 'SO_SCONCE', c, hb - 1, { decor: true });
    }
  }

  // the outer back wall, in runs of one kind (drawn first: the signs hang on it)
  for (let c = 0; c < cols;) {
    const kind = outer[c];
    let e = c;
    while (e + 1 < cols && outer[e + 1] === kind) e++;
    const n = e - c + 1;
    walls.push({ uid: `so-outer-${c}`, type: piece(kind === 'win' && n < 2 ? 'wall' : kind, n), col: c, row: 0 });
    c = e + 1;
  }

  const layout = {
    version: 1, cols, rows, layoutRevision: revision, tiles, tileColors, furniture: [...walls, ...furniture], carpetTiles,
    areas, areaTiles, pets: [{ id: 'so-pet-0', petType: 0 }, { id: 'so-pet-1', petType: 1 }], wallSet: WALL_SET,
  };
  // take decoration out, newest first, while anything is cut off
  while (unreachable(layout, doors).length && optional.length) {
    const it = optional.pop();
    layout.furniture.splice(layout.furniture.indexOf(it), 1);
  }
  layout.collection = [...collectionOf(layout), ...spareEntrances.map((type) => ({ kind: 'furniture', type, color: null }))];
  const box = (r) => ({ x: r.x, y: r.top, w: BW, h: BLOCK_H });
  return {
    layout, signs, doors, vacant: all.filter((r) => r.vacant).length,
    walls: [...pieces.values()],
    rooms: all.filter((r) => !r.vacant).map((r) => ({ label: r.label, color: r.color, ...box(r), desks: r.desks, sign: r.signOut })),
    staff: staffSeats,
    building: {
      cols, rows: b + 1,
      empty: all.filter((r) => r.vacant).map(box),
      staff: staffSeats.map(({ id, role, col, row }) => ({ id, role, col, row })),
      shared: [
        { label: 'Reception', x: 0, y: y1 - 1, w: LOBBY_W + 2, h: b - y1 + 2 },
        { label: 'Head office', x: HX - 1, y: y1 - 1, w: HEAD_W + 2, h: hb - y1 + 2 },
        ...(fun ? [{ label: 'Break room', x: XE, y: y1 - 1, w: breakW + 2, h: hb - y1 + 2 }] : []),
      ],
    },
  };
}
