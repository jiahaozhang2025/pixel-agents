import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { bodyOf, directoryText } from '../src/directory.js';
import { hookEvents } from '../src/events.js';
import { buildLayout, unreachable } from '../src/layout.js';
import { Mirrors, linesBefore } from '../src/mirror.js';
import { safeName, uniqueNames } from '../src/names.js';
import { PROP_FOOT, PROP_IDS, propImage } from '../src/props.js';
import { encodePng, signCapacity, signImage, signText, signTiles } from '../src/signs.js';
import { FACADE_KINDS, GLASS, STRIP_KINDS, TALL, WALL_PAINT, WALL_SET, facadeImage, stripId, stripImage } from '../src/walls.js';
import { toSession } from '../src/sources.js';
import { applyEdits, collectionKey, diffLayout } from '../src/edits.js';

// [w, h, walk-through top rows] of what the office uses (surface items left out: they stand on their desk or table)
const FOOT = {
  DESK_FRONT: [3, 2, 1], CUSHIONED_BENCH: [1, 1, 0], PLANT: [1, 2, 1], PLANT_2: [1, 2, 1], CACTUS: [1, 2, 1], BIN: [1, 1, 0],
  COFFEE_TABLE: [2, 2, 0], SOFA_FRONT: [2, 1, 0], SOFA_BACK: [2, 1, 0], SOFA_SIDE: [1, 2, 0], 'SOFA_SIDE:left': [1, 2, 0],
  SMALL_TABLE_SIDE: [1, 3, 1], SMALL_TABLE_FRONT: [2, 2, 0], CUSHIONED_CHAIR_SIDE: [1, 1, 0], 'CUSHIONED_CHAIR_SIDE:left': [1, 1, 0],
  LARGE_PLANT: [2, 3, 2], DOUBLE_BOOKSHELF: [2, 2, 2],
  ...Object.fromEntries(Object.entries(PROP_FOOT).filter(([, d]) => !d[4]).map(([id, [w, h, bg]]) => [id, [w, h, bg]])),
};
const tree = (pairs) => pairs.map(([id, parent]) => ({ id, parent }));
const ROOMS = [
  { label: 'Web shop', color: '#5aa9e8', people: tree([['new', null], ['cart', 'new'], ['pay', 'new'], ['tax', 'pay']]) },
  { label: 'Relay', color: '#e8915a', people: tree([['coord', null], ['master', 'coord'], ['recv', 'master'], ['anal', 'master'], ['brief', 'master'], ['plot', 'brief']]) },
  { label: 'Solo', color: '#7cc87a', people: tree([['solo', null]]) },
  { label: 'Loose', color: '#c58be0', people: tree([['x', null], ['y', null], ['z', null], ['w', null]]) },
  { label: 'Wide', color: '#e8c65a', people: tree([['root', null], ...Array.from({ length: 10 }, (_, i) => [`k${i}`, 'root'])]) },
];

