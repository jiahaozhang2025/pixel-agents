/**
 * Day and night (session-office branch), on the viewer's own clock:
 * - every window (SO_WINDOW, and the tall walls' long SO_FACADE_win_<n>) shows
 *   the sky — its colour through the day, the sun crossing the whole office (so
 *   it passes from window to window), drifting clouds and the odd bird by day,
 *   the moon and twinkling stars by night — and the view from the ground floor
 *   of a campus building: across a lawn, past a footpath (people walking along
 *   it, lamp posts, benches) and a hedge under the sill, the halls on the far
 *   side of the quad among trees, their windows and the lamps lit after dusk;
 * - after dusk the office darkens, and lamps, screens, an aquarium, the
 *   windows' moonlight and the PCs of whoever is at work light pools around
 *   them; sunrise and sunset add a warm wash.
 * `?sky=21.5` in the page URL pins the clock (to preview the night by day).
 */
import {
  SO_BIRD_COLOR,
  SO_BLACK_RGB,
  SO_CAMPUS_BENCH_DAY,
  SO_CAMPUS_BENCH_NIGHT,
  SO_CAMPUS_BRICK_DAY,
  SO_CAMPUS_BRICK_NIGHT,
  SO_CAMPUS_BRICK_SHADE_DAY,
  SO_CAMPUS_BRICK_SHADE_NIGHT,
  SO_CAMPUS_CLOCK_DAY,
  SO_CAMPUS_CLOCK_NIGHT,
  SO_CAMPUS_DOOR_DAY,
  SO_CAMPUS_DOOR_NIGHT,
  SO_CAMPUS_FAR_TREES_DAY,
  SO_CAMPUS_FAR_TREES_NIGHT,
  SO_CAMPUS_FLOWERS,
  SO_CAMPUS_GLASS_DAY,
  SO_CAMPUS_GLASS_NIGHT,
  SO_CAMPUS_HAIR,
  SO_CAMPUS_HEDGE_DAY,
  SO_CAMPUS_HEDGE_LIGHT_DAY,
  SO_CAMPUS_HEDGE_LIGHT_NIGHT,
  SO_CAMPUS_HEDGE_NIGHT,
  SO_CAMPUS_LAMP_DAY,
  SO_CAMPUS_LAMP_GLOW_RGB,
  SO_CAMPUS_LAMP_LIT,
  SO_CAMPUS_LAMP_POST,
  SO_CAMPUS_LAWN_DAY,
  SO_CAMPUS_LAWN_NIGHT,
  SO_CAMPUS_LIT,
  SO_CAMPUS_PATH_DAY,
  SO_CAMPUS_PATH_EDGE_DAY,
  SO_CAMPUS_PATH_EDGE_NIGHT,
  SO_CAMPUS_PATH_NIGHT,
  SO_CAMPUS_ROOF_DAY,
  SO_CAMPUS_ROOF_NIGHT,
  SO_CAMPUS_SHIRT,
  SO_CAMPUS_SKIN,
  SO_CAMPUS_SPIRE_DAY,
  SO_CAMPUS_SPIRE_NIGHT,
  SO_CAMPUS_STONE_DAY,
  SO_CAMPUS_STONE_NIGHT,
  SO_CAMPUS_STONE_SHADE_DAY,
  SO_CAMPUS_STONE_SHADE_NIGHT,
  SO_CAMPUS_TOWER_DAY,
  SO_CAMPUS_TOWER_NIGHT,
  SO_CAMPUS_TREE_DAY,
  SO_CAMPUS_TREE_LIGHT_DAY,
  SO_CAMPUS_TREE_LIGHT_NIGHT,
  SO_CAMPUS_TREE_NIGHT,
  SO_CAMPUS_TROUSERS,
  SO_CAMPUS_TRUNK_DAY,
  SO_CAMPUS_TRUNK_NIGHT,
  SO_CAMPUS_WALK_MAX_SPEED,
  SO_CAMPUS_WALK_MIN_SPEED,
  SO_CAMPUS_WALKERS_PER_100PX,
  SO_CLOUD_COLOR,
  SO_DARK_FULL,
  SO_DARK_KEYS,
  SO_DESK_LAMP_TYPES,
  SO_FACADE_FROST_LIGHT,
  SO_FACADE_GLASS,
  SO_FACADE_WINDOW_LIGHT,
  SO_GLASS_CLEAR,
  SO_GLOW_KEYS,
  SO_GLOW_RGB,
  SO_LAMP_BULBS,
  SO_LIGHT_CELLS_PER_TILE,
  SO_LIGHTS,
  SO_LOBBY_STRIP_LIGHT,
  SO_LOBBY_WALL_LIGHT,
  SO_MOON_COLOR,
  SO_NIGHT_RGB,
  SO_PC_LIGHT,
  SO_SKY_KEYS,
  SO_STAR_COLOR,
  SO_SUN_COLOR,
  SO_SUN_EDGE_COLOR,
  SO_VIEW_CACHE_MAX,
  SO_WINDOW_GLASS,
  soRgb,
  soRgba,
} from '../../constants.js';
import type { Character, FurnitureInstance, Seat, TileType as TileTypeVal } from '../types.js';
import { TILE_SIZE, TileType } from '../types.js';

