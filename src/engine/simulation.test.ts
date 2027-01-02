import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASSET_CATALOG,
  ASSET_DOMAINS,
  getAssetCatalogEntry,
  getAssetsByDomain,
  getCharacterPartEntries,
  listDomainSummary,
} from '../data/assetCatalog';
import {
  CHARACTER_COLOR_PRESETS,
  DEFAULT_CHARACTER_APPEARANCE,
  appearanceEquals,
  deriveBlushHex,
  derivePartPalette,
  sanitizeCharacterAppearance,
} from '../data/characterAppearance';
import {
  CORE_TOOL_ITEM_IDS,
  InventorySlot,
  addItemToSlots,
  getSlotItemCount,
  sortItemSlots,
  splitSlotStack,
  swapOrMergeSlots,
  transferSlotItem,
} from '../data/items';
import {
  CONSTRUCTIBLE_BUILDING_IDS,
  ESTATE_BUILDING_BLUEPRINTS,
  HIGHLAND_INGA_MATURE_DAYS,
  HIGHLAND_INGA_SAPLING_COST,
  computeShadeTreeStage,
} from '../data/estateBuildings';
import { HILLSIDE_FARM_MAP, getMapLandmarks, getTileFlags } from '../data/maps/hillsideFarm';
import { HIGHLAND_TOWN_MAP } from '../data/maps/highlandTown';
import { PROCESSING_TERRACE_MAP } from '../data/maps/processingTerrace';
import {
  CABIN_INTERIOR_MAP,
  GLASSHOUSE_INTERIOR_MAP,
  ROASTERY_INTERIOR_MAP,
  WET_MILL_INTERIOR_MAP,
} from '../data/maps/interiors';
import {
  WORLD_MAPS,
  WORLD_MAP_IDS,
  buildTilesFromWorldMap,
  findBuildingAt,
  findMailboxAt,
  findWarpAt,
  getWorldMap,
  isTileInShadeTreeExclusionZone,
} from '../data/maps/mapRegistry';
import { clampCameraBounds, clampCameraZoom, computeDynamicMinZoom } from './cameraMath';
import {
  REGULAR_IDS,
  REGULARS_CATALOG,
  evaluateRegularCoffeeMatch,
  getRegularGreeting,
} from '../data/regulars';
import {
  createRegularPose,
  evaluateRegularPosition,
  getLegDurationMinutes,
} from './regularSchedules';
import { SAVE_SCHEMA_VERSION, parseFarmSave, serializeFarmSave } from '../state/saveManager';
import { computeDuskFactor } from './atmospherePass';
import {
  STEPPED_FPS,
  SteppedClock,
  classifyFootstepSurface,
  computeStreamAttenuation,
  computeSunTintCurve,
  quantizeTime,
} from './steppedClock';
import {
  getHotbarIndexForAction,
  getMoveVectorFromActions,
  getToolIndexForAction,
  mapKeyCodeToAction,
} from './input';
import { createSeededRng, createStateRng, fbm2D, hashSeed, valueNoise2D } from './prng';
import {
  STREAM_MIN_HALF_WIDTH,
  getRiverBankX,
  getRiverCenterX,
  sampleRiverSpan,
} from './art/riverSpline';
import {
  ASSET_SCALE_SPECS,
  BIT_E,
  BIT_N,
  BIT_S,
  BIT_W,
  CARDINAL_MASK_COUNT,
  CHARACTER_HEIGHT_DU,
  CHARACTER_WIDTH_DU,
  CORNER_NE,
  CORNER_NW,
  CORNER_SE,
  CORNER_SW,
  SCALE_LANDMARKS,
  assertScaleBudgetValid,
  computeCardinalMask,
  computeInnerCornerMask,
  hasCardinalNeighbor,
  hasInnerCorner,
  isEdgeExposed,
  validateAssetSpec,
} from './art/scaleBudget';
import {
  TILE_SIZE as COORD_TILE_SIZE,
  computeSortZIndex,
  getTileVariation,
  screenToWorld,
  tileHash,
  tileToWorld,
  worldToScreen,
} from './coords';
import {
  BASE_SWEET_SPOT_FRACTION,
  EVENLY_DRIED_SWEET_SPOT_BONUS,
  evaluateRoastDrop,
  getRoastCrackPhase,
  getSweetSpotRange,
} from './roastLogic';
import {
  DEFAULT_TUNING,
  applyTuningPatch,
  formatTuningAsTypeScript,
  getTuning,
  resetTuning,
  setTuningValue,
} from '../config/tuning';
import {
  NPC_TALK_COURTESY_PAUSE_SEC,
  createNpcPatrolRuntime,
  getScheduleBlockIndex,
  resolveFaceToward,
  stepAllNpcPatrols,
} from './npcPatrol';
import {
  SimulationState,
  STRIDE_FREQ,
  advanceCropsDay,
  advanceDayState,
  advanceEnvironmentDay,
  advanceFreshnessOnlyDayState,
  advanceMachinesDay,
  advanceStrideByDelta,
  buyHighlandOreState,
  computeFarmerMoveSpeedPx,
  computeNpcMoveSpeedPx,
  createFarmerLocomotionState,
  isWithinToolReach,
  recoverCharacterDay,
  resolveFacingDirection,
  stepFarmerLocomotion,
  brewCoffeeState,
  buySeedsState,
  buyShadeTreeSaplingState,
  buyUpgradeState,
  canPlaceObjectAt,
  collectDepulperSimState,
  collectDryingRackState,
  collectFermenterSimState,
  collectHullerSimState,
  commissionBuildingState,
  completeRoastState,
  craftCustomHouseBlendState,
  craftHouseBlendState,
  craftRecipeState,
  createInitialBackpackSlots,
  cycleHotbarRowState,
  deliverCoffeeToRegularState,
  executeEquippedSlotAt,
  executeToolAt,
  findTilePath,
  formatBuffDuration,
  fulfillOrderState,
  getEquippedSlot,
  getToolAoETargets,
  grantAndMatureShadeTreesDevState,
  isTileShaded,
  isTileWalkable,
  loadDryingRackState,
  loadFermenterSimState,
  placeObjectAtState,
  quickStackChestState,
  quickStackTypedStorageState,
  rakeDryingRackState,
  resolveMovement,
  runDepulperSimState,
  runHullerSimState,
  setActiveMapState,
  slotsFromLegacyInventory,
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
  worldToTile,
} from './simulation';
import {
  computeSplitTransferQty,
  consumeGlobalItem,
  consumeGlobalItemBundle,
  getGlobalItemBreakdown,
  peekBestGlobalCoffeeMeta,
} from '../sim/globalStorage';
import { buildTileInspectInfo, resolveSmartTapTool } from '../sim/fieldAssist';
import {
  MODAL_OPEN_DEBOUNCE_MS,
  canDismissActiveModal,
  isAnyFullModalOpen,
  shouldAdvanceWorldClock,
} from '../state/gameStore';
import {
  HIGHLAND_ORE_PACK_QTY,
  HIGHLAND_ORE_SHOP_COST,
  createInitialMachineTiers,
  getWateringCanMaxWaterForTier,
} from '../data/hardwareTiers';
import {
  CoffeeGrade,
  computeCoffeeValueMultiplier,
  describeFreshnessBadge,
  tickCoffeeFreshnessOneDay,
} from '../sim/freshness';
import {
  computeAnaerobicGaugeState,
  computeDryingDaysForProcess,
  createInitialWetMillStations,
} from '../sim/wetMill';
import { evaluateCuppingBlend } from '../sim/cupping';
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
  DESIGN_GRID_SUBDIVISIONS,
  DESIGN_UNIT,
  DRYING_DAYS_REQUIRED,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  HOTBAR_SLOTS,
  MAX_ENERGY,
  MAX_WATER,
  MIN_FEATURE_SIZE,
  MIN_ZOOM,
  RAKE_ENERGY_COST,
  REPUTATION_GAIN_SPECIALTY,
  REPUTATION_GAIN_STANDARD,
  REPUTATION_TIER_2_MIN,
  REPUTATION_TIER_3_MIN,
  SPECIALTY_GRADE_BONUS,
  STARTING_ARABICA_SEEDS,
  STARTING_BOURBON_SEEDS,
  STARTING_COINS,
  START_TIME_MINUTES,
  STROKE_INNER,
  STROKE_OUTER,
  SUMMER_SUNNY_DRYING_DAYS,
  TILE_SIZE,
  UPGRADE_COSTS,
  createEmptyDryingRack,
  createInitialTiles,
  du,
  generateDailyOrders,
  getReputationTier,
  rollWeatherForSeason,
} from './worldConfig';

const landmarks = getMapLandmarks(HILLSIDE_FARM_MAP);

function makeState(overrides: Partial<SimulationState> = {}): SimulationState {
  const defaultInventory = {
    arabicaSeeds: STARTING_ARABICA_SEEDS,
    bourbonSeeds: STARTING_BOURBON_SEEDS,
    geishaSeeds: 0,
    cherriesKg: 0,
    bourbonCherriesKg: 0,
    geishaCherriesKg: 0,
    greenBeansKg: 0,
    bourbonGreenBeansKg: 0,
    geishaGreenBeansKg: 0,
    evenlyDriedGreen: { arabica: 0, bourbon: 0, geisha: 0 },
    roasted: { light: 0, medium: 0, dark: 0 },
    bourbonRoasted: { light: 0, medium: 0, dark: 0 },
    geishaRoasted: { light: 0, medium: 0, dark: 0 },
    specialtyRoasted: {
      arabica: { light: 0, medium: 0, dark: 0 },
      bourbon: { light: 0, medium: 0, dark: 0 },
      geisha: { light: 0, medium: 0, dark: 0 },
    },
    wood: 0,
    stone: 0,
    ore: 0,
    fiber: 0,
    upgrades: {
      largeDryingRack: false,
      copperWateringCan: false,
      coveredDryingShed: false,
      largeBackpack: false,
      profilePresetsController: false,
    },
  };
  const inv = overrides.inventory ?? defaultInventory;
  const capacity =
    overrides.backpackCapacity ??
    (inv.upgrades.largeBackpack ? BACKPACK_LARGE_CAPACITY : BACKPACK_BASE_CAPACITY);
  const slots = overrides.backpackSlots ?? slotsFromLegacyInventory(inv, capacity);

  return syncSimulationDomains({
    mapId: HILLSIDE_FARM_MAP.id,
    day: 1,
    season: 'spring',
    seasonDay: 1,
    timeMinutes: START_TIME_MINUTES,
    weather: 'sunny',
    tomorrowWeather: 'sunny',
    reputation: 0,
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    coins: STARTING_COINS,
    backpackCapacity: capacity,
    activeToolIndex: 0,
    activeHotbarRow: 0,
    activeHotbarCol: 0,
    lockHotbarOnSort: true,
    activeSeedVarietal: 'arabica',
    waterLevel: MAX_WATER,
    maxWaterLevel: MAX_WATER,
    dryingRack: createEmptyDryingRack(),
    placedObjects: [],
    extraDryingRacks: {},
    chests: {},
    caffeinatedMinutesRemaining: 0,
    orders: generateDailyOrders(1, overrides.reputation ?? 0),
    tiles: createInitialTiles(HILLSIDE_FARM_MAP),
    ...overrides,
    backpackSlots: slots,
    inventory: syncDerivedInventory(slots, inv.upgrades),
  });
}

function withAddedItem(
  state: SimulationState,
  itemId: Parameters<typeof addItemToSlots>[1],
  qty: number
): SimulationState {
  const res = addItemToSlots(state.backpackSlots, itemId, qty);
  return {
    ...state,
    backpackSlots: res.slots,
    inventory: syncDerivedInventory(res.slots, state.inventory.upgrades),
  };
}

test('data-driven 24x16 hillside map builds cleanly and converts orthogonal 64x64 coordinates', () => {
  const tiles = createInitialTiles(HILLSIDE_FARM_MAP);
  assert.equal(tiles.length, 16);
  assert.equal(tiles[0].length, 24);
  assert.deepEqual(worldToTile(0, 0), { tx: 0, ty: 0 });
  assert.deepEqual(worldToTile(63.9, 63.9), { tx: 0, ty: 0 });
  assert.deepEqual(worldToTile(64, 128), { tx: 1, ty: 2 });
  assert.deepEqual(worldToTile(23 * TILE_SIZE + 5, 15 * TILE_SIZE + 5), { tx: 23, ty: 15 });
});

test('walkability allows bridge & terrace stairs, blocks water & retaining wall on 24x16 map', () => {
  const tiles = createInitialTiles(HILLSIDE_FARM_MAP);
  assert.equal(isTileWalkable(tiles, 1, 6), false); // stream water
  assert.equal(isTileWalkable(tiles, 2, 4), false); // waterfall
  assert.equal(isTileWalkable(tiles, 1, 9), true); // footbridge
  assert.equal(isTileWalkable(tiles, 2, 9), true); // footbridge
  assert.equal(isTileWalkable(tiles, 6, 4), false); // retaining wall
  assert.equal(isTileWalkable(tiles, 10, 4), true); // terrace stairs
  assert.equal(isTileWalkable(tiles, 11, 4), true); // terrace stairs
  assert.equal(isTileWalkable(tiles, 5, 6), false); // boulder
  assert.equal(isTileWalkable(tiles, 14, 6), true); // weed is walkable
});

test('pathfinder navigates from clearing up stairs to Cabin Porch on 24x16 map', () => {
  const tiles = createInitialTiles(HILLSIDE_FARM_MAP);
  const path = findTilePath(
    tiles,
    landmarks.spawnTile.tx,
    landmarks.spawnTile.ty,
    landmarks.cabinPorch.tx,
    landmarks.cabinPorch.ty
  );
  assert.ok(path.length > 0, 'expected valid path to cabin porch');
  assert.deepEqual(path[path.length - 1], landmarks.cabinPorch);
  assert.ok(
    path.some((p) => (p.tx === 10 || p.tx === 11) && p.ty === 4),
    'path must cross the terrace stairs at cols 10-11'
  );
});

test('seasonal highland weather weights match Spring (50/25/25), Summer (70/15/15), and Autumn (40/35/25)', () => {
  // Spring: 50% sunny / 25% misty / 25% rainy
  assert.equal(rollWeatherForSeason('spring', () => 0.0), 'sunny');
  assert.equal(rollWeatherForSeason('spring', () => 0.49), 'sunny');
  assert.equal(rollWeatherForSeason('spring', () => 0.5), 'misty');
  assert.equal(rollWeatherForSeason('spring', () => 0.74), 'misty');
  assert.equal(rollWeatherForSeason('spring', () => 0.75), 'rainy');

  // Summer: 70% sunny / 15% misty / 15% rainy
  assert.equal(rollWeatherForSeason('summer', () => 0.69), 'sunny');
  assert.equal(rollWeatherForSeason('summer', () => 0.7), 'misty');
  assert.equal(rollWeatherForSeason('summer', () => 0.85), 'rainy');

  // Autumn: 40% sunny / 35% misty / 25% rainy
  assert.equal(rollWeatherForSeason('autumn', () => 0.39), 'sunny');
  assert.equal(rollWeatherForSeason('autumn', () => 0.4), 'misty');
  assert.equal(rollWeatherForSeason('autumn', () => 0.74), 'misty');
  assert.equal(rollWeatherForSeason('autumn', () => 0.75), 'rainy');
});

test('multi-day crop pacing: Arabica takes 2d/stage (3d regrow), Yellow Bourbon takes 3d/stage (4d regrow)', () => {
  let state = makeState({ activeToolIndex: 1 }); // Hoe

  // Till two fresh plots side by side: (14, 8) for Arabica, (15, 8) for Yellow Bourbon
  state = executeToolAt(state, 14, 8).nextState;
  state = executeToolAt(state, 15, 8).nextState;

  // Plant Arabica at (14, 8)
  state = { ...state, activeToolIndex: 4, activeSeedVarietal: 'arabica' };
  state = executeToolAt(state, 14, 8).nextState;
  assert.equal(state.tiles[8][14].cropStage, 0);
  assert.equal(state.tiles[8][14].varietal, 'arabica');

  // Plant Yellow Bourbon at (15, 8)
  state = { ...state, activeSeedVarietal: 'bourbon' };
  state = executeToolAt(state, 15, 8).nextState;
  assert.equal(state.tiles[8][15].cropStage, 0);
  assert.equal(state.tiles[8][15].varietal, 'bourbon');

  const waterBothAndSleep = (s: SimulationState): SimulationState => {
    let cur: SimulationState = { ...s, activeToolIndex: 2, waterLevel: MAX_WATER, energy: MAX_ENERGY };
    cur = executeToolAt(cur, 14, 8).nextState;
    cur = executeToolAt(cur, 15, 8).nextState;
    return advanceDayState(cur, () => 0.1).nextState; // always sunny
  };

  // Day 1 watered -> neither advances yet (growthDays = 1)
  state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][14].cropStage, 0);
  assert.equal(state.tiles[8][14].growthDays, 1);
  assert.equal(state.tiles[8][15].cropStage, 0);
  assert.equal(state.tiles[8][15].growthDays, 1);

  // Day 2 watered -> Arabica reaches Stage 1! Bourbon still Stage 0 (growthDays = 2)
  state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][14].cropStage, 1);
  assert.equal(state.tiles[8][14].growthDays, 0);
  assert.equal(state.tiles[8][15].cropStage, 0);
  assert.equal(state.tiles[8][15].growthDays, 2);

  // Day 3 watered -> Bourbon reaches Stage 1!
  state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][15].cropStage, 1);
  assert.equal(state.tiles[8][15].growthDays, 0);

  // Advance 3 more watered days (6 total) -> Arabica hits Stage 3!
  for (let i = 0; i < 3; i++) state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][14].cropStage, 3, 'Arabica reaches ripe Stage 3 after 6 watered days');
  assert.equal(state.tiles[8][15].cropStage, 2, 'Bourbon is Stage 2 after 6 watered days');

  // Advance 3 more watered days (9 total) -> Bourbon hits Stage 3!
  for (let i = 0; i < 3; i++) state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][15].cropStage, 3, 'Bourbon reaches ripe Stage 3 after 9 watered days');

  // Harvest both -> both become Stage 2 with isRegrowing = true
  state = { ...state, activeToolIndex: 3 };
  state = executeToolAt(state, 14, 8).nextState;
  state = executeToolAt(state, 15, 8).nextState;
  assert.equal(state.inventory.cherriesKg, 2);
  assert.equal(state.inventory.bourbonCherriesKg, 2);
  assert.equal(state.tiles[8][14].cropStage, 2);
  assert.equal(state.tiles[8][14].isRegrowing, true);
  assert.equal(state.tiles[8][15].cropStage, 2);
  assert.equal(state.tiles[8][15].isRegrowing, true);

  // Regrow check: 2 watered days -> neither ripe yet
  state = waterBothAndSleep(state);
  state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][14].cropStage, 2);
  assert.equal(state.tiles[8][15].cropStage, 2);

  // 3rd watered day -> Arabica regrows to Stage 3; Bourbon still Stage 2
  state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][14].cropStage, 3);
  assert.equal(state.tiles[8][15].cropStage, 2);

  // 4th watered day -> Bourbon regrows to Stage 3
  state = waterBothAndSleep(state);
  assert.equal(state.tiles[8][15].cropStage, 3);
});

test('2-day sun-drying, rainy day auto-watering, rain drying pause, and Covered Drying Shed', () => {
  const rack = landmarks.dryingRackAnchor;
  let state = makeState({
    season: 'spring',
    weather: 'sunny',
    tomorrowWeather: 'rainy',
    inventory: {
      ...makeState().inventory,
      cherriesKg: 4,
    },
  });

  // Interacting with Drying Rack opens the dedicated DryingRackModal
  const interact = executeToolAt(state, rack.tx, rack.ty);
  assert.equal(interact.openDryingRackId, 'main');

  // Load 4 kg onto drying rack -> daysRemaining = 2
  const loadRes = loadDryingRackState(state, 'main', 'arabica', 4);
  assert.equal(loadRes.ok, true);
  assert.equal(loadRes.nextState.dryingRack.status, 'drying');
  assert.equal(loadRes.nextState.dryingRack.daysRemaining, DRYING_DAYS_REQUIRED);
  state = loadRes.nextState;

  // Sleep after Sunny Day 1 into Rainy Day 2 -> daysRemaining decrements 2 -> 1, AND all tilled soil auto-waters!
  const day2 = advanceDayState(state, () => 0.1); // Day 3 will be sunny
  assert.equal(day2.nextWeather, 'rainy');
  assert.equal(day2.nextState.weather, 'rainy');
  assert.equal(day2.nextState.dryingRack.status, 'drying');
  assert.equal(day2.nextState.dryingRack.daysRemaining, 1);
  // Check rainy morning auto-watered a dry starter plot at (10, 7)
  assert.equal(day2.nextState.tiles[7][10].soil, 'wet');
  state = day2.nextState;

  // Sleep after Rainy Day 2 WITHOUT Covered Drying Shed -> drying PAUSES (still 1d left!)
  const day3 = advanceDayState(state, () => 0.9); // Day 4 will be rainy again
  assert.equal(day3.dryingPausedByRain, true);
  assert.equal(day3.nextState.dryingRack.status, 'drying');
  assert.equal(day3.nextState.dryingRack.daysRemaining, 1);
  state = day3.nextState;

  // Sleep after Sunny Day 3 -> finishes curing (1 -> 0 -> ready)!
  const day4 = advanceDayState(state, () => 0.1);
  assert.equal(day4.curedBeansKg, 4);
  assert.equal(day4.nextState.dryingRack.status, 'ready');
  state = day4.nextState;

  // Collect green beans
  const colRes = collectDryingRackState(state, 'main');
  assert.equal(colRes.ok, true);
  assert.equal(colRes.nextState.inventory.greenBeansKg, 4);
  state = colRes.nextState;

  // Now buy Covered Drying Shed (260c) and verify Rainy days NO LONGER pause curing!
  const shedRes = buyUpgradeState(
    { ...state, coins: 300, weather: 'rainy', tomorrowWeather: 'sunny' },
    'coveredDryingShed'
  );
  assert.equal(shedRes.ok, true);
  assert.equal(shedRes.nextState.coins, 300 - UPGRADE_COSTS.coveredDryingShed);
  state = withAddedItem(shedRes.nextState, 'arabica_cherries', 4);
  state = loadDryingRackState(state, 'main', 'arabica', 4).nextState;
  assert.equal(state.dryingRack.daysRemaining, 2);

  const afterRainyCovered = advanceDayState(state, () => 0.1);
  assert.equal(afterRainyCovered.dryingPausedByRain, false);
  assert.equal(afterRainyCovered.nextState.dryingRack.daysRemaining, 1);
});

