/**
 * session-office extras: what the session-office bridge knows about each
 * character beyond Pixel Agents' own tool tracking, polled from the server
 * (`/api/session-office`, standalone only). Keyed by the character's
 * directoryName (the folder its transcript lives in, which session-office names
 * after the session).
 *
 * - state: authoritative working / needs-you / done. The bridge reads it from
 *   the desktop app's live session record, which (unlike an SSH session's
 *   transcript copy) never lags behind.
 * - summary: the short, general label line ("Port the models", "Running tests").
 * - the rest fills the card shown while the mouse is over the character.
 * - talks: messages one session sent another (the sender walks over).
 *
 * No snapshot (plain Pixel Agents) or a stale one (the bridge stopped) means
 * every consumer falls back to Pixel Agents' own behaviour.
 */
import {
  SO_ASK_RECEPTION,
  SO_POLL_INTERVAL_MS,
  SO_READ_FONT_KEY,
  SO_READ_FONT_MAX_PX,
  SO_READ_FONT_MIN_PX,
  SO_READ_FONT_PX,
  SO_REPLIES_REFRESH_MS,
  SO_STALE_AFTER_MS,
} from '../constants.js';

/** The server token this page was opened with (as transport/serverToken.ts reads it; this module also runs under Node). */
function pageToken(): string | null {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  try {
    return new URLSearchParams(search).get('token');
  } catch {
    return null;
  }
}

export type SoState = 'working' | 'needsYou' | 'review' | 'done' | 'idle';

export interface SoPlanStep {
  text: string;
  status: string;
}

export interface SoAgent {
  state: SoState;
  since: number;
  summary: string;
  title: string;
  room: string;
  where: string;
  step: string;
  plan: SoPlanStep[];
  recent: string[];
  prompt: string;
  note: string;
  needs: string;
  recap: string;
  lastActivityAt: number;
  /** A staff session: the manager at the head's desk, the receptionist behind the counter. */
  role?: 'head' | 'reception' | null;
}

export interface SoTalk {
  id: string;
  from: string;
  to: string;
  at: number;
  text: string;
}

/** Who a question is for: a character's directoryName, or the reception (SO_ASK_RECEPTION). */
export type SoAskMode = 'look' | 'handover';
export type SoAskStatus = 'queued' | 'reading' | 'sending' | 'waiting' | 'answered' | 'failed';

/** A question typed in the office and, once it is in, its answer (session-office's asks.js). */
export interface SoAsk {
  id: string;
  at: number;
  to: string;
  text: string;
  mode: SoAskMode;
  status: SoAskStatus;
  answer: string;
  /** The reception's suggestion: hand the question to this session (a directoryName). */
  handTo: string | null;
  /** Where the answer came from ("Checkout flow's log", "Reception", a session's name). */
  by: string;
  sentAt: number;
  doneAt: number;
}

/** What started the turn a reply ends: something you typed, a background task finishing, another session's message. */
export type SoReplyAfter =
  | { kind: 'you'; text: string }
  | { kind: 'task' }
  | { kind: 'message'; from: string | null }
  | null;

/** A session's reply: what it said after the last step of a turn (its summary, not its commentary). */
export interface SoReply {
  at: number;
  text: string;
  after: SoReplyAfter;
}

/**
 * Every session's latest replies, newest first, by directoryName (session-office's
 * answers file, served by the office's server). null when it cannot be had.
 */
async function fetchReplies(): Promise<Record<string, SoReply[]> | null> {
  try {
    const res = await fetch('/api/session-office/answers', { cache: 'no-store' });
    if (res.status === 204) return {};
    if (!res.ok) return null;
    const body = (await res.json()) as { agents?: Record<string, SoReply[]> };
    return body && typeof body === 'object' && body.agents ? body.agents : {};
  } catch {
    return null;
  }
}

interface SoSnapshot {
  v: number;
  at: number;
  agents: Record<string, SoAgent>;
  talks: SoTalk[];
  asks?: SoAsk[];
}

let snapshot: SoSnapshot | null = null;
let replies: Record<string, SoReply[]> = {};

/** A session's latest replies, newest first (empty before it has ended a turn, or with no live bridge). */
export function soReplies(directoryName: string | undefined): SoReply[] {
  return (directoryName && fresh() && replies[directoryName]) || [];
}

// The size of the text in the reading font (the card and the Ask box), the reader's choice, kept in this browser.
let readFontPx = 0;

