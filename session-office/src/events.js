// New transcript lines -> the hook events Claude Code itself would have sent. Once hooks speak for a session, Pixel
// Agents stops taking its tool activity from the transcript, so session-office sends them: a tool starting, a tool
// ending, a turn ending.

/** Pixel Agents follows these from the transcript itself, by their real ids (the helper-agent characters). */
const SPAWN_TOOLS = new Set(['Task', 'Agent']);
const MAX_FIELD = 400;

/** The tool input with long strings cut: the label needs a path or a command, not a file's whole content. */
function trimInput(input) {
  const out = {};
  for (const [k, v] of Object.entries(input ?? {})) {
    if (typeof v === 'string') out[k] = v.length > MAX_FIELD ? v.slice(0, MAX_FIELD) : v;
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
  }
  return out;
}

/**
 * text: complete JSONL lines. spawnIds: per session, the ids of helper-agent spawns seen so far (their results are not
 * tool ends of the session's own). Returns the events in order, without session_id.
 */
export function hookEvents(text, spawnIds = new Set()) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let r;
    try { r = JSON.parse(line); } catch { continue; }
    if (r.isSidechain) continue;                     // a helper agent's own records
    const content = r.message?.content;
    if (r.type === 'assistant' && Array.isArray(content)) {
      for (const b of content) {
        if (b.type !== 'tool_use') continue;
        if (SPAWN_TOOLS.has(b.name)) { spawnIds.add(b.id); continue; }
        out.push({ hook_event_name: 'PreToolUse', tool_name: b.name, tool_input: trimInput(b.input) });
      }
      if (r.message?.stop_reason === 'end_turn') out.push({ hook_event_name: 'Stop' });
    } else if (r.type === 'user' && Array.isArray(content)) {
      for (const b of content) {
        if (b.type === 'tool_result' && !spawnIds.has(b.tool_use_id)) out.push({ hook_event_name: 'PostToolUse' });
      }
    } else if (r.type === 'system' && r.subtype === 'turn_duration') {
      out.push({ hook_event_name: 'Stop' });
    }
  }
  return out;
}
