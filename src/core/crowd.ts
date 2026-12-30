import { RULES } from '../config.ts';
import { moveAndCollide, type Body, type Rect } from './motion.ts';
import type { Vec2 } from './tilt.ts';

export interface Lane {
  kind: 'car' | 'bike';
  axis: 'x' | 'y';
  dir: 1 | -1;
  /** Where the lane lies across the street. */
  at: number;
  length: number;
  /** Stop lines before the crossings, as distance from where the traffic comes in. */
  stops: number[];
  count: number;
}

export interface Vehicle {
  kind: 'car' | 'bike';
  lane: Lane;
  /** Distance along the lane. */
  s: number;
  speed: number;
  cruise: number;
  long: number;
  wide: number;
  look: number;
  /** Seconds the cyclist still lies on the ground. */
  down: number;
  honkIn: number;
  shout: number;
}

export type WalkerKind = 'adult' | 'old' | 'muscle' | 'stroller';
export interface WalkerPlan { kind: WalkerKind; a: Vec2; b: Vec2 }
export interface Walker extends Body {
  kind: WalkerKind;
  a: Vec2;
  b: Vec2;
  toB: boolean;
  speed: number;
  facing: number;
  look: number;
  /** Seconds left on the ground. Old people stay there. */
  down: number;
  /** Seconds until he can be annoyed again. */
  calmIn: number;
  shout: number;
  stride: number;
}

export interface CrowdHit { who: 'car' | 'bike' | WalkerKind; impact: number; x: number; y: number }

/** Softer than this he only leans on the car. */
const TOUCH = 45;
const CYCLE = 16;
const GREEN = 6;

/** The lights change between the two directions, with a pause in between so the crossing empties. */
export function isGreen(axis: 'x' | 'y', time: number): boolean {
  return (time + (axis === 'x' ? 0 : CYCLE / 2)) % CYCLE < GREEN;
}

const DRIVE = {
  car: { cruise: 300, brake: 430, pull: 220, sees: 150, long: 108, wide: 54, gap: 26 },
  bike: { cruise: 210, brake: 300, pull: 160, sees: 85, long: 64, wide: 22, gap: 30 },
};

const WALK: Record<WalkerKind, { r: number; speed: number }> = {
  adult: { r: 13, speed: 75 },
  old: { r: 13, speed: 32 },
  muscle: { r: 18, speed: 60 },
  stroller: { r: 25, speed: 55 },
};

export function place(v: Vehicle): Vec2 & { angle: number; vx: number; vy: number } {
  const { axis, dir, at, length } = v.lane;
  const along = dir > 0 ? v.s : length - v.s;
  return axis === 'x'
    ? { x: along, y: at, angle: dir > 0 ? 0 : Math.PI, vx: dir * v.speed, vy: 0 }
    : { x: at, y: along, angle: (dir * Math.PI) / 2, vx: 0, vy: dir * v.speed };
}

/** Everybody else in town: cars, cyclists and people on foot. */
export class Crowd {
  readonly vehicles: Vehicle[] = [];
  readonly walkers: Walker[];
  time = 0;
  private random: () => number;

  constructor(lanes: readonly Lane[], walkers: readonly WalkerPlan[], random: () => number = Math.random) {
    this.random = random;
    for (const lane of lanes) {
      const d = DRIVE[lane.kind];
      for (let i = 0; i < lane.count; i++) {
        const cruise = d.cruise * (0.85 + random() * 0.3);
        this.vehicles.push({
          kind: lane.kind, lane, s: ((i + random() * 0.5) * lane.length) / lane.count, speed: cruise, cruise,
          long: d.long, wide: d.wide, look: Math.floor(random() * 1000), down: 0, honkIn: 0, shout: 0,
        });
      }
    }
    this.walkers = walkers.map((plan) => {
      const w = WALK[plan.kind];
      const start = random();
      return {
        ...plan, x: plan.a.x + (plan.b.x - plan.a.x) * start, y: plan.a.y + (plan.b.y - plan.a.y) * start,
        vx: 0, vy: 0, r: w.r, toB: random() < 0.5, speed: w.speed * (0.8 + random() * 0.4), facing: 0,
        look: Math.floor(random() * 1000), down: 0, calmIn: 0, shout: 0, stride: random() * 6,
      };
    });
  }

