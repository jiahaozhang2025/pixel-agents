import type { ColorValue } from './components/ui/types.js';

// ── Grid & Layout ────────────────────────────────────────────
export const TILE_SIZE = 16;
export const DEFAULT_COLS = 20;
export const DEFAULT_ROWS = 11;
// session-office branch: as large as session-office lays an office out (it used to stop at 64 x 64)
export const MAX_COLS = 130;
export const MAX_ROWS = 80;

// ── Character Animation ─────────────────────────────────────
export const WALK_SPEED_PX_PER_SEC = 48;
export const WALK_FRAME_DURATION_SEC = 0.15;
export const TYPE_FRAME_DURATION_SEC = 0.3;
export const WANDER_PAUSE_MIN_SEC = 2.0;
export const WANDER_PAUSE_MAX_SEC = 20.0;
export const WANDER_MOVES_BEFORE_REST_MIN = 3;
export const WANDER_MOVES_BEFORE_REST_MAX = 6;
export const SEAT_REST_MIN_SEC = 120.0;
export const SEAT_REST_MAX_SEC = 240.0;

// ── Matrix Effect ────────────────────────────────────────────
export const MATRIX_EFFECT_DURATION_SEC = 0.3;
export const MATRIX_TRAIL_LENGTH = 6;
export const MATRIX_SPRITE_COLS = 16;
export const MATRIX_SPRITE_ROWS = 24;
export const MATRIX_FLICKER_FPS = 30;
export const MATRIX_FLICKER_VISIBILITY_THRESHOLD = 180;
export const MATRIX_COLUMN_STAGGER_RANGE = 0.3;
export const MATRIX_HEAD_COLOR = '#ccffcc';
export const matrixGreenBright = (a: number): string => `rgba(0, 255, 65, ${a})`;
export const matrixGreenMid = (a: number): string => `rgba(0, 170, 40, ${a})`;
export const matrixGreenDim = (a: number): string => `rgba(0, 85, 20, ${a})`;
export const MATRIX_TRAIL_OVERLAY_ALPHA = 0.6;
export const MATRIX_TRAIL_EMPTY_ALPHA = 0.5;
export const MATRIX_TRAIL_MID_THRESHOLD = 0.33;
export const MATRIX_TRAIL_DIM_THRESHOLD = 0.66;

// ── Rendering ────────────────────────────────────────────────
export const CHARACTER_SITTING_OFFSET_PX = 6;
export const CHARACTER_Z_SORT_OFFSET = 0.5;
export const OUTLINE_Z_SORT_OFFSET = 0.001;
export const SELECTED_OUTLINE_ALPHA = 1.0;
export const HOVERED_OUTLINE_ALPHA = 0.5;
/** Headless agents (adopted, no terminal to focus) render slightly translucent. */
export const HEADLESS_CHARACTER_ALPHA = 0.5;
export const GHOST_PREVIEW_SPRITE_ALPHA = 0.5;
export const GHOST_PREVIEW_TINT_ALPHA = 0.25;
export const SELECTION_DASH_PATTERN: [number, number] = [4, 3];
export const BUTTON_MIN_RADIUS = 6;
export const BUTTON_RADIUS_ZOOM_FACTOR = 3;
export const BUTTON_ICON_SIZE_FACTOR = 0.45;
export const BUTTON_LINE_WIDTH_MIN = 1.5;
export const BUTTON_LINE_WIDTH_ZOOM_FACTOR = 0.5;
export const BUBBLE_FADE_DURATION_SEC = 0.5;
export const BUBBLE_SITTING_OFFSET_PX = 10;
export const BUBBLE_VERTICAL_OFFSET_PX = 24;
export const FALLBACK_FLOOR_COLOR = '#808080';

// ── Rendering - Overlay Colors (canvas, not CSS) ─────────────
export const SEAT_OWN_COLOR = 'rgba(0, 127, 212, 0.35)';
export const SEAT_AVAILABLE_COLOR = 'rgba(0, 200, 80, 0.35)';
export const SEAT_BUSY_COLOR = 'rgba(220, 50, 50, 0.35)';
export const GRID_LINE_COLOR = 'rgba(255,255,255,0.12)';
export const VOID_TILE_OUTLINE_COLOR = 'rgba(255,255,255,0.08)';
export const VOID_TILE_DASH_PATTERN: [number, number] = [2, 2];
export const GHOST_BORDER_HOVER_FILL = 'rgba(60, 130, 220, 0.25)';
export const GHOST_BORDER_HOVER_STROKE = 'rgba(60, 130, 220, 0.5)';
export const GHOST_BORDER_STROKE = 'rgba(255, 255, 255, 0.06)';
export const GHOST_VALID_TINT = '#00ff00';
export const GHOST_INVALID_TINT = '#ff0000';
export const SELECTION_HIGHLIGHT_COLOR = '#007fd4';
export const DELETE_BUTTON_BG = 'rgba(200, 50, 50, 0.85)';
export const ROTATE_BUTTON_BG = 'rgba(50, 120, 200, 0.85)';
export const BUTTON_ICON_COLOR = '#fff';
export const CANVAS_FALLBACK_TILE_COLOR = '#444';
export const CANVAS_ERROR_TILE_COLOR = '#FF00FF';
export const WALL_COLOR = '#3A3A5C';

// ── Camera ───────────────────────────────────────────────────
export const CAMERA_FOLLOW_LERP = 0.1;
export const CAMERA_FOLLOW_SNAP_THRESHOLD = 0.5;
/** Keyboard pan: the arrow keys and WASD move the view this fast (CSS px a second), Shift this many times faster. */
export const KEY_PAN_SPEED_PX_PER_SEC = 700;
export const KEY_PAN_FAST_FACTOR = 2.5;
/** Each pan key (e.key, letters in lower case) and the way it moves the view: [x, y], +x showing more to the right. */
export const KEY_PAN_DIRECTIONS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  w: [0, -1],
  s: [0, 1],
};

// ── Zoom ─────────────────────────────────────────────────────
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 10;
export const ZOOM_DEFAULT_DPR_FACTOR = 2;
export const ZOOM_LEVEL_FADE_DELAY_MS = 1500;
export const ZOOM_LEVEL_HIDE_DELAY_MS = 2000;
export const ZOOM_LEVEL_FADE_DURATION_SEC = 0.5;
export const ZOOM_SCROLL_THRESHOLD = 50;
export const PAN_MARGIN_FRACTION = 0.25;

// ── Editor ───────────────────────────────────────────────────
export const UNDO_STACK_MAX_SIZE = 50;
export const LAYOUT_SAVE_DEBOUNCE_MS = 500;
/** data-testid of the office canvas — e2e drives real editor gestures on it. */
export const OFFICE_CANVAS_TEST_ID = 'office-canvas';
/** Ghost-border hover tile when the border isn't shown — off any reachable tile. */
export const GHOST_BORDER_NO_HOVER_TILE = -999;

