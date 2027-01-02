/**
 * Four Dedicated Enterable Building Interiors (Pure Headless WorldMapConfig, Phase 8A-1):
 *  1. `cabin_interior`      (12×10) — Bed [E] Sleep, Field Journal Desk, 8 FPS Hearth, Pantry Anchor
 *  2. `wet_mill_interior`   (14×10) — Flagstone drainage, water basin/channel, 4 Phase 8A-2 station pads
 *  3. `glasshouse_interior` (16×12) — 60 indoor tillable tiles in 4 stone-curbed beds, stone water trough, `isClimateControlled: true`
 *  4. `roastery_interior`   (14×10) — Brick flue hearth, Drum Roaster pad, Cupping Table, Oak Casks, Ribbon Wall
 *
 * Guardrail #1: Every interior entry spawns the Farmer 1 tile north of the exit mat facing `up`
 * so stepping onto the auto-exit mat is always an intentional downward step.
 */

import { WorldMapConfig, buildWorldPathsMask } from './worldMapTypes';

// ---------------------------------------------------------------------------
// 1. Farmhouse Cabin Interior (12×10)
// ---------------------------------------------------------------------------
const CABIN_INTERIOR_BASE: Omit<WorldMapConfig, 'pathsMask'> = {
  id: 'cabin_interior',
  name: 'Farmhouse Cabin',
  cols: 12,
  rows: 10,
  // Entry spawn: 1 tile north of exit mat (5..6, 8)
  spawnTile: { tx: 5, ty: 7 },
  // Morning wake-up beside the quilted bed
  wakeSpawnTile: { tx: 3, ty: 3 },
  isInterior: true,
  isGlasshouse: false,
  isClimateControlled: true,
  interiorFloor: 'wood',
  hasTerrace: false,
  waterCols: [],
  terraceRows: [],
  wallRow: -1,
  wallColRange: [0, 0],
  stairsCols: [],
  bridgeRow: -1,
  waterTiles: [],
  pathRects: [],
  plantableBounds: null,
  warpToCityTiles: [],
  warps: [
    {
      tx: 5,
      ty: 8,
      targetMap: 'hillside_farm',
      targetTx: 18,
      targetTy: 3,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Hillside Farm',
    },
    {
      tx: 6,
      ty: 8,
      targetMap: 'hillside_farm',
      targetTx: 18,
      targetTy: 3,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Hillside Farm',
    },
  ],
  buildings: [
    {
      id: 'cabin_bed',
      prop: 'cabin_bed',
      anchor: { tx: 1, ty: 3 },
      interactTile: { tx: 3, ty: 3 },
      sortTileOffset: 0,
      label: 'Cozy Bed · Sleep & Brew',
      footprint: [
        { tx: 1, ty: 2 },
        { tx: 2, ty: 2 },
        { tx: 1, ty: 3 },
        { tx: 2, ty: 3 },
      ],
    },
    {
      id: 'cabin_hearth',
      prop: 'hearth_fireplace',
      anchor: { tx: 5, ty: 2 },
      sortTileOffset: -0.2,
      label: 'Crackling Hearth',
      footprint: [
        { tx: 5, ty: 2 },
        { tx: 6, ty: 2 },
      ],
    },
    {
      id: 'cabin_journal_desk',
      prop: 'journal_desk',
      anchor: { tx: 9, ty: 5 },
      interactTile: { tx: 8, ty: 5 },
      sortTileOffset: 0,
      label: 'Field Journal Desk',
      footprint: [
        { tx: 9, ty: 4 },
        { tx: 10, ty: 4 },
        { tx: 9, ty: 5 },
        { tx: 10, ty: 5 },
      ],
    },
    {
      id: 'cabin_pantry_shelf',
      prop: 'pantry_shelf',
      anchor: { tx: 1, ty: 7 },
      interactTile: { tx: 2, ty: 7 },
      sortTileOffset: 0,
      label: 'Pantry Shelf · Roasted Coffee Storage',
      footprint: [
        { tx: 1, ty: 6 },
        { tx: 1, ty: 7 },
      ],
    },
  ],
  villageProps: [
    { tx: 5, ty: 8, prop: 'welcome_mat', blocking: false, label: 'Exit Mat' },
  ],
  fenceTiles: [],
  pineTrees: [],
  canopyTrees: [],
  bushes: [],
  initialPlots: [],
  clutterSpawns: [],
};

