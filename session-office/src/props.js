// The office's own furniture, drawn here as pixel art and written as Pixel Agents furniture items (like the signs):
// windows (the office draws the sky in them by the time of day), a floor lamp, things to do on a break (an arcade
// cabinet, a games TV, chess and a board game, a ping-pong table, a treadmill, dumbbells, a yoga mat, a water cooler,
// a vending machine, an aquarium), more plants and posters, a wall light for the corridor and the reception's glass
// doors. Each is a grid of palette letters, '.' transparent.
import fs from 'node:fs';
import path from 'node:path';
import { CUBICLE_GROUPS, CUBICLE_SPRITES } from './cubicles.js';
import { FANCY_SPRITES } from './fancy.js';
import { FUN_SPRITES } from './fun.js';
import { encodePng } from './signs.js';
import { ownPath } from './paths.js';

const PAL = {
  k: '#22202a', K: '#3a3644', g: '#5c5868', G: '#8e8a99', w: '#d8d6e0', W: '#f4f4f8',
  b: '#2d5c8a', B: '#4f8fc7', c: '#8fd0f0', h: '#d8f0ff', s: '#18222e', S: '#3fd0a0', v: '#304a7a',
  n: '#6b4a32', N: '#9a6b45', t: '#c79a63', r: '#a83a3a', R: '#e05555', o: '#e08a3a', y: '#e8c04a', Y: '#fff09a',
  l: '#2f6b3a', L: '#4f9a4a', m: '#84c46a', p: '#6a4590', P: '#a77ad0', z: '#00000046',
  // the cubicles (cubicles.js): desk laminate, wood trim, cork, chair grey, filing cabinet, lab coat, odds and ends
  d: '#d8d2c8', D: '#8f8a82', x: '#ecc58e', X: '#a8763e', u: '#b4834f', q: '#946539', e: '#6b7282', E: '#949cac',
  f: '#dfe2e6', F: '#b7bdc4', j: '#2c4fa6', J: '#4a72cf', a: '#e9a0b8', i: '#f2e6c8',
  // the head's desk (mahogany), its leather chair, brass; the reception desk (stone top, walnut front)
  1: '#a5603f', 2: '#8c4c31', 3: '#6c3823', 4: '#43210f', 5: '#2e211d', 6: '#4f362d', 7: '#74513f', 8: '#c99a3a',
  9: '#2f7a4a', A: '#ece6da', C: '#d2c8b6', H: '#4a3020', I: '#93674a', M: '#6e4a32', O: '#f6dc7a',
  // the break room and the other fun.js pieces: neon, felt, chrome, fire, cream, stone
  Q: '#ff4fa3', T: '#4ff0ff', U: '#2f8a4a', V: '#236b39', Z: '#c9d1d9', '#': '#ff8a2a', '@': '#d9381e', '%': '#f3e6c9',
  '&': '#8d8478', '+': '#6b635a', '=': '#b3aa9c',
};

const E16 = '.'.repeat(16), E32 = '.'.repeat(32), E48 = '.'.repeat(48);
const rep = (row, n) => Array(n).fill(row);
/** A row of the glass doors: the left and the right door's 10 px. */
const glassDoor = (l, r) => `..kGk${l}kk${r}kGk..`;
/** A door's glass on row i of 18: a light streak across it, the handle (W, k in `base`) only halfway down. */
const streak = (i, base) => [...base]
  .map((ch, x) => (ch === 'W' || ch === 'k' ? (i >= 7 && i <= 10 ? ch : 'c') : (x + i) % 9 === 0 ? 'h' : ch)).join('');