test('layout: furniture never overlaps or leaves the floor; every cubicle its own area; nothing cut off', () => {
  const { layout, rooms: placed, signs, doors, walls, vacant, building } = buildLayout(ROOMS);
  const { cols, rows, tiles, tileColors, areaTiles, furniture } = layout;
  assert.ok(cols <= 130 && rows <= 80);
  assert.equal(vacant, 0, 'the groups with more than four sessions took over the empty blocks');
  assert.equal(building.empty.length, 0);
  assert.deepEqual(building.shared.map((x) => x.label).sort(), ['Break room', 'Head office', 'Reception']);
  const taken = new Map();
  const WALL_ITEMS = /PAINTING|BOOKSHELF|CLOCK|HANGING|WHITEBOARD|SO_WINDOW|SO_POSTER|SO_SCONCE|SO_ENTRANCE|SO_NEON_SIGN|SO_DARTBOARD/;
  for (const f of furniture.filter((x) => FOOT[x.type])) {
    const [w, h, bg] = FOOT[f.type];
    if (WALL_ITEMS.test(f.type)) {                // hung on the wall: its bottom row on wall tiles, the rest above
      for (let c = f.col; c < f.col + w; c++) assert.equal(tiles[(f.row + h - 1) * cols + c], 0, `${f.uid} hangs on a wall`);
    }
    for (let r = f.row + bg; r < f.row + h; r++) for (let c = f.col; c < f.col + w; c++) {
      const i = r * cols + c;
      if (tiles[i] === 0 || tiles[i] === 255) { assert.ok(WALL_ITEMS.test(f.type), `${f.uid} on a wall or the void at ${c},${r}`); continue; }
      assert.ok(!taken.has(i), `${f.uid} overlaps ${taken.get(i)} at ${c},${r}`);
      taken.set(i, f.uid);
    }
  }
  assert.deepEqual(unreachable(layout, doors), []);

  // every session its own cubicle: an office chair beside a desk, a monitor on the desk
  const desks = placed.flatMap((r) => r.desks);
  assert.equal(desks.length, ROOMS.reduce((n, r) => n + r.people.length, 0));
  const areaOf = (f) => areaTiles[f.row * cols + f.col];
  const chairs = furniture.filter((f) => /^SO_CHAIR_[LR]$/.test(f.type) && desks.some((d) => d.area === areaOf(f)));
  assert.equal(new Set(chairs.map(areaOf)).size, desks.length, 'one chair in each cubicle');
  const deskAt = new Set(furniture.filter((f) => f.type.startsWith('SO_CUBE_DESK')).flatMap((f) => [0, 1].map((d) => `${f.col + d},${f.row}`)));
  for (const c of chairs) {
    const side = c.type === 'SO_CHAIR_L' ? -1 : 1;
    assert.ok(deskAt.has(`${c.col + side},${c.row}`), `${c.uid}: its desk beside it`);
    assert.ok(furniture.some((m) => m.type === `SO_MONITOR_${c.type.slice(-1)}_OFF` && m.row === c.row && m.col === c.col + 2 * side), `${c.uid}: a monitor`);
  }
  // every cubicle wrapped round: its partition's return (or the block foot's, by the outer wall) up the aisle side of
  // the tile below its chair; a foot along each front block
  for (const c of chairs) {
    const ret = furniture.find((f) => f.type.startsWith('SO_CUBE_RETURN') && f.col === c.col && f.row === c.row + 1);
    assert.ok(ret, `${c.uid}: the return below it`);
    assert.equal(ret.type.endsWith('_R'), c.type === 'SO_CHAIR_R', `${c.uid}: its return on the aisle side`);
  }
  // in tree order from the back (the ledge, or the outer wall), two to a row
  const at = (id) => desks.find((d) => d.id === id);
  const shop = placed.find((r) => r.label === 'Web shop'), upper = shop.y < rows / 2;
  assert.equal(at('new').row, at('cart').row);
  assert.equal(at('pay').row, at('tax').row);
  assert.ok(upper ? at('new').row < at('pay').row : at('new').row > at('pay').row, 'the top session at the back');
  assert.ok(at('new').head && !at('cart').head && !at('tax').head);

  // four desks a block; a group with more sessions has a block for every four, side by side in one row
  for (const r of placed) {
    assert.equal(r.w, 10, `${r.label}: two desks, two chairs and an aisle across`);
    assert.equal(r.h, 6, `${r.label}: two cubicles down each side`);
    assert.ok(r.desks.length <= 4);
  }
  for (const g of ROOMS) {
    const own = placed.filter((r) => r.label === g.label).sort((a, b) => a.x - b.x);
    assert.equal(own.length, Math.ceil(g.people.length / 4), g.label);
    own.forEach((r, k) => { assert.equal(r.y, own[0].y, `${g.label}: one row`); assert.equal(r.x, own[0].x + 10 * k, `${g.label}: side by side`); });
  }
  // the blocks: side by side with nothing between them, each directly across the corridor from another; the back row
  // between the head office's and the break room's walls, against the ledge; the front row against the outer wall
  const blocks = [...placed, ...building.empty];
  const backRow = blocks.filter((r) => r.y < rows / 2).sort((a, b) => a.x - b.x);
  const frontRow = blocks.filter((r) => r.y > rows / 2).sort((a, b) => a.x - b.x);
  assert.deepEqual(backRow.map((r) => r.x), frontRow.map((r) => r.x), 'each block directly across from another');
  backRow.forEach((r, k) => assert.equal(r.x, backRow[0].x + 10 * k, 'no gap between blocks'));
  assert.equal(frontRow[0].y - (backRow[0].y + 6), 2, 'a narrow corridor between the rows');
  const first = backRow[0], last = backRow[backRow.length - 1];
  for (let row = first.y; row < first.y + 6; row++) {
    assert.equal(tiles[row * cols + first.x - 1], 0, `the head office's wall beside the first block at row ${row}`);
    assert.equal(tiles[row * cols + last.x + 10], 0, `the break room's wall beside the last block at row ${row}`);
  }
  const ledges = furniture.filter((f) => f.type.startsWith('SO_LEDGE_'));
  const ledgeAt = new Set(ledges.flatMap((f) => Array.from({ length: +f.type.split('_')[2] }, (_, k) => `${f.col + k},${f.row + 1}`)));
  for (const r of backRow) for (let c = r.x; c < r.x + r.w; c++) assert.ok(ledgeAt.has(`${c},${r.y - 1}`), `the ledge above the block at ${c}`);
  for (const r of frontRow) for (let c = r.x; c < r.x + r.w; c++) assert.equal(tiles[(r.y + r.h) * cols + c], 0, `the outer wall below the block at ${c}`);
  for (const r of frontRow) assert.ok(furniture.some((f) => f.type === 'SO_CUBE_FOOT' && f.col === r.x && f.row === r.y + r.h - 1), 'a foot along the front block');
  // the reception runs the building's whole depth; the head office beside it and the break room at the other end stop
  // short of the front wall, an alley below them; the break room ends the building (no lounge)
  const room = (label) => building.shared.find((x) => x.label === label);
  assert.equal(room('Reception').y + room('Reception').h, building.rows, 'the reception: the whole depth');
  for (const label of ['Head office', 'Break room']) assert.ok(room(label).y + room(label).h <= building.rows - 2, `${label}: an alley below`);
  assert.equal(room('Head office').x, room('Reception').x + room('Reception').w - 1, 'the head office beside the reception');
  assert.equal(room('Break room').x + room('Break room').w, cols, 'the break room at the end of the building');
  for (let row = room('Break room').y + 1; row < rows - 1; row++) assert.equal(tiles[row * cols + cols - 1], 0, `the end wall at row ${row}`);
  // a row of void under the outer front wall (the office draws that wall a tile lower, over it)
  for (let c = 0; c < cols; c++) {
    assert.equal(tiles[(rows - 1) * cols + c], 255);
    assert.equal(tiles[(rows - 2) * cols + c], 0);
  }
  // wooden walls (the office build's wooden wall set) and wooden floors; the tall outer back wall covered from end to
  // end, with windows and curtains over the back blocks
  assert.equal(layout.wallSet, WALL_SET);
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === 0) assert.deepEqual(tileColors[i], WALL_PAINT, `wall ${i % cols},${Math.floor(i / cols)} is wood`);
  // one wooden floor in every room, the same pattern and colour
  const floors = new Set(tiles.flatMap((t, i) => (t > 0 && t < 255 ? [JSON.stringify([t, tileColors[i]])] : [])));
  assert.equal(floors.size, 1, `one floor: ${[...floors].join(' ')}`);
  const facade = furniture.filter((f) => f.type.startsWith('SO_FACADE_'));
  const span = (f) => Array.from({ length: +f.type.split('_').pop() }, (_, k) => f.col + k);
  assert.deepEqual(facade.flatMap(span).sort((a, b) => a - b), Array.from({ length: cols }, (_, k) => k));
  assert.ok(walls.some((w) => w.kind === 'win') && walls.some((w) => w.kind === 'ledge'));
  // signs: over a window for the back blocks and rooms; for the front blocks on the outer wall below them (nothing
  // hangs over the corridor); the reception's name is on its moss wall
  assert.equal(signs.length, placed.length + 2);
  assert.ok(!signs.some((x) => x.hang));
  for (const r of placed) {
    const sg = signs.find((x) => furniture.some((f) => f.type === x.id && f.col >= r.x && f.col < r.x + r.w && (r.y < rows / 2 ? f.row === 0 : f.row === r.y + r.h)));
    assert.ok(sg, `${r.label}: its sign`);
    assert.ok(r.y < rows / 2 ? sg.tall : !sg.tall);
    if (r.y > rows / 2) assert.equal(tiles[(r.y + r.h) * cols + r.x], 0, `${r.label}: its sign on the outer wall`);
    // centred over its block: a board an odd number of tiles narrower than the block is inset half a tile in a piece a tile wider
    const f = furniture.find((x) => x.type === sg.id);
    assert.equal(f.col * 2 + sg.tiles, r.x * 2 + r.w, `${r.label}: its sign centred`);
  }
  // the Collection: every piece the office uses, its floors and wall paint, each once
  const coll = layout.collection;
  for (const f of furniture) assert.ok(coll.some((x) => x.kind === 'furniture' && x.type === f.type), `${f.type} in the Collection`);
  assert.ok(coll.some((x) => x.kind === 'wall') && coll.some((x) => x.kind === 'floor'));
  assert.equal(new Set(coll.map(collectionKey)).size, coll.length);
  // the head office and the reception
  for (const t of ['SO_HEAD_DESK_TOP', 'SO_HEAD_DESK_SIDE', 'SO_EXEC_CHAIR', 'SO_BIG_TV', 'SO_RECEPTION_DESK', 'SO_DOORS_8', 'SO_FACADE_lobby_12', 'LARGE_PLANT', 'DOUBLE_BOOKSHELF']) {
    assert.ok(furniture.some((f) => f.type === t), `${t}`);
  }
  // the head's desk: no partitions round it; an L with its corner at the bottom right: its long side across the room
  // (a walk between it and the front of the wide part), its wing rising from its right end along the right-hand wall
  // to the platform; the head's chair inside the corner, the long side right below it and nothing above it, so that
  // the head faces the room; the computer on the long side beside the chair
  const head = room('Head office'), byUid = (u) => furniture.find((f) => f.uid === u);
  const top = byUid('so-head-desk'), wing = byUid('so-head-desk-wing'), chair = byUid('so-head-seat'), pc = byUid('so-head-pc');
  const ledge = byUid('so-ledge-head');
  assert.ok(!furniture.some((f) => /PARTITION/.test(f.type) && f.col > head.x && f.col < head.x + head.w && f.row < head.y + head.h));
  assert.equal(wing.row, ledge.row + 2, 'the wing from the platform down');
  assert.equal(top.row + 2, wing.row + 4, 'the long side ends where the wing does: the corner at the bottom');
  assert.equal(wing.col, top.col + 7, 'the wing at the right end');
  assert.equal(wing.col + 2, head.x + head.w - 1, 'the wing along the right-hand wall');
  assert.deepEqual([chair.col + 1, chair.row + 1], [wing.col, top.row], 'the chair inside the corner');
  assert.ok(chair.row > ledge.row + 1, 'nothing of the desk above the chair');
  assert.ok(pc.type === 'PC_BACK' && pc.col === chair.col - 1 && pc.row === chair.row, 'the computer beside the chair');
  // the reception laid out evenly: each left-hand piece mirrored by its right-hand one about the room's middle
  const lobby = room('Reception'), mid2 = 2 * lobby.x + lobby.w;
  const width = { DOUBLE_BOOKSHELF: 2, COFFEE_TABLE: 2, LARGE_PLANT: 2 };
  for (const f of furniture.filter((x) => /^so-lobby-[a-z]+-0(-\d)?$/.test(x.uid))) {
    const g = byUid(f.uid.replace(/^(so-lobby-[a-z]+)-0/, '$1-1'));
    assert.ok(g, `${f.uid}: its other half`);
    const w = width[f.type] ?? 1;
    assert.equal(f.col + g.col + w, mid2, `${f.uid} and ${g.uid} either side of the middle`);
    assert.equal(f.row, g.row);
  }
  const brk = room('Break room');
  assert.ok(!furniture.some((f) => /^SO_(ARCADE|PINBALL|JUKEBOX|NEON_SIGN)$/.test(f.type)), 'no arcade games');
  for (const t of ['SO_AQUARIUM', 'SO_POOL_TABLE', 'SO_FOOSBALL', 'SO_DARTBOARD',
    'SO_PINGPONG', 'SO_TREADMILL', 'SO_VENDING', 'SO_WATER_COOLER']) {
    assert.ok(furniture.some((f) => f.type === t && f.col > brk.x && f.col < brk.x + brk.w), `${t} in the break room`);
  }
  assert.ok(!furniture.some((f) => /^so-lounge-/.test(f.uid) || /^SO_(FIREPLACE|COFFEE_BAR|BEANBAG)/.test(f.type)), 'no lounge');
  // photos on two partitions only, those of the right-hand cubicles of the front row's first block; dolls on the
  // lower one's top rail, and a bunny on the desk below it
  const pinned = furniture.filter((f) => /^SO_PARTITION_(PHOTOS|DOLLS)/.test(f.type)).sort((a, b) => a.row - b.row);
  assert.deepEqual(pinned.map((f) => f.type), ['SO_PARTITION_PHOTOS_R', 'SO_PARTITION_DOLLS_R']);
  const front = furniture.filter((f) => /^SO_PARTITION_/.test(f.type) && f.row >= pinned[0].row);
  assert.ok(pinned.every((f) => f.col === pinned[0].col) && !front.some((f) => f.col < pinned[0].col - 7), 'the first block');
  const bunny = furniture.find((f) => f.type === 'SO_DOLL_BUNNY');
  assert.ok(bunny && bunny.row === pinned[1].row + 2 && bunny.col === pinned[1].col + 1, 'the bunny on the desk below the dolls');
  assert.ok(layout.carpetTiles.some(Boolean) && layout.pets.length === 2);
  assert.deepEqual(buildLayout(ROOMS).layout, layout, 'the same rooms are furnished the same way');
});

