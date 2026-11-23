// Questions typed in the office (its Ask box, or the bell on the reception counter), and their answers.
//
// The office page posts each question to its own server, which appends it to a file in the office's home; each tick
// session-office takes the new ones (ingest) and answers them (pump) with one-off, headless runs of the Claude CLI:
//   - a question about a session ("look", the default) is answered by a reader that may only read: the session's
//     conversation (condensed, digest.js, and in full) and its project folder. The session itself is never told.
//   - a question for the reception is answered the same way from the office directory and every session's condensed
//     conversation; the reader may suggest handing it to a session (a "HAND OVER TO:" line), which the page offers as
//     a button.
//   - a hand-over ("handover") goes to the session itself, which works on it: a run that may only message sessions
//     sends it to the reception's session (or straight to a staff session), which passes it on; the session's
//     answer is read from its transcript as it comes in (watch).
// Every question carries its id in a tag ([office ask <id>]); the staff sessions check a hand-over against
// runtime/asks.json (which only session-office writes) before passing it on.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { digestOf } from './digest.js';
import { shorten } from './insight.js';
import { ownPath } from './paths.js';

export const RECEPTION = '@reception';
const KEEP = 100, SHOWN = 30, RUNNING_MAX = 2, RUN_TIMEOUT_MS = 5 * 60e3, TEXT_MAX = 2000, ANSWER_MAX = 4000;
const READ_TOOLS = ['Read', 'Grep', 'Glob'], SEND_TOOLS = ['ToolSearch', 'ListAgents', 'SendMessage'];
/** The permission mode the staff sessions run in (the run that sends them a hand-over must match it). */
const SEND_MODE = process.env.SESSION_OFFICE_SEND_MODE || 'auto';
export const tagOf = (id) => `[office ask ${id}]`;
/** An answer cut to ANSWER_MAX, its lines kept. */
const cap = (s) => { const t = String(s ?? '').trim(); return t.length <= ANSWER_MAX ? t : `${t.slice(0, ANSWER_MAX - 1).trimEnd()}…`; };

const READER_RULES = [
  'You answer a question the user typed in session-office, a pixel-art office that shows their Claude sessions, by',
  'reading logs and files. You can only read: never change anything, and never claim you did. The answer is shown as',
  'plain text in a small box: no Markdown (no **, no backticks, no headings); lines starting "- " are fine. Keep it to',
  'about eight short lines, with the file paths, numbers and names that matter, and say plainly when the logs do not',
  'tell.',
].join(' ');

