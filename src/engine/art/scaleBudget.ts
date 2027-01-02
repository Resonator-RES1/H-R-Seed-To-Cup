/**
 * Pure Headless Scale Baseline & 4-Bit Cardinal Connected-Tile Contract.
 * ZERO PixiJS, React, or DOM imports — validated directly by headless unit tests
 * and consumed by category art compilers at boot time.
 *
 * Coordinate Grid: 1 tile = 16 du = 64 world units (1 du = 4 world units).
 */

import { DESIGN_GRID_SUBDIVISIONS, DESIGN_UNIT, du } from '../worldConfig';

export { DESIGN_GRID_SUBDIVISIONS, DESIGN_UNIT, du };

// ---------------------------------------------------------------------------
// 1. Character-Anchored World Scale Constants (in design units `du`)
// ---------------------------------------------------------------------------

/** Universal yardstick: Player character visual height and width in design units. */
export const CHARACTER_HEIGHT_DU = 25; // 100 world units (1.5625 tiles)
export const CHARACTER_WIDTH_DU = 13; // 52 world units (0.8125 tiles)

/** Semantic human-scale landmarks derived from the character baseline (in `du`). */
export const SCALE_LANDMARKS = {
  groundElevationDu: 0,
  tileSpanDu: DESIGN_GRID_SUBDIVISIONS, // 16 du
  waistHeightDu: 12, // ~48% of character height — crops & worktables cap here
  shoulderHeightDu: 18, // ~72% of character height — shrubs cap here
  characterHeightDu: CHARACTER_HEIGHT_DU, // 25 du
  characterWidthDu: CHARACTER_WIDTH_DU, // 13 du
  doorwayClearanceMinDu: 30, // 1.2x character height so entry reads plausibly
  doorwayClearanceMaxDu: 32,
  treeHeightMinRatio: 2.0, // Trees must be at least 2x character height (50+ du)
} as const;

export type AssetCategory =
  | 'character'
  | 'terrain'
  | 'clutter_crop'
  | 'shrub'
  | 'prop'
  | 'tree'
  | 'structure'
  | 'fx';

export interface CategoryScaleBudget {
  category: AssetCategory;
  label: string;
  minHeightDu: number;
  maxHeightDu: number;
  minWidthDu: number;
  maxWidthDu: number;
  /** Optional base footprint width budget (e.g., 16 du tree trunk tile). */
  baseFootprintDu?: number;
  /** Optional overhead canopy spread budget (trees). */
  minCanopySpreadDu?: number;
  maxCanopySpreadDu?: number;
  /** Optional minimum doorway/eave clearance (structures). */
  minClearanceDu?: number;
  /** Optional minimum height ratio relative to CHARACTER_HEIGHT_DU. */
  minCharacterHeightRatio?: number;
}

export const CATEGORY_SCALE_BUDGETS: Record<AssetCategory, CategoryScaleBudget> = {
  character: {
    category: 'character',
    label: 'Characters (Baseline)',
    minHeightDu: 24,
    maxHeightDu: 28,
    minWidthDu: 12,
    maxWidthDu: 14,
  },
  terrain: {
    category: 'terrain',
    label: 'Terrain & Ground',
    minHeightDu: 0,
    maxHeightDu: 0,
    minWidthDu: 16,
    maxWidthDu: 32,
  },
  clutter_crop: {
    category: 'clutter_crop',
    label: 'Ground Clutter & Crops',
    minHeightDu: 4,
    maxHeightDu: 12,
    minWidthDu: 6,
    maxWidthDu: 14,
  },
  shrub: {
    category: 'shrub',
    label: 'Shrubs & Bushes',
    minHeightDu: 14,
    maxHeightDu: 18,
    minWidthDu: 14,
    maxWidthDu: 18,
  },
  prop: {
    category: 'prop',
    label: 'Props & Workstations',
    minHeightDu: 14,
    maxHeightDu: 24,
    minWidthDu: 14,
    maxWidthDu: 32,
  },
  tree: {
    category: 'tree',
    label: 'Trees & Tall Foliage',
    minHeightDu: 44,
    maxHeightDu: 64,
    minWidthDu: 36,
    maxWidthDu: 48,
    baseFootprintDu: 16,
    minCanopySpreadDu: 36,
    maxCanopySpreadDu: 48,
    minCharacterHeightRatio: SCALE_LANDMARKS.treeHeightMinRatio,
  },
  structure: {
    category: 'structure',
    label: 'Structures & Buildings',
    minHeightDu: 56,
    maxHeightDu: 96,
    minWidthDu: 32,
    maxWidthDu: 116,
    minClearanceDu: SCALE_LANDMARKS.doorwayClearanceMinDu,
  },
  fx: {
    category: 'fx',
    label: 'FX & Diegetic Markers',
    minHeightDu: 0,
    maxHeightDu: 32,
    minWidthDu: 2,
    maxWidthDu: 64,
  },
};

