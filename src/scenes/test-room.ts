import Phaser from 'phaser';
import { drawRoom, type BlockKind } from '../art/room-art.ts';
import { playHit, playSkid } from '../audio/man-sounds.ts';
import { PLAYER_RADIUS, UNITS_PER_PIXEL, tuning } from '../config.ts';
import { Balance } from '../core/balance.ts';
import { moveAndCollide, type Body, type Rect } from '../core/motion.ts';
import { game } from '../game-state.ts';
import { PlayerView } from './player-view.ts';

const WORLD = { w: 1000, h: 1400 };
const START = { x: 500, y: 1130 };
const T = 20;
/** Short enough that he cannot fly through a wall. */
const STEP = 1 / 240;
/** World units per second. Softer hits are just leaning against the wall. */
const SOFT_HIT = 60;
const HARD_HIT = 250;
/** Turning round faster than this makes his shoes squeal. */
const SKID_SPEED = 650;

interface Obstacle extends Rect { kind: BlockKind }
const wall = (x: number, y: number, w: number, h: number): Obstacle => ({ x, y, w, h, kind: 'wall' });
const crate = (x: number, y: number): Obstacle => ({ x, y, w: 44, h: 44, kind: 'crate' });
const beer = (x: number, y: number): Obstacle => ({ x, y, w: 90, h: 90, kind: 'beer' });

const OBSTACLES: Obstacle[] = [
  // Open floor at the bottom, with two gaps up to the rest
  wall(T, 900, 220, T), wall(380, 900, 240, T), wall(760, 900, 220, T),
  // Left: corridor that gets narrower and narrower
  wall(110, 480, T, 420), wall(220, 640, T, 260), wall(110, 480, 170, T), wall(330, 400, T, 380),
  // Middle: slalom
  crate(440, 800), crate(560, 720), crate(440, 640), crate(560, 560), crate(440, 480),
  // Right: room with a door
  wall(680, 440, T, 180), wall(680, 720, T, 180), wall(680, 440, 200, T), beer(800, 640),
  // Top: long straight for speed, with a few big obstacles
  wall(T, 330, 160, T), beer(280, 220), beer(520, 120), beer(740, 230), wall(860, 330, 120, T),
  // Outer walls
  wall(0, 0, WORLD.w, T), wall(0, WORLD.h - T, WORLD.w, T), wall(0, 0, T, WORLD.h), wall(WORLD.w - T, 0, T, WORLD.h),
];

const px = (units: number) => Math.round(units / UNITS_PER_PIXEL);

export class TestRoom extends Phaser.Scene {
  private man: Body = { ...START, vx: 0, vy: 0, r: PLAYER_RADIUS };
  private balance = new Balance();
  private view!: PlayerView;
  private impactAt = -Infinity;
  private shake = 0;
  private lookX = 0;
  private lookY = 0;

  constructor() {
    super('test-room');
  }

  create(): void {
    const blocks = OBSTACLES.map((o) => ({ x: px(o.x), y: px(o.y), w: px(o.w), h: px(o.h), kind: o.kind }));
    const texture = this.textures.createCanvas('room', px(WORLD.w), px(WORLD.h))!;
    texture.context.putImageData(drawRoom(px(WORLD.w), px(WORLD.h), blocks).toImageData(), 0, 0);
    texture.refresh();
    this.add.image(0, 0, 'room').setOrigin(0);
    this.view = new PlayerView(this);
    this.cameras.main.setBackgroundColor('#2a2030');
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.1);
    const { man } = this;
    if (game.resetRequested) {
      game.resetRequested = false;
      Object.assign(man, START, { vx: 0, vy: 0 });
      this.balance = new Balance();
    }

    const wanted = game.input.update(dt);
    const { balance } = this;
    if (game.running) {
      const steps = Math.max(1, Math.ceil(dt / STEP));
      let impact = 0;
      let hitKind: BlockKind = 'wall';
      const speedBefore = Math.hypot(man.vx, man.vy);
      if (speedBefore > SKID_SPEED && man.vx * wanted.x + man.vy * wanted.y < 0) playSkid(speedBefore);
      for (let i = 0; i < steps; i++) {
        balance.update(man, wanted, tuning, dt / steps);
        moveAndCollide(man, OBSTACLES, tuning.bounce, dt / steps, (obstacle, force) => {
          if (force <= impact) return;
          impact = force;
          hitKind = obstacle.kind;
        });
      }
      if (!balance.stepping) this.onImpact(impact, hitKind);
      game.speed = Math.hypot(man.vx, man.vy);
      game.leaning = !balance.going && (wanted.x !== 0 || wanted.y !== 0);
      this.view.update(man, wanted, balance, dt);
    } else {
      this.view.update({ ...man, vx: 0, vy: 0 }, { x: 0, y: 0 }, balance, dt);
    }
    this.moveCamera(dt);
  }

  private onImpact(impact: number, kind: BlockKind): void {
    if (impact < SOFT_HIT) return;
    playHit(kind, impact);
    // Keep the real hit on show, not the small bounces right after it.
    if (impact > game.lastImpact || this.time.now - this.impactAt > 1000) {
      game.lastImpact = impact;
      this.impactAt = this.time.now;
    }
    const strength = Math.min(1, impact / 1000);
    this.view.bump(strength);
    if (impact < HARD_HIT) return;
    this.shake = Math.max(this.shake, strength);
    navigator.vibrate?.(Math.round(20 + 80 * strength));
  }

  /** Whole art pixels only. At high speed it looks ahead, so you can see what he is about to hit. */
  private moveCamera(dt: number): void {
    const { width, height } = this.scale;
    const follow = 1 - Math.exp(-dt * 5);
    const ahead = (velocity: number, limit: number) =>
      Math.max(-limit, Math.min(limit, game.running ? px(velocity * 0.18) : 0));
    this.lookX += (ahead(this.man.vx, width * 0.24) - this.lookX) * follow;
    this.lookY += (ahead(this.man.vy, height * 0.2) - this.lookY) * follow;

    this.shake = Math.max(0, this.shake - dt * 3.5);
    const jolt = () => Math.round((Math.random() * 2 - 1) * 7 * this.shake);

    const covered = Math.round(game.coveredBottom * height);
    const limit = (value: number, max: number) => Math.max(0, Math.min(Math.max(0, max), value));
    const x = this.view.x + Math.round(this.lookX) - Math.floor(width / 2);
    const y = this.view.y + Math.round(this.lookY) - Math.floor((height - covered) / 2);
    this.cameras.main.setScroll(
      limit(x, px(WORLD.w) - width) + jolt(),
      limit(y, px(WORLD.h) - height + covered) + jolt(),
    );
  }
}