// prettier-ignore
const SPRITES = {
  SO_WINDOW: {
    name: 'Window', category: 'wall', wall: true, foot: [2, 2], bg: 0,
    rows: [
      E32, E32, E32,
      '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
      '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.',
      '.kwGGGGGGGGGGGGGGGGGGGGGGGGGGGk.',
      ...rep('.kw............wG............Gk.', 7),
      '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwGk.',
      '.kwGGGGGGGGGGGGGGGGGGGGGGGGGGGk.',
      ...rep('.kw............wG............Gk.', 8),
      '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwGk.',
      'kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk',
      'kGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGk',
      '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
      '..zzzzzzzzzzzzzzzzzzzzzzzzzzzz..',
      E32, E32, E32, E32,
    ],
  },
  SO_FLOOR_LAMP: {
    name: 'Floor lamp', category: 'decor', foot: [1, 2], bg: 1,
    rows: [
      E16, E16, E16,
      '......kkkk......',
      '.....kYYYYk.....',
      '....kYYYYYYk....',
      '....kyYYYYyk....',
      '...kyyYYYYyyk...',
      '...kyyyyyyyyk...',
      '..kooyyyyyyook..',
      '..kkkkkkkkkkkk..',
      ...rep('.......kg.......', 16),
      '.....kkkkkk.....',
      '....kgGGGGgk....',
      '....kkkkkkkk....',
      '....zzzzzzzz....',
      E16,
    ],
  },
  SO_ARCADE: {
    name: 'Arcade cabinet', category: 'electronics', foot: [1, 2], bg: 1,
    rows: [
      E16,
      '..kkkkkkkkkkkk..',
      '..kRyyyyyyyyRk..',
      '..kRyRRyyRRyRk..',
      '..kkkkkkkkkkkk..',
      '..kpkkkkkkkkpk..',
      '..kpksssssskpk..',
      '..kpkscSscskpk..',
      '..kpksSSSSskpk..',
      '..kpkscsscskpk..',
      '..kpkssSSsskpk..',
      '..kpksccccskpk..',
      '..kpksssssskpk..',
      '..kpkkkkkkkkpk..',
      '.kkkkkkkkkkkkkk.',
      '.kPPPPPPPPPPPPk.',
      '.kPkRkPPkykPPPk.',
      '.kpPPPPPPPPPPpk.',
      '.kkkkkkkkkkkkkk.',
      '..kpppppppppPk..',
      '..kppkkkkkkpPk..',
      '..kppkyyyykpPk..',
      '..kppkkkkkkpPk..',
      ...rep('..kpppppppppPk..', 6),
      '..kkkkkkkkkkkk..',
      '..zzzzzzzzzzzz..',
      E16,
    ],
  },
  SO_TV: {
    name: 'Games TV', category: 'electronics', foot: [2, 2], bg: 1,
    rows: [
      E32, E32, E32, E32,
      '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
      '..kKKKKKKKKKKKKKKKKKKKKKKKKKKk..',
      '..kKssssssssssssssssssssssssKk..',
      '..kKsbbbbbbbbbbbbbbbbbbbbbbsKk..',
      '..kKsbBBBBBBBBBBBBBBBBBBBBbsKk..',
      '..kKsbBccBBBBBBBBBBBBBBBBBbsKk..',
      '..kKsbBBBBBBBByyBBBBBBBBBBbsKk..',
      '..kKsbBBBBBBByyyyBBBBBBBBBbsKk..',
      '..kKsbmmmmmmmmmmmmmmmmmmmmbsKk..',
      '..kKsbLLLLLLLLLLLLLLLLLLLLbsKk..',
      '..kKsbLLLLRLLLLLLLLLLLLLLLbsKk..',
      '..kKsbllllllllllllllllllllbsKk..',
      '..kKssssssssssssssssssssssssKk..',
      '..kKKKKKKKKKKKKKKKKKKKKKKKKKKk..',
      '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
      '..............kkkk..............',
      '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
      '...kttttttttttttttttttttttttk...',
      '...kNNNNNNNNNNNNNNNNNNNNNNNNk...',
      '...kNkkkkkkkkkkNNkkkkkkkkkkNk...',
      '...kNknnnnnnnnkNNkRrBbyYPpkNk...',
      '...kNknWWWWWWnkNNkRrBbyYPpkNk...',
      '...kNkngGGGGgnkNNkRrBbyYPpkNk...',
      '...kNkkkkkkkkkkNNkkkkkkkkkkNk...',
      '...kNNNNNNNNNNNNNNNNNNNNNNNNk...',
      '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
      '....kk....................kk....',
      E32,
    ],
  },
  // the bell on the reception counter: click it (in the office) to leave the reception a message
  SO_ASK_BELL: {
    name: 'Reception bell', category: 'decor', surface: true, foot: [1, 1], bg: 0,
    rows: [
      E16, E16, E16,
      '.......kk.......',
      '.......OO.......',
      '.......kk.......',
      '.....kk88kk.....',
      '....k8OO888k....',
      '...k8OOO8888k...',
      '...k8O888888k...',
      '..k8888888888k..',
      '..kkkkkkkkkkkk..',
      '..k6766666676k..',
      '..kkkkkkkkkkkk..',
      '...zzzzzzzzzz...',
      E16,
    ],
  },
  SO_CHESS: {
    name: 'Chess board', category: 'decor', surface: true, foot: [1, 1], bg: 0,
    rows: [
      E16, E16, E16, E16,
      '....k......W....',
      '...kkk....WWW...',
      '..kkkkkkkkkkkk..',
      '..ktNtNtNtNtNk..',
      '..kNtNtNtNtNtk..',
      '..ktNtNtNtNtNk..',
      '..kNtNtNtNtNtk..',
      '..kkkkkkkkkkkk..',
      '...zzzzzzzzzzz..',
      E16, E16, E16,
    ],
  },
  SO_BOARDGAME: {
    name: 'Board game', category: 'decor', surface: true, foot: [2, 2], bg: 0,
    rows: [
      ...rep(E32, 12),
      '........kkkkkkkkkkkkkkkk........',
      '........kyyyRRRRBBBBmmmk........',
      '....kkk.kyWWWWWWWWWWWWmk.kkkk...',
      '....kWk.kyWRWWWWWWBWWWmk.kWWk...',
      '....kkk.kBWWWWWWWWWWWWRk.kRWk...',
      '........kBBBmmmmyyyyRRRk.kkkk...',
      '........kkkkkkkkkkkkkkkk........',
      '........zzzzzzzzzzzzzzzz........',
      ...rep(E32, 12),
    ],
  },
  SO_PINGPONG: {
    name: 'Ping-pong table', category: 'decor', foot: [3, 2], bg: 1,
    rows: [
      E48, E48, E48, E48, E48, E48, E48, E48, E48,
      `${'.'.repeat(23)}kk${'.'.repeat(23)}`,
      `..${'k'.repeat(44)}..`,
      `..k${'W'.repeat(20)}kG${'W'.repeat(20)}k..`,
      ...rep(`..kW${'B'.repeat(19)}kG${'B'.repeat(19)}Wk..`, 5),
      `..k${'W'.repeat(20)}kG${'W'.repeat(20)}k..`,
      ...rep(`..kW${'B'.repeat(19)}kG${'B'.repeat(19)}Wk..`, 4),
      `..k${'W'.repeat(20)}kG${'W'.repeat(20)}k..`,
      `..k${'b'.repeat(20)}kG${'b'.repeat(20)}k..`,
      `..${'k'.repeat(44)}..`,
      ...rep(`...kk${'.'.repeat(38)}kk...`, 4),
      `..zzzz${'.'.repeat(36)}zzzz..`,
      E48, E48,
    ],
  },
  SO_TREADMILL: {
    name: 'Treadmill', category: 'decor', foot: [1, 2], bg: 2,
    rows: [
      E16, E16,
      '...kkkkkkkkkk...',
      '...kGGGGGGGGk...',
      '...kGsSSSSsGk...',
      '...kGGGGGGGGk...',
      '...kkkkkkkkkk...',
      ...rep('..kg........gk..', 4),
      '..kkkkkkkkkkkk..',
      ...[0, 1, 2, 3, 4].flatMap(() => ['..kGKKKKKKKKGk..', '..kGKKKKKKKKGk..', '..kGKKKKKKKKGk..', '..kGggggggggGk..']).slice(0, 17),
      '..kkkkkkkkkkkk..',
      '...zzzzzzzzzz...',
      E16,
    ],
  },
  SO_DUMBBELLS: {
    name: 'Dumbbell rack', category: 'decor', foot: [1, 1], bg: 0,
    rows: [
      E16, E16, E16,
      '.kg..........gk.',
      '.kgkRgRkkBgBkgk.',
      '.kgkRkRkkBkBkgk.',
      '.kkkkkkkkkkkkkk.',
      '.kgNNNNNNNNNNgk.',
      '.kg..........gk.',
      '.kgkygykkGgGkgk.',
      '.kgkykykkGkGkgk.',
      '.kkkkkkkkkkkkkk.',
      '.kgNNNNNNNNNNgk.',
      '.kk..........kk.',
      '.zzzzzzzzzzzzzz.',
      E16,
    ],
  },
  SO_YOGA_MAT: {
    name: 'Yoga mat', category: 'decor', foot: [1, 2], bg: 2,
    rows: [
      E16, E16, E16,
      '...kkkkkkkkkk...',
      '...kPPPPPPPPk...',
      '...kpPPPPPPpk...',
      '...kkkkkkkkkk...',
      '...kPppppppPk...',
      ...rep('...kPPPPPPPPk...', 18),
      '...kPppppppPk...',
      '...kkkkkkkkkk...',
      E16, E16, E16, E16,
    ],
  },
  SO_WATER_COOLER: {
    name: 'Water cooler', category: 'decor', foot: [1, 2], bg: 1,
    rows: [
      E16, E16,
      '....kkkkkkkk....',
      '....kchcccBk....',
      '....kchcccBk....',
      '....kchcccBk....',
      '....kcccccBk....',
      '....kchcccBk....',
      '....kchcccBk....',
      '....kchcccBk....',
      '....kBBBBBBk....',
      '.....kkkkkk.....',
      '...kkkkkkkkkk...',
      '...kWWWWWWWWk...',
      '...kWWWWWWWwk...',
      '...kWRWWWBWwk...',
      '...kWkWWWkWwk...',
      '...kWWWWWWWwk...',
      '...kGGGGGGGgk...',
      ...rep('...kWWWWWWWwk...', 9),
      '...kwwwwwwwwk...',
      '...kkkkkkkkkk...',
      '...zzzzzzzzzz...',
      E16,
    ],
  },
  SO_VENDING: {
    name: 'Vending machine', category: 'electronics', foot: [1, 2], bg: 1,
    rows: [
      E16,
      '.kkkkkkkkkkkkkk.',
      '.kRRRRRRRRRRRRk.',
      '.kRYRYRRYRRYRRk.',
      '.kkkkkkkkkkkkkk.',
      '.kRhccccccckGGk.',
      '.kRhRyBoRyBkGkk.',
      '.kRhRyBoRyBkGGk.',
      '.kRggggggggkGkk.',
      '.kRhccccccckGGk.',
      '.kRhoPyRoPykGkk.',
      '.kRhoPyRoPykGGk.',
      '.kRggggggggkGkk.',
      '.kRhccccccckGGk.',
      '.kRhByRmByRkGGk.',
      '.kRhByRmByRkGyk.',
      '.kRggggggggkGGk.',
      '.kRhccccccckGGk.',
      '.kRhccccccckGGk.',
      '.kkkkkkkkkkkkkk.',
      '.kRkKKKKKKkkRRk.',
      '.kRkKKKKKKkkRRk.',
      '.kRkkkkkkkkkRRk.',
      ...rep('.kRRRRRRRRRRRRk.', 6),
      '.kkkkkkkkkkkkkk.',
      '.zzzzzzzzzzzzzz.',
      E16,
    ],
  },
  SO_AQUARIUM: {
    name: 'Aquarium', category: 'decor', foot: [2, 2], bg: 1,
    rows: [
      E32, E32, E32, E32,
      '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
      '..kKKKKKKKKKKKKKKKKKKKKKKKKKKk..',
      '..khccccccccccccccccccccccccbk..',
      '..khBBBBBBBBBBBBBBBBBBBBBBBBbk..',
      '..khBBBBByoBBBBBBBBBBBBBBBBBbk..',
      '..khBBBByooyBBBBBBBBBBRRBBBBbk..',
      '..khBBBBByoBBBBBBBBBBRRRRBBBbk..',
      '..khBBBBBBBBcBBBBBBBBBBBBBBBbk..',
      '..khBBBBBBBBBBBBBBBBBBBBBBBBbk..',
      '..khBBBBBBBBBBBBBPPyBBBBBBBBbk..',
      '..khBBBLBBBBBBBBBBPBBBBBBLBBbk..',
      '..khBBLLBBBBBBBBBBBBBBBBLLBBbk..',
      '..khBBLLBBBBBBBBBBBBBBBLLBBBbk..',
      '..khBLLLBBBBBBBBGBBBBBBLLLBBbk..',
      '..khbLlLbbbbbbbGGGbbbbbLlLbbbk..',
      '..khttttttttttttttttttttttttbk..',
      '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
      '...kNNNNNNNNNNNNNNNNNNNNNNNNk...',
      ...rep('...kNnnnnnnnnnnNNnnnnnnnnnnNk...', 6),
      '...kNNNNNNNNNNNNNNNNNNNNNNNNk...',
      '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
      '...zzzzzzzzzzzzzzzzzzzzzzzzzz...',
      E32,
    ],
  },
  SO_MONSTERA: {
    name: 'Monstera', category: 'decor', foot: [1, 2], bg: 1,
    rows: [
      E16, E16, E16, E16, E16,
      '.....kkk...kk...',
      '....kLLLk.kmLk..',
      '...kLmLLLkLmLLk.',
      '...kLLkLLkLLkLk.',
      '..kLLLLkLLkLLLk.',
      '..kLmLLLkLLLLk..',
      '.kkkLLLkLLkkk...',
      'kLLLkkLLLLkLLk..',
      'kLmLLLkLLkLmLLk.',
      'kLLkLLLkkLLLkLk.',
      '.kLLLkLLLLLkLLk.',
      '..kkkLLmLLLkkk..',
      '....kLLLLLLk....',
      '...kLLkLLkLLk...',
      '..kLmLLkkLLmLk..',
      '..kLLLk..kLLLk..',
      '...kkk.ll.kkk...',
      '.......ll.......',
      '.......ll.......',
      '....kkkkkkkk....',
      '...knnnnnnnnk...',
      '...kNNNNNNNNk...',
      '....kNNNNNNk....',
      '....kNNNNNNk....',
      '....knnnnnnk....',
      '.....kkkkkk.....',
      '.....zzzzzz.....',
    ],
  },
  SO_FLOWERS: {
    name: 'Flowering plant', category: 'decor', foot: [1, 2], bg: 1,
    rows: [
      ...rep(E16, 9),
      '.....kkkkkk.....',
      '...kkLLmLLLkk...',
      '..kLLRLLLyLLLk..',
      '..kLRYRLLLLPLk..',
      '.kLLLRLLyLPYPLk.',
      '.kLyLLLLyYyLPLk.',
      '.kLLLPLLLyLLLLk.',
      '.kLLPYPLLLLRLLk.',
      '..kLLPLLLLRYRk..',
      '..kLLLLyLLLRLk..',
      '...kkLLLLLLkk...',
      '.....kkllkk.....',
      '......kllk......',
      '....kkkkkkkk....',
      '...kWWWWWWWWk...',
      '...kwWWWWWWwk...',
      '....kWWWWWWk....',
      '....kwWWWWwk....',
      '....kwwwwwwk....',
      '.....kkkkkk.....',
      '.....zzzzzz.....',
      E16, E16,
    ],
  },
  SO_POSTER: {
    name: 'Poster: mountains', category: 'wall', wall: true, foot: [1, 2], bg: 0,
    rows: [
      ...rep(E16, 7),
      '..kkkkkkkkkkkk..',
      '..kWWWWWWWWWWk..',
      '..kWooooooyyWk..',
      '..kWoooooyyyWk..',
      '..kWRoooooooWk..',
      '..kWRRoooRRoWk..',
      '..kWpRRRRRRRWk..',
      '..kWppRRRRppWk..',
      '..kWpppppppPWk..',
      '..kWvvppvvppWk..',
      '..kWvvvvvvvvWk..',
      '..kWWWWWWWWWWk..',
      '..kWwkwkwkwwWk..',
      '..kWWWWWWWWWWk..',
      '..kkkkkkkkkkkk..',
      '...zzzzzzzzzzz..',
      ...rep(E16, 9),
    ],
  },
  SO_POSTER_2: {
    name: 'Poster: heatmap', category: 'wall', wall: true, foot: [1, 2], bg: 0,
    rows: [
      ...rep(E16, 7),
      '..kkkkkkkkkkkk..',
      '..kWWWWWWWWWWk..',
      '..kWkkwkkwkkWk..',
      '..kWWWWWWWWWWk..',
      '..kWbBcyRoycWk..',
      '..kWBcyRoycBWk..',
      '..kWcyRoycBbWk..',
      '..kWyRoycBbBWk..',
      '..kWRoycBbBcWk..',
      '..kWoycBbBcyWk..',
      '..kWWWWWWWWWWk..',
      '..kWkwkwwkwkWk..',
      '..kWWWWWWWWWWk..',
      '..kkkkkkkkkkkk..',
      '...zzzzzzzzzzz..',
      ...rep(E16, 10),
    ],
  },
  SO_SCONCE: {
    name: 'Wall light', category: 'wall', wall: true, foot: [1, 2], bg: 1,
    rows: [
      ...rep(E16, 10),
      '......kkkk......',
      '.....kYYYYk.....',
      '....kYYYYYYk....',
      '....kyYYYYyk....',
      '.....kyyyyk.....',
      '......kook......',
      '.......kk.......',
      '.......kk.......',
      '......kggk......',
      '......kkkk......',
      '.......zz.......',
      ...rep(E16, 11),
    ],
  },
  SO_ENTRANCE: {
    name: 'Glass doors', category: 'wall', wall: true, foot: [2, 2], bg: 1,
    rows: [
      ...rep(E32, 4),
      `..${'k'.repeat(28)}..`,
      `..k${'G'.repeat(26)}k..`,
      glassDoor('kkkkkkkkkk', 'kkkkkkkkkk'),
      glassDoor('hhhhhhhhhh', 'hhhhhhhhhh'),
      ...Array.from({ length: 18 }, (_, i) => glassDoor(streak(i, 'ccccccccWk'), streak(i + 4, 'kWcccccccc'))),
      glassDoor('vvvvvvvvvv', 'vvvvvvvvvv'),
      glassDoor('kkkkkkkkkk', 'kkkkkkkkkk'),
      `..k${'G'.repeat(26)}k..`,
      `..${'k'.repeat(28)}..`,
      E32, E32,
    ],
  },
};

