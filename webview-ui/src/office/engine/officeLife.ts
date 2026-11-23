/**
 * Office life (session-office branch): what characters do when they are not at
 * work, and visits between them.
 *
 * - Off work, characters mostly stay at their desks: they sit there for
 *   minutes at a time, and each time they get up they do one thing — go over
 *   to a colleague's desk in their office for a chat (the colleague talks back
 *   from its chair), take a break, or take a few steps round their office —
 *   then walk (slowly) straight back and sit down again.
 * - Breaks: at one of the office's activity spots — pool, foosball or
 *   ping-pong (with a partner), darts, pinball, the jukebox, the
 *   treadmill, dumbbells or yoga, the water cooler, the window, a snack. Spots
 *   come from the furniture (see buildSpots); pairs walk over together and
 *   talk. Breaks are in their own office or the shared rooms (break room,
 *   reception, head office), never in someone else's office.
 * - Visits: when one session sends another a message (session-office's
 *   talks), the sender walks over to the receiver, they talk for a while, and
 *   the sender walks back to its desk.
 * - A session that needs the user waits at its desk (it doesn't wander off).
 *
 * Work always wins: a character that becomes active drops its break and goes
 * to its seat (Pixel Agents' own FSM, characters.ts). Session-office's live
 * state decides "active" whenever it is there (officeState.setAgentActive).
 */
import {
  SO_ACTIVITY_CHANCE,
  SO_ACTIVITY_MAX_SEC,
  SO_ACTIVITY_MIN_SEC,
  SO_CHAT_CHANCE,
  SO_CHAT_LINE_MAX_SEC,
  SO_CHAT_LINE_MIN_SEC,
  SO_CHAT_MAX_SEC,
  SO_CHAT_MIN_SEC,
  SO_DESK_REST_MAX_SEC,
  SO_DESK_REST_MIN_SEC,
  SO_IDLE_PAUSE_MAX_SEC,
  SO_IDLE_PAUSE_MIN_SEC,
  SO_IDLE_WALK_SCALE,
  SO_PAIR_CHANCE,
  SO_PUBLIC_SPOT_MAX_DIST,
  SO_PUBLIC_SPOT_WEIGHT,
  SO_STROLL_CHANCE,
  SO_STROLL_RADIUS,
  SO_TALK_FRESH_MS,
  SO_VISIT_TALK_SEC,
  SO_VISIT_WALK_SCALE,
  TYPE_FRAME_DURATION_SEC,
  WALK_FRAME_DURATION_SEC,
  WALK_SPEED_PX_PER_SEC,
  WANDER_PAUSE_MAX_SEC,
  WANDER_PAUSE_MIN_SEC,
} from '../../constants.js';
import { getCatalogEntry } from '../layout/furnitureCatalog.js';
import { findPath, isWalkable } from '../layout/tileMap.js';
import { soAgent, soTalks } from '../sessionOffice.js';
import type {
  Character,
  CharacterLife,
  LifeSpot,
  OfficeLayout,
  Seat,
  TileType as TileTypeVal,
} from '../types.js';
import { CharacterState, Direction, TILE_SIZE } from '../types.js';

/** Things drawn besides characters: the ping-pong ball. World px. */
export interface LifeEffect {
  kind: 'ball';
  x: number;
  y: number;
  lift: number;
}
export let lifeEffects: LifeEffect[] = [];

