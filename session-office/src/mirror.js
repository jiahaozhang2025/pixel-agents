// A copy of each chosen session's transcript inside the office's own home, in a folder named after the session
// (Pixel Agents names a character after that folder). Only complete lines are copied, and only new ones after the
// first tail; the source is opened for reading only, so the session writing it is never disturbed. A log in another
// app's format (a Codex rollout) is translated as it is copied (the entry's `translate`), so the copy, and the text
// sync() returns, are always Claude Code transcript lines.
import fs from 'node:fs';
import path from 'node:path';
import { MIRROR_ROOT, ownPath } from './paths.js';

/** How much of the end of a transcript the first copy takes (enough for the context gauge and Pixel Agents' 3 KB minimum). */
export const SEED_BYTES = 256 * 1024;

function readRange(file, start, end) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(end - start);
    let got = 0;
    while (got < buf.length) {
      const n = fs.readSync(fd, buf, got, buf.length - got, start + got);
      if (n === 0) break;
      got += n;
    }
    return buf.subarray(0, got);
  } finally { fs.closeSync(fd); }
}

/** The whole lines of `file` in the `bytes` before offset `end` (a line start): history older than a copy's first tail. */
export function linesBefore(file, end, bytes) {
  if (end <= 0) return '';
  const start = Math.max(0, end - bytes), buf = readRange(file, start, end);
  const from = start > 0 ? buf.indexOf(10) + 1 : 0;   // the first line is cut (none found: nothing whole)
  return from > 0 || start === 0 ? buf.subarray(from).toString('utf8') : '';
}

export class Mirrors {
  constructor(root = MIRROR_ROOT, { guard = ownPath } = {}) {
    this.root = root;
    this.guard = guard;
    this.live = new Map();      // key -> { src, dest, offset }
  }

  destOf(w) { return path.join(this.root, w.dirName, `${w.fileId}.jsonl`); }

  /**
   * Bring the copies in line with `wanted` ([{ key, src, dirName, fileId, translate?, seedBytes? }]): new ones are
   * seeded from the tail of the source, kept ones take the lines added since, and the rest are removed. Returns, per
   * key, the text appended now.
   */
  sync(wanted) {
    const added = new Map(), keep = new Set();
    this.seeded = [];             // keys whose copy was (re)started this time: [{ key, dest, src, start, translate }]
    for (const w of wanted) {
      keep.add(w.key);
      const dest = this.destOf(w), cur = this.live.get(w.key);
      if (cur && (cur.src !== w.src || cur.dest !== dest)) this.drop(w.key);
      try {
        if (!this.live.has(w.key)) this.seed(w.key, w.src, dest, w);
        else {
          const text = this.pull(this.live.get(w.key));
          if (text) added.set(w.key, text);
        }
      } catch { /* the source is gone or busy for a moment: try again next time */ }
    }
    for (const key of [...this.live.keys()]) if (!keep.has(key)) this.drop(key);
    return added;
  }

  seed(key, src, dest, { translate = null, seedBytes = SEED_BYTES } = {}) {
    const size = fs.statSync(src).size, start = Math.max(0, size - seedBytes), buf = readRange(src, start, size);
    let from = 0;
    if (start > 0) { const nl = buf.indexOf(10); from = nl < 0 ? buf.length : nl + 1; }   // the first line is cut
    const last = buf.lastIndexOf(10), upto = last < from ? from : last + 1;              // the last may be half-written
    const lines = buf.subarray(from, upto);
    fs.mkdirSync(this.guard(path.dirname(dest)), { recursive: true });
    fs.writeFileSync(this.guard(dest), translate ? translate(lines.toString('utf8')) : lines);
    this.live.set(key, { src, dest, offset: start + upto, translate, seedBytes });
    (this.seeded ??= []).push({ key, dest, src, start: start + from, translate });
  }

  pull(e) {
    const size = fs.statSync(e.src).size;
    if (size < e.offset) {                         // rewritten from the start: copy it again
      const key = [...this.live].find(([, v]) => v === e)?.[0];
      this.seed(key, e.src, e.dest, e);
      return '';
    }
    if (size === e.offset) return '';
    const buf = readRange(e.src, e.offset, size), last = buf.lastIndexOf(10);
    if (last < 0) return '';
    const chunk = buf.subarray(0, last + 1);
    const text = e.translate ? e.translate(chunk.toString('utf8')) : chunk.toString('utf8');
    if (text) fs.appendFileSync(this.guard(e.dest), text);
    e.offset += chunk.length;
    return text;
  }

  drop(key) {
    const e = this.live.get(key);
    this.live.delete(key);
    if (!e) return;
    try { fs.rmSync(this.guard(e.dest), { force: true }); } catch { /* already gone */ }
    try { fs.rmdirSync(this.guard(path.dirname(e.dest))); } catch { /* not empty, or gone */ }
  }

  /** Remove every copy (also those an earlier run left behind). */
  clear() {
    this.live.clear();
    fs.rmSync(this.guard(this.root), { recursive: true, force: true });
    fs.mkdirSync(this.guard(this.root), { recursive: true });
  }
}
