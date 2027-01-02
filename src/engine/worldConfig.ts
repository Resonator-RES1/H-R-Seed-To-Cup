import {
  ACTIVE_MAP,
  FarmMapConfig,
  buildTilesFromMap,
  getMapLandmarks,
} from '../data/maps/hillsideFarm';
import { TILE_SIZE } from './coords';
import { createStateRng, RngFn } from './prng';

export { TILE_SIZE };

/**
 * 16×16 Sub-Tile Logical Design Grid mapped onto TILE_SIZE = 64.
 * Vector recipes author dimensions, joints, rims, and offsets via du(cells)
 * while baking remains smooth 2× HiDPI (128×128 px per tile, displayed at 0.5).
 */
export const DESIGN_GRID_SUBDIVISIONS = 16;
export const DESIGN_UNIT = TILE_SIZE / DESIGN_GRID_SUBDIVISIONS; // 4 world units per design cell

/** Converts logical 0..16 design-grid cells into world units. */
export function du(cells: number): number {
  return cells * DESIGN_UNIT;
}

/** Tier 1 outer silhouette ink weight: 2 world units (4 px at 2× HiDPI). */
export const STROKE_OUTER = du(0.5);
/** Tier 2 tinted interior detail weight: 1 world unit (2 px at 2× HiDPI). */
export const STROKE_INNER = du(0.25);
/** Smallest standalone visual feature allowed in standard world props: 4 world units. */
export const MIN_FEATURE_SIZE = du(1);

export const DEFAULT_MAP: FarmMapConfig = ACTIVE_MAP;
export const GRID_COLS = DEFAULT_MAP.cols;
export const GRID_ROWS = DEFAULT_MAP.rows;
export const WORLD_WIDTH = GRID_COLS * TILE_SIZE;
export const WORLD_HEIGHT = GRID_ROWS * TILE_SIZE;

export const DEFAULT_ZOOM = 1.25;
export const MIN_ZOOM = 0.85;
export const MAX_ZOOM = 2.0;

export const MAX_ENERGY = 120;
export const MAX_WATER = 80;
export const COPPER_ROSE_MAX_WATER = 160;
export const COPPER_MAX_WATER = 200;
export const BRASS_HIGHLAND_MAX_WATER = 240;
export const STARTING_COINS = 280;
export const STARTING_ARABICA_SEEDS = 12;
export const STARTING_BOURBON_SEEDS = 4;
export const STARTING_SEEDS = STARTING_ARABICA_SEEDS;
export const START_TIME_MINUTES = 8 * 60; // 08:00 AM

export const DAYS_PER_SEASON = 14;
export const SEASONS = ['spring', 'summer', 'autumn'] as const;
export type SeasonType = (typeof SEASONS)[number];

export const DRYING_RACK_CAPACITY = 4;
export const LARGE_DRYING_RACK_CAPACITY = 8;
export const DRYING_DAYS_REQUIRED = 2;
export const SUMMER_SUNNY_DRYING_DAYS = 1;
export const RAKE_ENERGY_COST = 2;

export const SEED_PACK_QTY = 4;
export const SEED_PACK_COST = 20;
export const BOURBON_SEED_PACK_QTY = 4;
export const BOURBON_SEED_PACK_COST = 35;
export const GEISHA_SEED_PACK_QTY = 4;
export const GEISHA_SEED_PACK_COST = 60;

export const BOURBON_VALUE_MULTIPLIER = 1.6;
export const GEISHA_VALUE_MULTIPLIER = 2.2;
export const BOURBON_SPECIALTY_BONUS = 1.4;
export const SPECIALTY_GRADE_BONUS = 1.4;

export const REPUTATION_MAX = 100;
export const REPUTATION_TIER_2_MIN = 15;
export const REPUTATION_TIER_3_MIN = 40;
export const REPUTATION_GAIN_STANDARD = 1;
export const REPUTATION_GAIN_SPECIALTY = 2;

export const HOTBAR_SLOTS = 10;
export const BACKPACK_BASE_CAPACITY = 10;
export const BACKPACK_LARGE_CAPACITY = 20;
export const CHEST_CAPACITY = 18;
export const SUPPLY_TRUNK_CAPACITY = 36;

export const BREW_ENERGY_RESTORE = 45;
export const CAFFEINATED_DURATION_MINUTES = 120; // 2 in-game hours
export const CAFFEINATED_SPEED_MULTIPLIER = 1.25;

export const UPGRADE_COSTS = {
  largeDryingRack: 140,
  copperWateringCan: 180,
  coveredDryingShed: 260,
  largeBackpack: 220,
  profilePresetsController: 320,
} as const;