interface Host {
  layout: OfficeLayout;
  tileMap: TileTypeVal[][];
  blockedTiles: Set<string>;
  seats: Map<string, Seat>;
  characters: Map<number, Character>;
  setAgentActive(id: number, active: boolean): void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const center = (c: number, r: number) => ({
  x: c * TILE_SIZE + TILE_SIZE / 2,
  y: r * TILE_SIZE + TILE_SIZE / 2,
});

function facing(fromCol: number, fromRow: number, toCol: number, toRow: number): Direction {
  const dc = toCol - fromCol;
  const dr = toRow - fromRow;
  if (Math.abs(dc) >= Math.abs(dr)) return dc > 0 ? Direction.RIGHT : Direction.LEFT;
  return dr > 0 ? Direction.DOWN : Direction.UP;
}

/**
 * The office (session-office's group) a tile belongs to, from the layout's Areas: an office's floor is labelled with
 * its name, each desk in it with '<name> · desk <n>'. null: the head office, the reception, the corridor.
 */
export function roomAt(layout: OfficeLayout, col: number, row: number): string | null {
  const label = layout.areaTiles?.[row * layout.cols + col] ?? null;
  if (!label) return null;
  const k = label.lastIndexOf(' · desk ');
  return k > 0 ? label.slice(0, k) : label;
}

const walkTo = (ch: Character, path: Array<{ col: number; row: number }>) => {
  ch.path = path;
  ch.moveProgress = 0;
  ch.state = CharacterState.WALK;
  ch.frame = 0;
  ch.frameTimer = 0;
};

/** The activity spots of a layout, from its furniture. */
export function buildSpots(
  layout: OfficeLayout,
  seats: Map<string, Seat>,
  tileMap: TileTypeVal[][],
  blocked: Set<string>,
): LifeSpot[] {
  const spots: LifeSpot[] = [];
  const typeAt = new Map<string, Array<{ type: string; uid: string }>>();
  const typeOf = new Map<string, string>();
  for (const f of layout.furniture) {
    typeOf.set(f.uid, f.type);
    const e = getCatalogEntry(f.type);
    if (!e) continue;
    for (let dr = 0; dr < e.footprintH; dr++) {
      for (let dc = 0; dc < e.footprintW; dc++) {
        const k = `${f.col + dc},${f.row + dr}`;
        (typeAt.get(k) ?? typeAt.set(k, []).get(k)!).push({ type: f.type, uid: f.uid });
      }
    }
  }
  const free = (c: number, r: number) => isWalkable(c, r, tileMap, blocked);
  const add = (
    s: Omit<LifeSpot, 'key' | 'weight' | 'onFurniture'> & {
      weight?: number;
      onFurniture?: boolean;
    },
  ) => {
    if (!s.onFurniture && !free(s.col, s.row)) return;
    if (spots.some((x) => x.col === s.col && x.row === s.row)) return;
    spots.push({ weight: 1, onFurniture: false, ...s, key: `${s.col},${s.row}` });
  };

  // seats that are not desks: what they face decides what happens there
  for (const seat of seats.values()) {
    const type = typeOf.get(seat.uid.split(':')[0]) ?? '';
    if (!type || type === 'CUSHIONED_BENCH') continue; // a desk's seat
    const d = {
      [Direction.UP]: [0, -1],
      [Direction.DOWN]: [0, 1],
      [Direction.LEFT]: [-1, 0],
      [Direction.RIGHT]: [1, 0],
    }[seat.facingDir];
    const ahead = (n: number) =>
      typeAt.get(`${seat.seatCol + d[0] * n},${seat.seatRow + d[1] * n}`) ?? [];
    const within = (n: number, t: string) => {
      for (let k = 1; k <= n; k++) {
        const hit = ahead(k).find((x) => x.type === t);
        if (hit) return hit;
      }
      return undefined;
    };
    const base = { col: seat.seatCol, row: seat.seatRow, dir: seat.facingDir, onFurniture: true };
    const tv = within(3, 'SO_TV');
    const bigTv = within(3, 'SO_BIG_TV');
    const chess = within(2, 'SO_CHESS');
    const board = within(2, 'SO_BOARDGAME');
    const fire = within(3, 'SO_FIREPLACE');
    const bar = within(2, 'SO_COFFEE_BAR');
    const coffee = within(2, 'COFFEE_TABLE');
    const table = within(2, 'TABLE_FRONT') ?? within(2, 'SMALL_TABLE_FRONT');
    if (tv)
      add({
        ...base,
        pose: 'sitType',
        label: 'Playing video games',
        group: `tv:${tv.uid}`,
        solo: true,
        weight: 1.6,
      });
    else if (bigTv)
      add({
        ...base,
        pose: 'sit',
        label: 'Watching TV',
        group: `bigtv:${bigTv.uid}`,
        solo: true,
        chatty: true,
        weight: 1.2,
      });
    else if (chess)
      add({
        ...base,
        pose: 'sitRead',
        label: 'Playing chess',
        group: `chess:${chess.uid}`,
        solo: false,
        weight: 2,
      });
    else if (board)
      add({
        ...base,
        pose: 'sitRead',
        label: 'Playing a board game',
        group: `board:${board.uid}`,
        solo: false,
        weight: 2,
      });
    else if (fire)
      add({
        ...base,
        pose: 'sit',
        label: 'Relaxing by the fire',
        group: `fire:${fire.uid}`,
        solo: true,
        soloPose: 'sitRead',
        soloLabel: 'Reading by the fire',
        chatty: true,
        weight: 1.4,
      });
    else if (bar)
      add({
        ...base,
        pose: 'sit',
        label: 'Having a coffee at the bar',
        group: `bar:${bar.uid}`,
        solo: true,
        chatty: true,
        weight: 1.3,
      });
    else if (coffee)
      add({
        ...base,
        pose: 'sit',
        label: 'Chatting on the sofa',
        group: `sofa:${coffee.uid}`,
        solo: true,
        soloPose: 'sitRead',
        soloLabel: 'Reading on the sofa',
        chatty: true,
        weight: 1.2,
      });
    else if (table)
      add({
        ...base,
        pose: 'sit',
        label: 'Chatting over coffee',
        group: `table:${table.uid}:${seat.seatRow}`,
        solo: true,
        soloPose: 'sitRead',
        soloLabel: 'Reading at the table',
        chatty: true,
        weight: 0.6,
      });
  }

  // things to do standing up
  for (const f of layout.furniture) {
    const e = getCatalogEntry(f.type);
    if (!e) continue;
    const c = f.col;
    const r = f.row;
    switch (f.type) {
      case 'SO_ARCADE':
        add({
          col: c,
          row: r + 2,
          dir: Direction.UP,
          pose: 'play',
          label: 'Playing arcade games',
          solo: true,
          weight: 1.6,
        });
        break;
      case 'SO_TREADMILL':
        add({
          col: c,
          row: r + 1,
          dir: Direction.UP,
          pose: 'run',
          label: 'Running on the treadmill',
          solo: true,
          weight: 1.3,
        });
        break;
      case 'SO_DUMBBELLS':
        add({
          col: c,
          row: r + 1,
          dir: Direction.UP,
          pose: 'lift',
          label: 'Lifting weights',
          solo: true,
          weight: 1.1,
        });
        break;
      case 'SO_YOGA_MAT':
        add({
          col: c,
          row: r + 1,
          dir: Direction.DOWN,
          pose: 'stretch',
          label: 'Doing yoga',
          solo: true,
          weight: 1,
        });
        break;
      case 'SO_VENDING':
        add({
          col: c,
          row: r + 2,
          dir: Direction.UP,
          pose: 'stand',
          label: 'Getting a snack',
          solo: true,
          weight: 0.6,
        });
        break;
      case 'SO_WATER_COOLER': {
        const side = free(c + 1, r + 2) ? 1 : -1;
        const g = `cooler:${f.uid}`;
        add({
          col: c,
          row: r + 2,
          dir: side > 0 ? Direction.RIGHT : Direction.LEFT,
          soloDir: Direction.UP,
          pose: 'stand',
          label: 'Chatting by the water cooler',
          soloLabel: 'Getting some water',
          group: g,
          solo: true,
          chatty: true,
          weight: 1.4,
        });
        add({
          col: c + side,
          row: r + 2,
          dir: side > 0 ? Direction.LEFT : Direction.RIGHT,
          pose: 'stand',
          label: 'Chatting by the water cooler',
          group: g,
          solo: false,
          chatty: true,
          weight: 1.4,
        });
        break;
      }
      // session-office branch: the break room's games and the lounge's fireplace
      case 'SO_POOL_TABLE': {
        const g = `pool:${f.uid}`;
        add({
          col: c - 1,
          row: r + 1,
          dir: Direction.RIGHT,
          pose: 'play',
          label: 'Playing pool',
          group: g,
          solo: false,
          weight: 2,
        });
        add({
          col: c + 3,
          row: r,
          dir: Direction.LEFT,
          pose: 'play',
          label: 'Playing pool',
          group: g,
          solo: false,
          weight: 2,
        });
        break;
      }
      case 'SO_FOOSBALL': {
        const g = `foosball:${f.uid}`;
        add({
          col: c - 1,
          row: r + 1,
          dir: Direction.RIGHT,
          pose: 'play',
          label: 'Playing foosball',
          group: g,
          solo: false,
          weight: 2,
        });
        add({
          col: c + 2,
          row: r + 1,
          dir: Direction.LEFT,
          pose: 'play',
          label: 'Playing foosball',
          group: g,
          solo: false,
          weight: 2,
        });
        break;
      }
      case 'SO_DARTBOARD':
        for (const dc of [0, -1])
          add({
            col: c + dc,
            row: r + 4,
            dir: Direction.UP,
            pose: 'play',
            label: 'Playing darts',
            group: `darts:${f.uid}`,
            solo: true,
            chatty: true,
            weight: 1.1,
          });
        break;
      case 'SO_PINBALL':
        add({
          col: c,
          row: r + 2,
          dir: Direction.UP,
          pose: 'play',
          label: 'Playing pinball',
          solo: true,
          weight: 1.4,
        });
        break;
      case 'SO_JUKEBOX':
        add({
          col: c,
          row: r + 2,
          dir: Direction.UP,
          pose: 'stand',
          label: 'Picking a song',
          solo: true,
          weight: 0.6,
        });
        break;
      case 'SO_FIREPLACE':
        add({
          col: c + 1,
          row: r + 3,
          dir: Direction.UP,
          pose: 'stand',
          label: 'Warming up by the fire',
          solo: true,
          weight: 0.8,
        });
        break;
      case 'SO_PIANO':
        add({
          col: c + 1,
          row: r + 2,
          dir: Direction.UP,
          pose: 'play',
          label: 'Playing the piano',
          solo: true,
          weight: 0.8,
        });
        break;
      case 'SO_FOUNTAIN':
        for (const dc of [0, 1])
          add({
            col: c + dc,
            row: r + 2,
            dir: Direction.UP,
            pose: 'stand',
            label: 'Admiring the fountain',
            group: `fountain:${f.uid}`,
            solo: true,
            chatty: true,
            weight: 0.7,
          });
        break;
      case 'SO_AQUARIUM':
        for (const dc of [0, 1])
          add({
            col: c + dc,
            row: r + 2,
            dir: Direction.UP,
            pose: 'stand',
            label: 'Watching the fish',
            group: `aq:${f.uid}`,
            solo: true,
            weight: 0.9,
          });
        break;
      case 'SO_PINGPONG': {
        const g = `pp:${f.uid}`;
        add({
          col: c - 1,
          row: r + 1,
          dir: Direction.RIGHT,
          pose: 'play',
          label: 'Playing ping-pong',
          group: g,
          solo: false,
          weight: 2,
        });
        add({
          col: c + 3,
          row: r + 1,
          dir: Direction.LEFT,
          pose: 'play',
          label: 'Playing ping-pong',
          group: g,
          solo: false,
          weight: 2,
        });
        break;
      }
      case 'SO_WINDOW':
        add({
          col: c + (Math.random() < 0.5 ? 0 : 1),
          row: r + 2,
          dir: Direction.UP,
          pose: 'stand',
          label: 'Looking out the window',
          solo: true,
          weight: 0.5,
        });
        break;
      default:
        // a tall wall's long window: a few places along it to stand and look at the view (past the ledge under it)
        if (/^SO_FACADE_win_\d+$/.test(f.type)) {
          for (let dc = 1; dc < e.footprintW - 1; dc += 3) {
            const row = [0, 1, 2].map((k) => r + e.footprintH + k).find((rr) => free(c + dc, rr));
            if (row !== undefined)
              add({
                col: c + dc,
                row,
                dir: Direction.UP,
                pose: 'stand',
                label: 'Looking out the window',
                solo: true,
                weight: 0.8,
              });
          }
        }
        break;
      case 'BOOKSHELF':
      case 'DOUBLE_BOOKSHELF':
        add({
          col: c,
          row: r + e.footprintH,
          dir: Direction.UP,
          pose: 'stand',
          label: 'Browsing the books',
          solo: true,
          weight: 0.4,
        });
        break;
      case 'WHITEBOARD':
        add({
          col: c + 1,
          row: r + e.footprintH,
          dir: Direction.UP,
          pose: 'play',
          label: 'Sketching on the whiteboard',
          solo: true,
          weight: 0.4,
        });
        break;
      case 'SO_CABINET_GAMES': {
        const below = free(c, r + 2);
        add({
          col: c,
          row: below ? r + 2 : r - 1,
          dir: below ? Direction.UP : Direction.DOWN,
          pose: 'stand',
          label: 'Picking a board game',
          solo: true,
          weight: 0.4,
        });
        break;
      }
      case 'SMALL_TABLE_SIDE':
        for (const dc of [1, -1]) {
          if (free(c + dc, r + 1)) {
            add({
              col: c + dc,
              row: r + 1,
              dir: dc > 0 ? Direction.LEFT : Direction.RIGHT,
              pose: 'stand',
              label: 'Making coffee',
              solo: true,
              weight: 0.8,
            });
            break;
          }
        }
        break;
    }
  }
  return spots;
}

// A read-only look at what everyone is doing, for the browser console: __sessionOfficeLife()
let debugHost: Host | null = null;
let debugSpots: LifeSpot[] = [];
(globalThis as { __sessionOfficeLife?: () => unknown }).__sessionOfficeLife = () => ({
  spots: debugSpots.map((s) => `${s.label} @${s.key}${s.group ? ` [${s.group}]` : ''}`),
  characters: debugHost
    ? [...debugHost.characters.values()].map((c) => ({
        name: c.directoryName,
        sub: c.isSubagent,
        active: c.isActive,
        state: c.state,
        tile: `${c.tileCol},${c.tileRow}`,
        dir: c.dir,
        seatTimer: Math.round(c.seatTimer),
        life: c.life
          ? `${c.life.kind}/${c.life.phase}: ${c.life.label} (${Math.round(c.life.timer)}s)`
          : null,
        so: soAgent(c.directoryName)?.state ?? null,
      }))
    : [],
});

/** Step the office forward by hand (the page's frame loop pauses while it is hidden): __sessionOfficeStep(30) */
(globalThis as { __sessionOfficeStep?: (sec: number) => void }).__sessionOfficeStep = (
  sec: number,
) => {
  const os = debugHost as unknown as { update?: (dt: number) => void } | null;
  for (let t = 0; os?.update && t < sec; t += 0.05) os.update(0.05);
};

export class OfficeLife {
  private spots: LifeSpot[] = [];
  private spotsFor: OfficeLayout | null = null;
  private taken = new Map<string, number>();
  private seenTalks = new Set<string>();
  private talksPrimed = false;
  private clock = 0;

