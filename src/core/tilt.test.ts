import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gravityFromAngles, rotateToScreen, tiltDegrees, tiltToInput } from './tilt.ts';

const flat = gravityFromAngles(0, 0);
const close = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not close to ${expected}`);

test('flat phone gives no tilt', () => {
  assert.deepEqual(tiltDegrees(flat, flat), { x: 0, y: 0 });
});

test('the lowered edge is the direction he goes', () => {
  const right = tiltDegrees(gravityFromAngles(0, 10), flat);
  close(right.x, 10);
  close(right.y, 0);
  // beta > 0 lifts the top edge, so the bottom edge is lowest: down the screen.
  const down = tiltDegrees(gravityFromAngles(10, 0), flat);
  close(down.x, 0);
  close(down.y, 10);
  close(tiltDegrees(gravityFromAngles(-10, 0), flat).y, -10);
  close(tiltDegrees(gravityFromAngles(0, -10), flat).x, -10);
});

test('works when calibrated in the hand at 45 degrees', () => {
  const zero = gravityFromAngles(45, 0);
  const still = tiltDegrees(zero, zero);
  close(still.x, 0);
  close(still.y, 0);
  close(tiltDegrees(gravityFromAngles(55, 0), zero).y, 10);
  close(tiltDegrees(gravityFromAngles(35, 0), zero).y, -10);
  assert.ok(tiltDegrees(gravityFromAngles(45, 10), zero).x > 5);
});

test('an uneven table is cancelled by calibration', () => {
  const zero = gravityFromAngles(3, -4);
  const still = tiltDegrees(zero, zero);
  close(still.x, 0);
  close(still.y, 0);
  const tilted = tiltDegrees(gravityFromAngles(3, 6), zero);
  close(tilted.x, 10, 0.1);
  close(tilted.y, 0, 0.5);
});

test('dead zone, full tilt and direction', () => {
  assert.deepEqual(tiltToInput({ x: 1, y: 1 }, 2, 20, 1), { x: 0, y: 0 });
  close(tiltToInput({ x: 11, y: 0 }, 2, 20, 1).x, 0.5);
  close(tiltToInput({ x: 40, y: 0 }, 2, 20, 1).x, 1);
  const diagonal = tiltToInput({ x: 30, y: 30 }, 2, 20, 1);
  close(Math.hypot(diagonal.x, diagonal.y), 1);
});

test('follows the screen when the page is rotated', () => {
  // Phone turned counterclockwise: its bottom edge is now the right side of the screen.
  const right = rotateToScreen({ x: 0, y: 10 }, 90);
  close(right.x, 10);
  close(right.y, 0);
  // Its right edge is now the top of the screen.
  close(rotateToScreen({ x: 10, y: 0 }, 90).y, -10);
  assert.deepEqual(rotateToScreen({ x: 3, y: 4 }, 0), { x: 3, y: 4 });
});
