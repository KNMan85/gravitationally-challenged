import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RULES } from '../config.ts';
import { Crowd, crowdDamage, isGreen, place, type Lane } from './crowd.ts';
import { STAGES, Trip } from './trip.ts';

const dt = 1 / 60;
const lane = (extra: Partial<Lane> = {}): Lane => ({ kind: 'car', axis: 'x', dir: 1, at: 0, length: 2000, stops: [], count: 1, ...extra });
const man = (x: number, y: number) => ({ x, y, vx: 0, vy: 0, r: 13 });
const half = () => 0.5;

test('a car stops for a man who is already standing there, and honks', () => {
  const crowd = new Crowd([lane()], [], half);
  crowd.vehicles[0]!.s = 100;
  const m = man(600, 0);
  let honks = 0;
  for (let i = 0; i < 600; i++) {
    honks += crowd.update(m, [], dt).length;
    assert.equal(crowd.collide(m).length, 0);
  }
  assert.equal(crowd.vehicles[0]!.speed, 0);
  assert.ok(honks >= 2);
});

test('stepping out right in front of a car hurts and throws him', () => {
  const crowd = new Crowd([lane()], [], half);
  crowd.vehicles[0]!.s = 500;
  const m = man(500 + 54 + 13 + 25, 0);
  let hurt = 0;
  for (let i = 0; i < 60; i++) {
    crowd.update(m, [], dt);
    for (const hit of crowd.collide(m)) hurt = Math.max(hurt, crowdDamage(hit));
    m.x += m.vx * dt;
  }
  assert.ok(hurt > 8 && hurt <= RULES.carDamage, `${hurt}`);
  assert.ok(m.vx > 100);
});

test('leaning on a parked car is not a crash', () => {
  const crowd = new Crowd([lane()], [], half);
  const [car] = crowd.vehicles;
  car!.speed = 0;
  const m = { ...man(car!.s, -40), vy: 30 };
  let hits = 0;
  for (let i = 0; i < 240; i++) {
    m.vy += 1;
    m.y += m.vy / 240;
    hits += crowd.collide(m).length;
  }
  assert.equal(hits, 0);
  assert.ok(m.y <= -27 - 13 + 0.1);
});

test('cars wait for green and never drive into each other', () => {
  for (const kind of ['car', 'bike'] as const) {
    const crowd = new Crowd([lane({ kind, count: 5, stops: [900] })], []);
    let ran = 0;
    for (let i = 0; i < 60 * 90; i++) {
      const before = crowd.vehicles.map((v) => v.s + v.long / 2);
      crowd.update(man(1000, 5000), [], dt);
      crowd.vehicles.forEach((v, n) => {
        if (!isGreen('x', crowd.time) && before[n]! < 894 && v.s + v.long / 2 > 902) ran++;
      });
      const sorted = [...crowd.vehicles].sort((a, b) => a.s - b.s);
      if (i > 120) for (let n = 1; n < sorted.length; n++) assert.ok(sorted[n]!.s - sorted[n - 1]!.s > sorted[n]!.long * 0.95, `${kind} ${i}`);
    }
    assert.equal(ran, 0);
  }
  for (let time = 0; time < 40; time += 0.1) assert.ok(!(isGreen('x', time) && isGreen('y', time)));
});

test('the three kinds of people, prams and cyclists', () => {
  const meet = (kind: 'adult' | 'old' | 'muscle' | 'stroller') => {
    const crowd = new Crowd([], [{ kind, a: { x: 0, y: 0 }, b: { x: 0, y: 1 } }], half);
    const m = { ...man(-36, 0), vx: 500 };
    let hits = 0;
    for (let i = 0; i < 20 && hits === 0; i++) {
      m.x += m.vx / 240;
      hits += crowd.collide(m).length;
    }
    assert.equal(hits, 1, kind);
    const w = crowd.walkers[0]!;
    const speed = Math.hypot(m.vx, m.vy);
    const vx = m.vx;
    for (let i = 0; i < 600; i++) crowd.update(man(9999, 0), [], dt);
    return { down: w.down > 0, speed, vx };
  };
  assert.equal(meet('adult').down, false); // Up again.
  assert.equal(meet('old').down, true);
  const shoved = meet('muscle');
  assert.ok(!shoved.down && shoved.vx < 0 && shoved.speed > 500);
  assert.ok(!meet('stroller').down);

  const crowd = new Crowd([lane({ kind: 'bike' })], [], half);
  const at = place(crowd.vehicles[0]!);
  const m = { ...man(at.x, at.y - 22), vy: 400 };
  assert.equal(crowd.collide(m)[0]?.who, 'bike');
  assert.ok(crowd.vehicles[0]!.down > 0);
});

test('the trip goes there and back again', () => {
  const trip = new Trip();
  const rooms = [trip.stage.room];
  while (!trip.last) {
    trip.advance();
    rooms.push(trip.stage.room);
  }
  assert.deepEqual(rooms, ['flat', 'stairs', 'street', 'supermarket', 'street', 'stairs', 'flat']);
  assert.equal(STAGES.filter((s) => s.bag).length, 3);
  trip.health.hurt(95);
  trip.retry();
  assert.equal(trip.health.value, 100);
  const tired = new Trip();
  tired.health.drip(80);
  tired.advance();
  tired.health.hurt(20);
  tired.retry();
  assert.equal(tired.health.value, RULES.retryHealth);
});
