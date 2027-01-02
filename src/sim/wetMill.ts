/**
 * Pure Headless Wet Mill 4-Process State Machines (Phase 8A-2).
 * Zero PixiJS, React, or DOM imports.
 *
 * Implements:
 *  - Depulper (T1 Hand-Crank 4 kg / T2 Cast-Iron Disc 12 kg): Cherries -> Pulped Mucilage Beans
 *  - Fermentation Vessel (T1 Cedar Wash Tank / T2 Ceramic Vat +clarity / T3 Sealed Anaerobic Tank):
 *      * Washed mode: Pulped Beans -> 1d fermentation -> Washed Parchment
 *      * Anaerobic mode: Whole Cherries -> Day 2-3 target window (Exotic Micro-Lot +35%) vs Day 4+ Over-Fermented (-1 tier)
 *  - Parchment Huller (T1 Wooden Hand Huller / T2 Brass Huller Mill zero-defect): Dried Parchment -> Green Beans
 *  - Pure Drying Bed duration calculator across Natural (3-4d), Honey (2-3d), Washed (2d), Anaerobic (2d),
 *    T2 Brass Aerator Rake (-15%), and T3 Parabolic Solar Bed (-25%).
 */

import {
  InventorySlot,
  ItemStackMeta,
  addItemToSlots,
  getCherryItemId,
  getFermentedItemId,
  getGreenBeansItemId,
  getParchmentItemId,
  getPulpedItemId,
  getSlotItemCount,
  getWashedItemId,
  removeItemFromSlots,
} from '../data/items';
import { getDepulperCapacityForTier } from '../data/hardwareTiers';
import type { DryingInputKind, ProcessingMethod, SeasonType, VarietalId, WeatherType } from '../engine/worldConfig';
import {
  CoffeeGrade,
  gradeToLegacyQuality,
  isCoffeeGrade,
  resolveCoffeeGrade,
  stepGradeDown,
  stepGradeUp,
} from './freshness';

export type WetMillStationId = 'depulper' | 'fermenter' | 'huller';
export type WetMillBatchMode = 'depulp' | 'washed' | 'anaerobic' | 'hull';

export interface WetMillBatchState {
  status: 'idle' | 'active' | 'ready';
  mode: WetMillBatchMode;
  varietal: VarietalId;
  batchKg: number;
  processMethod: ProcessingMethod;
  sourceGrade: CoffeeGrade;
  daysActive: number;
  targetMinDays: number;
  targetMaxDays: number;
  overFermentDay: number;
  exoticMicroLot: boolean;
  overFermented: boolean;
  /** Timestamp/counter bumped whenever a batch starts so diegetic chug SFX/VFX can react. */
  cycleId: number;
}

export interface WetMillStationsState {
  depulper: WetMillBatchState;
  fermenter: WetMillBatchState;
  huller: WetMillBatchState;
}

export interface AnaerobicGaugeReadout {
  zone: 'idle' | 'building' | 'target' | 'overferment';
  /** Normalized 0..1 pressure needle angle */
  needleNormalized: number;
  label: string;
}

export function createIdleWetMillBatch(mode: WetMillBatchMode): WetMillBatchState {
  return {
    status: 'idle',
    mode,
    varietal: 'arabica',
    batchKg: 0,
    processMethod: mode === 'anaerobic' ? 'anaerobic' : mode === 'washed' ? 'washed' : 'honey',
    sourceGrade: 'standard',
    daysActive: 0,
    targetMinDays: mode === 'anaerobic' ? 2 : mode === 'washed' ? 1 : 0,
    targetMaxDays: mode === 'anaerobic' ? 3 : mode === 'washed' ? 1 : 0,
    overFermentDay: mode === 'anaerobic' ? 4 : 0,
    exoticMicroLot: false,
    overFermented: false,
    cycleId: 0,
  };
}