/** The reading text size (CSS px). */
export function soReadFontPx(): number {
  if (!readFontPx) {
    readFontPx = SO_READ_FONT_PX;
    try {
      const v = Number(globalThis.localStorage?.getItem(SO_READ_FONT_KEY));
      if (v >= SO_READ_FONT_MIN_PX && v <= SO_READ_FONT_MAX_PX) readFontPx = v;
    } catch {
      /* storage blocked: the default */
    }
  }
  return readFontPx;
}

/** Make the reading text `step` px larger (or smaller), within its limits; remembered. */
export function soResizeReadFont(step: number): number {
  readFontPx = Math.min(SO_READ_FONT_MAX_PX, Math.max(SO_READ_FONT_MIN_PX, soReadFontPx() + step));
  try {
    globalThis.localStorage?.setItem(SO_READ_FONT_KEY, String(readFontPx));
  } catch {
    /* storage blocked: this visit only */
  }
  return readFontPx;
}

function fresh(): SoSnapshot | null {
  if (!snapshot || Date.now() - snapshot.at > SO_STALE_AFTER_MS) return null;
  return snapshot;
}

/** The extras for one character, or undefined (not a session-office character, or no live bridge). */
export function soAgent(directoryName: string | undefined): SoAgent | undefined {
  if (!directoryName) return undefined;
  return fresh()?.agents[directoryName];
}

/** Recent messages between sessions (the bridge keeps a few minutes of them). */
export function soTalks(): SoTalk[] {
  return fresh()?.talks ?? [];
}

/** Whether a live bridge is feeding this office. */
export function soActive(): boolean {
  return fresh() !== null;
}

/** Every session-office character (directoryNames): the staff first, then the rest by name. */
export function soNames(): string[] {
  const agents = fresh()?.agents ?? {};
  const rank = (n: string) =>
    agents[n].role === 'head' ? 0 : agents[n].role === 'reception' ? 1 : 2;
  return Object.keys(agents).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** The questions typed in the office lately, and their answers (oldest first). */
export function soAsks(): SoAsk[] {
  return fresh()?.asks ?? [];
}

/** The directoryName of the character with this staff role, if one is seated. */
export function soStaff(role: 'head' | 'reception'): string | undefined {
  const agents = fresh()?.agents ?? {};
  return Object.keys(agents).find((name) => agents[name].role === role);
}

/** Whether someone is working out an answer for this character right now (it shows thinking). */
export function soThinking(directoryName: string | undefined): boolean {
  if (!directoryName) return false;
  const reception = soStaff('reception');
  return soAsks().some(
    (a) =>
      (a.status === 'reading' || a.status === 'queued') &&
      (a.to === directoryName || (a.to === SO_ASK_RECEPTION && directoryName === reception)),
  );
}

/**
 * Post a question for session-office to answer. Needs the server token the
 * page was opened with (the office from "Open office"): asking runs Claude on
 * the user's account. Resolves the new question's id, or throws.
 */
export async function postAsk(to: string, text: string, mode: SoAskMode): Promise<string> {
  const serverToken = pageToken();
  if (!serverToken)
    throw new Error('Open the office from the setup window ("Open office") to ask questions.');
  const res = await fetch(`/api/session-office/ask?token=${encodeURIComponent(serverToken)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, text, mode }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!res.ok || !body.id)
    throw new Error(body.error ?? `The office could not take it (${res.status}).`);
  return body.id;
}

/** Poll the bridge's extras until the returned function is called. A no-op inside VS Code. */
export function startSessionOfficePolling(): () => void {
  // the standalone office only (inside VS Code there is no such server)
  const g = globalThis as { acquireVsCodeApi?: unknown; location?: { protocol?: string } };
  if (typeof g.acquireVsCodeApi !== 'undefined' || !/^https?:$/.test(g.location?.protocol ?? ''))
    return () => {};
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const poll = async () => {
    try {
      const res = await fetch('/api/session-office', { cache: 'no-store' });
      if (res.status === 200) {
        const next = (await res.json()) as SoSnapshot;
        if (next && typeof next === 'object' && next.agents) snapshot = next;
      } else if (res.status === 204 || res.status === 404) {
        snapshot = null;
      }
    } catch {
      /* the server is restarting: keep the last snapshot until it goes stale */
    }
    if (!stopped) timer = setTimeout(poll, SO_POLL_INTERVAL_MS);
  };
  // the replies, less often (they change when a turn ends, and run to tens of KB)
  let repliesTimer: ReturnType<typeof setTimeout> | undefined;
  const pollReplies = async () => {
    const next = await fetchReplies();
    if (next) replies = next;
    if (!stopped) repliesTimer = setTimeout(() => void pollReplies(), SO_REPLIES_REFRESH_MS);
  };
  void poll();
  void pollReplies();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    if (repliesTimer) clearTimeout(repliesTimer);
  };
}
