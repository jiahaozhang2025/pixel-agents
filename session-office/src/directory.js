// The office directory: who is in the office, where they sit and what each is doing, as a short Markdown file
// (runtime/directory.md). The head office's and the reception's sessions read it (see staff/) to find the session a
// question or a piece of work is for, and message it by its id.
const ago = (t, now) => {
  if (!t) return 'never';
  const s = (now - t) / 1000;
  return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;
};
const STATE = { working: 'working now', needsYou: 'waiting for the user', review: 'ready for review', done: 'idle', idle: 'idle' };
const one = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/**
 * members: [{ id, dirName, groupLabel, role? }] in office order; sessions: id -> session record (sources.js);
 * agents: the office snapshot's agents by dirName (insight.js). The text without its first line (the time) changes only
 * when something in it does (bodyOf).
 */
export function directoryText(members, sessions, agents, now = Date.now()) {
  const out = [
    `Updated ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC by session-office (rewritten as things change).`,
    '',
    '# Office directory',
    '',
    'Every session in the office, by room. To ask one something, send it a message with SendMessage, `to` set to its id',
    '(`local_…`). Its folder and title say what project it is; "now" and "last turn" say what it knows. A ChatGPT thread',
    '(Codex in the ChatGPT desktop app) cannot take messages: answer from its conversation, or tell the user to ask it there.',
  ];
  const rooms = new Map();
  const order = (m) => (m.role === 'head' ? 0 : m.role === 'reception' ? 1 : 2);
  for (const m of [...members].sort((a, b) => order(a) - order(b))) {
    const room = m.role === 'head' ? 'Head office (the manager)' : m.role === 'reception' ? 'Reception' : m.groupLabel;
    (rooms.get(room) ?? rooms.set(room, []).get(room)).push(m);
  }
  for (const [room, ms] of rooms) {
    out.push('', `## ${room}`);
    for (const m of ms) {
      const s = sessions.get(m.id), a = agents[m.dirName] ?? {};
      const app = m.canMessage === false ? `, a ${m.app ?? 'ChatGPT'} thread (cannot take messages)` : '';
      out.push('', `- **${m.dirName}**: id \`${m.id}\`${app}, ${STATE[a.state] ?? 'idle'}${a.where === 'on the cluster (SSH)' ? ', runs on the cluster (SSH)' : ''}, last active ${ago(a.lastActivityAt ?? s?.lastActivityAt, now)}`);
      if (s?.title && s.title !== m.dirName) out.push(`  - title: ${one(s.title)}`);
      if (s?.cwd) out.push(`  - folder: \`${s.cwd}\``);
      if (a.state === 'working' && a.summary) out.push(`  - now: ${one(a.summary)}`);
      if (a.plan?.length) out.push(`  - plan: ${a.plan.map((p) => `${p.status === 'completed' ? '[x]' : p.status === 'in_progress' ? '[>]' : '[ ]'} ${one(p.text)}`).join('; ')}`);
      if (a.prompt) out.push(`  - last asked: ${one(a.prompt)}`);
      if (a.recap) out.push(`  - last turn: ${one(a.recap)}`);
      else if (a.note) out.push(`  - last turn: ${one(a.note)}`);
      if (a.needs) out.push(`  - needs from the user: ${one(a.needs)}`);
    }
  }
  return `${out.join('\n')}\n`;
}

/** The directory without its time line, to tell whether anything in it changed. */
export const bodyOf = (text) => text.slice(text.indexOf('\n') + 1);
