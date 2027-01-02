import type { TileData } from '../../engine/worldConfig';
import {
  ClutterSpawn,
  EMPTY_TILE_FLAGS,
  GridCoord,
  InitialPlotPlacement,
  MapWarp,
  TileFlags,
  WorldBuildingPlacement,
  WorldMapConfig,
  buildTilesFromWorldMap,
  buildWorldPathsMask,
  getWorldTileFlags,
} from './worldMapTypes';

export { EMPTY_TILE_FLAGS };
export type {
  ClutterSpawn,
  GridCoord,
  InitialPlotPlacement,
  MapWarp,
  TileFlags,
  WorldBuildingPlacement,
};

export type BuildingPlacement = WorldBuildingPlacement;
export type FarmMapConfig = WorldMapConfig;

export interface MapLandmarks {
  spawnTile: GridCoord;
  cabinDoor: GridCoord;
  cabinPorch: GridCoord;
  dryingRackAnchor: GridCoord;
  roasterAnchor: GridCoord;
  signpostTile: GridCoord;
  bridgeRow: number;
  waterCols: number[];
  buildingSortOffsets: Record<string, number>;
}

function buildWaterTiles(cols: number[], rows: number, wallRow: number, bridgeRow: number) {
  const result: Array<{ tx: number; ty: number; terrain: 'water' | 'waterfall' | 'bridge' }> = [];
  for (let ty = 0; ty < rows; ty++) {
    for (const tx of cols) {
      if (ty === wallRow) {
        result.push({ tx, ty, terrain: 'waterfall' });
      } else if (ty === bridgeRow) {
        result.push({ tx, ty, terrain: 'bridge' });
      } else {
        result.push({ tx, ty, terrain: 'water' });
      }
    }
  }
  return result;
}

/**
 * Builds the non-rendered 2D PathsMask (tileFlags) grid from declarative map rules.
 * Game logic queries diggable, clutterSpawn, waterRefill, warpToCity, and blocking directly.
 */
export function buildPathsMask(map: Omit<FarmMapConfig, 'pathsMask'>): TileFlags[][] {
  return buildWorldPathsMask(map);
}

