/**
 * The conversation with a session or the reception (session-office), in two
 * pieces that the session card and the reception's card both use, drawn in the
 * card's theme (chat bubbles, soft pill buttons; `.so-card` in index.css):
 *
 * - AskThread: your questions on the right, the replies on the left in
 *   bubbles headed by a status dot (green answered, blue being worked on, red
 *   failed), who answered and when. Under a reply, its actions: the
 *   reception's suggestion to hand the question to a session, or Try again.
 *   `mode` keeps a history to one kind of question (looked up, or handed over).
 * - AskComposer: the type box for one kind of question (Enter sends,
 *   Shift+Enter a new line, Esc leaves), with questions to start with while
 *   nothing was asked.
 *
 * Questions go to the office's server (postAsk); session-office answers them
 * and the thread is read back from its snapshot.
 */
import { type RefObject, useEffect, useRef, useState } from 'react';

import { SO_ASK_RECEPTION, SO_ASK_SHOWN_TURNS } from '../../constants.js';
import { postAsk, type SoAsk, type SoAskMode, soAsksFor } from '../sessionOffice.js';
import { ago } from '../timeAgo.js';
import { Markdown } from './Markdown.js';

const pending = (a: SoAsk) => a.status !== 'answered' && a.status !== 'failed';

/** What a reply that is not in yet says. */
function pendingLine(a: SoAsk): string {
  const who = a.to === SO_ASK_RECEPTION ? 'The reception' : a.to;
  switch (a.status) {
    case 'queued':
      return 'Waiting its turn';
    case 'reading':
      return a.to === SO_ASK_RECEPTION ? 'Looking into it' : `Reading ${a.to}'s conversation`;
    case 'sending':
      return `Passing it to ${who}`;
    default:
      return `${who} has it; its answer shows here when it replies`;
  }
}

/** Who a reply is from, for its head. */
function replyFrom(a: SoAsk): string {
  if (a.status === 'answered' && a.by) return a.by;
  if (a.mode === 'handover') return a.to === SO_ASK_RECEPTION ? 'Reception' : a.to;
  return a.to === SO_ASK_RECEPTION ? 'Reception' : `${a.to}'s log`;
}

