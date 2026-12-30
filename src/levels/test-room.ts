import { DOWN, block, outerWalls, type Level } from './level.ts';

const W = 1000;
const H = 1400;
const T = 20;
const wall = (x: number, y: number, w: number, h: number) => block('wall', x, y, w, h);
const crate = (x: number, y: number) => block('crate', x, y, 44, 44);
const beer = (x: number, y: number) => block('beer', x, y, 90, 90);

/** Empty room for trying out the controls. */
export const TEST_ROOM: Level = {
  name: 'test-room',
  w: W,
  h: H,
  floor: 'old',
  places: { start: { x: 500, y: 1130, facing: DOWN } },
  obstacles: [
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
    ...outerWalls(W, H),
  ],
  props: [],
  pickups: [],
  marks: [],
  holes: [],
  slopes: [],
  signs: [],
};