Object.assign(SPRITES, CUBICLE_SPRITES, FANCY_SPRITES, FUN_SPRITES);

/** [w, h, rows characters walk through, a seat?, stands on a surface?] in layout.js's terms. */
export const PROP_FOOT = Object.fromEntries(Object.entries(SPRITES).map(([id, s]) => [id, [s.foot[0], s.foot[1], s.bg, false, !!s.surface]]));

const rgba = (hex) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255, hex.length > 7 ? parseInt(hex.slice(7, 9), 16) : 255];
};

/** RGBA pixels of one prop; throws on a row of the wrong width or a letter not in the palette. */
export function propImage(id) {
  const s = SPRITES[id], w = s.foot[0] * 16, h = s.rows.length;
  if (h !== s.foot[1] * 16) throw new Error(`${id}: ${h} rows, expected ${s.foot[1] * 16}`);
  const out = Buffer.alloc(w * h * 4);
  s.rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`${id}: row ${y} is ${row.length} wide, expected ${w}`);
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      if (!PAL[ch]) throw new Error(`${id}: letter '${ch}' at ${x},${y} is not in the palette`);
      rgba(PAL[ch]).forEach((v, i) => { out[(y * w + x) * 4 + i] = v; });
    });
  });
  return { w, h, rgba: out };
}

