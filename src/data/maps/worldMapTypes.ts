/**
 * Pure Multi-Location Map Types, PathsMask Compiler & Tile Builder.
 * Leaf module with zero imports from individual map blueprints (prevents circular ESM cycles).
 */

import type { EstateBuildingId } from '../estateBuildings';
import type {
  ClutterType,
  CropStage,
  PropType,
  RegularId,
  SoilState,
  TerrainType,
  TileData,
  VarietalId,
  WorldMapId,
} from '../../engine/worldConfig';

export interface GridCoord {
  tx: number;
  ty: number;
}

export interface GridRect {
  minTx: number;
  maxTx: number;
  minTy: number;
  maxTy: number;
}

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

export interface MapWarp {
  tx: number;
  ty: number;
  targetMap: WorldMapId;
  targetTx: number;
  targetTy: number;
  label: string;
  arrivalFacing?: 'up' | 'down' | 'left' | 'right';
  /** Defaults to `'walk'` (step onto edge/exit mat). `'interact'` warps on `[E]` or tap. */
  triggerMode?: 'walk' | 'interact';
  /** Optional building unlock gate required before this warp can be entered. */
  requiresBuilding?: EstateBuildingId;
}

export interface WorldBuildingPlacement {
  id: string;
  prop: PropType;
  anchor: GridCoord;
  /** Solid blocking foundation cells */
  footprint: Array<GridCoord & { propOverride?: PropType }>;
  /** Non-blocking overhead eaves/awning cells the Farmer walks behind cleanly */
  overhangCells?: GridCoord[];
  /** Multi-tile depth offset applied as: sprite.zIndex = worldY + sortTileOffset * TILE_SIZE */
  sortTileOffset: number;
  interactTile?: GridCoord;
  regularId?: RegularId;
  label?: string;
  /** Links an exterior farm/terrace lot to an `EstateBuildingId` lifecycle state. */
  buildingLotId?: EstateBuildingId;
}

export interface StationPadPlacement {
  id: string;
  kind:
    | 'depulper'
    | 'fermenter'
    | 'huller'
    | 'green_storage'
    | 'drum_roaster'
    | 'cupping_table'
    | 'aging_casks';
  label: string;
  tx: number;
  ty: number;
  width: number;
  height: number;
}

export interface MailboxPlacement {
  tx: number;
  ty: number;
  regularId: RegularId;
  label: string;
}

export interface VillagePropPlacement {
  tx: number;
  ty: number;
  prop: PropType;
  blocking?: boolean;
  label?: string;
  regularId?: RegularId;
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

export interface WorldMapConfig {
  id: WorldMapId;
  legacyIds?: readonly string[];
  name: string;
  cols: number;
  rows: number;
  spawnTile: GridCoord;
  /** Optional wake-up tile inside Cabin beside the bed (used by morning rollover). */
  wakeSpawnTile?: GridCoord;
  /** True for enclosed interior maps (suppresses outdoor clouds/rain/birds, muffled audio). */
  isInterior?: boolean;
  /** True for Highland Glasshouse (skylight sunbeams, pollen motes, rain-on-glass audio). */
  isGlasshouse?: boolean;
  /** True when crops & drying are shielded from outdoor rain-stalls & seasonal weather damage. */
  isClimateControlled?: boolean;
  /** Base floor material for interior maps. */
  interiorFloor?: 'wood' | 'flagstone' | 'glasshouse_stone';
  /** Raised stone-curbed plantable beds inside Glasshouse interiors. */
  interiorBedRects?: GridRect[];
  /** Non-river water refill fixtures (interior stone trough, wet mill wash basin). */
  waterRefillTiles?: GridCoord[];
  /** Dedicated floor anchor pads inside Wet Mill & Roastery ready for Phase 8A-2 machines. */
  stationPads?: StationPadPlacement[];
  /** Rectangles where Highland Inga shade trees may NEVER be planted (lots, doorways, warps). */
  shadeTreeExclusionZones?: GridRect[];
  hasTerrace: boolean;
  waterCols: number[];
  terraceRows: number[];
  wallRow: number;
  wallColRange: [number, number];
  stairsCols: number[];
  bridgeRow: number;
  waterTiles: Array<{ tx: number; ty: number; terrain: 'water' | 'waterfall' | 'bridge' }>;
  pathRects: GridRect[];
  cobbleRects?: GridRect[];
  overlookRects?: GridRect[];
  plantableBounds: GridRect | null;
  warpToCityTiles: GridCoord[];
  warps: MapWarp[];
  buildings: WorldBuildingPlacement[];
  mailboxes?: MailboxPlacement[];
  villageProps?: VillagePropPlacement[];
  fenceTiles: GridCoord[];
  pineTrees: GridCoord[];
  canopyTrees: GridCoord[];
  bushes: GridCoord[];
  initialPlots: InitialPlotPlacement[];
  clutterSpawns: ClutterSpawn[];
  pathsMask: TileFlags[][];
}

export function isPointInRects(rects: readonly GridRect[] | undefined, tx: number, ty: number): boolean {
  if (!rects || rects.length === 0) return false;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (tx >= r.minTx && tx <= r.maxTx && ty >= r.minTy && ty <= r.maxTy) return true;
  }
  return false;
}

