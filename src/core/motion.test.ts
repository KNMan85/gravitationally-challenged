import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accelerate, moveAndCollide, type Body } from './motion.ts';

const t = { walkSpeed: 300, runSpeed: 740, accelTime: 0.1, glideTime: 0.8, pickup: 1400, bounce: 0.3 };
const dt = 1 / 240;
const body = (over: Partial<Body> = {}): Body => ({ x: 0, y: 0, vx: 0, vy: 0, r: 13, ...over });

function run(b: Body, input: { x: number; y: number }, seconds: number): void {
  for (let i = 0; i < seconds * 240; i++) {
    accelerate(b, input, t, dt);
    moveAndCollide(b, [], t.bounce, dt);
  }
}

test('stays put without input', () => {
  const b = body();
  run(b, { x: 0, y: 0 }, 2);
  assert.deepEqual([b.x, b.y], [0, 0]);
});

test('reaches top speed, glides on and then stops completely', () => {
  const b = body();
  run(b, { x: 300, y: 0 }, 2);
  assert.ok(Math.abs(b.vx - 300) < 2);
  const released = b.x;
  run(b, { x: 0, y: 0 }, 6);
  assert.equal(b.vx, 0);
  assert.ok(b.x - released > 50);
});

test('tilting the other way brakes faster than letting go', () => {
  const glide = body({ vx: 260 });
  const brake = body({ vx: 260 });
  run(glide, { x: 0, y: 0 }, 0.3);
  run(brake, { x: -300, y: 0 }, 0.3);
  assert.ok(brake.vx < glide.vx / 2);
});

test('bounces off a wall and reports the impact speed', () => {
  const b = body({ x: 80, vx: 200 });
  let impact = 0;
  for (let i = 0; i < 120; i++) impact = Math.max(impact, moveAndCollide(b, [{ x: 100, y: -50, w: 20, h: 100 }], 0.3, dt));
  assert.ok(Math.abs(impact - 200) < 0.01);
  assert.ok(Math.abs(b.vx + 60) < 0.01);
});

test('does not go through a thin wall at the highest speed in the debug panel', () => {
  const b = body({ x: 0, vx: 2400 });
  for (let i = 0; i < 480; i++) moveAndCollide(b, [{ x: 100, y: -50, w: 16, h: 100 }], 0, dt);
  assert.ok(b.x < 100);
});

test('easing off from flying to walking glides, tilting back brakes', () => {
  const ease = body({ vx: 1000 });
  const back = body({ vx: 1000 });
  run(ease, { x: 300, y: 0 }, 0.3);
  run(back, { x: -300, y: 0 }, 0.3);
  assert.ok(ease.vx > 600, `${ease.vx}`);
  assert.ok(back.vx < 0, `${back.vx}`);
});
