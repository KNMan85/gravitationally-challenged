import type { Vec2 } from '../core/tilt.ts';
import { Keyboard } from './keyboard.ts';
import { TiltSensor } from './tilt-sensor.ts';

/** The game only sees a vector with a length between 0 and 1, wherever it comes from. */
export class GameInput {
  readonly sensor = new TiltSensor();
  vector: Vec2 = { x: 0, y: 0 };
  private keyboard = new Keyboard();

  update(dt: number): Vec2 {
    const keys = this.keyboard.read();
    const tilt = this.sensor.update(dt);
    this.vector = keys.x !== 0 || keys.y !== 0 ? keys : tilt;
    return this.vector;
  }
}