const HILLSIDE_FARM_BASE: Omit<FarmMapConfig, 'pathsMask'> = {
  id: 'hillside_farm',
  legacyIds: ['hillside_farm_v2'],
  name: 'Hillside Farm',
  cols: 24,
  rows: 16,
  spawnTile: { tx: 11, ty: 6 },
  hasTerrace: true,
  waterCols: [1, 2],
  terraceRows: [0, 1, 2, 3],
  wallRow: 4,
  wallColRange: [3, 22],
  stairsCols: [10, 11],
  bridgeRow: 9,
  waterTiles: buildWaterTiles([1, 2], 16, 4, 9),
  pathRects: [
    // North terrace walkway connecting Drying Rack, Stairs, Roaster & Cabin Porch
    { minTx: 6, maxTx: 19, minTy: 3, maxTy: 3 },
    // Central stair landing south into clearing
    { minTx: 10, maxTx: 11, minTy: 5, maxTy: 6 },
    // West footbridge approaches
    { minTx: 0, maxTx: 0, minTy: 9, maxTy: 9 },
    { minTx: 3, maxTx: 4, minTy: 9, maxTy: 9 },
    // East trailhead road leading to Highland Village
    { minTx: 20, maxTx: 23, minTy: 7, maxTy: 8 },
  ],
  plantableBounds: {
    minTx: 4,
    maxTx: 19,
    minTy: 5,
    maxTy: 13,
  },
  shadeTreeExclusionZones: [
    // North terrace buildings, cabin porch, roaster, drying rack
    { minTx: 4, maxTx: 20, minTy: 0, maxTy: 4 },
    // West bridge & approaches
    { minTx: 0, maxTx: 4, minTy: 8, maxTy: 10 },
    // East trailhead warp road
    { minTx: 20, maxTx: 23, minTy: 6, maxTy: 9 },
  ],
  warpToCityTiles: [
    { tx: 22, ty: 6 },
    { tx: 23, ty: 7 },
    { tx: 23, ty: 8 },
  ],
  warps: [
    {
      tx: 0,
      ty: 9,
      targetMap: 'processing_terrace',
      targetTx: 30,
      targetTy: 9,
      arrivalFacing: 'left',
      triggerMode: 'walk',
      label: '← Processing Terrace',
    },
    {
      tx: 23,
      ty: 7,
      targetMap: 'highland_town',
      targetTx: 1,
      targetTy: 18,
      arrivalFacing: 'right',
      triggerMode: 'walk',
      label: 'TO TOWN → Highland Village',
    },
    {
      tx: 23,
      ty: 8,
      targetMap: 'highland_town',
      targetTx: 1,
      targetTy: 18,
      arrivalFacing: 'right',
      triggerMode: 'walk',
      label: 'TO TOWN → Highland Village',
    },
    {
      tx: 18,
      ty: 2,
      targetMap: 'cabin_interior',
      targetTx: 5,
      targetTy: 7,
      arrivalFacing: 'up',
      triggerMode: 'interact',
      requiresBuilding: 'cabin',
      label: 'Enter Farmhouse Cabin',
    },
  ],
  buildings: [
    {
      id: 'drying_rack',
      prop: 'drying_rack',
      anchor: { tx: 6, ty: 2 },
      sortTileOffset: -0.5,
      // Front foundation blocks farmer; row 1 behind Covered Shed roof overhang stays walkable
      overhangCells: [
        { tx: 6, ty: 1 },
        { tx: 7, ty: 1 },
      ],
      footprint: [
        { tx: 6, ty: 2 },
        { tx: 7, ty: 2 },
      ],
    },
    {
      id: 'roaster',
      prop: 'roaster',
      anchor: { tx: 13, ty: 2 },
      sortTileOffset: -0.25,
      overhangCells: [
        { tx: 13, ty: 1 },
        { tx: 14, ty: 1 },
      ],
      footprint: [
        { tx: 13, ty: 2 },
        { tx: 14, ty: 2 },
      ],
    },
    {
      id: 'cabin',
      prop: 'cabin',
      buildingLotId: 'cabin',
      anchor: { tx: 18, ty: 2 },
      interactTile: { tx: 18, ty: 3 },
      sortTileOffset: -1.0,
      // Upper roof overhang (row 0) is non-blocking so Farmer walks cleanly behind roof eaves
      overhangCells: [
        { tx: 17, ty: 0 },
        { tx: 18, ty: 0 },
        { tx: 19, ty: 0 },
      ],
      // Front foundation (rows 1-2) remains solid collision
      footprint: [
        { tx: 17, ty: 1 },
        { tx: 18, ty: 1 },
        { tx: 19, ty: 1 },
        { tx: 17, ty: 2 },
        { tx: 18, ty: 2, propOverride: 'cabin_door' },
        { tx: 19, ty: 2 },
      ],
    },
    {
      id: 'signpost',
      prop: 'signpost',
      anchor: { tx: 22, ty: 6 },
      sortTileOffset: 0,
      footprint: [{ tx: 22, ty: 6 }],
    },
  ],
  fenceTiles: [
    { tx: 21, ty: 5 },
    { tx: 21, ty: 6 },
    { tx: 21, ty: 9 },
    { tx: 21, ty: 10 },
    { tx: 21, ty: 11 },
    { tx: 21, ty: 12 },
    { tx: 21, ty: 13 },
    { tx: 21, ty: 14 },
  ],
  pineTrees: [
    { tx: 0, ty: 1 },
    { tx: 0, ty: 12 },
    { tx: 0, ty: 15 },
    { tx: 22, ty: 1 },
    { tx: 23, ty: 3 },
    { tx: 23, ty: 12 },
    { tx: 22, ty: 15 },
    { tx: 4, ty: 15 },
    { tx: 11, ty: 15 },
  ],
  canopyTrees: [
    { tx: 4, ty: 0 },
    { tx: 21, ty: 0 },
    { tx: 23, ty: 5 },
    { tx: 18, ty: 15 },
    { tx: 8, ty: 15 },
    { tx: 15, ty: 15 },
  ],
  bushes: [
    { tx: 0, ty: 5 },
    { tx: 0, ty: 6 },
    { tx: 3, ty: 1 },
    { tx: 3, ty: 5 },
    { tx: 20, ty: 1 },
    { tx: 20, ty: 5 },
    { tx: 13, ty: 15 },
    { tx: 6, ty: 15 },
  ],
  initialPlots: [
    // Starter 3x2 Arabica plot in the center clearing
    { tx: 10, ty: 7, soil: 'dry', cropStage: 0, varietal: 'arabica', growthDays: 0 },
    { tx: 11, ty: 7, soil: 'dry', cropStage: 1, varietal: 'arabica', growthDays: 1 },
    { tx: 12, ty: 7, soil: 'wet', cropStage: 2, varietal: 'arabica', growthDays: 1 },
    { tx: 10, ty: 8, soil: 'dry', cropStage: 2, varietal: 'arabica', growthDays: 1 },
    { tx: 11, ty: 8, soil: 'dry', cropStage: 3, varietal: 'arabica', growthDays: 0 },
    { tx: 12, ty: 8, soil: 'dry', cropStage: 3, varietal: 'arabica', growthDays: 0 },

    // Starter 2x1 Yellow Bourbon heritage patch nearby so players see golden cherries early
    { tx: 7, ty: 10, soil: 'dry', cropStage: 3, varietal: 'bourbon', growthDays: 0 },
    { tx: 8, ty: 10, soil: 'wet', cropStage: 2, varietal: 'bourbon', growthDays: 2 },
  ],
  clutterSpawns: [
    { tx: 5, ty: 6, type: 'boulder' },
    { tx: 4, ty: 12, type: 'boulder' },
    { tx: 16, ty: 11, type: 'boulder' },
    { tx: 18, ty: 12, type: 'boulder' },
    { tx: 6, ty: 13, type: 'boulder' },
    { tx: 5, ty: 10, type: 'weed' },
    { tx: 14, ty: 6, type: 'weed' },
    { tx: 15, ty: 9, type: 'weed' },
    { tx: 9, ty: 12, type: 'weed' },
    { tx: 13, ty: 12, type: 'weed' },
    { tx: 18, ty: 6, type: 'weed' },
    { tx: 16, ty: 8, type: 'log' },
    { tx: 6, ty: 7, type: 'log' },
    { tx: 12, ty: 13, type: 'log' },
  ],
};

