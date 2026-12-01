/**
 * The interface font: one choice for all of the page's text (the labels over
 * the characters, the cards, menus and buttons), picked in Settings and kept in
 * this browser. It is applied as two CSS variables on the root element:
 * `--font-ui` (the family; index.css draws everything in it) and `--font-scale`
 * (the text sizes, tuned for the pixel font, are multiplied by it).
 */
import { UI_FONT_STORAGE_KEY, UI_FONTS } from './constants.js';

export type UiFont = (typeof UI_FONTS)[number];

let current: UiFont = UI_FONTS[0];

function apply(font: UiFont): void {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.style.setProperty('--font-ui', font.family);
  root.style.setProperty('--font-scale', String(font.scale));
}

/** Apply the font this browser chose before (or the default); call once, before the first render. */
export function initUiFont(): void {
  let key: string | null = null;
  try {
    key = globalThis.localStorage?.getItem(UI_FONT_STORAGE_KEY) ?? null;
  } catch {
    /* storage blocked: the default */
  }
  current = UI_FONTS.find((f) => f.key === key) ?? UI_FONTS[0];
  apply(current);
}

/** The font the page's text is drawn in now. */
export function uiFont(): UiFont {
  return current;
}

/** Draw the page's text in the font `key` from now on, and remember it. */
export function setUiFont(key: string): void {
  current = UI_FONTS.find((f) => f.key === key) ?? current;
  apply(current);
  try {
    globalThis.localStorage?.setItem(UI_FONT_STORAGE_KEY, current.key);
  } catch {
    /* storage blocked: this visit only */
  }
}

/**
 * How much larger a size chosen for the standard font is drawn in the current
 * one (the session cards' reading size is set that way).
 */
export function readingScale(): number {
  return current.scale / UI_FONTS[0].scale;
}
