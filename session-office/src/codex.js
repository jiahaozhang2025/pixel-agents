// The threads of the Codex desktop app (Codex in the ChatGPT desktop app), and their logs in the transcript format the
// office reads (Claude Code's: user / assistant / system records).
//
// Read-only. Only two things of the app's are read: its thread table (state_5.sqlite, opened read-only; with an older
// Node that has no SQLite, its session_index.jsonl and the rollout files' names instead) and the rollout file of each
// thread (sessions/YYYY/MM/DD/rollout-*.jsonl, archived_sessions/). Never auth.json or anything else: some of the
// app's files hold sign-in tokens.
//
// A rollout is one JSON record a line: response_item (the conversation the model sees: messages, tool calls and
// their output), event_msg (task_started / task_complete mark a turn; task_complete carries its last message), and
// bookkeeping (token counts, settings). codexToClaude() keeps the conversation and the turn ends, as records shaped
// like Claude Code's, so the rest of session-office (labels, cards, latest replies, the reader) works unchanged.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// node:sqlite (Node 22.5+) says it is experimental when loaded: once, harmless, so not printed
let DatabaseSync = null;
{
  const emit = process.emitWarning;
  process.emitWarning = (w, ...rest) => (/sqlite/i.test(String(w?.message ?? w)) ? undefined : emit.call(process, w, ...rest));
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* an older Node: the index file and the file names */ }
  finally { process.emitWarning = emit; }
}

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const mtimeOf = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };

/** A path as Windows writes it with the long-path prefix, made plain: \\?\C:\x -> C:\x, \\?\UNC\host\x -> \\host\x. */
export function plainPath(p) {
  const s = String(p ?? '');
  if (s.startsWith('\\\\?\\UNC\\')) return `\\\\${s.slice(8)}`;
  if (s.startsWith('\\\\?\\')) return s.slice(4);
  return s;
}

/** The Codex homes on this machine: CODEX_HOME (else ~/.codex), and each profile of tandem-chatgpt-desktop. */
export function detectCodexSources(home = os.homedir(), env = process.env) {
  const out = [];
  const isHome = (dir) => exists(path.join(dir, 'state_5.sqlite')) || exists(path.join(dir, 'sessions'));
  const main = env.CODEX_HOME || path.join(home, '.codex');
  if (isHome(main)) out.push({ id: 'codex:main', kind: 'codex', app: 'ChatGPT', label: 'ChatGPT (main)', home: main });
  const tandem = path.join(home, 'tandem-chatgpt-desktop');
  let dirs = [];
  try { dirs = fs.readdirSync(tandem, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { /* none */ }
  for (const d of dirs) {
    const dir = path.join(tandem, d.name), profile = readJson(path.join(dir, 'profile.json'));
    const codexHome = path.join(dir, 'codex-home');
    if (!profile || !isHome(codexHome) || path.resolve(codexHome) === path.resolve(main)) continue;
    out.push({ id: `codex:${d.name}`, kind: 'codex', app: 'ChatGPT', label: `ChatGPT (${profile.label || d.name})`, home: codexHome });
  }
  return out;
}

/** The rollout files under a Codex home: thread id (the first id in the name) -> newest path. */
function rolloutFiles(home) {
  const out = new Map();
  const walk = (dir, depth) => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth < 3) walk(p, depth + 1);
      else if (e.isFile()) {
        const m = /^rollout-[\dT-]+?-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:_[0-9a-f-]+)?\.jsonl$/.exec(e.name);
        if (m && (!out.has(m[1]) || mtimeOf(p) > mtimeOf(out.get(m[1])))) out.set(m[1], p);
      }
    }
  };
  walk(path.join(home, 'sessions'), 0);
  walk(path.join(home, 'archived_sessions'), 0);
  return out;
}

/** A rollout's first record (session_meta: the thread's folder and start), read from at most its first 512 KB. */
function rolloutMeta(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(512 * 1024), n = fs.readSync(fd, buf, 0, buf.length, 0), nl = buf.subarray(0, n).indexOf(10);
    const j = JSON.parse(buf.subarray(0, nl < 0 ? n : nl).toString('utf8'));
    return j?.type === 'session_meta' ? j.payload ?? {} : {};
  } catch { return {}; } finally { if (fd !== undefined) fs.closeSync(fd); }
}