export function buildWorldPathsMask(map: Omit<WorldMapConfig, 'pathsMask'>): TileFlags[][] {
  const stairsColSet = new Set(map.stairsCols);
  const waterLookup = new Map<string, 'water' | 'waterfall' | 'bridge'>();
  for (const w of map.waterTiles) {
    waterLookup.set(`${w.tx},${w.ty}`, w.terrain);
  }
  const extraWaterRefillSet = new Set(
    (map.waterRefillTiles ?? []).map((c) => `${c.tx},${c.ty}`)
  );

  const warpSet = new Set([
    ...map.warpToCityTiles.map((c) => `${c.tx},${c.ty}`),
    ...map.warps.map((w) => `${w.tx},${w.ty}`),
  ]);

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
    ...(map.mailboxes ?? []).map((m) => `${m.tx},${m.ty}`),
    ...(map.villageProps ?? [])
      .filter((p) => p.blocking !== false)
      .map((p) => `${p.tx},${p.ty}`),
  ]);
  const initialPlotSet = new Set(map.initialPlots.map((p) => `${p.tx},${p.ty}`));

  const mask: TileFlags[][] = [];
  for (let ty = 0; ty < map.rows; ty++) {
    const row: TileFlags[] = [];
    for (let tx = 0; tx < map.cols; tx++) {
      const key = `${tx},${ty}`;
      const waterTerrain = waterLookup.get(key);

      if (map.isInterior) {
        const isInteriorWall =
          ty === 0 || ty === 1 || ty === map.rows - 1 || tx === 0 || tx === map.cols - 1;
        const waterRefill =
          waterTerrain === 'water' ||
          waterTerrain === 'waterfall' ||
          extraWaterRefillSet.has(key);
        const blocking =
          isInteriorWall ||
          waterRefill ||
          buildingBlockSet.has(key) ||
          propBlockSet.has(key);
        const inInteriorBed = isPointInRects(map.interiorBedRects, tx, ty);
        const diggable = (inInteriorBed && !blocking) || initialPlotSet.has(key);

        row.push({
          diggable,
          clutterSpawn: false,
          waterRefill,
          warpToCity: warpSet.has(key),
          blocking,
        });
        continue;
      }

      const isWall =
        map.hasTerrace &&
        !waterTerrain &&
        ty === map.wallRow &&
        tx >= map.wallColRange[0] &&
        tx <= map.wallColRange[1] &&
        !stairsColSet.has(tx);
      const isStairs =
        map.hasTerrace &&
        !waterTerrain &&
        ty === map.wallRow &&
        tx >= map.wallColRange[0] &&
        tx <= map.wallColRange[1] &&
        stairsColSet.has(tx);
      const isCobble = !waterTerrain && !isWall && !isStairs && isPointInRects(map.cobbleRects, tx, ty);
      const isOverlook =
        !waterTerrain &&
        !isWall &&
        !isStairs &&
        !isCobble &&
        isPointInRects(map.overlookRects, tx, ty);
      const isPath =
        !waterTerrain &&
        !isWall &&
        !isStairs &&
        !isCobble &&
        !isOverlook &&
        isPointInRects(map.pathRects, tx, ty);

      const waterRefill =
        waterTerrain === 'water' ||
        waterTerrain === 'waterfall' ||
        extraWaterRefillSet.has(key);
      const warpToCity = warpSet.has(key);
      const blocking =
        waterRefill ||
        isWall ||
        buildingBlockSet.has(key) ||
        propBlockSet.has(key);

      const pb = map.plantableBounds;
      const inPlantableRect =
        pb !== null &&
        ty >= pb.minTy &&
        ty <= pb.maxTy &&
        tx >= pb.minTx &&
        tx <= pb.maxTx;
      const isMeadow =
        !waterTerrain &&
        !isWall &&
        !isStairs &&
        !isPath &&
        !isCobble &&
        !isOverlook &&
        !map.terraceRows.includes(ty);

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

export function getWorldTileFlags(map: WorldMapConfig, tx: number, ty: number): TileFlags {
  if (ty < 0 || ty >= map.rows || tx < 0 || tx >= map.cols) {
    return EMPTY_TILE_FLAGS;
  }
  return map.pathsMask[ty][tx];
}

export function buildTilesFromWorldMap(map: WorldMapConfig): TileData[][] {
  const terraceRowSet = new Set(map.terraceRows);
  const stairsColSet = new Set(map.stairsCols);
  const waterLookup = new Map<string, 'water' | 'waterfall' | 'bridge'>();
  for (const w of map.waterTiles) {
    waterLookup.set(`${w.tx},${w.ty}`, w.terrain);
  }

  const grid: TileData[][] = [];
  for (let ty = 0; ty < map.rows; ty++) {
    const row: TileData[] = [];
    for (let tx = 0; tx < map.cols; tx++) {
      let terrain: TerrainType;

      if (map.isInterior) {
        const isInteriorWall =
          ty === 0 || ty === 1 || ty === map.rows - 1 || tx === 0 || tx === map.cols - 1;
        if (isInteriorWall) {
          terrain = 'interior_wall';
        } else if (waterLookup.has(`${tx},${ty}`)) {
          terrain = waterLookup.get(`${tx},${ty}`)!;
        } else if (map.interiorFloor === 'flagstone') {
          terrain = 'interior_flagstone';
        } else if (map.interiorFloor === 'glasshouse_stone') {
          terrain = 'interior_glasshouse_stone';
        } else {
          terrain = 'interior_wood';
        }
      } else {
        terrain = terraceRowSet.has(ty) ? 'terrace_grass' : 'meadow';
        const waterTerrain = waterLookup.get(`${tx},${ty}`);
        if (waterTerrain) {
          terrain = waterTerrain;
        } else if (
          map.hasTerrace &&
          ty === map.wallRow &&
          tx >= map.wallColRange[0] &&
          tx <= map.wallColRange[1]
        ) {
          terrain = stairsColSet.has(tx) ? 'terrace_stairs' : 'terrace_wall';
        } else if (isPointInRects(map.cobbleRects, tx, ty)) {
          terrain = 'cobble_plaza';
        } else if (isPointInRects(map.overlookRects, tx, ty)) {
          terrain = 'overlook_deck';
        } else if (
          (terrain === 'meadow' || terrain === 'terrace_grass') &&
          isPointInRects(map.pathRects, tx, ty)
        ) {
          terrain = 'path';
        }
      }

      const flags = getWorldTileFlags(map, tx, ty);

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

  for (const mb of map.mailboxes ?? []) {
    setTile(mb.tx, mb.ty, { prop: 'mailbox', propAnchor: true, plantable: false });
  }

  for (const vp of map.villageProps ?? []) {
    setTile(vp.tx, vp.ty, { prop: vp.prop, propAnchor: true, plantable: false });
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
      terrain: map.isInterior ? grid[plot.ty][plot.tx].terrain : 'meadow',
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
