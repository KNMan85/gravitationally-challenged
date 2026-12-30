import type { Health } from './core/health.ts';
import type { Shopping } from './core/shopping.ts';
import { GameInput } from './input/input.ts';

export interface Result { won: boolean; seconds: number; damage: number; stars: number }

/** Shared between the Phaser scene and the HTML menus. */
export const game = {
  input: new GameInput(),
  running: false,
  room: 'supermarket' as 'supermarket' | 'test-room',
  /** Set to true to start the room over. */
  resetRequested: false,
  /** The errand he is on, for the shopping list on the screen. Null in the test room. */
  round: null as { shopping: Shopping; health: Health } | null,
  /** The menus listen here. */
  onResult: (_result: Result): void => {},

  /** World units per second. For the debug panel. */
  speed: 0,
  lastImpact: 0,
  /** Tilted, but the legs have not started yet. */
  leaning: false,
  /** Share of the screen height covered by the debug panel, so the camera can make room. */
  coveredBottom: 0,

  changeRoom(): void {
    this.room = this.room === 'supermarket' ? 'test-room' : 'supermarket';
    this.resetRequested = true;
  },
};