test('layout: empty blocks for groups not made yet, fewer as groups outgrow their four desks', () => {
  const one = buildLayout(ROOMS.slice(2, 3));
  assert.equal(one.vacant, 3, 'two empty blocks, and one more to even the rows up');
  assert.deepEqual(unreachable(one.layout, one.doors), []);
  const four = buildLayout(ROOMS.slice(0, 4));
  assert.equal(four.vacant, 1, 'Relay took one of the two');
  assert.ok(four.layout.cols <= 90 && four.layout.rows <= 25, `${four.layout.cols} x ${four.layout.rows}`);
  assert.equal(four.layout.rows, buildLayout(ROOMS).layout.rows, 'more groups make the office longer, never deeper');
  // a group that cannot be kept in one row has its blocks across the corridor from each other
  const eight = (i) => ({ label: `G${i}`, color: '#a0a8b8', people: tree([['r', null], ...Array.from({ length: 7 }, (_, k) => [`k${k}`, 'r'])]) });
  const three = buildLayout([0, 1, 2].map(eight));
  const g1 = three.rooms.filter((r) => r.label === 'G1');
  assert.equal(g1.length, 2);
  assert.equal(g1[0].x, g1[1].x);
});

test('layout: the staff: the manager in the head\'s chair (its office its own), the receptionist behind the counter', () => {
  const plain = buildLayout(ROOMS);
  assert.deepEqual(plain.staff, []);
  const { layout, staff, building } = buildLayout(ROOMS, { staff: { head: 'boss', reception: 'front' } });
  const { cols, areaTiles, furniture } = layout, areaAt = (c, r) => areaTiles[r * cols + c];
  const [head, desk] = ['head', 'reception'].map((role) => staff.find((s) => s.role === role));
  assert.equal(head.id, 'boss');
  assert.equal(desk.id, 'front');
  assert.deepEqual(building.staff.map((s) => s.role).sort(), ['head', 'reception']);
  const at = (s) => furniture.find((f) => f.col === s.col && f.row === s.row && /CHAIR/.test(f.type));
  assert.equal(at(head).type, 'SO_EXEC_CHAIR', 'the manager in the head\'s chair');
  assert.equal(at(desk).type, 'CUSHIONED_CHAIR_FRONT');
  const counter = furniture.find((f) => f.type === 'SO_RECEPTION_DESK');
  assert.ok(desk.row === counter.row - 1 && desk.col > counter.col && desk.col < counter.col + 6, 'the receptionist behind the counter');
  // each its own Area (as a cubicle is); the head office the manager's alone, so no one else takes a break in it; the
  // reception stays open to all
  assert.equal(areaAt(head.col, head.row), 'Head office · desk 1');
  assert.equal(areaAt(desk.col, desk.row), 'Reception · desk 1');
  assert.ok(layout.areas.some((a) => a.label === head.area) && layout.areas.some((a) => a.label === desk.area));
  const couch = furniture.find((f) => f.type === 'SO_BIG_TV');
  assert.equal(areaAt(couch.col, couch.row + 2), 'Head office');
  assert.equal(plain.layout.areaTiles[(couch.row + 2) * cols + couch.col], null, 'shared while no one sits at the head\'s desk');
  const sofa = furniture.find((f) => f.uid === 'so-lobby-sofa-0');
  assert.equal(areaAt(sofa.col, sofa.row), null);
  assert.deepEqual(unreachable(layout), []);
});

