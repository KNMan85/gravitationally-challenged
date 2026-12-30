import { DOWN, UP, block, outerWalls, type Level } from './level.ts';

const W = 620;
const H = 760;

export const FLAT: Level = {
  name: 'flat',
  w: W,
  h: H,
  floor: 'wood',
  places: {
    sofa: { x: 122, y: 500, facing: DOWN },
    door: { x: 460, y: 665, facing: UP, door: { x: 420, y: 706, w: 80, h: 40 } },
    fridge: { x: 545, y: 130, facing: UP, spot: { id: 'fridge', label: 'Fill the fridge', x: 545, y: 130 } },
  },
  obstacles: [
    // Bedroom
    block('wall', 280, 20, 16, 180), block('wall', 20, 300, 276, 16),
    block('bed', 36, 36, 104, 160), block('cabinet', 190, 20, 84, 36),
    // Kitchen
    block('kitchen', 320, 20, 180, 50), block('icebox', 508, 20, 76, 50), block('table', 390, 180, 100, 70),
    // Living room
    block('sofa', 32, 420, 56, 160), block('table', 160, 450, 56, 100), block('tv', 340, 430, 28, 120),
    ...outerWalls(W, H),
    block('door', 414, H - 20, 92, 20),
  ],
  props: [
    { kind: 'plant', x: 562, y: 640 }, { kind: 'plant', x: 48, y: 640 }, { kind: 'bottles', x: 250, y: 600 },
    { kind: 'bottles', x: 260, y: 400 }, { kind: 'boxes', x: 170, y: 640 }, { kind: 'cans', x: 420, y: 480 },
    { kind: 'boxes', x: 480, y: 380 }, { kind: 'bottles', x: 250, y: 100 }, { kind: 'cans', x: 60, y: 260 },
  ],
  pickups: [{ kind: 'beer', x: 350, y: 300 }, { kind: 'food', x: 550, y: 280 }],
  marks: [{ x: 416, y: 690, w: 88, h: 44 }, { x: 100, y: 410, w: 160, h: 180 }],
  holes: [],
  slopes: [],
  signs: [],
};
