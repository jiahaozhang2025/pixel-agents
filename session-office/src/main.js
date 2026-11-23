// session-office: a small window to choose which sessions of a Claude desktop app appear in a Pixel Agents office
// and what they and their groups are called, then keeps the office in step with those sessions.
// Towards the desktop app it is read-only: it reads session records and transcripts, and writes only under runtime/.
//
//   node src/main.js [--gui-port 4310] [--office-port 3100] [--no-window]      (npm start; npm run demo: demo.js)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { bodyOf, directoryText } from './directory.js';
import { hookEvents } from './events.js';
import { Insight, turnState } from './insight.js';
import { buildLayout, GROUP_COLORS } from './layout.js';
import { Mirrors, linesBefore } from './mirror.js';
import { uniqueNames } from './names.js';
import { Office, bundledLayoutRevision, forgetSeats, writeAnswers, writeExtra, writeLayout, writeOfficeConfig } from './office.js';
import {
  ASK_INBOX_FILE, ASKS_DIR, ASKS_FILE, DEMO, DIRECTORY_FILE, PA_DIR, PA_IS_FORK, PA_PACKAGE, ROOT, RUNTIME, SETTINGS_FILE, SIGNS_DIR,
  ownPath,
} from './paths.js';
import { Asks } from './asks.js';
import { writePropAssets } from './props.js';
import { writeSignAssets } from './signs.js';
import { piecesNamed, writeWallAssets } from './walls.js';
import { forgetEdits, withYourEdits } from './edits.js';
import { detectSources, indexTranscripts, mtimeOf, readSessions, transcriptOf } from './sources.js';

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
/** The staff "groups" of the setup window: a session put in one sits at the head's desk or the reception counter. */
const STAFF = { __head: { role: 'head', label: 'Head office' }, __reception: { role: 'reception', label: 'Reception' } };
const GUI_PORT = +arg('--gui-port', 4310);
const office = new Office({ port: +arg('--office-port', 3100) });
const mirrors = new Mirrors();
const insight = new Insight();
// in the demo, questions are answered from its example replies instead of by Claude
const asks = new Asks({ file: ASKS_FILE, dir: ASKS_DIR, run: DEMO ? (await import('./demo-office.js')).demoRun : undefined });

fs.mkdirSync(RUNTIME, { recursive: true });
let settings = { suggestHours: 24, selection: null };
try { settings = { ...settings, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) }; } catch { /* first run */ }
const saveSettings = () => fs.writeFileSync(ownPath(SETTINGS_FILE), JSON.stringify(settings, null, 1));

let applied = null;          // { source, members: [{ id, fileId, src, dirName, groupLabel }] }
const adopted = new Set();   // mirror paths the office has been told about
const lastSummary = new Map();
let busy = '';

const sourceById = (id) => { const all = detectSources(); return all.find((s) => s.id === id) ?? all[0] ?? null; };

// ---- what the window shows --------------------------------------------------------------------------------------

function snapshot(sourceId) {
  const sources = detectSources(), src = sources.find((s) => s.id === sourceId) ?? sources[0];
  const base = {
    sources: sources.map(({ id, label }) => ({ id, label })), suggestHours: settings.suggestHours, colors: GROUP_COLORS,
    selection: settings.selection, busy,
    office: { running: office.running, url: office.running ? office.url() : '', error: office.error, members: applied?.members.length ?? 0 },
  };
  if (!src) return { ...base, sourceId: null, sessions: [] };
  const idx = indexTranscripts(src.projectsDir), now = Date.now(), hours = settings.suggestHours;
  const sessions = readSessions(src).map((s) => {
    const t = transcriptOf(s, idx), wrote = t ? mtimeOf(t.path) : 0;
    return {
      id: s.id, title: s.title, cwd: s.cwd, parentId: s.parentId, archived: s.archived, remote: s.remote, turns: s.turns,
      lastActivityAt: Math.max(s.lastActivityAt, wrote), status: s.status, detail: s.detail, needsAction: s.needsAction,
      recap: s.recap, hasTranscript: !!t, activeNow: !!t && now - wrote < 90_000,
      suggested: !s.archived && !!t && now - Math.max(s.lastActivityAt, wrote) < hours * 3600e3,
    };
  });
  return { ...base, sourceId: src.id, sessions };
}

/**
 * selection: { sourceId, groups: [{ key, label, color }], members: [{ id, name, groupKey }] } in display order. A
 * member whose groupKey is one of STAFF's sits at the head's desk (the manager) or behind the reception counter, one
 * session each.
 */
