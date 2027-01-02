import { sanitizeCharacterAppearance } from '../data/characterAppearance';
import {
  EstateBuildingsState,
  ShadeTreeRecord,
  sanitizeEstateBuildingsState,
  sanitizeShadeTrees,
} from '../data/estateBuildings';
import {
  MachineTiersState,
  StorageTiersState,
  ToolTiersState,
  getGeneralChestCapacityForTier,
  sanitizeMachineTiers,
  sanitizeStorageTiers,
  sanitizeToolTiers,
} from '../data/hardwareTiers';
import {
  BlendComponentSpec,
  InventorySlot,
  createEmptySlots,
  ensureCoreToolsInSlots,
  getFreshnessCategoryForItem,
  isItemId,
  isValidProcessingMethod,
  resizeSlots,
} from '../data/items';
import {
  WORLD_MAP_IDS,
  buildTilesFromWorldMap,
  getWorldMap,
  normalizeWorldMapId,
} from '../data/maps/mapRegistry';
import {
  CharactersDomainState,
  CropsDomainState,
  EnvironmentDomainState,
  FacingDir,
  MachinesDomainState,
  SimulationState,
  StorageContainersState,
  StructuresDomainState,
  WorldLocationsMap,
  buildSimulationDomains,
  formatClock,
  getHotbarRowCount,
  resolveEffectiveMaxWater,
  sanitizeRegularsState,
  sanitizeStorageContainers,
  syncDerivedInventory,
  syncSimulationDomains,
} from '../engine/simulation';
import { TILE_SIZE } from '../engine/worldConfig';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  CafeOrder,
  DAYS_PER_SEASON,
  DRYING_DAYS_REQUIRED,
  DryingInputKind,
  DryingRackState,
  FarmUpgrades,
  HOTBAR_SLOTS,
  MAX_ENERGY,
  PlacedObject,
  REPUTATION_MAX,
  RegularId,
  RegularProgressState,
  STARTING_COINS,
  START_TIME_MINUTES,
  SeasonType,
  TileData,
  VarietalId,
  WeatherType,
  WorldMapId,
  createEmptyDryingRack,
  formatSeasonName,
  generateDailyOrders,
  getSeasonForDay,
  rollWeatherForSeason,
} from '../engine/worldConfig';
import {
  SpoilageMode,
  isCoffeeGrade,
} from '../sim/freshness';
import {
  WetMillStationsState,
  sanitizeWetMillStations,
} from '../sim/wetMill';

export const SAVE_STORAGE_KEY = 'hearth_roast_save_v1';
export const SAVE_SCHEMA_VERSION = 6;

export interface SaveMeta {
  day: number;
  season?: SeasonType;
  seasonDay?: number;
  timeMinutes: number;
  activeMapId?: WorldMapId;
  mode: 'auto' | 'manual';
  savedAtIso: string;
}

export interface SavedPlayerPosition {
  mapId: WorldMapId;
  x: number;
  y: number;
  facing: FacingDir;
}

/** Schema v6: Plain-JSON 7-map, domain-grouped save payload with Phase 8A-2/8A-3 Freshness, Tiers & Mid-Day Position. */
export interface SerializedFarmSave {
  schemaVersion: number;
  meta: SaveMeta;
  activeMapId: WorldMapId;
  playerPosition?: SavedPlayerPosition;
  locations: WorldLocationsMap;
  regularsState: Record<RegularId, RegularProgressState>;
  buildingsState: EstateBuildingsState;
  shadeTrees: ShadeTreeRecord[];
  spoilageMode: SpoilageMode;
  toolTiers: ToolTiersState;
  machineTiers: MachineTiersState;
  storageTiers: StorageTiersState;
  wetMillStations: WetMillStationsState;
  storageContainers: StorageContainersState;
  day: number;
  timeMinutes: number;
  reputation: number;
  coins: number;
  backpackCapacity: number;
  backpackSlots: InventorySlot[];
  orders: CafeOrder[];
  /** Canonical Hillside Farm tiles mirror preserved for backwards inspection compatibility */
  tiles: TileData[][];
  machines: MachinesDomainState;
  crops: CropsDomainState;
  environment: EnvironmentDomainState;
  structures: StructuresDomainState;
  characters: CharactersDomainState;
  soundVolume?: number;
  muted?: boolean;
}