test('Yellow Bourbon specialty economy: 1.6x Bourbon contract & +40% bonus on standard Arabica order', () => {
  let state = makeState({
    activeToolIndex: 3, // Harvest Basket
    activeSeedVarietal: 'bourbon',
    season: 'spring',
    weather: 'sunny',
    tomorrowWeather: 'sunny',
  });

  // Buy Bourbon seeds (4 for 35c)
  const seedBuy = buySeedsState(state, BOURBON_SEED_PACK_QTY, BOURBON_SEED_PACK_COST, 'bourbon');
  assert.equal(seedBuy.ok, true);
  assert.equal(seedBuy.nextState.inventory.bourbonSeeds, STARTING_BOURBON_SEEDS + 4);
  assert.equal(seedBuy.nextState.coins, STARTING_COINS - BOURBON_SEED_PACK_COST);
  state = seedBuy.nextState;

  // Harvest starter ripe Yellow Bourbon at (7, 10) -> +2 kg Golden Cherries
  const res = executeToolAt(state, 7, 10);
  assert.equal(res.kind, 'harvest');
  assert.equal(res.nextState.inventory.bourbonCherriesKg, 2);
  state = withAddedItem(res.nextState, 'bourbon_cherries', 2);

  // Load 4 kg Bourbon onto Drying Rack & cure over 2 sunny days
  state = loadDryingRackState(state, 'main', 'bourbon', 4).nextState;
  assert.equal(state.dryingRack.varietal, 'bourbon');
  state = advanceDayState(state, () => 0.1).nextState;
  state = advanceDayState(state, () => 0.1).nextState;
  assert.equal(state.dryingRack.status, 'ready');

  // Collect 4 kg Bourbon Green Beans
  state = collectDryingRackState(state, 'main').nextState;
  assert.equal(state.inventory.bourbonGreenBeansKg, 4);

  // Roast 2 kg for Bourbon specialty order + 2 kg for standard Arabica order (+40% bonus)
  const bourbonOrder = state.orders.find((o) => o.varietal === 'bourbon')!;
  const arabicaOrder = state.orders.find((o) => o.varietal === 'arabica' && o.requiredKg === 2)!;
  assert.ok(bourbonOrder, 'daily orders include a Yellow Bourbon specialty contract');
  assert.ok(arabicaOrder, 'daily orders include a 2 kg Arabica order');

  state = completeRoastState(state, bourbonOrder.requiredKg, bourbonOrder.roastProfile, 'bourbon').nextState;
  const deliverBourbon = fulfillOrderState(state, bourbonOrder.id, 'bourbon');
  assert.equal(deliverBourbon.ok, true);
  assert.equal(deliverBourbon.rewardCoins, bourbonOrder.rewardCoins);
  state = deliverBourbon.nextState;

  // Fulfill standard Arabica order with Bourbon roasted stock -> +40% specialty bonus!
  state = withAddedItem(state, 'bourbon_green_beans', 2);
  state = completeRoastState(state, 2, arabicaOrder.roastProfile, 'bourbon').nextState;
  const deliverBonus = fulfillOrderState(state, arabicaOrder.id, 'bourbon');
  assert.equal(deliverBonus.ok, true);
  assert.equal(deliverBonus.usedSpecialtyBonus, true);
  assert.equal(
    deliverBonus.rewardCoins,
    Math.round(arabicaOrder.rewardCoins * BOURBON_SPECIALTY_BONUS)
  );
});

test('Copper Watering Can upgrade waters 1x3 row and doubles water tank to 200', () => {
  let state = makeState({ coins: 400, activeToolIndex: 2 });
  const upg = buyUpgradeState(state, 'copperWateringCan');
  assert.equal(upg.ok, true);
  assert.equal(upg.nextState.maxWaterLevel, COPPER_MAX_WATER);
  state = upg.nextState;

  // Water center of starter row (11, 8) facing down -> wets (10,8), (11,8), (12,8)
  const wRes = executeToolAt(state, 11, 8, 'down');
  assert.equal(wRes.kind, 'water');
  assert.equal(wRes.nextState.tiles[8][10].soil, 'wet');
  assert.equal(wRes.nextState.tiles[8][11].soil, 'wet');
  assert.equal(wRes.nextState.tiles[8][12].soil, 'wet');
  assert.equal(wRes.nextState.waterLevel, COPPER_MAX_WATER - 30);
});

test('AABB movement solver prevents entering stream water while allowing clearing motion', () => {
  const tiles = createInitialTiles(HILLSIDE_FARM_MAP);
  const startX = 3 * TILE_SIZE + 20;
  const startY = 6 * TILE_SIZE + 32;
  const blocked = resolveMovement(tiles, startX, startY, -30, 0);
  assert.equal(blocked.x, startX);
  const movedRight = resolveMovement(tiles, startX, startY, 10, 0);
  assert.equal(movedRight.x, startX + 10);
});

test('three-space coords.ts preserves exact round-trip across zoom levels and deterministic tile variation', () => {
  assert.equal(COORD_TILE_SIZE, 64);
  assert.deepEqual(tileToWorld(5, 7), { x: 320, y: 448 });
  assert.deepEqual(worldToTile(320, 448), { tx: 5, ty: 7 });

  for (const zoom of [0.85, 1.25, 2.0]) {
    const cam = { x: 412, y: 290, zoom, viewW: 1440, viewH: 900 };
    const worldPt = { x: 768.5, y: 512.25 };
    const scr = worldToScreen(worldPt.x, worldPt.y, cam);
    const back = screenToWorld(scr.x, scr.y, cam);
    assert.ok(Math.abs(back.x - worldPt.x) < 1e-6, `x round-trip failed at zoom ${zoom}`);
    assert.ok(Math.abs(back.y - worldPt.y) < 1e-6, `y round-trip failed at zoom ${zoom}`);
  }

  // sortTileOffset moves z-index in 64px world units
  assert.equal(computeSortZIndex(256, -1.0), 192);
  assert.equal(computeSortZIndex(256, 0), 256);

  // tileHash and getTileVariation are deterministic and stay within ±5–8% scale
  assert.equal(tileHash(11, 8), tileHash(11, 8));
  const v1 = getTileVariation(11, 8);
  const v2 = getTileVariation(11, 8);
  assert.deepEqual(v1, v2);
  assert.ok(v1.scaleFactor >= 0.92 && v1.scaleFactor <= 1.08);
  assert.ok(v1.flipX === 1 || v1.flipX === -1);
});

test('PathsMask defines invisible map rules and cabin row-0 roof overhang allows walking behind eaves', () => {
  // Meadow tile is diggable, non-blocking
  const meadowFlags = getTileFlags(HILLSIDE_FARM_MAP, 14, 8);
  assert.equal(meadowFlags.diggable, true);
  assert.equal(meadowFlags.blocking, false);
  assert.equal(meadowFlags.waterRefill, false);

  // Dirt path is not diggable
  const pathFlags = getTileFlags(HILLSIDE_FARM_MAP, 10, 5);
  assert.equal(pathFlags.diggable, false);

  // Stream tile refills watering can & blocks movement
  const streamFlags = getTileFlags(HILLSIDE_FARM_MAP, 1, 6);
  assert.equal(streamFlags.waterRefill, true);
  assert.equal(streamFlags.blocking, true);

  // Signpost & east road edge trigger warpToCity
  const signFlags = getTileFlags(
    HILLSIDE_FARM_MAP,
    landmarks.signpostTile.tx,
    landmarks.signpostTile.ty
  );
  assert.equal(signFlags.warpToCity, true);
  assert.equal(getTileFlags(HILLSIDE_FARM_MAP, 23, 7).warpToCity, true);
  assert.equal(getTileFlags(HILLSIDE_FARM_MAP, 23, 8).warpToCity, true);

  // Cabin row 0 is overhead roof overhang (walkable!), while rows 1-2 are solid foundation
  const tiles = createInitialTiles(HILLSIDE_FARM_MAP);
  assert.equal(isTileWalkable(tiles, 18, 0), true, 'Farmer can walk behind cabin roof overhang');
  assert.equal(isTileWalkable(tiles, 18, 1), false, 'Cabin middle foundation is solid');
  assert.equal(isTileWalkable(tiles, 18, 2), false, 'Cabin front foundation is solid');
  assert.ok(landmarks.buildingSortOffsets.cabin < 0, 'Cabin has negative sortTileOffset');
});

test('computeDuskFactor stays 0 until 16:00, warms through evening, and peaks at 1 by 20:30', () => {
  assert.equal(computeDuskFactor(8 * 60), 0);
  assert.equal(computeDuskFactor(16 * 60), 0);
  const sixPm = computeDuskFactor(18 * 60);
  assert.ok(sixPm > 0.3 && sixPm < 0.65, `expected mid-dusk at 18:00, got ${sixPm}`);
  assert.equal(computeDuskFactor(20 * 60 + 30), 1);
  assert.equal(computeDuskFactor(23 * 60), 1);
});

test('Phase 4 backpack slots, Auto-Sort, clutter material drops, and Large Backpack upgrade (12 -> 24)', () => {
  let state = makeState({ coins: 300 });
  assert.equal(state.backpackCapacity, BACKPACK_BASE_CAPACITY);
  assert.equal(state.backpackSlots.length, BACKPACK_BASE_CAPACITY);

  // Clear a boulder (5, 6) -> +2 Stone; clear a weed (14, 6) -> +2 Fiber; clear a log (6, 8) -> +4 Wood
  state = { ...state, activeToolIndex: 0 }; // Pickaxe
  state = executeToolAt(state, 5, 6).nextState;
  assert.equal(getSlotItemCount(state.backpackSlots, 'stone'), 2);

  state = { ...state, activeToolIndex: 5 }; // Shears
  state = executeToolAt(state, 14, 6).nextState;
  assert.equal(getSlotItemCount(state.backpackSlots, 'fiber'), 2);

  // Find a fallen log tile from initial tiles and clear it
  let logPos: { tx: number; ty: number } | null = null;
  for (let ty = 0; ty < state.tiles.length && !logPos; ty++) {
    for (let tx = 0; tx < state.tiles[ty].length; tx++) {
      if (state.tiles[ty][tx].clutter === 'log') {
        logPos = { tx, ty };
        break;
      }
    }
  }
  assert.ok(logPos, 'expected at least one fallen log on map');
  state = executeToolAt(state, logPos.tx, logPos.ty).nextState;
  assert.equal(getSlotItemCount(state.backpackSlots, 'wood'), 4);

  // Auto-Sort groups by category cleanly
  const sorted = sortItemSlots(state.backpackSlots);
  assert.equal(sorted.length, BACKPACK_BASE_CAPACITY);
  assert.ok(sorted[0] !== null);

  // Buy Large Backpack upgrade (220c) -> expands from 12 to 24 slots preserving existing items
  const upg = buyUpgradeState(state, 'largeBackpack');
  assert.equal(upg.ok, true);
  assert.equal(upg.nextState.backpackCapacity, BACKPACK_LARGE_CAPACITY);
  assert.equal(upg.nextState.backpackSlots.length, BACKPACK_LARGE_CAPACITY);
  assert.equal(getSlotItemCount(upg.nextState.backpackSlots, 'wood'), 4);
  assert.equal(upg.nextState.coins, 300 - UPGRADE_COSTS.largeBackpack);
});

test('Phase 4 crafting, placement validation, Storage Chest transfer, Extra Drying Rack curing, and walkable Stone Path', () => {
  let state = makeState({
    weather: 'sunny',
    tomorrowWeather: 'sunny',
    backpackCapacity: BACKPACK_LARGE_CAPACITY,
  });
  state = withAddedItem(state, 'wood', 22);
  state = withAddedItem(state, 'stone', 10);
  state = withAddedItem(state, 'arabica_cherries', 4);

  // Craft Storage Chest (12 Wood), Extra Drying Rack (10 Wood + 6 Stone), Stone Path x4 (4 Stone)
  const c1 = craftRecipeState(state, 'storage_chest');
  assert.equal(c1.ok, true);
  state = c1.nextState;
  assert.equal(getSlotItemCount(state.backpackSlots, 'storage_chest'), 1);
  assert.equal(getSlotItemCount(state.backpackSlots, 'wood'), 10);

  const c2 = craftRecipeState(state, 'extra_drying_rack');
  assert.equal(c2.ok, true);
  state = c2.nextState;
  assert.equal(getSlotItemCount(state.backpackSlots, 'extra_drying_rack'), 1);
  assert.equal(getSlotItemCount(state.backpackSlots, 'wood'), 0);
  assert.equal(getSlotItemCount(state.backpackSlots, 'stone'), 4);

  const c3 = craftRecipeState(state, 'stone_path');
  assert.equal(c3.ok, true);
  assert.equal(c3.outputQty, 4);
  state = c3.nextState;
  assert.equal(getSlotItemCount(state.backpackSlots, 'stone_path'), 4);
  assert.equal(getSlotItemCount(state.backpackSlots, 'stone'), 0);

  // Placement validation blocks water and player's own tile, allows clear meadow
  assert.equal(canPlaceObjectAt(state, 'storage_chest', 1, 6), false);
  assert.equal(canPlaceObjectAt(state, 'storage_chest', 14, 8, { tx: 14, ty: 8 }), false);
  assert.equal(canPlaceObjectAt(state, 'storage_chest', 14, 8, { tx: 13, ty: 8 }), true);

  // Place Storage Chest at (14, 8) -> solid & creates 16-slot chest
  const pChest = placeObjectAtState(state, 'storage_chest', 14, 8, { tx: 13, ty: 8 });
  assert.equal(pChest.ok, true);
  state = pChest.nextState;
  const chestObj = pChest.placed!;
  assert.equal(state.chests[chestObj.id].length, CHEST_CAPACITY);
  assert.equal(isTileWalkable(state.tiles, 14, 8, state.placedObjects), false);

  // Interacting with Storage Chest returns openChestId, and transferSlotItem moves items both ways
  const openRes = executeToolAt(state, 14, 8);
  assert.equal(openRes.openChestId, chestObj.id);
  const seedSlotIdx = state.backpackSlots.findIndex((s) => s?.itemId === 'arabica_seeds');
  assert.ok(seedSlotIdx >= 0);
  const movedIn = transferSlotItem(state.backpackSlots, state.chests[chestObj.id], seedSlotIdx);
  assert.equal(movedIn.moved, STARTING_ARABICA_SEEDS);
  assert.equal(getSlotItemCount(movedIn.toSlots, 'arabica_seeds'), STARTING_ARABICA_SEEDS);

  // Place Stone Path at (15, 8) -> remains walkable!
  const pPath = placeObjectAtState(state, 'stone_path', 15, 8, { tx: 13, ty: 8 });
  assert.equal(pPath.ok, true);
  state = pPath.nextState;
  assert.equal(isTileWalkable(state.tiles, 15, 8, state.placedObjects), true);

  // Weed at (15, 9) properly blocks 2x1 Extra Drying Rack at (14, 9)
  assert.equal(canPlaceObjectAt(state, 'extra_drying_rack', 14, 9, { tx: 13, ty: 9 }), false);

  // Place 2x1 Extra Drying Rack on clear meadow (14, 10) -> occupies (14, 10) & (15, 10), blocks walking, cures independently!
  const pRack = placeObjectAtState(state, 'extra_drying_rack', 14, 10, { tx: 13, ty: 10 });
  assert.equal(pRack.ok, true);
  state = pRack.nextState;
  const rackObj = pRack.placed!;
  assert.equal(isTileWalkable(state.tiles, 14, 10, state.placedObjects), false);
  assert.equal(isTileWalkable(state.tiles, 15, 10, state.placedObjects), false);

  // Interacting with Extra Drying Rack via right-hand tile (15, 10) opens its modal
  const openRackRes = executeToolAt(state, 15, 10);
  assert.equal(openRackRes.openDryingRackId, rackObj.id);

  // Load 4 kg cherries into Extra Drying Rack, advance 2 sunny days -> ready!
  const loadRes = loadDryingRackState(state, rackObj.id, 'arabica', 4);
  assert.equal(loadRes.ok, true);
  state = loadRes.nextState;
  assert.equal(state.extraDryingRacks[rackObj.id].status, 'drying');
  state = advanceDayState(state, () => 0.1).nextState;
  assert.equal(state.extraDryingRacks[rackObj.id].daysRemaining, 1);
  state = advanceDayState(state, () => 0.1).nextState;
  assert.equal(state.extraDryingRacks[rackObj.id].status, 'ready');

  // Collect green beans from Extra Drying Rack
  const colRes = collectDryingRackState(state, rackObj.id);
  assert.equal(colRes.ok, true);
  assert.equal(getSlotItemCount(colRes.nextState.backpackSlots, 'green_beans'), 4);
});

test('Phase 4 Brew a Cup consumes 1 kg roasted coffee, restores +45 Energy (capped 120), and grants 2h speed buff', () => {
  let state = makeState({ energy: 60 });
  // Cannot brew without roasted coffee
  assert.equal(brewCoffeeState(state).ok, false);

  state = withAddedItem(state, 'roast_medium', 2);
  const brewed = brewCoffeeState(state, 'roast_medium');
  assert.equal(brewed.ok, true);
  assert.equal(brewed.energyRestored, BREW_ENERGY_RESTORE);
  assert.equal(brewed.nextState.energy, 60 + BREW_ENERGY_RESTORE);
  assert.equal(brewed.nextState.caffeinatedMinutesRemaining, CAFFEINATED_DURATION_MINUTES);
  assert.equal(getSlotItemCount(brewed.nextState.backpackSlots, 'roast_medium'), 1);
  assert.equal(formatBuffDuration(120), '2h');
  assert.equal(formatBuffDuration(90), '1h 30m');
  assert.equal(formatBuffDuration(40), '40m');

  // Energy caps cleanly at MAX_ENERGY (120)
  const brewedAgain = brewCoffeeState(brewed.nextState);
  assert.equal(brewedAgain.ok, true);
  assert.equal(brewedAgain.nextState.energy, MAX_ENERGY);
});

test('Phase 4 saveManager versioned JSON round-trip preserves day, coins, placed objects, chests, and backpack slots', () => {
  let state = makeState({ day: 4, coins: 640, energy: 95 });
  state = withAddedItem(state, 'wood', 12);
  state = craftRecipeState(state, 'storage_chest').nextState;
  const placed = placeObjectAtState(state, 'storage_chest', 14, 8, { tx: 13, ty: 8 });
  state = placed.nextState;
  const chestId = placed.placed!.id;
  state = withAddedItem(state, 'roast_dark', 3);

  const raw = serializeFarmSave(state, { mode: 'manual', soundVolume: 0.65, muted: false });
  const restored = parseFarmSave(JSON.stringify(raw));
  assert.ok(restored, 'expected valid parsed save');
  assert.equal(restored.sim.day, 4);
  assert.equal(restored.sim.coins, 640);
  assert.equal(restored.sim.placedObjects?.length, 1);
  assert.equal(restored.sim.placedObjects?.[0].id, chestId);
  assert.equal(restored.sim.chests?.[chestId]?.length, CHEST_CAPACITY);
  assert.equal(getSlotItemCount(restored.sim.backpackSlots ?? [], 'roast_dark'), 3);
  assert.equal(restored.soundVolume, 0.65);
  assert.equal(restored.meta.mode, 'manual');
});

test('Phase 5 roastLogic Specialty Sweet-Spot (~18% base, +8% when evenly dried) and crack phases', () => {
  const baseMed = getSweetSpotRange('medium', false);
  const rakedMed = getSweetSpotRange('medium', true);

  assert.ok(Math.abs(baseMed.zoneFraction - BASE_SWEET_SPOT_FRACTION) < 1e-9);
  assert.ok(
    Math.abs(rakedMed.zoneFraction - (BASE_SWEET_SPOT_FRACTION + EVENLY_DRIED_SWEET_SPOT_BONUS)) <
      1e-9
  );
  assert.ok(rakedMed.width > baseMed.width, 'evenly-dried beans must widen the sweet-spot');

  // Center of medium zone yields specialty; far edge yields standard
  const centerEval = evaluateRoastDrop(baseMed.center, false);
  assert.equal(centerEval.profile, 'medium');
  assert.equal(centerEval.quality, 'specialty');
  assert.equal(centerEval.inSweetSpot, true);

  const edgeEval = evaluateRoastDrop(0.36, false);
  assert.equal(edgeEval.profile, 'medium');
  assert.equal(edgeEval.quality, 'standard');

  // Point inside the +8% raked expansion window is standard without raking, specialty with raking!
  const widenedEdge = baseMed.end + 0.005;
  assert.equal(evaluateRoastDrop(widenedEdge, false).quality, 'standard');
  assert.equal(evaluateRoastDrop(widenedEdge, true).quality, 'specialty');

  assert.equal(getRoastCrackPhase(0.2), 'drying');
  assert.equal(getRoastCrackPhase(0.5), 'first_crack');
  assert.equal(getRoastCrackPhase(0.85), 'second_crack');
});

test('Phase 5 Drying Rack hand-raking (-2 Energy, once/day) and Summer 1-day fast curing', () => {
  let state = makeState({
    season: 'summer',
    seasonDay: 2,
    weather: 'sunny',
    tomorrowWeather: 'sunny',
    energy: MAX_ENERGY,
  });
  state = withAddedItem(state, 'arabica_cherries', 4);

  // Summer + Sunny cures in 1 day instead of 2!
  const loaded = loadDryingRackState(state, 'main', 'arabica', 4);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.daysRequired, SUMMER_SUNNY_DRYING_DAYS);
  assert.equal(loaded.nextState.dryingRack.daysRemaining, 1);
  state = loaded.nextState;

  // Hand-rake cherries -> costs 2 Energy, marks evenlyDried + rakedToday
  const raked = rakeDryingRackState(state, 'main');
  assert.equal(raked.ok, true);
  assert.equal(raked.nextState.energy, MAX_ENERGY - RAKE_ENERGY_COST);
  assert.equal(raked.nextState.dryingRack.evenlyDried, true);
  assert.equal(raked.nextState.dryingRack.rakedToday, true);
  state = raked.nextState;

  // Cannot rake twice on the same day
  assert.equal(rakeDryingRackState(state, 'main').ok, false);

  // Sleep 1 Summer Sunny day -> immediately ready!
  const nextMorning = advanceDayState(state, () => 0.1);
  assert.equal(nextMorning.curedBeansKg, 4);
  assert.equal(nextMorning.nextState.dryingRack.status, 'ready');
  assert.equal(nextMorning.nextState.dryingRack.evenlyDried, true);
  state = nextMorning.nextState;

  // Collect green beans -> backpack carries evenlyDried tag!
  const collected = collectDryingRackState(state, 'main');
  assert.equal(collected.ok, true);
  assert.equal(collected.evenlyDried, true);
  assert.equal(collected.nextState.inventory.evenlyDriedGreen.arabica, 4);
  assert.equal(
    getSlotItemCount(collected.nextState.backpackSlots, 'green_beans', { evenlyDried: true }),
    4
  );
});

