import { DEFAULT_TUNING, TuningConfig, getTuning } from '../config/tuning';
import {
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  cloneCharacterAppearance,
  sanitizeCharacterAppearance,
} from '../data/characterAppearance';
import {
  CORE_TOOL_ITEM_IDS,
  CRAFTING_RECIPES,
  CoreToolKind,
  DerivedInventorySummary,
  ITEM_REGISTRY,
  InventorySlot,
  ItemId,
  ItemStackMeta,
  ROASTED_ITEM_IDS,
  addItemToSlots,
  canFitItemInSlots,
  createEmptySlots,
  deriveInventoryFromSlots,
  getCherryItemId,
  getCuttingItemId,
  getFermentedItemId,
  getFreshnessCategoryForItem,
  getGreenBeansItemId,
  getParchmentItemId,
  getPulpedItemId,
  getRoastedItemId,
  getSeedItemId,
  getSlotItemCount,
  getToolKindForItem,
  getVarietalForCuttingItem,
  getVarietalForSeedItem,
  getWashedItemId,
  isCuttingItem,
  isGreenBeanItem,
  isPlaceableItem,
  isRoastedCoffeeItem,
  isSeedItem,
  removeItemFromSlots,
  resizeSlots,
  sortItemSlots,
} from '../data/items';
import {
  consumeGlobalItem,
  consumeGlobalItemBundle,
  getGlobalItemCount,
  peekBestGlobalCoffeeMeta,
  quickStackBackpackToContainer,
} from '../sim/globalStorage';
import {
  HIGHLAND_ORE_PACK_QTY,
  HIGHLAND_ORE_SHOP_COST,
  HandToolKey,
  MachineStationKey,
  MachineTiersState,
  OAK_CASK_CAPACITY,
  StorageTiersState,
  StorageUpgradeKey,
  ToolTiersState,
  createInitialMachineTiers,
  createInitialStorageTiers,
  createInitialToolTiers,
  createMaxMachineTiers,
  createMaxStorageTiers,
  createMaxToolTiers,
  getDryingBedCapacityForTier,
  getGeneralChestCapacityForTier,
  getGreenStorageCapacityForTier,
  getGreenStorageMediumForTier,
  getNextMachineUpgradeSpec,
  getNextStorageUpgradeSpec,
  getNextToolUpgradeSpec,
  getRoastedPantryCapacityForTier,
  getRoastedPantryMediumForTier,
  getRoasterMaxBatchForTier,
  getSelectivePickSpecialtyChance,
  getWateringCanMaxWaterForTier,
  sanitizeMachineTiers,
  sanitizeStorageTiers,
  sanitizeToolTiers,
} from '../data/hardwareTiers';
import {
  CONSTRUCTIBLE_BUILDING_IDS,
  ConstructibleBuildingId,
  ESTATE_BUILDING_BLUEPRINTS,
  EstateBuildingId,
  EstateBuildingsState,
  HIGHLAND_INGA_MATURE_DAYS,
  HIGHLAND_INGA_SAPLING_COST,
  ShadeTreeRecord,
  computeShadeTreeStage,
  createAllUnlockedEstateBuildingsState,
  createInitialEstateBuildingsState,
  formatBuildingCostSummary,
  sanitizeEstateBuildingsState,
  sanitizeShadeTrees,
} from '../data/estateBuildings';
import {
  EXTERIOR_ESTATE_MAP_IDS,
  FARMABLE_MAP_IDS,
  MapWarp,
  WORLD_MAP_IDS,
  WorldMapConfig,
  buildTilesFromWorldMap,
  findBuildingAt,
  findMailboxAt,
  findWarpAt,
  getWorldMap,
  getWorldTileFlags,
  isTileInShadeTreeExclusionZone,
  isWorldMapId,
} from '../data/maps/mapRegistry';
import {
  REGULAR_IDS,
  RegularCoffeeMatchResult,
  createInitialRegularsState,
  evaluateRegularCoffeeMatch,
} from '../data/regulars';
import {
  CoffeeGrade,
  SpoilageMode,
  StorageMediumKind,
  computeCoffeeValueMultiplier,
  gradeToLegacyQuality,
  resolveCoffeeGrade,
  tickCoffeeFreshnessOneDay,
} from '../sim/freshness';
import {
  WetMillStationId,
  WetMillStationsState,
  advanceWetMillStationsDay,
  collectDepulperState,
  collectFermenterState,
  collectHullerState,
  createInitialWetMillStations,
  loadDepulperState,
  loadFermenterState,
  loadHullerState,
  sanitizeWetMillStations,
} from '../sim/wetMill';
import {
  CuppingLotSelection,
  craftCustomHouseBlendSlots,
} from '../sim/cupping';
import { tileCenterToWorld, worldToTile } from './coords';
import { createStateRng, RngFn } from './prng';
import {
  AirflowDamperSetting,
  computeRoastedSensoryProfile,
} from './roastLogic';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  BOURBON_SEED_PACK_COST,
  BOURBON_SEED_PACK_QTY,
  BOURBON_SPECIALTY_BONUS,
  BRASS_HIGHLAND_MAX_WATER,
  BREW_ENERGY_RESTORE,
  CAFFEINATED_DURATION_MINUTES,
  CHEST_CAPACITY,
  COPPER_MAX_WATER,
  COPPER_ROSE_MAX_WATER,
  CafeOrder,
  CropStage,
  DAYS_PER_SEASON,
  DRYING_DAYS_REQUIRED,
  DRYING_RACK_CAPACITY,
  DryingInputKind,
  DryingRackState,
  FarmUpgrades,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  HOTBAR_SLOTS,
  LARGE_DRYING_RACK_CAPACITY,
  MAX_ENERGY,
  MAX_WATER,
  PlacedObject,
  ProcessingMethod,
  REGULAR_DELIVERY_REPUTATION,
  REGULAR_MAX_FRIENDSHIP,
  REPUTATION_GAIN_SPECIALTY,
  REPUTATION_GAIN_STANDARD,
  REPUTATION_MAX,
  REPUTATION_TIER_2_MIN,
  REPUTATION_TIER_3_MIN,
  RegularId,
  RegularProgressState,
  RoastProfile,
  RoastQuality,
  SEED_PACK_COST,
  SEED_PACK_QTY,
  SPECIALTY_GRADE_BONUS,
  START_TIME_MINUTES,
  SUMMER_SUNNY_DRYING_DAYS,
  SeasonType,
  TILE_SIZE,
  TOOLS,
  TileData,
  UPGRADE_COSTS,
  UpgradeKey,
  VARIETAL_CONFIG,
  VarietalId,
  WeatherType,
  WorldMapId,
  createEmptyDryingRack,
  generateDailyOrders,
  getNextSeason,
  rollWeatherForSeason,
} from './worldConfig';

export { tileCenterToWorld, worldToTile };

export type Inventory = DerivedInventorySummary;

export type TypedStorageKey = 'greenStorage' | 'oakCask' | 'roastedPantry';

export interface StorageContainersState {
  greenStorage: InventorySlot[];
  oakCask: InventorySlot[];
  roastedPantry: InventorySlot[];
}

export function createInitialStorageContainers(
  storageTiers: StorageTiersState = createInitialStorageTiers()
): StorageContainersState {
  return {
    greenStorage: createEmptySlots(getGreenStorageCapacityForTier(storageTiers.greenStorage)),
    oakCask: createEmptySlots(OAK_CASK_CAPACITY),
    roastedPantry: createEmptySlots(getRoastedPantryCapacityForTier(storageTiers.roastedPantry)),
  };
}

export function sanitizeStorageContainers(
  raw: Partial<StorageContainersState> | undefined | null,
  storageTiers: StorageTiersState
): StorageContainersState {
  const greenCap = getGreenStorageCapacityForTier(storageTiers.greenStorage);
  const pantryCap = getRoastedPantryCapacityForTier(storageTiers.roastedPantry);
  const defaults = createInitialStorageContainers(storageTiers);
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    greenStorage: Array.isArray(raw.greenStorage)
      ? resizeSlots(raw.greenStorage, greenCap)
      : defaults.greenStorage,
    oakCask: Array.isArray(raw.oakCask)
      ? resizeSlots(raw.oakCask, OAK_CASK_CAPACITY)
      : defaults.oakCask,
    roastedPantry: Array.isArray(raw.roastedPantry)
      ? resizeSlots(raw.roastedPantry, pantryCap)
      : defaults.roastedPantry,
  };
}

/** Resolves effective Watering Can max capacity respecting both Phase 8A-2 toolTiers and legacy upgrades. */
export function resolveEffectiveMaxWater(
  upgrades: FarmUpgrades,
  toolTiers: ToolTiersState
): number {
  if (toolTiers.wateringCan >= 3) return BRASS_HIGHLAND_MAX_WATER;
  if (toolTiers.wateringCan === 2) return COPPER_ROSE_MAX_WATER;
  if (upgrades.copperWateringCan) return COPPER_MAX_WATER;
  return MAX_WATER;
}

/** Domain 1: Machines — drying racks, Wet Mill stations, storage chests & placed processing units. */
export interface MachinesDomainState {
  dryingRack: DryingRackState;
  extraDryingRacks: Record<string, DryingRackState>;
  chests: Record<string, InventorySlot[]>;
  placedMachines: PlacedObject[];
  machineTiers: MachineTiersState;
  wetMillStations: WetMillStationsState;
}

/** Domain 2: Crops — active varietal selection & soil/growth lifecycle operating on canonical tiles. */
export interface CropsDomainState {
  activeSeedVarietal: VarietalId;
}

/** Domain 3: Environment — seasonal progression & deterministic weather state. */
export interface EnvironmentDomainState {
  season: SeasonType;
  seasonDay: number;
  weather: WeatherType;
  tomorrowWeather: WeatherType;
}

/** Domain 4: Structures — map footprint, placed stone paths, farm upgrades, estate buildings, shade trees & storage. */
export interface StructuresDomainState {
  mapId: string;
  placedPaths: PlacedObject[];
  upgrades: FarmUpgrades;
  buildingsState: EstateBuildingsState;
  shadeTrees: ShadeTreeRecord[];
  storageTiers: StorageTiersState;
  storageContainers: StorageContainersState;
}

/** Domain 5: Characters — player stamina, watering can, loadout, tool tiers & plain-JSON modular appearance. */
export interface CharactersDomainState {
  energy: number;
  maxEnergy: number;
  waterLevel: number;
  maxWaterLevel: number;
  caffeinatedMinutesRemaining: number;
  activeHotbarRow: number;
  activeHotbarCol: number;
  lockHotbarOnSort: boolean;
  activeToolIndex: number;
  toolTiers: ToolTiersState;
  appearance: CharacterAppearance;
}

export interface SimulationDomains {
  machines: MachinesDomainState;
  crops: CropsDomainState;
  environment: EnvironmentDomainState;
  structures: StructuresDomainState;
  characters: CharactersDomainState;
}

export interface LocationState {
  tiles: TileData[][];
  placedObjects: PlacedObject[];
}

export type WorldLocationsMap = Record<WorldMapId, LocationState>;

export interface SimulationState extends SimulationDomains {
  mapId: string;
  activeMapId: WorldMapId;
  locations: WorldLocationsMap;
  regularsState: Record<RegularId, RegularProgressState>;
  day: number;
  season: SeasonType;
  seasonDay: number;
  timeMinutes: number;
  weather: WeatherType;
  tomorrowWeather: WeatherType;
  reputation: number;
  energy: number;
  maxEnergy: number;
  coins: number;
  backpackCapacity: number;
  backpackSlots: InventorySlot[];
  /** Derived summary kept strictly in sync with backpackSlots + upgrades */
  inventory: Inventory;
  /** Unified 10-slot hotbar cursor: active row (0..rows-1) and column (0..9). */
  activeHotbarRow: number;
  activeHotbarCol: number;
  /** When true, Auto-Sort preserves Row 1 (slots 0..9) tool & loadout positions. */
  lockHotbarOnSort: boolean;
  /** Legacy tool index mirror kept for compatibility with older callers/tests. */
  activeToolIndex: number;
  activeSeedVarietal: VarietalId;
  waterLevel: number;
  maxWaterLevel: number;
  dryingRack: DryingRackState;
  placedObjects: PlacedObject[];
  extraDryingRacks: Record<string, DryingRackState>;
  chests: Record<string, InventorySlot[]>;
  caffeinatedMinutesRemaining: number;
  orders: CafeOrder[];
  tiles: TileData[][];
  buildingsState: EstateBuildingsState;
  shadeTrees: ShadeTreeRecord[];
  completedBuildingsToday: EstateBuildingId[];
  /** Phase 8A-2: Cozy vs. Realistic spoilage config hook (defaults to 'cozy'). */
  spoilageMode: SpoilageMode;
  toolTiers: ToolTiersState;
  machineTiers: MachineTiersState;
  storageTiers: StorageTiersState;
  wetMillStations: WetMillStationsState;
  storageContainers: StorageContainersState;
}

export function createDefaultLocations(
  farmTiles?: TileData[][],
  farmPlacedObjects?: PlacedObject[]
): WorldLocationsMap {
  const result = {} as WorldLocationsMap;
  for (const id of WORLD_MAP_IDS) {
    if (id === 'hillside_farm') {
      result[id] = {
        tiles: farmTiles ?? buildTilesFromWorldMap(getWorldMap(id)),
        placedObjects: farmPlacedObjects ?? [],
      };
    } else {
      result[id] = {
        tiles: buildTilesFromWorldMap(getWorldMap(id)),
        placedObjects: [],
      };
    }
  }
  return result;
}

export function sanitizeRegularsState(
  raw?: Partial<Record<RegularId, Partial<RegularProgressState>>> | null
): Record<RegularId, RegularProgressState> {
  const base = createInitialRegularsState();
  if (!raw || typeof raw !== 'object') return base;
  for (const id of REGULAR_IDS) {
    const entry = raw[id];
    if (entry && typeof entry === 'object') {
      base[id] = {
        friendship:
          typeof entry.friendship === 'number' && Number.isFinite(entry.friendship)
            ? Math.max(0, Math.min(REGULAR_MAX_FRIENDSHIP, Math.floor(entry.friendship)))
            : 0,
        giftedToday: Boolean(entry.giftedToday),
      };
    }
  }
  return base;
}

type Phase8A2OptionalFields =
  | 'spoilageMode'
  | 'toolTiers'
  | 'machineTiers'
  | 'storageTiers'
  | 'wetMillStations'
  | 'storageContainers';

type SyncSimulationInput = Omit<
  SimulationState,
  | keyof SimulationDomains
  | 'activeMapId'
  | 'locations'
  | 'regularsState'
  | 'buildingsState'
  | 'shadeTrees'
  | 'completedBuildingsToday'
  | Phase8A2OptionalFields
> &
  Partial<SimulationDomains> & {
    activeMapId?: WorldMapId;
    locations?: Partial<WorldLocationsMap>;
    regularsState?: Record<RegularId, RegularProgressState>;
    buildingsState?: EstateBuildingsState;
    shadeTrees?: ShadeTreeRecord[];
    completedBuildingsToday?: EstateBuildingId[];
    spoilageMode?: SpoilageMode;
    toolTiers?: ToolTiersState;
    machineTiers?: MachineTiersState;
    storageTiers?: StorageTiersState;
    wetMillStations?: WetMillStationsState;
    storageContainers?: Partial<StorageContainersState>;
  };

/** Builds the five canonical domain blocks from a simulation state snapshot. */
export function buildSimulationDomains(state: SyncSimulationInput): SimulationDomains {
  const farmPlaced =
    state.locations?.hillside_farm?.placedObjects ?? state.placedObjects;
  const placedMachines = farmPlaced.filter(
    (o) => o.kind === 'extra_drying_rack' || o.kind === 'storage_chest'
  );
  const placedPaths = farmPlaced.filter((o) => o.kind === 'stone_path');
  const appearance = state.characters?.appearance
    ? sanitizeCharacterAppearance(state.characters.appearance)
    : cloneCharacterAppearance(DEFAULT_CHARACTER_APPEARANCE);
  const buildingsState = sanitizeEstateBuildingsState(
    state.buildingsState ?? state.structures?.buildingsState
  );
  const shadeTrees = sanitizeShadeTrees(state.shadeTrees ?? state.structures?.shadeTrees);
  const toolTiers = sanitizeToolTiers(state.toolTiers ?? state.characters?.toolTiers);
  const machineTiers = sanitizeMachineTiers(state.machineTiers ?? state.machines?.machineTiers);
  const storageTiers = sanitizeStorageTiers(state.storageTiers ?? state.structures?.storageTiers);
  const wetMillStations = sanitizeWetMillStations(
    state.wetMillStations ?? state.machines?.wetMillStations
  );
  const storageContainers = sanitizeStorageContainers(
    state.storageContainers ?? state.structures?.storageContainers,
    storageTiers
  );

  return {
    machines: {
      dryingRack: state.dryingRack,
      extraDryingRacks: state.extraDryingRacks,
      chests: state.chests,
      placedMachines,
      machineTiers,
      wetMillStations,
    },
    crops: {
      activeSeedVarietal: state.activeSeedVarietal,
    },
    environment: {
      season: state.season,
      seasonDay: state.seasonDay,
      weather: state.weather,
      tomorrowWeather: state.tomorrowWeather,
    },
    structures: {
      mapId: state.activeMapId ?? (isWorldMapId(state.mapId) ? state.mapId : 'hillside_farm'),
      placedPaths,
      upgrades: state.inventory.upgrades,
      buildingsState,
      shadeTrees,
      storageTiers,
      storageContainers,
    },
    characters: {
      energy: state.energy,
      maxEnergy: state.maxEnergy,
      waterLevel: state.waterLevel,
      maxWaterLevel: state.maxWaterLevel,
      caffeinatedMinutesRemaining: state.caffeinatedMinutesRemaining,
      activeHotbarRow: state.activeHotbarRow,
      activeHotbarCol: state.activeHotbarCol,
      lockHotbarOnSort: state.lockHotbarOnSort,
      activeToolIndex: state.activeToolIndex,
      toolTiers,
      appearance,
    },
  };
}

/** Synchronizes all five nested domain sub-objects & multi-location maps onto a SimulationState snapshot. */
export function syncSimulationDomains(state: SyncSimulationInput): SimulationState {
  const activeMapId: WorldMapId = isWorldMapId(state.activeMapId)
    ? state.activeMapId
    : isWorldMapId(state.mapId)
      ? state.mapId
      : 'hillside_farm';

  const defaults = createDefaultLocations(
    activeMapId === 'hillside_farm' ? state.tiles : undefined,
    activeMapId === 'hillside_farm' ? state.placedObjects : undefined
  );
  const baseLocations = {} as WorldLocationsMap;
  for (const id of WORLD_MAP_IDS) {
    baseLocations[id] = state.locations?.[id] ?? defaults[id];
  }

  // Keep active location synced with top-level `tiles` and `placedObjects`
  baseLocations[activeMapId] = {
    tiles: state.tiles,
    placedObjects: state.placedObjects,
  };

  const regularsState = sanitizeRegularsState(state.regularsState);
  const buildingsState = sanitizeEstateBuildingsState(
    state.buildingsState ?? state.structures?.buildingsState
  );
  const shadeTrees = sanitizeShadeTrees(state.shadeTrees ?? state.structures?.shadeTrees);
  const completedBuildingsToday = Array.isArray(state.completedBuildingsToday)
    ? state.completedBuildingsToday
    : [];
  const spoilageMode: SpoilageMode = state.spoilageMode === 'realistic' ? 'realistic' : 'cozy';
  const toolTiers = sanitizeToolTiers(state.toolTiers ?? state.characters?.toolTiers);
  const machineTiers = sanitizeMachineTiers(state.machineTiers ?? state.machines?.machineTiers);
  const storageTiers = sanitizeStorageTiers(state.storageTiers ?? state.structures?.storageTiers);
  const wetMillStations = sanitizeWetMillStations(
    state.wetMillStations ?? state.machines?.wetMillStations
  );
  const storageContainers = sanitizeStorageContainers(
    state.storageContainers ?? state.structures?.storageContainers,
    storageTiers
  );

  const domains = buildSimulationDomains({
    ...state,
    activeMapId,
    locations: baseLocations,
    regularsState,
    buildingsState,
    shadeTrees,
    completedBuildingsToday,
    spoilageMode,
    toolTiers,
    machineTiers,
    storageTiers,
    wetMillStations,
    storageContainers,
  });

  return {
    ...state,
    mapId: activeMapId,
    activeMapId,
    locations: baseLocations,
    regularsState,
    buildingsState,
    shadeTrees,
    completedBuildingsToday,
    spoilageMode,
    toolTiers,
    machineTiers,
    storageTiers,
    wetMillStations,
    storageContainers,
    ...domains,
  };
}

