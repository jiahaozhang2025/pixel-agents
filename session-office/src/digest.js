// A session's conversation, condensed for a reader that answers questions about it (asks.js): what the user asked,
// what Claude said, the steps it took (one line each) and the start of what they returned, newest at the end. A
// transcript runs to megabytes, mostly tool output; its condensed form keeps the story and the findings. The reader
// searches the full transcript for anything this cuts.
import fs from 'node:fs';
import { senderOf, shorten, toolLine } from './insight.js';

const ASKED_MAX = 1500, SAID_MAX = 2500, STEP_MAX = 220, RESULT_MAX = 300;
/** The condensed conversation keeps this much of its end (characters). */
export const DIGEST_MAX = 120_000;

const time = (ts) => (ts ? String(ts).slice(0, 16).replace('T', ' ') : '');
const textOf = (content) =>
  typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter((b) => b?.type === 'text').map((b) => b.text ?? '').join('\n') : '';

/** The condensed text of a transcript's JSONL (its complete lines). agent: what the assistant's lines are headed. */
export function digestText(jsonl, { max = DIGEST_MAX, agent = 'Claude' } = {}) {
  const parts = [];
  for (const line of String(jsonl).split('\n')) {
    if (!line.trim()) continue;
    let r;
    try { r = JSON.parse(line); } catch { continue; }
    if (r.isSidechain) continue;                        // its helpers' own steps
    const content = r.message?.content;
    if (r.type === 'summary' && r.summary) { parts.push(`\n(Earlier part summarized: ${shorten(r.summary, SAID_MAX)})`); continue; }
    if (r.type === 'user') {
      if (Array.isArray(content) && content.some((b) => b?.type === 'tool_result')) {
        for (const b of content) {
          if (b?.type !== 'tool_result') continue;
          const out = textOf(b.content).trim();
          if (out) parts.push(`  -> ${shorten(out.replace(/\s+/g, ' '), RESULT_MAX)}`);
        }
        continue;
      }
      const text = textOf(content).trim();
      if (!text || /^<(command-|local-command|system-reminder)/.test(text)) continue;
      const sender = senderOf(text);                     // undefined: not a message from another session
      const from = sender === undefined ? ''
        : sender ?? text.match(/\bfrom-name="([^"]+)"/)?.[1] ?? text.match(/\bfrom="([^"]+)"/)?.[1] ?? 'another session';
      parts.push(`\n### ${from ? `Message from ${from}` : 'The user'} (${time(r.timestamp)})\n${shorten(text, ASKED_MAX)}`);
    } else if (r.type === 'assistant' && Array.isArray(content)) {
      for (const b of content) {
        if (b?.type === 'text' && b.text?.trim()) parts.push(`\n${agent}: ${shorten(b.text.trim(), SAID_MAX)}`);
        else if (b?.type === 'tool_use') parts.push(`- ${shorten(toolLine(b.name, b.input ?? {}), STEP_MAX)}`);
      }
    }
  }
  let text = parts.join('\n').trim();
  if (text.length > max) text = `(The start is cut: search the full transcript for it.)\n${text.slice(text.length - max)}`;
  return text;
}

// Digests are made again only when their transcript changed: path -> { mtimeMs, size, text }
const cache = new Map();

/**
 * The condensed conversation of the log at `file` ('' when it cannot be read). translate: for a log in another app's
 * format, its lines as transcript lines (sources.js toClaudeOf); agent: the app's name for the assistant's lines.
 */
export function digestOf(file, { translate = null, agent = 'Claude' } = {}) {
  let st;
  try { st = fs.statSync(file); } catch { return ''; }
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit.text;
  let text = '';
  try {
    const raw = fs.readFileSync(file, 'utf8');
    text = digestText(translate ? translate(raw) : raw, { agent });
  } catch { /* being written: next time */ }
  cache.set(file, { mtimeMs: st.mtimeMs, size: st.size, text });
  return text;
}