const pinnedHour = (() => {
  try {
    const v = new URLSearchParams(window.location.search).get('sky');
    const n = v === null ? NaN : Number(v);
    return Number.isFinite(n) ? ((n % 24) + 24) % 24 : NaN;
  } catch {
    return NaN;
  }
})();

/** The hour of the day (0..24, fractional) the office shows. */
export function officeHour(): number {
  if (Number.isFinite(pinnedHour)) return pinnedHour;
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const x = rgbOf(a);
  const y = rgbOf(b);
  const c = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return soRgb(c[0], c[1], c[2]);
}

function keyed(keys: ReadonlyArray<readonly [number, number]>, h: number): number {
  for (let i = 1; i < keys.length; i++) {
    const [h0, v0] = keys[i - 1];
    const [h1, v1] = keys[i];
    if (h <= h1) return v0 + ((v1 - v0) * (h - h0)) / Math.max(1e-6, h1 - h0);
  }
  return keys[keys.length - 1][1];
}

function sky(h: number): { top: string; bottom: string } {
  for (let i = 1; i < SO_SKY_KEYS.length; i++) {
    const [h0, t0, b0] = SO_SKY_KEYS[i - 1];
    const [h1, t1, b1] = SO_SKY_KEYS[i];
    if (h <= h1) {
      const t = (h - h0) / Math.max(1e-6, h1 - h0);
      return { top: mix(t0, t1, t), bottom: mix(b0, b1, t) };
    }
  }
  const last = SO_SKY_KEYS[SO_SKY_KEYS.length - 1];
  return { top: last[1], bottom: last[2] };
}

export const darknessAt = (h: number) => keyed(SO_DARK_KEYS, h);

