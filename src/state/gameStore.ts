import { create } from 'zustand';
import {
  ITEM_REGISTRY,
  ItemId,
  ItemStackMeta,
  addItemToSlots,
  getSlotItemCount,
  getToolKindForItem,
  getVarietalForSeedItem,
  isPlaceableItem,
  isToolItem,
  removeItemFromSlots,
  sortItemSlots,
  splitSlotStack,
  swapOrMergeSlots,
  transferSlotItem,
} from '../data/items';
import {
  ACTIVE_MAP,
  TileFlags,
  getMapLandmarks,
  getTileFlags,
} from '../data/maps/hillsideFarm';
import { audioEngine } from '../engine/audioEngine';
import {
  ActionFeedbackKind,
  FacingDir,
  FulfillOrderOptions,
  SimulationState,
  ToolActionResult,
  advanceDayState,
  brewCoffeeState,
  buySeedsState,
  buyUpgradeState,
  collectDryingRackState,
  completeRoastState,
  craftRecipeState,
  createInitialBackpackSlots,
  cycleHotbarRowState,
  executeEquippedSlotAt,
  findNextSeedSlotIndex,
  fulfillOrderState,
  getEquippedSlot,
  getHotbarRowCount,
  loadDryingRackState,
  placeObjectAtState,
  rakeDryingRackState,
  syncDerivedInventory,
} from '../engine/simulation';
import {
  BACKPACK_BASE_CAPACITY,
  BOURBON_SEED_PACK_COST,
  BOURBON_SEED_PACK_QTY,
  DEFAULT_ZOOM,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  HOTBAR_SLOTS,
  MAX_ENERGY,
  MAX_WATER,
  MAX_ZOOM,
  MIN_ZOOM,
  RoastProfile,
  RoastQuality,
  SEED_PACK_COST,
  SEED_PACK_QTY,
  STARTING_ARABICA_SEEDS,
  STARTING_BOURBON_SEEDS,
  STARTING_COINS,
  START_TIME_MINUTES,
  SeasonType,
  UpgradeKey,
  VARIETAL_CONFIG,
  VarietalId,
  WeatherType,
  createEmptyDryingRack,
  createInitialTiles,
  formatSeasonName,
  generateDailyOrders,
  rollWeatherForSeason,
} from '../engine/worldConfig';
import {
  SaveMeta,
  clearFarmStorage,
  loadFarmFromStorage,
  saveFarmToStorage,
} from './saveManager';

export type GamePhase = 'title' | 'playing' | 'paused';
export type BackpackTab = 'backpack' | 'crafting';

export interface ActionEvent {
  id: number;
  kind: ActionFeedbackKind;
  tx: number;
  ty: number;
  floatingText?: string;
  floatingTone?: 'default' | 'gold';
}

const landmarks = getMapLandmarks(ACTIVE_MAP);

function isValidWeather(w: unknown): w is WeatherType {
  return w === 'sunny' || w === 'misty' || w === 'rainy';
}

function isValidSeason(s: unknown): s is SeasonType {
  return s === 'spring' || s === 'summer' || s === 'autumn';
}

function getQueryWeatherOverride(): WeatherType | null {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('weather');
  return isValidWeather(param) ? param : null;
}

function getQuerySeasonOverride(): SeasonType | null {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('season');
  return isValidSeason(param) ? param : null;
}

function getQueryTimeOverride(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('time');
  if (!raw) return null;
  if (raw.includes(':')) {
    const [hStr, mStr] = raw.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      return Math.max(0, Math.min(23 * 60 + 59, Math.floor(h) * 60 + Math.floor(m)));
    }
  }
  const mins = Number(raw);
  if (Number.isFinite(mins)) {
    return Math.max(0, Math.min(23 * 60 + 59, Math.floor(mins)));
  }
  return null;
}

function createFreshSimState(): SimulationState {
  const weatherOverride = getQueryWeatherOverride();
  const seasonOverride = getQuerySeasonOverride();
  const initialSeason: SeasonType = seasonOverride ?? 'spring';
  const initialWeather: WeatherType = weatherOverride ?? 'sunny';
  const tiles = createInitialTiles(ACTIVE_MAP);

  if (initialWeather === 'rainy') {
    for (const row of tiles) {
      for (const tile of row) {
        if (tile.soil !== 'none') {
          tile.soil = 'wet';
        }
      }
    }
  }

  const upgrades = {
    largeDryingRack: false,
    copperWateringCan: false,
    coveredDryingShed: false,
    largeBackpack: false,
    profilePresetsController: false,
  };
  const backpackSlots = createInitialBackpackSlots(
    BACKPACK_BASE_CAPACITY,
    STARTING_ARABICA_SEEDS,
    STARTING_BOURBON_SEEDS
  );

  return {
    mapId: ACTIVE_MAP.id,
    day: 1,
    season: initialSeason,
    seasonDay: 1,
    timeMinutes: getQueryTimeOverride() ?? START_TIME_MINUTES,
    weather: initialWeather,
    tomorrowWeather: rollWeatherForSeason(initialSeason),
    reputation: 0,
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    coins: STARTING_COINS,
    backpackCapacity: BACKPACK_BASE_CAPACITY,
    backpackSlots,
    inventory: syncDerivedInventory(backpackSlots, upgrades),
    activeHotbarRow: 0,
    activeHotbarCol: 2,
    lockHotbarOnSort: true,
    activeToolIndex: 2,
    activeSeedVarietal: 'arabica',
    waterLevel: MAX_WATER,
    maxWaterLevel: MAX_WATER,
    dryingRack: createEmptyDryingRack(),
    placedObjects: [],
    extraDryingRacks: {},
    chests: {},
    caffeinatedMinutesRemaining: 0,
    orders: generateDailyOrders(1, 0),
    tiles,
  };
}

