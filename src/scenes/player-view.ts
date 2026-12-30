import type Phaser from 'phaser';
import type { Body } from '../core/motion.ts';
import type { Vec2 } from '../core/tilt.ts';

const SHIRT = 0xf4f1e8;
const SHIRT_SHADE = 0xd3cfc2;
const SKIN = 0xf0b68c;
const HAIR = 0x6b4a34;
const TROUSERS = 0x39435c;
const TIE = 0xd2382f;

/** Placeholder office man, seen from straight above. Drunk only in how he looks, never in how he moves. */
export class PlayerView {
  private facing = Math.PI / 2;
  private stride = 0;
  private time = 0;
  private arms: Vec2 = { x: 0, y: 0 };
  private hit = 0;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(10);
  }

  bump(strength: number): void {
    this.hit = Math.max(this.hit, strength);
  }

  draw(body: Body, input: Vec2, dt: number): void {
    const speed = Math.hypot(body.vx, body.vy);
    this.time += dt;
    this.stride += speed * dt * 0.11;
    this.hit = Math.max(0, this.hit - dt * 2.5);
    if (speed > 12) {
      const wanted = Math.atan2(body.vy, body.vx);
      const turn = Math.atan2(Math.sin(wanted - this.facing), Math.cos(wanted - this.facing));
      this.facing += turn * (1 - Math.exp(-dt * 9));
    }
    const follow = 1 - Math.exp(-dt * 10);
    this.arms.x += (input.x - this.arms.x) * follow;
    this.arms.y += (input.y - this.arms.y) * follow;

    const { g, arms } = this;
    const forward = { x: Math.cos(this.facing), y: Math.sin(this.facing) };
    const side = { x: -forward.y, y: forward.x };
    const moving = Math.min(1, speed / 80);
    // The upper body leans the way he is pulled.
    const lean = { x: arms.x * 4, y: arms.y * 4 };

    g.clear().setPosition(body.x, body.y);
    g.fillStyle(0x000000, 0.18).fillCircle(3, 4, 14);

    for (const foot of [-1, 1]) {
      const step = Math.sin(this.stride) * foot * 9 * moving;
      this.ellipse(side.x * foot * 5 + forward.x * step, side.y * foot * 5 + forward.y * step, 13, 7, TROUSERS);
    }

    for (const arm of [-1, 1]) {
      const sx = side.x * arm * 11 + lean.x;
      const sy = side.y * arm * 11 + lean.y;
      const flail = Math.sin(this.time * 9 + arm * 1.7) * (1 + 3 * moving) + this.hit * 8;
      const hx = sx + side.x * arm * (6 + flail) + arms.x * 13;
      const hy = sy + side.y * arm * (6 + flail) + arms.y * 13;
      g.lineStyle(6, SHIRT_SHADE).lineBetween(sx, sy, hx, hy);
      g.fillStyle(SKIN).fillCircle(hx, hy, 3.5);
    }

    this.ellipse(lean.x, lean.y, 15, 28, SHIRT);
    const flap = Math.sin(this.time * 7) * 2 * moving;
    g.lineStyle(4, TIE).lineBetween(
      lean.x + forward.x * 5, lean.y + forward.y * 5,
      lean.x + forward.x * 13 + side.x * flap, lean.y + forward.y * 13 + side.y * flap,
    );

    const headX = lean.x * 1.6 + Math.sin(this.time * 2.3) * 0.8;
    const headY = lean.y * 1.6 + Math.cos(this.time * 1.9) * 0.8;
    g.fillStyle(SKIN).fillCircle(headX + forward.x * 1.5, headY + forward.y * 1.5, 7.5);
    g.fillStyle(HAIR).fillCircle(headX - forward.x, headY - forward.y, 7);
    g.fillStyle(SKIN).fillCircle(headX + forward.x, headY + forward.y, 4.8);
  }

  private ellipse(x: number, y: number, along: number, across: number, color: number): void {
    const { g } = this;
    g.save();
    g.translateCanvas(x, y);
    g.rotateCanvas(this.facing);
    g.fillStyle(color).fillEllipse(0, 0, along, across);
    g.restore();
  }
}
