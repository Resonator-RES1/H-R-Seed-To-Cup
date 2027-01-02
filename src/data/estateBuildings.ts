/**
 * Estate Building Blueprints, Multi-Day Construction Rules & Highland Inga Shade Trees (Pure Headless TS).
 * Single source of truth for Phase 8A-1 buildings, commission costs, construction durations,
 * interior map links, and 4-day agroforestry shade tree maturation.
 */

import type { WorldMapId } from '../engine/worldConfig';

export type EstateBuildingId = 'cabin' | 'wet_mill' | 'glasshouse' | 'roastery';
export type ConstructibleBuildingId = Exclude<EstateBuildingId, 'cabin'>;

export type BuildingStatus = 'unbuilt' | 'constructing' | 'built';

export interface BuildingProgressState {
  status: BuildingStatus;
  daysRemaining: number;
  totalDays: number;
}

export type EstateBuildingsState = Record<EstateBuildingId, BuildingProgressState>;

export interface EstateBuildingBlueprint {
  id: EstateBuildingId;
  name: string;
  shortName: string;
  role: string;
  exteriorMapId: WorldMapId;
  interiorMapId: WorldMapId;
  exteriorSize: { cols: number; rows: number };
  interiorSize: { cols: number; rows: number };
  costCoins: number;
  costWood: number;
  costStone: number;
  buildDays: number;
  starterUnlocked: boolean;
}

export const ESTATE_BUILDING_IDS: readonly EstateBuildingId[] = [
  'cabin',
  'wet_mill',
  'roastery',
  'glasshouse',
] as const;

export const CONSTRUCTIBLE_BUILDING_IDS: readonly ConstructibleBuildingId[] = [
  'wet_mill',
  'roastery',
  'glasshouse',
] as const;

export const ESTATE_BUILDING_BLUEPRINTS: Readonly<Record<EstateBuildingId, EstateBuildingBlueprint>> =
  {
    cabin: {
      id: 'cabin',
      name: 'Farmhouse Cabin',
      shortName: 'Cabin',
      role: 'Cozy homestead bedroom, crackling hearth, Field Journal desk, and pantry shelf.',
      exteriorMapId: 'hillside_farm',
      interiorMapId: 'cabin_interior',
      exteriorSize: { cols: 6, rows: 5 },
      interiorSize: { cols: 12, rows: 10 },
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      buildDays: 0,
      starterUnlocked: true,
    },
    wet_mill: {
      id: 'wet_mill',
      name: 'Wet Mill Barn',
      shortName: 'Wet Mill',
      role: 'Stream-fed stone wash basin and dedicated station pads for Washed & Honey processing.',
      exteriorMapId: 'processing_terrace',
      interiorMapId: 'wet_mill_interior',
      exteriorSize: { cols: 6, rows: 5 },
      interiorSize: { cols: 14, rows: 10 },
      costCoins: 1500,
      costWood: 80,
      costStone: 40,
      buildDays: 2,
      starterUnlocked: false,
    },
    roastery: {
      id: 'roastery',
      name: 'Roastery & Cupping Shed',
      shortName: 'Roastery',
      role: 'Brick-flue roastery, cupping & blending table, oak aging casks, and festival ribbon wall.',
      exteriorMapId: 'processing_terrace',
      interiorMapId: 'roastery_interior',
      exteriorSize: { cols: 6, rows: 5 },
      interiorSize: { cols: 14, rows: 10 },
      costCoins: 2200,
      costWood: 100,
      costStone: 60,
      buildDays: 3,
      starterUnlocked: false,
    },
    glasshouse: {
      id: 'glasshouse',
      name: 'Highland Glasshouse',
      shortName: 'Glasshouse',
      role: 'Climate-controlled indoor coffee house (~56 tillable tiles) immune to rain stalls year-round.',
      exteriorMapId: 'processing_terrace',
      interiorMapId: 'glasshouse_interior',
      exteriorSize: { cols: 7, rows: 5 },
      interiorSize: { cols: 16, rows: 12 },
      costCoins: 2800,
      costWood: 90,
      costStone: 75,
      buildDays: 4,
      starterUnlocked: false,
    },
  };

export function createInitialEstateBuildingsState(): EstateBuildingsState {
  return {
    cabin: { status: 'built', daysRemaining: 0, totalDays: 0 },
    wet_mill: { status: 'unbuilt', daysRemaining: 0, totalDays: ESTATE_BUILDING_BLUEPRINTS.wet_mill.buildDays },
    glasshouse: {
      status: 'unbuilt',
      daysRemaining: 0,
      totalDays: ESTATE_BUILDING_BLUEPRINTS.glasshouse.buildDays,
    },
    roastery: { status: 'unbuilt', daysRemaining: 0, totalDays: ESTATE_BUILDING_BLUEPRINTS.roastery.buildDays },
  };
}

