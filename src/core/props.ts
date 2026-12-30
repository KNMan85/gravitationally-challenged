import { RULES } from '../config.ts';
import { moveAndCollide, type Body, type Rect } from './motion.ts';

export type PropKind = 'cans' | 'boxes' | 'bottles' | 'fruit' | 'sign' | 'plant' | 'cart' | 'cone' | 'trash';
export type PropSound = 'wood' | 'glass' | 'metal' | 'brick' | 'soft';

interface PropRules {
  r: number;
  /** How many pieces it falls apart into. */
  pieces: number;
  /** Share of his speed he keeps when he runs through it. */
  keeps: number;
  sound: PropSound;
  /** Keeps rolling and knocks other props over. */
  rolls?: boolean;
}

export const PROPS: Record<PropKind, PropRules> = {
  cans: { r: 16, pieces: 7, keeps: 0.94, sound: 'metal' },
  boxes: { r: 16, pieces: 5, keeps: 0.95, sound: 'soft' },
  bottles: { r: 15, pieces: 7, keeps: 0.94, sound: 'glass' },
  fruit: { r: 15, pieces: 8, keeps: 0.95, sound: 'wood' },
  sign: { r: 11, pieces: 1, keeps: 0.98, sound: 'wood' },
  plant: { r: 14, pieces: 1, keeps: 0.9, sound: 'brick' },
  cone: { r: 10, pieces: 1, keeps: 0.99, sound: 'soft' },
  trash: { r: 15, pieces: 7, keeps: 0.88, sound: 'metal' },
  cart: { r: 19, pieces: 1, keeps: 0.65, sound: 'metal', rolls: true },
};

export interface Prop { kind: PropKind; x: number; y: number; standing: boolean }
export interface Piece extends Body { kind: PropKind; angle: number; spin: number; moving: boolean }
export interface PropHit { prop: Prop; speed: number; pieces: Piece[] }

const FASTEST_PIECE = 1100;

/** Everything that can be knocked over. */
export class PropWorld {
  readonly props: Prop[];
  readonly pieces: Piece[] = [];
  private random: () => number;

  constructor(props: readonly { kind: PropKind; x: number; y: number }[], random: () => number = Math.random) {
    this.props = props.map((p) => ({ ...p, standing: true }));
    this.random = random;
  }

  get toppled(): number {
    return this.props.filter((p) => !p.standing).length;
  }

  /** He walks into props: slowly and they stop him, faster and they fly. */
  collide(man: Body): PropHit[] {
    const hits: PropHit[] = [];
    for (const prop of this.props) {
      if (!prop.standing) continue;
      const rules = PROPS[prop.kind];
      const dx = man.x - prop.x;
      const dy = man.y - prop.y;
      const distance = Math.hypot(dx, dy) || 1e-6;
      const overlap = man.r + rules.r - distance;
      if (overlap <= 0) continue;
      const nx = dx / distance;
      const ny = dy / distance;
      const into = -(man.vx * nx + man.vy * ny);
      if (into > RULES.toppleSpeed) {
        hits.push({ prop, speed: into, pieces: this.topple(prop, man.vx, man.vy) });
        man.vx *= rules.keeps;
        man.vy *= rules.keeps;
        continue;
      }
      man.x += nx * overlap;
      man.y += ny * overlap;
      if (into > 0) {
        man.vx += nx * into;
        man.vy += ny * into;
      }
    }
    return hits;
  }

  /** Moves the pieces. Returns the props that a rolling cart knocked over. */
  update(walls: readonly Rect[], dt: number): PropHit[] {
    const hits: PropHit[] = [];
    for (const piece of [...this.pieces]) {
      if (!piece.moving) continue;
      const rolls = PROPS[piece.kind].rolls === true;
      const steps = Math.max(1, Math.ceil((Math.hypot(piece.vx, piece.vy) * dt) / 10));
      for (let i = 0; i < steps; i++) moveAndCollide(piece, walls, 0.45, dt / steps);
      const slowing = Math.exp(-dt * (rolls ? 1.3 : 3.2));
      piece.vx *= slowing;
      piece.vy *= slowing;
      piece.spin *= slowing;
      piece.angle += piece.spin * dt;
      const speed = Math.hypot(piece.vx, piece.vy);
      if (speed < 8) {
        piece.moving = false;
        continue;
      }
      if (!rolls || speed < RULES.toppleSpeed) continue;
      for (const prop of this.props) {
        if (!prop.standing || Math.hypot(prop.x - piece.x, prop.y - piece.y) > PROPS[prop.kind].r + piece.r) continue;
        hits.push({ prop, speed, pieces: this.topple(prop, piece.vx, piece.vy) });
        piece.vx *= 0.75;
        piece.vy *= 0.75;
      }
    }
    return hits;
  }

  private topple(prop: Prop, vx: number, vy: number): Piece[] {
    prop.standing = false;
    const rules = PROPS[prop.kind];
    const speed = Math.min(FASTEST_PIECE, Math.hypot(vx, vy));
    const heading = Math.atan2(vy, vx);
    const made: Piece[] = [];
    for (let i = 0; i < rules.pieces; i++) {
      const alone = rules.pieces === 1;
      const angle = heading + (this.random() * 2 - 1) * (alone ? 0.25 : 0.9);
      const push = speed * (alone ? 1.05 : 0.45 + this.random() * 0.85);
      made.push({
        kind: prop.kind,
        // Cans and apples start spread out, so they do not all lie in one spot.
        x: prop.x + (alone ? 0 : (this.random() * 2 - 1) * rules.r * 0.6),
        y: prop.y + (alone ? 0 : (this.random() * 2 - 1) * rules.r * 0.6),
        vx: Math.cos(angle) * push,
        vy: Math.sin(angle) * push,
        r: alone ? Math.min(12, rules.r) : 5,
        angle: this.random() * Math.PI * 2,
        spin: (this.random() * 2 - 1) * (alone ? 5 : 16),
        moving: true,
      });
    }
    this.pieces.push(...made);
    return made;
  }
}
