/**
 * Dual-Rate Stepped-FPS Animation Clock & Pure Living-World Math (Headless TS).
 *
 * Decouples smooth 60 FPS movement/camera/cloud drift from hand-drawn posterized
 * animation channels ("on twos"):
 *  - 15 FPS (`fastStep`): tool swings, splashes, bird wing-flaps, brush-past springs
 *  - 12 FPS (`charStep`): farmer & regular walk cycles, idle breathing, roaster chug
 *  -  8 FPS (`envStep`):  canopy/crop wind-sway, chimney smoke, dust puffs, coffee steam
 *  -  6 FPS (`waterStep`): waterfall foam, obstruction ripples, rain surface rings, bakery cat
 *
 * Pure headless TypeScript — ZERO PixiJS, React, or DOM imports.
 */

import type { WorldMapConfig } from '../data/maps/worldMapTypes';
import type { PlacedObject, TileData } from './worldConfig';

export type AnimationTimingMode = 'stepped' | 'smooth';
export type FootstepSurface = 'grass' | 'dirt' | 'cobble' | 'wood';

export const STEPPED_FPS = {
  fast: 15,
  char: 12,
  env: 8,
  water: 6,
} as const;

export const STREAM_AUDIO_MAX_TILES = 12;

/** Quantizes elapsed seconds onto a stepped FPS channel (or passes raw time in 'smooth' mode). */
export function quantizeTime(
  elapsed: number,
  fps: number,
  mode: AnimationTimingMode = 'stepped'
): number {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return 0;
  if (mode === 'smooth' || fps <= 0) return elapsed;
  return Math.floor(elapsed * fps) / fps;
}

/**
 * Lightweight zero-allocation dual-rate clock ticked once per `app.ticker` frame.
 * Exposes quantized timestamps, integer frame counters, and single-frame step edge flags.
 */
export interface SteppedFpsRates {
  fast: number;
  char: number;
  env: number;
  water: number;
}

export class SteppedClock {
  public elapsed = 0;
  public mode: AnimationTimingMode;
  public reducedMotion = false;

  public fastFps: number = STEPPED_FPS.fast;
  public charFps: number = STEPPED_FPS.char;
  public envFps: number = STEPPED_FPS.env;
  public waterFps: number = STEPPED_FPS.water;

  public fastStep = 0;
  public charStep = 0;
  public envStep = 0;
  public waterStep = 0;

  public fastFrame = 0;
  public charFrame = 0;
  public envFrame = 0;
  public waterFrame = 0;

  public fastTicked = false;
  public charTicked = false;
  public envTicked = false;
  public waterTicked = false;

  constructor(mode: AnimationTimingMode = 'stepped') {
    this.mode = mode;
  }

  public setMode(mode: AnimationTimingMode): void {
    this.mode = mode;
    this.syncChannels(true);
  }