test('Phase 5 Specialty deliveries (+40% coins, +2 Rep), Tier 2 Geisha unlock & growth, and Tier 3 Profile Presets', () => {
  let state = makeState({ coins: 500, reputation: 0 });
  assert.equal(getReputationTier(0).tier, 1);

  // Tier 2 Geisha seeds are locked below 15 Rep
  const blockedGeisha = buySeedsState(state, GEISHA_SEED_PACK_QTY, GEISHA_SEED_PACK_COST, 'geisha');
  assert.equal(blockedGeisha.ok, false);

  // Tier 3 Profile Presets Controller is locked below 40 Rep
  const blockedPresets = buyUpgradeState(state, 'profilePresetsController');
  assert.equal(blockedPresets.ok, false);

  // Roast 2 kg Specialty Arabica for today's first Arabica order and deliver -> +40% coins & +2 Rep!
  const arabicaOrder = state.orders.find((o) => o.varietal === 'arabica' && o.requiredKg === 2)!;
  state = withAddedItem(state, 'green_beans', 4);
  const roastedSpec = completeRoastState(
    state,
    2,
    arabicaOrder.roastProfile,
    'arabica',
    'specialty',
    false
  );
  assert.equal(roastedSpec.ok, true);
  state = roastedSpec.nextState;
  assert.equal(state.inventory.specialtyRoasted.arabica[arabicaOrder.roastProfile], 2);

  const specDelivery = fulfillOrderState(state, arabicaOrder.id, {
    varietal: 'arabica',
    quality: 'specialty',
  });
  assert.equal(specDelivery.ok, true);
  assert.equal(specDelivery.usedSpecialtyQuality, true);
  assert.equal(
    specDelivery.rewardCoins,
    Math.round(arabicaOrder.rewardCoins * SPECIALTY_GRADE_BONUS)
  );
  assert.equal(specDelivery.reputationGained, REPUTATION_GAIN_SPECIALTY);
  assert.equal(specDelivery.nextState.reputation, REPUTATION_GAIN_SPECIALTY);

  // Standard delivery gives +1 Rep
  const otherArabica = specDelivery.nextState.orders.find((o) => !o.completed && o.varietal === 'arabica')!;
  let stdState = completeRoastState(
    specDelivery.nextState,
    otherArabica.requiredKg,
    otherArabica.roastProfile,
    'arabica',
    'standard'
  ).nextState;
  const stdDelivery = fulfillOrderState(stdState, otherArabica.id, {
    varietal: 'arabica',
    quality: 'standard',
  });
  assert.equal(stdDelivery.ok, true);
  assert.equal(stdDelivery.reputationGained, REPUTATION_GAIN_STANDARD);

  // At Tier 2 (15 Rep): Geisha Seeds unlock, grow in 12 watered days (4d/stage), regrow in 5 watered days!
  let t2 = makeState({ coins: 500, reputation: REPUTATION_TIER_2_MIN, activeToolIndex: 1 });
  assert.equal(getReputationTier(t2.reputation).tier, 2);
  const geishaBuy = buySeedsState(t2, GEISHA_SEED_PACK_QTY, GEISHA_SEED_PACK_COST, 'geisha');
  assert.equal(geishaBuy.ok, true);
  assert.equal(geishaBuy.nextState.inventory.geishaSeeds, 4);
  t2 = geishaBuy.nextState;

  // Till & plant Geisha at (14, 8)
  t2 = executeToolAt(t2, 14, 8).nextState;
  t2 = { ...t2, activeToolIndex: 4, activeSeedVarietal: 'geisha' };
  t2 = executeToolAt(t2, 14, 8).nextState;
  assert.equal(t2.tiles[8][14].varietal, 'geisha');
  assert.equal(t2.tiles[8][14].cropStage, 0);

  const waterGeishaDay = (s: SimulationState) => {
    const watered = executeToolAt(
      { ...s, activeToolIndex: 2, waterLevel: MAX_WATER, energy: MAX_ENERGY },
      14,
      8
    ).nextState;
    return advanceDayState(watered, () => 0.1).nextState;
  };

  for (let i = 0; i < 11; i++) t2 = waterGeishaDay(t2);
  assert.equal(t2.tiles[8][14].cropStage, 2, 'Geisha is still Stage 2 after 11 watered days');
  t2 = waterGeishaDay(t2);
  assert.equal(t2.tiles[8][14].cropStage, 3, 'Geisha ripens to Stage 3 on watered day 12');

  // Harvest Geisha -> +2 kg Geisha Cherries, then regrows in 5 watered days
  t2 = executeToolAt({ ...t2, activeToolIndex: 3 }, 14, 8).nextState;
  assert.equal(t2.inventory.geishaCherriesKg, 2);
  assert.equal(t2.tiles[8][14].cropStage, 2);
  for (let i = 0; i < 4; i++) t2 = waterGeishaDay(t2);
  assert.equal(t2.tiles[8][14].cropStage, 2);
  t2 = waterGeishaDay(t2);
  assert.equal(t2.tiles[8][14].cropStage, 3, 'Geisha regrows in 5 watered days');

  // At Tier 3 (40 Rep): Profile Presets Controller (320c) unlocks!
  const t3 = makeState({ coins: 400, reputation: REPUTATION_TIER_3_MIN });
  assert.equal(getReputationTier(t3.reputation).tier, 3);
  const presetsBuy = buyUpgradeState(t3, 'profilePresetsController');
  assert.equal(presetsBuy.ok, true);
  assert.equal(presetsBuy.nextState.inventory.upgrades.profilePresetsController, true);
  assert.equal(presetsBuy.nextState.coins, 400 - UPGRADE_COSTS.profilePresetsController);
});

test('Phase 5 14-day seasonal rollover (Spring -> Summer -> Autumn -> Spring) and Phase 5 save round-trip', () => {
  // Day 14 Spring -> Day 15 Summer Day 1
  const springEnd = makeState({ day: 14, season: 'spring', seasonDay: 14 });
  const toSummer = advanceDayState(springEnd, () => 0.1);
  assert.equal(toSummer.seasonChanged, true);
  assert.equal(toSummer.nextState.season, 'summer');
  assert.equal(toSummer.nextState.seasonDay, 1);
  assert.equal(toSummer.nextState.day, 15);

  // Day 28 Summer -> Day 29 Autumn Day 1
  const summerEnd = makeState({ day: 28, season: 'summer', seasonDay: 14 });
  const toAutumn = advanceDayState(summerEnd, () => 0.1);
  assert.equal(toAutumn.seasonChanged, true);
  assert.equal(toAutumn.nextState.season, 'autumn');
  assert.equal(toAutumn.nextState.seasonDay, 1);

  // Day 42 Autumn -> Day 43 Spring Day 1
  const autumnEnd = makeState({ day: 42, season: 'autumn', seasonDay: 14 });
  const toSpring = advanceDayState(autumnEnd, () => 0.1);
  assert.equal(toSpring.seasonChanged, true);
  assert.equal(toSpring.nextState.season, 'spring');
  assert.equal(toSpring.nextState.seasonDay, 1);

  // Save round-trip preserves season, seasonDay, reputation, quality: specialty, and evenlyDried
  let saveState = makeState({ day: 16, season: 'summer', seasonDay: 2, reputation: 42, coins: 900 });
  saveState = buyUpgradeState(saveState, 'profilePresetsController').nextState;
  const addEven = addItemToSlots(saveState.backpackSlots, 'geisha_green_beans', 4, {
    evenlyDried: true,
  });
  const addSpec = addItemToSlots(addEven.slots, 'geisha_roast_light', 2, {
    quality: 'specialty',
  });
  saveState = {
    ...saveState,
    backpackSlots: addSpec.slots,
    inventory: syncDerivedInventory(addSpec.slots, saveState.inventory.upgrades),
  };

  const raw = serializeFarmSave(saveState, { mode: 'manual', soundVolume: 0.8, muted: false });
  const parsed = parseFarmSave(JSON.stringify(raw));
  assert.ok(parsed);
  assert.equal(parsed.sim.season, 'summer');
  assert.equal(parsed.sim.seasonDay, 2);
  assert.equal(parsed.sim.reputation, 42);
  assert.equal(parsed.sim.inventory?.upgrades.profilePresetsController, true);
  assert.equal(
    getSlotItemCount(parsed.sim.backpackSlots ?? [], 'geisha_green_beans', { evenlyDried: true }),
    4
  );
  assert.equal(
    getSlotItemCount(parsed.sim.backpackSlots ?? [], 'geisha_roast_light', {
      quality: 'specialty',
    }),
    2
  );
});

test('AGENTS.md safeguards: save schemaVersion + legacy version migration, seeded PRNG, and semantic input map', () => {
  // 1. Plain-JSON save emits top-level schemaVersion and accepts legacy version field
  const state = makeState({ day: 6, coins: 420 });
  const raw = serializeFarmSave(state, { mode: 'auto', soundVolume: 0.7, muted: false });
  assert.equal(raw.schemaVersion, SAVE_SCHEMA_VERSION);
  assert.ok(parseFarmSave(JSON.stringify(raw)));

  const legacyPayload = { ...raw, version: SAVE_SCHEMA_VERSION } as Record<string, unknown>;
  delete legacyPayload.schemaVersion;
  const migrated = parseFarmSave(JSON.stringify(legacyPayload));
  assert.ok(migrated, 'legacy saves using version must still load cleanly');
  assert.equal(migrated.sim.day, 6);

  const badVersion = { ...raw, schemaVersion: 999 };
  assert.equal(parseFarmSave(JSON.stringify(badVersion)), null);

  // 2. Deterministic seeded PRNG reproduces identical sequences
  const rngA = createSeededRng(hashSeed('hillside', 12));
  const rngB = createSeededRng(hashSeed('hillside', 12));
  for (let i = 0; i < 8; i++) {
    assert.equal(rngA(), rngB());
  }
  const weatherRngA = createStateRng('hillside', 5, 'summer', 'weather');
  const weatherRngB = createStateRng('hillside', 5, 'summer', 'weather');
  assert.equal(weatherRngA(), weatherRngB());

  // 3. Semantic InputAction mapping resolves keys and movement vector
  assert.equal(mapKeyCodeToAction('KeyW'), 'MOVE_UP');
  assert.equal(mapKeyCodeToAction('ArrowUp'), 'MOVE_UP');
  assert.equal(mapKeyCodeToAction('KeyE'), 'INTERACT');
  assert.equal(mapKeyCodeToAction('Space'), 'INTERACT');
  assert.equal(mapKeyCodeToAction('Escape'), 'CANCEL');
  assert.equal(getToolIndexForAction(mapKeyCodeToAction('Digit3')!), 2);
  const held = new Set([mapKeyCodeToAction('KeyD')!, mapKeyCodeToAction('ArrowUp')!]);
  assert.deepEqual(getMoveVectorFromActions(held), { vx: 1, vy: -1 });
});

test('Farmer directional facing hysteresis, distance-driven walkPhase, and smooth moveBlend', () => {
  // Deadzone preserves last non-zero facing when idle or near-zero velocity
  assert.equal(resolveFacingDirection(0, 0, 'left'), 'left');
  assert.equal(resolveFacingDirection(0.02, -0.03, 'up'), 'up');

  // Hysteresis prevents rapid flicker along near-45-degree diagonals
  assert.equal(resolveFacingDirection(0.7, 0.72, 'right'), 'right');
  assert.equal(resolveFacingDirection(0.5, 0.8, 'right'), 'down'); // > 1.22x ratio switches
  assert.equal(resolveFacingDirection(0.72, -0.7, 'up'), 'up');
  assert.equal(resolveFacingDirection(0.72, 0.7, 'up'), 'down');
  assert.equal(resolveFacingDirection(-0.8, -0.5, 'up'), 'left');

  // Distance-driven walkPhase advances by actualSpeed * dt * STRIDE_FREQ, not raw elapsed time
  const loco = createFarmerLocomotionState('down');
  let sawStep = false;
  for (let i = 0; i < 40; i++) {
    if (stepFarmerLocomotion(loco, 0, 1, 0, 0.016)) sawStep = true;
  }
  assert.equal(loco.walkPhase, 0, 'blocked/stationary movement must not advance walkPhase');
  assert.equal(loco.moveBlend, 0, 'stationary farmer stays settled at moveBlend 0');
  assert.equal(sawStep, false);

  const speed = 180;
  const dt = 0.02;
  stepFarmerLocomotion(loco, 1, 0, speed, dt);
  assert.equal(loco.facing, 'right');
  assert.ok(Math.abs(loco.walkPhase - speed * dt * STRIDE_FREQ) < 1e-9);
  assert.ok(loco.moveBlend > 0 && loco.moveBlend < 1);

  // Moving multiple frames reaches full blend and emits footstep half-stride events
  for (let i = 0; i < 20; i++) {
    if (stepFarmerLocomotion(loco, 1, 0, speed, dt)) sawStep = true;
  }
  assert.equal(sawStep, true, 'crossing half-stride must trigger step event');
  assert.ok(loco.moveBlend > 0.95);

  // Stopping smoothly damps moveBlend back toward 0 without snapping and keeps facing
  stepFarmerLocomotion(loco, 0, 0, 0, dt);
  assert.equal(loco.facing, 'right');
  assert.ok(loco.moveBlend > 0.4 && loco.moveBlend < 0.98);
  for (let i = 0; i < 40; i++) {
    stepFarmerLocomotion(loco, 0, 0, 0, 0.03);
  }
  assert.equal(loco.moveBlend, 0);
  assert.equal(loco.facing, 'right');
});

test('16x16 sub-tile design grid constants lock exact world proportions and two-tier strokes', () => {
  assert.equal(TILE_SIZE, 64);
  assert.equal(DESIGN_GRID_SUBDIVISIONS, 16);
  assert.equal(DESIGN_UNIT, 4);
  assert.equal(du(1), 4);
  assert.equal(du(16), 64);
  assert.equal(STROKE_OUTER, 2);
  assert.equal(STROKE_INNER, 1);
  assert.equal(MIN_FEATURE_SIZE, 4);
});

test('Unified 10-slot hotbar, Tab row-cycling, swap/merge/split, lock-sort, tool protection, and v1->v2 migration', () => {
  assert.equal(HOTBAR_SLOTS, 10);
  assert.equal(BACKPACK_BASE_CAPACITY, 10);
  assert.equal(BACKPACK_LARGE_CAPACITY, 20);
  assert.equal(SAVE_SCHEMA_VERSION, 6);

  // Input mapping covers 1..0 hotbar, Tab row cycle, and I/B journal toggle
  assert.equal(mapKeyCodeToAction('Digit0'), 'SELECT_HOTBAR_10');
  assert.equal(getHotbarIndexForAction('SELECT_HOTBAR_10'), 9);
  assert.equal(mapKeyCodeToAction('Tab'), 'CYCLE_HOTBAR_ROW');
  assert.equal(mapKeyCodeToAction('KeyI'), 'TOGGLE_BACKPACK');
  assert.equal(mapKeyCodeToAction('KeyB'), 'TOGGLE_BACKPACK');

  // Initial backpack has 5 core tools in slots 0..4 and starter seeds in slots 5..6
  const initialSlots = createInitialBackpackSlots(BACKPACK_BASE_CAPACITY);
  assert.equal(initialSlots.length, 10);
  for (let i = 0; i < CORE_TOOL_ITEM_IDS.length; i++) {
    assert.equal(initialSlots[i]?.itemId, CORE_TOOL_ITEM_IDS[i]);
  }
  assert.equal(initialSlots[5]?.itemId, 'arabica_seeds');
  assert.equal(initialSlots[6]?.itemId, 'bourbon_seeds');

  // Tab row-cycling stays on Row 0 with 10 slots, cycles 0 <-> 1 with 20 slots
  let state = makeState({ backpackSlots: initialSlots });
  const rowSingle = cycleHotbarRowState(state, 1);
  assert.equal(rowSingle.changed, false);
  assert.equal(rowSingle.nextState.activeHotbarRow, 0);
  state = buyUpgradeState({ ...state, coins: 400 }, 'largeBackpack').nextState;
  assert.equal(state.backpackCapacity, 20);
  const rowTo2 = cycleHotbarRowState(state, 1);
  assert.equal(rowTo2.changed, true);
  assert.equal(rowTo2.nextState.activeHotbarRow, 1);
  assert.equal(cycleHotbarRowState(rowTo2.nextState, 1).nextState.activeHotbarRow, 0);

  // Equipping Hoe (col 1) tills meadow; equipping Arabica seeds (col 5) plants directly
  state = { ...state, activeHotbarRow: 0, activeHotbarCol: 1 };
  assert.equal(getEquippedSlot(state)?.itemId, 'tool_hoe');
  state = executeEquippedSlotAt(state, 14, 8).nextState;
  assert.equal(state.tiles[8][14].soil, 'dry');

  state = { ...state, activeHotbarCol: 5 };
  assert.equal(getEquippedSlot(state)?.itemId, 'arabica_seeds');
  state = executeEquippedSlotAt(state, 14, 8).nextState;
  assert.equal(state.tiles[8][14].cropStage, 0);
  assert.equal(state.tiles[8][14].varietal, 'arabica');

  // Swap, merge, split, and Row I lock-sort
  const swapped = swapOrMergeSlots(state.backpackSlots, 0, 9);
  assert.equal(swapped[9]?.itemId, 'tool_pickaxe');
  assert.equal(swapped[0], null);

  const withWood = addItemToSlots(swapped, 'wood', 10).slots;
  const woodIdx = withWood.findIndex((s) => s?.itemId === 'wood');
  assert.ok(woodIdx >= 0);
  const splitRes = splitSlotStack(withWood, woodIdx);
  assert.equal(splitRes.ok, true);
  assert.equal(getSlotItemCount(splitRes.slots, 'wood'), 10);
  assert.equal(splitRes.slots[woodIdx]?.qty, 5);

  // Protect Row I (protectedPrefixCount = 10) keeps Row I slots untouched while sorting Row II
  const lockedSorted = sortItemSlots(splitRes.slots, { protectedPrefixCount: 10 });
  assert.equal(lockedSorted[9]?.itemId, 'tool_pickaxe');
  assert.equal(lockedSorted[0]?.itemId, 'wood');
  assert.equal(lockedSorted[0]?.qty, 5);

  // Chest transfer rejects core tools by default
  const emptyChest = Array.from({ length: CHEST_CAPACITY }, () => null);
  const blockedToolMove = transferSlotItem(lockedSorted, emptyChest, 9);
  assert.equal(blockedToolMove.moved, 0);

  // Save v1 -> v2 lossless migration injects missing 5 core tools while preserving items
  const legacyV1Save = {
    schemaVersion: 1,
    meta: { day: 3, timeMinutes: 600, mode: 'auto', savedAtIso: '2026-01-01T00:00:00.000Z' },
    soundVolume: 0.7,
    muted: false,
    mapId: HILLSIDE_FARM_MAP.id,
    day: 3,
    season: 'spring',
    seasonDay: 3,
    timeMinutes: 600,
    weather: 'sunny',
    tomorrowWeather: 'sunny',
    reputation: 4,
    energy: 100,
    coins: 350,
    backpackCapacity: 12,
    backpackSlots: [
      { itemId: 'arabica_seeds', qty: 6 },
      { itemId: 'wood', qty: 8 },
      { itemId: 'stone', qty: 5 },
      null, null, null, null, null, null, null, null, null,
    ],
    upgrades: state.inventory.upgrades,
    activeToolIndex: 1,
    activeSeedVarietal: 'arabica',
    waterLevel: 80,
    dryingRack: createEmptyDryingRack(),
    placedObjects: [],
    extraDryingRacks: {},
    chests: {},
    caffeinatedMinutesRemaining: 0,
    orders: generateDailyOrders(3, 4),
    tiles: createInitialTiles(HILLSIDE_FARM_MAP),
  };
  const migratedV2 = parseFarmSave(JSON.stringify(legacyV1Save));
  assert.ok(migratedV2, 'v1 save must migrate cleanly to v2');
  const migratedSlots = migratedV2.sim.backpackSlots ?? [];
  for (const toolId of CORE_TOOL_ITEM_IDS) {
    assert.equal(
      getSlotItemCount(migratedSlots, toolId),
      1,
      `migrated v1 save must contain core tool ${toolId}`
    );
  }
  assert.equal(getSlotItemCount(migratedSlots, 'arabica_seeds'), 6);
  assert.equal(getSlotItemCount(migratedSlots, 'wood'), 8);
  assert.equal(getSlotItemCount(migratedSlots, 'stone'), 5);
});

test('character-anchored scale budget enforces category proportions and rejects drift', () => {
  // Canonical catalog must pass all category bounds strictly
  assert.doesNotThrow(() => assertScaleBudgetValid(ASSET_SCALE_SPECS));

  // Farmer yardstick: balanced 25 du tall x 13 du wide
  assert.equal(CHARACTER_HEIGHT_DU, 25);
  assert.equal(CHARACTER_WIDTH_DU, 13);
  assert.equal(ASSET_SCALE_SPECS.farmer.visualHeightDu, 25);
  assert.equal(ASSET_SCALE_SPECS.farmer.visualWidthDu, 13);

  // Waist-high coffee crop rows stay <= 12 du for clear sightlines
  for (const id of ['crop_stage_0', 'crop_stage_1', 'crop_stage_2', 'crop_stage_3']) {
    const spec = ASSET_SCALE_SPECS[id];
    assert.ok(spec, `missing scale spec for ${id}`);
    assert.ok(spec.visualHeightDu >= 4 && spec.visualHeightDu <= SCALE_LANDMARKS.waistHeightDu);
  }

  // Shrubs stay shoulder-height (14-18 du) and shorter than Farmer
  assert.ok(ASSET_SCALE_SPECS.bush.visualHeightDu >= 14 && ASSET_SCALE_SPECS.bush.visualHeightDu <= 18);
  assert.ok(ASSET_SCALE_SPECS.bush.visualHeightDu < CHARACTER_HEIGHT_DU);

  // Trees tower >= 2x character height with 16 du trunk base and 36-48 du canopy spread
  for (const id of ['pine_tree', 'canopy_tree']) {
    const spec = ASSET_SCALE_SPECS[id];
    assert.ok(spec.visualHeightDu >= CHARACTER_HEIGHT_DU * 2);
    assert.equal(spec.baseFootprintDu, 16);
    assert.ok(spec.visualWidthDu >= 36 && spec.visualWidthDu <= 48);
  }

  // Structures provide >= 30 du doorway/eave clearance above the 25 du Farmer
  for (const id of ['cabin', 'drying_shed']) {
    const spec = ASSET_SCALE_SPECS[id];
    assert.ok((spec.clearanceDu ?? 0) >= SCALE_LANDMARKS.doorwayClearanceMinDu);
    assert.ok((spec.clearanceDu ?? 0) > CHARACTER_HEIGHT_DU);
  }

  // Intentional out-of-bounds fixture specs must produce violations and fail assertScaleBudgetValid
  const oversizedCrop = validateAssetSpec({
    id: 'bad_crop',
    category: 'clutter_crop',
    visualHeightDu: 16,
    visualWidthDu: 12,
    canvasWidthDu: 16,
    canvasHeightDu: 18,
  });
  assert.ok(oversizedCrop.length > 0, 'oversized 16 du crop must violate clutter_crop ceiling');

  const tinyTree = validateAssetSpec({
    id: 'bad_tree',
    category: 'tree',
    visualHeightDu: 30,
    visualWidthDu: 40,
    baseFootprintDu: 16,
    canvasWidthDu: 44,
    canvasHeightDu: 34,
  });
  assert.ok(tinyTree.length > 0, '30 du tree must violate 2x character height minimum');

  const lowDoorCabin = validateAssetSpec({
    id: 'bad_cabin',
    category: 'structure',
    visualHeightDu: 64,
    visualWidthDu: 56,
    clearanceDu: 20,
    canvasWidthDu: 60,
    canvasHeightDu: 68,
  });
  assert.ok(lowDoorCabin.length > 0, '20 du doorway must violate >= 30 du clearance rule');

  assert.throws(
    () =>
      assertScaleBudgetValid({
        bad_tree: {
          id: 'bad_tree',
          category: 'tree',
          visualHeightDu: 30,
          visualWidthDu: 40,
          baseFootprintDu: 16,
          canvasWidthDu: 44,
          canvasHeightDu: 34,
        },
      }),
    /Scale budget violations detected/
  );
});