/** Three dots blinking in turn. */
function Dots() {
  return (
    <span className="so-dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

interface AskThreadProps {
  /** A character's directoryName, or SO_ASK_RECEPTION. */
  target: string;
  /** Only this kind of question (a session card's tab); every kind when not given. */
  mode?: SoAskMode;
  /** Wall clock (ms; 0 before it was read). */
  now: number;
  canAsk: boolean;
  /** The scroll container the thread is in: kept at its end when a question or an answer comes in. */
  scrollRef?: RefObject<HTMLDivElement | null>;
  /** Said when nothing was asked yet. */
  emptyText: string;
}

export function AskThread({ target, mode, now, canAsk, scrollRef, emptyText }: AskThreadProps) {
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const thread = soAsksFor(target, mode);
  const count = thread.length;
  const last = thread[count - 1];
  const lastKey = last ? `${last.id}:${last.status}` : '';
  useEffect(() => {
    const el = scrollRef?.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, lastKey, scrollRef]);
  const hidden = showAll ? 0 : Math.max(0, count - SO_ASK_SHOWN_TURNS);
  const act = async (to: string, text: string, how: SoAskMode) => {
    setBusy(true);
    try {
      await postAsk(to, text, how);
    } catch {
      /* it shows as not sent: the button stays */
    }
    setBusy(false);
  };

  if (count === 0) return <div className="so-hint so-empty">{emptyText}</div>;
  return (
    <div className="so-chat">
      {hidden > 0 && (
        <button className="so-btn self-center" onClick={() => setShowAll(true)}>
          Show {hidden} earlier
        </button>
      )}
      {thread.slice(hidden).map((a) => {
        const waiting = pending(a);
        const state = waiting ? 'is-pending' : a.status === 'failed' ? 'is-failed' : 'is-ok';
        return (
          <div key={a.id} className="so-turn">
            <div className="so-meta so-meta-you">You{now ? ` · ${ago(a.at, now)}` : ''}</div>
            <div className="so-msg so-msg-you">{a.text}</div>
            <div className={`so-msg so-msg-reply ${state}`}>
              <div className="so-msg-head">
                <span className={`so-dot ${state}`} />
                <span>{replyFrom(a)}</span>
                {now > 0 && a.status === 'answered' && a.doneAt > 0 && (
                  <span>· {ago(a.doneAt, now)}</span>
                )}
              </div>
              {waiting ? (
                <span className="so-pending">
                  {pendingLine(a)}
                  <Dots />
                </span>
              ) : (
                <div className={a.status === 'failed' ? 'so-failed-text' : undefined}>
                  <Markdown text={a.answer || '(no answer)'} />
                </div>
              )}
            </div>
            {a.status === 'answered' && a.handTo && canAsk && (
              <button
                className="so-btn self-start"
                disabled={busy}
                onClick={() => void act(a.handTo!, a.text, 'handover')}
                title={`Send this question to ${a.handTo} itself: it works on it, and its answer shows on its card`}
              >
                Hand it to {a.handTo} →
              </button>
            )}
            {a.status === 'failed' && canAsk && (
              <button
                className="so-btn self-start"
                disabled={busy}
                onClick={() => void act(a.to, a.text, a.mode)}
                title="Send the same question again"
              >
                Try again
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface AskComposerProps {
  /** A character's directoryName, or SO_ASK_RECEPTION. */
  target: string;
  /** What kind of question the box sends: looked up in the log, or handed to the session itself. */
  mode: SoAskMode;
  /** False in a view-only office: a note instead of the type box. */
  canAsk: boolean;
  /** Questions to start with (while nothing was asked): a click puts one in the box. */
  starters?: readonly string[];
  autoFocus?: boolean;
  /** Esc in the box. */
  onEscape?: () => void;
}

export function AskComposer({
  target,
  mode,
  canAsk,
  starters,
  autoFocus = false,
  onEscape,
}: AskComposerProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const toReception = target === SO_ASK_RECEPTION;
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus, target, mode]);

  if (!canAsk) {
    return (
      <span className="so-hint">
        This office is view-only: open it from the setup window (&quot;Open office&quot;) to ask
        questions.
      </span>
    );
  }

  const submit = async () => {
    const question = text.trim();
    if (!question || sending) return;
    setSending(true);
    setError('');
    try {
      await postAsk(target, question, mode);
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setSending(false);
  };
  const lines = text.split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / 60), 0);
  const placeholder = toReception
    ? 'Message the reception…'
    : mode === 'handover'
      ? `Message ${target}…`
      : `Ask about ${target}…`;

  return (
    <div className="flex flex-col gap-6">
      {starters && starters.length > 0 && (
        <div className="flex flex-wrap gap-6">
          {starters.map((q) => (
            <button
              key={q}
              className="so-btn"
              onClick={() => {
                setText(q);
                inputRef.current?.focus();
              }}
            >
              {q}
            </button>
          ))}
        </div>
      )}
      <div className="so-composer">
        <textarea
          ref={inputRef}
          rows={Math.min(6, Math.max(2, lines))}
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void submit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onEscape?.();
            }
          }}
          aria-label={placeholder}
        />
        <div className="flex items-center gap-6">
          <span className="so-hint flex-1">Enter sends · Shift+Enter for a new line</span>
          <button
            className="so-btn so-btn-primary"
            disabled={!text.trim() || sending}
            onClick={() => void submit()}
          >
            {toReception ? 'Send' : mode === 'handover' ? 'Hand over' : 'Ask'}
          </button>
        </div>
      </div>
      {error && <span className="so-hint so-failed-text">{error}</span>}
    </div>
  );
}
