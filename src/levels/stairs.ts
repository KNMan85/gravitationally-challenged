import type { Hole, Slope } from '../core/holes.ts';
import { DOWN, UP, block, outerWalls, type Level, type Obstacle } from './level.ts';

const W = 600;
const H = 1280;
/** A flight of stairs and the open drop between two flights. */
const BAND = 100;
/** Wide landing at each end, where he turns round. */
const TURN = 110;
const RAIL = 8;

/** The drops, from the top. `open` is where the railing is missing on the upper side. */
const DROPS = [
  { y: 190, side: 'left', open: [170, 290] },
  { y: 390, side: 'right', open: [300, 410] },
  { y: 590, side: 'left', open: null },
  { y: 790, side: 'right', open: [240, 360] },
  { y: 990, side: 'left', open: null },
] as const;

const rails: Obstacle[] = [];
const holes: Hole[] = [{ kind: 'shaft', x: 390, y: 20, w: 100, h: 84 }];
const slopes: Slope[] = [];

DROPS.forEach(({ y, side, open }, i) => {
  // The drop is closed at one end by the outer wall. At the other end is the way round.
  const x = side === 'left' ? 20 : 20 + TURN;
  const w = W - 40 - TURN;
  holes.push({ kind: 'gap', x, y, w, h: BAND, drop: BAND * 1.5 });
  const rail = (rx: number, ry: number, rw: number, rh: number) => rails.push(block('rail', rx, ry, rw, rh));
  if (open) {
    rail(x, y, open[0] - x, RAIL);
    rail(open[1], y, x + w - open[1], RAIL);
  } else rail(x, y, w, RAIL);
  rail(x, y + BAND - RAIL, w, RAIL);
  rail(side === 'left' ? x + w - RAIL : x, y, RAIL, BAND);
  // The flight below each drop, except the last one, which is the hall.
  if (i < DROPS.length - 1) {
    slopes.push({ x: 20 + TURN, y: y + BAND, w: W - 40 - 2 * TURN, h: BAND, downX: side === 'left' ? -1 : 1 });
  }
});

export const STAIRS: Level = {
  name: 'stairs',
  w: W,
  h: H,
  floor: 'concrete',
  places: {
    top: { x: 110, y: 90, facing: DOWN, door: { x: 70, y: 14, w: 80, h: 40 } },
    bottom: { x: 110, y: 1190, facing: UP, door: { x: 70, y: 1226, w: 80, h: 40 } },
  },
  obstacles: [...outerWalls(W, H), ...rails, block('door', 64, 0, 92, 20), block('door', 64, H - 20, 92, 20)],
  props: [
    { kind: 'plant', x: 250, y: 44 }, { kind: 'boxes', x: 556, y: 44 }, { kind: 'bottles', x: 44, y: 470 },
    { kind: 'trash', x: 556, y: 720 }, { kind: 'bottles', x: 44, y: 900 }, { kind: 'cans', x: 300, y: 1230 },
    { kind: 'cart', x: 420, y: 1200 }, { kind: 'plant', x: 550, y: 1230 },
  ],
  pickups: [{ kind: 'beer', x: 520, y: 640 }],
  marks: [{ x: 66, y: 24, w: 88, h: 34 }, { x: 66, y: 1222, w: 88, h: 34 }],
  holes,
  slopes,
  signs: [],
};