function plan(selection) {
  const src = sourceById(selection.sourceId);
  if (!src) throw new Error('no Claude desktop app found on this PC');
  const byId = new Map(readSessions(src).map((s) => [s.id, s])), idx = indexTranscripts(src.projectsDir);
  const groupLabels = uniqueNames(selection.groups.map((g, i) => g.label?.trim() || `Group ${i + 1}`));
  const rows = [], seen = new Set();
  for (const [key, { role, label }] of Object.entries(STAFF)) {
    const m = selection.members.find((x) => x.groupKey === key);
    const s = m && byId.get(m.id), t = s && transcriptOf(s, idx);
    if (!t || seen.has(t.path)) continue;
    seen.add(t.path);
    rows.push({ id: s.id, name: m.name?.trim() || s.title, group: -1, role, roomLabel: label, fileId: t.id, src: t.path });
  }
  selection.groups.forEach((g, gi) => {
    for (const m of selection.members.filter((x) => x.groupKey === g.key)) {
      const s = byId.get(m.id), t = s && transcriptOf(s, idx);
      if (!t || seen.has(t.path)) continue;        // one desk per transcript
      seen.add(t.path);
      rows.push({ id: s.id, name: m.name?.trim() || s.title, group: gi, fileId: t.id, src: t.path });
    }
  });
  const dirNames = uniqueNames(rows.map((r) => r.name));
  const all = rows.map((r, i) => ({ ...r, dirName: dirNames[i], groupLabel: r.role ? r.roomLabel : groupLabels[r.group] }));

  // per room, the session tree as the desktop app records it: a session's parent is its nearest ancestor in the same
  // room (an archived or unticked session in between is skipped over)
  const rooms = [];
  selection.groups.forEach((g, gi) => {
    const ms = all.filter((m) => m.group === gi), ids = new Set(ms.map((m) => m.id));
    if (!ms.length) return;
    const parentIn = (id) => {
      for (let p = byId.get(id)?.parentId, n = 0; p && n < 100; p = byId.get(p)?.parentId, n++) if (ids.has(p)) return p;
      return null;
    };
    rooms.push({ label: groupLabels[gi], color: g.color, people: ms.map((m) => ({ id: m.id, parent: parentIn(m.id) })) });
  });
  const staff = Object.fromEntries(all.filter((m) => m.role).map((m) => [m.role, m.id]));
  const built = buildLayout(rooms, { revision: bundledLayoutRevision(), staff });
  const deskOf = new Map([...built.rooms.flatMap((r) => r.desks), ...built.staff].map((d) => [d.id, d]));
  const members = all.map((m) => ({ ...m, deskArea: deskOf.get(m.id).area, lead: deskOf.get(m.id).head }));
  return { src, members, ...built };
}

const wanted = () => applied.members.map((m) => ({ key: m.id, src: m.src, dirName: m.dirName, fileId: m.fileId }));

async function apply(selection) {
  const p = plan(selection);
  if (!p.members.length) throw new Error('choose at least one session whose transcript is on this PC');
  busy = 'starting the office…';
  try {
    await office.stop();
    // your own changes to the layout, made in the office's editor, made again to this floor plan
    const mine = withYourEdits(p.layout, path.join(PA_DIR, 'layout.json'));
    const used = [...mine.layout.furniture.map((f) => f.type), ...(mine.layout.collection ?? []).map((x) => x.type ?? '')];
    const walls = new Map([...p.walls, ...piecesNamed(used)].map((w) => [w.id, w]));
    writeSignAssets(SIGNS_DIR, p.signs);
    writePropAssets(SIGNS_DIR);
    writeWallAssets(SIGNS_DIR, [...walls.values()]);
    writeLayout(mine.layout);
    mine.commit();
    writeOfficeConfig(Object.fromEntries(p.members.map((m) => [m.dirName, [m.deskArea]])), [SIGNS_DIR]);
    forgetSeats();
    applied = { source: p.src, members: p.members };
    adopted.clear();
    mirrors.clear();
    insight.tracks.clear();
    mirrors.sync(wanted());
    feedSeeds();
    settings.selection = selection;
    saveSettings();
    await office.start();
    await adoptNew();
    if (mine.changes) console.log(`office: your layout changes: ${mine.kept} kept, ${mine.dropped} no longer fit the floor plan`);
    return {
      rooms: p.rooms, groups: new Set(p.rooms.map((r) => r.label)).size, count: p.members.length,
      edits: { kept: mine.kept, dropped: mine.dropped },
    };
  } finally { busy = ''; }
}

