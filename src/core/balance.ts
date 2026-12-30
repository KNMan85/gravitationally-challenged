import { accelerate, type Body, type MotionTuning } from './motion.ts';
import { speedForTilt, type TiltTiers, type Vec2 } from './tilt.ts';

export interface BalanceTuning extends MotionTuning, TiltTiers {
  startDeg: number;
  startDelay: number;
  bodyDelay: number;
  staggerRadius: number;
}

const STEP_SPEED = 90;
/** He has tipped over far enough that the legs must follow. */
const TIPPING = 0.95;
const STANDING_SPEED = 20;

/**
 * The player steers the upper body, and the legs run after it. That goes for starting, turning
 * round and staggering about on the spot.
 */
export class Balance {
  /** Where the upper body leans. Length 1 = the point where he has to take a step. */
  lean: Vec2 = { x: 0, y: 0 };
  /** The legs are running. False while he stands, staggers or is only leaning. */
  going = false;
  /** Taking a small step by himself. */
  stepping = false;

  private anchor: Vec2 | null = null;
  private phase: 'rest' | 'tip' | 'step' = 'rest';
  private timer = 0;
  private direction: Vec2 = { x: 0, y: 0 };
  private distance = 0;
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** Sets the velocity of the body. Move it afterwards. */
  update(body: Body, wanted: Vec2, t: BalanceTuning, dt: number): void {
    const pull = Math.hypot(wanted.x, wanted.y);
    if (pull > 0) this.tilted(body, wanted, pull, t, dt);
    else if (this.going) this.glide(body, t, dt);
    else this.idle(body, t, dt);
  }

  private tilted(body: Body, wanted: Vec2, pull: number, t: BalanceTuning, dt: number): void {
    if (this.stepping) body.vx = body.vy = 0;
    this.stepping = false;
    this.anchor = null;
    const dir = { x: wanted.x / pull, y: wanted.y / pull };

    if (!this.going) {
      // Tilt a little and only the upper body moves. Tilt more and he tips over faster.
      const enough = Math.max(1, speedForTilt(t.startDeg, t));
      const amount = Math.min(1, Math.sqrt(pull / enough));
      const eager = Math.min(2.5, 0.5 + (0.8 * pull) / t.walkSpeed);
      this.leanTowards({ x: dir.x * amount, y: dir.y * amount }, (eager / Math.max(0.001, t.startDelay)) * dt);
      if (this.lean.x * dir.x + this.lean.y * dir.y < TIPPING) {
        accelerate(body, { x: 0, y: 0 }, t, dt);
        return;
      }
      this.going = true;
    }
    // The upper body swings over first...
    const forward = 0.5 + 0.35 * Math.min(1, pull / t.flySpeed);
    this.leanTowards({ x: dir.x * forward, y: dir.y * forward }, (1.1 / Math.max(0.001, t.bodyDelay)) * dt);
    // ...and the legs run where it leans, not where the phone tilts.
    const leansBack = this.lean.x * dir.x + this.lean.y * dir.y < 0;
    const alreadyGoingThere = body.vx * dir.x + body.vy * dir.y > 0;
    if (leansBack && alreadyGoingThere) {
      accelerate(body, { x: 0, y: 0 }, t, dt); // Was stopping, changed his mind: just glide on.
    } else {
      accelerate(body, wanted, t, dt, { x: this.lean.x / forward, y: this.lean.y / forward });
    }
  }

  private glide(body: Body, t: BalanceTuning, dt: number): void {
    accelerate(body, { x: 0, y: 0 }, t, dt);
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < STANDING_SPEED) {
      this.going = false;
      return;
    }
    // Leans back while he tries to stop.
    this.leanTowards({ x: (-0.4 * body.vx) / speed, y: (-0.4 * body.vy) / speed }, 3 * dt);
  }

  private idle(body: Body, t: BalanceTuning, dt: number): void {
    if (!this.stepping && (body.vx !== 0 || body.vy !== 0)) {
      accelerate(body, { x: 0, y: 0 }, t, dt);
      this.leanTowards({ x: 0, y: 0 }, dt);
      return;
    }
    if (!this.anchor) {
      this.anchor = { x: body.x, y: body.y };
      this.phase = 'rest';
      this.timer = 0.2 + this.random() * 0.3;
    }
    const { direction } = this;

    if (this.phase === 'rest') {
      this.leanTowards({ x: 0, y: 0 }, 0.9 * dt);
      this.timer -= dt;
      if (this.timer <= 0) this.pickNextStep(body, this.anchor, t.staggerRadius);
    } else if (this.phase === 'tip') {
      // Slowly at first, then faster, like something falling over.
      const tipped = Math.max(0, this.lean.x * direction.x + this.lean.y * direction.y);
      this.leanTowards(direction, (1.1 + 2.4 * tipped) * dt);
      if (this.lean.x * direction.x + this.lean.y * direction.y < TIPPING) return;
      if (this.distance > 0) {
        this.phase = 'step';
        this.stepping = true;
        this.timer = this.distance / STEP_SPEED;
      } else {
        this.phase = 'rest';
        this.timer = 0.5 + this.random() * 0.5; // Saved it this time.
      }
    } else {
      this.timer -= dt;
      if (this.timer > 0) {
        body.vx = direction.x * STEP_SPEED;
        body.vy = direction.y * STEP_SPEED;
        // The feet catch up with the upper body.
        this.leanTowards({ x: direction.x * 0.3, y: direction.y * 0.3 }, 1.8 * dt);
        return;
      }
      body.vx = body.vy = 0;
      this.stepping = false;
      this.phase = 'rest';
      this.timer = this.random() < 0.5 ? 0.05 : 0.3 + this.random() * 0.8;
    }
  }

  /** Picks a spot near where he stopped. He then tips that way, and steps that way. */
  private pickNextStep(body: Body, anchor: Vec2, radius: number): void {
    const angle = this.random() * Math.PI * 2;
    const reach = radius * Math.sqrt(this.random());
    const dx = anchor.x + Math.cos(angle) * reach - body.x;
    const dy = anchor.y + Math.sin(angle) * reach - body.y;
    const distance = Math.hypot(dx, dy);
    const onlySway = radius <= 0 || distance < 5 || this.random() < 0.2;
    this.phase = 'tip';
    this.distance = onlySway ? 0 : distance;
    this.direction = onlySway ? { x: Math.cos(angle), y: Math.sin(angle) } : { x: dx / distance, y: dy / distance };
  }

  private leanTowards(target: Vec2, maxChange: number): void {
    const dx = target.x - this.lean.x;
    const dy = target.y - this.lean.y;
    const distance = Math.hypot(dx, dy);
    const part = distance <= maxChange ? 1 : maxChange / distance;
    this.lean = { x: this.lean.x + dx * part, y: this.lean.y + dy * part };
  }
}
