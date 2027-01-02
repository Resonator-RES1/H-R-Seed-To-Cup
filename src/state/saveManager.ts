import { sanitizeCharacterAppearance } from '../data/characterAppearance';
import {
  InventorySlot,
  createEmptySlots,
  ensureCoreToolsInSlots,
  isItemId,
  isValidProcessingMethod,
  resizeSlots,
} from '../data/items';
import {
  buildTilesFromWorldMap,
  getWorldMap,
  normalizeWorldMapId,
} from '../data/maps/mapRegistry';
import {
  CharactersDomainState,
  CropsDomainState,
  EnvironmentDomainState,
  MachinesDomainState,
  SimulationState,
  StructuresDomainState,
  WorldLocationsMap,
  buildSimulationDomains,
  formatClock,
  getHotbarRowCount,
  sanitizeRegularsState,
  syncDerivedInventory,
  syncSimulationDomains,
} from '../engine/simulation';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  CHEST_CAPACITY,
  COPPER_MAX_WATER,
  CafeOrder,
  DAYS_PER_SEASON,
  DRYING_DAYS_REQUIRED,
  DryingRackState,
  FarmUpgrades,
  HOTBAR_SLOTS,
  MAX_ENERGY,
  MAX_WATER,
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

export const SAVE_STORAGE_KEY = 'hearth_roast_save_v1';
export const SAVE_SCHEMA_VERSION = 4;

export interface SaveMeta {
  day: number;
  season?: SeasonType;
  seasonDay?: number;
  timeMinutes: number;
  activeMapId?: WorldMapId;
  mode: 'auto' | 'manual';
  savedAtIso: string;
}

