import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  codexStep, codexToClaude, codexTranscriptOf, detectCodexSources, jsStrings, plainPath, readCodexSessions, titleFromMessage, userWords,
} from '../src/codex.js';
import { hookEvents } from '../src/events.js';
import { Insight } from '../src/insight.js';
import { Mirrors } from '../src/mirror.js';
import { APPS, sessionsById } from '../src/sources.js';

const line = (o) => `${JSON.stringify(o)}\n`;
const item = (ts, payload) => line({ timestamp: ts, type: 'response_item', payload });
const event = (ts, payload) => line({ timestamp: ts, type: 'event_msg', payload });

/** A Codex rollout of one turn: the app's context note, the user's words, a command, an edit, the reply. */
const ROLLOUT = [
  line({ timestamp: '2026-01-02T10:00:00Z', type: 'session_meta', payload: { id: 'th1', cwd: 'C:\\work', base_instructions: { text: 'x'.repeat(50) } } }),
  event('2026-01-02T10:00:00Z', { type: 'task_started', turn_attribution: { turn_trigger: 'composer' } }),
  item('2026-01-02T10:00:01Z', { type: 'message', role: 'user', content: [{ type: 'input_text', text: '<environment_context>\n<cwd>C:\\work</cwd>\n</environment_context>' }] }),
  item('2026-01-02T10:00:01Z', { type: 'message', role: 'user', content: [{ type: 'input_text', text: '# Files mentioned by the user:\n\n## a.png: C:/a.png\n\n## My request:\nCount the cells' }] }),
  item('2026-01-02T10:00:02Z', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'I will count them.' }], phase: 'commentary' }),
  item('2026-01-02T10:00:03Z', { type: 'custom_tool_call', call_id: 'c1', name: 'exec', input: 'const r = await tools.exec_command({cmd:"python count.py --all",max_output_tokens:900}); text(r)' }),
  item('2026-01-02T10:00:09Z', { type: 'custom_tool_call_output', call_id: 'c1', output: [{ type: 'input_text', text: 'Script completed\n412 cells' }] }),
  item('2026-01-02T10:00:10Z', { type: 'custom_tool_call', call_id: 'c2', name: 'exec', input: 'await tools.apply_patch("*** Begin Patch\\n*** Update File: C:/work/notes.md\\n@@\\n+412\\n*** End Patch")' }),
  item('2026-01-02T10:00:11Z', { type: 'custom_tool_call_output', call_id: 'c2', output: 'Success' }),
  line({ timestamp: '2026-01-02T10:00:11Z', type: 'token_usage_record', payload: { usage: { input_tokens: 9 } } }),
  item('2026-01-02T10:00:12Z', { type: 'reasoning', encrypted_content: 'gAAAA' }),
  item('2026-01-02T10:00:13Z', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '## Result\nThere are **412** cells.' }], phase: 'final_answer' }),
  event('2026-01-02T10:00:13Z', { type: 'task_complete', last_agent_message: '## Result\nThere are **412** cells.' }),
].join('');

test('codex: a rollout read as a Claude transcript: the user\'s words, the steps, the reply, the turn end', () => {
  const recs = codexToClaude(ROLLOUT).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(recs.map((r) => r.type), ['user', 'assistant', 'assistant', 'user', 'assistant', 'user', 'assistant', 'system']);
  assert.equal(recs[0].message.content, 'Count the cells');                      // the context note and the wrapper left out
  assert.deepEqual(recs[2].message.content[0], { type: 'tool_use', id: 'c1', name: 'Bash', input: { command: 'python count.py --all' } });
  assert.deepEqual(recs[4].message.content[0].input, { file_path: 'C:/work/notes.md' });
  assert.equal(recs[3].message.content[0].tool_use_id, 'c1');
  assert.equal(recs[7].subtype, 'turn_duration');

  // the office's readers take it as they take a Claude session's transcript
  const ins = new Insight();
  ins.feed('th1', codexToClaude(ROLLOUT), new Set(['th1']), { seed: true });
  const t = ins.tracks.get('th1');
  assert.deepEqual(t.answers.map((a) => a.text), ['## Result\nThere are **412** cells.']);   // not the note before the steps
  assert.deepEqual(t.answers[0].cause, { kind: 'you', text: 'Count the cells' });
  assert.deepEqual(t.recent.map((r) => r.text), ['Ran: python count.py --all', 'Edited notes.md']);
  assert.equal(t.inTurn, false);
  assert.deepEqual(hookEvents(codexToClaude(ROLLOUT)).map((e) => e.hook_event_name), ['PreToolUse', 'PostToolUse', 'PreToolUse', 'PostToolUse', 'Stop']);
});