/** A small deterministic hash → 0..1 (stars stay put). */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Where a window's glass is in its sprite (px), or null for furniture that is not a window. */
export interface Glass {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function windowGlass(type: string | undefined): Glass | null {
  if (type === 'SO_WINDOW') return SO_WINDOW_GLASS;
  const m = type ? /^SO_FACADE_win_(\d+)$/.exec(type) : null;
  if (!m) return null;
  const g = SO_FACADE_GLASS;
  return { x: g.x, y: g.top, w: Number(m[1]) * TILE_SIZE - 2 * g.x, h: g.bottom - g.top + 1 };
}

const views = new Map<string, HTMLCanvasElement>();

/** The rows of the view, from the glass's height h: the lawn's far edge, the footpath, the hedge under the sill. */
function campusRows(h: number) {
  return { lawn: h - 9, path: h - 5, hedge: h - 3 };
}

/**
 * The view from a window, w x h px of glass whose left edge is at world x `wx0`, on the ground floor of a campus
 * building: far trees, the halls across the quad (brick, a clock tower, a stone library), trees on the lawn, a
 * footpath with lamp posts and benches, a hedge under the sill. The same world x always shows the same thing, so the
 * scene runs on from window to window. Drawn once into a canvas and kept until the light changes (every 5 minutes);
 * the sky behind it and the people on the path are drawn each frame.
 */
function view(
  wx0: number,
  w: number,
  h: number,
  zoom: number,
  hour: number,
  horizon: string,
): HTMLCanvasElement {
  const key = `${wx0}|${w}|${h}|${zoom}|${Math.round(hour * 12)}`;
  const hit = views.get(key);
  if (hit) return hit;
  if (views.size >= SO_VIEW_CACHE_MAX) views.clear();
  const cv = document.createElement('canvas');
  cv.width = w * zoom;
  cv.height = h * zoom;
  const c = cv.getContext('2d');
  views.set(key, cv);
  if (!c) return cv;
  const night = Math.min(1, darknessAt(hour) / 0.45);
  const tone = (day: string, dark: string) => mix(day, dark, night);
  const C = {
    far: mix(rgbHex(tone(SO_CAMPUS_FAR_TREES_DAY, SO_CAMPUS_FAR_TREES_NIGHT)), horizon, 0.3),
    brick: tone(SO_CAMPUS_BRICK_DAY, SO_CAMPUS_BRICK_NIGHT),
    brickShade: tone(SO_CAMPUS_BRICK_SHADE_DAY, SO_CAMPUS_BRICK_SHADE_NIGHT),
    roof: tone(SO_CAMPUS_ROOF_DAY, SO_CAMPUS_ROOF_NIGHT),
    stone: tone(SO_CAMPUS_STONE_DAY, SO_CAMPUS_STONE_NIGHT),
    stoneShade: tone(SO_CAMPUS_STONE_SHADE_DAY, SO_CAMPUS_STONE_SHADE_NIGHT),
    tower: tone(SO_CAMPUS_TOWER_DAY, SO_CAMPUS_TOWER_NIGHT),
    spire: tone(SO_CAMPUS_SPIRE_DAY, SO_CAMPUS_SPIRE_NIGHT),
    clock: tone(SO_CAMPUS_CLOCK_DAY, SO_CAMPUS_CLOCK_NIGHT),
    glass: tone(SO_CAMPUS_GLASS_DAY, SO_CAMPUS_GLASS_NIGHT),
    door: tone(SO_CAMPUS_DOOR_DAY, SO_CAMPUS_DOOR_NIGHT),
    tree: tone(SO_CAMPUS_TREE_DAY, SO_CAMPUS_TREE_NIGHT),
    treeLight: tone(SO_CAMPUS_TREE_LIGHT_DAY, SO_CAMPUS_TREE_LIGHT_NIGHT),
    trunk: tone(SO_CAMPUS_TRUNK_DAY, SO_CAMPUS_TRUNK_NIGHT),
    lawn: [
      tone(SO_CAMPUS_LAWN_DAY[0], SO_CAMPUS_LAWN_NIGHT[0]),
      tone(SO_CAMPUS_LAWN_DAY[1], SO_CAMPUS_LAWN_NIGHT[1]),
    ],
    path: tone(SO_CAMPUS_PATH_DAY, SO_CAMPUS_PATH_NIGHT),
    pathEdge: tone(SO_CAMPUS_PATH_EDGE_DAY, SO_CAMPUS_PATH_EDGE_NIGHT),
    hedge: tone(SO_CAMPUS_HEDGE_DAY, SO_CAMPUS_HEDGE_NIGHT),
    hedgeLight: tone(SO_CAMPUS_HEDGE_LIGHT_DAY, SO_CAMPUS_HEDGE_LIGHT_NIGHT),
    bench: tone(SO_CAMPUS_BENCH_DAY, SO_CAMPUS_BENCH_NIGHT),
  };
  const lit = night > 0.15;
  const px = (x: number, y: number, ww: number, hh: number) =>
    c.fillRect(x * zoom, y * zoom, ww * zoom, hh * zoom);
  const fill = (style: string, x: number, y: number, ww: number, hh: number) => {
    c.fillStyle = style;
    px(x, y, ww, hh);
  };
  const { lawn: L, path: P, hedge: H } = campusRows(h);
  const W = (x: number) => x + 8192; // world x made positive for the cell maths
  const lamps: number[] = [];
  for (let x = 0; x < w; x++) {
    const wx = wx0 + x;
    // far trees behind the halls, hazy with the sky's colour
    const farTop = L - Math.round(5 + 1.5 * Math.sin(wx / 7) + 1.5 * Math.sin(wx / 17 + 1));
    fill(C.far, x, farTop, 1, L - farTop);
    // the halls across the quad: one in most 40 px cells, 22-35 px wide
    const cell = Math.floor(W(wx) / 40);
    const bw = 22 + Math.floor(hash(cell + 1.3) * 14);
    const ox = Math.floor(hash(cell + 2.9) * (40 - bw));
    const bx = (W(wx) % 40) - ox;
    if (hash(cell * 3.7) > 0.22 && bx >= 0 && bx < bw) {
      const kind = hash(cell + 5.1);
      const top = L - (7 + Math.floor(hash(cell + 4.2) * 3));
      const mid = (bw - 1) / 2;
      const edge = bx === 0 || bx === bw - 1;
      if (kind < 0.7) {
        // brick, a slate roof, rows of windows, a door in the middle; some with a clock tower
        fill(C.roof, x, top, 1, 2);
        fill(edge ? C.brickShade : C.brick, x, top + 2, 1, L - top - 2);
        if (!edge) {
          for (let y = top + 3; y <= L - 3; y += 3) {
            if (bx % 3 !== 0) {
              const on = lit && hash(cell * 97 + bx * 13 + y * 7) > 0.45;
              fill(on ? SO_CAMPUS_LIT : C.glass, x, y, 1, 2);
            }
          }
        }
        if (Math.abs(bx - mid) < 1) fill(C.door, x, L - 3, 1, 3);
        if (kind < 0.25 && Math.abs(bx - mid) <= 2) {
          // the clock tower over the middle, a green spire on it
          const tt = top - 7;
          fill(C.tower, x, tt, 1, 7);
          if (Math.abs(bx - mid) <= 1) {
            fill(C.clock, x, tt + 2, 1, 2);
            fill(C.spire, x, tt - 2, 1, 2);
          }
          if (Math.abs(bx - mid) < 1) fill(C.spire, x, tt - 4, 1, 2);
        }
      } else {
        // the library: pale stone, a pediment over columns
        const ped = Math.max(0, 3 - Math.floor((Math.abs(bx - mid) * 7) / bw));
        fill(C.stoneShade, x, top - ped, 1, ped + 1);
        fill(C.stone, x, top + 1, 1, L - top - 1);
        fill(C.stoneShade, x, top + 2, 1, 1);
        if (!edge && bx % 3 === 1) fill(C.stoneShade, x, top + 3, 1, L - top - 4);
        else if (!edge && lit && hash(cell * 53 + bx) > 0.5)
          fill(SO_CAMPUS_LIT, x, top + 4, 1, L - top - 6);
      }
    }
    // the lawn, mown in stripes
    for (let y = L; y < H; y++) fill(C.lawn[Math.floor((W(wx) + y * 2) / 6) % 2], x, y, 1, 1);
    // the footpath
    fill(C.path, x, P, 1, 2);
    fill(C.pathEdge, x, P + 1, 1, 1);
    // a lamp post every 64 px, with a bench beside some
    const lc = Math.floor(W(wx) / 64);
    const lx = W(wx) % 64;
    if (lx === 20) lamps.push(x);
    if (hash(lc + 8.8) > 0.4 && lx >= 25 && lx < 30) {
      fill(C.bench, x, P - 3, 1, 1);
      fill(C.bench, x, P - 2, 1, 1);
      if (lx === 25 || lx === 29) fill(C.bench, x, P - 1, 1, 1);
    }
  }
  // trees on the lawn, in front of the halls: round crowns lit from the top left, a trunk down to the grass
  for (let x = 0; x < w; x++) {
    const cell = Math.floor(W(wx0 + x) / 18);
    for (const k of [cell - 1, cell, cell + 1]) {
      if (hash(k + 11) <= 0.35) continue;
      const cx = k * 18 + 4 + Math.floor(hash(k + 2) * 10);
      const r = 3 + Math.floor(hash(k + 6.6) * 3);
      const cy = L - 3 - Math.floor(hash(k + 3.3) * 2);
      const dx = W(wx0 + x) - cx;
      if (Math.abs(dx) > r) continue;
      if (dx === 0 || (r > 4 && dx === 1)) fill(C.trunk, x, cy, 1, L + 2 - cy);
      const hh = Math.round(Math.sqrt(r * r - dx * dx) * 0.85);
      fill(C.tree, x, cy - hh, 1, 2 * hh);
      if (dx < 0 && hh > 1) fill(C.treeLight, x, cy - hh, 1, Math.max(1, Math.floor(hh / 2)));
    }
  }
  // lamp posts over the path, lit after dusk
  for (const x of lamps) {
    fill(SO_CAMPUS_LAMP_POST, x, L - 4, 1, P - L + 4);
    fill(SO_CAMPUS_LAMP_POST, x - 1, L - 5, 3, 1);
    fill(lit ? SO_CAMPUS_LAMP_LIT : SO_CAMPUS_LAMP_DAY, x - 1, L - 4, 3, 1);
    if (lit) {
      const g = c.createRadialGradient(
        (x + 0.5) * zoom,
        (L - 3.5) * zoom,
        0,
        (x + 0.5) * zoom,
        (L - 3.5) * zoom,
        6 * zoom,
      );
      g.addColorStop(0, soRgba(SO_CAMPUS_LAMP_GLOW_RGB, 0.45 * night));
      g.addColorStop(1, soRgba(SO_CAMPUS_LAMP_GLOW_RGB, 0));
      c.fillStyle = g;
      px(x - 6, L - 10, 13, 13);
    }
  }
  // the hedge under the sill, a few flowers in it
  for (let x = 0; x < w; x++) {
    const wx = wx0 + x;
    const bump = hash(Math.floor(W(wx) / 3) + 0.7) > 0.5;
    const top = H - (bump ? 1 : 0);
    fill(C.hedge, x, top, 1, h - top);
    if (bump) fill(C.hedgeLight, x, top, 1, 1);
    if (hash(W(wx) * 1.37 + 0.2) > 0.9) {
      fill(
        SO_CAMPUS_FLOWERS[Math.floor(hash(W(wx) + 4.4) * SO_CAMPUS_FLOWERS.length)],
        x,
        H + 1,
        1,
        1,
      );
    }
  }
  return cv;
}

/**
 * People walking along the footpath past the windows, each at their own pace one way or the other (fewer after dusk):
 * hair, a face, a shirt, legs stepping. `left`: the glass's left edge in world px; px draws in glass px.
 */
function drawWalkers(
  ctx: CanvasRenderingContext2D,
  px: (x: number, y: number, w: number, hh: number) => void,
  left: number,
  w: number,
  h: number,
  officeW: number,
  timeSec: number,
  dark: number,
): void {
  const { path: P } = campusRows(h);
  const busy = 1 - 0.7 * Math.min(1, dark / 0.45);
  const n = Math.max(2, Math.round((officeW / 100) * SO_CAMPUS_WALKERS_PER_100PX * busy));
  const pick = (list: readonly string[], k: number) =>
    list[Math.floor(hash(k) * list.length) % list.length];
  for (let k = 0; k < n; k++) {
    const speed =
      SO_CAMPUS_WALK_MIN_SPEED +
      hash(k + 0.31) * (SO_CAMPUS_WALK_MAX_SPEED - SO_CAMPUS_WALK_MIN_SPEED);
    const period = officeW + 60;
    const run = ((((timeSec * speed + hash(k + 0.77) * period) % period) + period) % period) - 30;
    const right = k % 2 === 0;
    const x = Math.round((right ? run : officeW - run) - left);
    if (x < -2 || x > w + 1) continue;
    const step = Math.floor(timeSec * speed * 0.6 + k) % 2;
    const y = P - (k % 3 === 0 ? 0 : 1); // some on the far side of the path
    ctx.fillStyle = pick(SO_CAMPUS_TROUSERS, k + 0.5);
    px(x + (step ? 0 : 1), y, 1, 1);
    px(x, y - 1, 2, 1);
    ctx.fillStyle = pick(SO_CAMPUS_SHIRT, k + 0.9);
    px(x, y - 3, 2, 2);
    ctx.fillStyle = pick(SO_CAMPUS_SKIN, k + 0.13);
    px(x + (right ? 1 : 0), y - 4, 1, 1);
    ctx.fillStyle = pick(SO_CAMPUS_HAIR, k + 0.21);
    px(x + (right ? 0 : 1), y - 4, 1, 1);
    px(x, y - 5, 2, 1);
  }
}

/**
 * Draw the sky and the view inside one window's glass, before the window
 * sprite (whose glass is transparent and whose mullions then cover it). fx, fy:
 * the sprite's top-left in device px; worldX: its left edge in world px;
 * officeW: the whole office's width in world px (the sun and moon cross all of
 * it); glass: where its glass is (windowGlass).
 */
export function drawWindowSky(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  zoom: number,
  worldX: number,
  officeW: number,
  h: number,
  timeSec: number,
  glass: Glass = SO_WINDOW_GLASS,
): void {
  const g = glass;
  const px = (x: number, y: number, w: number, hh: number) =>
    ctx.fillRect(fx + (g.x + x) * zoom, fy + (g.y + y) * zoom, w * zoom, hh * zoom);
  const { top, bottom } = sky(h);
  const bands = Math.ceil(g.h / 2);
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = mix(rgbHex(top), rgbHex(bottom), bands > 1 ? i / (bands - 1) : 0);
    px(0, i * 2, g.w, Math.min(2, g.h - i * 2));
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx + g.x * zoom, fy + g.y * zoom, g.w * zoom, g.h * zoom);
  ctx.clip();
  const dark = darknessAt(h);
  // stars
  if (dark > 0.2) {
    ctx.fillStyle = SO_STAR_COLOR;
    for (let k = 0; k < Math.max(7, Math.round(g.w / 5)); k++) {
      const seed = Math.floor(worldX) * 13 + k * 7;
      const sx = Math.floor(hash(seed) * g.w);
      const sy = Math.floor(hash(seed + 1) * (g.h * 0.55));
      const tw = 0.5 + 0.5 * Math.sin(timeSec * (1 + hash(seed + 2) * 2) + seed);
      ctx.globalAlpha = Math.min(1, (dark - 0.2) * 2.5) * (0.35 + 0.65 * tw);
      px(sx, sy, 1, 1);
    }
    ctx.globalAlpha = 1;
  }
  // sun (6:00–19:00) or moon (19:30–5:30), crossing the office from left to right
  const arc = (from: number, to: number) => {
    const span = (to - from + 24) % 24;
    const p = ((h - from + 24) % 24) / span;
    return p >= 0 && p <= 1 ? p : -1;
  };
  const drawDisc = (p: number, color: string, edge: string | null) => {
    const cx = p * officeW - worldX;
    const alt = Math.sin(p * Math.PI);
    const cy = g.h - 4 - alt * (g.h - 7);
    if (cx < -4 || cx > g.w + 4) return;
    const x0 = Math.round(cx) - 2;
    const y0 = Math.round(cy) - 2;
    if (edge) {
      ctx.fillStyle = edge;
      px(x0 - 1, y0 + 1, 6, 2);
      px(x0 + 1, y0 - 1, 2, 6);
    }
    ctx.fillStyle = color;
    px(x0, y0, 4, 4);
    px(x0 + 1, y0 - 1, 2, 1);
    px(x0 + 1, y0 + 4, 2, 1);
    px(x0 - 1, y0 + 1, 1, 2);
    px(x0 + 4, y0 + 1, 1, 2);
  };
  const sunP = arc(6, 19);
  if (sunP >= 0) drawDisc(sunP, SO_SUN_COLOR, SO_SUN_EDGE_COLOR);
  const moonP = arc(19.5, 5.5);
  if (moonP >= 0) drawDisc(moonP, SO_MOON_COLOR, null);
  // clouds by day, drifting
  if (dark < 0.35) {
    ctx.fillStyle = SO_CLOUD_COLOR;
    ctx.globalAlpha = 0.85 * (1 - dark / 0.35);
    for (let k = 0; k < 3 + Math.floor(officeW / 160); k++) {
      const period = officeW + 80;
      const cxw = ((((timeSec * (2 + (k % 3)) + k * 211) % period) + period) % period) - 40;
      const cx = Math.round(cxw - worldX);
      const cy = 1 + ((k * 5) % Math.max(4, Math.round(g.h * 0.4)));
      if (cx < -12 || cx > g.w + 4) continue;
      px(cx, cy + 1, 9, 2);
      px(cx + 2, cy, 4, 1);
      px(cx + 1, cy + 3, 7, 1);
    }
    ctx.globalAlpha = 1;
    // now and then a pair of birds
    ctx.fillStyle = SO_BIRD_COLOR;
    for (let k = 0; k < 2; k++) {
      const period = officeW + 400;
      const bx = ((((timeSec * (9 + k * 3) + k * 577) % period) + period) % period) - 200 - worldX;
      const by = Math.round(3 + k * 3 + Math.sin(timeSec * 0.8 + k) * 1.5);
      const flap = Math.sin(timeSec * 8 + k) > 0 ? 0 : 1;
      for (const dx of [0, 5]) {
        const x = Math.round(bx + dx);
        if (x < 0 || x > g.w - 3) continue;
        px(x, by + flap, 1, 1);
        px(x + 1, by + 1, 1, 1);
        px(x + 2, by + flap, 1, 1);
      }
    }
  }
  if (g.h >= 20) {
    ctx.drawImage(
      view(Math.round(worldX + g.x), g.w, g.h, zoom, h, rgbHex(bottom)),
      fx + g.x * zoom,
      fy + g.y * zoom,
    );
    drawWalkers(ctx, px, Math.round(worldX + g.x), g.w, g.h, officeW, timeSec, dark);
  }
  ctx.restore();
}

