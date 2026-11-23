// Where session-office keeps its own files. Everything it writes lives under runtime/; the Claude desktop app's
// files are only ever read.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** The demo (npm run demo): example sessions instead of a desktop app's, everything kept apart in runtime-demo/. */
export const DEMO = !!process.env.SESSION_OFFICE_DEMO;
export const RUNTIME = path.join(ROOT, DEMO ? 'runtime-demo' : 'runtime');
/** The demo's own "desktop app": its session records and transcripts (demo.js writes them). */
export const DEMO_DIR = path.join(RUNTIME, 'demo');
/** The home folder Pixel Agents runs with: its ~/.pixel-agents and ~/.claude are these, not yours. */
export const OFFICE_HOME = path.join(RUNTIME, 'office-home');
export const MIRROR_ROOT = path.join(OFFICE_HOME, '.claude', 'projects');
export const PA_DIR = path.join(OFFICE_HOME, '.pixel-agents');
/** The rooms' name signs, loaded by Pixel Agents as an external asset directory. */
export const SIGNS_DIR = path.join(RUNTIME, 'signs');
export const SETTINGS_FILE = path.join(RUNTIME, 'settings.json');
/** Who is in the office and what each is doing, for the head office's and the reception's sessions (directory.js). */
export const DIRECTORY_FILE = path.join(RUNTIME, 'directory.md');
/** The questions typed in the office and their answers (asks.js); the folder its runs work in. */
export const ASKS_FILE = path.join(RUNTIME, 'asks.json');
export const ASKS_DIR = path.join(RUNTIME, 'asks');
/** Where the office's own build appends each question typed in the office, for session-office to take. */
export const ASK_INBOX_FILE = 'session-office-asks.jsonl';
export const OFFICE_LOG = path.join(RUNTIME, 'office.log');
/**
 * Pixel Agents itself: session-office's own build of it when there is one (the repository this folder is in, or a
 * clone named pixel-agents next to it; its build adds the session cards, the Ask box, breaks, visits and day and
 * night), else the npm package. SESSION_OFFICE_PIXEL_AGENTS names another folder.
 */
const isPixelAgents = (dir) => {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).name === 'pixel-agents'; } catch { return false; }
};
const FORK = path.resolve(process.env.SESSION_OFFICE_PIXEL_AGENTS
  || (isPixelAgents(path.join(ROOT, '..')) ? path.join(ROOT, '..') : path.join(ROOT, '..', 'pixel-agents')));
export const PA_PACKAGE = fs.existsSync(path.join(FORK, 'dist', 'cli.js')) ? FORK : path.join(ROOT, 'node_modules', 'pixel-agents');
export const PA_IS_FORK = PA_PACKAGE === FORK;
/** What the office's own build reads each second: per character its state, label and card; the messages sent. */
export const EXTRA_FILE = 'session-office.json';
/** Each session's latest replies (insight.js), read by the office's reading box only while it is open. */
export const ANSWERS_FILE = 'session-office-answers.json';

/** Every write goes through this: a path outside runtime/ is refused. */
export function ownPath(p) {
  const r = path.resolve(p);
  if (!r.startsWith(RUNTIME + path.sep)) throw new Error(`refusing to write outside runtime/: ${r}`);
  return r;
}