test('directory: every session by room, the staff first, with its id, folder and what it is doing', () => {
  const now = Date.parse('2026-11-19T12:00:00Z');
  const members = [
    { id: 'local_a', dirName: 'Checkout', groupLabel: 'Web shop' },
    { id: 'local_h', dirName: 'Manager', groupLabel: 'Head office', role: 'head' },
    { id: 'local_r', dirName: 'Reception', groupLabel: 'Reception', role: 'reception' },
  ];
  const sessions = new Map([
    ['local_a', { title: 'Checkout redesign (session tree)', cwd: 'C:\\work\\shop', lastActivityAt: now - 600e3 }],
    ['local_h', { title: 'Manager', cwd: 'C:\\', lastActivityAt: now }],
  ]);
  const agents = {
    Checkout: { state: 'working', summary: 'Building the page', recap: 'Fixed the cart', lastActivityAt: now - 30e3, plan: [{ text: 'Train', status: 'in_progress' }] },
    Manager: { state: 'done', lastActivityAt: now - 7200e3 },
  };
  const text = directoryText(members, sessions, agents, now);
  const lines = text.split('\n');
  assert.match(lines[0], /^Updated 2026-11-19 12:00 UTC/);
  const order = lines.filter((l) => l.startsWith('## '));
  assert.deepEqual(order, ['## Head office (the manager)', '## Reception', '## Web shop']);
  assert.match(text, /\*\*Checkout\*\*: id `local_a`, working now, last active just now/);
  assert.match(text, /folder: `C:\\work\\shop`/);
  assert.match(text, /now: Building the page/);
  assert.match(text, /plan: \[>\] Train/);
  assert.match(text, /last turn: Fixed the cart/);
  assert.match(text, /\*\*Manager\*\*: id `local_h`, idle, last active 2 h ago/);
  assert.equal(bodyOf(directoryText(members, sessions, agents, now + 1000)), bodyOf(text), 'only the time line moves');
});