  /** Called each frame before the characters move. Returns the ids this module moved itself (skip their FSM). */
  update(host: Host, dt: number): Set<number> {
    this.clock += dt;
    if (this.spotsFor !== host.layout) {
      this.spots = buildSpots(host.layout, host.seats, host.tileMap, host.blockedTiles);
      this.spotsFor = host.layout;
      for (const ch of host.characters.values()) if (ch.life) this.end(host, ch);
      this.taken.clear();
    }
    this.startVisits(host);
    const driven = new Set<number>();
    const effects: LifeEffect[] = [];
    for (const ch of host.characters.values()) {
      if (ch.isSubagent || ch.matrixEffect) continue;
      const so = soAgent(ch.directoryName);
      // session-office's live state decides "at work" (setAgentActive applies it)
      if (so && ch.isActive !== (so.state === 'working'))
        host.setAgentActive(ch.id, so.state === 'working');
      if (!so) {
        // the bridge is gone: Pixel Agents' own pace and wandering again
        ch.walkScale = 1;
        if (ch.wanderTimer > 1e8) ch.wanderTimer = rand(WANDER_PAUSE_MIN_SEC, WANDER_PAUSE_MAX_SEC);
      }
      const life = ch.life;
      if (life) {
        const over =
          ((life.kind === 'break' || life.kind === 'host') && ch.isActive) ||
          (life.kind === 'deskWait' && (ch.isActive || so?.state !== 'needsYou'));
        if (over) this.end(host, ch);
      }
      if (!ch.life && so?.state === 'needsYou' && !ch.isActive && ch.seatId)
        this.startDeskWait(host, ch);
      if (so) {
        // off work it takes it easy: a slow walk, a sit at the desk for a minute or so (also right after a turn ends,
        // rather than Pixel Agents' jump up, or its 2-4 min), and this module, not Pixel Agents' wandering across
        // the whole office, decides what it does next
        ch.walkScale = ch.isActive
          ? 1
          : ch.life?.kind === 'visit' && !ch.life.social
            ? SO_VISIT_WALK_SCALE
            : SO_IDLE_WALK_SCALE;
        // a long sit each time it sits down off work: when a turn ends at the desk, or it comes back to it (replacing
        // Pixel Agents' own rest, and setAgentActive's "turn just ended" -1)
        if (ch.isActive || ch.state !== CharacterState.TYPE) ch.deskRest = false;
        else if (!ch.life && !ch.deskRest) {
          ch.seatTimer = rand(SO_DESK_REST_MIN_SEC, SO_DESK_REST_MAX_SEC);
          ch.deskRest = true;
        }
        if (!ch.life && !ch.isActive && ch.state === CharacterState.IDLE) {
          ch.wanderTimer = 1e9;
          ch.idlePause = (ch.idlePause ?? rand(SO_IDLE_PAUSE_MIN_SEC, SO_IDLE_PAUSE_MAX_SEC)) - dt;
          if (ch.idlePause <= 0) {
            ch.idlePause = undefined;
            this.idleStep(host, ch);
          }
        } else if (ch.state !== CharacterState.IDLE) ch.idlePause = undefined;
      }
      if (ch.life) {
        this.drive(host, ch, dt);
        driven.add(ch.id);
      } else ch.bobPx = 0;
      if (ch.chatTimer && ch.chatTimer > 0) ch.chatTimer -= dt;
    }
    // ping-pong: a ball between two players at it
    for (const ch of host.characters.values()) {
      const l = ch.life;
      if (
        !l ||
        l.kind !== 'break' ||
        l.phase !== 'do' ||
        !l.spot?.group?.startsWith('pp:') ||
        l.spot.dir !== Direction.RIGHT
      )
        continue;
      const other = l.partner !== undefined ? host.characters.get(l.partner) : undefined;
      if (!other?.life || other.life.phase !== 'do') continue;
      const t = (this.clock * 0.9) % 2;
      const p = t < 1 ? t : 2 - t;
      effects.push({
        kind: 'ball',
        x: ch.x + 6 + (other.x - ch.x - 12) * p,
        y: ch.y - 4,
        lift: Math.sin(p * Math.PI) * 6 + 2,
      });
    }
    lifeEffects = effects;
    debugHost = host;
    debugSpots = this.spots;
    return driven;
  }

