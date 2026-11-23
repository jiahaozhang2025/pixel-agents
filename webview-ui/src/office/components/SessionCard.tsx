/**
 * The card for a session-office character: who it is and where it stands,
 * then what it said at the end of its latest turn (its summary: the text after
 * its last step, not the commentary between steps), drawn from its Markdown in
 * a plain screen font (`.so-read`).
 *
 * - While the mouse is over the character the card is a preview: the reply's
 *   start, faded out at the bottom.
 * - While the character is selected (clicked) the card stays open: it scrolls,
 *   the replies before the latest unfold, Ask opens the Ask box on it, A- / A+
 *   change the text size, and × closes it (deselects the character).
 *
 * Before a session has ended a turn, its plan, last prompt and last steps show
 * instead. Placed beside the character, kept inside the office view.
 */
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '../../components/ui/Button.js';
import {
  SO_CARD_DONE_COLOR,
  SO_CARD_GAP_PX,
  SO_CARD_MARGIN_PX,
  SO_CARD_MAX_RECENT,
  SO_CARD_MUTED_COLOR,
  SO_CARD_NEEDS_COLOR,
  SO_CARD_NOW_COLOR,
  SO_CARD_PREVIEW_MAX_PX,
  SO_CARD_WIDTH_PX,
  SO_CARD_Z_INDEX,
  SO_READ_FONT_MAX_PX,
  SO_READ_FONT_MIN_PX,
  SO_REPLY_SHORT_CHARS,
  SO_REVIEW_DOT_COLOR,
} from '../../constants.js';
import {
  type SoAgent,
  soReadFontPx,
  type SoReply,
  type SoReplyAfter,
  soResizeReadFont,
} from '../sessionOffice.js';
import type { Character } from '../types.js';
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

