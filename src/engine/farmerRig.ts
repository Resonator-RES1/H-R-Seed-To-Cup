import { Container, Sprite } from 'pixi.js';
import { FARMER_BASELINE_SCALE } from './art/categories/characters';
import { WORLD_SPRITE_SCALE, computeSortZIndex } from './coords';
import { FacingDir, FarmerLocomotionState } from './simulation';
import { SpriteRegistry } from './spriteRegistry';

const S = FARMER_BASELINE_SCALE; // 1.28 -> anchors Farmer at 25 du H x 13 du W (100x52 world px)

const FOOT_LIFT_PX = 6.2 * S;
const FOOT_STRIDE_X_PX = 7.6 * S;
const FOOT_STRIDE_Y_PX = 4.2 * S;
const BODY_BOB_PX = 3.8 * S;
const BODY_STRETCH_AMP = 0.042;
const SECONDARY_LAG_RAD = 0.2;
const HAT_SWAY_RAD = 0.068;
const ARM_SWAY_SIDE_RAD = 0.42;
const ARM_SWAY_FRONT_RAD = 0.22;
const SHADOW_BASE_SX = ((16 * S) / 56) * WORLD_SPRITE_SCALE;
const SHADOW_BASE_SY = ((5.5 * S) / 22) * WORLD_SPRITE_SCALE;
const SHADOW_CAST_SX = ((21 * S) / 56) * WORLD_SPRITE_SCALE;
const SHADOW_CAST_SY = ((7.2 * S) / 22) * WORLD_SPRITE_SCALE;
const SHADOW_CAST_OX = 9.5; // ~2.4 du East from top-left light
const SHADOW_CAST_OY = 4.6; // ~1.15 du South from top-left light
const SHADOW_SHRINK_X_MAX = 0.11; // 11% horizontal shrink at step peak (within 8–12%)
const SHADOW_SHRINK_Y_MAX = 0.045;

// Base anchors in World Space relative to ground foot origin (0, 0)
const FOOT_HIP_FRONT_X = 6.4 * S;
const FOOT_GROUND_Y = 0;
const TORSO_BASE_Y = -9 * S;
const HEAD_BASE_Y = -30.5 * S;
const HAT_BASE_Y = -51.5 * S;
const ARM_SHOULDER_FRONT_X = 15.5 * S;
const ARM_SHOULDER_Y = -28 * S;

/**
 * Multi-part procedural PixiJS v8 Farmer rig using pre-baked 2x HiDPI textures.
 * Zero object/array/closure allocations occur inside update() during app.ticker.
 */
export class FarmerRig {
  public readonly root = new Container();

  private readonly bodyGroup = new Container();
  private readonly footBack: Sprite;
  private readonly footFront: Sprite;
  private readonly armBack: Sprite;
  private readonly torso: Sprite;
  private readonly head: Sprite;
  private readonly hat: Sprite;
  private readonly armFront: Sprite;
  private readonly actionSprite: Sprite;

  private readonly shadowCore: Sprite;
  private readonly shadowCast: Sprite;
  private readonly registry: SpriteRegistry;
  private lastFacingKey: 'down' | 'up' | 'side' | '' = '';

  constructor(registry: SpriteRegistry, shadowCore: Sprite, shadowCast: Sprite) {
    this.registry = registry;
    this.shadowCore = shadowCore;
    this.shadowCast = shadowCast;

    // Feet live directly inside root so planted stance stays pinned on the ground plane
    this.footBack = new Sprite(registry.farmer_part_boot_front);
    this.footFront = new Sprite(registry.farmer_part_boot_front);
    this.footBack.anchor.set(0.5, 16 / 18);
    this.footFront.anchor.set(0.5, 16 / 18);
    this.footBack.scale.set(WORLD_SPRITE_SCALE);
    this.footFront.scale.set(WORLD_SPRITE_SCALE);

    // Body parts live inside bodyGroup for double-frequency bob + squash/stretch
    this.armBack = new Sprite(registry.farmer_part_arm_front);
    this.armFront = new Sprite(registry.farmer_part_arm_front);
    this.armBack.anchor.set(0.5, 6 / 26);
    this.armFront.anchor.set(0.5, 6 / 26);
    this.armBack.scale.set(WORLD_SPRITE_SCALE);
    this.armFront.scale.set(WORLD_SPRITE_SCALE);

    this.torso = new Sprite(registry.farmer_part_torso_down);
    this.torso.anchor.set(0.5, 34 / 38);
    this.torso.scale.set(WORLD_SPRITE_SCALE);

    this.head = new Sprite(registry.farmer_part_head_down);
    this.head.anchor.set(0.5, 30 / 34);
    this.head.scale.set(WORLD_SPRITE_SCALE);

    this.hat = new Sprite(registry.farmer_part_hat_down);
    this.hat.anchor.set(0.5, 27 / 32);
    this.hat.scale.set(WORLD_SPRITE_SCALE);

    // Fixed child order; depth swaps reuse existing children without allocating
    this.bodyGroup.addChild(this.armBack, this.torso, this.head, this.hat, this.armFront);

    // Extended tool swing sprite shown briefly during hoe/water actions
    this.actionSprite = new Sprite(registry.farmer_water);
    this.actionSprite.anchor.set(0.5, 1.0);
    this.actionSprite.scale.set(WORLD_SPRITE_SCALE);
    this.actionSprite.visible = false;

    this.root.addChild(this.footBack, this.footFront, this.bodyGroup, this.actionSprite);
    this.applyFacingTextures('down');
  }

