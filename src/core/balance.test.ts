import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_TUNING } from '../config.ts';
import { Balance } from './balance.ts';
import { moveAndCollide, type Body } from './motion.ts';
import { speedForTilt } from './tilt.ts';

const t = DEFAULT_TUNING;
const dt = 1 / 240;
const man = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0, r: 13 });

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function frame(b: Body, balance: Balance, vx: number, tuning = t): void {
  balance.update(b, { x: vx, y: 0 }, tuning, dt);
  moveAndCollide(b, [], tuning.bounce, dt);
}

/** Seconds from a tilt until he has moved a little. */
function timeToStart(deg: number): number {
  const b = man();
  const balance = new Balance(seeded(5));
  for (let i = 0; i < 480; i++) {
    frame(b, balance, speedForTilt(deg, t));
    if (b.x > 2) return i * dt;
  }
  return Infinity;
}

test('every small step goes the way the upper body leans', () => {
  const b = man();
  const balance = new Balance(seeded(7));
  let steps = 0;
  let furthest = 0;
  for (let i = 0; i < 120 * 240; i++) {
    const before = balance.stepping;
    frame(b, balance, 0);
    if (balance.stepping && !before) steps++;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 0) {
      const length = Math.hypot(balance.lean.x, balance.lean.y);
      const same = (b.vx * balance.lean.x + b.vy * balance.lean.y) / (speed * length);
      assert.ok(same > 0.9, `step ${steps}: ${same}`);
    }
    furthest = Math.max(furthest, Math.hypot(b.x, b.y));
  }
  assert.ok(steps > 40, `${steps} steps`);
  assert.ok(furthest > t.staggerRadius * 0.7 && furthest < t.staggerRadius + 2, `${furthest}`);
});

test('starting is heavy: the upper body tips first, more tilt tips him faster', () => {
  const [little, walk, fly] = [timeToStart(6), timeToStart(15), timeToStart(80)];
  assert.ok(little < 1 && little > walk && walk > fly, `${little} ${walk} ${fly}`);
  assert.ok(walk > 0.2 && walk < 0.5, `${walk}`);
  assert.ok(fly > 0.08, `${fly}`);
});

test('a very small tilt only makes him lean', () => {
  const b = man();
  const balance = new Balance(seeded(5));
  for (let i = 0; i < 480; i++) frame(b, balance, speedForTilt(3, t));
  assert.equal(b.x, 0);
  assert.ok(balance.lean.x > 0.2 && balance.lean.x < 0.95);
});

test('turning round: the upper body swings over before the legs turn', () => {
  for (const [speed, slowest] of [[300, 0.5], [740, 0.65], [1600, 0.9]] as const) {
    const b = man();
    const balance = new Balance(seeded(5));
    for (let i = 0; i < 720; i++) frame(b, balance, speed);
    assert.ok(b.vx > speed * 0.95, `${speed}: only ${b.vx}`);
    let leanTurned = 0;
    let legsTurned = 0;
    for (let i = 1; i < 480 && !legsTurned; i++) {
      frame(b, balance, -speed);
      if (!leanTurned && balance.lean.x < 0) leanTurned = i * dt;
      if (b.vx < 0) legsTurned = i * dt;
    }
    assert.ok(leanTurned > 0.08 && leanTurned < legsTurned - 0.03, `${speed}: ${leanTurned} ${legsTurned}`);
    assert.ok(legsTurned < slowest, `${speed}: ${legsTurned}`);
  }
});

test('from standing to flying he builds up speed evenly', () => {
  const b = man();
  const balance = new Balance(seeded(5));
  const reached: number[] = [];
  let last = 0;
  for (let i = 0; i < 720; i++) {
    frame(b, balance, t.flySpeed);
    assert.ok(b.vx - last < 8, `jump of ${b.vx - last} at ${b.vx}`);
    last = b.vx;
    for (const [n, limit] of [t.walkSpeed, t.runSpeed, t.flySpeed * 0.95].entries()) {
      if (reached[n] === undefined && b.vx >= limit) reached[n] = i * dt;
    }
  }
  const [walk, run, fly] = reached as [number, number, number];
  assert.ok(walk > 0.2 && run > walk + 0.2 && fly > run + 0.4 && fly < 1.6, `${reached}`);
});

test('stagger 0 keeps the feet still, but he still sways', () => {
  const b = man();
  const balance = new Balance(seeded(5));
  let most = 0;
  for (let i = 0; i < 2400; i++) {
    frame(b, balance, 0, { ...t, staggerRadius: 0 });
    most = Math.max(most, Math.hypot(balance.lean.x, balance.lean.y));
  }
  assert.deepEqual([b.x, b.y], [0, 0]);
  assert.ok(most > 0.9);
});
