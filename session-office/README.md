# Session Office

Shows your AI agent sessions as characters in a [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents)
open-plan office: the Claude desktop app's Claude Code sessions and the ChatGPT desktop app's Codex threads, side by
side in one building. One block of cubicles per group with its name on a sign, one cubicle per session, and the
sub-sessions in the same block as the session that started them.
A small window lets you choose which sessions appear and what the rooms and characters are called. Hover over a
person to read what their session last replied; ask questions in the office without interrupting anyone.

![The demo office: a reception, a head office, three rooms of cubicles and a break room](docs/office.png)

It only **reads** the apps' files. Your sessions are never touched, and Pixel Agents runs with its own home
folder, so it cannot see or change your real `~\.claude` settings.

Session Office is an independent project, not affiliated with or endorsed by Anthropic or OpenAI.

## Build

session-office runs the build of Pixel Agents in the repository it is in (this folder's parent; the `core` branch
holds those changes on their own). From the repository root:

```bash
npm install
node esbuild.js && npm run build:webview
```

It also finds a clone named `pixel-agents` next to this folder, or the folder `SESSION_OFFICE_PIXEL_AGENTS` names.
Without any build it falls back to the npm package `pixel-agents` 1.5.0 (`npm install` in this folder), and the
office then looks and behaves as plain Pixel Agents: no session cards, no Ask box, no breaks or daylight.

## Try the demo

The demo is an office of example sessions (a web shop, a data pipeline and a paper, with a manager and a reception;
two of them are ChatGPT threads, kept as the Codex desktop app keeps them), so you can try everything without a
desktop app or your own sessions. Its sessions keep working: they take steps,
move through their plans, finish turns with a reply and get new prompts. Questions asked in the demo are answered from
its example replies, not by Claude.

```bash
cd session-office
npm run demo
```

The setup window opens at `http://127.0.0.1:4311/`; **Open office** opens the office (`http://127.0.0.1:3101/`).
The demo keeps everything it writes in `runtime-demo/`, apart from a real office, and starts afresh each time.

## Use it with your sessions