  /** Moves everybody. Returns who honks or rings the bell at him. */
  update(man: Body, walls: readonly Rect[], dt: number): Vehicle[] {
    this.time += dt;
    const noisy = this.vehicles.filter((v) => this.drive(v, man, dt));
    for (const w of this.walkers) this.walk(w, man, walls, dt);
    return noisy;
  }

  private drive(v: Vehicle, man: Body, dt: number): boolean {
    const d = DRIVE[v.kind];
    const { lane } = v;
    v.honkIn = Math.max(0, v.honkIn - dt);
    v.shout = Math.max(0, v.shout - dt);
    if (v.down > 0) {
      v.down = Math.max(0, v.down - dt);
      v.speed = 0;
      return false;
    }
    const front = v.s + v.long / 2;
    let room = Infinity;
    for (const other of this.vehicles) {
      if (other.lane === lane && other !== v && other.s > v.s) room = Math.min(room, other.s - other.long / 2 - front - d.gap);
    }
    if (!isGreen(lane.axis, this.time)) {
      for (const stop of lane.stops) if (stop >= front - 6) room = Math.min(room, stop - front);
    }
    // Drivers see him late, so running out right in front of a car is a bad idea.
    let noisy = false;
    const across = Math.abs((lane.axis === 'x' ? man.y : man.x) - lane.at);
    const along = lane.axis === 'x' ? man.x : man.y;
    const ahead = (lane.dir > 0 ? along : lane.length - along) - front - man.r;
    if (across < v.wide / 2 + man.r + 4 && ahead > -12 && ahead < d.sees) {
      room = Math.min(room, ahead - 14);
      if (v.honkIn === 0) {
        v.honkIn = 2.2;
        noisy = true;
      }
    }
    const safe = Math.sqrt(2 * d.brake * Math.max(0, room));
    const wanted = Math.min(v.cruise, safe);
    v.speed += Math.max(-d.brake * 1.15 * dt, Math.min(d.pull * dt, wanted - v.speed));
    v.speed = Math.max(0, v.speed);
    v.s += v.speed * dt;
    if (v.s - v.long / 2 > lane.length + 40) {
      // Out of town. Comes back in at the other end, behind the last one.
      const last = Math.min(0, ...this.vehicles.filter((o) => o.lane === lane).map((o) => o.s));
      v.s = last - v.long - 120 - this.random() * 400;
      v.speed = v.cruise;
      v.look = Math.floor(this.random() * 1000);
    }
    return noisy;
  }