// ── Layout Import/Export (browser-native, standalone) ────────
/** Suggested filename when exporting the office layout from the standalone browser. */
export const LAYOUT_EXPORT_FILENAME = 'pixel-agents-layout.json';
/** MIME type for the exported layout Blob. */
export const LAYOUT_EXPORT_MIME = 'application/json';
export const DEFAULT_FLOOR_COLOR: ColorValue = { h: 35, s: 30, b: 15, c: 0 };
export const DEFAULT_WALL_COLOR: ColorValue = { h: 240, s: 25, b: 0, c: 0 };
export const DEFAULT_NEUTRAL_COLOR: ColorValue = { h: 0, s: 0, b: 0, c: 0 };

// ── Carpets ──────────────────────────────────────────────────
/** Main (lowest-luminance) color applied to carpets when no per-tile override is set. */
export const CARPET_DEFAULT_COLOR: ColorValue = { h: 0, s: 71, b: -32, c: 0, colorize: true };
/** Accent (highest-luminance) color applied to carpets when no per-tile override is set. */
export const CARPET_DEFAULT_ACCENT_COLOR: ColorValue = {
  h: 34,
  s: 64,
  b: 21,
  c: 0,
  colorize: true,
};
/** Keyboard key that switches from CARPET_PAINT to CARPET_PICK while editing. */
export const KEY_CARPET_PICK = 'p';

// ── Areas (named, colored Directory zones) ───────────────────
/** Color palette assigned to new Areas in rotation (cycles when more areas exist). */
export const AREA_DEFAULT_COLORS: readonly string[] = [
  '#ff6b6b',
  '#feca57',
  '#48dbfb',
  '#1dd1a1',
  '#5f27cd',
  '#ff9ff3',
  '#54a0ff',
  '#ffa502',
] as const;
/** Translucent overlay alpha for area tile fills. */
export const AREA_OVERLAY_ALPHA = 0.25;
/** Alpha multiplier applied to the actively-selected area's overlay. */
export const AREA_ACTIVE_ALPHA_MULTIPLIER = 1.6;
/** Base font size (pixel-pre-zoom) for area centroid labels. */
export const AREA_LABEL_FONT_SIZE_PX = 14;
/** Minimum on-screen label size to keep labels legible at low zoom. */
export const AREA_LABEL_MIN_FONT_SIZE_PX = 12;
/** Alpha of the area label text. */
export const AREA_LABEL_ALPHA = 1.0;
/** Fallback label color when an area has no color set (shouldn't happen in practice). */
export const AREA_LABEL_FALLBACK_COLOR = '#ffffff';
/** Drop-shadow color behind area labels for legibility on light backgrounds. */
export const AREA_LABEL_SHADOW_COLOR = '#000000';
/** Drop-shadow alpha behind area labels. */
export const AREA_LABEL_SHADOW_ALPHA = 0.6;

// ── VisualColorPicker (HSV wheel + brightness for carpets) ───
export const VISUAL_COLOR_PICKER_SV_SIZE_PX = 180;
export const VISUAL_COLOR_PICKER_HUE_WIDTH_PX = 20;
export const VISUAL_COLOR_PICKER_MARKER_RADIUS_PX = 6;
/**
 * The hue bar gradient is intrinsic to the color-picking interaction, not a
 * theme color — it must span the full hue circle. Centralized here so the
 * component body stays free of inline color literals. (The saturation/brightness
 * square is painted to a canvas from the carpet HSL model, not a CSS gradient.)
 */
export const VISUAL_COLOR_PICKER_HUE_GRADIENT =
  'linear-gradient(to bottom, ' +
  '#ff0000 0%, #ffff00 16.7%, #00ff00 33.3%, ' +
  '#00ffff 50%, #0000ff 66.7%, #ff00ff 83.3%, #ff0000 100%)';
export const VISUAL_COLOR_PICKER_MARKER_BORDER = '2px solid #fff';
export const VISUAL_COLOR_PICKER_MARKER_SHADOW = '0 0 0 1px rgba(0,0,0,0.6)';
/** Width of the collapsed swatch + hex trigger row (compact mode). */
export const VISUAL_COLOR_PICKER_COMPACT_WIDTH_PX = 160;
/** Swatch square size shown in the collapsed trigger. */
export const VISUAL_COLOR_PICKER_SWATCH_PX = 22;
/** Gap (px) between the collapsed trigger and the expanded popup panel. */
export const VISUAL_COLOR_PICKER_POPUP_GAP_PX = 6;

// ── Notification Sound (done: ascending chime) ─────────────
export const NOTIFICATION_NOTE_1_HZ = 659.25; // E5
export const NOTIFICATION_NOTE_2_HZ = 1318.51; // E6 (octave up)
export const NOTIFICATION_NOTE_1_START_SEC = 0;
export const NOTIFICATION_NOTE_2_START_SEC = 0.1;
export const NOTIFICATION_NOTE_DURATION_SEC = 0.18;
export const NOTIFICATION_VOLUME = 0.14;

// ── Permission Sound (attention: descending double tap) ────
export const PERMISSION_NOTE_1_HZ = 880; // A5
export const PERMISSION_NOTE_2_HZ = 659.25; // E5 (down a fourth)
export const PERMISSION_NOTE_1_START_SEC = 0;
export const PERMISSION_NOTE_2_START_SEC = 0.12;
export const PERMISSION_NOTE_DURATION_SEC = 0.15;
export const PERMISSION_VOLUME = 0.12;

// ── Furniture Animation ─────────────────────────────────────
export const FURNITURE_ANIM_INTERVAL_SEC = 0.2;

// ── Version Notice ──────────────────────────────────────────
export const WHATS_NEW_AUTO_CLOSE_MS = 20000;
export const WHATS_NEW_FADE_MS = 1000;

// ── Game Logic ───────────────────────────────────────────────
export const MAX_DELTA_TIME_SEC = 0.1;
export const WAITING_BUBBLE_DURATION_SEC = 2.0;
export const DISMISS_BUBBLE_FAST_FADE_SEC = 0.3;
export const INACTIVE_SEAT_TIMER_MIN_SEC = 3.0;
export const INACTIVE_SEAT_TIMER_RANGE_SEC = 2.0;
/** Default/fallback palette count (bundled characters). Actual count comes from getLoadedCharacterCount(). */
export const PALETTE_COUNT = 6;
export const AUTO_ON_FACING_DEPTH = 3;
export const AUTO_ON_SIDE_DEPTH = 2;
export const CHARACTER_HIT_HALF_WIDTH = 8;
export const CHARACTER_HIT_HEIGHT = 24;
export const TOOL_OVERLAY_VERTICAL_OFFSET = 32;

// ── Greeter + Intro bubble ──────────────────────────────────
/** Reserved character id for the Intro's greeter. Far outside both real agent
 *  ids (positive) and sub-agent ids (small negatives from -1 down). */
export const GREETER_ID = -1_000_000_000;
/** Stacking order for the Intro's bubble. Deliberately BELOW the modal stack
 *  (ui/Modal defaults to 50, ChangelogModal 51, the migration notice z-100): the
 *  Intro is diegetic furniture over the office, not a modal, so a modal opened
 *  on top of it must cover it rather than slide underneath. */
export const INTRO_BUBBLE_Z_INDEX = 45;
/** ToolOverlay stacking: status label panels (selected one on top), then the
 *  characters' speech bubbles above every label — all below the Intro bubble. */
