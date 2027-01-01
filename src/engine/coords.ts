/**
 * Three-Space Coordinate Architecture (Tile Space -> World Space -> Screen Space)
 * plus deterministic tile-hash and seeded-jitter utilities.
 *
 * Logical simulation, AABB collision, tool targeting, and Y-sorting stay strictly
 * in World Space (TILE_SIZE = 64 units per tile), completely invariant to camera
 * zoom (0.85x–2.0x) and window.devicePixelRatio.
 */

export const TILE_SIZE = 64 as const;

/** Procedural textures are baked at 2x HiDPI (128px per 64px tile; 128x256 for 1x2 Farmer). */
export const HIDPI_SPRITE_SCALE = 2 as const;

/** World-space display scale for 2x HiDPI sprites so outlines remain razor-sharp at 2.0x zoom. */
export const WORLD_SPRITE_SCALE = 0.5 as const;

export interface TilePoint {
  tx: number;
  ty: number;
}

export interface WorldPoint {
  x: number;
  y: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface CameraTransform {
  /** World-space X at the center of the viewport (clamped to map bounds). */
  x: number;
  /** World-space Y at the center of the viewport (clamped to map bounds). */
  y: number;
  /** Active display zoom factor (0.85x–2.0x). */
  zoom: number;
  /** Logical CSS viewport width in px. */
  viewW: number;
  /** Logical CSS viewport height in px. */
  viewH: number;
}

/** Converts discrete Tile Space (tx, ty) to top-left World Space (wx, wy). */
export function tileToWorld(tx: number, ty: number): WorldPoint {
  return {
    x: tx * TILE_SIZE,
    y: ty * TILE_SIZE,
  };
}

/** Converts discrete Tile Space (tx, ty) to center World Space (wx, wy). */
export function tileCenterToWorld(tx: number, ty: number): WorldPoint {
  return {
    x: tx * TILE_SIZE + TILE_SIZE * 0.5,
    y: ty * TILE_SIZE + TILE_SIZE * 0.5,
  };
}

/** Converts continuous World Space (wx, wy) to discrete Tile Space (tx, ty). */
export function worldToTile(wx: number, wy: number): TilePoint {
  return {
    tx: Math.floor(wx / TILE_SIZE),
    ty: Math.floor(wy / TILE_SIZE),
  };
}

/** Projects a World Space coordinate into Screen Space using the active camera. */
export function worldToScreen(wx: number, wy: number, cam: CameraTransform): ScreenPoint {
  return {
    x: (wx - cam.x) * cam.zoom + cam.viewW * 0.5,
    y: (wy - cam.y) * cam.zoom + cam.viewH * 0.5,
  };
}

/** Unprojects a Screen Space pointer position into World Space using the active camera. */
export function screenToWorld(sx: number, sy: number, cam: CameraTransform): WorldPoint {
  return {
    x: (sx - cam.viewW * 0.5) / cam.zoom + cam.x,
    y: (sy - cam.viewH * 0.5) / cam.zoom + cam.y,
  };
}

/**
 * Computes World-Space Y-sort zIndex with optional building/overhang tile offset.
 * Formula: sprite.zIndex = worldY + sortTileOffset * TILE_SIZE
 */
export function computeSortZIndex(worldY: number, sortTileOffset = 0): number {
  return worldY + sortTileOffset * TILE_SIZE;
}

/**
 * Deterministic unsigned 32-bit integer hash for a grid tile (tx, ty) and optional salt.
 * Used for organic horizontal flips, subtle scale shifts, and stone wall brightness variation.
 */
export function tileHash(tx: number, ty: number, salt = 0): number {
  let h = (Math.imul(tx | 0, 374761393) + Math.imul(ty | 0, 668265263) + Math.imul(salt | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Deterministic float in [0, 1) derived from tileHash. */
export function tileHashFloat(tx: number, ty: number, salt = 0): number {
  return tileHash(tx, ty, salt) / 4294967296;
}

/** Deterministic float in [min, max] derived from tileHash. */
export function tileHashRange(
  tx: number,
  ty: number,
  min: number,
  max: number,
  salt = 0
): number {
  return min + tileHashFloat(tx, ty, salt) * (max - min);
}

/** Deterministic seeded jitter in [-amplitude, +amplitude] for organic path/riverbank wobble. */
export function seededJitter(index: number, amplitude: number, seed = 101): number {
  const n = tileHashFloat(index, seed, 19);
  return (n * 2 - 1) * amplitude;
}

/**
 * Computes deterministic organic variation (optional horizontal flip & ±5–8% scale shift)
 * for crops, bushes, trees, boulders, weeds, and logs without creating extra textures.
 */
export function getTileVariation(
  tx: number,
  ty: number,
  options: { allowFlip?: boolean; scaleSpread?: number; salt?: number } = {}
): { flipX: 1 | -1; scaleFactor: number } {
  const { allowFlip = true, scaleSpread = 0.065, salt = 7 } = options;
  const h = tileHash(tx, ty, salt);
  const flipX: 1 | -1 = allowFlip && (h & 1) === 1 ? -1 : 1;
  // Normalize 0..15 -> [-1, +1] for crisp deterministic ±scaleSpread variation
  const bucket = ((h >>> 4) % 17) / 8 - 1;
  const scaleFactor = 1 + bucket * scaleSpread;
  return { flipX, scaleFactor };
}
