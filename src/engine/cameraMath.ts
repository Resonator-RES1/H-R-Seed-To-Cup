/**
 * Pure Headless Camera Zoom & Viewport Bounds Math (Phase 8A-1).
 * Zero PixiJS, React, or DOM imports — deterministically unit-testable across all 7 maps
 * and all aspect ratios (16:9 desktop, 21:9 ultrawide, 4:3 tablet, 9:16 mobile portrait).
 */

import { MIN_ZOOM } from './worldConfig';

export interface CameraClampResult {
  x: number;
  y: number;
  zoom: number;
  minZoom: number;
}

/**
 * Computes the strict minimum zoom factor so the active map ALWAYS fills 100% of the
 * viewport with zero exposed empty border void at maximum zoom-out.
 *
 * Formula:
 *   minZoom = Math.max(viewportWidth / mapPixelWidth, viewportHeight / mapPixelHeight, baseMinZoom)
 */
export function computeDynamicMinZoom(
  viewportWidth: number,
  viewportHeight: number,
  mapPixelWidth: number,
  mapPixelHeight: number,
  baseMinZoom: number = MIN_ZOOM
): number {
  const safeViewW = Math.max(1, viewportWidth);
  const safeViewH = Math.max(1, viewportHeight);
  const safeMapW = Math.max(1, mapPixelWidth);
  const safeMapH = Math.max(1, mapPixelHeight);
  const safeBase = Number.isFinite(baseMinZoom) && baseMinZoom > 0 ? baseMinZoom : MIN_ZOOM;

  return Math.max(safeViewW / safeMapW, safeViewH / safeMapH, safeBase);
}

/**
 * Clamps desired camera zoom strictly into [dynamicMinZoom, effectiveMaxZoom].
 * If a tiny interior forces dynamicMinZoom above configured maxZoom, dynamicMinZoom wins
 * so zero border void is ever exposed.
 */
export function clampCameraZoom(
  desiredZoom: number,
  dynamicMinZoom: number,
  maxZoom: number
): number {
  const effectiveMax = Math.max(dynamicMinZoom, maxZoom);
  if (!Number.isFinite(desiredZoom)) return dynamicMinZoom;
  return Math.max(dynamicMinZoom, Math.min(effectiveMax, desiredZoom));
}

/**
 * Clamps camera center (camX, camY) strictly to:
 *   camX ∈ [halfViewW, mapPixelWidth - halfViewW]
 *   camY ∈ [halfViewH, mapPixelHeight - halfViewH]
 * When the zoomed viewport exactly matches (or within float epsilon exceeds) map extent,
 * locks cleanly to the map midpoint so no edge void can ever appear.
 */
export function clampCameraBounds(
  camX: number,
  camY: number,
  viewportWidth: number,
  viewportHeight: number,
  mapPixelWidth: number,
  mapPixelHeight: number,
  zoom: number,
  baseMinZoom: number = MIN_ZOOM,
  maxZoom: number = 2.0
): CameraClampResult {
  const minZoom = computeDynamicMinZoom(
    viewportWidth,
    viewportHeight,
    mapPixelWidth,
    mapPixelHeight,
    baseMinZoom
  );
  const clampedZoom = clampCameraZoom(zoom, minZoom, maxZoom);

  const halfViewW = Math.max(1, viewportWidth) / (2 * clampedZoom);
  const halfViewH = Math.max(1, viewportHeight) / (2 * clampedZoom);

  const x =
    halfViewW * 2 >= mapPixelWidth
      ? mapPixelWidth * 0.5
      : Math.max(halfViewW, Math.min(mapPixelWidth - halfViewW, camX));

  const y =
    halfViewH * 2 >= mapPixelHeight
      ? mapPixelHeight * 0.5
      : Math.max(halfViewH, Math.min(mapPixelHeight - halfViewH, camY));

  return { x, y, zoom: clampedZoom, minZoom };
}