export function createAllUnlockedEstateBuildingsState(): EstateBuildingsState {
  return {
    cabin: { status: 'built', daysRemaining: 0, totalDays: 0 },
    wet_mill: { status: 'built', daysRemaining: 0, totalDays: ESTATE_BUILDING_BLUEPRINTS.wet_mill.buildDays },
    glasshouse: {
      status: 'built',
      daysRemaining: 0,
      totalDays: ESTATE_BUILDING_BLUEPRINTS.glasshouse.buildDays,
    },
    roastery: { status: 'built', daysRemaining: 0, totalDays: ESTATE_BUILDING_BLUEPRINTS.roastery.buildDays },
  };
}

export function isEstateBuildingUnlocked(
  buildings: EstateBuildingsState,
  id: EstateBuildingId
): boolean {
  return buildings[id]?.status === 'built';
}

export function sanitizeEstateBuildingsState(raw: unknown): EstateBuildingsState {
  const base = createInitialEstateBuildingsState();
  if (!raw || typeof raw !== 'object') return base;
  const rec = raw as Record<string, unknown>;
  for (const id of ESTATE_BUILDING_IDS) {
    if (id === 'cabin') {
      base.cabin = { status: 'built', daysRemaining: 0, totalDays: 0 };
      continue;
    }
    const entry = rec[id];
    const bp = ESTATE_BUILDING_BLUEPRINTS[id];
    if (typeof entry === 'boolean') {
      base[id] = {
        status: entry ? 'built' : 'unbuilt',
        daysRemaining: 0,
        totalDays: bp.buildDays,
      };
    } else if (entry && typeof entry === 'object') {
      const e = entry as Partial<BuildingProgressState>;
      const status: BuildingStatus =
        e.status === 'built' || e.status === 'constructing' || e.status === 'unbuilt'
          ? e.status
          : 'unbuilt';
      const daysRemaining =
        status === 'constructing'
          ? Math.max(1, Math.min(bp.buildDays, Math.floor(Number(e.daysRemaining) || bp.buildDays)))
          : 0;
      base[id] = {
        status,
        daysRemaining,
        totalDays: bp.buildDays,
      };
    }
  }
  return base;
}

export function formatBuildingCostSummary(id: ConstructibleBuildingId): string {
  const bp = ESTATE_BUILDING_BLUEPRINTS[id];
  return `${bp.costCoins.toLocaleString()}c · ${bp.costWood} Timber · ${bp.costStone} Stone · ${bp.buildDays}d`;
}

// ---------------------------------------------------------------------------
// Agroforestry Shade Tree (`highland_inga`) — 4-Day Natural Maturation
// ---------------------------------------------------------------------------

export type ShadeTreeSpecies = 'highland_inga';
export type ShadeTreeStage = 'sapling' | 'young' | 'mature';

export const HIGHLAND_INGA_SAPLING_COST = 120;
export const HIGHLAND_INGA_MATURE_DAYS = 4;

export interface ShadeTreeRecord {
  id: string;
  mapId: WorldMapId;
  tx: number;
  ty: number;
  species: ShadeTreeSpecies;
  daysGrown: number;
  stage: ShadeTreeStage;
}

/**
 * Computes deterministic growth stage from elapsed in-game days:
 * - Day 0..1: `sapling`
 * - Day 2..3: `young`
 * - Day 4+:   `mature` (activates 3×3 dappled shade canopy bonus)
 */
export function computeShadeTreeStage(daysGrown: number): ShadeTreeStage {
  const d = Math.max(0, Math.floor(daysGrown));
  if (d >= HIGHLAND_INGA_MATURE_DAYS) return 'mature';
  if (d >= 2) return 'young';
  return 'sapling';
}

export function sanitizeShadeTrees(raw: unknown): ShadeTreeRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: ShadeTreeRecord[] = [];
  const seenPos = new Set<string>();
  const seenId = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Partial<ShadeTreeRecord>;
    const mapId =
      t.mapId === 'hillside_farm' || t.mapId === 'processing_terrace' ? t.mapId : null;
    if (!mapId || typeof t.tx !== 'number' || typeof t.ty !== 'number') continue;
    const tx = Math.floor(t.tx);
    const ty = Math.floor(t.ty);
    const posKey = `${mapId}:${tx},${ty}`;
    if (seenPos.has(posKey)) continue;
    seenPos.add(posKey);
    const id =
      typeof t.id === 'string' && t.id.length > 0 && !seenId.has(t.id)
        ? t.id
        : `inga_${mapId}_${tx}_${ty}`;
    seenId.add(id);
    const daysGrown = Math.max(0, Math.floor(Number(t.daysGrown) || 0));
    valid.push({
      id,
      mapId,
      tx,
      ty,
      species: 'highland_inga',
      daysGrown,
      stage: computeShadeTreeStage(daysGrown),
    });
  }
  return valid;
}
