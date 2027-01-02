/**
 * Scheduled Pass-Through Village Regulars Manager (PixiJS v8 Runtime).
 * Drives the 5 Highland Village regulars (`maren`, `rowan`, `sora`, `gideon`, `tamsin`)
 * via headless `npcPatrol` state machines, shared 4-directional `FarmerRig` walk rigs,
 * distance-driven `stridePhase`, and a fixed 5-slot pooled diegetic emote system (8 FPS).
 *
 * Guardrails:
 * - Pass-through only: ZERO player AABB collision so NPCs never trap the player in lanes/corners.
 * - Zero per-frame heap allocations inside `update(...)`.
 * - Frustum-culled (camera viewport + 2-tile margin) for 60 FPS mobile WebView performance.
 */

import { Container, Sprite, Texture } from 'pixi.js';
import { DEFAULT_TUNING, TuningConfig } from '../config/tuning';
import {
  NpcEmoteKind,
  REGULAR_IDS,
  REGULARS_CATALOG,
  RegularDefinition,
} from '../data/regulars';
import { TILE_SIZE, WORLD_SPRITE_SCALE } from './coords';
import { FarmerRig } from './farmerRig';
import {
  NpcPatrolRuntime,
  createNpcPatrolRuntime,
  stepAllNpcPatrols,
} from './npcPatrol';
import { RegularPose, createRegularPose } from './regularSchedules';
import { FacingDir } from './simulation';
import { SpriteRegistry } from './spriteRegistry';
import { SteppedClock } from './steppedClock';
import { RegularId, WorldMapId } from './worldConfig';

const EMOTE_POOL_SIZE = 5;
const EMOTE_OFFSET_Y = -108;

interface PooledEmoteBubble {
  root: Container;
  bg: Sprite;
  icon: Sprite;
  lastEmote: NpcEmoteKind | null;
}

export interface RegularRuntimeEntity {
  id: RegularId;
  def: RegularDefinition;
  rig: FarmerRig;
  shadowCore: Sprite;
  shadowCast: Sprite;
  pose: RegularPose;
  patrol: NpcPatrolRuntime;
  flipX: 1 | -1;
  inFrustum: boolean;
}

function getEmoteIconTexture(registry: SpriteRegistry, kind: NpcEmoteKind): Texture {
  switch (kind) {
    case 'coffee':
      return registry.emote_coffee;
    case 'sketch':
      return registry.emote_sketch;
    case 'loaf':
      return registry.emote_loaf;
    case 'leaf':
      return registry.emote_leaf;
    case 'chat_smile':
      return registry.emote_smile;
    case 'chat_dots':
    case 'dots':
    default:
      return registry.emote_dots;
  }
}

export class RegularNpcManager {
  private entities: RegularRuntimeEntity[] = [];
  private patrolRuntimes: NpcPatrolRuntime[] = [];
  private emotePool: PooledEmoteBubble[] = [];
  private registryRef: SpriteRegistry | null = null;
  private lastEnvStep = -1;

  public getEntities(): readonly RegularRuntimeEntity[] {
    return this.entities;
  }

