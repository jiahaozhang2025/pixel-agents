// What the office shows about each session beyond Pixel Agents' own tool tracking: whether it is working right now,
// a short general line for its label, the details for the card that opens when the mouse is over it, and the
// messages sessions send each other (the sender walks over to the receiver). Also each session's latest replies: the
// text it ended each turn with (what comes after its last step: the summary, not the running commentary).
//
// Working or not comes from the desktop app's session record, which the app keeps live for every session. The
// transcript is not enough: for an SSH session the app copies the remote transcript to this PC only now and then
// (often a whole turn at once, when it ends), so an SSH session that starts working could look idle for minutes.
// In the record, lastTurnEdgeAt moves when a turn ends, latestUserFrameAt when the user sends something, and
// lastActivityAt on any sign of life (also from a helper agent working after the turn ended).

const STALLED_MS = 30 * 60_000;       // a turn with no sign of life for this long is taken as over (the app was closed)
const BACKGROUND_MS = 90_000;         // activity after the turn ended (a helper agent, a task notice) counts this long
const TALK_KEEP_MS = 3 * 60_000;      // how long a message stays in the list the office reads
const TALK_SAME_MS = 2 * 60_000;      // the sender's and the receiver's record of one message: shown once
const RECENT_MAX = 6;
const PLAN_MAX = 10;
const SUMMARY_MAX = 30;
const ANSWERS_KEEP = 4;               // the latest replies kept per session
const ANSWER_MAX = 12_000;            // a reply longer than this is cut (the rest stays in the session)
const CAUSE_MAX = 160;
/** The notice a conversation carries on with after it was summarized: the work goes on, no new turn. */
const COMPACTED = /^This session is being continued from a previous conversation/;

/** A string cut at a word boundary to at most `max` characters, with an ellipsis when cut. */
export function shorten(text, max) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1), sp = cut.lastIndexOf(' ');
  const whole = s[max - 1] === ' ' || sp <= max * 0.5;   // the cut ends a word, or its last word is too long to drop
  return `${(whole ? cut : cut.slice(0, sp)).replace(/[\s,;:.-]+$/, '')}…`;
}

const base = (p) => String(p ?? '').split(/[\\/]/).filter(Boolean).pop() ?? '';

function commandKind(cmd) {
  const c = String(cmd ?? '');
  if (/\b(pytest|vitest|jest|node --test|npm (run )?test|unittest)\b/.test(c)) return 'Running tests';
  if (/\b(sbatch|squeue|srun|sacct|scancel|salloc)\b/.test(c)) return 'Managing cluster jobs';
  if (/^\s*(sleep|tail -f|watch)\b|\bsleep \d/.test(c)) return 'Waiting on a job';
  if (/\bgit\s/.test(c)) return 'Using git';
  if (/\b(python3?|conda|pip|jupyter)\b/.test(c)) return 'Running Python';
  if (/\b(npm|npx|node|pnpm|yarn)\b/.test(c)) return 'Running Node';
  if (/\b(scp|rsync|robocopy)\b/.test(c)) return 'Moving files';
  if (/^\s*(cd [^;&|]+(&&|;)\s*)?(ls|cat|head|tail|grep|rg|find|wc|du|stat)\b/.test(c)) return 'Looking through files';
  return 'Running commands';
}

