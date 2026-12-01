// The demo office: example sessions, so session-office can be tried without a Claude desktop app, and shown without
// anyone's own sessions. writeDemo() makes a small "desktop app" of its own under runtime-demo/demo (the session
// records and transcripts the app would keep: a web shop, a data pipeline and a paper, a manager and a reception), a
// selection that seats them, and a few questions already asked; startDemo() then keeps the sessions busy: a working
// session takes a step every few seconds and moves through its plan, ends its turn with a reply after a minute or two,
// and is given a new prompt a little later. demoRun answers questions typed in the office from the example replies
// instead of running Claude (no command-line tool needed, no cost); a hand-over is answered by the session itself, in
// its transcript, as a real one would.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ASKS_FILE, DEMO_DIR, SETTINGS_FILE, ownPath } from './paths.js';

const SESSIONS_DIR = path.join(DEMO_DIR, 'claude-code-sessions', 'demo-account');
const PROJECTS_DIR = path.join(DEMO_DIR, 'projects');
/** The demo's Codex home (its ChatGPT desktop app): rollouts and the thread names (sources.js reads it as ChatGPT). */
const CODEX_DIR = path.join(DEMO_DIR, 'codex');
const STEP_MS = [2500, 5000];          // a working session takes a step this often
const TURN_MS = [70e3, 150e3];         // and ends its turn after this long
const IDLE_MS = [40e3, 100e3];         // a session that finished gets its next prompt after this long
const WORKING_MAX = 4;

// ---- the example sessions -----------------------------------------------------------------------------------------

const GROUPS = [
  { key: 'web', label: 'Web shop', color: '#5aa9e8' },
  { key: 'data', label: 'Data pipeline', color: '#7cc87a' },
  { key: 'paper', label: 'Paper', color: '#c58be0' },
];

const T = (name, input) => ({ name, input });

/**
 * Each session: its seat (group, parent), how it stands at the start (state), its past turns (prompt or what started
 * it, plan, steps, reply) and what it does next (`next`, taken in turn while the demo runs).
 */
