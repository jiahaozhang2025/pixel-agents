/**
 * The head of a session-office card (a session's, or the reception's): the
 * person's pixel portrait framed in their room's colour, their name, what they
 * are, and chips for their room and where they run; on an open card, the text
 * size, large reading view and close buttons. Styled by `.so-head` in index.css (the card's theme).
 */
import type { ReactNode } from 'react';

import { CharacterMugShot } from '../../components/CharacterMugShot.js';
import { SO_READ_FONT_MAX_PX, SO_READ_FONT_MIN_PX } from '../../constants.js';

interface CardHeaderProps {
  name: string;
  subtitle?: string;
  /** The room chip (its square in the room's colour) and any other chips. */
  room?: string;
  chips?: string[];
  /** The character's look, for its portrait. */
  portrait?: { palette: number; hueShift: number } | null;
  /** The portrait's side, CSS px. */
  portraitPx: number;
  /** On an open card: the text size (A- / A+), the large reading view (when offered) and close. */
  tools?: {
    fontPx: number;
    onResize: (step: number) => void;
    onClose: () => void;
    wide?: boolean;
    onWide?: () => void;
  } | null;
  children?: ReactNode;
}

export function CardHeader({
  name,
  subtitle,
  room,
  chips = [],
  portrait,
  portraitPx,
  tools,
  children,
}: CardHeaderProps) {
  return (
    <div className="so-head">
      {portrait && (
        <div className="so-portrait">
          <CharacterMugShot
            palette={portrait.palette}
            hueShift={portrait.hueShift}
            size={portraitPx}
          />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="so-name">{name}</div>
        {subtitle && subtitle !== name && <div className="so-sub">{subtitle}</div>}
        {(room || chips.length > 0) && (
          <div className="so-chips">
            {room && <span className="so-chip so-chip-room">{room}</span>}
            {chips.map((c) => (
              <span key={c} className="so-chip">
                {c}
              </span>
            ))}
          </div>
        )}
        {children}
      </div>
      {tools && (
        <div className="so-tools">
          <button
            className="so-icon-btn"
            onClick={() => tools.onResize(-1)}
            disabled={tools.fontPx <= SO_READ_FONT_MIN_PX}
            title="Smaller text"
          >
            A−
          </button>
          <button
            className="so-icon-btn"
            onClick={() => tools.onResize(1)}
            disabled={tools.fontPx >= SO_READ_FONT_MAX_PX}
            title="Larger text"
          >
            A+
          </button>
          {tools.onWide && (
            <button
              className="so-icon-btn"
              onClick={tools.onWide}
              title={tools.wide ? 'Back to the small card' : 'Read in a large view'}
              data-testid="card-wide"
            >
              {tools.wide ? '⤡' : '⤢'}
            </button>
          )}
          <button className="so-icon-btn" onClick={tools.onClose} title="Close (Esc)">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
