import {
  InventorySlot,
  createEmptySlots,
  ensureCoreToolsInSlots,
  isItemId,
  resizeSlots,
} from '../data/items';
import { ACTIVE_MAP } from '../data/maps/hillsideFarm';
import {
  SimulationState,
  formatClock,
  getHotbarRowCount,
  syncDerivedInventory,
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
  STARTING_COINS,
  START_TIME_MINUTES,
  SeasonType,
  TileData,
  VarietalId,
  WeatherType,
  createEmptyDryingRack,
  formatSeasonName,
  generateDailyOrders,
  getSeasonForDay,
  rollWeatherForSeason,
} from '../engine/worldConfig';

export const SAVE_STORAGE_KEY = 'hearth_roast_save_v1';
export const SAVE_SCHEMA_VERSION = 2;

export interface SaveMeta {
  day: number;
  season?: SeasonType;
  seasonDay?: number;
  timeMinutes: number;
  mode: 'auto' | 'manual';
  savedAtIso: string;
}

export interface SerializedFarmSave {
  schemaVersion: number;
  meta: SaveMeta;
  mapId: string;
  day: number;
  season?: SeasonType;
  seasonDay?: number;
  timeMinutes: number;
  weather: WeatherType;
  tomorrowWeather: WeatherType;
  reputation?: number;
  energy: number;
  coins: number;
  backpackCapacity: number;
  backpackSlots: InventorySlot[];
  upgrades: FarmUpgrades;
  activeHotbarRow?: number;
  activeHotbarCol?: number;
  lockHotbarOnSort?: boolean;
  activeToolIndex: number;
  activeSeedVarietal: VarietalId;
  waterLevel: number;
  dryingRack: DryingRackState;
  extraDryingRacks: Record<string, DryingRackState>;
  placedObjects: PlacedObject[];
  chests: Record<string, InventorySlot[]>;
  caffeinatedMinutesRemaining: number;
  orders: CafeOrder[];
  tiles: TileData[][];
  soundVolume?: number;
  muted?: boolean;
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
      };
      const slot: NonNullable<InventorySlot> = {
        itemId: e.itemId,
        qty: Math.floor(e.qty),
      };
      if (e.quality === 'specialty') slot.quality = 'specialty';
      if (e.evenlyDried === true) slot.evenlyDried = true;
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
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Partial<PlacedObject>;
    if (
      typeof o.id === 'string' &&
      (o.kind === 'storage_chest' || o.kind === 'extra_drying_rack' || o.kind === 'stone_path') &&
      typeof o.tx === 'number' &&
      typeof o.ty === 'number'
    ) {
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
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    meta: {
      day: state.day,
      season: state.season,
      seasonDay: state.seasonDay,
      timeMinutes: state.timeMinutes,
      mode: options.mode,
      savedAtIso: new Date().toISOString(),
    },
    mapId: state.mapId,
    day: state.day,
    season: state.season,
    seasonDay: state.seasonDay,
    timeMinutes: state.timeMinutes,
    weather: state.weather,
    tomorrowWeather: state.tomorrowWeather,
    reputation: state.reputation,
    energy: state.energy,
    coins: state.coins,
    backpackCapacity: state.backpackCapacity,
    backpackSlots: state.backpackSlots,
    upgrades: state.inventory.upgrades,
    activeHotbarRow: state.activeHotbarRow,
    activeHotbarCol: state.activeHotbarCol,
    lockHotbarOnSort: state.lockHotbarOnSort,
    activeToolIndex: state.activeToolIndex,
    activeSeedVarietal: state.activeSeedVarietal,
    waterLevel: state.waterLevel,
    dryingRack: state.dryingRack,
    extraDryingRacks: state.extraDryingRacks,
    placedObjects: state.placedObjects,
    chests: state.chests,
    caffeinatedMinutesRemaining: state.caffeinatedMinutesRemaining,
    orders: state.orders,
    tiles: state.tiles,
    soundVolume: options.soundVolume,
    muted: options.muted,
  };
}