test('edits: your changes in the office carried over to the next floor plan, where they still fit', () => {
  const base = buildLayout(ROOMS.slice(0, 2)).layout;
  const edited = structuredClone(base);
  const lobby = edited.furniture.find((f) => f.uid === 'so-lobby-fig-0');
  lobby.col += 1;                                                          // moved
  const piano = edited.furniture.findIndex((f) => f.uid === 'so-lobby-lamp-1-1');
  const pianoUid = edited.furniture[piano].uid;
  edited.furniture.splice(piano, 1);                                       // removed
  edited.furniture.push({ uid: 'f-mine-1', type: 'PLANT', col: 3, row: 6 }); // added
  const desk = edited.furniture.find((f) => f.uid.endsWith('-desk-0'));
  desk.color = { h: 120, s: 30, b: 0, c: 0 };                              // recoloured, in a block
  const i = 6 * edited.cols + 3;
  edited.tiles[i] = 7; edited.tileColors[i] = { h: 10, s: 20, b: 30, c: 0 }; // a floor tile
  edited.collection = [{ kind: 'furniture', type: 'PLANT', color: { h: 1, s: 2, b: 3, c: 4 } }, ...edited.collection.slice(1)];
  const edits = diffLayout(base, edited);
  assert.equal(edits.removed.length, 1);
  assert.equal(edits.placed.length, 3);
  assert.equal(edits.tiles.length, 1);
  // the same floor plan again: the office comes back as you left it
  const again = applyEdits(base, edits);
  assert.deepEqual(again.layout.furniture, edited.furniture);
  assert.deepEqual(again.layout.tiles, edited.tiles);
  assert.deepEqual(again.layout.collection, edited.collection);
  assert.equal(again.dropped, 0);
  // a floor plan with another group: the reception's changes kept (it has not moved); the block's dropped when the
  // block there is a different one now
  const next = buildLayout([ROOMS[2], ...ROOMS.slice(0, 2)]).layout;
  const carried = applyEdits(next, edits);
  const f2 = carried.layout.furniture.find((f) => f.uid === lobby.uid);
  assert.equal(f2.col, lobby.col, 'the fig tree where you moved it');
  assert.ok(!carried.layout.furniture.some((f) => f.uid === pianoUid), 'the lamp still gone');
  assert.ok(carried.layout.furniture.some((f) => f.uid === 'f-mine-1'), 'your plant still there');
  assert.ok(carried.kept >= 4);
  // nothing changed: nothing recorded
  assert.deepEqual(diffLayout(base, structuredClone(base)), { removed: [], placed: [], tiles: [], collection: null, pets: null, wallSet: null });
  // the walls' wood changed in the editor: kept
  const walled = { ...structuredClone(base), wallSet: 0 };
  assert.equal(applyEdits(next, diffLayout(base, walled)).layout.wallSet, 0);
});

