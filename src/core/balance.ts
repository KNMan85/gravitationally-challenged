import { accelerate, type Body, type MotionTuning } from './motion.ts';
import { speedForTilt, type TiltTiers, type Vec2 } from './tilt.ts';

export interface BalanceTuning extends MotionTuning, TiltTiers {
  startDeg: number;
  startDelay: number;
  bodyDelay: number;
  backLean: number;
  turnSpeed: number;
  momentum: number;
  staggerRadius: number;
}

const STEP_SPEED = 90;
/** He has tipped over far enough that the legs must follow. */
const TIPPING = 0.95;
const STANDING_SPEED = 20;
/** The upper body must lean this far the new way before the rest of him starts to turn. */
const TURN_LEAN = 0.85;

/**
 * The player steers the upper body, and the rest follows. To turn round he leans over backwards,
 * then his body turns slowly, and at last the legs run the new way.
 */
export class Balance {
  /** Where the upper body leans. Length 1 = the point where he has to take a step. */
  lean: Vec2 = { x: 0, y: 0 };
  /** Which way his body points, in radians. */
  facing = Math.PI / 2;
  /** 0 = he faces the way the player wants, 1 = he has his back to it. */
  turnedAway = 0;
  /** The legs are running. False while he stands, staggers or is only leaning. */
  going = false;
  /** Taking a small step by himself. */
  stepping = false;

  /** The speed he had a moment ago. Fades quickly. */
  private carried = 0;
  private turning = false;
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
    this.carried = Math.max(Math.hypot(body.vx, body.vy), this.carried * Math.exp(-dt / 0.8));
    if (pull > 0) this.tilted(body, wanted, pull, t, dt);
    else if (this.going) this.glide(body, t, dt);
    else this.idle(body, t, dt);
  }

  /** He hit something: the speed is gone, not saved for the next turn. */
  bumped(body: Body): void {
    this.carried = Math.hypot(body.vx, body.vy);
  }

  /** Somebody shoved him: he flies off that way and cannot take a step first. */
  thrown(body: Body): void {
    this.stepping = false;
    this.anchor = null;
    this.going = true;
    this.bumped(body);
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
      this.turnTowards(dir, t.turnSpeed, dt);
      if (this.lean.x * dir.x + this.lean.y * dir.y < TIPPING) {
        accelerate(body, { x: 0, y: 0 }, t, dt);
        return;
      }
      this.going = true;
    }
    // The upper body swings over first. With his back to it, that means leaning over backwards.
    const forward = 0.5 + 0.35 * Math.min(1, pull / t.flySpeed);
    this.turnedAway = (1 - Math.cos(this.facing - Math.atan2(dir.y, dir.x))) / 2;
    const reach = forward + Math.max(0, t.backLean - forward) * this.turnedAway;
    // Past upright he is falling backwards, so it goes faster and faster.
    const falling = 1 + 2.5 * this.turnedAway * Math.max(0, this.lean.x * dir.x + this.lean.y * dir.y);
    this.leanTowards({ x: dir.x * reach, y: dir.y * reach }, (1.1 / Math.max(0.001, t.bodyDelay)) * falling * dt);
    // Then the body turns.
    this.turnTowards(dir, t.turnSpeed, dt);
    // And the legs run where he leans, but only when he faces that way.
    const { lean } = this;
    const leansBack = lean.x * dir.x + lean.y * dir.y < 0;
    const alreadyGoingThere = body.vx * dir.x + body.vy * dir.y > 0;
    if (leansBack && alreadyGoingThere) {
      accelerate(body, { x: 0, y: 0 }, t, dt); // Was stopping, changed his mind: just glide on.
    } else {
      const ahead = Math.cos(this.facing - Math.atan2(lean.y, lean.x));
      // With momentum he stumbles on, also sideways and backwards, until the body has turned.
      const legs = (1.4 * Math.max(t.momentum, Math.min(1, (ahead + 0.1) / 0.8))) / forward;
      const carry = this.carried * t.momentum * (1 - 0.4 * this.turnedAway);
      accelerate(body, wanted, t, dt, { x: lean.x * legs, y: lean.y * legs }, carry);
    }
  }

  /** Small corrections happen at once. A real turn waits for the upper body. */
  private turnTowards(dir: Vec2, degreesPerSecond: number, dt: number): void {
    const wanted = Math.atan2(dir.y, dir.x);
    const turn = Math.atan2(Math.sin(wanted - this.facing), Math.cos(wanted - this.facing));
    const leaning = this.lean.x * dir.x + this.lean.y * dir.y;
    // Once he has begun to turn he carries on, also when the upper body comes up again.
    if (Math.abs(turn) < 0.7) this.turning = false;
    else if (leaning >= TURN_LEAN) this.turning = true;
    else if (!this.turning || leaning <= 0) return;
    const most = ((degreesPerSecond * Math.PI) / 180) * dt;
    this.facing += Math.max(-most, Math.min(most, turn));
  }

  private glide(body: Body, t: BalanceTuning, dt: number): void {
    this.turnedAway = 0;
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
        // He staggers sideways and backwards too, so he only turns a little.
        this.turnTowards(direction, 60, dt);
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
