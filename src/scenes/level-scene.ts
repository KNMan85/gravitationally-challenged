import Phaser from 'phaser';
import { PixelBuffer } from '../art/pixel-buffer.ts';
import { drawRoom, type BlockKind } from '../art/room-art.ts';
import { ICONS, PIECE, STANDING, drawArrow, drawRing } from '../art/things-art.ts';
import {
  playBell, playCrowdHit, playDoor, playFainted, playFalling, playHealed, playHit, playHonk, playLanded, playPaid, playPicked,
  playSkid, playTopple,
} from '../audio/man-sounds.ts';
import { sound } from '../audio/sound.ts';
import { PLAYER_RADIUS, RULES, UNITS_PER_PIXEL, tuning } from '../config.ts';
import { Balance } from '../core/balance.ts';
import { Crowd, crowdDamage, place as whereIs, type CrowdHit } from '../core/crowd.ts';
import { damageFor } from '../core/health.ts';
import { holeUnder, slide, type Hole } from '../core/holes.ts';
import { moveAndCollide, type Body } from '../core/motion.ts';
import { PROPS, PropWorld, type Piece, type Prop, type PropHit } from '../core/props.ts';
import { Ground, distanceTo, type Route } from '../core/route.ts';
import { Shopping, starsFor, type Errand } from '../core/shopping.ts';
import type { Vec2 } from '../core/tilt.ts';
import { Trip } from '../core/trip.ts';
import { game } from '../game-state.ts';
import type { Level, Pickup, Place } from '../levels/level.ts';
import { LEVELS } from '../levels/levels.ts';
import { clock } from '../ui/hud.ts';
import { freshCanvas, paint, picture } from './canvas.ts';
import { CrowdView } from './crowd-view.ts';
import { PlayerView } from './player-view.ts';