  /** The label line for a character on a break or visit, if any. */
  labelOf(ch: Character): string | null {
    return ch.life ? ch.life.label : null;
  }

  // ── starting things ────────────────────────────────────────────

  private pathTo(
    host: Host,
    ch: Character,
    col: number,
    row: number,
    unblock: boolean,
  ): Array<{ col: number; row: number }> | null {
    if (ch.tileCol === col && ch.tileRow === row) return [];
    const key = `${col},${row}`;
    const was = host.blockedTiles.has(key);
    if (unblock && was) host.blockedTiles.delete(key);
    const own = ch.seatId ? host.seats.get(ch.seatId) : undefined;
    const ownKey = own ? `${own.seatCol},${own.seatRow}` : null;
    const ownWas = ownKey ? host.blockedTiles.has(ownKey) : false;
    if (ownKey && ownWas) host.blockedTiles.delete(ownKey); // its own chair is never in its way
    const path = findPath(ch.tileCol, ch.tileRow, col, row, host.tileMap, host.blockedTiles);
    if (ownKey && ownWas) host.blockedTiles.add(ownKey);
    if (unblock && was) host.blockedTiles.add(key);
    return path.length > 0 ? path : null;
  }

  private begin(
    ch: Character,
    life: CharacterLife,
    path: Array<{ col: number; row: number }>,
  ): void {
    ch.life = life;
    ch.path = path;
    ch.moveProgress = 0;
    ch.state = path.length ? CharacterState.WALK : CharacterState.IDLE;
    ch.frame = 0;
    ch.frameTimer = 0;
  }