test('layout: refuses an office larger than it can show', () => {
  const big = (i) => ({ label: `G${i}`, color: '#a0a8b8', people: tree([['r', null], ...Array.from({ length: 7 }, (_, k) => [`k${k}`, 'r'])]) });
  assert.throws(() => buildLayout(Array.from({ length: 40 }, (_, i) => big(i))), /too many desks/);
});

test('walls: each piece the size it says, its glass left clear for the sky', () => {
  for (const kind of FACADE_KINDS) {
    const img = facadeImage(kind, 6);
    assert.equal(img.w, 96);
    assert.equal(img.h, TALL * 16);
    const alpha = (x, y) => img.rgba[(y * img.w + x) * 4 + 3];
    assert.equal(alpha(48, GLASS.top + 4), kind === 'win' || kind === 'lintel' ? 0 : 255, kind);
    assert.equal(alpha(0, 0), 255);
  }
  for (const kind of STRIP_KINDS) {
    const img = stripImage(kind, 5, 1);
    assert.equal(img.w, 80);
    assert.equal(img.h, 32);
  }
  assert.notEqual(Buffer.compare(stripImage('ledge', 20, 0).rgba, stripImage('ledge', 20, 1).rgba), 0, 'ledges differ');
  // the entrance: five designs, all different, the wall showing beside the doors; the office places the first and
  // offers the others in the editor
  const designs = [0, 1, 2, 3, 4].map((v) => stripImage('doors', 8, v));
  assert.equal(new Set(designs.map((d) => d.rgba.toString('base64'))).size, 5);
  for (const d of designs) assert.equal(d.rgba[(20 * 128 + 2) * 4 + 3], 0, 'the wall shows at the far left');
  assert.equal(stripId('doors', 8, 0), 'SO_DOORS_8');
  assert.equal(stripId('doors', 8, 2), 'SO_DOORS_8_2');
  const { layout, walls } = buildLayout(ROOMS);
  const spare = ['SO_DOORS_8_1', 'SO_DOORS_8_2', 'SO_DOORS_8_3', 'SO_DOORS_8_4'];
  assert.ok(layout.furniture.some((f) => f.type === 'SO_DOORS_8'));
  for (const id of ['SO_DOORS_8', ...spare]) assert.ok(walls.some((w) => w.id === id), id);
  for (const id of spare) {
    assert.ok(!layout.furniture.some((f) => f.type === id), `${id} not placed`);
    assert.ok(layout.collection.some((x) => x.type === id), `${id} in the Collection`);
  }
});

test('signs: a PNG of the right size with the name drawn in the middle of the board', () => {
  const text = signText('Café · API–2 (rev)');
  assert.equal(text, 'CAFE ? API-2 (REV)');
  const tiles = signTiles(text), img = signImage(text, tiles, '#5aa9e8');
  assert.equal(img.w, tiles * 16);
  const ink = (x, y) => { const i = (y * img.w + x) * 4; return img.rgba[i] === 38 && img.rgba[i + 1] === 28 && img.rgba[i + 3] === 255; };
  let inked = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < img.w; x++) if (ink(x, y)) { inked++; assert.ok(y >= 14 && y <= 21, `ink at y ${y}`); }
  assert.ok(inked > 50);
  const png = encodePng(img);
  assert.deepEqual([...png.subarray(1, 4)], [80, 78, 71]);
  assert.equal(png.readUInt32BE(16), img.w);
  assert.equal(signCapacity(2), 3);
});

