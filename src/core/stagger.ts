import type { Body } from './motion.ts';

const STEP_SPEED = 70;

/**
 * Small random steps while he stands still. He never gets further than `radius` from the spot where
 * he stopped, so the player can still park him somewhere.
 */
export class Stagger {
  stepping = false;
  private anchor: { x: number; y: number } | null = null;
  private timer = 0;
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** Sets the velocity of the body while he staggers. Call it after `accelerate`. */
  update(body: Body, tilting: boolean, radius: number, dt: number): void {
    const gliding = !this.stepping && (body.vx !== 0 || body.vy !== 0);
    if (tilting || radius <= 0 || gliding) {
      if (this.stepping && !tilting) body.vx = body.vy = 0;
      this.anchor = null;
      this.stepping = false;
      return;
    }
    if (!this.anchor) {
      this.anchor = { x: body.x, y: body.y };
      this.timer = 0.3 + this.random() * 0.5;
    }
    this.timer -= dt;
    if (this.timer > 0) return;

    if (this.stepping) {
      this.stepping = false;
      body.vx = body.vy = 0;
      // Often two or three quick steps in a row, then a pause.
      this.timer = this.random() < 0.55 ? 0.08 : 0.5 + this.random() * 1.1;
      return;
    }
    const angle = this.random() * Math.PI * 2;
    const reach = radius * Math.sqrt(this.random());
    const dx = this.anchor.x + Math.cos(angle) * reach - body.x;
    const dy = this.anchor.y + Math.sin(angle) * reach - body.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return;
    this.stepping = true;
    this.timer = distance / STEP_SPEED;
    body.vx = (dx / distance) * STEP_SPEED;
    body.vy = (dy / distance) * STEP_SPEED;
  }
}
