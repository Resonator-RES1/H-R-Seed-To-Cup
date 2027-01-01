/**
 * Deterministic Seeded PRNG Utility (zero Math.random() usage).
 * Routes gameplay RNG, procedural art/FX jitter, and audio noise buffers
 * through reproducible Mulberry32 streams.
 */

export type RngFn = () => number;

/**
 * Combines string or numeric inputs into a stable unsigned 32-bit seed (FNV-1a style).
 */
export function hashSeed(...parts: ReadonlyArray<string | number>): number {
  let h = 2166136261 >>> 0;
  for (const part of parts) {
    const str = typeof part === 'number' ? String(part) : part;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  }
  return h >>> 0;
}

/**
 * Mulberry32 fast, high-quality 32-bit seeded PRNG returning floats in [0, 1).
 */
export function mulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Alias for creating a reproducible PRNG stream from a numeric or composite seed. */
export function createSeededRng(seed: number): RngFn {
  return mulberry32(seed);
}

/**
 * Creates a deterministic single-use RNG derived from gameplay state fields
 * (e.g., map id, day number, season, stream salt) without Math.random().
 */
export function createStateRng(...parts: ReadonlyArray<string | number>): RngFn {
  return mulberry32(hashSeed(...parts));
}
