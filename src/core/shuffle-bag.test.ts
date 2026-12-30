import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShuffleBag } from './shuffle-bag.ts';

test('uses every sound equally often and never the same twice in a row', () => {
  const bag = new ShuffleBag(['a', 'b', 'c', 'd']);
  const count: Record<string, number> = {};
  let last = '';
  for (let i = 0; i < 4000; i++) {
    const item = bag.next()!;
    assert.notEqual(item, last);
    last = item;
    count[item] = (count[item] ?? 0) + 1;
  }
  assert.deepEqual(count, { a: 1000, b: 1000, c: 1000, d: 1000 });
});

test('copes with one sound and with none', () => {
  const one = new ShuffleBag(['a']);
  assert.equal(one.next(), 'a');
  assert.equal(one.next(), 'a');
  assert.equal(new ShuffleBag([]).next(), undefined);
});
