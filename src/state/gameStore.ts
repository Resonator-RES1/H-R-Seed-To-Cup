import { create } from 'zustand';
import { getTuning } from '../config/tuning';
import {
  ConstructibleBuildingId,
  ESTATE_BUILDING_BLUEPRINTS,
  HIGHLAND_INGA_SAPLING_COST,
  createInitialEstateBuildingsState,
} from '../data/estateBuildings';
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
} from '../data/maps/hillsideFarm';
import { getWorldMap, getWorldTileFlags } from '../data/maps/mapRegistry';
import { MapWarp } from '../data/maps/worldMapTypes';
import { REGULARS_CATALOG, createInitialRegularsState } from '../data/regulars';
import { audioEngine } from '../engine/audioEngine';
import { AnimationTimingMode } from '../engine/steppedClock';
import { CharacterAppearance } from '../data/characterAppearance';
import {
  HAND_TOOL_SPECS,
  HIGHLAND_ORE_SHOP_COST,
  HandToolKey,
  MACHINE_STATION_SPECS,
  MachineStationKey,
  STORAGE_MEDIUM_SPECS,
  StorageUpgradeKey,
} from '../data/hardwareTiers';
import {
  ActionFeedbackKind,
  CompleteRoastOptions,
  FacingDir,
  FulfillOrderOptions,
  SimulationState,
  ToolActionResult,
  TypedStorageKey,
  advanceDayState,
  advanceFreshnessOnlyDayState,
  brewCoffeeState,
  buyHighlandOreState,
  buySeedsState,
  buyShadeTreeSaplingState,
  buyUpgradeState,
  collectDepulperSimState,
  collectDryingRackState,
  collectFermenterSimState,
  collectHullerSimState,
  commissionBuildingState,
  completeRoastState,
  craftCustomHouseBlendState,
  craftHouseBlendState,
  craftRecipeState,
  createDefaultLocations,
  createInitialBackpackSlots,
  cycleHotbarRowState,
  deliverCoffeeToRegularState,
  executeEquippedSlotAt,
  findNextSeedSlotIndex,
  fulfillOrderState,
  getEquippedSlot,
  getHotbarRowCount,
  grantAndMatureShadeTreesDevState,
  loadDryingRackState,
  loadFermenterSimState,
  placeObjectAtState,
  quickStackChestState,
  quickStackTypedStorageState,
  rakeDryingRackState,
  runDepulperSimState,
  runHullerSimState,
  setActiveMapState,
  sortChestSlotsState,
  sortTypedStorageState,
  syncDerivedInventory,
  syncSimulationDomains,
  transferStorageContainerItemState,
  unlockAllBuildingsDevState,
  unlockAllHardwareDevState,
  updateCharacterAppearanceState,
  upgradeMachineTierState,
  upgradeStorageTierState,
  upgradeToolTierState,
} from '../engine/simulation';
import { CuppingLotSelection } from '../sim/cupping';
import { TileInspectInfo } from '../sim/fieldAssist';
import { TransferSplitMode } from '../sim/globalStorage';
import { WetMillStationId } from '../sim/wetMill';
import {
  BACKPACK_BASE_CAPACITY,
  BOURBON_SEED_PACK_COST,
  BOURBON_SEED_PACK_QTY,
  DEFAULT_ZOOM,
  DryingInputKind,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  HOTBAR_SLOTS,
  MAX_ENERGY,
  MAX_WATER,
  MIN_ZOOM,
  ProcessingMethod,
  RegularId,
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
  WorldMapId,
  createEmptyDryingRack,
  createInitialTiles,
  formatSeasonName,
  generateDailyOrders,
  rollWeatherForSeason,
} from '../engine/worldConfig';
import {
  SaveMeta,
  SavedPlayerPosition,
  clearFarmStorage,
  loadFarmFromStorage,
  saveFarmToStorage,
} from './saveManager';

export type GamePhase = 'title' | 'playing' | 'paused';
export type BackpackTab = 'backpack' | 'crafting';

export const MODAL_OPEN_DEBOUNCE_MS = 150;

export function nowPerfMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function canDismissActiveModal(
  modalOpenedAtMs: number,
  nowMs: number = nowPerfMs()
): boolean {
  return nowMs - modalOpenedAtMs >= MODAL_OPEN_DEBOUNCE_MS;
}

export interface ModalLockStateSlice {
  gamePhase: GamePhase;
  sleepModalOpen: boolean;
  roasterModalOpen: boolean;
  cityModalOpen: boolean;
  marketModalOpen: boolean;
  supplyModalOpen: boolean;
  journalModalOpen: boolean;
  activeDialogueRegularId: RegularId | null;
  backpackModalOpen: boolean;
  activeChestId: string | null;
  activeDryingRackId: 'main' | string | null;
  activeWetMillStation: WetMillStationId | null;
  activeTypedStorage: TypedStorageKey | null;
  cuppingModalOpen: boolean;
  mapModalOpen: boolean;
}

/**
 * Pure check for whether a full modal / pause menu locks world movement, input, and the clock.
 * Intentionally excludes the Dev Tuning Drawer so live tuning works while walking & testing.
 */
export function isAnyFullModalOpen(s: ModalLockStateSlice): boolean {
  return (
    s.gamePhase === 'paused' ||
    s.sleepModalOpen ||
    s.roasterModalOpen ||
    s.cityModalOpen ||
    s.marketModalOpen ||
    s.supplyModalOpen ||
    s.journalModalOpen ||
    s.activeDialogueRegularId !== null ||
    s.backpackModalOpen ||
    s.activeChestId !== null ||
    s.activeDryingRackId !== null ||
    s.activeWetMillStation !== null ||
    s.activeTypedStorage !== null ||
    s.cuppingModalOpen ||
    s.mapModalOpen
  );
}

/** World clock advances only while actively exploring with no full modal open. */
export function shouldAdvanceWorldClock(s: ModalLockStateSlice): boolean {
  return s.gamePhase === 'playing' && !isAnyFullModalOpen(s);
}

let livePlayerPositionGetter: (() => SavedPlayerPosition | null) | null = null;

export function registerLivePlayerPositionGetter(
  getter: (() => SavedPlayerPosition | null) | null
): void {
  livePlayerPositionGetter = getter;
}

export function getLivePlayerPosition(): SavedPlayerPosition | null {
  return livePlayerPositionGetter ? livePlayerPositionGetter() : null;
}

export interface ActiveInspectCard {
  info: TileInspectInfo;
  screenX: number;
  screenY: number;
  source: 'hover' | 'tap';
  shownAtMs: number;
}

export interface ActionEvent {
  id: number;
  kind: ActionFeedbackKind;
  tx: number;
  ty: number;
  floatingText?: string;
  floatingTone?: 'default' | 'gold';
  clearedGrass?: boolean;
  warpTarget?: MapWarp;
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

