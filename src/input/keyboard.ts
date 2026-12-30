import type { Vec2 } from '../core/tilt.ts';

const DIRECTIONS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

/** Arrow keys or WASD on a computer. Hold Shift for half tilt. */
export class Keyboard {
  private down = new Set<string>();
  private half = false;

  constructor() {
    window.addEventListener('keydown', (event) => {
      this.half = event.shiftKey;
      if (!(event.code in DIRECTIONS) || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      this.down.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.half = event.shiftKey;
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => this.down.clear());
  }

  read(): Vec2 {
    let x = 0;
    let y = 0;
    for (const code of this.down) {
      const [dx, dy] = DIRECTIONS[code]!;
      x += dx;
      y += dy;
    }
    x = Math.sign(x);
    y = Math.sign(y);
    const scale = (this.half ? 0.5 : 1) / (Math.hypot(x, y) || 1);
    return { x: x * scale, y: y * scale };
  }
}
