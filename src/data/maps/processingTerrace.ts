/**
 * West Processing Terrace (32×20) — Pure Headless WorldMapConfig (Phase 8A-1).
 *
 * Connects to `hillside_farm` via the East Bridge warp (`tx: 31, ty: 9..10` ↔ `hillside_farm (0, 9)`).
 * Features:
 *  - Northeast highland creek branch (`cols 28..29`) with 6 FPS animated water & stream audio
 *  - Lot 1: Wet Mill Barn (`6×5`, stream-adjacent NE pad `tx: 19..24, ty: 2..6`)
 *  - Lot 2: Highland Glasshouse (`7×5`, sunlit SW terrace `tx: 2..8, ty: 12..16`)
 *  - Lot 3: Roastery & Cupping Shed (`6×5`, dry stone-paved NW pad `tx: 2..7, ty: 2..6`)
 *  - Open SE terrace yard for exterior drying beds, Highland Inga shade trees & shade-grown rows
 */

import {
  WorldMapConfig,
  buildWorldPathsMask,
} from './worldMapTypes';

function buildTerraceCreek(
  cols: number[],
  rows: number,
  bridgeRows: number[]
): Array<{ tx: number; ty: number; terrain: 'water' | 'waterfall' | 'bridge' }> {
  const bridgeSet = new Set(bridgeRows);
  const result: Array<{ tx: number; ty: number; terrain: 'water' | 'waterfall' | 'bridge' }> = [];
  for (let ty = 0; ty < rows; ty++) {
    for (const tx of cols) {
      if (bridgeSet.has(ty)) {
        result.push({ tx, ty, terrain: 'bridge' });
      } else {
        result.push({ tx, ty, terrain: 'water' });
      }
    }
  }
  return result;
}

function buildLotFootprint(
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number
): Array<{ tx: number; ty: number }> {
  const cells: Array<{ tx: number; ty: number }> = [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      cells.push({ tx, ty });
    }
  }
  return cells;
}