  private applyFacingTextures(view: 'down' | 'up' | 'side'): void {
    if (this.lastFacingKey === view) return;
    this.lastFacingKey = view;

    const reg = this.registry;
    if (view === 'side') {
      this.footBack.texture = reg.farmer_part_boot_side;
      this.footFront.texture = reg.farmer_part_boot_side;
      this.footBack.tint = 0xe8d8c8;
      this.footFront.tint = 0xffffff;
      this.armBack.texture = reg.farmer_part_arm_side;
      this.armFront.texture = reg.farmer_part_arm_side;
      this.armBack.tint = 0xede2d4;
      this.armFront.tint = 0xffffff;
      this.torso.texture = reg.farmer_part_torso_side;
      this.head.texture = reg.farmer_part_head_side;
      this.hat.texture = reg.farmer_part_hat_side;
      // Depth order: back arm -> torso -> head -> hat -> front arm
      this.bodyGroup.setChildIndex(this.armBack, 0);
      this.bodyGroup.setChildIndex(this.torso, 1);
      this.bodyGroup.setChildIndex(this.head, 2);
      this.bodyGroup.setChildIndex(this.hat, 3);
      this.bodyGroup.setChildIndex(this.armFront, 4);
      return;
    }

    this.footBack.texture = reg.farmer_part_boot_front;
    this.footFront.texture = reg.farmer_part_boot_front;
    this.footBack.tint = 0xffffff;
    this.footFront.tint = 0xffffff;
    this.armBack.texture = reg.farmer_part_arm_front;
    this.armFront.texture = reg.farmer_part_arm_front;
    this.armBack.tint = 0xffffff;
    this.armFront.tint = 0xffffff;

    if (view === 'up') {
      this.torso.texture = reg.farmer_part_torso_up;
      this.head.texture = reg.farmer_part_head_up;
      this.hat.texture = reg.farmer_part_hat_up;
      // In up view, backpack/torso overlaps lower nape cleanly while hat crowns top
      this.bodyGroup.setChildIndex(this.armBack, 0);
      this.bodyGroup.setChildIndex(this.armFront, 1);
      this.bodyGroup.setChildIndex(this.head, 2);
      this.bodyGroup.setChildIndex(this.hat, 3);
      this.bodyGroup.setChildIndex(this.torso, 4);
    } else {
      this.torso.texture = reg.farmer_part_torso_down;
      this.head.texture = reg.farmer_part_head_down;
      this.hat.texture = reg.farmer_part_hat_down;
      this.bodyGroup.setChildIndex(this.armBack, 0);
      this.bodyGroup.setChildIndex(this.armFront, 1);
      this.bodyGroup.setChildIndex(this.torso, 2);
      this.bodyGroup.setChildIndex(this.head, 3);
      this.bodyGroup.setChildIndex(this.hat, 4);
    }
  }