  private idleFree(ch: Character): boolean {
    const so = soAgent(ch.directoryName);
    return (
      !ch.isSubagent &&
      !ch.matrixEffect &&
      !ch.isActive &&
      !ch.life &&
      so?.state !== 'needsYou' &&
      ch.state !== CharacterState.WALK
    );
  }

  /** The office a character belongs to: where its desk is. */
  private homeOf(host: Host, ch: Character): string | null {
    const seat = ch.seatId ? host.seats.get(ch.seatId) : undefined;
    return seat
      ? roomAt(host.layout, seat.seatCol, seat.seatRow)
      : roomAt(host.layout, ch.tileCol, ch.tileRow);
  }

  /**
   * Off work, after a pause standing: away from its desk (back from a break, a chat or a stroll), it walks back to it;
   * just up from it, it does one thing (a chat at a colleague's desk, a break, a few steps round its office) or sits
   * back down.
   */
  private idleStep(host: Host, ch: Character): void {
    const seat = ch.seatId ? host.seats.get(ch.seatId) : undefined;
    const atSeat = !!seat && ch.tileCol === seat.seatCol && ch.tileRow === seat.seatRow;
    if (seat && !atSeat) {
      const path = this.pathTo(host, ch, seat.seatCol, seat.seatRow, true);
      if (path && path.length) {
        walkTo(ch, path); // Pixel Agents' FSM sits it down when it gets there
        return;
      }
    }
    if (Math.random() < SO_CHAT_CHANCE && this.startChat(host, ch)) return;
    if (Math.random() < SO_ACTIVITY_CHANCE && this.startBreak(host, ch)) return;
    if (seat && atSeat && Math.random() >= SO_STROLL_CHANCE) {
      // just a stretch: sits back down (update() gives it another long sit)
      ch.state = CharacterState.TYPE;
      ch.dir = seat.facingDir;
      ch.frame = 0;
      ch.frameTimer = 0;
      return;
    }
    const home = this.homeOf(host, ch);
    const spots: Array<{ col: number; row: number }> = [];
    const R = SO_STROLL_RADIUS;
    for (let r = ch.tileRow - R; r <= ch.tileRow + R; r++) {
      for (let c = ch.tileCol - R; c <= ch.tileCol + R; c++) {
        const d = Math.abs(c - ch.tileCol) + Math.abs(r - ch.tileRow);
        if (
          d < 2 ||
          d > R ||
          !isWalkable(c, r, host.tileMap, host.blockedTiles) ||
          roomAt(host.layout, c, r) !== home
        )
          continue;
        if (
          [...host.characters.values()].some(
            (o) => o.id !== ch.id && o.tileCol === c && o.tileRow === r,
          )
        )
          continue;
        spots.push({ col: c, row: r });
      }
    }
    for (let tries = 0; tries < 3 && spots.length; tries++) {
      const t = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
      const path = this.pathTo(host, ch, t.col, t.row, false);
      if (path && path.length && path.length <= R * 2) {
        walkTo(ch, path);
        ch.wanderCount++;
        return;
      }
    }
  }