export const OVERLAY_LABEL_Z_INDEX = 41;
export const OVERLAY_LABEL_SELECTED_Z_INDEX = 42;
export const OVERLAY_BUBBLE_Z_INDEX = 43;
/** The greeter stands this many tiles in from the office's bottom-left corner
 *  (target tile (margin, rows-1-margin); nearest walkable tile if blocked). */
export const GREETER_TILE_MARGIN = 3;
/** World px above the greeter's anchor (feet) where the bubble's bottom sits.
 *  Kept well above the head target (INTRO_TAIL_TARGET_RISE_WORLD) so the
 *  tail squares have a visible run between bubble and head. */
export const INTRO_BUBBLE_ANCHOR_RISE_WORLD = 44;
/** World px right of the greeter's center where the bubble's left edge starts —
 *  just clear of the sprite so the tail points down-left at the head. */
export const INTRO_BUBBLE_OFFSET_X_WORLD = 10;
/** Bubble width cap (CSS px) and the margin kept from the container edges.
 *  Wide on purpose: the disclosure reads as three short paragraphs instead of
 *  a tall column (still clamped to the container on narrow panels). */
export const INTRO_BUBBLE_MAX_WIDTH_PX = 560;
export const INTRO_BUBBLE_EDGE_MARGIN_PX = 4;
/** Where the Intro's Claude Code step sends people who don't have it yet. */
export const CLAUDE_CODE_URL = 'https://claude.com/claude-code';
export const CLAUDE_CODE_INSTALL_COMMAND = 'npm install -g @anthropic-ai/claude-code';
/** Speech-tail squares: placed at fraction `t` along the segment from the
 *  bubble's nearest edge point to the greeter's head, shrinking toward the
 *  speaker. Recomputed every frame so the tail stays connected no matter where
 *  edge-clamping or panning puts the bubble relative to the character. */
export const INTRO_TAIL_STEPS = [
  { t: 0.25, size: 12 },
  { t: 0.55, size: 9 },
  { t: 0.82, size: 6 },
] as const;
/** World px above the greeter's anchor (feet) the tail points at — the head. */
export const INTRO_TAIL_TARGET_RISE_WORLD = 26;
/** Camera-offset caps while centering character + bubble. The ideal composition
 *  assumes the bubble fits beside/above the character; when it can't (narrow or
 *  short viewports clamp the bubble to the screen), uncapped offsets shove the
 *  greeter to the viewport edge. Horizontal offset is capped to this fraction
 *  of the viewport; vertical offset always keeps this many world px of the
 *  character visible above the bottom edge. */
export const INTRO_CAMERA_MAX_X_OFFSET_VIEWPORT_FRACTION = 0.25;
export const INTRO_CAMERA_MIN_CHAR_VISIBLE_WORLD = 48;
/** Extra downward camera shift (CSS px) so the character+bubble composition
 *  sits a bit above the vertical center instead of dead-centered. */
export const INTRO_CAMERA_DOWN_SHIFT_PX = 50;

// ── Context Fuel Gauge ──────────────────────────────────────
/** Window assumed before the runtime reports one (it always does for agents
 *  that have taken a turn; this only covers characters created ahead of it). */
export const DEFAULT_MAX_CONTEXT_TOKENS = 200_000;
export const CONTEXT_WARN_THRESHOLD = 0.6;
export const CONTEXT_DANGER_THRESHOLD = 0.8;
export const CONTEXT_CRITICAL_THRESHOLD = 0.95;
export const CONTEXT_GAUGE_WIDTH_PX = 40;
export const CONTEXT_GAUGE_HEIGHT_PX = 4;
export const CONTEXT_GAUGE_COLOR_OK = '#44cc44';
export const CONTEXT_GAUGE_COLOR_WARN = '#ffcc00';
export const CONTEXT_GAUGE_COLOR_DANGER = '#ff8800';
export const CONTEXT_GAUGE_COLOR_CRITICAL = '#ff2222';
export const CONTEXT_GAUGE_BG = '#222';

// ── Agent Teams ─────────────────────────────────────────────
export const TEAM_LEAD_COLOR = '#ffd700';
export const TEAM_ROLE_COLOR = '#66aaff';

// ── Pets ────────────────────────────────────────────────────────
/** Walking speed in world pixels per second (matches character walk speed visually but slower). */
export const PET_WALK_SPEED_PX_PER_SEC = 32;
/** Time per WALK animation cycle step (4 cycle steps × 0.15s = 0.6s per loop). */
export const PET_WALK_FRAME_DURATION_SEC = 0.15;
/** Time per IDLE animation cycle step (4 cycle steps × 0.3s = 1.2s per loop). */
export const PET_IDLE_FRAME_DURATION_SEC = 0.3;
/** Walk cycle: 4-step lookup into the 3-frame walkDown/walkUp/walkRight arrays. */
export const PET_WALK_SEQUENCE = [0, 1, 0, 2] as const;
/** Idle cycle: 4-step lookup into the 3-frame idleDown/idleUp arrays. */
export const PET_IDLE_SEQUENCE = [0, 1, 2, 1] as const;
/** Minimum seconds the pet stays in IDLE before making a new decision. */
export const PET_WANDER_PAUSE_MIN_SEC = 3.0;
/** Maximum seconds the pet stays in IDLE before making a new decision. */
export const PET_WANDER_PAUSE_MAX_SEC = 15.0;
/** Seconds between FOLLOW path re-computations. */
export const PET_FOLLOW_RECALC_INTERVAL_SEC = 1.0;
/** Probability that a pet enters FOLLOW (instead of WALK) when wanderTimer expires. */
export const PET_FOLLOW_CHANCE = 0.3;
/** Maximum Manhattan distance (tiles) at which a character can become a follow target. */
export const PET_FOLLOW_RADIUS_TILES = 3;
/** Minimum seconds a FOLLOW episode lasts before timing out. */
export const PET_FOLLOW_DURATION_MIN_SEC = 5.0;
/** Maximum seconds a FOLLOW episode lasts before timing out. */
export const PET_FOLLOW_DURATION_MAX_SEC = 15.0;
/** Hit-box half-width (world px) for pet click detection. */
export const PET_HIT_HALF_WIDTH = 8;
/** Hit-box height (world px) measured upward from the bottom-center anchor. */
export const PET_HIT_HEIGHT = 16;
/** Zoom factor used to draw pet thumbnails in the EditorToolbar Pets tab. */
export const PET_THUMB_ZOOM = 2;
/** Scale margin so the pet thumbnail fills the ItemSelect cell without touching the edges. */
export const PET_THUMB_SCALE_MARGIN = 0.85;
/** Fallback background fill for sprite-less thumbnail (used while pet sprites are loading). */
export const EMPTY_SPRITE_THUMBNAIL_BG = '#333';
/** Maximum string length for a PlacedPet.id (defends against pathologically-long layout entries). */
export const MAX_PET_ID_LENGTH = 128;

// ── WebSocket reconnect (standalone only) ────────────────────
/** Reconnect backoff ladder shared by the /ws transport and every terminal
 *  socket (transport/reconnectBackoff.ts). The last rung repeats. */
export const WS_RECONNECT_DELAYS_MS = [250, 500, 1_000, 2_000, 4_000] as const;

// ── Terminal drawer (standalone only) ────────────────────────

