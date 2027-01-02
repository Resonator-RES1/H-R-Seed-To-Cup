/**
 * Headless NPC Patrol State Machine, Soft Player Yielding & Social Beat Engine.
 * Pure TypeScript — ZERO PixiJS, React, or DOM imports. Zero `Math.random()`.
 * Zero per-frame heap allocations inside `stepAllNpcPatrols(...)`.
 */

import {
  NpcEmoteKind,
  RegularDefinition,
  RegularWaypoint,
} from '../data/regulars';
import { DEFAULT_TUNING, TuningConfig } from '../config/tuning';
import { TILE_SIZE, tileCenterToWorld } from './coords';
import { RngFn, createSeededRng, hashSeed } from './prng';
import { evaluateRegularPosition, createRegularPose } from './regularSchedules';
import {
  FacingDir,
  FarmerLocomotionState,
  advanceStrideByDelta,
  computeNpcMoveSpeedPx,
  createFarmerLocomotionState,
} from './simulation';
import { RegularId } from './worldConfig';

export type NpcPatrolState =
  | 'idle_pause'
  | 'strolling'
  | 'socializing'
  | 'talking_to_player';

/** Pause duration bounds (in seconds) at local POI waypoints. */
export const NPC_PAUSE_MIN_SEC = 6.0;
export const NPC_PAUSE_MAX_SEC = 14.0;
/** Courtesy pause duration after closing dialogue before resuming patrol. */
export const NPC_TALK_COURTESY_PAUSE_SEC = 1.5;
/** Distance threshold (tiles) ahead of an NPC that triggers soft player yielding. */
export const NPC_YIELD_DISTANCE_TILES = 1.1;
/** Distance threshold (tiles) between two regulars that triggers a 4-6s social beat. */
export const NPC_SOCIAL_DISTANCE_TILES = 2.5;
/** Cooldown between social beats per regular so townsfolk don't chain-lock forever. */
export const NPC_SOCIAL_COOLDOWN_SEC = 22.0;

const MAX_PATH_WAYPOINTS = 28;
const ARRIVE_EPS_PX = 2.5;

export interface NpcPatrolRuntime {
  id: RegularId;
  def: RegularDefinition;
  state: NpcPatrolState;
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: FacingDir;
  blockIndex: 0 | 1 | 2;
  patrolIndex: number;
  patrolDir: 1 | -1;
  transitioningBlock: boolean;
  targetBlockIndex: 0 | 1 | 2;
  locationLabel: string;
  /** Pre-allocated corridor waypoint buffer (zero per-frame allocations). */
  pathBuf: RegularWaypoint[];
  pathLen: number;
  pathCursor: number;
  locomotion: FarmerLocomotionState;
  rng: RngFn;
  pauseTimer: number;
  yieldTimer: number;
  yieldCooldown: number;
  yieldSideDir: 1 | -1;
  yieldOffsetX: number;
  yieldOffsetY: number;
  socialTimer: number;
  socialCooldown: number;
  socialPartnerId: RegularId | null;
  activeEmote: NpcEmoteKind | null;
  emoteTimer: number;
  wasTalking: boolean;
}

/** Resolves active schedule block index (0=morning, 1=midday, 2=evening) from in-game clock minutes. */
export function getScheduleBlockIndex(
  def: RegularDefinition,
  timeMinutes: number
): 0 | 1 | 2 {
  const legs = def.scheduleLegs;
  if (legs.length === 0 || timeMinutes < legs[0].departMinutes) return 0;
  if (legs.length === 1 || timeMinutes < legs[1].departMinutes) return 1;
  return 2;
}

