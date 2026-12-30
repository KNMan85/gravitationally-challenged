import type { Body, Rect } from './motion.ts';

/** shaft = the elevator is missing, gap = past the broken railing, manhole = the lid is off. */
export interface Hole extends Rect {
  kind: 'shaft' | 'gap' | 'manhole';
  /** Falling past the railing, he lands this far down the page, on the flight below. */
  drop?: number;
}

/** He is in the hole when his middle is over it. */
export function holeUnder(holes: readonly Hole[], x: number, y: number): Hole | null {
  for (const h of holes) {
    if (h.kind === 'manhole') {
      if (Math.hypot(x - h.x - h.w / 2, y - h.y - h.h / 2) < h.w / 2 - 5) return h;
    } else if (x > h.x + 4 && x < h.x + h.w - 4 && y > h.y + 4 && y < h.y + h.h - 4) return h;
  }
  return null;
}

/** Stairs: they pull him down when he moves. */
export interface Slope extends Rect { downX: number }

const PULL = 190;

export function slide(body: Body, slopes: readonly Slope[], dt: number): void {
  for (const s of slopes) {
    if (body.x < s.x || body.x > s.x + s.w || body.y < s.y || body.y > s.y + s.h) continue;
    body.vx += s.downX * PULL * dt;
  }
}