// This file is the one place inline colors are allowed (see eslint.config.js),
// which is why xterm's theme lives here rather than next to the component.

// The panel docks on the right as a full-height column, in flow beside the
// office region (which flexes to fill the rest) — not overlaid on top of it.
/** Open width the panel starts at, in px; the user can drag to resize. */
export const TERMINAL_DRAWER_DEFAULT_WIDTH_PX = 520;
/** Clamp for the drag: never narrower than this. */
export const TERMINAL_DRAWER_MIN_WIDTH_PX = 320;
/** Clamp for the drag: never wider than this fraction of the window. */
export const TERMINAL_DRAWER_MAX_WIDTH_RATIO = 0.8;
/** Width of the always-visible agent-card bar overlaying the office's right
 *  edge — fits the toggle handle and the stacked agent cards (40px mug shot +
 *  16px close/status column + card chrome ≈ 63px, plus a little air each
 *  side). */
export const TERMINAL_SIDEBAR_WIDTH_PX = 72;
/** Grab width of the drag handle on the panel's left edge. */
export const TERMINAL_DRAWER_RESIZE_HANDLE_PX = 6;

// Mug shot: a square crop of the agent's front-facing sprite, focused on the
// face, shown in each terminal tab in place of an "Agent N" label. Sprites are
// 16 wide × 32 tall; the head runs to about row 18 (eyes ~row 14). The square is
// wider than the 16px sprite, so the head sits centred with a little air.
// Tweak these three to reframe: SIDE = zoom out/in, TOP = raise/lower the crop,
// LEFT = shift left/right (negative centres a square wider than the sprite).
export const MUGSHOT_CROP_TOP_ROW = 0;
export const MUGSHOT_CROP_LEFT_COL = -1;
export const MUGSHOT_CROP_SIDE_PX = 20;
/** Integer sprite-pixel zoom. 2 = each sprite pixel is 2 px. */
export const MUGSHOT_RENDER_ZOOM = 2;
/** On-screen size in CSS px. Equal to the backing canvas (crop × zoom) so there
 *  is no fractional scaling — the mug shot stays pixel-perfect. */
export const MUGSHOT_DISPLAY_PX = MUGSHOT_CROP_SIDE_PX * MUGSHOT_RENDER_ZOOM;
/** Terminal CONTENT is monospace on purpose: FS Pixel Sans is not a mono font,
 *  and a TUI mis-renders in a proportional face. The drawer chrome around it
 *  still uses the pixel font. */
export const TERMINAL_FONT_FAMILY =
  'ui-monospace, SFMono-Regular, Menlo, Consolas, "DejaVu Sans Mono", monospace';
export const TERMINAL_FONT_SIZE_PX = 13;
/** Lines xterm retains client-side (independent of the server's replay ring). */
export const TERMINAL_SCROLLBACK_LINES = 5_000;
/** Debounce for propagating a resize to the PTY (fit on every frame thrashes it). */
export const TERMINAL_RESIZE_DEBOUNCE_MS = 100;
/** URL schemes a click in the terminal pane may open (see terminalLinks.ts). */
export const TERMINAL_LINK_PROTOCOLS: readonly string[] = ['http:', 'https:'];
/** window.open features for terminal links: no opener handle, no Referer. */
export const TERMINAL_LINK_WINDOW_FEATURES = 'noopener,noreferrer';
/** THE plain-URL pattern of the terminal pane: TerminalPane hands it to
 *  @xterm/addon-web-links (`urlRegex`) for mouse clicks and urlAtCell matches
 *  it for touch taps, so a URL that is clickable is exactly one that is
 *  tappable. Equivalent to the addon's built-in strictUrlRegex. Deliberately
 *  NOT global: the addon rebuilds it as `new RegExp(source, flags + 'g')`, so
 *  a `g` here would throw on the duplicate flag; matchAll callers make their
 *  own global copy. */
