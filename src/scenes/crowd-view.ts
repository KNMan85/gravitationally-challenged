import type Phaser from 'phaser';
import { CAR_LOOKS, LOOKS, drawBubble, drawCar, drawCyclist, drawFallenBike, drawLight, drawLying, drawWalker } from '../art/people-art.ts';
import { UNITS_PER_PIXEL } from '../config.ts';
import { isGreen, place, type Crowd, type Vehicle, type Walker } from '../core/crowd.ts';
import type { Town } from '../levels/level.ts';
import { picture } from './canvas.ts';

const QUARTER = Math.PI / 2;
const px = (units: number) => Math.round(units / UNITS_PER_PIXEL);
const square = (angle: number) => Math.round(angle / QUARTER) * QUARTER;

/** Shows the traffic and the people. */
export class CrowdView {
  private scene: Phaser.Scene;
  private crowd: Crowd;
  private vehicles: { v: Vehicle; image: Phaser.GameObjects.Image; rider: Phaser.GameObjects.Image | null; bubble: Phaser.GameObjects.Image }[];
  private walkers: { w: Walker; image: Phaser.GameObjects.Image; bubble: Phaser.GameObjects.Image }[];
  private lights: { axis: 'x' | 'y'; image: Phaser.GameObjects.Image }[];

  constructor(scene: Phaser.Scene, crowd: Crowd, town: Town) {
    this.scene = scene;
    this.crowd = crowd;
    const angry = picture(scene, 'bubble-angry', () => drawBubble('#*!'));
    const hurt = picture(scene, 'bubble-hurt', () => drawBubble('OW!'));
    const hey = picture(scene, 'bubble-hey', () => drawBubble('HEY!'));
    const bubble = (key: string) => scene.add.image(0, 0, key).setDepth(15).setVisible(false);
    this.vehicles = crowd.vehicles.map((v) => ({
      v,
      image: scene.add.image(0, 0, this.vehicleKey(v)).setDepth(v.kind === 'car' ? 8 : 7),
      rider: v.kind === 'bike' ? scene.add.image(0, 0, this.lying('bike', v.look)).setDepth(7).setVisible(false) : null,
      bubble: bubble(angry),
    }));
    this.walkers = crowd.walkers.map((w) => ({
      w,
      image: scene.add.image(0, 0, this.walking(w)).setDepth(7),
      bubble: bubble(w.kind === 'muscle' ? hey : w.kind === 'old' ? hurt : angry),
    }));
    this.lights = town.lights.map((l) => ({
      axis: l.axis,
      image: scene.add.image(px(l.x), px(l.y), this.light(l.axis)).setDepth(12),
    }));
  }

  private vehicleKey(v: Vehicle): string {
    if (v.kind === 'car') {
      const n = v.look % CAR_LOOKS;
      return picture(this.scene, `car-${n}`, () => drawCar(n));
    }
    const n = v.look % LOOKS;
    return v.down > 0
      ? picture(this.scene, `bike-down-${n}`, () => drawFallenBike(n))
      : picture(this.scene, `bike-${n}`, () => drawCyclist(n));
  }

  private walking(w: Walker): string {
    const n = w.look % LOOKS;
    const frame = Math.floor(w.stride) % 4;
    return picture(this.scene, `walk-${w.kind}-${n}-${frame}`, () => drawWalker(w.kind, n, frame));
  }

  private lying(kind: Walker['kind'] | 'bike', look: number): string {
    const n = look % LOOKS;
    return picture(this.scene, `lying-${kind}-${n}`, () => drawLying(kind, n));
  }

  private light(axis: 'x' | 'y'): string {
    const green = isGreen(axis, this.crowd.time);
    return picture(this.scene, `light-${green}`, () => drawLight(green));
  }

  update(): void {
    for (const { v, image, rider, bubble } of this.vehicles) {
      const at = place(v);
      const down = v.down > 0;
      image.setTexture(this.vehicleKey(v)).setPosition(px(at.x), px(at.y)).setRotation(down ? 0 : square(at.angle));
      if (rider) {
        // He lands a bit in front of the bike.
        const ahead = 15;
        rider.setVisible(down).setPosition(px(at.x) + Math.round(Math.cos(at.angle) * ahead), px(at.y) + Math.round(Math.sin(at.angle) * ahead) + 9);
      }
      bubble.setVisible(v.shout > 0).setPosition(px(at.x) + 12, px(at.y) - 20);
    }
    for (const { w, image, bubble } of this.walkers) {
      const down = w.down > 0;
      image.setTexture(down ? this.lying(w.kind, w.look) : this.walking(w)).setPosition(px(w.x), px(w.y)).setRotation(square(w.facing));
      bubble.setVisible(w.shout > 0).setPosition(px(w.x) + 12, px(w.y) - 20);
    }
    for (const { axis, image } of this.lights) image.setTexture(this.light(axis));
  }
}
