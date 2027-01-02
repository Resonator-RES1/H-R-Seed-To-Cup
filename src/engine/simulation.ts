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
  ROASTED_ITEM_IDS,
  addItemToSlots,
  canFitItemInSlots,
  createEmptySlots,
  deriveInventoryFromSlots,
  getCherryItemId,
  getGreenBeansItemId,
  getRoastedItemId,
  getSeedItemId,
  getSlotItemCount,
  getToolKindForItem,
  getVarietalForSeedItem,
  isPlaceableItem,
  isRoastedCoffeeItem,
  isSeedItem,
  removeItemFromSlots,
  resizeSlots,
} from '../data/items';
import {
  buildTilesFromWorldMap,
  findBuildingAt,
  findMailboxAt,
  getWorldMap,
  getWorldTileFlags,
  isWorldMapId,
} from '../data/maps/mapRegistry';
import {
  REGULAR_IDS,
  RegularCoffeeMatchResult,
  createInitialRegularsState,
  evaluateRegularCoffeeMatch,
} from '../data/regulars';
import { tileCenterToWorld, worldToTile } from './coords';
import { createStateRng, RngFn } from './prng';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  BOURBON_SEED_PACK_COST,
  BOURBON_SEED_PACK_QTY,
  BOURBON_SPECIALTY_BONUS,
  BREW_ENERGY_RESTORE,
  CAFFEINATED_DURATION_MINUTES,
  CHEST_CAPACITY,
  COPPER_MAX_WATER,
  CafeOrder,
  CropStage,
  DAYS_PER_SEASON,
  DRYING_DAYS_REQUIRED,
  DRYING_RACK_CAPACITY,
  DryingRackState,
  FarmUpgrades,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  HOTBAR_SLOTS,
  LARGE_DRYING_RACK_CAPACITY,
  MAX_ENERGY,
  MAX_WATER,
  PlacedObject,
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

/** Domain 1: Machines — drying racks, storage chests & placed processing units. */
export interface MachinesDomainState {
  dryingRack: DryingRackState;
  extraDryingRacks: Record<string, DryingRackState>;
  chests: Record<string, InventorySlot[]>;
  placedMachines: PlacedObject[];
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

/** Domain 4: Structures — map footprint, placed stone paths & farm upgrades. */
export interface StructuresDomainState {
  mapId: string;
  placedPaths: PlacedObject[];
  upgrades: FarmUpgrades;
}

/** Domain 5: Characters — player stamina, watering can, loadout & plain-JSON modular appearance. */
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
}

