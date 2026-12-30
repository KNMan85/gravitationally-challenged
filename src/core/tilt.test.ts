import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gravityFromAngles, rotateToScreen, speedForTilt, tiltDegrees, tiltToVelocity } from './tilt.ts';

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

const tiers = { deadzoneDeg: 2, walkDeg: 15, walkSpeed: 300, runDeg: 35, runSpeed: 560, flyDeg: 65, flySpeed: 1000 };

test('more tilt always gives more speed, up to flying', () => {
  assert.equal(speedForTilt(2, tiers), 0);
  close(speedForTilt(15, tiers), 300);
  close(speedForTilt(35, tiers), 560);
  close(speedForTilt(65, tiers), 1000);
  close(speedForTilt(120, tiers), 1000);
  for (let a = 3; a <= 65; a++) assert.ok(speedForTilt(a, tiers) > speedForTilt(a - 1, tiers));
  // No jumps: half a degree never changes much.
  for (let a = 0; a < 70; a += 0.5) assert.ok(speedForTilt(a + 0.5, tiers) - speedForTilt(a, tiers) < 16);
  const diagonal = tiltToVelocity({ x: 60, y: 60 }, tiers);
  close(Math.hypot(diagonal.x, diagonal.y), 1000);
  close(diagonal.x, diagonal.y);
});

test('keeps working when the phone stands on its side and tips past it', () => {
  close(tiltDegrees(gravityFromAngles(0, 90), flat).x, 90);
  // Past 90 degrees the browser flips beta to 180 and mirrors gamma.
  const past = tiltDegrees(gravityFromAngles(180, -80), flat);
  close(past.x, 100);
  close(past.y, 0);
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
