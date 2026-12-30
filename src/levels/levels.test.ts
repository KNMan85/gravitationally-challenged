import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAYER_RADIUS, UNITS_PER_PIXEL } from '../config.ts';
import { holeUnder } from '../core/holes.ts';
import { PROPS } from '../core/props.ts';
import { Ground, distanceTo } from '../core/route.ts';
import { STAGES } from '../core/trip.ts';
import { LEVELS } from './levels.ts';

const all = Object.values(LEVELS);
const clearance = (level: (typeof all)[number], x: number, y: number) =>
  Math.min(...[...level.obstacles, ...level.holes].map((o) => distanceTo(o, x, y)));

test('nothing stands inside something else', () => {
  const wrong: string[] = [];
  for (const l of all) {
    for (const p of l.props) if (clearance(l, p.x, p.y) < PROPS[p.kind].r - 0.01) wrong.push(`${l.name} ${p.kind} ${p.x},${p.y}`);
    for (const p of l.pickups) if (clearance(l, p.x, p.y) < 20) wrong.push(`${l.name} ${p.kind} ${p.x},${p.y}`);
    for (const [name, p] of Object.entries(l.places)) if (clearance(l, p.x, p.y) < 20) wrong.push(`${l.name} place ${name}`);
    for (const [i, a] of l.props.entries()) {
      for (const b of l.props.slice(i + 1)) {
        if (Math.hypot(a.x - b.x, a.y - b.y) < PROPS[a.kind].r + PROPS[b.kind].r) wrong.push(`${l.name} ${a.kind} ${a.x},${a.y} and ${b.kind}`);
      }
    }
    for (const w of l.town?.walkers ?? []) {
      for (let i = 0; i <= 40; i++) {
        const x = w.a.x + ((w.b.x - w.a.x) * i) / 40;
        const y = w.a.y + ((w.b.y - w.a.y) * i) / 40;
        const near = clearance(l, x, y);
        if (near < 13) { wrong.push(`${w.kind} walks into something at ${x},${y}`); break; }
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test('he can walk every part of the trip, round the holes', () => {
  for (const stage of STAGES) {
    const l = LEVELS[stage.room];
    const ground = new Ground(l.w, l.h, [...l.obstacles, ...l.holes], PLAYER_RADIUS + 5);
    const from = l.places[stage.from]!;
    const to = l.places[stage.to]!;
    const goal = to.door ? { x: to.door.x + to.door.w / 2, y: to.door.y + to.door.h / 2 } : to;
    const goals = [goal, ...l.pickups, ...(l.shopping ? [...l.shopping.items, l.shopping.checkout] : [])];
    for (const g of goals) {
      const distance = ground.routeTo(g).distance(from.x, from.y);
      assert.ok(distance < Infinity, `${stage.room}: no way from ${stage.from} to ${g.x},${g.y}`);
    }
    if (to.door && stage.from !== stage.to) {
      // The way ends in the doorway, and he does not start in it.
      const { door } = to;
      const [x, y] = [goal.x, Math.max(PLAYER_RADIUS + 20, goal.y)];
      assert.ok(distanceTo(door, x, y) === 0 || distanceTo(door, goal.x, goal.y) === 0);
      assert.ok(distanceTo(door, from.x, from.y) > 0);
    }
  }
});

test('past the railing he lands on the flight below', () => {
  const l = LEVELS.stairs;
  const open = l.holes.filter((h) => h.kind === 'gap');
  let ways = 0;
  for (const hole of open) {
    for (let x = hole.x + 20; x < hole.x + hole.w - 20; x += 10) {
      // Can he get over the edge here?
      if (l.obstacles.some((o) => o.kind === 'rail' && distanceTo(o, x, hole.y + 4) < PLAYER_RADIUS)) continue;
      ways++;
      const y = hole.y + hole.drop!;
      assert.equal(holeUnder(l.holes, x, y), null);
      assert.ok(clearance(l, x, y) > PLAYER_RADIUS, `${x},${y}`);
    }
  }
  assert.ok(ways > 5);
  assert.equal(holeUnder(l.holes, 440, 60)?.kind, 'shaft');
});

test('everything lies on whole art pixels', () => {
  for (const level of all) {
    for (const o of [...level.obstacles, ...level.holes, ...level.marks, ...level.slopes]) {
      for (const v of [o.x, o.y, o.w, o.h]) assert.equal(Math.abs(v % UNITS_PER_PIXEL), 0, `${level.name} ${JSON.stringify(o)}`);
    }
  }
});