export const TERMINAL_URL_PATTERN =
  /(https?|HTTPS?):[/]{2}[^\s"'!*(){}|\\^<>`]*[^\s"':,.!?{}|\\^~[\]`()<>]/;
/** Largest OSC 52 clipboard write the terminal honours (clipboardKeys.ts),
 *  in base64 characters (~3 MB of text). Bigger ones are dropped rather than
 *  decoded: a runaway program shouldn't be able to stall the page. */
export const TERMINAL_OSC52_MAX_BASE64_CHARS = 4_000_000;

/** xterm theme, matched to the office palette (index.css :root). */
export const TERMINAL_THEME = {
  background: '#181828',
  foreground: 'rgba(255, 255, 255, 0.9)',
  cursor: '#6030ff',
  cursorAccent: '#181828',
  selectionBackground: 'rgba(96, 48, 255, 0.4)',
  black: '#1e1e2e',
  red: '#d14249',
  green: '#89d185',
  yellow: '#cca700',
  blue: '#3794ff',
  magenta: '#746fff',
  cyan: '#4ad9d9',
  white: 'rgba(255, 255, 255, 0.9)',
  brightBlack: '#4a4a6a',
  brightRed: '#ff6b72',
  brightGreen: '#a8e5a4',
  brightYellow: '#ffd700',
  brightBlue: '#66aaff',
  brightMagenta: '#a29bff',
  brightCyan: '#7fe8e8',
  brightWhite: '#ffffff',
} as const;

// ── Mobile shell ─────────────────────────────────────────────
// Below this the app swaps the desktop drawer layout for the mobile shell:
// office and terminal as full-screen pages in a sliding track, with the agent
// cards in a bottom scroller. Phones match the first clause in either
// orientation; the second catches touch tablets (iPad portrait/landscape)
// where the drag-to-resize drawer is unusable anyway.
export const MOBILE_MEDIA_QUERY = '(max-width: 768px), ((pointer: coarse) and (max-width: 1024px))';
/** Slide duration between the office and terminal pages. */
export const MOBILE_VIEW_TRANSITION_MS = 300;
/** Width of the screen-edge strips that arm the view-switch swipe: right
 *  edge in office view (swipe left → terminal), left edge in terminal view
 *  (swipe right → office). */
export const MOBILE_EDGE_SWIPE_ZONE_PX = 24;
/** Horizontal movement that claims an armed edge touch as a view swipe; it
 *  must also dominate the vertical axis, or the touch is handed back. */
export const MOBILE_EDGE_SWIPE_SLOP_PX = 8;
/** Fraction of the page width past which a released swipe commits. */
export const MOBILE_EDGE_SWIPE_COMMIT_RATIO = 0.35;
/** Release velocity (px/ms) that commits a swipe regardless of distance. */
export const MOBILE_EDGE_SWIPE_COMMIT_VELOCITY = 0.3;
/** Weight of the newest sample in the swipe's smoothed release velocity
 *  (the rest carries over from the previous estimate). */
export const MOBILE_EDGE_SWIPE_VELOCITY_WEIGHT = 0.8;
/** Slightly smaller than the desktop 13px: a 390px phone fits ~46 columns at
 *  13px but ~50 at 12px, and Claude Code's TUI degrades below ~45 columns. */
export const MOBILE_TERMINAL_FONT_SIZE_PX = 12;

// ── Touch input (every surface) ──────────────────────────────
/** Tap slop shared by every touch surface (withinTapSlop): a finger that
 *  travels less than this from where it landed is still a tap; beyond it the
 *  gesture becomes that surface's drag (pan, scroll, reorder). */
export const TOUCH_TAP_MAX_MOVE_PX = 10;
/** A press longer than this is not a tap even if the finger never moved. */
export const TOUCH_TAP_MAX_DURATION_MS = 350;

// ── Terminal touch (touchGesture.ts, selectionOverlay.ts, flowCopy.ts) ──
/** Hold a finger within the tap slop for this long on the terminal to start
 *  text selection instead of scrolling: the word under the finger is
 *  selected, and dragging then extends the selection cell by cell. */
export const TERMINAL_LONG_PRESS_MS = 500;
/** Vertical gap between the selection's top row and the floating copy pill
 *  hovering above it (clears the start handle's knob). */
export const TERMINAL_COPY_PILL_GAP_PX = 56;
/** The copy pill's center stays at least this far from the pane's left and
 *  right edges — or half its measured width, when that is more — so it is
 *  never clipped. */
export const TERMINAL_COPY_PILL_EDGE_INSET_X_PX = 44;
/** The copy pill's top stays at least this far above the pane's bottom edge
 *  (its own height plus a margin). */
export const TERMINAL_COPY_PILL_BOTTOM_CLEARANCE_PX = 48;
/** The copy pill's top never goes above this; a pill that would (selection
 *  near the top of the pane) drops below the selection instead. */
export const TERMINAL_COPY_PILL_MIN_TOP_PX = 4;
/** Gap below the selection's last row when the pill drops beneath it (clears
 *  the end handle's knob). */
export const TERMINAL_COPY_PILL_BELOW_OFFSET_PX = 16;
/** Width of a selection handle's touch strip, centered on the selection edge.
 *  Feeds the `.terminal-sel-handle` CSS through --sel-handle-w. */
export const TERMINAL_SEL_HANDLE_WIDTH_PX = 24;
/** Side of a selection handle's square knob (above the start bar, below the
 *  end bar). Feeds the `.terminal-sel-handle` CSS through --sel-knob. */
export const TERMINAL_SEL_HANDLE_KNOB_PX = 12;
/** Copy-flowing (flowCopy.ts) judges "the next word would not have fit on
 *  the row above" against `cols` minus this: Claude Code wraps prose a few
 *  columns short of the terminal width (its own gutters). Too small and real
 *  soft wraps stay broken; too large and short deliberate lines get joined. */
export const TERMINAL_COPY_WRAP_SLACK_COLS = 4;
/** Flick decay after a terminal touch-scroll release, applied per millisecond
 *  of frame time (0.998 ≈ iOS UIScrollView's normal deceleration rate). */
export const TERMINAL_FLICK_DECAY_PER_MS = 0.998;
/** Release velocity (px/ms) below which no flick starts and at which a
 *  running flick stops. */
export const TERMINAL_FLICK_MIN_VELOCITY_PX_PER_MS = 0.05;
/** Exponential smoothing of the touch-scroll velocity: weight of the newest
 *  move's sample (the running value keeps the rest). The release velocity
 *  comes from the last move event, which is noisy on its own. */
export const TERMINAL_FLICK_VELOCITY_SMOOTHING = 0.8;
/** xterm's cell-grid element: hit-testing, row height and the selection
 *  chrome all measure THIS rect (not the host, which keeps up to a row of
 *  slack below the grid after fit). */
export const XTERM_SCREEN_SELECTOR = '.xterm-screen';
/** Class of xterm's hidden input textarea — focused while typing into a
 *  terminal (see isTypingInTerminal). */
export const XTERM_HELPER_TEXTAREA_CLASS = 'xterm-helper-textarea';

// ── Mobile card bar (MobileAgentBar) ─────────────────────────
/** Holding a card motionless this long arms drag-to-reorder in the mobile bar. */
export const CARD_REORDER_LONG_PRESS_MS = 400;
/** Holding a drawer's Directory row this long opens its edit modal — the touch
 *  stand-in for the pencil, which only exists where rows can be hovered. */
export const DRAWER_EDIT_LONG_PRESS_MS = 500;
/** Finger slop for that hold: moving beyond this is a scroll, not a press. */
export const DRAWER_EDIT_LONG_PRESS_MAX_MOVE_PX = 10;
/** Gap a viewport-fitted Dropdown (the launch drawer) keeps from the top of
 *  the viewport when its content is taller than the room above its anchor. */
export const DROPDOWN_VIEWPORT_MARGIN_PX = 8;
/** localStorage key for the mobile bar's custom card order (per device — a
 *  presentation preference, deliberately not synced through the server). */
export const MOBILE_CARD_ORDER_STORAGE_KEY = 'pixel-agents.mobileCardOrder';
/** Breathing room kept between a card and the scroller edge when the bar
 *  auto-scrolls the focused agent's card into view. */
export const CARD_SCROLL_INTO_VIEW_MARGIN_PX = 8;

// ── Mobile key bar (MobileKeyBar) ────────────────────────────
/** Arrow-key byte sequences the trackpad key writes to the PTY. */
export const TERMINAL_SEQ_ARROW_UP = '\x1b[A';
export const TERMINAL_SEQ_ARROW_DOWN = '\x1b[B';
export const TERMINAL_SEQ_ARROW_RIGHT = '\x1b[C';
export const TERMINAL_SEQ_ARROW_LEFT = '\x1b[D';
/** Accessory keys shown above the iOS keyboard in terminal view — the keys a
 *  Claude Code TUI needs that the software keyboard lacks. `sequence` is the
 *  raw bytes written to the PTY: shift+tab is CSI Z (back-tab). */
export const MOBILE_KEY_BAR_KEYS: ReadonlyArray<{
  label: string;
  /** Byte sequence a tap writes to the PTY. Absent on the trackpad key — a
   *  plain tap there deliberately does nothing. */
  sequence?: string;
  /** Press-hold-slide emits arrow keys with the finger in all four
   *  directions, echoing the iOS space-bar trackpad (whose real caret
   *  gesture can't reach xterm — its textarea must stay empty for input
   *  diffing). Drives Claude Code's TUI menus (/resume, /model) and the
   *  input-line cursor; the iOS keyboard has no arrows of its own. */
  trackpad?: boolean;
}> = [
  { label: '/', sequence: '/' },
  { label: 'shift+tab', sequence: '\x1b[Z' },
  { label: 'esc', sequence: '\x1b' },
  { label: '✜', trackpad: true },
  // Line break without submitting: Claude Code's backslash+Enter escape —
  // its universal form (shift+enter needs a /terminal-setup rebind that
  // can't exist on a phone keyboard).
  { label: '↵', sequence: '\\\r' },
];
/** Finger travel per emitted arrow while sliding on the trackpad key. */
export const MOBILE_TRACKPAD_STEP_PX = 16;
/** The paste key's prompt where script can't read the clipboard (plain-http
 *  origins): the user pastes into the native field instead. */
export const MOBILE_PASTE_PROMPT = 'Paste into the terminal:';
/** visualViewport.height within this many px of innerHeight = nothing to
 *  clamp (the two disagree by sub-pixel rounding on some devices). */
export const VISUAL_VIEWPORT_FULL_EPSILON_PX = 1;
/** The visual viewport this far below the tallest seen at the current width
 *  (with an editable focused) = the software keyboard is up. Well above an
 *  address bar collapsing (~56 px), well below any on-screen keyboard. */
export const KEYBOARD_MIN_HEIGHT_PX = 150;

// ── Session Office (the session-office branch) ──────────────
// See office/sessionOffice.ts (extras from the bridge), office/engine/officeLife.ts
// (breaks and visits) and office/engine/daylight.ts (window skies, day and night).
/** How often the office reads session-office's extras. */
export const SO_POLL_INTERVAL_MS = 1500;
/** Extras older than this mean the bridge stopped: fall back to Pixel Agents' own behaviour. */
export const SO_STALE_AFTER_MS = 30_000;
/** A message is shown as a visit only while this fresh (older ones, e.g. on a page reload, are history). */
export const SO_TALK_FRESH_MS = 45_000;
/** How long the visitor and the visited talk before the visitor walks back. */
export const SO_VISIT_TALK_SEC = 9;
/** A break activity lasts this long (s), at random in between. With the sit and the chances below, about a fifth of
 *  those off work are on a break (walking there or at it) at any time, the rest mostly at their desks. */
export const SO_ACTIVITY_MIN_SEC = 50;
export const SO_ACTIVITY_MAX_SEC = 120;
/** Off work, a character sits at its desk this long (s) before getting up (also right after a turn ends). Off work
 *  it spends most of its time here: each time it gets up it does one thing and comes straight back. */
export const SO_DESK_REST_MIN_SEC = 180;
export const SO_DESK_REST_MAX_SEC = 380;
/** Off work, a character stands this long (s) before it does the next thing (and after it, before walking back). */
export const SO_IDLE_PAUSE_MIN_SEC = 4;
export const SO_IDLE_PAUSE_MAX_SEC = 10;
/** A stroll goes at most this many tiles, within the character's own office. */
export const SO_STROLL_RADIUS = 3;
/** Off work, characters walk at this fraction of Pixel Agents' pace; a visitor a bit faster. */
export const SO_IDLE_WALK_SCALE = 0.5;
export const SO_VISIT_WALK_SCALE = 0.8;
/** When a character gets up from its desk off work: the chance it goes over to a colleague's desk for a chat... */
export const SO_CHAT_CHANCE = 0.15;
/** ...else the chance it takes a break... */
export const SO_ACTIVITY_CHANCE = 0.55;
/** ...else the chance it takes a few steps round its office (else it sits back down). */
export const SO_STROLL_CHANCE = 0.5;
/** Chance to look for a partner (ping-pong, pool, foosball) for a break when one is free. */
export const SO_PAIR_CHANCE = 0.4;
/** Break spots in the shared rooms (break room, reception, head office) count this much against one in its own
 *  office... */
export const SO_PUBLIC_SPOT_WEIGHT = 1;
/** ...and only this close (tiles). Spots in other offices are never used. */
export const SO_PUBLIC_SPOT_MAX_DIST = 70;
/** A chat at a colleague's desk lasts this long (s), at random in between. */
export const SO_CHAT_MIN_SEC = 15;
export const SO_CHAT_MAX_SEC = 35;
/** One line of a chat: a speech bubble shows this long, then the other one talks. */
export const SO_CHAT_LINE_MIN_SEC = 1.0;
export const SO_CHAT_LINE_MAX_SEC = 2.4;
/** The session card's size and placement (CSS px): the width, and how tall it is while only hovered (a preview). */
export const SO_CARD_WIDTH_PX = 560;
export const SO_CARD_PREVIEW_MAX_PX = 460;
export const SO_CARD_GAP_PX = 28;
export const SO_CARD_MARGIN_PX = 8;
export const SO_CARD_Z_INDEX = 60;
/** The large reading view of an open card (⤢): centred over the office, this wide at most (CSS px), as tall as the
 *  view, with the office dimmed behind it; the reader's choice is remembered in this browser. */
export const SO_READER_WIDTH_PX = 800;
export const SO_READER_KEY = 'session-office.reader';
/** The links that open a session in its app (session-office builds them): only these are followed. */
export const SO_OPEN_URL_PREFIXES = [
  'claude://code/continue?session=local_',
  'codex://threads/',
] as const;
/** Asking in the office: who a question for the reception is addressed to (session-office's asks.js knows it too),
 *  the bell on the reception counter that opens the box, and the box. */
export const SO_ASK_RECEPTION = '@reception';
export const SO_ASK_BELL_TYPE = 'SO_ASK_BELL';
export const SO_ASK_PANEL_WIDTH_PX = 620;
/** The reception's card, beside the receptionist: at most this tall (its thread scrolls). */
export const SO_RECEPTION_CARD_MAX_PX = 600;
/** The box's text size (CSS px): the reader can change it (A- / A+), remembered in this browser. */
export const SO_READ_FONT_PX = 15;
export const SO_READ_FONT_MIN_PX = 13;
export const SO_READ_FONT_MAX_PX = 24;
export const SO_READ_FONT_KEY = 'session-office.readFontPx';
/** The sessions' latest replies are loaded this often. */
export const SO_REPLIES_REFRESH_MS = 3000;
/** A reply shorter than this (characters) is a quick note: the one before it is shown open too. */
export const SO_REPLY_SHORT_CHARS = 400;
export const SO_ASK_PANEL_Z_INDEX = 70;
export const SO_ASK_BELL_Z_INDEX = 44;
export const SO_ASK_REFRESH_MS = 1000;
export const SO_ASK_FAILED_COLOR = '#ff8a80';
export const SO_CARD_MAX_RECENT = 5;
/** Label lines are cut to this many characters (sub-agents' long subtask titles too). */
export const SO_LABEL_MAX_CHARS = 30;
export const SO_REVIEW_DOT_COLOR = '#5aa9e8';
export const SO_CHAT_BUBBLE_BG = '#f4f4f8';
export const SO_CHAT_BUBBLE_INK = '#22202a';
export const SO_CARD_MUTED_COLOR = '#a8a4b8';
export const SO_CARD_DONE_COLOR = '#7cc87a';
export const SO_CARD_NOW_COLOR = '#e8c65a';
export const SO_CARD_NEEDS_COLOR = '#e8915a';
// Window glass (sprite px inside the 32×32 SO_WINDOW sprite).
export const SO_WINDOW_GLASS = { x: 3, y: 6, w: 26, h: 17 } as const;
/** A tall wall's long window (SO_FACADE_win_<tiles>, drawn by session-office's walls.js): its glass, in sprite px. */
export const SO_FACADE_GLASS = { x: 5, top: 32, bottom: 57 } as const;
/**
 * The view through the windows (the office is on the ground floor of a campus building), by day and by night: across
 * a lawn, past a footpath with lamp posts and benches and a hedge under the sill, the halls on the far side of the
 * quad (brick, one with a clock tower, a stone library with columns) among trees.
 */
export const SO_CAMPUS_FAR_TREES_DAY = '#7fa88a';
export const SO_CAMPUS_FAR_TREES_NIGHT = '#101a2c';
export const SO_CAMPUS_BRICK_DAY = '#a3563c';
export const SO_CAMPUS_BRICK_NIGHT = '#24161e';
export const SO_CAMPUS_BRICK_SHADE_DAY = '#8a4632';
export const SO_CAMPUS_BRICK_SHADE_NIGHT = '#1c1118';
export const SO_CAMPUS_ROOF_DAY = '#5a5f6e';
export const SO_CAMPUS_ROOF_NIGHT = '#141624';
export const SO_CAMPUS_STONE_DAY = '#d8d0bc';
export const SO_CAMPUS_STONE_NIGHT = '#2a2a34';
export const SO_CAMPUS_STONE_SHADE_DAY = '#b4ab96';
export const SO_CAMPUS_STONE_SHADE_NIGHT = '#202028';
export const SO_CAMPUS_TOWER_DAY = '#ece4d0';
export const SO_CAMPUS_TOWER_NIGHT = '#30303c';
export const SO_CAMPUS_SPIRE_DAY = '#5f9e8a';
export const SO_CAMPUS_SPIRE_NIGHT = '#16262a';
export const SO_CAMPUS_CLOCK_DAY = '#f8f6ee';
export const SO_CAMPUS_CLOCK_NIGHT = '#e8dca0';
export const SO_CAMPUS_GLASS_DAY = '#bcd4e2';
export const SO_CAMPUS_GLASS_NIGHT = '#141a2e';
export const SO_CAMPUS_LIT = '#ffd88a';
export const SO_CAMPUS_DOOR_DAY = '#5a3a2a';
export const SO_CAMPUS_DOOR_NIGHT = '#120c10';
export const SO_CAMPUS_TREE_DAY = '#3f7f44';
export const SO_CAMPUS_TREE_NIGHT = '#0a1a12';
export const SO_CAMPUS_TREE_LIGHT_DAY = '#5ea852';
export const SO_CAMPUS_TREE_LIGHT_NIGHT = '#0e2216';
export const SO_CAMPUS_TRUNK_DAY = '#6b4a32';
export const SO_CAMPUS_TRUNK_NIGHT = '#140e0c';
/** The lawn in mown stripes: two greens. */
export const SO_CAMPUS_LAWN_DAY: readonly [string, string] = ['#6fae52', '#7aba5c'];
export const SO_CAMPUS_LAWN_NIGHT: readonly [string, string] = ['#10261a', '#132c1e'];
export const SO_CAMPUS_PATH_DAY = '#d9cfb4';
export const SO_CAMPUS_PATH_NIGHT = '#26242c';
export const SO_CAMPUS_PATH_EDGE_DAY = '#b8ae94';
export const SO_CAMPUS_PATH_EDGE_NIGHT = '#1c1a22';
export const SO_CAMPUS_HEDGE_DAY = '#2f6b3a';
export const SO_CAMPUS_HEDGE_NIGHT = '#08140c';
export const SO_CAMPUS_HEDGE_LIGHT_DAY = '#3f8a4a';
export const SO_CAMPUS_HEDGE_LIGHT_NIGHT = '#0c1a10';
export const SO_CAMPUS_FLOWERS: readonly string[] = ['#e9a0b8', '#f4f4f8', '#e8c04a', '#d06a8a'];
export const SO_CAMPUS_LAMP_POST = '#2e2e36';
export const SO_CAMPUS_LAMP_DAY = '#e8e4d8';
export const SO_CAMPUS_LAMP_LIT = '#ffe6a0';
export const SO_CAMPUS_LAMP_GLOW_RGB = '255, 220, 140';
export const SO_CAMPUS_BENCH_DAY = '#8a5a34';
export const SO_CAMPUS_BENCH_NIGHT = '#1c140e';
/** People walking along the footpath: skin, hair, shirts, trousers. */
export const SO_CAMPUS_SKIN: readonly string[] = ['#f0c8a0', '#c89070', '#8a5a3c', '#e8b48a'];
export const SO_CAMPUS_HAIR: readonly string[] = [
  '#2a1e18',
  '#5a3a22',
  '#d8b060',
  '#1a1a22',
  '#8a3a22',
];
export const SO_CAMPUS_SHIRT: readonly string[] = [
  '#c0392b',
  '#2d5c8a',
  '#e8c04a',
  '#3f8a5a',
  '#8e5aa8',
  '#f4f4f8',
  '#e8915a',
];
export const SO_CAMPUS_TROUSERS: readonly string[] = ['#2a2e44', '#4a4a52', '#3a5a8a', '#5a4a3a'];
/** How many people walk the path for each 100 px of the office's width, and how fast (px a second). */
export const SO_CAMPUS_WALKERS_PER_100PX = 0.9;
export const SO_CAMPUS_WALK_MIN_SPEED = 3;
export const SO_CAMPUS_WALK_MAX_SPEED = 6;
/** The layout editor's Collection tab: thumbnail size (CSS px). */
export const SO_COLLECTION_THUMB_PX = 36;
export const SO_BIRD_COLOR = '#2a2a3a';
/** How many view pictures to keep drawn (one per window, redrawn every few minutes as the light changes). */
export const SO_VIEW_CACHE_MAX = 96;
/** Sky colours through the day: [hour, top, bottom]. Interpolated in between. */
export const SO_SKY_KEYS: ReadonlyArray<readonly [number, string, string]> = [
  [0, '#070b24', '#141c44'],
  [4.5, '#070b24', '#1a2250'],
  [5.5, '#2a2c64', '#c0607a'],
  [6.5, '#4f6fb8', '#f4a868'],
  [8, '#4f9ae0', '#a8d8f8'],
  [16.5, '#4f9ae0', '#b0dcf8'],
  [18, '#4a5aa8', '#f49058'],
  [19, '#2a2a68', '#c05870'],
  [20.5, '#0c1030', '#1e2654'],
  [24, '#070b24', '#141c44'],
];
export const SO_SUN_COLOR = '#fff0a0';
export const SO_SUN_EDGE_COLOR = '#f8c860';
export const SO_MOON_COLOR = '#e8ecf8';
export const SO_STAR_COLOR = '#f4f4ff';
export const SO_CLOUD_COLOR = '#ffffff';
/** Darkness over the office through the day: [hour, alpha]. */
export const SO_DARK_KEYS: ReadonlyArray<readonly [number, number]> = [
  [0, 0.45],
  [5, 0.45],
  [6.5, 0.25],
  [7.75, 0],
  [17.25, 0],
  [18.75, 0.25],
  [20.5, 0.45],
  [24, 0.45],
];
/** A warm wash at sunrise and sunset: [hour, alpha]. */
export const SO_GLOW_KEYS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [5.75, 0],
  [6.75, 0.14],
  [7.75, 0],
  [17, 0],
  [18.25, 0.16],
  [19.5, 0],
  [24, 0],
];
export const SO_NIGHT_RGB = '10, 14, 42';
export const SO_GLOW_RGB = '255, 140, 70';
/** Light sources: furniture type -> [x, y] in sprite px, radius in tiles, strength 0..1, glow rgb. */
export const SO_LIGHTS: Readonly<
  Record<string, readonly [number, number, number, number, string]>
