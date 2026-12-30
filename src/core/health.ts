import { RULES } from '../config.ts';

/** Damage for a hit at this speed. `most` is the damage at full speed. */
export function damageFor(speed: number, most: number): number {
  const share = (speed - RULES.safeSpeed) / (RULES.fullDamageSpeed - RULES.safeSpeed);
  return most * Math.max(0, Math.min(1, share));
}

export class Health {
  value = RULES.health;
  /** All damage in this try, also what he has healed again. */
  taken = 0;
  private safe = 0;
  private lastHit = 0;

  update(dt: number): void {
    this.safe = Math.max(0, this.safe - dt);
    if (this.safe === 0) this.lastHit = 0;
  }

  /** One crash gives damage once. A harder hit right after only adds the difference. */
  hurt(amount: number): number {
    const extra = Math.min(this.value, Math.max(0, amount - this.lastHit));
    if (extra <= 0) return 0;
    this.lastHit = amount;
    this.safe = RULES.safeTime;
    this.value -= extra;
    this.taken += extra;
    return extra;
  }

  /** Seeps away by itself. Does not count as damage. */
  drip(amount: number): void {
    this.value = Math.max(0, this.value - amount);
  }

  heal(amount: number): void {
    this.value = Math.min(RULES.health, this.value + amount);
  }
}
