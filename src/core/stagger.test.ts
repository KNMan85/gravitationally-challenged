import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accelerate, moveAndCollide, type Body } from './motion.ts';
import { Stagger } from './stagger.ts';

const t = { walkSpeed: 300, accelTime: 0.1, glideTime: 0.8 };
const dt = 1 / 240;

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function frame(b: Body, s: Stagger, wantedX: number, radius: number): void {
  if (!s.stepping || wantedX !== 0) accelerate(b, { x: wantedX, y: 0 }, t, dt);
  s.update(b, wantedX !== 0, radius, dt);
  moveAndCollide(b, [], 0.3, dt);
}

test('staggers about, but stays near where he stopped', () => {
  const b: Body = { x: 0, y: 0, vx: 0, vy: 0, r: 13 };
  const s = new Stagger(seeded(7));
  let furthest = 0;
  let steps = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const before = s.stepping;
    frame(b, s, 0, 16);
    if (!before && s.stepping) steps++;
    furthest = Math.max(furthest, Math.hypot(b.x, b.y));
  }
  assert.ok(steps > 30, `${steps} steps`);
  assert.ok(furthest > 8 && furthest < 18, `${furthest}`);
});

test('tilting takes over at once, and radius 0 turns it off', () => {
  const b: Body = { x: 0, y: 0, vx: 0, vy: 0, r: 13 };
  const s = new Stagger(seeded(3));
  while (!s.stepping) frame(b, s, 0, 16);
  for (let i = 0; i < 120; i++) frame(b, s, 300, 16);
  assert.equal(s.stepping, false);
  assert.ok(b.vx > 280);

  const still: Body = { x: 0, y: 0, vx: 0, vy: 0, r: 13 };
  for (let i = 0; i < 2400; i++) frame(still, s, 0, 0);
  assert.deepEqual([still.x, still.y], [0, 0]);
});