test('4-bit cardinal bitmasking and continuous 2D smooth ground noise are deterministic', () => {
  assert.equal(CARDINAL_MASK_COUNT, 16);
  assert.equal(BIT_N, 1);
  assert.equal(BIT_E, 2);
  assert.equal(BIT_S, 4);
  assert.equal(BIT_W, 8);

  // Small 5x5 boolean grid testing isolated, straight, corner, T-junction, cross, and grid edges
  const grid = [
    [1, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ];
  const hasTile = (x: number, y: number): boolean =>
    y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === 1;

  // Isolated top-left corner at grid boundary -> 0
  assert.equal(computeCardinalMask(0, 0, hasTile), 0);
  assert.equal(isEdgeExposed(0, BIT_N), true);
  assert.equal(hasCardinalNeighbor(0, BIT_E), false);

  // Left endcap (1,1) connects only East
  assert.equal(computeCardinalMask(1, 1, hasTile), BIT_E);
  // T-junction (2,1) connects E + S + W = 14
  assert.equal(computeCardinalMask(2, 1, hasTile), BIT_E | BIT_S | BIT_W);
  // Vertical straight bridge (2,2) connects N + S = 5
  assert.equal(computeCardinalMask(2, 2, hasTile), BIT_N | BIT_S);
  // 4-way cross (2,3) connects N + E + S + W = 15
  assert.equal(computeCardinalMask(2, 3, hasTile), BIT_N | BIT_E | BIT_S | BIT_W);
  assert.equal(isEdgeExposed(15, BIT_S), false);
  // Bottom endcap (2,4) at grid boundary connects only North
  assert.equal(computeCardinalMask(2, 4, hasTile), BIT_N);

  // Horizontal straight strip & corner check
  const cornerCoords = new Set(['2,2', '2,1', '3,2']);
  assert.equal(computeCardinalMask(2, 2, (x, y) => cornerCoords.has(`${x},${y}`)), BIT_N | BIT_E);
  const hStripCoords = new Set(['1,2', '2,2', '3,2']);
  assert.equal(computeCardinalMask(2, 2, (x, y) => hStripCoords.has(`${x},${y}`)), BIT_E | BIT_W);

  // Continuous 2D smooth value noise & fBM determinism, [0,1] bounds, and spatial continuity
  const seed = hashSeed('hillside-meadow-noise');
  const a1 = valueNoise2D(12.35, -4.8, seed);
  const a2 = valueNoise2D(12.35, -4.8, seed);
  assert.equal(a1, a2, 'valueNoise2D must be deterministic');

  const f1 = fbm2D(12.35, -4.8, seed, 3);
  const f2 = fbm2D(12.35, -4.8, seed, 3);
  assert.equal(f1, f2, 'fbm2D must be deterministic');

  // Continuity: small world step yields small smooth delta, and all samples stay within [0, 1]
  let maxStepDelta = 0;
  let prev = fbm2D(0, 1.5, seed, 3);
  for (let i = 0; i <= 50; i++) {
    const x = i * 0.05;
    const v = valueNoise2D(x, 1.5, seed);
    const f = fbm2D(x, 1.5, seed, 3);
    assert.ok(v >= 0 && v <= 1, `valueNoise2D out of [0,1]: ${v}`);
    assert.ok(f >= 0 && f <= 1, `fbm2D out of [0,1]: ${f}`);
    maxStepDelta = Math.max(maxStepDelta, Math.abs(f - prev));
    prev = f;
  }
  assert.ok(maxStepDelta < 0.25, `fbm2D should vary smoothly across small steps, got ${maxStepDelta}`);
});

test('8-bit inner-corner cobblestone bitmask detects concave L-turns, T-junctions, and 4-way crosses without false positives on 2x2 plazas', () => {
  const evalInner = (set: Set<string>, x: number, y: number) => {
    const match = (nx: number, ny: number) => set.has(`${nx},${ny}`);
    return computeInnerCornerMask(x, y, computeCardinalMask(x, y, match), match);
  };

  // 1. L-turn (N + E neighbors, NE diagonal open) -> CORNER_NE only
  const lTurn = new Set(['2,2', '2,1', '3,2']);
  const lMask = evalInner(lTurn, 2, 2);
  assert.equal(lMask, CORNER_NE);
  assert.equal(hasInnerCorner(lMask, CORNER_NE), true);
  assert.equal(hasInnerCorner(lMask, CORNER_SW), false);

  // 2. Filled 2x2 plaza (N + E + NE all filled) -> zero exposed inner corners on (2,2)
  const plaza = new Set(['2,2', '2,1', '3,2', '3,1']);
  assert.equal(evalInner(plaza, 2, 2), 0);

  // 3. T-junction (E + S + W, SE and SW diagonals open) -> CORNER_SE | CORNER_SW
  const tJunc = new Set(['2,2', '1,2', '3,2', '2,3']);
  assert.equal(evalInner(tJunc, 2, 2), CORNER_SE | CORNER_SW);

  // 4. 4-way cross (N + E + S + W, all 4 diagonals open) -> all 4 inner corners
  const cross = new Set(['2,2', '2,1', '3,2', '2,3', '1,2']);
  assert.equal(evalInner(cross, 2, 2), CORNER_NE | CORNER_SE | CORNER_SW | CORNER_NW);

  // 5. Straight strip & isolated tile -> zero inner corners
  const straight = new Set(['1,2', '2,2', '3,2']);
  assert.equal(evalInner(straight, 2, 2), 0);
  assert.equal(evalInner(new Set(['0,0']), 0, 0), 0);

  // 6. Updated padded stone_path (18x18 du) & South-skirt terrace_wall (16x24 du) stay scale-valid
  assert.equal(ASSET_SCALE_SPECS.stone_path.canvasWidthDu, 18);
  assert.equal(ASSET_SCALE_SPECS.terrace_wall.canvasHeightDu, 24);
  assert.doesNotThrow(() => assertScaleBudgetValid(ASSET_SCALE_SPECS));
});

test('shared riverSpline helper stays deterministic, smooth, and strictly ordered across map height & bleed', () => {
  let prevCenter = getRiverCenterX(-144);
  for (let wy = -144; wy <= 1080; wy += 16) {
    const cx = getRiverCenterX(wy);
    const span = sampleRiverSpan(wy);
    // Determinism check
    assert.equal(getRiverBankX(wy, 'left', 'outer'), span.leftOuter);
    assert.equal(getRiverBankX(wy, 'left', 'inner'), span.leftInner);
    assert.equal(getRiverBankX(wy, 'right', 'inner'), span.rightInner);
    assert.equal(getRiverBankX(wy, 'right', 'outer'), span.rightOuter);
    // Strict monotonic separation
    assert.ok(span.leftOuter < span.leftInner, `outerL < innerL violated at y=${wy}`);
    assert.ok(span.leftInner < span.rightInner, `innerL < innerR violated at y=${wy}`);
    assert.ok(span.rightInner < span.rightOuter, `innerR < outerR violated at y=${wy}`);
    // Minimum channel width
    assert.ok(
      span.width >= STREAM_MIN_HALF_WIDTH * 2 - 1e-6,
      `channel width too narrow (${span.width}) at y=${wy}`
    );
    // Smooth low-frequency drift (no jagged straight-line jumps across 16px steps)
    if (wy > -144) {
      assert.ok(
        Math.abs(cx - prevCenter) < 6,
        `river centerline jumped ${Math.abs(cx - prevCenter)} at y=${wy}`
      );
    }
    prevCenter = cx;
  }
});

test('studio-ready assetCatalog covers all 5 canonical gameplay domains cleanly while staying decoupled from scaleBudget categories', () => {
  assert.deepEqual([...ASSET_DOMAINS], ['machines', 'crops', 'environment', 'structures', 'characters']);

  const summary = listDomainSummary();
  for (const domain of ASSET_DOMAINS) {
    const entries = getAssetsByDomain(domain);
    assert.ok(entries.length > 0, `domain "${domain}" must contain registered assets`);
    assert.equal(summary[domain].count, entries.length);
  }

  // Zero duplicate ids and every scaleBudgetKey resolves to a valid ASSET_SCALE_SPECS entry
  const seen = new Set<string>();
  for (const entry of ASSET_CATALOG) {
    assert.equal(seen.has(entry.id), false, `duplicate catalog asset id: ${entry.id}`);
    seen.add(entry.id);
    assert.equal(getAssetCatalogEntry(entry.id), entry);
    assert.ok(
      ASSET_SCALE_SPECS[entry.scaleBudgetKey],
      `catalog entry "${entry.id}" points to missing scaleBudgetKey "${entry.scaleBudgetKey}"`
    );
  }

  // All 10 modular character part options registered cleanly under characters domain
  const partEntries = getCharacterPartEntries();
  assert.equal(partEntries.length, 10);
  const expectedPartIds = [
    'char_hair_bob',
    'char_hair_twin_tails',
    'char_hair_short_crop',
    'char_hat_beanie',
    'char_hat_sun_hat',
    'char_hat_none',
    'char_outfit_roaster_apron',
    'char_outfit_work_vest',
    'char_pack_leather_pack',
    'char_pack_none',
  ];
  for (const id of expectedPartIds) {
    const hit = getAssetCatalogEntry(id);
    assert.ok(hit, `missing modular character catalog entry "${id}"`);
    assert.equal(hit.domain, 'characters');
    assert.equal(hit.scaleBudgetKey, 'farmer');
  }
});

test('CharacterAppearance schema sanitization and pure mathematical derivePartPalette produce deterministic shading', () => {
  // Default appearance passes sanitization verbatim
  assert.equal(
    appearanceEquals(sanitizeCharacterAppearance(DEFAULT_CHARACTER_APPEARANCE), DEFAULT_CHARACTER_APPEARANCE),
    true
  );

  // Invalid style IDs and malformed hex strings safely fall back to defaults while valid hexes normalize to 24-bit numbers
  const sanitized = sanitizeCharacterAppearance({
    skinTone: 'not-a-color' as unknown as number,
    hairStyle: 'mohawk' as never,
    hairColor: '#2E1E1A' as unknown as number,
    hatStyle: 'sun_hat',
    hatColor: '#123' as unknown as number,
    outfitStyle: 'work_vest',
    outfitColor: 0x2f5d50,
    packStyle: 'none',
    packColor: 0x8a5638,
  });
  assert.equal(sanitized.skinTone, DEFAULT_CHARACTER_APPEARANCE.skinTone);
  assert.equal(sanitized.hairStyle, DEFAULT_CHARACTER_APPEARANCE.hairStyle);
  assert.equal(sanitized.hairColor, 0x2e1e1a);
  assert.equal(sanitized.hatStyle, 'sun_hat');
  assert.equal(sanitized.hatColor, DEFAULT_CHARACTER_APPEARANCE.hatColor);
  assert.equal(sanitized.outfitStyle, 'work_vest');
  assert.equal(sanitized.outfitColor, 0x2f5d50);
  assert.equal(sanitized.packStyle, 'none');

  // Mathematical palette derivation: highlight >= base >= shadow >= strokeInner in luminance, deterministic
  const luma = (hex: number): number => {
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const hex of [
    ...CHARACTER_COLOR_PRESETS.hairColors,
    ...CHARACTER_COLOR_PRESETS.hatColors,
    ...CHARACTER_COLOR_PRESETS.outfitColors,
    ...CHARACTER_COLOR_PRESETS.skinTones,
    ...CHARACTER_COLOR_PRESETS.packColors,
  ]) {
    const p1 = derivePartPalette(hex);
    const p2 = derivePartPalette(hex);
    assert.deepEqual(p1, p2);
    assert.ok(luma(p1.highlight) >= luma(p1.base), `highlight must be >= base for ${hex.toString(16)}`);
    assert.ok(luma(p1.shadow) <= luma(p1.base), `shadow must be <= base for ${hex.toString(16)}`);
    assert.ok(luma(p1.strokeInner) <= luma(p1.shadow), `strokeInner must be <= shadow for ${hex.toString(16)}`);
    assert.equal(typeof deriveBlushHex(hex), 'number');
  }
});

test('Domain lifecycle processors stay isolated and v2 -> v3 + v3 -> v3 saves preserve domain state & CharacterAppearance', () => {
  // 1. Pure domain processors operate strictly on their own slices
  const envStep = advanceEnvironmentDay(
    { season: 'spring', seasonDay: 14, weather: 'sunny', tomorrowWeather: 'rainy' },
    HILLSIDE_FARM_MAP.id,
    15,
    () => 0.2
  );
  assert.equal(envStep.seasonChanged, true);
  assert.equal(envStep.nextEnvironment.season, 'summer');
  assert.equal(envStep.nextEnvironment.seasonDay, 1);
  assert.equal(envStep.nextEnvironment.weather, 'rainy');

  // Clear starter crops on a copy so only our test tile at (14, 8) grows
  const baseTiles = createInitialTiles(HILLSIDE_FARM_MAP).map((row) =>
    row.map((tile) => ({
      ...tile,
      soil: 'none' as 'none' | 'dry' | 'wet',
      cropStage: null as 0 | 1 | 2 | 3 | null,
      growthDays: 0,
    }))
  );
  baseTiles[8][14] = {
    ...baseTiles[8][14],
    soil: 'wet',
    cropStage: 0,
    varietal: 'arabica',
    growthDays: 1,
  };
  const cropsStep = advanceCropsDay(baseTiles, 'sunny');
  assert.equal(cropsStep.grownCount, 1);
  assert.equal(cropsStep.nextTiles[8][14].cropStage, 1);
  assert.equal(cropsStep.nextTiles[8][14].soil, 'dry');

  const machinesStep = advanceMachinesDay(
    {
      dryingRack: {
        status: 'drying',
        batchKg: 6,
        varietal: 'bourbon',
        daysRemaining: 1,
        totalDays: 2,
        evenlyDried: true,
        rakedToday: true,
      },
      extraDryingRacks: {},
      chests: {},
      placedMachines: [],
      machineTiers: createInitialMachineTiers(),
      wetMillStations: createInitialWetMillStations(),
    },
    'spring',
    'sunny',
    false
  );
  assert.equal(machinesStep.curedBeansKg, 6);
  assert.equal(machinesStep.nextMachines.dryingRack.status, 'ready');
  assert.equal(machinesStep.nextMachines.dryingRack.rakedToday, false);

  // 2. CharacterAppearance update persists across day rollover without leaking across domains
  let state = makeState({ day: 4, coins: 500 });
  state = updateCharacterAppearanceState(state, {
    hairStyle: 'twin_tails',
    hairColor: 0x9c4c34,
    hatStyle: 'sun_hat',
    hatColor: 0xd9b574,
    outfitStyle: 'work_vest',
    outfitColor: 0x2f5d50,
    packStyle: 'none',
  });
  const recovered = recoverCharacterDay(state.characters, state.inventory.upgrades);
  assert.equal(recovered.energy, MAX_ENERGY);
  assert.equal(recovered.appearance.hairStyle, 'twin_tails');
  assert.equal(recovered.appearance.hatStyle, 'sun_hat');

  const rolled = advanceDayState(state, () => 0.25).nextState;
  assert.equal(rolled.characters.appearance.hairStyle, 'twin_tails');
  assert.equal(rolled.characters.appearance.outfitStyle, 'work_vest');
  assert.equal(rolled.characters.appearance.packStyle, 'none');

  // 3. Current schema serialization emits nested domains and round-trips custom CharacterAppearance
  const rawSave = serializeFarmSave(rolled, { mode: 'manual', soundVolume: 0.65, muted: false });
  assert.equal(rawSave.schemaVersion, SAVE_SCHEMA_VERSION);
  assert.equal(rawSave.environment.season, rolled.season);
  assert.equal(rawSave.characters.appearance.hairStyle, 'twin_tails');
  assert.equal(rawSave.characters.appearance.hatStyle, 'sun_hat');
  assert.equal(rawSave.characters.appearance.outfitStyle, 'work_vest');
  assert.equal(rawSave.characters.appearance.packStyle, 'none');

  const parsedSave = parseFarmSave(JSON.stringify(rawSave));
  assert.ok(parsedSave, 'current domain-grouped save must parse cleanly');
  assert.equal(parsedSave.sim.characters?.appearance.hairStyle, 'twin_tails');
  assert.equal(parsedSave.sim.characters?.appearance.hatColor, 0xd9b574);
  assert.equal(parsedSave.sim.characters?.appearance.packStyle, 'none');

  // 4. Legacy flat v2 save migrates cleanly into v4 domains with default CharacterAppearance
  const legacyV2Save = {
    schemaVersion: 2,
    meta: { day: 7, timeMinutes: 540, mode: 'auto', savedAtIso: '2026-06-01T00:00:00.000Z' },
    soundVolume: 0.8,
    muted: false,
    mapId: HILLSIDE_FARM_MAP.id,
    day: 7,
    season: 'summer',
    seasonDay: 2,
    timeMinutes: 540,
    weather: 'misty',
    tomorrowWeather: 'sunny',
    reputation: 18,
    energy: 88,
    coins: 610,
    backpackCapacity: BACKPACK_BASE_CAPACITY,
    backpackSlots: createInitialBackpackSlots(BACKPACK_BASE_CAPACITY),
    upgrades: state.inventory.upgrades,
    activeHotbarRow: 0,
    activeHotbarCol: 2,
    lockHotbarOnSort: true,
    activeToolIndex: 2,
    activeSeedVarietal: 'bourbon',
    waterLevel: 90,
    dryingRack: createEmptyDryingRack(),
    placedObjects: [],
    extraDryingRacks: {},
    chests: {},
    caffeinatedMinutesRemaining: 45,
    orders: generateDailyOrders(7, 18),
    tiles: createInitialTiles(HILLSIDE_FARM_MAP),
  };
  const migratedV4 = parseFarmSave(JSON.stringify(legacyV2Save));
  assert.ok(migratedV4, 'v2 flat save must migrate cleanly to v4');
  assert.equal(migratedV4.sim.environment?.season, 'summer');
  assert.equal(migratedV4.sim.environment?.weather, 'misty');
  assert.equal(migratedV4.sim.crops?.activeSeedVarietal, 'bourbon');
  assert.equal(migratedV4.sim.characters?.energy, 88);
  assert.equal(migratedV4.sim.characters?.caffeinatedMinutesRemaining, 45);
  assert.equal(
    appearanceEquals(migratedV4.sim.characters!.appearance, DEFAULT_CHARACTER_APPEARANCE),
    true,
    'migrated v2 save must default missing CharacterAppearance cleanly'
  );
});

test('Phase 7A: multi-location map registry, warp landing walkability, and Highland Village 48x36 waypoint walkability', () => {
  assert.equal(WORLD_MAPS.hillside_farm.cols, 24);
  assert.equal(WORLD_MAPS.hillside_farm.rows, 16);
  assert.equal(WORLD_MAPS.highland_town.cols, 48);
  assert.equal(WORLD_MAPS.highland_town.rows, 36);

  const farmTiles = buildTilesFromWorldMap(getWorldMap('hillside_farm'));
  const townTiles = buildTilesFromWorldMap(getWorldMap('highland_town'));

  // Every east trailhead warp on Hillside Farm must target Highland Town and land on a walkable tile
  const eastFarmWarps = HILLSIDE_FARM_MAP.warps.filter((w) => w.targetMap === 'highland_town');
  assert.ok(eastFarmWarps.length > 0, 'farm must expose east trailhead warps');
  for (const w of eastFarmWarps) {
    assert.equal(findWarpAt(HILLSIDE_FARM_MAP, w.tx, w.ty), w);
    assert.equal(w.targetMap, 'highland_town');
    assert.equal(
      isTileWalkable(farmTiles, w.tx, w.ty),
      true,
      `farm warp trigger (${w.tx},${w.ty}) must be walkable`
    );
    assert.equal(
      isTileWalkable(townTiles, w.targetTx, w.targetTy),
      true,
      `town landing (${w.targetTx},${w.targetTy}) must be walkable`
    );
    // Landing tile should NOT immediately re-trigger a return warp
    assert.equal(
      findWarpAt(HIGHLAND_TOWN_MAP, w.targetTx, w.targetTy),
      null,
      `town landing (${w.targetTx},${w.targetTy}) must not sit on a return warp`
    );
  }

  // Every warp on Highland Town must return cleanly to walkable Hillside Farm tiles
  assert.ok(HIGHLAND_TOWN_MAP.warps.length > 0, 'town must expose west trailhead warps');
  for (const w of HIGHLAND_TOWN_MAP.warps) {
    assert.equal(findWarpAt(HIGHLAND_TOWN_MAP, w.tx, w.ty), w);
    assert.equal(w.targetMap, 'hillside_farm');
    assert.equal(
      isTileWalkable(townTiles, w.tx, w.ty),
      true,
      `town warp trigger (${w.tx},${w.ty}) must be walkable`
    );
    assert.equal(
      isTileWalkable(farmTiles, w.targetTx, w.targetTy),
      true,
      `farm landing (${w.targetTx},${w.targetTy}) must be walkable`
    );
    assert.equal(
      findWarpAt(HILLSIDE_FARM_MAP, w.targetTx, w.targetTy),
      null,
      `farm landing (${w.targetTx},${w.targetTy}) must not sit on an east warp`
    );
  }

  // Every Regular's morningStop and every schedule waypoint must be strictly walkable on Highland Town
  for (const id of REGULAR_IDS) {
    const def = REGULARS_CATALOG[id];
    assert.equal(
      isTileWalkable(townTiles, def.morningStop.tx, def.morningStop.ty),
      true,
      `${def.name} morningStop (${def.morningStop.tx},${def.morningStop.ty}) must be walkable`
    );
    for (let li = 0; li < def.scheduleLegs.length; li++) {
      const leg = def.scheduleLegs[li];
      for (const wp of leg.waypoints) {
        assert.equal(
          isTileWalkable(townTiles, wp.tx, wp.ty),
          true,
          `${def.name} leg #${li} waypoint (${wp.tx},${wp.ty}) must be walkable`
        );
      }
    }
  }

  // All 5 regulars must have distinct Doorstep Mailboxes or bakery/shop homes registered
  assert.ok((HIGHLAND_TOWN_MAP.mailboxes?.length ?? 0) >= 4);
  for (const mb of HIGHLAND_TOWN_MAP.mailboxes ?? []) {
    assert.equal(findMailboxAt(HIGHLAND_TOWN_MAP, mb.tx, mb.ty), mb);
  }
  assert.ok(findBuildingAt(HIGHLAND_TOWN_MAP, 17, 13), 'Market Square stalls must be discoverable');
});

test('Phase 7A: deterministic Regular schedule evaluator interpolates 3-stop daily routines with zero allocations', () => {
  const maren = REGULARS_CATALOG.maren;
  const pose = createRegularPose();

  // 08:00 AM -> stationary at morning stop
  const morningRef = evaluateRegularPosition(maren, 8 * 60, pose);
  assert.equal(morningRef, pose, 'must mutate and return caller-supplied RegularPose');
  assert.equal(pose.isWalking, false);
  assert.equal(pose.tx, maren.morningStop.tx);
  assert.equal(pose.ty, maren.morningStop.ty);
  assert.equal(pose.facing, maren.morningStop.facing);

  // Mid-walk along leg 0 (shortly after departure)
  const leg0 = maren.scheduleLegs[0];
  const leg0Dur = getLegDurationMinutes(leg0.waypoints);
  assert.ok(leg0Dur > 2, 'leg 0 must have positive walking duration');
  evaluateRegularPosition(maren, leg0.departMinutes + leg0Dur * 0.5, pose);
  assert.equal(pose.isWalking, true);
  assert.ok(pose.walkPhase > 0, 'walking phase must advance during travel');

  // 12:30 PM -> arrived & standing at Market Square stop
  evaluateRegularPosition(maren, 12 * 60 + 30, pose);
  const plazaEnd = leg0.waypoints[leg0.waypoints.length - 1];
  assert.equal(pose.isWalking, false);
  assert.equal(pose.tx, plazaEnd.tx);
  assert.equal(pose.ty, plazaEnd.ty);
  assert.equal(pose.facing, leg0.arriveFacing);

  // 19:30 PM -> returned home on final leg
  const finalLeg = maren.scheduleLegs[maren.scheduleLegs.length - 1];
  const homeEnd = finalLeg.waypoints[finalLeg.waypoints.length - 1];
  evaluateRegularPosition(maren, 19 * 60 + 30, pose);
  assert.equal(pose.isWalking, false);
  assert.equal(pose.tx, homeEnd.tx);
  assert.equal(pose.ty, homeEnd.ty);

  // Contextual greetings adapt by time of day & friendship hearts
  assert.equal(getRegularGreeting('maren', 9 * 60, 0), maren.greetings.morning);
  assert.equal(getRegularGreeting('maren', 13 * 60, 0), maren.greetings.midday);
  assert.equal(getRegularGreeting('maren', 13 * 60, 4), maren.greetings.warmFriend);
  assert.equal(getRegularGreeting('maren', 19 * 60, 4), maren.greetings.evening);
});

test('Phase 7A: House Blend crafting, Regular coffee preference matching, friendship progression, and daily gift cap', () => {
  // Seed backpack with 2 distinct ★ Specialty roasted bags + 1 Natural Dark Arabica bag
  let state = makeState({ coins: 200, reputation: 5 });
  const slots = state.backpackSlots.map((s) => (s ? { ...s } : null));
  slots[7] = { itemId: 'roast_light', qty: 1, quality: 'specialty', processMethod: 'washed' };
  slots[8] = { itemId: 'bourbon_roast_medium', qty: 1, quality: 'specialty', processMethod: 'natural' };
  slots[9] = { itemId: 'roast_dark', qty: 2, processMethod: 'natural' };
  state = syncSimulationDomains({ ...state, backpackSlots: slots });

  // Craft Highland House Blend from the 2 Specialty roasted bags -> outputs 2 kg Specialty house_blend
  const blendRes = craftHouseBlendState(state);
  assert.equal(blendRes.ok, true);
  assert.equal(blendRes.isSpecialty, true);
  state = blendRes.nextState;

  const blendIdx = state.backpackSlots.findIndex((s) => s?.itemId === 'house_blend');
  assert.ok(blendIdx >= 0, 'house_blend stack must be placed into backpack');
  const blendStack = state.backpackSlots[blendIdx]!;
  assert.equal(blendStack.qty, 2);
  assert.equal(blendStack.quality, 'specialty');
  assert.equal(blendStack.blendId, 'highland_house');

  // Sora loves House Blend + Specialty bonus
  const soraMatch = evaluateRegularCoffeeMatch('sora', blendStack);
  assert.equal(soraMatch.valid, true);
  assert.equal(soraMatch.isFavorite, true);
  assert.equal(soraMatch.isSpecialty, true);
  assert.ok(soraMatch.payoutCoins > 50);

  // Maren loves Natural Dark Roast with Natural Process Bonus
  const darkIdx = state.backpackSlots.findIndex((s) => s?.itemId === 'roast_dark');
  assert.ok(darkIdx >= 0);
  const marenMatch = evaluateRegularCoffeeMatch('maren', state.backpackSlots[darkIdx]!);
  assert.equal(marenMatch.isFavorite, true);
  assert.equal(marenMatch.matchedProcessBonus, true);

  // Deliver 1 kg House Blend to Sora -> earns coins, +1 Friendship, +1 Rep, sets giftedToday
  const coinsBefore = state.coins;
  const repBefore = state.reputation;
  const del1 = deliverCoffeeToRegularState(state, 'sora', blendIdx);
  assert.equal(del1.ok, true);
  assert.equal(del1.coinsEarned, soraMatch.payoutCoins);
  assert.equal(del1.friendshipBefore, 0);
  assert.equal(del1.friendshipAfter, 1);
  assert.equal(del1.reputationGained, 1);
  state = del1.nextState;
  assert.equal(state.coins, coinsBefore + soraMatch.payoutCoins);
  assert.equal(state.reputation, repBefore + 1);
  assert.equal(state.regularsState.sora.friendship, 1);
  assert.equal(state.regularsState.sora.giftedToday, true);
  assert.equal(state.backpackSlots[blendIdx]?.qty, 1);

  // Second delivery to Sora on the same day is blocked cleanly
  const delRepeat = deliverCoffeeToRegularState(state, 'sora', blendIdx);
  assert.equal(delRepeat.ok, false);

  // Advancing day resets giftedToday while preserving Friendship hearts
  const nextMorning = advanceDayState(state, () => 0.3).nextState;
  assert.equal(nextMorning.regularsState.sora.friendship, 1);
  assert.equal(nextMorning.regularsState.sora.giftedToday, false);
});

test('Phase 7A: Guardrail #3 day-end location reset, global farm crop growth in town, village landmark dispatch, and v4 save round-trip', () => {
  // 1. Prepare a watered starter crop on Hillside Farm at (14, 8)
  const cleanFarmTiles = createInitialTiles(HILLSIDE_FARM_MAP).map((row) =>
    row.map((tile) => ({
      ...tile,
      soil: 'none' as 'none' | 'dry' | 'wet',
      cropStage: null as 0 | 1 | 2 | 3 | null,
      growthDays: 0,
    }))
  );
  cleanFarmTiles[8][14] = {
    ...cleanFarmTiles[8][14],
    soil: 'wet',
    cropStage: 0,
    varietal: 'arabica',
    growthDays: 1,
  };
  let state = makeState({ tiles: cleanFarmTiles });

  // Farm signpost now gives directions to walk east without opening remote CityModal
  const farmSign = executeEquippedSlotAt(state, landmarks.signpostTile.tx, landmarks.signpostTile.ty);
  assert.equal(farmSign.kind, 'prop_info');
  assert.equal(farmSign.openCityModal, undefined);
  assert.ok(farmSign.floatingText?.includes('Highland Village'));

  // 2. Travel to Highland Village (`highland_town`)
  state = setActiveMapState(state, 'highland_town');
  assert.equal(state.activeMapId, 'highland_town');
  assert.equal(state.tiles.length, HIGHLAND_TOWN_MAP.rows);
  assert.equal(state.tiles[0].length, HIGHLAND_TOWN_MAP.cols);

  // Test Highland Village exterior landmark interactions
  const marketBuilding = HIGHLAND_TOWN_MAP.buildings.find((b) => b.prop === 'market_stall')!;
  const supplyBuilding = HIGHLAND_TOWN_MAP.buildings.find((b) => b.prop === 'farm_supply_stall')!;
  const bakeryBuilding = HIGHLAND_TOWN_MAP.buildings.find((b) => b.prop === 'bakery')!;
  const firstMailbox = HIGHLAND_TOWN_MAP.mailboxes![0];

  const marketHit = executeEquippedSlotAt(
    state,
    marketBuilding.footprint[0].tx,
    marketBuilding.footprint[0].ty
  );
  assert.equal(marketHit.openMarketModal, true);

  const supplyHit = executeEquippedSlotAt(
    state,
    supplyBuilding.footprint[0].tx,
    supplyBuilding.footprint[0].ty
  );
  assert.equal(supplyHit.openSupplyModal, true);

  const bakeryHit = executeEquippedSlotAt(
    state,
    bakeryBuilding.footprint[0].tx,
    bakeryBuilding.footprint[0].ty
  );
  assert.equal(bakeryHit.openDialogueRegularId, 'maren');

  const mailboxHit = executeEquippedSlotAt(state, firstMailbox.tx, firstMailbox.ty);
  assert.equal(mailboxHit.openDialogueRegularId, firstMailbox.regularId);
  assert.equal(mailboxHit.openDialogueSource, 'mailbox');

  // 3. Serialize & parse v4 save while standing in Highland Village with Regular progress & blend/process metadata
  const slotsWithMeta = state.backpackSlots.map((s) => (s ? { ...s } : null));
  slotsWithMeta[7] = {
    itemId: 'house_blend',
    qty: 2,
    quality: 'specialty',
    blendId: 'highland_house',
    processMethod: 'natural',
  };
  const townStateForSave = syncSimulationDomains({
    ...state,
    backpackSlots: slotsWithMeta,
    regularsState: {
      ...state.regularsState,
      maren: { friendship: 3, giftedToday: true },
    },
  });
  const savedMulti = serializeFarmSave(townStateForSave, {
    mode: 'manual',
    soundVolume: 0.7,
    muted: false,
  });
  assert.equal(savedMulti.schemaVersion, SAVE_SCHEMA_VERSION);
  assert.equal(savedMulti.activeMapId, 'highland_town');
  assert.equal(savedMulti.regularsState.maren.friendship, 3);
  assert.equal(savedMulti.regularsState.maren.giftedToday, true);

  const reloaded = parseFarmSave(JSON.stringify(savedMulti));
  assert.ok(reloaded, 'v4 multi-location save must parse cleanly');
  assert.equal(reloaded.sim.activeMapId, 'highland_town');
  assert.equal(reloaded.sim.regularsState?.maren.friendship, 3);
  assert.equal(reloaded.sim.regularsState?.maren.giftedToday, true);
  assert.equal(reloaded.sim.backpackSlots?.[7]?.blendId, 'highland_house');
  assert.equal(reloaded.sim.backpackSlots?.[7]?.processMethod, 'natural');

  // 4. Guardrail #3: Day rollover / pass-out while in Highland Village resets activeMapId to Hillside Farm AND grows farm crops globally!
  const morningAfter = advanceDayState(townStateForSave, () => 0.2);
  assert.equal(morningAfter.grownCount, 1, 'farm crop must grow even when day rolls over in town');
  assert.equal(morningAfter.nextState.activeMapId, 'hillside_farm');
  assert.equal(morningAfter.nextState.tiles.length, HILLSIDE_FARM_MAP.rows);
  assert.equal(morningAfter.nextState.tiles[8][14].cropStage, 1);
  assert.equal(morningAfter.nextState.regularsState.maren.giftedToday, false);
  assert.equal(morningAfter.nextState.regularsState.maren.friendship, 3);

  // 5. Phase 7A scale budget & catalog verification
  assert.doesNotThrow(() => assertScaleBudgetValid(ASSET_SCALE_SPECS));
  assert.ok(ASSET_SCALE_SPECS.village_regular);
  assert.ok(ASSET_SCALE_SPECS.market_stall);
  assert.ok(ASSET_SCALE_SPECS.bakery);
  assert.ok(ASSET_SCALE_SPECS.cottage_sage);
  assert.ok(ASSET_SCALE_SPECS.cottage_ochre);
  for (const id of REGULAR_IDS) {
    assert.ok(getAssetCatalogEntry(`regular_${id}`), `missing catalog entry for regular_${id}`);
  }
});

test('Phase 7.5: quantizeTime and SteppedClock dual-rate stepped vs smooth timing', () => {
  assert.equal(quantizeTime(-1, STEPPED_FPS.char, 'stepped'), 0);
  assert.equal(quantizeTime(Number.NaN, STEPPED_FPS.char, 'stepped'), 0);
  assert.equal(quantizeTime(0.05, 12, 'stepped'), 0);
  assert.equal(quantizeTime(1 / 12 + 0.01, 12, 'stepped'), 1 / 12);
  assert.equal(quantizeTime(0.1234, 12, 'smooth'), 0.1234);
  assert.equal(quantizeTime(0.1234, 0, 'stepped'), 0.1234);

  const clock = new SteppedClock('stepped');
  clock.reset();
  assert.equal(clock.fastTicked, true);
  assert.equal(clock.charTicked, true);
  assert.equal(clock.envTicked, true);
  assert.equal(clock.waterTicked, true);

  // Small 16ms step keeps all 15/12/8/6 FPS channels on frame 0 (no new tick edges)
  clock.advance(0.016);
  assert.equal(clock.fastFrame, 0);
  assert.equal(clock.charFrame, 0);
  assert.equal(clock.envFrame, 0);
  assert.equal(clock.waterFrame, 0);
  assert.equal(clock.fastTicked, false);
  assert.equal(clock.charTicked, false);
  assert.equal(clock.envTicked, false);
  assert.equal(clock.waterTicked, false);

  // Crossing 1/15s (0.0667s) triggers only fastTicked
  clock.advance(0.055); // total = 0.071s
  assert.equal(clock.fastFrame, 1);
  assert.equal(clock.fastTicked, true);
  assert.equal(clock.charTicked, false);
  assert.equal(clock.envTicked, false);
  assert.equal(clock.waterTicked, false);

  // Crossing 1/12s (0.0833s) triggers charTicked
  clock.advance(0.02); // total = 0.091s
  assert.equal(clock.charFrame, 1);
  assert.equal(clock.charTicked, true);
  assert.equal(clock.fastTicked, false);
  assert.equal(clock.envTicked, false);
  assert.equal(clock.waterTicked, false);

  // Crossing 1/8s (0.125s) triggers envTicked; crossing 1/6s (0.1667s) triggers waterTicked
  clock.advance(0.04); // total = 0.131s
  assert.equal(clock.envFrame, 1);
  assert.equal(clock.envTicked, true);
  assert.equal(clock.waterTicked, false);

  clock.advance(0.04); // total = 0.171s
  assert.equal(clock.waterFrame, 1);
  assert.equal(clock.waterTicked, true);

  // quantizePhase snaps to discrete cycle steps in stepped mode and passes through in smooth mode
  const snapped = clock.quantizePhase(0.2, 8);
  assert.equal(snapped, 0);
  const nextSnap = clock.quantizePhase((Math.PI * 2) / 8 + 0.05, 8);
  assert.ok(Math.abs(nextSnap - (Math.PI * 2) / 8) < 1e-6);

  // Switching to smooth mode exposes continuous elapsed time and ticks every frame
  clock.setMode('smooth');
  assert.equal(clock.fastStep, clock.elapsed);
  assert.equal(clock.charStep, clock.elapsed);
  assert.equal(clock.envStep, clock.elapsed);
  assert.equal(clock.waterStep, clock.elapsed);
  assert.equal(clock.quantizePhase(0.37, 8), 0.37);
  clock.advance(0.01);
  assert.equal(clock.fastTicked, true);
  assert.equal(clock.charTicked, true);
  assert.equal(clock.envTicked, true);
  assert.equal(clock.waterTicked, true);
});

test('Phase 7.5: computeSunTintCurve covers 4 day phases and dusk glow ramp', () => {
  const morning = computeSunTintCurve(6 * 60); // 06:00
  assert.ok(morning.morningCoolAlpha > 0.08, '06:00 must carry cool morning wash');
  assert.equal(morning.dayWarmAlpha, 0);
  assert.equal(morning.goldenAlpha, 0);
  assert.equal(morning.twilightAlpha, 0);
  assert.equal(morning.duskGlowFactor, 0);

  const midday = computeSunTintCurve(12 * 60); // 12:00
  assert.equal(midday.morningCoolAlpha, 0);
  assert.ok(midday.dayWarmAlpha > 0.03, '12:00 must carry gentle warm daylight wash');
  assert.equal(midday.goldenAlpha, 0);
  assert.equal(midday.twilightAlpha, 0);
  assert.equal(midday.duskGlowFactor, 0);

  const golden = computeSunTintCurve(17 * 60 + 15); // 17:15
  assert.ok(golden.goldenAlpha > 0.14, '17:15 should peak golden hour tint');
  assert.equal(golden.duskGlowFactor, 0);

  const duskStart = computeSunTintCurve(17 * 60 + 30); // 17:30
  assert.equal(duskStart.duskGlowFactor, 0);

  const duskMid = computeSunTintCurve(18 * 60); // 18:00
  assert.ok(duskMid.duskGlowFactor > 0 && duskMid.duskGlowFactor < 1);

  const twilight = computeSunTintCurve(21 * 60); // 21:00
  assert.equal(twilight.twilightAlpha, 0.34);
  assert.equal(twilight.duskGlowFactor, 1);

  // Reusing out buffer returns the same object reference (zero per-frame allocs)
  const reuse = {
    morningCoolAlpha: 0,
    dayWarmAlpha: 0,
    goldenAlpha: 0,
    twilightAlpha: 0,
    duskGlowFactor: 0,
  };
  const ret = computeSunTintCurve(12 * 60, reuse);
  assert.equal(ret, reuse);
});

test('Phase 7.5: computeStreamAttenuation monotonically decays with quadratic roll-off', () => {
  assert.equal(computeStreamAttenuation(0), 1);
  assert.equal(computeStreamAttenuation(12), 0);
  assert.equal(computeStreamAttenuation(18), 0);
  assert.equal(computeStreamAttenuation(-2), 0);
  assert.equal(computeStreamAttenuation(Number.NaN), 0);

  const near = computeStreamAttenuation(3);
  const mid = computeStreamAttenuation(6);
  const far = computeStreamAttenuation(9);
  assert.ok(near > mid && mid > far && far > 0);
  assert.ok(Math.abs(mid - 0.25) < 1e-9, 'half distance must attenuate to 0.25 under quadratic falloff');
});

test('Phase 7.5: classifyFootstepSurface maps farm and village ground materials accurately', () => {
  const farmTiles = buildTilesFromWorldMap(HILLSIDE_FARM_MAP);
  // Grass meadow (avoid path/water/initial plots)
  assert.equal(classifyFootstepSurface(16, 12, farmTiles, HILLSIDE_FARM_MAP), 'grass');
  // Dirt footpath (north terrace walkway y=3, x=10)
  assert.equal(classifyFootstepSurface(10, 3, farmTiles, HILLSIDE_FARM_MAP), 'dirt');
  // Tilled soil overrides grass to dirt
  farmTiles[12][16] = { ...farmTiles[12][16], soil: 'dry' };
  assert.equal(classifyFootstepSurface(16, 12, farmTiles, HILLSIDE_FARM_MAP), 'dirt');
  // Timber footbridge over stream (bridgeRow=9, col=1)
  assert.equal(classifyFootstepSurface(1, 9, farmTiles, HILLSIDE_FARM_MAP), 'wood');
  // Placed stone path overrides grass/dirt to cobble
  const stonePaths = [
    { id: 'sp_1', kind: 'stone_path' as const, tx: 16, ty: 12, width: 1 as const, height: 1 as const },
  ];
  assert.equal(
    classifyFootstepSurface(16, 12, farmTiles, HILLSIDE_FARM_MAP, stonePaths),
    'cobble'
  );

  const townTiles = buildTilesFromWorldMap(HIGHLAND_TOWN_MAP);
  // Market Square cobblestone plaza (cols 14..32, rows 10..24)
  assert.equal(classifyFootstepSurface(22, 16, townTiles, HIGHLAND_TOWN_MAP), 'cobble');
  // Southeast Highland Overlook timber deck (cols 34..42, rows 28..32)
  assert.equal(classifyFootstepSurface(38, 30, townTiles, HIGHLAND_TOWN_MAP), 'wood');
  // SW village stream bridge (bridgeRow=26, col=6)
  assert.equal(classifyFootstepSurface(6, 26, townTiles, HIGHLAND_TOWN_MAP), 'wood');
  // West Trailhead dirt road (cols 0..13, rows 17..19)
  assert.equal(classifyFootstepSurface(4, 18, townTiles, HIGHLAND_TOWN_MAP), 'dirt');
  // Open meadow grass
  assert.equal(classifyFootstepSurface(2, 2, townTiles, HIGHLAND_TOWN_MAP), 'grass');
});

test('Phase 7.6: distance-driven stridePhase, footplant triggers (0.0 & 0.5), and Caffeinated scaling', () => {
  const loco = createFarmerLocomotionState('down');
  const strideLen = DEFAULT_TUNING.farmerStrideLength; // 1.62 tiles
  const stridePx = strideLen * TILE_SIZE;
  const footplants: number[] = [];

  // Walk slightly past 2 full strides in small smooth steps -> expect 4 footplants (2 at 0.5, 2 at 0.0)
  const steps = 160;
  const totalStrides = 2.01;
  const dxPerStep = (stridePx * totalStrides) / steps;
  for (let i = 0; i < steps; i++) {
    const fp = advanceStrideByDelta(loco, dxPerStep, 0, strideLen, 0.016, 1, 0);
    if (fp !== 0) footplants.push(fp);
  }
  assert.equal(footplants.length, 4, `expected 4 footplants across 2 strides, got ${footplants.length}`);
  assert.deepEqual(footplants, [2, 1, 2, 1], 'footplants must alternate 0.5 (2) and 0.0 (1) crossings');
  assert.ok(Math.abs(loco.strideDistance - strideLen * totalStrides) < 1e-6);
  assert.ok(loco.moveBlend > 0.9);

  // Caffeinated speed scales both ground velocity and stride advancement proportionally (zero skating)
  const baseSpeed = computeFarmerMoveSpeedPx(false, DEFAULT_TUNING);
  const caffSpeed = computeFarmerMoveSpeedPx(true, DEFAULT_TUNING);
  assert.ok(Math.abs(caffSpeed / baseSpeed - DEFAULT_TUNING.caffeinatedSpeedMult) < 1e-9);
  const npcSpeed = computeNpcMoveSpeedPx(DEFAULT_TUNING);
  assert.ok(Math.abs(npcSpeed / baseSpeed - DEFAULT_TUNING.npcSpeedRatio) < 1e-9);

  // Velocity near zero settles moveBlend cleanly back to grounded idle stance without advancing strideDistance
  const distBeforeIdle = loco.strideDistance;
  for (let i = 0; i < 45; i++) {
    const fp = advanceStrideByDelta(loco, 0, 0, strideLen, 0.03, 0, 0);
    assert.equal(fp, 0);
  }
  assert.equal(loco.strideDistance, distBeforeIdle);
  assert.equal(loco.moveBlend, 0);
});

test('Phase 7.6: strict 1-tile tool reach clamping and one-swing hoe auto-clear of weeds', () => {
  // Reach helper enforces Chebyshev <= 1 AND Euclidean <= toolReachTiles
  assert.equal(isWithinToolReach(10, 10, 10, 10, 1.45), true);
  assert.equal(isWithinToolReach(10, 10, 11, 10, 1.45), true);
  assert.equal(isWithinToolReach(10, 10, 11, 11, 1.45), true); // sqrt(2) = 1.414 <= 1.45
  assert.equal(isWithinToolReach(10, 10, 11, 11, 1.25), false); // strict tighter reach excludes diagonal
  assert.equal(isWithinToolReach(10, 10, 12, 10, 1.45), false); // 2 tiles away strictly blocked
  assert.equal(isWithinToolReach(10, 10, 12, 10, 2.5), false); // Chebyshev > 1 always rejected

  // Equip Hoe (col 1 in starter hotbar) and test strict 1-tile clamp in executeEquippedSlotAt
  const base = makeState({
    backpackSlots: createInitialBackpackSlots(),
    activeHotbarRow: 0,
    activeHotbarCol: 1,
  });
  const farRes = executeEquippedSlotAt(base, 14, 8, 'down', { tx: 10, ty: 8 });
  assert.equal(farRes.kind, 'noop', 'Hoe must not till a tile 4 tiles away when playerTile is provided');
  assert.equal(farRes.nextState.tiles[8][14].soil, 'none');

  // Adjacent Hoe swing on a weed clutter tile auto-clears weed + tills soil in one action
  const tilesWithWeed = base.tiles.map((row) => row.map((t) => ({ ...t })));
  tilesWithWeed[8][14] = {
    ...tilesWithWeed[8][14],
    terrain: 'meadow',
    plantable: true,
    soil: 'none',
    cropStage: null,
    clutter: 'weed',
  };
  const weedState = makeState({
    backpackSlots: createInitialBackpackSlots(),
    tiles: tilesWithWeed,
    activeHotbarRow: 0,
    activeHotbarCol: 1,
  });
  const clearTillRes = executeEquippedSlotAt(weedState, 14, 8, 'right', { tx: 13, ty: 8 });
  assert.equal(clearTillRes.kind, 'till');
  assert.equal(clearTillRes.clearedGrass, true);
  assert.equal(clearTillRes.nextState.tiles[8][14].clutter, 'none');
  assert.equal(clearTillRes.nextState.tiles[8][14].soil, 'dry');

  // Hoe still does NOT break boulders (Pickaxe required)
  const tilesWithBoulder = base.tiles.map((row) => row.map((t) => ({ ...t })));
  tilesWithBoulder[8][14] = {
    ...tilesWithBoulder[8][14],
    terrain: 'meadow',
    plantable: true,
    soil: 'none',
    cropStage: null,
    clutter: 'boulder',
  };
  const boulderState = makeState({
    backpackSlots: createInitialBackpackSlots(),
    tiles: tilesWithBoulder,
    activeHotbarRow: 0,
    activeHotbarCol: 1,
  });
  const boulderRes = executeEquippedSlotAt(boulderState, 14, 8, 'right', { tx: 13, ty: 8 });
  assert.equal(boulderRes.kind, 'noop');
  assert.equal(boulderRes.nextState.tiles[8][14].clutter, 'boulder');
});

test('Phase 7.6: NPC patrol state machine, obstacle-free town corridors, yielding, turn-to-face & social beats', () => {
  const townTiles = buildTilesFromWorldMap(HIGHLAND_TOWN_MAP);

  // 1. Exhaustive walkability audit: EVERY patrol stop & axis-aligned corridor segment across all 5 regulars
  for (const id of REGULAR_IDS) {
    const def = REGULARS_CATALOG[id];
    for (let bIdx = 0; bIdx < def.patrolBlocks.length; bIdx++) {
      const block = def.patrolBlocks[bIdx];
      assert.ok(block.stops.length >= 2 && block.stops.length <= 4, `${id} block ${bIdx} must have 2-4 stops`);
      for (let sIdx = 0; sIdx < block.stops.length; sIdx++) {
        const cur = block.stops[sIdx];
        assert.equal(
          isTileWalkable(townTiles, cur.tx, cur.ty, []),
          true,
          `${id} block ${bIdx} stop ${sIdx} (${cur.tx},${cur.ty}) must be walkable`
        );
        if (sIdx > 0) {
          const prev = block.stops[sIdx - 1];
          assert.ok(
            prev.tx === cur.tx || prev.ty === cur.ty,
            `${id} block ${bIdx} segment ${sIdx - 1}->${sIdx} must be strictly axis-aligned`
          );
          const stepX = Math.sign(cur.tx - prev.tx);
          const stepY = Math.sign(cur.ty - prev.ty);
          let cx = prev.tx;
          let cy = prev.ty;
          while (cx !== cur.tx || cy !== cur.ty) {
            cx += stepX;
            cy += stepY;
            assert.equal(
              isTileWalkable(townTiles, cx, cy, []),
              true,
              `${id} block ${bIdx} corridor tile (${cx},${cy}) must be obstacle-free`
            );
          }
        }
      }
    }
  }

  // 2. Deterministic patrol transition idle_pause -> strolling -> idle_pause with distance-driven stride
  const maren = createNpcPatrolRuntime(REGULARS_CATALOG.maren, 8 * 60, 42);
  assert.equal(maren.state, 'idle_pause');
  assert.equal(getScheduleBlockIndex(REGULARS_CATALOG.maren, 8 * 60), 0);
  let sawStroll = false;
  for (let i = 0; i < 400; i++) {
    stepAllNpcPatrols([maren], 0.05, 8 * 60, 0, 0, null, DEFAULT_TUNING);
    const curState: string = maren.state;
    if (curState === 'strolling') sawStroll = true;
  }
  assert.equal(sawStroll, true, 'NPC must transition from idle_pause into strolling');
  assert.ok(maren.locomotion.strideDistance > 0, 'Strolling NPC must accumulate distance-driven stride');

  // 3. Talking to player immediately pauses patrol, turns NPC to face Farmer, and holds 1.5s courtesy pause on close
  const farEastPlayerX = maren.x + TILE_SIZE * 2;
  const farEastPlayerY = maren.y;
  stepAllNpcPatrols([maren], 0.05, 8 * 60, farEastPlayerX, farEastPlayerY, 'maren', DEFAULT_TUNING);
  assert.equal(maren.state, 'talking_to_player');
  assert.equal(maren.facing, resolveFaceToward(maren.x, maren.y, farEastPlayerX, farEastPlayerY));

  stepAllNpcPatrols([maren], 0.05, 8 * 60, farEastPlayerX, farEastPlayerY, null, DEFAULT_TUNING);
  assert.equal(maren.state, 'idle_pause');
  assert.ok(
    Math.abs(maren.pauseTimer - NPC_TALK_COURTESY_PAUSE_SEC) < 1e-6,
    'Closing dialogue must trigger a 1.5s courtesy pause'
  );

  // 4. Seamless schedule-block transition walks instead of teleporting on-screen
  const prevX = maren.x;
  const prevY = maren.y;
  stepAllNpcPatrols([maren], 0.05, 11 * 60, 0, 0, null, DEFAULT_TUNING);
  assert.equal(maren.transitioningBlock, true);
  assert.equal(maren.targetBlockIndex, 1);
  assert.equal(maren.state, 'strolling');
  assert.ok(
    Math.hypot(maren.x - prevX, maren.y - prevY) < TILE_SIZE * 0.5,
    'Schedule transition must walk smoothly instead of teleporting'
  );

  // 5. Soft player yielding when Farmer blocks < 1.1 tiles ahead along patrol path
  const rowan = createNpcPatrolRuntime(REGULARS_CATALOG.rowan, 8 * 60, 7);
  rowan.state = 'strolling';
  rowan.pathBuf[0].tx = rowan.tx - 2;
  rowan.pathBuf[0].ty = rowan.ty;
  rowan.pathLen = 1;
  rowan.pathCursor = 0;
  rowan.yieldCooldown = 0;
  rowan.yieldTimer = 0;
  stepAllNpcPatrols(
    [rowan],
    0.05,
    8 * 60,
    rowan.x - TILE_SIZE * 0.7,
    rowan.y,
    null,
    DEFAULT_TUNING
  );
  assert.ok(rowan.yieldTimer >= 1.0 && rowan.yieldTimer <= 2.0, 'NPC must softly yield 1-2s when player blocks ahead');

  // 6. Social beat between two nearby paused regulars within 2.5 tiles
  const sora = createNpcPatrolRuntime(REGULARS_CATALOG.sora, 12 * 60, 9);
  const gideon = createNpcPatrolRuntime(REGULARS_CATALOG.gideon, 12 * 60, 11);
  sora.state = 'idle_pause';
  gideon.state = 'idle_pause';
  sora.transitioningBlock = false;
  gideon.transitioningBlock = false;
  sora.socialCooldown = 0;
  gideon.socialCooldown = 0;
  sora.x = 25 * TILE_SIZE + 32;
  sora.y = 19 * TILE_SIZE + 32;
  gideon.x = 26 * TILE_SIZE + 32;
  gideon.y = 19 * TILE_SIZE + 32;
  stepAllNpcPatrols([sora, gideon], 0.05, 12 * 60, 0, 0, null, DEFAULT_TUNING);
  assert.equal(sora.state, 'socializing');
  assert.equal(gideon.state, 'socializing');
  assert.equal(sora.facing, 'right');
  assert.equal(gideon.facing, 'left');
  assert.equal(sora.activeEmote, 'chat_dots');
  assert.equal(gideon.activeEmote, 'chat_smile');
});

test('Phase 7.6: tuning config clamping, live updates, SteppedClock dynamic rates, and TS export', () => {
  resetTuning();
  assert.deepEqual(getTuning(), DEFAULT_TUNING);

  // Clamping out-of-range values safely
  setTuningValue('farmerBaseSpeed', 99);
  assert.equal(getTuning().farmerBaseSpeed, 5.0);
  setTuningValue('toolReachTiles', 0.1);
  assert.equal(getTuning().toolReachTiles, 1.0);

  applyTuningPatch({ charStepFps: 10, toolSwingDurationMs: 360 });
  assert.equal(getTuning().charStepFps, 10);
  assert.equal(getTuning().toolSwingDurationMs, 360);

  // Export produces valid TypeScript DEFAULT_TUNING snippet
  const tsSnippet = formatTuningAsTypeScript(getTuning());
  assert.ok(tsSnippet.includes('export const DEFAULT_TUNING: Readonly<TuningConfig> = {'));
  assert.ok(tsSnippet.includes('toolSwingDurationMs: 360,'));
  assert.ok(tsSnippet.includes('charStepFps: 10,'));

  // SteppedClock honors live dynamic FPS rates
  const clock = new SteppedClock('stepped');
  clock.setRates(12, 10, 8, 6);
  clock.advance(0.11);
  assert.equal(clock.charTicked, true);
  assert.ok(Math.abs(clock.charStep - 0.1) < 1e-6);

  // F9 input action maps cleanly to TOGGLE_DEV_TUNING
  assert.equal(mapKeyCodeToAction('F9'), 'TOGGLE_DEV_TUNING');

  resetTuning();
  assert.deepEqual(getTuning(), DEFAULT_TUNING);
});

test('Phase 8A-1: dynamic minZoom & camera bounds prevent empty border void across all map sizes and viewports', () => {
  const viewports = [
    { name: '16:9 desktop', w: 1920, h: 1080 },
    { name: '21:9 ultrawide', w: 2560, h: 1080 },
    { name: '4:3 tablet', w: 1024, h: 768 },
    { name: '9:16 portrait mobile', w: 390, h: 844 },
  ];
  const sampleMaps = [
    HIGHLAND_TOWN_MAP,
    PROCESSING_TERRACE_MAP,
    HILLSIDE_FARM_MAP,
    CABIN_INTERIOR_MAP,
    GLASSHOUSE_INTERIOR_MAP,
  ];

  for (const map of sampleMaps) {
    const mapW = map.cols * TILE_SIZE;
    const mapH = map.rows * TILE_SIZE;
    for (const vp of viewports) {
      const minZ = computeDynamicMinZoom(vp.w, vp.h, mapW, mapH);
      // Viewport scaled by minZ must never exceed map dimensions on either axis
      assert.ok(
        vp.w / minZ <= mapW + 1e-6,
        `${map.id} @ ${vp.name}: horizontal viewport ${vp.w / minZ} exceeds mapW ${mapW}`
      );
      assert.ok(
        vp.h / minZ <= mapH + 1e-6,
        `${map.id} @ ${vp.name}: vertical viewport ${vp.h / minZ} exceeds mapH ${mapH}`
      );

      // Clamping an extreme zoom-out request (0.2) must lift cleanly to >= minZ
      const clampedZ = clampCameraZoom(0.2, minZ, DEFAULT_TUNING.maxZoom);
      assert.ok(clampedZ >= minZ - 1e-9, `${map.id} @ ${vp.name}: clampedZ ${clampedZ} < minZ ${minZ}`);

      // Camera bounds tested at extreme corners (-5000, -5000) and (+99999, +99999)
      for (const [rawX, rawY] of [
        [-5000, -5000],
        [99999, 99999],
      ]) {
        const c = clampCameraBounds(rawX, rawY, vp.w, vp.h, mapW, mapH, clampedZ, MIN_ZOOM, DEFAULT_TUNING.maxZoom);
        const halfW = vp.w / (2 * c.zoom);
        const halfH = vp.h / (2 * c.zoom);
        assert.ok(c.x - halfW >= -1e-4, `${map.id} @ ${vp.name}: left edge void (${c.x - halfW})`);
        assert.ok(c.x + halfW <= mapW + 1e-4, `${map.id} @ ${vp.name}: right edge void (${c.x + halfW} > ${mapW})`);
        assert.ok(
          c.y - halfH >= -1e-4,
          `${map.id} @ ${vp.name}: top edge void (${c.y - halfH} < 0)`
        );
        assert.ok(
          c.y + halfH <= mapH + 1e-4,
          `${map.id} @ ${vp.name}: bottom edge void (${c.y + halfH} > ${mapH})`
        );
      }
    }
  }
});

test('Phase 8A-1: 7-map registry, warp symmetry, Guardrail #1 interior entry offset & wake-inside-cabin', () => {
  assert.equal(WORLD_MAP_IDS.length, 7);
  assert.equal(PROCESSING_TERRACE_MAP.cols, 32);
  assert.equal(PROCESSING_TERRACE_MAP.rows, 20);
  assert.equal(CABIN_INTERIOR_MAP.cols, 12);
  assert.equal(CABIN_INTERIOR_MAP.rows, 10);
  assert.equal(WET_MILL_INTERIOR_MAP.cols, 14);
  assert.equal(WET_MILL_INTERIOR_MAP.rows, 10);
  assert.equal(GLASSHOUSE_INTERIOR_MAP.cols, 16);
  assert.equal(GLASSHOUSE_INTERIOR_MAP.rows, 12);
  assert.equal(ROASTERY_INTERIOR_MAP.cols, 14);
  assert.equal(ROASTERY_INTERIOR_MAP.rows, 10);

  const tilesByMap = Object.fromEntries(
    WORLD_MAP_IDS.map((id) => [id, buildTilesFromWorldMap(getWorldMap(id))])
  );

  // Every warp across all 7 maps must land on a strictly walkable tile that is NOT a walk-trigger return warp
  for (const mapId of WORLD_MAP_IDS) {
    const map = getWorldMap(mapId);
    for (const w of map.warps) {
      const destMap = getWorldMap(w.targetMap);
      const destTiles = tilesByMap[w.targetMap];
      assert.equal(
        isTileWalkable(destTiles, w.targetTx, w.targetTy),
        true,
        `${mapId} warp (${w.tx},${w.ty}) -> ${w.targetMap} (${w.targetTx},${w.targetTy}) must land on walkable tile`
      );
      assert.equal(
        findWarpAt(destMap, w.targetTx, w.targetTy, 'walk'),
        null,
        `${mapId} warp -> ${w.targetMap} (${w.targetTx},${w.targetTy}) must not bounce back immediately on a walk warp`
      );

      // Guardrail #1: every interior entry spawns strictly 1 tile north of the exit mat facing 'up'
      if (destMap.isInterior) {
        assert.equal(w.triggerMode, 'interact', `${mapId} -> ${destMap.id} doorway must require interact`);
        assert.equal(w.arrivalFacing, 'up', `${destMap.id} entry must face 'up'`);
        const matBelow = findWarpAt(destMap, w.targetTx, w.targetTy + 1, 'walk');
        assert.ok(
          matBelow,
          `Guardrail #1: ${destMap.id} entry (${w.targetTx},${w.targetTy}) must sit 1 tile north of an auto-exit mat`
        );
      }
    }
  }

  // Morning wake-up inside Cabin beside the bed
  assert.ok(CABIN_INTERIOR_MAP.wakeSpawnTile);
  assert.equal(
    isTileWalkable(
      tilesByMap.cabin_interior,
      CABIN_INTERIOR_MAP.wakeSpawnTile!.tx,
      CABIN_INTERIOR_MAP.wakeSpawnTile!.ty
    ),
    true
  );

  // Cabin doorway triggers warp into cabin_interior (not SleepModal directly)
  const farmState = makeState();
  const doorHit = executeEquippedSlotAt(
    farmState,
    landmarks.cabinDoor.tx,
    landmarks.cabinDoor.ty,
    'up',
    { tx: landmarks.cabinDoor.tx, ty: landmarks.cabinDoor.ty + 1 }
  );
  assert.equal(doorHit.kind, 'enter_building');
  assert.equal(doorHit.warpTarget?.targetMap, 'cabin_interior');
  assert.equal(doorHit.openSleepModal, undefined);

  // Inside cabin_interior, interacting with Bed opens SleepModal and Desk opens Field Journal
  const cabinState = setActiveMapState(farmState, 'cabin_interior');
  const bedHit = executeEquippedSlotAt(cabinState, 2, 3, 'left', { tx: 3, ty: 3 });
  assert.equal(bedHit.openSleepModal, true);
  const deskHit = executeEquippedSlotAt(cabinState, 9, 5, 'right', { tx: 8, ty: 5 });
  assert.equal(deskHit.openJournalModal, true);
});

test('Phase 8A-1: multi-day building construction (2d/3d/4d), Guardrail #3 dawn completion notice, and Dev unlock', () => {
  let state = makeState({ coins: 10000 });
  let richSlots = addItemToSlots(state.backpackSlots, 'wood', 300).slots;
  richSlots = addItemToSlots(richSlots, 'stone', 200).slots;
  state = syncSimulationDomains({ ...state, backpackSlots: richSlots });

  // Commission all 3 West Terrace buildings
  for (const id of CONSTRUCTIBLE_BUILDING_IDS) {
    const res = commissionBuildingState(state, id);
    assert.equal(res.ok, true, `commissioning ${id} should succeed`);
    state = res.nextState;
    assert.equal(state.buildingsState[id].status, 'constructing');
    assert.equal(state.buildingsState[id].daysRemaining, ESTATE_BUILDING_BLUEPRINTS[id].buildDays);
  }

  // While constructing on processing_terrace, interacting with Wet Mill doorway reports days left instead of warping
  let terraceState = setActiveMapState(state, 'processing_terrace');
  const wetMillBlocked = executeEquippedSlotAt(terraceState, 21, 6, 'up', { tx: 21, ty: 7 });
  assert.equal(wetMillBlocked.warpTarget, undefined);
  assert.ok(wetMillBlocked.floatingText?.includes('Under Construction'));

  // Day +1: none finished yet (1d, 2d, 3d remaining)
  const d1 = advanceDayState(terraceState, () => 0.25, { wakeMapId: 'cabin_interior' });
  assert.equal(d1.completedBuildings.length, 0);
  assert.equal(d1.nextState.activeMapId, 'cabin_interior');
  assert.equal(d1.nextState.buildingsState.wet_mill.daysRemaining, 1);
  assert.equal(d1.nextState.buildingsState.roastery.daysRemaining, 2);
  assert.equal(d1.nextState.buildingsState.glasshouse.daysRemaining, 3);

  // Day +2: Wet Mill completes! (Guardrail #3 dawn completion notice)
  const d2 = advanceDayState(d1.nextState, () => 0.25, { wakeMapId: 'cabin_interior' });
  assert.deepEqual(d2.completedBuildings, ['wet_mill']);
  assert.equal(d2.nextState.buildingsState.wet_mill.status, 'built');
  assert.equal(d2.nextState.buildingsState.roastery.status, 'constructing');

  // Day +3: Roastery completes!
  const d3 = advanceDayState(d2.nextState, () => 0.25, { wakeMapId: 'cabin_interior' });
  assert.deepEqual(d3.completedBuildings, ['roastery']);
  assert.equal(d3.nextState.buildingsState.roastery.status, 'built');

  // Day +4: Glasshouse completes!
  const d4 = advanceDayState(d3.nextState, () => 0.25, { wakeMapId: 'cabin_interior' });
  assert.deepEqual(d4.completedBuildings, ['glasshouse']);
  assert.equal(d4.nextState.buildingsState.glasshouse.status, 'built');

  // Built Wet Mill doorway now warps into wet_mill_interior
  terraceState = setActiveMapState(d4.nextState, 'processing_terrace');
  const wetMillEnter = executeEquippedSlotAt(terraceState, 21, 6, 'up', { tx: 21, ty: 7 });
  assert.equal(wetMillEnter.warpTarget?.targetMap, 'wet_mill_interior');

  // Dev Drawer instant unlock builds all 3 immediately from fresh state
  const fresh = makeState();
  const devUnlocked = unlockAllBuildingsDevState(fresh);
  for (const id of CONSTRUCTIBLE_BUILDING_IDS) {
    assert.equal(devUnlocked.buildingsState[id].status, 'built');
  }
});

test('Phase 8A-1: Glasshouse 60 raised-bed tiles, stone trough refill & climate-controlled rain isolation', () => {
  const ghTiles = buildTilesFromWorldMap(GLASSHOUSE_INTERIOR_MAP);
  let plantableCount = 0;
  for (let ty = 0; ty < ghTiles.length; ty++) {
    for (let tx = 0; tx < ghTiles[ty].length; tx++) {
      if (ghTiles[ty][tx].plantable) plantableCount++;
    }
  }
  assert.equal(plantableCount, 60, 'Glasshouse must contain exactly 60 tillable raised-bed tiles');
  assert.equal(GLASSHOUSE_INTERIOR_MAP.isClimateControlled, true);

  // Till a tile inside Glasshouse (bed top-left: 2, 3) & test Stone Water Trough refill at (7, 2)
  let state = setActiveMapState(
    makeState({
      backpackSlots: createInitialBackpackSlots(),
      activeHotbarRow: 0,
      activeHotbarCol: 1, // Hoe
      waterLevel: 10,
    }),
    'glasshouse_interior'
  );
  const tillRes = executeEquippedSlotAt(state, 2, 3, 'down', { tx: 2, ty: 2 });
  assert.equal(tillRes.kind, 'till');
  state = tillRes.nextState;
  assert.equal(state.tiles[3][2].soil, 'dry');

  // Refill watering can (col 2) at indoor stone water trough (7, 2)
  state = { ...state, activeHotbarCol: 2 };
  const refillRes = executeEquippedSlotAt(state, 7, 2, 'up', { tx: 7, ty: 3 });
  assert.equal(refillRes.kind, 'refill');
  state = refillRes.nextState;
  assert.equal(state.waterLevel, state.maxWaterLevel);

  // Overnight rainy rollover: outdoor Hillside Farm tilled soil gets wet, Glasshouse climate-controlled soil stays dry
  state = syncSimulationDomains({ ...state, tomorrowWeather: 'rainy' });
  const nextMorning = advanceDayState(state, () => 0.1, { wakeMapId: 'cabin_interior' }).nextState;
  assert.equal(nextMorning.weather, 'rainy');
  assert.equal(
    nextMorning.locations.glasshouse_interior.tiles[3][2].soil,
    'dry',
    'outdoor rain must NOT water climate-controlled Glasshouse beds'
  );
  // Outdoor Hillside Farm starter tilled soil (10, 7) must be watered by rain
  const farmSoil = nextMorning.locations.hillside_farm.tiles[7][10].soil;
  assert.equal(farmSoil, 'wet', 'outdoor farm tilled soil must be watered by outdoor rain');
});

test('Phase 8A-1: Highland Inga 4-day maturation, 3x3 dappled isTileShaded math, Guardrail #2 exclusions & v4->v5 migration', () => {
  // 1. Buy sapling & verify stage progression
  assert.equal(computeShadeTreeStage(0), 'sapling');
  assert.equal(computeShadeTreeStage(1), 'sapling');
  assert.equal(computeShadeTreeStage(2), 'young');
  assert.equal(computeShadeTreeStage(3), 'young');
  assert.equal(computeShadeTreeStage(HIGHLAND_INGA_MATURE_DAYS), 'mature');

  let state = makeState({ coins: 500 });
  const buyRes = buyShadeTreeSaplingState(state, 2);
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.nextState.coins, 500 - HIGHLAND_INGA_SAPLING_COST * 2);
  state = buyRes.nextState;

  // 2. Guardrail #2: Exclusion zones reject planting inside building lots, doorway tiles & bridge warps
  assert.equal(isTileInShadeTreeExclusionZone(PROCESSING_TERRACE_MAP, 21, 5), true); // Wet Mill lot
  assert.equal(isTileInShadeTreeExclusionZone(PROCESSING_TERRACE_MAP, 21, 7), true); // Wet Mill doorway
  assert.equal(isTileInShadeTreeExclusionZone(PROCESSING_TERRACE_MAP, 30, 9), true); // East bridge warp approach
  assert.equal(isTileInShadeTreeExclusionZone(PROCESSING_TERRACE_MAP, 18, 14), false); // Open SE yard

  let terrace = setActiveMapState(state, 'processing_terrace');
  // Attempt planting on Wet Mill doorway clearance (21, 7) -> strictly blocked
  assert.equal(canPlaceObjectAt(terrace, 'highland_inga_sapling', 21, 7), false);
  // Attempt planting on valid open SE yard tile (18, 14) -> allowed
  assert.equal(canPlaceObjectAt(terrace, 'highland_inga_sapling', 18, 14), true);

  const planted = placeObjectAtState(terrace, 'highland_inga_sapling', 18, 14, { tx: 17, ty: 14 });
  assert.equal(planted.ok, true);
  terrace = planted.nextState;
  assert.equal(terrace.shadeTrees.length, 1);

  // Sapling does NOT cast shade yet (daysGrown = 0 < 4)
  assert.equal(isTileShaded(terrace, 'processing_terrace', 19, 14), false);

  // Advance 4 days -> tree reaches mature canopy and activates 3x3 shade (8 neighbors, trunk excluded)
  let sim = terrace;
  for (let d = 0; d < HIGHLAND_INGA_MATURE_DAYS; d++) {
    sim = advanceDayState(sim, () => 0.3, { wakeMapId: 'cabin_interior' }).nextState;
  }
  assert.equal(computeShadeTreeStage(sim.shadeTrees[0].daysGrown), 'mature');
  assert.equal(isTileShaded(sim, 'processing_terrace', 18, 14), false, 'trunk tile itself is not shaded');
  assert.equal(isTileShaded(sim, 'processing_terrace', 17, 13), true, 'NW neighbor must be shaded');
  assert.equal(isTileShaded(sim, 'processing_terrace', 19, 15), true, 'SE neighbor must be shaded');
  assert.equal(isTileShaded(sim, 'processing_terrace', 20, 14), false, '2 tiles away must not be shaded');
  assert.equal(isTileShaded(sim, 'hillside_farm', 19, 14), false, 'shade must not bleed across maps');

  // Dev helper grants saplings & matures existing trees instantly
  const devShade = grantAndMatureShadeTreesDevState(terrace);
  assert.equal(devShade.shadeTrees[0].daysGrown >= HIGHLAND_INGA_MATURE_DAYS, true);
  assert.equal(isTileShaded(devShade, 'processing_terrace', 19, 14), true);

  // 3. Lossless v6 save round-trip preserves buildingsState, shadeTrees & all 7 locations
  const savedV5 = serializeFarmSave(sim, { mode: 'manual', soundVolume: 0.75, muted: false });
  assert.equal(savedV5.schemaVersion, 6);
  assert.equal(savedV5.shadeTrees.length, 1);
  assert.ok(savedV5.locations.processing_terrace);
  assert.ok(savedV5.locations.glasshouse_interior);

  const parsedV5 = parseFarmSave(JSON.stringify(savedV5));
  assert.ok(parsedV5, 'v6 save must parse cleanly');
  assert.equal(parsedV5.sim.shadeTrees?.length, 1);
  assert.equal(parsedV5.sim.shadeTrees?.[0].daysGrown, HIGHLAND_INGA_MATURE_DAYS);
  assert.equal(parsedV5.sim.buildingsState?.cabin.status, 'built');
  assert.ok(parsedV5.sim.locations?.glasshouse_interior);

  // 4. Legacy v4 save (only hillside_farm + highland_town, no v5 building/shade fields) migrates cleanly to v6
  const legacyV4 = {
    ...savedV5,
    schemaVersion: 4,
    locations: {
      hillside_farm: savedV5.locations.hillside_farm,
      highland_town: savedV5.locations.highland_town,
    },
    structures: {
      ...savedV5.structures,
      buildingsState: undefined,
      shadeTrees: undefined,
    },
  } as Record<string, unknown>;
  delete legacyV4.buildingsState;
  delete legacyV4.shadeTrees;

  const migratedV5 = parseFarmSave(JSON.stringify(legacyV4));
  assert.ok(migratedV5, 'legacy v4 save must migrate cleanly to v6');
  assert.equal(migratedV5.sim.buildingsState?.cabin.status, 'built');
  assert.equal(migratedV5.sim.buildingsState?.wet_mill.status, 'unbuilt');
  assert.deepEqual(migratedV5.sim.shadeTrees, []);
  assert.ok(migratedV5.sim.locations?.processing_terrace);
  assert.ok(migratedV5.sim.locations?.cabin_interior);
  assert.ok(migratedV5.sim.locations?.glasshouse_interior);

  // 5. Phase 8A-1 scale budget specs pass validation
  assert.ok(ASSET_SCALE_SPECS.wet_mill_barn);
  assert.ok(ASSET_SCALE_SPECS.glasshouse_ext);
  assert.ok(ASSET_SCALE_SPECS.roastery_shed);
  assert.ok(ASSET_SCALE_SPECS.highland_inga);
  assert.doesNotThrow(() => assertScaleBudgetValid(ASSET_SCALE_SPECS));
});