/** "just now", "12 min ago", "3 h ago", "2 d ago". */
function ago(at: number, now: number): string {
  const min = Math.floor((now - at) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / (24 * 60))} d ago`;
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

function stateLine(so: SoAgent, now: number): { text: string; color: string } {
  const d = so.since ? span(now - so.since) : '';
  switch (so.state) {
    case 'working':
      return { text: d ? `Working for ${d}` : 'Working', color: 'var(--color-status-active)' };
    case 'needsYou':
      return { text: d ? `Needs you (waiting ${d})` : 'Needs you', color: SO_CARD_NEEDS_COLOR };
    case 'review':
      return {
        text: d ? `Ready for review (${d} ago)` : 'Ready for review',
        color: SO_REVIEW_DOT_COLOR,
      };
    case 'done':
      return { text: d ? `Done ${d} ago` : 'Done', color: SO_CARD_MUTED_COLOR };
    default:
      return { text: 'Idle', color: SO_CARD_MUTED_COLOR };
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ marginTop: '0.6em' }}>
      <div className="so-small" style={{ color: SO_CARD_MUTED_COLOR, letterSpacing: 1 }}>
        {title.toUpperCase()}
      </div>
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
  /** Open the Ask box on this session (a pinned card covers the Ask button on its label). */
  onAsk?: () => void;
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
  onAsk,
}: SessionCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(260);
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(new Set()); // replies whose open state was flipped
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight;
    if (h && Math.abs(h - height) > 1) setHeight(h);
  });
  const m = SO_CARD_MARGIN_PX;
  const w = Math.max(260, Math.min(SO_CARD_WIDTH_PX, boundsW - 2 * m));
  let left = anchorX + SO_CARD_GAP_PX;
  if (left + w > boundsW - m) left = anchorX - SO_CARD_GAP_PX - w;
  left = Math.max(m, Math.min(left, boundsW - w - m));
  const maxH = pinned ? boundsH - 2 * m : Math.min(boundsH - 2 * m, SO_CARD_PREVIEW_MAX_PX);
  const top = Math.max(m, Math.min(anchorY - height / 2, boundsH - height - m));
  const fontPx = soReadFontPx();
  const st = stateLine(so, now);
  const onBreak = ch.life && ch.life.kind !== 'deskWait' ? ch.life.label : '';
  const quiet = so.lastActivityAt ? span(now - so.lastActivityAt) : '';
  const opens = openByDefault(replies);
  const shown = pinned ? replies : replies.slice(0, 1);
  const stop = (e: { stopPropagation: () => void }) => {
    if (pinned) e.stopPropagation();
  };

  return (
    <div
      ref={ref}
      className="so-read absolute pixel-panel flex flex-col"
      style={{
        left,
        top,
        width: w,
        maxHeight: maxH,
        zIndex: SO_CARD_Z_INDEX,
        pointerEvents: pinned ? 'auto' : 'none',
        padding: '10px 14px 10px',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
        fontSize: fontPx,
      }}
      data-testid="session-card"
      data-pinned={pinned ? 'true' : 'false'}
      onMouseDown={stop}
      onWheel={stop}
      onKeyDown={stop}
    >
      <div className="flex items-center gap-6">
        <div
          className="flex-1 min-w-0"
          style={{ fontSize: '1.35em', fontWeight: 600, lineHeight: 1.15 }}
        >
          {ch.directoryName}
        </div>
        {pinned && (
          <>
            {onAsk && (
              <Button
                size="md"
                className="px-8"
                onClick={onAsk}
                title="Ask about it, or hand it a question"
              >
                Ask
              </Button>
            )}
            <Button
              variant="ghost"
              size="md"
              className="px-6"
              onClick={() => soResizeReadFont(-1)}
              disabled={fontPx <= SO_READ_FONT_MIN_PX}
              title="Smaller text"
            >
              A−
            </Button>
            <Button
              variant="ghost"
              size="md"
              className="px-6"
              onClick={() => soResizeReadFont(1)}
              disabled={fontPx >= SO_READ_FONT_MAX_PX}
              title="Larger text"
            >
              A+
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} title="Close">
              ×
            </Button>
          </>
        )}
      </div>
      {so.title && so.title !== ch.directoryName && (
        <div className="so-small" style={{ color: SO_CARD_MUTED_COLOR }}>
          {so.title}
        </div>
      )}
      <div className="so-small" style={{ color: SO_CARD_MUTED_COLOR }}>
        {[so.room, so.where].filter(Boolean).join(' · ')}
      </div>
      <div style={{ marginTop: '0.4em', color: st.color }}>■ {st.text}</div>
      {onBreak && <div className="so-small">On a break: {onBreak.toLowerCase()}</div>}
      {so.state === 'working' && so.step && (
        <div className="so-small" style={{ color: SO_CARD_NOW_COLOR }}>
          Now: {so.step}
        </div>
      )}
      {so.needs && (
        <div className="so-small" style={{ color: SO_CARD_NEEDS_COLOR }}>
          Needs from you: {so.needs}
        </div>
      )}

      <div
        className={`min-h-0 ${pinned ? 'overflow-y-auto pr-6' : 'overflow-hidden so-fade'}`}
        style={{
          marginTop: '0.5em',
          paddingTop: '0.5em',
          borderTop: '1px solid var(--color-border)',
        }}
        data-testid="card-replies"
      >
        {shown.length > 0 ? (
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
              <div
                key={r.at}
                className="flex flex-col"
                style={
                  i > 0
                    ? {
                        marginTop: '0.6em',
                        paddingTop: '0.5em',
                        borderTop: '1px solid var(--color-border)',
                      }
                    : undefined
                }
              >
                <button
                  className="flex items-baseline gap-6 text-left bg-transparent border-0 p-0 cursor-pointer text-text-muted hover:text-text"
                  onClick={pinned ? flip : undefined}
                  title={new Date(r.at).toLocaleString()}
                >
                  {pinned && <span className="so-small shrink-0">{open ? '▾' : '▸'}</span>}
                  <span className="so-small shrink-0 text-text">
                    {i === 0 ? 'Latest reply' : 'Earlier reply'}
                  </span>
                  <span className="so-small shrink-0">· {ago(r.at, now)}</span>
                  {after && (
                    <span className="so-small min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                      · {after}
                    </span>
                  )}
                </button>
                {open && <Markdown text={r.text} />}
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
                          ? SO_CARD_DONE_COLOR
                          : p.status === 'in_progress'
                            ? SO_CARD_NOW_COLOR
                            : undefined,
                    }}
                  >
                    {p.status === 'completed' ? '✓' : p.status === 'in_progress' ? '>' : '·'}{' '}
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

      <div className="so-small" style={{ color: SO_CARD_MUTED_COLOR, marginTop: '0.5em' }}>
        {[
          quiet ? `last activity ${quiet} ago` : '',
          contextPct !== null ? `context ${contextPct}% full` : '',
          !pinned && replies.length ? 'click to keep this open' : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </div>
    </div>
  );
}
