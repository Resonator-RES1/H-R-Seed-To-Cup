import type {
  ClutterType,
  CropStage,
  PropType,
  SoilState,
  TerrainType,
  TileData,
  VarietalId,
} from '../../engine/worldConfig';

export interface GridCoord {
  tx: number;
  ty: number;
}

/**
 * Invisible per-tile simulation rules (Stardew-style PathsMask).
 * Simulation & store query these flags directly without coupling to visual sprites.
 */
export interface TileFlags {
  diggable: boolean;
  clutterSpawn: boolean;
  waterRefill: boolean;
  warpToCity: boolean;
  blocking: boolean;
}

export const EMPTY_TILE_FLAGS: TileFlags = {
  diggable: false,
  clutterSpawn: false,
  waterRefill: false,
  warpToCity: false,
  blocking: true,
};

export interface BuildingPlacement {
  id: 'drying_rack' | 'roaster' | 'cabin' | 'signpost';
  prop: PropType;
  anchor: GridCoord;
  /** Solid blocking foundation cells */
  footprint: Array<GridCoord & { propOverride?: PropType }>;
  /** Non-blocking overhead eaves/roof cells the Farmer can walk behind cleanly */
  overhangCells?: GridCoord[];
  /** Multi-tile depth offset applied as: sprite.zIndex = worldY + sortTileOffset * TILE_SIZE */
  sortTileOffset: number;
  interactTile?: GridCoord;
}

export interface InitialPlotPlacement {
  tx: number;
  ty: number;
  soil: SoilState;
  cropStage: CropStage | null;
  varietal: VarietalId | null;
  growthDays?: number;
}

export interface ClutterSpawn {
  tx: number;
  ty: number;
  type: Exclude<ClutterType, 'none'>;
}

export interface FarmMapConfig {
  id: string;
  name: string;
  cols: number;
  rows: number;
  spawnTile: GridCoord;
  waterCols: number[];
  terraceRows: number[];
  wallRow: number;
  wallColRange: [number, number];
  stairsCols: number[];
  bridgeRow: number;
  waterTiles: Array<{ tx: number; ty: number; terrain: 'water' | 'waterfall' | 'bridge' }>;
  pathRects: Array<{ minTx: number; maxTx: number; minTy: number; maxTy: number }>;
  plantableBounds: { minTx: number; maxTx: number; minTy: number; maxTy: number };
  warpToCityTiles: GridCoord[];
  buildings: BuildingPlacement[];
  fenceTiles: GridCoord[];
  pineTrees: GridCoord[];
  canopyTrees: GridCoord[];
  bushes: GridCoord[];
  initialPlots: InitialPlotPlacement[];
  clutterSpawns: ClutterSpawn[];
  /** Precomputed invisible PathsMask / tileFlags 2D grid [ty][tx] */
  pathsMask: TileFlags[][];
}

export interface MapLandmarks {
  spawnTile: GridCoord;
  cabinDoor: GridCoord;
  cabinPorch: GridCoord;
  dryingRackAnchor: GridCoord;
  roasterAnchor: GridCoord;
  signpostTile: GridCoord;
  bridgeRow: number;
  waterCols: number[];
  buildingSortOffsets: Record<BuildingPlacement['id'], number>;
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
  const stairsColSet = new Set(map.stairsCols);
  const waterLookup = new Map<string, 'water' | 'waterfall' | 'bridge'>();
  for (const w of map.waterTiles) {
    waterLookup.set(`${w.tx},${w.ty}`, w.terrain);
  }

  const warpSet = new Set(map.warpToCityTiles.map((c) => `${c.tx},${c.ty}`));
  const buildingBlockSet = new Set<string>();
  for (const b of map.buildings) {
    for (const cell of b.footprint) {
      buildingBlockSet.add(`${cell.tx},${cell.ty}`);
    }
  }
  const propBlockSet = new Set<string>([
    ...map.fenceTiles.map((c) => `${c.tx},${c.ty}`),
    ...map.pineTrees.map((c) => `${c.tx},${c.ty}`),
    ...map.canopyTrees.map((c) => `${c.tx},${c.ty}`),
    ...map.bushes.map((c) => `${c.tx},${c.ty}`),
  ]);
  const initialPlotSet = new Set(map.initialPlots.map((p) => `${p.tx},${p.ty}`));

  const isPathTile = (tx: number, ty: number) =>
    map.pathRects.some(
      (r) => tx >= r.minTx && tx <= r.maxTx && ty >= r.minTy && ty <= r.maxTy
    );

  const mask: TileFlags[][] = [];
  for (let ty = 0; ty < map.rows; ty++) {
    const row: TileFlags[] = [];
    for (let tx = 0; tx < map.cols; tx++) {
      const key = `${tx},${ty}`;
      const waterTerrain = waterLookup.get(key);
      const isWall =
        !waterTerrain &&
        ty === map.wallRow &&
        tx >= map.wallColRange[0] &&
        tx <= map.wallColRange[1] &&
        !stairsColSet.has(tx);
      const isStairs =
        !waterTerrain &&
        ty === map.wallRow &&
        tx >= map.wallColRange[0] &&
        tx <= map.wallColRange[1] &&
        stairsColSet.has(tx);
      const isPath = !waterTerrain && !isWall && !isStairs && isPathTile(tx, ty);

      const waterRefill = waterTerrain === 'water' || waterTerrain === 'waterfall';
      const warpToCity = warpSet.has(key);
      const blocking =
        waterRefill ||
        isWall ||
        buildingBlockSet.has(key) ||
        propBlockSet.has(key);

      const pb = map.plantableBounds;
      const inPlantableRect =
        ty >= pb.minTy && ty <= pb.maxTy && tx >= pb.minTx && tx <= pb.maxTx;
      const isMeadow =
        !waterTerrain && !isWall && !isStairs && !isPath && !map.terraceRows.includes(ty);

      const diggable =
        (isMeadow && inPlantableRect && !blocking) || initialPlotSet.has(key);

      const clutterSpawn =
        diggable &&
        !initialPlotSet.has(key) &&
        !(tx === map.spawnTile.tx && ty === map.spawnTile.ty);

      row.push({
        diggable,
        clutterSpawn,
        waterRefill,
        warpToCity,
        blocking,
      });
    }
    mask.push(row);
  }
  return mask;
}