/** Pure transition switching active location while preserving per-location tiles & placed objects. */
export function setActiveMapState(
  state: SimulationState,
  targetMapId: WorldMapId
): SimulationState {
  const currentMapId = state.activeMapId ?? 'hillside_farm';
  const nextLocations = createDefaultLocations();
  for (const id of WORLD_MAP_IDS) {
    if (state.locations?.[id]) {
      nextLocations[id] = state.locations[id];
    }
  }

  // Persist current active map snapshot before switching
  nextLocations[currentMapId] = {
    tiles: state.tiles,
    placedObjects: state.placedObjects,
  };

  const dest = nextLocations[targetMapId];
  return syncSimulationDomains({
    ...state,
    mapId: targetMapId,
    activeMapId: targetMapId,
    locations: nextLocations,
    tiles: dest.tiles,
    placedObjects: dest.placedObjects,
  });
}

/** Pure state update for modifying modular Farmer appearance inside the `characters` domain. */
export function updateCharacterAppearanceState(
  state: SimulationState,
  patch: Partial<CharacterAppearance>
): SimulationState {
  const current = state.characters?.appearance ?? DEFAULT_CHARACTER_APPEARANCE;
  const nextAppearance = sanitizeCharacterAppearance({ ...current, ...patch });
  return syncSimulationDomains({
    ...state,
    characters: {
      ...(state.characters ?? buildSimulationDomains(state).characters),
      appearance: nextAppearance,
    },
  });
}

export type ActionFeedbackKind =
  | 'clear_boulder'
  | 'clear_weed'
  | 'clear_log'
  | 'till'
  | 'untill'
  | 'water'
  | 'refill'
  | 'harvest'
  | 'plant'
  | 'dry_load'
  | 'dry_rake'
  | 'dry_collect'
  | 'roast_complete'
  | 'order_delivered'
  | 'purchase'
  | 'craft'
  | 'place_object'
  | 'brew_cup'
  | 'open_chest'
  | 'open_drying_rack'
  | 'open_market'
  | 'open_supply'
  | 'open_dialogue'
  | 'regular_delivery'
  | 'cabin_door'
  | 'enter_building'
  | 'open_journal'
  | 'plant_shade_tree'
  | 'commission_building'
  | 'prune_bush'
  | 'graft_cutting'
  | 'open_wet_mill'
  | 'open_storage'
  | 'open_cupping'
  | 'prop_info'
  | 'error'
  | 'noop';

export interface ToolActionResult {
  nextState: SimulationState;
  changed: boolean;
  kind: ActionFeedbackKind;
  floatingText?: string;
  tx: number;
  ty: number;
  openSleepModal?: boolean;
  openRoasterModal?: boolean;
  openCityModal?: boolean;
  openMarketModal?: boolean;
  openSupplyModal?: boolean;
  openJournalModal?: boolean;
  openDialogueRegularId?: RegularId;
  openDialogueSource?: 'npc' | 'mailbox' | 'window';
  openChestId?: string;
  openDryingRackId?: 'main' | string;
  /** Phase 8A-2: opens Wet Mill station modal ('depulper' | 'fermenter' | 'huller'). */
  openWetMillStation?: WetMillStationId;
  /** Phase 8A-2: opens typed storage container ('greenStorage' | 'oakCask' | 'roastedPantry'). */
  openStorageModal?: TypedStorageKey;
  /** Phase 8A-2: opens Roastery Cupping & Blending Table modal. */
  openCuppingModal?: boolean;
  /** Building doorway warp triggered on [E] or tap. */
  warpTarget?: MapWarp;
  /** True when Hoe auto-cleared weed clutter into tilled soil in one swing. */
  clearedGrass?: boolean;
}

export type FacingDir = 'down' | 'up' | 'left' | 'right';

export const STRIDE_FREQ = (Math.PI * 2) / (TILE_SIZE * DEFAULT_TUNING.farmerStrideLength);
export const FACING_DEADZONE = 0.08;
export const FACING_HYSTERESIS = 1.22; // new axis must exceed current axis by 22% to switch
export const MOVE_BLEND_IN_RATE = 15;
export const MOVE_BLEND_OUT_RATE = 12;

export interface FarmerLocomotionState {
  facing: FacingDir;
  /** Accumulated ground distance traveled in tiles (pure distance-driven stride). */
  strideDistance: number;
  /** Normalized stride cycle phase in [0, 1); footplants occur strictly at 0.0 and 0.5. */
  stridePhase: number;
  /** Radians phase (`stridePhase * 2π`) consumed by modular 4-directional walk rigs. */
  walkPhase: number;
  moveBlend: number;
}

export function createFarmerLocomotionState(facing: FacingDir = 'down'): FarmerLocomotionState {
  return { facing, strideDistance: 0, stridePhase: 0, walkPhase: 0, moveBlend: 0 };
}

/** Computes world pixels/sec walk speed for the Farmer from live tuning & Caffeinated buff. */
export function computeFarmerMoveSpeedPx(
  isCaffeinated: boolean,
  tuning: Readonly<Pick<TuningConfig, 'farmerBaseSpeed' | 'caffeinatedSpeedMult'>> = DEFAULT_TUNING
): number {
  const baseTilesPerSec = Math.max(0.5, tuning.farmerBaseSpeed);
  const mult = isCaffeinated ? Math.max(1, tuning.caffeinatedSpeedMult) : 1;
  return baseTilesPerSec * mult * TILE_SIZE;
}

/** Computes world pixels/sec strolling speed for Highland Village Regulars from live tuning. */
export function computeNpcMoveSpeedPx(
  tuning: Readonly<Pick<TuningConfig, 'farmerBaseSpeed' | 'npcSpeedRatio'>> = DEFAULT_TUNING
): number {
  return Math.max(0.3, tuning.farmerBaseSpeed * tuning.npcSpeedRatio) * TILE_SIZE;
}

/**
 * Resolves discrete 4-way facing from movement velocity with a deadzone and
 * axis hysteresis so diagonal travel never flickers rapidly between directions.
 * Preserves currentFacing when idle.
 */
export function resolveFacingDirection(
  vx: number,
  vy: number,
  currentFacing: FacingDir
): FacingDir {
  const ax = Math.abs(vx);
  const ay = Math.abs(vy);
  if (ax < FACING_DEADZONE && ay < FACING_DEADZONE) {
    return currentFacing;
  }

  const isCurrentHorizontal = currentFacing === 'left' || currentFacing === 'right';
  if (isCurrentHorizontal) {
    if (ay > ax * FACING_HYSTERESIS) {
      return vy > 0 ? 'down' : 'up';
    }
    if (ax >= FACING_DEADZONE) {
      return vx > 0 ? 'right' : 'left';
    }
    return vy > 0 ? 'down' : 'up';
  }

  if (ax > ay * FACING_HYSTERESIS) {
    return vx > 0 ? 'right' : 'left';
  }
  if (ay >= FACING_DEADZONE) {
    return vy > 0 ? 'down' : 'up';
  }
  return vx > 0 ? 'right' : 'left';
}

/**
 * Advances distance-driven `strideDistance` (tiles) and normalized `stridePhase` [0, 1)
 * in-place with zero heap allocations.
 * Returns `1` on a left footplant (`stridePhase` crossing 0.0), `2` on a right footplant
 * (`stridePhase` crossing 0.5), or `0` when no footplant occurred this tick.
 */
export function advanceStrideByDelta(
  state: FarmerLocomotionState,
  dxWorld: number,
  dyWorld: number,
  strideLengthTiles: number,
  dt: number,
  vx: number,
  vy: number
): 0 | 1 | 2 {
  state.facing = resolveFacingDirection(vx, vy, state.facing);

  const safeDt = Math.max(0, dt);
  const distWorld = Math.hypot(dxWorld, dyWorld);
  const distTiles = distWorld / TILE_SIZE;
  const speedTilesPerSec = safeDt > 0 ? distTiles / safeDt : 0;
  const moving = speedTilesPerSec > 0.05;

  const targetBlend = moving ? 1 : 0;
  const rate = moving ? MOVE_BLEND_IN_RATE : MOVE_BLEND_OUT_RATE;
  state.moveBlend += (targetBlend - state.moveBlend) * (1 - Math.exp(-rate * safeDt));
  if (!moving && state.moveBlend < 0.002) {
    state.moveBlend = 0;
  } else if (moving && state.moveBlend > 0.998) {
    state.moveBlend = 1;
  }

  let footplant: 0 | 1 | 2 = 0;
  if (moving && distTiles > 0) {
    const safeStrideLen = Math.max(0.25, strideLengthTiles);
    const prevPhase = state.stridePhase;
    const deltaPhase = distTiles / safeStrideLen;
    const rawNext = prevPhase + deltaPhase;

    state.strideDistance += distTiles;
    if (state.strideDistance >= 10000) {
      state.strideDistance %= safeStrideLen;
    }

    if (rawNext >= 1.0) {
      footplant = 1; // crossed 0.0 wrap (left footplant)
    } else if (prevPhase < 0.5 && rawNext >= 0.5) {
      footplant = 2; // crossed 0.5 (right footplant)
    }

    state.stridePhase = rawNext - Math.floor(rawNext);
    state.walkPhase = state.stridePhase * Math.PI * 2;
  }

  return footplant;
}

/**
 * Advances distance-driven walkPhase and exponentially damps moveBlend (0..1)
 * in-place so the game loop allocates zero heap objects per tick.
 * Returns true when `stridePhase` crosses `0.0` or `0.5` (exact footplant strike).
 */
export function stepFarmerLocomotion(
  state: FarmerLocomotionState,
  vx: number,
  vy: number,
  actualSpeed: number,
  dt: number,
  strideLengthTiles: number = DEFAULT_TUNING.farmerStrideLength
): boolean {
  const safeDt = Math.max(0, dt);
  const distWorld = Math.max(0, actualSpeed) * safeDt;
  return advanceStrideByDelta(state, distWorld, 0, strideLengthTiles, safeDt, vx, vy) !== 0;
}

export const RAKE_ENERGY_COST = 2;

export function syncDerivedInventory(
  slots: InventorySlot[],
  upgrades: FarmUpgrades
): Inventory {
  return deriveInventoryFromSlots(slots, upgrades);
}

export function getHotbarRowCount(capacity: number): number {
  return Math.max(1, Math.ceil(capacity / HOTBAR_SLOTS));
}

export function getEquippedSlotIndex(
  state: Pick<SimulationState, 'activeHotbarRow' | 'activeHotbarCol' | 'backpackCapacity'>
): number {
  const rowCount = getHotbarRowCount(state.backpackCapacity);
  const row = Math.max(0, Math.min(rowCount - 1, Math.floor(state.activeHotbarRow)));
  const col = Math.max(0, Math.min(HOTBAR_SLOTS - 1, Math.floor(state.activeHotbarCol)));
  return Math.min(Math.max(0, state.backpackCapacity - 1), row * HOTBAR_SLOTS + col);
}

export function getEquippedSlot(
  state: Pick<
    SimulationState,
    'activeHotbarRow' | 'activeHotbarCol' | 'backpackCapacity' | 'backpackSlots'
  >
): InventorySlot {
  const idx = getEquippedSlotIndex(state);
  return state.backpackSlots[idx] ?? null;
}

export function cycleHotbarRowState(
  state: SimulationState,
  delta: 1 | -1 = 1
): { nextState: SimulationState; changed: boolean } {
  const rowCount = getHotbarRowCount(state.backpackCapacity);
  if (rowCount <= 1) {
    return { nextState: state, changed: false };
  }
  const nextRow = (state.activeHotbarRow + delta + rowCount) % rowCount;
  const equipped = state.backpackSlots[nextRow * HOTBAR_SLOTS + state.activeHotbarCol] ?? null;
  const nextVarietal = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
  return {
    changed: nextRow !== state.activeHotbarRow,
    nextState: syncSimulationDomains({
      ...state,
      activeHotbarRow: nextRow,
      activeSeedVarietal: nextVarietal ?? state.activeSeedVarietal,
    }),
  };
}

/**
 * Finds the next carried seed packet slot index (wrapping around) for quick Q switching.
 */
export function findNextSeedSlotIndex(
  slots: readonly InventorySlot[],
  currentFlatIdx: number
): number | null {
  if (slots.length === 0) return null;
  for (let offset = 1; offset <= slots.length; offset++) {
    const idx = (currentFlatIdx + offset + slots.length) % slots.length;
    const slot = slots[idx];
    if (slot && slot.qty > 0 && isSeedItem(slot.itemId)) {
      return idx;
    }
  }
  return null;
}

/**
 * Helper to create initial unified backpack slots:
 * Row 1 Slots 1-5 hold the 5 core farm tools; Slots 6-7 hold starter Arabica & Bourbon seeds.
 */
export function createInitialBackpackSlots(
  capacity = BACKPACK_BASE_CAPACITY,
  arabicaSeeds = 12,
  bourbonSeeds = 4
): InventorySlot[] {
  let slots = createEmptySlots(Math.max(capacity, HOTBAR_SLOTS));
  for (let i = 0; i < CORE_TOOL_ITEM_IDS.length && i < slots.length; i++) {
    slots[i] = { itemId: CORE_TOOL_ITEM_IDS[i], qty: 1 };
  }
  if (arabicaSeeds > 0) {
    slots = addItemToSlots(slots, 'arabica_seeds', arabicaSeeds).slots;
  }
  if (bourbonSeeds > 0) {
    slots = addItemToSlots(slots, 'bourbon_seeds', bourbonSeeds).slots;
  }
  return slots;
}

/**
 * Builds clean backpack slots from a flat legacy Inventory object (used by unit tests & migrations).
 */
export function slotsFromLegacyInventory(
  inv: Partial<Inventory>,
  capacity = BACKPACK_BASE_CAPACITY
): InventorySlot[] {
  let slots = createEmptySlots(capacity);
  const add = (id: ItemId, qty?: number) => {
    if (qty && qty > 0) {
      slots = addItemToSlots(slots, id, qty).slots;
    }
  };
  add('arabica_cherries', inv.cherriesKg);
  add('bourbon_cherries', inv.bourbonCherriesKg);
  add('geisha_cherries', inv.geishaCherriesKg);
  add('green_beans', inv.greenBeansKg);
  add('bourbon_green_beans', inv.bourbonGreenBeansKg);
  add('geisha_green_beans', inv.geishaGreenBeansKg);
  add('roast_light', inv.roasted?.light);
  add('roast_medium', inv.roasted?.medium);
  add('roast_dark', inv.roasted?.dark);
  add('bourbon_roast_light', inv.bourbonRoasted?.light);
  add('bourbon_roast_medium', inv.bourbonRoasted?.medium);
  add('bourbon_roast_dark', inv.bourbonRoasted?.dark);
  add('geisha_roast_light', inv.geishaRoasted?.light);
  add('geisha_roast_medium', inv.geishaRoasted?.medium);
  add('geisha_roast_dark', inv.geishaRoasted?.dark);
  add('wood', inv.wood);
  add('stone', inv.stone);
  add('fiber', inv.fiber);
  add('arabica_seeds', inv.arabicaSeeds);
  add('bourbon_seeds', inv.bourbonSeeds);
  add('geisha_seeds', inv.geishaSeeds);
  return slots;
}

export function isInBounds(tx: number, ty: number, tiles?: TileData[][]): boolean {
  const rows = tiles ? tiles.length : 0;
  const cols = rows > 0 ? tiles![0].length : 0;
  if (!tiles) return tx >= 0 && ty >= 0;
  return tx >= 0 && tx < cols && ty >= 0 && ty < rows;
}

/** Returns any placed object occupying tile (tx, ty), prioritizing solid structures over paths. */
export function findPlacedObjectAt(
  placedObjects: readonly PlacedObject[] | undefined,
  tx: number,
  ty: number
): PlacedObject | null {
  if (!placedObjects || placedObjects.length === 0) return null;
  let pathHit: PlacedObject | null = null;
  for (const obj of placedObjects) {
    if (tx >= obj.tx && tx < obj.tx + obj.width && ty >= obj.ty && ty < obj.ty + obj.height) {
      if (obj.kind !== 'stone_path') return obj;
      pathHit = obj;
    }
  }
  return pathHit;
}

export function isTileWalkable(
  tiles: TileData[][],
  tx: number,
  ty: number,
  placedObjects?: readonly PlacedObject[],
  shadeTrees?: readonly ShadeTreeRecord[],
  mapId?: WorldMapId
): boolean {
  if (!isInBounds(tx, ty, tiles)) return false;
  const tile = tiles[ty][tx];
  if (
    tile.terrain === 'water' ||
    tile.terrain === 'waterfall' ||
    tile.terrain === 'terrace_wall' ||
    tile.terrain === 'interior_wall'
  ) {
    return false;
  }
  if (tile.prop !== 'none' && tile.prop !== 'welcome_mat' && tile.prop !== 'ribbon_wall') {
    return false;
  }
  if (tile.clutter === 'boulder' || tile.clutter === 'log') return false;
  const placed = findPlacedObjectAt(placedObjects, tx, ty);
  if (placed && placed.kind !== 'stone_path') return false;
  if (shadeTrees && shadeTrees.length > 0) {
    for (let i = 0; i < shadeTrees.length; i++) {
      const tree = shadeTrees[i];
      if ((!mapId || tree.mapId === mapId) && tree.tx === tx && tree.ty === ty) {
        return false;
      }
    }
  }
  return true;
}

export function isWaterSource(
  tiles: TileData[][],
  tx: number,
  ty: number,
  map?: WorldMapConfig
): boolean {
  if (!isInBounds(tx, ty, tiles)) return false;
  const t = tiles[ty][tx].terrain;
  if (t === 'water' || t === 'waterfall') return true;
  if (map && getWorldTileFlags(map, tx, ty).waterRefill) return true;
  return false;
}

export function isAdjacentToWater(
  tiles: TileData[][],
  tx: number,
  ty: number,
  map?: WorldMapConfig
): boolean {
  const dirs = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  return dirs.some(([dx, dy]) => isWaterSource(tiles, tx + dx, ty + dy, map));
}

/**
 * Pure headless agroforestry query (Phase 8A-1 / 8B hook):
 * Returns `true` if tile `(tx, ty)` on `mapId` lies within the `3×3` canopy radius
 * of at least one **mature** `highland_inga` shade tree (excluding its trunk tile).
 */
export function isTileShaded(
  stateOrTrees: Pick<SimulationState, 'shadeTrees'> | readonly ShadeTreeRecord[],
  mapId: WorldMapId,
  tx: number,
  ty: number
): boolean {
  const trees: readonly ShadeTreeRecord[] = Array.isArray(stateOrTrees)
    ? stateOrTrees
    : (stateOrTrees as Pick<SimulationState, 'shadeTrees'>).shadeTrees ?? [];
  for (let i = 0; i < trees.length; i++) {
    const tree = trees[i];
    if (tree.mapId !== mapId || tree.stage !== 'mature') continue;
    const chebyshev = Math.max(Math.abs(tx - tree.tx), Math.abs(ty - tree.ty));
    if (chebyshev === 1) return true;
  }
  return false;
}

export function getFacedTile(
  playerWorldX: number,
  playerWorldY: number,
  facing: FacingDir
): { tx: number; ty: number } {
  const { tx, ty } = worldToTile(playerWorldX, playerWorldY);
  switch (facing) {
    case 'up':
      return { tx, ty: ty - 1 };
    case 'down':
      return { tx, ty: ty + 1 };
    case 'left':
      return { tx: tx - 1, ty };
    case 'right':
      return { tx: tx + 1, ty };
  }
}

export function isWithinInteractRange(
  fromTx: number,
  fromTy: number,
  targetTx: number,
  targetTy: number
): boolean {
  return Math.max(Math.abs(fromTx - targetTx), Math.abs(fromTy - targetTy)) <= 1;
}

/**
 * Strict 1-tile tool reach clamp for Hoe, Watering Can, Harvest Basket, Pickaxe, Shears & Seeds.
 * Enforces BOTH Chebyshev distance <= 1 (never 2+ tiles away) AND Euclidean distance <= `reachTiles`.
 */
export function isWithinToolReach(
  fromTx: number,
  fromTy: number,
  targetTx: number,
  targetTy: number,
  reachTiles: number = DEFAULT_TUNING.toolReachTiles
): boolean {
  const dx = Math.abs(fromTx - targetTx);
  const dy = Math.abs(fromTy - targetTy);
  if (Math.max(dx, dy) > 1) return false;
  const clampedReach = Math.max(1.0, Math.min(1.5, reachTiles));
  return Math.hypot(dx, dy) <= clampedReach + 1e-6;
}

function cloneTilesWithUpdates(
  tiles: TileData[][],
  updates: Array<{ tx: number; ty: number; patch: Partial<TileData> }>
): TileData[][] {
  const byRow = new Map<number, Array<{ tx: number; patch: Partial<TileData> }>>();
  for (const u of updates) {
    const arr = byRow.get(u.ty) ?? [];
    arr.push({ tx: u.tx, patch: u.patch });
    byRow.set(u.ty, arr);
  }
  return tiles.map((row, y) => {
    const rowUpdates = byRow.get(y);
    if (!rowUpdates) return row;
    return row.map((tile, x) => {
      const hit = rowUpdates.find((u) => u.tx === x);
      return hit ? { ...tile, ...hit.patch } : tile;
    });
  });
}

