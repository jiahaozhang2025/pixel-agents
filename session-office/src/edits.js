// Your own changes to the office, made in its layout editor (the office opened from the setup window may edit its
// layout), kept when session-office builds the office again (on Apply, and at every start). session-office keeps the
// floor plan as it last built it (runtime/layout-base.json); before writing a new one it compares the office's saved
// layout with that and records what you changed (runtime/layout-edits.json):
//   - a piece of session-office's moved, recoloured, turned or removed: kept when the new floor plan has that piece
//     where it was (the same name, type and place); when the floor plan has changed under it, it is dropped;
//   - a piece you added: kept wherever you put it (within the building);
//   - a floor, wall or carpet tile you changed: kept when the new floor plan has the same tile there as before;
//   - the Collection (the layout editor's own palette): yours, plus whatever new pieces the new office has.
// "Forget my layout changes" on the setup page throws them away.
import fs from 'node:fs';
import path from 'node:path';
import { RUNTIME, ownPath } from './paths.js';

export const BASE_FILE = path.join(RUNTIME, 'layout-base.json');
export const EDITS_FILE = path.join(RUNTIME, 'layout-edits.json');

/** JSON with its keys sorted, so that two objects compare equal however their keys were ordered. */
const canon = (v) => JSON.stringify(v ?? null, (_, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, x[k]])) : x));
const same = (a, b) => canon(a) === canon(b);
/** session-office's own pieces are named so-…; the office's editor names what you add otherwise. */
const ours = (uid) => uid.startsWith('so-');
/** Pieces drawn for one floor plan only, by what it says on them: gone with the floor plan they were made for. */
const ONE_PLAN = /^SO_SIGN_/;
const tileAt = (l, i) => ({ tile: l.tiles[i], color: l.tileColors?.[i] ?? null, carpet: l.carpetTiles?.[i] ?? null });

/** One key per distinct Collection entry (as the office's editor keys them). */
export function collectionKey(item) {
  const c = (x) => (x ? `${x.h},${x.s},${x.b},${x.c},${x.colorize ? 1 : 0}` : '-');
  switch (item.kind) {
    case 'furniture': return `furniture|${item.type}|${c(item.color)}`;
    case 'floor': return `floor|${item.tile}|${c(item.color)}`;
    case 'carpet': return `carpet|${item.variant}|${c(item.color)}|${c(item.accentColor)}`;
    default: return `wall|${c(item.color)}`;
  }
}

/** What changed from `base` (the floor plan as built) to `edited` (the layout the office saved). */
export function diffLayout(base, edited) {
  const edits = { removed: [], placed: [], tiles: [], collection: null, pets: null, wallSet: null };
  const before = new Map(base.furniture.map((f) => [f.uid, f]));
  const now = new Set(edited.furniture.map((f) => f.uid));
  for (const f of base.furniture) if (!now.has(f.uid)) edits.removed.push({ from: f });
  for (const f of edited.furniture) {
    const b = before.get(f.uid);
    if (!b) edits.placed.push({ to: f });
    else if (!same(b, f)) edits.placed.push({ from: b, to: f });
  }
  if (base.cols === edited.cols && base.rows === edited.rows) {
    for (let i = 0; i < base.tiles.length; i++) {
      const a = tileAt(base, i), b = tileAt(edited, i);
      if (!same(a, b)) edits.tiles.push({ col: i % base.cols, row: Math.floor(i / base.cols), from: a, to: b });
    }
  }
  if (!same(base.collection ?? [], edited.collection ?? [])) {
    edits.collection = { mine: edited.collection ?? [], had: (base.collection ?? []).map(collectionKey) };
  }
  if (!same(base.pets ?? [], edited.pets ?? [])) edits.pets = edited.pets ?? [];
  if ((base.wallSet ?? 0) !== (edited.wallSet ?? 0)) edits.wallSet = edited.wallSet ?? 0;
  return edits;
}

