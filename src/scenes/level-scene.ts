import Phaser from 'phaser';
import { PixelBuffer } from '../art/pixel-buffer.ts';
import { drawRoom, type BlockKind } from '../art/room-art.ts';
import { ICONS, PIECE, STANDING, drawArrow, drawRing } from '../art/things-art.ts';
import { playFainted, playHealed, playHit, playPaid, playPicked, playSkid, playTopple } from '../audio/man-sounds.ts';
import { PLAYER_RADIUS, RULES, UNITS_PER_PIXEL, tuning } from '../config.ts';
import { Balance } from '../core/balance.ts';
import { Health, damageFor } from '../core/health.ts';
import { moveAndCollide, type Body } from '../core/motion.ts';
import { PROPS, PropWorld, type Piece, type Prop, type PropHit } from '../core/props.ts';
import { Shopping, starsFor, type Errand } from '../core/shopping.ts';
import { game } from '../game-state.ts';
import type { Level, Pickup } from '../levels/level.ts';
import { SUPERMARKET } from '../levels/supermarket.ts';
import { TEST_ROOM } from '../levels/test-room.ts';
import { freshCanvas, paint, picture } from './canvas.ts';
import { PlayerView } from './player-view.ts';

/** Short enough that he cannot fly through a wall. */
const STEP = 1 / 240;
/** World units per second. Softer hits are just leaning against the wall. */
const SOFT_HIT = 60;
const HARD_HIT = 250;
/** Turning round faster than this makes his shoes squeal. */
const SKID_SPEED = 650;
const ARROW_SIZE = 18;

const px = (units: number) => Math.round(units / UNITS_PER_PIXEL);

interface RingView {
  errand: Errand;
  pixels: PixelBuffer;
  texture: Phaser.Textures.CanvasTexture;
  ring: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
}

export class LevelScene extends Phaser.Scene {
  private level!: Level;
  private man!: Body;
  private balance!: Balance;
  private view!: PlayerView;
  private world!: PropWorld;
  private health!: Health;
  private shopping!: Shopping | null;
  private propImages!: Map<Prop, Phaser.GameObjects.Image>;
  private pieceImages!: Map<Piece, Phaser.GameObjects.Image>;
  private pickups!: { pickup: Pickup; image: Phaser.GameObjects.Image }[];
  private rings!: RingView[];
  private arrow!: Phaser.GameObjects.Image;
  private arrowTexture!: Phaser.Textures.CanvasTexture;
  private arrowPixels = new PixelBuffer(ARROW_SIZE, ARROW_SIZE);
  private clock = 0;
  private started = false;
  private over = false;
  private impactAt = -Infinity;
  private shake = 0;
  private lookX = 0;
  private lookY = 0;

  constructor() {
    super('level');
  }

  /** Also runs every time a round starts over. */
  create(): void {
    const level = game.room === 'supermarket' ? SUPERMARKET : TEST_ROOM;
    this.level = level;
    this.man = { ...level.start, vx: 0, vy: 0, r: PLAYER_RADIUS };
    this.balance = new Balance();
    this.health = new Health();
    this.world = new PropWorld(level.props);
    this.shopping = level.shopping ? new Shopping(level.shopping.items, level.shopping.checkout) : null;
    game.round = this.shopping ? { shopping: this.shopping, health: this.health } : null;
    game.lastImpact = 0;
    this.clock = this.shake = this.lookX = this.lookY = 0;
    this.started = this.over = false;

    this.cameras.main.setBackgroundColor('#2a2030');
    const scaled = level.obstacles.map((o) => ({ x: px(o.x), y: px(o.y), w: px(o.w), h: px(o.h), kind: o.kind }));
    const marks = level.marks.map((m) => ({ x: px(m.x), y: px(m.y), w: px(m.w), h: px(m.h) }));
    this.add.image(0, 0, picture(this, `room-${level.name}`, () =>
      drawRoom(px(level.w), px(level.h), level.floor, scaled, marks))).setOrigin(0);

    this.rings = this.shopping ? [...this.shopping.list, this.shopping.checkout].map((e) => this.makeRing(e)) : [];
    this.propImages = new Map(this.world.props.map((prop) => [
      prop,
      this.add.image(px(prop.x), px(prop.y), picture(this, `prop-${prop.kind}`, STANDING[prop.kind])).setDepth(5),
    ]));
    this.pieceImages = new Map();
    this.pickups = level.pickups.map((pickup) => ({
      pickup,
      image: this.add.image(px(pickup.x), px(pickup.y), picture(this, `icon-${pickup.kind}`, ICONS[pickup.kind]!)).setDepth(6),
    }));
    this.arrowTexture = freshCanvas(this, 'arrow', ARROW_SIZE, ARROW_SIZE);
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(20).setVisible(false);
    this.view = new PlayerView(this);
  }