function cloneTilesWithUpdate(
  tiles: TileData[][],
  tx: number,
  ty: number,
  patch: Partial<TileData>
): TileData[][] {
  return cloneTilesWithUpdates(tiles, [{ tx, ty, patch }]);
}

export function getDryingRackCapacity(
  upgrades: FarmUpgrades,
  machineTiers?: MachineTiersState
): number {
  const legacyCap = upgrades.largeDryingRack ? LARGE_DRYING_RACK_CAPACITY : DRYING_RACK_CAPACITY;
  const tierCap = machineTiers ? getDryingBedCapacityForTier(machineTiers.dryingBed) : DRYING_RACK_CAPACITY;
  return Math.max(legacyCap, tierCap);
}

export function getDryingDurationDays(
  season: SeasonType,
  weather: WeatherType,
  processMethod: ProcessingMethod = 'natural',
  dryingBedTier: 1 | 2 | 3 = 1,
  rakeTier: 0 | 1 | 2 = 0
): number {
  let baseDays: number;
  if (processMethod === 'natural') {
    if (season === 'summer' && weather === 'sunny') baseDays = SUMMER_SUNNY_DRYING_DAYS;
    else if (weather === 'sunny' || dryingBedTier >= 2) baseDays = DRYING_DAYS_REQUIRED;
    else baseDays = DRYING_DAYS_REQUIRED + 1;
  } else if (processMethod === 'honey') {
    baseDays = season === 'summer' && weather === 'sunny' ? 1 : 2;
  } else {
    // Washed & Anaerobic dried parchment
    baseDays = 2;
  }

  let factor = 1.0;
  if (dryingBedTier >= 3) factor *= 0.75; // Parabolic Solar Bed: -25% cure time
  if (rakeTier >= 2) factor *= 0.85; // Brass Aerator Rake: -15% cure time
  return Math.max(1, Math.round(baseDays * factor));
}

export function getDryingRackById(
  state: SimulationState,
  rackId: 'main' | string
): DryingRackState | null {
  if (rackId === 'main') return state.dryingRack;
  return state.extraDryingRacks[rackId] ?? null;
}

function setDryingRackById(
  state: SimulationState,
  rackId: 'main' | string,
  nextRack: DryingRackState,
  nextSlots: InventorySlot[],
  extraPatch: Partial<SimulationState> = {}
): SimulationState {
  if (rackId === 'main') {
    return withUpdatedSlots(state, nextSlots, {
      ...extraPatch,
      dryingRack: nextRack,
    });
  }
  return withUpdatedSlots(state, nextSlots, {
    ...extraPatch,
    extraDryingRacks: {
      ...state.extraDryingRacks,
      [rackId]: nextRack,
    },
  });
}

export function getRequiredGrowthDays(tile: TileData): number {
  const varietal: VarietalId = tile.varietal ?? 'arabica';
  const spec = VARIETAL_CONFIG[varietal];
  if (tile.cropStage === 2 && tile.isRegrowing) {
    return spec.regrowDays;
  }
  return spec.daysPerStage;
}

export function getCopperWaterTargets(
  tx: number,
  ty: number,
  facing: FacingDir,
  tiles?: TileData[][]
): Array<{ tx: number; ty: number }> {
  const offsets: Array<[number, number]> =
    facing === 'left' || facing === 'right'
      ? [
          [0, 0],
          [0, -1],
          [0, 1],
        ]
      : [
          [0, 0],
          [-1, 0],
          [1, 0],
        ];
  return offsets
    .map(([dx, dy]) => ({ tx: tx + dx, ty: ty + dy }))
    .filter((p) => (tiles ? isInBounds(p.tx, p.ty, tiles) : p.tx >= 0 && p.ty >= 0));
}

/** Computes a linear 1×N strip extending forward along `facing` for T2 (1×2) and T3 (1×3) Hoe & Watering Can. */
export function getForwardStripTargets(
  tx: number,
  ty: number,
  facing: FacingDir,
  length: 1 | 2 | 3,
  tiles?: TileData[][]
): Array<{ tx: number; ty: number }> {
  const [fdx, fdy] =
    facing === 'up'
      ? [0, -1]
      : facing === 'down'
        ? [0, 1]
        : facing === 'left'
          ? [-1, 0]
          : [1, 0];
  const out: Array<{ tx: number; ty: number }> = [];
  for (let i = 0; i < length; i++) {
    const cx = tx + fdx * i;
    const cy = ty + fdy * i;
    if (tiles ? isInBounds(cx, cy, tiles) : cx >= 0 && cy >= 0) {
      out.push({ tx: cx, ty: cy });
    }
  }
  return out;
}

/** Returns exact AoE target tiles for ground highlight preview and execution. */
export function getToolAoETargets(
  state: Pick<SimulationState, 'toolTiers' | 'inventory' | 'tiles'>,
  toolKind: CoreToolKind,
  tx: number,
  ty: number,
  facing: FacingDir
): Array<{ tx: number; ty: number }> {
  const tiers = state.toolTiers ?? createInitialToolTiers();
  if (toolKind === 'hoe') {
    return getForwardStripTargets(tx, ty, facing, tiers.hoe, state.tiles);
  }
  if (toolKind === 'watering_can') {
    if (tiers.wateringCan >= 3) {
      return getForwardStripTargets(tx, ty, facing, 3, state.tiles);
    }
    if (state.inventory.upgrades.copperWateringCan && tiers.wateringCan === 1) {
      return getCopperWaterTargets(tx, ty, facing, state.tiles);
    }
    if (tiers.wateringCan === 2) {
      return getForwardStripTargets(tx, ty, facing, 2, state.tiles);
    }
    return [{ tx, ty }];
  }
  if (toolKind === 'harvest_basket' && tiers.basket >= 3) {
    const out: Array<{ tx: number; ty: number }> = [{ tx, ty }];
    const offsets: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of offsets) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (isInBounds(nx, ny, state.tiles) && state.tiles[ny][nx].cropStage === 3) {
        out.push({ tx: nx, ty: ny });
      }
    }
    return out;
  }
  return [{ tx, ty }];
}

function withUpdatedSlots(
  state: SimulationState,
  nextSlots: InventorySlot[],
  extraPatch: Partial<SimulationState> = {}
): SimulationState {
  const nextUpgrades = extraPatch.inventory?.upgrades ?? state.inventory.upgrades;
  return syncSimulationDomains({
    ...state,
    ...extraPatch,
    backpackSlots: nextSlots,
    inventory: syncDerivedInventory(nextSlots, nextUpgrades),
  });
}

// ── Phase 5 / 8A-2 Dedicated 4-Process Drying Rack Actions ───────────────────

function getDryingInputItemId(varietal: VarietalId, inputKind: DryingInputKind): ItemId {
  switch (inputKind) {
    case 'pulped':
      return getPulpedItemId(varietal);
    case 'washed':
      return getWashedItemId(varietal);
    case 'fermented':
      return getFermentedItemId(varietal);
    default:
      return getCherryItemId(varietal);
  }
}

function inferProcessMethodForInput(inputKind: DryingInputKind): ProcessingMethod {
  switch (inputKind) {
    case 'pulped':
      return 'honey';
    case 'washed':
      return 'washed';
    case 'fermented':
      return 'anaerobic';
    default:
      return 'natural';
  }
}

function peekBestCoffeeMeta(
  slots: readonly InventorySlot[],
  itemId: ItemId
): { grade: CoffeeGrade; exoticMicroLot: boolean; overFermented: boolean } {
  const rank: Record<CoffeeGrade, number> = { specialty: 3, fine: 2, standard: 1, stale: 0 };
  let best: CoffeeGrade = 'standard';
  let bestScore = -1;
  let exoticMicroLot = false;
  let overFermented = false;
  for (const s of slots) {
    if (!s || s.itemId !== itemId || s.qty <= 0) continue;
    const g = resolveCoffeeGrade(s.grade, s.quality);
    if (rank[g] > bestScore) {
      bestScore = rank[g];
      best = g;
      exoticMicroLot = Boolean(s.exoticMicroLot);
      overFermented = Boolean(s.overFermented);
    }
  }
  return { grade: best, exoticMicroLot, overFermented };
}

/**
 * Loads Fresh Cherries (Natural), Pulped Beans (Honey), Washed Beans (Washed),
 * or Anaerobic Fermented Lots (Anaerobic) onto a Drying Bed.
 */
export function loadDryingRackState(
  state: SimulationState,
  rackId: 'main' | string,
  varietal: VarietalId,
  requestedKg?: number,
  inputKind: DryingInputKind = 'cherries'
): { nextState: SimulationState; ok: boolean; loadedKg: number; daysRequired: number; reason?: string } {
  const rack = getDryingRackById(state, rackId);
  if (!rack) return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Rack not found' };
  if (rack.status !== 'empty') {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Rack is already occupied' };
  }

  const inputItemId = getDryingInputItemId(varietal, inputKind);
  const available = getGlobalItemCount(state, inputItemId);
  if (available <= 0) {
    return {
      nextState: state,
      ok: false,
      loadedKg: 0,
      daysRequired: 0,
      reason: `No ${ITEM_REGISTRY[inputItemId].shortName} available`,
    };
  }

  const capacity = getDryingRackCapacity(state.inventory.upgrades, state.machineTiers);
  const targetKg = requestedKg !== undefined ? Math.min(requestedKg, capacity) : capacity;
  const loadKg = Math.min(available, Math.max(1, Math.floor(targetKg)));
  if (loadKg <= 0) {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Invalid batch size' };
  }

  const metaPeek = peekBestGlobalCoffeeMeta(state, inputItemId);
  const rem = consumeGlobalItem(state, inputItemId, loadKg);
  if (!rem.ok) {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Insufficient batch input' };
  }

  const processMethod = inferProcessMethodForInput(inputKind);
  const bedTier = state.machineTiers?.dryingBed ?? 1;
  const daysRequired = getDryingDurationDays(state.season, state.weather, processMethod, bedTier, 0);
  const nextRack: DryingRackState = {
    status: 'drying',
    batchKg: loadKg,
    varietal,
    daysRemaining: daysRequired,
    totalDays: daysRequired,
    evenlyDried: false,
    rakedToday: false,
    processMethod,
    inputKind,
    sourceGrade: metaPeek.grade,
    exoticMicroLot: metaPeek.exoticMicroLot || undefined,
    overFermented: metaPeek.overFermented || undefined,
    rakeTierUsed: 0,
  };

  return {
    ok: true,
    loadedKg: loadKg,
    daysRequired,
    nextState: setDryingRackById(state, rackId, nextRack, rem.nextBackpackSlots, {
      chests: rem.nextChests,
      storageContainers: rem.nextStorageContainers,
    }),
  };
}

/**
 * Rakes drying beans once per day (-2 Energy):
 * - T1 Wooden Rake: tags `evenlyDried` (+8% Roaster sweet-spot)
 * - T2 Brass Aerator Rake: tags `evenlyDried` (+12% sweet-spot) & trims 1 day off remaining cure when > 1d (-15% cure time)
 */
export function rakeDryingRackState(
  state: SimulationState,
  rackId: 'main' | string
): { nextState: SimulationState; ok: boolean; reason?: string; rakeTier: 1 | 2 } {
  const rakeTier: 1 | 2 = (state.toolTiers?.rake ?? 1) >= 2 ? 2 : 1;
  const rack = getDryingRackById(state, rackId);
  if (!rack || rack.status !== 'drying') {
    return { nextState: state, ok: false, reason: 'Rack is not drying', rakeTier };
  }
  if (rack.rakedToday) {
    return { nextState: state, ok: false, reason: 'Already raked today', rakeTier };
  }
  if (state.energy < RAKE_ENERGY_COST) {
    return { nextState: state, ok: false, reason: 'Not enough Energy (need 2)', rakeTier };
  }

  const trimmedDays =
    rakeTier >= 2 && rack.daysRemaining > 1 && (rack.rakeTierUsed ?? 0) < 2
      ? rack.daysRemaining - 1
      : rack.daysRemaining;

  const nextRack: DryingRackState = {
    ...rack,
    daysRemaining: trimmedDays,
    evenlyDried: true,
    rakedToday: true,
    rakeTierUsed: Math.max(rack.rakeTierUsed ?? 0, rakeTier) as 0 | 1 | 2,
  };

  return {
    ok: true,
    rakeTier,
    nextState: setDryingRackById(state, rackId, nextRack, state.backpackSlots, {
      energy: Math.max(0, state.energy - RAKE_ENERGY_COST),
    }),
  };
}

/**
 * Collects cured beans from a Ready Drying Rack into the Backpack (`ageDays: 0` cleanly per Guardrail #1):
 * - Natural (`inputKind: 'cherries'`) -> Green Beans directly!
 * - Honey / Washed / Anaerobic -> Dried Parchment (`parchment_<varietal>`) ready for the Parchment Huller!
 */
export function collectDryingRackState(
  state: SimulationState,
  rackId: 'main' | string
): {
  nextState: SimulationState;
  ok: boolean;
  collectedKg: number;
  varietal: VarietalId;
  evenlyDried: boolean;
  outputItemId: ItemId;
  processMethod: ProcessingMethod;
  reason?: string;
} {
  const rack = getDryingRackById(state, rackId);
  if (!rack || rack.status !== 'ready' || rack.batchKg <= 0) {
    return {
      nextState: state,
      ok: false,
      collectedKg: 0,
      varietal: 'arabica',
      evenlyDried: false,
      outputItemId: 'green_beans',
      processMethod: 'natural',
      reason: 'Beans are not ready yet',
    };
  }

  const processMethod: ProcessingMethod = rack.processMethod ?? 'natural';
  const isParchmentOutput = processMethod !== 'natural' && rack.inputKind && rack.inputKind !== 'cherries';
  const outId: ItemId = isParchmentOutput
    ? getParchmentItemId(rack.varietal)
    : getGreenBeansItemId(rack.varietal);

  const sourceGrade = rack.sourceGrade ?? 'standard';
  const meta: ItemStackMeta = {
    ...(rack.evenlyDried ? { evenlyDried: true } : {}),
    grade: sourceGrade,
    quality: gradeToLegacyQuality(sourceGrade),
    processMethod,
    ageDays: 0,
    ...(rack.exoticMicroLot ? { exoticMicroLot: true } : {}),
    ...(rack.overFermented ? { overFermented: true } : {}),
  };

  if (!canFitItemInSlots(state.backpackSlots, outId, rack.batchKg, meta)) {
    return {
      nextState: state,
      ok: false,
      collectedKg: 0,
      varietal: rack.varietal,
      evenlyDried: rack.evenlyDried,
      outputItemId: outId,
      processMethod,
      reason: 'Backpack Full!',
    };
  }

  const addRes = addItemToSlots(state.backpackSlots, outId, rack.batchKg, meta);
  return {
    ok: true,
    collectedKg: rack.batchKg,
    varietal: rack.varietal,
    evenlyDried: rack.evenlyDried,
    outputItemId: outId,
    processMethod,
    nextState: setDryingRackById(state, rackId, createEmptyDryingRack(), addRes.slots),
  };
}

/**
 * Validates whether a crafted placeable (`storage_chest`, `extra_drying_rack`, `stone_path`,
 * or `highland_inga_sapling`) can be placed with its top-left anchor at `(tx, ty)`.
 * Guardrail #2: Disallows planting Highland Inga saplings inside any building lot footprint
 * (including `unbuilt` and `constructing` pads), doorway clearance tiles, or bridge warp zones.
 */
