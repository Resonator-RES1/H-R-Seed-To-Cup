/**
 * Pure Headless Freshness Engine ("Reverse Casks") — Phase 8A-2.
 * Zero PixiJS, React, or DOM imports.
 *
 * Implements the 4-tier quality ladder (`specialty -> fine -> standard -> stale`),
 * Cozy vs. Realistic spoilage hook, three distinct overnight aging curves
 * (Fresh Cherries 2d, Green Beans 14d drift, Roasted Coffee degassing bell curve),
 * storage medium preservation modifiers, and Oak Aging Cask 7-day Barrel-Aged imbuing.
 */

import type { ProcessingMethod, RoastQuality } from '../engine/worldConfig';

export const COFFEE_GRADE_LADDER = ['specialty', 'fine', 'standard', 'stale'] as const;
export type CoffeeGrade = (typeof COFFEE_GRADE_LADDER)[number];

export type SpoilageMode = 'cozy' | 'realistic';
export type FreshnessCategory = 'cherry' | 'green' | 'roasted' | 'none';

export type StorageMediumKind =
  | 'backpack'
  | 'general_chest'
  | 'burlap_sack'
  | 'hermetic_drum'
  | 'oak_cask'
  | 'kraft_bag'
  | 'valve_tin'
  | 'vacuum_canister';

export interface SensoryProfile {
  /** 0..10 scale */
  body: number;
  /** 0..10 scale */
  acidity: number;
  /** 0..10 scale */
  sweetness: number;
  /** 0..10 scale */
  aroma: number;
}

export interface FreshnessState {
  grade: CoffeeGrade;
  ageDays: number;
  caskDays: number;
  barrelAged: boolean;
  exoticMicroLot: boolean;
  overFermented: boolean;
  hermeticSealed: boolean;
  vacuumLocked: boolean;
}

export interface FreshnessTickResult {
  next: FreshnessState;
  deleted: boolean;
  gradeSteppedDown: boolean;
  becameBarrelAged: boolean;
  enteredPeakRested: boolean;
}

export interface FreshnessBadge {
  label: string;
  tone: 'gold' | 'sage' | 'amber' | 'slate' | 'teal' | 'oak' | 'plum' | 'coral';
  isPeakRested: boolean;
}

// ── Freshness Tuning Constants ───────────────────────────────────────────────

export const CHERRY_PEAK_DAYS = 2;
export const GREEN_STABLE_DAYS = 14;
export const GREEN_DRIFT_INTERVAL_DAYS = 14;
export const ROASTED_KRAFT_PEAK_DAYS = 4;
export const ROASTED_VALVE_PEAK_DAYS = 14;
export const ROASTED_FADE_INTERVAL_DAYS = 4;
export const OAK_CASK_AGING_DAYS = 7;

export const GRADE_VALUE_MULTIPLIER: Record<CoffeeGrade, number> = {
  specialty: 1.4,
  fine: 1.15,
  standard: 1.0,
  stale: 0.65,
};

export const PROCESS_VALUE_MULTIPLIER: Record<ProcessingMethod, number> = {
  natural: 1.0,
  honey: 1.12,
  washed: 1.18,
  anaerobic: 1.28,
};

export const PEAK_RESTED_VALUE_BONUS = 1.15; // +15%
export const BARREL_AGED_VALUE_BONUS = 1.3; // +30%
export const EXOTIC_MICROLOT_VALUE_BONUS = 1.35; // +35%

// ── Grade Ladder Helpers ─────────────────────────────────────────────────────

export function isCoffeeGrade(val: unknown): val is CoffeeGrade {
  return val === 'specialty' || val === 'fine' || val === 'standard' || val === 'stale';
}

export function gradeToIndex(grade: CoffeeGrade): number {
  return COFFEE_GRADE_LADDER.indexOf(grade);
}

export function gradeToNumericScore(grade: CoffeeGrade): number {
  // specialty = 3, fine = 2, standard = 1, stale = 0
  return 3 - gradeToIndex(grade);
}

export function numericScoreToGrade(score: number): CoffeeGrade {
  const clamped = Math.max(0, Math.min(3, Math.floor(score + 1e-9)));
  return COFFEE_GRADE_LADDER[3 - clamped];
}