  override update(_time: number, deltaMs: number): void {
    if (game.resetRequested) {
      game.resetRequested = false;
      this.scene.restart();
      return;
    }
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.clock += dt;
    const { man, balance } = this;
    const wanted = game.input.update(dt);
    if (game.running && !this.over) {
      this.started ||= wanted.x !== 0 || wanted.y !== 0;
      this.moveMan(wanted, dt);
      this.movePieces(dt);
      this.health.update(dt);
      this.takePickups();
      this.shop(dt);
      game.speed = Math.hypot(man.vx, man.vy);
      game.leaning = !balance.going && (wanted.x !== 0 || wanted.y !== 0);
      this.view.update(man, wanted, balance, dt);
      if (this.health.value <= 0) this.end(false);
    } else {
      this.view.update({ ...man, vx: 0, vy: 0 }, { x: 0, y: 0 }, balance, dt);
    }
    this.drawTargets();
    this.moveCamera(dt);
  }

  private moveMan(wanted: { x: number; y: number }, dt: number): void {
    const { man, balance, level } = this;
    const speedBefore = Math.hypot(man.vx, man.vy);
    if (speedBefore > SKID_SPEED && man.vx * wanted.x + man.vy * wanted.y < 0) playSkid(speedBefore);

    const calm = this.shopping?.active ? RULES.spotStagger : 1;
    const now = { ...tuning, staggerRadius: tuning.staggerRadius * calm };
    const steps = Math.max(1, Math.ceil(dt / STEP));
    let impact = 0;
    let hitKind: BlockKind = 'wall';
    for (let i = 0; i < steps; i++) {
      balance.update(man, wanted, now, dt / steps);
      moveAndCollide(man, level.obstacles, tuning.bounce, dt / steps, (obstacle, force) => {
        if (force <= impact) return;
        impact = force;
        hitKind = obstacle.kind;
      });
      for (const hit of this.world.collide(man)) this.onTopple(hit, true);
    }
    if (!balance.stepping) this.onImpact(impact, hitKind);
  }

  private onImpact(impact: number, kind: BlockKind): void {
    if (impact < SOFT_HIT) return;
    this.balance.bumped(this.man);
    playHit(kind, impact);
    // Keep the real hit on show, not the small bounces right after it.
    if (impact > game.lastImpact || this.clock - this.impactAt > 1) {
      game.lastImpact = impact;
      this.impactAt = this.clock;
    }
    if (this.shopping) this.health.hurt(damageFor(impact, RULES.wallDamage));
    const strength = Math.min(1, impact / 1000);
    this.view.bump(strength);
    if (impact < HARD_HIT) return;
    this.shake = Math.max(this.shake, strength);
    navigator.vibrate?.(Math.round(20 + 80 * strength));
  }

  private onTopple(hit: PropHit, byHim: boolean): void {
    playTopple(PROPS[hit.prop.kind].sound, hit.speed, byHim);
    this.propImages.get(hit.prop)?.destroy();
    this.propImages.delete(hit.prop);
    hit.pieces.forEach((piece, i) => {
      const variant = i % 6;
      const key = picture(this, `piece-${piece.kind}-${variant}`, () => PIECE[piece.kind](variant));
      this.pieceImages.set(piece, this.add.image(px(piece.x), px(piece.y), key).setDepth(4));
    });
    if (!byHim) return;
    this.health.hurt(damageFor(hit.speed, RULES.propDamage));
    this.view.bump(0.3);
    this.shake = Math.max(this.shake, 0.2 * Math.min(1, hit.speed / 700));
  }

  private movePieces(dt: number): void {
    for (const hit of this.world.update(this.level.obstacles, dt)) this.onTopple(hit, false);
    const slice = Math.PI / 8;
    for (const [piece, image] of this.pieceImages) {
      if (!piece.moving) continue;
      image.setPosition(px(piece.x), px(piece.y)).setRotation(Math.round(piece.angle / slice) * slice);
    }
  }

