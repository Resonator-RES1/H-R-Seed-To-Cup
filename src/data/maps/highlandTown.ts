/**
 * 48×36 Exterior Highland Village Map Blueprint (Pure Headless TS).
 * Connects directly to Hillside Farm via the West Trailhead warp (tx: 0, ty: 17..19).
 *
 * Zones:
 * - West Trailhead (Cols 0..13): dirt road, `← TO FARM` signpost, SW highland stream & timber footbridge
 * - Central Market Square (Cols 14..32, Rows 10..24): cobble plaza, fountain, streetlamps, planters,
 *   Local Market Stall (3×2), Farm Supply Stall (3×2), Reserved Coffee Stall Lot (3×2)
 * - North Lane (Rows 2..9): Bramble Bakery (Maren's exterior window) & Supply Keeper's Shop (Tamsin)
 * - East & South Residential Lanes: 4 Regulars' Cottages (sage-slate & warm ochre roofs) + Doorstep Mailboxes
 * - Southeast Highland Overlook (Cols 34..42, Rows 28..32): elevated timber deck, benches & brass spyglass
 */

import type { WorldMapConfig } from './worldMapTypes';
import { buildWorldPathsMask } from './worldMapTypes';

function buildVillageStreamTiles(): Array<{
  tx: number;
  ty: number;
  terrain: 'water' | 'waterfall' | 'bridge';
}> {
  const result: Array<{ tx: number; ty: number; terrain: 'water' | 'waterfall' | 'bridge' }> = [];
  for (let ty = 22; ty < 36; ty++) {
    for (const tx of [6, 7]) {
      if (ty === 26) {
        result.push({ tx, ty, terrain: 'bridge' });
      } else {
        result.push({ tx, ty, terrain: 'water' });
      }
    }
  }
  return result;
}