  /**
   * A chat with someone else from its office who is idle too: it walks over to them (at their desk, as a rule, where
   * they talk back from their chair) and goes back to its own desk after.
   */
  private startChat(host: Host, ch: Character): boolean {
    const home = this.homeOf(host, ch);
    if (home === null) return false;
    const mates = [...host.characters.values()].filter(
      (o) => o.id !== ch.id && this.idleFree(o) && this.homeOf(host, o) === home,
    );
    if (!mates.length) return false;
    const mate = mates[Math.floor(Math.random() * mates.length)];
    return this.visit(host, ch, mate, {
      label: `Chatting with ${mate.directoryName ?? 'a colleague'}`,
      hostLabel: `Chatting with ${ch.directoryName ?? 'a colleague'}`,
      timer: rand(SO_CHAT_MIN_SEC, SO_CHAT_MAX_SEC),
      social: true,
      room: home,
    });
  }

  /**
   * `from` walks to a free tile next to `to` (nearest the visitor; within `room` if given) and they talk there for
   * `timer` seconds. False when there is no way there.
   */
  private visit(
    host: Host,
    from: Character,
    to: Character,
    opts: { label: string; hostLabel: string; timer: number; social: boolean; room?: string },
  ): boolean {
    const near: Array<{ col: number; row: number; d: number }> = [];
    for (let r = to.tileRow - 2; r <= to.tileRow + 2; r++) {
      for (let c = to.tileCol - 2; c <= to.tileCol + 2; c++) {
        if (
          (c === to.tileCol && r === to.tileRow) ||
          !isWalkable(c, r, host.tileMap, host.blockedTiles) ||
          (opts.room !== undefined && roomAt(host.layout, c, r) !== opts.room) ||
          this.taken.has(`${c},${r}`)
        )
          continue;
        if (
          [...host.characters.values()].some(
            (o) => o.id !== from.id && o.tileCol === c && o.tileRow === r,
          )
        )
          continue;
        const ring = Math.max(Math.abs(c - to.tileCol), Math.abs(r - to.tileRow));
        near.push({
          col: c,
          row: r,
          d: ring * 100 + Math.abs(c - from.tileCol) + Math.abs(r - from.tileRow),
        });
      }
    }
    near.sort((a, b) => a.d - b.d);
    for (const spot of near) {
      const path = this.pathTo(host, from, spot.col, spot.row, false);
      if (path === null) continue;
      if (from.life) this.end(host, from);
      this.begin(
        from,
        {
          kind: 'visit',
          phase: 'go',
          timer: opts.timer,
          label: opts.label,
          hostLabel: opts.hostLabel,
          social: opts.social,
          pose: 'stand',
          dir: facing(spot.col, spot.row, to.tileCol, to.tileRow),
          target: to.id,
          chatty: true,
          chatClock: 0.3,
        },
        path,
      );
      return true;
    }
    return false;
  }

  private startBreak(host: Host, ch: Character): boolean {
    const home = this.homeOf(host, ch);
    const dist = (s: LifeSpot) => Math.abs(s.col - ch.tileCol) + Math.abs(s.row - ch.tileRow);
    // breaks in its own office or the shared rooms (the nearer the likelier); never in another office
    const near = (s: LifeSpot) => {
      const room = roomAt(host.layout, s.col, s.row);
      return room === home || (room === null && dist(s) <= SO_PUBLIC_SPOT_MAX_DIST);
    };
    const weightOf = (s: LifeSpot) =>
      roomAt(host.layout, s.col, s.row) === home ? s.weight : s.weight * SO_PUBLIC_SPOT_WEIGHT;
    const free = this.spots.filter((s) => !this.taken.has(s.key) && near(s));
    if (!free.length) return false;
    // with a partner? Someone else idle from the same office, and a group with two free spots
    const partners = [...host.characters.values()].filter(
      (o) => o.id !== ch.id && this.idleFree(o) && this.homeOf(host, o) === home,
    );
    if (partners.length && Math.random() < SO_PAIR_CHANCE) {
      const groups = new Map<string, LifeSpot[]>();
      for (const s of free)
        if (s.group) (groups.get(s.group) ?? groups.set(s.group, []).get(s.group)!).push(s);
      const pairs = [...groups.values()].filter((g) => g.length >= 2);
      pairs.sort((a, b) => dist(a[0]) / weightOf(a[0]) - dist(b[0]) / weightOf(b[0]) + rand(-6, 6));
      for (const g of pairs) {
        const [a, b] = dist(g[0]) <= dist(g[1]) ? [g[0], g[1]] : [g[1], g[0]];
        const mate = partners.sort(
          (x, y) =>
            Math.abs(x.tileCol - b.col) +
            Math.abs(x.tileRow - b.row) -
            (Math.abs(y.tileCol - b.col) + Math.abs(y.tileRow - b.row)),
        )[0];
        const pa = this.pathTo(host, ch, a.col, a.row, a.onFurniture);
        const pb = this.pathTo(host, mate, b.col, b.row, b.onFurniture);
        if (!pa || !pb) continue;
        const timer = rand(SO_ACTIVITY_MIN_SEC, SO_ACTIVITY_MAX_SEC);
        this.taken.set(a.key, ch.id);
        this.taken.set(b.key, mate.id);
        this.begin(
          ch,
          {
            kind: 'break',
            phase: 'go',
            timer,
            label: a.label,
            pose: a.pose,
            dir: a.dir,
            spot: a,
            partner: mate.id,
            chatty: a.chatty,
            chatClock: rand(0.5, 2),
          },
          pa,
        );
        this.begin(
          mate,
          {
            kind: 'break',
            phase: 'go',
            timer,
            label: b.label,
            pose: b.pose,
            dir: b.dir,
            spot: b,
            partner: ch.id,
            chatty: b.chatty,
            chatClock: rand(1.5, 3),
          },
          pb,
        );
        return true;
      }
    }
    // alone
    const solos = free.filter((s) => s.solo);
    for (let tries = 0; tries < 4 && solos.length; tries++) {
      const total = solos.reduce((sum, s) => sum + weightOf(s) / (1 + dist(s) / 8), 0);
      let x = Math.random() * total;
      let pick = solos[solos.length - 1];
      for (const s of solos)
        if ((x -= weightOf(s) / (1 + dist(s) / 8)) < 0) {
          pick = s;
          break;
        }
      solos.splice(solos.indexOf(pick), 1);
      const path = this.pathTo(host, ch, pick.col, pick.row, pick.onFurniture);
      if (!path) continue;
      this.taken.set(pick.key, ch.id);
      this.begin(
        ch,
        {
          kind: 'break',
          phase: 'go',
          timer: rand(SO_ACTIVITY_MIN_SEC, SO_ACTIVITY_MAX_SEC),
          label: pick.soloLabel ?? pick.label,
          pose: pick.soloPose ?? pick.pose,
          dir: pick.soloDir ?? pick.dir,
          spot: pick,
        },
        path,
      );
      return true;
    }
    return false;
  }