  private takePickups(): void {
    this.pickups = this.pickups.filter(({ pickup, image }) => {
      image.setY(px(pickup.y) + Math.round(Math.sin(this.clock * 4) * 1.4));
      // Not hurt? Then it stays for later.
      if (this.health.value >= RULES.health) return true;
      if (Math.hypot(pickup.x - this.man.x, pickup.y - this.man.y) > PLAYER_RADIUS + 16) return true;
      this.health.heal(pickup.kind === 'beer' ? RULES.beerHeals : RULES.foodHeals);
      playHealed();
      image.destroy();
      return false;
    });
  }

  private shop(dt: number): void {
    const { shopping, man, balance } = this;
    if (!shopping) return;
    if (this.started) shopping.time += dt;
    const still = !balance.going && Math.hypot(man.vx, man.vy) < 100;
    const done = shopping.update(man.x, man.y, still, dt);
    if (!done) return;
    navigator.vibrate?.(30);
    if (shopping.finished) this.end(true);
    else playPicked();
  }

  private end(won: boolean): void {
    this.over = true;
    if (won) playPaid();
    else playFainted();
    const seconds = this.shopping?.time ?? 0;
    const damage = this.health.taken;
    game.onResult({ won, seconds, damage, stars: won ? starsFor(seconds, damage) : 0 });
  }

  private makeRing(errand: Errand): RingView {
    const size = px(RULES.spotRadius) * 2 + 2;
    const key = `ring-${errand.id}`;
    return {
      errand,
      pixels: new PixelBuffer(size, size),
      texture: freshCanvas(this, key, size, size),
      ring: this.add.image(px(errand.x), px(errand.y), key).setDepth(2),
      icon: this.add.image(px(errand.x), px(errand.y), picture(this, `icon-${errand.id}`, ICONS[errand.id]!)).setDepth(6),
    };
  }

  private drawTargets(): void {
    const targets = this.shopping?.targets ?? [];
    const turn = Math.floor(this.clock * 8) / 16;
    for (const view of this.rings) {
      const visible = targets.includes(view.errand);
      view.ring.setVisible(visible);
      view.icon.setVisible(visible);
      if (!visible) continue;
      drawRing(view.pixels, px(RULES.spotRadius), view.errand.progress, turn);
      paint(view.texture, view.pixels);
      // Hops up over his head while he stands there, so it is not hidden.
      const lift = view.errand === this.shopping?.active ? 22 : 0;
      view.icon.setY(px(view.errand.y) - lift + Math.round(Math.sin(this.clock * 4) * 1.4));
    }

    let nearest: Errand | null = null;
    let distance = Infinity;
    for (const target of targets) {
      const d = Math.hypot(target.x - this.man.x, target.y - this.man.y);
      if (d < distance) [nearest, distance] = [target, d];
    }
    const show = nearest !== null && distance > 170 && !this.over;
    this.arrow.setVisible(show);
    if (!show || !nearest) return;
    const angle = Math.atan2(nearest.y - this.man.y, nearest.x - this.man.x);
    drawArrow(this.arrowPixels, angle);
    paint(this.arrowTexture, this.arrowPixels);
    const out = 34 + Math.round(Math.sin(this.clock * 6) * 1.5);
    this.arrow.setPosition(this.view.x + Math.round(Math.cos(angle) * out), this.view.y + Math.round(Math.sin(angle) * out));
  }

  /** Whole art pixels only. At high speed it looks ahead, so you can see what he is about to hit. */
  private moveCamera(dt: number): void {
    const { width, height } = this.scale;
    const follow = 1 - Math.exp(-dt * 5);
    const ahead = (velocity: number, limit: number) =>
      Math.max(-limit, Math.min(limit, game.running && !this.over ? px(velocity * 0.18) : 0));
    this.lookX += (ahead(this.man.vx, width * 0.24) - this.lookX) * follow;
    this.lookY += (ahead(this.man.vy, height * 0.2) - this.lookY) * follow;

    this.shake = Math.max(0, this.shake - dt * 3.5);
    const jolt = () => Math.round((Math.random() * 2 - 1) * 7 * this.shake);

    const covered = Math.round(game.coveredBottom * height);
    const limit = (value: number, max: number) => Math.max(0, Math.min(Math.max(0, max), value));
    const x = this.view.x + Math.round(this.lookX) - Math.floor(width / 2);
    const y = this.view.y + Math.round(this.lookY) - Math.floor((height - covered) / 2);
    this.cameras.main.setScroll(
      limit(x, px(this.level.w) - width) + jolt(),
      limit(y, px(this.level.h) - height + covered) + jolt(),
    );
  }
}
