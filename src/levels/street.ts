import type { Lane, WalkerKind, WalkerPlan } from '../core/crowd.ts';
import type { Hole } from '../core/holes.ts';
import { DOWN, UP, block, type Level, type Road } from './level.ts';

const W = 2200;
const H = 2400;

/** Across a street: pavement, cycle lane, two car lanes, cycle lane, pavement. */
export const STREET = { walk: 110, bike: 50, road: 180, width: 500 };
const NORTH = 400;
const MIDDLE = 850;
const SOUTH = 1600;
const ROADS: Road[] = [{ axis: 'x', from: NORTH }, { axis: 'x', from: SOUTH }, { axis: 'y', from: MIDDLE }];

/** Traffic keeps to the right. */
function lanesFor(road: Road): Lane[] {
  const { axis, from } = road;
  const length = axis === 'x' ? W : H;
  const crossings = ROADS.filter((r) => r.axis !== axis).map((r) => r.from);
  const lane = (kind: Lane['kind'], dir: 1 | -1, across: number, count: number): Lane => ({
    kind, axis, dir, at: from + across, length, count,
    stops: crossings.map((c) => (dir > 0 ? c - 12 : length - (c + STREET.width) - 12)),
  });
  // Going right on the page, the right-hand side is the lower one. Going down, it is the left one.
  const near: 1 | -1 = axis === 'x' ? -1 : 1;
  const far: 1 | -1 = near === 1 ? -1 : 1;
  return [lane('bike', near, 135, 3), lane('car', near, 205, 3), lane('car', far, 295, 3), lane('bike', far, 365, 3)];
}

const manhole = (x: number, y: number): Hole => ({ kind: 'manhole', x: x - 26, y: y - 26, w: 52, h: 52 });
const walkX = (kind: WalkerKind, y: number, from: number, to: number): WalkerPlan => ({ kind, a: { x: from, y }, b: { x: to, y } });
const walkY = (kind: WalkerKind, x: number, from: number, to: number): WalkerPlan => ({ kind, a: { x, y: from }, b: { x, y: to } });
const tree = (x: number, y: number) => block('tree', x, y, 60, 60);

const lights = [NORTH, SOUTH].flatMap((y) => [
  { axis: 'x' as const, x: MIDDLE - 14, y: y + 398 }, { axis: 'x' as const, x: MIDDLE + 514, y: y + 102 },
  { axis: 'y' as const, x: MIDDLE + 102, y: y - 14 }, { axis: 'y' as const, x: MIDDLE + 398, y: y + 514 },
]);