/** Thread names the app keeps in session_index.jsonl (one JSON a line; the last one for a thread wins). */
function indexNames(home) {
  const names = new Map();
  let text = '';
  try { text = fs.readFileSync(path.join(home, 'session_index.jsonl'), 'utf8'); } catch { return names; }
  for (const line of text.split('\n')) {
    try { const j = JSON.parse(line); if (j.id && j.thread_name) names.set(j.id, { name: j.thread_name, at: Date.parse(j.updated_at) || 0 }); } catch { /* a bad line */ }
  }
  return names;
}

/** A first message as a title: its own words (after "## My request:" when the app wrapped it), one line. */
export function titleFromMessage(text) {
  let t = String(text ?? '');
  const req = t.lastIndexOf('## My request:');
  if (req >= 0) t = t.slice(req + '## My request:'.length);
  t = t.replace(/\s+/g, ' ').trim();
  return t.length > 80 ? `${t.slice(0, 79).replace(/\s+\S*$/, '')}…` : t;
}

const parentOfSource = (source) => {
  try { return JSON.parse(source)?.subagent?.thread_spawn?.parent_thread_id ?? null; } catch { return null; }
};

/** A thread as a session (the fields sources.js's sessions have); the live state comes from its log. */
function threadSession(t, src) {
  const rollout = plainPath(t.rollout);
  const wrote = rollout ? mtimeOf(rollout) : 0;
  return {
    id: t.id, cliSessionId: t.id, app: 'codex', rollout: rollout && wrote ? rollout : null,
    title: (t.title || '').trim() || '(untitled)',
    cwd: plainPath(t.cwd), createdAt: t.createdAt || 0, lastActivityAt: Math.max(t.updatedAt || 0, wrote),
    // no turn fields in the thread table: the log decides whether a turn runs (turnState gives null)
    lastTurnEdgeAt: 0, latestUserFrameAt: 0, lastAssistantUuid: null,
    archived: !!t.archived, turns: 0, parentId: t.parentId ?? null, remote: false,
    status: null, detail: '', needsAction: '', summaryFor: null, recap: '', remoteTranscript: null, sourceId: src.id,
  };
}

/** The thread table, read-only; null when it cannot be read (no SQLite in this Node, or no table). */
function readThreadTable(home) {
  const file = path.join(home, 'state_5.sqlite');
  if (!DatabaseSync || !exists(file)) return null;
  let db;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    const rows = db.prepare('select * from threads').all();
    const parents = new Map();
    try { for (const e of db.prepare('select parent_thread_id, child_thread_id from thread_spawn_edges').all()) parents.set(e.child_thread_id, e.parent_thread_id); } catch { /* an older table set */ }
    return rows.map((r) => ({
      id: r.id, rollout: r.rollout_path, cwd: r.cwd, archived: r.archived,
      name: r.name ?? '', firstMessage: r.title || r.first_user_message || '',
      createdAt: r.created_at_ms ?? (r.created_at ? r.created_at * 1000 : 0),
      updatedAt: r.updated_at_ms ?? (r.updated_at ? r.updated_at * 1000 : 0),
      parentId: parents.get(r.id) ?? parentOfSource(r.source),
    }));
  } catch { return null; } finally { try { db?.close(); } catch { /* closed */ } }
}

// The thread list is read at most every few seconds (the office asks each second)
const THREADS_TTL_MS = 4000;
const threadCache = new Map();   // home -> { at, sessions }

/** Every thread of one Codex home, most recently active first. */
export function readCodexSessions(src, now = Date.now()) {
  const hit = threadCache.get(src.home);
  if (hit && now - hit.at < THREADS_TTL_MS) return hit.sessions;
  const names = indexNames(src.home), files = rolloutFiles(src.home);
  let threads = readThreadTable(src.home);
  if (!threads) {
    // no table: the rollouts on disk, named from the index file
    threads = [...files].map(([id, p]) => {
      const meta = rolloutMeta(p);
      return {
        id, rollout: p, cwd: meta.cwd ?? '', archived: p.includes(`${path.sep}archived_sessions${path.sep}`), name: '', firstMessage: '',
        createdAt: Date.parse(meta.timestamp ?? '') || 0, updatedAt: names.get(id)?.at ?? 0, parentId: null,
      };
    });
  }
  const sessions = threads.map((t) => {
    const rollout = t.rollout && exists(plainPath(t.rollout)) ? t.rollout : files.get(t.id) ?? null;
    const title = t.name || names.get(t.id)?.name || titleFromMessage(t.firstMessage);
    return threadSession({ ...t, rollout, title }, src);
  }).sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  threadCache.set(src.home, { at: now, sessions });
  return sessions;
}