  private walk(w: Walker, man: Body, walls: readonly Rect[], dt: number): void {
    w.calmIn = Math.max(0, w.calmIn - dt);
    w.shout = Math.max(0, w.shout - dt);
    if (w.down > 0) {
      w.down = Math.max(0, w.down - dt);
      if (Math.hypot(w.vx, w.vy) > 5) {
        moveAndCollide(w, walls, 0.2, dt);
        const slowing = Math.exp(-dt * 4);
        w.vx *= slowing;
        w.vy *= slowing;
      }
      return;
    }
    const target = w.toB ? w.b : w.a;
    const dx = target.x - w.x;
    const dy = target.y - w.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 4) {
      w.toB = !w.toB;
      w.vx = w.vy = 0;
      return;
    }
    const ux = dx / distance;
    const uy = dy / distance;
    // Stops when he is in the way, or to be angry for a moment.
    const mx = man.x - w.x;
    const my = man.y - w.y;
    const blocked = Math.hypot(mx, my) < w.r + man.r + 14 && mx * ux + my * uy > 0;
    if (blocked || w.shout > 0) {
      w.vx = w.vy = 0;
      return;
    }
    w.facing = Math.atan2(uy, ux);
    w.vx = ux * w.speed;
    w.vy = uy * w.speed;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    w.stride += w.speed * dt * 0.09;
  }

  /** He runs into somebody, or somebody runs into him. Changes his velocity. */
  collide(man: Body): CrowdHit[] {
    const hits: CrowdHit[] = [];
    for (const v of this.vehicles) {
      if (v.down > 0) continue;
      const at = place(v);
      const w = v.lane.axis === 'x' ? v.long : v.wide;
      const h = v.lane.axis === 'x' ? v.wide : v.long;
      if (Math.abs(man.x - at.x) > w / 2 + man.r || Math.abs(man.y - at.y) > h / 2 + man.r) continue;
      // Seen from the car, he is what moves.
      const seen: Body = { x: man.x, y: man.y, vx: man.vx - at.vx, vy: man.vy - at.vy, r: man.r };
      const impact = moveAndCollide(seen, [{ x: at.x - w / 2, y: at.y - h / 2, w, h }], 0.3, 0);
      man.x = seen.x;
      man.y = seen.y;
      if (impact <= 0) continue;
      if (v.kind === 'bike' && impact > RULES.toppleSpeed) {
        v.down = 3.5 + this.random() * 2;
        v.shout = 1.6;
        man.vx = man.vx * 0.6 + at.vx * 0.6;
        man.vy = man.vy * 0.6 + at.vy * 0.6;
      } else {
        man.vx = seen.vx + at.vx;
        man.vy = seen.vy + at.vy;
        if (impact < TOUCH) continue;
        if (v.kind === 'car') v.speed *= 0.6;
      }
      hits.push({ who: v.kind, impact, x: man.x, y: man.y });
    }

    for (const w of this.walkers) {
      if (w.down > 0) continue;
      const dx = man.x - w.x;
      const dy = man.y - w.y;
      const distance = Math.hypot(dx, dy) || 1e-6;
      const overlap = man.r + w.r - distance;
      if (overlap <= 0) continue;
      const nx = dx / distance;
      const ny = dy / distance;
      const into = -((man.vx - w.vx) * nx + (man.vy - w.vy) * ny);
      const tender = w.kind === 'adult' || w.kind === 'old';
      if (tender && into > RULES.toppleSpeed) {
        w.down = w.kind === 'old' ? Infinity : 3 + this.random() * 2;
        w.shout = 1.6;
        w.facing = Math.atan2(man.vy, man.vx);
        w.vx = man.vx * 0.6;
        w.vy = man.vy * 0.6;
        man.vx *= 0.82;
        man.vy *= 0.82;
        hits.push({ who: w.kind, impact: into, x: w.x, y: w.y });
        continue;
      }
      man.x += nx * overlap;
      man.y += ny * overlap;
      if (into <= 0) continue;
      man.vx += nx * into;
      man.vy += ny * into;
      if (tender || into < 20 || w.calmIn > 0) continue;
      // Muscles shove him off in a new direction. With a pram you just get told off, and a handbag.
      const strong = w.kind === 'muscle';
      const angle = Math.atan2(ny, nx) + (strong ? (this.random() < 0.5 ? -1 : 1) * (0.4 + this.random() * 0.5) : 0);
      const push = strong ? 620 : 280;
      man.vx = Math.cos(angle) * push;
      man.vy = Math.sin(angle) * push;
      w.calmIn = 1.2;
      w.shout = 1.4;
      if (strong) w.facing = Math.atan2(dy, dx);
      hits.push({ who: w.kind, impact: push, x: w.x, y: w.y });
    }
    return hits;
  }
}

export function crowdDamage(hit: CrowdHit): number {
  const share = (from: number, to: number) => Math.max(0, Math.min(1, (hit.impact - from) / (to - from)));
  switch (hit.who) {
    case 'car': return RULES.carDamage * share(90, 600);
    case 'bike': return RULES.bikeDamage * share(90, 500);
    case 'muscle': return RULES.shoveDamage;
    case 'stroller': return RULES.handbagDamage;
    default: return RULES.personDamage * share(RULES.safeSpeed, RULES.fullDamageSpeed);
  }
}