> = {
  SO_FLOOR_LAMP: [8, 7, 3.4, 0.95, '255, 210, 120'],
  SO_ARCADE: [8, 10, 1.9, 0.75, '190, 120, 255'],
  SO_TV: [16, 11, 2.4, 0.8, '120, 180, 255'],
  SO_VENDING: [7, 12, 1.8, 0.75, '230, 240, 255'],
  SO_AQUARIUM: [16, 12, 2.2, 0.8, '110, 200, 255'],
  SO_WINDOW: [16, 16, 1.6, 0.35, '160, 180, 255'],
  SO_SCONCE: [8, 13, 2.4, 0.9, '255, 205, 130'],
  SO_ENTRANCE: [16, 18, 1.8, 0.55, '255, 220, 160'],
  SO_BIG_TV: [24, 10, 3, 0.85, '120, 180, 255'],
  SO_FOUNTAIN: [16, 18, 2.2, 0.7, '140, 210, 255'],
  SO_RECEPTION_DESK: [48, 24, 3.6, 0.8, '255, 214, 140'],
  SO_HEAD_DESK_TOP: [13, 9, 2.2, 0.75, '255, 220, 140'],
  SO_JUKEBOX: [8, 10, 2.2, 0.85, '255, 120, 200'],
  SO_PINBALL: [8, 6, 1.8, 0.75, '190, 120, 255'],
  SO_NEON_SIGN: [16, 14, 2.6, 0.9, '255, 90, 180'],
  SO_FIREPLACE: [24, 32, 4.4, 1, '255, 150, 70'],
  SO_COFFEE_BAR: [24, 8, 2.4, 0.7, '255, 214, 150'],
  SO_SCULPTURE: [8, 10, 1.4, 0.5, '255, 214, 120'],
  // a cubicle's desk lamp (and its mirror image), lit only at a desk someone sits at: SO_DESK_LAMP_TYPES
  SO_DESK_LAMP: [9.5, 9, 2, 0.85, '255, 196, 112'],
  SO_DESK_LAMP_R: [6.5, 9, 2, 0.85, '255, 196, 112'],
};
/** The darkness of full night (SO_DARK_KEYS' deepest): a lamp's bulb is at full strength from here. */
export const SO_DARK_FULL = 0.45;
/** Desk lamps: lit after dusk only when a seat within a tile of them has someone in it. */
export const SO_DESK_LAMP_TYPES: ReadonlySet<string> = new Set(['SO_DESK_LAMP', 'SO_DESK_LAMP_R']);
/**
 * The bright spot of a lit lamp's bulb, under its shade, over the lamp itself (additive): type -> [x, y] in sprite
 * px, radius in px, strength 0..1 at full night, rgb.
 */