test('mirror: seeds whole lines from the tail, appends only complete new lines, never writes the source', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so-'));
  const src = path.join(tmp, 'src.jsonl'), root = path.join(tmp, 'mirror');
  fs.writeFileSync(src, '{"a":1}\n{"b":2}\n{"c":');           // the last line is half-written
  const before = fs.statSync(src).mtimeMs;
  const m = new Mirrors(root, { guard: (p) => p });
  const w = [{ key: 's1', src, dirName: 'My session', fileId: 'abc' }];
  m.sync(w);
  const dest = path.join(root, 'My session', 'abc.jsonl');
  assert.equal(fs.readFileSync(dest, 'utf8'), '{"a":1}\n{"b":2}\n');
  fs.appendFileSync(src, '3}\n{"d":');
  const added = m.sync(w);
  assert.equal(added.get('s1'), '{"c":3}\n');
  assert.equal(fs.readFileSync(dest, 'utf8'), '{"a":1}\n{"b":2}\n{"c":3}\n');
  fs.writeFileSync(src, '{"new":1}\n');                     // rewritten, shorter: copied again
  m.sync(w);
  assert.equal(fs.readFileSync(dest, 'utf8'), '{"new":1}\n');
  m.sync([]);                                               // no longer wanted: the copy goes
  assert.ok(!fs.existsSync(dest));
  assert.ok(fs.statSync(src).mtimeMs >= before);
  assert.equal(fs.readFileSync(src, 'utf8'), '{"new":1}\n');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('names: folder-safe, hyphen-free, unique', () => {
  assert.equal(safeName('API-2 stats: rerun?'), 'API–2 stats rerun');
  assert.equal(safeName('  '), 'session');
  assert.equal(safeName('nul'), 'nul_');
  assert.deepEqual(uniqueNames(['A', 'a', 'B', 'A']), ['A', 'a 2', 'B', 'A 3']);
});

test('events: tool starts and ends, turn ends; helper-agent spawns and their records left to Pixel Agents', () => {
  const lines = [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'squeue', description: 'x'.repeat(900) } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't2', name: 'Agent', input: { prompt: 'p' } }] } },
    { type: 'assistant', isSidechain: true, message: { content: [{ type: 'tool_use', id: 's1', name: 'Read', input: {} }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't2' }] } },
    { type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'done' }] } },
  ].map((r) => JSON.stringify(r)).join('\n') + '\n';
  const ev = hookEvents(lines);
  assert.deepEqual(ev.map((e) => e.hook_event_name), ['PreToolUse', 'PostToolUse', 'Stop']);
  assert.equal(ev[0].tool_input.command, 'squeue');
  assert.equal(ev[0].tool_input.description.length, 400);
});

test('sources: a session record keeps only the fields the tool uses', () => {
  const s = toSession({
    sessionId: 'local_1', cliSessionId: 'c1', title: 'T', cwd: '/n/x/revision', lastActivityAt: 5, isArchived: false,
    completedTurns: 3, sshConfig: { sshHost: 'h', sshIdentityFile: 'k' }, spawnedFrom: { sessionId: 'local_0' },
    postTurnSummary: { status_category: 'blocked', status_detail: 'waiting on you', needs_action: 'approve' },
  });
  assert.equal(s.parentId, 'local_0');
  assert.equal(s.status, 'blocked');
  assert.equal(s.remote, true);
  assert.ok(!JSON.stringify(s).includes('sshIdentityFile'));
});

// ---- insight: live state, labels, plan, messages --------------------------------------------------------------------
import { Insight, applyPlan, senderOf, shorten, toolKind, turnState } from '../src/insight.js';

test('insight: working comes from the record (a prompt after the last turn edge, or activity after it)', () => {
  const now = 1_000_000_000;
  const rec = (o) => ({ lastTurnEdgeAt: now - 600_000, latestUserFrameAt: now - 900_000, lastActivityAt: now - 600_000, status: 'completed', turns: 3, ...o });
  assert.equal(turnState(rec({}), now).state, 'done');
  assert.equal(turnState(rec({ latestUserFrameAt: now - 5_000 }), now).state, 'working');            // the user just asked
  assert.equal(turnState(rec({ lastActivityAt: now - 10_000 }), now).background, true);              // a helper still at it
  assert.equal(turnState(rec({ latestUserFrameAt: now - 3_600_000, lastTurnEdgeAt: now - 4_000_000, lastActivityAt: now - 3_600_000 }), now).state, 'done'); // stalled
  assert.equal(turnState(rec({ status: 'blocked' }), now).state, 'needsYou');
  assert.equal(turnState(rec({ status: 'blocked', summaryFor: 'old', lastAssistantUuid: 'new' }), now).state, 'done');  // an old summary
  assert.equal(turnState(rec({ status: 'review_ready' }), now).state, 'review');
  assert.equal(turnState({ status: 'completed' }, now), null);                                         // no turn fields: ask the transcript
});