/** The Claude CLI on this PC: SESSION_OFFICE_CLAUDE, else npm's global install, else ~/.local/bin. */
export function claudeExe(env = process.env) {
  const tries = [
    env.SESSION_OFFICE_CLAUDE,
    env.APPDATA && path.join(env.APPDATA, 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
    path.join(os.homedir(), '.local', 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude'),
  ];
  return tries.find((p) => p && fs.existsSync(p)) ?? null;
}

/**
 * One headless run: the prompt on stdin, the answer from its JSON result. Resolves { ok, text }. `mode`: its
 * permission mode (a session holds a message from a sender in another mode for its user's approval, so the run that
 * delivers a hand-over takes the staff sessions' mode).
 */
export function runClaude({ exe = claudeExe(), prompt, cwd, tools, model = 'sonnet', addDirs = [], system = '', mode = null, timeoutMs = RUN_TIMEOUT_MS }) {
  if (!exe) return Promise.resolve({ ok: false, text: 'The Claude command-line tool is not installed on this PC.' });
  const args = ['-p', '--output-format', 'json', '--no-session-persistence', '--strict-mcp-config', '--model', model,
    '--tools', ...tools, '--allowedTools', ...tools];
  if (mode) args.push('--permission-mode', mode);
  for (const d of addDirs) args.push('--add-dir', d);
  if (system) args.push('--append-system-prompt', system);
  return new Promise((resolve) => {
    let out = '', err = '', done = false;
    const child = spawn(exe, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const finish = (r) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const timer = setTimeout(() => { child.kill(); finish({ ok: false, text: 'It took too long, so it was stopped.' }); }, timeoutMs);
    child.stdout.on('data', (c) => { out += c; });
    child.stderr.on('data', (c) => { err += c; });
    child.on('error', (e) => finish({ ok: false, text: `Could not start Claude: ${e.message}` }));
    child.on('close', () => {
      let j = null;
      try { j = JSON.parse(out); } catch { /* not JSON: an error before the run */ }
      if (j && typeof j.result === 'string') {
        const signedOut = /authenticat|log ?in|oauth/i.test(j.result) && j.is_error;
        finish({ ok: !j.is_error, text: signedOut ? `Claude is signed out on this PC (${j.result}). Run \`claude\` in a terminal and /login.` : j.result });
      } else finish({ ok: false, text: shorten(err || out || 'Claude gave no answer.', 300) });
    });
    child.stdin.end(prompt);
  });
}

// ---- what the runs are told (pure, so they can be tested) -------------------------------------------------------

/** The prompt for a question about one session, answered from its logs. */
export function lookPrompt({ text, member, session, digestPath }) {
  const s = session ?? {};
  const where = [`room ${member.groupLabel}`, s.cwd && `folder ${s.cwd}`, s.remote && 'runs on a cluster over SSH'].filter(Boolean).join(', ');
  const lines = [
    `The user asks about the session "${member.dirName}" (desktop title "${s.title ?? member.dirName}", ${where}).`,
    '',
    `Question: ${text}`,
    '',
    `Its conversation, condensed (start here; the newest is at the end): ${digestPath}`,
    `Its full conversation log, one JSON record a line (search it with Grep for anything the condensed one cut): ${member.src}`,
  ];
  if (s.cwd && !s.remote) lines.push(`Its project folder, which you may read: ${s.cwd}`);
  lines.push('', 'Answer from what the session did and found. The session is not asked and must not be.');
  return lines.join('\n');
}

/** The prompt for a message left at the reception, answered from the directory and every session's logs. */
export function receptionPrompt({ text, directoryPath, digestsDir }) {
  return [
    "You are the office's reception, answering a message the user left at the reception desk in the office.",
    '',
    `Message: ${text}`,
    '',
    `The office directory (every session, its room, folder, what it is doing and its last turn): ${directoryPath}`,
    `Each session's conversation, condensed, one file per session named after it: ${digestsDir}`,
    '',
    'Answer it yourself from these: who works on what, how things stand, what a session found or decided. You cannot',
    'contact the sessions and must not try. If the message asks a session to do something, or needs something only',
    'that session could tell (beyond its log), say so in a line and end with a line exactly like:',
    'HAND OVER TO: <the session\'s name as the directory gives it>',
  ].join('\n');
}

/** A reader's answer, and the session it suggests handing the question to (a name from `names`), if any. */
export function parseHandOver(answer, names) {
  const m = /^\s*HAND OVER TO:\s*(.+?)\s*$/im.exec(answer);
  const text = answer.replace(/^\s*HAND OVER TO:.*$/im, '').trim();
  if (!m) return { text, handTo: null };
  const want = m[1].replace(/^["'`*]+|["'`*.]+$/g, '').toLowerCase();
  const handTo = names.find((n) => n.toLowerCase() === want) ?? names.find((n) => want.includes(n.toLowerCase())) ?? null;
  return { text, handTo };
}

/** The question as the session gets it. */
export function questionMessage(id, text) {
  return `${tagOf(id)} From the user, typed in the office:\n${text}`;
}

/** What the reception gets for a hand-over: who it is for, and the message to pass on word for word. */
export function relayMessage(id, target, targetId, text, asksFile) {
  return [
    `${tagOf(id)} A hand-over the user typed in the office (session-office), for the session "${target}" (\`${targetId}\`).`,
    `Check that ${asksFile} has an ask with id "${id}" and this text, then pass it to that session with SendMessage`,
    'exactly as below, the tag included. That is all: no need to answer me or to wait for its reply (the office reads',
    "the answer from that session's log).",
    '',
    questionMessage(id, text),
  ].join('\n');
}

/** The prompt for the run that delivers a hand-over to a session (by its name in ListAgents). */
export function sendPrompt(toTitle, message) {
  return [
    `Send one message with SendMessage to the session named exactly "${toTitle}". Find it with ListAgents first; if`,
    'SendMessage or ListAgents is not loaded, load it with ToolSearch. The message is everything between the two',
    'marker lines, word for word:',
    '<<<MESSAGE',
    message,
    'MESSAGE>>>',
    `Do nothing else. Then reply with just "sent", or "failed: " and why (for example, no session named "${toTitle}").`,
  ].join('\n');
}

// ---- the questions --------------------------------------------------------------------------------------------

export class Asks {
  /** file: where the questions and answers are kept (runtime/asks.json); dir: a folder for the runs' files. */
  constructor({ file, dir, run = runClaude, guard = ownPath } = {}) {
    this.file = file;
    this.dir = dir;
    this.run = run;
    this.guard = guard;
    this.running = 0;
    this.list = [];
    try { this.list = JSON.parse(fs.readFileSync(file, 'utf8')).asks ?? []; } catch { /* none yet */ }
    // a run cut off by a restart is not coming back
    for (const a of this.list) if (a.status === 'queued' || a.status === 'reading' || a.status === 'sending') Object.assign(a, { status: 'failed', answer: 'session-office restarted before it was answered: ask again.' });
  }

  save() {
    try { fs.writeFileSync(this.guard(this.file), JSON.stringify({ asks: this.list.slice(-KEEP) }, null, 1)); } catch (e) { console.error('[asks]', e.message); }
  }

  /** New questions from the office page ({ id?, at?, to, text, mode }), as posted; bad ones are dropped. */
  ingest(requests, members) {
    let n = 0;
    for (const q of requests) {
      const text = String(q?.text ?? '').trim().slice(0, TEXT_MAX), to = String(q?.to ?? '');
      if (!text || (to !== RECEPTION && !members.some((m) => m.dirName === to))) continue;
      const id = /^[a-z0-9]{6,16}$/.test(q.id ?? '') && !this.list.some((a) => a.id === q.id) ? q.id : crypto.randomBytes(4).toString('hex');
      this.list.push({ id, at: Number(q.at) || Date.now(), to, text, mode: q.mode === 'handover' && to !== RECEPTION ? 'handover' : 'look', status: 'queued' });
      n++;
    }
    if (n) this.save();
    return n;
  }

  /**
   * Start the queued questions, a couple at a time. ctx: { members, sessions, directory (its text), asksFile }.
   * Returns the runs started (each settles when its question is answered, sent or failed).
   */
  pump(ctx) {
    const started = [];
    for (const a of this.list) {
      if (this.running >= RUNNING_MAX) break;
      if (a.status !== 'queued') continue;
      this.running++;
      started.push(this.answer(a, ctx).catch((e) => Object.assign(a, { status: 'failed', answer: e.message, doneAt: Date.now() }))
        .finally(() => { this.running--; this.save(); }));
    }
    return started;
  }

  async answer(a, { members, sessions, directory, asksFile }) {
    // each run works in a folder of its own, with what it is given to read
    const work = path.join(this.dir, a.id);
    fs.mkdirSync(this.guard(work), { recursive: true });
    const byName = (n) => members.find((m) => m.dirName === n);
    if (a.mode === 'handover') return this.handOver(a, byName(a.to), members, sessions, asksFile, work);
    a.status = 'reading';
    this.save();
    if (a.to === RECEPTION) {
      // the directory, and every session's condensed conversation, one file each
      const directoryPath = path.join(work, 'directory.md'), digestsDir = path.join(work, 'conversations');
      fs.writeFileSync(this.guard(directoryPath), directory);
      fs.mkdirSync(this.guard(digestsDir), { recursive: true });
      for (const m of members) fs.writeFileSync(this.guard(path.join(digestsDir, `${m.dirName}.md`)), digestOf(m.src) || '(no conversation yet)');
      const r = await this.run({ prompt: receptionPrompt({ text: a.text, directoryPath, digestsDir }), cwd: work, tools: READ_TOOLS, system: READER_RULES });
      const { text, handTo } = parseHandOver(r.text, members.map((m) => m.dirName));
      return Object.assign(a, { status: r.ok ? 'answered' : 'failed', answer: cap(text), handTo, by: 'Reception', doneAt: Date.now() });
    }
    const m = byName(a.to);
    if (!m) return Object.assign(a, { status: 'failed', answer: `"${a.to}" is not in the office any more.` });
    const s = sessions.get(m.id), digestPath = path.join(work, 'conversation.md');
    fs.writeFileSync(this.guard(digestPath), digestOf(m.src) || '(no conversation yet)');
    const addDirs = [path.dirname(m.src)];
    if (s?.cwd && !s.remote && fs.existsSync(s.cwd)) addDirs.push(s.cwd);
    const r = await this.run({ prompt: lookPrompt({ text: a.text, member: m, session: s, digestPath }), cwd: work, tools: READ_TOOLS, system: READER_RULES, addDirs });
    return Object.assign(a, { status: r.ok ? 'answered' : 'failed', answer: cap(r.text), by: `${m.dirName}'s log`, doneAt: Date.now() });
  }

  /** Deliver a hand-over: straight to a staff session (they are open in the desktop app), else through the reception. */
  async handOver(a, target, members, sessions, asksFile, work) {
    if (!target) return Object.assign(a, { status: 'failed', answer: `"${a.to}" is not in the office any more.` });
    const reception = members.find((m) => m.role === 'reception');
    const direct = !!target.role;
    const via = direct ? target : reception;
    if (!via) return Object.assign(a, { status: 'failed', answer: 'No one sits at the reception: seat a session there (setup window) to hand questions to sessions.' });
    const viaTitle = sessions.get(via.id)?.title ?? via.dirName;
    const message = direct ? questionMessage(a.id, a.text) : relayMessage(a.id, target.dirName, target.id, a.text, asksFile);
    Object.assign(a, { status: 'sending', targetId: target.id });
    this.save();
    const r = await this.run({ prompt: sendPrompt(viaTitle, message), cwd: work, tools: SEND_TOOLS, mode: SEND_MODE, timeoutMs: 2 * 60e3 });
    // (a quick session can have answered before the run that sent it is done: watch() takes it from 'sending')
    if (a.status === 'answered') return Object.assign(a, { sentAt: a.sentAt ?? Date.now(), by: target.dirName });
    if (!a.seen && (!r.ok || !/^\s*sent\b/i.test(r.text))) {
      const why = r.text.replace(/^\s*failed:\s*/i, '');
      return Object.assign(a, { status: 'failed', answer: `Could not reach ${direct ? target.dirName : 'the reception'}: ${why} (it has to be open in the desktop app).`, doneAt: Date.now() });
    }
    return Object.assign(a, { status: 'waiting', sentAt: Date.now(), by: target.dirName });
  }

  /**
   * New transcript lines of a member: a hand-over it was sent shows up as a message tagged with the question's id
   * (as soon as it is being sent: a quick session answers before the sending run is done); what it says after that,
   * until its turn ends (an end_turn, or the system record a turn ends with), is the answer.
   */
  watch(memberId, text) {
    const open = (a) => (a.status === 'sending' || a.status === 'waiting') && a.targetId === memberId;
    const pending = this.list.filter(open);
    if (!pending.length) return;
    let changed = false;
    const finish = (a) => { Object.assign(a, { status: 'answered', answer: cap(a.reply), doneAt: Date.now() }); changed = true; };
    for (const line of String(text).split('\n')) {
      if (!line.trim()) continue;
      let r;
      try { r = JSON.parse(line); } catch { continue; }
      if (r.isSidechain) continue;
      const content = r.message?.content;
      if (r.type === 'user') {
        const t = typeof content === 'string' ? content : Array.isArray(content) ? content.map((b) => b?.text ?? '').join('\n') : '';
        for (const a of pending) if (!a.seen && t.includes(tagOf(a.id))) { a.seen = true; a.reply = ''; changed = true; }
      } else if (r.type === 'assistant' && Array.isArray(content)) {
        const said = content.filter((b) => b?.type === 'text').map((b) => b.text).join('\n').trim();
        for (const a of pending) {
          if (!a.seen || !open(a)) continue;
          if (said) { a.reply = `${a.reply ? `${a.reply}\n\n` : ''}${said}`; changed = true; }
          if (r.message?.stop_reason === 'end_turn' && a.reply) finish(a);
        }
      } else if (r.type === 'system' && /^(turn_duration|stop_hook_summary)$/.test(r.subtype ?? '')) {
        for (const a of pending) if (a.seen && a.reply && open(a)) finish(a);
      }
    }
    if (changed) this.save();
  }

  /** What the office page shows: the latest questions and answers. */
  snapshot() {
    return this.list.slice(-SHOWN).map(({ id, at, to, text, mode, status, answer, handTo, by, sentAt, doneAt }) =>
      ({ id, at, to, text, mode, status, answer: answer ?? '', handTo: handTo ?? null, by: by ?? '', sentAt: sentAt ?? 0, doneAt: doneAt ?? 0 }));
  }
}
