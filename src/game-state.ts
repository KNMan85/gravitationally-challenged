import { Trip } from './core/trip.ts';
import { GameInput } from './input/input.ts';

export interface Result { won: boolean; title: string; text: string; stars: number }
export interface Task { text: string; state: 'done' | 'now' | '' }

/** Shared between the Phaser scene and the HTML menus. */
export const game = {
  input: new GameInput(),
  running: false,
  trip: new Trip(),
  /** Empty room for trying out the controls, from the debug panel. */
  testing: false,
  /** The scene does this in the next frame. trip = from the sofa again, room = this room again, skip = next room. */
  request: null as 'trip' | 'room' | 'skip' | null,
  /** The list on the screen. Null in the test room. */
  tasks: null as Task[] | null,
  /** The menus listen here. */
  onResult: (_result: Result): void => {},
  onHint: (_text: string): void => {},

  /** World units per second. For the debug panel. */
  speed: 0,
  lastImpact: 0,
  /** Tilted, but the legs have not started yet. */
  leaning: false,
  /** Share of the screen height covered by the debug panel, so the camera can make room. */
  coveredBottom: 0,
};