  const locations = createDefaultLocations(tiles, []);

  return syncSimulationDomains({
    mapId: 'hillside_farm',
    activeMapId: 'hillside_farm',
    locations,
    regularsState: createInitialRegularsState(),
    buildingsState: createInitialEstateBuildingsState(),
    shadeTrees: [],
    completedBuildingsToday: [],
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
  });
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

export type DialogueSource = 'npc' | 'mailbox' | 'window';

export interface WarpSpawnDirective {
  mapId: WorldMapId;
  tx: number;
  ty: number;
  facing?: FacingDir;
  seq: number;
}

export interface GameStore extends SimulationState {
  gamePhase: GamePhase;
  hasSavedGame: boolean;
  sleepModalOpen: boolean;
  roasterModalOpen: boolean;
  cityModalOpen: boolean;
  marketModalOpen: boolean;
  supplyModalOpen: boolean;
  journalModalOpen: boolean;
  activeDialogueRegularId: RegularId | null;
  activeDialogueSource: DialogueSource;
  warpSpawnDirective: WarpSpawnDirective | null;
  backpackModalOpen: boolean;
  backpackTab: BackpackTab;
  activeChestId: string | null;
  activeDryingRackId: 'main' | string | null;
  activeWetMillStation: WetMillStationId | null;
  activeTypedStorage: TypedStorageKey | null;
  cuppingModalOpen: boolean;
  mapModalOpen: boolean;
  modalOpenedAtMs: number;
  smartTapEnabled: boolean;
  transferSplitMode: TransferSplitMode;
  activeInspectCard: ActiveInspectCard | null;
  savedPlayerPosition: SavedPlayerPosition | null;
  placementItemId: ItemId | null;
  muted: boolean;
  soundVolume: number;
  animationTimingMode: AnimationTimingMode;
  roastCompletedSeq: number;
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
  craftHouseBlend: () => boolean;
  enterPlacementMode: (itemId: ItemId) => boolean;
  cancelPlacementMode: () => void;
  placeSelectedObjectAt: (
    tx: number,
    ty: number,
    playerTile?: { tx: number; ty: number }
  ) => boolean;

  // Multi-Location Warps & Village Regulars
  warpToMap: (
    targetMap: WorldMapId,
    targetTx: number,
    targetTy: number,
    facing?: FacingDir
  ) => void;
  deliverCoffeeToRegular: (
    regularId: RegularId,
    slotIdx: number,
    worldTile?: { tx: number; ty: number }
  ) => boolean;

  // Phase 8A-1 & 8A-2 Estate Buildings, Shade Trees & Hardware Progression
  commissionBuilding: (buildingId: ConstructibleBuildingId) => boolean;
  buyShadeTreeSapling: (qty?: number) => boolean;
  buyHighlandOre: (packs?: number) => boolean;
  upgradeToolTier: (tool: HandToolKey) => boolean;
  upgradeMachineTier: (machine: MachineStationKey) => boolean;
  upgradeStorageTier: (storage: StorageUpgradeKey) => boolean;
  unlockAllBuildingsDev: () => void;
  unlockAllHardwareDev: () => void;
  advanceFreshnessDev: () => void;
  grantAndMatureShadeTreesDev: () => void;

  // Phase 8A-2 Wet Mill, Typed Storage & Cupping Table Actions
  setActiveWetMillStation: (station: WetMillStationId | null) => void;
  setActiveTypedStorage: (container: TypedStorageKey | null) => void;
  setCuppingModalOpen: (open: boolean) => void;
  runDepulper: (varietal: VarietalId, batchKg?: number) => boolean;
  collectDepulper: () => boolean;
  loadFermenter: (mode: 'washed' | 'anaerobic', varietal: VarietalId, batchKg?: number) => boolean;
  collectFermenter: () => boolean;
  runHuller: (varietal: VarietalId, batchKg?: number, processFilter?: ProcessingMethod) => boolean;
  collectHuller: () => boolean;
  transferTypedStorage: (
    containerKey: TypedStorageKey,
    direction: 'deposit' | 'withdraw',
    slotIdx: number,
    qty?: number
  ) => boolean;
  quickStackTypedStorage: (containerKey: TypedStorageKey) => boolean;
  sortTypedStorage: (containerKey: TypedStorageKey) => void;
  craftCustomHouseBlend: (selections: readonly CuppingLotSelection[], blendName: string) => boolean;

  // Storage Chest Transfer
  setActiveChestId: (chestId: string | null) => void;
  transferBackpackToChest: (chestId: string, backpackSlotIdx: number, qty?: number) => boolean;
  transferChestToBackpack: (chestId: string, chestSlotIdx: number, qty?: number) => boolean;
  quickStackChest: (chestId: string) => boolean;
  sortChest: (chestId: string) => void;

  // Drying Rack Modal Actions (Phase 5 & 8A-2 4-Process)
  setActiveDryingRackId: (rackId: 'main' | string | null) => void;
  loadDryingRack: (
    rackId: 'main' | string,
    varietal: VarietalId,
    batchKg?: number,
    inputKind?: DryingInputKind
  ) => boolean;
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
    useEvenlyDried?: boolean,
    options?: CompleteRoastOptions
  ) => boolean;
  fulfillOrder: (orderId: string, options?: VarietalId | FulfillOrderOptions) => boolean;
  buySeeds: (qty?: number, cost?: number, varietal?: VarietalId) => boolean;
  buyUpgrade: (key: UpgradeKey) => boolean;
  setCharacterAppearance: (patch: Partial<CharacterAppearance>) => void;

  // Modals, Audio, Persistence & Clock
  setSleepModalOpen: (open: boolean) => void;
  setRoasterModalOpen: (open: boolean) => void;
  setCityModalOpen: (open: boolean) => void;
  setMarketModalOpen: (open: boolean) => void;
  setSupplyModalOpen: (open: boolean) => void;
  setJournalModalOpen: (open: boolean) => void;
  setMapModalOpen: (open: boolean) => void;
  setActiveDialogueRegularId: (id: RegularId | null, source?: DialogueSource) => void;
  setBackpackModalOpen: (open: boolean, tab?: BackpackTab) => void;
  setBackpackTab: (tab: BackpackTab) => void;
  setSmartTapEnabled: (enabled: boolean) => void;
  setTransferSplitMode: (mode: TransferSplitMode) => void;
  setActiveInspectCard: (card: ActiveInspectCard | null) => void;
  clearSavedPlayerPosition: () => void;
  getTileFlagsAt: (tx: number, ty: number) => TileFlags;
  setGamePhase: (phase: GamePhase) => void;
  continueGame: () => void;
  setZoom: (zoom: number) => void;
  adjustZoom: (delta: number) => void;
  toggleMute: () => void;
  setSoundVolume: (vol: number) => void;
  setAnimationTimingMode: (mode: AnimationTimingMode) => void;
  advanceClockMinutes: (minutes: number) => void;
  saveGameNow: (mode?: 'auto' | 'manual', silent?: boolean) => void;
  clearToast: () => void;
  clearSaveToast: () => void;
  resetFarm: () => void;
}