export type UpgradeKey = keyof typeof UPGRADE_COSTS;
export type RoastProfile = 'light' | 'medium' | 'dark';
export type RoastQuality = 'standard' | 'specialty';
export type VarietalId = 'arabica' | 'bourbon' | 'geisha';
export type ProcessingMethod = 'natural' | 'washed' | 'honey' | 'anaerobic';
export type WeatherType = 'sunny' | 'misty' | 'rainy';

export type WorldMapId =
  | 'hillside_farm'
  | 'highland_town'
  | 'processing_terrace'
  | 'cabin_interior'
  | 'wet_mill_interior'
  | 'glasshouse_interior'
  | 'roastery_interior';
export type RegularId = 'maren' | 'rowan' | 'sora' | 'gideon' | 'tamsin';

export interface RegularProgressState {
  friendship: number;
  giftedToday: boolean;
}

export const REGULAR_MAX_FRIENDSHIP = 5;
export const REGULAR_BASE_DELIVERY_COINS = 42;
export const REGULAR_FAVORITE_BONUS = 1.45;
export const REGULAR_PROCESS_BONUS = 1.2;
export const REGULAR_SPECIALTY_BONUS = 1.35;
export const REGULAR_DELIVERY_REPUTATION = 1;

export function formatProcessingMethod(method: ProcessingMethod): string {
  if (method === 'natural') return 'Natural';
  if (method === 'washed') return 'Washed';
  if (method === 'anaerobic') return 'Anaerobic';
  return 'Honey';
}

export interface VarietalSpec {
  id: VarietalId;
  name: string;
  shortName: string;
  daysPerStage: number;
  regrowDays: number;
  valueMultiplier: number;
  seedPackQty: number;
  seedPackCost: number;
  requiredReputation: number;
}

export const VARIETAL_CONFIG: Record<VarietalId, VarietalSpec> = {
  arabica: {
    id: 'arabica',
    name: 'Arabica',
    shortName: 'Arabica',
    daysPerStage: 2,
    regrowDays: 3,
    valueMultiplier: 1.0,
    seedPackQty: SEED_PACK_QTY,
    seedPackCost: SEED_PACK_COST,
    requiredReputation: 0,
  },
  bourbon: {
    id: 'bourbon',
    name: 'Yellow Bourbon',
    shortName: 'Bourbon',
    daysPerStage: 3,
    regrowDays: 4,
    valueMultiplier: BOURBON_VALUE_MULTIPLIER,
    seedPackQty: BOURBON_SEED_PACK_QTY,
    seedPackCost: BOURBON_SEED_PACK_COST,
    requiredReputation: 0,
  },
  geisha: {
    id: 'geisha',
    name: 'Highland Geisha',
    shortName: 'Geisha',
    daysPerStage: 4,
    regrowDays: 5,
    valueMultiplier: GEISHA_VALUE_MULTIPLIER,
    seedPackQty: GEISHA_SEED_PACK_QTY,
    seedPackCost: GEISHA_SEED_PACK_COST,
    requiredReputation: REPUTATION_TIER_2_MIN,
  },
};

export interface ReputationTierInfo {
  tier: 1 | 2 | 3;
  title: string;
  minRep: number;
  nextThreshold: number | null;
}

export function getReputationTier(reputation: number): ReputationTierInfo {
  if (reputation >= REPUTATION_TIER_3_MIN) {
    return {
      tier: 3,
      title: 'Master Roaster',
      minRep: REPUTATION_TIER_3_MIN,
      nextThreshold: null,
    };
  }
  if (reputation >= REPUTATION_TIER_2_MIN) {
    return {
      tier: 2,
      title: 'Highland Artisan',
      minRep: REPUTATION_TIER_2_MIN,
      nextThreshold: REPUTATION_TIER_3_MIN,
    };
  }
  return {
    tier: 1,
    title: 'Local Grower',
    minRep: 0,
    nextThreshold: REPUTATION_TIER_2_MIN,
  };
}

export function getSeasonForDay(totalDay: number): { season: SeasonType; seasonDay: number } {
  const zeroBased = Math.max(0, Math.floor(totalDay) - 1);
  const seasonIdx = Math.floor(zeroBased / DAYS_PER_SEASON) % SEASONS.length;
  const seasonDay = (zeroBased % DAYS_PER_SEASON) + 1;
  return { season: SEASONS[seasonIdx], seasonDay };
}

export function getNextSeason(season: SeasonType): SeasonType {
  const idx = SEASONS.indexOf(season);
  return SEASONS[(idx + 1) % SEASONS.length];
}

