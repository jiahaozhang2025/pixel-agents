// Runs Pixel Agents (session-office's own build of it, else the npm package; see paths.js) as a child process whose
// home folder is runtime/office-home: its
// ~/.pixel-agents and the ~/.claude it watches are session-office's own, so it never sees or edits your real
// Claude settings. Also writes its layout and config there, and sends it the hook events that adopt each session.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ANSWERS_FILE, EXTRA_FILE, OFFICE_HOME, OFFICE_LOG, PA_DIR, PA_PACKAGE, ownPath } from './paths.js';

const readJson = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; } };

function writeJsonAtomic(file, value) {
  fs.mkdirSync(ownPath(path.dirname(file)), { recursive: true });
  const tmp = ownPath(`${file}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1));
  fs.renameSync(tmp, ownPath(file));
}

export function packageVersion() { return readJson(path.join(PA_PACKAGE, 'package.json'), {}).version ?? '0.0.0'; }

/** The layoutRevision of the bundled default layout: a smaller one would make Pixel Agents reset ours. */
export function bundledLayoutRevision() {
  const dir = path.join(PA_PACKAGE, 'dist', 'assets');
  let best = 1;
  try {
    for (const f of fs.readdirSync(dir)) if (/^default-layout.*\.json$/.test(f)) best = Math.max(best, readJson(path.join(dir, f), {}).layoutRevision ?? 1);
  } catch { /* package missing: start() reports it */ }
  return best;
}

export function writeLayout(layout) { writeJsonAtomic(path.join(PA_DIR, 'layout.json'), layout); }

/** The extras the office's own build shows (see insight.js); written whole each time, read by its page. */
export function writeExtra(value) { writeJsonAtomic(path.join(PA_DIR, EXTRA_FILE), value); }

/** The sessions' latest replies (Insight.answersSnapshot), for the office's reading box. */
export function writeAnswers(value) { writeJsonAtomic(path.join(PA_DIR, ANSWERS_FILE), value); }

/**
 * Pixel Agents' config, keeping whatever it wrote itself: watch every session, always show labels, no hook install,
 * each character's folder name mapped to its desk's Area, and our asset directories (the signs) loaded.
 */
export function writeOfficeConfig(areaMappings, assetDirs = []) {
  const file = path.join(PA_DIR, 'config.json'), cfg = readJson(file, {});
  cfg.externalAssetDirectories = assetDirs;
  cfg.standalone = {
    ...(cfg.standalone ?? {}), watchAllSessions: true, alwaysShowLabels: true, hooksInfoShown: true,
    soundEnabled: cfg.standalone?.soundEnabled ?? false, areaMappings,
    // as the office records it (major.minor), so that it never announces an update
    lastSeenVersion: packageVersion().split('.').slice(0, 2).join('.'),
  };
  cfg.hooksConsent = { ...(cfg.hooksConsent ?? {}), claude: 'declined' };
  cfg.hooksEnabled = { ...(cfg.hooksEnabled ?? {}), claude: false };
  writeJsonAtomic(file, cfg);
}

/** Drop the seats Pixel Agents remembered from the last office: in a new floor plan they would be the wrong desks. */
export function forgetSeats() {
  fs.rmSync(ownPath(path.join(PA_DIR, 'standalone-state.json')), { force: true });
}

export class Office {
  constructor({ port = 3100 } = {}) {
    this.port = port;
    this.child = null;
    this.error = '';
  }

  get running() { return !!this.child && this.child.exitCode === null; }

  async start() {
    if (this.running) return;
    const cli = path.join(PA_PACKAGE, 'dist', 'cli.js');
    if (!fs.existsSync(cli)) throw new Error('Pixel Agents is not installed: run npm install in the session-office folder');
    fs.mkdirSync(ownPath(PA_DIR), { recursive: true });
    if (await this.healthy()) await this.stopLeftover();
    const log = fs.openSync(ownPath(OFFICE_LOG), 'a');
    const env = {
      ...process.env, USERPROFILE: OFFICE_HOME, HOME: OFFICE_HOME, CLAUDE_CONFIG_DIR: path.join(OFFICE_HOME, '.claude'),
    };
    this.error = '';
    this.child = spawn(process.execPath, [cli, '--port', String(this.port), '--host', '127.0.0.1', '--no-terminal'], {
      cwd: OFFICE_HOME, env, stdio: ['ignore', log, log], windowsHide: true,
    });
    this.child.on('exit', (code) => { if (code) this.error = `Pixel Agents stopped (exit ${code}); see runtime/office.log`; });
    fs.closeSync(log);
    for (let i = 0; i < 60; i++) {
      if (!this.running) throw new Error(this.error || 'Pixel Agents did not start; see runtime/office.log');
      if (await this.healthy()) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Pixel Agents did not answer on port ${this.port}; see runtime/office.log`);
  }

  async stop() {
    if (!this.running) { this.child = null; return; }
    const child = this.child;
    await new Promise((resolve) => { child.once('exit', resolve); child.kill(); setTimeout(resolve, 4000); });
    this.child = null;
  }

  /** An office an earlier run left behind (it crashed before stopping it): only ever one of our own home's servers. */
  async stopLeftover() {
    const pid = readJson(path.join(PA_DIR, 'server.json'), {}).pid;
    if (!Number.isSafeInteger(pid)) throw new Error(`port ${this.port} is taken by another program: use --office-port`);
    try { process.kill(pid); } catch { /* already gone */ }
    for (let i = 0; i < 20 && (await this.healthy()); i++) await new Promise((r) => setTimeout(r, 250));
  }

  healthy() {
    return new Promise((resolve) => {
      const req = http.get({ host: '127.0.0.1', port: this.port, path: '/api/health', timeout: 1000 }, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => { req.destroy(); resolve(false); });
    });
  }

  /** The office page with the server's token: whoever has it may also rearrange seats. */
  url() {
    let token = '';
    try { token = fs.readFileSync(path.join(PA_DIR, 'standalone-token'), 'utf8').trim(); } catch { /* not yet written */ }
    return `http://127.0.0.1:${this.port}/${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  }

  /** The hook token of our own server, from its registry entry. */
  hookToken() {
    const dir = path.join(PA_DIR, 'servers');
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return null; }
    for (const f of files) {
      const e = readJson(path.join(dir, f), null);
      if (e && e.port === this.port && e.pid && typeof e.token === 'string') return e.token;
    }
    return null;
  }

  /** Send one hook event, as Claude Code's own hook script would. */
  post(event) {
    const token = this.hookToken();
    if (!this.running || !token) return Promise.resolve(false);
    const body = JSON.stringify(event);
    return new Promise((resolve) => {
      const req = http.request({
        host: '127.0.0.1', port: this.port, path: '/api/hooks/claude', method: 'POST', timeout: 2000,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), Authorization: `Bearer ${token}` },
      }, (res) => { res.resume(); resolve(res.statusCode < 300); });
      req.on('error', () => resolve(false));
      req.on('timeout', () => { req.destroy(); resolve(false); });
      req.end(body);
    });
  }

  /** Adopt one mirrored transcript as an agent: SessionStart stages it, Stop confirms it (and leaves it idle). */
  async adopt(sessionId, transcriptPath) {
    const cwd = path.dirname(transcriptPath);
    await this.post({ session_id: sessionId, hook_event_name: 'SessionStart', source: 'startup', cwd, transcript_path: transcriptPath });
    await this.post({ session_id: sessionId, hook_event_name: 'Stop', cwd, transcript_path: transcriptPath });
  }

  /**
   * A session went on in a new transcript (a /clear, or its remote CLI started again under a new id): hand its
   * character over to it, as Claude Code's own /clear does (SessionEnd, then SessionStart from the same folder),
   * so it keeps its seat instead of a second character appearing next to an old one that stays idle.
   */
  async switchTranscript(oldId, newId, transcriptPath) {
    const cwd = path.dirname(transcriptPath);
    await this.post({ session_id: oldId, hook_event_name: 'SessionEnd', reason: 'clear', cwd });
    await this.post({ session_id: newId, hook_event_name: 'SessionStart', source: 'clear', cwd, transcript_path: transcriptPath });
    await this.post({ session_id: newId, hook_event_name: 'Stop', cwd, transcript_path: transcriptPath });
  }
}