test('insight: labels are general, plans follow the task-list tool, messages between members are kept', () => {
  assert.equal(toolKind('Bash', { command: 'cd /x && python fit.py --epochs 3' }), 'Running Python');
  assert.equal(toolKind('Bash', { command: 'squeue -u me' }), 'Managing cluster jobs');
  assert.equal(toolKind('Edit', { file_path: 'C:/a/b/layout.js' }), 'Writing code');
  assert.equal(toolKind('mcp__ccd_turn__update_plan', {}), 'Planning');
  assert.equal(shorten('Port both models to the new mop inputs', 20), 'Port both models to…');
  assert.equal(shorten('Port both models onto the new inputs', 20), 'Port both models…');
  let plan = applyPlan([], { items: [{ content: 'A', status: 'in_progress' }, { content: 'B', status: 'pending' }] });
  plan = applyPlan(plan, { advance: true });
  assert.deepEqual(plan.map((p) => p.status), ['completed', 'in_progress']);

  const ins = new Insight(), ids = new Set(['local_a', 'local_b']), t = new Date().toISOString();
  const line = (o) => JSON.stringify({ timestamp: t, ...o });
  ins.feed('local_a', [
    line({ type: 'user', message: { content: 'please fit the model' } }),
    line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__ccd_turn__update_plan', input: { items: [{ content: 'Fit the model on the new data', status: 'in_progress' }] } }] } }),
    line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'SendMessage', input: { to: 'local_b', summary: 'Receiver: run the test' } }] } }),
    line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'SendMessage', input: { to: 'local_zzz', summary: 'not a member' } }] } }),
  ].join('\n'), ids);
  ins.feed('local_b', line({ type: 'user', message: { content: 'Another Claude session sent a message: <cross-session-message from="local_a" from-name="A">hi</cross-session-message>' } }), ids);
  const now = Date.now(), sessions = new Map([['local_a', { lastTurnEdgeAt: now - 60_000, latestUserFrameAt: now - 1000, lastActivityAt: now }]]);
  const snap = ins.snapshot([{ id: 'local_a', dirName: 'A', groupLabel: 'G' }, { id: 'local_b', dirName: 'B', groupLabel: 'G' }], sessions, now);
  assert.equal(snap.agents.A.state, 'working');
  assert.equal(snap.agents.A.summary, 'Fit the model on the new data');
  assert.equal(snap.agents.A.prompt, 'please fit the model');
  assert.deepEqual(snap.talks.map((x) => `${x.from}>${x.to}`), ['A>B']);      // one message, seen from both ends
  const seeded = new Insight();
  seeded.feed('local_a', line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'SendMessage', input: { to: 'local_b' } }] } }), ids, { seed: true });
  assert.equal(seeded.snapshot([{ id: 'local_a', dirName: 'A' }, { id: 'local_b', dirName: 'B' }], new Map(), now).talks.length, 0);
});

test('insight: a turn\'s reply is what it said after its last step, not the commentary between steps', () => {
  const ins = new Insight(), ids = new Set(['local_a', 'local_b']), t = '2026-11-23T10:00:00.000Z';
  const line = (o) => JSON.stringify({ timestamp: t, ...o });
  const said = (text, stop = 'tool_use') => line({ type: 'assistant', message: { stop_reason: stop, content: [{ type: 'text', text }] } });
  const step = () => line({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }] } });
  const result = () => line({ type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } });
  ins.feed('local_a', [
    line({ type: 'user', message: { content: 'check the decode' } }),
    said('Checking why:'), step(), result(),
    said('Writing up:'), step(), result(),
    // the end marked on a thinking record first, then on the reply's own record, then by the stop hook
    line({ type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }] } }),
    said('## Result\n\nIt **works**.', 'end_turn'),
    line({ type: 'system', subtype: 'stop_hook_summary' }),
    // a turn started by a finished background task that ends with a step: no reply
    line({ type: 'user', message: { content: '<task-notification><status>completed</status></task-notification>' } }),
    said('Looking at the output:'), step(), result(),
    line({ type: 'system', subtype: 'stop_hook_summary' }),
    // one started by another session's message (a meta record; the sender's id in from-session)
    line({ type: 'user', isMeta: true, message: { content: 'Another Claude session sent a message: <cross-session-message from="uds:\\\\.\\pipe\\x" from-session="local_b" from-name="B">status?</cross-session-message>' } }),
    said('All done.', 'end_turn'),
  ].join('\n'), ids, { seed: true });
  const replies = ins.answersSnapshot([{ id: 'local_a', dirName: 'A' }, { id: 'local_b', dirName: 'B' }]).agents.A;
  assert.deepEqual(replies.map((r) => r.text), ['All done.', '## Result\n\nIt **works**.']);   // newest first
  assert.deepEqual(replies.map((r) => r.after), [{ kind: 'message', from: 'B' }, { kind: 'you', text: 'check the decode' }]);
  assert.equal(replies[0].at, Date.parse(t));
  assert.equal(senderOf('<cross-session-message from="local_c">x</cross-session-message>'), 'local_c');   // older form
  assert.equal(senderOf('Another Claude session sent a message: hi'), null);
  assert.equal(senderOf('plain prompt'), undefined);
});

test('mirror: the lines before a copy\'s tail are whole lines (for what an older turn started with)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-before-')), file = path.join(dir, 't.jsonl');
  fs.writeFileSync(file, 'line one\nline two\nline three\n');
  const end = 'line one\nline two\n'.length;
  assert.equal(linesBefore(file, end, 1000), 'line one\nline two\n');
  assert.equal(linesBefore(file, end, 12), 'line two\n');      // starts inside line one: cut to the next line
  assert.equal(linesBefore(file, 0, 1000), '');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('props: every sprite is the size its footprint says, in palette colours', () => {
  for (const id of PROP_IDS) {
    const { w, h, rgba } = propImage(id);
    assert.equal(w, PROP_FOOT[id][0] * 16, id);
    assert.equal(h, PROP_FOOT[id][1] * 16, id);
    assert.ok(rgba.some((v, i) => i % 4 === 3 && v > 0), `${id} draws something`);
  }
});