function extractSim(s: GameStore): SimulationState {
  return syncSimulationDomains({
    mapId: s.activeMapId,
    activeMapId: s.activeMapId,
    locations: s.locations,
    regularsState: s.regularsState,
    buildingsState: s.buildingsState,
    shadeTrees: s.shadeTrees,
    completedBuildingsToday: s.completedBuildingsToday,
    spoilageMode: s.spoilageMode,
    toolTiers: s.toolTiers,
    machineTiers: s.machineTiers,
    storageTiers: s.storageTiers,
    wetMillStations: s.wetMillStations,
    storageContainers: s.storageContainers,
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
    characters: s.characters,
  });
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
const initialSim: SimulationState = syncSimulationDomains({
  ...createFreshSimState(),
  ...(loadedBundle?.sim ?? {}),
});
const ANIMATION_TIMING_STORAGE_KEY = 'hearth_roast_anim_timing_v1';
const SMART_TAP_STORAGE_KEY = 'hearth_roast_smart_tap_v1';

function loadAnimationTimingMode(): AnimationTimingMode {
  if (typeof window === 'undefined') return 'stepped';
  try {
    const raw = window.localStorage.getItem(ANIMATION_TIMING_STORAGE_KEY);
    return raw === 'smooth' ? 'smooth' : 'stepped';
  } catch {
    return 'stepped';
  }
}

function persistAnimationTimingMode(mode: AnimationTimingMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANIMATION_TIMING_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private-mode write errors
  }
}

function loadSmartTapEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SMART_TAP_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function persistSmartTapEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SMART_TAP_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode write errors
  }
}

const initialVolume = loadedBundle?.soundVolume ?? 0.75;
const initialMuted = loadedBundle?.muted ?? false;
const initialAnimationTimingMode: AnimationTimingMode = loadAnimationTimingMode();
const initialSmartTapEnabled: boolean = loadSmartTapEnabled();
audioEngine.setVolume(initialVolume);
audioEngine.setMuted(initialMuted);

