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
  for (let i = 0; i < 960; i++) {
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
  assert.ok(little < 2.5 && little > walk && walk > fly, `${little} ${walk} ${fly}`);
  assert.ok(walk > 0.5 && walk < 1.2, `${walk}`);
  assert.ok(fly > 0.08, `${fly}`);
});

test('a very small tilt only makes him lean', () => {
  const b = man();
  const balance = new Balance(seeded(5));
  for (let i = 0; i < 480; i++) frame(b, balance, speedForTilt(3, t));
  assert.equal(b.x, 0);
  assert.ok(balance.lean.x > 0.2 && balance.lean.x < 0.95);
});

test('turning round: the upper body goes first, then he stumbles backwards while his body turns', () => {
  for (const speed of [300, 740, 1600]) {
    const b = man();
    const balance = new Balance(seeded(5));
    for (let i = 0; i < 1200; i++) frame(b, balance, speed);
    assert.ok(b.vx > speed * 0.95, `${speed}: only ${b.vx}`);
    assert.ok(Math.cos(balance.facing) > 0.99);
    let leansBack = 0;
    let legs = 0;
    let halfTurned = 0;
    let furthestBack = 0;
    for (let i = 1; i < 480; i++) {
      const before = balance.facing;
      frame(b, balance, -speed);
      if (!leansBack && balance.lean.x < 0) leansBack = i * dt;
      if (!legs && b.vx < -20) legs = i * dt;
      if (!halfTurned && Math.cos(balance.facing) < 0) halfTurned = i * dt;
      if (!halfTurned) furthestBack = Math.max(furthestBack, -balance.lean.x);
      assert.ok(Math.abs(balance.facing - before) < 0.04);
    }
    const order = `${speed}: lean ${leansBack} legs ${legs} turned ${halfTurned}, back ${furthestBack}`;
    assert.ok(leansBack > 0.1 && legs > leansBack && halfTurned > legs && halfTurned < 1.1, order);
    assert.ok(furthestBack > 0.9, order);
    assert.ok(b.vx < -speed * 0.6, order);
  }
});

test('he keeps most of his speed round a corner, but not after hitting something', () => {
  const b = man();
  const balance = new Balance(seeded(5));
  for (let i = 0; i < 960; i++) frame(b, balance, 740);
  let slowest = Infinity;
  for (let i = 0; i < 240; i++) {
    balance.update(b, { x: 0, y: 740 }, t, dt);
    slowest = Math.min(slowest, Math.hypot(b.vx, b.vy));
  }
  assert.ok(slowest > 740 * 0.8, `${slowest}`);

  b.vx = b.vy = 0;
  balance.bumped(b);
  for (let i = 0; i < 24; i++) balance.update(b, { x: 0, y: 740 }, t, dt);
  assert.ok(b.vy < 150, `${b.vy}`);
});

test('from standing to flying he builds up speed evenly', () => {
  const b = man();
  const balance = new Balance(seeded(5));
  const reached: number[] = [];
  let last = 0;
  for (let i = 0; i < 1200; i++) {
    frame(b, balance, t.flySpeed);
    assert.ok(b.vx - last < 8, `jump of ${b.vx - last} at ${b.vx}`);
    last = b.vx;
    for (const [n, limit] of [t.walkSpeed, t.runSpeed, t.flySpeed * 0.95].entries()) {
      if (reached[n] === undefined && b.vx >= limit) reached[n] = i * dt;
    }
  }
  const [walk, run, fly] = reached as [number, number, number];
  assert.ok(walk > 0.2 && run > walk + 0.2 && fly > run + 0.4 && fly < 2.4, `${reached}`);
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
