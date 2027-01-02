/**
 * Multi-Location World Map Registry (Pure Headless TS).
 * Exposes all 7 Phase 8A-1 maps through one unified API:
 *  - `hillside_farm` (24×16)
 *  - `processing_terrace` (32×20)
 *  - `highland_town` (48×36)
 *  - `cabin_interior` (12×10)
 *  - `wet_mill_interior` (14×10)
 *  - `glasshouse_interior` (16×12)
 *  - `roastery_interior` (14×10)
 */

import type { WorldMapId } from '../../engine/worldConfig';
import { HILLSIDE_FARM_MAP } from './hillsideFarm';
import { HIGHLAND_TOWN_MAP } from './highlandTown';
import { PROCESSING_TERRACE_MAP } from './processingTerrace';
import {
  CABIN_INTERIOR_MAP,
  GLASSHOUSE_INTERIOR_MAP,
  ROASTERY_INTERIOR_MAP,
  WET_MILL_INTERIOR_MAP,
} from './interiors';
import {
  EMPTY_TILE_FLAGS,
  GridRect,
  MailboxPlacement,
  MapWarp,
  StationPadPlacement,
  TileFlags,
  VillagePropPlacement,
  WorldBuildingPlacement,
  WorldMapConfig,
  buildTilesFromWorldMap,
  buildWorldPathsMask,
  getWorldTileFlags,
  isPointInRects,
} from './worldMapTypes';

export {
  EMPTY_TILE_FLAGS,
  buildTilesFromWorldMap,
  buildWorldPathsMask,
  getWorldTileFlags,
  isPointInRects,
};
export type {
  GridRect,
  MailboxPlacement,
  MapWarp,
  StationPadPlacement,
  TileFlags,
  VillagePropPlacement,
  WorldBuildingPlacement,
  WorldMapConfig,
};

export const WORLD_MAP_IDS: readonly WorldMapId[] = [
  'hillside_farm',
  'processing_terrace',
  'highland_town',
  'cabin_interior',
  'wet_mill_interior',
  'glasshouse_interior',
  'roastery_interior',
] as const;

export const FARMABLE_MAP_IDS: readonly WorldMapId[] = [
  'hillside_farm',
  'processing_terrace',
  'glasshouse_interior',
] as const;

export const EXTERIOR_ESTATE_MAP_IDS: readonly WorldMapId[] = [
  'hillside_farm',
  'processing_terrace',
] as const;

export const WORLD_MAPS: Readonly<Record<WorldMapId, WorldMapConfig>> = {
  hillside_farm: HILLSIDE_FARM_MAP,
  processing_terrace: PROCESSING_TERRACE_MAP,
  highland_town: HIGHLAND_TOWN_MAP,
  cabin_interior: CABIN_INTERIOR_MAP,
  wet_mill_interior: WET_MILL_INTERIOR_MAP,
  glasshouse_interior: GLASSHOUSE_INTERIOR_MAP,
  roastery_interior: ROASTERY_INTERIOR_MAP,
};

export function isWorldMapId(val: unknown): val is WorldMapId {
  return typeof val === 'string' && val in WORLD_MAPS;
}

/** Normalizes legacy `'hillside_farm_v2'` map IDs into canonical `WorldMapId`. */
export function normalizeWorldMapId(raw: unknown): WorldMapId | null {
  if (raw === 'hillside_farm_v2') return 'hillside_farm';
  return isWorldMapId(raw) ? raw : null;
}

export function getWorldMap(mapId: WorldMapId): WorldMapConfig {
  return WORLD_MAPS[mapId] ?? HILLSIDE_FARM_MAP;
}

export function findWarpAt(
  map: WorldMapConfig,
  tx: number,
  ty: number,
  triggerMode?: 'walk' | 'interact'
): MapWarp | null {
  for (const warp of map.warps) {
    if (warp.tx !== tx || warp.ty !== ty) continue;
    const mode = warp.triggerMode ?? 'walk';
    if (triggerMode && mode !== triggerMode) continue;
    return warp;
  }
  return null;
}

export function findMailboxAt(map: WorldMapConfig, tx: number, ty: number): MailboxPlacement | null {
  for (const mb of map.mailboxes ?? []) {
    if (mb.tx === tx && mb.ty === ty) return mb;
  }
  return null;
}

export function findBuildingAt(
  map: WorldMapConfig,
  tx: number,
  ty: number
): WorldBuildingPlacement | null {
  for (const b of map.buildings) {
    for (const cell of b.footprint) {
      if (cell.tx === tx && cell.ty === ty) return b;
    }
  }
  return null;
}

export function isTileInShadeTreeExclusionZone(
  map: WorldMapConfig,
  tx: number,
  ty: number
): boolean {
  if (map.isInterior) return true;
  if (isPointInRects(map.shadeTreeExclusionZones, tx, ty)) return true;
  // Also protect all building footprints, doorway interact tiles, and warp tiles defensively
  for (const b of map.buildings) {
    if (b.interactTile && b.interactTile.tx === tx && b.interactTile.ty === ty) return true;
    for (const cell of b.footprint) {
      if (cell.tx === tx && cell.ty === ty) return true;
    }
  }
  for (const w of map.warps) {
    if (Math.abs(w.tx - tx) <= 1 && Math.abs(w.ty - ty) <= 1) return true;
  }
  return false;
}