export function createDefaultLocations(
  farmTiles?: TileData[][],
  farmPlacedObjects?: PlacedObject[]
): WorldLocationsMap {
  return {
    hillside_farm: {
      tiles: farmTiles ?? buildTilesFromWorldMap(getWorldMap('hillside_farm')),
      placedObjects: farmPlacedObjects ?? [],
    },
    highland_town: {
      tiles: buildTilesFromWorldMap(getWorldMap('highland_town')),
      placedObjects: [],
    },
  };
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

/** Builds the five canonical domain blocks from a simulation state snapshot. */
export function buildSimulationDomains(
  state: Omit<
    SimulationState,
    keyof SimulationDomains | 'activeMapId' | 'locations' | 'regularsState'
  > &
    Partial<SimulationDomains> & {
      activeMapId?: WorldMapId;
      locations?: WorldLocationsMap;
      regularsState?: Record<RegularId, RegularProgressState>;
    }
): SimulationDomains {
  const farmPlaced =
    state.locations?.hillside_farm?.placedObjects ?? state.placedObjects;
  const placedMachines = farmPlaced.filter(
    (o) => o.kind === 'extra_drying_rack' || o.kind === 'storage_chest'
  );
  const placedPaths = farmPlaced.filter((o) => o.kind === 'stone_path');
  const appearance = state.characters?.appearance
    ? sanitizeCharacterAppearance(state.characters.appearance)
    : cloneCharacterAppearance(DEFAULT_CHARACTER_APPEARANCE);

  return {
    machines: {
      dryingRack: state.dryingRack,
      extraDryingRacks: state.extraDryingRacks,
      chests: state.chests,
      placedMachines,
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
      appearance,
    },
  };
}

/** Synchronizes all five nested domain sub-objects & multi-location maps onto a SimulationState snapshot. */
export function syncSimulationDomains(
  state: Omit<
    SimulationState,
    keyof SimulationDomains | 'activeMapId' | 'locations' | 'regularsState'
  > &
    Partial<SimulationDomains> & {
      activeMapId?: WorldMapId;
      locations?: WorldLocationsMap;
      regularsState?: Record<RegularId, RegularProgressState>;
    }
): SimulationState {
  const activeMapId: WorldMapId = isWorldMapId(state.activeMapId)
    ? state.activeMapId
    : isWorldMapId(state.mapId)
      ? state.mapId
      : 'hillside_farm';

  const baseLocations: WorldLocationsMap = state.locations
    ? {
        hillside_farm: state.locations.hillside_farm,
        highland_town: state.locations.highland_town,
      }
    : createDefaultLocations(
        activeMapId === 'hillside_farm' ? state.tiles : undefined,
        activeMapId === 'hillside_farm' ? state.placedObjects : undefined
      );

  // Keep active location synced with top-level `tiles` and `placedObjects`
  baseLocations[activeMapId] = {
    tiles: state.tiles,
    placedObjects: state.placedObjects,
  };

  const regularsState = sanitizeRegularsState(state.regularsState);
  const domains = buildSimulationDomains({
    ...state,
    activeMapId,
    locations: baseLocations,
    regularsState,
  });

  return {
    ...state,
    mapId: activeMapId,
    activeMapId,
    locations: baseLocations,
    regularsState,
    ...domains,
  };
}

/** Pure transition switching active location while preserving per-location tiles & placed objects. */
export function setActiveMapState(
  state: SimulationState,
  targetMapId: WorldMapId
): SimulationState {
  const currentMapId = state.activeMapId ?? 'hillside_farm';
  const nextLocations: WorldLocationsMap = {
    hillside_farm: state.locations?.hillside_farm ?? {
      tiles:
        currentMapId === 'hillside_farm'
          ? state.tiles
          : buildTilesFromWorldMap(getWorldMap('hillside_farm')),
      placedObjects: currentMapId === 'hillside_farm' ? state.placedObjects : [],
    },
    highland_town: state.locations?.highland_town ?? {
      tiles:
        currentMapId === 'highland_town'
          ? state.tiles
          : buildTilesFromWorldMap(getWorldMap('highland_town')),
      placedObjects: currentMapId === 'highland_town' ? state.placedObjects : [],
    },
  };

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
  openDialogueRegularId?: RegularId;
  openDialogueSource?: 'npc' | 'mailbox' | 'window';
  openChestId?: string;
  openDryingRackId?: 'main' | string;
}

export type FacingDir = 'down' | 'up' | 'left' | 'right';

export const STRIDE_FREQ = 0.088; // radians per world unit moved (~1.1 full cycles per tile)
export const FACING_DEADZONE = 0.08;
export const FACING_HYSTERESIS = 1.22; // new axis must exceed current axis by 22% to switch
export const MOVE_BLEND_IN_RATE = 15;
export const MOVE_BLEND_OUT_RATE = 12;

export interface FarmerLocomotionState {
  facing: FacingDir;
  walkPhase: number;
  moveBlend: number;
}

export function createFarmerLocomotionState(facing: FacingDir = 'down'): FarmerLocomotionState {
  return { facing, walkPhase: 0, moveBlend: 0 };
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
 * Advances distance-driven walkPhase and exponentially damps moveBlend (0..1)
 * in-place so the game loop allocates zero heap objects per tick.
 * Returns true when a foot crosses a ground-strike half-stride (for step foley).
 */
export function stepFarmerLocomotion(
  state: FarmerLocomotionState,
  vx: number,
  vy: number,
  actualSpeed: number,
  dt: number
): boolean {
  state.facing = resolveFacingDirection(vx, vy, state.facing);

  const safeDt = Math.max(0, dt);
  const moving = actualSpeed > 2;
  const targetBlend = moving ? 1 : 0;
  const rate = moving ? MOVE_BLEND_IN_RATE : MOVE_BLEND_OUT_RATE;
  state.moveBlend += (targetBlend - state.moveBlend) * (1 - Math.exp(-rate * safeDt));
  if (!moving && state.moveBlend < 0.002) {
    state.moveBlend = 0;
  } else if (moving && state.moveBlend > 0.998) {
    state.moveBlend = 1;
  }

  let stepped = false;
  if (moving && safeDt > 0) {
    const prevHalfStep = Math.floor(state.walkPhase / Math.PI);
    const nextPhase = state.walkPhase + actualSpeed * safeDt * STRIDE_FREQ;
    const nextHalfStep = Math.floor(nextPhase / Math.PI);
    stepped = nextHalfStep !== prevHalfStep;
    const twoPi = Math.PI * 2;
    state.walkPhase = nextPhase >= twoPi * 512 ? nextPhase % twoPi : nextPhase;
  }

  return stepped;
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
  placedObjects?: readonly PlacedObject[]
): boolean {
  if (!isInBounds(tx, ty, tiles)) return false;
  const tile = tiles[ty][tx];
  if (
    tile.terrain === 'water' ||
    tile.terrain === 'waterfall' ||
    tile.terrain === 'terrace_wall'
  ) {
    return false;
  }
  if (tile.prop !== 'none') return false;
  if (tile.clutter === 'boulder' || tile.clutter === 'log') return false;
  const placed = findPlacedObjectAt(placedObjects, tx, ty);
  if (placed && placed.kind !== 'stone_path') return false;
  return true;
}

export function isWaterSource(tiles: TileData[][], tx: number, ty: number): boolean {
  if (!isInBounds(tx, ty, tiles)) return false;
  const t = tiles[ty][tx].terrain;
  return t === 'water' || t === 'waterfall';
}

export function isAdjacentToWater(tiles: TileData[][], tx: number, ty: number): boolean {
  const dirs = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  return dirs.some(([dx, dy]) => isWaterSource(tiles, tx + dx, ty + dy));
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

export function getDryingRackCapacity(upgrades: FarmUpgrades): number {
  return upgrades.largeDryingRack ? LARGE_DRYING_RACK_CAPACITY : DRYING_RACK_CAPACITY;
}

export function getDryingDurationDays(season: SeasonType, weather: WeatherType): number {
  return season === 'summer' && weather === 'sunny' ? 1 : DRYING_DAYS_REQUIRED;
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

// ── Phase 5 Dedicated Drying Rack Actions ────────────────────────────────────

/**
 * Loads harvested cherries of the chosen varietal and batch size into a Drying Rack.
 * Summer Sunny weather cures in 1 day; all other conditions cure in 2 days.
 */
export function loadDryingRackState(
  state: SimulationState,
  rackId: 'main' | string,
  varietal: VarietalId,
  requestedKg?: number
): { nextState: SimulationState; ok: boolean; loadedKg: number; daysRequired: number; reason?: string } {
  const rack = getDryingRackById(state, rackId);
  if (!rack) return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Rack not found' };
  if (rack.status !== 'empty') {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Rack is already occupied' };
  }

  const cherryItemId = getCherryItemId(varietal);
  const available = getSlotItemCount(state.backpackSlots, cherryItemId);
  if (available <= 0) {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'No cherries of this varietal' };
  }

  const capacity = getDryingRackCapacity(state.inventory.upgrades);
  const targetKg = requestedKg !== undefined ? Math.min(requestedKg, capacity) : capacity;
  const loadKg = Math.min(available, Math.max(1, Math.floor(targetKg)));
  if (loadKg <= 0) {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Invalid batch size' };
  }

  const rem = removeItemFromSlots(state.backpackSlots, cherryItemId, loadKg);
  if (!rem.ok) {
    return { nextState: state, ok: false, loadedKg: 0, daysRequired: 0, reason: 'Insufficient cherries' };
  }

  const daysRequired = getDryingDurationDays(state.season, state.weather);
  const nextRack: DryingRackState = {
    status: 'drying',
    batchKg: loadKg,
    varietal,
    daysRemaining: daysRequired,
    totalDays: daysRequired,
    evenlyDried: false,
    rakedToday: false,
  };

  return {
    ok: true,
    loadedKg: loadKg,
    daysRequired,
    nextState: setDryingRackById(state, rackId, nextRack, rem.slots),
  };
}

/**
 * Rakes drying cherries once per day (-2 Energy) to tag the batch as `evenlyDried`,
 * widening the Drum Roaster's golden Specialty Sweet-Spot by +8%.
 */
export function rakeDryingRackState(
  state: SimulationState,
  rackId: 'main' | string
): { nextState: SimulationState; ok: boolean; reason?: string } {
  const rack = getDryingRackById(state, rackId);
  if (!rack || rack.status !== 'drying') {
    return { nextState: state, ok: false, reason: 'Rack is not drying' };
  }
  if (rack.rakedToday) {
    return { nextState: state, ok: false, reason: 'Already raked today' };
  }
  if (state.energy < RAKE_ENERGY_COST) {
    return { nextState: state, ok: false, reason: 'Not enough Energy (need 2)' };
  }

  const nextRack: DryingRackState = {
    ...rack,
    evenlyDried: true,
    rakedToday: true,
  };

  return {
    ok: true,
    nextState: setDryingRackById(state, rackId, nextRack, state.backpackSlots, {
      energy: Math.max(0, state.energy - RAKE_ENERGY_COST),
    }),
  };
}

/**
 * Collects cured Green Beans from a Ready Drying Rack into the Backpack,
 * preserving the `evenlyDried` tag when cherries were raked during drying.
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
      reason: 'Beans are not ready yet',
    };
  }

  const greenId = getGreenBeansItemId(rack.varietal);
  const meta = rack.evenlyDried ? { evenlyDried: true } : undefined;
  if (!canFitItemInSlots(state.backpackSlots, greenId, rack.batchKg, meta)) {
    return {
      nextState: state,
      ok: false,
      collectedKg: 0,
      varietal: rack.varietal,
      evenlyDried: rack.evenlyDried,
      reason: 'Backpack Full!',
    };
  }

  const addRes = addItemToSlots(state.backpackSlots, greenId, rack.batchKg, meta);
  return {
    ok: true,
    collectedKg: rack.batchKg,
    varietal: rack.varietal,
    evenlyDried: rack.evenlyDried,
    nextState: setDryingRackById(state, rackId, createEmptyDryingRack(), addRes.slots),
  };
}

/**
 * Validates whether a crafted placeable (`storage_chest`, `extra_drying_rack`, `stone_path`)
 * can be placed with its top-left anchor at `(tx, ty)`.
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

  if ((state.activeMapId ?? 'hillside_farm') !== 'hillside_farm') return false;
  const activeMap = getWorldMap(state.activeMapId ?? 'hillside_farm');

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
        tile.terrain === 'terrace_stairs'
      ) {
        return false;
      }
      if (tile.prop !== 'none') return false;
      if (tile.clutter !== 'none') return false;
      if (tile.soil !== 'none' || tile.cropStage !== null) return false;

      if (!spec.walkable && playerTile && playerTile.tx === cx && playerTile.ty === cy) {
        return false;
      }

      const existing = findPlacedObjectAt(state.placedObjects, cx, cy);
      if (existing) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Places a crafted object onto the farm, consuming 1 item from `backpackSlots`.
 */
export function placeObjectAtState(
  state: SimulationState,
  itemId: ItemId,
  tx: number,
  ty: number,
  playerTile?: { tx: number; ty: number },
  customId?: string
): { nextState: SimulationState; ok: boolean; placed?: PlacedObject; reason?: string } {
  const spec = ITEM_REGISTRY[itemId]?.placeable;
  if (!spec) return { nextState: state, ok: false, reason: 'Item is not placeable' };

  if (!canPlaceObjectAt(state, itemId, tx, ty, playerTile)) {
    return { nextState: state, ok: false, reason: 'Blocked tile' };
  }

  const rem = removeItemFromSlots(state.backpackSlots, itemId, 1);
  if (!rem.ok) return { nextState: state, ok: false, reason: 'None left in Backpack' };

  const id = customId ?? `${spec.kind}_${tx}_${ty}_${state.placedObjects.length + 1}`;
  const placed: PlacedObject = {
    id,
    kind: spec.kind,
    tx,
    ty,
    width: spec.width,
    height: spec.height,
  };

  const nextChests =
    spec.kind === 'storage_chest'
      ? { ...state.chests, [id]: createEmptySlots(CHEST_CAPACITY) }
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
 * Crafts one recipe from `CRAFTING_RECIPES` consuming materials from `backpackSlots`
 * and placing the crafted item(s) directly into `backpackSlots`.
 */
export function craftRecipeState(
  state: SimulationState,
  recipeId: 'storage_chest' | 'extra_drying_rack' | 'stone_path'
): { nextState: SimulationState; ok: boolean; reason?: string; outputQty?: number } {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { nextState: state, ok: false, reason: 'Unknown recipe' };

  for (const ing of recipe.ingredients) {
    if (getSlotItemCount(state.backpackSlots, ing.itemId) < ing.qty) {
      return { nextState: state, ok: false, reason: 'Insufficient materials' };
    }
  }

  let workingSlots = state.backpackSlots.map((s) => (s ? { ...s } : null));
  for (const ing of recipe.ingredients) {
    const rem = removeItemFromSlots(workingSlots, ing.itemId, ing.qty);
    if (!rem.ok) return { nextState: state, ok: false, reason: 'Insufficient materials' };
    workingSlots = rem.slots;
  }

  if (!canFitItemInSlots(workingSlots, recipe.outputItemId, recipe.outputQty)) {
    return { nextState: state, ok: false, reason: 'Backpack Full!' };
  }

  const added = addItemToSlots(workingSlots, recipe.outputItemId, recipe.outputQty);
  return {
    ok: true,
    outputQty: recipe.outputQty,
    nextState: withUpdatedSlots(state, added.slots),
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

  // --- BUILT-IN INTERACTIVE STRUCTURES (work regardless of active hotbar item) ---
  if (tile.prop === 'cabin_door' || tile.prop === 'cabin') {
    if (tile.prop === 'cabin_door') {
      return {
        nextState: state,
        changed: false,
        kind: 'cabin_door',
        tx,
        ty,
        openSleepModal: true,
      };
    }
    return {
      nextState: state,
      changed: false,
      kind: 'prop_info',
      floatingText: 'Use Cabin Door to Brew or Sleep',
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

  const activeMap = getWorldMap(state.activeMapId ?? 'hillside_farm');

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

  // Watering can refill at stream costs 0 energy
  if (
    toolKind === 'watering_can' &&
    (isWaterSource(state.tiles, tx, ty) || tile.terrain === 'bridge')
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

  switch (toolKind) {
    case 'pickaxe': {
      if (tile.clutter !== 'boulder') {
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
      const addRes = addItemToSlots(state.backpackSlots, 'stone', 2);
      const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, { clutter: 'none' });
      return {
        nextState: withUpdatedSlots(state, addRes.slots, {
          energy: Math.max(0, state.energy - energyCost),
          tiles,
        }),
        changed: true,
        kind: 'clear_boulder',
        floatingText: '+2 Stone',
        tx,
        ty,
      };
    }

    case 'hoe': {
      const canDig = tileFlags.diggable && tile.plantable && !placedObj;
      if (!canDig || tile.clutter !== 'none' || tile.soil !== 'none') {
        return { nextState: state, changed: false, kind: 'noop', tx, ty };
      }
      const initialSoil = state.weather === 'rainy' ? ('wet' as const) : ('dry' as const);
      const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, { soil: initialSoil });
      return {
        nextState: syncSimulationDomains({
          ...state,
          energy: Math.max(0, state.energy - energyCost),
          tiles,
        }),
        changed: true,
        kind: 'till',
        floatingText: initialSoil === 'wet' ? 'Tilled (Rain-Wet!)' : 'Soil Tilled',
        tx,
        ty,
      };
    }

    case 'watering_can': {
      if (tile.soil === 'none') {
        if (isAdjacentToWater(state.tiles, tx, ty) && state.waterLevel < state.maxWaterLevel) {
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

      const candidateCoords = state.inventory.upgrades.copperWateringCan
        ? getCopperWaterTargets(tx, ty, facing, state.tiles)
        : [{ tx, ty }];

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
      const varietal: VarietalId = tile.varietal ?? 'arabica';
      const itemId = getCherryItemId(varietal);
      if (!canFitItemInSlots(state.backpackSlots, itemId, 2)) {
        return {
          nextState: state,
          changed: false,
          kind: 'error',
          floatingText: 'Backpack Full!',
          tx,
          ty,
        };
      }
      const addRes = addItemToSlots(state.backpackSlots, itemId, 2);
      const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, {
        cropStage: 2,
        growthDays: 0,
        isRegrowing: true,
      });
      const harvestLabel =
        varietal === 'geisha'
          ? '+2 kg Pearl Cherries'
          : varietal === 'bourbon'
            ? '+2 kg Golden Cherries'
            : '+2 kg Red Cherries';
      return {
        nextState: withUpdatedSlots(state, addRes.slots, { tiles }),
        changed: true,
        kind: 'harvest',
        floatingText: harvestLabel,
        tx,
        ty,
      };
    }

    case 'shears': {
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
  ty: number
): ToolActionResult {
  const tile = state.tiles[ty][tx];
  if (tile.soil === 'none' || tile.cropStage !== null || tile.clutter !== 'none') {
    return { nextState: state, changed: false, kind: 'noop', tx, ty };
  }
  const seedItemId = getSeedItemId(varietal);
  const stock = getSlotItemCount(state.backpackSlots, seedItemId);
  if (stock <= 0) {
    return {
      nextState: state,
      changed: false,
      kind: 'error',
      floatingText: `No ${VARIETAL_CONFIG[varietal].shortName} Seeds · Visit City`,
      tx,
      ty,
    };
  }
  const remRes = removeItemFromSlots(state.backpackSlots, seedItemId, 1);
  const tiles = cloneTilesWithUpdate(state.tiles, tx, ty, {
    cropStage: 0,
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
    floatingText: `Planted ${VARIETAL_CONFIG[varietal].shortName}`,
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
  playerTile?: { tx: number; ty: number }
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
    const def = ITEM_REGISTRY[equipped.itemId];
    return executeCoreToolKindAt(state, toolKind, def.energyCost ?? 0, tx, ty, facing);
  }

  const seedVarietal = getVarietalForSeedItem(equipped.itemId);
  if (seedVarietal) {
    return executePlantSeedAt(state, seedVarietal, tx, ty);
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

export function completeRoastState(
  state: SimulationState,
  batchKg: number,
  profile: RoastProfile,
  varietal: VarietalId = 'arabica',
  quality: RoastQuality = 'standard',
  useEvenlyDried = false
): { nextState: SimulationState; ok: boolean; usedEvenlyDried: boolean } {
  const greenId = getGreenBeansItemId(varietal);
  const roastId = getRoastedItemId(varietal, profile);
  const available = getSlotItemCount(state.backpackSlots, greenId);
  if (batchKg <= 0 || available < batchKg) {
    return { nextState: state, ok: false, usedEvenlyDried: false };
  }

  let workingSlots = state.backpackSlots;
  let remainingToTake = batchKg;
  let consumedEvenly = false;

  // If the roaster used the Evenly-Cured bonus, consume evenly-dried beans first
  if (useEvenlyDried) {
    const evenlyAvail = getSlotItemCount(workingSlots, greenId, { evenlyDried: true });
    if (evenlyAvail > 0) {
      const takeEvenly = Math.min(remainingToTake, evenlyAvail);
      const remEvenly = removeItemFromSlots(workingSlots, greenId, takeEvenly, { evenlyDried: true });
      if (remEvenly.ok) {
        workingSlots = remEvenly.slots;
        remainingToTake -= takeEvenly;
        consumedEvenly = true;
      }
    }
  }

  if (remainingToTake > 0) {
    const remRest = removeItemFromSlots(workingSlots, greenId, remainingToTake);
    if (!remRest.ok) return { nextState: state, ok: false, usedEvenlyDried: false };
    workingSlots = remRest.slots;
  }

  const outMeta = quality === 'specialty' ? { quality: 'specialty' as const } : undefined;
  if (!canFitItemInSlots(workingSlots, roastId, batchKg, outMeta)) {
    return { nextState: state, ok: false, usedEvenlyDried: false };
  }
  const add = addItemToSlots(workingSlots, roastId, batchKg, outMeta);

  return {
    ok: true,
    usedEvenlyDried: consumedEvenly,
    nextState: withUpdatedSlots(state, add.slots),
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
  const payout = Math.round(order.rewardCoins * varietalUpgradeMult * qualityMult);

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
  const nextMaxWater = nextUpgrades.copperWateringCan ? COPPER_MAX_WATER : MAX_WATER;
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

/** Domain Processor (Crops): Advances watered crop stages & resets morning soil moisture on canonical tiles. */
export function advanceCropsDay(
  tiles: TileData[][],
  nextWeather: WeatherType
): { nextTiles: TileData[][]; grownCount: number } {
  let grownCount = 0;
  const nextTiles = tiles.map((row) =>
    row.map((tile) => {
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

      const morningSoil = nextWeather === 'rainy' ? ('wet' as const) : ('dry' as const);

      return {
        ...tile,
        soil: morningSoil,
        cropStage: nextStage,
        growthDays: nextGrowthDays,
        isRegrowing: nextIsRegrowing,
      };
    })
  );

  return { nextTiles, grownCount };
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
  const mainRackRes = advanceSingleDryingRack(
    machines.dryingRack,
    todaySeason,
    todayWeather,
    coveredDryingShed
  );
  let curedBeansKg = mainRackRes.curedKg;
  let dryingPausedByRain = mainRackRes.pausedByRain;

  const nextExtraRacks: Record<string, DryingRackState> = {};
  for (const [id, rack] of Object.entries(machines.extraDryingRacks)) {
    const rRes = advanceSingleDryingRack(rack, todaySeason, todayWeather, coveredDryingShed);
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
  const nextMaxWater = upgrades.copperWateringCan ? COPPER_MAX_WATER : MAX_WATER;
  return {
    ...characters,
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    maxWaterLevel: nextMaxWater,
    caffeinatedMinutesRemaining: 0,
    appearance: sanitizeCharacterAppearance(characters.appearance),
  };
}

export function advanceDayState(
  state: SimulationState,
  rng?: RngFn
): {
  nextState: SimulationState;
  grownCount: number;
  curedBeansKg: number;
  dryingPausedByRain: boolean;
  nextWeather: WeatherType;
  seasonChanged: boolean;
  nextSeason: SeasonType;
} {
  const nextDay = state.day + 1;
  const currentDomains = buildSimulationDomains(state);

  const { nextEnvironment, seasonChanged } = advanceEnvironmentDay(
    currentDomains.environment,
    'hillside_farm',
    nextDay,
    rng
  );

  // Always advance crops on the canonical Hillside Farm map regardless of current location
  const activeMapId = state.activeMapId ?? 'hillside_farm';
  const farmTilesSource =
    activeMapId === 'hillside_farm'
      ? state.tiles
      : state.locations?.hillside_farm?.tiles ??
        buildTilesFromWorldMap(getWorldMap('hillside_farm'));
  const farmPlacedSource =
    activeMapId === 'hillside_farm'
      ? state.placedObjects
      : state.locations?.hillside_farm?.placedObjects ?? [];
  const townLocation =
    activeMapId === 'highland_town'
      ? { tiles: state.tiles, placedObjects: state.placedObjects }
      : state.locations?.highland_town ?? {
          tiles: buildTilesFromWorldMap(getWorldMap('highland_town')),
          placedObjects: [],
        };

  const { nextTiles: nextFarmTiles, grownCount } = advanceCropsDay(
    farmTilesSource,
    nextEnvironment.weather
  );
  const { nextMachines, curedBeansKg, dryingPausedByRain } = advanceMachinesDay(
    currentDomains.machines,
    currentDomains.environment.season,
    currentDomains.environment.weather,
    state.inventory.upgrades.coveredDryingShed
  );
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

  // Guardrail #3: Day rollover / pass-out always wakes the player back on Hillside Farm
  const nextLocations: WorldLocationsMap = {
    hillside_farm: {
      tiles: nextFarmTiles,
      placedObjects: farmPlacedSource,
    },
    highland_town: townLocation,
  };

  return {
    grownCount,
    curedBeansKg,
    dryingPausedByRain,
    nextWeather: nextEnvironment.weather,
    seasonChanged,
    nextSeason: nextEnvironment.season,
    nextState: syncSimulationDomains({
      ...state,
      mapId: 'hillside_farm',
      activeMapId: 'hillside_farm',
      locations: nextLocations,
      regularsState: nextRegularsState,
      day: nextDay,
      season: nextEnvironment.season,
      seasonDay: nextEnvironment.seasonDay,
      timeMinutes: START_TIME_MINUTES,
      weather: nextEnvironment.weather,
      tomorrowWeather: nextEnvironment.tomorrowWeather,
      energy: nextCharacters.energy,
      maxEnergy: nextCharacters.maxEnergy,
      maxWaterLevel: nextCharacters.maxWaterLevel,
      dryingRack: nextMachines.dryingRack,
      extraDryingRacks: nextMachines.extraDryingRacks,
      caffeinatedMinutesRemaining: nextCharacters.caffeinatedMinutesRemaining,
      orders: generateDailyOrders(nextDay, state.reputation),
      tiles: nextFarmTiles,
      placedObjects: farmPlacedSource,
      machines: nextMachines,
      environment: nextEnvironment,
      characters: nextCharacters,
    }),
  };
}

/**
 * Axis-aligned bounding-box (AABB) tile collision solver (respects placed chests & racks).
 */
export function resolveMovement(
  tiles: TileData[][],
  x: number,
  y: number,
  dx: number,
  dy: number,
  halfWidth = 16,
  halfHeight = 14,
  placedObjects?: readonly PlacedObject[]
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
        if (!isTileWalkable(tiles, tx, ty, placedObjects)) return false;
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
 * Deterministic BFS grid pathfinder for click/tap-to-walk (respects placed chests & racks).
 */
export function findTilePath(
  tiles: TileData[][],
  startTx: number,
  startTy: number,
  goalTx: number,
  goalTy: number,
  stopAdjacent = false,
  placedObjects?: readonly PlacedObject[]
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
      if (!isTileWalkable(tiles, ntx, nty, placedObjects)) continue;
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
