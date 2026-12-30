import type { BlockKind, FloorKind } from '../art/room-art.ts';
import type { Rect } from '../core/motion.ts';
import type { PropKind } from '../core/props.ts';
import type { Spot } from '../core/shopping.ts';

export interface Obstacle extends Rect { kind: BlockKind }
export interface Pickup { kind: 'food' | 'beer'; x: number; y: number }

/** Everything in world units. */
export interface Level {
  name: string;
  w: number;
  h: number;
  start: { x: number; y: number };
  floor: FloorKind;
  obstacles: Obstacle[];
  props: { kind: PropKind; x: number; y: number }[];
  pickups: Pickup[];
  /** Mats and lines painted on the floor. */
  marks: Rect[];
  /** Leave out for a room without a task. */
  shopping?: { items: Spot[]; checkout: Spot };
}

const T = 20;

export const block = (kind: BlockKind, x: number, y: number, w: number, h: number): Obstacle => ({ kind, x, y, w, h });

export const outerWalls = (w: number, h: number): Obstacle[] => [
  block('wall', 0, 0, w, T), block('wall', 0, h - T, w, T), block('wall', 0, 0, T, h), block('wall', w - T, 0, T, h),
];