  private startDeskWait(host: Host, ch: Character): void {
    const seat = ch.seatId ? host.seats.get(ch.seatId) : undefined;
    if (!seat) return;
    const path = this.pathTo(host, ch, seat.seatCol, seat.seatRow, true);
    if (path === null) return;
    this.begin(
      ch,
      {
        kind: 'deskWait',
        phase: 'go',
        timer: Infinity,
        label: 'Needs you',
        pose: 'sit',
        dir: seat.facingDir,
      },
      path,
    );
  }

  /** New messages between sessions: the sender walks over to the receiver. */
  private startVisits(host: Host): void {
    const talks = soTalks();
    const now = Date.now();
    if (!this.talksPrimed) {
      // history at page load (or before the bridge was seen) is not shown again
      for (const t of talks) if (now - t.at > SO_TALK_FRESH_MS) this.seenTalks.add(t.id);
      this.talksPrimed = talks.length > 0 || this.clock > 5;
    }
    for (const t of talks) {
      if (this.seenTalks.has(t.id)) continue;
      this.seenTalks.add(t.id);
      if (now - t.at > SO_TALK_FRESH_MS) continue;
      const byName = (n: string) =>
        [...host.characters.values()].find((c) => !c.isSubagent && c.directoryName === n);
      const from = byName(t.from);
      const to = byName(t.to);
      // (a message wins over a chat it was on its way to)
      if (!from || !to || (from.life?.kind === 'visit' && !from.life.social) || from.matrixEffect)
        continue;
      const name = to.directoryName ?? 'a colleague';
      this.visit(host, from, to, {
        label: `Talking to ${name}`,
        hostLabel: `Talking to ${from.directoryName ?? 'a colleague'}`,
        timer: SO_VISIT_TALK_SEC,
        social: false,
      });
    }
  }

  // ── doing things ───────────────────────────────────────────────

  private drive(host: Host, ch: Character, dt: number): void {
    const life = ch.life!;
    ch.frameTimer += dt;
    if (life.phase === 'go') {
      if (ch.path.length === 0) {
        const c = center(ch.tileCol, ch.tileRow);
        ch.x = c.x;
        ch.y = c.y;
        this.arrive(host, ch);
        return;
      }
      ch.state = CharacterState.WALK;
      const step = WALK_FRAME_DURATION_SEC / (ch.walkScale ?? 1);
      if (ch.frameTimer >= step) {
        ch.frameTimer -= step;
        ch.frame = (ch.frame + 1) % 4;
      }
      const next = ch.path[0];
      ch.dir = facing(ch.tileCol, ch.tileRow, next.col, next.row);
      ch.moveProgress += ((WALK_SPEED_PX_PER_SEC * (ch.walkScale ?? 1)) / TILE_SIZE) * dt;
      const a = center(ch.tileCol, ch.tileRow);
      const b = center(next.col, next.row);
      const t = Math.min(ch.moveProgress, 1);
      ch.x = a.x + (b.x - a.x) * t;
      ch.y = a.y + (b.y - a.y) * t;
      if (ch.moveProgress >= 1) {
        ch.tileCol = next.col;
        ch.tileRow = next.row;
        ch.x = b.x;
        ch.y = b.y;
        ch.path.shift();
        ch.moveProgress = 0;
      }
      return;
    }
    // 'do' (someone talking from its chair keeps facing its desk)
    if (life.kind === 'visit' || (life.kind === 'host' && life.pose !== 'sit')) {
      const other = host.characters.get(life.kind === 'visit' ? life.target! : life.partner!);
      if (other) ch.dir = facing(ch.tileCol, ch.tileRow, other.tileCol, other.tileRow);
    }
    this.animate(ch, life, dt);
    if (life.chatty) {
      life.chatClock = (life.chatClock ?? 0) - dt;
      if (life.chatClock <= 0) {
        // take turns: talk unless the other one is talking
        const other = host.characters.get(
          life.kind === 'visit' ? life.target! : (life.partner ?? NaN),
        );
        if (!other || !(other.chatTimer && other.chatTimer > 0))
          ch.chatTimer = rand(SO_CHAT_LINE_MIN_SEC, SO_CHAT_LINE_MAX_SEC);
        life.chatClock = rand(SO_CHAT_LINE_MAX_SEC, SO_CHAT_LINE_MAX_SEC * 2);
      }
    }
    life.timer -= dt;
    if (life.timer <= 0) {
      const partner = life.partner !== undefined ? host.characters.get(life.partner) : undefined;
      this.end(host, ch);
      if (partner?.life && partner.life.partner === ch.id) this.end(host, partner);
    }
  }