export function createInitialWetMillStations(): WetMillStationsState {
  return {
    depulper: createIdleWetMillBatch('depulp'),
    fermenter: createIdleWetMillBatch('washed'),
    huller: createIdleWetMillBatch('hull'),
  };
}

export function sanitizeWetMillBatch(raw: unknown, fallbackMode: WetMillBatchMode): WetMillBatchState {
  const def = createIdleWetMillBatch(fallbackMode);
  if (!raw || typeof raw !== 'object') return def;
  const o = raw as Record<string, unknown>;
  const status = o.status === 'active' || o.status === 'ready' ? o.status : 'idle';
  const mode: WetMillBatchMode =
    o.mode === 'depulp' || o.mode === 'washed' || o.mode === 'anaerobic' || o.mode === 'hull'
      ? o.mode
      : fallbackMode;
  const varietal: VarietalId =
    o.varietal === 'bourbon' || o.varietal === 'geisha' ? o.varietal : 'arabica';
  const processMethod: ProcessingMethod =
    o.processMethod === 'natural' ||
    o.processMethod === 'honey' ||
    o.processMethod === 'washed' ||
    o.processMethod === 'anaerobic'
      ? o.processMethod
      : def.processMethod;
  const sourceGrade: CoffeeGrade = isCoffeeGrade(o.sourceGrade) ? o.sourceGrade : 'standard';

  return {
    status,
    mode,
    varietal,
    batchKg: typeof o.batchKg === 'number' && Number.isFinite(o.batchKg) ? Math.max(0, Math.floor(o.batchKg)) : 0,
    processMethod,
    sourceGrade,
    daysActive:
      typeof o.daysActive === 'number' && Number.isFinite(o.daysActive)
        ? Math.max(0, Math.floor(o.daysActive))
        : 0,
    targetMinDays:
      typeof o.targetMinDays === 'number' && Number.isFinite(o.targetMinDays)
        ? Math.max(0, Math.floor(o.targetMinDays))
        : def.targetMinDays,
    targetMaxDays:
      typeof o.targetMaxDays === 'number' && Number.isFinite(o.targetMaxDays)
        ? Math.max(0, Math.floor(o.targetMaxDays))
        : def.targetMaxDays,
    overFermentDay:
      typeof o.overFermentDay === 'number' && Number.isFinite(o.overFermentDay)
        ? Math.max(0, Math.floor(o.overFermentDay))
        : def.overFermentDay,
    exoticMicroLot: Boolean(o.exoticMicroLot),
    overFermented: Boolean(o.overFermented),
    cycleId:
      typeof o.cycleId === 'number' && Number.isFinite(o.cycleId) ? Math.max(0, Math.floor(o.cycleId)) : 0,
  };
}

export function sanitizeWetMillStations(raw: unknown): WetMillStationsState {
  if (!raw || typeof raw !== 'object') return createInitialWetMillStations();
  const o = raw as Record<string, unknown>;
  return {
    depulper: sanitizeWetMillBatch(o.depulper, 'depulp'),
    fermenter: sanitizeWetMillBatch(o.fermenter, 'washed'),
    huller: sanitizeWetMillBatch(o.huller, 'hull'),
  };
}

/**
 * Computes drying duration in days for any of the 4 coffee processes,
 * accounting for Summer Sunny warmth, T3 Parabolic Solar Bed (-25%), and T2 Brass Rake (-15%).
 */
export function computeDryingDaysForProcess(opts: {
  processMethod: ProcessingMethod;
  inputKind: DryingInputKind;
  season: SeasonType;
  weather: WeatherType;
  dryingBedTier: 1 | 2 | 3;
  rakeTier?: 0 | 1 | 2;
}): number {
  let baseDays = 3; // Natural cherries: 3d (or 4d in misty/rainy)
  if (opts.processMethod === 'natural' || opts.inputKind === 'cherries') {
    baseDays = opts.season === 'summer' && opts.weather === 'sunny' ? 2 : opts.weather === 'sunny' ? 3 : 4;
  } else if (opts.processMethod === 'honey' || opts.inputKind === 'pulped') {
    baseDays = opts.season === 'summer' && opts.weather === 'sunny' ? 2 : opts.weather === 'sunny' ? 2 : 3;
  } else {
    // Washed & Anaerobic dried parchment: crisp 2 days
    baseDays = 2;
  }

  let speedFactor = 1.0;
  if (opts.dryingBedTier >= 3) speedFactor *= 0.75; // Parabolic Solar Bed: 25% faster
  if ((opts.rakeTier ?? 0) >= 2) speedFactor *= 0.85; // Brass Aerator Rake: -15% cure time

  return Math.max(1, Math.round(baseDays * speedFactor));
}