/** Legacy v1 / v2 / v3 / v4 / v5 / v6 save shapes accepted for explicit lossless migration into v6. */
interface LegacyOrV6SaveShape {
  schemaVersion?: number;
  version?: number;
  meta?: Partial<SaveMeta>;
  mapId?: string;
  activeMapId?: string;
  playerPosition?: Partial<SavedPlayerPosition>;
  locations?: Partial<Record<WorldMapId, { tiles?: TileData[][]; placedObjects?: PlacedObject[] }>>;
  regularsState?: Partial<Record<RegularId, Partial<RegularProgressState>>>;
  buildingsState?: unknown;
  shadeTrees?: unknown;
  spoilageMode?: unknown;
  toolTiers?: unknown;
  machineTiers?: unknown;
  storageTiers?: unknown;
  wetMillStations?: unknown;
  storageContainers?: Partial<StorageContainersState>;
  day?: number;
  season?: SeasonType;
  seasonDay?: number;
  timeMinutes?: number;
  weather?: WeatherType;
  tomorrowWeather?: WeatherType;
  reputation?: number;
  energy?: number;
  coins?: number;
  backpackCapacity?: number;
  backpackSlots?: InventorySlot[];
  upgrades?: Partial<FarmUpgrades>;
  activeHotbarRow?: number;
  activeHotbarCol?: number;
  lockHotbarOnSort?: boolean;
  activeToolIndex?: number;
  activeSeedVarietal?: VarietalId;
  waterLevel?: number;
  dryingRack?: DryingRackState;
  extraDryingRacks?: Record<string, DryingRackState>;
  placedObjects?: PlacedObject[];
  chests?: Record<string, InventorySlot[]>;
  caffeinatedMinutesRemaining?: number;
  orders?: CafeOrder[];
  tiles?: TileData[][];
  soundVolume?: number;
  muted?: boolean;
  // v3/v4/v5/v6 nested domain objects
  machines?: Partial<MachinesDomainState>;
  crops?: Partial<CropsDomainState>;
  environment?: Partial<EnvironmentDomainState>;
  structures?: Partial<StructuresDomainState>;
  characters?: Partial<CharactersDomainState>;
}

export interface LoadedFarmBundle {
  sim: Partial<SimulationState>;
  meta: SaveMeta;
  soundVolume: number;
  muted: boolean;
  playerPosition?: SavedPlayerPosition;
}

function isValidWeather(w: unknown): w is WeatherType {
  return w === 'sunny' || w === 'misty' || w === 'rainy';
}

function isValidSeason(s: unknown): s is SeasonType {
  return s === 'spring' || s === 'summer' || s === 'autumn';
}

function isValidVarietal(v: unknown): v is VarietalId {
  return v === 'arabica' || v === 'bourbon' || v === 'geisha';
}

function isValidGridForMap(tiles: unknown, mapId: WorldMapId): tiles is TileData[][] {
  const map = getWorldMap(mapId);
  return (
    Array.isArray(tiles) &&
    tiles.length === map.rows &&
    Array.isArray(tiles[0]) &&
    tiles[0].length === map.cols
  );
}