test('Phase 8A-2: Freshness Engine curves, Cozy floor, Oak Cask 7d Barrel-Aged, Valve/Vacuum preservation & Guardrail #1 rollover order', () => {
  // 1. Fresh Cherries (2d peak, then step down 1 grade/day, flooring at stale in cozy mode)
  let cherry: { grade: CoffeeGrade; ageDays: number } = { grade: 'specialty', ageDays: 0 };
  for (let d = 1; d <= 2; d++) {
    const r = tickCoffeeFreshnessOneDay('cherry', cherry, 'backpack', 'cozy');
    cherry = { grade: r.next.grade, ageDays: r.next.ageDays };
    assert.equal(cherry.grade, 'specialty', `Day ${d} cherry should stay Specialty`);
  }
  const chDay3 = tickCoffeeFreshnessOneDay('cherry', cherry, 'backpack', 'cozy');
  assert.equal(chDay3.next.grade, 'fine');
  const chDay4 = tickCoffeeFreshnessOneDay('cherry', chDay3.next, 'backpack', 'cozy');
  assert.equal(chDay4.next.grade, 'standard');
  const chDay5 = tickCoffeeFreshnessOneDay('cherry', chDay4.next, 'backpack', 'cozy');
  assert.equal(chDay5.next.grade, 'stale');
  assert.equal(chDay5.deleted, false);
  // Cozy floor never deletes; realistic hook flags deletion past stale
  const chDay6Cozy = tickCoffeeFreshnessOneDay('cherry', chDay5.next, 'backpack', 'cozy');
  assert.equal(chDay6Cozy.next.grade, 'stale');
  assert.equal(chDay6Cozy.deleted, false);
  const chDay6Real = tickCoffeeFreshnessOneDay('cherry', chDay5.next, 'backpack', 'realistic');
  assert.equal(chDay6Real.deleted, true);

  // 2. Green Beans: 14d stable in burlap, Hermetic Drum freeze, and 7d Oak Aging Cask -> Barrel-Aged
  let burlap: { grade: CoffeeGrade; ageDays: number } = { grade: 'fine', ageDays: 0 };
  for (let d = 0; d < 14; d++) {
    const r = tickCoffeeFreshnessOneDay('green', burlap, 'burlap_sack', 'cozy');
    burlap = { grade: r.next.grade, ageDays: r.next.ageDays };
  }
  assert.equal(burlap.grade, 'fine', 'Day 14 green bean stays Fine');
  const burlapDay15 = tickCoffeeFreshnessOneDay('green', burlap, 'burlap_sack', 'cozy');
  assert.equal(burlapDay15.next.grade, 'standard', 'Day 15 green bean steps down 1 grade');

  const hermetic = tickCoffeeFreshnessOneDay('green', { grade: 'specialty', ageDays: 14 }, 'hermetic_drum', 'cozy');
  assert.equal(hermetic.next.grade, 'specialty');
  assert.equal(hermetic.next.ageDays, 14);
  assert.equal(hermetic.next.hermeticSealed, true);

  let cask: { grade: CoffeeGrade; ageDays: number; caskDays: number; barrelAged: boolean } = {
    grade: 'fine',
    ageDays: 0,
    caskDays: 0,
    barrelAged: false,
  };
  for (let d = 1; d <= 6; d++) {
    const r = tickCoffeeFreshnessOneDay('green', cask, 'oak_cask', 'cozy');
    cask = {
      grade: r.next.grade,
      ageDays: r.next.ageDays,
      caskDays: r.next.caskDays,
      barrelAged: r.next.barrelAged,
    };
    assert.equal(cask.barrelAged, false);
  }
  const caskDay7 = tickCoffeeFreshnessOneDay('green', cask, 'oak_cask', 'cozy');
  assert.equal(caskDay7.next.barrelAged, true);
  assert.equal(caskDay7.becameBarrelAged, true);

  // 3. Roasted Coffee degassing bell curve (Day 0 degas -> Days 1-4 Peak Rested -> Day 5+ fade)
  const freshBadge = describeFreshnessBadge('roasted', { ageDays: 0, grade: 'specialty' }, 'kraft_bag');
  assert.equal(freshBadge?.label, 'Fresh · Rest 1d');
  assert.equal(freshBadge?.isPeakRested, false);

  const day1 = tickCoffeeFreshnessOneDay('roasted', { grade: 'specialty', ageDays: 0 }, 'kraft_bag', 'cozy');
  assert.equal(day1.enteredPeakRested, true);
  const peakMult = computeCoffeeValueMultiplier({ grade: 'specialty', ageDays: 1, processMethod: 'natural' }, 'kraft_bag');
  assert.equal(peakMult.peakRested, true);
  assert.ok(peakMult.total > 1.4, 'Peak Rested must boost value by +15%');

  // Day 5 in kraft bag steps down; Valve Tin stays Peak Rested through Day 14; Vacuum Canister locks indefinitely
  const kraftDay5 = tickCoffeeFreshnessOneDay('roasted', { grade: 'specialty', ageDays: 4 }, 'kraft_bag', 'cozy');
  assert.equal(kraftDay5.next.grade, 'fine');
  const valveDay10 = tickCoffeeFreshnessOneDay('roasted', { grade: 'specialty', ageDays: 9 }, 'valve_tin', 'cozy');
  assert.equal(valveDay10.next.grade, 'specialty');
  const vacDay1 = tickCoffeeFreshnessOneDay('roasted', { grade: 'specialty', ageDays: 0 }, 'vacuum_canister', 'cozy');
  assert.equal(vacDay1.next.ageDays, 1);
  assert.equal(vacDay1.next.vacuumLocked, true);
  const vacDay2 = tickCoffeeFreshnessOneDay('roasted', vacDay1.next, 'vacuum_canister', 'cozy');
  assert.equal(vacDay2.next.ageDays, 1, 'Vacuum Canister freezes roasted age at Peak Rested');

  // 4. Smart Freshness Stacking: identical process/grade/tags merge with weighted-average ageDays
  const emptySlots = Array.from({ length: 10 }, () => null);
  const s1 = addItemToSlots(emptySlots, 'roast_medium', 2, { grade: 'specialty', quality: 'specialty', processMethod: 'washed', ageDays: 1 }).slots;
  const s2 = addItemToSlots(s1, 'roast_medium', 2, { grade: 'specialty', quality: 'specialty', processMethod: 'washed', ageDays: 3 }).slots;
  assert.equal(s2[0]?.qty, 4, 'same process/grade/tags must smart-merge');
  assert.equal(s2[0]?.ageDays, 2, 'smart-merged stack must average ageDays weighted by qty');
  const s3 = addItemToSlots(s2, 'roast_medium', 2, { grade: 'specialty', quality: 'specialty', processMethod: 'honey', ageDays: 1 }).slots;
  assert.equal(s3[1]?.qty, 2, 'different processMethod must keep separate stack');

  // 5. Guardrail #1: Overnight Rollover Order — existing stacks age before newly completed Drying Bed / Huller batches are collected at ageDays: 0
  let state = makeState({
    dryingRack: {
      status: 'drying',
      batchKg: 4,
      varietal: 'arabica',
      daysRemaining: 1,
      totalDays: 3,
      evenlyDried: true,
      rakedToday: true,
      processMethod: 'natural',
      inputKind: 'cherries',
      sourceGrade: 'specialty',
    },
  });
  state = syncSimulationDomains({
    ...state,
    backpackSlots: addItemToSlots(state.backpackSlots, 'roast_medium', 2, {
      grade: 'specialty',
      quality: 'specialty',
      processMethod: 'natural',
      ageDays: 0,
    }).slots,
  });

  const morning = advanceDayState(state, () => 0.25).nextState;
  const agedRoast = morning.backpackSlots.find((s) => s?.itemId === 'roast_medium');
  assert.equal(agedRoast?.ageDays, 1, 'existing roasted stack must age +1 day overnight');
  assert.equal(morning.dryingRack.status, 'ready');

  const collected = collectDryingRackState(morning, 'main');
  assert.equal(collected.ok, true);
  const freshGreen = collected.nextState.backpackSlots.find((s) => s?.itemId === 'green_beans');
  assert.ok(freshGreen, 'collected green beans must exist in backpack');
  assert.equal(freshGreen.ageDays ?? 0, 0, 'Guardrail #1: newly finished drying output must start cleanly at ageDays: 0');
});

