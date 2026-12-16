import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed, randomSeed } from '../extension/lib/prng.js';

describe('createRng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng('qa-seed');
    const b = createRng('qa-seed');
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    assert.deepEqual(seqA, seqB);
  });

  it('differs for different seeds', () => {
    assert.notEqual(createRng('a').next(), createRng('b').next());
    assert.notEqual(createRng(1).next(), createRng(2).next());
  });

  it('next() stays within [0, 1)', () => {
    const rng = createRng('range');
    for (let i = 0; i < 10000; i++) {
      const v = rng.next();
      assert.ok(v >= 0 && v < 1);
    }
  });

  it('int() is inclusive and covers the whole range', () => {
    const rng = createRng('ints');
    const seen = new Set();
    for (let i = 0; i < 2000; i++) {
      const v = rng.int(3, 7);
      assert.ok(Number.isInteger(v) && v >= 3 && v <= 7);
      seen.add(v);
    }
    assert.deepEqual([...seen].sort(), [3, 4, 5, 6, 7]);
  });

  it('int() rejects invalid ranges', () => {
    const rng = createRng('bad');
    assert.throws(() => rng.int(5, 1), RangeError);
    assert.throws(() => rng.int(0.5, 2), RangeError);
  });

  it('pick, digits, bool and shuffle', () => {
    const rng = createRng('helpers');
    assert.ok(['x', 'y'].includes(rng.pick(['x', 'y'])));
    assert.throws(() => rng.pick([]), RangeError);
    assert.match(rng.digits(16), /^\d{16}$/);
    assert.equal(typeof rng.bool(), 'boolean');
    const list = [1, 2, 3, 4, 5, 6];
    const shuffled = rng.shuffle(list);
    assert.deepEqual([...shuffled].sort(), list);
    assert.deepEqual(list, [1, 2, 3, 4, 5, 6], 'input untouched');
  });

  it('is roughly uniform', () => {
    const rng = createRng('uniform');
    const buckets = new Array(10).fill(0);
    for (let i = 0; i < 50000; i++) buckets[Math.floor(rng.next() * 10)]++;
    for (const count of buckets) assert.ok(count > 4500 && count < 5500, `bucket ${count}`);
  });
});

describe('hashSeed / randomSeed', () => {
  it('hashSeed returns unsigned 32-bit integers', () => {
    for (const s of ['', 'a', 'seed', 'سلام']) {
      const h = hashSeed(s);
      assert.ok(Number.isInteger(h) && h >= 0 && h <= 0xffffffff);
    }
    assert.equal(hashSeed('stable'), hashSeed('stable'));
  });

  it('randomSeed produces readable seeds', () => {
    const seed = randomSeed();
    assert.match(seed, /^[2-9a-hjkmnp-z]{8}$/);
    assert.notEqual(randomSeed(), randomSeed());
  });
});
