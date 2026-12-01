import { Fragment, useEffect, useRef, useState } from 'react';

import { Button } from '../../components/ui/Button.js';
import {
  BUBBLE_FADE_DURATION_SEC,
  BUBBLE_SITTING_OFFSET_PX,
  BUBBLE_VERTICAL_OFFSET_PX,
  CHARACTER_SITTING_OFFSET_PX,
  CONTEXT_CRITICAL_THRESHOLD,
  CONTEXT_DANGER_THRESHOLD,
  CONTEXT_GAUGE_BG,
  CONTEXT_GAUGE_COLOR_CRITICAL,
  CONTEXT_GAUGE_COLOR_DANGER,
  CONTEXT_GAUGE_COLOR_OK,
  CONTEXT_GAUGE_COLOR_WARN,
  CONTEXT_GAUGE_HEIGHT_PX,
  CONTEXT_GAUGE_WIDTH_PX,
  CONTEXT_WARN_THRESHOLD,
  OVERLAY_BUBBLE_Z_INDEX,
  OVERLAY_LABEL_SELECTED_Z_INDEX,
  OVERLAY_LABEL_Z_INDEX,
  SO_ASK_BELL_TYPE,
  SO_ASK_BELL_Z_INDEX,
  SO_ASK_RECEPTION,
  SO_CHAT_BUBBLE_BG,
  SO_CHAT_BUBBLE_INK,
  SO_LABEL_MAX_CHARS,
  SO_REVIEW_DOT_COLOR,
  TEAM_LEAD_COLOR,
  TEAM_ROLE_COLOR,
  TOOL_OVERLAY_VERTICAL_OFFSET,
} from '../../constants.js';
import type { SubagentCharacter } from '../../hooks/useExtensionMessages.js';
import type { OfficeState } from '../engine/officeState.js';
import { overlayProjection } from '../projection.js';
import { soActive, type SoAgent, soAgent, soReplies, soThinking } from '../sessionOffice.js';
import { getCachedSprite } from '../sprites/spriteCache.js';
import { BUBBLE_PERMISSION_SPRITE, BUBBLE_WAITING_SPRITE } from '../sprites/spriteData.js';
import type { ToolActivity } from '../types.js';
import { CharacterState, TILE_SIZE } from '../types.js';
import { AskPanel } from './AskPanel.js';
import { SessionCard } from './SessionCard.js';

/** A label line cut to fit (the full text is in the hover card). */
function cut(text: string, max = SO_LABEL_MAX_CHARS): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** The label of a session-office character: what it is doing, in general terms. */
function soLabel(so: SoAgent, lifeLabel: string | null): string {
  if (so.state === 'working')
    return lifeLabel?.startsWith('Talking to') ? lifeLabel : so.summary || 'Working';
  if (so.state === 'needsYou') return 'Needs you';
  // off work: the session's status (the hover card says what it does on its break), unless talking to someone
  return lifeLabel?.startsWith('Talking to') ? lifeLabel : so.summary;
}

// Both turn-end states show the green checkmark bubble. A finished turn (Stop)
// shows ONLY the checkmark (the label falls through to its normal idle text);
// going idle waiting on the user (Notification(idle_prompt)) additionally
// surfaces this label. Driven by Character.waitingAwaitingInput.
const WAITING_INPUT_ACTIVITY_TEXT = 'Waiting for input';

interface ToolOverlayProps {
  officeState: OfficeState;
  agents: number[];
  agentTools: Record<number, ToolActivity[]>;
  subagentTools: Record<number, Record<string, ToolActivity[]>>;
  subagentCharacters: SubagentCharacter[];
  containerRef: React.RefObject<HTMLDivElement | null>;
  zoom: number;
  panRef: React.RefObject<{ x: number; y: number }>;
  onCloseAgent: (id: number) => void;
  alwaysShowOverlay: boolean;
  /** session-office: open the reception's card (the bell on its counter); a session's questions are on its card. */
  onAsk?: (target: string) => void;
  /** session-office: show the bell on the reception counter as a button (not while editing the layout). */
  showAskBell?: boolean;
  /** session-office: the reception's box is open (a card beside the receptionist). */
  receptionOpen?: boolean;
  onCloseReception?: () => void;
  /** session-office: questions can be sent from this page (it has the server token, and may edit). */
  canAsk?: boolean;
}

