/**
 * Centralized Live Gameplay Feel, Gait, Reach & Stepped-FPS Tuning Config.
 * Pure headless TypeScript — ZERO PixiJS or React imports.
 *
 * Runtime loop (`WorldStage`, `SteppedClock`, `RegularNpcManager`) reads `getTuning()`
 * synchronously with zero per-frame allocations. Dev builds persist slider edits in
 * `localStorage` and can export a commit-ready `DEFAULT_TUNING` TypeScript snippet.
 */

export interface TuningConfig {
  /** Base Farmer walk speed in tiles per second (1 tile = 64 world units). */
  farmerBaseSpeed: number;
  /** Movement speed multiplier while Caffeinated buff is active. */
  caffeinatedSpeedMult: number;
  /** Ground distance (in tiles) covered per full 2-step Farmer walk cycle. */
  farmerStrideLength: number;
  /** NPC strolling speed expressed as a ratio of `farmerBaseSpeed`. */
  npcSpeedRatio: number;
  /** Ground distance (in tiles) covered per full 2-step NPC walk cycle. */
  npcStrideLength: number;
  /** Grounded tool swing duration (ms) including wind-up and follow-through. */
  toolSwingDurationMs: number;
  /** Maximum Euclidean tool interaction reach in tiles (paired with strict Chebyshev <= 1). */
  toolReachTiles: number;
  /** Fast stepped animation channel rate (tool swings, splashes, bird flaps). */
  fastStepFps: number;
  /** Character stepped animation channel rate (Farmer & NPC limbs, blinks, roaster). */
  charStepFps: number;
  /** Environment stepped animation channel rate (wind sway, smoke, dust, social emotes). */
  envStepFps: number;
  /** Water stepped animation channel rate (foam, stream ripples, rain rings, cat). */
  waterStepFps: number;
  /** Maximum zoom-in factor allowed on camera (dynamic minZoom always overrides lower bound). */
  maxZoom: number;
  /** Mouse-wheel and zoom button step sensitivity multiplier. */
  zoomSensitivity: number;
}

export type TuningKey = keyof TuningConfig;

export type TuningGroupId = 'locomotion' | 'tool' | 'stepped' | 'camera';

export interface TuningSliderSpec {
  key: TuningKey;
  group: TuningGroupId;
  label: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  unit: string;
}

export const DEFAULT_TUNING: Readonly<TuningConfig> = {
  farmerBaseSpeed: 3.2,
  caffeinatedSpeedMult: 1.35,
  farmerStrideLength: 1.62,
  npcSpeedRatio: 0.6,
  npcStrideLength: 1.5,
  toolSwingDurationMs: 340,
  toolReachTiles: 1.45,
  fastStepFps: 15,
  charStepFps: 12,
  envStepFps: 8,
  waterStepFps: 6,
  maxZoom: 2.0,
  zoomSensitivity: 1.0,
} as const;

export const TUNING_SLIDER_SPECS: readonly TuningSliderSpec[] = [
  {
    key: 'farmerBaseSpeed',
    group: 'locomotion',
    label: 'farmerBaseSpeed',
    min: 1.8,
    max: 5.0,
    step: 0.05,
    decimals: 2,
    unit: 'tiles/s',
  },
  {
    key: 'caffeinatedSpeedMult',
    group: 'locomotion',
    label: 'caffeinatedSpeedMult',
    min: 1.05,
    max: 1.8,
    step: 0.05,
    decimals: 2,
    unit: '×',
  },
  {
    key: 'farmerStrideLength',
    group: 'locomotion',
    label: 'farmerStrideLength',
    min: 0.9,
    max: 2.6,
    step: 0.02,
    decimals: 2,
    unit: 'tiles',
  },
  {
    key: 'npcSpeedRatio',
    group: 'locomotion',
    label: 'npcSpeedRatio',
    min: 0.3,
    max: 1.0,
    step: 0.02,
    decimals: 2,
    unit: '×',
  },
  {
    key: 'npcStrideLength',
    group: 'locomotion',
    label: 'npcStrideLength',
    min: 0.9,
    max: 2.4,
    step: 0.02,
    decimals: 2,
    unit: 'tiles',
  },
  {
    key: 'toolSwingDurationMs',
    group: 'tool',
    label: 'toolSwingDurationMs',
    min: 180,
    max: 600,
    step: 10,
    decimals: 0,
    unit: 'ms',
  },
  {
    key: 'toolReachTiles',
    group: 'tool',
    label: 'toolReachTiles',
    min: 1.0,
    max: 1.5,
    step: 0.05,
    decimals: 2,
    unit: 'tiles',
  },
  {
    key: 'fastStepFps',
    group: 'stepped',
    label: 'fastStepFps',
    min: 6,
    max: 30,
    step: 1,
    decimals: 0,
    unit: 'FPS',
  },
  {
    key: 'charStepFps',
    group: 'stepped',
    label: 'charStepFps',
    min: 4,
    max: 24,
    step: 1,
    decimals: 0,
    unit: 'FPS',
  },
  {
    key: 'envStepFps',
    group: 'stepped',
    label: 'envStepFps',
    min: 4,
    max: 20,
    step: 1,
    decimals: 0,
    unit: 'FPS',
  },
  {
    key: 'waterStepFps',
    group: 'stepped',
    label: 'waterStepFps',
    min: 3,
    max: 16,
    step: 1,
    decimals: 0,
    unit: 'FPS',
  },
  {
    key: 'maxZoom',
    group: 'camera',
    label: 'maxZoom',
    min: 1.4,
    max: 3.0,
    step: 0.05,
    decimals: 2,
    unit: '×',
  },
  {
    key: 'zoomSensitivity',
    group: 'camera',
    label: 'zoomSensitivity',
    min: 0.5,
    max: 2.0,
    step: 0.05,
    decimals: 2,
    unit: '×',
  },
] as const;