test('Phase 8A-2: All 4 Real Coffee Processes (Natural, Honey, Washed + Ceramic Vat, Anaerobic Peak vs Over-Fermented)', () => {
  let state = unlockAllHardwareDevState(makeState({ coins: 2000 }));

  // Verify process drying durations scale cleanly with T3 Solar Bed + T2 Brass Rake
  assert.ok(
    computeDryingDaysForProcess({
      processMethod: 'natural',
      inputKind: 'cherries',
      season: 'spring',
      weather: 'sunny',
      dryingBedTier: 3,
      rakeTier: 2,
    }) <
      computeDryingDaysForProcess({
        processMethod: 'natural',
        inputKind: 'cherries',
        season: 'spring',
        weather: 'sunny',
        dryingBedTier: 1,
        rakeTier: 1,
      })
  );

  // Give player Fine Arabica Cherries
  state = syncSimulationDomains({
    ...state,
    backpackSlots: addItemToSlots(state.backpackSlots, 'arabica_cherries', 12, {
      grade: 'fine',
      processMethod: 'natural',
      ageDays: 0,
    }).slots,
  });

  // HONEY CHAIN: Cherries -> Depulper -> Pulped Beans -> Drying Bed -> Dried Parchment -> Huller -> Honey Green Beans
  const dep = runDepulperSimState(state, 'arabica', 4);
  assert.equal(dep.ok, true);
  const depCol = collectDepulperSimState(dep.nextState);
  assert.equal(depCol.ok, true);
  assert.equal(getSlotItemCount(depCol.nextState.backpackSlots, 'pulped_arabica'), 4);

  const honeyDry = loadDryingRackState(depCol.nextState, 'main', 'arabica', 4, 'pulped');
  assert.equal(honeyDry.ok, true);
  assert.equal(honeyDry.nextState.dryingRack.processMethod, 'honey');
  let honeySim = honeyDry.nextState;
  for (let d = 0; d < 3 && honeySim.dryingRack.status === 'drying'; d++) {
    honeySim = advanceDayState(honeySim, () => 0.2).nextState;
  }
  assert.equal(honeySim.dryingRack.status, 'ready');
  const parchCol = collectDryingRackState(honeySim, 'main');
  assert.equal(parchCol.ok, true);
  assert.equal(getSlotItemCount(parchCol.nextState.backpackSlots, 'parchment_arabica'), 4);

  const hulled = runHullerSimState(parchCol.nextState, 'arabica', 4, 'honey');
  assert.equal(hulled.ok, true);
  const greenCol = collectHullerSimState(hulled.nextState);
  assert.equal(greenCol.ok, true);
  const honeyGreen = greenCol.nextState.backpackSlots.find(
    (s) => s?.itemId === 'green_beans' && s.processMethod === 'honey'
  );
  assert.ok(honeyGreen, 'Honey chain must produce Honey-processed Green Beans');
  assert.equal(honeyGreen.ageDays ?? 0, 0);

  // WASHED CHAIN: Pulped -> Fermenter (T2+ Ceramic Vat clarity boost) -> 1d -> Washed Parchment
  let washState = runDepulperSimState(state, 'arabica', 4).nextState;
  washState = collectDepulperSimState(washState).nextState;
  const washLoad = loadFermenterSimState(washState, 'washed', 'arabica', 4);
  assert.equal(washLoad.ok, true);
  const washNextDay = advanceDayState(washLoad.nextState, () => 0.2).nextState;
  assert.equal(washNextDay.wetMillStations.fermenter.status, 'ready');
  const washCol = collectFermenterSimState(washNextDay);
  assert.equal(washCol.ok, true);
  assert.equal(washCol.finalGrade, 'specialty', 'T2+ Ceramic Vat must boost Fine -> Specialty clarity');
  assert.equal(getSlotItemCount(washCol.nextState.backpackSlots, 'washed_arabica'), 4);

  // ANAEROBIC CHAIN: Whole Cherries -> Sealed Anaerobic Tank -> Day 2-3 Peak (Exotic Micro-Lot +35%) vs Day 4+ Over-Fermented (-1 tier)
  const anaLoad = loadFermenterSimState(state, 'anaerobic', 'arabica', 4);
  assert.equal(anaLoad.ok, true);
  let anaDay2 = advanceDayState(anaLoad.nextState, () => 0.2).nextState;
  assert.equal(computeAnaerobicGaugeState(anaDay2.wetMillStations.fermenter).zone, 'building');
  anaDay2 = advanceDayState(anaDay2, () => 0.2).nextState;
  assert.equal(computeAnaerobicGaugeState(anaDay2.wetMillStations.fermenter).zone, 'target');
  const anaPeak = collectFermenterSimState(anaDay2);
  assert.equal(anaPeak.ok, true);
  assert.equal(anaPeak.exoticMicroLot, true);
  assert.equal(anaPeak.overFermented, false);
  assert.equal(anaPeak.finalGrade, 'specialty');

  // Leave Anaerobic batch until Day 4 -> Over-Fermented (-1 grade)
  let anaDay4 = advanceDayState(anaDay2, () => 0.2).nextState; // Day 3
  anaDay4 = advanceDayState(anaDay4, () => 0.2).nextState; // Day 4
  assert.equal(computeAnaerobicGaugeState(anaDay4.wetMillStations.fermenter).zone, 'overferment');
  const anaSpoiled = collectFermenterSimState(anaDay4);
  assert.equal(anaSpoiled.ok, true);
  assert.equal(anaSpoiled.overFermented, true);
  assert.equal(anaSpoiled.exoticMicroLot, false);
  assert.equal(anaSpoiled.finalGrade, 'standard', 'Over-Fermented Fine cherry must drop 1 tier to Standard');
});