export interface AssetScaleSpec {
  id: string;
  category: AssetCategory;
  /** Visual height above ground plane in `du` (`0` for flat terrain tiles). */
  visualHeightDu: number;
  /** Visual silhouette width (or canopy spread for trees) in `du`. */
  visualWidthDu: number;
  /** Logical bake canvas width in `du` (multiplied by DESIGN_UNIT -> logical world px). */
  canvasWidthDu: number;
  /** Logical bake canvas height in `du` (multiplied by DESIGN_UNIT -> logical world px). */
  canvasHeightDu: number;
  /** Optional base ground footprint width in `du` (trees). */
  baseFootprintDu?: number;
  /** Optional doorway or overhead eave clearance in `du` (structures). */
  clearanceDu?: number;
}

/**
 * Canonical single-source-of-truth dimensions for every procedural world asset.
 * Category compilers derive canvas dimensions and landmarks from this catalog,
 * and headless unit tests assert every entry satisfies its category budget.
 */
export const ASSET_SCALE_SPECS: Readonly<Record<string, AssetScaleSpec>> = {
  // --- Characters (24-28 du H x 12-14 du W) ---
  farmer: {
    id: 'farmer',
    category: 'character',
    visualHeightDu: CHARACTER_HEIGHT_DU, // 25 du
    visualWidthDu: CHARACTER_WIDTH_DU, // 13 du
    canvasWidthDu: 18,
    canvasHeightDu: 30,
  },
  farmer_action: {
    id: 'farmer_action',
    category: 'character',
    visualHeightDu: CHARACTER_HEIGHT_DU, // 25 du
    visualWidthDu: CHARACTER_WIDTH_DU, // 13 du body (+ extended tool arc in canvas)
    canvasWidthDu: 28,
    canvasHeightDu: 30,
  },

  // --- Terrain & Ground (0 du elevation, 16x16 du tiles) ---
  soil_dry: {
    id: 'soil_dry',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 16,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  soil_wet: {
    id: 'soil_wet',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 16,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  stone_path: {
    id: 'stone_path',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 16,
    canvasWidthDu: 18, // 72 logical px (4px centered bleed for ±1.5-2.5 du rough cobble contours)
    canvasHeightDu: 18,
  },
  terrace_wall: {
    id: 'terrace_wall',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 16,
    canvasWidthDu: 16,
    canvasHeightDu: 24, // 96 logical px including 3-5 du cool-umber South shadow skirt
  },
  terrace_stairs: {
    id: 'terrace_stairs',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 16,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  bridge: {
    id: 'bridge',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 32,
    canvasWidthDu: 32,
    canvasHeightDu: 19,
  },

  // --- Ground Clutter & Crops (4-12 du H x 6-14 du W) ---
  crop_stage_0: {
    id: 'crop_stage_0',
    category: 'clutter_crop',
    visualHeightDu: 5,
    visualWidthDu: 7,
    canvasWidthDu: 16,
    canvasHeightDu: 14,
  },
  crop_stage_1: {
    id: 'crop_stage_1',
    category: 'clutter_crop',
    visualHeightDu: 8,
    visualWidthDu: 10,
    canvasWidthDu: 16,
    canvasHeightDu: 14,
  },
  crop_stage_2: {
    id: 'crop_stage_2',
    category: 'clutter_crop',
    visualHeightDu: 11,
    visualWidthDu: 12.5,
    canvasWidthDu: 16,
    canvasHeightDu: 14,
  },
  crop_stage_3: {
    id: 'crop_stage_3',
    category: 'clutter_crop',
    visualHeightDu: 12,
    visualWidthDu: 13.5,
    canvasWidthDu: 16,
    canvasHeightDu: 14,
  },
  boulder: {
    id: 'boulder',
    category: 'clutter_crop',
    visualHeightDu: 9,
    visualWidthDu: 11.5,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  weed: {
    id: 'weed',
    category: 'clutter_crop',
    visualHeightDu: 8,
    visualWidthDu: 11,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  log: {
    id: 'log',
    category: 'clutter_crop',
    visualHeightDu: 9,
    visualWidthDu: 13.5,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },

  // --- Shrubs & Bushes (14-18 du H x 14-18 du W) ---
  bush: {
    id: 'bush',
    category: 'shrub',
    visualHeightDu: 15.5,
    visualWidthDu: 16,
    canvasWidthDu: 18,
    canvasHeightDu: 18,
  },

  // --- Props & Workstations (14-24 du H x 14-32 du W) ---
  storage_chest: {
    id: 'storage_chest',
    category: 'prop',
    visualHeightDu: 14,
    visualWidthDu: 14.5,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  roaster: {
    id: 'roaster',
    category: 'prop',
    visualHeightDu: 23,
    visualWidthDu: 24,
    canvasWidthDu: 33,
    canvasHeightDu: 30,
  },
  drying_rack: {
    id: 'drying_rack',
    category: 'prop',
    visualHeightDu: 18,
    visualWidthDu: 29,
    canvasWidthDu: 34,
    canvasHeightDu: 24,
  },
  signpost: {
    id: 'signpost',
    category: 'prop',
    visualHeightDu: 16,
    visualWidthDu: 16,
    canvasWidthDu: 18,
    canvasHeightDu: 18,
  },
  fence: {
    id: 'fence',
    category: 'prop',
    visualHeightDu: 16,
    visualWidthDu: 16,
    canvasWidthDu: 16,
    canvasHeightDu: 18,
  },

  // --- Trees & Tall Foliage (44-64 du H, 16 du base, 36-48 du canopy, >= 2x character) ---
  pine_tree: {
    id: 'pine_tree',
    category: 'tree',
    visualHeightDu: 56,
    visualWidthDu: 42,
    baseFootprintDu: 16,
    canvasWidthDu: 46,
    canvasHeightDu: 60,
  },
  canopy_tree: {
    id: 'canopy_tree',
    category: 'tree',
    visualHeightDu: 52,
    visualWidthDu: 44,
    baseFootprintDu: 16,
    canvasWidthDu: 48,
    canvasHeightDu: 56,
  },

  // --- Structures & Buildings (56-80+ du H, >= 30 du doorway/eave clearance) ---
  cabin: {
    id: 'cabin',
    category: 'structure',
    visualHeightDu: 70,
    visualWidthDu: 60,
    clearanceDu: 31, // 31 du doorway clearance (> 25 du Farmer)
    canvasWidthDu: 64,
    canvasHeightDu: 74,
  },
  drying_shed: {
    id: 'drying_shed',
    category: 'structure',
    visualHeightDu: 56,
    visualWidthDu: 40,
    clearanceDu: 31, // 31 du shelter eave clearance (> 25 du Farmer)
    canvasWidthDu: 44,
    canvasHeightDu: 58,
  },
  market_stall: {
    id: 'market_stall',
    category: 'structure',
    visualHeightDu: 56,
    visualWidthDu: 48,
    clearanceDu: 31,
    canvasWidthDu: 52,
    canvasHeightDu: 60,
  },
  farm_supply_stall: {
    id: 'farm_supply_stall',
    category: 'structure',
    visualHeightDu: 56,
    visualWidthDu: 48,
    clearanceDu: 31,
    canvasWidthDu: 52,
    canvasHeightDu: 60,
  },
  reserved_lot: {
    id: 'reserved_lot',
    category: 'structure',
    visualHeightDu: 56,
    visualWidthDu: 48,
    clearanceDu: 32,
    canvasWidthDu: 52,
    canvasHeightDu: 60,
  },
  bakery: {
    id: 'bakery',
    category: 'structure',
    visualHeightDu: 72,
    visualWidthDu: 64,
    clearanceDu: 31,
    canvasWidthDu: 68,
    canvasHeightDu: 76,
  },
  supply_shop: {
    id: 'supply_shop',
    category: 'structure',
    visualHeightDu: 70,
    visualWidthDu: 64,
    clearanceDu: 31,
    canvasWidthDu: 68,
    canvasHeightDu: 74,
  },
  cottage_sage: {
    id: 'cottage_sage',
    category: 'structure',
    visualHeightDu: 66,
    visualWidthDu: 50,
    clearanceDu: 31,
    canvasWidthDu: 54,
    canvasHeightDu: 70,
  },
  cottage_ochre: {
    id: 'cottage_ochre',
    category: 'structure',
    visualHeightDu: 66,
    visualWidthDu: 50,
    clearanceDu: 31,
    canvasWidthDu: 54,
    canvasHeightDu: 70,
  },
  wet_mill_barn: {
    id: 'wet_mill_barn',
    category: 'structure',
    visualHeightDu: 84,
    visualWidthDu: 96,
    clearanceDu: 32,
    canvasWidthDu: 100,
    canvasHeightDu: 90,
  },
  glasshouse_ext: {
    id: 'glasshouse_ext',
    category: 'structure',
    visualHeightDu: 84,
    visualWidthDu: 112,
    clearanceDu: 32,
    canvasWidthDu: 116,
    canvasHeightDu: 90,
  },
  roastery_shed: {
    id: 'roastery_shed',
    category: 'structure',
    visualHeightDu: 84,
    visualWidthDu: 96,
    clearanceDu: 32,
    canvasWidthDu: 100,
    canvasHeightDu: 90,
  },
  highland_inga: {
    id: 'highland_inga',
    category: 'tree',
    visualHeightDu: 54,
    visualWidthDu: 46,
    baseFootprintDu: 16,
    canvasWidthDu: 48,
    canvasHeightDu: 56,
  },

  // --- Highland Village Street Props (14-24 du H x 14-32 du W) ---
  village_signpost: {
    id: 'village_signpost',
    category: 'prop',
    visualHeightDu: 16,
    visualWidthDu: 16,
    canvasWidthDu: 18,
    canvasHeightDu: 18,
  },
  mailbox: {
    id: 'mailbox',
    category: 'prop',
    visualHeightDu: 15,
    visualWidthDu: 14,
    canvasWidthDu: 16,
    canvasHeightDu: 18,
  },
  bench: {
    id: 'bench',
    category: 'prop',
    visualHeightDu: 14,
    visualWidthDu: 20,
    canvasWidthDu: 22,
    canvasHeightDu: 18,
  },
  lamp_post: {
    id: 'lamp_post',
    category: 'prop',
    visualHeightDu: 24,
    visualWidthDu: 14,
    canvasWidthDu: 16,
    canvasHeightDu: 28,
  },
  fountain: {
    id: 'fountain',
    category: 'prop',
    visualHeightDu: 22,
    visualWidthDu: 30,
    canvasWidthDu: 34,
    canvasHeightDu: 30,
  },
  planter: {
    id: 'planter',
    category: 'prop',
    visualHeightDu: 14,
    visualWidthDu: 14,
    canvasWidthDu: 16,
    canvasHeightDu: 16,
  },
  spyglass: {
    id: 'spyglass',
    category: 'prop',
    visualHeightDu: 17,
    visualWidthDu: 14,
    canvasWidthDu: 16,
    canvasHeightDu: 20,
  },

  // --- Village Regulars (matches canonical 25 x 13 du character baseline) ---
  village_regular: {
    id: 'village_regular',
    category: 'character',
    visualHeightDu: CHARACTER_HEIGHT_DU,
    visualWidthDu: CHARACTER_WIDTH_DU,
    canvasWidthDu: 18,
    canvasHeightDu: 30,
  },

  // --- Phase 8A-2 Wet Mill, Roastery & Storage Hardware (14-24 du H x 14-32 du W) ---
  depulper_t1: {
    id: 'depulper_t1',
    category: 'prop',
    visualHeightDu: 21,
    visualWidthDu: 24,
    canvasWidthDu: 30,
    canvasHeightDu: 26,
  },
  depulper_t2: {
    id: 'depulper_t2',
    category: 'prop',
    visualHeightDu: 22,
    visualWidthDu: 25,
    canvasWidthDu: 30,
    canvasHeightDu: 26,
  },
  fermenter_t1: {
    id: 'fermenter_t1',
    category: 'prop',
    visualHeightDu: 18,
    visualWidthDu: 24,
    canvasWidthDu: 30,
    canvasHeightDu: 26,
  },
  fermenter_t2: {
    id: 'fermenter_t2',
    category: 'prop',
    visualHeightDu: 19,
    visualWidthDu: 24,
    canvasWidthDu: 30,
    canvasHeightDu: 26,
  },
  fermenter_t3: {
    id: 'fermenter_t3',
    category: 'prop',
    visualHeightDu: 22,
    visualWidthDu: 22,
    canvasWidthDu: 30,
    canvasHeightDu: 26,
  },
  huller_t1: {
    id: 'huller_t1',
    category: 'prop',
    visualHeightDu: 21,
    visualWidthDu: 22,
    canvasWidthDu: 28,
    canvasHeightDu: 26,
  },
  huller_t2: {
    id: 'huller_t2',
    category: 'prop',
    visualHeightDu: 22,
    visualWidthDu: 24,
    canvasWidthDu: 28,
    canvasHeightDu: 26,
  },
  storage_burlap_t1: {
    id: 'storage_burlap_t1',
    category: 'prop',
    visualHeightDu: 18,
    visualWidthDu: 22,
    canvasWidthDu: 28,
    canvasHeightDu: 25,
  },
  storage_hermetic_t2: {
    id: 'storage_hermetic_t2',
    category: 'prop',
    visualHeightDu: 19,
    visualWidthDu: 22,
    canvasWidthDu: 28,
    canvasHeightDu: 25,
  },
  oak_cask_rack: {
    id: 'oak_cask_rack',
    category: 'prop',
    visualHeightDu: 21,
    visualWidthDu: 27,
    canvasWidthDu: 32,
    canvasHeightDu: 26,
  },
  cupping_table: {
    id: 'cupping_table',
    category: 'prop',
    visualHeightDu: 18,
    visualWidthDu: 28,
    canvasWidthDu: 32,
    canvasHeightDu: 25,
  },
  pantry_valve_t2: {
    id: 'pantry_valve_t2',
    category: 'prop',
    visualHeightDu: 21,
    visualWidthDu: 16,
    canvasWidthDu: 20,
    canvasHeightDu: 25,
  },
  pantry_vacuum_t3: {
    id: 'pantry_vacuum_t3',
    category: 'prop',
    visualHeightDu: 21,
    visualWidthDu: 16,
    canvasWidthDu: 20,
    canvasHeightDu: 25,
  },
  roaster_t2_copper: {
    id: 'roaster_t2_copper',
    category: 'prop',
    visualHeightDu: 24,
    visualWidthDu: 26,
    canvasWidthDu: 33,
    canvasHeightDu: 28,
  },
  roaster_t3_artisan: {
    id: 'roaster_t3_artisan',
    category: 'prop',
    visualHeightDu: 24,
    visualWidthDu: 30,
    canvasWidthDu: 33,
    canvasHeightDu: 28,
  },
  wet_mill_pad_empty: {
    id: 'wet_mill_pad_empty',
    category: 'terrain',
    visualHeightDu: 0,
    visualWidthDu: 28,
    canvasWidthDu: 30,
    canvasHeightDu: 26,
  },

  // --- FX & Diegetic Markers ---
  ready_badge: {
    id: 'ready_badge',
    category: 'fx',
    visualHeightDu: 10,
    visualWidthDu: 8,
    canvasWidthDu: 9,
    canvasHeightDu: 11,
  },
  badge_ferment_ready: {
    id: 'badge_ferment_ready',
    category: 'fx',
    visualHeightDu: 10,
    visualWidthDu: 8,
    canvasWidthDu: 9,
    canvasHeightDu: 10,
  },
  badge_ferment_alert: {
    id: 'badge_ferment_alert',
    category: 'fx',
    visualHeightDu: 10,
    visualWidthDu: 8,
    canvasWidthDu: 9,
    canvasHeightDu: 10,
  },
};

export interface ScaleViolation {
  assetId: string;
  category: AssetCategory;
  reason: string;
}

/** Validates a single asset spec against its category's character-relative scale budget. */
export function validateAssetSpec(spec: AssetScaleSpec): ScaleViolation[] {
  const budget = CATEGORY_SCALE_BUDGETS[spec.category];
  const violations: ScaleViolation[] = [];

  if (spec.visualHeightDu < budget.minHeightDu || spec.visualHeightDu > budget.maxHeightDu) {
    violations.push({
      assetId: spec.id,
      category: spec.category,
      reason: `visualHeightDu=${spec.visualHeightDu} outside [${budget.minHeightDu}, ${budget.maxHeightDu}] du for ${budget.label}`,
    });
  }

  if (spec.visualWidthDu < budget.minWidthDu || spec.visualWidthDu > budget.maxWidthDu) {
    violations.push({
      assetId: spec.id,
      category: spec.category,
      reason: `visualWidthDu=${spec.visualWidthDu} outside [${budget.minWidthDu}, ${budget.maxWidthDu}] du for ${budget.label}`,
    });
  }

  if (budget.minCharacterHeightRatio !== undefined) {
    const minByChar = CHARACTER_HEIGHT_DU * budget.minCharacterHeightRatio;
    if (spec.visualHeightDu < minByChar) {
      violations.push({
        assetId: spec.id,
        category: spec.category,
        reason: `visualHeightDu=${spec.visualHeightDu} must be >= ${minByChar} du (${budget.minCharacterHeightRatio}x character height)`,
      });
    }
  }

  if (budget.minCanopySpreadDu !== undefined && budget.maxCanopySpreadDu !== undefined) {
    if (
      spec.visualWidthDu < budget.minCanopySpreadDu ||
      spec.visualWidthDu > budget.maxCanopySpreadDu
    ) {
      violations.push({
        assetId: spec.id,
        category: spec.category,
        reason: `canopy spread=${spec.visualWidthDu} outside [${budget.minCanopySpreadDu}, ${budget.maxCanopySpreadDu}] du`,
      });
    }
  }

  if (budget.baseFootprintDu !== undefined && spec.baseFootprintDu !== budget.baseFootprintDu) {
    violations.push({
      assetId: spec.id,
      category: spec.category,
      reason: `baseFootprintDu=${spec.baseFootprintDu ?? 'undefined'} must equal ${budget.baseFootprintDu} du`,
    });
  }

  if (budget.minClearanceDu !== undefined) {
    if (spec.clearanceDu === undefined || spec.clearanceDu < budget.minClearanceDu) {
      violations.push({
        assetId: spec.id,
        category: spec.category,
        reason: `clearanceDu=${spec.clearanceDu ?? 'undefined'} must be >= ${budget.minClearanceDu} du to clear the ${CHARACTER_HEIGHT_DU} du character`,
      });
    }
  }

  if (spec.canvasWidthDu < spec.visualWidthDu) {
    violations.push({
      assetId: spec.id,
      category: spec.category,
      reason: `canvasWidthDu=${spec.canvasWidthDu} is narrower than visualWidthDu=${spec.visualWidthDu}`,
    });
  }

  if (spec.visualHeightDu > 0 && spec.canvasHeightDu < spec.visualHeightDu) {
    violations.push({
      assetId: spec.id,
      category: spec.category,
      reason: `canvasHeightDu=${spec.canvasHeightDu} is shorter than visualHeightDu=${spec.visualHeightDu}`,
    });
  }

  return violations;
}

/** Validates an entire map of asset specs (defaults to the canonical ASSET_SCALE_SPECS). */
export function validateAllAssetSpecs(
  specs: Readonly<Record<string, AssetScaleSpec>> = ASSET_SCALE_SPECS
): ScaleViolation[] {
  const all: ScaleViolation[] = [];
  for (const spec of Object.values(specs)) {
    all.push(...validateAssetSpec(spec));
  }
  return all;
}

/**
 * Strict headless assertion helper for unit tests:
 * throws a detailed error if any asset drifts outside its category's scale budget.
 */
export function assertScaleBudgetValid(
  specs: Readonly<Record<string, AssetScaleSpec>> = ASSET_SCALE_SPECS
): void {
  const violations = validateAllAssetSpecs(specs);
  if (violations.length > 0) {
    const details = violations.map((v) => `- [${v.category}] ${v.assetId}: ${v.reason}`).join('\n');
    throw new Error(`Scale budget violations detected:\n${details}`);
  }
}

// ---------------------------------------------------------------------------
// 2. 4-Bit Cardinal Neighbor Bitmask Contract (N=1, E=2, S=4, W=8 -> 0..15)
// ---------------------------------------------------------------------------

export const BIT_N = 1;
export const BIT_E = 2;
export const BIT_S = 4;
export const BIT_W = 8;
export const CARDINAL_MASK_COUNT = 16;

export type CardinalMask =
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15;

export type CardinalDir = 'n' | 'e' | 's' | 'w';

export const CARDINAL_DIRS: readonly CardinalDir[] = ['n', 'e', 's', 'w'] as const;

export function hasCardinalNeighbor(mask: number, bit: number): boolean {
  return (mask & bit) !== 0;
}

export function isEdgeExposed(mask: number, bit: number): boolean {
  return (mask & bit) === 0;
}

/**
 * Computes the 4-bit cardinal neighbor mask (N=1, E=2, S=4, W=8) at grid coordinate `(tx, ty)`.
 * `matches(nx, ny)` returns true when the neighboring tile belongs to the same connected surface.
 */
export function computeCardinalMask(
  tx: number,
  ty: number,
  matches: (nx: number, ny: number) => boolean
): CardinalMask {
  let mask = 0;
  if (matches(tx, ty - 1)) mask |= BIT_N;
  if (matches(tx + 1, ty)) mask |= BIT_E;
  if (matches(tx, ty + 1)) mask |= BIT_S;
  if (matches(tx - 1, ty)) mask |= BIT_W;
  return mask as CardinalMask;
}

// ---------------------------------------------------------------------------
// 3. 4-Bit Diagonal Inner-Corner Bitmask Contract (NE=1, SE=2, SW=4, NW=8)
//    Combined with CardinalMask for smooth 8-bit cobblestone L-turns & T-junctions.
// ---------------------------------------------------------------------------

export const CORNER_NE = 1;
export const CORNER_SE = 2;
export const CORNER_SW = 4;
export const CORNER_NW = 8;

export type InnerCornerDir = 'ne' | 'se' | 'sw' | 'nw';

export const INNER_CORNER_DIRS: readonly InnerCornerDir[] = ['ne', 'se', 'sw', 'nw'] as const;

export type InnerCornerMask = CardinalMask;

export function hasInnerCorner(mask: number, bit: number): boolean {
  return (mask & bit) !== 0;
}

/**
 * Computes the 4-bit exposed diagonal inner-corner mask (`NE=1, SE=2, SW=4, NW=8`) for tile `(tx, ty)`.
 * An inner corner bit is active ONLY when BOTH adjacent cardinal neighbors belong to the connected
 * surface AND the shared diagonal neighbor does NOT (exposing a 90-degree concave notch).
 */
export function computeInnerCornerMask(
  tx: number,
  ty: number,
  cardinalMask: number,
  matches: (nx: number, ny: number) => boolean
): InnerCornerMask {
  let mask = 0;
  if (
    (cardinalMask & (BIT_N | BIT_E)) === (BIT_N | BIT_E) &&
    !matches(tx + 1, ty - 1)
  ) {
    mask |= CORNER_NE;
  }
  if (
    (cardinalMask & (BIT_S | BIT_E)) === (BIT_S | BIT_E) &&
    !matches(tx + 1, ty + 1)
  ) {
    mask |= CORNER_SE;
  }
  if (
    (cardinalMask & (BIT_S | BIT_W)) === (BIT_S | BIT_W) &&
    !matches(tx - 1, ty + 1)
  ) {
    mask |= CORNER_SW;
  }
  if (
    (cardinalMask & (BIT_N | BIT_W)) === (BIT_N | BIT_W) &&
    !matches(tx - 1, ty - 1)
  ) {
    mask |= CORNER_NW;
  }
  return mask as InnerCornerMask;
}