/** 'rgb(r, g, b)' back to '#rrggbb' for mix(). */
function rgbHex(rgb: string): string {
  const m = rgb.match(/\d+/g);
  if (!m) return rgb;
  return `#${m
    .slice(0, 3)
    .map((v) => Number(v).toString(16).padStart(2, '0'))
    .join('')}`;
}

type Light = readonly [number, number, number, number, string];

function lightsFor(f: FurnitureInstance): Light[] {
  if (!f.type) return [];
  const one =
    SO_LIGHTS[f.type] ?? (/^(PC_.*_ON|SO_MONITOR_[LR]_ON)/.test(f.type) ? SO_PC_LIGHT : null);
  if (one) return [one];
  // the reception's feature wall: its two wall lights and the strip light over its moss
  const lobby = /^SO_FACADE_lobby_(\d+)$/.exec(f.type);
  if (lobby) {
    const w = Number(lobby[1]) * TILE_SIZE;
    const [x, y, r, s, rgb] = SO_LOBBY_WALL_LIGHT;
    const [sy, sr, ss, srgb] = SO_LOBBY_STRIP_LIGHT;
    return [
      [x, y, r, s, rgb],
      [w - x - 1, y, r, s, rgb],
      [w / 2, sy, sr, ss, srgb],
    ];
  }
  // the tall walls' windows: moonlight through every pane; frosted glass: the lit corridor behind it
  const m = /^SO_FACADE_(win|glass)_(\d+)$/.exec(f.type);
  if (!m) return [];
  const w = Number(m[2]) * TILE_SIZE;
  const [r, s, rgb] = m[1] === 'win' ? SO_FACADE_WINDOW_LIGHT : SO_FACADE_FROST_LIGHT;
  const y = (SO_FACADE_GLASS.top + SO_FACADE_GLASS.bottom) / 2 + 8;
  const out: Light[] = [];
  for (let x = TILE_SIZE; x < w; x += 2 * TILE_SIZE) out.push([x, y, r, s, rgb]);
  return out;
}

