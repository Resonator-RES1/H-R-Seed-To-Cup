/**
 * Multi-Location World Map Registry (Pure Headless TS).
 * Exposes `'hillside_farm'` (24×16) and `'highland_town'` (48×36) through one unified API.
 */

import type { WorldMapId } from '../../engine/worldConfig';
import { HILLSIDE_FARM_MAP } from './hillsideFarm';
import { HIGHLAND_TOWN_MAP } from './highlandTown';
import {
  EMPTY_TILE_FLAGS,
  MailboxPlacement,
  MapWarp,
  TileFlags,
  VillagePropPlacement,
  WorldBuildingPlacement,
  WorldMapConfig,
  buildTilesFromWorldMap,
  buildWorldPathsMask,
  getWorldTileFlags,
} from './worldMapTypes';

export {
  EMPTY_TILE_FLAGS,
  buildTilesFromWorldMap,
  buildWorldPathsMask,
  getWorldTileFlags,
};
export type {
  MailboxPlacement,
  MapWarp,
  TileFlags,
  VillagePropPlacement,
  WorldBuildingPlacement,
  WorldMapConfig,
};

export const WORLD_MAP_IDS: readonly WorldMapId[] = ['hillside_farm', 'highland_town'] as const;

export const WORLD_MAPS: Readonly<Record<WorldMapId, WorldMapConfig>> = {
  hillside_farm: HILLSIDE_FARM_MAP,
  highland_town: HIGHLAND_TOWN_MAP,
};

export function isWorldMapId(val: unknown): val is WorldMapId {
  return val === 'hillside_farm' || val === 'highland_town';
}

/** Normalizes legacy `'hillside_farm_v2'` map IDs into canonical `WorldMapId`. */
export function normalizeWorldMapId(raw: unknown): WorldMapId | null {
  if (raw === 'hillside_farm' || raw === 'hillside_farm_v2') return 'hillside_farm';
  if (raw === 'highland_town') return 'highland_town';
  return null;
}

export function getWorldMap(mapId: WorldMapId): WorldMapConfig {
  return WORLD_MAPS[mapId] ?? HILLSIDE_FARM_MAP;
}

export function findWarpAt(map: WorldMapConfig, tx: number, ty: number): MapWarp | null {
  for (const warp of map.warps) {
    if (warp.tx === tx && warp.ty === ty) return warp;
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