export function canPlaceObjectAt(
  state: SimulationState,
  itemId: ItemId,
  tx: number,
  ty: number,
  playerTile?: { tx: number; ty: number }
): boolean {
  const spec = ITEM_REGISTRY[itemId]?.placeable;
  if (!spec) return false;
  if (getSlotItemCount(state.backpackSlots, itemId) <= 0) return false;

  const activeMapId = state.activeMapId ?? 'hillside_farm';
  if (!EXTERIOR_ESTATE_MAP_IDS.includes(activeMapId)) return false;
  const activeMap = getWorldMap(activeMapId);

  for (let dy = 0; dy < spec.height; dy++) {
    for (let dx = 0; dx < spec.width; dx++) {
      const cx = tx + dx;
      const cy = ty + dy;
      if (!isInBounds(cx, cy, state.tiles)) return false;

      const tile = state.tiles[cy][cx];
      const flags = getWorldTileFlags(activeMap, cx, cy);

      if (flags.blocking || flags.waterRefill || flags.warpToCity) return false;
      if (
        tile.terrain === 'water' ||
        tile.terrain === 'waterfall' ||
        tile.terrain === 'bridge' ||
        tile.terrain === 'terrace_wall' ||
        tile.terrain === 'terrace_stairs' ||
        tile.terrain === 'interior_wall'
      ) {
        return false;
      }
      if (tile.prop !== 'none') return false;
      if (tile.clutter !== 'none') return false;
      if (tile.soil !== 'none' || tile.cropStage !== null) return false;

      if (spec.kind === 'highland_inga') {
        if (!tile.plantable) return false;
        if (isTileInShadeTreeExclusionZone(activeMap, cx, cy)) return false;
      }

      if (!spec.walkable && playerTile && playerTile.tx === cx && playerTile.ty === cy) {
        return false;
      }

      const existing = findPlacedObjectAt(state.placedObjects, cx, cy);
      if (existing) {
        return false;
      }

      const existingTree = (state.shadeTrees ?? []).find(
        (t) => t.mapId === activeMapId && t.tx === cx && t.ty === cy
      );
      if (existingTree) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Places a crafted object or plants a Highland Inga shade tree sapling onto the active
 * exterior estate map (`hillside_farm` or `processing_terrace`), consuming 1 item from `backpackSlots`.
 */
export function placeObjectAtState(
  state: SimulationState,
  itemId: ItemId,
  tx: number,
  ty: number,
  playerTile?: { tx: number; ty: number },
  customId?: string
): {
  nextState: SimulationState;
  ok: boolean;
  placed?: PlacedObject;
  shadeTree?: ShadeTreeRecord;
  reason?: string;
} {
  const spec = ITEM_REGISTRY[itemId]?.placeable;
  if (!spec) return { nextState: state, ok: false, reason: 'Item is not placeable' };

  if (!canPlaceObjectAt(state, itemId, tx, ty, playerTile)) {
    const activeMap = getWorldMap(state.activeMapId ?? 'hillside_farm');
    if (
      spec.kind === 'highland_inga' &&
      isTileInShadeTreeExclusionZone(activeMap, tx, ty)
    ) {
      return {
        nextState: state,
        ok: false,
        reason: 'Too close to building lot, doorway, or bridge',
      };
    }
    return { nextState: state, ok: false, reason: 'Blocked tile' };
  }

  const rem = removeItemFromSlots(state.backpackSlots, itemId, 1);
  if (!rem.ok) return { nextState: state, ok: false, reason: 'None left in Backpack' };

  if (spec.kind === 'highland_inga') {
    const mapId = state.activeMapId ?? 'hillside_farm';
    const treeId = customId ?? `inga_${mapId}_${tx}_${ty}_${(state.shadeTrees?.length ?? 0) + 1}`;
    const shadeTree: ShadeTreeRecord = {
      id: treeId,
      mapId,
      tx,
      ty,
      species: 'highland_inga',
      daysGrown: 0,
      stage: 'sapling',
    };
    return {
      ok: true,
      shadeTree,
      nextState: withUpdatedSlots(state, rem.slots, {
        shadeTrees: [...(state.shadeTrees ?? []), shadeTree],
      }),
    };
  }

  const id = customId ?? `${spec.kind}_${tx}_${ty}_${state.placedObjects.length + 1}`;
  const placed: PlacedObject = {
    id,
    kind: spec.kind,
    tx,
    ty,
    width: spec.width,
    height: spec.height,
  };

  const generalCap = getGeneralChestCapacityForTier(state.storageTiers?.general ?? 1);
  const nextChests =
    spec.kind === 'storage_chest'
      ? { ...state.chests, [id]: createEmptySlots(generalCap) }
      : state.chests;

  const nextExtraRacks =
    spec.kind === 'extra_drying_rack'
      ? {
          ...state.extraDryingRacks,
          [id]: createEmptyDryingRack(),
        }
      : state.extraDryingRacks;

  return {
    ok: true,
    placed,
    nextState: withUpdatedSlots(state, rem.slots, {
      placedObjects: [...state.placedObjects, placed],
      chests: nextChests,
      extraDryingRacks: nextExtraRacks,
    }),
  };
}

/**
 * Commissions one terrace building at Rowan's Farm Supply using Gold + Wood + Stone.
 * Transitions building from `'unbuilt'` -> `'constructing'` with `daysRemaining = bp.buildDays`.
 */
export function commissionBuildingState(
  state: SimulationState,
  buildingId: ConstructibleBuildingId
): { nextState: SimulationState; ok: boolean; reason?: string } {
  const bp = ESTATE_BUILDING_BLUEPRINTS[buildingId];
  const current = state.buildingsState?.[buildingId] ?? createInitialEstateBuildingsState()[buildingId];
  if (current.status === 'built') {
    return { nextState: state, ok: false, reason: 'Already built' };
  }
  if (current.status === 'constructing') {
    return {
      nextState: state,
      ok: false,
      reason: `Under construction (${current.daysRemaining}d left)`,
    };
  }
  if (state.coins < bp.costCoins) {
    return { nextState: state, ok: false, reason: `Need ${bp.costCoins}c` };
  }
  const woodHave = getGlobalItemCount(state, 'wood');
  if (woodHave < bp.costWood) {
    return { nextState: state, ok: false, reason: `Need ${bp.costWood} Wood` };
  }
  const stoneHave = getGlobalItemCount(state, 'stone');
  if (stoneHave < bp.costStone) {
    return { nextState: state, ok: false, reason: `Need ${bp.costStone} Stone` };
  }

  const pull = consumeGlobalItemBundle(state, [
    { itemId: 'wood', qty: bp.costWood },
    { itemId: 'stone', qty: bp.costStone },
  ]);
  if (!pull.ok) {
    return { nextState: state, ok: false, reason: 'Insufficient building materials' };
  }

  const nextBuildings: EstateBuildingsState = {
    ...sanitizeEstateBuildingsState(state.buildingsState),
    [buildingId]: {
      status: 'constructing',
      daysRemaining: bp.buildDays,
      totalDays: bp.buildDays,
    },
  };

  return {
    ok: true,
    nextState: withUpdatedSlots(state, pull.nextBackpackSlots, {
      coins: state.coins - bp.costCoins,
      buildingsState: nextBuildings,
      chests: pull.nextChests,
      storageContainers: pull.nextStorageContainers,
    }),
  };
}

/** Purchases Highland Inga shade tree saplings at Rowan's Farm Supply. */
export function buyShadeTreeSaplingState(
  state: SimulationState,
  qty = 1
): { nextState: SimulationState; ok: boolean; reason?: string } {
  const count = Math.max(1, Math.floor(qty));
  const totalCost = HIGHLAND_INGA_SAPLING_COST * count;
  if (state.coins < totalCost) {
    return { nextState: state, ok: false, reason: 'Not enough coins' };
  }
  if (!canFitItemInSlots(state.backpackSlots, 'highland_inga_sapling', count)) {
    return { nextState: state, ok: false, reason: 'Backpack Full!' };
  }
  const add = addItemToSlots(state.backpackSlots, 'highland_inga_sapling', count);
  return {
    ok: true,
    nextState: withUpdatedSlots(state, add.slots, {
      coins: state.coins - totalCost,
    }),
  };
}

/** Dev-only testing hook: immediately completes/unlocks all 4 estate buildings. */
export function unlockAllBuildingsDevState(state: SimulationState): SimulationState {
  return syncSimulationDomains({
    ...state,
    buildingsState: createAllUnlockedEstateBuildingsState(),
  });
}

/** Dev-only testing hook: grants Highland Inga saplings & matures all planted shade trees instantly. */
export function grantAndMatureShadeTreesDevState(state: SimulationState): SimulationState {
  const maturedTrees: ShadeTreeRecord[] = (state.shadeTrees ?? []).map((t) => ({
    ...t,
    daysGrown: Math.max(t.daysGrown, HIGHLAND_INGA_MATURE_DAYS),
    stage: 'mature',
  }));
  let nextSlots = state.backpackSlots;
  if (canFitItemInSlots(nextSlots, 'highland_inga_sapling', 3)) {
    nextSlots = addItemToSlots(nextSlots, 'highland_inga_sapling', 3).slots;
  }
  return withUpdatedSlots(state, nextSlots, {
    shadeTrees: maturedTrees,
  });
}

// ── Phase 8A-2 Freshness, Hardware Tiers, Wet Mill, Storage & Cupping ────────

/** Ticks overnight freshness across every coffee stack in a slot array for a given storage medium. */
export function tickSlotsFreshnessOneDay(
  slots: readonly InventorySlot[],
  medium: StorageMediumKind,
  spoilageMode: SpoilageMode = 'cozy'
): {
  nextSlots: InventorySlot[];
  steppedDownCount: number;
  becameBarrelAgedCount: number;
  enteredPeakRestedCount: number;
  deletedCount: number;
} {
  let steppedDownCount = 0;
  let becameBarrelAgedCount = 0;
  let enteredPeakRestedCount = 0;
  let deletedCount = 0;

  const nextSlots: InventorySlot[] = slots.map((slot) => {
    if (!slot || slot.qty <= 0) return null;
    const cat = getFreshnessCategoryForItem(slot.itemId);
    if (cat === 'none') return { ...slot };

    const res = tickCoffeeFreshnessOneDay(
      cat,
      {
        grade: resolveCoffeeGrade(slot.grade, slot.quality),
        ageDays: slot.ageDays ?? 0,
        caskDays: slot.caskDays ?? 0,
        barrelAged: slot.barrelAged,
        exoticMicroLot: slot.exoticMicroLot,
        overFermented: slot.overFermented,
        hermeticSealed: slot.hermeticSealed,
        vacuumLocked: slot.vacuumLocked,
      },
      medium,
      spoilageMode
    );

    if (res.gradeSteppedDown) steppedDownCount++;
    if (res.becameBarrelAged) becameBarrelAgedCount++;
    if (res.enteredPeakRested) enteredPeakRestedCount++;
    if (res.deleted) {
      deletedCount++;
      return null;
    }

    return {
      ...slot,
      grade: res.next.grade,
      quality: gradeToLegacyQuality(res.next.grade),
      ageDays: res.next.ageDays,
      caskDays: res.next.caskDays,
      barrelAged: res.next.barrelAged || undefined,
      hermeticSealed: res.next.hermeticSealed || undefined,
      vacuumLocked: res.next.vacuumLocked || undefined,
    };
  });

  return {
    nextSlots,
    steppedDownCount,
    becameBarrelAgedCount,
    enteredPeakRestedCount,
    deletedCount,
  };
}

/** Applies one day of freshness aging across backpack, general chests, and all 3 typed storage containers. */
function tickAllContainersFreshnessOneDay(state: SimulationState): {
  nextBackpackSlots: InventorySlot[];
  nextChests: Record<string, InventorySlot[]>;
  nextStorageContainers: StorageContainersState;
  becameBarrelAgedCount: number;
  enteredPeakRestedCount: number;
} {
  const mode = state.spoilageMode ?? 'cozy';
  const storageTiers = state.storageTiers ?? createInitialStorageTiers();
  const containers = sanitizeStorageContainers(state.storageContainers, storageTiers);

  const bpRes = tickSlotsFreshnessOneDay(state.backpackSlots, 'backpack', mode);
  let becameBarrelAgedCount = bpRes.becameBarrelAgedCount;
  let enteredPeakRestedCount = bpRes.enteredPeakRestedCount;

  const nextChests: Record<string, InventorySlot[]> = {};
  for (const [id, chestSlots] of Object.entries(state.chests)) {
    const cRes = tickSlotsFreshnessOneDay(chestSlots, 'general_chest', mode);
    nextChests[id] = cRes.nextSlots;
    becameBarrelAgedCount += cRes.becameBarrelAgedCount;
    enteredPeakRestedCount += cRes.enteredPeakRestedCount;
  }

  const greenRes = tickSlotsFreshnessOneDay(
    containers.greenStorage,
    getGreenStorageMediumForTier(storageTiers.greenStorage),
    mode
  );
  const caskRes = tickSlotsFreshnessOneDay(containers.oakCask, 'oak_cask', mode);
  const pantryRes = tickSlotsFreshnessOneDay(
    containers.roastedPantry,
    getRoastedPantryMediumForTier(storageTiers.roastedPantry),
    mode
  );

  becameBarrelAgedCount += caskRes.becameBarrelAgedCount;
  enteredPeakRestedCount += pantryRes.enteredPeakRestedCount;

  return {
    nextBackpackSlots: bpRes.nextSlots,
    nextChests,
    nextStorageContainers: {
      greenStorage: greenRes.nextSlots,
      oakCask: caskRes.nextSlots,
      roastedPantry: pantryRes.nextSlots,
    },
    becameBarrelAgedCount,
    enteredPeakRestedCount,
  };
}

/** Dev-only testing hook: ticks freshness +1 day across all containers, Oak Casks, and Wet Mill fermenter. */
export function advanceFreshnessOnlyDayState(state: SimulationState): {
  nextState: SimulationState;
  becameBarrelAgedCount: number;
  enteredPeakRestedCount: number;
  anaerobicOverFermented: boolean;
} {
  const freshRes = tickAllContainersFreshnessOneDay(state);
  const wetRes = advanceWetMillStationsDay(
    state.wetMillStations ?? createInitialWetMillStations()
  );
  return {
    becameBarrelAgedCount: freshRes.becameBarrelAgedCount,
    enteredPeakRestedCount: freshRes.enteredPeakRestedCount,
    anaerobicOverFermented: wetRes.anaerobicOverFermented,
    nextState: withUpdatedSlots(state, freshRes.nextBackpackSlots, {
      chests: freshRes.nextChests,
      storageContainers: freshRes.nextStorageContainers,
      wetMillStations: wetRes.nextStations,
    }),
  };
}

/** Dev-only testing hook: maxes all hand tools, processing/roastery stations, storage tiers & refills water. */
export function unlockAllHardwareDevState(state: SimulationState): SimulationState {
  const maxTools = createMaxToolTiers();
  const maxMachines = createMaxMachineTiers();
  const maxStorage = createMaxStorageTiers();
  const nextContainers = sanitizeStorageContainers(state.storageContainers, maxStorage);
  const generalCap = getGeneralChestCapacityForTier(maxStorage.general);
  const nextChests: Record<string, InventorySlot[]> = {};
  for (const [id, chestSlots] of Object.entries(state.chests)) {
    nextChests[id] = resizeSlots(chestSlots, generalCap);
  }
  const nextUpgrades: FarmUpgrades = {
    ...state.inventory.upgrades,
    copperWateringCan: true,
    coveredDryingShed: true,
    largeDryingRack: true,
  };
  let nextSlots = state.backpackSlots;
  if (canFitItemInSlots(nextSlots, 'highland_ore', 16)) {
    nextSlots = addItemToSlots(nextSlots, 'highland_ore', 16).slots;
  }
  const nextMaxWater = resolveEffectiveMaxWater(nextUpgrades, maxTools);

  return syncSimulationDomains({
    ...state,
    buildingsState: createAllUnlockedEstateBuildingsState(),
    toolTiers: maxTools,
    machineTiers: maxMachines,
    storageTiers: maxStorage,
    storageContainers: nextContainers,
    chests: nextChests,
    maxWaterLevel: nextMaxWater,
    waterLevel: nextMaxWater,
    backpackSlots: nextSlots,
    inventory: syncDerivedInventory(nextSlots, nextUpgrades),
  });
}

function consumeUpgradeCosts(
  state: SimulationState,
  spec: {
    costCoins: number;
    costWood: number;
    costStone: number;
    costOre: number;
    requiredBuilding?: EstateBuildingId;
    requiredRep?: number;
  }
):
  | {
      ok: true;
      nextSlots: InventorySlot[];
      nextChests: Record<string, InventorySlot[]>;
      nextStorageContainers: StorageContainersState;
      nextCoins: number;
    }
  | { ok: false; reason: string } {
  if (spec.requiredBuilding) {
    const b = state.buildingsState?.[spec.requiredBuilding];
    if (!b || b.status !== 'built') {
      const name = ESTATE_BUILDING_BLUEPRINTS[spec.requiredBuilding]?.name ?? spec.requiredBuilding;
      return { ok: false, reason: `Requires built ${name}` };
    }
  }
  if (spec.requiredRep && state.reputation < spec.requiredRep) {
    return { ok: false, reason: `Requires ${spec.requiredRep}+ Reputation` };
  }
  if (state.coins < spec.costCoins) {
    return { ok: false, reason: `Need ${spec.costCoins}c` };
  }
  if (spec.costWood > 0 && getGlobalItemCount(state, 'wood') < spec.costWood) {
    return { ok: false, reason: `Need ${spec.costWood} Wood` };
  }
  if (spec.costStone > 0 && getGlobalItemCount(state, 'stone') < spec.costStone) {
    return { ok: false, reason: `Need ${spec.costStone} Stone` };
  }
  if (spec.costOre > 0 && getGlobalItemCount(state, 'highland_ore') < spec.costOre) {
    return { ok: false, reason: `Need ${spec.costOre} Highland Ore` };
  }

  const pull = consumeGlobalItemBundle(state, [
    { itemId: 'wood', qty: spec.costWood },
    { itemId: 'stone', qty: spec.costStone },
    { itemId: 'highland_ore', qty: spec.costOre },
  ]);
  if (!pull.ok) {
    return { ok: false, reason: 'Insufficient materials' };
  }
  return {
    ok: true,
    nextSlots: pull.nextBackpackSlots,
    nextChests: pull.nextChests,
    nextStorageContainers: pull.nextStorageContainers,
    nextCoins: state.coins - spec.costCoins,
  };
}

/** Purchases Highland Ore 4-pack at Rowan's Farm Supply. */
export function buyHighlandOreState(
  state: SimulationState,
  packs = 1
): { nextState: SimulationState; ok: boolean; reason?: string; qty: number } {
  const count = Math.max(1, Math.floor(packs));
  const totalCost = HIGHLAND_ORE_SHOP_COST * count;
  const totalQty = HIGHLAND_ORE_PACK_QTY * count;
  if (state.coins < totalCost) {
    return { nextState: state, ok: false, reason: 'Not enough coins', qty: 0 };
  }
  if (!canFitItemInSlots(state.backpackSlots, 'highland_ore', totalQty)) {
    return { nextState: state, ok: false, reason: 'Backpack Full!', qty: 0 };
  }
  const add = addItemToSlots(state.backpackSlots, 'highland_ore', totalQty);
  return {
    ok: true,
    qty: totalQty,
    nextState: withUpdatedSlots(state, add.slots, { coins: state.coins - totalCost }),
  };
}

/** Upgrades one Hand Tool tier at Rowan's Farm Supply (Coins + Wood + Stone + Highland Ore). */
export function upgradeToolTierState(
  state: SimulationState,
  tool: HandToolKey
): { nextState: SimulationState; ok: boolean; reason?: string; newTier: number } {
  const curTiers = state.toolTiers ?? createInitialToolTiers();
  const currentTier = curTiers[tool];
  const spec = getNextToolUpgradeSpec(tool, currentTier);
  if (!spec) {
    return { nextState: state, ok: false, reason: 'Already at Max Tier', newTier: currentTier };
  }
  const payment = consumeUpgradeCosts(state, spec);
  if (!payment.ok) {
    return { nextState: state, ok: false, reason: payment.reason, newTier: currentTier };
  }

  const nextToolTiers: ToolTiersState = {
    ...curTiers,
    [tool]: spec.tier as ToolTiersState[typeof tool],
  };
  const nextUpgrades: FarmUpgrades = {
    ...state.inventory.upgrades,
    ...(tool === 'wateringCan' && spec.tier >= 2 ? { copperWateringCan: true } : {}),
  };
  const nextMaxWater = resolveEffectiveMaxWater(nextUpgrades, nextToolTiers);

  return {
    ok: true,
    newTier: spec.tier,
    nextState: syncSimulationDomains({
      ...state,
      coins: payment.nextCoins,
      toolTiers: nextToolTiers,
      maxWaterLevel: nextMaxWater,
      waterLevel: tool === 'wateringCan' ? nextMaxWater : state.waterLevel,
      backpackSlots: payment.nextSlots,
      chests: payment.nextChests,
      storageContainers: payment.nextStorageContainers,
      inventory: syncDerivedInventory(payment.nextSlots, nextUpgrades),
    }),
  };
}

/** Upgrades or installs one Processing / Roasting Station tier at Rowan's Farm Supply. */
export function upgradeMachineTierState(
  state: SimulationState,
  machine: MachineStationKey
): { nextState: SimulationState; ok: boolean; reason?: string; newTier: number } {
  const curTiers = state.machineTiers ?? createInitialMachineTiers();
  const currentTier = curTiers[machine];
  const spec = getNextMachineUpgradeSpec(machine, currentTier);
  if (!spec) {
    return { nextState: state, ok: false, reason: 'Already at Max Tier', newTier: currentTier };
  }
  const payment = consumeUpgradeCosts(state, spec);
  if (!payment.ok) {
    return { nextState: state, ok: false, reason: payment.reason, newTier: currentTier };
  }

  const nextMachineTiers: MachineTiersState = {
    ...curTiers,
    [machine]: spec.tier as MachineTiersState[typeof machine],
  };
  const nextUpgrades: FarmUpgrades = {
    ...state.inventory.upgrades,
    ...(machine === 'dryingBed' && spec.tier >= 2 ? { coveredDryingShed: true } : {}),
    ...(machine === 'dryingBed' && spec.tier >= 3 ? { largeDryingRack: true } : {}),
  };

  return {
    ok: true,
    newTier: spec.tier,
    nextState: syncSimulationDomains({
      ...state,
      coins: payment.nextCoins,
      machineTiers: nextMachineTiers,
      backpackSlots: payment.nextSlots,
      chests: payment.nextChests,
      storageContainers: payment.nextStorageContainers,
      inventory: syncDerivedInventory(payment.nextSlots, nextUpgrades),
    }),
  };
}

/** Upgrades one Storage Medium tier (General Chests, Green Storage, Oak Cask, or Roasted Pantry). */
export function upgradeStorageTierState(
  state: SimulationState,
  storage: StorageUpgradeKey
): { nextState: SimulationState; ok: boolean; reason?: string; newTier: number } {
  const curTiers = state.storageTiers ?? createInitialStorageTiers();
  const currentTier = curTiers[storage];
  const spec = getNextStorageUpgradeSpec(storage, currentTier);
  if (!spec) {
    return { nextState: state, ok: false, reason: 'Already at Max Tier', newTier: currentTier };
  }
  const payment = consumeUpgradeCosts(state, spec);
  if (!payment.ok) {
    return { nextState: state, ok: false, reason: payment.reason, newTier: currentTier };
  }

  const nextStorageTiers: StorageTiersState = {
    ...curTiers,
    [storage]: spec.tier as StorageTiersState[typeof storage],
  };
  const nextContainers = sanitizeStorageContainers(payment.nextStorageContainers, nextStorageTiers);
  let nextChests = payment.nextChests;
  if (storage === 'general') {
    const cap = getGeneralChestCapacityForTier(nextStorageTiers.general);
    nextChests = {};
    for (const [id, chestSlots] of Object.entries(payment.nextChests)) {
      nextChests[id] = resizeSlots(chestSlots, cap);
    }
  }

  return {
    ok: true,
    newTier: spec.tier,
    nextState: withUpdatedSlots(state, payment.nextSlots, {
      coins: payment.nextCoins,
      storageTiers: nextStorageTiers,
      storageContainers: nextContainers,
      chests: nextChests,
    }),
  };
}

/** Transfers items between Backpack and a specialized storage container (`greenStorage` | `oakCask` | `roastedPantry`). */
export function transferStorageContainerItemState(
  state: SimulationState,
  containerKey: TypedStorageKey,
  direction: 'deposit' | 'withdraw',
  slotIdx: number,
  requestedQty?: number
): { nextState: SimulationState; ok: boolean; reason?: string; movedQty: number } {
  const storageTiers = state.storageTiers ?? createInitialStorageTiers();
  if (containerKey === 'oakCask' && storageTiers.oakCask < 1) {
    return {
      nextState: state,
      ok: false,
      reason: 'Install the Oak Aging Cask Rack at Rowan’s Farm Supply first.',
      movedQty: 0,
    };
  }
  const containers = sanitizeStorageContainers(state.storageContainers, storageTiers);
  const src = direction === 'deposit' ? state.backpackSlots : containers[containerKey];
  const dst = direction === 'deposit' ? containers[containerKey] : state.backpackSlots;
  const item = src[slotIdx];
  if (!item || item.qty <= 0) {
    return { nextState: state, ok: false, reason: 'Empty slot', movedQty: 0 };
  }

  if (direction === 'deposit') {
    if (getToolKindForItem(item.itemId)) {
      return { nextState: state, ok: false, reason: 'Keep farm tools in your Backpack', movedQty: 0 };
    }
    if ((containerKey === 'greenStorage' || containerKey === 'oakCask') && !isGreenBeanItem(item.itemId)) {
      return { nextState: state, ok: false, reason: 'Only Green Beans can be stored here', movedQty: 0 };
    }
    if (containerKey === 'roastedPantry' && !isRoastedCoffeeItem(item.itemId)) {
      return { nextState: state, ok: false, reason: 'Only Roasted Coffee can be stored here', movedQty: 0 };
    }
  }

  const moveQty = Math.min(item.qty, Math.max(1, Math.floor(requestedQty ?? item.qty)));
  const meta: ItemStackMeta = {
    quality: item.quality,
    grade: item.grade,
    evenlyDried: item.evenlyDried,
    processMethod: item.processMethod,
    ageDays: item.ageDays ?? 0,
    caskDays: item.caskDays,
    barrelAged: item.barrelAged,
    exoticMicroLot: item.exoticMicroLot,
    overFermented: item.overFermented,
    hermeticSealed:
      direction === 'deposit' && containerKey === 'greenStorage' && storageTiers.greenStorage >= 2
        ? true
        : undefined,
    vacuumLocked:
      direction === 'deposit' &&
      containerKey === 'roastedPantry' &&
      storageTiers.roastedPantry >= 3 &&
      (item.ageDays ?? 0) >= 1
        ? true
        : undefined,
    blendId: item.blendId,
    customBlendName: item.customBlendName,
    sensory: item.sensory,
    tastingNotes: item.tastingNotes,
    blendComponents: item.blendComponents,
  };

  const added = addItemToSlots(dst, item.itemId, moveQty, meta);
  if (added.added <= 0) {
    return {
      nextState: state,
      ok: false,
      reason: direction === 'deposit' ? 'Container is full' : 'Backpack is full',
      movedQty: 0,
    };
  }

  const nextSrc = src.map((s) => (s ? { ...s } : null));
  const cur = nextSrc[slotIdx]!;
  cur.qty -= added.added;
  if (cur.qty <= 0) nextSrc[slotIdx] = null;

  const nextBackpack = direction === 'deposit' ? nextSrc : added.slots;
  const nextContainerSlots = direction === 'deposit' ? added.slots : nextSrc;

  return {
    ok: true,
    movedQty: added.added,
    nextState: withUpdatedSlots(state, nextBackpack, {
      storageContainers: {
        ...containers,
        [containerKey]: nextContainerSlots,
      },
    }),
  };
}

/** Quick-Stacks matching Backpack items into a placed Farm Chest. */
export function quickStackChestState(
  state: SimulationState,
  chestId: string
): { nextState: SimulationState; movedUnits: number; movedStacks: number } {
  const chestSlots = state.chests[chestId];
  if (!chestSlots) return { nextState: state, movedUnits: 0, movedStacks: 0 };
  const res = quickStackBackpackToContainer(state.backpackSlots, chestSlots, {
    protectedPrefixCount: state.lockHotbarOnSort ? HOTBAR_SLOTS : 0,
    allowEmptyTypedMatch: false,
  });
  if (res.movedUnits <= 0) return { nextState: state, movedUnits: 0, movedStacks: 0 };
  return {
    movedUnits: res.movedUnits,
    movedStacks: res.movedStacks,
    nextState: withUpdatedSlots(state, res.nextBackpack, {
      chests: { ...state.chests, [chestId]: res.nextContainer },
    }),
  };
}

/** Auto-Sorts a placed Farm Chest deterministically by Category -> Varietal -> Process -> Grade -> Freshness. */
export function sortChestSlotsState(state: SimulationState, chestId: string): SimulationState {
  const chestSlots = state.chests[chestId];
  if (!chestSlots) return state;
  return syncSimulationDomains({
    ...state,
    chests: { ...state.chests, [chestId]: sortItemSlots(chestSlots) },
  });
}

/** Quick-Stacks matching Backpack items into a Typed Storage container (`greenStorage` | `oakCask` | `roastedPantry`). */
export function quickStackTypedStorageState(
  state: SimulationState,
  containerKey: TypedStorageKey
): { nextState: SimulationState; movedUnits: number; movedStacks: number } {
  const storageTiers = state.storageTiers ?? createInitialStorageTiers();
  if (containerKey === 'oakCask' && storageTiers.oakCask < 1) {
    return { nextState: state, movedUnits: 0, movedStacks: 0 };
  }
  const containers = sanitizeStorageContainers(state.storageContainers, storageTiers);
  const canAcceptItem =
    containerKey === 'roastedPantry'
      ? (id: ItemId) => isRoastedCoffeeItem(id)
      : (id: ItemId) => isGreenBeanItem(id);

  const res = quickStackBackpackToContainer(state.backpackSlots, containers[containerKey], {
    protectedPrefixCount: state.lockHotbarOnSort ? HOTBAR_SLOTS : 0,
    canAcceptItem,
    allowEmptyTypedMatch: true,
  });
  if (res.movedUnits <= 0) return { nextState: state, movedUnits: 0, movedStacks: 0 };

  // Tag freshly sealed/locked stacks when Quick-Stacking into upgraded storage
  const nextContainer = res.nextContainer.map((slot) => {
    if (!slot) return null;
    if (containerKey === 'greenStorage' && storageTiers.greenStorage >= 2) {
      return { ...slot, hermeticSealed: true };
    }
    if (containerKey === 'roastedPantry' && storageTiers.roastedPantry >= 3 && (slot.ageDays ?? 0) >= 1) {
      return { ...slot, vacuumLocked: true };
    }
    return slot;
  });

  return {
    movedUnits: res.movedUnits,
    movedStacks: res.movedStacks,
    nextState: withUpdatedSlots(state, res.nextBackpack, {
      storageContainers: {
        ...containers,
        [containerKey]: nextContainer,
      },
    }),
  };
}

/** Auto-Sorts a Typed Storage container deterministically. */
export function sortTypedStorageState(
  state: SimulationState,
  containerKey: TypedStorageKey
): SimulationState {
  const storageTiers = state.storageTiers ?? createInitialStorageTiers();
  const containers = sanitizeStorageContainers(state.storageContainers, storageTiers);
  return syncSimulationDomains({
    ...state,
    storageContainers: {
      ...containers,
      [containerKey]: sortItemSlots(containers[containerKey]),
    },
  });
}

/**
 * Helper for Wet Mill stations: stages shortfall input from Global Storage (Oak Casks protected)
 * into a temporary buffer so pure `wetMill.ts` station machines seamlessly support Global Storage Pull.
 */
function pullWetMillInputFromStorage(
  state: SimulationState,
  itemId: ItemId,
  neededQty: number,
  metaFilter?: ItemStackMeta
): {
  workingSlots: InventorySlot[];
  nextChests: Record<string, InventorySlot[]>;
  nextStorageContainers: StorageContainersState;
  pulledFromStorage: boolean;
} {
  const bpCount = getSlotItemCount(state.backpackSlots, itemId, metaFilter);
  const shortfall = Math.max(0, neededQty - bpCount);
  const storageTiers = state.storageTiers ?? createInitialStorageTiers();
  const baseContainers = sanitizeStorageContainers(state.storageContainers, storageTiers);
  if (shortfall <= 0) {
    return {
      workingSlots: state.backpackSlots,
      nextChests: state.chests,
      nextStorageContainers: baseContainers,
      pulledFromStorage: false,
    };
  }
  const storageOnlyPools = {
    backpackSlots: [] as InventorySlot[],
    chests: state.chests,
    storageContainers: baseContainers,
  };
  const storageAvail = getGlobalItemCount(storageOnlyPools, itemId, metaFilter);
  const pullQty = Math.min(shortfall, storageAvail);
  if (pullQty <= 0) {
    return {
      workingSlots: state.backpackSlots,
      nextChests: state.chests,
      nextStorageContainers: baseContainers,
      pulledFromStorage: false,
    };
  }
  const peek = peekBestGlobalCoffeeMeta(storageOnlyPools, itemId, metaFilter);
  const pulled = consumeGlobalItem(storageOnlyPools, itemId, pullQty, metaFilter);
  if (!pulled.ok) {
    return {
      workingSlots: state.backpackSlots,
      nextChests: state.chests,
      nextStorageContainers: baseContainers,
      pulledFromStorage: false,
    };
  }
  // Append pulled units to an expanded temporary slot array so Backpack never overflows before station consumes it
  const tempSlots: InventorySlot[] = [...state.backpackSlots.map((s) => (s ? { ...s } : null)), null];
  const staged = addItemToSlots(tempSlots, itemId, pullQty, {
    grade: peek.grade,
    quality: gradeToLegacyQuality(peek.grade),
    processMethod: peek.processMethod,
    evenlyDried: peek.evenlyDried || undefined,
    barrelAged: peek.barrelAged || undefined,
    exoticMicroLot: peek.exoticMicroLot || undefined,
    overFermented: peek.overFermented || undefined,
  });
  return {
    workingSlots: staged.slots,
    nextChests: pulled.nextChests,
    nextStorageContainers: pulled.nextStorageContainers,
    pulledFromStorage: true,
  };
}

/** Wet Mill Actions: Depulper, Fermenter (Washed & Anaerobic), and Parchment Huller. */
export function runDepulperSimState(
  state: SimulationState,
  varietal: VarietalId,
  requestedKg?: number
): { nextState: SimulationState; ok: boolean; batchKg: number; reason?: string } {
  const tier = state.machineTiers?.depulper ?? 0;
  const maxCap = tier >= 2 ? 12 : 4;
  const targetKg = Math.min(requestedKg ?? maxCap, maxCap);
  const cherryId = getCherryItemId(varietal);
  const staged = pullWetMillInputFromStorage(state, cherryId, targetKg);
  const res = loadDepulperState(
    staged.workingSlots,
    state.wetMillStations ?? createInitialWetMillStations(),
    tier,
    varietal,
    requestedKg
  );
  if (!res.ok) return { nextState: state, ok: false, batchKg: 0, reason: res.reason };
  const trimmedSlots = res.nextSlots.slice(0, state.backpackSlots.length);
  return {
    ok: true,
    batchKg: res.batchKg,
    nextState: withUpdatedSlots(state, trimmedSlots, {
      wetMillStations: res.nextStations,
      chests: staged.nextChests,
      storageContainers: staged.nextStorageContainers,
    }),
  };
}

export function collectDepulperSimState(state: SimulationState): {
  nextState: SimulationState;
  ok: boolean;
  collectedKg: number;
  varietal: VarietalId;
  reason?: string;
} {
  const res = collectDepulperState(
    state.backpackSlots,
    state.wetMillStations ?? createInitialWetMillStations()
  );
  if (!res.ok) {
    return { nextState: state, ok: false, collectedKg: 0, varietal: res.varietal, reason: res.reason };
  }
  return {
    ok: true,
    collectedKg: res.collectedKg,
    varietal: res.varietal,
    nextState: withUpdatedSlots(state, res.nextSlots, { wetMillStations: res.nextStations }),
  };
}

export function loadFermenterSimState(
  state: SimulationState,
  mode: 'washed' | 'anaerobic',
  varietal: VarietalId,
  requestedKg?: number
): { nextState: SimulationState; ok: boolean; batchKg: number; reason?: string } {
  const tier = state.machineTiers?.fermenter ?? 0;
  const maxCap = tier >= 3 ? 12 : tier === 2 ? 10 : 6;
  const targetKg = Math.min(requestedKg ?? maxCap, maxCap);
  const inputId = mode === 'washed' ? getPulpedItemId(varietal) : getCherryItemId(varietal);
  const staged = pullWetMillInputFromStorage(state, inputId, targetKg);
  const res = loadFermenterState(
    staged.workingSlots,
    state.wetMillStations ?? createInitialWetMillStations(),
    tier,
    mode,
    varietal,
    requestedKg
  );
  if (!res.ok) return { nextState: state, ok: false, batchKg: 0, reason: res.reason };
  const trimmedSlots = res.nextSlots.slice(0, state.backpackSlots.length);
  return {
    ok: true,
    batchKg: res.batchKg,
    nextState: withUpdatedSlots(state, trimmedSlots, {
      wetMillStations: res.nextStations,
      chests: staged.nextChests,
      storageContainers: staged.nextStorageContainers,
    }),
  };
}

export function collectFermenterSimState(state: SimulationState): {
  nextState: SimulationState;
  ok: boolean;
  collectedKg: number;
  varietal: VarietalId;
  mode: 'washed' | 'anaerobic';
  exoticMicroLot: boolean;
  overFermented: boolean;
  finalGrade: CoffeeGrade;
  reason?: string;
} {
  const res = collectFermenterState(
    state.backpackSlots,
    state.wetMillStations ?? createInitialWetMillStations(),
    state.machineTiers?.fermenter ?? 0
  );
  if (!res.ok) {
    return {
      nextState: state,
      ok: false,
      collectedKg: 0,
      varietal: res.varietal,
      mode: res.mode,
      exoticMicroLot: false,
      overFermented: false,
      finalGrade: res.finalGrade,
      reason: res.reason,
    };
  }
  return {
    ok: true,
    collectedKg: res.collectedKg,
    varietal: res.varietal,
    mode: res.mode,
    exoticMicroLot: res.exoticMicroLot,
    overFermented: res.overFermented,
    finalGrade: res.finalGrade,
    nextState: withUpdatedSlots(state, res.nextSlots, { wetMillStations: res.nextStations }),
  };
}

export function runHullerSimState(
  state: SimulationState,
  varietal: VarietalId,
  requestedKg?: number,
  processFilter?: ProcessingMethod
): { nextState: SimulationState; ok: boolean; batchKg: number; reason?: string } {
  const tier = state.machineTiers?.huller ?? 0;
  const maxCap = tier >= 2 ? 12 : 4;
  const targetKg = Math.min(requestedKg ?? maxCap, maxCap);
  const parchId = getParchmentItemId(varietal);
  const staged = pullWetMillInputFromStorage(
    state,
    parchId,
    targetKg,
    processFilter ? { processMethod: processFilter } : undefined
  );
  const res = loadHullerState(
    staged.workingSlots,
    state.wetMillStations ?? createInitialWetMillStations(),
    tier,
    varietal,
    requestedKg,
    processFilter
  );
  if (!res.ok) return { nextState: state, ok: false, batchKg: 0, reason: res.reason };
  const trimmedSlots = res.nextSlots.slice(0, state.backpackSlots.length);
  return {
    ok: true,
    batchKg: res.batchKg,
    nextState: withUpdatedSlots(state, trimmedSlots, {
      wetMillStations: res.nextStations,
      chests: staged.nextChests,
      storageContainers: staged.nextStorageContainers,
    }),
  };
}

export function collectHullerSimState(state: SimulationState): {
  nextState: SimulationState;
  ok: boolean;
  collectedKg: number;
  varietal: VarietalId;
  processMethod: ProcessingMethod;
  reason?: string;
} {
  const res = collectHullerState(
    state.backpackSlots,
    state.wetMillStations ?? createInitialWetMillStations()
  );
  if (!res.ok) {
    return {
      nextState: state,
      ok: false,
      collectedKg: 0,
      varietal: res.varietal,
      processMethod: res.processMethod,
      reason: res.reason,
    };
  }
  return {
    ok: true,
    collectedKg: res.collectedKg,
    varietal: res.varietal,
    processMethod: res.processMethod,
    nextState: withUpdatedSlots(state, res.nextSlots, { wetMillStations: res.nextStations }),
  };
}

/** Cupping & Blending Table action (enforces Guardrail #2 weighted grade integrity). */
export function craftCustomHouseBlendState(
  state: SimulationState,
  selections: readonly CuppingLotSelection[],
  blendName: string
): {
  nextState: SimulationState;
  ok: boolean;
  grade: CoffeeGrade;
  totalKg: number;
  blendName: string;
  reason?: string;
} {
  if ((state.machineTiers?.cuppingTable ?? 0) < 1) {
    return {
      nextState: state,
      ok: false,
      grade: 'standard',
      totalKg: 0,
      blendName,
      reason: 'Install the Cupping & Blending Table at Rowan’s Farm Supply first.',
    };
  }
  const res = craftCustomHouseBlendSlots(state.backpackSlots, selections, blendName);
  if (!res.ok) {
    return {
      nextState: state,
      ok: false,
      grade: res.preview.grade,
      totalKg: 0,
      blendName: res.blendName,
      reason: res.reason,
    };
  }
  return {
    ok: true,
    grade: res.preview.grade,
    totalKg: res.preview.totalKg,
    blendName: res.blendName,
    nextState: withUpdatedSlots(state, res.nextSlots),
  };
}

/**
 * Crafts one recipe from `CRAFTING_RECIPES` consuming materials from `backpackSlots`
 * and placing the crafted item(s) directly into `backpackSlots`.
 */
export function craftRecipeState(
  state: SimulationState,
  recipeId: 'storage_chest' | 'extra_drying_rack' | 'stone_path'
): { nextState: SimulationState; ok: boolean; reason?: string; outputQty?: number } {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { nextState: state, ok: false, reason: 'Unknown recipe' };

  const pull = consumeGlobalItemBundle(
    state,
    recipe.ingredients.map((ing) => ({ itemId: ing.itemId, qty: ing.qty }))
  );
  if (!pull.ok) {
    return { nextState: state, ok: false, reason: 'Insufficient materials' };
  }

  if (!canFitItemInSlots(pull.nextBackpackSlots, recipe.outputItemId, recipe.outputQty)) {
    return { nextState: state, ok: false, reason: 'Backpack Full!' };
  }

  const added = addItemToSlots(pull.nextBackpackSlots, recipe.outputItemId, recipe.outputQty);
  return {
    ok: true,
    outputQty: recipe.outputQty,
    nextState: withUpdatedSlots(state, added.slots, {
      chests: pull.nextChests,
      storageContainers: pull.nextStorageContainers,
    }),
  };
}

/**
 * Crafts 2 kg of Highland House Blend (`house_blend`, `blendId: 'highland_house'`)
 * by combining 2 kg of roasted coffee (preferring 2 distinct roasted varieties when available).
 * Preserves `quality: 'specialty'` when every input bag is Specialty grade.
 */
export function craftHouseBlendState(state: SimulationState): {
  nextState: SimulationState;
  ok: boolean;
  isSpecialty: boolean;
  reason?: string;
} {
  const candidates: Array<{ idx: number; itemId: ItemId; specialty: boolean; qty: number }> = [];
  for (let i = 0; i < state.backpackSlots.length; i++) {
    const slot = state.backpackSlots[i];
    if (slot && slot.qty > 0 && isRoastedCoffeeItem(slot.itemId) && slot.itemId !== 'house_blend') {
      candidates.push({
        idx: i,
        itemId: slot.itemId,
        specialty: slot.quality === 'specialty',
        qty: slot.qty,
      });
    }
  }

  const totalRoasted = candidates.reduce((acc, c) => acc + c.qty, 0);
  if (totalRoasted < 2) {
    return {
      nextState: state,
      ok: false,
      isSpecialty: false,
      reason: 'Need 2 kg Roasted Coffee to blend',
    };
  }

  // Prefer blending 2 distinct roasted stacks (e.g. Light + Medium or Arabica + Bourbon)
  const picks: Array<{ idx: number; specialty: boolean }> = [];
  if (candidates.length >= 2) {
    picks.push({ idx: candidates[0].idx, specialty: candidates[0].specialty });
    picks.push({ idx: candidates[1].idx, specialty: candidates[1].specialty });
  } else {
    picks.push({ idx: candidates[0].idx, specialty: candidates[0].specialty });
    picks.push({ idx: candidates[0].idx, specialty: candidates[0].specialty });
  }

  const workingSlots = state.backpackSlots.map((s) => (s ? { ...s } : null));
  for (const p of picks) {
    const cur = workingSlots[p.idx];
    if (!cur || cur.qty <= 0) {
      return { nextState: state, ok: false, isSpecialty: false, reason: 'Insufficient roasted coffee' };
    }
    cur.qty -= 1;
    if (cur.qty <= 0) workingSlots[p.idx] = null;
  }

  const allSpecialty = picks.every((p) => p.specialty);
  const outMeta = {
    blendId: 'highland_house',
    ...(allSpecialty ? { quality: 'specialty' as const } : {}),
  };

  if (!canFitItemInSlots(workingSlots, 'house_blend', 2, outMeta)) {
    return { nextState: state, ok: false, isSpecialty: false, reason: 'Backpack Full!' };
  }

  const added = addItemToSlots(workingSlots, 'house_blend', 2, outMeta);
  return {
    ok: true,
    isSpecialty: allSpecialty,
    nextState: withUpdatedSlots(state, added.slots),
  };
}

/**
 * Delivers 1 kg of a roasted coffee bag from `backpackSlots[slotIdx]` directly to a Highland Village
 * Regular (in person or via their Doorstep Mailbox / Bakery window).
 * Awards Coins (with Favorite / Processing Method / Specialty bonuses), +1 Friendship (0..5),
 * and +1 Reputation — capped once per Regular per day.
 */
export function deliverCoffeeToRegularState(
  state: SimulationState,
  regularId: RegularId,
  slotIdx: number
): {
  nextState: SimulationState;
  ok: boolean;
  coinsEarned: number;
  friendshipBefore: number;
  friendshipAfter: number;
  reputationGained: number;
  match?: RegularCoffeeMatchResult;
  reason?: string;
} {
  const progress = state.regularsState?.[regularId] ?? { friendship: 0, giftedToday: false };
  if (progress.giftedToday) {
    return {
      nextState: state,
      ok: false,
      coinsEarned: 0,
      friendshipBefore: progress.friendship,
      friendshipAfter: progress.friendship,
      reputationGained: 0,
      reason: 'Already delivered today',
    };
  }

  const slot = state.backpackSlots[slotIdx];
  if (!slot || slot.qty <= 0 || !isRoastedCoffeeItem(slot.itemId)) {
    return {
      nextState: state,
      ok: false,
      coinsEarned: 0,
      friendshipBefore: progress.friendship,
      friendshipAfter: progress.friendship,
      reputationGained: 0,
      reason: 'Select a 1 kg roasted coffee bag',
    };
  }

  const match = evaluateRegularCoffeeMatch(regularId, slot);
  if (!match.valid) {
    return {
      nextState: state,
      ok: false,
      coinsEarned: 0,
      friendshipBefore: progress.friendship,
      friendshipAfter: progress.friendship,
      reputationGained: 0,
      reason: 'Invalid coffee bag',
    };
  }

  const nextSlots = state.backpackSlots.map((s) => (s ? { ...s } : null));
  const target = nextSlots[slotIdx]!;
  target.qty -= 1;
  if (target.qty <= 0) {
    nextSlots[slotIdx] = null;
  }

  const friendshipBefore = progress.friendship;
  const friendshipAfter = Math.min(REGULAR_MAX_FRIENDSHIP, friendshipBefore + 1);
  const nextReputation = Math.min(REPUTATION_MAX, state.reputation + REGULAR_DELIVERY_REPUTATION);
  const reputationGained = nextReputation - state.reputation;

  const nextRegularsState: Record<RegularId, RegularProgressState> = {
    ...sanitizeRegularsState(state.regularsState),
    [regularId]: {
      friendship: friendshipAfter,
      giftedToday: true,
    },
  };

  return {
    ok: true,
    coinsEarned: match.payoutCoins,
    friendshipBefore,
    friendshipAfter,
    reputationGained,
    match,
    nextState: withUpdatedSlots(state, nextSlots, {
      coins: state.coins + match.payoutCoins,
      reputation: nextReputation,
      regularsState: nextRegularsState,
    }),
  };
}

/**
 * Brews a fresh cup of craft coffee at the Farm Cabin:
 * Consumes 1 kg of any roasted coffee (prefers standard over specialty), restores +45 Energy,
 * and grants +25% walk speed for 120 in-game minutes (2 hours).
 */
export function brewCoffeeState(
  state: SimulationState,
  preferredItemId?: ItemId
): {
  nextState: SimulationState;
  ok: boolean;
  consumedItemId?: ItemId;
  energyRestored: number;
} {
  let chosen: ItemId | undefined;
  if (
    preferredItemId &&
    ROASTED_ITEM_IDS.includes(preferredItemId) &&
    getSlotItemCount(state.backpackSlots, preferredItemId) >= 1
  ) {
    chosen = preferredItemId;
  } else {
    chosen = ROASTED_ITEM_IDS.find((id) => getSlotItemCount(state.backpackSlots, id) >= 1);
  }

  if (!chosen) {
    return { nextState: state, ok: false, energyRestored: 0 };
  }

  const rem = removeItemFromSlots(state.backpackSlots, chosen, 1);
  if (!rem.ok) {
    return { nextState: state, ok: false, energyRestored: 0 };
  }

  const nextEnergy = Math.min(state.maxEnergy, state.energy + BREW_ENERGY_RESTORE);
  const energyRestored = nextEnergy - state.energy;

  return {
    ok: true,
    consumedItemId: chosen,
    energyRestored,
    nextState: withUpdatedSlots(state, rem.slots, {
      energy: nextEnergy,
      caffeinatedMinutesRemaining: CAFFEINATED_DURATION_MINUTES,
    }),
  };
}

function tryInteractWorldLandmark(
  state: SimulationState,
  tx: number,
  ty: number
): ToolActionResult | null {
  const tile = state.tiles[ty][tx];

  // --- PLACED INTERACTIVE OBJECTS (Chests & Extra Drying Racks) ---
  const placedObj = findPlacedObjectAt(state.placedObjects, tx, ty);
  if (placedObj && placedObj.kind === 'storage_chest') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_chest',
      tx,
      ty,
      openChestId: placedObj.id,
    };
  }
  if (placedObj && placedObj.kind === 'extra_drying_rack') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_drying_rack',
      tx,
      ty,
      openDryingRackId: placedObj.id,
    };
  }

  const activeMap = getWorldMap(state.activeMapId ?? 'hillside_farm');

  // --- ENTERABLE BUILDING DOORWAYS & TERRACE BLUEPRINT LOTS ---
  if (tile.prop === 'cabin_door' || tile.prop === 'cabin') {
    const doorWarp = findWarpAt(activeMap, 18, 2, 'interact');
    if (tile.prop === 'cabin_door' && doorWarp) {
      return {
        nextState: state,
        changed: false,
        kind: 'enter_building',
        floatingText: 'Entering Farmhouse Cabin',
        tx,
        ty,
        warpTarget: doorWarp,
      };
    }
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'Use Cabin Door [E] to Step Inside',
      tx,
      ty,
    };
  }

  if (
    tile.prop === 'wet_mill_barn' ||
    tile.prop === 'glasshouse_ext' ||
    tile.prop === 'roastery_shed'
  ) {
    const bld = findBuildingAt(activeMap, tx, ty);
    const lotId = bld?.buildingLotId;
    if (lotId && lotId !== 'cabin') {
      const bp = ESTATE_BUILDING_BLUEPRINTS[lotId];
      const prog =
        state.buildingsState?.[lotId] ?? createInitialEstateBuildingsState()[lotId];
      if (prog.status === 'built') {
        const doorWarp = activeMap.warps.find(
          (w) => w.triggerMode === 'interact' && w.requiresBuilding === lotId
        );
        if (doorWarp) {
          return {
            nextState: state,
            changed: false,
            kind: 'enter_building',
            floatingText: `Entering ${bp.name}`,
            tx,
            ty,
            warpTarget: doorWarp,
          };
        }
      } else if (prog.status === 'constructing') {
        return {
          nextState: state,
          changed: false,
          kind: 'prop_info',
          floatingText: `${bp.name}: Under Construction — ${prog.daysRemaining} day${
            prog.daysRemaining === 1 ? '' : 's'
          } left`,
          tx,
          ty,
        };
      } else {
        return {
          nextState: state,
          changed: false,
          kind: 'prop_info',
          floatingText: `${bp.name} (${formatBuildingCostSummary(
            lotId
          )}) · Visit Rowan's Farm Supply`,
          tx,
          ty,
        };
      }
    }
  }

  // --- INTERIOR FIXTURES (Cabin, Wet Mill, Glasshouse, Roastery) ---
  if (tile.prop === 'cabin_bed') {
    return {
      nextState: state,
      changed: false,
      kind: 'cabin_door',
      tx,
      ty,
      openSleepModal: true,
    };
  }

  if (tile.prop === 'journal_desk') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_journal',
      tx,
      ty,
      openJournalModal: true,
    };
  }

  if (tile.prop === 'hearth_fireplace' || tile.prop === 'roastery_hearth') {
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'Warm highland embers crackle in the stone hearth',
      tx,
      ty,
    };
  }

  if (tile.prop === 'pantry_shelf') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_storage',
      tx,
      ty,
      openStorageModal: 'roastedPantry',
    };
  }

  if (tile.prop === 'station_pad_cupping') {
    if ((state.machineTiers?.cuppingTable ?? 0) < 1) {
      return {
        nextState: state,
        changed: false,
        kind: 'prop_info',
        floatingText: 'Cupping Table Pad · Install at Rowan’s Farm Supply',
        tx,
        ty,
      };
    }
    return {
      nextState: state,
      changed: false,
      kind: 'open_cupping',
      tx,
      ty,
      openCuppingModal: true,
    };
  }

  if (tile.prop === 'station_pad_casks') {
    if ((state.storageTiers?.oakCask ?? 0) < 1) {
      return {
        nextState: state,
        changed: false,
        kind: 'prop_info',
        floatingText: 'Oak Cask Pad · Install Rack at Rowan’s Farm Supply',
        tx,
        ty,
      };
    }
    return {
      nextState: state,
      changed: false,
      kind: 'open_storage',
      tx,
      ty,
      openStorageModal: 'oakCask',
    };
  }

  // --- WET MILL STATION PADS (Depulper, Fermenter, Huller, Green Storage) ---
  if (activeMap.stationPads && activeMap.stationPads.length > 0) {
    const pad = activeMap.stationPads.find(
      (p) => tx >= p.tx && tx < p.tx + p.width && ty >= p.ty && ty < p.ty + p.height
    );
    if (pad) {
      if (pad.kind === 'depulper' || pad.kind === 'fermenter' || pad.kind === 'huller') {
        return {
          nextState: state,
          changed: false,
          kind: 'open_wet_mill',
          tx,
          ty,
          openWetMillStation: pad.kind,
        };
      }
      if (pad.kind === 'green_storage') {
        return {
          nextState: state,
          changed: false,
          kind: 'open_storage',
          tx,
          ty,
          openStorageModal: 'greenStorage',
        };
      }
    }
  }

  if (tile.prop === 'water_basin' || tile.prop === 'water_channel' || tile.prop === 'stone_water_trough') {
    const equipped = getEquippedSlot(state);
    if (equipped && getToolKindForItem(equipped.itemId) === 'watering_can') {
      return null; // Let Watering Can refill directly at interior trough/basin
    }
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText:
        tile.prop === 'stone_water_trough'
          ? 'Stone Water Trough · Equip Watering Can to refill'
          : 'Stream-Fed Wash Basin · Equip Watering Can to refill',
      tx,
      ty,
    };
  }

  if (tile.prop === 'drying_rack') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_drying_rack',
      tx,
      ty,
      openDryingRackId: 'main',
    };
  }

  if (tile.prop === 'roaster') {
    const greenArabica = getSlotItemCount(state.backpackSlots, 'green_beans');
    const greenBourbon = getSlotItemCount(state.backpackSlots, 'bourbon_green_beans');
    const greenGeisha = getSlotItemCount(state.backpackSlots, 'geisha_green_beans');
    if (greenArabica < 2 && greenBourbon < 2 && greenGeisha < 2) {
      return {
        nextState: state,
        changed: false,
        kind: 'error',
        floatingText: 'Need 2 kg Green Beans',
        tx,
        ty,
      };
    }
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      tx,
      ty,
      openRoasterModal: true,
    };
  }

  // --- HIGHLAND VILLAGE EXTERIOR LANDMARKS ---
  if (tile.prop === 'market_stall') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_market',
      tx,
      ty,
      openMarketModal: true,
    };
  }

  if (tile.prop === 'farm_supply_stall') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_supply',
      tx,
      ty,
      openSupplyModal: true,
    };
  }

  if (tile.prop === 'reserved_lot') {
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'For Lease · Artisan Roaster (Future Tasting Stall)',
      tx,
      ty,
    };
  }

  if (tile.prop === 'mailbox') {
    const mb = findMailboxAt(activeMap, tx, ty);
    if (mb) {
      return {
        nextState: state,
        changed: false,
        kind: 'open_dialogue',
        tx,
        ty,
        openDialogueRegularId: mb.regularId,
        openDialogueSource: 'mailbox',
      };
    }
  }

  if (tile.prop === 'bakery_window' || tile.prop === 'bakery') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_dialogue',
      tx,
      ty,
      openDialogueRegularId: 'maren',
      openDialogueSource: 'window',
    };
  }

  if (tile.prop === 'supply_shop') {
    return {
      nextState: state,
      changed: false,
      kind: 'open_dialogue',
      tx,
      ty,
      openDialogueRegularId: 'tamsin',
      openDialogueSource: 'window',
    };
  }

  if (tile.prop === 'cottage_sage' || tile.prop === 'cottage_ochre') {
    const building = findBuildingAt(activeMap, tx, ty);
    if (building?.regularId) {
      return {
        nextState: state,
        changed: false,
        kind: 'open_dialogue',
        tx,
        ty,
        openDialogueRegularId: building.regularId,
        openDialogueSource: 'mailbox',
      };
    }
  }

  if (tile.prop === 'village_signpost') {
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: '← West Trail leads back to Hillside Farm',
      tx,
      ty,
    };
  }

  if (tile.prop === 'spyglass') {
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'A panoramic breeze over the highland coffee ridge!',
      tx,
      ty,
    };
  }

  if (tile.prop === 'fountain') {
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'Fresh mountain spring water sparkles in Market Square',
      tx,
      ty,
    };
  }

  if (tile.prop === 'signpost') {
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'East Trail → Highland Village (Walk East along the road)',
      tx,
      ty,
    };
  }

  return null;
}