const SESSIONS = [
  {
    key: 'manager', name: 'Manager', title: 'Office manager', group: '__head', cwd: '~/demo/office', state: 'done',
    past: [{
      prompt: 'What needs me first today?',
      steps: [T('Read', { file_path: '~/demo/office/runtime/directory.md' })],
      reply: `Two sessions need you; the rest are moving.

| Session | Where it stands |
|---|---|
| **Login bug** | Needs your decision: accept the previous key for 2 h, or move sessions to the shared store |
| **API docs** | Ready for your review: the v2 reference is written |
| **Checkout flow** | Working: adding Apple Pay to the new checkout |
| **Nightly ETL** | Working: loading the three regions in parallel |
| **Figures** | Working: redrawing figure 3 |

**Suggested order:** answer Login bug first (it holds up Friday's release), then review API docs.`,
    }],
    next: [],
  },
  {
    key: 'reception', name: 'Reception', title: 'Front desk', group: '__reception', cwd: '~/demo/office', state: 'done',
    past: [{
      prompt: 'Who can tell me how refunds work in the new checkout?',
      steps: [T('Read', { file_path: '~/demo/office/runtime/directory.md' }), T('SendMessage', { to: 'Checkout flow', summary: 'Refund rules question' })],
      reply: 'I passed your question about refunds to **Checkout flow**. It answers in its own session; the office shows its answer in your Ask box when it comes.',
    }],
    next: [],
  },
  {
    key: 'checkout', name: 'Checkout flow', title: 'Checkout redesign', group: 'web', cwd: '~/demo/shop-web', state: 'working',
    past: [
      {
        prompt: 'Redesign the checkout into one page',
        plan: ['Read the three step pages', 'Merge them into one page', 'Keep the summary live', 'Run the tests'],
        steps: [T('Read', { file_path: 'src/checkout/AddressStep.tsx' }), T('Read', { file_path: 'src/checkout/PaymentStep.tsx' }),
          T('Write', { file_path: 'src/checkout/CheckoutPage.tsx' }), T('Bash', { command: 'npm test -- checkout' })],
        reply: `The checkout is one page now: address, delivery and payment are three sections that open in turn, and the order summary stays on the right.

**What changed**
- \`CheckoutPage.tsx\` replaces the three step pages; their forms are kept as sections.
- The summary updates as you type (delivery price, tax).
- Errors show next to their field, not at the top.

| Test | Before | After |
|---|---|---|
| Unit tests | 212 pass | 231 pass |
| End-to-end checkout | 3 min 40 s | 2 min 05 s |
| Lighthouse (mobile) | 71 | 88 |

Nothing is merged: the work is on branch \`checkout-one-page\`.`,
      },
      {
        prompt: 'Keep the cart when someone logs in halfway through',
        steps: [T('Grep', { pattern: 'mergeCart' }), T('Edit', { file_path: 'src/cart/session.ts' }), T('Bash', { command: 'npm test -- cart' })],
        reply: `Done: a guest cart is now merged into the account's cart at login instead of being dropped.

- Same item in both: the larger quantity wins.
- Out-of-stock items are kept but marked, so nothing disappears silently.
- 6 new tests in \`cart/session.test.ts\`; all 237 pass.`,
      },
    ],
    current: {
      prompt: 'Add Apple Pay to the new checkout',
      plan: ['Read the payment provider docs', 'Add the Apple Pay button', 'Handle the payment sheet', 'Test on staging'],
      steps: [T('WebFetch', { url: 'https://docs.example.com/payments/apple-pay' }), T('Read', { file_path: 'src/payments/provider.ts' }),
        T('Edit', { file_path: 'src/checkout/PaySection.tsx' }), T('Grep', { pattern: 'PaymentRequest' }),
        T('Bash', { command: 'npm test -- payments' }), T('Bash', { command: 'npm run deploy:staging' })],
    },
    next: [
      {
        reply: `Apple Pay works on staging: the button shows on Safari and iPhone, and the payment sheet fills in the address from the wallet.

| Check | Result |
|---|---|
| Safari on macOS | paid, order created |
| iPhone (test card) | paid, order created |
| Chrome (no Apple Pay) | button hidden, card form as before |

One thing for you: Apple needs the domain verification file on the live site before launch.`,
      },
      {
        prompt: 'Show saved cards before the new-card form',
        plan: ['Find the saved-card API', 'List the cards first', 'Test'],
        steps: [T('Grep', { pattern: 'savedCards' }), T('Edit', { file_path: 'src/checkout/PaySection.tsx' }), T('Bash', { command: 'npm test -- checkout' })],
        reply: `Saved cards now come first, newest first, with the last used one selected; "Use a new card" opens the form below them.

All 241 tests pass.`,
      },
    ],
  },
  {
    key: 'login', name: 'Login bug', title: 'Fix random logouts', group: 'web', parent: 'checkout', cwd: '~/demo/shop-web', state: 'needsYou',
    needs: 'Choose: 1) accept the previous key for 2 h (today), or 2) move sessions to the shared store (about 2 days)',
    past: [{
      prompt: 'Users get logged out at random. Find out why.',
      plan: ['Collect the failed requests', 'Find what they share', 'Reproduce it'],
      steps: [T('Bash', { command: 'grep "401" logs/api-*.log | head -200' }), T('Read', { file_path: 'src/auth/session.ts' }),
        T('Grep', { pattern: 'rotateKey' }), T('Bash', { command: 'npm run repro:rotation' })],
      reply: `Found it: the session key is rotated every 24 h, but the load balancer keeps old instances running for up to 2 h with the previous key, so a request that lands on one logs the user out.

**Evidence**
- All 41 failed requests last week hit an instance started before a rotation.
- Reproduced locally by rotating the key while two instances run.

**Two ways to fix it**
1. **Accept the previous key for 2 h after a rotation.** A small change; I can ship it today.
2. **Move sessions to the shared store.** Removes the problem, but touches every service (about 2 days).

Which do you want? I'd do 1 now and plan 2 for next sprint.`,
    }],
    next: [],
  },
  {
    key: 'apidocs', name: 'API docs', title: 'OpenAPI reference for v2', group: 'web', cwd: '~/demo/shop-api', state: 'review',
    past: [{
      prompt: 'Write the OpenAPI reference for the v2 endpoints',
      plan: ['List the v2 routes', 'Write the schemas', 'Add examples', 'Build the preview'],
      steps: [T('Grep', { pattern: 'router.(get|post|put|delete)' }), T('Write', { file_path: 'docs/api/v2.yaml' }),
        T('Bash', { command: 'npx redocly lint docs/api/v2.yaml' }), T('Bash', { command: 'npx redocly build-docs docs/api/v2.yaml' })],
      reply: `The v2 reference is written and ready for your review: \`docs/api/v2.yaml\`, 18 endpoints.

| Area | Endpoints | Examples |
|---|---|---|
| Cart | 5 | all |
| Checkout | 4 | all |
| Orders | 6 | all |
| Account | 3 | 2 of 3 |

- The linter passes with no warnings.
- \`POST /account/delete\` has no example yet: its response depends on the retention rules, which I couldn't find.`,
    }],
    next: [],
  },
  {
    key: 'etl', name: 'Nightly ETL', title: 'Speed up the nightly job', group: 'data', cwd: '~/demo/pipeline', state: 'working',
    past: [{
      prompt: 'The nightly job takes over 2 hours. Make it faster.',
      plan: ['Profile the job', 'Fix the slowest stage', 'Compare the output'],
      steps: [T('Bash', { command: 'python -m cProfile -o etl.prof etl.py --day 2026-01-14' }), T('Read', { file_path: 'etl/transform.py' }),
        T('Edit', { file_path: 'etl/transform.py' }), T('Bash', { command: 'python tools/compare_tables.py --days 7' })],
      reply: `The nightly job now takes 38 min instead of 2 h 10 min.

| Stage | Before | After | How |
|---|---|---|---|
| Extract | 25 min | 22 min | read the files in parallel |
| Transform | 1 h 30 min | 11 min | joins done on whole tables, not row by row |
| Load | 15 min | 5 min | bulk insert |

The output is identical: row counts and checksums match for the last 7 days.`,
    }],
    current: {
      prompt: 'Now try loading the three regions in parallel',
      plan: ['Split the load by region', 'Run the regions at once', 'Check for lock conflicts', 'Compare the output'],
      steps: [T('Read', { file_path: 'etl/load.py' }), T('Edit', { file_path: 'etl/load.py' }), T('Bash', { command: 'python etl.py --dry-run --parallel 3' }),
        T('Bash', { command: 'pytest tests/test_load.py' }), T('Bash', { command: 'python tools/compare_tables.py --days 1' })],
    },
    next: [
      {
        reply: `Loading the regions in parallel saves another 3 minutes: the whole job is now 35 min.

- No lock conflicts: each region writes its own partition.
- Output identical to yesterday's run.

I'd stop here: the rest is the extract, which waits on the source servers.`,
      },
      {
        prompt: 'Add an alert when the job runs longer than an hour',
        steps: [T('Read', { file_path: 'ops/alerts.yaml' }), T('Edit', { file_path: 'ops/alerts.yaml' }), T('Bash', { command: 'python ops/check_alerts.py' })],
        reply: 'Added: if the nightly job is still running at 02:00 (an hour after it starts), the data channel gets an alert with the stage it is in.',
      },
    ],
  },
  {
    key: 'dashboard', name: 'Sales dashboard', title: 'Weekly sales dashboard', group: 'data', cwd: '~/demo/dashboards', state: 'done',
    past: [{
      prompt: 'Build the weekly sales dashboard from the new tables',
      plan: ['Write the queries', 'Lay out the charts', 'Schedule the refresh'],
      steps: [T('Write', { file_path: 'queries/weekly_sales.sql' }), T('Bash', { command: 'python build_dashboard.py --preview' }),
        T('Edit', { file_path: 'dashboards/weekly.yaml' })],
      reply: `The weekly dashboard is live and refreshes every Monday at 06:00.

**On it**
- Revenue by week, with last year's line for comparison.
- Top 10 products, and the ones that dropped out since last week.
- Orders by region on a map.

It reads the tables the nightly job writes, so it is ready as soon as that finishes.`,
    }],
    next: [{
      prompt: 'Add returns to the dashboard',
      steps: [T('Edit', { file_path: 'queries/weekly_sales.sql' }), T('Bash', { command: 'python build_dashboard.py --preview' })],
      reply: 'Returns are on the dashboard: a returns rate per week next to revenue, and the 5 most returned products.',
    }],
  },
  {
    key: 'checks', name: 'Data checks', title: 'Data quality checks', group: 'data', parent: 'etl', cwd: '~/demo/pipeline', state: 'done',
    past: [{
      prompt: 'Add checks that fail the job when the data looks wrong',
      steps: [T('Write', { file_path: 'etl/checks.py' }), T('Bash', { command: 'pytest tests/test_checks.py' })],
      reply: `Five checks now run at the end of the nightly job; any failure stops the load and alerts the data channel.

| Check | Fails when |
|---|---|
| Row count | today's rows differ from the 7-day average by more than 30% |
| Nulls | a key column has any |
| Duplicates | an order id appears twice |
| Totals | order totals don't add up to their lines |
| Freshness | the newest order is older than a day |`,
    }],
    next: [],
  },
  {
    key: 'figures', name: 'Figures', title: 'Paper figures 2 to 4', group: 'paper', cwd: '~/demo/paper', state: 'working',
    past: [{
      prompt: 'Redraw figure 2 so it fits one column',
      steps: [T('Read', { file_path: 'figures/fig2.py' }), T('Edit', { file_path: 'figures/fig2.py' }), T('Bash', { command: 'python figures/fig2.py' })],
      reply: `Figure 2 fits one column now (8.5 cm): the two panels are stacked instead of side by side, and the legend moved inside panel b.

All text is at least 7 pt, as the journal asks. The new file is \`figures/out/fig2.pdf\`.`,
    }],
    current: {
      prompt: 'Redraw figure 3 with the new colour scheme',
      plan: ['Apply the colour scheme', 'Check it in greyscale', 'Export'],
      steps: [T('Read', { file_path: 'figures/style.py' }), T('Edit', { file_path: 'figures/fig3.py' }), T('Bash', { command: 'python figures/fig3.py' }),
        T('Bash', { command: 'python tools/greyscale_check.py figures/out/fig3.pdf' })],
    },
    next: [
      {
        reply: `Figure 3 uses the new colour scheme and still reads in greyscale (the lines also differ in dash style).

\`figures/out/fig3.pdf\` is updated; figure 4 is next.`,
      },
      {
        prompt: 'Do figure 4 the same way',
        steps: [T('Edit', { file_path: 'figures/fig4.py' }), T('Bash', { command: 'python figures/fig4.py' })],
        reply: 'Figure 4 is done in the same style. All three figures are in `figures/out/`.',
      },
    ],
  },
  {
    key: 'related', name: 'Related work', title: 'Related work section', group: 'paper', parent: 'figures', cwd: '~/demo/paper', state: 'done',
    past: [{
      prompt: 'Draft the related work section from the reading list',
      plan: ['Group the papers', 'Draft the section', 'Check the citations'],
      steps: [T('Read', { file_path: 'notes/reading-list.md' }), T('Write', { file_path: 'paper/related.tex' }), T('Bash', { command: 'latexmk -pdf paper/main.tex' })],
      reply: `The related work section is drafted: 1,150 words in \`paper/related.tex\`, in three parts.

1. **Earlier methods** (9 papers): what they assume and where it breaks.
2. **Learned approaches** (12 papers): the closest to ours, compared in a short table.
3. **Benchmarks** (5 papers): why we use the two we chose.

Four papers on the list I couldn't open; they are marked \`TODO\` in the text.`,
    }],
    next: [],
  },
  // two threads of Codex in the ChatGPT desktop app, in the same rooms (their logs are Codex rollouts: CodexDemo)
  {
    key: 'stats', app: 'codex', name: 'Stats review', title: 'Review the A/B test statistics', group: 'data', cwd: '~/demo/pipeline', state: 'working',
    past: [{
      prompt: 'Check whether last week\'s checkout A/B test is significant',
      steps: [T('Bash', { command: 'python stats/ab_test.py --experiment checkout-one-page' }), T('Read', { file_path: 'stats/out/ab_summary.csv' })],
      reply: `Yes: the one-page checkout converts better, and the difference is real.

| Variant | Visitors | Orders | Conversion |
|---|---|---|---|
| Three steps (old) | 18,240 | 1,331 | 7.30% |
| One page (new) | 18,105 | 1,467 | 8.10% |

The lift is **+0.8 points** (95% CI +0.3 to +1.4, p = 0.004). Mobile gains most (+1.2 points).`,
    }],
    current: {
      prompt: 'Break the result down by country and device',
      plan: ['Split the orders by country and device', 'Test each segment', 'Correct for many tests'],
      steps: [T('Bash', { command: 'python stats/segments.py --by country,device' }), T('Read', { file_path: 'stats/out/segments.csv' }),
        T('Edit', { file_path: 'stats/report.md' }), T('Bash', { command: 'python stats/holm.py stats/out/segments.csv' })],
    },
    next: [{
      reply: `By segment, the new checkout wins on mobile everywhere; on desktop the gains are small and not significant once corrected for testing 12 segments (Holm).

- Mobile: +1.0 to +1.6 points in every country.
- Desktop: +0.1 to +0.5 points, none significant.

The table is in \`stats/report.md\`.`,
    }],
  },
  {
    key: 'abstract', app: 'codex', name: 'Abstract', title: 'Tighten the abstract', group: 'paper', cwd: '~/demo/paper', state: 'done',
    past: [{
      prompt: 'Cut the abstract to 150 words without losing the main result',
      steps: [T('Read', { file_path: 'paper/abstract.tex' }), T('Edit', { file_path: 'paper/abstract.tex' }), T('Bash', { command: 'texcount paper/abstract.tex' })],
      reply: `The abstract is **148 words** now (was 231), in \`paper/abstract.tex\`.

Kept: the problem, the method in one sentence, the main result with its number, and why it matters. Cut: the second example and the list of datasets (they are in the introduction).`,
    }],
    next: [],
  },
];

