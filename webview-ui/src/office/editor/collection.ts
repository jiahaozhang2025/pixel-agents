/**
 * session-office branch: the layout editor's Collection — the pieces, floors, carpets and wall colours an office is
 * built from, kept in the layout itself (`layout.collection`), each ready to place or paint again exactly as it is
 * used. The office's own pieces start in it; the Sample tool adds whatever is clicked on the map. Pure layout ops.
 */
import type { ColorValue } from '../../components/ui/types.js';
import type { CollectionItem, OfficeLayout } from '../types.js';
import { TileType } from '../types.js';
import { furnitureAt, isFloorTile } from './editorActions.js';

const colorKey = (c: ColorValue | null | undefined) =>
  c ? `${c.h},${c.s},${c.b},${c.c},${c.colorize ? 1 : 0}` : '-';

/** One key per distinct entry: the same piece in another colour is another entry. */
export function collectionKey(item: CollectionItem): string {
  switch (item.kind) {
    case 'furniture':
      return `furniture|${item.type}|${colorKey(item.color)}`;
    case 'floor':
      return `floor|${item.tile}|${colorKey(item.color)}`;
    case 'carpet':
      return `carpet|${item.variant}|${colorKey(item.color)}|${colorKey(item.accentColor)}`;
    case 'wall':
      return `wall|${colorKey(item.color)}`;
  }
}

/** The collection with `item` first in it (moved there when it is already in it). */
export function addToCollection(layout: OfficeLayout, item: CollectionItem): OfficeLayout {
  const list = layout.collection ?? [];
  const key = collectionKey(item);
  if (list.length && collectionKey(list[0]) === key) return layout;
  return { ...layout, collection: [item, ...list.filter((x) => collectionKey(x) !== key)] };
}

export function removeFromCollection(layout: OfficeLayout, index: number): OfficeLayout {
  const list = layout.collection ?? [];
  if (index < 0 || index >= list.length) return layout;
  return { ...layout, collection: list.filter((_, k) => k !== index) };
}

/**
 * What the Sample tool takes at (col, row): the piece drawn there (the one a click selects), else the carpet, else
 * the floor or wall tile itself, each with its colour; null off the map or on the void.
 */
export function sampleAt(layout: OfficeLayout, col: number, row: number): CollectionItem | null {
  if (col < 0 || row < 0 || col >= layout.cols || row >= layout.rows) return null;
  const hit = furnitureAt(layout, col, row);
  if (hit) return { kind: 'furniture', type: hit.type, color: hit.color ? { ...hit.color } : null };
  const i = row * layout.cols + col;
  const carpet = isFloorTile(layout, col, row) ? layout.carpetTiles?.[i] : null;
  if (carpet) {
    return {
      kind: 'carpet',
      variant: carpet.variant,
      color: carpet.color ? { ...carpet.color } : null,
      accentColor: carpet.accentColor ? { ...carpet.accentColor } : null,
    };
  }
  const tile = layout.tiles[i];
  const color = layout.tileColors?.[i];
  if (tile === TileType.WALL) return { kind: 'wall', color: color ? { ...color } : null };
  if (tile === undefined || tile === TileType.VOID) return null;
  return { kind: 'floor', tile, color: color ? { ...color } : null };
}

/** A short name for an entry, for its tooltip. */
export function collectionLabel(item: CollectionItem, pieceName: (type: string) => string): string {
  switch (item.kind) {
    case 'furniture':
      return pieceName(item.type);
    case 'floor':
      return `Floor ${item.tile}`;
    case 'carpet':
      return `Carpet ${item.variant + 1}`;
    case 'wall':
      return 'Wall colour';
  }
}
