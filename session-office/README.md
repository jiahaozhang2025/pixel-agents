# Session Office

Shows the Claude Code sessions of a Claude desktop app as characters in a [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents)
open-plan office: one block of cubicles per group with its name on a sign, one cubicle per session, and the
sub-sessions in the same block as the session that started them.
A small window lets you choose which sessions appear and what the rooms and characters are called. Hover over a
person to read what their session last replied; ask questions in the office without interrupting anyone.

![The demo office: a reception, a head office, three rooms of cubicles and a break room](docs/office.png)

It only **reads** the desktop app's files. Your sessions are never touched, and Pixel Agents runs with its own home
folder, so it cannot see or change your real `~\.claude` settings.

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

The demo is an office of example sessions (a web shop, a data pipeline and a paper, with a manager and a reception),
so you can try everything without a desktop app or your own sessions. Its sessions keep working: they take steps,
move through their plans, finish turns with a reply and get new prompts. Questions asked in the demo are answered from
its example replies, not by Claude.

```bash
cd session-office
npm run demo
```

The setup window opens at `http://127.0.0.1:4311/`; **Open office** opens the office (`http://127.0.0.1:3101/`).
The demo keeps everything it writes in `runtime-demo/`, apart from a real office, and starts afresh each time.

## Use it with your sessions

Windows, Node 20 or newer, and the Claude desktop app with some Claude Code sessions. Double-click `start.cmd`, or:

```bash
cd session-office
npm start
```

The **Session Office** window opens. Keep the console window open while you use it; closing it stops the office.

1. Pick the desktop app at the top: **Claude (main)**, or another profile when there is one.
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

**Hover over a person** to read its latest reply: what the session ended its latest turn with (its summary, not the
commentary between steps), with its headings, tables and lists, and what started that turn. Above it: its title,
room, how long it has been working or waiting, and what it needs from you.

![Hovering over a session that needs a decision](docs/card-hover.png)

**Click the person** and the card stays open: scroll it, unfold the replies before the latest, change the text size
(**A−** / **A+**), or **Ask** about it. **×** or a click elsewhere closes it.

![A pinned card: the latest reply, and an earlier one with a table](docs/card-pinned.png)

**Ask** opens a box at the bottom left. By default a question is looked up: a separate, read-only run reads the
session's conversation and folder and answers, and the session is not disturbed. Tick **Hand it to … itself** to
send the question to the session instead; its answer shows in the box when it replies.

![The Ask box with a looked-up answer](docs/ask-box.png)

**The reception**: click **Ask the reception** in front of its counter to leave a message. The reception answers from
the office directory and every session's conversation, and when the message is really for one session it offers a
**Hand it to …** button.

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
  in that browser), and **×** (or a click elsewhere) closes it. The card uses a plain screen font. A session that has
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
  foosball, darts, pinball, picking a song on the jukebox, ping-pong, the treadmill, dumbbells or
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
  alleys' wall lights, the reception's wall lights, the head's desk lamp, the neon sign, the jukebox and the pinball
  machine, screens, the aquarium and the monitors of whoever is working light it up. `?sky=21.5` in the
  office's address pins the hour.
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
  monitor and a grey office chair, one cork partition with wood trim between it and the next (some with photos pinned
  up or a lab coat hung on them) that turns up along the aisle beside the chair, so each cubicle is wrapped round on
  three sides. Blocks side by side share the partition between them, with no gap; the back row stands right against
  the platform, between the head office's and the break room's walls, and the front row right against the outer wall,
  closed along it by a low partition. A group with more than four sessions takes a block for every four, side by side, in place of
  the empty blocks (and more when those run out). Its name is on a sign over its window, or, for the front row, on the
  outer wall below the block (nothing hangs over the corridor).
- **The head office** has the head's desk under its window: a plain mahogany desk, one height all round, its long side
  right against the platform and a wing turning down along the right-hand wall, with the one computer on the wing; the
  head's leather chair is inside the turn, facing the computer (and the door). By the door, a couch and a big TV. The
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
  answers). Click a person, then **Ask** on their label; or click **Ask the reception** in front of the reception
  counter, where a brass bell stands. A box opens at the bottom left, in the same plain font, with a menu of whom to
  ask:
  - **Asking a session** (the default) does not disturb it. A separate, read-only Claude run reads that session's
    conversation (condensed, and in full when it needs to) and its project folder, then answers in the box. It takes
    about 20 seconds. The session never sees the question. Use it for "what did it find", "where is the figure",
    "did the run finish".
  - **Asking the reception** answers from the office directory and every session's conversation, again without
    contacting anyone. When the message is really for one session (a request, or something only it can tell), the
    answer ends with a **Hand it to …** button.
  - **Handing it over** (the box's tick, or that button) sends the question to the session itself, which works on it:
    this one is an interruption. It goes through the reception's session (or straight to the manager or the
    reception), tagged `[office ask <id>]`; the session answers in its own window, and session-office copies the
    answer into the box from its log. If the session runs in another permission mode than the staff sessions, the
    desktop app holds the message until you approve it there.
  - While an answer is being worked out, its person shows thinking dots.
  - Answers come from the Claude command-line tool on this PC (signed in with `claude` and `/login`), on your Claude
    plan, with Sonnet. Questions and answers are kept in `runtime/asks.json`; each run's files (the condensed
    conversations it was given) in `runtime/asks/<id>/`.
- **The break room** has a games corner along its back wall (a pinball machine and a jukebox under a
  neon PLAY sign, a dartboard on the wall at the other end), a pool table on a red rug, a foosball table, a snack
  machine and the water cooler, and by its door a ping-pong table and a little gym.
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
  papers, a teddy bear or books on them, which partitions have photos or a coat. Pixel Agents' two pets roam the
  building. Pixel
  Agents ships no layout generator, only one hand-made office, so this is session-office's own. The new furniture is
  pixel art drawn in `src/props.js`, `src/cubicles.js` and `src/fancy.js`; the tall wall, the platform, the reception's
  moss wall and its doors in `src/walls.js`. The wooden floor patterns and wall set are in the office's build of Pixel
  Agents (`scripts/generate-wood-tiles.mjs` there draws them); a layout names its wall set (`wallSet`), and the layout
  editor's **Walls** tab switches it.

The setup window also lists every session's status (working, needs you, review, done) and the desktop app's own
one-line summary of where it stands.

## How it works

```
desktop app (read only)                         session-office                      Pixel Agents (child process)
claude-code-sessions/**/local_*.json  ──read──▶  which sessions, titles, tree,  ──▶  runtime/office-home/.pixel-agents/
<config>/projects/*/<id>.jsonl        ──tail──▶  copies new lines into              layout.json, config.json
                                                runtime/office-home/.claude/      ◀── watches the copies
                                                  projects/<session name>/<id>.jsonl
                                                hook events (adopt, needs you) ──▶  POST /api/hooks/claude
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
  fields are skipped rather than fatal.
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