  public setRates(fast: number, char: number, env: number, water: number): void {
    const nf = Math.max(1, fast);
    const nc = Math.max(1, char);
    const ne = Math.max(1, env);
    const nw = Math.max(1, water);
    if (
      nf === this.fastFps &&
      nc === this.charFps &&
      ne === this.envFps &&
      nw === this.waterFps
    ) {
      return;
    }
    this.fastFps = nf;
    this.charFps = nc;
    this.envFps = ne;
    this.waterFps = nw;
    this.syncChannels(true);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public reset(): void {
    this.elapsed = 0;
    this.fastStep = 0;
    this.charStep = 0;
    this.envStep = 0;
    this.waterStep = 0;
    this.fastFrame = 0;
    this.charFrame = 0;
    this.envFrame = 0;
    this.waterFrame = 0;
    this.fastTicked = true;
    this.charTicked = true;
    this.envTicked = true;
    this.waterTicked = true;
  }

  public advance(dt: number): void {
    if (Number.isFinite(dt) && dt > 0) {
      this.elapsed += dt;
    }
    this.syncChannels(false);
  }

  private syncChannels(force: boolean): void {
    const t = this.elapsed;
    const fFps = this.fastFps;
    const cFps = this.charFps;
    const eFps = this.envFps;
    const wFps = this.waterFps;

    if (this.mode === 'smooth') {
      this.fastStep = t;
      this.charStep = t;
      this.envStep = t;
      this.waterStep = t;
      this.fastFrame = Math.floor(t * fFps);
      this.charFrame = Math.floor(t * cFps);
      this.envFrame = Math.floor(t * eFps);
      this.waterFrame = Math.floor(t * wFps);
      this.fastTicked = true;
      this.charTicked = true;
      this.envTicked = true;
      this.waterTicked = true;
      return;
    }

    const nextFastFrame = Math.floor(t * fFps);
    const nextCharFrame = Math.floor(t * cFps);
    const nextEnvFrame = Math.floor(t * eFps);
    const nextWaterFrame = Math.floor(t * wFps);

    this.fastTicked = force || nextFastFrame !== this.fastFrame;
    this.charTicked = force || nextCharFrame !== this.charFrame;
    this.envTicked = force || nextEnvFrame !== this.envFrame;
    this.waterTicked = force || nextWaterFrame !== this.waterFrame;

    this.fastFrame = nextFastFrame;
    this.charFrame = nextCharFrame;
    this.envFrame = nextEnvFrame;
    this.waterFrame = nextWaterFrame;

    this.fastStep = nextFastFrame / fFps;
    this.charStep = nextCharFrame / cFps;
    this.envStep = nextEnvFrame / eFps;
    this.waterStep = nextWaterFrame / wFps;
  }

  /** Quantizes a phase value (radians or cycles) onto the chosen stepped cadence. */
  public quantizePhase(phase: number, stepsPerCycle: number): number {
    if (this.mode === 'smooth' || stepsPerCycle <= 0) return phase;
    const step = (Math.PI * 2) / stepsPerCycle;
    return Math.round(phase / step) * step;
  }
}

export interface SunTintGrade {
  /** Crisp cool morning tint alpha (06:00–09:00) */
  morningCoolAlpha: number;
  /** Warm neutral sunlit highlight alpha (09:00–15:30) */
  dayWarmAlpha: number;
  /** Golden hour amber tint alpha (15:30–18:30) */
  goldenAlpha: number;
  /** Cozy twilight indigo overlay alpha (18:30+) */
  twilightAlpha: number;
  /** Additive radial glow intensity (fades in smoothly from 17:30 -> 19:00+) */
  duskGlowFactor: number;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Pure 4-phase Time-of-Day Sun Tint Curve:
 * - 06:00–09:00: crisp cool highland morning
 * - 09:00–15:30: warm neutral daylight
 * - 15:30–18:30: amber golden hour
 * - 18:30+:      cozy twilight indigo
 * Plus smooth dusk radial light-pool ramp beginning at 17:30 (1050 min).
 */
export function computeSunTintCurve(timeMinutes: number, out?: SunTintGrade): SunTintGrade {
  const res: SunTintGrade = out ?? {
    morningCoolAlpha: 0,
    dayWarmAlpha: 0,
    goldenAlpha: 0,
    twilightAlpha: 0,
    duskGlowFactor: 0,
  };

  // 06:00 (360) -> 09:00 (540): crisp morning cool wash fading gently into daylight
  const morningFade = 1 - smoothstep(6 * 60, 9 * 60, timeMinutes);
  res.morningCoolAlpha = morningFade * 0.085;

  // 09:00 (540) -> 15:30 (930): gentle warm daylight kiss peaking around midday
  const dayIn = smoothstep(8 * 60 + 30, 10 * 60, timeMinutes);
  const dayOut = 1 - smoothstep(14 * 60 + 30, 16 * 60, timeMinutes);
  res.dayWarmAlpha = dayIn * dayOut * 0.032;

  // 15:30 (930) -> 18:30 (1110): golden amber alpenglow peaking around 17:15 and tapering by 19:30
  const goldenIn = smoothstep(15 * 60 + 30, 17 * 60 + 10, timeMinutes);
  const goldenOut = 1 - smoothstep(18 * 60 + 10, 19 * 60 + 45, timeMinutes);
  res.goldenAlpha = goldenIn * goldenOut * 0.145;

  // 18:30 (1110) -> 21:00 (1260): cozy highland twilight indigo
  const twilightRamp = smoothstep(17 * 60 + 45, 20 * 60 + 45, timeMinutes);
  res.twilightAlpha = twilightRamp * 0.34;

  // Diegetic evening glows fade smoothly from 17:30 (1050) to full brightness by 19:15 (1155)
  res.duskGlowFactor = smoothstep(17 * 60 + 30, 19 * 60 + 15, timeMinutes);

  return res;
}

/** Smoothly scales spatial stream/waterfall hum from tile distance (0..maxDistTiles). */
export function computeStreamAttenuation(
  distTiles: number,
  maxDistTiles = STREAM_AUDIO_MAX_TILES
): number {
  if (!Number.isFinite(distTiles) || distTiles < 0) return 0;
  if (maxDistTiles <= 0) return 0;
  const linear = clamp01(1 - distTiles / maxDistTiles);
  // Gentle quadratic roll-off so close banks feel rich and distant fields go silent cleanly
  return linear * linear;
}

/**
 * Classifies the ground material directly beneath `(tx, ty)` for surface-aware footsteps
 * and footstep dust puff suppression.
 */
export function classifyFootstepSurface(
  tx: number,
  ty: number,
  tiles: readonly (readonly TileData[])[],
  map: WorldMapConfig,
  placedObjects?: readonly PlacedObject[]
): FootstepSurface {
  const row = tiles[ty];
  const tile = row?.[tx];
  if (!tile) return 'grass';

  // Bridges, interior timber floors, and the Highland Overlook deck sound like hollow wood
  if (tile.terrain === 'bridge' || tile.terrain === 'interior_wood') return 'wood';
  if (tile.terrain === 'interior_flagstone' || tile.terrain === 'interior_glasshouse_stone') {
    return tile.soil !== 'none' ? 'dirt' : 'cobble';
  }
  if (map.overlookRects) {
    for (let i = 0; i < map.overlookRects.length; i++) {
      const r = map.overlookRects[i];
      if (tx >= r.minTx && tx <= r.maxTx && ty >= r.minTy && ty <= r.maxTy) {
        return 'wood';
      }
    }
  }

  // Placed stone paths & Highland Village cobblestone Market Square plaza
  if (placedObjects) {
    for (let i = 0; i < placedObjects.length; i++) {
      const obj = placedObjects[i];
      if (obj.kind === 'stone_path' && obj.tx === tx && obj.ty === ty) {
        return 'cobble';
      }
    }
  }
  if (map.cobbleRects) {
    for (let i = 0; i < map.cobbleRects.length; i++) {
      const r = map.cobbleRects[i];
      if (tx >= r.minTx && tx <= r.maxTx && ty >= r.minTy && ty <= r.maxTy) {
        return 'cobble';
      }
    }
  }

  // Dirt footpaths & tilled garden beds
  if (tile.terrain === 'path' || tile.soil !== 'none') return 'dirt';

  return 'grass';
}
