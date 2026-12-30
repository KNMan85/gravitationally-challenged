import type { RoomName } from '../core/trip.ts';
import { FLAT } from './flat.ts';
import type { Level } from './level.ts';
import { STAIRS } from './stairs.ts';
import { TOWN } from './street.ts';
import { SUPERMARKET } from './supermarket.ts';
import { TEST_ROOM } from './test-room.ts';

export const LEVELS: Record<RoomName, Level> = {
  flat: FLAT, stairs: STAIRS, street: TOWN, supermarket: SUPERMARKET, 'test-room': TEST_ROOM,
};
