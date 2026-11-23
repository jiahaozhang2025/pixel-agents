// The sessions of a Claude desktop app, read from its session records, and the transcript of each.
// Read-only: nothing here opens a file for writing. Only the session records (claude-code-sessions/**/local_*.json)
// and the transcripts (projects/*/*.jsonl) are read, never the app's other files (some of them hold sign-in tokens).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEMO, DEMO_DIR } from './paths.js';

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };

/** The desktop apps on this machine: the main one, and each profile of tandem-claude-desktop (the demo: its own). */
export function detectSources() {
  if (DEMO) {
    return [{
      id: 'demo', label: 'Demo (example sessions)',
      sessionsDir: path.join(DEMO_DIR, 'claude-code-sessions'), projectsDir: path.join(DEMO_DIR, 'projects'),
    }];
  }
  const home = os.homedir();
  const appdata = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const out = [];
  const main = {
    id: 'main', label: 'Claude (main)',
    sessionsDir: path.join(appdata, 'Claude', 'claude-code-sessions'),
    projectsDir: path.join(home, '.claude', 'projects'),
  };
  if (exists(main.sessionsDir)) out.push(main);
  const tandem = path.join(home, 'tandem-claude-desktop');
  let dirs = [];
  try { dirs = fs.readdirSync(tandem, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { /* none */ }
  for (const d of dirs) {
    const dir = path.join(tandem, d.name);
    let profile;
    try { profile = JSON.parse(fs.readFileSync(path.join(dir, 'profile.json'), 'utf8')); } catch { continue; }
    const src = {
      id: `tandem:${d.name}`, label: `Claude (${profile.label || d.name})`,
      sessionsDir: path.join(dir, 'electron', 'claude-code-sessions'),
      projectsDir: path.join(dir, 'claude-code', 'projects'),
    };
    if (exists(src.sessionsDir)) out.push(src);
  }
  return out;
}

function recordFiles(dir, depth = 0, out = []) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && depth < 3) recordFiles(p, depth + 1, out);
    else if (e.isFile() && /^local_.*\.json$/.test(e.name)) out.push(p);
  }
  return out;
}

/** The fields of a session record this tool uses; nothing else (no SSH settings, no permissions) is kept. */
export function toSession(j) {
  const s = j.postTurnSummary ?? null;
  return {
    id: j.sessionId,
    cliSessionId: j.cliSessionId ?? null,
    title: (j.title || '').trim() || '(untitled)',
    cwd: j.cwd || j.originCwd || '',
    createdAt: j.createdAt ?? 0,
    lastActivityAt: j.lastActivityAt ?? j.createdAt ?? 0,
    // live turn edges: a turn ending moves lastTurnEdgeAt, the user sending something moves latestUserFrameAt
    lastTurnEdgeAt: j.lastTurnEdgeAt ?? 0,
    latestUserFrameAt: j.latestUserFrameAt ?? 0,
    lastAssistantUuid: j.lastAssistantUuid ?? null,
    archived: !!j.isArchived,
    turns: j.completedTurns ?? 0,
    parentId: j.spawnedFrom?.sessionId ?? j.dispatchParentId ?? null,
    remote: !!j.sshConfig,
    status: s?.status_category ?? null,
    detail: s?.status_detail ?? '',
    needsAction: s?.needs_action ?? '',
    summaryFor: j.postTurnSummaryFor ?? null,
    recap: j.turnWrapUp?.description ?? '',
    remoteTranscript: j.sshRemoteTranscriptPath ? path.posix.basename(j.sshRemoteTranscriptPath, '.jsonl') : null,
  };
}

// The records are read every second and some are large: a record is parsed again only when it changed on disk.
const recordCache = new Map();   // path -> { mtimeMs, size, session }

function readRecord(f) {
  let st;
  try { st = fs.statSync(f); } catch { recordCache.delete(f); return null; }
  const hit = recordCache.get(f);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit.session;
  let j;
  try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return hit?.session ?? null; }   // being rewritten
  const session = j && typeof j.sessionId === 'string' ? toSession(j) : null;
  recordCache.set(f, { mtimeMs: st.mtimeMs, size: st.size, session });
  return session;
}

/**
 * Every session of one desktop app, most recently active first. A record being rewritten is skipped this time; a
 * session recorded under more than one account folder is taken once, from its most recently active record.
 */
export function readSessions(source) {
  const byId = new Map();
  for (const f of recordFiles(source.sessionsDir)) {
    const s = readRecord(f);
    if (!s) continue;
    const prev = byId.get(s.id);
    if (!prev || s.lastActivityAt > prev.lastActivityAt) byId.set(s.id, s);
  }
  return [...byId.values()].sort((a, b) => b.lastActivityAt - a.lastActivityAt);
}

/** transcript id -> path, over projects/<folder>/<id>.jsonl (helper-agent logs, agent-*.jsonl, are left out). */
export function indexTranscripts(projectsDir) {
  const index = new Map();
  let dirs = [];
  try { dirs = fs.readdirSync(projectsDir, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return index; }
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(projectsDir, d.name)); } catch { continue; }
    for (const f of files) {
      if (!f.endsWith('.jsonl') || f.startsWith('agent-')) continue;
      const id = f.slice(0, -'.jsonl'.length), p = path.join(projectsDir, d.name, f), prev = index.get(id);
      if (!prev || mtimeOf(p) > mtimeOf(prev)) index.set(id, p);
    }
  }
  return index;
}

export function mtimeOf(p) { try { return fs.statSync(p).mtimeMs; } catch { return 0; } }

export function transcriptOf(session, index) {
  for (const id of [session.cliSessionId, session.remoteTranscript]) if (id && index.has(id)) return { id, path: index.get(id) };
  return null;
}