// ---- records and transcripts --------------------------------------------------------------------------------------

const uuidOf = (text) => {
  const h = crypto.createHash('sha1').update(`session-office demo ${text}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const rand = (a, b) => a + Math.random() * (b - a);

/** One session's live state while the demo runs. */
class Demo {
  constructor(spec) {
    this.spec = spec;
    this.id = `local_${uuidOf(spec.key)}`;
    this.cli = uuidOf(`${spec.key} transcript`);
    this.file = path.join(PROJECTS_DIR, `-demo-${spec.key}`, `${this.cli}.jsonl`);
    this.recordFile = path.join(SESSIONS_DIR, `${this.id}.json`);
    this.lines = [];
    this.turns = 0;
    this.edge = 0;
    this.userAt = 0;
    this.activity = 0;
    this.lastUuid = null;
    this.status = null;
    this.next = 0;           // index into spec.next
    this.turn = null;        // the turn under way: { steps, plan, i, endsAt, nextStepAt, reply }
    this.promptAt = 0;       // when it gets its next prompt (a session that finished)
  }

  rec(type, at, extra) {
    const uuid = crypto.randomUUID();
    this.lines.push(JSON.stringify({
      type, timestamp: new Date(at).toISOString(), uuid, sessionId: this.cli, cwd: this.spec.cwd, isSidechain: false, ...extra,
    }));
    return uuid;
  }

  said(at, text, stop = 'tool_use') {
    return this.rec('assistant', at, {
      message: {
        role: 'assistant', model: 'claude-sonnet-demo', stop_reason: stop, content: [{ type: 'text', text }],
        usage: { input_tokens: 6, cache_read_input_tokens: 40_000 + this.turns * 9_000, cache_creation_input_tokens: 800, output_tokens: 400 },
      },
    });
  }

  step(at, { name, input }) {
    const id = `toolu_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    this.rec('assistant', at, { message: { role: 'assistant', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
    this.rec('user', at + 900, { message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
    this.activity = at + 900;
  }

  plan(at, items, current) {
    this.step(at, T('mcp__ccd_turn__update_plan', {
      items: items.map((content, i) => ({ content, status: i < current ? 'completed' : i === current ? 'in_progress' : 'pending' })),
    }));
  }

  /** A turn starts: what you typed, or a message from another session. */
  begin(at, { prompt, from }) {
    if (from) {
      const sender = byKey.get(from);
      this.rec('user', at, {
        isMeta: true,
        message: { role: 'user', content: `Another Claude session sent a message: <cross-session-message from="demo" from-session="${sender?.id ?? ''}">${prompt}</cross-session-message>` },
      });
    } else this.rec('user', at, { message: { role: 'user', content: prompt } });
    this.userAt = at;
    this.activity = at;
  }

  /** A turn ends with its reply. */
  end(at, reply, status = 'completed') {
    this.lastUuid = this.said(at, reply, 'end_turn');
    this.rec('system', at + 200, { subtype: 'stop_hook_summary' });
    this.edge = at + 200;
    this.activity = at + 200;
    this.turns++;
    this.status = status;
  }

  /** A whole past turn, from its start at `at` (ms), lasting `ms`. */
  past(at, turn, ms) {
    this.begin(at, turn);
    const n = turn.steps.length, gap = ms / (n + 2);
    if (turn.plan) this.plan(at + gap * 0.3, turn.plan, 0);
    turn.steps.forEach((s, i) => {
      if (i === 0) this.said(at + gap * 0.6, 'Looking at what is there first.');
      this.step(at + gap * (i + 1), s);
      if (turn.plan && i === n - 1) this.plan(at + gap * (i + 1.5), turn.plan, turn.plan.length);
    });
    this.end(at + ms, turn.reply);
  }

  record() {
    const s = this.spec;
    const summary = s.state === 'needsYou' && this.status === 'blocked'
      ? { status_category: 'blocked', status_detail: s.needs, needs_action: s.needs }
      : this.status === 'review_ready' ? { status_category: 'review_ready', status_detail: 'Ready for review', needs_action: '' }
        : { status_category: 'completed', status_detail: '', needs_action: '' };
    const parent = s.parent ? byKey.get(s.parent)?.id : null;
    return {
      sessionId: this.id, cliSessionId: this.cli, title: s.title, cwd: s.cwd, createdAt: this.created,
      lastActivityAt: this.activity, lastTurnEdgeAt: this.edge, latestUserFrameAt: this.userAt,
      lastAssistantUuid: this.lastUuid, postTurnSummaryFor: this.lastUuid, completedTurns: this.turns, isArchived: false,
      postTurnSummary: summary, ...(parent ? { spawnedFrom: { sessionId: parent } } : {}),
    };
  }

  flush() {
    fs.mkdirSync(ownPath(path.dirname(this.file)), { recursive: true });
    if (this.lines.length) fs.appendFileSync(ownPath(this.file), `${this.lines.join('\n')}\n`);
    this.lines = [];
    fs.writeFileSync(ownPath(this.recordFile), JSON.stringify(this.record(), null, 1));
  }
}

/**
 * A demo thread of Codex in the ChatGPT desktop app: the same story, kept as Codex keeps it: a rollout file
 * (response_item / event_msg records) and a line in its session_index.jsonl, with no session record.
 */
class CodexDemo extends Demo {
  constructor(spec) {
    super(spec);
    this.id = uuidOf(`${spec.key} codex thread`);
    this.file = null;          // named after its first record's time (writeDemo)
    this.recordFile = null;
  }

  rolloutAt(at) {
    const t = new Date(at).toISOString().slice(0, 19).replace(/:/g, '-');
    this.file = path.join(CODEX_DIR, 'sessions', t.slice(0, 4), t.slice(5, 7), t.slice(8, 10), `rollout-${t}-${this.id}.jsonl`);
  }

  out(at, type, payload) {
    if (!this.file) {
      // a new rollout starts with the thread's metadata: its id, folder and start
      this.rolloutAt(at);
      this.lines.push(JSON.stringify({ timestamp: new Date(at).toISOString(), type: 'session_meta', payload: { id: this.id, cwd: this.spec.cwd, timestamp: new Date(at).toISOString(), originator: 'demo' } }));
    }
    this.lines.push(JSON.stringify({ timestamp: new Date(at).toISOString(), type, payload }));
  }

  said(at, text) {
    this.out(at, 'response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] });
    this.activity = Math.max(this.activity, at);
  }

  /** A step as Codex takes it: a short script for its exec tool calling the real tool. */
  step(at, { name, input }) {
    const call = `call_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const js = name === 'Bash' ? `const r = await tools.exec_command({cmd:${JSON.stringify(input.command ?? '')}}); text(r)`
      : name === 'Read' ? `text(await tools.exec_command({cmd:${JSON.stringify(`Get-Content ${input.file_path ?? ''}`)}}))`
        : /^(Edit|Write)$/.test(name) ? `await tools.apply_patch(${JSON.stringify(`*** Begin Patch\n*** Update File: ${input.file_path ?? ''}\n*** End Patch`)})`
          : 'text("ok")';
    this.out(at, 'response_item', { type: 'custom_tool_call', call_id: call, name: 'exec', input: js });
    this.out(at + 900, 'response_item', { type: 'custom_tool_call_output', call_id: call, output: [{ type: 'input_text', text: 'Script completed\nok' }] });
    this.activity = at + 900;
  }

  plan(at, items, current) {
    const call = `call_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const plan = items.map((step, i) => ({ step, status: i < current ? 'completed' : i === current ? 'in_progress' : 'pending' }));
    this.out(at, 'response_item', { type: 'function_call', call_id: call, name: 'update_plan', arguments: JSON.stringify({ plan }) });
    this.out(at + 300, 'response_item', { type: 'function_call_output', call_id: call, output: 'Plan updated' });
  }

  begin(at, { prompt }) {
    this.out(at, 'event_msg', { type: 'task_started', turn_attribution: { turn_trigger: 'composer' } });
    this.out(at, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: prompt }] });
    this.userAt = at;
    this.activity = at;
  }

  end(at, reply) {
    this.said(at, reply);
    this.out(at + 200, 'event_msg', { type: 'task_complete', last_agent_message: reply });
    this.edge = at + 200;
    this.activity = at + 200;
    this.turns++;
  }

  flush() {
    if (!this.file) return;
    fs.mkdirSync(ownPath(path.dirname(this.file)), { recursive: true });
    if (this.lines.length) fs.appendFileSync(ownPath(this.file), `${this.lines.join('\n')}\n`);
    this.lines = [];
    // the app's thread names, one line a thread (written whole: the demo's threads only)
    const index = demos.filter((d) => d instanceof CodexDemo).map((d) =>
      JSON.stringify({ id: d.id, thread_name: d.spec.title, updated_at: new Date(d.activity || Date.now()).toISOString() }));
    fs.writeFileSync(ownPath(path.join(CODEX_DIR, 'session_index.jsonl')), `${index.join('\n')}\n`);
  }
}

const demos = SESSIONS.map((s) => (s.app === 'codex' ? new CodexDemo(s) : new Demo(s)));
const byKey = new Map(demos.map((d) => [d.spec.key, d]));
const byName = new Map(demos.map((d) => [d.spec.name, d]));

/** A turn under way: its plan, its steps one at a time, its end. */
function startTurn(d, turn, now, { begun = false } = {}) {
  if (!begun) d.begin(now, turn);
  d.turn = { ...turn, i: 0, endsAt: now + rand(...TURN_MS), nextStepAt: now + rand(...STEP_MS) };
  if (turn.plan) d.plan(now + 400, turn.plan, 0);
  d.said(now + 800, 'On it. Looking at what is there first.');
}

/** The example office, written fresh: records, transcripts with their past turns, the selection, a few questions. */
export function writeDemo(now = Date.now()) {
  fs.rmSync(ownPath(DEMO_DIR), { recursive: true, force: true });
  fs.mkdirSync(ownPath(SESSIONS_DIR), { recursive: true });
  demos.forEach((d, k) => {
    const s = d.spec;
    // its past turns end before now, the latest one `ago` minutes back (the working ones started theirs since)
    const ago = { working: 25 + k * 3, needsYou: 50, review: 35, done: 70 + k * 9 }[s.state] * 60e3;
    const n = s.past.length;
    d.created = now - ago - n * 50 * 60e3;
    s.past.forEach((turn, i) => {
      const ms = rand(6, 14) * 60e3, end = now - ago - (n - 1 - i) * 50 * 60e3;
      d.past(end - ms, turn, ms);
    });
    if (s.state === 'needsYou') d.status = 'blocked';
    if (s.state === 'review') d.status = 'review_ready';
    if (s.state === 'working' && s.current) {
      const begun = now - rand(2, 6) * 60e3;
      startTurn(d, s.current, begun);
      for (let i = 0; i < 2; i++) d.step(begun + (i + 1) * 40e3, s.current.steps[i]);
      d.turn.i = 2;
      d.turn.endsAt = now + rand(...TURN_MS);
      d.turn.nextStepAt = now + rand(...STEP_MS);
    } else if (s.next.length) d.promptAt = now + rand(...IDLE_MS) * (1 + k / 4);
    d.flush();
  });
  // the selection: the staff, then the rooms in order
  const selection = {
    groups: GROUPS,
    members: demos.map((d) => ({ id: d.id, sourceId: d instanceof CodexDemo ? 'demo-codex' : 'demo', name: d.spec.name, groupKey: d.spec.group })),
  };
  let settings = {};
  try { settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')); } catch { /* first run */ }
  fs.writeFileSync(ownPath(SETTINGS_FILE), JSON.stringify({ suggestHours: 24, ...settings, selection }, null, 1));
  // two questions already asked: one about a session, one left at the reception
  const ask = (id, to, text, answer, extra) => ({
    id, at: now - 20 * 60e3, to, text, mode: 'look', status: 'answered', answer, handTo: null, by: `${to}'s log`,
    sentAt: 0, doneAt: now - 19 * 60e3, ...extra,
  });
  fs.writeFileSync(ownPath(ASKS_FILE), JSON.stringify({
    asks: [
      ask('d3m0a5k1', 'Nightly ETL', 'Did the output change after the speed-up?',
        'No. Row counts and checksums match the old job for the last 7 days (`tools/compare_tables.py --days 7`).'),
      ask('d3m0a5k2', '@reception', 'Who is working on payments?',
        '**Checkout flow** is: it is adding Apple Pay to the new checkout right now, on branch `checkout-one-page`.',
        { by: 'Reception', handTo: 'Checkout flow' }),
    ],
  }, null, 1));
}

/** Keep the sessions busy: steps, plans moving on, turns ending with replies, new prompts. */
export function startDemo() {
  const timer = setInterval(() => {
    const now = Date.now();
    let working = demos.filter((d) => d.turn).length;
    for (const d of demos) {
      const t = d.turn;
      if (t) {
        if (now >= t.endsAt) {
          const reply = t.reply ?? d.spec.next[d.next]?.reply ?? 'Done.';
          if (!t.reply && d.spec.next[d.next]?.reply && !d.spec.next[d.next].prompt) d.next++;
          if (t.plan) d.plan(now - 300, t.plan, t.plan.length);
          d.end(now, reply, Math.random() < 0.5 ? 'review_ready' : 'completed');
          d.turn = null;
          working--;
          d.promptAt = d.spec.next.length || d.spec.current ? now + rand(...IDLE_MS) : 0;
        } else if (now >= t.nextStepAt) {
          const s = t.steps[t.i % t.steps.length];
          d.step(now, s);
          t.i++;
          if (t.plan) {
            const at = Math.min(t.plan.length - 1, Math.floor((t.i / Math.max(t.steps.length, 1)) * t.plan.length));
            if (t.i % 2 === 0) d.plan(now + 1000, t.plan, at);
          }
          t.nextStepAt = now + rand(...STEP_MS);
        }
      } else if (d.promptAt && now >= d.promptAt && working < WORKING_MAX && d.spec.state !== 'needsYou') {
        // its next prompt: the next turn of its own, or its first one again (the demo goes round)
        let turn = d.spec.next[d.next];
        if (turn && !turn.prompt) turn = d.spec.next[++d.next];
        if (turn) d.next++;
        else if (d.spec.current) { turn = { ...d.spec.current, reply: d.spec.next[0]?.reply }; d.next = 1; }
        else if (d.spec.next[0]?.prompt) { turn = d.spec.next[0]; d.next = 1; }
        if (turn?.prompt) { startTurn(d, turn, now); working++; }
        d.promptAt = 0;
      }
      if (d.lines.length) d.flush();
    }
  }, 1000);
  return () => clearInterval(timer);
}

// ---- questions typed in the demo office ---------------------------------------------------------------------------

const firstPara = (text) => String(text ?? '').split(/\n\s*\n/)[0].trim();
const firstSentence = (text) => firstPara(text).split(/(?<=[.!?])\s/)[0].replace(/:$/, '.');
const latestReply = (d) => {
  const turns = [...d.spec.past];
  return turns[turns.length - 1]?.reply ?? '';
};
const words = (text) => new Set(String(text).toLowerCase().match(/[a-z]{4,}/g) ?? []);

/**
 * Stands in for the Claude runs that answer questions (asks.js): a look-up gets the start of the session's latest
 * reply, the reception points to the session whose work matches the message best, and a hand-over is delivered by
 * having that session answer in its own transcript a few seconds later.
 */
export async function demoRun({ prompt, tools }) {
  await new Promise((r) => setTimeout(r, 2500));
  if (tools.includes('SendMessage')) {
    const id = /\[office ask ([0-9a-z]+)\]/.exec(prompt)?.[1];
    let ask = null;
    try { ask = JSON.parse(fs.readFileSync(ASKS_FILE, 'utf8')).asks.find((a) => a.id === id); } catch { /* none */ }
    const d = ask && byName.get(ask.to);
    if (!d) return { ok: true, text: 'failed: no such session in the demo' };
    setTimeout(() => {
      const now = Date.now();
      d.begin(now, { from: 'reception', prompt: `[office ask ${id}] From the user, typed in the office:\n${ask.text}` });
      d.end(now + 3000, `Short answer: ${firstPara(latestReply(d))}\n\n(The demo answers from its example replies; a real session would work on your question.)`);
      d.flush();
    }, 3000);
    return { ok: true, text: 'sent' };
  }
  const about = /The user asks about the session "(.+?)"/.exec(prompt)?.[1];
  const question = /^(?:Question|Message): (.*)$/m.exec(prompt)?.[1] ?? '';
  if (about) {
    const d = byName.get(about);
    return { ok: true, text: `From ${about}'s conversation: ${firstPara(latestReply(d))}\n(Demo: a real office answers with a read-only Claude run over the session's conversation and folder.)` };
  }
  const want = words(question);
  let best = null, score = 0;
  for (const d of demos) {
    if (d.spec.group.startsWith('__')) continue;
    const have = words(`${d.spec.name} ${d.spec.title} ${d.spec.past.map((t) => `${t.prompt} ${t.reply}`).join(' ')} ${d.spec.current?.prompt ?? ''}`);
    const n = [...want].filter((w) => have.has(w)).length;
    if (n > score) { best = d; score = n; }
  }
  if (!best) return { ok: true, text: `I couldn't tell who works on that. In the office: ${demos.filter((d) => !d.spec.group.startsWith('__')).map((d) => d.spec.name).join(', ')}.` };
  return { ok: true, text: `That's ${best.spec.name} (${best.spec.title}): ${firstSentence(latestReply(best))}\nHAND OVER TO: ${best.spec.name}` };
}