function executeCoreToolKindAt(
  state: SimulationState,
  toolKind: CoreToolKind,
  energyCost: number,
  tx: number,
  ty: number,
  facing: FacingDir
): ToolActionResult {
  const tile = state.tiles[ty][tx];
  const activeMap = getWorldMap(state.activeMapId ?? 'hillside_farm');
  const tileFlags = getWorldTileFlags(activeMap, tx, ty);
  const placedObj = findPlacedObjectAt(state.placedObjects, tx, ty);

  // Watering can refill at stream, bridge, or interior trough/basin costs 0 energy
  if (
    toolKind === 'watering_can' &&
    (isWaterSource(state.tiles, tx, ty, activeMap) || tile.terrain === 'bridge' || tileFlags.waterRefill)
  ) {
    const nextState: SimulationState = syncSimulationDomains({
      ...state,
      waterLevel: state.maxWaterLevel,
    });
    return {
      nextState,
      changed: state.waterLevel < state.maxWaterLevel,
      kind: 'refill',
      floatingText: 'Water Refilled 100%',
      tx,
      ty,
    };
  }

  if (energyCost > 0 && state.energy < energyCost) {
    return {
      nextState: state,
      changed: false,
      kind: 'error',
      floatingText: 'Low Energy · Brew or Rest at Cabin',
      tx,
      ty,
    };
  }

  const toolTiers = state.toolTiers ?? createInitialToolTiers();

  switch (toolKind) {
    case 'pickaxe': {
      if (tile.clutter !== 'boulder') {
        // Phase 8A-3: Pickaxe untills empty outdoor tilled soil back to meadow grass
        if (tile.soil !== 'none' && tile.clutter === 'none' && tile.prop === 'none' && !placedObj) {
          if (tile.cropStage !== null) {
            return { nextState: state, changed: false, kind: 'noop', tx, ty };
          }
          if (activeMap.id === 'glasshouse_interior') {
            return {
              nextState: state,
              changed: false,
              kind: 'prop_info',
              floatingText: 'Raised Glasshouse beds stay tilled',
              tx,
              ty,
            };
          }
          const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, { soil: 'none' });
          return {
            nextState: syncSimulationDomains({ ...state, tiles }),
            changed: true,
            kind: 'untill',
            floatingText: 'Reverted to Grass',
            tx,
            ty,
          };
        }
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }
      if (!canFitItemInSlots(state.backpackSlots, 'stone', 2)) {
        return {
          nextState: state,
          changed: false,
          kind: 'error',
          floatingText: 'Backpack Full!',
          tx,
          ty,
        };
      }
      let nextSlots = addItemToSlots(state.backpackSlots, 'stone', 2).slots;
      let gotOre = false;
      if (canFitItemInSlots(nextSlots, 'highland_ore', 1)) {
        nextSlots = addItemToSlots(nextSlots, 'highland_ore', 1).slots;
        gotOre = true;
      }
      const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, { clutter: 'none' });
      return {
        nextState: withUpdatedSlots(state, nextSlots, {
          energy: Math.max(0, state.energy - energyCost),
          tiles,
        }),
        changed: true,
        kind: 'clear_boulder',
        floatingText: gotOre ? '+2 Stone · +1 Ore' : '+2 Stone',
        tx,
        ty,
      };
    }

    case 'hoe': {
      const stripTargets = getToolAoETargets(state, 'hoe', tx, ty, facing);
      const validTargets = stripTargets.filter((p) => {
        const t = state.tiles[p.ty][p.tx];
        const f = getWorldTileFlags(activeMap, p.tx, p.ty);
        const obj = findPlacedObjectAt(state.placedObjects, p.tx, p.ty);
        const isWeed = t.clutter === 'weed';
        return f.diggable && t.plantable && !obj && (t.clutter === 'none' || isWeed) && t.soil === 'none';
      });
      if (validTargets.length === 0) {
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }

      const initialSoil =
        !activeMap.isClimateControlled && state.weather === 'rainy' ? ('wet' as const) : ('dry' as const);
      let clearedWeeds = 0;
      const updates = validTargets.map((p) => {
        if (state.tiles[p.ty][p.tx].clutter === 'weed') clearedWeeds++;
        return {
          tx: p.tx,
          ty: p.ty,
          patch: { soil: initialSoil, clutter: 'none' as const },
        };
      });
      const tiles = cloneTilesWithUpdates(state.tiles, updates);

      let nextState: SimulationState;
      const fiberGain = clearedWeeds * 2;
      if (fiberGain > 0 && canFitItemInSlots(state.backpackSlots, 'fiber', fiberGain)) {
        const addRes = addItemToSlots(state.backpackSlots, 'fiber', fiberGain);
        nextState = withUpdatedSlots(state, addRes.slots, {
          energy: Math.max(0, state.energy - energyCost),
          tiles,
        });
      } else {
        nextState = syncSimulationDomains({
          ...state,
          energy: Math.max(0, state.energy - energyCost),
          tiles,
        });
      }

      return {
        nextState,
        changed: true,
        kind: 'till',
        floatingText:
          validTargets.length > 1
            ? `Tilled ${validTargets.length} Plots`
            : initialSoil === 'wet'
              ? 'Tilled (Rain-Wet!)'
              : 'Soil Tilled',
        tx,
        ty,
        clearedGrass: clearedWeeds > 0,
      };
    }

    case 'watering_can': {
      if (tile.soil === 'none') {
        if (isAdjacentToWater(state.tiles, tx, ty, activeMap) && state.waterLevel < state.maxWaterLevel) {
          return {
            nextState: syncSimulationDomains({ ...state, waterLevel: state.maxWaterLevel }),
            changed: true,
            kind: 'refill',
            floatingText: 'Water Refilled 100%',
            tx,
            ty,
          };
        }
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }
      if (state.waterLevel < 10) {
        return {
          nextState: state,
          changed: false,
          kind: 'error',
          floatingText: 'Can Empty · Refill at Stream',
          tx,
          ty,
        };
      }

      const candidateCoords = getToolAoETargets(state, 'watering_can', tx, ty, facing);
      const soilTargets = candidateCoords.filter(
        (p) => state.tiles[p.ty][p.tx].soil !== 'none'
      );

      const maxWaterable = Math.max(1, Math.floor(state.waterLevel / 10));
      const actualTargets = soilTargets.slice(0, maxWaterable);
      const updates = actualTargets.map((p) => ({
        tx: p.tx,
        ty: p.ty,
        patch: { soil: 'wet' as const },
      }));
      const tiles = cloneTilesWithUpdates(state.tiles, updates);
      const waterSpent = actualTargets.length * 10;

      return {
        nextState: syncSimulationDomains({
          ...state,
          energy: Math.max(0, state.energy - energyCost),
          waterLevel: Math.max(0, state.waterLevel - waterSpent),
          tiles,
        }),
        changed: true,
        kind: 'water',
        floatingText:
          actualTargets.length > 1
            ? `Watered ${actualTargets.length} Plots!`
            : tile.soil === 'dry'
              ? 'Watered'
              : 'Fresh Splash',
        tx,
        ty,
      };
    }

    case 'harvest_basket': {
      if (tile.cropStage !== 3) {
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }
      // T3 Artisan Waist Basket sweeps adjacent ripe bushes in one motion
      const basketTier = toolTiers.basket;
      const harvestCoords: Array<{ tx: number; ty: number }> = [{ tx, ty }];
      if (basketTier >= 3) {
        const adjOffsets: Array<[number, number]> = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [dx, dy] of adjOffsets) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (isInBounds(nx, ny, state.tiles) && state.tiles[ny][nx].cropStage === 3) {
            harvestCoords.push({ tx: nx, ty: ny });
          }
        }
      }

      const specOdds = getSelectivePickSpecialtyChance(basketTier);
      let workingSlots = state.backpackSlots;
      const tileUpdates: Array<{ tx: number; ty: number; patch: Partial<TileData> }> = [];
      let totalHarvestedKg = 0;
      let specialtyHits = 0;
      let firstVarietal: VarietalId = tile.varietal ?? 'arabica';

      for (const coord of harvestCoords) {
        const curTile = state.tiles[coord.ty][coord.tx];
        const varietal: VarietalId = curTile.varietal ?? 'arabica';
        const itemId = getCherryItemId(varietal);
        const yieldKg = 2 + (curTile.pruneBonusActive ? 1 : 0);

        const rng = createStateRng(
          'selective_pick',
          state.activeMapId ?? 'hillside_farm',
          state.day,
          coord.tx,
          coord.ty,
          basketTier
        );
        const rolledSpecialty = specOdds > 0 && rng() < specOdds;
        const cherryGrade: CoffeeGrade = rolledSpecialty ? 'specialty' : 'standard';
        const meta: ItemStackMeta = {
          grade: cherryGrade,
          quality: gradeToLegacyQuality(cherryGrade),
          ageDays: 0,
        };

        if (!canFitItemInSlots(workingSlots, itemId, yieldKg, meta)) {
          if (totalHarvestedKg === 0) {
            return {
              nextState: state,
              changed: false,
              kind: 'error',
              floatingText: 'Backpack Full!',
              tx,
              ty,
            };
          }
          break;
        }
        workingSlots = addItemToSlots(workingSlots, itemId, yieldKg, meta).slots;
        tileUpdates.push({
          tx: coord.tx,
          ty: coord.ty,
          patch: {
            cropStage: 2,
            growthDays: 0,
            isRegrowing: true,
            pruneBonusActive: false,
          },
        });
        totalHarvestedKg += yieldKg;
        if (rolledSpecialty) specialtyHits++;
        if (coord.tx === tx && coord.ty === ty) firstVarietal = varietal;
      }

      const tiles = cloneTilesWithUpdates(state.tiles, tileUpdates);
      const cherryName =
        firstVarietal === 'geisha'
          ? 'Pearl Cherries'
          : firstVarietal === 'bourbon'
            ? 'Golden Cherries'
            : 'Red Cherries';
      const specSuffix = specialtyHits > 0 ? ' (★ Specialty!)' : '';
      return {
        nextState: withUpdatedSlots(state, workingSlots, { tiles }),
        changed: true,
        kind: 'harvest',
        floatingText:
          tileUpdates.length > 1
            ? `+${totalHarvestedKg} kg Harvest Sweep${specSuffix}`
            : `+${totalHarvestedKg} kg ${cherryName}${specSuffix}`,
        tx,
        ty,
      };
    }

    case 'shears': {
      // T3 Grafting Shears: clip 1×/season propagation cutting from a mature Stage 3 coffee bush
      const shearsTier = toolTiers.shears;
      const seasonKey = `${state.season}_${Math.floor((state.day - 1) / (DAYS_PER_SEASON * 4))}`;

      if (tile.cropStage !== null && tile.cropStage >= 2) {
        if (shearsTier >= 3 && tile.cropStage === 3 && tile.cuttingTakenSeason !== seasonKey) {
          const varietal: VarietalId = tile.varietal ?? 'arabica';
          const cuttingId = getCuttingItemId(varietal);
          if (!canFitItemInSlots(state.backpackSlots, cuttingId, 1)) {
            return {
              nextState: state,
              changed: false,
              kind: 'error',
              floatingText: 'Backpack Full!',
              tx,
              ty,
            };
          }
          const added = addItemToSlots(state.backpackSlots, cuttingId, 1);
          const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, {
            cuttingTakenSeason: seasonKey,
          });
          return {
            nextState: withUpdatedSlots(state, added.slots, {
              energy: Math.max(0, state.energy - energyCost),
              tiles,
            }),
            changed: true,
            kind: 'graft_cutting',
            floatingText: `+1 ${VARIETAL_CONFIG[varietal].shortName} Cutting`,
            tx,
            ty,
          };
        }

        // T2 Orchard Shears (or T3 after cutting taken): seasonal prune for +1 cherry yield on next harvest
        if (shearsTier >= 2 && tile.prunedSeason !== seasonKey) {
          const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, {
            prunedSeason: seasonKey,
            pruneBonusActive: true,
          });
          return {
            nextState: syncSimulationDomains({
              ...state,
              energy: Math.max(0, state.energy - energyCost),
              tiles,
            }),
            changed: true,
            kind: 'prune_bush',
            floatingText: 'Pruned! +1 kg Next Harvest',
            tx,
            ty,
          };
        }

        if (shearsTier >= 2) {
          return {
            nextState: state,
            changed: false,
            kind: 'prop_info',
            floatingText:
              shearsTier >= 3
                ? 'Already pruned & grafted this season'
                : 'Already pruned this season',
            tx,
            ty,
          };
        }
      }

      if (tile.clutter !== 'weed' && tile.clutter !== 'log') {
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }
      const wasLog = tile.clutter === 'log';
      const dropId: ItemId = wasLog ? 'wood' : 'fiber';
      const dropQty = wasLog ? 4 : 2;
      if (!canFitItemInSlots(state.backpackSlots, dropId, dropQty)) {
        return {
          nextState: state,
          changed: false,
          kind: 'error',
          floatingText: 'Backpack Full!',
          tx,
          ty,
        };
      }
      const addRes = addItemToSlots(state.backpackSlots, dropId, dropQty);
      const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, { clutter: 'none' });
      return {
        nextState: withUpdatedSlots(state, addRes.slots, {
          energy: Math.max(0, state.energy - energyCost),
          tiles,
        }),
        changed: true,
        kind: wasLog ? 'clear_log' : 'clear_weed',
        floatingText: wasLog ? '+4 Wood' : '+2 Fiber',
        tx,
        ty,
      };
    }
  }
}

