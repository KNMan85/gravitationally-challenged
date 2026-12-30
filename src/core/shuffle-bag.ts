/** Deals items in random order: all of them before any comes back, and never the same twice in a row. */
export class ShuffleBag<T> {
  private items: readonly T[];
  private left: T[] = [];
  private last: T | undefined;
  private random: () => number;

  constructor(items: readonly T[], random: () => number = Math.random) {
    this.items = items;
    this.random = random;
  }

  next(): T | undefined {
    if (this.left.length === 0) this.left = [...this.items];
    let index = Math.floor(this.random() * this.left.length);
    if (this.left[index] === this.last && this.left.length > 1) index = (index + 1) % this.left.length;
    this.last = this.left.splice(index, 1)[0];
    return this.last;
  }
}