test('codex: its steps named as the office knows them', () => {
  assert.deepEqual(codexStep('exec', 'await Promise.allSettled([`git status`,`Get-ChildItem C:/x`].map((cmd)=>tools.exec_command({cmd})))'),
    { name: 'Bash', input: { command: 'Get-ChildItem C:/x' } });       // the longest of the commands listed first
  assert.deepEqual(codexStep('exec', 'tools.exec_command({cmd:"@\'\\nimport os\\nprint(1)\\n\'@ | python -"})').input.command, "import os\nprint(1)\n'@ | python -");
  assert.deepEqual(codexStep('exec', 'tools.web__run({search_query:[{q:"cell counting methods"}]})'), { name: 'WebSearch', input: { query: 'cell counting methods' } });
  assert.deepEqual(codexStep('exec', 'tools.view_image({path:"C:/f.png"})'), { name: 'Read', input: { file_path: 'C:/f.png' } });
  assert.equal(codexStep('exec', 'await tools.mcp__codex_apps__slack_search({q:1})').name, 'mcp__codex_apps__slack_search');
  assert.deepEqual(codexStep('exec', 'tools.apply_patch("*** Add File: "+dir+"\\\\x.py\\n")').input, { file_path: '' });   // a path put together: unknown
  assert.deepEqual(codexStep('exec', 'store("a", 1)'), { name: 'Bash', input: { command: '', description: 'a script' } });
  assert.equal(codexStep('wait', '{}').input.command, 'sleep');
  assert.equal(codexStep('request_user_input_async', '{}').name, 'AskUserQuestion');
  assert.deepEqual(jsStrings('a("x\\ny", `t ${z} u`) // "not this"'), ['x\ny', 't … u']);
  assert.equal(userWords('<environment_context>x</environment_context>'), '');
  assert.equal(titleFromMessage('# Files\n\n## My request:\nFix   the\nplot'), 'Fix the plot');
  assert.equal(plainPath('\\\\?\\UNC\\host\\share\\x'), '\\\\host\\share\\x');
  assert.equal(plainPath('\\\\?\\C:\\x'), 'C:\\x');
});

test('codex: the threads of a Codex home without its thread table (index file and rollouts), and its profiles', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'so-codex-'));
  const codex = path.join(home, '.codex'), day = path.join(codex, 'sessions', '2026', '01', '02');
  fs.mkdirSync(day, { recursive: true });
  fs.mkdirSync(path.join(codex, 'archived_sessions'));
  const id1 = '01a00000-0000-7000-8000-000000000001', id2 = '01a00000-0000-7000-8000-000000000002';
  fs.writeFileSync(path.join(day, `rollout-2026-01-02T10-00-00-${id1}.jsonl`), ROLLOUT);
  fs.writeFileSync(path.join(codex, 'archived_sessions', `rollout-2026-01-01T09-00-00-${id2}.jsonl`), ROLLOUT);
  fs.writeFileSync(path.join(codex, 'session_index.jsonl'),
    line({ id: id1, thread_name: 'Count cells', updated_at: '2026-01-02T10:00:13Z' }) + line({ id: id2, thread_name: 'Old', updated_at: '2026-01-01T09:00:00Z' }));
  const profile = path.join(home, 'tandem-chatgpt-desktop', 'second');
  fs.mkdirSync(path.join(profile, 'codex-home', 'sessions'), { recursive: true });
  fs.writeFileSync(path.join(profile, 'profile.json'), JSON.stringify({ label: 'Second' }));
  const sources = detectCodexSources(home, {});
  assert.deepEqual(sources.map((s) => [s.id, s.label]), [['codex:main', 'ChatGPT (main)'], ['codex:second', 'ChatGPT (Second)']]);
  const sessions = readCodexSessions({ ...sources[0], home: codex }, Date.now() + 1e7);
  const one = sessions.find((s) => s.id === id1);
  assert.equal(one.title, 'Count cells');
  assert.equal(one.archived, false);
  assert.equal(sessions.find((s) => s.id === id2).archived, true);
  assert.equal(codexTranscriptOf(one).id, `rollout-2026-01-02T10-00-00-${id1}`);
  fs.rmSync(home, { recursive: true, force: true });
});

