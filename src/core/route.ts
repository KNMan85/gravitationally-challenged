import type { Rect } from './motion.ts';
import type { Vec2 } from './tilt.ts';

const CELL = 20;

export const distanceTo = (r: Rect, x: number, y: number): number =>
  Math.hypot(x - Math.max(r.x, Math.min(x, r.x + r.w)), y - Math.max(r.y, Math.min(y, r.y + r.h)));

/** Where there is room for him to walk. */
export class Ground {
  readonly cols: number;
  readonly rows: number;
  private free: Uint8Array;

  constructor(w: number, h: number, blocked: readonly Rect[], room: number) {
    this.cols = Math.floor(w / CELL) + 1;
    this.rows = Math.floor(h / CELL) + 1;
    this.free = new Uint8Array(this.cols * this.rows).fill(1);
    for (const r of blocked) {
      const from = { x: Math.max(0, Math.floor((r.x - room) / CELL)), y: Math.max(0, Math.floor((r.y - room) / CELL)) };
      const to = { x: Math.min(this.cols - 1, Math.ceil((r.x + r.w + room) / CELL)), y: Math.min(this.rows - 1, Math.ceil((r.y + r.h + room) / CELL)) };
      for (let y = from.y; y <= to.y; y++) {
        for (let x = from.x; x <= to.x; x++) if (distanceTo(r, x * CELL, y * CELL) < room) this.free[y * this.cols + x] = 0;
      }
    }
  }

  isFree(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows && this.free[row * this.cols + col] === 1;
  }

  /** The way to one target from everywhere. */
  routeTo(target: Vec2): Route {
    return new Route(this, target);
  }
}

export class Route {
  private steps: Int32Array;
  private ground: Ground;

  constructor(ground: Ground, target: Vec2) {
    this.ground = ground;
    this.steps = new Int32Array(ground.cols * ground.rows).fill(-1);
    // A door is close to the wall, so start from the nearest cells he can stand on.
    const queue: [number, number][] = [];
    const cx = Math.round(target.x / CELL);
    const cy = Math.round(target.y / CELL);
    for (let ring = 0; ring < 4 && queue.length === 0; ring++) {
      for (let y = cy - ring; y <= cy + ring; y++) {
        for (let x = cx - ring; x <= cx + ring; x++) {
          if (!ground.isFree(x, y) || this.steps[y * ground.cols + x] === 0) continue;
          this.steps[y * ground.cols + x] = 0;
          queue.push([x, y]);
        }
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i]!;
      const next = this.steps[y * ground.cols + x]! + 1;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (!ground.isFree(nx, ny) || this.steps[ny * ground.cols + nx] !== -1) continue;
        this.steps[ny * ground.cols + nx] = next;
        queue.push([nx, ny]);
      }
    }
  }

  private at(col: number, row: number): number {
    return this.ground.isFree(col, row) ? this.steps[row * this.ground.cols + col]! : -1;
  }

  private nearest(x: number, y: number): [number, number] | null {
    const cx = Math.round(x / CELL);
    const cy = Math.round(y / CELL);
    for (let ring = 0; ring < 4; ring++) {
      let best: [number, number] | null = null;
      for (let row = cy - ring; row <= cy + ring; row++) {
        for (let col = cx - ring; col <= cx + ring; col++) {
          const steps = this.at(col, row);
          if (steps >= 0 && (!best || steps < this.at(...best))) best = [col, row];
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** Walking distance in world units, or Infinity if there is no way. */
  distance(x: number, y: number): number {
    const cell = this.nearest(x, y);
    return cell ? this.at(...cell) * CELL : Infinity;
  }

  /** A point some steps further along the way. */
  ahead(x: number, y: number, steps: number): Vec2 | null {
    const start = this.nearest(x, y);
    if (!start) return null;
    let cell: [number, number] = start;
    for (let i = 0; i < steps; i++) {
      const [col, row]: [number, number] = cell;
      let best: [number, number] = cell;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          // No short cuts across corners.
          if (dx !== 0 && dy !== 0 && (this.at(col + dx, row) < 0 || this.at(col, row + dy) < 0)) continue;
          const there = this.at(col + dx, row + dy);
          if (there >= 0 && there < this.at(...best)) best = [col + dx, row + dy];
        }
      }
      if (best === cell) break;
      cell = best;
    }
    return { x: cell[0] * CELL, y: cell[1] * CELL };
  }
}