/** Short enough that he cannot fly through a wall. */
const STEP = 1 / 240;
/** World units per second. Softer hits are just leaning against the wall. */
const SOFT_HIT = 60;
const HARD_HIT = 250;
/** Turning round faster than this makes his shoes squeal. */
const SKID_SPEED = 650;
const ARROW_SIZE = 18;
/** The camera may show this much above the room, so the shopping list does not cover him. In art pixels. */
const HEADROOM = 70;
const FALL_SECONDS = 0.8;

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
  private crowd!: Crowd;
  private crowdView!: CrowdView | null;
  private ground!: Ground;
  private routes = new Map<object, Route>();
  /** The door or the spot he has to reach. */
  private goal!: Place | null;
  private falling!: { hole: Hole; time: number } | null;
  private shopping!: Shopping | null;
  private propImages!: Map<Prop, Phaser.GameObjects.Image>;
  private pieceImages!: Map<Piece, Phaser.GameObjects.Image>;
  private pickups!: { pickup: Pickup; image: Phaser.GameObjects.Image }[];
  private rings!: RingView[];
  private arrow!: Phaser.GameObjects.Image;
  private arrowTexture!: Phaser.Textures.CanvasTexture;
  private arrowPixels = new PixelBuffer(ARROW_SIZE, ARROW_SIZE);
  private arrived = false;
  private exitAngle = 0;
  private doorMiddle: Vec2 & { of?: Place } = { x: 0, y: 0 };
  private arrowAngle = 0;
  private clock = 0;
  private over = false;
  private impactAt = -Infinity;
  private shake = 0;
  private lookX = 0;
  private lookY = 0;

  constructor() {
    super('level');
  }

  /** Also runs every time he goes through a door or starts over. */
  create(): void {
    const { stage } = game.trip;
    const level = LEVELS[game.testing ? 'test-room' : stage.room];
    const place = level.places[game.testing ? 'start' : stage.from]!;
    this.level = level;
    this.goal = game.testing ? null : level.places[stage.to]!;
    this.man = { x: place.x, y: place.y, vx: 0, vy: 0, r: PLAYER_RADIUS };
    this.balance = new Balance();
    this.balance.facing = place.facing;
    this.world = new PropWorld(level.props);
    this.crowd = new Crowd(level.town?.lanes ?? [], level.town?.walkers ?? []);
    this.ground = new Ground(level.w, level.h, [...level.obstacles, ...level.holes], PLAYER_RADIUS + 5);
    this.routes.clear();
    const spot = this.goal?.spot;
    this.shopping = game.testing ? null
      : level.shopping ? new Shopping(level.shopping.items, level.shopping.checkout)
        : spot ? new Shopping([], spot) : null;
    game.lastImpact = 0;
    this.clock = this.shake = this.lookX = this.lookY = 0;
    this.over = false;
    this.falling = null;

    this.cameras.main.setBackgroundColor('#2a2030');
    this.cameras.main.fadeIn(250, 42, 32, 48);
    this.add.image(0, 0, picture(this, `room-${level.name}`, () => drawRoom(level))).setOrigin(0);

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
    this.crowdView = level.town ? new CrowdView(this, this.crowd, level.town) : null;
    this.arrowTexture = freshCanvas(this, 'arrow', ARROW_SIZE, ARROW_SIZE);
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(20).setVisible(false);
    this.view = new PlayerView(this);
    this.view.bag = !game.testing && stage.bag === true;
    this.updateTasks();
    if (game.running) this.arrive();
    this.drawAhead();
  }

  /** The town is a big picture, so it is drawn while the start screen is up. */
  private drawAhead(): void {
    const missing = Object.values(LEVELS).find((l) => !this.textures.exists(`room-${l.name}`));
    if (!missing || game.running) return;
    window.setTimeout(() => {
      if (game.running) return;
      picture(this, `room-${missing.name}`, () => drawRoom(missing));
      this.drawAhead();
    }, 60);
  }

  private arrive(): void {
    this.arrived = true;
    sound.ambience(this.level.ambience ?? null);
    const { hint } = game.trip.stage;
    if (hint && !game.testing) game.onHint(hint);
  }

  private handleRequest(): boolean {
    const { request } = game;
    if (!request) return false;
    game.request = null;
    if (request === 'trip') {
      game.trip = new Trip();
      game.testing = false;
    } else if (request === 'room') game.trip.retry();
    else if (game.testing) {
      game.testing = false;
      game.trip = new Trip();
    } else if (game.trip.last) game.testing = true;
    else game.trip.advance();
    this.arrived = false;
    this.scene.restart();
    return true;
  }

  override update(_time: number, deltaMs: number): void {
    if (this.handleRequest()) return;
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.clock += dt;
    const { man, balance } = this;
    const wanted = game.input.update(dt);
    if (game.running && !this.over) {
      if (!this.arrived) this.arrive();
      const moving = wanted.x !== 0 || wanted.y !== 0;
      if (moving || game.trip.time > 0) {
        game.trip.time += dt;
        if (!game.testing) game.trip.health.drip(tuning.drain * dt);
      }
      for (const v of this.crowd.update(man, this.level.obstacles, dt)) {
        const loud = Math.max(0.2, 1 - Math.hypot(whereIs(v).x - man.x, whereIs(v).y - man.y) / 400);
        if (v.kind === 'car') playHonk(loud);
        else playBell(loud);
      }
      if (this.falling) this.fall(dt);
      else this.moveMan(wanted, dt);
      this.movePieces(dt);
      game.trip.health.update(dt);
      if (!this.falling) {
        this.takePickups();
        this.shop(dt);
        this.checkDoor();
      }
      game.speed = Math.hypot(man.vx, man.vy);
      game.leaning = !balance.going && moving;
      this.view.update(man, wanted, balance, dt);
      if (game.trip.health.value <= 0 && !this.over) this.lose('He passed out', 'Too many hard knocks or too little beer. Food helps too.');
    } else {
      this.view.update({ ...man, vx: 0, vy: 0 }, { x: 0, y: 0 }, balance, dt);
    }
    this.crowdView?.update();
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
      slide(man, balance.going ? level.slopes : [], dt / steps);
      for (const hit of this.world.collide(man)) this.onTopple(hit, true);
      for (const hit of this.crowd.collide(man)) this.onCrowdHit(hit);
      const hole = holeUnder(level.holes, man.x, man.y);
      if (hole && !(hole.kind === 'manhole' && Math.hypot(man.vx, man.vy) > RULES.leapSpeed)) {
        this.falling = { hole, time: 0 };
        playFalling();
        return;
      }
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
    this.hurt(damageFor(impact, RULES.wallDamage));
    const strength = Math.min(1, impact / 1000);
    this.view.bump(strength);
    if (impact < HARD_HIT) return;
    this.shake = Math.max(this.shake, strength);
    navigator.vibrate?.(Math.round(20 + 80 * strength));
  }

  private hurt(damage: number): void {
    if (!game.testing) game.trip.health.hurt(damage);
  }

  private onCrowdHit(hit: CrowdHit): void {
    playCrowdHit(hit);
    this.balance.thrown(this.man);
    this.hurt(crowdDamage(hit));
    const strength = Math.min(1, hit.impact / 700);
    this.view.bump(strength);
    this.shake = Math.max(this.shake, strength * (hit.who === 'car' ? 1 : 0.4));
    if (hit.who === 'car') navigator.vibrate?.(120);
  }

  /** Down the hole. What happens next depends on where he lands. */
  private fall(dt: number): void {
    const { man, falling } = this;
    if (!falling) return;
    const { hole } = falling;
    falling.time += dt;
    const pull = 1 - Math.exp(-dt * 8);
    if (hole.kind === 'manhole' || hole.kind === 'shaft') {
      man.x += (hole.x + hole.w / 2 - man.x) * pull;
      man.y += (hole.y + hole.h / 2 - man.y) * pull;
    } else man.y += (hole.y + 40 - man.y) * pull;
    const speed = { x: man.vx, y: man.vy };
    man.vx = man.vy = 0;
    this.view.fall(Math.min(1, falling.time / FALL_SECONDS));
    // He needs a moment to climb out of a manhole.
    const wait = hole.kind === 'manhole' ? FALL_SECONDS + 0.7 : FALL_SECONDS;
    if (falling.time < wait) {
      if (falling.time <= dt) this.exitAngle = Math.atan2(-speed.y, -speed.x);
      return;
    }
    playLanded();
    this.shake = 1;
    navigator.vibrate?.(150);
    if (hole.kind === 'shaft') {
      this.lose('He took the elevator', 'There was no elevator.');
      return;
    }
    this.falling = null;
    if (hole.kind === 'gap') {
      man.y = hole.y + hole.drop!;
      this.hurt(RULES.gapDamage);
    } else {
      this.hurt(RULES.manholeDamage);
      const out = this.climbOut(hole);
      man.x = out.x;
      man.y = out.y;
    }
    const { facing } = this.balance;
    this.balance = new Balance();
    this.balance.facing = facing;
    this.view.fall(0);
  }

  /** Up on the side he came from, if there is room there. */
  private climbOut(hole: Hole): Vec2 {
    const reach = hole.w / 2 + PLAYER_RADIUS + 12;
    const middle = { x: hole.x + hole.w / 2, y: hole.y + hole.h / 2 };
    let best = middle;
    for (let i = 0; i < 16; i++) {
      const turn = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 8);
      const spot = { x: middle.x + Math.cos(this.exitAngle + turn) * reach, y: middle.y + Math.sin(this.exitAngle + turn) * reach };
      const blocked = this.level.obstacles.some((o) => distanceTo(o, spot.x, spot.y) < PLAYER_RADIUS + 2);
      if (!blocked) return spot;
      if (i === 0) best = spot;
    }
    return best;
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
    this.hurt(damageFor(hit.speed, RULES.propDamage));
    this.view.bump(0.3);
    this.shake = Math.max(this.shake, 0.2 * Math.min(1, hit.speed / 700));
  }

  private movePieces(dt: number): void {
    for (const hit of this.world.update(this.level.obstacles, dt)) this.onTopple(hit, false);
    const slice = Math.PI / 8;
    for (const [piece, image] of this.pieceImages) {
      if (!piece.moving) continue;
      if (this.level.holes.length > 0 && holeUnder(this.level.holes, piece.x, piece.y)) {
        piece.moving = false;
        image.destroy();
        this.pieceImages.delete(piece);
        continue;
      }
      image.setPosition(px(piece.x), px(piece.y)).setRotation(Math.round(piece.angle / slice) * slice);
    }
  }

  private takePickups(): void {
    this.pickups = this.pickups.filter(({ pickup, image }) => {
      image.setY(px(pickup.y) + Math.round(Math.sin(this.clock * 4) * 1.4));
      // Not hurt? Then it stays for later.
      const { health } = game.trip;
      if (health.value > RULES.health - RULES.thirstyAt) return true;
      if (Math.hypot(pickup.x - this.man.x, pickup.y - this.man.y) > PLAYER_RADIUS + 16) return true;
      health.heal(pickup.kind === 'beer' ? RULES.beerHeals : RULES.foodHeals);
      playHealed();
      image.destroy();
      return false;
    });
  }

  private shop(dt: number): void {
    const { shopping, man, balance } = this;
    if (!shopping || shopping.finished) return;
    const still = !balance.going && Math.hypot(man.vx, man.vy) < 100;
    const done = shopping.update(man.x, man.y, still, dt);
    if (!done) return;
    navigator.vibrate?.(30);
    this.updateTasks();
    if (!shopping.finished) {
      playPicked();
      return;
    }
    playPaid();
    if (game.trip.last) this.win();
    else this.view.bag = true;
  }

  /** The door only opens when he is done in here. */
  private get openDoor(): Place | null {
    return this.goal?.door && (!this.shopping || this.shopping.finished) ? this.goal : null;
  }

  private checkDoor(): void {
    const door = this.openDoor?.door;
    if (!door || distanceTo(door, this.man.x, this.man.y) > 0) return;
    this.over = true;
    playDoor();
    game.request = 'skip';
  }

  private updateTasks(): void {
    if (game.testing) {
      game.tasks = null;
      return;
    }
    const { shopping } = this;
    const { task } = game.trip.stage;
    game.tasks = [];
    if (shopping && shopping.list.length > 0) {
      game.tasks.push(...shopping.list.map((e) => ({ text: e.label, state: e.done ? 'done' as const : '' as const })));
      if (shopping.readyToPay) game.tasks.push({ text: shopping.checkout.label, state: shopping.finished ? 'done' : 'now' });
    }
    if (this.openDoor || (shopping && shopping.list.length === 0)) {
      if (shopping?.finished && shopping.list.length > 0) game.tasks = [];
      game.tasks.push({ text: task, state: 'now' });
    }
  }

  private lose(title: string, text: string): void {
    this.over = true;
    playFainted();
    game.onResult({ won: false, title, text, stars: 0 });
  }

  private win(): void {
    this.over = true;
    const { time, health } = game.trip;
    game.onResult({
      won: true, title: 'Home sweet home!', stars: starsFor(time, health.taken),
      text: `Time ${clock(time)}\nDamage ${Math.round(health.taken)}`,
    });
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

  private routeTo(target: Vec2): Route {
    let route = this.routes.get(target);
    if (!route) this.routes.set(target, (route = this.ground.routeTo(target)));
    return route;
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

    // The arrow follows the way round walls and holes, not the straight line.
    const place = this.openDoor;
    if (place?.door && this.doorMiddle.of !== place) {
      const { door } = place;
      this.doorMiddle = { x: door.x + door.w / 2, y: door.y + door.h / 2, of: place };
    }
    const goals: Vec2[] = place ? [this.doorMiddle] : targets;
    let nearest: Vec2 | null = null;
    let distance = Infinity;
    for (const goal of goals) {
      const d = this.routeTo(goal).distance(this.man.x, this.man.y);
      if (d < distance) [nearest, distance] = [goal, d];
    }
    const show = nearest !== null && distance > (place ? 60 : 170) && !this.over && !this.falling;
    this.arrow.setVisible(show);
    if (!show || !nearest) return;
    const way = this.routeTo(nearest).ahead(this.man.x, this.man.y, 6) ?? nearest;
    const wanted = Math.atan2(way.y - this.man.y, way.x - this.man.x);
    this.arrowAngle += Math.atan2(Math.sin(wanted - this.arrowAngle), Math.cos(wanted - this.arrowAngle)) * 0.15;
    const angle = this.arrowAngle;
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
    // A room smaller than the screen sits in the middle.
    const limit = (value: number, max: number, min = 0) => (max < 0 ? Math.round(max / 2) : Math.max(min, Math.min(max, value)));
    const x = this.view.x + Math.round(this.lookX) - Math.floor(width / 2);
    const y = this.view.y + Math.round(this.lookY) - Math.floor((height - covered) / 2);
    this.cameras.main.setScroll(
      limit(x, px(this.level.w) - width) + jolt(),
      limit(y, px(this.level.h) - height + covered, -HEADROOM) + jolt(),
    );
  }
}