function editKind(file) {
  const ext = (base(file).match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (ext === 'py') return 'Writing Python';
  if (['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'html', 'css', 'r', 'm', 'c', 'cpp', 'h', 'rs', 'go', 'java', 'sh', 'ps1'].includes(ext)) return 'Writing code';
  if (['md', 'txt', 'rst'].includes(ext)) return 'Writing notes';
  if (ext === 'tex' || ext === 'bib') return 'Writing the paper';
  if (['json', 'yaml', 'yml', 'toml', 'ini', 'cfg'].includes(ext)) return 'Editing settings';
  if (ext === 'ipynb') return 'Editing a notebook';
  return 'Editing files';
}

function connectorName(tool) {
  const t = tool.toLowerCase();
  if (/slack/.test(t)) return 'Using Slack';
  if (/gmail|outlook|mail|draft/.test(t)) return 'Doing email';
  if (/calendar|meeting|event/.test(t)) return 'Checking the calendar';
  if (/drive|dropbox|docs|paper_|sheet/.test(t)) return 'Working on documents';
  if (/biorxiv|preprint/.test(t)) return 'Reading preprints';
  if (/browser|chrome/.test(t)) return 'Using the browser';
  if (/ccd_session/.test(t)) return 'Managing sessions';
  return 'Using tools';
}

/** A general phrase for what a tool call is about: the label says this rather than the command itself. */
export function toolKind(name, input = {}) {
  const n = String(name ?? '');
  if (/^(Bash|PowerShell|BashOutput)$/.test(n)) return commandKind(input.command);
  if (/^(Read|Grep|Glob|LS|NotebookRead)$/.test(n)) return 'Reading code';
  if (/^(Edit|MultiEdit|Write|NotebookEdit)$/.test(n)) return editKind(input.file_path ?? input.notebook_path);
  if (/^(WebSearch|WebFetch)$/.test(n)) return 'Looking things up online';
  if (/Claude_Browser|claude-in-chrome/.test(n)) return 'Using the browser';
  if (/^(Agent|Task)$/.test(n)) return 'Briefing a helper';
  if (n === 'SendMessage' || /send_message$/.test(n)) return 'Messaging a session';
  if (/update_plan$/.test(n)) return 'Planning';
  if (/wrap_up$/.test(n)) return 'Wrapping up';
  if (/start_session$|hand_off_to_session$/.test(n)) return 'Starting a session';
  if (/^(TaskStop|TaskOutput|Monitor|ScheduleWakeup|CronCreate)$/.test(n)) return 'Checking on jobs';
  if (/^(ToolSearch|Skill)$/.test(n)) return 'Getting tools ready';
  if (/^AskUserQuestion$/.test(n)) return 'Asking you something';
  if (/^Artifact/.test(n)) return 'Making a page';
  if (/^mcp__/.test(n)) return connectorName(n);
  return 'Working';
}

/** The specific line for the card: what Pixel Agents itself would say ("Running: ...", "Editing x.py"). */
export function toolLine(name, input = {}) {
  const n = String(name ?? '');
  if (/^(Bash|PowerShell)$/.test(n)) return `Ran: ${input.description || input.command || ''}`;
  if (/^(Read|NotebookRead)$/.test(n)) return `Read ${base(input.file_path ?? input.notebook_path)}`;
  if (/^(Edit|MultiEdit|NotebookEdit)$/.test(n)) return `Edited ${base(input.file_path ?? input.notebook_path)}`;
  if (n === 'Write') return `Wrote ${base(input.file_path)}`;
  if (/^(Grep|Glob)$/.test(n)) return `Searched for ${input.pattern ?? ''}`;
  if (n === 'WebSearch') return `Searched the web: ${input.query ?? ''}`;
  if (n === 'WebFetch') return `Read ${input.url ?? 'a page'}`;
  if (/^(Agent|Task)$/.test(n)) return `Started a helper: ${input.description ?? ''}`;
  if (n === 'SendMessage') return `Sent a message: ${input.summary ?? ''}`;
  if (/update_plan$/.test(n)) return 'Updated the plan';
  if (/wrap_up$/.test(n)) return `Wrapped up: ${input.recap ?? ''}`;
  if (/^mcp__/.test(n)) return `${toolKind(n)} (${n.split('__').pop()})`;
  return toolKind(n, input);
}

/**
 * Where a session stands, from its record: working (a turn runs, or something works on after it), needs you, ready
 * for review, done or idle. `since` is when that began (ms). A record from an app that does not keep the turn fields
 * gives null: then the transcript decides.
 */
export function turnState(s, now = Date.now()) {
  if (!s) return { state: 'idle', since: 0 };
  if (!s.lastTurnEdgeAt) return null;
  const edge = s.lastTurnEdgeAt, user = s.latestUserFrameAt ?? 0, act = s.lastActivityAt ?? 0;
  if (user > edge && now - Math.max(user, act) < STALLED_MS) return { state: 'working', since: user, background: false };
  if (act > edge + 3000 && now - act < BACKGROUND_MS) return { state: 'working', since: edge, background: true };
  // the app's summary of the last turn, if it is about the newest turn (not one before it)
  const current = !s.summaryFor || !s.lastAssistantUuid || s.summaryFor === s.lastAssistantUuid;
  if (current && (s.status === 'blocked' || s.needsAction)) return { state: 'needsYou', since: edge };
  if (current && s.status === 'review_ready') return { state: 'review', since: edge };
  if (s.status === 'completed' || s.status === 'review_ready' || s.turns > 0) return { state: 'done', since: edge };
  return { state: 'idle', since: edge };
}

const STATE_LABEL = { needsYou: 'Needs you', review: 'Ready for review', done: 'Done', idle: 'Idle' };

/** The plan a session keeps with the desktop app's task-list tool, step by step. */
export function applyPlan(plan, input = {}) {
  let p = plan.map((x) => ({ ...x }));
  if (Array.isArray(input.items)) {
    p = input.items.slice(0, PLAN_MAX * 2).map((it) => ({ text: String(it.content ?? it.text ?? '').trim(), status: it.status ?? 'pending' }));
  }
  if (input.advance) {
    const i = p.findIndex((x) => x.status === 'in_progress');
    if (i >= 0) p[i].status = 'completed';
    const next = p.findIndex((x, k) => k > i && x.status === 'pending');
    if (next >= 0) p[next].status = 'in_progress';
  }
  for (const n of Array.isArray(input.done) ? input.done : []) if (p[n - 1]) p[n - 1].status = 'completed';
  if (Number.isInteger(input.start) && p[input.start - 1]) {
    for (const x of p) if (x.status === 'in_progress') x.status = 'completed';
    p[input.start - 1].status = 'in_progress';
  }
  return p;
}

/** The text of a user record when it is something the user typed (not a tool result or a notice). */
function promptText(r) {
  const c = r.message?.content;
  const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : '';
  if (!text || r.isMeta) return '';
  const plain = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
  if (!plain || plain.startsWith('<') || /^Another Claude session sent a message/.test(plain)) return '';
  return plain;
}

/**
 * Who sent a message from another session: its session id (`from-session`; `from` in older messages), null when it
 * does not say, undefined when the text is no such message.
 */
export function senderOf(text) {
  const s = String(text ?? '');
  const tag = s.match(/<cross-session-message\b[^>]*>/)?.[0];
  if (!tag) return /^Another Claude session sent a message/.test(s) ? null : undefined;
  return tag.match(/\bfrom-session="(local_[0-9a-f-]+)"/)?.[1] ?? tag.match(/\bfrom="(local_[0-9a-f-]+)"/)?.[1] ?? null;
}

/**
 * What started a turn, from a user record: something the user typed, a background task that finished, or a message
 * from another session. null for anything else (tool results, notices, slash-command output, an interruption).
 */
export function causeOf(r) {
  if (r.isSidechain) return null;
  const c = r.message?.content;
  if (Array.isArray(c) && c.some((b) => b?.type === 'tool_result')) return null;
  const raw = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b?.type === 'text').map((b) => b.text ?? '').join('\n') : '';
  const text = raw.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
  if (!text) return null;
  const from = senderOf(text);                          // these come as meta records
  if (from !== undefined) return { kind: 'message', from };
  if (r.isMeta) return null;
  if (/^<task-notification>/.test(text)) return { kind: 'task' };
  if (text.startsWith('<') || text.startsWith('[Request interrupted') || COMPACTED.test(text)) return null;
  return { kind: 'you', text: shorten(text, CAUSE_MAX) };
}

/** A reply cut to ANSWER_MAX at a line end, saying so. */
function capAnswer(text) {
  if (text.length <= ANSWER_MAX) return text;
  const cut = text.slice(0, ANSWER_MAX), nl = cut.lastIndexOf('\n');
  return `${nl > ANSWER_MAX * 0.6 ? cut.slice(0, nl) : cut}\n\n…(cut here: the rest is in the session)`;
}

class Track {
  constructor() {
    this.plan = [];
    this.recent = [];         // [{ at, text }]
    this.lastTool = null;     // { name, input, at }
    this.prompt = '';
    this.inTurn = false;
    this.lastAt = 0;
    this.turnAt = 0;
    this.cause = null;        // what started the current turn (causeOf)
    this.tail = [];           // the texts said since the turn's last step: its reply so far
    this.stepped = false;     // a step came after the last text (the next text starts the tail anew)
    this.answers = [];        // [{ at, cause, text }], the latest turns' replies, oldest first
  }

  /** The turn ended: what it said after its last step is its reply. */
  endTurn(at) {
    // steps after the last text: that text was commentary before them, not the reply (the reply may still come: the
    // end can be marked on a thinking record before the text record)
    const text = this.stepped ? '' : this.tail.join('\n\n').trim();
    this.tail = [];
    this.stepped = false;
    if (!text) return;
    this.answers.push({ at, cause: this.cause, text: capAnswer(text) });
    if (this.answers.length > ANSWERS_KEEP) this.answers.shift();
  }
}

export class Insight {
  constructor() {
    this.tracks = new Map();  // member id -> Track
    this.talks = [];          // [{ id, from, to, at, text }] by member id
    this.seq = 0;
  }

  reset(id) { this.tracks.delete(id); }

  track(id) { return this.tracks.get(id) ?? this.tracks.set(id, new Track()).get(id); }

  /**
   * New complete transcript lines of one member. memberIds: every member's session id (a message to anyone else is
   * not shown). seed: the first copy of an existing transcript (its old messages are history, not news).
   */
  feed(id, text, memberIds, { seed = false, now = Date.now() } = {}) {
    const t = this.track(id);
    for (const line of String(text).split('\n')) {
      if (!line.trim()) continue;
      let r;
      try { r = JSON.parse(line); } catch { continue; }
      if (r.isSidechain) continue;
      const at = Date.parse(r.timestamp ?? '') || 0;
      if (at) t.lastAt = Math.max(t.lastAt, at);
      const content = r.message?.content;
      if (r.type === 'assistant' && Array.isArray(content)) {
        t.inTurn = true;
        for (const b of content) {
          if (b.type === 'text' && b.text?.trim()) {
            if (t.stepped) { t.tail = []; t.stepped = false; }
            t.tail.push(b.text.trim());
          }
          if (b.type !== 'tool_use') continue;
          t.stepped = true;
          const input = b.input ?? {};
          if (/update_plan$/.test(b.name)) t.plan = applyPlan(t.plan, input);
          t.lastTool = { name: b.name, input: pick(input), at };
          t.recent.push({ at, text: shorten(toolLine(b.name, input), 110) });
          if (t.recent.length > RECENT_MAX) t.recent.shift();
          if (b.name === 'SendMessage' && typeof input.to === 'string' && memberIds.has(input.to) && input.to !== id && !seed) {
            this.addTalk(id, input.to, input.summary ?? '', now);
          }
        }
        if (r.message?.stop_reason === 'end_turn') { t.inTurn = false; t.endTurn(at); }
      } else if (r.type === 'user') {
        const cause = causeOf(r);
        if (cause) { t.cause = cause; t.tail = []; t.stepped = false; }
        const raw = typeof content === 'string' ? content : Array.isArray(content) ? content.map((b) => b.text ?? '').join('\n') : '';
        const from = senderOf(raw);
        if (from && memberIds.has(from) && from !== id && !seed) this.addTalk(from, id, '', now);
        const p = promptText(r);
        if (p) { t.prompt = p; t.turnAt = at; t.inTurn = true; t.lastTool = null; }
      } else if (r.type === 'system' && (r.subtype === 'turn_duration' || r.subtype === 'stop_hook_summary')) {
        t.inTurn = false;
        t.endTurn(at);
      }
    }
  }

  /**
   * The latest replies per character (its folder name), newest first, each with what started its turn: for the
   * office's reading box. members: [{ id, dirName }].
   */
  answersSnapshot(members) {
    const dirOf = new Map(members.map((m) => [m.id, m.dirName]));
    const agents = {};
    for (const m of members) {
      const t = this.tracks.get(m.id);
      if (!t?.answers.length) continue;
      agents[m.dirName] = t.answers.slice().reverse().map((a) => ({
        at: a.at, text: a.text,
        after: a.cause?.kind === 'message' ? { kind: 'message', from: dirOf.get(a.cause.from) ?? null } : a.cause,
      }));
    }
    return { v: 1, agents };
  }

  addTalk(from, to, text, now) {
    if (this.talks.some((x) => x.from === from && x.to === to && now - x.at < TALK_SAME_MS)) return;
    this.talks.push({ id: `t${++this.seq}-${now}`, from, to, at: now, text: shorten(text, 60) });
  }

  /**
   * What the office reads: per character (its folder name), its state and label and card, and the recent messages.
   * members: [{ id, dirName, groupLabel }]; sessions: session id -> session (from the records).
   */
  snapshot(members, sessions, now = Date.now()) {
    this.talks = this.talks.filter((x) => now - x.at < TALK_KEEP_MS);
    const dirOf = new Map(members.map((m) => [m.id, m.dirName]));
    const agents = {};
    for (const m of members) {
      const s = sessions.get(m.id), t = this.track(m.id);
      let st = turnState(s, now);
      if (!st) st = t.inTurn && now - t.lastAt < STALLED_MS ? { state: 'working', since: t.turnAt } : { state: 'done', since: t.lastAt };
      const step = t.plan.find((x) => x.status === 'in_progress')?.text ?? '';
      const fresh = t.lastTool && t.lastTool.at >= t.turnAt;
      let summary = STATE_LABEL[st.state] ?? 'Idle';
      if (st.state === 'working') {
        summary = step ? shorten(step, SUMMARY_MAX)
          : fresh ? toolKind(t.lastTool.name, t.lastTool.input)
            : st.background ? 'Working in the background' : 'Thinking';
      }
      agents[m.dirName] = {
        state: st.state, since: st.since || 0, summary,
        title: s?.title ?? m.dirName, room: m.groupLabel, roomColor: m.groupColor ?? null, role: m.role ?? null, where: s?.remote ? 'on the cluster (SSH)' : 'on this PC',
        app: m.app ?? 'Claude', canMessage: m.canMessage !== false, openUrl: m.openUrl ?? null,
        step, plan: t.plan.slice(0, PLAN_MAX).map((x) => ({ text: shorten(x.text, 70), status: x.status })),
        recent: t.recent.map((x) => x.text).reverse(), prompt: shorten(t.prompt, 220),
        note: shorten(s?.detail ?? '', 260), needs: shorten(s?.needsAction ?? '', 200), recap: shorten(s?.recap ?? '', 260),
        lastActivityAt: Math.max(s?.lastActivityAt ?? 0, t.lastAt),
      };
    }
    const talks = this.talks.filter((x) => dirOf.has(x.from) && dirOf.has(x.to))
      .map((x) => ({ id: x.id, from: dirOf.get(x.from), to: dirOf.get(x.to), at: x.at, text: x.text }));
    return { v: 1, agents, talks };
  }
}

/** The fields of a tool input the labels use (no file contents). */
function pick(input) {
  const out = {};
  for (const k of ['command', 'description', 'file_path', 'notebook_path', 'pattern', 'query', 'url', 'to', 'summary']) {
    if (typeof input[k] === 'string') out[k] = input[k].slice(0, 300);
  }
  return out;
}
