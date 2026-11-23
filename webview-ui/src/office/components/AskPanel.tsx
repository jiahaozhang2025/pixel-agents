/**
 * The Ask box (session-office): type a question for a session, or leave the
 * reception a message, and read the answers as they come in. (A session's own
 * latest reply is on its card: SessionCard.)
 *
 * - To a session, by default the question is LOOKED UP: a separate reader that
 *   may only read answers it from the session's conversation and folder, and
 *   the session itself is never told. Ticking "hand it over" sends it to the
 *   session itself instead, which works on it (an interruption); its reply is
 *   shown here when it comes.
 * - To the reception, it is answered from the office directory and every
 *   session's conversation, without contacting anyone; the reception may
 *   suggest handing it to one session (a button).
 *
 * Questions go to the office's server (postAsk) and session-office answers
 * them; the thread is read back from the session-office snapshot. Long text, so
 * the box uses a plain screen font (`.so-read`) at the reader's size (A- / A+,
 * shared with the cards).
 */
import { useEffect, useRef, useState } from 'react';

import { Button } from '../../components/ui/Button.js';
import {
  SO_ASK_FAILED_COLOR,
  SO_ASK_PANEL_WIDTH_PX,
  SO_ASK_PANEL_Z_INDEX,
  SO_ASK_RECEPTION,
  SO_ASK_REFRESH_MS,
  SO_ASK_YOU_BG,
  SO_READ_FONT_MAX_PX,
  SO_READ_FONT_MIN_PX,
} from '../../constants.js';
import {
  postAsk,
  type SoAsk,
  soAsks,
  soReadFontPx,
  soResizeReadFont,
  soStaff,
} from '../sessionOffice.js';
import { Markdown } from './Markdown.js';

interface AskPanelProps {
  /** A character's directoryName, or SO_ASK_RECEPTION. */
  target: string;
  /** Everyone who can be asked (directoryNames). */
  names: string[];
  /** False in a view-only office: the thread shows, but nothing can be sent. */
  canAsk: boolean;
  onTarget: (target: string) => void;
  onClose: () => void;
}

const minutes = (ms: number) => Math.max(1, Math.round(ms / 60000));

/** What an ask's answer line says while it is not in yet, or the answer itself. */
function answerLine(a: SoAsk, now: number): string {
  const who = a.to === SO_ASK_RECEPTION ? 'The reception' : a.to;
  switch (a.status) {
    case 'queued':
      return 'Waiting its turn…';
    case 'reading':
      return a.to === SO_ASK_RECEPTION
        ? 'The reception is looking into it…'
        : `Reading ${a.to}'s conversation (it is not disturbed)…`;
    case 'sending':
      return `Passing it to ${who}…`;
    case 'waiting':
      return `${who} has it. Its answer shows here once it replies${now ? ` (sent ${minutes(now - a.sentAt)} min ago)` : ''}.`;
    default:
      return a.answer || '(no answer)';
  }
}