/** Schema v4: Plain-JSON multi-location, domain-grouped save payload with village regulars. */
export interface SerializedFarmSave {
  schemaVersion: number;
  meta: SaveMeta;
  activeMapId: WorldMapId;
  locations: WorldLocationsMap;
  regularsState: Record<RegularId, RegularProgressState>;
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

/** Legacy v1 / v2 / v3 save shapes accepted for explicit lossless migration into v4. */
interface LegacyOrV4SaveShape {
  schemaVersion?: number;
  version?: number;
  meta?: Partial<SaveMeta>;
  mapId?: string;
  activeMapId?: string;
  locations?: Partial<Record<WorldMapId, { tiles?: TileData[][]; placedObjects?: PlacedObject[] }>>;
  regularsState?: Partial<Record<RegularId, Partial<RegularProgressState>>>;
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
  // v3/v4 nested domain objects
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

function sanitizeSlots(raw: unknown, capacity: number): InventorySlot[] {
  if (!Array.isArray(raw)) return createEmptySlots(capacity);
  const cleaned: InventorySlot[] = raw.slice(0, capacity).map((entry) => {
    if (
      entry &&
      typeof entry === 'object' &&
      isItemId((entry as { itemId?: unknown }).itemId) &&
      typeof (entry as { qty?: unknown }).qty === 'number' &&
      (entry as { qty: number }).qty > 0
    ) {
      const e = entry as {
        itemId: NonNullable<InventorySlot>['itemId'];
        qty: number;
        quality?: unknown;
        evenlyDried?: unknown;
        processMethod?: unknown;
        blendId?: unknown;
      };
      const slot: NonNullable<InventorySlot> = {
        itemId: e.itemId,
        qty: Math.floor(e.qty),
      };
      if (e.quality === 'specialty') slot.quality = 'specialty';
      if (e.evenlyDried === true) slot.evenlyDried = true;
      if (isValidProcessingMethod(e.processMethod)) slot.processMethod = e.processMethod;
      if (typeof e.blendId === 'string' && e.blendId.trim().length > 0) {
        slot.blendId = e.blendId.trim();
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
    return {
      status,
      batchKg: typeof r.batchKg === 'number' ? Math.max(0, r.batchKg) : 0,
      varietal: isValidVarietal(r.varietal) ? r.varietal : 'arabica',
      daysRemaining,
      totalDays,
      evenlyDried: Boolean(r.evenlyDried),
      rakedToday: Boolean(r.rakedToday),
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
  options: { mode: 'auto' | 'manual'; soundVolume: number; muted: boolean }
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
    locations: synced.locations,
    regularsState: synced.regularsState,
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
 * Parses and sanitizes schema v4 multi-location saves, and explicitly migrates legacy
 * v1, v2, and v3 saves cleanly into v4 (preserving all farm plots, machines, inventory,
 * and appearance while initializing `highland_town` and `regularsState` defaults).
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
    const parsed = JSON.parse(rawJson) as LegacyOrV4SaveShape;
    const loadedSchemaVersion =
      typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : parsed.version;
    const isLegacyFlat = loadedSchemaVersion === 1 || loadedSchemaVersion === 2;
    const isV3 = loadedSchemaVersion === 3;
    const isV4 = loadedSchemaVersion === SAVE_SCHEMA_VERSION;
    const usesDomains = isV3 || isV4;

    if (!isLegacyFlat && !isV3 && !isV4) {
      return null;
    }

    const rawMapToken = isV4
      ? parsed.activeMapId ?? parsed.structures?.mapId ?? parsed.mapId
      : isV3
        ? parsed.structures?.mapId ?? parsed.mapId
        : parsed.mapId;
    const normalizedMapId = normalizeWorldMapId(rawMapToken);
    if (!normalizedMapId || typeof parsed.day !== 'number') {
      return null;
    }

    // Resolve canonical Hillside Farm tile grid (validating exact 24×16 dimensions)
    const rawFarmTiles = isV4
      ? parsed.locations?.hillside_farm?.tiles ?? parsed.tiles
      : parsed.tiles;
    if (!isValidGridForMap(rawFarmTiles, 'hillside_farm')) {
      return null;
    }

    // Extract domain sources cleanly for v3/v4 vs migrated v1/v2 flat saves
    const rawUpgrades = usesDomains ? parsed.structures?.upgrades : parsed.upgrades;
    const upgrades: FarmUpgrades = {
      largeDryingRack: Boolean(rawUpgrades?.largeDryingRack),
      copperWateringCan: Boolean(rawUpgrades?.copperWateringCan),
      coveredDryingShed: Boolean(rawUpgrades?.coveredDryingShed),
      largeBackpack: Boolean(rawUpgrades?.largeBackpack),
      profilePresetsController: Boolean(rawUpgrades?.profilePresetsController),
    };

    const baseCapacity = upgrades.largeBackpack
      ? BACKPACK_LARGE_CAPACITY
      : typeof parsed.backpackCapacity === 'number' &&
          parsed.backpackCapacity >= BACKPACK_LARGE_CAPACITY
        ? BACKPACK_LARGE_CAPACITY
        : BACKPACK_BASE_CAPACITY;

    const rawLength = Array.isArray(parsed.backpackSlots)
      ? Math.max(baseCapacity, parsed.backpackSlots.length)
      : baseCapacity;
    const rawSanitized = sanitizeSlots(parsed.backpackSlots, rawLength);
    const backpackSlots = ensureCoreToolsInSlots(rawSanitized, baseCapacity);
    const capacity = backpackSlots.length;
    const maxWaterLevel = upgrades.copperWateringCan ? COPPER_MAX_WATER : MAX_WATER;

    const rawPlacedCombined: unknown[] =
      isV4 && Array.isArray(parsed.locations?.hillside_farm?.placedObjects)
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

    const chests: Record<string, InventorySlot[]> = {};
    const rawChestsSource = usesDomains ? parsed.machines?.chests : parsed.chests;
    const rawChests =
      rawChestsSource && typeof rawChestsSource === 'object' ? rawChestsSource : {};
    for (const obj of farmPlacedObjects) {
      if (obj.kind === 'storage_chest') {
        chests[obj.id] = sanitizeSlots(rawChests[obj.id], CHEST_CAPACITY);
      }
    }

    const extraDryingRacks: Record<string, DryingRackState> = {};
    const rawExtraSource = usesDomains
      ? parsed.machines?.extraDryingRacks
      : parsed.extraDryingRacks;
    const rawExtra = rawExtraSource && typeof rawExtraSource === 'object' ? rawExtraSource : {};
    for (const obj of farmPlacedObjects) {
      if (obj.kind === 'extra_drying_rack') {
        extraDryingRacks[obj.id] = sanitizeDryingRack(rawExtra[obj.id]);
      }
    }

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
    const loadedFarmTiles =
      weatherOverride === 'rainy'
        ? rawFarmTiles.map((row) =>
            row.map((tile) =>
              tile.soil !== 'none' ? { ...tile, soil: 'wet' as const } : tile
            )
          )
        : rawFarmTiles;

    const rawTownTiles = parsed.locations?.highland_town?.tiles;
    const loadedTownTiles = isValidGridForMap(rawTownTiles, 'highland_town')
      ? rawTownTiles
      : buildTilesFromWorldMap(getWorldMap('highland_town'));
    const townPlacedObjects = sanitizePlacedObjects(
      parsed.locations?.highland_town?.placedObjects
    );

    const locations: WorldLocationsMap = {
      hillside_farm: {
        tiles: loadedFarmTiles,
        placedObjects: farmPlacedObjects,
      },
      highland_town: {
        tiles: loadedTownTiles,
        placedObjects: townPlacedObjects,
      },
    };

    const activeMapId: WorldMapId = isV4 ? normalizedMapId : 'hillside_farm';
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
        appearance,
      },
    });

    return {
      meta,
      soundVolume:
        typeof parsed.soundVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.soundVolume))
          : 0.75,
      muted: Boolean(parsed.muted),
      sim: hydratedSim,
    };
  } catch {
    return null;
  }
}

export function saveFarmToStorage(
  state: SimulationState,
  options: { mode: 'auto' | 'manual'; soundVolume: number; muted: boolean }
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