function executePlantSeedAt(
  state: SimulationState,
  varietal: VarietalId,
  tx: number,
  ty: number,
  fromCutting = false
): ToolActionResult {
  const tile = state.tiles[ty][tx];
  if (tile.soil === 'none' || tile.cropStage !== null || tile.clutter !== 'none') {
    return { nextState: state, changed: false, kind: 'noop', tx, ty };
  }
  const itemId = fromCutting ? getCuttingItemId(varietal) : getSeedItemId(varietal);
  const stock = getSlotItemCount(state.backpackSlots, itemId);
  if (stock <= 0) {
    return {
      nextState: state,
      changed: false,
      kind: 'error',
      floatingText: fromCutting
        ? `No ${VARIETAL_CONFIG[varietal].shortName} Cuttings`
        : `No ${VARIETAL_CONFIG[varietal].shortName} Seeds · Visit City`,
      tx,
      ty,
    };
  }
  const remRes = removeItemFromSlots(state.backpackSlots, itemId, 1);
  const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, {
    cropStage: fromCutting ? 1 : 0, // Grafting cutting skips Stage 0 germination!
    varietal,
    growthDays: 0,
    isRegrowing: false,
  });
  return {
    nextState: withUpdatedSlots(state, remRes.slots, {
      tiles,
      activeSeedVarietal: varietal,
    }),
    changed: true,
    kind: 'plant',
    floatingText: fromCutting
      ? `Planted ${VARIETAL_CONFIG[varietal].shortName} Sapling (Stage 1!)`
      : `Planted ${VARIETAL_CONFIG[varietal].shortName}`,
    tx,
    ty,
  };
}