Windows, Node 22.5 or newer, and the Claude desktop app with some Claude Code sessions, the ChatGPT desktop app with
some Codex threads, or both (see [Several apps under one roof](#several-apps-under-one-roof)). Double-click
`start.cmd`, or:

```bash
cd session-office
npm start
```

The **Session Office** window opens. Keep the console window open while you use it; closing it stops the office.

1. Every app's sessions are listed together, each tagged with its app (and its account, for a second profile:
   "ChatGPT · Account 2"). The menu at the top shows one app's only (**All apps** by default); **Pick recent** and
   **Untick all** then act on that app's sessions.
2. Sessions active in the last 24 h are ticked (change the hours and press **Pick recent** to redo that).
3. Each card is a room. A session's room defaults to its session tree: the top-level session and every sub-session it
   started. Rename rooms and sessions in the text boxes; move a session to another room, or to a **New group…**,
   with the menu on its right. Click the colour square to change a room's colour. The two cards at the top are the
   staff (see below): choose **Head office (manager)** or **Reception** in a session's menu to seat it there.
4. The preview on the right shows the floor plan.
5. **Apply** builds the office and starts it. **Open office** opens it in its own window (with seat editing);
   `http://127.0.0.1:3100/` is the same office, view-only — good for a second screen. Move round the office with the
   arrow keys or WASD (Shift for faster), the mouse wheel or a middle-button drag; click a character to follow it.

The selection is remembered: the next start opens the office with it straight away.

| Option | Default | |
| --- | --- | --- |
| `--gui-port` | 4310 | the setup window |
| `--office-port` | 3100 | the Pixel Agents office |
| `--no-window` | | do not open the setup window (open `http://127.0.0.1:4310/` yourself) |

![The setup window: rooms as cards, each session's status, the floor plan preview](docs/setup.png)

## How to use the office

**Look around**: arrow keys or WASD (Shift for faster), the mouse wheel, or a middle-button drag. Each person is a
session; the line over them says what it is doing ("Running Python", a step of its plan) or its status ("Needs you",
"Ready for review", "Done").

**Font**: **Settings** at the bottom, then **Font**, picks the font for all of the office's text: the labels over
the people, the cards, menus and buttons (the room signs are part of the pixel art). Standard by default; also the
pixel font, Verdana, a serif and a monospace font. It is kept in that browser.

**Style**: the whole page has a warm style to sit in the wooden office. The cards (a person's, and the reception's)
show the person's pixel portrait framed in their room's colour, chips for their room and where they run, a status
pill, rounded tabs, chat bubbles and a slim scrollbar; the toolbar, the zoom buttons, the labels over the people, the
list of people down the right-hand edge, menus and Settings are framed panels and pill buttons in the same colours,
and the space round the building takes them too. **Settings → Style** picks the theme: **Walnut** (dark wood and
brass, the default), **Parchment** (paper in a wooden frame) or **Slate** (plain and modern). Kept in that browser.

**Hover over a person** to read its latest reply: what the session ended its latest turn with (its summary, not the
commentary between steps), with its headings, tables and lists, and what started that turn. Above it: its title,
room, how long it has been working or waiting, and what it needs from you.

![Hovering over a session that needs a decision](docs/card-hover.png)

**Click the person** and the card stays open: scroll it, unfold the replies before the latest, change the text size
(**A−** / **A+**), and ask about it. **⤢** shows it large, centred over the dimmed office, for a long reply (it stays
that way for the next card; **⤡** or a click on the office goes back). **×**, Esc or a click elsewhere closes it.

**Open in Claude** on the open card (or a **double-click on the person**) opens that session in the Claude desktop app,
for what a card cannot show: figures, plots, the whole conversation. It uses the app's own
`claude://code/continue?session=…` link; a ChatGPT thread gets **Open in ChatGPT** (`codex://threads/…`). The first
time, the browser asks whether this page may open the app. Only the main account's sessions have the button: Windows
hands these links to the app installed for them, which is the main account's.

![A pinned card: the latest reply, and an earlier one with a table](docs/card-pinned.png)

**Ask in the card**: the open card has three tabs. **Latest reply** is the session's own summary. **Look it up** and
**Hand it over** are two conversations, each with its own history and its own type box (with how many you asked on
the tab): on **Look it up** a separate, read-only run reads the session's conversation and folder and answers, and
the session is not disturbed; on **Hand it over** the question goes to the session itself, which works on it, and
its answer shows there when it replies. Your questions are on the right, the answers on the left, each headed by a
status square (blue while it is being worked out, green when it is in, red when it failed, with **Try again**), who
answered and when. While a tab has nothing yet, a few questions to start with are offered. Enter sends, Shift+Enter
starts a new line.

![The Ask box with a looked-up answer](docs/ask-box.png)

**The reception**: click **Ask the reception** in front of its counter to leave a message. A card like a session's
opens beside the receptionist, with a type box at its foot (Enter sends). The reception answers in a sentence or two
from the office directory and every session's conversation, and when the message is really for one session it
offers a **Hand it to …** button.

![A message left at the reception, with a button to hand it to the session that works on it](docs/reception.png)

**Change the office**: **Layout** at the bottom opens the layout editor. Its **Collection** tab has every piece the
office is built from, including five designs for the entrance; your changes are kept when the office is laid out
again.

![The layout editor's Collection](docs/editor-collection.png)

![The five entrance designs](docs/entrances.png)

## What the office shows

- **The character's name** is the session name you gave. Its line above says, in general terms, what it is doing: the
  step of its plan it is on ("Test on staging"), else the kind of work ("Running Python", "Writing code", "Reading
  code", "Managing cluster jobs"); off work, its status ("Done", "Ready for review", "Needs you").
- **Hover over a character** for its card: its desktop title, room and where it runs, how long it has been working (or
  done, or waiting for you), the step it is on, what it needs from you, then its **latest reply**: what the session
  ended its latest turn with, the text after its last step, which is its summary (the short running commentary
  between steps is left out), drawn with its headings, tables and lists, with what started that turn (your prompt, a
  background task finishing, or another session's message). Hovering shows the start of it; **click the person** and
  the card stays open: it scrolls, its three replies before the latest are folded underneath (click one to open it;
  they open on their own when the newer ones are only quick notes), **A−** / **A+** change the text size (remembered
  in that browser), **⤢** reads it in a large view, **Open in Claude** (or a double-click on the person) opens the
  session in the desktop app, and **×** (or a click elsewhere) closes it. A session that has
  not ended a turn yet shows its plan, what you last asked it and its last few steps instead.
- **Working** sessions sit and type or read at their desk, and their monitor lights up. Whether a session is working comes from the desktop app's
  session record, which the app keeps live, not from the transcript: the app copies an SSH session's transcript to
  this PC only now and then (often a whole turn at once), so a cluster session that had just started a turn used to
  look idle until its turn was over.
- **Off work** they mostly stay at their desks: they sit there three to six minutes at a time, and each time they get
  up they do one thing and walk (at half their working pace) straight back to sit down again. That one thing is most
  often a break of one to two minutes, else a chat at a colleague's desk in their block (the colleague talks back from
  their chair; speech bubbles), a few steps round their block, or just a stretch before sitting back down. Nothing
  sets a quota: how often they go and how long they stay put about a fifth of those off work on a break at any time
  (fewer or more now and then; a 90-minute run of the office averaged 20%). Breaks are in the break room (pool,
  foosball, darts, watching the fish, ping-pong, the treadmill, dumbbells or
  yoga, the water cooler), the reception (its sofas, its bookcases) or the head office while no manager sits in it,
  or at the window; sometimes two idle ones pair up for a game. They never go into someone else's block. Work always
  wins: one that starts working walks back to its desk.
- **A session that needs you** waits at its desk with "Needs you" on its label.
- **When one session sends another a message** (SendMessage), the sender walks over to the receiver, they talk for a
  while, and the sender walks back to its desk.
- **Day and night** follow this PC's clock: the long windows show the sky (the sun crossing the building from window to
  window, clouds and birds by day, the moon and stars by night) over the view from the ground floor of a campus
  building: a hedge under the sill, a footpath with lamp posts and benches and people walking along it, a mown lawn,
  trees, and the halls across the quad (brick, one with a clock tower, a stone library with columns), their windows and
  the lamps lit after dusk; the office darkens after dusk with a warm light at sunrise and sunset, and lamps, the
  alleys' wall lights, the reception's wall lights, the head's desk lamp, screens, the fish tank and the
  monitors of whoever is working light it up. Every cubicle desk has a small
  green banker's lamp; after dusk it is lit wherever someone sits (also while they are off on a break), so the
  occupied desks glow warm and the vacant ones stay dark. `?sky=21.5` in the office's address pins the hour.
- **The building** follows a floor plan, low and long, and is wooden throughout: every wall the same deep brown boards
  (the office's build of Pixel Agents has a wooden wall set for them; the window frames and the platform are light
  oak), every room the same floor of walnut planks, darker than the desks and of another wood. At one end the reception
  runs the building's
  whole depth, its oak doors in the front wall; beside it the head office stands against the back wall, with an alley
  along the front wall below it that turns up into the corridor down the middle of the open floor. The corridor, just
  two tiles wide, runs between two rows of cubicle blocks, each block directly across from another, and at the far end
  turns down into the alley below the break room, at the other end of the building. Two
  more blocks stand empty, signed VACANT, for groups not made yet. Along the outer back wall runs one long platform with
  plants, books and odds and ends on it, under a window over each block with its curtains tied back at the sides.
- **Each block** is four cubicles like a real office's, two down each side of an aisle, wrapped in wooden partitions
  and nothing else: each cubicle a desk against the block's outer partition with a shelf of odds and ends on it, a
  monitor and a grey office chair, one cork partition with wood trim between it and the next (some with a lab coat
  hung on them; photos are pinned up on two, the right-hand cubicles of the front row's first block, and the lower of
  those has a teddy bear and a chick sitting on its top rail and a bunny on its desk) that turns up along the aisle beside the chair, so each cubicle is wrapped round on
  three sides. Blocks side by side share the partition between them, with no gap; the back row stands right against
  the platform, between the head office's and the break room's walls, and the front row right against the outer wall,
  closed along it by a low partition. A group with more than four sessions takes a block for every four, side by side, in place of
  the empty blocks (and more when those run out). Its name is on a sign over its window, or, for the front row, on the
  outer wall below the block (nothing hangs over the corridor).
- **The head office** has the head's desk: a plain mahogany desk, one height all round, an L with its corner at the
  bottom right: its long side across the room (its front, with the name plate, toward the door) and a wing rising from
  its right end along the right-hand wall to the platform. The head's leather chair is inside the corner, behind the
  long side, facing the room, with the computer beside it. By the door, a couch and a big TV. The
  manager (see below) sits in that chair, and the office is its own: no one else takes a break in it.
- **The reception** is laid out evenly about its middle: on its back wall a living moss wall in a walnut frame with
  RECEPTION in brass letters, a strip light along its top and a wall light and a bookcase either side; in front of it a
  long counter (stone top, fluted walnut front, a brass emblem) with two seats behind it, the receptionist (see below)
  in the left one, a plant at either end; a green runner from the entrance (glass doors and side lights in dark bronze
  under a bronze canopy with downlights, the lit lobby and its runner seen through them, a concrete planter either
  side) up to the counter, a mat inside them; either side of the runner a
  sitting corner on a cream rug (a green sofa against the side wall, a low table, two tan armchairs, a lamp at each end
  of the sofa) and, nearer the doors, a fig tree; flowers in the front corners.
- **The staff**: a manager at the head's desk and a receptionist behind the counter, each a session of its own,
  seated there from the setup window. Their standing instructions are in `staff/`:
  - **The reception** (`staff/reception.md`) is where you ask things. It finds the session that should answer and
    passes your question on with SendMessage; that session answers in its own session and sends the answer back for
    the reception to give you. Questions spanning projects, or about who should do what, go to the manager.
  - **The manager** (`staff/head.md`) keeps track of every session: it gives you a status of the office (what is
    waiting for you first), hands out work you give it to the right sessions, and follows up on what they report back.
    It does not do project work itself and asks you before handing out anything big.
  - Both read `runtime/directory.md`, which session-office rewrites as things change. It lists every session in the
    office by room, with its id (what SendMessage is addressed to), its folder and title, what it is doing now, its
    plan, what you last asked it, its last turn and what it needs from you. In the office, a message sent shows as
    the sender walking over to the receiver.
  - To give a role to a session, start one with "read `<this folder>\staff\reception.md` (or `head.md`) and follow
    it from here on", then seat it from the setup window.
- **The entrance**: the office uses the glass and bronze doors. Four other designs are in the layout editor (its
  **Wall** tab and the **Collection**: "Entrance: walnut and stone", "stone arch", "walnut and oak", "green and
  cream"), to put over the doorway in its place (`src/entrance.js` draws all five).
- **Asking questions in the office** (in the office opened with **Open office**; the view-only page only shows the
  answers). Click a person and ask in the type box at the foot of its card; or click **Ask the reception** in front
  of the reception counter, where a brass bell stands, and its card opens beside the receptionist:
  - **Asking a session** (the default) does not disturb it. A separate, read-only Claude run reads that session's
    conversation (condensed, and in full when it needs to) and its project folder, then answers in the box. It takes
    about 20 seconds. The session never sees the question. Use it for "what did it find", "where is the figure",
    "did the run finish".
  - **Asking the reception** answers from the office directory and every session's conversation, again without
    contacting anyone. When the message is really for one session (a request, or something only it can tell), the
    answer ends with a **Hand it to …** button.
  - **Handing it over** (the card's **Hand it over**, or that button) sends the question to the session itself, which
    works on it: this one is an interruption. Only sessions open in the Claude desktop app take messages, so it goes
    straight to the session when it is open there, else through the reception's session and then the manager's,
    which pass it on by the session's id (that reaches it even when it is closed). When none of them is open, nothing
    is sent and the card says which to open; **Try again** sends it again. The message is tagged
    `[office ask <id>]`; the session answers in its own window, and session-office copies the answer into the card
    from its log. If the session runs in another permission mode than the one the message is sent in (auto), the
    desktop app holds the message until you approve it there.
  - While an answer is being worked out, its person shows thinking dots.
  - Answers come from the official Claude command-line tool on this PC (signed in with `claude` and `/login`), on
    your own Claude plan or API key, with Sonnet: the question and the conversation it is about (a ChatGPT thread's
    too, when you ask about one) are sent to Claude. Questions and answers are kept in `runtime/asks.json`; each run's
    files (the condensed conversations it was given) in `runtime/asks/<id>/`.
  - A ChatGPT thread can be looked up like any session, but not handed anything: its **Hand it over** tab says so
    (see below).
- **The break room** has a fish tank, a snack machine and the water cooler along its back wall, under a window as
  wide as the head office's with the sign centred over it, a dartboard on the wall at the far end, a pool table on a
  red rug, a foosball table, and by its door a ping-pong table and a little gym.
- **Seating follows the session tree** the desktop app records (each sub-session's parent): a block's sessions take
  their cubicles in tree order from the back (the platform, or the outer wall), left then right, so the top session sits
  in the back left cubicle and
  each sub-session follows the session that started it. A session whose parent is archived or not shown counts under
  its nearest shown ancestor. The setup window lists each session's level as the app records it.
- **Your own changes**: the office opened with **Open office** may edit its layout (**Layout** at the bottom). Its
  **Collection** tab holds every piece, floor, carpet and wall colour this office is built from, each in the colour it
  has here: click one to place or paint it. **Sample**, then click anything in the office, adds it to the Collection
  (right-click an entry, or **Remove**, to drop it). The Collection is saved with the layout. What you change is kept
  when the office is laid out again (on **Apply** and at every start): a piece of session-office's that you moved,
  recoloured or removed stays that way while the new floor plan has it where it was; pieces you added stay where you
  put them; floor and wall tiles you changed stay while the floor plan has the same tile there. Apply says how many of
  your changes it kept and how many no longer fit. **Forget my layout changes** throws them away.
- **Furnishing** is generated, seeded by the block's name (so a block looks the same each time): which desks have
  papers, a teddy bear or books on them, which partitions have a coat. Pixel Agents' two pets roam the
  building. Pixel
  Agents ships no layout generator, only one hand-made office, so this is session-office's own. The new furniture is
  pixel art drawn in `src/props.js`, `src/cubicles.js` and `src/fancy.js`; the tall wall, the platform, the reception's
  moss wall and its doors in `src/walls.js`. The wooden floor patterns and wall set are in the office's build of Pixel
  Agents (`scripts/generate-wood-tiles.mjs` there draws them); a layout names its wall set (`wallSet`), and the layout
  editor's **Walls** tab switches it.

The setup window also lists every session's status (working, needs you, review, done) and the desktop app's own
one-line summary of where it stands.

## Several apps under one roof

One office holds every app's sessions: a ChatGPT thread gets a desk in a room like any Claude session, next to Claude
sessions if you put it in their group, or in a room of its own.

A session in two accounts' apps (the same session id, as when one account took a conversation over from the other and
the other kept its old copy) is one session: it is listed once, and followed from the account where it was active
last. Its card has a **ChatGPT** chip. The staff stay
Claude sessions, because they pass messages on, and only the Claude desktop app's sessions take messages.

**Codex in the ChatGPT desktop app** is found in `~\.codex` (or `CODEX_HOME`) and in each profile of
[tandem-chatgpt-desktop](https://github.com/jiahaozhang2025/tandem-chatgpt-desktop) (`~\tandem-chatgpt-desktop\<profile>\codex-home`).
session-office reads only two things there: the app's thread table (`state_5.sqlite`, opened read-only, for each
thread's name, folder, parent thread and archived flag) and each thread's rollout file (`sessions\YYYY\MM\DD\rollout-*.jsonl`).
It never opens `auth.json`. Each thread:

- **works like a Claude session** in the office: it is at work while a turn runs (from the turn's start and end
  records), its label says what kind of step it is on (its commands, edits, web searches and connector calls are read
  out of the scripts Codex runs), its plan shows when it keeps one, and its card shows its **latest reply** (the
  turn's final message) with your prompt that started it.
- **can be looked up**, and the reception knows about it (the directory lists it, and it reads its conversation).
- **cannot be handed anything**: the ChatGPT app has no way for another session to message a thread, so its
  **Hand it over** tab says to ask it in the ChatGPT app, and the reception never suggests handing a question to it.
  It cannot be the manager or the receptionist either.
- needs its rollout on this PC: the app keeps only recent threads' rollouts on disk (older ones live in its own
  history database), so older threads are listed with "no log on this PC".

How it fits in: `src/codex.js` turns a rollout's records into the transcript records the rest of session-office
reads (Claude Code's): your message, each step as a tool call and its result, the replies, the turn's end. The copy
in the office's home is that translation, so Pixel Agents, the cards, the latest replies and the reader all work
unchanged.

**Another app** is one more adapter in `src/sources.js` (`APPS`): where its sessions are on this PC, their list
(name, folder, parent, last activity), each session's log, and how to read that log as transcript records
(`toClaude`, like `codexToClaude`). Nothing else needs to know about it.

## How it works

```
the apps (read only)                            session-office                      Pixel Agents (child process)
Claude: claude-code-sessions/**/local_*.json ─read─▶ which sessions, titles, tree, ─▶ runtime/office-home/.pixel-agents/
        <config>/projects/*/<id>.jsonl      ─tail─▶ copies new lines into             layout.json, config.json
ChatGPT: .codex/state_5.sqlite (threads)    ─read─▶ runtime/office-home/.claude/    ◀── watches the copies
         .codex/sessions/**/rollout-*.jsonl ─tail─▶   projects/<session name>/<id>.jsonl
                                                     (a rollout translated as it is copied)
                                                   hook events (adopt, needs you) ─▶ POST /api/hooks/claude
```

- Pixel Agents names a character after the folder its transcript is in, so each copy lives in a folder named after the
  session. It keeps only what follows the last hyphen of that name, so hyphens in names become en dashes.
- Every desk is its own Pixel Agents *Area*, and `areaMappings` sends each session's folder name to its desk's Area, so
  each session always gets its own seat. (Seats Pixel Agents remembered are dropped on each **Apply**.)
- The signs, the tall walls and the new furniture are drawn by session-office (`runtime/signs/assets/furniture/SO_*`: a
  PNG and a manifest each), loaded by Pixel Agents as an external asset directory. The tall back wall is a row of wall
  items four tiles high over a wall three tiles thick; a window's glass is left transparent and the office page draws
  the sky and the view behind it.
- Each second session-office works out each character's state, label and card and the messages sent between sessions
  (`src/insight.js`), and writes them to `runtime/office-home/.pixel-agents/session-office.json`. Its Pixel Agents
  build serves that file to the office page (`/api/session-office`, same-origin and loopback only) and the page reads
  it every 1.5 s. The page's own code for it: `webview-ui/src/office/sessionOffice.ts` (the extras),
  `engine/officeLife.ts` (breaks, strolls, visits), `engine/daylight.ts` (skies, the view, lights),
  `components/SessionCard.tsx`.
- A question typed in the office (`components/AskPanel.tsx`) is posted to the office's server
  (`POST /api/session-office/ask`, only with the page's server token, same-origin), which appends it to
  `session-office-asks.jsonl` beside the extras. session-office takes it each second (`src/asks.js`) and answers it
  with a one-off `claude -p` run (no session saved, no MCP servers): a reader gets only Read, Grep and Glob and the
  session's conversation condensed (`src/digest.js`); a hand-over run gets only ListAgents and SendMessage. Answers
  go back in the extras file.
- Each session's latest replies (the text after the last step of each of its last four turns, `src/insight.js`) are
  written to `session-office-answers.json` beside the extras when one changes; the page loads them
  (`/api/session-office/answers`, same rules as the extras) every 3 s for the session cards and draws
  their Markdown itself (`webview-ui/src/office/markdown.ts`, `components/Markdown.tsx`), never as HTML. A new
  transcript copy is read together with up to 3 MB of the transcript before it, so older replies and what started
  them are found.
- When a session goes on in a new transcript (a /clear, or its remote CLI started again under a new id), its character
  is handed over to it (as Claude Code's own /clear does), so it keeps its seat instead of an old copy staying idle.
- Pixel Agents is started with `USERPROFILE` and `CLAUDE_CONFIG_DIR` pointing into `runtime/office-home`, so its
  `~/.pixel-agents` and the `~/.claude` it watches are session-office's own. Its hook installer is switched off.
- Everything session-office writes is under `runtime/` (`runtime-demo/` for the demo; both git-ignored: they hold
  your session names and transcript copies). Delete that folder to start over.

## Limits

- The floor plan is regenerated on every **Apply**; seat moves made in the office are not kept across an Apply. Your
  layout changes are (see above), except changes to a block whose place a different group has taken since, and
  tile changes after the building has changed size.
- At most 130 tiles long (twelve blocks a row; the office's own build of Pixel Agents lets its editor grow a layout to
  130 x 80, the npm package stops at 64 x 64). When the building would be longer, it gets fewer empty blocks, then no break room; when it
  still does not fit, Apply says so (untick some sessions or merge groups). The office opens at Pixel Agents' usual
  zoom, so a long building needs panning (arrow keys or WASD, or zooming out with -) to see it all.
- A session's transcript has to be on this PC. SSH sessions are fine (the desktop app keeps a local copy); sessions
  without one are shown greyed out.
- The desktop app's session records are its internal format; a new app version could rename fields. Unknown or missing
  fields are skipped rather than fatal. The same goes for the Codex desktop app's thread table and rollouts (tested
  with its version 26.1123): with a Node that has no SQLite, or no thread table, threads are found from the rollout
  files and named from its `session_index.jsonl`.
- Helper agents a session starts (its Agent tool) are not followed: their logs are not copied. Pixel Agents may still
  draw a small character for one from the parent's log; that has not been tested.
- What a session is doing *inside* a turn (its plan step, its last steps) still comes from the transcript, so for an
  SSH session it can lag behind; only working or not is live.
- Activity spots are found by furniture type; a layout edited by hand in the office keeps working, but furniture the
  office does not know gives no break spot.
- Tested with Pixel Agents 1.5.0 (and this repository's build of it) on Windows 11.

## Tests

```bash
npm test
```