/**
 * Returns the live diegetic pressure gauge state for the Sealed Anaerobic Tank (and Wash Tank).
 */
export function computeAnaerobicGaugeState(batch: WetMillBatchState): AnaerobicGaugeReadout {
  if (batch.status === 'idle' || batch.batchKg <= 0) {
    return { zone: 'idle', needleNormalized: 0, label: 'Idle · Empty' };
  }
  if (batch.mode === 'washed') {
    if (batch.status === 'ready' || batch.daysActive >= 1) {
      return { zone: 'target', needleNormalized: 0.75, label: 'Washed · Ready to Collect' };
    }
    return { zone: 'building', needleNormalized: 0.35, label: 'Fermenting · 1d left' };
  }

  // Anaerobic Sealed Tank curve: Day 0-1 building, Day 2-3 target window, Day 4+ over-ferment
  if (batch.daysActive >= batch.overFermentDay && batch.overFermentDay > 0) {
    return {
      zone: 'overferment',
      needleNormalized: 0.96,
      label: `Over-Fermented (Day ${batch.daysActive}) · -1 Grade`,
    };
  }
  if (batch.daysActive >= batch.targetMinDays) {
    return {
      zone: 'target',
      needleNormalized: batch.daysActive === batch.targetMinDays ? 0.62 : 0.74,
      label: `Peak Window (Day ${batch.daysActive}/3) · Exotic Micro-Lot!`,
    };
  }
  return {
    zone: 'building',
    needleNormalized: batch.daysActive === 0 ? 0.18 : 0.42,
    label: `Pressurizing · Day ${batch.daysActive}/${batch.targetMinDays}`,
  };
}

/**
 * Finds the best available coffee grade across matching slots for a given itemId.
 */
function peekBestGradeForItem(
  slots: readonly InventorySlot[],
  itemId: ReturnType<typeof getCherryItemId>,
  processFilter?: ProcessingMethod
): { grade: CoffeeGrade; exoticMicroLot: boolean; overFermented: boolean; processMethod?: ProcessingMethod } {
  let bestGrade: CoffeeGrade = 'standard';
  let bestScore = -1;
  let exoticMicroLot = false;
  let overFermented = false;
  let foundProcess: ProcessingMethod | undefined;
  const order: Record<CoffeeGrade, number> = { specialty: 3, fine: 2, standard: 1, stale: 0 };

  for (const s of slots) {
    if (!s || s.itemId !== itemId || s.qty <= 0) continue;
    if (processFilter && s.processMethod && s.processMethod !== processFilter) continue;
    const g = resolveCoffeeGrade(s.grade, s.quality);
    const sc = order[g];
    if (sc > bestScore) {
      bestScore = sc;
      bestGrade = g;
      exoticMicroLot = Boolean(s.exoticMicroLot);
      overFermented = Boolean(s.overFermented);
      foundProcess = s.processMethod;
    }
  }
  return { grade: bestGrade, exoticMicroLot, overFermented, processMethod: foundProcess };
}

/**
 * Loads fresh cherries into the Wet Mill Depulper (`depulperTier >= 1`).
 * Depulping strips outer cherry skin immediately into a Ready batch of Pulped Mucilage Beans.
 */
