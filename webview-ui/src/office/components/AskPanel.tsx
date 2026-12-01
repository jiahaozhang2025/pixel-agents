/**
 * The reception's card (session-office): leave the reception a message and
 * read its answers. It opens beside the receptionist like a session's card and
 * moves with the office. The reception answers from the office directory and
 * every session's conversation, without contacting anyone, and may suggest
 * handing the question to one session (an action under its reply).
 *
 * The conversation and the type box are AskParts' (shared with the session
 * cards); drawn at the reader's size and in the reader's card theme
 * (`.so-read`, `.so-card`).
 */
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';

import {
  SO_ASK_PANEL_WIDTH_PX,
  SO_ASK_RECEPTION,
  SO_ASK_REFRESH_MS,
  SO_ASK_STARTERS_RECEPTION,
  SO_CARD_MARGIN_PX,
  SO_CARD_Z_INDEX,
  SO_RECEPTION_CARD_MAX_PX,
} from '../../constants.js';
import { readingScale } from '../../fontChoice.js';
import {
  soAgent,
  soAsks,
  soCardTheme,
  soReadFontPx,
  soResizeReadFont,
  soStaff,
} from '../sessionOffice.js';
import { AskComposer, AskThread } from './AskParts.js';
import { CardHeader } from './CardHeader.js';
import { placeBeside } from './cardPlacement.js';

interface AskPanelProps {
  /** False in a view-only office: the thread shows, but nothing can be sent. */
  canAsk: boolean;
  onClose: () => void;
  /** The point the card opens beside (the receptionist's head) and the office view's size, CSS px. */
  anchor: { x: number; y: number; boundsW: number; boundsH: number };
  /** The receptionist's look, for the portrait. */
  portrait?: { palette: number; hueShift: number } | null;
}

export function AskPanel({ canAsk, onClose, anchor, portrait }: AskPanelProps) {
  const [now, setNow] = useState(0); // set by the refresh below (a render must not read the clock)
  const bodyRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(320);
  // placed by its height (level with the receptionist): measured after each draw
  useLayoutEffect(() => {
    const h = boxRef.current?.offsetHeight;
    if (h && Math.abs(h - height) > 1) setHeight(h);
  });
  // the snapshot changes under us: read it again every second
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), SO_ASK_REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  const fontPx = soReadFontPx();
  const drawnPx = Math.round(fontPx * readingScale()); // the same size in whichever interface font
  const receptionist = soStaff('reception');
  const desk = receptionist ? soAgent(receptionist) : undefined;
  const asked = soAsks().some((a) => a.to === SO_ASK_RECEPTION);
  const place = placeBeside({
    anchorX: anchor.x,
    anchorY: anchor.y,
    width: SO_ASK_PANEL_WIDTH_PX,
    height,
    boundsW: anchor.boundsW,
    boundsH: anchor.boundsH,
  });
  const style = {
    left: place.left,
    top: place.top,
    width: place.width,
    maxHeight: Math.min(anchor.boundsH - 2 * SO_CARD_MARGIN_PX, SO_RECEPTION_CARD_MAX_PX),
    zIndex: SO_CARD_Z_INDEX + 1,
    padding: '14px 16px 14px',
    fontSize: drawnPx,
    '--so-room': desk?.roomColor ?? undefined,
  } as CSSProperties;

  return (
    <div
      ref={boxRef}
      className="so-read so-card absolute flex flex-col"
      data-so-theme={soCardTheme()}
      style={style}
      data-testid="reception-card"
      onKeyDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <CardHeader
        name="Reception"
        subtitle="Answers from what every session has done, and contacts no one"
        room={receptionist && receptionist !== 'Reception' ? receptionist : 'Front desk'}
        portrait={portrait}
        portraitPx={Math.round(drawnPx * 3)}
        tools={{
          fontPx,
          onResize: (step) => {
            soResizeReadFont(step);
            setNow(Date.now()); // draw again at the new size
          },
          onClose,
        }}
      />
      <div
        ref={bodyRef}
        className="so-scroll overflow-y-auto pr-4"
        style={{
          minHeight: 40,
          marginTop: '0.8em',
          paddingTop: '0.7em',
          borderTop: '1px solid var(--so-line)',
        }}
      >
        <AskThread
          target={SO_ASK_RECEPTION}
          now={now}
          canAsk={canAsk}
          scrollRef={bodyRef}
          emptyText="Ask the reception anything about the office: who works on what, how things stand."
        />
      </div>
      <div style={{ marginTop: '0.7em' }}>
        <AskComposer
          target={SO_ASK_RECEPTION}
          mode="look"
          canAsk={canAsk}
          starters={asked ? undefined : SO_ASK_STARTERS_RECEPTION}
          autoFocus
          onEscape={onClose}
        />
      </div>
    </div>
  );
}