test('Phase 8A-2: Tool Tiers, Highland Ore, Grafting Cuttings (Stage 1), Cupping Guardrail #2 & v5->v6 Migration', () => {
  // 1. Rowan Ore 4-pack & hardware upgrade purchase
  let state = makeState({ coins: 2000, reputation: 25 });
  const oreBuy = buyHighlandOreState(state, 5);
  assert.equal(oreBuy.ok, true);
  assert.equal(oreBuy.nextState.coins, 2000 - HIGHLAND_ORE_SHOP_COST * 5);
  assert.equal(getSlotItemCount(oreBuy.nextState.backpackSlots, 'highland_ore'), HIGHLAND_ORE_PACK_QTY * 5);

  state = syncSimulationDomains({
    ...oreBuy.nextState,
    backpackSlots: addItemToSlots(
      addItemToSlots(oreBuy.nextState.backpackSlots, 'wood', 60).slots,
      'stone',
      60
    ).slots,
  });

  // Upgrade Watering Can T1 -> T2 (Copper Rose: 16 pours = 160 water, 1x2 strip)
  const canUpg = upgradeToolTierState(state, 'wateringCan');
  assert.equal(canUpg.ok, true);
  assert.equal(canUpg.nextState.toolTiers.wateringCan, 2);
  assert.equal(canUpg.nextState.maxWaterLevel, getWateringCanMaxWaterForTier(2));

  // Upgrade Drying Bed T1 -> T2 (Canopy Rack) & Roasted Pantry T1 -> T2 (Valve Tin)
  const bedUpg = upgradeMachineTierState(canUpg.nextState, 'dryingBed');
  assert.equal(bedUpg.ok, true);
  assert.equal(bedUpg.nextState.machineTiers.dryingBed, 2);
  const pantryUpg = upgradeStorageTierState(bedUpg.nextState, 'roastedPantry');
  assert.equal(pantryUpg.ok, true);
  assert.equal(pantryUpg.nextState.storageTiers.roastedPantry, 2);

  // 2. T3 Grafting Shears clip a seasonal cutting from a mature bush & plant it directly at Stage 1 sapling!
  let toolState = unlockAllHardwareDevState(makeState({ coins: 500 }));
  const farmTiles = toolState.tiles.map((row) => row.map((t) => ({ ...t })));
  farmTiles[8][14] = { ...farmTiles[8][14], soil: 'dry', cropStage: 3, varietal: 'geisha', growthDays: 7, prop: 'none' };
  farmTiles[8][15] = { ...farmTiles[8][15], soil: 'dry', cropStage: null, varietal: null, growthDays: 0, prop: 'none' };
  const slotsWithShears = addItemToSlots(toolState.backpackSlots, 'tool_shears', 1).slots;
  const shearsIdx = slotsWithShears.findIndex((s) => s?.itemId === 'tool_shears');
  assert.ok(shearsIdx >= 0);
  toolState = syncSimulationDomains({
    ...toolState,
    tiles: farmTiles,
    backpackSlots: slotsWithShears,
    activeHotbarRow: Math.floor(shearsIdx / HOTBAR_SLOTS),
    activeHotbarCol: shearsIdx % HOTBAR_SLOTS,
  });
  assert.equal(getEquippedSlot(toolState)?.itemId, 'tool_shears');

  const clipRes = executeEquippedSlotAt(toolState, 14, 8, 'right');
  assert.equal(clipRes.kind, 'graft_cutting');
  assert.equal(getSlotItemCount(clipRes.nextState.backpackSlots, 'cutting_geisha'), 1);

  // Second swing in same season prunes (T2 bonus) without yielding a duplicate cutting; third swing is blocked
  const clipAgain = executeEquippedSlotAt(clipRes.nextState, 14, 8, 'right');
  assert.equal(clipAgain.kind, 'prune_bush');
  assert.equal(getSlotItemCount(clipAgain.nextState.backpackSlots, 'cutting_geisha'), 1);
  const clipThird = executeEquippedSlotAt(clipAgain.nextState, 14, 8, 'right');
  assert.equal(clipThird.kind, 'prop_info');
  assert.equal(getSlotItemCount(clipThird.nextState.backpackSlots, 'cutting_geisha'), 1);

  // Equip the propagation cutting and plant onto tilled tile (15, 8) -> starts at Stage 1 sapling!
  const cutSlotIdx = clipRes.nextState.backpackSlots.findIndex((s) => s?.itemId === 'cutting_geisha');
  assert.ok(cutSlotIdx >= 0);
  const plantState = {
    ...clipRes.nextState,
    activeHotbarRow: Math.floor(cutSlotIdx / HOTBAR_SLOTS),
    activeHotbarCol: cutSlotIdx % HOTBAR_SLOTS,
  };
  const plantedCut = executeEquippedSlotAt(plantState, 15, 8);
  assert.equal(plantedCut.kind, 'plant');
  assert.equal(plantedCut.nextState.tiles[8][15].varietal, 'geisha');
  assert.equal(plantedCut.nextState.tiles[8][15].cropStage, 1, 'Grafting cutting must start directly at Stage 1 sapling');

  // 3. Typed Storage Transfer (Oak Cask & Roasted Pantry)
  const withGreen = syncSimulationDomains({
    ...toolState,
    backpackSlots: addItemToSlots(toolState.backpackSlots, 'green_beans', 4, {
      grade: 'specialty',
      quality: 'specialty',
      processMethod: 'washed',
      ageDays: 0,
    }).slots,
  });
  const greenIdx = withGreen.backpackSlots.findIndex((s) => s?.itemId === 'green_beans');
  const toCask = transferStorageContainerItemState(withGreen, 'oakCask', 'deposit', greenIdx);
  assert.equal(toCask.ok, true);
  assert.equal(getSlotItemCount(toCask.nextState.storageContainers.oakCask, 'green_beans'), 4);

  // Advance freshness +1 day dev helper increments Oak Cask days cleanly
  const devFresh = advanceFreshnessOnlyDayState(toCask.nextState);
  assert.equal(
    devFresh.nextState.storageContainers.oakCask.find((s) => s?.itemId === 'green_beans')?.caskDays,
    1
  );

  // 4. Cupping Table & Guardrail #2: House Blend Grade Integrity (NO grade laundering!)
  const blendSlots = Array.from({ length: 10 }, () => null);
  let bs = addItemToSlots(blendSlots, 'geisha_roast_light', 3, {
    grade: 'specialty',
    quality: 'specialty',
    processMethod: 'washed',
    ageDays: 1,
  }).slots;
  bs = addItemToSlots(bs, 'roast_dark', 1, {
    grade: 'stale',
    quality: 'standard',
    processMethod: 'natural',
    ageDays: 20,
  }).slots;
  bs = addItemToSlots(bs, 'bourbon_roast_medium', 2, {
    grade: 'specialty',
    quality: 'specialty',
    processMethod: 'honey',
    ageDays: 1,
  }).slots;

  // Mixing 3 kg Specialty + 1 kg Stale -> weighted score = (3*3 + 1*0)/4 = 2.25 -> floor = Fine (never Specialty!)
  const taintedPreview = evaluateCuppingBlend(bs, [
    { slotIndex: 0, kg: 3 },
    { slotIndex: 1, kg: 1 },
  ]);
  assert.equal(taintedPreview.valid, true);
  assert.notEqual(taintedPreview.grade, 'specialty', 'Guardrail #2: Stale input must never launder into Specialty');
  assert.equal(taintedPreview.grade, 'fine');
  assert.equal(taintedPreview.hasSynergyBonus, false);

  // Pure Specialty multi-process blend -> stays ★ Specialty with sensory synergy
  const purePreview = evaluateCuppingBlend(bs, [
    { slotIndex: 0, kg: 2 },
    { slotIndex: 2, kg: 2 },
  ]);
  assert.equal(purePreview.valid, true);
  assert.equal(purePreview.grade, 'specialty');
  assert.equal(purePreview.hasSynergyBonus, true);

  const blendState = syncSimulationDomains({ ...toolState, backpackSlots: bs });
  const crafted = craftCustomHouseBlendState(
    blendState,
    [
      { slotIndex: 0, kg: 2 },
      { slotIndex: 2, kg: 2 },
    ],
    'Cloudline Reserve'
  );
  assert.equal(crafted.ok, true);
  const customBag = crafted.nextState.backpackSlots.find((s) => s?.itemId === 'house_blend');
  assert.ok(customBag, 'crafted custom house blend must be in backpack');
  assert.equal(customBag.customBlendName, 'Cloudline Reserve');
  assert.equal(customBag.grade, 'specialty');
  assert.equal(customBag.ageDays ?? 0, 0);

  // 5. Lossless v5 -> v6 save migration & Phase 8A-2 scale budget verification
  const savedV6 = serializeFarmSave(crafted.nextState, { mode: 'manual', soundVolume: 0.7, muted: false });
  assert.equal(savedV6.schemaVersion, 6);
  const parsedV6 = parseFarmSave(JSON.stringify(savedV6));
  assert.ok(parsedV6);
  assert.equal(parsedV6.sim.toolTiers?.hoe, 3);
  assert.equal(parsedV6.sim.machineTiers?.fermenter, 3);
  assert.equal(parsedV6.sim.storageTiers?.roastedPantry, 3);

  const baseSaved = serializeFarmSave(makeState({ coins: 400 }), { mode: 'manual', soundVolume: 0.7, muted: false });
  const legacyV5: Record<string, unknown> = {
    ...baseSaved,
    schemaVersion: 5,
    characters: { ...baseSaved.characters, toolTiers: undefined },
    machines: { ...baseSaved.machines, machineTiers: undefined, wetMillStations: undefined },
    structures: { ...baseSaved.structures, storageTiers: undefined, storageContainers: undefined },
  };
  delete legacyV5.toolTiers;
  delete legacyV5.machineTiers;
  delete legacyV5.storageTiers;
  delete legacyV5.wetMillStations;
  delete legacyV5.storageContainers;
  delete legacyV5.spoilageMode;
  const migratedV6 = parseFarmSave(JSON.stringify(legacyV5));
  assert.ok(migratedV6, 'legacy v5 save must migrate cleanly to v6');
  assert.equal(migratedV6.sim.toolTiers?.hoe, 1);
  assert.equal(migratedV6.sim.machineTiers?.roaster, 1);
  assert.equal(migratedV6.sim.storageTiers?.roastedPantry, 1);
  assert.equal(migratedV6.sim.spoilageMode, 'cozy');

  // Verify all new Phase 8A-2 Wet Mill / Roastery / Storage sprites satisfy scale budget
  assert.ok(ASSET_SCALE_SPECS.depulper_t1);
  assert.ok(ASSET_SCALE_SPECS.fermenter_t3);
  assert.ok(ASSET_SCALE_SPECS.oak_cask_rack);
  assert.ok(ASSET_SCALE_SPECS.cupping_table);
  assert.doesNotThrow(() => assertScaleBudgetValid(ASSET_SCALE_SPECS));
});