async function adoptNew() {
  for (const m of applied?.members ?? []) {
    const dest = mirrors.destOf({ dirName: m.dirName, fileId: m.fileId });
    if (adopted.has(dest) || !fs.existsSync(dest)) continue;
    if (m.previous && adopted.has(m.previous.dest)) {
      await office.switchTranscript(m.previous.fileId, m.fileId, dest);   // the same character, a new transcript
      adopted.delete(m.previous.dest);
    } else await office.adopt(m.fileId, dest);
    m.previous = null;
    adopted.add(dest);
  }
}

const memberIds = () => new Set(applied?.members.map((m) => m.id) ?? []);

/** How far back before a new copy's tail the transcript is read for what it holds (its latest replies and what started them). */
const HISTORY_BYTES = 3 * 1024 * 1024;

/**
 * The transcripts copied anew: what they already hold (plan, last actions, latest replies) is read, from the copy and
 * the source just before it; their old messages are not news.
 */
function feedSeeds() {
  const ids = memberIds();
  for (const { key, dest, src, start } of mirrors.seeded ?? []) {
    let text = '';
    try { text = fs.readFileSync(dest, 'utf8'); } catch { continue; }
    try { text = linesBefore(src, start, HISTORY_BYTES) + text; } catch { /* the source is busy: the copy alone */ }
    insight.reset(key);
    insight.feed(key, text, ids, { seed: true });
  }
}

/** The office's own build reads this each second; written when it changed, and every 10 s (so it knows we are alive). */
let lastExtra = '', lastExtraAt = 0, lastDirectory = '', directoryNow = '';
function publishExtra(byId) {
  if (!applied) return;
  const snap = { ...insight.snapshot(applied.members, byId), asks: asks.snapshot() }, text = JSON.stringify(snap);
  // the directory the staff sessions read: rewritten when anything in it changed
  const dir = directoryText(applied.members, byId, snap.agents);
  directoryNow = dir;
  if (bodyOf(dir) !== lastDirectory) {
    try { fs.writeFileSync(ownPath(DIRECTORY_FILE), dir); lastDirectory = bodyOf(dir); } catch (e) { console.error('[directory]', e.message); }
  }
  if (!PA_IS_FORK) return;
  if (text === lastExtra && Date.now() - lastExtraAt < 10_000) return;
  lastExtra = text;
  lastExtraAt = Date.now();
  try { writeExtra({ ...snap, at: Date.now() }); } catch (e) { console.error('[extra]', e.message); }
}

/** The sessions' latest replies, for the office's reading box: written when one changed. */
let lastAnswers = '';
function publishAnswers() {
  if (!applied || !PA_IS_FORK) return;
  const snap = insight.answersSnapshot(applied.members), text = JSON.stringify(snap);
  if (text === lastAnswers) return;
  try { writeAnswers(snap); lastAnswers = text; } catch (e) { console.error('[answers]', e.message); }
}

