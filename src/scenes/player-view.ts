import type Phaser from 'phaser';
import { PLAYER_SIZE, drawPlayer } from '../art/player-art.ts';
import { PixelBuffer } from '../art/pixel-buffer.ts';
import { UNITS_PER_PIXEL, tuning } from '../config.ts';
import type { Balance } from '../core/balance.ts';
import { freshCanvas } from './canvas.ts';
import type { Body } from '../core/motion.ts';
import type { Vec2 } from '../core/tilt.ts';

/** Drawn at a low frame rate and in 16 directions, like a hand-made sprite. */
const FRAME = 1 / 15;
const DIRECTIONS = 16;
/** How far the upper body is from the feet when he tips over, in art pixels. */
const LEAN_PIXELS = 10;

/** Moves the man's pose. How drunk he looks is decided here. */
export class PlayerView {
  /** Position in whole art pixels. */
  x = 0;
  y = 0;
  /** He has the groceries with him. */
  bag = false;
  private stride = 0;
  private time = 0;
  private untilFrame = 0;
  private arms: Vec2 = { x: 0, y: 0 };
  private idle = 1;
  private hit = 0;
  private buffer = new PixelBuffer(PLAYER_SIZE, PLAYER_SIZE);
  private texture: Phaser.Textures.CanvasTexture;
  private image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.texture = freshCanvas(scene, 'player', PLAYER_SIZE, PLAYER_SIZE);
    this.image = scene.add.image(0, 0, 'player').setDepth(10);
  }

  bump(strength: number): void {
    this.hit = Math.max(this.hit, strength);
  }

  /** 0 = on the floor, 1 = gone down the hole. */
  fall(done: number): void {
    this.image.setScale(1 - done).setRotation(Math.round(done * 10) * 0.6).setVisible(done < 1);
  }

  update(body: Body, wanted: Vec2, balance: Balance, dt: number): void {
    const speed = Math.hypot(body.vx, body.vy);
    this.time += dt;
    this.stride += Math.min(speed, 500) * dt * 0.075;
    this.hit = Math.max(0, this.hit - dt * 2.5);
    const pull = Math.hypot(wanted.x, wanted.y);
    // The arms show the tilt: further out for every tier.
    // Leaning over backwards, they wave the other way to keep the balance.
    const saving = 1 - 1.6 * balance.turnedAway;
    const reach = pull > 0 ? ((3 + 8 * Math.min(1, pull / tuning.flySpeed)) / pull) * saving : 0;
    const follow = 1 - Math.exp(-dt * 10);
    this.arms.x += (wanted.x * reach - this.arms.x) * follow;
    this.arms.y += (wanted.y * reach - this.arms.y) * follow;
    const idleNow = balance.going ? 0 : 1;
    this.idle += (idleNow - this.idle) * (1 - Math.exp(-dt * 4));

    this.x = Math.round(body.x / UNITS_PER_PIXEL);
    this.y = Math.round(body.y / UNITS_PER_PIXEL);
    this.image.setPosition(this.x, this.y);

    this.untilFrame -= dt;
    if (this.untilFrame > 0) return;
    this.untilFrame = Math.max(0, this.untilFrame + FRAME);
    this.redraw(speed, balance);
  }

  private redraw(speed: number, balance: Balance): void {
    const { lean, turnedAway } = balance;
    const { time: t, idle, arms, hit } = this;
    const moving = Math.min(1, speed / 90);
    const flying = Math.min(1, Math.max(0, (speed - tuning.runSpeed) / (tuning.flySpeed - tuning.runSpeed || 1)));
    // A little unrest on top of the real lean, too small to change which way he seems to be falling.
    const leanX = lean.x * LEAN_PIXELS + Math.sin(t * 2.17) * 1.1;
    const leanY = lean.y * LEAN_PIXELS + Math.cos(t * 1.73) * 1.1;
    // Standing, the arms swing the other way to keep the balance.
    const counter = 0.5 * idle;
    const flail = (side: number) => Math.sin(t * (idle > 0.5 ? 3.1 : 9) + side * 1.7) * (1 + 1.4 * moving) + hit * 6 + idle * 1.5 + turnedAway * 4;
    const slice = (Math.PI * 2) / DIRECTIONS;
    drawPlayer(this.buffer, {
      facing: Math.round(balance.facing / slice) * slice,
      stride: this.stride,
      moving,
      flying,
      lean: { x: leanX, y: leanY },
      arms: { x: arms.x - leanX * counter, y: arms.y - leanY * counter },
      spread: [flail(-1), flail(1)],
      bag: this.bag,
    });
    this.texture.context.putImageData(this.buffer.toImageData(), 0, 0);
    this.texture.refresh();
  }
}