function getInitialPhase(): GamePhase {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'playing';
    }
  }
  return 'title';
}

export interface GameStore extends SimulationState {
  gamePhase: GamePhase;
  sleepModalOpen: boolean;
  roasterModalOpen: boolean;
  cityModalOpen: boolean;
  backpackModalOpen: boolean;
  backpackTab: BackpackTab;
  activeChestId: string | null;
  activeDryingRackId: 'main' | string | null;
  placementItemId: ItemId | null;
  muted: boolean;
  soundVolume: number;
  zoom: number;
  lastActionEvent: ActionEvent | null;
  toastMessage: string | null;
  saveToastMessage: string | null;
  lastSavedMeta: SaveMeta | null;

  // Slot-based Backpack & Unified 10-Slot Hotbar API
  addItem: (itemId: ItemId, qty: number, meta?: ItemStackMeta) => boolean;
  removeItem: (itemId: ItemId, qty: number, metaFilter?: ItemStackMeta) => boolean;
  getItemCount: (itemId: ItemId, metaFilter?: ItemStackMeta) => number;
  sortBackpack: () => void;
  toggleLockHotbarOnSort: () => void;
  swapBackpackSlots: (fromIdx: number, toIdx: number) => void;
  splitBackpackSlot: (slotIdx: number, targetIdx?: number) => boolean;
  selectHotbarCol: (colIndex: number) => void;
  stepHotbarCol: (delta: 1 | -1) => void;
  cycleHotbarRow: (delta?: 1 | -1) => void;
  setActiveHotbarRow: (rowIndex: number) => void;

  // Crafting & Placeables
  craftRecipe: (recipeId: 'storage_chest' | 'extra_drying_rack' | 'stone_path') => boolean;
  enterPlacementMode: (itemId: ItemId) => boolean;
  cancelPlacementMode: () => void;
  placeSelectedObjectAt: (
    tx: number,
    ty: number,
    playerTile?: { tx: number; ty: number }
  ) => boolean;

  // Storage Chest Transfer
  setActiveChestId: (chestId: string | null) => void;
  transferBackpackToChest: (chestId: string, backpackSlotIdx: number, qty?: number) => boolean;
  transferChestToBackpack: (chestId: string, chestSlotIdx: number, qty?: number) => boolean;

  // Drying Rack Modal Actions (Phase 5)
  setActiveDryingRackId: (rackId: 'main' | string | null) => void;
  loadDryingRack: (rackId: 'main' | string, varietal: VarietalId, batchKg?: number) => boolean;
  rakeDryingRack: (rackId: 'main' | string) => boolean;
  collectDryingRack: (rackId: 'main' | string) => boolean;

  // Brewing & Cabin
  brewCup: (preferredItemId?: ItemId) => boolean;
  sleepNextDay: () => void;

  // Core Farming & Economy
  useToolAt: (
    tx: number,
    ty: number,
    facing?: FacingDir,
    playerTile?: { tx: number; ty: number }
  ) => ToolActionResult;
  selectTool: (index: number) => void;
  setSeedVarietal: (varietal: VarietalId) => void;
  cycleSeedVarietal: () => void;
  completeRoast: (
    batchKg: number,
    profile: RoastProfile,
    varietal?: VarietalId,
    quality?: RoastQuality,
    useEvenlyDried?: boolean
  ) => boolean;
  fulfillOrder: (orderId: string, options?: VarietalId | FulfillOrderOptions) => boolean;
  buySeeds: (qty?: number, cost?: number, varietal?: VarietalId) => boolean;
  buyUpgrade: (key: UpgradeKey) => boolean;

  // Modals, Audio, Persistence & Clock
  setSleepModalOpen: (open: boolean) => void;
  setRoasterModalOpen: (open: boolean) => void;
  setCityModalOpen: (open: boolean) => void;
  setBackpackModalOpen: (open: boolean, tab?: BackpackTab) => void;
  setBackpackTab: (tab: BackpackTab) => void;
  getTileFlagsAt: (tx: number, ty: number) => TileFlags;
  setGamePhase: (phase: GamePhase) => void;
  setZoom: (zoom: number) => void;
  adjustZoom: (delta: number) => void;
  toggleMute: () => void;
  setSoundVolume: (vol: number) => void;
  advanceClockMinutes: (minutes: number) => void;
  saveGameNow: (mode?: 'auto' | 'manual') => void;
  clearToast: () => void;
  clearSaveToast: () => void;
  resetFarm: () => void;
}