/**
 * Expanded 24x16 Hillside Coffee Farm data-driven map with invisible PathsMask.
 */
export const HILLSIDE_FARM_MAP: FarmMapConfig = {
  ...HILLSIDE_FARM_BASE,
  pathsMask: buildPathsMask(HILLSIDE_FARM_BASE),
};

export const ACTIVE_MAP: FarmMapConfig = HILLSIDE_FARM_MAP;

/** Queries the invisible PathsMask for tile (tx, ty) without touching any visual sprite state. */
export function getTileFlags(map: FarmMapConfig, tx: number, ty: number): TileFlags {
  return getWorldTileFlags(map, tx, ty);
}

export function getMapLandmarks(map: FarmMapConfig): MapLandmarks {
  const cabin = map.buildings.find((b) => b.id === 'cabin');
  const rack = map.buildings.find((b) => b.id === 'drying_rack');
  const roaster = map.buildings.find((b) => b.id === 'roaster');
  const signpost = map.buildings.find((b) => b.id === 'signpost' || b.id === 'village_signpost');

  const buildingSortOffsets: Record<string, number> = {};
  for (const b of map.buildings) {
    buildingSortOffsets[b.id] = b.sortTileOffset;
  }

  const cabinDoor = cabin?.anchor ?? { tx: 18, ty: 2 };
  return {
    spawnTile: map.spawnTile,
    cabinDoor,
    cabinPorch: cabin?.interactTile ?? { tx: cabinDoor.tx, ty: cabinDoor.ty + 1 },
    dryingRackAnchor: rack?.anchor ?? { tx: 6, ty: 2 },
    roasterAnchor: roaster?.anchor ?? { tx: 13, ty: 2 },
    signpostTile: signpost?.anchor ?? { tx: map.cols - 2, ty: 6 },
    bridgeRow: map.bridgeRow,
    waterCols: map.waterCols,
    buildingSortOffsets,
  };
}

export function buildTilesFromMap(map: FarmMapConfig): TileData[][] {
  return buildTilesFromWorldMap(map);
}