export function formatSeasonName(season: SeasonType): string {
  return season[0].toUpperCase() + season.slice(1);
}

/**
 * Seasonal highland weather weights:
 * - Spring: 50% Sunny, 25% Misty, 25% Rainy
 * - Summer: 70% Sunny, 15% Misty, 15% Rainy
 * - Autumn: 40% Sunny, 35% Misty, 25% Rainy
 */
export const SEASON_WEATHER_WEIGHTS: Record<
  SeasonType,
  { sunny: number; misty: number; rainy: number }
> = {
  spring: { sunny: 0.5, misty: 0.25, rainy: 0.25 },
  summer: { sunny: 0.7, misty: 0.15, rainy: 0.15 },
  autumn: { sunny: 0.4, misty: 0.35, rainy: 0.25 },
};

export function rollWeatherForSeason(
  season: SeasonType = 'spring',
  rng: RngFn = createStateRng('weather', season)
): WeatherType {
  const w = SEASON_WEATHER_WEIGHTS[season];
  const r = rng();
  if (r < w.sunny) return 'sunny';
  if (r < w.sunny + w.misty) return 'misty';
  return 'rainy';
}

/** Backwards-compatible weather roll defaulting to Spring seasonal weights. */
export function rollWeather(
  rng: RngFn = createStateRng('weather', 'spring'),
  season: SeasonType = 'spring'
): WeatherType {
  return rollWeatherForSeason(season, rng);
}

export interface RoastedStock {
  light: number;
  medium: number;
  dark: number;
}

export interface FarmUpgrades {
  largeDryingRack: boolean;
  copperWateringCan: boolean;
  coveredDryingShed: boolean;
  largeBackpack: boolean;
  profilePresetsController: boolean;
}

export type DryingInputKind = 'cherries' | 'pulped' | 'washed' | 'fermented';

export interface DryingRackState {
  status: 'empty' | 'drying' | 'ready';
  batchKg: number;
  varietal: VarietalId;
  daysRemaining: number;
  totalDays: number;
  evenlyDried: boolean;
  rakedToday: boolean;
  /** Phase 8A-2: coffee process carried through drying (default 'natural'). */
  processMethod?: ProcessingMethod;
  /** Phase 8A-2: input stage loaded onto bed (cherries -> Green Beans; pulped/washed/fermented -> Dried Parchment). */
  inputKind?: DryingInputKind;
  /** Phase 8A-2: incoming lot grade preserved onto cured output. */
  sourceGrade?: 'specialty' | 'fine' | 'standard' | 'stale';
  /** Phase 8A-2: Exotic Micro-Lot / Over-Fermented tags propagated from Anaerobic tank. */
  exoticMicroLot?: boolean;
  overFermented?: boolean;
  /** Phase 8A-2: Highest rake tier used on this batch (1 = +8%, 2 = +12% & -15% cure time). */
  rakeTierUsed?: 0 | 1 | 2;
}

export function createEmptyDryingRack(): DryingRackState {
  return {
    status: 'empty',
    batchKg: 0,
    varietal: 'arabica',
    daysRemaining: 0,
    totalDays: DRYING_DAYS_REQUIRED,
    evenlyDried: false,
    rakedToday: false,
    processMethod: 'natural',
    inputKind: 'cherries',
    sourceGrade: 'standard',
    exoticMicroLot: false,
    overFermented: false,
    rakeTierUsed: 0,
  };
}

export interface PlacedObject {
  id: string;
  kind: 'storage_chest' | 'extra_drying_rack' | 'stone_path';
  tx: number;
  ty: number;
  width: 1 | 2;
  height: 1;
}

export interface CafeOrder {
  id: string;
  cafeName: string;
  roastProfile: RoastProfile;
  varietal: VarietalId;
  requiredKg: number;
  rewardCoins: number;
  completed: boolean;
}

export const ROAST_PRICE_PER_KG: Record<RoastProfile, number> = {
  light: 35,
  medium: 40,
  dark: 45,
};

const CAFE_NAMES = [
  "Miller's Café",
  'Bramble Bakery',
  'Harbor Espresso',
  'Pinecrest Roastery',
  'Loom & Kettle',
  'Sunbeam Coffee Bar',
] as const;

