import { RULES } from '../config.ts';
import { Health } from './health.ts';

export type RoomName = 'flat' | 'stairs' | 'street' | 'supermarket' | 'test-room';

export interface Stage {
  room: RoomName;
  /** Where he comes in and where he has to go. Names of places in the level. */
  from: string;
  to: string;
  task: string;
  hint?: string;
  /** He has the groceries with him. */
  bag?: boolean;
}

export const STAGES: readonly Stage[] = [
  { room: 'flat', from: 'sofa', to: 'door', task: 'Get out the door', hint: 'He needs groceries. Life slowly drips away: beer and food keep him going.' },
  { room: 'stairs', from: 'top', to: 'bottom', task: 'Down to the street', hint: 'The elevator is gone and so is some of the railing.' },
  { room: 'street', from: 'home', to: 'shop', task: 'Find the market', hint: 'Look out for traffic and open manholes.' },
  { room: 'supermarket', from: 'entrance', to: 'entrance', task: 'Leave the shop', hint: 'Stand still in the rings to get your groceries. Then pay at the checkout.' },
  { room: 'street', from: 'shop', to: 'home', task: 'Go home', hint: 'Now bring it all home.', bag: true },
  { room: 'stairs', from: 'bottom', to: 'top', task: 'Up to the flat', bag: true },
  { room: 'flat', from: 'door', to: 'fridge', task: 'Fill the fridge', hint: 'Stand still at the fridge.', bag: true },
];

/** The whole trip from the sofa to the supermarket and back. */
export class Trip {
  index = 0;
  /** Seconds since he first moved. */
  time = 0;
  readonly health = new Health();
  private healthAtDoor = RULES.health;

  get stage(): Stage {
    return STAGES[this.index]!;
  }

  get last(): boolean {
    return this.index === STAGES.length - 1;
  }

  /** Through the door to the next room. */
  advance(): void {
    if (this.last) return;
    this.index++;
    this.healthAtDoor = this.health.value;
  }

  /** He passed out: same room again. The clock and the damage still count. */
  retry(): void {
    this.health.value = Math.max(RULES.retryHealth, this.healthAtDoor);
  }
}