const HILLSIDE_FARM_BASE: Omit<FarmMapConfig, 'pathsMask'> = {
  id: 'hillside_farm_v2',
  name: 'Highland Hillside Farm',
  cols: 24,
  rows: 16,
  spawnTile: { tx: 11, ty: 6 },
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
    // East city road
    { minTx: 20, maxTx: 23, minTy: 7, maxTy: 8 },
  ],
  plantableBounds: {
    minTx: 4,
    maxTx: 19,
    minTy: 5,
    maxTy: 13,
  },
  warpToCityTiles: [
    { tx: 22, ty: 6 },
    { tx: 23, ty: 7 },
    { tx: 23, ty: 8 },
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
  if (ty < 0 || ty >= map.rows || tx < 0 || tx >= map.cols) {
    return EMPTY_TILE_FLAGS;
  }
  return map.pathsMask[ty][tx];
}

export function getMapLandmarks(map: FarmMapConfig): MapLandmarks {
  const cabin = map.buildings.find((b) => b.id === 'cabin');
  const rack = map.buildings.find((b) => b.id === 'drying_rack');
  const roaster = map.buildings.find((b) => b.id === 'roaster');
  const signpost = map.buildings.find((b) => b.id === 'signpost');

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
    buildingSortOffsets: {
      cabin: cabin?.sortTileOffset ?? -1.0,
      drying_rack: rack?.sortTileOffset ?? -0.5,
      roaster: roaster?.sortTileOffset ?? -0.25,
      signpost: signpost?.sortTileOffset ?? 0,
    },
  };
}

export function buildTilesFromMap(map: FarmMapConfig): TileData[][] {
  const terraceRowSet = new Set(map.terraceRows);
  const stairsColSet = new Set(map.stairsCols);
  const waterLookup = new Map<string, 'water' | 'waterfall' | 'bridge'>();
  for (const w of map.waterTiles) {
    waterLookup.set(`${w.tx},${w.ty}`, w.terrain);
  }

  const isPathTile = (tx: number, ty: number) =>
    map.pathRects.some(
      (r) => tx >= r.minTx && tx <= r.maxTx && ty >= r.minTy && ty <= r.maxTy
    );

  const grid: TileData[][] = [];
  for (let ty = 0; ty < map.rows; ty++) {
    const row: TileData[] = [];
    for (let tx = 0; tx < map.cols; tx++) {
      let terrain: TerrainType = terraceRowSet.has(ty) ? 'terrace_grass' : 'meadow';

      const waterTerrain = waterLookup.get(`${tx},${ty}`);
      if (waterTerrain) {
        terrain = waterTerrain;
      } else if (
        ty === map.wallRow &&
        tx >= map.wallColRange[0] &&
        tx <= map.wallColRange[1]
      ) {
        terrain = stairsColSet.has(tx) ? 'terrace_stairs' : 'terrace_wall';
      } else if ((terrain === 'meadow' || terrain === 'terrace_grass') && isPathTile(tx, ty)) {
        terrain = 'path';
      }

      const flags = getTileFlags(map, tx, ty);

      row.push({
        tx,
        ty,
        terrain,
        soil: 'none',
        cropStage: null,
        varietal: null,
        growthDays: 0,
        isRegrowing: false,
        clutter: 'none',
        prop: 'none',
        plantable: flags.diggable,
      });
    }
    grid.push(row);
  }

  const setTile = (tx: number, ty: number, patch: Partial<TileData>) => {
    if (ty >= 0 && ty < map.rows && tx >= 0 && tx < map.cols) {
      grid[ty][tx] = { ...grid[ty][tx], ...patch };
    }
  };

  for (const building of map.buildings) {
    for (const cell of building.footprint) {
      const isAnchor = cell.tx === building.anchor.tx && cell.ty === building.anchor.ty;
      setTile(cell.tx, cell.ty, {
        prop: cell.propOverride ?? building.prop,
        propAnchor: isAnchor,
        plantable: false,
      });
    }
  }

  for (const f of map.fenceTiles) {
    setTile(f.tx, f.ty, { prop: 'fence_v', propAnchor: true, plantable: false });
  }
  for (const p of map.pineTrees) {
    setTile(p.tx, p.ty, { prop: 'pine_tree', propAnchor: true, plantable: false });
  }
  for (const c of map.canopyTrees) {
    setTile(c.tx, c.ty, { prop: 'canopy_tree', propAnchor: true, plantable: false });
  }
  for (const b of map.bushes) {
    setTile(b.tx, b.ty, { prop: 'bush', propAnchor: true, plantable: false });
  }

  for (const plot of map.initialPlots) {
    setTile(plot.tx, plot.ty, {
      terrain: 'meadow',
      plantable: true,
      soil: plot.soil,
      cropStage: plot.cropStage,
      varietal: plot.varietal,
      growthDays: plot.growthDays ?? 0,
      isRegrowing: false,
    });
  }

  for (const clutter of map.clutterSpawns) {
    setTile(clutter.tx, clutter.ty, { clutter: clutter.type });
  }

  return grid;
}
