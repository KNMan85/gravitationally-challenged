import type Phaser from 'phaser';
import { PLAYER_SIZE, drawPlayer } from '../art/player-art.ts';
import { PixelBuffer } from '../art/pixel-buffer.ts';
import { UNITS_PER_PIXEL, tuning } from '../config.ts';
import type { Body } from '../core/motion.ts';
import type { Vec2 } from '../core/tilt.ts';

/** Drawn at a low frame rate and in 16 directions, like a hand-made sprite. */
const FRAME = 1 / 15;
const DIRECTIONS = 16;

/** Moves the man's pose. How drunk he looks is decided here. */
export class PlayerView {
  /** Position in whole art pixels. */
  x = 0;
  y = 0;
  private facing = Math.PI / 2;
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
    this.texture = scene.textures.createCanvas('player', PLAYER_SIZE, PLAYER_SIZE)!;
    this.image = scene.add.image(0, 0, 'player').setOrigin(0).setDepth(10);
  }

  bump(strength: number): void {
    this.hit = Math.max(this.hit, strength);
  }

  update(body: Body, wanted: Vec2, staggering: boolean, dt: number): void {
    const speed = Math.hypot(body.vx, body.vy);
    this.time += dt;
    this.stride += Math.min(speed, 500) * dt * 0.075;
    this.hit = Math.max(0, this.hit - dt * 2.5);
    if (speed > 12) {
      // He staggers sideways and backwards too, so he hardly turns then.
      const wantedFacing = Math.atan2(body.vy, body.vx);
      const turn = Math.atan2(Math.sin(wantedFacing - this.facing), Math.cos(wantedFacing - this.facing));
      this.facing += turn * (1 - Math.exp(-dt * (staggering ? 0.8 : 12)));
    }

    const pull = Math.hypot(wanted.x, wanted.y);
    // The arms show the tilt: further out for every tier.
    const reach = pull > 0 ? (3 + 8 * Math.min(1, pull / tuning.flySpeed)) / pull : 0;
    const follow = 1 - Math.exp(-dt * 10);
    this.arms.x += (wanted.x * reach - this.arms.x) * follow;
    this.arms.y += (wanted.y * reach - this.arms.y) * follow;
    const idleNow = staggering || speed < 20 ? 1 : 0;
    this.idle += (idleNow - this.idle) * (1 - Math.exp(-dt * 4));

    this.x = Math.round(body.x / UNITS_PER_PIXEL);
    this.y = Math.round(body.y / UNITS_PER_PIXEL);
    this.image.setPosition(this.x - PLAYER_SIZE / 2, this.y - PLAYER_SIZE / 2);

    this.untilFrame -= dt;
    if (this.untilFrame > 0) return;
    this.untilFrame = Math.max(0, this.untilFrame + FRAME);
    this.redraw(speed);
  }

  private redraw(speed: number): void {
    const { time: t, idle, arms, hit } = this;
    const moving = Math.min(1, speed / 90);
    const flying = Math.min(1, Math.max(0, (speed - tuning.runSpeed) / (tuning.flySpeed - tuning.runSpeed || 1)));
    // Slow circles that never quite repeat. The upper body goes far out before he catches himself.
    const sway = 0.15 + 0.85 * idle;
    const swayX = (Math.sin(t * 1.35) * 6 + Math.sin(t * 2.17 + 1) * 3) * sway;
    const swayY = (Math.cos(t * 1.13) * 5 + Math.sin(t * 1.9 + 2) * 2.5) * sway;
    const flail = (side: number) => Math.sin(t * (idle > 0.5 ? 3.1 : 9) + side * 1.7) * (1 + 1.4 * moving) + hit * 6 + idle * 1.5;
    const slice = (Math.PI * 2) / DIRECTIONS;
    drawPlayer(this.buffer, {
      facing: Math.round(this.facing / slice) * slice,
      stride: this.stride,
      moving,
      flying,
      lean: { x: arms.x * 0.3 + swayX, y: arms.y * 0.3 + swayY },
      // The arms swing against the sway, to keep the balance.
      arms: { x: arms.x - swayX * 0.5, y: arms.y - swayY * 0.5 },
      spread: [flail(-1), flail(1)],
    });
    this.texture.context.putImageData(this.buffer.toImageData(), 0, 0);
    this.texture.refresh();
  }
}