function extractSim(s: GameStore): SimulationState {
  return {
    mapId: s.mapId,
    day: s.day,
    season: s.season,
    seasonDay: s.seasonDay,
    timeMinutes: s.timeMinutes,
    weather: s.weather,
    tomorrowWeather: s.tomorrowWeather,
    reputation: s.reputation,
    energy: s.energy,
    maxEnergy: s.maxEnergy,
    coins: s.coins,
    backpackCapacity: s.backpackCapacity,
    backpackSlots: s.backpackSlots,
    inventory: s.inventory,
    activeHotbarRow: s.activeHotbarRow,
    activeHotbarCol: s.activeHotbarCol,
    lockHotbarOnSort: s.lockHotbarOnSort,
    activeToolIndex: s.activeToolIndex,
    activeSeedVarietal: s.activeSeedVarietal,
    waterLevel: s.waterLevel,
    maxWaterLevel: s.maxWaterLevel,
    dryingRack: s.dryingRack,
    placedObjects: s.placedObjects,
    extraDryingRacks: s.extraDryingRacks,
    chests: s.chests,
    caffeinatedMinutesRemaining: s.caffeinatedMinutesRemaining,
    orders: s.orders,
    tiles: s.tiles,
  };
}

function resolvePlacementForEquipped(sim: SimulationState): ItemId | null {
  const slot = getEquippedSlot(sim);
  if (slot && slot.qty > 0 && isPlaceableItem(slot.itemId)) {
    return slot.itemId;
  }
  return null;
}

function resolveLegacyToolIndex(sim: SimulationState): number {
  const slot = getEquippedSlot(sim);
  if (!slot) return sim.activeToolIndex;
  const kind = getToolKindForItem(slot.itemId);
  if (kind === 'pickaxe') return 0;
  if (kind === 'hoe') return 1;
  if (kind === 'watering_can') return 2;
  if (kind === 'harvest_basket') return 3;
  if (kind === 'shears') return 5;
  if (getVarietalForSeedItem(slot.itemId)) return 4;
  return sim.activeToolIndex;
}

function resolveRackAnchorTile(s: GameStore, rackId: 'main' | string): { tx: number; ty: number } {
  if (rackId === 'main') return landmarks.dryingRackAnchor;
  const obj = s.placedObjects.find((o) => o.id === rackId);
  return obj ? { tx: obj.tx, ty: obj.ty } : landmarks.dryingRackAnchor;
}

let actionSeq = 1;

const loadedBundle = loadFarmFromStorage({
  weather: getQueryWeatherOverride(),
  timeMinutes: getQueryTimeOverride(),
  season: getQuerySeasonOverride(),
});
const initialSim: SimulationState = {
  ...createFreshSimState(),
  ...(loadedBundle?.sim ?? {}),
};
const initialVolume = loadedBundle?.soundVolume ?? 0.75;
const initialMuted = loadedBundle?.muted ?? false;
audioEngine.setVolume(initialVolume);
audioEngine.setMuted(initialMuted);