const PROCESSING_TERRACE_BASE: Omit<WorldMapConfig, 'pathsMask'> = {
  id: 'processing_terrace',
  name: 'Processing Terrace',
  cols: 32,
  rows: 20,
  spawnTile: { tx: 30, ty: 9 },
  isInterior: false,
  isGlasshouse: false,
  isClimateControlled: false,
  hasTerrace: false,
  waterCols: [28, 29],
  terraceRows: [],
  wallRow: -1,
  wallColRange: [0, 0],
  stairsCols: [],
  bridgeRow: 9,
  waterTiles: buildTerraceCreek([28, 29], 20, [9, 10]),
  cobbleRects: [
    // Dry stone-paved northwest pad around Roastery & Cupping Shed
    { minTx: 1, maxTx: 8, minTy: 1, maxTy: 7 },
    // Central terrace crossroads & connector down to Glasshouse
    { minTx: 12, maxTx: 15, minTy: 8, maxTy: 11 },
    { minTx: 12, maxTx: 13, minTy: 12, maxTy: 17 },
    // Glasshouse south entrance apron
    { minTx: 4, maxTx: 11, minTy: 17, maxTy: 17 },
  ],
  pathRects: [
    // East bridge approach road to central crossroads
    { minTx: 30, maxTx: 31, minTy: 9, maxTy: 10 },
    { minTx: 16, maxTx: 27, minTy: 9, maxTy: 10 },
    // Wet Mill south doorway apron
    { minTx: 20, maxTx: 23, minTy: 7, maxTy: 8 },
    // Roastery south doorway lane connecting NW stone pad to central crossroads
    { minTx: 4, maxTx: 11, minTy: 8, maxTy: 9 },
  ],
  plantableBounds: {
    // Open sunlit terrace yard (SE & south-central) for shade trees, outdoor rows & extra drying racks
    minTx: 14,
    maxTx: 26,
    minTy: 11,
    maxTy: 18,
  },
  // Guardrail #2: Disallow planting Highland Inga saplings inside any building lot,
  // doorway clearance tiles, or bridge warp approach zones.
  shadeTreeExclusionZones: [
    // Lot 1: Wet Mill Barn (6×5) + doorway & buffer
    { minTx: 18, maxTx: 25, minTy: 1, maxTy: 8 },
    // Lot 2: Highland Glasshouse (7×5) + doorway & buffer
    { minTx: 1, maxTx: 9, minTy: 11, maxTy: 18 },
    // Lot 3: Roastery & Cupping Shed (6×5) + doorway & buffer
    { minTx: 1, maxTx: 8, minTy: 1, maxTy: 8 },
    // East Bridge warp zone & approaches
    { minTx: 27, maxTx: 31, minTy: 8, maxTy: 11 },
  ],
  warpToCityTiles: [
    { tx: 31, ty: 9 },
    { tx: 31, ty: 10 },
  ],
  warps: [
    {
      tx: 31,
      ty: 9,
      targetMap: 'hillside_farm',
      targetTx: 1,
      targetTy: 9,
      arrivalFacing: 'right',
      triggerMode: 'walk',
      label: 'TO FARM → Hillside Farm',
    },
    {
      tx: 31,
      ty: 10,
      targetMap: 'hillside_farm',
      targetTx: 1,
      targetTy: 9,
      arrivalFacing: 'right',
      triggerMode: 'walk',
      label: 'TO FARM → Hillside Farm',
    },
    // Enterable Building Doorway Warps (trigger on [E] or tap; guarded by unlocked state;
    // Guardrail #1: land 1 tile north of interior exit mat facing 'up')
    {
      tx: 21,
      ty: 6,
      targetMap: 'wet_mill_interior',
      targetTx: 6,
      targetTy: 7,
      arrivalFacing: 'up',
      triggerMode: 'interact',
      requiresBuilding: 'wet_mill',
      label: 'Enter Wet Mill Barn',
    },
    {
      tx: 5,
      ty: 16,
      targetMap: 'glasshouse_interior',
      targetTx: 7,
      targetTy: 9,
      arrivalFacing: 'up',
      triggerMode: 'interact',
      requiresBuilding: 'glasshouse',
      label: 'Enter Highland Glasshouse',
    },
    {
      tx: 4,
      ty: 6,
      targetMap: 'roastery_interior',
      targetTx: 6,
      targetTy: 7,
      arrivalFacing: 'up',
      triggerMode: 'interact',
      requiresBuilding: 'roastery',
      label: 'Enter Roastery & Cupping Shed',
    },
  ],
  buildings: [
    {
      id: 'lot_wet_mill',
      prop: 'wet_mill_barn',
      buildingLotId: 'wet_mill',
      anchor: { tx: 21, ty: 6 },
      interactTile: { tx: 21, ty: 7 },
      sortTileOffset: -1.1,
      footprint: buildLotFootprint(19, 24, 2, 6),
      label: 'Wet Mill Barn',
    },
    {
      id: 'lot_roastery',
      prop: 'roastery_shed',
      buildingLotId: 'roastery',
      anchor: { tx: 4, ty: 6 },
      interactTile: { tx: 4, ty: 7 },
      sortTileOffset: -1.1,
      footprint: buildLotFootprint(2, 7, 2, 6),
      label: 'Roastery & Cupping Shed',
    },
    {
      id: 'lot_glasshouse',
      prop: 'glasshouse_ext',
      buildingLotId: 'glasshouse',
      anchor: { tx: 5, ty: 16 },
      interactTile: { tx: 5, ty: 17 },
      sortTileOffset: -1.1,
      footprint: buildLotFootprint(2, 8, 12, 16),
      label: 'Highland Glasshouse',
    },
  ],
  villageProps: [
    { tx: 16, ty: 8, prop: 'lamp_post', blocking: true, label: 'Terrace Lantern' },
    { tx: 11, ty: 16, prop: 'lamp_post', blocking: true, label: 'Glasshouse Lantern' },
    { tx: 26, ty: 8, prop: 'signpost', blocking: true, label: 'East Bridge → Hillside Farm' },
  ],
  fenceTiles: [
    { tx: 14, ty: 1 },
    { tx: 15, ty: 1 },
    { tx: 16, ty: 1 },
    { tx: 17, ty: 1 },
  ],
  pineTrees: [
    { tx: 0, ty: 1 },
    { tx: 0, ty: 4 },
    { tx: 0, ty: 8 },
    { tx: 0, ty: 13 },
    { tx: 0, ty: 18 },
    { tx: 11, ty: 1 },
    { tx: 13, ty: 2 },
    { tx: 31, ty: 2 },
    { tx: 31, ty: 5 },
    { tx: 31, ty: 14 },
    { tx: 31, ty: 18 },
    { tx: 2, ty: 19 },
    { tx: 9, ty: 19 },
    { tx: 25, ty: 19 },
  ],
  canopyTrees: [
    { tx: 10, ty: 0 },
    { tx: 16, ty: 0 },
    { tx: 26, ty: 1 },
    { tx: 30, ty: 1 },
    { tx: 30, ty: 16 },
    { tx: 16, ty: 19 },
    { tx: 21, ty: 19 },
  ],
  bushes: [
    { tx: 0, ty: 6 },
    { tx: 0, ty: 10 },
    { tx: 10, ty: 4 },
    { tx: 17, ty: 4 },
    { tx: 26, ty: 6 },
    { tx: 27, ty: 12 },
    { tx: 27, ty: 16 },
    { tx: 11, ty: 19 },
  ],
  initialPlots: [],
  clutterSpawns: [
    { tx: 16, ty: 13, type: 'weed' },
    { tx: 18, ty: 15, type: 'weed' },
    { tx: 23, ty: 13, type: 'weed' },
    { tx: 21, ty: 16, type: 'boulder' },
    { tx: 24, ty: 17, type: 'log' },
  ],
};

export const PROCESSING_TERRACE_MAP: WorldMapConfig = {
  ...PROCESSING_TERRACE_BASE,
  pathsMask: buildWorldPathsMask(PROCESSING_TERRACE_BASE),
};