test('Phase 8A-3: Pickaxe untilling, Glasshouse protection, Global Storage Pull & Oak Cask protection', () => {
  // 1. Pickaxe untilling empty outdoor tilled soil -> meadow grass (0 energy, CTM updates)
  const base = makeState({ energy: 80 });
  const tx = 10;
  const ty = 10;
  const tilled = executeToolAt({ ...base, activeToolIndex: 1 }, tx, ty);
  assert.equal(tilled.changed, true);
  assert.equal(tilled.nextState.tiles[ty][tx].soil, 'dry');
  const energyAfterHoe = tilled.nextState.energy;

  const untilled = executeToolAt({ ...tilled.nextState, activeToolIndex: 0 }, tx, ty);
  assert.equal(untilled.changed, true);
  assert.equal(untilled.kind, 'untill');
  assert.equal(untilled.nextState.tiles[ty][tx].soil, 'none');
  assert.equal(untilled.nextState.energy, energyAfterHoe, 'Untilling empty soil must cost 0 energy');

  // CTM bitmask cleanly reflects cleared tile for adjacent tilled tile
  const tilledPair = executeToolAt(
    { ...executeToolAt({ ...base, activeToolIndex: 1 }, tx, ty).nextState, activeToolIndex: 1 },
    tx + 1,
    ty
  );
  const maskBefore = computeCardinalMask(
    tx + 1,
    ty,
    (x, y) => tilledPair.nextState.tiles[y]?.[x]?.soil !== 'none'
  );
  assert.equal(Boolean(maskBefore & BIT_W), true);
  const afterClearLeft = executeToolAt({ ...tilledPair.nextState, activeToolIndex: 0 }, tx, ty);
  const maskAfter = computeCardinalMask(
    tx + 1,
    ty,
    (x, y) => afterClearLeft.nextState.tiles[y]?.[x]?.soil !== 'none'
  );
  assert.equal(Boolean(maskAfter & BIT_W), false, 'Adjacent CTM West bit must clear when untilling neighbor');

  // Refuses untilling tile holding a planted crop
  const planted = executeToolAt({ ...tilled.nextState, activeToolIndex: 4 }, tx, ty);
  assert.equal(planted.changed, true);
  const refuseCrop = executeToolAt({ ...planted.nextState, activeToolIndex: 0 }, tx, ty);
  assert.equal(refuseCrop.changed, false);
  assert.equal(refuseCrop.nextState.tiles[ty][tx].soil, 'dry');
  assert.equal(refuseCrop.nextState.tiles[ty][tx].cropStage, 0);

  // Protects built-in raised beds inside Highland Glasshouse
  const inGlass = setActiveMapState(unlockAllBuildingsDevState(base), 'glasshouse_interior');
  let glassBedX = -1;
  let glassBedY = -1;
  for (let y = 0; y < inGlass.tiles.length; y++) {
    for (let x = 0; x < inGlass.tiles[y].length; x++) {
      if (inGlass.tiles[y][x].plantable && inGlass.tiles[y][x].cropStage === null) {
        glassBedX = x;
        glassBedY = y;
        break;
      }
    }
    if (glassBedX >= 0) break;
  }
  assert.ok(glassBedX >= 0 && glassBedY >= 0, 'Glasshouse must contain empty plantable raised bed tile');
  const tilledGlass = executeToolAt({ ...inGlass, activeToolIndex: 1 }, glassBedX, glassBedY);
  assert.equal(tilledGlass.nextState.tiles[glassBedY][glassBedX].soil, 'dry');
  const refuseGlass = executeToolAt({ ...tilledGlass.nextState, activeToolIndex: 0 }, glassBedX, glassBedY);
  assert.equal(refuseGlass.changed, false, 'Glasshouse raised beds must be protected from untilling');
  assert.equal(refuseGlass.nextState.tiles[glassBedY][glassBedX].soil, 'dry');

  // 2. Global Storage Pull priority (Backpack -> Green Sacks -> Chests) & strict Oak Cask protection
  const emptyChest = Array.from({ length: CHEST_CAPACITY }, () => null);
  const chestWithWood = addItemToSlots(
    addItemToSlots(emptyChest, 'wood', 90).slots,
    'stone',
    50
  ).slots;
  const greenSacksWithBeans = addItemToSlots(
    Array.from({ length: 12 }, () => null),
    'green_beans',
    6,
    { processMethod: 'washed', grade: 'specialty', evenlyDried: true, ageDays: 0 }
  ).slots;
  const oakCaskProtected = addItemToSlots(
    Array.from({ length: 8 }, () => null),
    'green_beans',
    10,
    { processMethod: 'anaerobic', grade: 'specialty', caskDays: 3, ageDays: 0 }
  ).slots;

  const pools = {
    backpackSlots: addItemToSlots(createInitialBackpackSlots(), 'wood', 10).slots,
    chests: { chest_a: chestWithWood },
    storageContainers: {
      greenStorage: greenSacksWithBeans,
      oakCask: oakCaskProtected,
      roastedPantry: Array.from({ length: 12 }, () => null),
    },
  };

  // Breakdown counts Backpack + Green Sacks + Chests, strictly excluding Oak Casks!
  const woodBreak = getGlobalItemBreakdown(pools, 'wood');
  assert.equal(woodBreak.backpack, 10);
  assert.equal(woodBreak.storage, 90);
  assert.equal(woodBreak.total, 100);

  const greenBreak = getGlobalItemBreakdown(pools, 'green_beans');
  assert.equal(greenBreak.backpack, 0);
  assert.equal(greenBreak.storage, 6, 'Oak Cask 10 kg must stay strictly excluded from global pull');
  assert.equal(greenBreak.total, 6);

  // Peek metadata reads Green Storage washed specialty lot without touching Oak Cask anaerobic lot
  const metaPeek = peekBestGlobalCoffeeMeta(pools, 'green_beans');
  assert.equal(metaPeek.processMethod, 'washed');
  assert.equal(metaPeek.evenlyDried, true);

  // Consuming 25 wood draws 10 from Backpack first, then 15 from Chest
  const pullWood = consumeGlobalItem(pools, 'wood', 25);
  assert.equal(pullWood.ok, true);
  assert.equal(pullWood.consumedFromBackpack, 10);
  assert.equal(pullWood.consumedFromStorage, 15);
  assert.equal(getSlotItemCount(pullWood.nextBackpackSlots, 'wood'), 0);
  assert.equal(getSlotItemCount(pullWood.nextChests.chest_a, 'wood'), 75);

  // Atomic bundle fails cleanly with zero mutation if any item is short
  const failBundle = consumeGlobalItemBundle(pools, [
    { itemId: 'wood', qty: 50 },
    { itemId: 'stone', qty: 999 },
  ]);
  assert.equal(failBundle.ok, false);
  assert.equal(getSlotItemCount(failBundle.nextBackpackSlots, 'wood'), 10);
  assert.equal(getSlotItemCount(failBundle.nextChests.chest_a, 'wood'), 90);

  // Real simulation integration: commission Wet Mill Barn pulling wood/stone directly from farm chest
  const richState = syncSimulationDomains({
    ...makeState({ coins: 3000 }),
    chests: { chest_a: chestWithWood },
    storageContainers: {
      greenStorage: greenSacksWithBeans,
      oakCask: oakCaskProtected,
      roastedPantry: Array.from({ length: 12 }, () => null),
    },
  });
  const comm = commissionBuildingState(richState, 'wet_mill');
  assert.equal(comm.ok, true, 'Commission must succeed by pulling materials from farm chest');
  assert.equal(comm.nextState.buildingsState.wet_mill.status, 'constructing');
  assert.equal(getSlotItemCount(comm.nextState.chests.chest_a, 'wood'), 10);
  assert.equal(getSlotItemCount(comm.nextState.chests.chest_a, 'stone'), 10);

  // Real simulation integration: Roaster pulls green beans from Green Storage while leaving Oak Cask untouched
  const roasted = completeRoastState(richState, 4, 'medium', 'arabica', 'specialty', true, {
    grade: 'specialty',
    processMethod: 'washed',
  });
  assert.equal(roasted.ok, true, 'Roaster must pull green beans from Green Storage');
  assert.equal(getSlotItemCount(roasted.nextState.storageContainers.greenStorage, 'green_beans'), 2);
  assert.equal(
    getSlotItemCount(roasted.nextState.storageContainers.oakCask, 'green_beans'),
    10,
    'Oak Cask aging beans must remain untouched during roasting'
  );
});

test('Phase 8A-3: Auto-Sort, Quick-Stack, Split Transfers, Smart Tap, Inspect Card, Mid-Day Save & Modal Lock', () => {
  // 1. Split transfer math (1x / 1/2 / All)
  assert.equal(computeSplitTransferQty(7, 'one'), 1);
  assert.equal(computeSplitTransferQty(7, 'half'), 4);
  assert.equal(computeSplitTransferQty(6, 'half'), 3);
  assert.equal(computeSplitTransferQty(7, 'all'), 7);
  assert.equal(computeSplitTransferQty(1, 'half'), 1);

  // 2. Deterministic Auto-Sort (Category -> Varietal -> Process -> Grade -> Freshness)
  let rawSlots: InventorySlot[] = Array.from({ length: 12 }, () => null);
  rawSlots = addItemToSlots(rawSlots, 'roast_medium', 2, {
    processMethod: 'washed',
    grade: 'standard',
    ageDays: 5,
  }).slots;
  rawSlots = addItemToSlots(rawSlots, 'roast_medium', 2, {
    processMethod: 'natural',
    grade: 'specialty',
    ageDays: 1,
  }).slots;
  rawSlots = addItemToSlots(rawSlots, 'geisha_roast_light', 2, {
    processMethod: 'anaerobic',
    grade: 'specialty',
    ageDays: 1,
  }).slots;
  rawSlots = addItemToSlots(rawSlots, 'wood', 10).slots;
  const sorted = sortItemSlots(rawSlots);
  const nonNullIds = sorted.filter(Boolean).map((s) => `${s!.itemId}:${s!.processMethod ?? ''}:${s!.grade ?? ''}`);
  // Roasted coffee category sorts together with Natural before Washed, and Arabica/Geisha grouped deterministically
  assert.equal(nonNullIds.length, 4);
  assert.ok(
    nonNullIds.indexOf('roast_medium:natural:specialty') < nonNullIds.indexOf('roast_medium:washed:standard'),
    'Natural specialty must sort ahead of Washed standard within same varietal'
  );

  // 3. Quick-Stack Backpack -> Chest & Typed Storage (protects tools & Row 1 hotbar)
  const bpWithItems = addItemToSlots(
    addItemToSlots(createInitialBackpackSlots(), 'wood', 12).slots,
    'green_beans',
    4,
    { processMethod: 'honey', grade: 'fine', ageDays: 0 }
  ).slots;
  // Move wood into Row 2 (index 10+) so Row 1 hotbar protection doesn't skip it, keep tools in Row 1
  const bp20 = [...bpWithItems, ...Array.from({ length: 10 }, () => null)];
  const woodIdx = bp20.findIndex((s) => s?.itemId === 'wood');
  const greenIdx = bp20.findIndex((s) => s?.itemId === 'green_beans');
  bp20[10] = bp20[woodIdx];
  bp20[woodIdx] = null;
  bp20[11] = bp20[greenIdx];
  bp20[greenIdx] = null;

  const qsState = syncSimulationDomains({
    ...makeState({ backpackCapacity: 20 }),
    backpackSlots: bp20,
    chests: {
      chest_1: addItemToSlots(Array.from({ length: CHEST_CAPACITY }, () => null), 'wood', 5).slots,
    },
  });
  const afterChestQS = quickStackChestState(qsState, 'chest_1');
  assert.equal(afterChestQS.movedUnits, 12);
  assert.equal(getSlotItemCount(afterChestQS.nextState.chests.chest_1, 'wood'), 17);
  assert.equal(getSlotItemCount(afterChestQS.nextState.backpackSlots, 'wood'), 0);
  // Tools stay safely in Row 1
  assert.equal(afterChestQS.nextState.backpackSlots[0]?.itemId, 'tool_pickaxe');

  const afterTypedQS = quickStackTypedStorageState(afterChestQS.nextState, 'greenStorage');
  assert.equal(afterTypedQS.movedUnits, 4);
  assert.equal(getSlotItemCount(afterTypedQS.nextState.storageContainers.greenStorage, 'green_beans'), 4);

  // Sort chest and typed storage helpers run cleanly
  const sortedChest = sortChestSlotsState(afterTypedQS.nextState, 'chest_1');
  assert.equal(getSlotItemCount(sortedChest.chests.chest_1, 'wood'), 17);
  const sortedTyped = sortTypedStorageState(sortedChest, 'greenStorage');
  assert.equal(getSlotItemCount(sortedTyped.storageContainers.greenStorage, 'green_beans'), 4);

  // 4. Smart Tap Tool resolver (Confirmed Decision #1: meadow returns null; clutter/soil/ripe auto-equip)
  const tapState = makeState();
  const tiles = tapState.tiles.map((row) => row.map((t) => ({ ...t })));
  tiles[10][10] = { ...tiles[10][10], clutter: 'none', soil: 'none', cropStage: null, prop: 'none' };
  tiles[10][11] = { ...tiles[10][11], clutter: 'boulder', soil: 'none', cropStage: null, prop: 'none' };
  tiles[10][12] = { ...tiles[10][12], clutter: 'log', soil: 'none', cropStage: null, prop: 'none' };
  tiles[10][13] = { ...tiles[10][13], clutter: 'weed', soil: 'none', cropStage: null, prop: 'none' };
  tiles[10][14] = { ...tiles[10][14], clutter: 'none', soil: 'dry', cropStage: null, prop: 'none' };
  tiles[10][15] = { ...tiles[10][15], clutter: 'none', soil: 'wet', cropStage: 3, varietal: 'bourbon', prop: 'none' };

  const tapCtx = { tiles, placedObjects: [], backpackSlots: createInitialBackpackSlots() };
  assert.equal(resolveSmartTapTool(tapCtx, 10, 10), null, 'Open meadow must return null so Farmer walks');
  assert.equal(resolveSmartTapTool(tapCtx, 11, 10)?.toolItemId, 'tool_pickaxe');
  assert.equal(resolveSmartTapTool(tapCtx, 12, 10)?.toolItemId, 'tool_shears');
  assert.equal(resolveSmartTapTool(tapCtx, 13, 10)?.toolItemId, 'tool_shears');
  assert.equal(resolveSmartTapTool(tapCtx, 14, 10)?.toolItemId, 'tool_watering_can');
  assert.equal(resolveSmartTapTool(tapCtx, 15, 10)?.toolItemId, 'tool_basket');

  // T3 Harvest Basket AoE targets adjacent ripe bushes (up to 4)
  tiles[10][16] = { ...tiles[10][16], clutter: 'none', soil: 'wet', cropStage: 3, varietal: 'bourbon', prop: 'none' };
  const t3BasketState = syncSimulationDomains({
    ...tapState,
    tiles,
    toolTiers: { ...tapState.toolTiers, basket: 3 },
  });
  const aoeBasket = getToolAoETargets(t3BasketState, 'harvest_basket', 15, 10, 'right');
  assert.equal(aoeBasket.length, 2, 'T3 Harvest Basket AoE must include adjacent ripe bush');

  // 5. Non-blocking Tile Inspect formatter
  const inspectRipe = buildTileInspectInfo(
    {
      tiles,
      placedObjects: [],
      shadeTrees: [{ id: 'inga_1', mapId: 'hillside_farm', tx: 15, ty: 9, species: 'highland_inga', daysGrown: 4, stage: 'mature' }],
      dryingRack: tapState.dryingRack,
      extraDryingRacks: {},
    },
    'hillside_farm',
    15,
    10
  );
  assert.ok(inspectRipe);
  assert.match(inspectRipe.title, /Bourbon/);
  assert.match(inspectRipe.subtitle, /Shaded/);

  const inspectAnaerobic = buildTileInspectInfo(
    {
      tiles: buildTilesFromWorldMap(WET_MILL_INTERIOR_MAP),
      placedObjects: [],
      shadeTrees: [],
      dryingRack: tapState.dryingRack,
      extraDryingRacks: {},
      wetMillStations: {
        ...createInitialWetMillStations(),
        fermenter: {
          status: 'ready',
          mode: 'anaerobic',
          processMethod: 'anaerobic',
          varietal: 'geisha',
          batchKg: 4,
          daysActive: 2,
          targetMinDays: 2,
          targetMaxDays: 3,
          overFermentDay: 4,
          sourceGrade: 'specialty',
          exoticMicroLot: true,
          overFermented: false,
          cycleId: 1,
        },
      },
    },
    'wet_mill_interior',
    WET_MILL_INTERIOR_MAP.stationPads!.find((p) => p.kind === 'fermenter')!.tx,
    WET_MILL_INTERIOR_MAP.stationPads!.find((p) => p.kind === 'fermenter')!.ty
  );
  assert.ok(inspectAnaerobic);
  assert.match(inspectAnaerobic.subtitle, /Pull Now!/);
  assert.equal(inspectAnaerobic.urgent, true);

  // 6. Exact mid-day save/load round-trip (playerPosition + activeMapId + timeMinutes + energy)
  const midDayState = syncSimulationDomains({
    ...makeState({ timeMinutes: 875, energy: 42 }),
    activeMapId: 'processing_terrace',
  });
  const midDaySave = serializeFarmSave(midDayState, {
    mode: 'manual',
    soundVolume: 0.6,
    muted: false,
    playerPosition: { mapId: 'processing_terrace', x: 712, y: 520, facing: 'left' },
  });
  const loadedMidDay = parseFarmSave(JSON.stringify(midDaySave));
  assert.ok(loadedMidDay);
  assert.equal(loadedMidDay.sim.activeMapId, 'processing_terrace');
  assert.equal(loadedMidDay.sim.timeMinutes, 875);
  assert.equal(loadedMidDay.sim.energy, 42);
  assert.deepEqual(loadedMidDay.playerPosition, {
    mapId: 'processing_terrace',
    x: 712,
    y: 520,
    facing: 'left',
  });

  // 7. Strict Modal Input Lock, Guardrail #1 (devTuningOpen excluded), Clock Pause & 150ms Debounce
  const idleSlice = {
    gamePhase: 'playing' as const,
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
  };
  assert.equal(isAnyFullModalOpen(idleSlice), false);
  assert.equal(shouldAdvanceWorldClock(idleSlice), true);
  assert.equal(isAnyFullModalOpen({ ...idleSlice, mapModalOpen: true }), true);
  assert.equal(shouldAdvanceWorldClock({ ...idleSlice, mapModalOpen: true }), false);
  assert.equal(shouldAdvanceWorldClock({ ...idleSlice, roasterModalOpen: true }), false);
  // Guardrail #1: devTuningOpen is NOT part of ModalLockStateSlice and never pauses world clock
  assert.equal(
    shouldAdvanceWorldClock({ ...idleSlice, devTuningOpen: true } as typeof idleSlice),
    true,
    'Guardrail #1: Dev Tuning Drawer must never pause the world clock or lock Farmer movement'
  );

  // 150ms open-debounce blocks same-frame toggle-shut, allows dismissal after 150ms
  assert.equal(canDismissActiveModal(1000, 1000 + MODAL_OPEN_DEBOUNCE_MS - 1), false);
  assert.equal(canDismissActiveModal(1000, 1000 + MODAL_OPEN_DEBOUNCE_MS), true);

  // 8. Hotkey contract: [M] -> TOGGLE_MAP, [Shift+M] -> TOGGLE_MUTE
  assert.equal(mapKeyCodeToAction('KeyM', false), 'TOGGLE_MAP');
  assert.equal(mapKeyCodeToAction('KeyM', true), 'TOGGLE_MUTE');
});