export const TUNING_STORAGE_KEY = 'hearth_roast_dev_tuning_v1';

const SPEC_BY_KEY: Record<TuningKey, TuningSliderSpec> = TUNING_SLIDER_SPECS.reduce(
  (acc, spec) => {
    acc[spec.key] = spec;
    return acc;
  },
  {} as Record<TuningKey, TuningSliderSpec>
);

export function isDevTuningEnabled(): boolean {
  try {
    const metaEnv = (import.meta as unknown as { env?: { DEV?: boolean } })?.env;
    return Boolean(metaEnv?.DEV);
  } catch {
    return false;
  }
}

export function clampTuningValue<K extends TuningKey>(key: K, raw: number): number {
  const spec = SPEC_BY_KEY[key];
  if (!Number.isFinite(raw)) return DEFAULT_TUNING[key];
  const clamped = Math.max(spec.min, Math.min(spec.max, raw));
  const factor = Math.pow(10, spec.decimals);
  return Math.round(clamped * factor) / factor;
}

export function sanitizeTuningPatch(raw: unknown): TuningConfig {
  const next: TuningConfig = { ...DEFAULT_TUNING };
  if (!raw || typeof raw !== 'object') return next;
  const obj = raw as Record<string, unknown>;
  for (const spec of TUNING_SLIDER_SPECS) {
    const v = obj[spec.key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      next[spec.key] = clampTuningValue(spec.key, v);
    }
  }
  return next;
}

function loadInitialTuning(): TuningConfig {
  if (!isDevTuningEnabled()) return { ...DEFAULT_TUNING };
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return { ...DEFAULT_TUNING };
  }
  try {
    const raw = globalThis.localStorage.getItem(TUNING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TUNING };
    return sanitizeTuningPatch(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TUNING };
  }
}

function persistTuning(config: Readonly<TuningConfig>): void {
  if (!isDevTuningEnabled()) return;
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return;
  try {
    globalThis.localStorage.setItem(TUNING_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

let activeTuning: TuningConfig = loadInitialTuning();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Returns the active tuning snapshot synchronously with zero allocations.
 * Safe to call directly inside `app.ticker` at 60 FPS.
 */
export function getTuning(): Readonly<TuningConfig> {
  return activeTuning;
}

/** Updates one tuning parameter live, persists to `localStorage` in dev builds, and notifies subscribers. */
export function setTuningValue<K extends TuningKey>(key: K, value: number): void {
  const sanitized = clampTuningValue(key, value);
  if (activeTuning[key] === sanitized) return;
  activeTuning = { ...activeTuning, [key]: sanitized };
  persistTuning(activeTuning);
  notifyListeners();
}

/** Replaces multiple tuning parameters at once (useful in tests and presets). */
export function applyTuningPatch(patch: Partial<TuningConfig>): void {
  const merged = sanitizeTuningPatch({ ...activeTuning, ...patch });
  activeTuning = merged;
  persistTuning(activeTuning);
  notifyListeners();
}

/** Restores every constant back to `DEFAULT_TUNING` and clears dev `localStorage` overrides. */
export function resetTuning(): void {
  activeTuning = { ...DEFAULT_TUNING };
  if (
    isDevTuningEnabled() &&
    typeof globalThis !== 'undefined' &&
    'localStorage' in globalThis
  ) {
    try {
      globalThis.localStorage.removeItem(TUNING_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  notifyListeners();
}

/** Subscribes React UI or engine systems to live tuning changes (compatible with `useSyncExternalStore`). */
export function subscribeTuning(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Formats the active tuning object as a commit-ready `DEFAULT_TUNING` TypeScript snippet. */
export function formatTuningAsTypeScript(config: Readonly<TuningConfig> = activeTuning): string {
  const lines = TUNING_SLIDER_SPECS.map((spec) => {
    const val = config[spec.key];
    const formatted = spec.decimals > 0 ? Number(val.toFixed(spec.decimals)) : Math.round(val);
    return `  ${spec.key}: ${formatted},`;
  });
  return `export const DEFAULT_TUNING: Readonly<TuningConfig> = {\n${lines.join('\n')}\n} as const;`;
}