export function formatCoffeeGrade(grade: CoffeeGrade): string {
  switch (grade) {
    case 'specialty':
      return '★ Specialty';
    case 'fine':
      return 'Fine';
    case 'standard':
      return 'Standard';
    case 'stale':
      return 'Stale';
  }
}

export function gradeToLegacyQuality(grade: CoffeeGrade): RoastQuality {
  return grade === 'specialty' ? 'specialty' : 'standard';
}

export function resolveCoffeeGrade(
  explicitGrade?: CoffeeGrade,
  legacyQuality?: RoastQuality
): CoffeeGrade {
  if (explicitGrade && isCoffeeGrade(explicitGrade)) return explicitGrade;
  if (legacyQuality === 'specialty') return 'specialty';
  return 'standard';
}

export function stepGradeDown(
  grade: CoffeeGrade,
  steps = 1,
  spoilageMode: SpoilageMode = 'cozy'
): { grade: CoffeeGrade; spoiledOut: boolean } {
  const curIdx = gradeToIndex(grade);
  const rawIdx = curIdx + Math.max(0, Math.floor(steps));
  if (rawIdx >= COFFEE_GRADE_LADDER.length) {
    if (spoilageMode === 'realistic') {
      return { grade: 'stale', spoiledOut: true };
    }
    return { grade: 'stale', spoiledOut: false };
  }
  return { grade: COFFEE_GRADE_LADDER[rawIdx], spoiledOut: false };
}

export function stepGradeUp(grade: CoffeeGrade, steps = 1): CoffeeGrade {
  const curIdx = gradeToIndex(grade);
  const nextIdx = Math.max(0, curIdx - Math.max(0, Math.floor(steps)));
  return COFFEE_GRADE_LADDER[nextIdx];
}

// ── Degassing & Storage Window Helpers ───────────────────────────────────────

export function getRoastedPeakWindowDays(medium: StorageMediumKind): number {
  if (medium === 'vacuum_canister') return Number.POSITIVE_INFINITY;
  if (medium === 'valve_tin') return ROASTED_VALVE_PEAK_DAYS;
  return ROASTED_KRAFT_PEAK_DAYS;
}

export function isRoastedPeakRested(
  ageDays: number,
  medium: StorageMediumKind = 'backpack',
  vacuumLocked = false
): boolean {
  if (vacuumLocked && ageDays >= 1) return true;
  if (ageDays < 1) return false;
  const peakWindow = getRoastedPeakWindowDays(medium);
  return ageDays <= peakWindow;
}

/**
 * Pure single-day overnight freshness tick for any coffee stack inside any container medium.
 *
 * Curves:
 * 1. Fresh Cherries: Peak Days 0..2; each day past Day 2 steps grade down 1 tier.
 * 2. Green Beans:
 *    - Hermetic GrainPro Drum: freezes `ageDays` indefinitely (`hermeticSealed = true`).
 *    - Oak Aging Cask: pauses seasonal drift; increments `caskDays` and awards `barrelAged` at Day 7.
 *    - Burlap Sack / Backpack / Chest: stable Days 0..14; steps down 1 tier every 14 days starting Day 15.
 * 3. Roasted Coffee:
 *    - Day 0: degassing (standard value).
 *    - Days 1..peakWindow: `★ Peak Rested` (+15% value; 4d Kraft, 14d Valve Tin, ∞ Vacuum Canister).
 *    - Past peakWindow: steps down 1 tier every 4 days (Day 5, 9, 13... in Kraft; Day 15, 19, 23... in Valve Tin).
 *
 * Cozy mode floors all beans at `stale` and never deletes stacks.
 */