  /**
   * Updates all rig transforms strictly from simulation locomotion state.
   * Zero allocations inside app.ticker.
   */
  public update(
    x: number,
    y: number,
    loco: FarmerLocomotionState,
    actionFlipX: 1 | -1,
    extSquashX: number,
    extSquashY: number,
    toolAnimType: 'none' | 'water' | 'hoe' | 'harvest',
    toolAnimActive: boolean
  ): void {
    const facing: FacingDir = loco.facing;
    const isSide = facing === 'left' || facing === 'right';
    const view: 'down' | 'up' | 'side' = isSide ? 'side' : facing;
    const dirFlip: 1 | -1 = facing === 'left' ? -1 : 1;

    this.root.position.set(x, y);
    this.root.zIndex = computeSortZIndex(y, 0);

    // Pin two-part directional ground shadow directly under feet (outside bobbing bodyGroup)
    const walkPhase = loco.walkPhase;
    const blend = loco.moveBlend;
    const bobNorm = Math.abs(Math.sin(walkPhase));
    const shrinkX = 1 - SHADOW_SHRINK_X_MAX * bobNorm * blend;
    const shrinkY = 1 - SHADOW_SHRINK_Y_MAX * bobNorm * blend;
    this.shadowCore.position.set(x, y - 1);
    this.shadowCore.scale.set(SHADOW_BASE_SX * shrinkX, SHADOW_BASE_SY * shrinkY);
    this.shadowCast.position.set(x + SHADOW_CAST_OX, y - 1 + SHADOW_CAST_OY);
    this.shadowCast.scale.set(SHADOW_CAST_SX * shrinkX, SHADOW_CAST_SY * shrinkY);

    // Brief tool pose swap for hoe/water action feedback
    if (toolAnimActive && (toolAnimType === 'water' || toolAnimType === 'hoe')) {
      this.footBack.visible = false;
      this.footFront.visible = false;
      this.bodyGroup.visible = false;
      this.actionSprite.visible = true;
      this.actionSprite.texture =
        toolAnimType === 'water' ? this.registry.farmer_water : this.registry.farmer_hoe;
      this.actionSprite.scale.set(
        extSquashX * (isSide ? dirFlip : actionFlipX) * WORLD_SPRITE_SCALE,
        extSquashY * WORLD_SPRITE_SCALE
      );
      return;
    }

    this.footBack.visible = true;
    this.footFront.visible = true;
    this.bodyGroup.visible = true;
    this.actionSprite.visible = false;

    this.applyFacingTextures(view);

    // Asymmetric planted stride kinematics: feet 180 degrees out of phase
    const footPhaseL = walkPhase;
    const footPhaseR = walkPhase + Math.PI;
    const swingL = Math.sin(footPhaseL);
    const swingR = Math.sin(footPhaseR);
    // Stance (sin <= 0): y = 0 flat on ground; Swing (sin > 0): lifted arc
    const liftL = swingL > 0 ? -swingL * FOOT_LIFT_PX * blend : 0;
    const liftR = swingR > 0 ? -swingR * FOOT_LIFT_PX * blend : 0;
    // Travel offset (-cos advances forward while lifted in swing, sweeps backward flat in stance)
    const travelL = -Math.cos(footPhaseL) * blend;
    const travelR = -Math.cos(footPhaseR) * blend;

    // Mirror X cleanly for left-facing profile
    this.footBack.scale.set(dirFlip * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);
    this.footFront.scale.set(dirFlip * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);

    if (isSide) {
      // Rear foot slightly offset in X & darker tint for clear profile read
      this.footBack.position.set(dirFlip * (travelL * FOOT_STRIDE_X_PX - 1.2), FOOT_GROUND_Y + liftL);
      this.footFront.position.set(dirFlip * (travelR * FOOT_STRIDE_X_PX + 1.2), FOOT_GROUND_Y + liftR);
    } else {
      const depthDir = facing === 'up' ? -1 : 1;
      this.footBack.position.set(-FOOT_HIP_FRONT_X, FOOT_GROUND_Y + liftL + depthDir * travelL * FOOT_STRIDE_Y_PX);
      this.footFront.position.set(FOOT_HIP_FRONT_X, FOOT_GROUND_Y + liftR + depthDir * travelR * FOOT_STRIDE_Y_PX);
    }

    // Double-frequency vertical body bob + volume-preserving squash/stretch
    const bodyBob = -bobNorm * BODY_BOB_PX * blend;
    const stretchY = 1 + (bobNorm * 2 - 1) * BODY_STRETCH_AMP * blend;
    const stretchX = 1 / stretchY;
    this.bodyGroup.position.set(0, bodyBob);
    this.bodyGroup.scale.set(dirFlip * stretchX * extSquashX, stretchY * extSquashY);

    // Secondary follow-through delayed 0.2 radians behind walkPhase for hat & arms
    const lagPhase = walkPhase - SECONDARY_LAG_RAD;
    const lagSin = Math.sin(lagPhase) * blend;
    const lagCos = Math.cos(lagPhase) * blend;

    this.torso.position.set(0, TORSO_BASE_Y);
    this.head.position.set(0, HEAD_BASE_Y);
    this.head.rotation = lagSin * 0.025;

    this.hat.position.set(0, HAT_BASE_Y + Math.abs(Math.sin(lagPhase)) * 1.1 * blend);
    this.hat.rotation = lagSin * HAT_SWAY_RAD;

    if (isSide) {
      // Arms swing opposite the corresponding legs around shoulder pivot
      this.armBack.position.set(-1.2, ARM_SHOULDER_Y);
      this.armFront.position.set(-1.2, ARM_SHOULDER_Y);
      this.armBack.rotation = -lagCos * ARM_SWAY_SIDE_RAD;
      this.armFront.rotation = lagCos * ARM_SWAY_SIDE_RAD;
    } else {
      this.armBack.position.set(-ARM_SHOULDER_FRONT_X, ARM_SHOULDER_Y - lagCos * 1.6);
      this.armFront.position.set(ARM_SHOULDER_FRONT_X, ARM_SHOULDER_Y + lagCos * 1.6);
      this.armBack.rotation = lagCos * ARM_SWAY_FRONT_RAD;
      this.armFront.rotation = lagCos * ARM_SWAY_FRONT_RAD;
    }
  }
}
