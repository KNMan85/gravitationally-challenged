import Phaser from 'phaser';
import { PLAYER_RADIUS, VIEW_WIDTH, tuning } from '../config.ts';
import { accelerate, moveAndCollide, type Body, type Rect } from '../core/motion.ts';
import { game } from '../game-state.ts';
import { PlayerView } from './player-view.ts';

const WORLD = { w: 1000, h: 1400 };
const START = { x: 500, y: 1130 };
const T = 20;
const STEP = 1 / 120;

const wall = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

const WALLS: Rect[] = [
  // Outer walls
  wall(0, 0, WORLD.w, T), wall(0, WORLD.h - T, WORLD.w, T), wall(0, 0, T, WORLD.h), wall(WORLD.w - T, 0, T, WORLD.h),
  // Open floor at the bottom, with two gaps up to the rest
  wall(T, 900, 220, T), wall(380, 900, 240, T), wall(760, 900, 220, T),
  // Left: corridor that gets narrower and narrower
  wall(110, 480, T, 420), wall(220, 640, T, 260), wall(110, 480, 170, T), wall(330, 400, T, 380),
  // Middle: slalom
  wall(440, 800, 44, 44), wall(560, 720, 44, 44), wall(440, 640, 44, 44), wall(560, 560, 44, 44), wall(440, 480, 44, 44),
  // Right: room with a door
  wall(680, 440, T, 180), wall(680, 720, T, 180), wall(680, 440, 200, T), wall(800, 640, 90, 90),
  // Top: long straight for speed, with a few big obstacles
  wall(T, 330, 160, T), wall(280, 220, 90, 90), wall(520, 120, 90, 90), wall(740, 230, 90, 90), wall(860, 330, 120, T),
];

export class TestRoom extends Phaser.Scene {
  private man: Body = { ...START, vx: 0, vy: 0, r: PLAYER_RADIUS };
  private view!: PlayerView;
  private impactAt = -Infinity;

  constructor() {
    super('test-room');
  }

  create(): void {
    this.drawRoom();
    this.view = new PlayerView(this);
    this.cameras.main.setBackgroundColor('#2c3440');
    this.fitCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.1);
    const { man } = this;
    if (game.resetRequested) {
      game.resetRequested = false;
      Object.assign(man, START, { vx: 0, vy: 0 });
    }

    const input = game.input.update(dt);
    if (game.running) {
      const steps = Math.max(1, Math.ceil(dt / STEP));
      let impact = 0;
      for (let i = 0; i < steps; i++) {
        accelerate(man, input, tuning, dt / steps);
        impact = Math.max(impact, moveAndCollide(man, WALLS, tuning.bounce, dt / steps));
      }
      this.onImpact(impact / tuning.topSpeed);
      game.speed = Math.hypot(man.vx, man.vy) / tuning.topSpeed;
      this.view.draw(man, input, dt);
    } else {
      this.view.draw({ ...man, vx: 0, vy: 0 }, { x: 0, y: 0 }, dt);
    }
    const camera = this.cameras.main;
    const covered = (game.coveredBottom * this.scale.height) / camera.zoom;
    camera.setBounds(0, 0, WORLD.w, WORLD.h + covered);
    camera.centerOn(man.x, man.y + covered / 2);
  }

  private onImpact(strength: number): void {
    if (strength < 0.15) return; // Just leaning against the wall.
    // Keep the real hit on show, not the small bounces right after it.
    if (strength > game.lastImpact || this.time.now - this.impactAt > 1000) {
      game.lastImpact = strength;
      this.impactAt = this.time.now;
    }
    this.view.bump(strength);
    if (strength < 0.4) return;
    this.cameras.main.shake(140, 0.008 * strength);
    navigator.vibrate?.(Math.round(50 * strength));
  }

  private fitCamera(): void {
    const { width, height } = this.scale;
    this.cameras.main.setZoom(Math.min(width / VIEW_WIDTH, height / 600));
  }

  private drawRoom(): void {
    const tile = this.make.graphics({}, false);
    tile.fillStyle(0xe9dcc0).fillRect(0, 0, 80, 80);
    tile.fillStyle(0xdfcfae).fillRect(0, 0, 40, 40).fillRect(40, 40, 40, 40);
    tile.generateTexture('floor', 80, 80);
    tile.destroy();
    this.add.tileSprite(0, 0, WORLD.w, WORLD.h, 'floor').setOrigin(0);

    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.15);
    for (const w of WALLS) g.fillRect(w.x + 5, w.y + 6, w.w, w.h);
    g.fillStyle(0x3f7f8c);
    for (const w of WALLS) g.fillRect(w.x, w.y, w.w, w.h);
    g.fillStyle(0x5fa3ae);
    for (const w of WALLS) g.fillRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6);
  }
}