export const CABIN_INTERIOR_MAP: WorldMapConfig = {
  ...CABIN_INTERIOR_BASE,
  pathsMask: buildWorldPathsMask(CABIN_INTERIOR_BASE),
};

// ---------------------------------------------------------------------------
// 2. Wet Mill Barn Interior (14×10)
// ---------------------------------------------------------------------------
const WET_MILL_INTERIOR_BASE: Omit<WorldMapConfig, 'pathsMask'> = {
  id: 'wet_mill_interior',
  name: 'Wet Mill Barn',
  cols: 14,
  rows: 10,
  // Entry spawn: 1 tile north of exit mat (6..7, 8)
  spawnTile: { tx: 6, ty: 7 },
  isInterior: true,
  isGlasshouse: false,
  isClimateControlled: true,
  interiorFloor: 'flagstone',
  waterRefillTiles: [
    { tx: 5, ty: 2 },
    { tx: 6, ty: 2 },
    { tx: 7, ty: 2 },
    { tx: 8, ty: 2 },
    { tx: 9, ty: 2 },
    { tx: 10, ty: 2 },
    { tx: 11, ty: 2 },
  ],
  stationPads: [
    { id: 'pad_depulper', kind: 'depulper', label: 'Depulper Pad', tx: 2, ty: 3, width: 2, height: 2 },
    { id: 'pad_fermenter', kind: 'fermenter', label: 'Fermenter Pad', tx: 2, ty: 6, width: 2, height: 2 },
    { id: 'pad_huller', kind: 'huller', label: 'Huller Pad', tx: 10, ty: 3, width: 2, height: 2 },
    {
      id: 'pad_green_storage',
      kind: 'green_storage',
      label: 'Green Storage Pad',
      tx: 10,
      ty: 6,
      width: 2,
      height: 2,
    },
  ],
  hasTerrace: false,
  waterCols: [],
  terraceRows: [],
  wallRow: -1,
  wallColRange: [0, 0],
  stairsCols: [],
  bridgeRow: -1,
  waterTiles: [],
  pathRects: [],
  plantableBounds: null,
  warpToCityTiles: [],
  warps: [
    {
      tx: 6,
      ty: 8,
      targetMap: 'processing_terrace',
      targetTx: 21,
      targetTy: 7,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Processing Terrace',
    },
    {
      tx: 7,
      ty: 8,
      targetMap: 'processing_terrace',
      targetTx: 21,
      targetTy: 7,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Processing Terrace',
    },
  ],
  buildings: [
    {
      id: 'wet_mill_basin',
      prop: 'water_basin',
      anchor: { tx: 6, ty: 2 },
      interactTile: { tx: 6, ty: 3 },
      sortTileOffset: 0,
      label: 'Stream-Fed Wash Basin (Refills Watering Can)',
      footprint: [
        { tx: 5, ty: 2 },
        { tx: 6, ty: 2 },
        { tx: 7, ty: 2 },
      ],
    },
    {
      id: 'wet_mill_channel',
      prop: 'water_channel',
      anchor: { tx: 9, ty: 2 },
      sortTileOffset: 0,
      label: 'Stone Drainage Channel',
      footprint: [
        { tx: 8, ty: 2 },
        { tx: 9, ty: 2 },
        { tx: 10, ty: 2 },
        { tx: 11, ty: 2 },
      ],
    },
  ],
  villageProps: [
    { tx: 6, ty: 8, prop: 'welcome_mat', blocking: false, label: 'Exit Mat' },
  ],
  fenceTiles: [],
  pineTrees: [],
  canopyTrees: [],
  bushes: [],
  initialPlots: [],
  clutterSpawns: [],
};