const HIGHLAND_TOWN_BASE: Omit<WorldMapConfig, 'pathsMask'> = {
  id: 'highland_town',
  name: 'Highland Village',
  cols: 48,
  rows: 36,
  spawnTile: { tx: 2, ty: 18 },
  hasTerrace: false,
  waterCols: [6, 7],
  terraceRows: [],
  wallRow: -1,
  wallColRange: [0, -1],
  stairsCols: [],
  bridgeRow: 26,
  waterTiles: buildVillageStreamTiles(),
  pathRects: [
    // West Trailhead road entering Market Square
    { minTx: 0, maxTx: 13, minTy: 17, maxTy: 19 },
    // North Village lane serving Bramble Bakery, Supply Keeper's Shop & Rowan's Cottage
    { minTx: 14, maxTx: 39, minTy: 7, maxTy: 9 },
    // North Market Square entrance
    { minTx: 21, maxTx: 25, minTy: 8, maxTy: 10 },
    // East residential lane from Market Square to Sora's Cottage
    { minTx: 33, maxTx: 41, minTy: 16, maxTy: 18 },
    // Northeast lane connecting North lane down to East lane
    { minTx: 35, maxTx: 36, minTy: 8, maxTy: 16 },
    // Southeast lane down to Gideon's Cottage & Highland Overlook
    { minTx: 35, maxTx: 36, minTy: 19, maxTy: 28 },
    { minTx: 36, maxTx: 41, minTy: 23, maxTy: 24 },
    // South Market Square lane & Maren's South Cottage + SW footbridge trail
    { minTx: 21, maxTx: 24, minTy: 25, maxTy: 30 },
    { minTx: 13, maxTx: 24, minTy: 30, maxTy: 31 },
    { minTx: 13, maxTx: 15, minTy: 25, maxTy: 30 },
    { minTx: 3, maxTx: 5, minTy: 26, maxTy: 26 },
    { minTx: 8, maxTx: 13, minTy: 26, maxTy: 26 },
  ],
  cobbleRects: [
    // Central Market Square cobblestone plaza
    { minTx: 14, maxTx: 32, minTy: 10, maxTy: 24 },
  ],
  overlookRects: [
    // Southeast Highland Overlook elevated timber viewing deck
    { minTx: 34, maxTx: 42, minTy: 28, maxTy: 32 },
  ],
  plantableBounds: null,
  warpToCityTiles: [],
  warps: [
    {
      tx: 0,
      ty: 17,
      targetMap: 'hillside_farm',
      targetTx: 22,
      targetTy: 7,
      label: '← Return to Hillside Farm',
    },
    {
      tx: 0,
      ty: 18,
      targetMap: 'hillside_farm',
      targetTx: 22,
      targetTy: 8,
      label: '← Return to Hillside Farm',
    },
    {
      tx: 0,
      ty: 19,
      targetMap: 'hillside_farm',
      targetTx: 22,
      targetTy: 8,
      label: '← Return to Hillside Farm',
    },
  ],
  buildings: [
    // --- CENTRAL MARKET SQUARE 3×2 LANDMARKS (sortTileOffset = -0.5) ---
    {
      id: 'market_stall',
      prop: 'market_stall',
      anchor: { tx: 17, ty: 13 },
      interactTile: { tx: 17, ty: 14 },
      sortTileOffset: -0.5,
      label: 'Local Market Stall & Bulletin Board',
      overhangCells: [
        { tx: 16, ty: 12 },
        { tx: 17, ty: 12 },
        { tx: 18, ty: 12 },
      ],
      footprint: [
        { tx: 16, ty: 13 },
        { tx: 17, ty: 13 },
        { tx: 18, ty: 13 },
      ],
    },
    {
      id: 'farm_supply_stall',
      prop: 'farm_supply_stall',
      anchor: { tx: 28, ty: 13 },
      interactTile: { tx: 28, ty: 14 },
      sortTileOffset: -0.5,
      label: 'Farm Supply Stall',
      overhangCells: [
        { tx: 27, ty: 12 },
        { tx: 28, ty: 12 },
        { tx: 29, ty: 12 },
      ],
      footprint: [
        { tx: 27, ty: 13 },
        { tx: 28, ty: 13 },
        { tx: 29, ty: 13 },
      ],
    },
    {
      id: 'reserved_lot',
      prop: 'reserved_lot',
      anchor: { tx: 28, ty: 22 },
      interactTile: { tx: 28, ty: 23 },
      sortTileOffset: -0.5,
      label: 'Reserved Coffee Stall Lot',
      overhangCells: [
        { tx: 27, ty: 21 },
        { tx: 28, ty: 21 },
        { tx: 29, ty: 21 },
      ],
      footprint: [
        { tx: 27, ty: 22 },
        { tx: 28, ty: 22 },
        { tx: 29, ty: 22 },
      ],
    },
    {
      id: 'plaza_fountain',
      prop: 'fountain',
      anchor: { tx: 22, ty: 18 },
      sortTileOffset: -0.25,
      label: 'Highland Plaza Fountain',
      footprint: [
        { tx: 22, ty: 17 },
        { tx: 23, ty: 17 },
        { tx: 22, ty: 18 },
        { tx: 23, ty: 18 },
      ],
    },

    // --- NORTH VILLAGE SHOPS (sortTileOffset = -1.0 walk-behind roof eaves) ---
    {
      id: 'bramble_bakery',
      prop: 'bakery',
      anchor: { tx: 16, ty: 5 },
      interactTile: { tx: 16, ty: 6 },
      sortTileOffset: -1.0,
      regularId: 'maren',
      label: 'Bramble Bakery · Maren',
      overhangCells: [
        { tx: 15, ty: 3 },
        { tx: 16, ty: 3 },
        { tx: 17, ty: 3 },
        { tx: 18, ty: 3 },
      ],
      footprint: [
        { tx: 15, ty: 4 },
        { tx: 16, ty: 4 },
        { tx: 17, ty: 4 },
        { tx: 18, ty: 4 },
        { tx: 15, ty: 5 },
        { tx: 16, ty: 5, propOverride: 'bakery_window' },
        { tx: 17, ty: 5, propOverride: 'bakery_window' },
        { tx: 18, ty: 5 },
      ],
    },
    {
      id: 'supply_shop',
      prop: 'supply_shop',
      anchor: { tx: 28, ty: 5 },
      interactTile: { tx: 28, ty: 6 },
      sortTileOffset: -1.0,
      regularId: 'tamsin',
      label: 'Supply Keeper’s Shop · Tamsin',
      overhangCells: [
        { tx: 27, ty: 3 },
        { tx: 28, ty: 3 },
        { tx: 29, ty: 3 },
        { tx: 30, ty: 3 },
      ],
      footprint: [
        { tx: 27, ty: 4 },
        { tx: 28, ty: 4 },
        { tx: 29, ty: 4 },
        { tx: 30, ty: 4 },
        { tx: 27, ty: 5 },
        { tx: 28, ty: 5 },
        { tx: 29, ty: 5 },
        { tx: 30, ty: 5 },
      ],
    },

    // --- 4 REGULARS' COTTAGES (distinct sage-slate & warm ochre roofs, sortTileOffset = -1.0) ---
    {
      id: 'cottage_rowan',
      prop: 'cottage_sage',
      anchor: { tx: 39, ty: 6 },
      interactTile: { tx: 39, ty: 7 },
      sortTileOffset: -1.0,
      regularId: 'rowan',
      label: 'Rowan’s Highland Cottage',
      overhangCells: [
        { tx: 38, ty: 4 },
        { tx: 39, ty: 4 },
        { tx: 40, ty: 4 },
      ],
      footprint: [
        { tx: 38, ty: 5 },
        { tx: 39, ty: 5 },
        { tx: 40, ty: 5 },
        { tx: 38, ty: 6 },
        { tx: 39, ty: 6 },
        { tx: 40, ty: 6 },
      ],
    },
    {
      id: 'cottage_sora',
      prop: 'cottage_ochre',
      anchor: { tx: 42, ty: 14 },
      interactTile: { tx: 42, ty: 15 },
      sortTileOffset: -1.0,
      regularId: 'sora',
      label: 'Sora’s Studio Cottage',
      overhangCells: [
        { tx: 41, ty: 12 },
        { tx: 42, ty: 12 },
        { tx: 43, ty: 12 },
      ],
      footprint: [
        { tx: 41, ty: 13 },
        { tx: 42, ty: 13 },
        { tx: 43, ty: 13 },
        { tx: 41, ty: 14 },
        { tx: 42, ty: 14 },
        { tx: 43, ty: 14 },
      ],
    },
    {
      id: 'cottage_gideon',
      prop: 'cottage_ochre',
      anchor: { tx: 42, ty: 22 },
      interactTile: { tx: 42, ty: 23 },
      sortTileOffset: -1.0,
      regularId: 'gideon',
      label: 'Gideon’s Roaster Cottage',
      overhangCells: [
        { tx: 41, ty: 20 },
        { tx: 42, ty: 20 },
        { tx: 43, ty: 20 },
      ],
      footprint: [
        { tx: 41, ty: 21 },
        { tx: 42, ty: 21 },
        { tx: 43, ty: 21 },
        { tx: 41, ty: 22 },
        { tx: 42, ty: 22 },
        { tx: 43, ty: 22 },
      ],
    },
    {
      id: 'cottage_maren',
      prop: 'cottage_sage',
      anchor: { tx: 17, ty: 29 },
      interactTile: { tx: 17, ty: 30 },
      sortTileOffset: -1.0,
      regularId: 'maren',
      label: 'Maren’s Hearth Cottage',
      overhangCells: [
        { tx: 16, ty: 27 },
        { tx: 17, ty: 27 },
        { tx: 18, ty: 27 },
      ],
      footprint: [
        { tx: 16, ty: 28 },
        { tx: 17, ty: 28 },
        { tx: 18, ty: 28 },
        { tx: 16, ty: 29 },
        { tx: 17, ty: 29 },
        { tx: 18, ty: 29 },
      ],
    },

    // --- TRAILHEAD SIGNPOST ---
    {
      id: 'village_signpost',
      prop: 'village_signpost',
      anchor: { tx: 3, ty: 16 },
      sortTileOffset: 0,
      label: '← TO FARM',
      footprint: [{ tx: 3, ty: 16 }],
    },
  ],

  mailboxes: [
    { tx: 19, ty: 5, regularId: 'maren', label: 'Maren’s Bakery Mailbox' },
    { tx: 31, ty: 5, regularId: 'tamsin', label: 'Tamsin’s Shop Mailbox' },
    { tx: 37, ty: 6, regularId: 'rowan', label: 'Rowan’s Doorstep Mailbox' },
    { tx: 40, ty: 14, regularId: 'sora', label: 'Sora’s Doorstep Mailbox' },
    { tx: 40, ty: 22, regularId: 'gideon', label: 'Gideon’s Doorstep Mailbox' },
    { tx: 19, ty: 29, regularId: 'maren', label: 'Maren’s Cottage Mailbox' },
  ],

  villageProps: [
    // Streetlamps framing Market Square & lanes
    { tx: 15, ty: 11, prop: 'lamp_post', blocking: true },
    { tx: 31, ty: 11, prop: 'lamp_post', blocking: true },
    { tx: 15, ty: 23, prop: 'lamp_post', blocking: true },
    { tx: 31, ty: 23, prop: 'lamp_post', blocking: true },
    { tx: 21, ty: 15, prop: 'lamp_post', blocking: true },
    { tx: 25, ty: 15, prop: 'lamp_post', blocking: true },
    { tx: 11, ty: 16, prop: 'lamp_post', blocking: true },
    { tx: 34, ty: 15, prop: 'lamp_post', blocking: true },

    // Cozy plaza & Highland Overlook benches
    { tx: 19, ty: 18, prop: 'bench', blocking: true },
    { tx: 26, ty: 18, prop: 'bench', blocking: true },
    { tx: 22, ty: 21, prop: 'bench', blocking: true },
    { tx: 36, ty: 29, prop: 'bench', blocking: true },
    { tx: 40, ty: 29, prop: 'bench', blocking: true },

    // Floral terracotta planters
    { tx: 15, ty: 15, prop: 'planter', blocking: true },
    { tx: 31, ty: 15, prop: 'planter', blocking: true },
    { tx: 15, ty: 20, prop: 'planter', blocking: true },
    { tx: 31, ty: 20, prop: 'planter', blocking: true },
    { tx: 14, ty: 6, prop: 'planter', blocking: true },
    { tx: 26, ty: 6, prop: 'planter', blocking: true },

    // Highland Overlook brass spyglass
    { tx: 38, ty: 31, prop: 'spyglass', blocking: true, label: 'Highland Valley Spyglass' },
  ],

  fenceTiles: [
    // Low timber railings edging Southeast Highland Overlook cliff drop
    { tx: 34, ty: 33 },
    { tx: 35, ty: 33 },
    { tx: 36, ty: 33 },
    { tx: 37, ty: 33 },
    { tx: 38, ty: 33 },
    { tx: 39, ty: 33 },
    { tx: 40, ty: 33 },
    { tx: 41, ty: 33 },
    { tx: 42, ty: 33 },
    { tx: 43, ty: 28 },
    { tx: 43, ty: 29 },
    { tx: 43, ty: 30 },
    { tx: 43, ty: 31 },
    { tx: 43, ty: 32 },
    { tx: 43, ty: 33 },
    // Decorative low garden fencing behind west trail & cottages
    { tx: 14, ty: 10 },
    { tx: 15, ty: 10 },
    { tx: 31, ty: 10 },
    { tx: 32, ty: 10 },
    { tx: 14, ty: 24 },
    { tx: 15, ty: 24 },
    { tx: 31, ty: 24 },
    { tx: 32, ty: 24 },
  ],

  pineTrees: [
    // West Trailhead conifer grove
    { tx: 1, ty: 13 },
    { tx: 4, ty: 12 },
    { tx: 7, ty: 13 },
    { tx: 10, ty: 12 },
    { tx: 1, ty: 22 },
    { tx: 3, ty: 23 },
    { tx: 2, ty: 29 },
    { tx: 4, ty: 32 },
    { tx: 9, ty: 32 },
    // Northern highland ridge pines
    { tx: 3, ty: 3 },
    { tx: 8, ty: 2 },
    { tx: 12, ty: 3 },
    { tx: 22, ty: 2 },
    { tx: 34, ty: 2 },
    { tx: 43, ty: 3 },
    { tx: 46, ty: 5 },
    // Eastern forest framing cottages & overlook
    { tx: 46, ty: 10 },
    { tx: 46, ty: 16 },
    { tx: 46, ty: 22 },
    { tx: 45, ty: 27 },
    { tx: 46, ty: 32 },
    { tx: 31, ty: 33 },
    { tx: 26, ty: 34 },
    { tx: 14, ty: 34 },
  ],

  canopyTrees: [
    // Broadleaf shade trees softening village lanes & corners
    { tx: 6, ty: 8 },
    { tx: 10, ty: 6 },
    { tx: 23, ty: 4 },
    { tx: 33, ty: 4 },
    { tx: 44, ty: 8 },
    { tx: 45, ty: 19 },
    { tx: 11, ty: 21 },
    { tx: 10, ty: 28 },
    { tx: 27, ty: 29 },
    { tx: 31, ty: 28 },
    { tx: 20, ty: 33 },
    { tx: 3, ty: 8 },
  ],

  bushes: [
    { tx: 2, ty: 15 },
    { tx: 6, ty: 15 },
    { tx: 9, ty: 15 },
    { tx: 4, ty: 21 },
    { tx: 9, ty: 22 },
    { tx: 12, ty: 11 },
    { tx: 12, ty: 23 },
    { tx: 20, ty: 6 },
    { tx: 25, ty: 6 },
    { tx: 34, ty: 11 },
    { tx: 39, ty: 11 },
    { tx: 38, ty: 19 },
    { tx: 44, ty: 25 },
    { tx: 33, ty: 27 },
    { tx: 25, ty: 27 },
    { tx: 12, ty: 32 },
  ],

  initialPlots: [],
  clutterSpawns: [
    { tx: 2, ty: 20, type: 'weed' },
    { tx: 5, ty: 15, type: 'weed' },
    { tx: 9, ty: 24, type: 'boulder' },
    { tx: 4, ty: 29, type: 'boulder' },
    { tx: 44, ty: 11, type: 'weed' },
    { tx: 44, ty: 24, type: 'boulder' },
    { tx: 29, ty: 31, type: 'weed' },
    { tx: 11, ty: 9, type: 'log' },
  ],
};

export const HIGHLAND_TOWN_MAP: WorldMapConfig = {
  ...HIGHLAND_TOWN_BASE,
  pathsMask: buildWorldPathsMask(HIGHLAND_TOWN_BASE),
};
