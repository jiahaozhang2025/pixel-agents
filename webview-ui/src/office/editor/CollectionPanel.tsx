/**
 * session-office branch: the layout editor's Collection tab — every piece, floor, carpet and wall colour of the office
 * (as session-office built it, plus whatever the Sample tool took off the map since), grouped by kind. Click an entry
 * to place or paint it exactly as it is; Sample, then click anything in the office, to add it; right-click an entry
 * (or Remove, then click) to drop it. The Collection is saved with the layout.
 */
import { useState } from 'react';

import { Button } from '../../components/ui/Button.js';
import { ItemSelect } from '../../components/ui/ItemSelect.js';
import type { ColorValue } from '../../components/ui/types.js';
import {
  CANVAS_FALLBACK_TILE_COLOR,
  CARPET_DEFAULT_ACCENT_COLOR,
  CARPET_DEFAULT_COLOR,
  DEFAULT_FLOOR_COLOR,
  DEFAULT_WALL_COLOR,
  EMPTY_SPRITE_THUMBNAIL_BG,
  SO_COLLECTION_THUMB_PX,
} from '../../constants.js';
import { getColorizedSprite } from '../colorize.js';
import { getColorizedFloorSprite, hasFloorSprites } from '../floorTiles.js';
import { getCatalogEntry } from '../layout/furnitureCatalog.js';
import { getCarpetJunctionSprite, hasCarpetSprites } from '../sprites/carpetTiles.js';
import { getCachedSprite } from '../sprites/spriteCache.js';
import type { CarpetTile, CollectionItem, SpriteData } from '../types.js';
import { EditTool } from '../types.js';
import { getActiveWallSet, getWallSetPreviewSprite } from '../wallTiles.js';
import { collectionKey, collectionLabel } from './collection.js';

const KINDS: Array<{ kind: CollectionItem['kind']; label: string }> = [
  { kind: 'furniture', label: 'Pieces' },
  { kind: 'floor', label: 'Floors' },
  { kind: 'carpet', label: 'Carpets' },
  { kind: 'wall', label: 'Walls' },
];

const ck = (c: ColorValue | null | undefined) =>
  c ? `${c.h}-${c.s}-${c.b}-${c.c}-${c.colorize ? 1 : 0}` : 'none';