test('sources: one conversation in two accounts\' apps (the same id) is the copy active last, unless pinned', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'so-copies-'));
  const id = '01a00000-0000-7000-8000-0000000000c1';
  const account = (name, updated) => {
    const codex = path.join(home, name), day = path.join(codex, 'sessions', '2026', '01', '02');
    fs.mkdirSync(day, { recursive: true });
    fs.writeFileSync(path.join(day, `rollout-2026-01-02T10-00-00-${id}.jsonl`), ROLLOUT);
    fs.writeFileSync(path.join(codex, 'session_index.jsonl'), line({ id, thread_name: name, updated_at: updated }));
    return { id: `codex:${name}`, kind: 'codex', app: 'ChatGPT', label: name, home: codex };
  };
  const old = account('old', '2026-01-02T10:00:00Z'), now = account('now', '2026-01-05T10:00:00Z');
  for (const order of [[old, now], [now, old]]) assert.equal(sessionsById(order).get(id).title, 'now', 'the copy active last');
  assert.equal(sessionsById([old, now], [{ id, sourceId: 'codex:old' }]).get(id).title, 'old', 'a member\'s own copy');
  fs.rmSync(home, { recursive: true, force: true });
});

test('codex: a mirror translates as it copies, and returns transcript lines', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-cmirror-'));
  const src = path.join(dir, 'rollout.jsonl');
  const [first, rest] = [ROLLOUT.split('\n').slice(0, 6).join('\n') + '\n', ROLLOUT.split('\n').slice(6).join('\n')];
  fs.writeFileSync(src, first);
  const m = new Mirrors(path.join(dir, 'mirror'), { guard: (p) => p });
  const w = { key: 'th1', src, dirName: 'Cells', fileId: 'r1', translate: codexToClaude, seedBytes: 1 << 20 };
  m.sync([w]);
  const copy = path.join(dir, 'mirror', 'Cells', 'r1.jsonl');
  assert.match(fs.readFileSync(copy, 'utf8'), /"content":"Count the cells"/);
  assert.equal(m.seeded[0].translate, codexToClaude);
  fs.appendFileSync(src, rest);
  const added = m.sync([w]).get('th1');
  assert.ok(added.includes('"subtype":"turn_duration"') && !added.includes('token_usage_record'));
  assert.ok(fs.readFileSync(copy, 'utf8').endsWith(added));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('sources: the link that opens a session in its app, for the main account\'s app only', () => {
  assert.equal(APPS.claude.openUrl('local_0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', { id: 'main' }),
    'claude://code/continue?session=local_0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d');
  assert.equal(APPS.claude.openUrl('local_0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', { id: 'tandem:account2' }), null, 'another account');
  assert.equal(APPS.claude.openUrl('local_x&evil=1', { id: 'main' }), null, 'only an id the app accepts');
  const thread = '019a2b3c-4d5e-7f60-8a9b-0c1d2e3f4a5b';
  assert.equal(APPS.codex.openUrl(thread, { id: 'codex:main' }), `codex://threads/${thread}`);
  assert.equal(APPS.codex.openUrl(thread, { id: 'codex:second' }), null);
});
