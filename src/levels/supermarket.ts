import { UP, block, outerWalls, type Level } from './level.ts';

const W = 1200;
const H = 1640;
/** The four rows of shelves. */
const ROWS = [200, 446, 692, 938];
const SHELF = 64;

export const SUPERMARKET: Level = {
  name: 'supermarket',
  w: W,
  h: H,
  floor: 'store',
  places: { entrance: { x: 940, y: 1520, facing: UP, door: { x: 875, y: 1580, w: 130, h: 50 } } },
  obstacles: [
    // Along the walls
    block('fridge', 60, 20, 320, 56), block('fridge', 440, 20, 320, 56), block('fridge', 820, 20, 320, 56),
    block('shelf', 20, 180, 56, 300), block('shelf', 1124, 180, 56, 300),
    // Fruit and vegetables
    block('produce', 240, 210, 140, 90), block('produce', 530, 210, 140, 90), block('produce', 820, 210, 140, 90),
    block('produce', 386, 380, 140, 90), block('produce', 674, 380, 140, 90),
    // Aisles, with a way through in the middle
    ...ROWS.flatMap((x) => [block('shelf', x, 580, SHELF, 200), block('shelf', x, 880, SHELF, 200)]),
    // Checkouts
    ...[200, 360, 520, 680].map((x) => block('counter', x, 1230, 50, 150)),
    ...outerWalls(W, H),
    block('door', 870, H - 20, 140, 20),
  ],
  props: [
    ...ROWS.map((x) => ({ kind: 'cans' as const, x: x + SHELF / 2, y: 556 })),
    { kind: 'boxes', x: 232, y: 1104 }, { kind: 'bottles', x: 478, y: 1104 },
    { kind: 'boxes', x: 724, y: 1104 }, { kind: 'bottles', x: 970, y: 1104 },
    { kind: 'fruit', x: 220, y: 230 }, { kind: 'fruit', x: 220, y: 284 }, { kind: 'fruit', x: 450, y: 240 },
    { kind: 'fruit', x: 752, y: 240 }, { kind: 'fruit', x: 980, y: 260 },
    { kind: 'boxes', x: 450, y: 312 }, { kind: 'boxes', x: 752, y: 312 },
    { kind: 'sign', x: 601, y: 830 }, { kind: 'sign', x: 300, y: 505 }, { kind: 'sign', x: 880, y: 440 },
    { kind: 'bottles', x: 44, y: 620 }, { kind: 'bottles', x: 44, y: 760 }, { kind: 'cans', x: 44, y: 980 },
    { kind: 'boxes', x: 1156, y: 640 }, { kind: 'boxes', x: 1156, y: 760 }, { kind: 'bottles', x: 1156, y: 860 },
    { kind: 'plant', x: 780, y: 1590 }, { kind: 'plant', x: 1140, y: 1590 }, { kind: 'plant', x: 60, y: 1200 },
    { kind: 'cart', x: 1090, y: 1200 }, { kind: 'cart', x: 1090, y: 1260 }, { kind: 'cart', x: 1090, y: 1320 },
    { kind: 'cart', x: 1140, y: 1230 }, { kind: 'cart', x: 560, y: 1500 }, { kind: 'cart', x: 160, y: 1480 },
  ],
  pickups: [
    { kind: 'beer', x: 355, y: 1010 }, { kind: 'food', x: 600, y: 530 },
    { kind: 'beer', x: 1060, y: 520 }, { kind: 'food', x: 110, y: 1130 },
  ],
  marks: [{ x: 860, y: 1560, w: 160, h: 60 }],
  holes: [],
  slopes: [],
  signs: [],
  ambience: 'store',
  shopping: {
    items: [
      { id: 'milk', label: 'Milk', x: 220, y: 134 },
      { id: 'pizza', label: 'Frozen pizza', x: 600, y: 142 },
      { id: 'cheese', label: 'Cheese', x: 980, y: 134 },
      { id: 'bread', label: 'Bread', x: 140, y: 370 },
      { id: 'bananas', label: 'Bananas', x: 600, y: 425 },
      { id: 'coffee', label: 'Coffee', x: 355, y: 690 },
      { id: 'beans', label: 'Beans', x: 847, y: 680 },
      { id: 'eggs', label: 'Eggs', x: 601, y: 980 },
      { id: 'paper', label: 'Toilet paper', x: 1070, y: 980 },
    ],
    checkout: { id: 'checkout', label: 'Pay at the checkout', x: 465, y: 1305 },
  },
};
