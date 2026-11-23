import { MAX_DELTA_TIME_SEC } from '../../constants.js';

/** @internal */
export interface GameLoopCallbacks {
  update: (dt: number) => void;
  render: (ctx: CanvasRenderingContext2D) => void;
}

export function startGameLoop(canvas: HTMLCanvasElement, callbacks: GameLoopCallbacks): () => void {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  let lastTime = 0;
  let rafId = 0;
  let stopped = false;

  const frame = (time: number) => {
    if (stopped) return;
    const dt = lastTime === 0 ? 0 : Math.min((time - lastTime) / 1000, MAX_DELTA_TIME_SEC);
    lastTime = time;

    callbacks.update(dt);

    ctx.imageSmoothingEnabled = false;
    callbacks.render(ctx);

    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);

  // session-office branch, for checking the office while its page is hidden (no frames then):
  // __sessionOfficeFrame(30) runs 30 s of the office and draws it
  (globalThis as { __sessionOfficeFrame?: (sec?: number) => void }).__sessionOfficeFrame = (
    sec = 0,
  ) => {
    for (let t = 0; t < sec; t += 0.05) callbacks.update(0.05);
    callbacks.update(0);
    ctx.imageSmoothingEnabled = false;
    callbacks.render(ctx);
    globalThis.dispatchEvent?.(new Event('session-office-frame'));
  };

  return () => {
    stopped = true;
    cancelAnimationFrame(rafId);
  };
}