export function tickCoffeeFreshnessOneDay(
  category: FreshnessCategory,
  current: Partial<FreshnessState>,
  medium: StorageMediumKind = 'backpack',
  spoilageMode: SpoilageMode = 'cozy'
): FreshnessTickResult {
  const base: FreshnessState = {
    grade: current.grade ?? 'standard',
    ageDays: Math.max(0, Math.floor(current.ageDays ?? 0)),
    caskDays: Math.max(0, Math.floor(current.caskDays ?? 0)),
    barrelAged: Boolean(current.barrelAged),
    exoticMicroLot: Boolean(current.exoticMicroLot),
    overFermented: Boolean(current.overFermented),
    hermeticSealed: Boolean(current.hermeticSealed),
    vacuumLocked: Boolean(current.vacuumLocked),
  };

  if (category === 'none') {
    return {
      next: base,
      deleted: false,
      gradeSteppedDown: false,
      becameBarrelAged: false,
      enteredPeakRested: false,
    };
  }

  // 1. Fresh Cherries (Urgent — 2 Days)
  if (category === 'cherry') {
    const nextAge = base.ageDays + 1;
    let nextGrade = base.grade;
    let deleted = false;
    let stepped = false;
    if (nextAge > CHERRY_PEAK_DAYS) {
      const res = stepGradeDown(base.grade, 1, spoilageMode);
      stepped = res.grade !== base.grade;
      nextGrade = res.grade;
      deleted = res.spoiledOut;
    }
    return {
      next: { ...base, ageDays: nextAge, grade: nextGrade },
      deleted,
      gradeSteppedDown: stepped,
      becameBarrelAged: false,
      enteredPeakRested: false,
    };
  }

  // 2. Green Beans (Slow 14-day Drift, Hermetic Freeze, or 7-day Oak Aging Cask)
  if (category === 'green') {
    if (medium === 'hermetic_drum') {
      return {
        next: { ...base, hermeticSealed: true },
        deleted: false,
        gradeSteppedDown: false,
        becameBarrelAged: false,
        enteredPeakRested: false,
      };
    }

    if (medium === 'oak_cask') {
      const nextCaskDays = base.caskDays + 1;
      const becameBarrelAged = !base.barrelAged && nextCaskDays >= OAK_CASK_AGING_DAYS;
      return {
        next: {
          ...base,
          caskDays: nextCaskDays,
          barrelAged: base.barrelAged || nextCaskDays >= OAK_CASK_AGING_DAYS,
          hermeticSealed: false,
        },
        deleted: false,
        gradeSteppedDown: false,
        becameBarrelAged,
        enteredPeakRested: false,
      };
    }

    const nextAge = base.ageDays + 1;
    let nextGrade = base.grade;
    let deleted = false;
    let stepped = false;
    if (
      nextAge > GREEN_STABLE_DAYS &&
      (nextAge - (GREEN_STABLE_DAYS + 1)) % GREEN_DRIFT_INTERVAL_DAYS === 0
    ) {
      const res = stepGradeDown(base.grade, 1, spoilageMode);
      stepped = res.grade !== base.grade;
      nextGrade = res.grade;
      deleted = res.spoiledOut;
    }
    return {
      next: { ...base, ageDays: nextAge, grade: nextGrade, hermeticSealed: false },
      deleted,
      gradeSteppedDown: stepped,
      becameBarrelAged: false,
      enteredPeakRested: false,
    };
  }

  // 3. Roasted Coffee (Degassing Bell Curve)
  if (medium === 'vacuum_canister') {
    // Allow Day 0 freshly roasted beans to rest 1 day into Peak Rested, then lock indefinitely
    const nextAge = base.ageDays < 1 ? 1 : base.ageDays;
    return {
      next: {
        ...base,
        ageDays: nextAge,
        vacuumLocked: true,
      },
      deleted: false,
      gradeSteppedDown: false,
      becameBarrelAged: false,
      enteredPeakRested: base.ageDays === 0 && nextAge === 1,
    };
  }

  const peakWindow = getRoastedPeakWindowDays(medium);
  const nextAge = base.ageDays + 1;
  const enteredPeakRested = base.ageDays === 0 && nextAge === 1;
  let nextGrade = base.grade;
  let deleted = false;
  let stepped = false;

  if (
    Number.isFinite(peakWindow) &&
    nextAge > peakWindow &&
    (nextAge - (peakWindow + 1)) % ROASTED_FADE_INTERVAL_DAYS === 0
  ) {
    const res = stepGradeDown(base.grade, 1, spoilageMode);
    stepped = res.grade !== base.grade;
    nextGrade = res.grade;
    deleted = res.spoiledOut;
  }

  return {
    next: {
      ...base,
      ageDays: nextAge,
      grade: nextGrade,
      vacuumLocked: false,
    },
    deleted,
    gradeSteppedDown: stepped,
    becameBarrelAged: false,
    enteredPeakRested,
  };
}

/**
 * Concise tabular-nums badge descriptor for tooltips, storage modals, and order cards.
 */
