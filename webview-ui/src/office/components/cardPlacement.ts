/**
 * Where a session-office card goes beside a point in the office view (CSS px):
 * to its right, or to its left when there is no room, level with it, and kept
 * inside the view. Shared by the session cards and the reception's box.
 */
import { SO_CARD_GAP_PX, SO_CARD_MARGIN_PX } from '../../constants.js';

export interface CardPlace {
  left: number;
  top: number;
  /** The card's width: as asked, or less when the view is narrower. */
  width: number;
}

export function placeBeside(o: {
  anchorX: number;
  anchorY: number;
  /** The width wanted, and the card's measured height. */
  width: number;
  height: number;
  boundsW: number;
  boundsH: number;
}): CardPlace {
  const m = SO_CARD_MARGIN_PX;
  const width = Math.max(260, Math.min(o.width, o.boundsW - 2 * m));
  let left = o.anchorX + SO_CARD_GAP_PX;
  if (left + width > o.boundsW - m) left = o.anchorX - SO_CARD_GAP_PX - width;
  left = Math.max(m, Math.min(left, o.boundsW - width - m));
  const top = Math.max(m, Math.min(o.anchorY - o.height / 2, o.boundsH - o.height - m));
  return { left, top, width };
}