/** A thread's log: its rollout file, named by the file (a thread can go on in a new rollout). */
export function codexTranscriptOf(session) {
  if (!session?.rollout) return null;
  return { id: path.basename(session.rollout, '.jsonl'), path: session.rollout };
}

// ---- the log, as Claude Code transcript records ------------------------------------------------------------------

const RESULT_MAX = 2000;

/**
 * The JavaScript string literal right after `key:` in a Codex script (its exec tool's input), decoded; with no key,
 * the script's first string literal (commands are often listed first, then run in a loop). '' if none.
 */
export function jsStringAfter(js, key) {
  const m = key ? new RegExp(`\\b${key}\\s*:\\s*(["'\`])`).exec(js) : /(["'`])/.exec(js);
  if (!m) return '';
  const q = m[1];
  let out = '';
  for (let i = m.index + m[0].length; i < js.length; i++) {
    const c = js[i];
    if (c === '\\') {
      const n = js[++i];
      out += n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' ? '' : n ?? '';
    } else if (c === q) return out;
    else if (q === '`' && c === '$' && js[i + 1] === '{') return out;   // a template: its fixed start only
    else out += c;
  }
  return out;
}

/** The first string literals of a script, decoded (a template's ${…} parts as "…"), in order. */
export function jsStrings(js, max = 8) {
  const out = [];
  let i = 0;
  while (i < js.length && out.length < max) {
    const c = js[i];
    if (c === '/' && js[i + 1] === '/') { const nl = js.indexOf('\n', i); i = nl < 0 ? js.length : nl; continue; }
    if (c !== '"' && c !== "'" && c !== '`') { i++; continue; }
    let s = '';
    for (i++; i < js.length && js[i] !== c;) {
      if (js[i] === '\\') {
        const n = js[i + 1];
        s += n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' ? '' : n ?? '';
        i += 2;
      } else if (c === '`' && js[i] === '$' && js[i + 1] === '{') {
        let depth = 1;
        for (i += 2; i < js.length && depth; i++) depth += js[i] === '{' ? 1 : js[i] === '}' ? -1 : 0;
        s += '…';
      } else s += js[i++];
    }
    i++;
    out.push(s);
  }
  return out;
}

/** A shell command for a label: a PowerShell here-string's opening @' says nothing, the script in it does. */
const cleanCommand = (s) => String(s ?? '').trim().replace(/^@['"]\s*/, '').trim();

/**
 * A Codex step as a tool call the office knows: its exec tool runs a small script that calls the real tools
 * (tools.exec_command for a shell command, tools.apply_patch for an edit, tools.web__run for a web search...), so the
 * first of those names the step.
 */
export function codexStep(name, input) {
  if (name === 'exec') {
    const js = String(input ?? '');
    const first = /\btools\.([A-Za-z0-9_$]+)\s*\(/.exec(js)?.[1];
    if (!first) return { name: 'Bash', input: { command: '', description: 'a script' } };
    if (first === 'exec_command') {
      // the command given as cmd: "…"; else (commands listed first and run in a loop, or a command put together from
      // pieces) the longest of the script's first strings
      const cmd = cleanCommand(jsStringAfter(js, 'cmd'))
        || jsStrings(js).map(cleanCommand).reduce((a, b) => (b.length > a.length ? b : a), '');
      return { name: 'Bash', input: { command: cmd } };
    }
    if (first === 'write_stdin') return { name: 'TaskOutput', input: {} };
    if (first === 'apply_patch') {
      const file = /\*\*\* (?:Update|Add|Delete) File: ([^"\\\n]+?)(?:\\n|\n|")/.exec(js)?.[1] ?? '';
      return { name: 'Edit', input: { file_path: file.includes('+') ? '' : file.trim() } };
    }
    if (first === 'web__run') {
      const q = jsStringAfter(js, 'q');
      return q ? { name: 'WebSearch', input: { query: q } } : { name: 'WebFetch', input: {} };
    }
    if (first === 'view_image') return { name: 'Read', input: { file_path: jsStringAfter(js, 'path') } };
    return { name: first, input: {} };     // an MCP tool (mcp__server__tool) or another of Codex's own
  }
  if (name === 'sleep' || name === 'wait') return { name: 'Bash', input: { command: 'sleep', description: 'Waited' } };
  if (name === 'update_plan') {
    // Codex's plan tool: { plan: [{ step, status }] }, read like the desktop app's task list
    let plan = [];
    try { plan = (typeof input === 'string' ? JSON.parse(input) : input)?.plan ?? []; } catch { /* not JSON */ }
    return { name: 'update_plan', input: { items: plan.map((p) => ({ content: String(p?.step ?? ''), status: p?.status ?? 'pending' })) } };
  }
  if (name === 'request_user_input_async' || name === 'request_user_input') return { name: 'AskUserQuestion', input: {} };
  if (name === 'shell' || name === 'local_shell' || name === 'exec_command') {
    let cmd = '';
    try { const a = typeof input === 'string' ? JSON.parse(input) : input ?? {}; cmd = Array.isArray(a.command) ? a.command.join(' ') : a.cmd ?? a.command ?? ''; } catch { /* not JSON */ }
    return { name: 'Bash', input: { command: String(cmd) } };
  }
  if (name === 'apply_patch') return { name: 'Edit', input: {} };
  return { name: String(name ?? 'tool'), input: {} };
}

const textOfContent = (content, type) =>
  Array.isArray(content) ? content.filter((b) => b?.type === type).map((b) => b.text ?? '').join('\n') : typeof content === 'string' ? content : '';

/** What the user typed, from a user message: the app's context notes left out, its "## My request:" wrapper taken off. */
export function userWords(text) {
  const t = String(text ?? '').trim();
  if (!t || t.startsWith('<') || /^# AGENTS\.md instructions/.test(t)) return '';
  const req = t.lastIndexOf('## My request:');
  return (req >= 0 ? t.slice(req + '## My request:'.length) : t).trim();
}

const outputText = (out) => {
  if (typeof out === 'string') return out;
  if (Array.isArray(out)) return out.map((b) => b?.text ?? '').join('\n');
  if (out && typeof out === 'object') return String(out.content ?? out.output ?? '');
  return '';
};

/** One rollout record as Claude Code transcript records (none for bookkeeping). */
export function codexRecord(j) {
  const p = j?.payload ?? {}, timestamp = j?.timestamp;
  const rec = (type, message, extra = {}) => ({ type, timestamp, uuid: p.id ?? p.call_id, message, ...extra });
  if (j?.type === 'response_item') {
    if (p.type === 'message' && p.role === 'user') {
      const words = userWords(textOfContent(p.content, 'input_text'));
      return words ? [rec('user', { role: 'user', content: words })] : [];
    }
    if (p.type === 'message' && p.role === 'assistant') {
      const text = textOfContent(p.content, 'output_text').trim();
      return text ? [rec('assistant', { role: 'assistant', model: 'codex', content: [{ type: 'text', text }] })] : [];
    }
    if ((p.type === 'custom_tool_call' || p.type === 'function_call') && p.call_id) {
      const step = codexStep(p.name, p.type === 'custom_tool_call' ? p.input : p.arguments);
      return [rec('assistant', { role: 'assistant', model: 'codex', content: [{ type: 'tool_use', id: p.call_id, name: step.name, input: step.input }] })];
    }
    if ((p.type === 'custom_tool_call_output' || p.type === 'function_call_output') && p.call_id) {
      const out = outputText(p.output).slice(0, RESULT_MAX);
      return [rec('user', { role: 'user', content: [{ type: 'tool_result', tool_use_id: p.call_id, content: out }] })];
    }
    return [];
  }
  if (j?.type === 'event_msg' && (p.type === 'task_complete' || p.type === 'turn_aborted')) {
    return [{ type: 'system', subtype: 'turn_duration', timestamp, aborted: p.type === 'turn_aborted' || undefined }];
  }
  return [];
}

/** Complete rollout lines -> complete transcript lines (JSONL, each ending in a newline). */
export function codexToClaude(text) {
  let out = '';
  for (const line of String(text).split('\n')) {
    if (!line.trim()) continue;
    let j;
    try { j = JSON.parse(line); } catch { continue; }
    for (const r of codexRecord(j)) out += `${JSON.stringify(r)}\n`;
  }
  return out;
}