  /** Mounts or clears all scheduled village regulars + fixed 5-slot emote pool when switching maps. */
  public mountForMap(
    mapId: WorldMapId,
    entityLayer: Container,
    shadowContainer: Container,
    emoteLayer: Container,
    registry: SpriteRegistry,
    timeMinutes: number,
    seedSalt = 0
  ): void {
    this.clear();
    if (mapId !== 'highland_town') return;

    this.registryRef = registry;
    this.lastEnvStep = -1;

    // Pre-allocate fixed 5-slot diegetic emote bubble pool (zero per-frame allocations)
    for (let p = 0; p < EMOTE_POOL_SIZE; p++) {
      const root = new Container();
      root.visible = false;
      const bg = new Sprite(registry.emote_bubble_bg);
      bg.anchor.set(0.5, 1.0);
      bg.scale.set(WORLD_SPRITE_SCALE);
      const icon = new Sprite(registry.emote_dots);
      icon.anchor.set(0.5, 0.5);
      icon.scale.set(WORLD_SPRITE_SCALE);
      icon.position.set(0, -18);
      root.addChild(bg, icon);
      emoteLayer.addChild(root);
      this.emotePool.push({ root, bg, icon, lastEmote: null });
    }

    for (let idx = 0; idx < REGULAR_IDS.length; idx++) {
      const id = REGULAR_IDS[idx];
      const def = REGULARS_CATALOG[id];
      const shadowCast = new Sprite(registry.shadow_cast_lobe);
      shadowCast.anchor.set(0.5, 0.5);
      const shadowCore = new Sprite(registry.shadow_ao_core);
      shadowCore.anchor.set(0.5, 0.5);
      shadowContainer.addChild(shadowCast, shadowCore);

      const blinkSeedOffset = idx * 1.37 + 0.6;
      const rig = new FarmerRig(
        registry,
        shadowCore,
        shadowCast,
        registry.regulars[id],
        blinkSeedOffset
      );

      const patrol = createNpcPatrolRuntime(def, timeMinutes, seedSalt + idx * 17);
      const pose = createRegularPose(patrol.x, patrol.y, patrol.facing);
      pose.tx = patrol.tx;
      pose.ty = patrol.ty;
      pose.locationLabel = patrol.locationLabel;

      const flipX: 1 | -1 = patrol.facing === 'left' ? -1 : 1;
      rig.update(
        patrol.x,
        patrol.y + 12,
        patrol.locomotion,
        flipX,
        1,
        1,
        'none',
        false,
        0,
        patrol.locomotion.walkPhase
      );
      entityLayer.addChild(rig.root);

      this.patrolRuntimes.push(patrol);
      this.entities.push({
        id: def.id,
        def,
        rig,
        shadowCore,
        shadowCast,
        pose,
        patrol,
        flipX,
        inFrustum: true,
      });
    }
  }

  /**
   * Steps deterministic NPC patrols smoothly at 60 FPS, quantizes 4-dir walk poses to
   * `clock.charStep` (12 FPS), and updates pooled social emote bubbles on `clock.envStep` (8 FPS).
   * Strictly zero heap allocations per frame.
   */
  public update(
    dt: number,
    clock: SteppedClock,
    timeMinutes: number,
    playerX: number,
    playerY: number,
    activeDialogueRegularId: RegularId | null,
    tuning: TuningConfig,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    if (this.entities.length === 0) return;

    stepAllNpcPatrols(
      this.patrolRuntimes,
      dt,
      timeMinutes,
      playerX,
      playerY,
      activeDialogueRegularId,
      tuning ?? DEFAULT_TUNING
    );

    const updateEmotesThisFrame =
      clock.envTicked || this.lastEnvStep < 0 || clock.mode === 'smooth';
    if (updateEmotesThisFrame) {
      this.lastEnvStep = clock.envStep;
    }

    const reg = this.registryRef;
    let poolCursor = 0;

    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
      const p = ent.patrol;

      const wx = p.x + p.yieldOffsetX;
      const wy = p.y + p.yieldOffsetY + 12;

      // Keep pose projection in sync without allocating
      ent.pose.x = wx;
      ent.pose.y = p.y + p.yieldOffsetY;
      ent.pose.tx = p.tx;
      ent.pose.ty = p.ty;
      ent.pose.facing = p.facing;
      ent.pose.isWalking = p.state === 'strolling' && p.yieldTimer <= 0;
      ent.pose.walkPhase = p.locomotion.walkPhase;
      ent.pose.locationLabel = p.locationLabel;

      const visible = wx >= minX && wx <= maxX && wy >= minY && wy <= maxY;
      ent.inFrustum = visible;
      ent.rig.root.visible = visible;
      ent.shadowCore.visible = visible;
      ent.shadowCast.visible = visible;

      if (!visible) continue;

      if (p.facing === 'right') ent.flipX = 1;
      else if (p.facing === 'left') ent.flipX = -1;

      const steppedPhase = clock.quantizePhase(p.locomotion.walkPhase, 8);
      ent.rig.update(
        wx,
        wy,
        p.locomotion,
        ent.flipX,
        1,
        1,
        'none',
        false,
        clock.charStep,
        steppedPhase
      );

      // Update pooled social/solo emote bubbles strictly on envStep (8 FPS)
      if (
        updateEmotesThisFrame &&
        reg &&
        p.activeEmote !== null &&
        p.emoteTimer > 0 &&
        poolCursor < this.emotePool.length
      ) {
        const bubble = this.emotePool[poolCursor++];
        if (bubble.lastEmote !== p.activeEmote) {
          bubble.lastEmote = p.activeEmote;
          bubble.icon.texture = getEmoteIconTexture(reg, p.activeEmote);
        }
        const bob = Math.sin(clock.envStep * 4.5 + i * 1.4) * 2.4;
        const fadeOut = p.emoteTimer < 0.45 ? p.emoteTimer / 0.45 : 1;
        bubble.root.visible = true;
        bubble.root.alpha = fadeOut;
        bubble.root.position.set(wx, wy + EMOTE_OFFSET_Y + bob);
      }
    }