/**
 * Primary Stardew-style unified hotbar action:
 * Dispatches world landmark interaction first, then executes whatever is equipped in the
 * active hotbar slot (Tool, Seed Packet, or Placeable).
 */
export function executeEquippedSlotAt(
  state: SimulationState,
  tx: number,
  ty: number,
  facing: FacingDir = 'down',
  playerTile?: { tx: number; ty: number },
  reachTiles: number = getTuning().toolReachTiles
): ToolActionResult {
  if (!isInBounds(tx, ty, state.tiles)) {
    return { nextState: state, changed: false, kind: 'noop', tx, ty };
  }

  const landmarkRes = tryInteractWorldLandmark(state, tx, ty);
  if (landmarkRes) return landmarkRes;

  const equipped = getEquippedSlot(state);
  if (!equipped || equipped.qty <= 0) {
    return { nextState: state, changed: false, kind: 'noop', tx, ty };
  }

  const toolKind = getToolKindForItem(equipped.itemId);
  if (toolKind) {
    if (playerTile && !isWithinToolReach(playerTile.tx, playerTile.ty, tx, ty, reachTiles)) {
      return { nextState: state, changed: false, kind: 'noop', tx, ty };
    }
    const def = ITEM_REGISTRY[equipped.itemId];
    return executeCoreToolKindAt(state, toolKind, def.energyCost ?? 0, tx, ty, facing);
  }

  if (isCuttingItem(equipped.itemId)) {
    const cuttingVarietal = getVarietalForCuttingItem(equipped.itemId);
    if (cuttingVarietal) {
      if (playerTile && !isWithinToolReach(playerTile.tx, playerTile.ty, tx, ty, reachTiles)) {
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }
      return executePlantSeedAt(state, cuttingVarietal, tx, ty, true);
    }
  }

  const seedVarietal = getVarietalForSeedItem(equipped.itemId);
  if (seedVarietal) {
    if (playerTile && !isWithinToolReach(playerTile.tx, playerTile.ty, tx, ty, reachTiles)) {
      return { nextState: state, changed: false, kind: 'noop', tx, ty };
    }
    return executePlantSeedAt(state, seedVarietal, tx, ty, false);
  }

  if (isPlaceableItem(equipped.itemId)) {
    const placed = placeObjectAtState(state, equipped.itemId, tx, ty, playerTile);
    if (!placed.ok) {
      return {
        nextState: state,
        changed: false,
        kind: 'error',
        floatingText: placed.reason ?? 'Blocked Tile',
        tx,
        ty,
      };
    }
    if (placed.shadeTree) {
      return {
        nextState: placed.nextState,
        changed: true,
        kind: 'plant_shade_tree',
        floatingText: 'Planted Highland Inga Sapling (4d to Mature)',
        tx,
        ty,
      };
    }
    return {
      nextState: placed.nextState,
      changed: true,
      kind: 'place_object',
      floatingText: `Placed ${ITEM_REGISTRY[equipped.itemId].shortName}`,
      tx,
      ty,
    };
  }

  return { nextState: state, changed: false, kind: 'noop', tx, ty };
}

/**
 * Legacy tool-index entry point preserved for pure simulation unit tests that pass activeToolIndex (0..5).
 */
export function executeToolAt(
  state: SimulationState,
  tx: number,
  ty: number,
  facing: FacingDir = 'down'
): ToolActionResult {
  if (!isInBounds(tx, ty, state.tiles)) {
    return { nextState: state, changed: false, kind: 'noop', tx, ty };
  }

  const landmarkRes = tryInteractWorldLandmark(state, tx, ty);
  if (landmarkRes) return landmarkRes;

  const tool = TOOLS[state.activeToolIndex];
  if (!tool) {
    return { nextState: state, changed: false, kind: 'noop', tx, ty };
  }
  if (tool.id === 'arabica_seeds') {
    return executePlantSeedAt(state, state.activeSeedVarietal, tx, ty);
  }
  return executeCoreToolKindAt(state, tool.id, tool.energyCost, tx, ty, facing);
}

export interface CompleteRoastOptions {
  grade?: CoffeeGrade;
  airflowDamper?: AirflowDamperSetting;
  instantCooled?: boolean;
  processMethod?: ProcessingMethod;
  barrelAged?: boolean;
  exoticMicroLot?: boolean;
}

export function completeRoastState(
  state: SimulationState,
  batchKg: number,
  profile: RoastProfile,
  varietal: VarietalId = 'arabica',
  quality: RoastQuality = 'standard',
  useEvenlyDried = false,
  options?: CompleteRoastOptions
): { nextState: SimulationState; ok: boolean; usedEvenlyDried: boolean } {
  const maxBatch = getRoasterMaxBatchForTier(state.machineTiers?.roaster ?? 1);
  const clampedBatch = Math.min(batchKg, Math.max(4, maxBatch));
  const greenId = getGreenBeansItemId(varietal);
  const roastId = getRoastedItemId(varietal, profile);
  const available = getGlobalItemCount(state, greenId);
  if (clampedBatch <= 0 || available < clampedBatch) {
    return { nextState: state, ok: false, usedEvenlyDried: false };
  }

  // Peek tags from matching green bean slot across Backpack + eligible Storage (Oak Casks protected)
  const metaPeek = peekBestGlobalCoffeeMeta(
    state,
    greenId,
    options?.processMethod ? { processMethod: options.processMethod } : undefined
  );
  const carriedProcess: ProcessingMethod = options?.processMethod ?? metaPeek.processMethod;
  const carriedBarrelAged = options?.barrelAged ?? metaPeek.barrelAged;
  const carriedExotic = options?.exoticMicroLot ?? metaPeek.exoticMicroLot;
  const carriedOverFermented = metaPeek.overFermented;

  let curPools: {
    backpackSlots: InventorySlot[];
    chests: Record<string, InventorySlot[]>;
    storageContainers: StorageContainersState;
  } = {
    backpackSlots: state.backpackSlots.map((s) => (s ? { ...s } : null)),
    chests: Object.fromEntries(
      Object.entries(state.chests).map(([k, v]) => [k, v.map((s) => (s ? { ...s } : null))])
    ),
    storageContainers: sanitizeStorageContainers(
      state.storageContainers,
      state.storageTiers ?? createInitialStorageTiers()
    ),
  };
  let remainingToTake = clampedBatch;
  let consumedEvenly = false;

  const preferredFilter: ItemStackMeta | undefined =
    options?.processMethod || options?.barrelAged !== undefined
      ? {
          ...(options.processMethod ? { processMethod: options.processMethod } : {}),
          ...(options.barrelAged !== undefined ? { barrelAged: options.barrelAged } : {}),
        }
      : undefined;

  if (useEvenlyDried) {
    const evenlyFilter: ItemStackMeta = { ...(preferredFilter ?? {}), evenlyDried: true };
    const evenlyAvail = getGlobalItemCount(curPools, greenId, evenlyFilter);
    if (evenlyAvail > 0) {
      const takeEvenly = Math.min(remainingToTake, evenlyAvail);
      const remEvenly = consumeGlobalItem(curPools, greenId, takeEvenly, evenlyFilter);
      if (remEvenly.ok) {
        curPools = {
          backpackSlots: remEvenly.nextBackpackSlots,
          chests: remEvenly.nextChests,
          storageContainers: remEvenly.nextStorageContainers,
        };
        remainingToTake -= takeEvenly;
        consumedEvenly = true;
      }
    }
  }

  if (remainingToTake > 0 && preferredFilter) {
    const prefAvail = getGlobalItemCount(curPools, greenId, preferredFilter);
    if (prefAvail > 0) {
      const takePref = Math.min(remainingToTake, prefAvail);
      const remPref = consumeGlobalItem(curPools, greenId, takePref, preferredFilter);
      if (remPref.ok) {
        curPools = {
          backpackSlots: remPref.nextBackpackSlots,
          chests: remPref.nextChests,
          storageContainers: remPref.nextStorageContainers,
        };
        remainingToTake -= takePref;
      }
    }
  }

  if (remainingToTake > 0) {
    const remRest = consumeGlobalItem(curPools, greenId, remainingToTake);
    if (!remRest.ok) return { nextState: state, ok: false, usedEvenlyDried: false };
    curPools = {
      backpackSlots: remRest.nextBackpackSlots,
      chests: remRest.nextChests,
      storageContainers: remRest.nextStorageContainers,
    };
  }

  const finalGrade: CoffeeGrade =
    options?.grade ?? (quality === 'specialty' ? 'specialty' : 'standard');
  const sensoryRes = computeRoastedSensoryProfile({
    varietal,
    processMethod: carriedProcess,
    profile,
    airflowDamper: options?.airflowDamper,
    grade: finalGrade,
    barrelAged: carriedBarrelAged,
    exoticMicroLot: carriedExotic,
  });

  const outMeta: ItemStackMeta = {
    grade: finalGrade,
    quality: gradeToLegacyQuality(finalGrade),
    processMethod: carriedProcess,
    ageDays: 0, // Fresh off drum: Day 0 degassing, enters Peak Rested on Day 1
    ...(carriedBarrelAged ? { barrelAged: true } : {}),
    ...(carriedExotic ? { exoticMicroLot: true } : {}),
    ...(carriedOverFermented ? { overFermented: true } : {}),
    sensory: sensoryRes.sensory,
    tastingNotes: sensoryRes.tastingNotes,
  };

  if (!canFitItemInSlots(curPools.backpackSlots, roastId, clampedBatch, outMeta)) {
    return { nextState: state, ok: false, usedEvenlyDried: false };
  }
  const add = addItemToSlots(curPools.backpackSlots, roastId, clampedBatch, outMeta);

  return {
    ok: true,
    usedEvenlyDried: consumedEvenly,
    nextState: withUpdatedSlots(state, add.slots, {
      chests: curPools.chests,
      storageContainers: curPools.storageContainers,
    }),
  };
}

export interface FulfillOrderOptions {
  varietal?: VarietalId;
  quality?: RoastQuality;
}

export function fulfillOrderState(
  state: SimulationState,
  orderId: string,
  options?: VarietalId | FulfillOrderOptions
): {
  nextState: SimulationState;
  ok: boolean;
  rewardCoins: number;
  reputationGained: number;
  cafeName?: string;
  usedSpecialtyBonus?: boolean;
  usedSpecialtyQuality?: boolean;
  usedPeakRestedBonus?: boolean;
  usedBarrelAgedBonus?: boolean;
} {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || order.completed) {
    return { nextState: state, ok: false, rewardCoins: 0, reputationGained: 0 };
  }

  const optVarietal = typeof options === 'string' ? options : options?.varietal;
  const optQuality: RoastQuality =
    typeof options === 'object' && options?.quality === 'specialty' ? 'specialty' : 'standard';

  // Enforce minimum varietal tier requested by contract
  let chosenVarietal: VarietalId = optVarietal ?? order.varietal;
  if (order.varietal === 'geisha') {
    chosenVarietal = 'geisha';
  } else if (order.varietal === 'bourbon' && chosenVarietal === 'arabica') {
    chosenVarietal = 'bourbon';
  }

  const roastId = getRoastedItemId(chosenVarietal, order.roastProfile);
  const metaFilter = optQuality === 'specialty' ? { quality: 'specialty' as const } : undefined;
  const available = getSlotItemCount(state.backpackSlots, roastId, metaFilter);
  if (available < order.requiredKg) {
    return { nextState: state, ok: false, rewardCoins: 0, reputationGained: 0 };
  }

  const sampleSlot = state.backpackSlots.find(
    (s) =>
      s &&
      s.itemId === roastId &&
      s.qty > 0 &&
      (!metaFilter || s.quality === metaFilter.quality)
  );

  const rem = removeItemFromSlots(state.backpackSlots, roastId, order.requiredKg, metaFilter);
  if (!rem.ok) return { nextState: state, ok: false, rewardCoins: 0, reputationGained: 0 };

  // Varietal upgrade bonus (e.g., delivering Bourbon or Geisha on an Arabica contract)
  const usedSpecialtyBonus =
    (order.varietal === 'arabica' && chosenVarietal !== 'arabica') ||
    (order.varietal === 'bourbon' && chosenVarietal === 'geisha');
  const varietalUpgradeMult =
    order.varietal === 'arabica' && chosenVarietal === 'geisha'
      ? 1.6
      : usedSpecialtyBonus
        ? BOURBON_SPECIALTY_BONUS
        : 1.0;

  const usedSpecialtyQuality = optQuality === 'specialty';
  const qualityMult = usedSpecialtyQuality ? SPECIALTY_GRADE_BONUS : 1.0;

  // Phase 8A-2 Freshness, Process, Barrel-Aged & Exotic Micro-Lot multipliers (baseline Day 0 Natural = 1.0x)
  const lotVal = sampleSlot
    ? computeCoffeeValueMultiplier(
        {
          grade: sampleSlot.grade,
          quality: sampleSlot.quality,
          ageDays: sampleSlot.ageDays ?? 0,
          processMethod: sampleSlot.processMethod ?? 'natural',
          barrelAged: sampleSlot.barrelAged,
          exoticMicroLot: sampleSlot.exoticMicroLot,
          vacuumLocked: sampleSlot.vacuumLocked,
        },
        'backpack'
      )
    : null;
  // Separate out grade multiplier when already counted by legacy `qualityMult`
  const extraPhase8Mult = lotVal
    ? (lotVal.total / (usedSpecialtyQuality ? 1.4 : 1.0))
    : 1.0;

  const payout = Math.round(
    order.rewardCoins * varietalUpgradeMult * qualityMult * extraPhase8Mult
  );

  const repDelta = usedSpecialtyQuality ? REPUTATION_GAIN_SPECIALTY : REPUTATION_GAIN_STANDARD;
  const nextReputation = Math.min(REPUTATION_MAX, state.reputation + repDelta);
  const reputationGained = nextReputation - state.reputation;

  return {
    ok: true,
    rewardCoins: payout,
    reputationGained,
    cafeName: order.cafeName,
    usedSpecialtyBonus,
    usedSpecialtyQuality,
    usedPeakRestedBonus: Boolean(lotVal?.peakRested),
    usedBarrelAgedBonus: Boolean(lotVal?.barrelAged),
    nextState: withUpdatedSlots(state, rem.slots, {
      coins: state.coins + payout,
      reputation: nextReputation,
      orders: state.orders.map((o) => (o.id === orderId ? { ...o, completed: true } : o)),
    }),
  };
}

