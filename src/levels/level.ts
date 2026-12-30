import type { BlockKind, FloorKind } from '../art/room-art.ts';
import type { Lane, WalkerPlan } from '../core/crowd.ts';
import type { Hole, Slope } from '../core/holes.ts';
import type { Rect } from '../core/motion.ts';
import type { PropKind } from '../core/props.ts';
import type { Spot } from '../core/shopping.ts';
import type { RoomName } from '../core/trip.ts';
import type { Vec2 } from '../core/tilt.ts';

export interface Obstacle extends Rect { kind: BlockKind }
export interface Pickup { kind: 'food' | 'beer'; x: number; y: number }
export interface Sign { text: string; x: number; y: number; size: number; color: number }

export interface Place {
  /** Where he stands when he comes in here, and which way he faces in radians. */
  x: number;
  y: number;
  facing: number;
  /** Walk in here to go through the door. */
  door?: Rect;
  /** Or stand still here. */
  spot?: Spot;
}

/** Runs straight through town. `from` is the outer edge of the first pavement. */
export interface Road { axis: 'x' | 'y'; from: number }

export interface Town {
  roads: Road[];
  grass: Rect[];
  lanes: Lane[];
  walkers: WalkerPlan[];
  /** Traffic lights. `axis` says which traffic they are for. */
  lights: (Vec2 & { axis: 'x' | 'y' })[];
}

/** Everything in world units. */
export interface Level {
  name: RoomName;
  w: number;
  h: number;
  floor: FloorKind;
  places: Record<string, Place>;
  obstacles: Obstacle[];
  props: { kind: PropKind; x: number; y: number }[];
  pickups: Pickup[];
  /** Mats on the floor. */
  marks: Rect[];
  holes: Hole[];
  slopes: Slope[];
  signs: Sign[];
  town?: Town;
  /** Background sound. */
  ambience?: 'street' | 'store';
  shopping?: { items: Spot[]; checkout: Spot };
}

const T = 20;

export const block = (kind: BlockKind, x: number, y: number, w: number, h: number): Obstacle => ({ kind, x, y, w, h });

export const outerWalls = (w: number, h: number): Obstacle[] => [
  block('wall', 0, 0, w, T), block('wall', 0, h - T, w, T), block('wall', 0, 0, T, h), block('wall', w - T, 0, T, h),
];

export const UP = -Math.PI / 2;
export const DOWN = Math.PI / 2;
