/**
 * The card for a session-office character: its portrait, name and room, where
 * it stands, then what it said at the end of its latest turn (its summary: the
 * text after its last step, not the commentary between steps), drawn from its
 * Markdown. Styled by `.so-card` in index.css, in the reader's card theme.
 *
 * - While the mouse is over the character the card is a preview: the reply's
 *   start, faded out at the bottom.
 * - While the character is selected (clicked) the card stays open: it scrolls,
 *   and three tabs hold its latest reply (the replies before it unfold) and two
 *   conversations with their own histories and type boxes: questions looked up
 *   in its log, and questions handed over to the session itself. A- / A+
 *   change the text size; ⤢ shows it large, centred over the dimmed office
 *   (for long replies; remembered); ✕ (or Esc) closes it.
 * - "Open in Claude" (or ChatGPT) opens the session itself in its app, for what
 *   the card cannot show (figures, plots, the whole conversation).
 *
 * Before a session has ended a turn, its plan, last prompt and last steps show
 * instead. Placed beside the character, kept inside the office view.
 */
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import {
  SO_ASK_STARTERS_HANDOVER,
  SO_ASK_STARTERS_SESSION,
  SO_CARD_MARGIN_PX,
  SO_CARD_MAX_RECENT,
  SO_CARD_PREVIEW_MAX_PX,
  SO_CARD_WIDTH_PX,
  SO_CARD_Z_INDEX,
  SO_READER_WIDTH_PX,
  SO_REPLY_SHORT_CHARS,
} from '../../constants.js';
import { readingScale } from '../../fontChoice.js';
import {
  type SoAgent,
  type SoAskMode,
  soAsksFor,
  soCardTheme,
  soOpenUrl,
  soReaderWide,
  soReadFontPx,
  type SoReply,
  type SoReplyAfter,
  soResizeReadFont,
  soSetReaderWide,
} from '../sessionOffice.js';
import { ago } from '../timeAgo.js';
import type { Character } from '../types.js';
import { AskComposer, AskThread } from './AskParts.js';
import { CardHeader } from './CardHeader.js';
import { placeBeside } from './cardPlacement.js';
import { Markdown } from './Markdown.js';