/** Draw a sprite into the thumbnail, scaled to fit and centred; mirrored for a ':left' piece. */
function drawFit(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sprite: SpriteData,
  mirror = false,
) {
  const cached = getCachedSprite(sprite, 2);
  const scale = Math.min(w / cached.width, h / cached.height) * 0.9;
  const dw = cached.width * scale;
  const dh = cached.height * scale;
  ctx.save();
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(cached, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.restore();
}

function drawItem(ctx: CanvasRenderingContext2D, w: number, h: number, item: CollectionItem) {
  switch (item.kind) {
    case 'furniture': {
      const entry = getCatalogEntry(item.type);
      if (!entry) {
        ctx.fillStyle = EMPTY_SPRITE_THUMBNAIL_BG;
        ctx.fillRect(0, 0, w, h);
        return;
      }
      const sprite = item.color
        ? getColorizedSprite(`coll-${item.type}-${ck(item.color)}`, entry.sprite, item.color)
        : entry.sprite;
      drawFit(ctx, w, h, sprite, item.type.endsWith(':left'));
      return;
    }
    case 'floor': {
      if (!hasFloorSprites()) {
        ctx.fillStyle = CANVAS_FALLBACK_TILE_COLOR;
        ctx.fillRect(0, 0, w, h);
        return;
      }
      drawFit(ctx, w, h, getColorizedFloorSprite(item.tile, item.color ?? DEFAULT_FLOOR_COLOR));
      return;
    }
    case 'wall': {
      const sprite = getWallSetPreviewSprite(getActiveWallSet());
      if (!sprite) {
        ctx.fillStyle = CANVAS_FALLBACK_TILE_COLOR;
        ctx.fillRect(0, 0, w, h);
        return;
      }
      const color = item.color ?? DEFAULT_WALL_COLOR;
      drawFit(
        ctx,
        w,
        h,
        getColorizedSprite(`coll-wall-${ck(color)}`, sprite, { ...color, colorize: true }),
      );
      return;
    }
    case 'carpet': {
      if (!hasCarpetSprites()) {
        ctx.fillStyle = CANVAS_FALLBACK_TILE_COLOR;
        ctx.fillRect(0, 0, w, h);
        return;
      }
      // a 2x2 patch, so that its trim shows
      const color = item.color ?? CARPET_DEFAULT_COLOR;
      const accent = item.accentColor ?? CARPET_DEFAULT_ACCENT_COLOR;
      const tile: CarpetTile = { variant: item.variant, color, accentColor: accent };
      const fake: Array<CarpetTile | null> = [tile, tile, tile, tile];
      const t = 16;
      const ox = Math.floor((w - 2 * t) / 2);
      const oy = Math.floor((h - 2 * t) / 2);
      for (let jy = 0; jy <= 2; jy++) {
        for (let jx = 0; jx <= 2; jx++) {
          const sprite = getCarpetJunctionSprite(jx, jy, item.variant, fake, 2, 2, color, accent);
          if (sprite)
            ctx.drawImage(getCachedSprite(sprite, 1), ox + jx * t - t / 2, oy + jy * t - t / 2);
        }
      }
      return;
    }
  }
}

interface CollectionPanelProps {
  items: CollectionItem[];
  /** collectionKey of the entry last sampled or picked. */
  pick: string | null;
  activeTool: EditTool;
  onUse: (item: CollectionItem) => void;
  onRemove: (index: number) => void;
  onToolChange: (tool: EditTool) => void;
}

export function CollectionPanel({
  items,
  pick,
  activeTool,
  onUse,
  onRemove,
  onToolChange,
}: CollectionPanelProps) {
  const [removing, setRemoving] = useState(false);
  const sampling = activeTool === EditTool.SAMPLE;
  const name = (type: string) => getCatalogEntry(type)?.label ?? type;
  const indexed = items.map((item, index) => ({ item, index }));
  return (
    <div className="flex flex-col-reverse gap-4">
      <div className="flex gap-4 items-center">
        <Button
          variant={sampling ? 'active' : 'ghost'}
          size="sm"
          onClick={() => {
            setRemoving(false);
            onToolChange(EditTool.SAMPLE);
          }}
          title="Sample: click anything in the office (a piece, a carpet, a floor, a wall) to add it to the Collection"
        >
          Sample
        </Button>
        <Button
          variant={removing ? 'active' : 'ghost'}
          size="sm"
          onClick={() => setRemoving((v) => !v)}
          title="Remove: click an entry to drop it from the Collection (or right-click it)"
        >
          Remove
        </Button>
        <span className="text-xs text-text-muted">
          {sampling
            ? 'Click anything in the office to add it'
            : removing
              ? 'Click an entry to drop it'
              : `${items.length} in the collection: click one to place or paint it`}
        </span>
      </div>
      <div className="flex flex-col gap-4 max-h-[260px] overflow-y-auto max-w-[720px] pr-4">
        {items.length === 0 && (
          <span className="text-sm text-text-muted">
            Nothing yet: Sample, then click something in the office.
          </span>
        )}
        {KINDS.map(({ kind, label }) => {
          const group = indexed.filter((x) => x.item.kind === kind);
          if (!group.length) return null;
          return (
            <div key={kind} className="flex flex-col gap-2">
              <span className="text-xs uppercase tracking-[0.08em] text-text-muted">
                {label} ({group.length})
              </span>
              <div className="flex flex-wrap gap-2">
                {group.map(({ item, index }) => {
                  const key = collectionKey(item);
                  return (
                    <div
                      key={key}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onRemove(index);
                      }}
                    >
                      <ItemSelect
                        width={SO_COLLECTION_THUMB_PX}
                        height={SO_COLLECTION_THUMB_PX}
                        selected={pick === key}
                        onClick={() => (removing ? onRemove(index) : onUse(item))}
                        title={`${collectionLabel(item, name)}${removing ? ' (click to remove)' : ''}`}
                        deps={[key]}
                        draw={(ctx, w, h) => drawItem(ctx, w, h, item)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
