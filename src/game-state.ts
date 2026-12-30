import { GameInput } from './input/input.ts';

/** Shared between the Phaser scene and the HTML menus. */
export const game = {
  input: new GameInput(),
  running: false,
  /** Set to true to put the man back at the start. */
  resetRequested: false,
  /** Share of top speed, 0-1. For the debug panel. */
  speed: 0,
  lastImpact: 0,
  /** Share of the screen height covered by the debug panel, so the camera can make room. */
  coveredBottom: 0,
};