export const SO_LAMP_BULBS: Readonly<
  Record<string, readonly [number, number, number, number, string]>
> = {
  SO_DESK_LAMP: [10.5, 5, 3.5, 0.8, '255, 208, 130'],
  SO_DESK_LAMP_R: [5.5, 5, 3.5, 0.8, '255, 208, 130'],
};
/** The tall walls' windows at night: moonlight through each pane, the lit corridor through frosted glass. */
export const SO_FACADE_WINDOW_LIGHT: readonly [number, number, string] = [
  1.8,
  0.4,
  '160, 180, 255',
];
export const SO_FACADE_FROST_LIGHT: readonly [number, number, string] = [2, 0.6, '255, 214, 150'];
/** The reception's feature wall at night: a wall light either side ([x from the end, y], radius, strength, rgb). */
export const SO_LOBBY_WALL_LIGHT: readonly [number, number, number, number, string] = [
  16,
  28,
  2.6,
  0.9,
  '255, 205, 130',
];
/** ... and the strip light along the top of its moss wall: [y, radius, strength, rgb], in the middle. */
export const SO_LOBBY_STRIP_LIGHT: readonly [number, number, number, string] = [
  22,
  3.2,
  0.7,
  '255, 225, 160',
];
/** How much of the night's dark is lifted off a window's glass (the sky stays readable). */
export const SO_GLASS_CLEAR = 0.8;
/** A PC that is on (an agent at work) lights its desk. */
export const SO_PC_LIGHT: readonly [number, number, number, number, string] = [
  8,
  8,
  1.8,
  0.8,
  '150, 230, 255',
];
/** Light map resolution (cells per tile) — blurred up, so light pools are soft. */
export const SO_LIGHT_CELLS_PER_TILE = 4;
/** Furniture drawn flat on the floor (characters stand on it, in front of it). */
export const SO_FLAT_FURNITURE: ReadonlySet<string> = new Set(['SO_TREADMILL', 'SO_YOGA_MAT']);
export const SO_BALL_COLOR = '#ffffff';
export const SO_SHADOW_COLOR = '#000000';
/** Colour strings for the canvas (session-office day and night): rgb from parts, rgba from an 'r, g, b' triple. */
export const soRgb = (r: number, g: number, b: number): string => `rgb(${r}, ${g}, ${b})`;
export const soRgba = (rgb: string, a: number): string => `rgba(${rgb}, ${a.toFixed(3)})`;
export const SO_BLACK_RGB = '0, 0, 0';

