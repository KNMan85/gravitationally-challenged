import { tuning } from '../config.ts';
import type { Vec2 } from '../core/tilt.ts';

const DIRECTIONS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

/** Arrow keys or WASD on a computer. He runs; Shift = walk, Space = fly. */
export class Keyboard {
  private down = new Set<string>();
  private walk = false;
  private fly = false;

  constructor() {
    window.addEventListener('keydown', (event) => {
      this.walk = event.shiftKey;
      if (event.code === 'Space') this.fly = true;
      if (!(event.code in DIRECTIONS) || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      this.down.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.walk = event.shiftKey;
      if (event.code === 'Space') this.fly = false;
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
    const speed = this.fly ? tuning.flySpeed : this.walk ? tuning.walkSpeed : tuning.runSpeed;
    const scale = speed / (Math.hypot(x, y) || 1);
    return { x: x * scale, y: y * scale };
  }
}
