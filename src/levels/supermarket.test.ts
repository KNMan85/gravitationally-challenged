import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAYER_RADIUS, UNITS_PER_PIXEL } from '../config.ts';
import { PROPS } from '../core/props.ts';
import { SUPERMARKET as S } from './supermarket.ts';
import { TEST_ROOM } from './test-room.ts';

const clearance = (level: typeof S, x: number, y: number) =>
  Math.min(...level.obstacles.map((o) =>
    Math.hypot(x - Math.max(o.x, Math.min(x, o.x + o.w)), y - Math.max(o.y, Math.min(y, o.y + o.h)))));

test('nothing stands inside something else', () => {
  for (const p of S.props) assert.ok(clearance(S, p.x, p.y) >= PROPS[p.kind].r - 0.01, `${p.kind} ${p.x},${p.y}`);
  for (const p of S.pickups) assert.ok(clearance(S, p.x, p.y) > 20, `${p.kind} ${p.x},${p.y}`);
  for (const [i, a] of S.props.entries()) {
    for (const b of S.props.slice(i + 1)) {
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= PROPS[a.kind].r + PROPS[b.kind].r, `${a.kind} ${a.x},${a.y} and ${b.kind}`);
    }
  }
});

test('he can stand on every spot and walk to it with room to spare', () => {
  const step = 10;
  const free = (x: number, y: number) => clearance(S, x, y) > PLAYER_RADIUS + 8;
  const seen = new Set<string>();
  const queue: [number, number][] = [[S.start.x, S.start.y]];
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    const key = `${Math.round(x / step)},${Math.round(y / step)}`;
    if (seen.has(key) || !free(x, y)) continue;
    seen.add(key);
    queue.push([x + step, y], [x - step, y], [x, y + step], [x, y - step]);
  }
  for (const spot of [...S.shopping!.items, S.shopping!.checkout, ...S.pickups.map((p) => ({ ...p, id: p.kind }))]) {
    assert.ok(free(spot.x, spot.y), `${spot.id} is blocked`);
    const near = [...seen].some((k) => {
      const [x, y] = k.split(',').map(Number) as [number, number];
      return Math.hypot(x * step - spot.x, y * step - spot.y) < step;
    });
    assert.ok(near, `${spot.id} cannot be reached`);
  }
});

test('everything lies on whole art pixels', () => {
  for (const level of [S, TEST_ROOM]) {
    for (const o of level.obstacles) for (const v of [o.x, o.y, o.w, o.h]) assert.equal(v % UNITS_PER_PIXEL, 0);
  }
});
