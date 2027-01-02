/**
 * Deterministic 3-Stop Polyline Waypoint Schedule Evaluator (Zero A*, Zero Per-Frame Allocations).
 * Interpolates each Regular's world position, 4-way facing, walk state, and stride phase purely
 * from in-game `timeMinutes` along static tile polylines.
 *
 * Pure headless TypeScript — ZERO PixiJS, React, or DOM imports.
 */

import { RegularDefinition, RegularWaypoint } from '../data/regulars';
import { TILE_SIZE, tileCenterToWorld } from './coords';
import type { FacingDir } from './simulation';

/**
 * Tile traversal pace mapped onto in-game clock minutes.
 * At ~1.43 in-game min/sec real clock speed, 0.88 tiles/in-game-min equals ~1.25 tiles/sec real speed.
 */
export const REGULAR_TILES_PER_GAME_MINUTE = 0.88;
export const REGULAR_WALK_SPEED_TILES_PER_SEC = 1.25;

export interface RegularPose {
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: FacingDir;
  isWalking: boolean;
  walkPhase: number;
  locationLabel: string;
}

export function createRegularPose(x = 0, y = 0, facing: FacingDir = 'down'): RegularPose {
  return {
    x,
    y,
    tx: Math.floor(x / TILE_SIZE),
    ty: Math.floor(y / TILE_SIZE),
    facing,
    isWalking: false,
    walkPhase: 0,
    locationLabel: '',
  };
}

function segmentLengthTiles(a: RegularWaypoint, b: RegularWaypoint): number {
  return Math.hypot(b.tx - a.tx, b.ty - a.ty);
}

/** Computes total tile distance of a waypoint polyline. */
export function getPolylineLengthTiles(waypoints: readonly RegularWaypoint[]): number {
  let total = 0;
  for (let i = 1; i < waypoints.length; i++) {
    total += segmentLengthTiles(waypoints[i - 1], waypoints[i]);
  }
  return total;
}

/** Computes total in-game minutes required to walk a schedule leg at the standard cozy pace. */
export function getLegDurationMinutes(waypoints: readonly RegularWaypoint[]): number {
  const dist = getPolylineLengthTiles(waypoints);
  if (dist <= 0) return 0;
  return dist / REGULAR_TILES_PER_GAME_MINUTE;
}

function resolveSegmentFacing(dx: number, dy: number, fallback: FacingDir): FacingDir {
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

/**
 * Pure deterministic evaluator computing a Regular's exact pose at `timeMinutes`.
 * Pass a pre-allocated `out` object inside `app.ticker` for zero heap allocations.
 */
export function evaluateRegularPosition(
  def: RegularDefinition,
  timeMinutes: number,
  out: RegularPose = createRegularPose()
): RegularPose {
  const legs = def.scheduleLegs;
  const startCenter = tileCenterToWorld(def.morningStop.tx, def.morningStop.ty);

  // Before the first scheduled departure: standing peacefully at morning stoop
  if (legs.length === 0 || timeMinutes < legs[0].departMinutes) {
    out.x = startCenter.x;
    out.y = startCenter.y;
    out.tx = def.morningStop.tx;
    out.ty = def.morningStop.ty;
    out.facing = def.morningStop.facing;
    out.isWalking = false;
    out.walkPhase = 0;
    out.locationLabel = def.homeLabel;
    return out;
  }

  // Find the active or most recently completed schedule leg
  let activeLegIdx = 0;
  for (let i = 0; i < legs.length; i++) {
    if (timeMinutes >= legs[i].departMinutes) {
      activeLegIdx = i;
    }
  }

  const leg = legs[activeLegIdx];
  const waypoints = leg.waypoints;
  if (waypoints.length === 0) {
    out.x = startCenter.x;
    out.y = startCenter.y;
    out.tx = def.morningStop.tx;
    out.ty = def.morningStop.ty;
    out.facing = leg.arriveFacing;
    out.isWalking = false;
    out.walkPhase = 0;
    out.locationLabel = leg.destinationLabel;
    return out;
  }

  const elapsedMinutes = Math.max(0, timeMinutes - leg.departMinutes);
  const traveledTiles = elapsedMinutes * REGULAR_TILES_PER_GAME_MINUTE;
  const totalTiles = getPolylineLengthTiles(waypoints);

  if (traveledTiles >= totalTiles || waypoints.length === 1) {
    const endWp = waypoints[waypoints.length - 1];
    const endCenter = tileCenterToWorld(endWp.tx, endWp.ty);
    out.x = endCenter.x;
    out.y = endCenter.y;
    out.tx = endWp.tx;
    out.ty = endWp.ty;
    out.facing = leg.arriveFacing;
    out.isWalking = false;
    out.walkPhase = 0;
    out.locationLabel = leg.destinationLabel;
    return out;
  }

  // Interpolate smoothly along the active polyline segment
  let accum = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1];
    const b = waypoints[i];
    const segLen = segmentLengthTiles(a, b);
    if (segLen <= 0.0001) continue;

    if (traveledTiles <= accum + segLen || i === waypoints.length - 1) {
      const localT = Math.max(0, Math.min(1, (traveledTiles - accum) / segLen));
      const tileX = a.tx + (b.tx - a.tx) * localT;
      const tileY = a.ty + (b.ty - a.ty) * localT;
      out.x = (tileX + 0.5) * TILE_SIZE;
      out.y = (tileY + 0.5) * TILE_SIZE;
      out.tx = Math.round(tileX);
      out.ty = Math.round(tileY);
      out.facing = resolveSegmentFacing(b.tx - a.tx, b.ty - a.ty, leg.arriveFacing);
      out.isWalking = true;
      out.walkPhase = traveledTiles * Math.PI * 2 * 1.1;
      out.locationLabel = `Walking to ${leg.destinationLabel}`;
      return out;
    }
    accum += segLen;
  }

  const fallbackWp = waypoints[waypoints.length - 1];
  const fallbackCenter = tileCenterToWorld(fallbackWp.tx, fallbackWp.ty);
  out.x = fallbackCenter.x;
  out.y = fallbackCenter.y;
  out.tx = fallbackWp.tx;
  out.ty = fallbackWp.ty;
  out.facing = leg.arriveFacing;
  out.isWalking = false;
  out.walkPhase = 0;
  out.locationLabel = leg.destinationLabel;
  return out;
}