export const PROP_IDS = Object.keys(SPRITES);

/** Write every prop into `root` (an external asset directory, next to the signs); on/off pairs as one state group. */
export function writePropAssets(root, guard = ownPath) {
  for (const [id, g] of Object.entries(CUBICLE_GROUPS)) {
    const d = path.join(root, 'assets', 'furniture', id);
    fs.mkdirSync(guard(d), { recursive: true });
    const members = [['off', g.off], ['on', g.on]].map(([state, mid]) => {
      const img = propImage(mid);
      fs.writeFileSync(guard(path.join(d, `${mid}.png`)), encodePng(img));
      return { type: 'asset', id: mid, file: `${mid}.png`, width: img.w, height: img.h, footprintW: g.foot[0], footprintH: g.foot[1], state };
    });
    fs.writeFileSync(guard(path.join(d, 'manifest.json')), JSON.stringify({
      id, name: g.name, category: g.category, type: 'group', groupType: 'state', canPlaceOnWalls: false,
      canPlaceOnSurfaces: !!g.surface, backgroundTiles: g.bg, members,
    }, null, 1));
  }
  for (const [id, s] of Object.entries(SPRITES)) {
    if (s.member) continue;
    const d = path.join(root, 'assets', 'furniture', id), img = propImage(id);
    fs.mkdirSync(guard(d), { recursive: true });
    fs.writeFileSync(guard(path.join(d, `${id}.png`)), encodePng(img));
    const common = { name: s.name, category: s.category, canPlaceOnWalls: !!s.wall, canPlaceOnSurfaces: !!s.surface, backgroundTiles: s.bg };
    const asset = { file: `${id}.png`, width: img.w, height: img.h, footprintW: s.foot[0], footprintH: s.foot[1] };
    // a seat that faces one way whatever stands beside it: a rotation group of one (Pixel Agents reads which way a seat
    // faces from a group's members only)
    const manifest = s.orientation
      ? { id: `${id}_SET`, ...common, type: 'group', groupType: 'rotation', members: [{ type: 'asset', id, ...asset, orientation: s.orientation }] }
      : { id, ...common, type: 'asset', ...asset };
    fs.writeFileSync(guard(path.join(d, 'manifest.json')), JSON.stringify(manifest, null, 1));
  }
}