/**
 * Generates 3 deterministic daily café contracts seeded by day & reputation tier.
 * - Tier 1: Slots 0 & 1 Arabica, Slot 2 Yellow Bourbon (1.6×).
 * - Tier 2+ (15+ Rep): Slot 0 Arabica, Slot 1 alternates Arabica/Bourbon, Slot 2 requests Highland Geisha (2.2×) on even days and Yellow Bourbon (1.6×) on odd days (or Geisha when tier >= 2 and day % 2 === 0, plus guaranteed Geisha on Tier 2+ first refresh!).
 */
export function generateDailyOrders(day: number, reputation = 0): CafeOrder[] {
  const profiles: RoastProfile[] = ['medium', 'light', 'dark'];
  const sizesByDay: [number, number, number][] = [
    [2, 2, 2],
    [4, 2, 4],
    [2, 4, 2],
    [4, 4, 4],
  ];
  const sizes = sizesByDay[(Math.max(1, day) - 1) % sizesByDay.length];
  const tier2Unlocked = reputation >= REPUTATION_TIER_2_MIN;

  return [0, 1, 2].map((slot) => {
    const cafeIdx = (day * 2 + slot) % CAFE_NAMES.length;
    const profile = profiles[(slot + (day - 1)) % profiles.length];
    let varietal: VarietalId = 'arabica';
    if (tier2Unlocked) {
      if (slot === 2) varietal = 'geisha';
      else if (slot === 1) varietal = 'bourbon';
      else varietal = 'arabica';
    } else {
      varietal = slot === 2 ? 'bourbon' : 'arabica';
    }

    const requiredKg = sizes[slot];
    const baseRate = ROAST_PRICE_PER_KG[profile];
    const batchBonus = requiredKg >= 6 ? 25 : requiredKg >= 4 ? 10 : 0;
    const baseCoins = requiredKg * baseRate + batchBonus;
    const multiplier = VARIETAL_CONFIG[varietal].valueMultiplier;
    const rewardCoins = Math.round(baseCoins * multiplier);

    return {
      id: `day-${day}-order-${slot}`,
      cafeName: CAFE_NAMES[cafeIdx],
      roastProfile: profile,
      varietal,
      requiredKg,
      rewardCoins,
      completed: false,
    };
  });
}

export const PALETTE = {
  espressoInk: 0x2b1b17,
  espressoHex: '#2B1B17',
  parchment: 0xfbf1de,
  parchmentHex: '#FBF1DE',
  terracotta: 0xc4512d,
  terracottaHex: '#C4512D',
  terracottaDark: 0x9e3c1e,
  forestCanopy: 0x1c5d49,
  forestCanopyLight: 0x2d7d5e,
  hillsideSage: 0x9bb068,
  hillsideSageAlt: 0x93a860,
  hillsideSageLight: 0xacc078,
  hillsideSageDark: 0x7e944e,
  soilDry: 0xa47551,
  soilDryDark: 0x895d3d,
  soilWet: 0x6e4730,
  soilWetDark: 0x543421,
  soilPuddle: 0x67838c,
  terraceStone: 0x9e9a90,
  terraceStoneDark: 0x7d7970,
  terraceStoneLight: 0xb8b4aa,
  waterMid: 0x5ca4ce,
  waterLight: 0x8cc7e8,
  waterFoam: 0xe7f6fc,
  waterDeep: 0x4586b0,
  dirtPath: 0xdfc390,
  dirtPathEdge: 0xc7a772,
  woodMid: 0xa97449,
  woodLight: 0xc99463,
  woodDark: 0x7b502e,
  cherryRed: 0xd63c2b,
  cherryHighlight: 0xf78674,
  bourbonGold: 0xe8b931,
  bourbonHighlight: 0xfff1a6,
  geishaPearl: 0xf2c9d0,
  geishaHighlight: 0xfff6f8,
  geishaRim: 0xa85f6e,
  blossomWhite: 0xfffaf0,
  blossomCenter: 0xf2c94c,
} as const;

export type TerrainType =
  | 'meadow'
  | 'terrace_grass'
  | 'path'
  | 'cobble_plaza'
  | 'overlook_deck'
  | 'water'
  | 'waterfall'
  | 'bridge'
  | 'terrace_wall'
  | 'terrace_stairs'
  | 'interior_wood'
  | 'interior_flagstone'
  | 'interior_glasshouse_stone'
  | 'interior_wall';

export type SoilState = 'none' | 'dry' | 'wet';

export type CropStage = 0 | 1 | 2 | 3;

export type ClutterType = 'none' | 'boulder' | 'weed' | 'log';

