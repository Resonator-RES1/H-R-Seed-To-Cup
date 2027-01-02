import { fbm2D } from '../prng';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../worldConfig';

export type RiverBankSide = 'left' | 'right';
export type RiverBankEdge = 'inner' | 'outer';

/** Minimum water half-width in world units, guaranteeing navigable channel clearance. */
export const STREAM_MIN_HALF_WIDTH = 41;
/** Baseline river center X in world units (centered on stream tile columns). */
export const STREAM_BASE_CENTER_X = 128;
/** Horizontal margin between water's inner edge and the outer embankment rim. */
export const STREAM_BANK_MARGIN = 13;

/**
 * Pure deterministic river centerline X sampled continuously across world Y.
 * Shared by static riverbank geometry, waterfall rocky ledges, and animated foam ribbons
 * so banks, ledges, and cascades never diverge across tile boundaries.
 */
export function getRiverCenterX(worldY: number): number {
  const wave = Math.sin(worldY * 0.0068) * 14;
  const meander = (fbm2D(worldY * 0.0028, 1.3, 9137, 2) - 0.5) * 18;
  const raw = STREAM_BASE_CENTER_X + wave + meander;
  const minCenter = STREAM_MIN_HALF_WIDTH + STREAM_BANK_MARGIN + 4;
  const maxCenter = WORLD_WIDTH - minCenter;
  return Math.max(minCenter, Math.min(maxCenter, raw));
}

/**
 * Pure deterministic riverbank X coordinate for either bank side and inner/outer edge.
 * Guarantees strict monotonic ordering: outerL < innerL < innerR < outerR across all world Y.
 */
export function getRiverBankX(worldY: number, side: RiverBankSide, edge: RiverBankEdge): number {
  const centerX = getRiverCenterX(worldY);
  const widthDrift = (fbm2D(worldY * 0.0036, 7.1, 4129, 2) - 0.5) * 7;
  const halfWater = Math.max(STREAM_MIN_HALF_WIDTH, 47 + widthDrift);
  const offset = edge === 'inner' ? halfWater : halfWater + STREAM_BANK_MARGIN;
  return side === 'left' ? centerX - offset : centerX + offset;
}

/** Helper returning both inner water edges and center X at a given world Y. */
export function sampleRiverSpan(worldY: number): {
  centerX: number;
  leftInner: number;
  rightInner: number;
  leftOuter: number;
  rightOuter: number;
  width: number;
} {
  const leftInner = getRiverBankX(worldY, 'left', 'inner');
  const rightInner = getRiverBankX(worldY, 'right', 'inner');
  const leftOuter = getRiverBankX(worldY, 'left', 'outer');
  const rightOuter = getRiverBankX(worldY, 'right', 'outer');
  return {
    centerX: (leftInner + rightInner) * 0.5,
    leftInner,
    rightInner,
    leftOuter,
    rightOuter,
    width: rightInner - leftInner,
  };
}

/** Convenience constant for vertical sampling bounds including top/bottom bleed. */
export const RIVER_SAMPLE_TOP = -64;
export const RIVER_SAMPLE_BOTTOM = WORLD_HEIGHT + 64;