/** The tiles of the seats someone has ("col,row"): a desk lamp lights only beside one of them. */
export function occupiedSeatTiles(
  characters: readonly Character[],
  seats: ReadonlyMap<string, Seat>,
): Set<string> {
  const out = new Set<string>();
  for (const ch of characters) {
    if (ch.isSubagent || !ch.seatId || ch.matrixEffect === 'despawn') continue;
    const seat = seats.get(ch.seatId);
    if (seat) out.add(`${seat.seatCol},${seat.seatRow}`);
  }
  return out;
}

/** A desk lamp is lit when a seat within a tile of it (its desk's chair) has someone in it. */
function lampInUse(f: FurnitureInstance, occupied: ReadonlySet<string>): boolean {
  const col = Math.floor(f.x / TILE_SIZE);
  const row = Math.floor((f.y + f.sprite.length - 1) / TILE_SIZE);
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) if (occupied.has(`${col + dc},${row + dr}`)) return true;
  return false;
}

let darkCanvas: HTMLCanvasElement | null = null;
let glowCanvas: HTMLCanvasElement | null = null;

/** A canvas of the map's size at SO_LIGHT_CELLS_PER_TILE cells a tile, plus one row on top (the top walls' faces). */
function mapCanvas(c: HTMLCanvasElement | null, cols: number, rows: number): HTMLCanvasElement {
  const R = SO_LIGHT_CELLS_PER_TILE;
  const out = c ?? document.createElement('canvas');
  if (out.width !== cols * R || out.height !== (rows + 1) * R) {
    out.width = cols * R;
    out.height = (rows + 1) * R;
  }
  return out;
}