export type PropType =
  | 'none'
  | 'cabin'
  | 'cabin_door'
  | 'roaster'
  | 'drying_rack'
  | 'fence_v'
  | 'signpost'
  | 'village_signpost'
  | 'market_stall'
  | 'farm_supply_stall'
  | 'reserved_lot'
  | 'bakery'
  | 'bakery_window'
  | 'supply_shop'
  | 'cottage_sage'
  | 'cottage_ochre'
  | 'mailbox'
  | 'bench'
  | 'lamp_post'
  | 'fountain'
  | 'planter'
  | 'spyglass'
  | 'pine_tree'
  | 'canopy_tree'
  | 'bush'
  | 'wet_mill_barn'
  | 'glasshouse_ext'
  | 'roastery_shed'
  | 'blueprint_pad'
  | 'construction_frame'
  | 'carpenter_sign'
  | 'cabin_bed'
  | 'journal_desk'
  | 'hearth_fireplace'
  | 'pantry_shelf'
  | 'welcome_mat'
  | 'water_channel'
  | 'water_basin'
  | 'station_pad_depulper'
  | 'station_pad_fermenter'
  | 'station_pad_huller'
  | 'station_pad_storage'
  | 'stone_water_trough'
  | 'roastery_hearth'
  | 'station_pad_roaster'
  | 'station_pad_cupping'
  | 'station_pad_casks'
  | 'ribbon_wall';

export interface TileData {
  tx: number;
  ty: number;
  terrain: TerrainType;
  soil: SoilState;
  cropStage: CropStage | null;
  varietal: VarietalId | null;
  growthDays: number;
  isRegrowing?: boolean;
  clutter: ClutterType;
  prop: PropType;
  /** True only on the anchor tile for multi-tile structures so sprite renders once */
  propAnchor?: boolean;
  /** True if tile can be tilled into farmland */
  plantable: boolean;
  /** Phase 8A-2: Season key (e.g. "1:spring") when pruned with T2 Orchard Shears (+1 bonus cherry yield). */
  prunedSeason?: string;
  /** Phase 8A-2: True if a bonus +1 cherry yield is primed on next harvest. */
  pruneBonusActive?: boolean;
  /** Phase 8A-2: Season key when a propagation cutting was taken with T3 Grafting Shears. */
  cuttingTakenSeason?: string;
}

export type ToolId =
  | 'pickaxe'
  | 'hoe'
  | 'watering_can'
  | 'harvest_basket'
  | 'arabica_seeds'
  | 'shears';

export interface ToolDefinition {
  index: number;
  id: ToolId;
  name: string;
  shortHint: string;
  energyCost: number;
  keyLabel: string;
}

export const TOOLS: readonly ToolDefinition[] = [
  {
    index: 0,
    id: 'pickaxe',
    name: 'Pickaxe',
    shortHint: 'Clear mossy boulders (-4 Energy)',
    energyCost: 4,
    keyLabel: '1',
  },
  {
    index: 1,
    id: 'hoe',
    name: 'Hoe',
    shortHint: 'Till sage meadow soil (-3 Energy)',
    energyCost: 3,
    keyLabel: '2',
  },
  {
    index: 2,
    id: 'watering_can',
    name: 'Watering Can',
    shortHint: 'Water soil (-2 Energy) · Refill at stream',
    energyCost: 2,
    keyLabel: '3',
  },
  {
    index: 3,
    id: 'harvest_basket',
    name: 'Harvest Basket',
    shortHint: 'Harvest ripe red, golden, or pearl cherries (+2 kg)',
    energyCost: 0,
    keyLabel: '4',
  },
  {
    index: 4,
    id: 'arabica_seeds',
    name: 'Coffee Seeds',
    shortHint: 'Plant Arabica, Bourbon, or Geisha on tilled soil',
    energyCost: 0,
    keyLabel: '5',
  },
  {
    index: 5,
    id: 'shears',
    name: 'Shears',
    shortHint: 'Clear weeds & fallen logs (-3 Energy)',
    energyCost: 3,
    keyLabel: '6',
  },
] as const;

const defaultLandmarks = getMapLandmarks(DEFAULT_MAP);

export const PLAYER_SPAWN_TILE = defaultLandmarks.spawnTile;
export const CABIN_DOOR_TILE = defaultLandmarks.cabinDoor;
export const CABIN_PORCH_TILE = defaultLandmarks.cabinPorch;
export const DRYING_RACK_ANCHOR = defaultLandmarks.dryingRackAnchor;
export const ROASTER_ANCHOR = defaultLandmarks.roasterAnchor;
export const SIGNPOST_TILE = defaultLandmarks.signpostTile;

export function createInitialTiles(map: FarmMapConfig = DEFAULT_MAP): TileData[][] {
  return buildTilesFromMap(map);
}
