import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Asks, RECEPTION, lookPrompt, parseHandOver, receptionPrompt, relayMessage, sendPrompt, tagOf } from '../src/asks.js';
import { digestText } from '../src/digest.js';

const rec = (o) => JSON.stringify(o);
const line = (o) => `${rec(o)}\n`;

test('digest: a conversation condensed: what was asked, said and done, the start of each result; helpers left out', () => {
  const jsonl = [
    rec({ type: 'user', timestamp: '2026-11-20T10:00:00Z', message: { content: 'Build the checkout page' } }),
    rec({ type: 'assistant', message: { content: [{ type: 'text', text: 'Starting the run.' }, { type: 'tool_use', name: 'Bash', input: { description: 'Build the page' } }] } }),
    rec({ type: 'user', message: { content: [{ type: 'tool_result', content: 'built in 12 s, 3 warnings' }] } }),
    rec({ type: 'assistant', isSidechain: true, message: { content: [{ type: 'text', text: 'helper chatter' }] } }),
    rec({ type: 'user', message: { content: '<cross-session-message from="local_x">hello</cross-session-message>' } }),
    'not json',
  ].join('\n');
  const d = digestText(jsonl);
  assert.match(d, /### The user \(2026-11-20 10:00\)\nBuild the checkout page/);
  assert.match(d, /Claude: Starting the run\./);
  assert.match(d, /- Ran: Build the page/);
  assert.match(d, / {2}-> built in 12 s, 3 warnings/);
  assert.match(d, /### Message from local_x/);
  assert.ok(!d.includes('helper chatter'));
  const cut = digestText(jsonl, { max: 60 });
  assert.ok(cut.startsWith('(The start is cut') && cut.endsWith('</cross-session-message>'));
});

test('asks: looked up from a log, left at the reception, handed over (and its answer read from the log)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-asks-'));
  const log = path.join(dir, 'shop.jsonl');
  fs.writeFileSync(log, line({ type: 'user', message: { content: 'Fix the cart' } }));
  const members = [
    { id: 'local_d', dirName: 'Checkout', groupLabel: 'Web shop', src: log },
    { id: 'local_r', dirName: 'Reception', groupLabel: 'Reception', role: 'reception', src: log },
    { id: 'local_h', dirName: 'Manager', groupLabel: 'Head office', role: 'head', src: log },
  ];
  const sessions = new Map([
    ['local_d', { title: 'Checkout redesign', cwd: dir }],
    ['local_r', { title: 'Reception (office front desk)' }],
    ['local_h', { title: 'Head office (manager)' }],
  ]);
  const calls = [];
  const run = async (o) => {
    calls.push(o);
    if (o.tools.includes('SendMessage')) return { ok: true, text: 'sent' };
    if (/reception/.test(o.prompt)) return { ok: true, text: 'Checkout found it.\nHAND OVER TO: Checkout' };
    return { ok: true, text: 'It fixed 4 tests.\nSee out/report.txt' };
  };
  const make = (file) => new Asks({ file: path.join(dir, file), dir: path.join(dir, 'runs'), run, guard: (p) => p });
  const asks = make('asks.json');
  const ctx = { members, sessions, directory: '# Office directory', asksFile: path.join(dir, 'asks.json') };
  assert.equal(asks.ingest([
    { to: 'Checkout', text: 'What did it fix?' },
    { to: RECEPTION, text: 'Who fixes the cart?' },
    { to: 'Nobody', text: 'dropped' },
    { to: 'Checkout', text: '   ' },
  ], members), 2);
  await Promise.all(asks.pump(ctx));
  const [look, desk] = asks.snapshot();
  assert.deepEqual([look.status, look.mode, look.by, look.answer], ['answered', 'look', "Checkout's log", 'It fixed 4 tests.\nSee out/report.txt']);
  assert.deepEqual([desk.status, desk.by, desk.handTo, desk.answer], ['answered', 'Reception', 'Checkout', 'Checkout found it.']);
  // the readers may only read, and see the session's conversation condensed, its log and its folder
  assert.deepEqual(calls[0].tools, ['Read', 'Grep', 'Glob']);
  assert.ok(calls[0].addDirs.includes(dir));
  assert.match(fs.readFileSync(path.join(dir, 'runs', look.id, 'conversation.md'), 'utf8'), /Fix the cart/);
  assert.ok(fs.existsSync(path.join(dir, 'runs', desk.id, 'conversations', 'Checkout.md')));

  // a hand-over to a project session goes through the reception; one to a staff session straight to it
  asks.ingest([{ to: 'Checkout', text: 'Rerun it on staging', mode: 'handover' }, { to: 'Manager', text: 'Status?', mode: 'handover' }], members);
  calls.length = 0;
  await Promise.all(asks.pump(ctx));
  const [, , viaDesk, direct] = asks.snapshot();
  assert.deepEqual([viaDesk.status, direct.status], ['waiting', 'waiting']);
  assert.deepEqual(calls.map((c) => c.tools), [['ToolSearch', 'ListAgents', 'SendMessage'], ['ToolSearch', 'ListAgents', 'SendMessage']]);
  // to the session itself when it is open, else through the reception, else the manager
  assert.match(calls[0].prompt, /1\. To "Checkout redesign":[\s\S]*2\. To "Reception \(office front desk\)":[\s\S]*3\. To "Head office \(manager\)":/);
  assert.ok(calls[0].prompt.includes(`<<<MESSAGE 1\n${tagOf(viaDesk.id)} From the user, typed in the office:\nRerun it on staging\nMESSAGE 1>>>`));
  assert.ok(calls[0].prompt.includes(`${tagOf(viaDesk.id)} A hand-over the user typed in the office (session-office), for the session "Checkout" (\`local_d\`)`));
  assert.match(calls[1].prompt, /1\. To "Head office \(manager\)":/);
  assert.ok(!calls[1].prompt.includes('2. To') && !calls[1].prompt.includes('A hand-over'), 'a staff session gets the question itself');

  // its answer: what the session says after the tagged message, until its turn ends
  asks.watch('local_d', line({ type: 'assistant', message: { content: [{ type: 'text', text: 'not this' }], stop_reason: 'end_turn' } }));
  asks.watch('local_d',
    line({ type: 'user', message: { content: `<cross-session-message from="local_r">${tagOf(viaDesk.id)} From the user, typed in the office:\nRerun it on staging</cross-session-message>` } }) +
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Rerunning.' }, { type: 'tool_use', name: 'Bash', input: {} }] } }) +
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Done: 38 spots.' }], stop_reason: 'end_turn' } }));
  const answered = asks.snapshot().find((a) => a.id === viaDesk.id);
  assert.deepEqual([answered.status, answered.answer], ['answered', 'Done: 38 spots.']); // the note before its step is left out
  // kept across a restart
  assert.equal(make('asks.json').snapshot().find((a) => a.id === viaDesk.id).answer, 'Done: 38 spots.');

  // with no one open to take it, nothing is sent, and the box says what to open
  const closed = new Asks({ file: path.join(dir, 'a2.json'), dir: path.join(dir, 'runs'), run: async () => ({ ok: true, text: 'none' }), guard: (p) => p });
  closed.ingest([{ to: 'Checkout', text: 'Go', mode: 'handover' }], members);
  await Promise.all(closed.pump(ctx));
  const notSent = closed.snapshot()[0];
  assert.equal(notSent.status, 'failed');
  assert.match(notSent.answer, /^Checkout is not open in the Claude desktop app, and neither is Reception nor Manager, so nothing was sent\./);
  // without a reception, a hand-over still goes to the session itself
  const alone = make('a4.json');
  alone.ingest([{ to: 'Checkout', text: 'Go', mode: 'handover' }], members.slice(0, 1));
  await Promise.all(alone.pump({ ...ctx, members: members.slice(0, 1) }));
  assert.equal(alone.snapshot()[0].status, 'waiting');
  // a run cut off by a restart is marked failed, not left thinking
  fs.writeFileSync(path.join(dir, 'a3.json'), JSON.stringify({ asks: [{ id: 'abcdef12', to: 'Checkout', text: 'x', mode: 'look', status: 'reading' }] }));
  assert.equal(make('a3.json').snapshot()[0].status, 'failed');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('asks: a quick session answering before the run that sent the question is done still gets its answer read', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-asks-'));
  const members = [{ id: 'local_h', dirName: 'Manager', groupLabel: 'Head office', role: 'head', src: path.join(dir, 'x.jsonl') }];
  let asks = null;
  const run = async () => {
    // the session gets the question and answers while the send is still going; its turn ends with a stop-hook summary
    const id = asks.snapshot()[0].id;
    asks.watch('local_h',
      line({ type: 'user', message: { content: `Another Claude session sent a message: <cross-session-message from="x">${tagOf(id)} From the user, typed in the office:\nStatus?</cross-session-message>` } }) +
      line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Checkout needs you most.' }], stop_reason: null } }) +
      line({ type: 'system', subtype: 'stop_hook_summary' }));
    return { ok: true, text: 'sent' };
  };
  asks = new Asks({ file: path.join(dir, 'asks.json'), dir: path.join(dir, 'runs'), run, guard: (p) => p });
  asks.ingest([{ to: 'Manager', text: 'Status?', mode: 'handover' }], members);
  await Promise.all(asks.pump({ members, sessions: new Map(), directory: '', asksFile: path.join(dir, 'asks.json') }));
  const [a] = asks.snapshot();
  assert.deepEqual([a.status, a.answer, a.by], ['answered', 'Checkout needs you most.', 'Manager']);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('asks: a ChatGPT thread can be looked up, but not handed anything, and the reception does not suggest it', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-asks-'));
  const rollout = path.join(dir, 'rollout.jsonl');
  // a Codex rollout: its user message and reply, as the reader's condensed conversation shows them
  fs.writeFileSync(rollout,
    line({ timestamp: '2026-01-02T10:00:00Z', type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Plot the counts' }] } }) +
    line({ timestamp: '2026-01-02T10:01:00Z', type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Saved counts.png' }] } }));
  const members = [
    { id: 't1', dirName: 'Plots', groupLabel: 'Lab', src: rollout, kind: 'codex', app: 'ChatGPT', canMessage: false },
    { id: 'local_r', dirName: 'Reception', groupLabel: 'Reception', role: 'reception', src: rollout },
  ];
  const calls = [];
  const run = async (o) => { calls.push(o); return { ok: true, text: /reception/.test(o.prompt) ? 'Plots made it.\nHAND OVER TO: Plots' : 'counts.png' }; };
  const asks = new Asks({ file: path.join(dir, 'asks.json'), dir: path.join(dir, 'runs'), run, guard: (p) => p });
  asks.ingest([{ to: 'Plots', text: 'Where is the plot?' }, { to: 'Plots', text: 'Redo it', mode: 'handover' }, { to: RECEPTION, text: 'Who plotted?' }], members);
  await Promise.all(asks.pump({ members, sessions: new Map(), directory: '', asksFile: path.join(dir, 'asks.json') }));
  const [look, hand, desk] = asks.snapshot();
  assert.equal(look.status, 'answered');
  assert.match(fs.readFileSync(path.join(dir, 'runs', look.id, 'conversation.md'), 'utf8'), /The user[\s\S]*Plot the counts[\s\S]*ChatGPT: Saved counts\.png/);
  assert.equal(hand.status, 'failed');
  assert.match(hand.answer, /^Plots is a ChatGPT thread: the office can read it \(Look it up\) but cannot send it messages/);
  assert.ok(!calls.some((c) => c.tools.includes('SendMessage')), 'nothing is sent');
  assert.equal(desk.handTo, null, 'the reception does not hand anything to a thread that cannot take it');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('asks: what the runs are told', () => {
  const p = lookPrompt({
    text: 'Where is the figure?', member: { dirName: 'Sim', groupLabel: 'ML', src: 'C:/t.jsonl' },
    session: { title: 'Sim (tree)', cwd: '/n/home', remote: true }, digestPath: 'C:/d.md',
  });
  assert.match(p, /"Sim" \(a Claude desktop session, titled "Sim \(tree\)", room ML, folder \/n\/home, runs on a cluster over SSH\)/);
  const codex = lookPrompt({ text: 'q', member: { dirName: 'Notes', groupLabel: 'Lab', src: 'C:/r.jsonl', kind: 'codex', app: 'ChatGPT' }, session: { title: 'Notes' }, digestPath: 'd' });
  assert.match(codex, /a Codex thread in the ChatGPT desktop app/);
  assert.match(codex, /Its full log, a Codex rollout/);
  assert.match(p, /\n\nQuestion: Where is the figure\?\n\n/);
  assert.ok(!/project folder/.test(p), 'no folder to read for a session on the cluster');
  assert.match(receptionPrompt({ text: 'hi', directoryPath: 'd.md', digestsDir: 'c' }), /HAND OVER TO: <the session's name/);
  assert.deepEqual(parseHandOver('Ask it.\nHAND OVER TO: "checkout".', ['Checkout', 'Docs']), { text: 'Ask it.', handTo: 'Checkout' });
  assert.deepEqual(parseHandOver('No one needed.', ['Checkout']), { text: 'No one needed.', handTo: null });
  assert.equal(parseHandOver('x\nHAND OVER TO: Someone else', ['Checkout']).handTo, null);
  const relay = relayMessage('ab12cd', 'Sim', 'local_s', 'Go on', 'C:/asks.json');
  assert.match(relay, /^\[office ask ab12cd\] A hand-over/);
  assert.match(relay, /\n\n\[office ask ab12cd\] From the user, typed in the office:\nGo on$/);
  assert.match(sendPrompt([{ title: 'Reception', message: 'MSG' }]), /1\. To "Reception":\n<<<MESSAGE 1\nMSG\nMESSAGE 1>>>/);
});