/** The questions the office page posted since the last look (its server appends them to a file; it is taken whole). */
function takeAskInbox() {
  const file = path.join(PA_DIR, ASK_INBOX_FILE), taking = `${file}.taking`;
  if (!fs.existsSync(file)) return [];
  try { fs.renameSync(ownPath(file), ownPath(taking)); } catch { return []; }      // being appended to: next tick
  let text = '';
  try { text = fs.readFileSync(taking, 'utf8'); } finally { fs.rmSync(ownPath(taking), { force: true }); }
  return text.split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

// ---- keeping the office in step ---------------------------------------------------------------------------------

let ticks = 0, ticking = false;
async function tick() {
  if (!applied || busy || ticking) return;
  ticking = true;
  try { await step(); } finally { ticking = false; }
}

async function step() {
  ticks++;
  const byId = new Map(readSessions(applied.source).map((s) => [s.id, s]));
  if (ticks % 10 === 0) {
    // a /clear, or a remote CLI started again under a new id, starts a new transcript: follow the session to it
    const idx = indexTranscripts(applied.source.projectsDir);
    for (const m of applied.members) {
      const s = byId.get(m.id), t = s && transcriptOf(s, idx);
      if (t && t.path !== m.src) {
        if (!m.previous) m.previous = { fileId: m.fileId, dest: mirrors.destOf({ dirName: m.dirName, fileId: m.fileId }) };
        m.src = t.path; m.fileId = t.id;
      }
    }
  }
  const added = mirrors.sync(wanted());
  feedSeeds();
  const ids = memberIds();
  for (const [id, text] of added) { insight.feed(id, text, ids); asks.watch(id, text); }
  // questions typed in the office: taken from the office's inbox, answered a couple at a time
  asks.ingest(takeAskInbox(), applied.members);
  asks.pump({ members: applied.members, sessions: byId, directory: directoryNow, asksFile: ASKS_FILE });
  publishExtra(byId);
  publishAnswers();
  if (!office.running) return;
  await adoptNew();
  for (const [id, text] of added) {
    const m = applied.members.find((x) => x.id === id);
    if (!m) continue;
    for (const e of hookEvents(text, (m.spawnIds ??= new Set()))) await office.post({ session_id: m.fileId, ...e });
  }
  if (ticks % 5 === 0) {
    // the desktop app says a session is blocked or needs you: show it waiting for input (unless it is at work again:
    // the summary of a turn can be written after the next one began)
    for (const m of applied.members) {
      const s = byId.get(m.id);
      if (!s) continue;
      const key = `${s.summaryFor}|${s.status}|${s.needsAction}`, before = lastSummary.get(m.id);
      lastSummary.set(m.id, key);
      if (before !== undefined && before !== key && (s.status === 'blocked' || s.needsAction) && turnState(s)?.state !== 'working') {
        await office.post({ session_id: m.fileId, hook_event_name: 'Notification', notification_type: 'idle_prompt', message: s.detail });
      }
    }
  }
}
setInterval(() => { tick().catch((e) => console.error('[tick]', e.message)); }, 1000);

// ---- the window -------------------------------------------------------------------------------------------------

function openWindow(url, w, h) {
  const edge = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => fs.existsSync(p));
  const opts = { detached: true, stdio: 'ignore' };
  if (edge) {
    spawn(edge, [`--app=${url}`, `--window-size=${w},${h}`, `--user-data-dir=${ownPath(path.join(RUNTIME, 'window-profile'))}`,
      '--no-first-run', '--no-default-browser-check'], opts).unref();
  } else spawn('cmd', ['/c', 'start', '', url], opts).unref();
}

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve, reject) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 1e6) req.destroy(); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
});

const server = http.createServer(async (req, res) => {
  // only this machine, by its own name (a page elsewhere that resolves its name to 127.0.0.1 is refused)
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? '')) return send(res, 403, { error: 'forbidden' });
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      return send(res, 200, fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8'), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/state') return send(res, 200, snapshot(url.searchParams.get('source')));
    if (req.method === 'POST' && url.pathname === '/api/preview') {
      const { rooms, members, building } = plan(await readBody(req));
      return send(res, 200, { rooms, building, members: members.map(({ id, dirName, groupLabel, lead, role }) => ({ id, dirName, groupLabel, lead, role })) });
    }
    if (req.method === 'POST' && url.pathname === '/api/apply') return send(res, 200, await apply(await readBody(req)));
    if (req.method === 'POST' && url.pathname === '/api/settings') {
      const b = await readBody(req);
      if (Number.isFinite(b.suggestHours) && b.suggestHours > 0) settings.suggestHours = b.suggestHours;
      saveSettings();
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/open-office') {
      if (!office.running) return send(res, 409, { error: 'the office is not running: apply a selection first' });
      openWindow(office.url(), 1280, 860);
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/forget-edits') {
      // throw away your own changes to the layout and build the office again as session-office lays it out
      forgetEdits();
      if (!settings.selection) return send(res, 200, { ok: true });
      return send(res, 200, await apply(settings.selection));
    }
    if (req.method === 'POST' && url.pathname === '/api/stop-office') {
      await office.stop();
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'not found' });
  } catch (e) {
    return send(res, 400, { error: e.message });
  }
});

server.listen(GUI_PORT, '127.0.0.1', async () => {
  const gui = `http://127.0.0.1:${GUI_PORT}/`;
  console.log(`session-office: ${gui}   (office on port ${office.port}; Ctrl+C to stop)`);
  console.log(`Pixel Agents: ${PA_IS_FORK ? 'session-office build at ' : 'npm package at '}${PA_PACKAGE}`);
  if (!process.argv.includes('--no-window')) openWindow(gui, 1180, 860);
  if (settings.selection) {
    try { const r = await apply(settings.selection); console.log(`office: ${r.count} sessions in ${r.groups} groups`); }
    catch (e) { console.error(`office: ${e.message}`); }
  }
});

const quit = () => { if (office.child) office.child.kill(); process.exit(0); };
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
