import { RULES } from '../config.ts';

export interface Spot { id: string; label: string; x: number; y: number }
export interface Errand extends Spot { done: boolean; progress: number }

export class Shopping {
  readonly list: Errand[];
  readonly checkout: Errand;
  /** Seconds since he first moved. */
  time = 0;
  finished = false;
  /** The spot he stands on right now. */
  active: Errand | null = null;

  constructor(spots: readonly Spot[], checkout: Spot, random: () => number = Math.random) {
    const left = [...spots];
    this.list = [];
    while (this.list.length < RULES.listLength && left.length > 0) {
      const [spot] = left.splice(Math.floor(random() * left.length), 1);
      this.list.push({ ...spot!, done: false, progress: 0 });
    }
    this.checkout = { ...checkout, done: false, progress: 0 };
  }

  get readyToPay(): boolean {
    return this.list.every((e) => e.done);
  }

  /** What he can go for now. */
  get targets(): Errand[] {
    if (this.finished) return [];
    return this.readyToPay ? [this.checkout] : this.list.filter((e) => !e.done);
  }

  /** Returns the errand that was finished in this frame, if any. */
  update(x: number, y: number, still: boolean, dt: number): Errand | null {
    this.active = null;
    for (const target of this.targets) {
      const inside = Math.hypot(x - target.x, y - target.y) < RULES.spotRadius;
      if (inside) this.active = target;
      const seconds = target === this.checkout ? RULES.paySeconds : RULES.pickSeconds;
      const change = inside && still ? dt / seconds : -dt / (seconds * 2);
      target.progress = Math.max(0, Math.min(1, target.progress + change));
      if (target.progress < 1) continue;
      target.done = true;
      this.active = null;
      if (target === this.checkout) this.finished = true;
      return target;
    }
    return null;
  }
}

/** Three stars for a fast and careful trip, and never less than one for getting it done. */
export function starsFor(seconds: number, damage: number): number {
  const lost = RULES.starTimes.filter((t) => seconds > t).length + RULES.starDamage.filter((d) => damage > d).length;
  return Math.max(1, 3 - lost);
}