    // Hide any unused emote pool slots cleanly on envStep ticks
    if (updateEmotesThisFrame) {
      for (let k = poolCursor; k < this.emotePool.length; k++) {
        this.emotePool[k].root.visible = false;
      }
    }
  }

  /** Pointer hit-test in world space against visible village regulars (generous touch radius). */
  public findHitAtWorld(wx: number, wy: number): RegularRuntimeEntity | null {
    let best: RegularRuntimeEntity | null = null;
    let bestDist = 46;
    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
      if (!ent.inFrustum) continue;
      const cx = ent.pose.x;
      const cy = ent.pose.y - 26;
      const dist = Math.hypot(wx - cx, wy - cy);
      if (dist < bestDist) {
        bestDist = dist;
        best = ent;
      }
    }
    return best;
  }

  /** Finds a nearby regular within interaction reach, favoring the direction the farmer faces. */
  public findNearbyForInteract(
    playerX: number,
    playerY: number,
    facing: FacingDir
  ): RegularRuntimeEntity | null {
    const faceDx = facing === 'right' ? 28 : facing === 'left' ? -28 : 0;
    const faceDy = facing === 'down' ? 28 : facing === 'up' ? -28 : 0;
    const probeX = playerX + faceDx;
    const probeY = playerY + faceDy;

    let best: RegularRuntimeEntity | null = null;
    let bestScore = Infinity;
    const maxRange = TILE_SIZE * 1.65;

    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
      const rawDist = Math.hypot(ent.pose.x - playerX, ent.pose.y + 12 - playerY);
      if (rawDist > maxRange) continue;
      const probeDist = Math.hypot(ent.pose.x - probeX, ent.pose.y + 12 - probeY);
      if (probeDist < bestScore) {
        bestScore = probeDist;
        best = ent;
      }
    }
    return best;
  }

  public getById(id: RegularId): RegularRuntimeEntity | null {
    for (let i = 0; i < this.entities.length; i++) {
      if (this.entities[i].id === id) return this.entities[i];
    }
    return null;
  }

  public clear(): void {
    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
      ent.rig.root.destroy({ children: true });
      ent.shadowCore.destroy();
      ent.shadowCast.destroy();
    }
    for (let i = 0; i < this.emotePool.length; i++) {
      this.emotePool[i].root.destroy({ children: true });
    }
    this.entities = [];
    this.patrolRuntimes = [];
    this.emotePool = [];
    this.registryRef = null;
    this.lastEnvStep = -1;
  }
}