/** Fill the map's tiles (and each wall's face, a tile above it) with one colour. */
function paintMap(lc: CanvasRenderingContext2D, tileMap: TileTypeVal[][], style: string): void {
  const R = SO_LIGHT_CELLS_PER_TILE;
  const rows = tileMap.length;
  const cols = rows > 0 ? tileMap[0].length : 0;
  lc.globalCompositeOperation = 'source-over';
  lc.clearRect(0, 0, cols * R, (rows + 1) * R);
  lc.fillStyle = style;
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (tileMap[r][c] === TileType.VOID) {
        c++;
        continue;
      }
      const c0 = c;
      while (c < cols && tileMap[r][c] !== TileType.VOID) c++;
      const wall = tileMap[r][c0] === TileType.WALL;
      lc.fillRect(c0 * R, (r + 1) * R - (wall ? R : 0), (c - c0) * R, wall ? 2 * R : R);
    }
  }
}

/**
 * Darken the office for the hour and let its lights shine. Drawn over walls, furniture and characters. `occupied`:
 * the tiles of the seats someone has (occupiedSeatTiles); desk lamps light only beside one (all of them without it).
 */
export function renderLighting(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  offsetY: number,
  zoom: number,
  tileMap: TileTypeVal[][],
  furniture: FurnitureInstance[],
  h: number,
  occupied?: ReadonlySet<string>,
): void {
  const dark = darknessAt(h);
  const glow = keyed(SO_GLOW_KEYS, h);
  if (dark <= 0.001 && glow <= 0.001) return;
  const rows = tileMap.length;
  const cols = rows > 0 ? tileMap[0].length : 0;
  if (!cols) return;
  const R = SO_LIGHT_CELLS_PER_TILE;
  const s = TILE_SIZE * zoom;
  const lights: Array<{ x: number; y: number; r: number; s: number; rgb: string }> = [];
  const bulbs: Array<{ x: number; y: number; r: number; s: number; rgb: string }> = [];
  for (const f of furniture) {
    if (f.type && SO_DESK_LAMP_TYPES.has(f.type) && occupied && !lampInUse(f, occupied)) continue;
    for (const l of lightsFor(f))
      lights.push({ x: f.x + l[0], y: f.y + l[1], r: l[2], s: l[3], rgb: l[4] });
    const b = f.type ? SO_LAMP_BULBS[f.type] : undefined;
    if (b) bulbs.push({ x: f.x + b[0], y: f.y + b[1], r: b[2], s: b[3], rgb: b[4] });
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  // the warm wash of sunrise and sunset, over everything (lamps don't cut it)
  if (glow > 0.001) {
    glowCanvas = mapCanvas(glowCanvas, cols, rows);
    const gc = glowCanvas.getContext('2d');
    if (gc) {
      paintMap(gc, tileMap, soRgba(SO_GLOW_RGB, glow));
      ctx.drawImage(glowCanvas, offsetX, offsetY - s, cols * s, (rows + 1) * s);
    }
  }
  // the dark, with a soft hole around every light
  if (dark > 0.001) {
    darkCanvas = mapCanvas(darkCanvas, cols, rows);
    const lc = darkCanvas.getContext('2d');
    if (lc) {
      paintMap(lc, tileMap, soRgba(SO_NIGHT_RGB, dark));
      lc.globalCompositeOperation = 'destination-out';
      for (const l of lights) {
        const cx = (l.x / TILE_SIZE) * R;
        const cy = (l.y / TILE_SIZE + 1) * R;
        const rad = l.r * R;
        const grad = lc.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, soRgba(SO_BLACK_RGB, l.s));
        grad.addColorStop(0.55, soRgba(SO_BLACK_RGB, l.s * 0.6));
        grad.addColorStop(1, soRgba(SO_BLACK_RGB, 0));
        lc.fillStyle = grad;
        lc.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      // most of the dark off the windows' glass: the night sky, the moon and the town's lights stay clear
      lc.fillStyle = soRgba(SO_BLACK_RGB, SO_GLASS_CLEAR);
      for (const f of furniture) {
        const g = windowGlass(f.type);
        if (!g) continue;
        lc.fillRect(
          ((f.x + g.x) / TILE_SIZE) * R,
          ((f.y + g.y) / TILE_SIZE + 1) * R,
          (g.w / TILE_SIZE) * R,
          (g.h / TILE_SIZE) * R,
        );
      }
      ctx.drawImage(darkCanvas, offsetX, offsetY - s, cols * s, (rows + 1) * s);
    }
  }
  // a coloured glow from each light, stronger the darker it is
  if (dark > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const cx = offsetX + l.x * zoom;
      const cy = offsetY + l.y * zoom;
      const rad = l.r * 0.8 * s;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, soRgba(l.rgb, 0.22 * dark * l.s));
      grad.addColorStop(1, soRgba(l.rgb, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    // a lit lamp's bulb under its shade: a small bright spot (its brass rim and the desk just below catch it)
    const night = Math.min(1, dark / SO_DARK_FULL);
    for (const b of bulbs) {
      const cx = offsetX + b.x * zoom;
      const cy = offsetY + b.y * zoom;
      const rad = b.r * zoom;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, soRgba(b.rgb, b.s * night));
      grad.addColorStop(0.45, soRgba(b.rgb, 0.45 * b.s * night));
      grad.addColorStop(1, soRgba(b.rgb, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }
  ctx.restore();
}