function sanitizeSlots(raw: unknown, capacity: number, migrateLegacyCoffee = false): InventorySlot[] {
  if (!Array.isArray(raw)) return createEmptySlots(capacity);
  const cleaned: InventorySlot[] = raw.slice(0, capacity).map((entry) => {
    if (
      entry &&
      typeof entry === 'object' &&
      isItemId((entry as { itemId?: unknown }).itemId) &&
      typeof (entry as { qty?: unknown }).qty === 'number' &&
      (entry as { qty: number }).qty > 0
    ) {
      const e = entry as Record<string, unknown>;
      const itemId = e.itemId as NonNullable<InventorySlot>['itemId'];
      const slot: NonNullable<InventorySlot> = {
        itemId,
        qty: Math.floor(e.qty as number),
      };
      if (e.quality === 'specialty') slot.quality = 'specialty';
      if (isCoffeeGrade(e.grade)) slot.grade = e.grade;
      if (e.evenlyDried === true) slot.evenlyDried = true;
      if (isValidProcessingMethod(e.processMethod)) {
        slot.processMethod = e.processMethod;
      } else if (migrateLegacyCoffee && getFreshnessCategoryForItem(itemId) !== 'none') {
        slot.processMethod = 'natural';
      }
      if (typeof e.ageDays === 'number' && Number.isFinite(e.ageDays) && e.ageDays >= 0) {
        slot.ageDays = Math.floor(e.ageDays);
      } else if (migrateLegacyCoffee && getFreshnessCategoryForItem(itemId) !== 'none') {
        slot.ageDays = 0;
      }
      if (typeof e.caskDays === 'number' && Number.isFinite(e.caskDays) && e.caskDays > 0) {
        slot.caskDays = Math.floor(e.caskDays);
      }
      if (e.barrelAged === true) slot.barrelAged = true;
      if (e.exoticMicroLot === true) slot.exoticMicroLot = true;
      if (e.overFermented === true) slot.overFermented = true;
      if (e.hermeticSealed === true) slot.hermeticSealed = true;
      if (e.vacuumLocked === true) slot.vacuumLocked = true;
      if (typeof e.blendId === 'string' && e.blendId.trim().length > 0) {
        slot.blendId = e.blendId.trim();
      }
      if (typeof e.customBlendName === 'string' && e.customBlendName.trim().length > 0) {
        slot.customBlendName = e.customBlendName.trim().slice(0, 32);
      }
      if (e.sensory && typeof e.sensory === 'object') {
        const s = e.sensory as Record<string, unknown>;
        if (
          typeof s.body === 'number' &&
          typeof s.acidity === 'number' &&
          typeof s.sweetness === 'number' &&
          typeof s.aroma === 'number'
        ) {
          slot.sensory = {
            body: Math.max(0, Math.min(10, s.body)),
            acidity: Math.max(0, Math.min(10, s.acidity)),
            sweetness: Math.max(0, Math.min(10, s.sweetness)),
            aroma: Math.max(0, Math.min(10, s.aroma)),
          };
        }
      }
      if (Array.isArray(e.tastingNotes)) {
        const notes = e.tastingNotes.filter((n): n is string => typeof n === 'string' && n.length > 0).slice(0, 4);
        if (notes.length > 0) slot.tastingNotes = notes;
      }
      if (Array.isArray(e.blendComponents)) {
        const comps: BlendComponentSpec[] = [];
        for (const c of e.blendComponents) {
          if (c && typeof c === 'object') {
            const co = c as Record<string, unknown>;
            if (isValidVarietal(co.varietal) && isValidProcessingMethod(co.process) && typeof co.ratio === 'number') {
              comps.push({ varietal: co.varietal, process: co.process, ratio: co.ratio });
            }
          }
        }
        if (comps.length > 0) slot.blendComponents = comps;
      }
      return slot;
    }
    return null;
  });
  return resizeSlots(cleaned, capacity);
}

function sanitizeDryingRack(raw: unknown): DryingRackState {
  if (raw && typeof raw === 'object') {
    const r = raw as Partial<DryingRackState>;
    const status =
      r.status === 'drying' || r.status === 'ready' || r.status === 'empty' ? r.status : 'empty';
    const daysRemaining = typeof r.daysRemaining === 'number' ? Math.max(0, r.daysRemaining) : 0;
    const totalDays =
      typeof r.totalDays === 'number' && r.totalDays > 0
        ? r.totalDays
        : status === 'empty'
          ? 0
          : Math.max(DRYING_DAYS_REQUIRED, daysRemaining);
    const inputKind: DryingInputKind | undefined =
      r.inputKind === 'cherries' ||
      r.inputKind === 'pulped' ||
      r.inputKind === 'washed' ||
      r.inputKind === 'fermented'
        ? r.inputKind
        : undefined;
    return {
      status,
      batchKg: typeof r.batchKg === 'number' ? Math.max(0, r.batchKg) : 0,
      varietal: isValidVarietal(r.varietal) ? r.varietal : 'arabica',
      daysRemaining,
      totalDays,
      evenlyDried: Boolean(r.evenlyDried),
      rakedToday: Boolean(r.rakedToday),
      ...(isValidProcessingMethod(r.processMethod) ? { processMethod: r.processMethod } : {}),
      ...(inputKind ? { inputKind } : {}),
      ...(isCoffeeGrade(r.sourceGrade) ? { sourceGrade: r.sourceGrade } : {}),
      ...(r.exoticMicroLot ? { exoticMicroLot: true } : {}),
      ...(r.overFermented ? { overFermented: true } : {}),
      ...(r.rakeTierUsed === 1 || r.rakeTierUsed === 2 ? { rakeTierUsed: r.rakeTierUsed } : {}),
    };
  }
  return createEmptyDryingRack();
}