/** Derive a short human-readable activity string from tools/status */
function getActivityText(
  agentId: number,
  agentTools: Record<number, ToolActivity[]>,
  isActive: boolean,
  bubbleType: 'permission' | 'waiting' | null,
  waitingAwaitingInput: boolean,
): string {
  if (bubbleType === 'permission') return 'Needs approval';
  // Only the idle case ("Waiting for input") gets a dedicated label. A finished
  // turn (Stop, waitingAwaitingInput=false) falls through so the checkmark alone
  // signals "done", same as the original behavior.
  if (bubbleType === 'waiting' && waitingAwaitingInput) return WAITING_INPUT_ACTIVITY_TEXT;

  const tools = agentTools[agentId];
  if (tools && tools.length > 0) {
    // Find the latest non-done tool
    const activeTool = [...tools].reverse().find((t) => !t.done);
    if (activeTool) {
      if (activeTool.permissionWait) return 'Needs approval';
      return activeTool.status;
    }
    // All tools done but agent still active (mid-turn) — keep showing last tool status
    if (isActive) {
      const lastTool = tools[tools.length - 1];
      if (lastTool) return lastTool.status;
    }
  }

  return 'Idle';
}

function getFuelColor(ratio: number): string {
  if (ratio >= CONTEXT_CRITICAL_THRESHOLD) return CONTEXT_GAUGE_COLOR_CRITICAL;
  if (ratio >= CONTEXT_DANGER_THRESHOLD) return CONTEXT_GAUGE_COLOR_DANGER;
  if (ratio >= CONTEXT_WARN_THRESHOLD) return CONTEXT_GAUGE_COLOR_WARN;
  return CONTEXT_GAUGE_COLOR_OK;
}

/** A speech-bubble sprite blitted into a DOM canvas. Bubbles live in the DOM
 *  (not the office canvas) so they can stack ABOVE the status label panels —
 *  canvas content can never out-paint the DOM overlay. */
function OverlayBubble({ cached, dpr }: { cached: HTMLCanvasElement; dpr: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = cached.width;
    canvas.height = cached.height;
    canvas.getContext('2d')?.drawImage(cached, 0, 0);
  }, [cached]);
  return (
    <canvas
      ref={canvasRef}
      className="block"
      style={{ width: cached.width / dpr, height: cached.height / dpr }}
    />
  );
}

