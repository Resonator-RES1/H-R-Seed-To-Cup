/**
 * Scheduled Pass-Through Village Regulars Manager (PixiJS v8 Runtime).
 * Drives the 5 Highland Village regulars (`maren`, `rowan`, `sora`, `gideon`, `tamsin`)
 * using `FarmerRig` instances backed by bespoke `registry.regulars[id]` part textures.
 *
 * Guardrails:
 * - Pass-through only: ZERO player AABB collision so NPCs never trap the player in lanes/corners.
 * - Zero per-frame heap allocations inside `update(...)` via pre-allocated `RegularPose` and
 *   `FarmerLocomotionState` buffers.
 * - Frustum-culled against the active camera bounds for 60 FPS mobile WebView performance.
 */

import { Container, Sprite } from 'pixi.js';
import { REGULAR_IDS, REGULARS_CATALOG, RegularDefinition } from '../data/regulars';
import { TILE_SIZE } from './coords';
import { FarmerRig } from './farmerRig';
import { RegularPose, createRegularPose, evaluateRegularPosition } from './regularSchedules';
import { FacingDir, FarmerLocomotionState, createFarmerLocomotionState } from './simulation';
import { SpriteRegistry } from './spriteRegistry';
import { SteppedClock } from './steppedClock';
import { RegularId, WorldMapId } from './worldConfig';

export interface RegularRuntimeEntity {
  id: RegularId;
  def: RegularDefinition;
  rig: FarmerRig;
  shadowCore: Sprite;
  shadowCast: Sprite;
  pose: RegularPose;
  locomotion: FarmerLocomotionState;
  flipX: 1 | -1;
  inFrustum: boolean;
}

export class RegularNpcManager {
  private entities: RegularRuntimeEntity[] = [];

  public getEntities(): readonly RegularRuntimeEntity[] {
    return this.entities;
  }

  /** Mounts or clears all scheduled village regulars when switching active maps. */
  public mountForMap(
    mapId: WorldMapId,
    entityLayer: Container,
    shadowContainer: Container,
    registry: SpriteRegistry,
    timeMinutes: number
  ): void {
    this.clear();
    if (mapId !== 'highland_town') return;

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
      const pose = createRegularPose();
      evaluateRegularPosition(def, timeMinutes, pose);

      const locomotion = createFarmerLocomotionState(pose.facing);
      locomotion.moveBlend = pose.isWalking ? 1 : 0;
      locomotion.walkPhase = pose.walkPhase;
      const flipX: 1 | -1 = pose.facing === 'left' ? -1 : 1;

      rig.update(pose.x, pose.y + 12, locomotion, flipX, 1, 1, 'none', false, 0, pose.walkPhase);
      entityLayer.addChild(rig.root);

      this.entities.push({
        id: def.id,
        def,
        rig,
        shadowCore,
        shadowCast,
        pose,
        locomotion,
        flipX,
        inFrustum: true,
      });
    }
  }

  /**
   * Advances deterministic polyline positions smoothly at 60 FPS while stepping walk poses,
   * idle breathing, and micro-blinks on `clock.charStep` (12 FPS). Strictly zero allocations.
   */
  public update(
    dt: number,
    clock: SteppedClock,
    timeMinutes: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    if (this.entities.length === 0) return;

    const blendLerp = 1 - Math.exp(-10 * dt);

    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
      evaluateRegularPosition(ent.def, timeMinutes, ent.pose);

      const wx = ent.pose.x;
      const wy = ent.pose.y + 12;

      const visible = wx >= minX && wx <= maxX && wy >= minY && wy <= maxY;
      ent.inFrustum = visible;
      ent.rig.root.visible = visible;
      ent.shadowCore.visible = visible;
      ent.shadowCast.visible = visible;

      if (!visible) continue;

      ent.locomotion.facing = ent.pose.facing;
      if (ent.pose.facing === 'right') ent.flipX = 1;
      else if (ent.pose.facing === 'left') ent.flipX = -1;

      const targetBlend = ent.pose.isWalking ? 1 : 0;
      ent.locomotion.moveBlend += (targetBlend - ent.locomotion.moveBlend) * blendLerp;
      if (ent.pose.isWalking) {
        ent.locomotion.walkPhase += dt * 7.2;
      }

      const steppedPhase = clock.quantizePhase(ent.locomotion.walkPhase, 8);
      ent.rig.update(
        wx,
        wy,
        ent.locomotion,
        ent.flipX,
        1,
        1,
        'none',
        false,
        clock.charStep,
        steppedPhase
      );
    }
  }

  /** Pointer hit-test in world space against visible village regulars (generous touch radius). */
  public findHitAtWorld(wx: number, wy: number): RegularRuntimeEntity | null {
    let best: RegularRuntimeEntity | null = null;
    let bestDist = 46;
    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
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
    this.entities = [];
  }
}