export function parseFarmSave(
  rawJson: string,
  overrides?: {
    weather?: WeatherType | null;
    timeMinutes?: number | null;
    season?: SeasonType | null;
  }
): LoadedFarmBundle | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<SerializedFarmSave> & { version?: number };
    const loadedSchemaVersion =
      typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : parsed.version;
    if (
      (loadedSchemaVersion !== 1 && loadedSchemaVersion !== SAVE_SCHEMA_VERSION) ||
      parsed.mapId !== ACTIVE_MAP.id ||
      typeof parsed.day !== 'number' ||
      !Array.isArray(parsed.tiles) ||
      parsed.tiles.length !== ACTIVE_MAP.rows ||
      parsed.tiles[0]?.length !== ACTIVE_MAP.cols
    ) {
      return null;
    }

    const upgrades: FarmUpgrades = {
      largeDryingRack: Boolean(parsed.upgrades?.largeDryingRack),
      copperWateringCan: Boolean(parsed.upgrades?.copperWateringCan),
      coveredDryingShed: Boolean(parsed.upgrades?.coveredDryingShed),
      largeBackpack: Boolean(parsed.upgrades?.largeBackpack),
      profilePresetsController: Boolean(parsed.upgrades?.profilePresetsController),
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
    // Automatically migrates v1 saves (inserting the 5 core tools and preserving all existing items)
    const backpackSlots = ensureCoreToolsInSlots(rawSanitized, baseCapacity);
    const capacity = backpackSlots.length;
    const maxWaterLevel = upgrades.copperWateringCan ? COPPER_MAX_WATER : MAX_WATER;
    const placedObjects = sanitizePlacedObjects(parsed.placedObjects);

    const chests: Record<string, InventorySlot[]> = {};
    const rawChests = parsed.chests && typeof parsed.chests === 'object' ? parsed.chests : {};
    for (const obj of placedObjects) {
      if (obj.kind === 'storage_chest') {
        chests[obj.id] = sanitizeSlots(rawChests[obj.id], CHEST_CAPACITY);
      }
    }

    const extraDryingRacks: Record<string, DryingRackState> = {};
    const rawExtra =
      parsed.extraDryingRacks && typeof parsed.extraDryingRacks === 'object'
        ? parsed.extraDryingRacks
        : {};
    for (const obj of placedObjects) {
      if (obj.kind === 'extra_drying_rack') {
        extraDryingRacks[obj.id] = sanitizeDryingRack(rawExtra[obj.id]);
      }
    }

    const derivedCal = getSeasonForDay(parsed.day);
    const loadedSeason: SeasonType =
      overrides?.season ?? (isValidSeason(parsed.season) ? parsed.season : derivedCal.season);
    const loadedSeasonDay =
      typeof parsed.seasonDay === 'number' &&
      parsed.seasonDay >= 1 &&
      parsed.seasonDay <= DAYS_PER_SEASON
        ? Math.floor(parsed.seasonDay)
        : derivedCal.seasonDay;

    const loadedReputation =
      typeof parsed.reputation === 'number' && Number.isFinite(parsed.reputation)
        ? Math.max(0, Math.min(REPUTATION_MAX, Math.floor(parsed.reputation)))
        : 0;

    const weatherOverride = overrides?.weather ?? null;
    const timeOverride = overrides?.timeMinutes ?? null;
    const loadedWeather =
      weatherOverride ?? (isValidWeather(parsed.weather) ? parsed.weather : 'sunny');
    const loadedTiles =
      weatherOverride === 'rainy'
        ? parsed.tiles.map((row) =>
            row.map((tile) =>
              tile.soil !== 'none' ? { ...tile, soil: 'wet' as const } : tile
            )
          )
        : parsed.tiles;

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
            mode: parsed.meta.mode === 'manual' ? 'manual' : 'auto',
            savedAtIso: typeof parsed.meta.savedAtIso === 'string' ? parsed.meta.savedAtIso : '',
          }
        : {
            day: parsed.day,
            season: loadedSeason,
            seasonDay: loadedSeasonDay,
            timeMinutes:
              typeof parsed.timeMinutes === 'number' ? parsed.timeMinutes : START_TIME_MINUTES,
            mode: 'auto',
            savedAtIso: '',
          };

    return {
      meta,
      soundVolume:
        typeof parsed.soundVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.soundVolume))
          : 0.75,
      muted: Boolean(parsed.muted),
      sim: {
        mapId: parsed.mapId,
        day: parsed.day,
        season: loadedSeason,
        seasonDay: loadedSeasonDay,
        timeMinutes:
          timeOverride ??
          (typeof parsed.timeMinutes === 'number' ? parsed.timeMinutes : START_TIME_MINUTES),
        weather: loadedWeather,
        tomorrowWeather: isValidWeather(parsed.tomorrowWeather)
          ? parsed.tomorrowWeather
          : rollWeatherForSeason(loadedSeason),
        reputation: loadedReputation,
        energy: typeof parsed.energy === 'number' ? parsed.energy : MAX_ENERGY,
        maxEnergy: MAX_ENERGY,
        coins: typeof parsed.coins === 'number' ? parsed.coins : STARTING_COINS,
        backpackCapacity: capacity,
        backpackSlots,
        inventory: syncDerivedInventory(backpackSlots, upgrades),
        activeHotbarRow:
          typeof parsed.activeHotbarRow === 'number'
            ? Math.max(0, Math.min(getHotbarRowCount(capacity) - 1, Math.floor(parsed.activeHotbarRow)))
            : 0,
        activeHotbarCol:
          typeof parsed.activeHotbarCol === 'number'
            ? Math.max(0, Math.min(HOTBAR_SLOTS - 1, Math.floor(parsed.activeHotbarCol)))
            : typeof parsed.activeToolIndex === 'number'
              ? parsed.activeToolIndex === 5
                ? 4
                : parsed.activeToolIndex === 4
                  ? 5
                  : Math.max(0, Math.min(HOTBAR_SLOTS - 1, Math.floor(parsed.activeToolIndex)))
              : 2,
        lockHotbarOnSort:
          typeof parsed.lockHotbarOnSort === 'boolean' ? parsed.lockHotbarOnSort : true,
        activeToolIndex:
          typeof parsed.activeToolIndex === 'number' ? parsed.activeToolIndex : 2,
        activeSeedVarietal: isValidVarietal(parsed.activeSeedVarietal)
          ? parsed.activeSeedVarietal
          : 'arabica',
        waterLevel: typeof parsed.waterLevel === 'number' ? parsed.waterLevel : maxWaterLevel,
        maxWaterLevel,
        dryingRack: sanitizeDryingRack(parsed.dryingRack),
        extraDryingRacks,
        placedObjects,
        chests,
        caffeinatedMinutesRemaining:
          typeof parsed.caffeinatedMinutesRemaining === 'number'
            ? Math.max(0, parsed.caffeinatedMinutesRemaining)
            : 0,
        orders:
          Array.isArray(parsed.orders) && parsed.orders.length === 3
            ? parsed.orders
            : generateDailyOrders(parsed.day, loadedReputation),
        tiles: loadedTiles,
      },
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