export const useGameStore = create<GameStore>((set, get) => {
  const autoPersist = (sim: SimulationState, mode: 'auto' | 'manual' = 'auto') => {
    const s = get();
    return saveFarmToStorage(sim, {
      mode,
      soundVolume: s.soundVolume,
      muted: s.muted,
    });
  };

  return {
    ...initialSim,
    gamePhase: getInitialPhase(),
    sleepModalOpen: false,
    roasterModalOpen: false,
    cityModalOpen: false,
    backpackModalOpen: false,
    backpackTab: 'backpack',
    activeChestId: null,
    activeDryingRackId: null,
    placementItemId: null,
    muted: initialMuted,
    soundVolume: initialVolume,
    zoom: DEFAULT_ZOOM,
    lastActionEvent: null,
    toastMessage: null,
    saveToastMessage: null,
    lastSavedMeta: loadedBundle?.meta ?? null,

    addItem: (itemId: ItemId, qty: number, meta?: ItemStackMeta) => {
      const s = get();
      const res = addItemToSlots(s.backpackSlots, itemId, qty, meta);
      if (res.added <= 0) return false;
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: res.slots,
        inventory: syncDerivedInventory(res.slots, s.inventory.upgrades),
      };
      const saveMeta = autoPersist(nextSim);
      set({
        backpackSlots: nextSim.backpackSlots,
        inventory: nextSim.inventory,
        lastSavedMeta: saveMeta ?? s.lastSavedMeta,
      });
      return res.overflow === 0;
    },

    removeItem: (itemId: ItemId, qty: number, metaFilter?: ItemStackMeta) => {
      const s = get();
      const res = removeItemFromSlots(s.backpackSlots, itemId, qty, metaFilter);
      if (!res.ok) return false;
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: res.slots,
        inventory: syncDerivedInventory(res.slots, s.inventory.upgrades),
      };
      const saveMeta = autoPersist(nextSim);
      set({
        backpackSlots: nextSim.backpackSlots,
        inventory: nextSim.inventory,
        lastSavedMeta: saveMeta ?? s.lastSavedMeta,
      });
      return true;
    },

    getItemCount: (itemId: ItemId, metaFilter?: ItemStackMeta) =>
      getSlotItemCount(get().backpackSlots, itemId, metaFilter),

    sortBackpack: () => {
      const s = get();
      const protectPrefix =
        s.lockHotbarOnSort && s.backpackCapacity > HOTBAR_SLOTS ? HOTBAR_SLOTS : 0;
      const sorted = sortItemSlots(s.backpackSlots, { protectedPrefixCount: protectPrefix });
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: sorted,
        inventory: syncDerivedInventory(sorted, s.inventory.upgrades),
      };
      nextSim.activeToolIndex = resolveLegacyToolIndex(nextSim);
      autoPersist(nextSim);
      set({
        backpackSlots: sorted,
        inventory: nextSim.inventory,
        activeToolIndex: nextSim.activeToolIndex,
        placementItemId: resolvePlacementForEquipped(nextSim),
      });
    },

    toggleLockHotbarOnSort: () => {
      const s = get();
      const nextLock = !s.lockHotbarOnSort;
      const nextSim: SimulationState = { ...extractSim(s), lockHotbarOnSort: nextLock };
      autoPersist(nextSim);
      set({ lockHotbarOnSort: nextLock });
    },

    swapBackpackSlots: (fromIdx: number, toIdx: number) => {
      const s = get();
      const nextSlots = swapOrMergeSlots(s.backpackSlots, fromIdx, toIdx);
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: nextSlots,
        inventory: syncDerivedInventory(nextSlots, s.inventory.upgrades),
      };
      const equipped = getEquippedSlot(nextSim);
      const seedVar = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
      if (seedVar) nextSim.activeSeedVarietal = seedVar;
      nextSim.activeToolIndex = resolveLegacyToolIndex(nextSim);
      autoPersist(nextSim);
      set({
        backpackSlots: nextSlots,
        inventory: nextSim.inventory,
        activeSeedVarietal: nextSim.activeSeedVarietal,
        activeToolIndex: nextSim.activeToolIndex,
        placementItemId: s.backpackModalOpen ? null : resolvePlacementForEquipped(nextSim),
      });
    },

    splitBackpackSlot: (slotIdx: number, targetIdx?: number) => {
      const s = get();
      const res = splitSlotStack(s.backpackSlots, slotIdx, targetIdx);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: 'Need an open slot and 2+ items to split' });
        return false;
      }
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: res.slots,
        inventory: syncDerivedInventory(res.slots, s.inventory.upgrades),
      };
      autoPersist(nextSim);
      set({
        backpackSlots: res.slots,
        inventory: nextSim.inventory,
      });
      return true;
    },

    selectHotbarCol: (colIndex: number) => {
      if (colIndex < 0 || colIndex >= HOTBAR_SLOTS) return;
      const s = get();
      const nextSim: SimulationState = {
        ...extractSim(s),
        activeHotbarCol: colIndex,
      };
      const equipped = getEquippedSlot(nextSim);
      const seedVar = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
      if (seedVar) nextSim.activeSeedVarietal = seedVar;
      nextSim.activeToolIndex = resolveLegacyToolIndex(nextSim);
      const nextPlacement = resolvePlacementForEquipped(nextSim);
      set({
        activeHotbarCol: colIndex,
        activeSeedVarietal: nextSim.activeSeedVarietal,
        activeToolIndex: nextSim.activeToolIndex,
        placementItemId: nextPlacement,
      });
      autoPersist(nextSim);
    },

    stepHotbarCol: (delta: 1 | -1) => {
      const s = get();
      const nextCol = (s.activeHotbarCol + delta + HOTBAR_SLOTS) % HOTBAR_SLOTS;
      get().selectHotbarCol(nextCol);
    },

    cycleHotbarRow: (delta: 1 | -1 = 1) => {
      const s = get();
      const rowCount = getHotbarRowCount(s.backpackCapacity);
      if (rowCount <= 1) {
        set({ toastMessage: 'Unlock Row II with Large Backpack in City Supply' });
        return;
      }
      const res = cycleHotbarRowState(extractSim(s), delta);
      if (!res.changed) return;
      res.nextState.activeToolIndex = resolveLegacyToolIndex(res.nextState);
      const nextPlacement = resolvePlacementForEquipped(res.nextState);
      audioEngine.playStep();
      autoPersist(res.nextState);
      set({
        activeHotbarRow: res.nextState.activeHotbarRow,
        activeSeedVarietal: res.nextState.activeSeedVarietal,
        activeToolIndex: res.nextState.activeToolIndex,
        placementItemId: nextPlacement,
      });
    },

    setActiveHotbarRow: (rowIndex: number) => {
      const s = get();
      const rowCount = getHotbarRowCount(s.backpackCapacity);
      const clamped = Math.max(0, Math.min(rowCount - 1, Math.floor(rowIndex)));
      if (clamped === s.activeHotbarRow) return;
      const nextSim: SimulationState = {
        ...extractSim(s),
        activeHotbarRow: clamped,
      };
      const equipped = getEquippedSlot(nextSim);
      const seedVar = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
      if (seedVar) nextSim.activeSeedVarietal = seedVar;
      nextSim.activeToolIndex = resolveLegacyToolIndex(nextSim);
      const nextPlacement = resolvePlacementForEquipped(nextSim);
      audioEngine.playStep();
      autoPersist(nextSim);
      set({
        activeHotbarRow: clamped,
        activeSeedVarietal: nextSim.activeSeedVarietal,
        activeToolIndex: nextSim.activeToolIndex,
        placementItemId: nextPlacement,
      });
    },

    craftRecipe: (recipeId) => {
      const s = get();
      const res = craftRecipeState(extractSim(s), recipeId);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot craft right now' });
        return false;
      }
      audioEngine.playCraft();
      const def = ITEM_REGISTRY[recipeId];
      const meta = autoPersist(res.nextState);
      const qtySuffix = (res.outputQty ?? 1) > 1 ? ` ×${res.outputQty}` : '';
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Crafted ${def.name}${qtySuffix}!`,
      });
      return true;
    },

    enterPlacementMode: (itemId: ItemId) => {
      const s = get();
      if (!isPlaceableItem(itemId)) return false;
      if (getSlotItemCount(s.backpackSlots, itemId) <= 0) return false;
      set({
        placementItemId: itemId,
        backpackModalOpen: false,
        activeChestId: null,
        activeDryingRackId: null,
        sleepModalOpen: false,
        roasterModalOpen: false,
        cityModalOpen: false,
      });
      return true;
    },

    cancelPlacementMode: () => {
      if (get().placementItemId !== null) {
        set({ placementItemId: null });
      }
    },

    placeSelectedObjectAt: (tx, ty, playerTile) => {
      const s = get();
      const itemId = s.placementItemId;
      if (!itemId) return false;
      const res = placeObjectAtState(extractSim(s), itemId, tx, ty, playerTile);
      if (!res.ok) {
        audioEngine.playError();
        set({
          lastActionEvent: {
            id: actionSeq++,
            kind: 'error',
            tx,
            ty,
            floatingText: res.reason ?? 'Blocked Tile',
          },
        });
        return false;
      }

      audioEngine.playPlace();
      const remaining = getSlotItemCount(res.nextState.backpackSlots, itemId);
      const def = ITEM_REGISTRY[itemId];
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        placementItemId: remaining > 0 && itemId === 'stone_path' ? itemId : null,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'place_object',
          tx,
          ty,
          floatingText: `Placed ${def.shortName}`,
        },
      });
      return true;
    },

    setActiveChestId: (chestId: string | null) =>
      set({
        activeChestId: chestId,
        activeDryingRackId: chestId ? null : get().activeDryingRackId,
        backpackModalOpen: chestId ? false : get().backpackModalOpen,
      }),

    transferBackpackToChest: (chestId, backpackSlotIdx, qty) => {
      const s = get();
      const chestSlots = s.chests[chestId];
      if (!chestSlots) return false;
      const source = s.backpackSlots[backpackSlotIdx];
      if (source && isToolItem(source.itemId)) {
        audioEngine.playError();
        set({ toastMessage: 'Core farm tools stay in your personal pack' });
        return false;
      }
      const res = transferSlotItem(s.backpackSlots, chestSlots, backpackSlotIdx, qty);
      if (res.moved <= 0) {
        audioEngine.playError();
        return false;
      }
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: res.fromSlots,
        inventory: syncDerivedInventory(res.fromSlots, s.inventory.upgrades),
        chests: { ...s.chests, [chestId]: res.toSlots },
      };
      const meta = autoPersist(nextSim);
      set({
        backpackSlots: nextSim.backpackSlots,
        inventory: nextSim.inventory,
        chests: nextSim.chests,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
      return true;
    },

    transferChestToBackpack: (chestId, chestSlotIdx, qty) => {
      const s = get();
      const chestSlots = s.chests[chestId];
      if (!chestSlots) return false;
      const res = transferSlotItem(chestSlots, s.backpackSlots, chestSlotIdx, qty);
      if (res.moved <= 0) {
        audioEngine.playError();
        set({ toastMessage: 'Backpack Full!' });
        return false;
      }
      const nextSim: SimulationState = {
        ...extractSim(s),
        backpackSlots: res.toSlots,
        inventory: syncDerivedInventory(res.toSlots, s.inventory.upgrades),
        chests: { ...s.chests, [chestId]: res.fromSlots },
      };
      const meta = autoPersist(nextSim);
      set({
        backpackSlots: nextSim.backpackSlots,
        inventory: nextSim.inventory,
        chests: nextSim.chests,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
      return true;
    },

    setActiveDryingRackId: (rackId) =>
      set({
        activeDryingRackId: rackId,
        activeChestId: rackId ? null : get().activeChestId,
        backpackModalOpen: rackId ? false : get().backpackModalOpen,
      }),

    loadDryingRack: (rackId, varietal, batchKg) => {
      const s = get();
      const res = loadDryingRackState(extractSim(s), rackId, varietal, batchKg);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot load cherries' });
        return false;
      }
      audioEngine.playPlace();
      const anchor = resolveRackAnchorTile(s, rackId);
      const meta = autoPersist(res.nextState);
      const varLabel = VARIETAL_CONFIG[varietal].shortName;
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Loaded ${res.loadedKg} kg ${varLabel} (${res.daysRequired}d cure)`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'dry_load',
          tx: anchor.tx,
          ty: anchor.ty,
          floatingText: `Loaded ${res.loadedKg} kg ${varLabel}`,
        },
      });
      return true;
    },

    rakeDryingRack: (rackId) => {
      const s = get();
      const res = rakeDryingRackState(extractSim(s), rackId);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot rake right now' });
        return false;
      }
      audioEngine.playRake();
      const anchor = resolveRackAnchorTile(s, rackId);
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: 'Raked Cherries! ★ Evenly-Cured (+8% Roaster Sweet-Spot)',
        lastActionEvent: {
          id: actionSeq++,
          kind: 'dry_rake',
          tx: anchor.tx,
          ty: anchor.ty,
          floatingText: '★ Evenly Raked!',
          floatingTone: 'gold',
        },
      });
      return true;
    },

    collectDryingRack: (rackId) => {
      const s = get();
      const res = collectDryingRackState(extractSim(s), rackId);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot collect beans' });
        return false;
      }
      if (res.evenlyDried) {
        audioEngine.playSpecialtyChime();
      } else {
        audioEngine.playHarvest();
      }
      const anchor = resolveRackAnchorTile(s, rackId);
      const meta = autoPersist(res.nextState);
      const varPrefix = res.varietal === 'arabica' ? '' : `${VARIETAL_CONFIG[res.varietal].shortName} `;
      const starPrefix = res.evenlyDried ? '★ ' : '';
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Collected ${starPrefix}+${res.collectedKg} kg ${varPrefix}Green Beans!`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'dry_collect',
          tx: anchor.tx,
          ty: anchor.ty,
          floatingText: `${starPrefix}+${res.collectedKg} kg ${varPrefix}Green`,
          floatingTone: res.evenlyDried ? 'gold' : 'default',
        },
      });
      return true;
    },

    brewCup: (preferredItemId) => {
      const s = get();
      const res = brewCoffeeState(extractSim(s), preferredItemId);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: 'Need 1 kg Roasted Coffee to brew!' });
        return false;
      }
      audioEngine.playBrew();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        sleepModalOpen: false,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Brewed Fresh Coffee! +${res.energyRestored} Energy · +25% Speed (2h)`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'brew_cup',
          tx: landmarks.cabinPorch.tx,
          ty: landmarks.cabinPorch.ty,
          floatingText: `+${res.energyRestored} Energy · Speed Up!`,
        },
      });
      return true;
    },

    useToolAt: (
      tx: number,
      ty: number,
      facing: FacingDir = 'down',
      playerTile?: { tx: number; ty: number }
    ) => {
      const s = get();
      const result = executeEquippedSlotAt(extractSim(s), tx, ty, facing, playerTile);
      const event: ActionEvent = {
        id: actionSeq++,
        kind: result.kind,
        tx: result.tx,
        ty: result.ty,
        floatingText: result.floatingText,
      };

      if (result.openSleepModal) {
        set({ sleepModalOpen: true, lastActionEvent: event });
        return result;
      }
      if (result.openDryingRackId) {
        set({ activeDryingRackId: result.openDryingRackId, lastActionEvent: event });
        return result;
      }
      if (result.openRoasterModal) {
        set({ roasterModalOpen: true, lastActionEvent: event });
        return result;
      }
      if (result.openCityModal) {
        set({ cityModalOpen: true, lastActionEvent: event });
        return result;
      }
      if (result.openChestId) {
        set({ activeChestId: result.openChestId, lastActionEvent: event });
        return result;
      }

      if (result.changed) {
        const nextTime = Math.min(23 * 60 + 50, result.nextState.timeMinutes + 5);
        const nextBuff = Math.max(0, result.nextState.caffeinatedMinutesRemaining - 5);
        const updated: SimulationState = {
          ...result.nextState,
          timeMinutes: nextTime,
          caffeinatedMinutesRemaining: nextBuff,
        };
        const meta = autoPersist(updated);
        set({
          ...updated,
          placementItemId: resolvePlacementForEquipped(updated),
          lastSavedMeta: meta ?? s.lastSavedMeta,
          lastActionEvent: event,
        });
      } else if (result.floatingText) {
        set({ lastActionEvent: event });
      }

      return result;
    },

    sleepNextDay: () => {
      const s = get();
      const {
        nextState,
        grownCount,
        curedBeansKg,
        dryingPausedByRain,
        nextWeather,
        seasonChanged,
        nextSeason,
      } = advanceDayState(extractSim(s));
      const meta = autoPersist(nextState, 'auto');

      audioEngine.setRainAmbient(s.gamePhase === 'playing' && nextWeather === 'rainy');

      const parts: string[] = [
        `${formatSeasonName(nextState.season)} Day ${nextState.seasonDay}`,
      ];
      if (seasonChanged) parts.push(`Welcome to ${formatSeasonName(nextSeason)}!`);
      if (nextWeather === 'rainy') parts.push('Rain watered plots!');
      else if (nextWeather === 'misty') parts.push('Misty morning');
      if (grownCount > 0) parts.push(`${grownCount} grew`);
      if (curedBeansKg > 0) parts.push(`${curedBeansKg} kg cured!`);
      else if (dryingPausedByRain) parts.push('Drying paused in rain');

      set({
        ...nextState,
        sleepModalOpen: false,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        saveToastMessage: 'Farm Saved ✓',
        lastActionEvent: {
          id: actionSeq++,
          kind: 'cabin_door',
          tx: landmarks.cabinPorch.tx,
          ty: landmarks.cabinPorch.ty,
          floatingText: parts.join(' · '),
          floatingTone: seasonChanged ? 'gold' : 'default',
        },
      });
    },

    selectTool: (index: number) => {
      get().selectHotbarCol(index);
    },

    setSeedVarietal: (varietal: VarietalId) => {
      const s = get();
      const targetItem: ItemId =
        varietal === 'geisha'
          ? 'geisha_seeds'
          : varietal === 'bourbon'
            ? 'bourbon_seeds'
            : 'arabica_seeds';
      const idx = s.backpackSlots.findIndex((sl) => sl && sl.itemId === targetItem && sl.qty > 0);
      if (idx >= 0) {
        const row = Math.floor(idx / HOTBAR_SLOTS);
        const col = idx % HOTBAR_SLOTS;
        const nextSim: SimulationState = {
          ...extractSim(s),
          activeHotbarRow: row,
          activeHotbarCol: col,
          activeSeedVarietal: varietal,
          activeToolIndex: 4,
        };
        set({
          activeHotbarRow: row,
          activeHotbarCol: col,
          activeSeedVarietal: varietal,
          activeToolIndex: 4,
          placementItemId: null,
        });
        autoPersist(nextSim);
      } else {
        set({ activeSeedVarietal: varietal });
      }
    },

    cycleSeedVarietal: () => {
      const s = get();
      const currentFlat = s.activeHotbarRow * HOTBAR_SLOTS + s.activeHotbarCol;
      const nextIdx = findNextSeedSlotIndex(s.backpackSlots, currentFlat);
      if (nextIdx === null) {
        set({ toastMessage: 'No coffee seeds in your pack · Visit City Supply' });
        return;
      }
      const nextSlot = s.backpackSlots[nextIdx]!;
      const varietal = getVarietalForSeedItem(nextSlot.itemId) ?? 'arabica';
      const row = Math.floor(nextIdx / HOTBAR_SLOTS);
      const col = nextIdx % HOTBAR_SLOTS;
      const nextSim: SimulationState = {
        ...extractSim(s),
        activeHotbarRow: row,
        activeHotbarCol: col,
        activeSeedVarietal: varietal,
        activeToolIndex: 4,
      };
      set({
        activeHotbarRow: row,
        activeHotbarCol: col,
        activeSeedVarietal: varietal,
        activeToolIndex: 4,
        placementItemId: null,
      });
      autoPersist(nextSim);
    },

    completeRoast: (
      batchKg: number,
      profile: RoastProfile,
      varietal: VarietalId = 'arabica',
      quality: RoastQuality = 'standard',
      useEvenlyDried = false
    ) => {
      const s = get();
      const { nextState, ok } = completeRoastState(
        extractSim(s),
        batchKg,
        profile,
        varietal,
        quality,
        useEvenlyDried
      );
      if (!ok) return false;
      const isSpecialty = quality === 'specialty';
      if (isSpecialty) {
        audioEngine.playSpecialtyChime();
      } else {
        audioEngine.playCoinChime();
      }
      const label = profile[0].toUpperCase() + profile.slice(1);
      const varPrefix = varietal === 'arabica' ? '' : `${VARIETAL_CONFIG[varietal].shortName} `;
      const meta = autoPersist(nextState);
      set({
        ...nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: isSpecialty
          ? `★ Specialty! +${batchKg} kg ${varPrefix}${label} Roast (+40% Value)`
          : `Roasted +${batchKg} kg ${varPrefix}${label} Roast!`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'roast_complete',
          tx: landmarks.roasterAnchor.tx,
          ty: landmarks.roasterAnchor.ty,
          floatingText: isSpecialty
            ? `★ Specialty! +${batchKg} kg`
            : `+${batchKg} kg ${varPrefix}${label}`,
          floatingTone: isSpecialty ? 'gold' : 'default',
        },
      });
      return true;
    },

    fulfillOrder: (orderId: string, options?: VarietalId | FulfillOrderOptions) => {
      const s = get();
      const res = fulfillOrderState(extractSim(s), orderId, options);
      if (!res.ok) return false;
      const meta = autoPersist(res.nextState);
      if (res.usedSpecialtyQuality) {
        audioEngine.playSpecialtyChime();
      } else {
        audioEngine.playCoinChime();
      }
      const notes: string[] = [];
      if (res.usedSpecialtyQuality) notes.push('★ Specialty +40%');
      if (res.usedSpecialtyBonus) notes.push('Varietal Bonus');
      notes.push(`+${res.reputationGained} Rep`);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Delivered to ${res.cafeName}! +${res.rewardCoins}c (${notes.join(' · ')})`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'order_delivered',
          tx: landmarks.signpostTile.tx,
          ty: landmarks.signpostTile.ty,
          floatingText: res.usedSpecialtyQuality
            ? `★ Specialty! +${res.rewardCoins}c`
            : `+${res.rewardCoins}c · +${res.reputationGained} Rep`,
          floatingTone: res.usedSpecialtyQuality ? 'gold' : 'default',
        },
      });
      return true;
    },

    buySeeds: (qty?: number, cost?: number, varietal: VarietalId = 'arabica') => {
      const s = get();
      const actualQty =
        qty ??
        (varietal === 'geisha'
          ? GEISHA_SEED_PACK_QTY
          : varietal === 'bourbon'
            ? BOURBON_SEED_PACK_QTY
            : SEED_PACK_QTY);
      const actualCost =
        cost ??
        (varietal === 'geisha'
          ? GEISHA_SEED_PACK_COST
          : varietal === 'bourbon'
            ? BOURBON_SEED_PACK_COST
            : SEED_PACK_COST);
      const res = buySeedsState(extractSim(s), actualQty, actualCost, varietal);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playCoinChime();
      const name = VARIETAL_CONFIG[varietal].name;
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Bought +${actualQty} ${name} Seeds (-${actualCost}c)`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'purchase',
          tx: landmarks.signpostTile.tx,
          ty: landmarks.signpostTile.ty,
          floatingText: `+${actualQty} ${VARIETAL_CONFIG[varietal].shortName}`,
        },
      });
      return true;
    },

    buyUpgrade: (key: UpgradeKey) => {
      const s = get();
      const res = buyUpgradeState(extractSim(s), key);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playSpecialtyChime();
      const title =
        key === 'largeDryingRack'
          ? 'Twin Drying Rack'
          : key === 'copperWateringCan'
            ? 'Copper Watering Can'
            : key === 'coveredDryingShed'
              ? 'Covered Drying Shed'
              : key === 'profilePresetsController'
                ? 'Profile Presets Controller'
                : 'Large Backpack (20 Slots · 2 Rows)';
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Upgraded: ${title}!`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'purchase',
          tx: landmarks.signpostTile.tx,
          ty: landmarks.signpostTile.ty,
          floatingText: `${title}!`,
          floatingTone: 'gold',
        },
      });
      return true;
    },

    setSleepModalOpen: (open: boolean) => set({ sleepModalOpen: open }),
    setRoasterModalOpen: (open: boolean) => set({ roasterModalOpen: open }),
    setCityModalOpen: (open: boolean) => set({ cityModalOpen: open }),
    setBackpackModalOpen: (open: boolean, tab?: BackpackTab) =>
      set((s) => ({
        backpackModalOpen: open,
        backpackTab: tab ?? s.backpackTab,
        placementItemId: open ? null : s.placementItemId,
      })),
    setBackpackTab: (tab: BackpackTab) => set({ backpackTab: tab }),

    setGamePhase: (phase: GamePhase) => {
      const s = get();
      audioEngine.setRainAmbient(phase === 'playing' && s.weather === 'rainy');
      set((cur) => ({
        gamePhase: phase,
        sleepModalOpen: phase === 'playing' ? cur.sleepModalOpen : false,
        roasterModalOpen: phase === 'playing' ? cur.roasterModalOpen : false,
        cityModalOpen: phase === 'playing' ? cur.cityModalOpen : false,
        backpackModalOpen: phase === 'playing' ? cur.backpackModalOpen : false,
        activeChestId: phase === 'playing' ? cur.activeChestId : null,
        activeDryingRackId: phase === 'playing' ? cur.activeDryingRackId : null,
        placementItemId: phase === 'playing' ? cur.placementItemId : null,
      }));
    },

    setZoom: (zoom: number) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(zoom * 100) / 100));
      set({ zoom: clamped });
    },

    adjustZoom: (delta: number) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, get().zoom + delta));
      set({ zoom: Math.round(next * 100) / 100 });
    },

    toggleMute: () => {
      const s = get();
      const nextMuted = !s.muted;
      audioEngine.setMuted(nextMuted);
      set({ muted: nextMuted });
      saveFarmToStorage(extractSim(s), {
        mode: 'auto',
        soundVolume: s.soundVolume,
        muted: nextMuted,
      });
    },

    setSoundVolume: (vol: number) => {
      const clamped = Math.max(0, Math.min(1, Math.round(vol * 100) / 100));
      const s = get();
      audioEngine.setVolume(clamped);
      const nextMuted = clamped === 0;
      audioEngine.setMuted(nextMuted);
      set({ soundVolume: clamped, muted: nextMuted });
      saveFarmToStorage(extractSim(s), {
        mode: 'auto',
        soundVolume: clamped,
        muted: nextMuted,
      });
    },

    advanceClockMinutes: (minutes: number) => {
      set((s) => ({
        timeMinutes: Math.min(23 * 60 + 50, s.timeMinutes + minutes),
        caffeinatedMinutesRemaining: Math.max(0, s.caffeinatedMinutesRemaining - minutes),
      }));
    },

    saveGameNow: (mode: 'auto' | 'manual' = 'manual') => {
      const s = get();
      const meta = autoPersist(extractSim(s), mode);
      set({
        lastSavedMeta: meta ?? s.lastSavedMeta,
        saveToastMessage: 'Farm Saved ✓',
      });
    },

    clearToast: () => set({ toastMessage: null }),
    clearSaveToast: () => set({ saveToastMessage: null }),

    getTileFlagsAt: (tx: number, ty: number) => getTileFlags(ACTIVE_MAP, tx, ty),

    resetFarm: () => {
      clearFarmStorage();
      const fresh = createFreshSimState();
      const meta = saveFarmToStorage(fresh, {
        mode: 'auto',
        soundVolume: get().soundVolume,
        muted: get().muted,
      });
      audioEngine.setRainAmbient(fresh.weather === 'rainy');
      set({
        ...fresh,
        gamePhase: 'playing',
        sleepModalOpen: false,
        roasterModalOpen: false,
        cityModalOpen: false,
        backpackModalOpen: false,
        activeChestId: null,
        activeDryingRackId: null,
        placementItemId: null,
        zoom: DEFAULT_ZOOM,
        lastActionEvent: null,
        toastMessage: null,
        saveToastMessage: 'New Farm Started',
        lastSavedMeta: meta,
      });
    },
  };
});