export function AskPanel({ target, names, canAsk, onTarget, onClose }: AskPanelProps) {
  const [now, setNow] = useState(0); // set by the refresh below (a render must not read the clock)
  const [text, setText] = useState('');
  const [handOver, setHandOver] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // the snapshot changes under us: read it again every second
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), SO_ASK_REFRESH_MS);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    inputRef.current?.focus();
  }, [target]);

  const toReception = target === SO_ASK_RECEPTION;
  const thread = soAsks().filter((a) => a.to === target);
  const count = thread.length;
  const last = thread[count - 1];
  const lastKey = last ? `${last.id}:${last.status}` : '';
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [count, lastKey]);

  const send = async (to: string, question: string, mode: 'look' | 'handover') => {
    setSending(true);
    setError('');
    try {
      await postAsk(to, question, mode);
      if (to === target) setText('');
      setHandOver(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setSending(false);
  };

  const fontPx = soReadFontPx();
  const resize = (step: number) => {
    soResizeReadFont(step);
    setNow(Date.now()); // draw again at the new size
  };
  const receptionist = soStaff('reception');
  const title = toReception ? `the reception${receptionist ? ` (${receptionist})` : ''}` : target;

  return (
    <div
      className="so-read absolute pixel-panel flex flex-col gap-8 p-10"
      style={{
        left: 10,
        bottom: 64,
        width: SO_ASK_PANEL_WIDTH_PX,
        maxWidth: 'calc(100% - 20px)',
        maxHeight: '70%',
        zIndex: SO_ASK_PANEL_Z_INDEX,
        fontSize: fontPx,
      }}
      data-testid="ask-panel"
      onKeyDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-6">
        <span style={{ fontWeight: 600 }}>Ask</span>
        <select
          className="flex-1 min-w-0 bg-btn-bg border-2 border-border text-text px-6 py-2"
          value={target}
          onChange={(e) => onTarget(e.target.value)}
          title="Who to ask"
        >
          <option value={SO_ASK_RECEPTION}>The reception</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="md"
          className="px-6"
          onClick={() => resize(-1)}
          disabled={fontPx <= SO_READ_FONT_MIN_PX}
          title="Smaller text"
        >
          A−
        </Button>
        <Button
          variant="ghost"
          size="md"
          className="px-6"
          onClick={() => resize(1)}
          disabled={fontPx >= SO_READ_FONT_MAX_PX}
          title="Larger text"
        >
          A+
        </Button>
        <Button variant="ghost" size="icon" onClick={onClose} title="Close">
          ×
        </Button>
      </div>
      <div className="so-small text-text-muted">
        {toReception
          ? 'The reception answers from the office directory and what each session has done. It contacts no one.'
          : `Answered from ${target}'s conversation and folder by a reader; ${target} is not disturbed, unless you hand it over. Its latest reply is on its card.`}
      </div>
      <div
        ref={threadRef}
        className="flex flex-col gap-8 overflow-y-auto pr-6"
        style={{ minHeight: 60 }}
      >
        {thread.length === 0 && (
          <span className="text-text-muted">Nothing asked of {title} yet.</span>
        )}
        {thread.map((a) => (
          <div key={a.id} className="flex flex-col gap-3">
            <div
              className="self-end px-8 py-3 whitespace-pre-wrap"
              style={{ background: SO_ASK_YOU_BG, maxWidth: '88%' }}
            >
              {a.text}
              {a.mode === 'handover' && <span className="text-text-muted"> (handed over)</span>}
            </div>
            <div
              className="self-start px-8 py-3 bg-btn-bg"
              style={{
                maxWidth: '96%',
                color: a.status === 'failed' ? SO_ASK_FAILED_COLOR : undefined,
              }}
            >
              {a.status === 'answered' && a.by && (
                <div className="so-small text-text-muted">{a.by}</div>
              )}
              <Markdown text={answerLine(a, now)} />
            </div>
            {a.status === 'answered' && a.handTo && canAsk && (
              <Button
                size="md"
                className="self-start"
                disabled={sending}
                onClick={() => void send(a.handTo!, a.text, 'handover')}
                title={`Send this question to ${a.handTo} itself: it works on it and answers here`}
              >
                Hand it to {a.handTo}
              </Button>
            )}
          </div>
        ))}
      </div>
      {canAsk ? (
        <>
          <textarea
            ref={inputRef}
            className="bg-bg-dark border-2 border-border text-text p-6 resize-none"
            rows={3}
            placeholder={toReception ? 'Leave the reception a message…' : `Ask about ${target}…`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && text.trim() && !sending) {
                e.preventDefault();
                void send(target, text.trim(), handOver ? 'handover' : 'look');
              }
            }}
          />
          <div className="flex items-center gap-6">
            {!toReception && (
              <label className="so-small flex items-center gap-4 text-text-muted flex-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={handOver}
                  onChange={(e) => setHandOver(e.target.checked)}
                />
                Hand it to {target} itself: it works on it (an interruption)
              </label>
            )}
            {toReception && <span className="flex-1" />}
            <Button
              size="md"
              variant={text.trim() && !sending ? 'accent' : 'disabled'}
              disabled={!text.trim() || sending}
              onClick={() => void send(target, text.trim(), handOver ? 'handover' : 'look')}
            >
              {handOver && !toReception ? 'Hand over' : 'Ask'}
            </Button>
          </div>
        </>
      ) : (
        <span className="so-small text-text-muted">
          This office is view-only: open it from the setup window (&quot;Open office&quot;) to ask
          questions.
        </span>
      )}
      {error && (
        <span className="so-small" style={{ color: SO_ASK_FAILED_COLOR }}>
          {error}
        </span>
      )}
    </div>
  );
}