// ── Interface font ───────────────────────────────────────────
/**
 * The fonts the page's text can be drawn in (Settings > Font), the first the default; the choice is kept in this
 * browser. The text sizes were tuned for the pixel font, whose glyphs are small for their size: `scale` is the factor
 * that draws them at about the same size in each font.
 */
export const UI_FONTS = [
  {
    key: 'standard',
    label: 'Standard',
    family: "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif",
    scale: 0.72,
  },
  { key: 'pixel', label: 'Pixel', family: "'FS Pixel Sans', sans-serif", scale: 1 },
  {
    key: 'verdana',
    label: 'Verdana (wide)',
    family: "Verdana, 'DejaVu Sans', sans-serif",
    scale: 0.66,
  },
  { key: 'serif', label: 'Serif', family: "Georgia, 'Times New Roman', serif", scale: 0.74 },
  {
    key: 'mono',
    label: 'Monospace',
    family: "Consolas, 'Cascadia Mono', Menlo, monospace",
    scale: 0.7,
  },
] as const;
export const UI_FONT_STORAGE_KEY = 'pixel-agents.uiFont';
/** The Ask box: how many of the latest questions show before "Show earlier"; questions to start with. */
export const SO_ASK_SHOWN_TURNS = 5;
/** A question sent from the page shows at once, until session-office has it (at most this long). */
export const SO_ASK_LOCAL_KEEP_MS = 60_000;
export const SO_ASK_STARTERS_RECEPTION = [
  'Who needs me right now?',
  'What is everyone working on?',
  'What finished today?',
];
export const SO_ASK_STARTERS_SESSION = [
  'What did it find?',
  'Is it finished?',
  'Where are the results?',
];
export const SO_ASK_STARTERS_HANDOVER = ['Give me a short status update', 'What is left to do?'];

/** The session-office cards' themes (index.css .so-card[data-so-theme]); the first is the default. */
export const SO_CARD_THEMES = ['walnut', 'parchment', 'slate'] as const;
export const SO_CARD_THEME_KEY = 'session-office.cardTheme';
export const SO_CARD_THEME_LABELS: Record<(typeof SO_CARD_THEMES)[number], string> = {
  walnut: 'Walnut (dark wood)',
  parchment: 'Parchment (paper)',
  slate: 'Slate (modern)',
};