const count = (e) => e ? e.removed.length + e.placed.length + e.tiles.length + (e.collection ? 1 : 0) + (e.pets ? 1 : 0) + (e.wallSet != null ? 1 : 0) : 0;

/** `base` with your changes made to it: { layout, kept, dropped }. */
export function applyEdits(base, edits) {
  if (!count(edits)) return { layout: base, kept: 0, dropped: 0 };
  let kept = 0, dropped = 0;
  const at = new Map(base.furniture.map((f) => [f.uid, f]));
  const still = (from) => { const f = at.get(from.uid); return f && f.type === from.type && f.col === from.col && f.row === from.row; };
  const gone = new Set(), changed = new Map();
  for (const { from } of edits.removed) {
    if (still(from)) { gone.add(from.uid); kept++; } else dropped++;
  }
  const added = [];
  for (const { from, to } of edits.placed) {
    if (from) { if (still(from)) { changed.set(from.uid, to); kept++; } else dropped++; continue; }
    const inside = to.col >= 0 && to.row >= 0 && to.col < base.cols && to.row < base.rows;
    if (ours(to.uid) || !inside || (ONE_PLAN.test(to.type) && !at.has(to.uid) && !base.furniture.some((f) => f.type === to.type))) { dropped++; continue; }
    added.push(to);
    kept++;
  }
  const layout = {
    ...base,
    furniture: [...base.furniture.filter((f) => !gone.has(f.uid)).map((f) => changed.get(f.uid) ?? f), ...added],
  };
  if (edits.tiles.length) {
    layout.tiles = [...base.tiles];
    layout.tileColors = [...(base.tileColors ?? base.tiles.map(() => null))];
    layout.carpetTiles = [...(base.carpetTiles ?? base.tiles.map(() => null))];
    for (const t of edits.tiles) {
      const i = t.row * base.cols + t.col;
      if (t.col >= base.cols || t.row >= base.rows || !same(tileAt(base, i), t.from)) { dropped++; continue; }
      layout.tiles[i] = t.to.tile;
      layout.tileColors[i] = t.to.color;
      layout.carpetTiles[i] = t.to.carpet;
      kept++;
    }
  }
  if (edits.collection) {
    // yours, without what this floor plan no longer has, then whatever is new in it
    const had = new Set(edits.collection.had), types = new Set(base.furniture.map((f) => f.type));
    const mine = edits.collection.mine.filter((x) => !(x.kind === 'furniture' && ONE_PLAN.test(x.type) && !types.has(x.type)));
    const keys = new Set(mine.map(collectionKey));
    layout.collection = [...mine, ...(base.collection ?? []).filter((x) => !keys.has(collectionKey(x)) && !had.has(collectionKey(x)))];
    kept++;
  }
  if (edits.pets) { layout.pets = edits.pets; kept++; }
  if (edits.wallSet != null) { layout.wallSet = edits.wallSet; kept++; }
  return { layout, kept, dropped };
}

const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const writeJson = (p, v) => fs.writeFileSync(ownPath(p), JSON.stringify(v));

/**
 * The layout to give the office for this new floor plan (`base`), with your changes: what you changed in the office
 * since the last floor plan (its saved layout at `officeFile`), made to this one. `commit()` records the new floor
 * plan and your changes, once the office has been given the layout.
 */
export function withYourEdits(base, officeFile) {
  const oldBase = readJson(BASE_FILE), office = readJson(officeFile);
  let edits = readJson(EDITS_FILE);
  if (oldBase && office && Array.isArray(office.furniture) && Array.isArray(office.tiles)) edits = diffLayout(oldBase, office);
  const commit = () => { writeJson(EDITS_FILE, edits ?? diffLayout(base, base)); writeJson(BASE_FILE, base); };
  return { ...applyEdits(base, edits), changes: count(edits), commit };
}

/** Forget your changes: the next floor plan is written as session-office builds it. */
export function forgetEdits() {
  fs.rmSync(ownPath(EDITS_FILE), { force: true });
  fs.rmSync(ownPath(BASE_FILE), { force: true });
}
