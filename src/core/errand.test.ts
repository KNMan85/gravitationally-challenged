import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RULES } from '../config.ts';
import { Health, damageFor } from './health.ts';
import { PropWorld } from './props.ts';
import { Shopping, starsFor } from './shopping.ts';

const spots = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, label: id, x: i * 200, y: 0 }));
const checkout = { id: 'checkout', label: 'Pay', x: 0, y: 1000 };

test('slow bumps are free and one crash only counts once', () => {
  assert.equal(damageFor(300, 25), 0);
  assert.equal(damageFor(5000, 25), 25);
  const h = new Health();
  h.hurt(10);
  h.hurt(6);
  assert.equal(h.value, 90);
  h.hurt(25);
  assert.equal(h.value, 75);
  h.update(1);
  h.hurt(10);
  assert.equal(h.value, 65);
  h.heal(500);
  assert.equal(h.value, 100);
  assert.equal(h.taken, 35);
  h.update(1);
  h.hurt(500);
  assert.equal(h.value, 0);
});

test('stand still on each spot, then pay', () => {
  const s = new Shopping(spots, checkout);
  assert.equal(s.list.length, RULES.listLength);
  assert.equal(new Set(s.list.map((e) => e.id)).size, RULES.listLength);
  // The checkout does nothing yet.
  for (let i = 0; i < 300; i++) assert.equal(s.update(0, 1000, true, 1 / 60), null);
  for (const e of s.list) {
    // Running past does not count.
    for (let i = 0; i < 300; i++) assert.equal(s.update(e.x, e.y, false, 1 / 60), null);
    let got = null;
    for (let i = 0; i < 90 && !got; i++) got = s.update(e.x + 30, e.y, true, 1 / 60);
    assert.equal(got, e);
  }
  assert.ok(s.readyToPay && !s.finished);
  for (let i = 0; i < 130; i++) s.update(0, 1000, true, 1 / 60);
  assert.ok(s.finished);
  assert.equal(s.targets.length, 0);
});

test('stars', () => {
  const [soon] = RULES.starTimes as [number, number];
  const [little] = RULES.starDamage as [number, number];
  assert.equal(starsFor(soon, little), 3);
  assert.equal(starsFor(soon + 1, 0), 2);
  assert.equal(starsFor(soon + 1, little + 1), 1);
  assert.equal(starsFor(999, 999), 1);
});

test('props stop him when he is slow, fly when he is fast, and carts take others along', () => {
  const slow = new PropWorld([{ kind: 'cans', x: 0, y: 0 }]);
  const man = { x: -28, y: 0, vx: 90, vy: 0, r: 13 };
  assert.equal(slow.collide(man).length, 0);
  assert.ok(man.x <= -29 && man.vx === 0);

  const fast = new PropWorld([{ kind: 'cart', x: 0, y: 0 }, { kind: 'cans', x: 120, y: 0 }], () => 0.5);
  const runner = { x: -28, y: 0, vx: 700, vy: 0, r: 13 };
  const [hit] = fast.collide(runner);
  assert.equal(hit?.prop.kind, 'cart');
  assert.ok(runner.vx < 700 && runner.vx > 300);
  let more = 0;
  for (let i = 0; i < 600; i++) more += fast.update([], 1 / 60).length;
  assert.equal(more, 1);
  assert.equal(fast.toppled, 2);
  assert.ok(fast.pieces.every((p) => !p.moving));
});