  private arrive(host: Host, ch: Character): void {
    const life = ch.life!;
    life.phase = 'do';
    ch.dir = life.dir;
    ch.frame = 0;
    ch.frameTimer = 0;
    if (life.kind === 'visit') {
      const to = host.characters.get(life.target!);
      if (to) {
        ch.dir = facing(ch.tileCol, ch.tileRow, to.tileCol, to.tileRow);
        // someone idle stops to talk: standing, where it is; sitting at its desk, from its chair (facing the desk,
        // and staying sat after). Someone at work or at a game talks from there.
        if (!to.life && !to.isActive) {
          const seated = to.state === CharacterState.TYPE;
          to.path = [];
          to.moveProgress = 0;
          const c = center(to.tileCol, to.tileRow);
          to.x = c.x;
          to.y = c.y;
          to.life = {
            kind: 'host',
            phase: 'do',
            timer: life.timer,
            label: life.hostLabel ?? `Talking to ${ch.directoryName ?? 'a colleague'}`,
            pose: seated ? 'sit' : 'stand',
            dir: seated ? to.dir : facing(to.tileCol, to.tileRow, ch.tileCol, ch.tileRow),
            partner: ch.id,
            chatty: true,
            chatClock: 1.2,
          };
          to.state = seated ? CharacterState.TYPE : CharacterState.IDLE;
        } else if (to.life) {
          to.chatTimer = 1.5;
        }
        life.partner = to.id;
      }
    }
  }

  private animate(ch: Character, life: CharacterLife, dt: number): void {
    const t = this.clock + ch.id * 0.37;
    ch.bobPx = 0;
    switch (life.pose) {
      case 'sit':
        ch.state = CharacterState.TYPE;
        ch.frame = 0;
        break;
      case 'sitType':
      case 'sitRead':
        ch.state = CharacterState.TYPE;
        if (ch.frameTimer >= TYPE_FRAME_DURATION_SEC * (life.pose === 'sitRead' ? 3 : 1)) {
          ch.frameTimer = 0;
          ch.frame = (ch.frame + 1) % 2;
        }
        break;
      case 'run':
        ch.state = CharacterState.WALK;
        if (ch.frameTimer >= WALK_FRAME_DURATION_SEC * 0.7) {
          ch.frameTimer = 0;
          ch.frame = (ch.frame + 1) % 4;
        }
        ch.bobPx = Math.round(Math.abs(Math.sin(t * 9))) * -1;
        break;
      case 'lift':
        ch.state = CharacterState.IDLE;
        ch.bobPx = Math.sin(t * 3.2) > 0.2 ? -1 : 0;
        break;
      case 'stretch':
        ch.state = CharacterState.IDLE;
        ch.bobPx = Math.sin(t * 1.4) > 0 ? 2 : 0;
        ch.dir = Math.sin(t * 0.7) > 0.6 ? Direction.UP : life.dir;
        break;
      case 'play':
        ch.state = CharacterState.IDLE;
        ch.bobPx = Math.sin(t * 6) > 0.5 ? -1 : 0;
        break;
      default:
        ch.state = CharacterState.IDLE;
    }
    void dt;
  }

  private end(host: Host, ch: Character): void {
    const life = ch.life;
    if (!life) return;
    if (life.spot && this.taken.get(life.spot.key) === ch.id) this.taken.delete(life.spot.key);
    ch.life = null;
    if (life.kind === 'visit' && life.partner !== undefined) {
      const host2 = host.characters.get(life.partner);
      if (host2?.life?.kind === 'host' && host2.life.partner === ch.id) this.end(host, host2);
    }
    ch.bobPx = 0;
    ch.chatTimer = 0;
    ch.path = [];
    ch.moveProgress = 0;
    // stand up where it is; Pixel Agents' FSM takes it from here (to its desk if at work)
    const c = center(ch.tileCol, ch.tileRow);
    ch.x = c.x;
    ch.y = c.y;
    const seat = ch.seatId ? host.seats.get(ch.seatId) : undefined;
    const atOwnSeat = !!seat && seat.seatCol === ch.tileCol && seat.seatRow === ch.tileRow;
    ch.state = atOwnSeat ? CharacterState.TYPE : CharacterState.IDLE;
    if (atOwnSeat && seat) ch.dir = seat.facingDir;
    // talked to at its desk: it sits on for the rest of its sit; otherwise a fresh one when it is back at its desk
    if (!(atOwnSeat && life.kind === 'host')) {
      ch.seatTimer = 0;
      ch.deskRest = false;
    }
    ch.wanderTimer = rand(WANDER_PAUSE_MIN_SEC, WANDER_PAUSE_MAX_SEC);
    ch.idlePause = rand(SO_IDLE_PAUSE_MIN_SEC, SO_IDLE_PAUSE_MAX_SEC);
  }
}