export const WET_MILL_INTERIOR_MAP: WorldMapConfig = {
  ...WET_MILL_INTERIOR_BASE,
  pathsMask: buildWorldPathsMask(WET_MILL_INTERIOR_BASE),
};

// ---------------------------------------------------------------------------
// 3. Highland Glasshouse Interior (16×12) — Full Interactive Indoor Farming
// ---------------------------------------------------------------------------
const GLASSHOUSE_INTERIOR_BASE: Omit<WorldMapConfig, 'pathsMask'> = {
  id: 'glasshouse_interior',
  name: 'Highland Glasshouse',
  cols: 16,
  rows: 12,
  // Entry spawn: 1 tile north of exit mat (7..8, 10)
  spawnTile: { tx: 7, ty: 9 },
  isInterior: true,
  isGlasshouse: true,
  isClimateControlled: true,
  interiorFloor: 'glasshouse_stone',
  // 4 stone-curbed indoor planting beds: 4 × (5×3) = 60 tillable tiles!
  interiorBedRects: [
    { minTx: 2, maxTx: 6, minTy: 3, maxTy: 5 },
    { minTx: 9, maxTx: 13, minTy: 3, maxTy: 5 },
    { minTx: 2, maxTx: 6, minTy: 7, maxTy: 9 },
    { minTx: 9, maxTx: 13, minTy: 7, maxTy: 9 },
  ],
  waterRefillTiles: [
    { tx: 6, ty: 2 },
    { tx: 7, ty: 2 },
    { tx: 8, ty: 2 },
    { tx: 9, ty: 2 },
  ],
  hasTerrace: false,
  waterCols: [],
  terraceRows: [],
  wallRow: -1,
  wallColRange: [0, 0],
  stairsCols: [],
  bridgeRow: -1,
  waterTiles: [],
  pathRects: [],
  plantableBounds: null,
  warpToCityTiles: [],
  warps: [
    {
      tx: 7,
      ty: 10,
      targetMap: 'processing_terrace',
      targetTx: 5,
      targetTy: 17,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Processing Terrace',
    },
    {
      tx: 8,
      ty: 10,
      targetMap: 'processing_terrace',
      targetTx: 5,
      targetTy: 17,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Processing Terrace',
    },
  ],
  buildings: [
    {
      id: 'glasshouse_water_trough',
      prop: 'stone_water_trough',
      anchor: { tx: 7, ty: 2 },
      interactTile: { tx: 7, ty: 3 },
      sortTileOffset: 0,
      label: 'Stone Water Trough (Refills Watering Can)',
      footprint: [
        { tx: 6, ty: 2 },
        { tx: 7, ty: 2 },
        { tx: 8, ty: 2 },
        { tx: 9, ty: 2 },
      ],
    },
  ],
  villageProps: [
    { tx: 7, ty: 10, prop: 'welcome_mat', blocking: false, label: 'Exit Mat' },
  ],
  fenceTiles: [],
  pineTrees: [],
  canopyTrees: [],
  bushes: [],
  initialPlots: [],
  clutterSpawns: [],
};

export const GLASSHOUSE_INTERIOR_MAP: WorldMapConfig = {
  ...GLASSHOUSE_INTERIOR_BASE,
  pathsMask: buildWorldPathsMask(GLASSHOUSE_INTERIOR_BASE),
};

