import type { Vec2 } from './tilt.ts';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Body { x: number; y: number; vx: number; vy: number; r: number }
export interface MotionTuning { topSpeed: number; accelTime: number; glideTime: number; bounce: number }

/** Below this speed he stops completely when the phone is level. */
const STOP_SPEED = 4;

/** Moves the velocity towards the wanted velocity. He keeps gliding, but tilting back saves him. */
export function accelerate(body: Body, input: Vec2, t: MotionTuning, dt: number): void {
  const strength = Math.min(1, Math.hypot(input.x, input.y));
  const time = t.glideTime + (t.accelTime - t.glideTime) * strength;
  const blend = 1 - Math.exp(-dt / Math.max(0.01, time));
  body.vx += (input.x * t.topSpeed - body.vx) * blend;
  body.vy += (input.y * t.topSpeed - body.vy) * blend;
  if (strength === 0 && Math.hypot(body.vx, body.vy) < STOP_SPEED) {
    body.vx = 0;
    body.vy = 0;
  }
}

/** Moves the body and bounces it off the walls. Returns the hardest impact speed (0 = no hit). */
export function moveAndCollide(body: Body, walls: readonly Rect[], bounce: number, dt: number): number {
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  let impact = 0;
  for (const wall of walls) {
    const nearestX = Math.max(wall.x, Math.min(body.x, wall.x + wall.w));
    const nearestY = Math.max(wall.y, Math.min(body.y, wall.y + wall.h));
    let nx = body.x - nearestX;
    let ny = body.y - nearestY;
    const distance = Math.hypot(nx, ny);
    if (distance >= body.r) continue;

    let push: number;
    if (distance > 1e-6) {
      nx /= distance;
      ny /= distance;
      push = body.r - distance;
    } else {
      // The centre is inside the wall: leave by the nearest side.
      const sides: [number, number, number][] = [
        [body.x - wall.x, -1, 0],
        [wall.x + wall.w - body.x, 1, 0],
        [body.y - wall.y, 0, -1],
        [wall.y + wall.h - body.y, 0, 1],
      ];
      sides.sort((a, b) => a[0] - b[0]);
      const [depth, sx, sy] = sides[0]!;
      nx = sx;
      ny = sy;
      push = depth + body.r;
    }
    body.x += nx * push;
    body.y += ny * push;

    const into = -(body.vx * nx + body.vy * ny);
    if (into > 0) {
      impact = Math.max(impact, into);
      body.vx += nx * into * (1 + bounce);
      body.vy += ny * into * (1 + bounce);
    }
  }
  return impact;
}