export function loadDepulperState(
  slots: readonly InventorySlot[],
  stations: WetMillStationsState,
  depulperTier: 0 | 1 | 2,
  varietal: VarietalId,
  requestedKg?: number
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  nextStations: WetMillStationsState;
  batchKg: number;
} {
  if (depulperTier < 1) {
    return {
      ok: false,
      reason: 'Install a Depulper at Rowan’s Farm Supply first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }
  if (stations.depulper.status !== 'idle') {
    return {
      ok: false,
      reason: 'Collect the pulped beans from the Depulper first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const cherryId = getCherryItemId(varietal);
  const avail = getSlotItemCount(slots, cherryId);
  if (avail < 1) {
    return {
      ok: false,
      reason: 'No fresh cherries of this varietal to depulp.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const cap = getDepulperCapacityForTier(depulperTier);
  const batchKg = Math.min(avail, cap, Math.max(1, Math.floor(requestedKg ?? cap)));
  const info = peekBestGradeForItem(slots, cherryId);
  const removed = removeItemFromSlots(slots, cherryId, batchKg);
  if (!removed.ok) {
    return {
      ok: false,
      reason: 'Could not consume cherries.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const nextBatch: WetMillBatchState = {
    status: 'ready',
    mode: 'depulp',
    varietal,
    batchKg,
    processMethod: 'honey',
    sourceGrade: info.grade,
    daysActive: 0,
    targetMinDays: 0,
    targetMaxDays: 0,
    overFermentDay: 0,
    exoticMicroLot: false,
    overFermented: false,
    cycleId: stations.depulper.cycleId + 1,
  };

  return {
    ok: true,
    nextSlots: removed.slots,
    nextStations: { ...stations, depulper: nextBatch },
    batchKg,
  };
}

/**
 * Collects finished Pulped Mucilage Beans from the Depulper into player slots (`ageDays: 0`).
 */
export function collectDepulperState(
  slots: readonly InventorySlot[],
  stations: WetMillStationsState
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  nextStations: WetMillStationsState;
  collectedKg: number;
  varietal: VarietalId;
} {
  const cur = stations.depulper;
  if (cur.status !== 'ready' || cur.batchKg <= 0) {
    return {
      ok: false,
      reason: 'Depulper has nothing ready to collect.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      collectedKg: 0,
      varietal: cur.varietal,
    };
  }
  const outId = getPulpedItemId(cur.varietal);
  const meta: ItemStackMeta = {
    grade: cur.sourceGrade,
    quality: gradeToLegacyQuality(cur.sourceGrade),
    processMethod: 'honey',
    ageDays: 0,
  };
  const added = addItemToSlots(slots, outId, cur.batchKg, meta);
  if (added.added <= 0) {
    return {
      ok: false,
      reason: 'Backpack is full — free a slot first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      collectedKg: 0,
      varietal: cur.varietal,
    };
  }
  const leftover = cur.batchKg - added.added;
  return {
    ok: true,
    nextSlots: added.slots,
    nextStations: {
      ...stations,
      depulper:
        leftover > 0
          ? { ...cur, batchKg: leftover }
          : { ...createIdleWetMillBatch('depulp'), cycleId: cur.cycleId },
    },
    collectedKg: added.added,
    varietal: cur.varietal,
  };
}

/**
 * Loads the Wet Mill Fermentation Vessel in either:
 *  - `'washed'` mode (`tier >= 1`): accepts `pulped_*` beans, ready after 1 day.
 *  - `'anaerobic'` mode (`tier >= 3`): accepts whole `*_cherries`, target pull Day 2-3 (+35% Exotic Micro-Lot), Day 4+ Over-Fermented (-1 grade).
 */
export function loadFermenterState(
  slots: readonly InventorySlot[],
  stations: WetMillStationsState,
  fermenterTier: 0 | 1 | 2 | 3,
  mode: 'washed' | 'anaerobic',
  varietal: VarietalId,
  requestedKg?: number
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  nextStations: WetMillStationsState;
  batchKg: number;
} {
  if (fermenterTier < 1) {
    return {
      ok: false,
      reason: 'Install a Wash Tank at Rowan’s Farm Supply first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }
  if (mode === 'anaerobic' && fermenterTier < 3) {
    return {
      ok: false,
      reason: 'Upgrade to the T3 Sealed Anaerobic Tank to run Anaerobic lots.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }
  if (stations.fermenter.status !== 'idle') {
    return {
      ok: false,
      reason: 'Fermentation vessel is currently occupied.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const inputId = mode === 'anaerobic' ? getCherryItemId(varietal) : getPulpedItemId(varietal);
  const avail = getSlotItemCount(slots, inputId);
  if (avail < 1) {
    return {
      ok: false,
      reason:
        mode === 'anaerobic'
          ? 'No fresh cherries available for the Sealed Anaerobic Tank.'
          : 'No Pulped Mucilage Beans available — run cherries through the Depulper first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const cap = fermenterTier >= 3 ? 8 : fermenterTier === 2 ? 6 : 4;
  const batchKg = Math.min(avail, cap, Math.max(1, Math.floor(requestedKg ?? cap)));
  const info = peekBestGradeForItem(slots, inputId);
  const removed = removeItemFromSlots(slots, inputId, batchKg);
  if (!removed.ok) {
    return {
      ok: false,
      reason: 'Could not consume input beans.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const nextBatch: WetMillBatchState = {
    status: 'active',
    mode,
    varietal,
    batchKg,
    processMethod: mode === 'anaerobic' ? 'anaerobic' : 'washed',
    sourceGrade: info.grade,
    daysActive: 0,
    targetMinDays: mode === 'anaerobic' ? 2 : 1,
    targetMaxDays: mode === 'anaerobic' ? 3 : 1,
    overFermentDay: mode === 'anaerobic' ? 4 : 0,
    exoticMicroLot: false,
    overFermented: false,
    cycleId: stations.fermenter.cycleId + 1,
  };

  return {
    ok: true,
    nextSlots: removed.slots,
    nextStations: { ...stations, fermenter: nextBatch },
    batchKg,
  };
}

/**
 * Collects finished Washed Parchment or Sealed Anaerobic Lot from the Fermentation Vessel.
 * - T2 Glazed Ceramic Vat grants +1 clarity grade boost on Washed batches.
 * - T3 Sealed Anaerobic Tank:
 *     * Pulling on Day 2-3 awards `exoticMicroLot: true` (+35% value) and steps grade up +1 (up to Specialty).
 *     * Pulling on Day 4+ marks `overFermented: true` and steps grade down 1 tier.
 */
export function collectFermenterState(
  slots: readonly InventorySlot[],
  stations: WetMillStationsState,
  fermenterTier: 0 | 1 | 2 | 3
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  nextStations: WetMillStationsState;
  collectedKg: number;
  varietal: VarietalId;
  mode: 'washed' | 'anaerobic';
  exoticMicroLot: boolean;
  overFermented: boolean;
  finalGrade: CoffeeGrade;
} {
  const cur = stations.fermenter;
  const mode: 'washed' | 'anaerobic' = cur.mode === 'anaerobic' ? 'anaerobic' : 'washed';
  if (cur.status !== 'ready' || cur.batchKg <= 0) {
    return {
      ok: false,
      reason:
        cur.status === 'active'
          ? `Still fermenting (Day ${cur.daysActive}/${cur.targetMinDays}).`
          : 'Fermentation vessel is empty.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      collectedKg: 0,
      varietal: cur.varietal,
      mode,
      exoticMicroLot: false,
      overFermented: false,
      finalGrade: cur.sourceGrade,
    };
  }

  let finalGrade: CoffeeGrade = cur.sourceGrade;
  let exoticMicroLot = false;
  let overFermented = false;

  if (mode === 'washed') {
    if (fermenterTier >= 2) {
      finalGrade = stepGradeUp(finalGrade, 1);
    }
  } else {
    // Anaerobic timing window evaluation
    if (cur.daysActive >= cur.overFermentDay && cur.overFermentDay > 0) {
      overFermented = true;
      finalGrade = stepGradeDown(finalGrade, 1, 'cozy').grade;
    } else if (cur.daysActive >= cur.targetMinDays && cur.daysActive <= cur.targetMaxDays) {
      exoticMicroLot = true;
      finalGrade = stepGradeUp(finalGrade, 1);
    }
  }

  const outId = mode === 'anaerobic' ? getFermentedItemId(cur.varietal) : getWashedItemId(cur.varietal);
  const meta: ItemStackMeta = {
    grade: finalGrade,
    quality: gradeToLegacyQuality(finalGrade),
    processMethod: mode,
    exoticMicroLot: exoticMicroLot || undefined,
    overFermented: overFermented || undefined,
    ageDays: 0,
  };

  const added = addItemToSlots(slots, outId, cur.batchKg, meta);
  if (added.added <= 0) {
    return {
      ok: false,
      reason: 'Backpack is full — free a slot first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      collectedKg: 0,
      varietal: cur.varietal,
      mode,
      exoticMicroLot,
      overFermented,
      finalGrade,
    };
  }

  const leftover = cur.batchKg - added.added;
  return {
    ok: true,
    nextSlots: added.slots,
    nextStations: {
      ...stations,
      fermenter:
        leftover > 0
          ? { ...cur, batchKg: leftover }
          : { ...createIdleWetMillBatch(mode), cycleId: cur.cycleId },
    },
    collectedKg: added.added,
    varietal: cur.varietal,
    mode,
    exoticMicroLot,
    overFermented,
    finalGrade,
  };
}

/**
 * Loads Dried Parchment (Honey, Washed, or Anaerobic) into the Parchment Huller (`hullerTier >= 1`).
 * Hulling strips the dried parchment husk immediately into a Ready Green Bean batch.
 */
export function loadHullerState(
  slots: readonly InventorySlot[],
  stations: WetMillStationsState,
  hullerTier: 0 | 1 | 2,
  varietal: VarietalId,
  requestedKg?: number,
  processFilter?: ProcessingMethod
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  nextStations: WetMillStationsState;
  batchKg: number;
} {
  if (hullerTier < 1) {
    return {
      ok: false,
      reason: 'Install a Parchment Huller at Rowan’s Farm Supply first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }
  if (stations.huller.status !== 'idle') {
    return {
      ok: false,
      reason: 'Collect the hulled Green Beans from the Huller first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const parchId = getParchmentItemId(varietal);
  const filter: ItemStackMeta | undefined = processFilter ? { processMethod: processFilter } : undefined;
  const avail = getSlotItemCount(slots, parchId, filter);
  if (avail < 1) {
    return {
      ok: false,
      reason: 'No Dried Parchment available — dry Pulped, Washed, or Anaerobic beans on a Drying Bed first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const cap = hullerTier >= 2 ? 12 : 6;
  const batchKg = Math.min(avail, cap, Math.max(1, Math.floor(requestedKg ?? cap)));
  const info = peekBestGradeForItem(slots, parchId, processFilter);
  const removed = removeItemFromSlots(slots, parchId, batchKg, filter);
  if (!removed.ok) {
    return {
      ok: false,
      reason: 'Could not consume Dried Parchment.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      batchKg: 0,
    };
  }

  const finalGrade: CoffeeGrade =
    hullerTier >= 2 && info.grade === 'standard' && !info.overFermented ? 'fine' : info.grade;

  const nextBatch: WetMillBatchState = {
    status: 'ready',
    mode: 'hull',
    varietal,
    batchKg,
    processMethod: info.processMethod ?? processFilter ?? 'honey',
    sourceGrade: finalGrade,
    daysActive: 0,
    targetMinDays: 0,
    targetMaxDays: 0,
    overFermentDay: 0,
    exoticMicroLot: info.exoticMicroLot,
    overFermented: info.overFermented,
    cycleId: stations.huller.cycleId + 1,
  };

  return {
    ok: true,
    nextSlots: removed.slots,
    nextStations: { ...stations, huller: nextBatch },
    batchKg,
  };
}

/**
 * Collects finished Green Beans from the Parchment Huller (`ageDays: 0` cleanly per Guardrail #1).
 */
export function collectHullerState(
  slots: readonly InventorySlot[],
  stations: WetMillStationsState
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  nextStations: WetMillStationsState;
  collectedKg: number;
  varietal: VarietalId;
  processMethod: ProcessingMethod;
} {
  const cur = stations.huller;
  if (cur.status !== 'ready' || cur.batchKg <= 0) {
    return {
      ok: false,
      reason: 'Parchment Huller has no finished Green Beans ready.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      collectedKg: 0,
      varietal: cur.varietal,
      processMethod: cur.processMethod,
    };
  }

  const greenId = getGreenBeansItemId(cur.varietal);
  const meta: ItemStackMeta = {
    grade: cur.sourceGrade,
    quality: gradeToLegacyQuality(cur.sourceGrade),
    processMethod: cur.processMethod,
    evenlyDried: true,
    exoticMicroLot: cur.exoticMicroLot || undefined,
    overFermented: cur.overFermented || undefined,
    ageDays: 0,
  };

  const added = addItemToSlots(slots, greenId, cur.batchKg, meta);
  if (added.added <= 0) {
    return {
      ok: false,
      reason: 'Backpack is full — free a slot first.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      nextStations: stations,
      collectedKg: 0,
      varietal: cur.varietal,
      processMethod: cur.processMethod,
    };
  }

  const leftover = cur.batchKg - added.added;
  return {
    ok: true,
    nextSlots: added.slots,
    nextStations: {
      ...stations,
      huller:
        leftover > 0
          ? { ...cur, batchKg: leftover }
          : { ...createIdleWetMillBatch('hull'), cycleId: cur.cycleId },
    },
    collectedKg: added.added,
    varietal: cur.varietal,
    processMethod: cur.processMethod,
  };
}

/**
 * Advances overnight Wet Mill fermentation timers across active/ready fermenter tanks.
 * Note: An Anaerobic batch stays interactive while ready on Day 2-3, and if left uncollected
 * into Day 4+, marks `overFermented = true`!
 */
export function advanceWetMillStationsDay(stations: WetMillStationsState): {
  nextStations: WetMillStationsState;
  fermenterBecameReady: boolean;
  anaerobicOverFermented: boolean;
} {
  const f = stations.fermenter;
  if (f.status === 'idle' || f.batchKg <= 0) {
    return {
      nextStations: stations,
      fermenterBecameReady: false,
      anaerobicOverFermented: false,
    };
  }

  const nextDays = f.daysActive + 1;
  let nextStatus: 'idle' | 'active' | 'ready' = f.status;
  let fermenterBecameReady = false;
  let anaerobicOverFermented = false;
  let nextOverFermented = f.overFermented;

  if (f.mode === 'washed') {
    if (f.status === 'active' && nextDays >= Math.max(1, f.targetMinDays)) {
      nextStatus = 'ready';
      fermenterBecameReady = true;
    }
  } else if (f.mode === 'anaerobic') {
    if (nextDays >= f.targetMinDays && f.status === 'active') {
      nextStatus = 'ready';
      fermenterBecameReady = true;
    }
    if (f.overFermentDay > 0 && nextDays >= f.overFermentDay) {
      if (!f.overFermented) anaerobicOverFermented = true;
      nextOverFermented = true;
      nextStatus = 'ready';
    }
  }

  return {
    nextStations: {
      ...stations,
      fermenter: {
        ...f,
        daysActive: nextDays,
        status: nextStatus,
        overFermented: nextOverFermented,
      },
    },
    fermenterBecameReady,
    anaerobicOverFermented,
  };
}