// ---------------------------------------------------------------------------
// 4. Roastery & Cupping Shed Interior (14×10)
// ---------------------------------------------------------------------------
const ROASTERY_INTERIOR_BASE: Omit<WorldMapConfig, 'pathsMask'> = {
  id: 'roastery_interior',
  name: 'Roastery & Cupping Shed',
  cols: 14,
  rows: 10,
  // Entry spawn: 1 tile north of exit mat (6..7, 8)
  spawnTile: { tx: 6, ty: 7 },
  isInterior: true,
  isGlasshouse: false,
  isClimateControlled: true,
  interiorFloor: 'wood',
  stationPads: [
    {
      id: 'pad_drum_roaster',
      kind: 'drum_roaster',
      label: 'Drum Roaster Station',
      tx: 2,
      ty: 4,
      width: 2,
      height: 3,
    },
    {
      id: 'pad_cupping_table',
      kind: 'cupping_table',
      label: 'Cupping & Blending Table',
      tx: 6,
      ty: 4,
      width: 2,
      height: 2,
    },
    {
      id: 'pad_aging_casks',
      kind: 'aging_casks',
      label: 'Oak Aging Casks',
      tx: 10,
      ty: 4,
      width: 2,
      height: 3,
    },
  ],
  hasTerrace: false,
  waterCols: [],
  terraceRows: [],
  wallRow: -1,
  wallColRange: [0, 0],
  stairsCols: [],
  bridgeRow: -1,
  waterTiles: [],
  pathRects: [],
  plantableBounds: null,
  warpToCityTiles: [],
  warps: [
    {
      tx: 6,
      ty: 8,
      targetMap: 'processing_terrace',
      targetTx: 4,
      targetTy: 7,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Processing Terrace',
    },
    {
      tx: 7,
      ty: 8,
      targetMap: 'processing_terrace',
      targetTx: 4,
      targetTy: 7,
      arrivalFacing: 'down',
      triggerMode: 'walk',
      label: 'Exit to Processing Terrace',
    },
  ],
  buildings: [
    {
      id: 'roastery_hearth',
      prop: 'roastery_hearth',
      anchor: { tx: 6, ty: 2 },
      sortTileOffset: -0.2,
      label: 'Brick Flue Chimney Hearth',
      footprint: [
        { tx: 6, ty: 2 },
        { tx: 7, ty: 2 },
      ],
    },
    {
      id: 'roastery_drum_station',
      prop: 'roaster',
      anchor: { tx: 2, ty: 5 },
      interactTile: { tx: 4, ty: 5 },
      sortTileOffset: -0.2,
      label: 'Roastery Drum Roaster',
      footprint: [
        { tx: 2, ty: 5 },
        { tx: 3, ty: 5 },
      ],
    },
    {
      id: 'roastery_cupping_station',
      prop: 'station_pad_cupping',
      anchor: { tx: 6, ty: 5 },
      interactTile: { tx: 6, ty: 6 },
      sortTileOffset: 0,
      label: 'Cupping & Blending Table',
      footprint: [
        { tx: 6, ty: 5 },
        { tx: 7, ty: 5 },
      ],
    },
    {
      id: 'roastery_casks_station',
      prop: 'station_pad_casks',
      anchor: { tx: 10, ty: 5 },
      interactTile: { tx: 9, ty: 5 },
      sortTileOffset: 0,
      label: 'Oak Aging Cask Rack',
      footprint: [
        { tx: 10, ty: 5 },
        { tx: 11, ty: 5 },
      ],
    },
  ],
  villageProps: [
    { tx: 10, ty: 2, prop: 'ribbon_wall', blocking: false, label: 'Festival Ribbon Wall' },
    { tx: 6, ty: 8, prop: 'welcome_mat', blocking: false, label: 'Exit Mat' },
  ],
  fenceTiles: [],
  pineTrees: [],
  canopyTrees: [],
  bushes: [],
  initialPlots: [],
  clutterSpawns: [],
};

export const ROASTERY_INTERIOR_MAP: WorldMapConfig = {
  ...ROASTERY_INTERIOR_BASE,
  pathsMask: buildWorldPathsMask(ROASTERY_INTERIOR_BASE),
};