function sanitizePlacedObjects(raw: unknown): PlacedObject[] {
  if (!Array.isArray(raw)) return [];
  const valid: PlacedObject[] = [];
  const seenIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Partial<PlacedObject>;
    if (
      typeof o.id === 'string' &&
      !seenIds.has(o.id) &&
      (o.kind === 'storage_chest' || o.kind === 'extra_drying_rack' || o.kind === 'stone_path') &&
      typeof o.tx === 'number' &&
      typeof o.ty === 'number'
    ) {
      seenIds.add(o.id);
      valid.push({
        id: o.id,
        kind: o.kind,
        tx: Math.floor(o.tx),
        ty: Math.floor(o.ty),
        width: o.kind === 'extra_drying_rack' ? 2 : 1,
        height: 1,
      });
    }
  }
  return valid;
}

export function serializeFarmSave(
  state: SimulationState,
  options: {
    mode: 'auto' | 'manual';
    soundVolume: number;
    muted: boolean;
    playerPosition?: SavedPlayerPosition;
  }
): SerializedFarmSave {
  const synced = syncSimulationDomains(state);
  const domains = buildSimulationDomains(synced);
  const farmTiles = synced.locations.hillside_farm.tiles;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    meta: {
      day: synced.day,
      season: domains.environment.season,
      seasonDay: domains.environment.seasonDay,
      timeMinutes: synced.timeMinutes,
      activeMapId: synced.activeMapId,
      mode: options.mode,
      savedAtIso: new Date().toISOString(),
    },
    activeMapId: synced.activeMapId,
    ...(options.playerPosition ? { playerPosition: { ...options.playerPosition } } : {}),
    locations: synced.locations,
    regularsState: synced.regularsState,
    buildingsState: synced.buildingsState,
    shadeTrees: synced.shadeTrees,
    spoilageMode: synced.spoilageMode,
    toolTiers: synced.toolTiers,
    machineTiers: synced.machineTiers,
    storageTiers: synced.storageTiers,
    wetMillStations: synced.wetMillStations,
    storageContainers: synced.storageContainers,
    day: synced.day,
    timeMinutes: synced.timeMinutes,
    reputation: synced.reputation,
    coins: synced.coins,
    backpackCapacity: synced.backpackCapacity,
    backpackSlots: synced.backpackSlots,
    orders: synced.orders,
    tiles: farmTiles,
    machines: domains.machines,
    crops: domains.crops,
    environment: domains.environment,
    structures: domains.structures,
    characters: domains.characters,
    soundVolume: options.soundVolume,
    muted: options.muted,
  };
}

/**
 * Parses and sanitizes schema v6 7-map saves, and explicitly migrates legacy
 * v1, v2, v3, v4, and v5 saves cleanly into v6 (preserving all farm plots, machines,
 * inventory, regulars, estate buildings, shade trees, and appearance while initializing
 * Phase 8A-2 Freshness tags, tool/machine/storage tiers, Wet Mill stations, and typed storage).
 */