export function describeFreshnessBadge(
  category: FreshnessCategory,
  state: Partial<FreshnessState>,
  medium: StorageMediumKind = 'backpack'
): FreshnessBadge | null {
  if (category === 'none') return null;

  const ageDays = Math.max(0, Math.floor(state.ageDays ?? 0));
  const caskDays = Math.max(0, Math.floor(state.caskDays ?? 0));

  if (category === 'cherry') {
    const left = CHERRY_PEAK_DAYS - ageDays;
    if (left > 0) {
      return { label: `Fresh · ${left}d peak`, tone: 'sage', isPeakRested: false };
    }
    if (left === 0) {
      return { label: 'Dry Today · 0d left', tone: 'amber', isPeakRested: false };
    }
    return { label: `Overripe · ${ageDays}d`, tone: 'plum', isPeakRested: false };
  }

  if (category === 'green') {
    if (state.barrelAged) {
      return { label: 'Barrel-Aged (+30%)', tone: 'oak', isPeakRested: false };
    }
    if (medium === 'oak_cask') {
      return {
        label: `Cask Aging · ${Math.min(OAK_CASK_AGING_DAYS, caskDays)}/${OAK_CASK_AGING_DAYS}d`,
        tone: 'oak',
        isPeakRested: false,
      };
    }
    if (medium === 'hermetic_drum' || state.hermeticSealed) {
      return { label: 'Hermetic Sealed', tone: 'teal', isPeakRested: false };
    }
    const left = Math.max(0, GREEN_STABLE_DAYS - ageDays);
    if (left > 0) {
      return { label: `Green · ${left}d stable`, tone: 'sage', isPeakRested: false };
    }
    return { label: `Aged Green · ${ageDays}d`, tone: 'slate', isPeakRested: false };
  }

  // Roasted coffee
  if (medium === 'vacuum_canister' || state.vacuumLocked) {
    if (ageDays < 1) {
      return { label: 'Fresh · Rest 1d', tone: 'amber', isPeakRested: false };
    }
    return { label: 'Peak Rested · Locked', tone: 'teal', isPeakRested: true };
  }

  if (ageDays < 1) {
    return { label: 'Fresh · Rest 1d', tone: 'amber', isPeakRested: false };
  }

  const peakWindow = getRoastedPeakWindowDays(medium);
  if (ageDays <= peakWindow) {
    const daysLeft = peakWindow - ageDays + 1;
    return {
      label: `Peak Rested · ${daysLeft}d left`,
      tone: 'coral',
      isPeakRested: true,
    };
  }

  return {
    label: `Past Peak · ${ageDays}d`,
    tone: 'slate',
    isPeakRested: false,
  };
}

/**
 * Computes the combined economic multiplier for a coffee lot given its grade, freshness,
 * process method, Barrel-Aged tag, and Exotic Micro-Lot tag.
 */
export function computeCoffeeValueMultiplier(
  opts: {
    grade?: CoffeeGrade;
    quality?: RoastQuality;
    ageDays?: number;
    processMethod?: ProcessingMethod;
    barrelAged?: boolean;
    exoticMicroLot?: boolean;
    vacuumLocked?: boolean;
  },
  medium: StorageMediumKind = 'backpack'
): {
  total: number;
  gradeMult: number;
  processMult: number;
  peakRested: boolean;
  barrelAged: boolean;
  exoticMicroLot: boolean;
} {
  const grade = resolveCoffeeGrade(opts.grade, opts.quality);
  const gradeMult = GRADE_VALUE_MULTIPLIER[grade];
  const processMult = opts.processMethod
    ? PROCESS_VALUE_MULTIPLIER[opts.processMethod] ?? 1.0
    : 1.0;
  const peakRested = isRoastedPeakRested(opts.ageDays ?? 0, medium, Boolean(opts.vacuumLocked));
  const barrelAged = Boolean(opts.barrelAged);
  const exoticMicroLot = Boolean(opts.exoticMicroLot);

  let total = gradeMult * processMult;
  if (peakRested) total *= PEAK_RESTED_VALUE_BONUS;
  if (barrelAged) total *= BARREL_AGED_VALUE_BONUS;
  if (exoticMicroLot) total *= EXOTIC_MICROLOT_VALUE_BONUS;

  return { total, gradeMult, processMult, peakRested, barrelAged, exoticMicroLot };
}