export function ToolOverlay({
  officeState,
  agents,
  agentTools,
  subagentTools,
  subagentCharacters,
  containerRef,
  zoom,
  panRef,
  onCloseAgent,
  alwaysShowOverlay,
  onAsk,
  showAskBell = false,
  receptionOpen = false,
  onCloseReception,
  canAsk = false,
}: ToolOverlayProps) {
  // re-rendered every frame; the frame's clock (render itself stays pure)
  const [clock, setClock] = useState({ perf: 0, wall: 0 });
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      setClock({ perf: performance.now(), wall: Date.now() });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    // a frame drawn by hand (__sessionOfficeFrame) while the page is hidden
    const onFrame = () => setClock({ perf: performance.now(), wall: Date.now() });
    window.addEventListener('session-office-frame', onFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('session-office-frame', onFrame);
    };
  }, []);

  const el = containerRef.current;
  if (!el) return null;
  // dpr is also needed to size the bubble canvases in CSS px (OverlayBubble).
  const dpr = window.devicePixelRatio || 1;
  const project = overlayProjection(
    officeState.getLayout(),
    el.getBoundingClientRect(),
    zoom,
    panRef.current,
    dpr,
  );

  const selectedId = officeState.selectedAgentId;
  const hoveredId = officeState.hoveredAgentId;

  // All character IDs
  const allIds = [...agents, ...subagentCharacters.map((s) => s.id)];

  // session-office: the bell on the reception counter, a button that opens the Ask box for the reception
  const bell =
    showAskBell && onAsk && soActive()
      ? officeState.getLayout().furniture.find((f) => f.type === SO_ASK_BELL_TYPE)
      : undefined;
  const bellNode = bell ? (
    <button
      key="ask-bell"
      className="so-label absolute -translate-x-1/2 pixel-panel flex items-center gap-4 px-6 py-1 cursor-pointer whitespace-nowrap hover:bg-btn-hover"
      style={{
        left: project.toScreenX(bell.col * TILE_SIZE + TILE_SIZE / 2),
        // in front of the counter (the bell stands on it), clear of the receptionist behind it
        top: project.toScreenY((bell.row + 2) * TILE_SIZE + 2),
        zIndex: SO_ASK_BELL_Z_INDEX,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onAsk!(SO_ASK_RECEPTION);
      }}
      onMouseDown={(e) => e.stopPropagation()}
      title="Leave the reception a message: it answers from what every session has done, without disturbing them"
      data-testid="ask-bell"
    >
      <span
        className="w-6 h-6 rounded-full shrink-0 pixel-pulse"
        style={{ background: 'var(--color-status-permission)' }}
      />
      <span className="text-sm leading-none">Ask the reception</span>
    </button>
  ) : null;

  // session-office: the reception's box, a card beside the receptionist (or the bell, while no one sits there)
  let receptionNode = null;
  if (receptionOpen && soActive()) {
    const desk = [...officeState.characters.values()].find(
      (c) => !c.isSubagent && soAgent(c.directoryName)?.role === 'reception',
    );
    const at = desk
      ? {
          x: project.toScreenX(desk.x),
          y: project.toScreenY(
            desk.y +
              (desk.state === CharacterState.TYPE ? CHARACTER_SITTING_OFFSET_PX : 0) -
              TOOL_OVERLAY_VERTICAL_OFFSET,
          ),
        }
      : bell
        ? {
            x: project.toScreenX(bell.col * TILE_SIZE + TILE_SIZE / 2),
            y: project.toScreenY(bell.row * TILE_SIZE),
          }
        : null;
    if (at) {
      receptionNode = (
        <AskPanel
          key="reception-card"
          canAsk={canAsk}
          portrait={desk ? { palette: desk.palette, hueShift: desk.hueShift } : null}
          onClose={() => onCloseReception?.()}
          anchor={{ ...at, boundsW: el.clientWidth, boundsH: el.clientHeight }}
        />
      );
    }
  }

  return (
    <>
      {bellNode}
      {receptionNode}
      {allIds.map((id) => {
        const ch = officeState.characters.get(id);
        if (!ch) return null;

        const isSelected = selectedId === id;
        const isHovered = hoveredId === id;
        const isSub = ch.isSubagent;

        // Speech bubble (permission dots / done checkmark) — rendered here in
        // the DOM, above the label panels (OVERLAY_BUBBLE_Z_INDEX over the label panels), for every
        // character regardless of label visibility. Mirrors the geometry the
        // canvas renderer used. The idle "Waiting for input" state speaks
        // through its label, not a bubble.
        const so = isSub ? undefined : soAgent(ch.directoryName);
        // needs-you dots only where no label says it already (they would cover the name)
        const needsYou =
          so?.state === 'needsYou' && !alwaysShowOverlay && !isSelected && !isHovered;
        let bubbleNode = null;
        if (
          (ch.bubbleType && !(ch.bubbleType === 'waiting' && ch.waitingAwaitingInput)) ||
          needsYou
        ) {
          const cachedBubble = getCachedSprite(
            ch.bubbleType === 'permission' || needsYou
              ? BUBBLE_PERMISSION_SPRITE
              : BUBBLE_WAITING_SPRITE,
            zoom,
          );
          const bubbleSittingOff = ch.state === CharacterState.TYPE ? BUBBLE_SITTING_OFFSET_PX : 0;
          const alpha =
            !needsYou && ch.bubbleType === 'waiting' && ch.bubbleTimer < BUBBLE_FADE_DURATION_SEC
              ? ch.bubbleTimer / BUBBLE_FADE_DURATION_SEC
              : 1;
          bubbleNode = (
            <div
              className="absolute -translate-x-1/2 pointer-events-none"
              style={{
                left: project.toScreenX(ch.x),
                // Bubble bottom sits one sprite pixel above the character's
                // anchor: project the anchor, then lift by the bubble's own
                // device-pixel height plus one zoomed pixel, in CSS px.
                top:
                  project.toScreenY(ch.y + bubbleSittingOff - BUBBLE_VERTICAL_OFFSET_PX) -
                  (cachedBubble.height + zoom) / dpr,
                opacity: alpha,
                zIndex: OVERLAY_BUBBLE_Z_INDEX,
              }}
            >
              <OverlayBubble cached={cachedBubble} dpr={dpr} />
            </div>
          );
        }

        // A speech bubble while chatting (a visit, a break with company), or while an answer for it is worked out
        let chatNode = null;
        if ((ch.chatTimer ?? 0) > 0 || (!isSub && soThinking(ch.directoryName))) {
          const sitOff = ch.state === CharacterState.TYPE ? CHARACTER_SITTING_OFFSET_PX : 0;
          const lit = 1 + (Math.floor(clock.perf / 280) % 3);
          const dot = Math.max(3, Math.round(zoom * 1.5));
          chatNode = (
            <div
              className="absolute pointer-events-none flex items-center"
              style={{
                left: project.toScreenX(ch.x + 6),
                top: project.toScreenY(ch.y + sitOff - 21),
                zIndex: OVERLAY_BUBBLE_Z_INDEX,
                background: SO_CHAT_BUBBLE_BG,
                border: `2px solid ${SO_CHAT_BUBBLE_INK}`,
                padding: `${dot}px ${dot + 1}px`,
                gap: dot,
              }}
              data-testid="chat-bubble"
            >
              {[1, 2, 3].map((k) => (
                <span
                  key={k}
                  style={{
                    width: dot,
                    height: dot,
                    background: SO_CHAT_BUBBLE_INK,
                    opacity: k <= lit ? 1 : 0.2,
                  }}
                />
              ))}
            </div>
          );
        }
        if (chatNode)
          bubbleNode = (
            <>
              {bubbleNode}
              {chatNode}
            </>
          );

        // Only show the label for hovered or selected agents (unless
        // always-show is on) — the bubble renders regardless.
        if (!alwaysShowOverlay && !isSelected && !isHovered) {
          return bubbleNode && <Fragment key={id}>{bubbleNode}</Fragment>;
        }

        // Position above character
        const sittingOffset = ch.state === CharacterState.TYPE ? CHARACTER_SITTING_OFFSET_PX : 0;
        const screenX = project.toScreenX(ch.x);
        const screenY = project.toScreenY(ch.y + sittingOffset - TOOL_OVERLAY_VERTICAL_OFFSET);

        // A "Done" agent (finished turn: waiting bubble without awaitingInput)
        // shows ONLY its floating green checkmark bubble, never the label panel
        // (the panel would cover the bubble). Render an empty positioned marker
        // so overlay counts stay stable and hover/select can still bring the
        // panel back. When always-show is off, the early return above already
        // keeps the panel hidden for idle agents.
        const isDone = ch.bubbleType === 'waiting' && !ch.waitingAwaitingInput;
        if (isDone && !isSelected && !isHovered && !so) {
          return (
            <Fragment key={id}>
              {bubbleNode}
              <div
                className="absolute"
                style={{ left: screenX, top: screenY, pointerEvents: 'none' }}
                data-testid="agent-overlay"
                data-agent-id={id}
              />
            </Fragment>
          );
        }

        // Get activity text
        const hasWaitingBubble = ch.bubbleType === 'waiting';
        const subHasPermission = isSub && ch.bubbleType === 'permission';
        let activityText: string;
        if (so) {
          activityText = cut(soLabel(so, officeState.life.labelOf(ch)));
        } else if (hasWaitingBubble && ch.waitingAwaitingInput) {
          // Idle, waiting on the user -> dedicated label. A finished turn (Stop)
          // shows only the checkmark and falls through to the normal idle text.
          activityText = WAITING_INPUT_ACTIVITY_TEXT;
        } else if (isSub) {
          if (subHasPermission) {
            activityText = 'Needs approval';
          } else {
            // Hover shows the subtask title; SELECTING the sub reveals its live
            // tool activity (watched sub-agents stream it via subagentToolStart).
            const sub = subagentCharacters.find((s) => s.id === id);
            const rows = sub ? subagentTools[sub.parentAgentId]?.[sub.parentToolId] : undefined;
            const activeRow =
              isSelected && rows ? [...rows].reverse().find((t) => !t.done) : undefined;
            activityText = cut(
              activeRow?.status ?? (sub?.label ? `Helper: ${sub.label}` : 'Helper'),
            );
          }
        } else {
          activityText = getActivityText(
            id,
            agentTools,
            ch.isActive,
            ch.bubbleType,
            ch.waitingAwaitingInput ?? false,
          );
        }

        // Determine dot color
        const tools = agentTools[id];
        const hasPermission = subHasPermission || tools?.some((t) => t.permissionWait && !t.done);
        const hasActiveTools = tools?.some((t) => !t.done);
        const isActive = ch.isActive;
        const hasWaiting = ch.bubbleType === 'waiting';

        let dotColor: string | null = null;
        if (so) {
          if (so.state === 'working') dotColor = 'var(--color-status-active)';
          else if (so.state === 'needsYou') dotColor = 'var(--color-status-permission)';
          else if (so.state === 'review') dotColor = SO_REVIEW_DOT_COLOR;
        } else if (hasPermission || hasWaiting) {
          dotColor = 'var(--color-status-permission)';
        } else if (isActive && hasActiveTools) {
          dotColor = 'var(--color-status-active)';
        }

        // Team info
        const teamRoleLabel = ch.isTeamLead ? 'LEAD' : ch.agentName || null;
        const hasExtraLines = !!(ch.directoryName || teamRoleLabel);

        // Context gauge. Every agent gets one — lead, teammate, adopted,
        // headless — as soon as it has taken a turn. Sub-agents never do: they
        // have no session of their own, so contextTokens stays 0.
        const contextRatio = ch.contextTokens / ch.maxContextTokens;
        const showContextGauge = !isSub && ch.contextTokens > 0;

        // the session card: a preview while hovered, kept open (scrollable) while selected
        const card =
          so && (isHovered || isSelected) ? (
            <SessionCard
              ch={ch}
              so={so}
              replies={soReplies(ch.directoryName)}
              pinned={isSelected}
              canAsk={canAsk}
              onClose={() => {
                officeState.selectedAgentId = null;
                officeState.cameraFollowId = null;
              }}
              anchorX={screenX}
              anchorY={screenY}
              boundsW={el.clientWidth}
              boundsH={el.clientHeight}
              contextPct={ch.contextTokens > 0 ? Math.round(contextRatio * 100) : null}
              now={clock.wall}
            />
          ) : null;

        return (
          <Fragment key={id}>
            {bubbleNode}
            {card}
            <div
              className="absolute flex flex-col items-center -translate-x-1/2"
              style={{
                left: screenX,
                top: screenY - (hasExtraLines ? 34 : 28),
                pointerEvents: isSelected ? 'auto' : 'none',
                opacity: alwaysShowOverlay && !isSelected && !isHovered ? (isSub ? 0.5 : 0.75) : 1,
                zIndex: isSelected ? OVERLAY_LABEL_SELECTED_Z_INDEX : OVERLAY_LABEL_Z_INDEX,
              }}
              data-testid="agent-overlay"
              data-agent-id={id}
            >
              <div className="so-label flex items-center border-border px-8 pt-2 pb-4 gap-5 pixel-panel whitespace-nowrap max-w-2xs">
                {dotColor && (
                  <span
                    className={`w-6 h-6 rounded-full shrink-0 ${(so ? so.state === 'working' : isActive && !hasPermission && !hasWaiting) ? 'pixel-pulse' : ''}`}
                    style={{ background: dotColor }}
                  />
                )}
                <div className="flex flex-col gap-0 overflow-hidden">
                  {teamRoleLabel && (
                    <span
                      className="overflow-hidden text-ellipsis block leading-[1.2]"
                      style={{
                        fontSize: 'calc(18px * var(--font-scale))',
                        color: ch.isTeamLead ? TEAM_LEAD_COLOR : TEAM_ROLE_COLOR,
                        fontWeight: ch.isTeamLead ? 'bold' : undefined,
                      }}
                    >
                      {teamRoleLabel}
                    </span>
                  )}
                  <span
                    className="overflow-hidden text-ellipsis block leading-[1.2]"
                    style={{
                      fontSize: isSub
                        ? 'calc(20px * var(--font-scale))'
                        : 'calc(22px * var(--font-scale))',
                      fontStyle: isSub ? 'italic' : undefined,
                    }}
                  >
                    {activityText}
                  </span>
                  {ch.directoryName && (
                    <span className="text-2xs leading-[1.25] overflow-hidden text-ellipsis block">
                      {ch.directoryName}
                    </span>
                  )}
                </div>
                {isSelected && !isSub && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseAgent(id);
                    }}
                    title="Close agent"
                    className="ml-2 shrink-0 leading-none"
                  >
                    ×
                  </Button>
                )}
              </div>
              {showContextGauge && (
                <div
                  style={{
                    width: CONTEXT_GAUGE_WIDTH_PX,
                    height: CONTEXT_GAUGE_HEIGHT_PX,
                    background: CONTEXT_GAUGE_BG,
                    marginTop: 2,
                  }}
                  title={`${Math.round(contextRatio * 100)}% context used (${(ch.contextTokens / 1000).toFixed(0)}k of ${(ch.maxContextTokens / 1000).toFixed(0)}k tokens)`}
                  data-testid="context-gauge"
                  data-context-pct={Math.round(contextRatio * 100)}
                >
                  <div
                    style={{
                      width: `${Math.min(contextRatio * 100, 100)}%`,
                      height: '100%',
                      background: getFuelColor(contextRatio),
                    }}
                  />
                </div>
              )}
            </div>
          </Fragment>
        );
      })}
    </>
  );
}