export const useGameStore = create<GameStore>((set, get) => {
  const autoPersist = (sim: SimulationState, mode: 'auto' | 'manual' = 'auto') => {
    const s = get();
    const livePos = getLivePlayerPosition();
    return saveFarmToStorage(sim, {
      mode,
      soundVolume: s.soundVolume,
      muted: s.muted,
      playerPosition:
        livePos && livePos.mapId === sim.activeMapId ? livePos : undefined,
    });
  };

  return {
    ...initialSim,
    gamePhase: getInitialPhase(),
    hasSavedGame: loadedBundle !== null,
    sleepModalOpen: false,
    roasterModalOpen: false,
    cityModalOpen: false,
    marketModalOpen: false,
    supplyModalOpen: false,
    journalModalOpen: false,
    activeDialogueRegularId: null,
    activeDialogueSource: 'npc',
    warpSpawnDirective: null,
    backpackModalOpen: false,
    backpackTab: 'backpack',
    activeChestId: null,
    activeDryingRackId: null,
    activeWetMillStation: null,
    activeTypedStorage: null,
    cuppingModalOpen: false,
    mapModalOpen: false,
    modalOpenedAtMs: 0,
    smartTapEnabled: initialSmartTapEnabled,
    transferSplitMode: 'all',
    activeInspectCard: null,
    savedPlayerPosition: loadedBundle?.playerPosition ?? null,
    placementItemId: null,
    muted: initialMuted,
    soundVolume: initialVolume,
    animationTimingMode: initialAnimationTimingMode,
    roastCompletedSeq: 0,
    zoom: DEFAULT_ZOOM,
    lastActionEvent: null,
    toastMessage: null,
    saveToastMessage: null,
    lastSavedMeta: loadedBundle?.meta ?? null,

    addItem: (itemId: ItemId, qty: number, meta?: ItemStackMeta) => {
      const s = get();
      const res = addItemToSlots(s.backpackSlots, itemId, qty, meta);
      if (res.added <= 0) return false;
      const nextSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: res.slots,
        inventory: syncDerivedInventory(res.slots, s.inventory.upgrades),
      });
      const saveMeta = autoPersist(nextSim);
      set({
        ...nextSim,
        lastSavedMeta: saveMeta ?? s.lastSavedMeta,
      });
      return res.overflow === 0;
    },

    removeItem: (itemId: ItemId, qty: number, metaFilter?: ItemStackMeta) => {
      const s = get();
      const res = removeItemFromSlots(s.backpackSlots, itemId, qty, metaFilter);
      if (!res.ok) return false;
      const nextSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: res.slots,
        inventory: syncDerivedInventory(res.slots, s.inventory.upgrades),
      });
      const saveMeta = autoPersist(nextSim);
      set({
        ...nextSim,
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
      const draftSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: sorted,
        inventory: syncDerivedInventory(sorted, s.inventory.upgrades),
      });
      const nextSim = syncSimulationDomains({
        ...draftSim,
        activeToolIndex: resolveLegacyToolIndex(draftSim),
      });
      autoPersist(nextSim);
      set({
        ...nextSim,
        placementItemId: resolvePlacementForEquipped(nextSim),
      });
    },

    toggleLockHotbarOnSort: () => {
      const s = get();
      const nextLock = !s.lockHotbarOnSort;
      const nextSim = syncSimulationDomains({ ...extractSim(s), lockHotbarOnSort: nextLock });
      autoPersist(nextSim);
      set({ ...nextSim });
    },

    swapBackpackSlots: (fromIdx: number, toIdx: number) => {
      const s = get();
      const nextSlots = swapOrMergeSlots(s.backpackSlots, fromIdx, toIdx);
      const draftSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: nextSlots,
        inventory: syncDerivedInventory(nextSlots, s.inventory.upgrades),
      });
      const equipped = getEquippedSlot(draftSim);
      const seedVar = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
      const nextSim = syncSimulationDomains({
        ...draftSim,
        activeSeedVarietal: seedVar ?? draftSim.activeSeedVarietal,
        activeToolIndex: resolveLegacyToolIndex(draftSim),
      });
      autoPersist(nextSim);
      set({
        ...nextSim,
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
      const nextSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: res.slots,
        inventory: syncDerivedInventory(res.slots, s.inventory.upgrades),
      });
      autoPersist(nextSim);
      set({ ...nextSim });
      return true;
    },

    selectHotbarCol: (colIndex: number) => {
      if (colIndex < 0 || colIndex >= HOTBAR_SLOTS) return;
      const s = get();
      const draftSim = syncSimulationDomains({
        ...extractSim(s),
        activeHotbarCol: colIndex,
      });
      const equipped = getEquippedSlot(draftSim);
      const seedVar = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
      const nextSim = syncSimulationDomains({
        ...draftSim,
        activeSeedVarietal: seedVar ?? draftSim.activeSeedVarietal,
        activeToolIndex: resolveLegacyToolIndex(draftSim),
      });
      const nextPlacement = resolvePlacementForEquipped(nextSim);
      set({
        ...nextSim,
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
      const nextSim = syncSimulationDomains({
        ...res.nextState,
        activeToolIndex: resolveLegacyToolIndex(res.nextState),
      });
      const nextPlacement = resolvePlacementForEquipped(nextSim);
      audioEngine.playStep();
      autoPersist(nextSim);
      set({
        ...nextSim,
        placementItemId: nextPlacement,
      });
    },

    setActiveHotbarRow: (rowIndex: number) => {
      const s = get();
      const rowCount = getHotbarRowCount(s.backpackCapacity);
      const clamped = Math.max(0, Math.min(rowCount - 1, Math.floor(rowIndex)));
      if (clamped === s.activeHotbarRow) return;
      const draftSim = syncSimulationDomains({
        ...extractSim(s),
        activeHotbarRow: clamped,
      });
      const equipped = getEquippedSlot(draftSim);
      const seedVar = equipped ? getVarietalForSeedItem(equipped.itemId) : null;
      const nextSim = syncSimulationDomains({
        ...draftSim,
        activeSeedVarietal: seedVar ?? draftSim.activeSeedVarietal,
        activeToolIndex: resolveLegacyToolIndex(draftSim),
      });
      const nextPlacement = resolvePlacementForEquipped(nextSim);
      audioEngine.playStep();
      autoPersist(nextSim);
      set({
        ...nextSim,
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

    craftHouseBlend: () => {
      const s = get();
      const res = craftHouseBlendState(extractSim(s));
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Need 2 kg Roasted Coffee to blend' });
        return false;
      }
      if (res.isSpecialty) {
        audioEngine.playSpecialtyChime();
      } else {
        audioEngine.playCraft();
      }
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: res.isSpecialty
          ? 'Crafted ★ Specialty Highland House Blend (2 kg)!'
          : 'Crafted Highland House Blend (2 kg)!',
      });
      return true;
    },

    warpToMap: (
      targetMap: WorldMapId,
      targetTx: number,
      targetTy: number,
      facing?: FacingDir
    ) => {
      const s = get();
      const nextSim = setActiveMapState(extractSim(s), targetMap);
      const meta = autoPersist(nextSim);
      const mapName = getWorldMap(targetMap).name;
      set({
        ...nextSim,
        placementItemId: null,
        sleepModalOpen: false,
        roasterModalOpen: false,
        cityModalOpen: false,
        marketModalOpen: false,
        supplyModalOpen: false,
        journalModalOpen: false,
        activeDialogueRegularId: null,
        activeChestId: null,
        activeDryingRackId: null,
        activeWetMillStation: null,
        activeTypedStorage: null,
        cuppingModalOpen: false,
        mapModalOpen: false,
        activeInspectCard: null,
        savedPlayerPosition: null,
        backpackModalOpen: false,
        warpSpawnDirective: {
          mapId: targetMap,
          tx: targetTx,
          ty: targetTy,
          facing,
          seq: actionSeq++,
        },
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Arrived at ${mapName}`,
      });
    },

    commissionBuilding: (buildingId: ConstructibleBuildingId) => {
      const s = get();
      const res = commissionBuildingState(extractSim(s), buildingId);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playSpecialtyChime();
      const bp = ESTATE_BUILDING_BLUEPRINTS[buildingId];
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Commissioned ${bp.name}! Ready in ${bp.buildDays} days on the West Terrace.`,
      });
      return true;
    },

    buyShadeTreeSapling: (qty = 1) => {
      const s = get();
      const res = buyShadeTreeSaplingState(extractSim(s), qty);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playCoinChime();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Bought +${qty} Highland Inga Sapling (-${qty * HIGHLAND_INGA_SAPLING_COST}c)`,
      });
      return true;
    },

    buyHighlandOre: (packs = 1) => {
      const s = get();
      const res = buyHighlandOreState(extractSim(s), packs);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playCoinChime();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Bought +${res.qty} Highland Ore (-${packs * HIGHLAND_ORE_SHOP_COST}c)`,
      });
      return true;
    },

    upgradeToolTier: (tool: HandToolKey) => {
      const s = get();
      const res = upgradeToolTierState(extractSim(s), tool);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playSpecialtyChime();
      const spec = HAND_TOOL_SPECS[tool].find((x) => x.tier === res.newTier);
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Upgraded Tool: ${spec?.name ?? tool}!`,
      });
      return true;
    },

    upgradeMachineTier: (machine: MachineStationKey) => {
      const s = get();
      const res = upgradeMachineTierState(extractSim(s), machine);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playSpecialtyChime();
      const spec = MACHINE_STATION_SPECS[machine].find((x) => x.tier === res.newTier);
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Installed: ${spec?.name ?? machine}!`,
      });
      return true;
    },

    upgradeStorageTier: (storage: StorageUpgradeKey) => {
      const s = get();
      const res = upgradeStorageTierState(extractSim(s), storage);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playSpecialtyChime();
      const spec = STORAGE_MEDIUM_SPECS[storage].find((x) => x.tier === res.newTier);
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Upgraded Storage: ${spec?.name ?? storage}!`,
      });
      return true;
    },

    unlockAllBuildingsDev: () => {
      const s = get();
      const nextSim = unlockAllBuildingsDevState(extractSim(s));
      const meta = autoPersist(nextSim);
      audioEngine.playSpecialtyChime();
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: 'DEV: All West Terrace buildings unlocked!',
      });
    },

    unlockAllHardwareDev: () => {
      const s = get();
      const nextSim = unlockAllHardwareDevState(extractSim(s));
      const meta = autoPersist(nextSim);
      audioEngine.playSpecialtyChime();
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: 'DEV: All Tools, Wet Mill, Roaster, Cupping & Storage maxed!',
      });
    },

    advanceFreshnessDev: () => {
      const s = get();
      const res = advanceFreshnessOnlyDayState(extractSim(s));
      const meta = autoPersist(res.nextState);
      audioEngine.playUiClick();
      const extras: string[] = [];
      if (res.becameBarrelAgedCount > 0) extras.push(`${res.becameBarrelAgedCount} Barrel-Aged!`);
      if (res.enteredPeakRestedCount > 0) extras.push(`${res.enteredPeakRestedCount} Peak Rested!`);
      if (res.anaerobicOverFermented) extras.push('Anaerobic Over-Fermented!');
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `DEV: Freshness +1 Day${extras.length ? ` · ${extras.join(' · ')}` : ''}`,
      });
    },

    grantAndMatureShadeTreesDev: () => {
      const s = get();
      const nextSim = grantAndMatureShadeTreesDevState(extractSim(s));
      const meta = autoPersist(nextSim);
      audioEngine.playHarvest();
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: 'DEV: Granted 3 Inga Saplings & matured all shade trees!',
      });
    },

    setActiveWetMillStation: (station) =>
      set((cur) => ({
        activeWetMillStation: station,
        activeTypedStorage: station ? null : cur.activeTypedStorage,
        cuppingModalOpen: station ? false : cur.cuppingModalOpen,
        mapModalOpen: station ? false : cur.mapModalOpen,
        activeInspectCard: station ? null : cur.activeInspectCard,
        modalOpenedAtMs: station && !cur.activeWetMillStation ? nowPerfMs() : cur.modalOpenedAtMs,
      })),

    setActiveTypedStorage: (container) =>
      set((cur) => ({
        activeTypedStorage: container,
        activeWetMillStation: container ? null : cur.activeWetMillStation,
        cuppingModalOpen: container ? false : cur.cuppingModalOpen,
        mapModalOpen: container ? false : cur.mapModalOpen,
        activeInspectCard: container ? null : cur.activeInspectCard,
        modalOpenedAtMs: container && !cur.activeTypedStorage ? nowPerfMs() : cur.modalOpenedAtMs,
      })),

    setCuppingModalOpen: (open) =>
      set((cur) => ({
        cuppingModalOpen: open,
        activeWetMillStation: open ? null : cur.activeWetMillStation,
        activeTypedStorage: open ? null : cur.activeTypedStorage,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.cuppingModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),

    runDepulper: (varietal, batchKg) => {
      const s = get();
      const res = runDepulperSimState(extractSim(s), varietal, batchKg);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot depulp cherries' });
        return false;
      }
      audioEngine.playCraft();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Depulped ${res.batchKg} kg ${VARIETAL_CONFIG[varietal].shortName} — ready to collect!`,
      });
      return true;
    },

    collectDepulper: () => {
      const s = get();
      const res = collectDepulperSimState(extractSim(s));
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Nothing to collect' });
        return false;
      }
      audioEngine.playHarvest();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Collected +${res.collectedKg} kg Pulped Beans (dry for Honey, or wash for Washed!)`,
      });
      return true;
    },

    loadFermenter: (mode, varietal, batchKg) => {
      const s = get();
      const res = loadFermenterSimState(extractSim(s), mode, varietal, batchKg);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot load fermenter' });
        return false;
      }
      audioEngine.playPlace();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage:
          mode === 'anaerobic'
            ? `Sealed ${res.batchKg} kg in Anaerobic Tank (Pull Day 2–3 for ★ Exotic Micro-Lot!)`
            : `Loaded ${res.batchKg} kg into Wash Tank (ready tomorrow!)`,
      });
      return true;
    },

    collectFermenter: () => {
      const s = get();
      const res = collectFermenterSimState(extractSim(s));
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Fermentation still in progress' });
        return false;
      }
      if (res.exoticMicroLot) audioEngine.playSpecialtyChime();
      else audioEngine.playHarvest();
      const meta = autoPersist(res.nextState);
      const tag = res.exoticMicroLot
        ? ' ★ Exotic Micro-Lot (+35%)!'
        : res.overFermented
          ? ' (Over-Fermented -1 Grade)'
          : '';
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Collected +${res.collectedKg} kg ${res.mode === 'anaerobic' ? 'Anaerobic' : 'Washed'} Lot${tag}`,
      });
      return true;
    },

    runHuller: (varietal, batchKg, processFilter) => {
      const s = get();
      const res = runHullerSimState(extractSim(s), varietal, batchKg, processFilter);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot hull parchment' });
        return false;
      }
      audioEngine.playCraft();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Hulled ${res.batchKg} kg Parchment — Green Beans ready to collect!`,
      });
      return true;
    },

    collectHuller: () => {
      const s = get();
      const res = collectHullerSimState(extractSim(s));
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Nothing ready in Huller' });
        return false;
      }
      audioEngine.playSpecialtyChime();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Collected +${res.collectedKg} kg ${res.processMethod.toUpperCase()} Green Beans!`,
      });
      return true;
    },

    transferTypedStorage: (containerKey, direction, slotIdx, qty) => {
      const s = get();
      const res = transferStorageContainerItemState(
        extractSim(s),
        containerKey,
        direction,
        slotIdx,
        qty
      );
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      audioEngine.playUiClick();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
      return true;
    },

    quickStackTypedStorage: (containerKey) => {
      const s = get();
      const res = quickStackTypedStorageState(extractSim(s), containerKey);
      if (res.movedUnits <= 0) {
        audioEngine.playError();
        set({ toastMessage: 'No matching lots to quick-stack' });
        return false;
      }
      audioEngine.playPlace();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Quick-stacked ${res.movedUnits} item${res.movedUnits === 1 ? '' : 's'} into storage`,
      });
      return true;
    },

    sortTypedStorage: (containerKey) => {
      const s = get();
      const nextSim = sortTypedStorageState(extractSim(s), containerKey);
      audioEngine.playUiClick();
      const meta = autoPersist(nextSim);
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
    },

    craftCustomHouseBlend: (selections, blendName) => {
      const s = get();
      const res = craftCustomHouseBlendState(extractSim(s), selections, blendName);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      if (res.grade === 'specialty') audioEngine.playSpecialtyChime();
      else audioEngine.playCraft();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Sealed "${res.blendName}" (${res.totalKg} kg · ${res.grade.toUpperCase()})!`,
      });
      return true;
    },

    deliverCoffeeToRegular: (
      regularId: RegularId,
      slotIdx: number,
      worldTile?: { tx: number; ty: number }
    ) => {
      const s = get();
      const res = deliverCoffeeToRegularState(extractSim(s), regularId, slotIdx);
      if (!res.ok) {
        audioEngine.playError();
        if (res.reason) set({ toastMessage: res.reason });
        return false;
      }
      const def = REGULARS_CATALOG[regularId];
      const isFav = Boolean(res.match?.isFavorite);
      if (isFav || res.match?.isSpecialty) {
        audioEngine.playSpecialtyChime();
      } else {
        audioEngine.playCoinChime();
      }
      const meta = autoPersist(res.nextState);
      const tx = worldTile?.tx ?? def.morningStop.tx;
      const ty = worldTile?.ty ?? def.morningStop.ty;
      const heartGain = res.friendshipAfter > res.friendshipBefore ? ' · ♥ +1' : '';
      const favPrefix = isFav ? '★ Favorite! ' : '';
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `${favPrefix}Delivered to ${def.name}! +${res.coinsEarned}c${heartGain} · +${res.reputationGained} Rep`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'regular_delivery',
          tx,
          ty,
          floatingText: `+${res.coinsEarned}c${heartGain}`,
          floatingTone: isFav ? 'gold' : 'default',
        },
      });
      return true;
    },

    enterPlacementMode: (itemId: ItemId) => {
      const s = get();
      if (s.activeMapId !== 'hillside_farm' && s.activeMapId !== 'processing_terrace') {
        audioEngine.playError();
        set({
          toastMessage: 'Placeable items can only be placed on Hillside Farm or Processing Terrace',
        });
        return false;
      }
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
        marketModalOpen: false,
        supplyModalOpen: false,
        journalModalOpen: false,
        mapModalOpen: false,
        activeInspectCard: null,
        activeDialogueRegularId: null,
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
      set((cur) => ({
        activeChestId: chestId,
        activeDryingRackId: chestId ? null : cur.activeDryingRackId,
        backpackModalOpen: chestId ? false : cur.backpackModalOpen,
        mapModalOpen: chestId ? false : cur.mapModalOpen,
        activeInspectCard: chestId ? null : cur.activeInspectCard,
        modalOpenedAtMs: chestId && !cur.activeChestId ? nowPerfMs() : cur.modalOpenedAtMs,
      })),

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
      const nextSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: res.fromSlots,
        inventory: syncDerivedInventory(res.fromSlots, s.inventory.upgrades),
        chests: { ...s.chests, [chestId]: res.toSlots },
      });
      const meta = autoPersist(nextSim);
      set({
        ...nextSim,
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
      const nextSim = syncSimulationDomains({
        ...extractSim(s),
        backpackSlots: res.toSlots,
        inventory: syncDerivedInventory(res.toSlots, s.inventory.upgrades),
        chests: { ...s.chests, [chestId]: res.fromSlots },
      });
      const meta = autoPersist(nextSim);
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
      return true;
    },

    quickStackChest: (chestId) => {
      const s = get();
      const res = quickStackChestState(extractSim(s), chestId);
      if (res.movedUnits <= 0) {
        audioEngine.playError();
        set({ toastMessage: 'No matching items to quick-stack' });
        return false;
      }
      audioEngine.playPlace();
      const meta = autoPersist(res.nextState);
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Quick-stacked ${res.movedUnits} item${res.movedUnits === 1 ? '' : 's'} into chest`,
      });
      return true;
    },

    sortChest: (chestId) => {
      const s = get();
      const nextSim = sortChestSlotsState(extractSim(s), chestId);
      audioEngine.playUiClick();
      const meta = autoPersist(nextSim);
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
    },

    setActiveDryingRackId: (rackId) =>
      set((cur) => ({
        activeDryingRackId: rackId,
        activeChestId: rackId ? null : cur.activeChestId,
        backpackModalOpen: rackId ? false : cur.backpackModalOpen,
        mapModalOpen: rackId ? false : cur.mapModalOpen,
        activeInspectCard: rackId ? null : cur.activeInspectCard,
        modalOpenedAtMs: rackId && !cur.activeDryingRackId ? nowPerfMs() : cur.modalOpenedAtMs,
      })),

    loadDryingRack: (rackId, varietal, batchKg, inputKind: DryingInputKind = 'cherries') => {
      const s = get();
      const res = loadDryingRackState(extractSim(s), rackId, varietal, batchKg, inputKind);
      if (!res.ok) {
        audioEngine.playError();
        set({ toastMessage: res.reason ?? 'Cannot load drying bed' });
        return false;
      }
      audioEngine.playPlace();
      const anchor = resolveRackAnchorTile(s, rackId);
      const meta = autoPersist(res.nextState);
      const varLabel = VARIETAL_CONFIG[varietal].shortName;
      const procTag =
        inputKind === 'pulped'
          ? 'Honey'
          : inputKind === 'washed'
            ? 'Washed'
            : inputKind === 'fermented'
              ? 'Anaerobic'
              : 'Natural';
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Loaded ${res.loadedKg} kg ${varLabel} [${procTag}] (${res.daysRequired}d cure)`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'dry_load',
          tx: anchor.tx,
          ty: anchor.ty,
          floatingText: `Loaded ${res.loadedKg} kg ${procTag}`,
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
        toastMessage:
          res.rakeTier >= 2
            ? 'Brass Aerator Rake! ★ +12% Roaster Sweet-Spot & Faster Cure'
            : 'Raked Bed! ★ Evenly-Cured (+8% Roaster Sweet-Spot)',
        lastActionEvent: {
          id: actionSeq++,
          kind: 'dry_rake',
          tx: anchor.tx,
          ty: anchor.ty,
          floatingText: res.rakeTier >= 2 ? '★ Brass Aerated!' : '★ Evenly Raked!',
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
      const isParchment = res.outputItemId.startsWith('parchment_');
      const itemLabel = isParchment ? 'Dried Parchment (Hull next!)' : 'Green Beans';
      set({
        ...res.nextState,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: `Collected ${starPrefix}+${res.collectedKg} kg ${varPrefix}${itemLabel}!`,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'dry_collect',
          tx: anchor.tx,
          ty: anchor.ty,
          floatingText: `${starPrefix}+${res.collectedKg} kg ${isParchment ? 'Parchment' : 'Green'}`,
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
        clearedGrass: result.clearedGrass,
        warpTarget: result.warpTarget,
      };

      if (result.warpTarget) {
        set({ lastActionEvent: event });
        return result;
      }
      if (result.openJournalModal) {
        set({
          journalModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openSleepModal) {
        set({
          sleepModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openDryingRackId) {
        set({
          activeDryingRackId: result.openDryingRackId,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openRoasterModal) {
        set({
          roasterModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openMarketModal) {
        set({
          marketModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openSupplyModal) {
        set({
          supplyModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openDialogueRegularId) {
        set({
          activeDialogueRegularId: result.openDialogueRegularId,
          activeDialogueSource: result.openDialogueSource ?? 'npc',
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openCityModal) {
        set({
          marketModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openChestId) {
        set({
          activeChestId: result.openChestId,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openWetMillStation) {
        set({
          activeWetMillStation: result.openWetMillStation,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openStorageModal) {
        set({
          activeTypedStorage: result.openStorageModal,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }
      if (result.openCuppingModal) {
        set({
          cuppingModalOpen: true,
          activeInspectCard: null,
          modalOpenedAtMs: nowPerfMs(),
          lastActionEvent: event,
        });
        return result;
      }

      if (result.changed) {
        if (result.kind === 'untill') {
          audioEngine.playUntillPat();
        }
        const timeDelta = result.kind === 'untill' ? 0 : 5;
        const nextTime = Math.min(23 * 60 + 50, result.nextState.timeMinutes + timeDelta);
        const nextBuff = Math.max(0, result.nextState.caffeinatedMinutesRemaining - timeDelta);
        const updated = syncSimulationDomains({
          ...result.nextState,
          timeMinutes: nextTime,
          caffeinatedMinutesRemaining: nextBuff,
        });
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
        completedBuildings,
      } = advanceDayState(extractSim(s), undefined, { wakeMapId: 'cabin_interior' });
      const meta = autoPersist(nextState, 'auto');

      audioEngine.setRainAmbient(s.gamePhase === 'playing' && nextWeather === 'rainy');

      const cabinMap = getWorldMap('cabin_interior');
      const wakeTile = cabinMap.wakeSpawnTile ?? { tx: 3, ty: 3 };

      const parts: string[] = [
        `${formatSeasonName(nextState.season)} Day ${nextState.seasonDay}`,
      ];
      if (seasonChanged) parts.push(`Welcome to ${formatSeasonName(nextSeason)}!`);
      if (completedBuildings.length > 0) {
        const names = completedBuildings.map((id) => ESTATE_BUILDING_BLUEPRINTS[id].name).join(', ');
        parts.push(`Construction Complete: ${names}!`);
      }
      if (nextWeather === 'rainy') parts.push('Rain watered outdoor plots!');
      else if (nextWeather === 'misty') parts.push('Misty morning');
      if (grownCount > 0) parts.push(`${grownCount} grew`);
      if (curedBeansKg > 0) parts.push(`${curedBeansKg} kg cured!`);
      else if (dryingPausedByRain) parts.push('Drying paused in rain');

      const completionToast =
        completedBuildings.length > 0
          ? `★ Construction Complete: ${completedBuildings
              .map((id) => ESTATE_BUILDING_BLUEPRINTS[id].name)
              .join(', ')} ready on the West Terrace!`
          : null;

      set({
        ...nextState,
        sleepModalOpen: false,
        marketModalOpen: false,
        supplyModalOpen: false,
        journalModalOpen: false,
        mapModalOpen: false,
        activeInspectCard: null,
        savedPlayerPosition: null,
        activeDialogueRegularId: null,
        warpSpawnDirective: {
          mapId: 'cabin_interior',
          tx: wakeTile.tx,
          ty: wakeTile.ty,
          facing: 'down',
          seq: actionSeq++,
        },
        lastSavedMeta: meta ?? s.lastSavedMeta,
        saveToastMessage: 'Game Saved',
        toastMessage: completionToast ?? s.toastMessage,
        lastActionEvent: {
          id: actionSeq++,
          kind: 'cabin_door',
          tx: wakeTile.tx,
          ty: wakeTile.ty,
          floatingText: parts.join(' · '),
          floatingTone: seasonChanged || completedBuildings.length > 0 ? 'gold' : 'default',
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
        const nextSim = syncSimulationDomains({
          ...extractSim(s),
          activeHotbarRow: row,
          activeHotbarCol: col,
          activeSeedVarietal: varietal,
          activeToolIndex: 4,
        });
        set({
          ...nextSim,
          placementItemId: null,
        });
        autoPersist(nextSim);
      } else {
        const nextSim = syncSimulationDomains({
          ...extractSim(s),
          activeSeedVarietal: varietal,
        });
        set({ ...nextSim });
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
      const nextSim = syncSimulationDomains({
        ...extractSim(s),
        activeHotbarRow: row,
        activeHotbarCol: col,
        activeSeedVarietal: varietal,
        activeToolIndex: 4,
      });
      set({
        ...nextSim,
        placementItemId: null,
      });
      autoPersist(nextSim);
    },

    completeRoast: (
      batchKg: number,
      profile: RoastProfile,
      varietal: VarietalId = 'arabica',
      quality: RoastQuality = 'standard',
      useEvenlyDried = false,
      options?: CompleteRoastOptions
    ) => {
      const s = get();
      const { nextState, ok } = completeRoastState(
        extractSim(s),
        batchKg,
        profile,
        varietal,
        quality,
        useEvenlyDried,
        options
      );
      if (!ok) return false;
      const isSpecialty = quality === 'specialty' || options?.grade === 'specialty';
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
        roastCompletedSeq: s.roastCompletedSeq + 1,
        lastSavedMeta: meta ?? s.lastSavedMeta,
        toastMessage: isSpecialty
          ? `★ Specialty! +${batchKg} kg ${varPrefix}${label} Roast (Rest 1d for Peak!)`
          : `Roasted +${batchKg} kg ${varPrefix}${label} Roast (Rest 1d for Peak!)`,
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

    setCharacterAppearance: (patch: Partial<CharacterAppearance>) => {
      const s = get();
      const nextSim = updateCharacterAppearanceState(extractSim(s), patch);
      const meta = autoPersist(nextSim);
      set({
        ...nextSim,
        lastSavedMeta: meta ?? s.lastSavedMeta,
      });
    },

    setSleepModalOpen: (open: boolean) =>
      set((cur) => ({
        sleepModalOpen: open,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.sleepModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setRoasterModalOpen: (open: boolean) =>
      set((cur) => ({
        roasterModalOpen: open,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.roasterModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setCityModalOpen: (open: boolean) =>
      set((cur) => ({
        cityModalOpen: open,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.cityModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setMarketModalOpen: (open: boolean) =>
      set((cur) => ({
        marketModalOpen: open,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.marketModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setSupplyModalOpen: (open: boolean) =>
      set((cur) => ({
        supplyModalOpen: open,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.supplyModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setJournalModalOpen: (open: boolean) =>
      set((cur) => ({
        journalModalOpen: open,
        mapModalOpen: open ? false : cur.mapModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.journalModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setMapModalOpen: (open: boolean) =>
      set((cur) => ({
        mapModalOpen: open,
        sleepModalOpen: open ? false : cur.sleepModalOpen,
        roasterModalOpen: open ? false : cur.roasterModalOpen,
        cityModalOpen: open ? false : cur.cityModalOpen,
        marketModalOpen: open ? false : cur.marketModalOpen,
        supplyModalOpen: open ? false : cur.supplyModalOpen,
        journalModalOpen: open ? false : cur.journalModalOpen,
        activeDialogueRegularId: open ? null : cur.activeDialogueRegularId,
        backpackModalOpen: open ? false : cur.backpackModalOpen,
        activeChestId: open ? null : cur.activeChestId,
        activeDryingRackId: open ? null : cur.activeDryingRackId,
        activeWetMillStation: open ? null : cur.activeWetMillStation,
        activeTypedStorage: open ? null : cur.activeTypedStorage,
        cuppingModalOpen: open ? false : cur.cuppingModalOpen,
        activeInspectCard: open ? null : cur.activeInspectCard,
        modalOpenedAtMs: open && !cur.mapModalOpen ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setActiveDialogueRegularId: (id: RegularId | null, source: DialogueSource = 'npc') =>
      set((cur) => ({
        activeDialogueRegularId: id,
        activeDialogueSource: source,
        mapModalOpen: id ? false : cur.mapModalOpen,
        activeInspectCard: id ? null : cur.activeInspectCard,
        modalOpenedAtMs: id && !cur.activeDialogueRegularId ? nowPerfMs() : cur.modalOpenedAtMs,
      })),
    setBackpackModalOpen: (open: boolean, tab?: BackpackTab) =>
      set((s) => ({
        backpackModalOpen: open,
        backpackTab: tab ?? s.backpackTab,
        placementItemId: open ? null : s.placementItemId,
        mapModalOpen: open ? false : s.mapModalOpen,
        activeInspectCard: open ? null : s.activeInspectCard,
        modalOpenedAtMs: open && !s.backpackModalOpen ? nowPerfMs() : s.modalOpenedAtMs,
      })),
    setBackpackTab: (tab: BackpackTab) => set({ backpackTab: tab }),

    setSmartTapEnabled: (enabled: boolean) => {
      audioEngine.playUiClick();
      persistSmartTapEnabled(enabled);
      set({ smartTapEnabled: enabled });
    },

    setTransferSplitMode: (mode: TransferSplitMode) => {
      audioEngine.playUiClick();
      set({ transferSplitMode: mode });
    },

    setActiveInspectCard: (card: ActiveInspectCard | null) => set({ activeInspectCard: card }),

    clearSavedPlayerPosition: () => set({ savedPlayerPosition: null }),

    setGamePhase: (phase: GamePhase) => {
      const s = get();
      audioEngine.setRainAmbient(phase === 'playing' && s.weather === 'rainy');
      set((cur) => ({
        gamePhase: phase,
        sleepModalOpen: phase === 'playing' ? cur.sleepModalOpen : false,
        roasterModalOpen: phase === 'playing' ? cur.roasterModalOpen : false,
        cityModalOpen: phase === 'playing' ? cur.cityModalOpen : false,
        marketModalOpen: phase === 'playing' ? cur.marketModalOpen : false,
        supplyModalOpen: phase === 'playing' ? cur.supplyModalOpen : false,
        journalModalOpen: phase === 'playing' ? cur.journalModalOpen : false,
        activeDialogueRegularId: phase === 'playing' ? cur.activeDialogueRegularId : null,
        backpackModalOpen: phase === 'playing' ? cur.backpackModalOpen : false,
        activeChestId: phase === 'playing' ? cur.activeChestId : null,
        activeDryingRackId: phase === 'playing' ? cur.activeDryingRackId : null,
        activeWetMillStation: phase === 'playing' ? cur.activeWetMillStation : null,
        activeTypedStorage: phase === 'playing' ? cur.activeTypedStorage : null,
        cuppingModalOpen: phase === 'playing' ? cur.cuppingModalOpen : false,
        mapModalOpen: phase === 'playing' ? cur.mapModalOpen : false,
        activeInspectCard: phase === 'playing' ? cur.activeInspectCard : null,
        placementItemId: phase === 'playing' ? cur.placementItemId : null,
        modalOpenedAtMs: phase === 'paused' && cur.gamePhase !== 'paused' ? nowPerfMs() : cur.modalOpenedAtMs,
      }));
    },

    continueGame: () => {
      const s = get();
      audioEngine.playUiClick();
      audioEngine.setRainAmbient(s.weather === 'rainy');
      set({
        gamePhase: 'playing',
        sleepModalOpen: false,
        roasterModalOpen: false,
        cityModalOpen: false,
        marketModalOpen: false,
        supplyModalOpen: false,
        journalModalOpen: false,
        activeDialogueRegularId: null,
        backpackModalOpen: false,
        activeChestId: null,
        activeDryingRackId: null,
        activeWetMillStation: null,
        activeTypedStorage: null,
        cuppingModalOpen: false,
        mapModalOpen: false,
        activeInspectCard: null,
        placementItemId: null,
      });
    },

    setZoom: (zoom: number) => {
      const maxZoom = getTuning().maxZoom;
      const clamped = Math.max(MIN_ZOOM, Math.min(maxZoom, Math.round(zoom * 100) / 100));
      set({ zoom: clamped });
    },

    adjustZoom: (delta: number) => {
      const maxZoom = getTuning().maxZoom;
      const next = Math.max(MIN_ZOOM, Math.min(maxZoom, get().zoom + delta));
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
        playerPosition: getLivePlayerPosition() ?? undefined,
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
        playerPosition: getLivePlayerPosition() ?? undefined,
      });
    },

    setAnimationTimingMode: (mode: AnimationTimingMode) => {
      audioEngine.playUiClick();
      persistAnimationTimingMode(mode);
      set({ animationTimingMode: mode });
    },

    advanceClockMinutes: (minutes: number) => {
      set((s) => {
        if (!shouldAdvanceWorldClock(s)) return s;
        const nextBuff = Math.max(0, s.caffeinatedMinutesRemaining - minutes);
        return {
          timeMinutes: Math.min(23 * 60 + 50, s.timeMinutes + minutes),
          caffeinatedMinutesRemaining: nextBuff,
          characters: {
            ...s.characters,
            caffeinatedMinutesRemaining: nextBuff,
          },
        };
      });
    },

    saveGameNow: (mode: 'auto' | 'manual' = 'manual', silent = false) => {
      const s = get();
      const meta = autoPersist(extractSim(s), mode);
      set({
        lastSavedMeta: meta ?? s.lastSavedMeta,
        hasSavedGame: meta !== null || s.hasSavedGame,
        saveToastMessage: silent ? s.saveToastMessage : 'Game Saved',
      });
    },

    clearToast: () => set({ toastMessage: null }),
    clearSaveToast: () => set({ saveToastMessage: null }),

    getTileFlagsAt: (tx: number, ty: number) =>
      getWorldTileFlags(getWorldMap(get().activeMapId), tx, ty),

    resetFarm: () => {
      clearFarmStorage();
      const fresh = createFreshSimState();
      const meta = saveFarmToStorage(fresh, {
        mode: 'auto',
        soundVolume: get().soundVolume,
        muted: get().muted,
      });
      audioEngine.playUiClick();
      audioEngine.setRainAmbient(fresh.weather === 'rainy');
      set({
        ...fresh,
        gamePhase: 'playing',
        hasSavedGame: meta !== null,
        sleepModalOpen: false,
        roasterModalOpen: false,
        cityModalOpen: false,
        marketModalOpen: false,
        supplyModalOpen: false,
        journalModalOpen: false,
        mapModalOpen: false,
        activeInspectCard: null,
        savedPlayerPosition: null,
        activeDialogueRegularId: null,
        warpSpawnDirective: {
          mapId: 'hillside_farm',
          tx: landmarks.spawnTile.tx,
          ty: landmarks.spawnTile.ty,
          seq: actionSeq++,
        },
        backpackModalOpen: false,
        activeChestId: null,
        activeDryingRackId: null,
        activeWetMillStation: null,
        activeTypedStorage: null,
        cuppingModalOpen: false,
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