export function parseFarmSave(
  rawJson: string,
  overrides?: {
    weather?: WeatherType | null;
    timeMinutes?: number | null;
    season?: SeasonType | null;
  }
): LoadedFarmBundle | null {
  try {
    const parsed = JSON.parse(rawJson) as LegacyOrV6SaveShape;
    const loadedSchemaVersion =
      typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : parsed.version;
    const isLegacyFlat = loadedSchemaVersion === 1 || loadedSchemaVersion === 2;
    const isV3 = loadedSchemaVersion === 3;
    const isV4 = loadedSchemaVersion === 4;
    const isV5 = loadedSchemaVersion === 5;
    const isV6 = loadedSchemaVersion === SAVE_SCHEMA_VERSION;
    const usesDomains = isV3 || isV4 || isV5 || isV6;
    const usesLocations = isV4 || isV5 || isV6;
    const migrateLegacyCoffee = !isV6;

    if (!isLegacyFlat && !isV3 && !isV4 && !isV5 && !isV6) {
      return null;
    }

    const rawMapToken = usesLocations
      ? parsed.activeMapId ?? parsed.structures?.mapId ?? parsed.mapId
      : isV3
        ? parsed.structures?.mapId ?? parsed.mapId
        : parsed.mapId;
    const normalizedMapId = normalizeWorldMapId(rawMapToken);
    if (!normalizedMapId || typeof parsed.day !== 'number') {
      return null;
    }

    // Resolve canonical Hillside Farm tile grid (validating exact 24×16 dimensions)
    const rawFarmTiles = usesLocations
      ? parsed.locations?.hillside_farm?.tiles ?? parsed.tiles
      : parsed.tiles;
    if (!isValidGridForMap(rawFarmTiles, 'hillside_farm')) {
      return null;
    }

    // Extract domain sources cleanly for v3/v4/v5/v6 vs migrated v1/v2 flat saves
    const rawUpgrades = usesDomains ? parsed.structures?.upgrades : parsed.upgrades;
    const upgrades: FarmUpgrades = {
      largeDryingRack: Boolean(rawUpgrades?.largeDryingRack),
      copperWateringCan: Boolean(rawUpgrades?.copperWateringCan),
      coveredDryingShed: Boolean(rawUpgrades?.coveredDryingShed),
      largeBackpack: Boolean(rawUpgrades?.largeBackpack),
      profilePresetsController: Boolean(rawUpgrades?.profilePresetsController),
    };

    // Phase 8A-2 Hardware Tiers (losslessly map legacy upgrades when migrating v1-v5 -> v6)
    const toolTiers = sanitizeToolTiers(
      isV6
        ? parsed.toolTiers ?? parsed.characters?.toolTiers
        : {
            ...(parsed.toolTiers && typeof parsed.toolTiers === 'object' ? parsed.toolTiers : {}),
            ...(upgrades.copperWateringCan ? { wateringCan: 2 } : {}),
          }
    );
    const machineTiers = sanitizeMachineTiers(
      isV6
        ? parsed.machineTiers ?? parsed.machines?.machineTiers
        : {
            ...(parsed.machineTiers && typeof parsed.machineTiers === 'object'
              ? parsed.machineTiers
              : {}),
            ...(upgrades.coveredDryingShed ? { dryingBed: 2 } : {}),
          }
    );
    const storageTiers = sanitizeStorageTiers(
      parsed.storageTiers ?? parsed.structures?.storageTiers
    );
    const spoilageMode: SpoilageMode = parsed.spoilageMode === 'realistic' ? 'realistic' : 'cozy';
    const wetMillStations = sanitizeWetMillStations(
      parsed.wetMillStations ?? parsed.machines?.wetMillStations
    );

    const baseCapacity = upgrades.largeBackpack
      ? BACKPACK_LARGE_CAPACITY
      : typeof parsed.backpackCapacity === 'number' &&
          parsed.backpackCapacity >= BACKPACK_LARGE_CAPACITY
        ? BACKPACK_LARGE_CAPACITY
        : BACKPACK_BASE_CAPACITY;

    const rawLength = Array.isArray(parsed.backpackSlots)
      ? Math.max(baseCapacity, parsed.backpackSlots.length)
      : baseCapacity;
    const rawSanitized = sanitizeSlots(parsed.backpackSlots, rawLength, migrateLegacyCoffee);
    const backpackSlots = ensureCoreToolsInSlots(rawSanitized, baseCapacity);
    const capacity = backpackSlots.length;
    const maxWaterLevel = resolveEffectiveMaxWater(upgrades, toolTiers);

    const rawPlacedCombined: unknown[] =
      usesLocations && Array.isArray(parsed.locations?.hillside_farm?.placedObjects)
        ? parsed.locations!.hillside_farm!.placedObjects!
        : usesDomains
          ? [
              ...(Array.isArray(parsed.machines?.placedMachines)
                ? parsed.machines.placedMachines
                : []),
              ...(Array.isArray(parsed.structures?.placedPaths)
                ? parsed.structures.placedPaths
                : []),
            ]
          : Array.isArray(parsed.placedObjects)
            ? parsed.placedObjects
            : [];
    const farmPlacedObjects = sanitizePlacedObjects(rawPlacedCombined);

    const derivedCal = getSeasonForDay(parsed.day);
    const rawSeason = usesDomains ? parsed.environment?.season : parsed.season;
    const rawSeasonDay = usesDomains ? parsed.environment?.seasonDay : parsed.seasonDay;
    const rawWeather = usesDomains ? parsed.environment?.weather : parsed.weather;
    const rawTomorrowWeather = usesDomains
      ? parsed.environment?.tomorrowWeather
      : parsed.tomorrowWeather;

    const loadedSeason: SeasonType =
      overrides?.season ?? (isValidSeason(rawSeason) ? rawSeason : derivedCal.season);
    const loadedSeasonDay =
      typeof rawSeasonDay === 'number' &&
      rawSeasonDay >= 1 &&
      rawSeasonDay <= DAYS_PER_SEASON
        ? Math.floor(rawSeasonDay)
        : derivedCal.seasonDay;

    const loadedReputation =
      typeof parsed.reputation === 'number' && Number.isFinite(parsed.reputation)
        ? Math.max(0, Math.min(REPUTATION_MAX, Math.floor(parsed.reputation)))
        : 0;

    const weatherOverride = overrides?.weather ?? null;
    const timeOverride = overrides?.timeMinutes ?? null;
    const loadedWeather =
      weatherOverride ?? (isValidWeather(rawWeather) ? rawWeather : 'sunny');

    const locations = {} as WorldLocationsMap;
    for (const id of WORLD_MAP_IDS) {
      if (id === 'hillside_farm') {
        const loadedFarmTiles =
          weatherOverride === 'rainy'
            ? rawFarmTiles.map((row) =>
                row.map((tile) =>
                  tile.soil !== 'none' ? { ...tile, soil: 'wet' as const } : tile
                )
              )
            : rawFarmTiles;
        locations[id] = {
          tiles: loadedFarmTiles,
          placedObjects: farmPlacedObjects,
        };
      } else {
        const mapCfg = getWorldMap(id);
        const savedLoc = parsed.locations?.[id];
        const rawTiles = savedLoc?.tiles;
        const baseTiles = isValidGridForMap(rawTiles, id)
          ? rawTiles
          : buildTilesFromWorldMap(mapCfg);
        const finalTiles =
          weatherOverride === 'rainy' && !mapCfg.isClimateControlled && !mapCfg.isInterior
            ? baseTiles.map((row) =>
                row.map((tile) =>
                  tile.soil !== 'none' ? { ...tile, soil: 'wet' as const } : tile
                )
              )
            : baseTiles;
        locations[id] = {
          tiles: finalTiles,
          placedObjects: sanitizePlacedObjects(savedLoc?.placedObjects),
        };
      }
    }

    // Collect chests & extra drying racks across all estate locations
    const allPlacedObjects: PlacedObject[] = [];
    for (const id of WORLD_MAP_IDS) {
      allPlacedObjects.push(...locations[id].placedObjects);
    }

    const generalChestCap = getGeneralChestCapacityForTier(storageTiers.general);
    const chests: Record<string, InventorySlot[]> = {};
    const rawChestsSource = usesDomains ? parsed.machines?.chests : parsed.chests;
    const rawChests =
      rawChestsSource && typeof rawChestsSource === 'object' ? rawChestsSource : {};
    for (const obj of allPlacedObjects) {
      if (obj.kind === 'storage_chest') {
        chests[obj.id] = sanitizeSlots(rawChests[obj.id], generalChestCap, migrateLegacyCoffee);
      }
    }

    const rawContainers = parsed.storageContainers ?? parsed.structures?.storageContainers;
    const sanitizedContainers = sanitizeStorageContainers(
      rawContainers
        ? {
            greenStorage: sanitizeSlots(rawContainers.greenStorage, 24, migrateLegacyCoffee),
            oakCask: sanitizeSlots(rawContainers.oakCask, 12, migrateLegacyCoffee),
            roastedPantry: sanitizeSlots(rawContainers.roastedPantry, 30, migrateLegacyCoffee),
          }
        : undefined,
      storageTiers
    );

    const extraDryingRacks: Record<string, DryingRackState> = {};
    const rawExtraSource = usesDomains
      ? parsed.machines?.extraDryingRacks
      : parsed.extraDryingRacks;
    const rawExtra = rawExtraSource && typeof rawExtraSource === 'object' ? rawExtraSource : {};
    for (const obj of allPlacedObjects) {
      if (obj.kind === 'extra_drying_rack') {
        extraDryingRacks[obj.id] = sanitizeDryingRack(rawExtra[obj.id]);
      }
    }

    const buildingsState = sanitizeEstateBuildingsState(
      parsed.buildingsState ?? parsed.structures?.buildingsState
    );
    const shadeTrees = sanitizeShadeTrees(
      parsed.shadeTrees ?? parsed.structures?.shadeTrees
    );

    const activeMapId: WorldMapId = usesLocations ? normalizedMapId : 'hillside_farm';
    const activeLoc = locations[activeMapId];
    const regularsState = sanitizeRegularsState(parsed.regularsState);

    const rawChar = usesDomains ? parsed.characters : undefined;
    const rawHotbarRow = usesDomains ? rawChar?.activeHotbarRow : parsed.activeHotbarRow;
    const rawHotbarCol = usesDomains ? rawChar?.activeHotbarCol : parsed.activeHotbarCol;
    const rawToolIndex = usesDomains ? rawChar?.activeToolIndex : parsed.activeToolIndex;
    const rawLockSort = usesDomains ? rawChar?.lockHotbarOnSort : parsed.lockHotbarOnSort;
    const rawEnergy = usesDomains ? rawChar?.energy : parsed.energy;
    const rawWater = usesDomains ? rawChar?.waterLevel : parsed.waterLevel;
    const rawCaff = usesDomains
      ? rawChar?.caffeinatedMinutesRemaining
      : parsed.caffeinatedMinutesRemaining;
    const rawVarietal = usesDomains ? parsed.crops?.activeSeedVarietal : parsed.activeSeedVarietal;
    const rawMainRack = usesDomains ? parsed.machines?.dryingRack : parsed.dryingRack;

    const activeHotbarRow =
      typeof rawHotbarRow === 'number'
        ? Math.max(0, Math.min(getHotbarRowCount(capacity) - 1, Math.floor(rawHotbarRow)))
        : 0;
    const activeHotbarCol =
      typeof rawHotbarCol === 'number'
        ? Math.max(0, Math.min(HOTBAR_SLOTS - 1, Math.floor(rawHotbarCol)))
        : typeof rawToolIndex === 'number'
          ? rawToolIndex === 5
            ? 4
            : rawToolIndex === 4
              ? 5
              : Math.max(0, Math.min(HOTBAR_SLOTS - 1, Math.floor(rawToolIndex)))
          : 2;

    const appearance = sanitizeCharacterAppearance(usesDomains ? rawChar?.appearance : undefined);
    const loadedTimeMinutes =
      timeOverride ??
      (typeof parsed.timeMinutes === 'number' ? parsed.timeMinutes : START_TIME_MINUTES);

    const meta: SaveMeta =
      parsed.meta && typeof parsed.meta.day === 'number'
        ? {
            day: parsed.meta.day,
            season: isValidSeason(parsed.meta.season) ? parsed.meta.season : loadedSeason,
            seasonDay:
              typeof parsed.meta.seasonDay === 'number' ? parsed.meta.seasonDay : loadedSeasonDay,
            timeMinutes:
              typeof parsed.meta.timeMinutes === 'number'
                ? parsed.meta.timeMinutes
                : START_TIME_MINUTES,
            activeMapId,
            mode: parsed.meta.mode === 'manual' ? 'manual' : 'auto',
            savedAtIso: typeof parsed.meta.savedAtIso === 'string' ? parsed.meta.savedAtIso : '',
          }
        : {
            day: parsed.day,
            season: loadedSeason,
            seasonDay: loadedSeasonDay,
            timeMinutes: loadedTimeMinutes,
            activeMapId,
            mode: 'auto',
            savedAtIso: '',
          };

    const hydratedSim = syncSimulationDomains({
      mapId: activeMapId,
      activeMapId,
      locations,
      regularsState,
      buildingsState,
      shadeTrees,
      completedBuildingsToday: [],
      spoilageMode,
      toolTiers,
      machineTiers,
      storageTiers,
      wetMillStations,
      storageContainers: sanitizedContainers,
      day: parsed.day,
      season: loadedSeason,
      seasonDay: loadedSeasonDay,
      timeMinutes: loadedTimeMinutes,
      weather: loadedWeather,
      tomorrowWeather: isValidWeather(rawTomorrowWeather)
        ? rawTomorrowWeather
        : rollWeatherForSeason(loadedSeason),
      reputation: loadedReputation,
      energy: typeof rawEnergy === 'number' ? rawEnergy : MAX_ENERGY,
      maxEnergy: MAX_ENERGY,
      coins: typeof parsed.coins === 'number' ? parsed.coins : STARTING_COINS,
      backpackCapacity: capacity,
      backpackSlots,
      inventory: syncDerivedInventory(backpackSlots, upgrades),
      activeHotbarRow,
      activeHotbarCol,
      lockHotbarOnSort: typeof rawLockSort === 'boolean' ? rawLockSort : true,
      activeToolIndex: typeof rawToolIndex === 'number' ? rawToolIndex : 2,
      activeSeedVarietal: isValidVarietal(rawVarietal) ? rawVarietal : 'arabica',
      waterLevel: typeof rawWater === 'number' ? rawWater : maxWaterLevel,
      maxWaterLevel,
      dryingRack: sanitizeDryingRack(rawMainRack),
      extraDryingRacks,
      placedObjects: activeLoc.placedObjects,
      chests,
      caffeinatedMinutesRemaining: typeof rawCaff === 'number' ? Math.max(0, rawCaff) : 0,
      orders:
        Array.isArray(parsed.orders) && parsed.orders.length === 3
          ? parsed.orders
          : generateDailyOrders(parsed.day, loadedReputation),
      tiles: activeLoc.tiles,
      characters: {
        energy: typeof rawEnergy === 'number' ? rawEnergy : MAX_ENERGY,
        maxEnergy: MAX_ENERGY,
        waterLevel: typeof rawWater === 'number' ? rawWater : maxWaterLevel,
        maxWaterLevel,
        caffeinatedMinutesRemaining: typeof rawCaff === 'number' ? Math.max(0, rawCaff) : 0,
        activeHotbarRow,
        activeHotbarCol,
        lockHotbarOnSort: typeof rawLockSort === 'boolean' ? rawLockSort : true,
        activeToolIndex: typeof rawToolIndex === 'number' ? rawToolIndex : 2,
        toolTiers,
        appearance,
      },
    });

    let playerPosition: SavedPlayerPosition | undefined;
    if (
      parsed.playerPosition &&
      typeof parsed.playerPosition.x === 'number' &&
      Number.isFinite(parsed.playerPosition.x) &&
      typeof parsed.playerPosition.y === 'number' &&
      Number.isFinite(parsed.playerPosition.y)
    ) {
      const posMapId = normalizeWorldMapId(parsed.playerPosition.mapId) ?? activeMapId;
      const posMap = getWorldMap(posMapId);
      const clampedX = Math.max(TILE_SIZE * 0.5, Math.min((posMap.cols - 0.5) * TILE_SIZE, parsed.playerPosition.x));
      const clampedY = Math.max(TILE_SIZE * 0.5, Math.min((posMap.rows - 0.5) * TILE_SIZE, parsed.playerPosition.y));
      const rawFacing = parsed.playerPosition.facing;
      const facing: FacingDir =
        rawFacing === 'up' || rawFacing === 'down' || rawFacing === 'left' || rawFacing === 'right'
          ? rawFacing
          : 'down';
      playerPosition = {
        mapId: posMapId,
        x: Math.round(clampedX * 10) / 10,
        y: Math.round(clampedY * 10) / 10,
        facing,
      };
    }

    return {
      meta,
      soundVolume:
        typeof parsed.soundVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.soundVolume))
          : 0.75,
      muted: Boolean(parsed.muted),
      sim: hydratedSim,
      playerPosition,
    };
  } catch {
    return null;
  }
}

export function saveFarmToStorage(
  state: SimulationState,
  options: {
    mode: 'auto' | 'manual';
    soundVolume: number;
    muted: boolean;
    playerPosition?: SavedPlayerPosition;
  }
): SaveMeta | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const payload = serializeFarmSave(state, options);
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return payload.meta;
  } catch {
    return null;
  }
}

export function loadFarmFromStorage(overrides?: {
  weather?: WeatherType | null;
  timeMinutes?: number | null;
  season?: SeasonType | null;
}): LoadedFarmBundle | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return parseFarmSave(raw, overrides);
  } catch {
    return null;
  }
}

export function clearFarmStorage(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function formatSavedBadge(meta: SaveMeta | null): string {
  if (!meta) return 'Not Saved Yet';
  const prefix = meta.mode === 'manual' ? 'Saved' : 'Auto-Saved';
  if (meta.season && meta.seasonDay) {
    return `${prefix} · ${formatSeasonName(meta.season)} Day ${meta.seasonDay}, ${formatClock(meta.timeMinutes)}`;
  }
  return `${prefix} · Day ${meta.day}, ${formatClock(meta.timeMinutes)}`;
}
