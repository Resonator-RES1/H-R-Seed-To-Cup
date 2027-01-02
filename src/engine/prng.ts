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

/** Deterministic integer lattice hash returning a float in [0, 1]. */
function hashGrid2D(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Quintic smoothstep interpolation for C2-continuous organic noise transitions. */
function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Continuous 2D deterministic value noise returning values smoothly in [0, 1].
 * Used for world-space biome blending and organic meadow/dirt color drift.
 */
export function valueNoise2D(wx: number, wy: number, seed = 1337): number {
  const ix = Math.floor(wx);
  const iy = Math.floor(wy);
  const fx = fade(wx - ix);
  const fy = fade(wy - iy);

  const v00 = hashGrid2D(ix, iy, seed);
  const v10 = hashGrid2D(ix + 1, iy, seed);
  const v01 = hashGrid2D(ix, iy + 1, seed);
  const v11 = hashGrid2D(ix + 1, iy + 1, seed);

  const nx0 = v00 + (v10 - v00) * fx;
  const nx1 = v01 + (v11 - v01) * fx;
  return nx0 + (nx1 - nx0) * fy;
}

/**
 * Multi-octave deterministic fractional Brownian motion (fBM) in [0, 1]
 * for smooth multi-scale world-space ground washes.
 */
export function fbm2D(wx: number, wy: number, seed = 1337, octaves = 2): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  const count = Math.max(1, Math.min(4, Math.floor(octaves)));
  for (let i = 0; i < count; i++) {
    sum += valueNoise2D(wx * freq, wy * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

