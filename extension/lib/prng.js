/**
 * Small seedable pseudo-random number generator, so a persona can be
 * reproduced from its seed (handy when a QA report says "fails with seed k3j9x2").
 *
 * mulberry32 for the stream, cyrb53-style hashing to turn any string seed into
 * a 32-bit state. Not cryptographically secure, and it does not need to be:
 * the output is fake test data.
 */

/**
 * Hashes a string to an unsigned 32-bit integer.
 * @param {string} text
 * @returns {number}
 */
export function hashSeed(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

/**
 * @param {number} state - 32-bit seed
 * @returns {() => number} function returning floats in [0, 1)
 */
export function mulberry32(state) {
  let a = state >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @typedef {object} Rng
 * @property {() => number} next - float in [0, 1)
 * @property {(min: number, max: number) => number} int - integer in [min, max], inclusive
 * @property {<T>(list: readonly T[]) => T} pick
 * @property {(probability?: number) => boolean} bool
 * @property {(count: number) => string} digits - string of random decimal digits
 * @property {<T>(list: readonly T[]) => T[]} shuffle - shuffled copy
 */

/**
 * @param {string | number} seed
 * @returns {Rng}
 */
export function createRng(seed) {
  const state = typeof seed === 'number' && Number.isFinite(seed) ? seed >>> 0 : hashSeed(String(seed));
  const next = mulberry32(state);

  const int = (min, max) => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Invalid range ${min}..${max}`);
    }
    return min + Math.floor(next() * (max - min + 1));
  };

  return {
    next,
    int,
    pick: (list) => {
      if (!list.length) throw new RangeError('Cannot pick from an empty list');
      return list[int(0, list.length - 1)];
    },
    bool: (probability = 0.5) => next() < probability,
    digits: (count) => Array.from({ length: count }, () => int(0, 9)).join(''),
    shuffle: (list) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = int(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

const SEED_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

/**
 * A short, readable random seed (no 0/o/1/l/i), e.g. "k3j9x2ra".
 * @param {number} [length]
 * @returns {string}
 */
export function randomSeed(length = 8) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => SEED_ALPHABET[b % SEED_ALPHABET.length]).join('');
}