function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} days`;
}

/** What started the turn a reply ends. */
function afterLine(after: SoReplyAfter): string {
  if (!after) return '';
  if (after.kind === 'you') return `You: “${after.text}”`;
  if (after.kind === 'task') return 'After a background task finished';
  return `After a message from ${after.from ?? 'another session'}`;
}

/** Which replies are open unless the reader flipped them: the newest, and each older one while all newer are short. */
function openByDefault(replies: SoReply[]): boolean[] {
  let allShort = true;
  return replies.map((r, i) => {
    const open = i === 0 || allShort;
    allShort = allShort && r.text.length < SO_REPLY_SHORT_CHARS;
    return open;
  });
}

/** Where it stands, and its status dot's kind. */
function stateLine(so: SoAgent, now: number): { text: string; dot: string } {
  const d = so.since ? span(now - so.since) : '';
  switch (so.state) {
    case 'working':
      return { text: d ? `Working for ${d}` : 'Working', dot: 'is-busy' };
    case 'needsYou':
      return { text: d ? `Needs you · waiting ${d}` : 'Needs you', dot: 'is-warn' };
    case 'review':
      return { text: d ? `Ready for review · ${d} ago` : 'Ready for review', dot: 'is-ok' };
    case 'done':
      return { text: d ? `Done ${d} ago` : 'Done', dot: '' };
    default:
      return { text: 'Idle', dot: '' };
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="so-section-title">{title}</div>
      <div>{children}</div>
    </div>
  );
}

interface SessionCardProps {
  ch: Character;
  so: SoAgent;
  /** Its latest replies, newest first. */
  replies: SoReply[];
  /** Selected: the card stays open and can be scrolled; otherwise a preview while hovered. */
  pinned: boolean;
  /** The character's head, in CSS px inside the office view. */
  anchorX: number;
  anchorY: number;
  boundsW: number;
  boundsH: number;
  contextPct: number | null;
  /** Wall clock of this frame (ms). */
  now: number;
  /** Close a pinned card (deselect the character). */
  onClose: () => void;
  /** Questions can be sent from this page (an open card has type boxes for them). */
  canAsk?: boolean;
}

export function SessionCard({
  ch,
  so,
  replies,
  pinned,
  anchorX,
  anchorY,
  boundsW,
  boundsH,
  contextPct,
  now,
  onClose,
  canAsk = false,
}: SessionCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<'reply' | SoAskMode>('reply');
  const [height, setHeight] = useState(260);
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(new Set()); // replies whose open state was flipped
  const [wideChoice, setWideChoice] = useState(soReaderWide);
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight;
    if (h && Math.abs(h - height) > 1) setHeight(h);
  });
  const m = SO_CARD_MARGIN_PX;
  // the large reading view: centred over the office, as tall as the view
  const wide = pinned && wideChoice;
  const toggleWide = () => {
    soSetReaderWide(!wideChoice);
    setWideChoice(!wideChoice);
  };
  const wideW = Math.min(SO_READER_WIDTH_PX, boundsW - 2 * m);
  const place = wide
    ? { left: Math.round((boundsW - wideW) / 2), top: m, width: wideW }
    : placeBeside({
        anchorX,
        anchorY,
        width: SO_CARD_WIDTH_PX,
        height,
        boundsW,
        boundsH,
      });
  const maxH = pinned ? boundsH - 2 * m : Math.min(boundsH - 2 * m, SO_CARD_PREVIEW_MAX_PX);
  const openUrl = soOpenUrl(so);
  const appName = so.app ?? 'Claude';
  const fontPx = soReadFontPx();
  const drawnPx = Math.round(fontPx * readingScale()); // the same size in whichever interface font
  const st = stateLine(so, now);
  const onBreak = ch.life && ch.life.kind !== 'deskWait' ? ch.life.label : '';
  const quiet = so.lastActivityAt ? span(now - so.lastActivityAt) : '';
  const opens = openByDefault(replies);
  const shown = pinned ? replies : replies.slice(0, 1);
  const stop = (e: { stopPropagation: () => void }) => {
    if (pinned) e.stopPropagation();
  };
  const name = ch.directoryName ?? '';
  const asked = (mode: SoAskMode) => (name ? soAsksFor(name, mode) : []);
  const busy = (mode: SoAskMode) =>
    asked(mode).some((a) => a.status !== 'answered' && a.status !== 'failed');
  const askTab = pinned && tab !== 'reply' ? tab : null;
  const messageable = so.canMessage !== false; // a ChatGPT thread can be read, not sent messages
  const tabButton = (key: 'reply' | SoAskMode, label: string, testId: string) => {
    const n = key === 'reply' ? 0 : asked(key).length;
    return (
      <button
        className={`so-tab${tab === key ? ' is-on' : ''}`}
        onClick={() => setTab(key)}
        role="tab"
        aria-selected={tab === key}
        data-testid={testId}
      >
        {label}
        {n > 0 && (
          <span className={`so-count${key !== 'reply' && busy(key) ? ' is-busy' : ''}`}>{n}</span>
        )}
      </button>
    );
  };
  const style = {
    left: place.left,
    top: place.top,
    width: place.width,
    maxHeight: maxH,
    height: wide ? maxH : undefined,
    zIndex: SO_CARD_Z_INDEX,
    pointerEvents: pinned ? 'auto' : 'none',
    padding: wide ? '20px 28px 14px' : '14px 16px 12px',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    fontSize: wide ? drawnPx + 1 : drawnPx,
    '--so-room': so.roomColor ?? undefined,
  } as CSSProperties;

  return (
    <>
      {wide && (
        <div
          className="so-reader-backdrop absolute inset-0"
          style={{ zIndex: SO_CARD_Z_INDEX - 1 }}
          onMouseDown={(e) => {
            e.stopPropagation();
            toggleWide();
          }}
          onWheel={(e) => e.stopPropagation()}
          title="Back to the small card"
        />
      )}
      <div
        ref={ref}
        className="so-read so-card absolute flex flex-col"
        data-so-theme={soCardTheme()}
        style={style}
        data-testid="session-card"
        data-pinned={pinned ? 'true' : 'false'}
        data-wide={wide ? 'true' : 'false'}
        onMouseDown={stop}
        onWheel={stop}
        onKeyDown={stop}
      >
        <CardHeader
          name={name}
          subtitle={so.title}
          room={so.room}
          chips={[so.app && so.app !== 'Claude' ? so.app : '', so.where].filter(Boolean)}
          portrait={{ palette: ch.palette, hueShift: ch.hueShift }}
          portraitPx={Math.round(drawnPx * 3)}
          tools={
            pinned
              ? {
                  fontPx,
                  onResize: (step) => soResizeReadFont(step),
                  onClose,
                  wide,
                  onWide: toggleWide,
                }
              : null
          }
        />
        <div className="so-status-row">
          <span className="so-status">
            <span className={`so-dot ${st.dot}`} />
            {st.text}
          </span>
          {pinned && openUrl && (
            <a
              className="so-btn so-open"
              href={openUrl}
              title={`Open this session in the ${appName} app (figures, plots and the whole conversation are there). Double-click a person does the same.`}
              data-testid="card-open-app"
            >
              Open in {appName} ↗
            </a>
          )}
        </div>
        {onBreak && <div className="so-line-now so-muted">On a break: {onBreak.toLowerCase()}</div>}
        {so.state === 'working' && so.step && <div className="so-line-now">Now: {so.step}</div>}
        {so.needs && <div className="so-line-needs">Needs from you: {so.needs}</div>}

        {pinned && (
          <div className="so-tabs" role="tablist">
            {tabButton('reply', 'Latest reply', 'card-reply-tab')}
            {tabButton('look', 'Look it up', 'card-look-tab')}
            {tabButton('handover', 'Hand it over', 'card-handover-tab')}
          </div>
        )}
        <div
          ref={bodyRef}
          className={`min-h-0 ${pinned ? 'so-scroll overflow-y-auto pr-4' : 'overflow-hidden so-fade'}`}
          style={
            pinned
              ? { marginTop: '0.8em' }
              : {
                  marginTop: '0.8em',
                  paddingTop: '0.7em',
                  borderTop: '1px solid var(--so-line)',
                }
          }
          data-testid="card-replies"
        >
          {askTab === 'handover' && !messageable ? (
            <div className="so-hint" data-testid="card-handover-unavailable">
              {`${name} is a ${so.app ?? 'ChatGPT'} thread: the office can read it (Look it up) but cannot send it messages. Ask it in the ${so.app ?? 'ChatGPT'} app.`}
            </div>
          ) : askTab ? (
            <>
              <div className="so-hint" style={{ marginBottom: '0.7em' }}>
                {askTab === 'look'
                  ? `A reader answers from ${name}'s log and folder. ${name} is not disturbed.`
                  : `Goes to ${name} itself, which works on it and answers here. This interrupts it, and ${name} has to be open in the Claude desktop app (or the reception or the manager, to pass it on).`}
              </div>
              <AskThread
                key={askTab}
                target={name}
                mode={askTab}
                now={now}
                canAsk={canAsk}
                scrollRef={bodyRef}
                emptyText={
                  askTab === 'look'
                    ? `Nothing looked up about ${name} yet.`
                    : `Nothing handed to ${name} yet.`
                }
              />
            </>
          ) : shown.length > 0 ? (
            shown.map((r, i) => {
              const open = !pinned || opens[i] !== flipped.has(r.at);
              const after = afterLine(r.after);
              const flip = () =>
                setFlipped((s) => {
                  const next = new Set(s);
                  if (next.has(r.at)) next.delete(r.at);
                  else next.add(r.at);
                  return next;
                });
              return (
                <div key={r.at} className="so-reply flex flex-col">
                  <button
                    className="so-reply-head"
                    onClick={pinned ? flip : undefined}
                    title={new Date(r.at).toLocaleString()}
                  >
                    {pinned && <span className="shrink-0">{open ? '▾' : '▸'}</span>}
                    <span className="so-reply-label shrink-0">
                      {i === 0 ? 'Latest reply' : 'Earlier reply'}
                    </span>
                    <span className="shrink-0">· {ago(r.at, now)}</span>
                    {after && (
                      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                        · {after}
                      </span>
                    )}
                  </button>
                  {open && (
                    <div style={{ marginTop: '0.35em' }}>
                      <Markdown text={r.text} />
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <>
              {so.plan.length > 0 && (
                <Section title="Plan">
                  {so.plan.map((p, i) => (
                    <div
                      key={i}
                      style={{
                        color:
                          p.status === 'completed'
                            ? 'var(--so-muted)'
                            : p.status === 'in_progress'
                              ? 'var(--so-busy)'
                              : undefined,
                      }}
                    >
                      {p.status === 'completed' ? '✓' : p.status === 'in_progress' ? '›' : '·'}{' '}
                      {p.text}
                    </div>
                  ))}
                </Section>
              )}
              {so.note && <Section title="Where it stands">{so.note}</Section>}
              {so.prompt && <Section title="Last asked">“{so.prompt}”</Section>}
              {so.recent.length > 0 && (
                <Section title="Last steps">
                  {so.recent.slice(0, SO_CARD_MAX_RECENT).map((r, i) => (
                    <div key={i} className="so-small">
                      {r}
                    </div>
                  ))}
                </Section>
              )}
            </>
          )}
        </div>

        {askTab && name && (askTab === 'look' || messageable) && (
          <div style={{ marginTop: '0.7em' }}>
            <AskComposer
              key={askTab}
              target={name}
              mode={askTab}
              canAsk={canAsk}
              starters={
                asked(askTab).length === 0
                  ? askTab === 'look'
                    ? SO_ASK_STARTERS_SESSION
                    : SO_ASK_STARTERS_HANDOVER
                  : undefined
              }
              autoFocus
              onEscape={onClose}
            />
          </div>
        )}
        <div className="so-foot">
          {[
            quiet ? `last activity ${quiet} ago` : '',
            contextPct !== null ? `context ${contextPct}% full` : '',
            !pinned && replies.length ? 'click to keep this open' : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
    </>
  );
}