export function buySeedsState(
  state: SimulationState,
  qty?: number,
  cost?: number,
  varietal: VarietalId = 'arabica'
): { nextState: SimulationState; ok: boolean; reason?: string } {
  if (varietal === 'geisha' && state.reputation < REPUTATION_TIER_2_MIN) {
    return { nextState: state, ok: false, reason: `Requires Tier 2 (${REPUTATION_TIER_2_MIN}+ Rep)` };
  }

  const defaultQty =
    varietal === 'geisha'
      ? GEISHA_SEED_PACK_QTY
      : varietal === 'bourbon'
        ? BOURBON_SEED_PACK_QTY
        : SEED_PACK_QTY;
  const defaultCost =
    varietal === 'geisha'
      ? GEISHA_SEED_PACK_COST
      : varietal === 'bourbon'
        ? BOURBON_SEED_PACK_COST
        : SEED_PACK_COST;

  const actualQty = qty ?? defaultQty;
  const actualCost = cost ?? defaultCost;
  const seedId = getSeedItemId(varietal);
  if (state.coins < actualCost) return { nextState: state, ok: false, reason: 'Not enough coins' };
  if (!canFitItemInSlots(state.backpackSlots, seedId, actualQty)) {
    return { nextState: state, ok: false, reason: 'Backpack Full!' };
  }
  const add = addItemToSlots(state.backpackSlots, seedId, actualQty);
  return {
    ok: true,
    nextState: withUpdatedSlots(state, add.slots, {
      coins: state.coins - actualCost,
    }),
  };
}

export function buyUpgradeState(
  state: SimulationState,
  key: UpgradeKey
): { nextState: SimulationState; ok: boolean; reason?: string } {
  if (state.inventory.upgrades[key]) return { nextState: state, ok: false, reason: 'Already owned' };
  if (key === 'profilePresetsController' && state.reputation < REPUTATION_TIER_3_MIN) {
    return {
      nextState: state,
      ok: false,
      reason: `Requires Tier 3 (${REPUTATION_TIER_3_MIN}+ Rep)`,
    };
  }
  const cost = UPGRADE_COSTS[key];
  if (state.coins < cost) return { nextState: state, ok: false, reason: 'Not enough coins' };

  const nextUpgrades: FarmUpgrades = {
    ...state.inventory.upgrades,
    [key]: true,
  };
  const nextMachineTiers: MachineTiersState = {
    ...(state.machineTiers ?? createInitialMachineTiers()),
    ...(key === 'coveredDryingShed' && (state.machineTiers?.dryingBed ?? 1) < 2
      ? { dryingBed: 2 as const }
      : {}),
  };
  const curToolTiers = state.toolTiers ?? createInitialToolTiers();
  const nextMaxWater = resolveEffectiveMaxWater(nextUpgrades, curToolTiers);
  const nextCapacity = nextUpgrades.largeBackpack
    ? BACKPACK_LARGE_CAPACITY
    : state.backpackCapacity;
  const nextSlots = resizeSlots(state.backpackSlots, nextCapacity);

  return {
    ok: true,
    nextState: syncSimulationDomains({
      ...state,
      coins: state.coins - cost,
      backpackCapacity: nextCapacity,
      backpackSlots: nextSlots,
      maxWaterLevel: nextMaxWater,
      waterLevel: key === 'copperWateringCan' ? nextMaxWater : state.waterLevel,
      machineTiers: nextMachineTiers,
      inventory: syncDerivedInventory(nextSlots, nextUpgrades),
    }),
  };
}

function advanceSingleDryingRack(
  rack: DryingRackState,
  todaySeason: SeasonType,
  todayWeather: WeatherType,
  coveredDryingShed: boolean
): { nextRack: DryingRackState; curedKg: number; pausedByRain: boolean } {
  if (rack.status !== 'drying') {
    return { nextRack: rack, curedKg: 0, pausedByRain: false };
  }
  const canCureToday = todayWeather !== 'rainy' || coveredDryingShed;
  if (!canCureToday) {
    return {
      nextRack: { ...rack, rakedToday: false },
      curedKg: 0,
      pausedByRain: true,
    };
  }
  // Summer Sunny sun-dries at 2× speed (completes a 2-day batch in 1 Sunny day!)
  const progressStep = todaySeason === 'summer' && todayWeather === 'sunny' ? 2 : 1;
  const remaining = Math.max(0, rack.daysRemaining - progressStep);
  if (remaining === 0) {
    return {
      nextRack: { ...rack, status: 'ready', daysRemaining: 0, rakedToday: false },
      curedKg: rack.batchKg,
      pausedByRain: false,
    };
  }
  return {
    nextRack: { ...rack, daysRemaining: remaining, rakedToday: false },
    curedKg: 0,
    pausedByRain: false,
  };
}

/** Domain Processor (Environment): Advances season calendar & deterministic weather forecast. */
export function advanceEnvironmentDay(
  env: EnvironmentDomainState,
  mapId: string,
  nextDay: number,
  rng?: RngFn
): { nextEnvironment: EnvironmentDomainState; seasonChanged: boolean } {
  const seasonChanged = env.seasonDay >= DAYS_PER_SEASON;
  const nextSeason: SeasonType = seasonChanged ? getNextSeason(env.season) : env.season;
  const nextSeasonDay = seasonChanged ? 1 : env.seasonDay + 1;
  const forecastSeason: SeasonType =
    nextSeasonDay >= DAYS_PER_SEASON ? getNextSeason(nextSeason) : nextSeason;

  const weatherRng = rng ?? createStateRng(mapId, nextDay, forecastSeason, 'weather');
  const nextWeather = env.tomorrowWeather;
  const nextTomorrowWeather = rollWeatherForSeason(forecastSeason, weatherRng);

  return {
    seasonChanged,
    nextEnvironment: {
      season: nextSeason,
      seasonDay: nextSeasonDay,
      weather: nextWeather,
      tomorrowWeather: nextTomorrowWeather,
    },
  };
}

/**
 * Domain Processor (Crops): Advances watered crop stages & resets morning soil moisture on canonical tiles.
 * - When `isClimateControlled` is true (Highland Glasshouse), outdoor rain never alters indoor soil moisture.
 * - When `hoeTier >= 3` (Highland Terracer), watered plots have a deterministic 25% chance to remain watered overnight!
 */
export function advanceCropsDay(
  tiles: TileData[][],
  nextWeather: WeatherType,
  isClimateControlled = false,
  hoeTier: 1 | 2 | 3 = 1,
  moistureSeedDay = 1,
  mapId: WorldMapId = 'hillside_farm'
): { nextTiles: TileData[][]; grownCount: number; retainedMoistureCount: number } {
  let grownCount = 0;
  let retainedMoistureCount = 0;
  const nextTiles = tiles.map((row, ty) =>
    row.map((tile, tx) => {
      if (tile.soil === 'none') return tile;

      let nextStage: CropStage | null = tile.cropStage;
      let nextGrowthDays = tile.growthDays ?? 0;
      let nextIsRegrowing = Boolean(tile.isRegrowing);

      if (tile.soil === 'wet' && tile.cropStage !== null && tile.cropStage < 3) {
        nextGrowthDays += 1;
        const requiredDays = getRequiredGrowthDays(tile);
        if (nextGrowthDays >= requiredDays) {
          nextStage = (tile.cropStage + 1) as CropStage;
          nextGrowthDays = 0;
          nextIsRegrowing = false;
          grownCount++;
        }
      }

      let morningSoil: 'dry' | 'wet' =
        !isClimateControlled && nextWeather === 'rainy' ? 'wet' : 'dry';

      if (morningSoil === 'dry' && hoeTier >= 3 && tile.soil === 'wet') {
        const mRng = createStateRng('terracer_moisture', mapId, moistureSeedDay, tx, ty);
        if (mRng() < 0.25) {
          morningSoil = 'wet';
          retainedMoistureCount++;
        }
      }

      return {
        ...tile,
        soil: morningSoil,
        cropStage: nextStage,
        growthDays: nextGrowthDays,
        isRegrowing: nextIsRegrowing,
      };
    })
  );

  return { nextTiles, grownCount, retainedMoistureCount };
}

/** Domain Processor (Machines): Advances curing progress across main & placed drying racks. */
export function advanceMachinesDay(
  machines: MachinesDomainState,
  todaySeason: SeasonType,
  todayWeather: WeatherType,
  coveredDryingShed: boolean
): {
  nextMachines: MachinesDomainState;
  curedBeansKg: number;
  dryingPausedByRain: boolean;
} {
  const isRainProof = coveredDryingShed || (machines.machineTiers?.dryingBed ?? 1) >= 2;
  const mainRackRes = advanceSingleDryingRack(
    machines.dryingRack,
    todaySeason,
    todayWeather,
    isRainProof
  );
  let curedBeansKg = mainRackRes.curedKg;
  let dryingPausedByRain = mainRackRes.pausedByRain;

  const nextExtraRacks: Record<string, DryingRackState> = {};
  for (const [id, rack] of Object.entries(machines.extraDryingRacks)) {
    const rRes = advanceSingleDryingRack(rack, todaySeason, todayWeather, isRainProof);
    nextExtraRacks[id] = rRes.nextRack;
    curedBeansKg += rRes.curedKg;
    if (rRes.pausedByRain) dryingPausedByRain = true;
  }

  return {
    curedBeansKg,
    dryingPausedByRain,
    nextMachines: {
      ...machines,
      dryingRack: mainRackRes.nextRack,
      extraDryingRacks: nextExtraRacks,
    },
  };
}

/** Domain Processor (Characters): Restores morning stamina & syncs watering capacity while preserving appearance. */
export function recoverCharacterDay(
  characters: CharactersDomainState,
  upgrades: FarmUpgrades
): CharactersDomainState {
  const nextMaxWater = resolveEffectiveMaxWater(
    upgrades,
    characters.toolTiers ?? createInitialToolTiers()
  );
  return {
    ...characters,
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    maxWaterLevel: nextMaxWater,
    caffeinatedMinutesRemaining: 0,
    appearance: sanitizeCharacterAppearance(characters.appearance),
  };
}

export interface AdvanceDayOptions {
  /** Destination wake-up map at dawn (`'cabin_interior'` in gameplay, `'hillside_farm'` default for pure farm unit tests). */
  wakeMapId?: WorldMapId;
}

export function advanceDayState(
  state: SimulationState,
  rng?: RngFn,
  options?: AdvanceDayOptions
): {
  nextState: SimulationState;
  grownCount: number;
  curedBeansKg: number;
  dryingPausedByRain: boolean;
  nextWeather: WeatherType;
  seasonChanged: boolean;
  nextSeason: SeasonType;
  completedBuildings: EstateBuildingId[];
  maturedShadeTrees: number;
  becameBarrelAgedCount: number;
  anaerobicOverFermented: boolean;
} {
  const nextDay = state.day + 1;
  const currentDomains = buildSimulationDomains(state);

  // GUARDRAIL #1 (Overnight Rollover Order):
  // Step 1: Tick freshness aging on ALL existing stacks BEFORE promoting newly completed
  // Drying Bed, Wet Mill, or Oak Cask outputs so freshly completed batches start cleanly at ageDays: 0!
  const freshnessRes = tickAllContainersFreshnessOneDay(state);

  // Step 2: Advance Wet Mill fermentation vessels & Drying Beds AFTER existing stacks aged.
  const wetMillRes = advanceWetMillStationsDay(currentDomains.machines.wetMillStations);
  const { nextMachines: advancedMachines, curedBeansKg, dryingPausedByRain } = advanceMachinesDay(
    {
      ...currentDomains.machines,
      chests: freshnessRes.nextChests,
      wetMillStations: wetMillRes.nextStations,
    },
    currentDomains.environment.season,
    currentDomains.environment.weather,
    state.inventory.upgrades.coveredDryingShed
  );

  // Step 3: Advance season & weather environment.
  const { nextEnvironment, seasonChanged } = advanceEnvironmentDay(
    currentDomains.environment,
    'hillside_farm',
    nextDay,
    rng
  );

  // Build up-to-date map snapshot across all 7 locations
  const activeMapId = state.activeMapId ?? 'hillside_farm';
  const snapshotLocations = createDefaultLocations();
  for (const id of WORLD_MAP_IDS) {
    if (state.locations?.[id]) {
      snapshotLocations[id] = state.locations[id];
    }
  }
  snapshotLocations[activeMapId] = {
    tiles: state.tiles,
    placedObjects: state.placedObjects,
  };

  // Advance crops across ALL farmable maps (`hillside_farm`, `processing_terrace`, `glasshouse_interior`)
  const hoeTier = currentDomains.characters.toolTiers.hoe;
  let totalGrownCount = 0;
  const nextLocations = { ...snapshotLocations } as WorldLocationsMap;
  for (const farmMapId of FARMABLE_MAP_IDS) {
    const mapCfg = getWorldMap(farmMapId);
    const cropRes = advanceCropsDay(
      snapshotLocations[farmMapId].tiles,
      nextEnvironment.weather,
      Boolean(mapCfg.isClimateControlled),
      hoeTier,
      nextDay,
      farmMapId
    );
    totalGrownCount += cropRes.grownCount;
    nextLocations[farmMapId] = {
      tiles: cropRes.nextTiles,
      placedObjects: snapshotLocations[farmMapId].placedObjects,
    };
  }

  // Advance multi-day terrace building construction & record Guardrail #3 dawn completions
  const prevBuildings = sanitizeEstateBuildingsState(state.buildingsState);
  const nextBuildings: EstateBuildingsState = { ...prevBuildings };
  const completedBuildings: EstateBuildingId[] = [];
  for (const id of CONSTRUCTIBLE_BUILDING_IDS) {
    const b = prevBuildings[id];
    if (b.status === 'constructing') {
      const rem = b.daysRemaining - 1;
      if (rem <= 0) {
        nextBuildings[id] = { status: 'built', daysRemaining: 0, totalDays: b.totalDays };
        completedBuildings.push(id);
      } else {
        nextBuildings[id] = { status: 'constructing', daysRemaining: rem, totalDays: b.totalDays };
      }
    }
  }

  // Advance Highland Inga agroforestry shade trees (+1 day toward 4-day Mature Canopy)
  let maturedShadeTrees = 0;
  const nextShadeTrees: ShadeTreeRecord[] = sanitizeShadeTrees(state.shadeTrees).map((tree) => {
    const nextDays = tree.daysGrown + 1;
    const nextStage = computeShadeTreeStage(nextDays);
    if (tree.stage !== 'mature' && nextStage === 'mature') {
      maturedShadeTrees++;
    }
    return {
      ...tree,
      daysGrown: nextDays,
      stage: nextStage,
    };
  });

  const nextCharacters = recoverCharacterDay(currentDomains.characters, state.inventory.upgrades);

  // Reset daily gift flag for all five Highland Village Regulars while preserving Friendship hearts
  const prevRegulars = sanitizeRegularsState(state.regularsState);
  const nextRegularsState = createInitialRegularsState();
  for (const id of REGULAR_IDS) {
    nextRegularsState[id] = {
      friendship: prevRegulars[id].friendship,
      giftedToday: false,
    };
  }

  const wakeMapId: WorldMapId = options?.wakeMapId ?? 'hillside_farm';
  const wakeLoc = nextLocations[wakeMapId];

  return {
    grownCount: totalGrownCount,
    curedBeansKg,
    dryingPausedByRain,
    nextWeather: nextEnvironment.weather,
    seasonChanged,
    nextSeason: nextEnvironment.season,
    completedBuildings,
    maturedShadeTrees,
    becameBarrelAgedCount: freshnessRes.becameBarrelAgedCount,
    anaerobicOverFermented: wetMillRes.anaerobicOverFermented,
    nextState: syncSimulationDomains({
      ...state,
      mapId: wakeMapId,
      activeMapId: wakeMapId,
      locations: nextLocations,
      regularsState: nextRegularsState,
      buildingsState: nextBuildings,
      shadeTrees: nextShadeTrees,
      completedBuildingsToday: completedBuildings,
      day: nextDay,
      season: nextEnvironment.season,
      seasonDay: nextEnvironment.seasonDay,
      timeMinutes: START_TIME_MINUTES,
      weather: nextEnvironment.weather,
      tomorrowWeather: nextEnvironment.tomorrowWeather,
      energy: nextCharacters.energy,
      maxEnergy: nextCharacters.maxEnergy,
      maxWaterLevel: nextCharacters.maxWaterLevel,
      backpackSlots: freshnessRes.nextBackpackSlots,
      inventory: syncDerivedInventory(freshnessRes.nextBackpackSlots, state.inventory.upgrades),
      chests: freshnessRes.nextChests,
      storageContainers: freshnessRes.nextStorageContainers,
      dryingRack: advancedMachines.dryingRack,
      extraDryingRacks: advancedMachines.extraDryingRacks,
      wetMillStations: wetMillRes.nextStations,
      caffeinatedMinutesRemaining: nextCharacters.caffeinatedMinutesRemaining,
      orders: generateDailyOrders(nextDay, state.reputation),
      tiles: wakeLoc.tiles,
      placedObjects: wakeLoc.placedObjects,
      machines: advancedMachines,
      environment: nextEnvironment,
      characters: nextCharacters,
    }),
  };
}

/**
 * Axis-aligned bounding-box (AABB) tile collision solver (respects placed chests, racks & shade trees).
 */
export function resolveMovement(
  tiles: TileData[][],
  x: number,
  y: number,
  dx: number,
  dy: number,
  halfWidth = 16,
  halfHeight = 14,
  placedObjects?: readonly PlacedObject[],
  shadeTrees?: readonly ShadeTreeRecord[],
  mapId?: WorldMapId
): { x: number; y: number } {
  const canStand = (cx: number, cy: number): boolean => {
    const minX = cx - halfWidth;
    const maxX = cx + halfWidth;
    const minY = cy - halfHeight;
    const maxY = cy + halfHeight;

    const minTx = Math.floor(minX / TILE_SIZE);
    const maxTx = Math.floor(maxX / TILE_SIZE);
    const minTy = Math.floor(minY / TILE_SIZE);
    const maxTy = Math.floor(maxY / TILE_SIZE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isTileWalkable(tiles, tx, ty, placedObjects, shadeTrees, mapId)) return false;
      }
    }
    return true;
  };

  let nx = x;
  let ny = y;

  if (dx !== 0 && canStand(nx + dx, ny)) {
    nx += dx;
  }
  if (dy !== 0 && canStand(nx, ny + dy)) {
    ny += dy;
  }

  return { x: nx, y: ny };
}

/**
 * Deterministic BFS grid pathfinder for click/tap-to-walk (respects placed chests, racks & shade trees).
 */
export function findTilePath(
  tiles: TileData[][],
  startTx: number,
  startTy: number,
  goalTx: number,
  goalTy: number,
  stopAdjacent = false,
  placedObjects?: readonly PlacedObject[],
  shadeTrees?: readonly ShadeTreeRecord[],
  mapId?: WorldMapId
): Array<{ tx: number; ty: number }> {
  if (!isInBounds(startTx, startTy, tiles) || !isInBounds(goalTx, goalTy, tiles)) return [];

  const isGoal = (tx: number, ty: number) =>
    stopAdjacent
      ? isWithinInteractRange(tx, ty, goalTx, goalTy) && (tx !== goalTx || ty !== goalTy)
      : tx === goalTx && ty === goalTy;

  if (isGoal(startTx, startTy)) return [];

  const key = (tx: number, ty: number) => `${tx},${ty}`;
  const queue: Array<{ tx: number; ty: number }> = [{ tx: startTx, ty: startTy }];
  const parent = new Map<string, { tx: number; ty: number } | null>();
  parent.set(key(startTx, startTy), null);

  const dirs = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ];

  let found: { tx: number; ty: number } | null = null;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (isGoal(cur.tx, cur.ty)) {
      found = cur;
      break;
    }

    for (const [dx, dy] of dirs) {
      const ntx = cur.tx + dx;
      const nty = cur.ty + dy;
      const k = key(ntx, nty);
      if (parent.has(k)) continue;
      if (!isTileWalkable(tiles, ntx, nty, placedObjects, shadeTrees, mapId)) continue;
      parent.set(k, cur);
      queue.push({ tx: ntx, ty: nty });
    }
  }

  if (!found) return [];

  const path: Array<{ tx: number; ty: number }> = [];
  let node: { tx: number; ty: number } | null = found;
  while (node && !(node.tx === startTx && node.ty === startTy)) {
    path.push(node);
    node = parent.get(key(node.tx, node.ty)) ?? null;
  }
  path.reverse();
  return path;
}

export function formatClock(timeMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(timeMinutes)));
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const hh = String(hours12).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `${hh}:${mm} ${suffix}`;
}

export function formatBuffDuration(minutesRemaining: number): string {
  const mins = Math.max(0, Math.ceil(minutesRemaining));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }
  return `${mins}m`;
}