export const TOWN: Level = {
  name: 'street',
  w: W,
  h: H,
  floor: 'town',
  places: {
    home: { x: 250, y: 455, facing: DOWN, door: { x: 212, y: 390, w: 76, h: 38 } },
    shop: { x: 1840, y: 2045, facing: UP, door: { x: 1790, y: 2072, w: 100, h: 40 } },
  },
  obstacles: [
    // North side. His own house is the second one.
    block('house', 0, 0, 140, 400), block('house', 140, 0, 300, 400), block('house', 440, 0, 410, 400),
    block('house', 1350, 0, 330, 400), block('house', 1680, 0, 520, 400),
    // East, with an alley in the middle
    block('house', 1350, 900, 330, 380), block('house', 1350, 1280, 330, 320),
    block('house', 1790, 900, 410, 300), block('house', 1790, 1200, 410, 400),
    // South side, with the supermarket
    block('house', 0, 2100, 360, 300), block('house', 360, 2100, 490, 300),
    block('house', 1350, 2100, 200, 300), block('market', 1550, 2100, 580, 300), block('house', 2130, 2100, 70, 300),
    block('door', 204, 384, 92, 16), block('door', 1780, 2100, 120, 16),
    // Park
    tree(60, 960), tree(260, 1000), tree(520, 950), tree(720, 1010), tree(90, 1220), tree(700, 1240),
    tree(200, 1460), tree(420, 1500), tree(640, 1450), tree(40, 1500),
    block('fountain', 360, 1190, 130, 130), block('bench', 300, 1130, 90, 26), block('bench', 470, 1360, 90, 26),
    // Food stand
    block('stand', 1420, 806, 110, 60),
    // The end of the world
    ...([[-40, 0, 40, H], [W, 0, 40, H], [0, -40, W, 40], [0, H, W, 40]] as const).map(([x, y, w, h]) => block('edge', x, y, w, h)),
  ],
  props: [
    { kind: 'trash', x: 340, y: 422 }, { kind: 'trash', x: 640, y: 422 }, { kind: 'cone', x: 575, y: 440 },
    { kind: 'plant', x: 180, y: 420 }, { kind: 'plant', x: 316, y: 494 }, { kind: 'cone', x: 575, y: 494 },
    { kind: 'trash', x: 760, y: 880 }, { kind: 'trash', x: 1600, y: 422 }, { kind: 'sign', x: 1560, y: 830 },
    { kind: 'boxes', x: 1392, y: 880 }, { kind: 'trash', x: 1330, y: 960 }, { kind: 'trash', x: 1330, y: 1010 },
    { kind: 'fruit', x: 1330, y: 1420 }, { kind: 'fruit', x: 1330, y: 1460 }, { kind: 'boxes', x: 1328, y: 1500 },
    { kind: 'trash', x: 870, y: 1100 }, { kind: 'cone', x: 948, y: 1390 }, { kind: 'plant', x: 872, y: 1560 },
    { kind: 'boxes', x: 1700, y: 1060 }, { kind: 'trash', x: 1770, y: 1180 }, { kind: 'bottles', x: 1700, y: 1430 },
    { kind: 'trash', x: 1480, y: 1625 }, { kind: 'trash', x: 1940, y: 1625 }, { kind: 'cone', x: 1540, y: 2010 },
    { kind: 'cart', x: 1960, y: 2070 }, { kind: 'cart', x: 2004, y: 2070 }, { kind: 'cart', x: 2048, y: 2070 },
    { kind: 'plant', x: 1758, y: 2080 }, { kind: 'plant', x: 1922, y: 2080 }, { kind: 'sign', x: 1690, y: 2070 },
    { kind: 'trash', x: 500, y: 2076 }, { kind: 'bottles', x: 330, y: 1560 }, { kind: 'bottles', x: 580, y: 1300 },
  ],
  pickups: [
    { kind: 'beer', x: 800, y: 470 }, { kind: 'food', x: 1600, y: 850 }, { kind: 'beer', x: 1735, y: 1250 },
    { kind: 'beer', x: 350, y: 1390 }, { kind: 'food', x: 610, y: 1120 }, { kind: 'food', x: 905, y: 1240 },
    { kind: 'beer', x: 1400, y: 2040 }, { kind: 'food', x: 2100, y: 1650 },
  ],
  marks: [{ x: 206, y: 402, w: 88, h: 30 }, { x: 1782, y: 2066, w: 116, h: 32 }],
  holes: [
    manhole(520, 476), manhole(200, 846), manhole(1296, 1130), manhole(908, 1440),
    manhole(1714, 1330), manhole(1600, 1660), manhole(1600, 2040),
  ],
  slopes: [],
  signs: [
    { text: 'HOME', x: 172, y: 290, size: 5, color: 0xf6f1e0 },
    { text: 'MARKET', x: 1620, y: 2200, size: 8, color: 0xf6f1e0 },
  ],
  town: {
    roads: ROADS,
    grass: [{ x: 0, y: 900, w: 850, h: 700 }],
    lanes: ROADS.flatMap(lanesFor),
    lights,
    walkers: [
      walkX('adult', 432, 40, 800), walkX('old', 490, 600, 820), walkX('stroller', 846, 300, 800), walkX('adult', 820, 260, 820),
      walkX('adult', 440, 1380, 2160), walkX('muscle', 480, 1500, 2100), walkX('old', 880, 1580, 2100), walkX('adult', 826, 1600, 2160),
      walkY('adult', 880, 930, 1380), walkY('stroller', 925, 960, 1360), walkY('muscle', 1270, 1180, 1560), walkY('adult', 1310, 1180, 1400),
      walkX('old', 1640, 100, 700), walkX('adult', 1680, 60, 820), walkX('adult', 1636, 1660, 2160), walkX('stroller', 1680, 1690, 2100),
      walkX('muscle', 2020, 1660, 2120), walkX('adult', 2060, 1390, 1560), walkX('old', 2010, 1400, 1520), walkX('adult', 2030, 100, 820),
      walkX('adult', 1160, 520, 800), walkX('old', 1400, 100, 400), walkX('muscle', 1420, 560, 800), walkY('adult', 1750, 960, 1240),
    ],
  },
  ambience: 'street',
};