/** Resolves cardinal 4-way facing from one world point toward another. */
export function resolveFaceToward(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  fallback: FacingDir = 'down'
): FacingDir {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

function pushWaypoint(rt: NpcPatrolRuntime, tx: number, ty: number): void {
  if (rt.pathLen >= MAX_PATH_WAYPOINTS) return;
  if (rt.pathLen > 0) {
    const prev = rt.pathBuf[rt.pathLen - 1];
    if (prev.tx === tx && prev.ty === ty) return;
  }
  const slot = rt.pathBuf[rt.pathLen];
  slot.tx = tx;
  slot.ty = ty;
  rt.pathLen++;
}

function clearPath(rt: NpcPatrolRuntime): void {
  rt.pathLen = 0;
  rt.pathCursor = 0;
}

function seedPauseDuration(rng: RngFn): number {
  return NPC_PAUSE_MIN_SEC + rng() * (NPC_PAUSE_MAX_SEC - NPC_PAUSE_MIN_SEC);
}

/**
 * Creates a deterministic patrol runtime placed immediately at the appropriate initial
 * world position for `timeMinutes` (used ONLY on initial map warp into `highland_town`).
 */
export function createNpcPatrolRuntime(
  def: RegularDefinition,
  timeMinutes: number,
  seedSalt = 0
): NpcPatrolRuntime {
  const pathBuf: RegularWaypoint[] = [];
  for (let i = 0; i < MAX_PATH_WAYPOINTS; i++) {
    pathBuf.push({ tx: 0, ty: 0 });
  }

  const rng = createSeededRng(
    hashSeed(0x4e5043, def.id.charCodeAt(0) * 31 + def.id.charCodeAt(1), Math.floor(timeMinutes) + seedSalt)
  );
  const blockIndex = getScheduleBlockIndex(def, timeMinutes);
  const block = def.patrolBlocks[blockIndex];

  // Check if the regular is currently mid-travel on a schedule leg at map warp time
  const evalPose = createRegularPose();
  evaluateRegularPosition(def, timeMinutes, evalPose);

  const hub = block.stops[0];
  let startX = evalPose.x;
  let startY = evalPose.y;
  let startTx = evalPose.tx;
  let startTy = evalPose.ty;
  let startFacing = evalPose.facing;
  let startState: NpcPatrolState = 'idle_pause';
  let startPatrolIndex = 0;
  let startTransitioning = false;
  let startLabel = block.zoneLabel;

  const rt: NpcPatrolRuntime = {
    id: def.id,
    def,
    state: startState,
    x: startX,
    y: startY,
    tx: startTx,
    ty: startTy,
    facing: startFacing,
    blockIndex,
    patrolIndex: startPatrolIndex,
    patrolDir: 1,
    transitioningBlock: startTransitioning,
    targetBlockIndex: blockIndex,
    locationLabel: startLabel,
    pathBuf,
    pathLen: 0,
    pathCursor: 0,
    locomotion: createFarmerLocomotionState(startFacing),
    rng,
    pauseTimer: 2.5 + rng() * 5.0, // Initial stagger so townsfolk start moving naturally soon after arrival
    yieldTimer: 0,
    yieldCooldown: 0,
    yieldSideDir: rng() > 0.5 ? 1 : -1,
    yieldOffsetX: 0,
    yieldOffsetY: 0,
    socialTimer: 0,
    socialCooldown: 6 + rng() * 8,
    socialPartnerId: null,
    activeEmote: null,
    emoteTimer: 0,
    wasTalking: false,
  };

  if (evalPose.isWalking) {
    // Mid-leg at warp time: continue walking smoothly along remaining leg waypoints to hub
    const legIdx = blockIndex === 1 ? 0 : 1;
    const leg = def.scheduleLegs[legIdx];
    if (leg && leg.waypoints.length > 0) {
      rt.state = 'strolling';
      rt.transitioningBlock = true;
      rt.locationLabel = `Walking to ${block.zoneLabel}`;
      // Find nearest upcoming waypoint on the leg and queue through destination
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < leg.waypoints.length; i++) {
        const c = tileCenterToWorld(leg.waypoints[i].tx, leg.waypoints[i].ty);
        const d = Math.hypot(c.x - startX, c.y - startY);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      for (let i = Math.min(bestIdx + 1, leg.waypoints.length - 1); i < leg.waypoints.length; i++) {
        pushWaypoint(rt, leg.waypoints[i].tx, leg.waypoints[i].ty);
      }
      pushWaypoint(rt, hub.tx, hub.ty);
    }
  } else {
    // Pick a deterministic starting stop within the active block
    const stopIdx = Math.floor(rng() * block.stops.length);
    const stop = block.stops[stopIdx];
    const center = tileCenterToWorld(stop.tx, stop.ty);
    rt.x = center.x;
    rt.y = center.y;
    rt.tx = stop.tx;
    rt.ty = stop.ty;
    rt.facing = stop.pauseFacing;
    rt.locomotion.facing = stop.pauseFacing;
    rt.patrolIndex = stopIdx;
    rt.patrolDir = stopIdx >= block.stops.length - 1 ? -1 : 1;
  }

  return rt;
}

/**
 * Queues an obstacle-free corridor walk from the regular's current local patrol stop
 * back to the current block hub and along `scheduleLegs` to `newBlockIndex`'s hub.
 * Never teleports on-screen.
 */
function queueBlockTransition(rt: NpcPatrolRuntime, newBlockIndex: 0 | 1 | 2): void {
  clearPath(rt);
  const currentStops = rt.def.patrolBlocks[rt.blockIndex].stops;

  // Walk cleanly back to local hub (index 0) along the existing corridor stops
  for (let i = rt.patrolIndex - 1; i >= 0; i--) {
    pushWaypoint(rt, currentStops[i].tx, currentStops[i].ty);
  }
  if (currentStops.length > 0) {
    pushWaypoint(rt, currentStops[0].tx, currentStops[0].ty);
  }

  const legs = rt.def.scheduleLegs;
  const appendLeg = (legIdx: number, reverse = false) => {
    const leg = legs[legIdx];
    if (!leg) return;
    if (!reverse) {
      for (let i = 0; i < leg.waypoints.length; i++) {
        pushWaypoint(rt, leg.waypoints[i].tx, leg.waypoints[i].ty);
      }
    } else {
      for (let i = leg.waypoints.length - 1; i >= 0; i--) {
        pushWaypoint(rt, leg.waypoints[i].tx, leg.waypoints[i].ty);
      }
    }
  };

  if (rt.blockIndex === 0 && newBlockIndex === 1) {
    appendLeg(0, false);
  } else if (rt.blockIndex === 1 && newBlockIndex === 2) {
    appendLeg(1, false);
  } else if (rt.blockIndex === 0 && newBlockIndex === 2) {
    // Evening hub matches morning hub for all regulars; arrive cleanly at hub 0
    const targetHub = rt.def.patrolBlocks[2].stops[0];
    pushWaypoint(rt, targetHub.tx, targetHub.ty);
  } else if (rt.blockIndex === 2 && newBlockIndex === 1) {
    appendLeg(0, false);
  } else if (rt.blockIndex === 1 && newBlockIndex === 0) {
    appendLeg(1, false);
  } else {
    const targetHub = rt.def.patrolBlocks[newBlockIndex].stops[0];
    pushWaypoint(rt, targetHub.tx, targetHub.ty);
  }

  const destBlock = rt.def.patrolBlocks[newBlockIndex];
  rt.transitioningBlock = true;
  rt.targetBlockIndex = newBlockIndex;
  rt.state = 'strolling';
  rt.locationLabel = `Walking to ${destBlock.zoneLabel}`;
  rt.activeEmote = null;
  rt.emoteTimer = 0;
}

/** Queues the next obstacle-free local patrol stop inside the active schedule block (ping-pong loop). */
function queueNextLocalStop(rt: NpcPatrolRuntime): void {
  const block = rt.def.patrolBlocks[rt.blockIndex];
  const stops = block.stops;
  if (stops.length <= 1) {
    rt.pauseTimer = seedPauseDuration(rt.rng);
    rt.state = 'idle_pause';
    return;
  }

  let nextIdx = rt.patrolIndex + rt.patrolDir;
  if (nextIdx >= stops.length) {
    rt.patrolDir = -1;
    nextIdx = stops.length - 2;
  } else if (nextIdx < 0) {
    rt.patrolDir = 1;
    nextIdx = 1;
  }

  clearPath(rt);
  pushWaypoint(rt, stops[nextIdx].tx, stops[nextIdx].ty);
  rt.patrolIndex = nextIdx;
  rt.state = 'strolling';
  rt.locationLabel = block.zoneLabel;
  rt.activeEmote = null;
  rt.emoteTimer = 0;
}

function triggerSoloPauseEmote(rt: NpcPatrolRuntime): void {
  // ~55% chance on a waypoint pause to display one of the character's signature solo emotes
  if (rt.rng() < 0.55) {
    const pick = rt.rng() < 0.5 ? 0 : 1;
    rt.activeEmote = rt.def.soloEmotes[pick];
    rt.emoteTimer = 3.2 + rt.rng() * 1.8;
  } else {
    rt.activeEmote = null;
    rt.emoteTimer = 0;
  }
}

/**
 * Advances all village regulars' patrol state machines, soft player yielding, social beats,
 * and distance-driven `stridePhase` in place with zero heap allocations.
 */
export function stepAllNpcPatrols(
  runtimes: readonly NpcPatrolRuntime[],
  dt: number,
  timeMinutes: number,
  playerX: number,
  playerY: number,
  activeDialogueRegularId: RegularId | null,
  tuning: TuningConfig = DEFAULT_TUNING
): void {
  const moveSpeedPx = computeNpcMoveSpeedPx(tuning);
  const yieldDistPx = NPC_YIELD_DISTANCE_TILES * TILE_SIZE;
  const socialDistPx = NPC_SOCIAL_DISTANCE_TILES * TILE_SIZE;
  const yieldLerp = 1 - Math.exp(-6 * dt);

  // Pass 1: Update individual states, dialogue overrides, timers, and movement
  for (let i = 0; i < runtimes.length; i++) {
    const rt = runtimes[i];

    if (rt.socialCooldown > 0) rt.socialCooldown = Math.max(0, rt.socialCooldown - dt);
    if (rt.yieldCooldown > 0) rt.yieldCooldown = Math.max(0, rt.yieldCooldown - dt);
    if (rt.emoteTimer > 0) {
      rt.emoteTimer = Math.max(0, rt.emoteTimer - dt);
      if (rt.emoteTimer <= 0) {
        rt.activeEmote = null;
      }
    }

    // 1) Dialogue / talking-to-player takes highest priority
    const isTalkingNow = activeDialogueRegularId === rt.id;
    if (isTalkingNow) {
      rt.state = 'talking_to_player';
      rt.wasTalking = true;
      rt.socialPartnerId = null;
      rt.socialTimer = 0;
      rt.yieldTimer = 0;
      rt.activeEmote = null;
      rt.emoteTimer = 0;
      rt.facing = resolveFaceToward(rt.x, rt.y, playerX, playerY, rt.facing);
      rt.locomotion.facing = rt.facing;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      continue;
    }

    if (rt.wasTalking) {
      // Hold a grounded 1.5s courtesy pause after dialogue closes before resuming patrol
      rt.wasTalking = false;
      rt.state = 'idle_pause';
      rt.pauseTimer = NPC_TALK_COURTESY_PAUSE_SEC;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      continue;
    }

    // 2) Seamless schedule-block transition detection (never teleports on-screen)
    const desiredBlock = getScheduleBlockIndex(rt.def, timeMinutes);
    if (
      desiredBlock !== rt.blockIndex &&
      (!rt.transitioningBlock || rt.targetBlockIndex !== desiredBlock)
    ) {
      rt.socialPartnerId = null;
      rt.socialTimer = 0;
      queueBlockTransition(rt, desiredBlock);
    }

    // 3) Socializing beat state
    if (rt.state === 'socializing') {
      rt.socialTimer = Math.max(0, rt.socialTimer - dt);
      // Smoothly return any soft sidestep offset to zero while chatting
      rt.yieldOffsetX += (0 - rt.yieldOffsetX) * yieldLerp;
      rt.yieldOffsetY += (0 - rt.yieldOffsetY) * yieldLerp;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      if (rt.socialTimer <= 0) {
        rt.socialPartnerId = null;
        rt.socialCooldown = NPC_SOCIAL_COOLDOWN_SEC;
        rt.activeEmote = null;
        rt.emoteTimer = 0;
        rt.state = 'idle_pause';
        rt.pauseTimer = 1.8 + rt.rng() * 2.5;
      }
      continue;
    }

    // 4) Idle pause at POI stop
    if (rt.state === 'idle_pause') {
      rt.yieldOffsetX += (0 - rt.yieldOffsetX) * yieldLerp;
      rt.yieldOffsetY += (0 - rt.yieldOffsetY) * yieldLerp;
      rt.pauseTimer -= dt;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      if (rt.pauseTimer <= 0) {
        if (rt.transitioningBlock && rt.pathCursor < rt.pathLen) {
          rt.state = 'strolling';
        } else {
          queueNextLocalStop(rt);
        }
      }
      continue;
    }

    // 5) Strolling along corridor waypoints
    if (rt.pathCursor >= rt.pathLen) {
      // Arrived at destination
      if (rt.transitioningBlock) {
        rt.blockIndex = rt.targetBlockIndex;
        rt.transitioningBlock = false;
        rt.patrolIndex = 0;
        rt.patrolDir = 1;
      }
      const block = rt.def.patrolBlocks[rt.blockIndex];
      const stop = block.stops[Math.min(rt.patrolIndex, block.stops.length - 1)];
      rt.facing = stop.pauseFacing;
      rt.locomotion.facing = rt.facing;
      rt.locationLabel = block.zoneLabel;
      rt.state = 'idle_pause';
      rt.pauseTimer = seedPauseDuration(rt.rng);
      triggerSoloPauseEmote(rt);
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      continue;
    }

    const wp = rt.pathBuf[rt.pathCursor];
    const targetX = (wp.tx + 0.5) * TILE_SIZE;
    const targetY = (wp.ty + 0.5) * TILE_SIZE;
    const toTargetX = targetX - rt.x;
    const toTargetY = targetY - rt.y;
    const distToTarget = Math.hypot(toTargetX, toTargetY);

    if (distToTarget <= ARRIVE_EPS_PX) {
      rt.x = targetX;
      rt.y = targetY;
      rt.tx = wp.tx;
      rt.ty = wp.ty;
      rt.pathCursor++;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      continue;
    }

    const dirX = toTargetX / distToTarget;
    const dirY = toTargetY / distToTarget;

    // Soft player yielding: check if Farmer blocks immediate path (< 1.1 tiles ahead)
    const toPlayerX = playerX - rt.x;
    const toPlayerY = playerY - rt.y;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerY);
    const forwardDot =
      distToPlayer > 0.001
        ? (toPlayerX * dirX + toPlayerY * dirY) / distToPlayer
        : 1;

    if (rt.yieldTimer > 0) {
      rt.yieldTimer = Math.max(0, rt.yieldTimer - dt);
      // Gentle perpendicular sidestep offset while politely yielding (never jitters)
      const perpX = -dirY * rt.yieldSideDir * (TILE_SIZE * 0.28);
      const perpY = dirX * rt.yieldSideDir * (TILE_SIZE * 0.28);
      rt.yieldOffsetX += (perpX - rt.yieldOffsetX) * yieldLerp;
      rt.yieldOffsetY += (perpY - rt.yieldOffsetY) * yieldLerp;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      continue;
    }

    if (
      rt.yieldCooldown <= 0 &&
      distToPlayer < yieldDistPx &&
      forwardDot > 0.35
    ) {
      rt.yieldTimer = 1.0 + rt.rng() * 1.0; // 1-2s polite yield
      rt.yieldCooldown = 4.5;
      rt.yieldSideDir = rt.rng() > 0.5 ? 1 : -1;
      advanceStrideByDelta(rt.locomotion, 0, 0, tuning.npcStrideLength, dt, 0, 0);
      continue;
    }

    // Decay sidestep offset smoothly back to corridor centerline once clear
    rt.yieldOffsetX += (0 - rt.yieldOffsetX) * yieldLerp;
    rt.yieldOffsetY += (0 - rt.yieldOffsetY) * yieldLerp;

    const stepDist = Math.min(distToTarget, moveSpeedPx * dt);
    const dx = dirX * stepDist;
    const dy = dirY * stepDist;
    rt.x += dx;
    rt.y += dy;
    rt.tx = Math.floor(rt.x / TILE_SIZE);
    rt.ty = Math.floor(rt.y / TILE_SIZE);
    rt.facing = resolveFaceToward(0, 0, dirX, dirY, rt.facing);
    rt.locomotion.facing = rt.facing;

    advanceStrideByDelta(
      rt.locomotion,
      dx,
      dy,
      tuning.npcStrideLength,
      dt,
      dirX * moveSpeedPx,
      dirY * moveSpeedPx
    );
  }

  // Pass 2: Brief 4-6s turn-and-chat social beats when two regulars are paused/nearby within 2.5 tiles
  for (let i = 0; i < runtimes.length; i++) {
    const a = runtimes[i];
    if (
      a.transitioningBlock ||
      a.socialCooldown > 0 ||
      a.state !== 'idle_pause' ||
      a.socialPartnerId !== null
    ) {
      continue;
    }
    for (let j = i + 1; j < runtimes.length; j++) {
      const b = runtimes[j];
      if (
        b.transitioningBlock ||
        b.socialCooldown > 0 ||
        (b.state !== 'idle_pause' && b.state !== 'strolling') ||
        b.socialPartnerId !== null
      ) {
        continue;
      }
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist <= socialDistPx && dist >= TILE_SIZE * 0.45) {
        const chatDur = 4.0 + a.rng() * 2.0;
        a.state = 'socializing';
        b.state = 'socializing';
        a.socialPartnerId = b.id;
        b.socialPartnerId = a.id;
        a.socialTimer = chatDur;
        b.socialTimer = chatDur;
        a.facing = resolveFaceToward(a.x, a.y, b.x, b.y, a.facing);
        b.facing = resolveFaceToward(b.x, b.y, a.x, a.y, b.facing);
        a.locomotion.facing = a.facing;
        b.locomotion.facing = b.facing;
        a.activeEmote = 'chat_dots';
        b.activeEmote = 'chat_smile';
        a.emoteTimer = chatDur;
        b.emoteTimer = chatDur;
        break;
      }
    }
  }
}
