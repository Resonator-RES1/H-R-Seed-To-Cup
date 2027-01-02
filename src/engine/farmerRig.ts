import { Container, Sprite } from 'pixi.js';
import { CharacterPartTextures, FARMER_BASELINE_SCALE } from './art/categories/characters';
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
const HAIR_SWAY_RAD = 0.052;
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

// Fixed socket anchors in World Space relative to ground foot origin (0, 0)
const FOOT_HIP_FRONT_X = 6.4 * S;
const FOOT_GROUND_Y = 0;
const TORSO_BASE_Y = -9 * S;
const PACK_BASE_Y = -9 * S;
const HEAD_BASE_Y = -30.5 * S;
const HAT_BASE_Y = -51.5 * S;
const ARM_SHOULDER_FRONT_X = 15.5 * S;
const ARM_SHOULDER_Y = -28 * S;
// Staggered side-profile idle boot separation so far boot glimpses subtly behind near boot
const SIDE_FAR_BOOT_IDLE_X = 3.6;
const SIDE_FAR_BOOT_IDLE_Y = -1.2;
const SIDE_NEAR_BOOT_IDLE_X = -1.2;

/**
 * Modular socket-based PixiJS v8 Farmer rig using pre-baked 2x HiDPI textures.
 * Enforces direction-aware z-ordering across `down`, `side`, and `up` views for
 * `backHair`, `pack`, `boots`, `arms`, `body/outfit`, `head`, `frontHair`, and `hat`.
 * Zero object/array/closure allocations occur inside update() during app.ticker.
 */
export class FarmerRig {
  public readonly root = new Container();

  private readonly bodyGroup = new Container();
  private readonly footBack: Sprite;
  private readonly footFront: Sprite;
  private readonly pack: Sprite;
  private readonly backHair: Sprite;
  private readonly armBack: Sprite;
  private readonly torso: Sprite;
  private readonly head: Sprite;
  private readonly frontHair: Sprite;
  private readonly hat: Sprite;
  private readonly armFront: Sprite;
  private readonly actionSprite: Sprite;

  private readonly shadowCore: Sprite;
  private readonly shadowCast: Sprite;
  private readonly registry: SpriteRegistry;
  private readonly partSource: CharacterPartTextures;
  private readonly blinkSeedOffset: number;
  private lastFacingKey: 'down' | 'up' | 'side' | '' = '';
  private lastBlinking = false;

  constructor(
    registry: SpriteRegistry,
    shadowCore: Sprite,
    shadowCast: Sprite,
    partSource?: CharacterPartTextures,
    blinkSeedOffset = 0
  ) {
    this.registry = registry;
    this.partSource = partSource ?? registry;
    this.blinkSeedOffset = blinkSeedOffset;
    this.shadowCore = shadowCore;
    this.shadowCast = shadowCast;

    const src = this.partSource;

    // Boots live directly inside root so planted stance stays pinned on ground plane
    this.footBack = new Sprite(src.farmer_part_boot_front);
    this.footFront = new Sprite(src.farmer_part_boot_front);
    this.footBack.anchor.set(0.5, 16 / 18);
    this.footFront.anchor.set(0.5, 16 / 18);
    this.footBack.scale.set(WORLD_SPRITE_SCALE);
    this.footFront.scale.set(WORLD_SPRITE_SCALE);

    // Modular sockets inside bodyGroup share double-frequency bob + volume-preserving squash/stretch
    this.pack = new Sprite(src.farmer_part_pack_down);
    this.pack.anchor.set(0.5, 34 / 38);
    this.pack.scale.set(WORLD_SPRITE_SCALE);

    this.backHair = new Sprite(src.farmer_part_back_hair_down);
    this.backHair.anchor.set(0.5, 30 / 48);
    this.backHair.scale.set(WORLD_SPRITE_SCALE);

    this.armBack = new Sprite(src.farmer_part_arm_front);
    this.armFront = new Sprite(src.farmer_part_arm_front);
    this.armBack.anchor.set(0.5, 6 / 26);
    this.armFront.anchor.set(0.5, 6 / 26);
    this.armBack.scale.set(WORLD_SPRITE_SCALE);
    this.armFront.scale.set(WORLD_SPRITE_SCALE);

    this.torso = new Sprite(src.farmer_part_torso_down);
    this.torso.anchor.set(0.5, 34 / 38);
    this.torso.scale.set(WORLD_SPRITE_SCALE);

    this.head = new Sprite(src.farmer_part_head_down);
    this.head.anchor.set(0.5, 30 / 34);
    this.head.scale.set(WORLD_SPRITE_SCALE);

    this.frontHair = new Sprite(src.farmer_part_front_hair_down);
    this.frontHair.anchor.set(0.5, 30 / 34);
    this.frontHair.scale.set(WORLD_SPRITE_SCALE);

    this.hat = new Sprite(src.farmer_part_hat_down);
    this.hat.anchor.set(0.5, 27 / 32);
    this.hat.scale.set(WORLD_SPRITE_SCALE);

    // Pre-allocated children; direction swaps call setChildIndex with zero allocations
    this.bodyGroup.addChild(
      this.backHair,
      this.pack,
      this.armBack,
      this.armFront,
      this.torso,
      this.head,
      this.frontHair,
      this.hat
    );

    // Extended full-body tool swing sprite shown briefly during hoe/water actions
    this.actionSprite = new Sprite(registry.farmer_water);
    this.actionSprite.anchor.set(0.5, 1.0);
    this.actionSprite.scale.set(WORLD_SPRITE_SCALE);
    this.actionSprite.visible = false;

    this.root.addChild(this.footBack, this.footFront, this.bodyGroup, this.actionSprite);
    this.applyFacingTextures('down', true);
  }

  /**
   * Re-binds all active socket & tool-pose texture references in place after an
   * on-demand `rebakeCharacterAppearance(...)` call with zero container allocations.
   */
  public refreshTextures(): void {
    const view = this.lastFacingKey || 'down';
    this.applyFacingTextures(view, true);
    this.actionSprite.texture = this.registry.farmer_water;
  }

  private applyFacingTextures(view: 'down' | 'up' | 'side', force = false): void {
    if (!force && this.lastFacingKey === view) return;
    this.lastFacingKey = view;
    this.lastBlinking = false;

    const reg = this.partSource;
    if (view === 'side') {
      this.footBack.texture = reg.farmer_part_boot_side;
      this.footFront.texture = reg.farmer_part_boot_side;
      this.footBack.tint = 0xe2d4c8;
      this.footFront.tint = 0xffffff;
      this.armBack.texture = reg.farmer_part_arm_side;
      this.armFront.texture = reg.farmer_part_arm_side;
      this.armBack.tint = 0xebe0d2;
      this.armFront.tint = 0xffffff;
      this.pack.texture = reg.farmer_part_pack_side;
      this.backHair.texture = reg.farmer_part_back_hair_side;
      this.torso.texture = reg.farmer_part_torso_side;
      this.head.texture = reg.farmer_part_head_side;
      this.frontHair.texture = reg.farmer_part_front_hair_side;
      this.hat.texture = reg.farmer_part_hat_side;

      // Side view Z-order: pack -> backHair -> farArm -> body/outfit -> head -> frontHair -> hat -> nearArm
      this.bodyGroup.setChildIndex(this.pack, 0);
      this.bodyGroup.setChildIndex(this.backHair, 1);
      this.bodyGroup.setChildIndex(this.armBack, 2);
      this.bodyGroup.setChildIndex(this.torso, 3);
      this.bodyGroup.setChildIndex(this.head, 4);
      this.bodyGroup.setChildIndex(this.frontHair, 5);
      this.bodyGroup.setChildIndex(this.hat, 6);
      this.bodyGroup.setChildIndex(this.armFront, 7);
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
      this.pack.texture = reg.farmer_part_pack_up;
      this.backHair.texture = reg.farmer_part_back_hair_up;
      this.torso.texture = reg.farmer_part_torso_up;
      this.head.texture = reg.farmer_part_head_up;
      this.frontHair.texture = reg.farmer_part_front_hair_up;
      this.hat.texture = reg.farmer_part_hat_up;

      // Up view Z-order: arms -> body/outfit -> head -> backHair -> pack -> frontHair -> hat
      this.bodyGroup.setChildIndex(this.armBack, 0);
      this.bodyGroup.setChildIndex(this.armFront, 1);
      this.bodyGroup.setChildIndex(this.torso, 2);
      this.bodyGroup.setChildIndex(this.head, 3);
      this.bodyGroup.setChildIndex(this.backHair, 4);
      this.bodyGroup.setChildIndex(this.pack, 5);
      this.bodyGroup.setChildIndex(this.frontHair, 6);
      this.bodyGroup.setChildIndex(this.hat, 7);
      return;
    }

    // Down view Z-order: backHair -> pack -> arms -> body/outfit -> head -> frontHair -> hat
    this.pack.texture = reg.farmer_part_pack_down;
    this.backHair.texture = reg.farmer_part_back_hair_down;
    this.torso.texture = reg.farmer_part_torso_down;
    this.head.texture = reg.farmer_part_head_down;
    this.frontHair.texture = reg.farmer_part_front_hair_down;
    this.hat.texture = reg.farmer_part_hat_down;

    this.bodyGroup.setChildIndex(this.backHair, 0);
    this.bodyGroup.setChildIndex(this.pack, 1);
    this.bodyGroup.setChildIndex(this.armBack, 2);
    this.bodyGroup.setChildIndex(this.armFront, 3);
    this.bodyGroup.setChildIndex(this.torso, 4);
    this.bodyGroup.setChildIndex(this.head, 5);
    this.bodyGroup.setChildIndex(this.frontHair, 6);
    this.bodyGroup.setChildIndex(this.hat, 7);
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
    toolAnimActive: boolean,
    charStepTime = 0,
    steppedWalkPhase?: number,
    toolAnimProgress = 0.5
  ): void {
    const facing: FacingDir = loco.facing;
    const isSide = facing === 'left' || facing === 'right';
    const view: 'down' | 'up' | 'side' = isSide ? 'side' : facing;
    const dirFlip: 1 | -1 = facing === 'left' ? -1 : 1;

    this.root.position.set(x, y);
    this.root.zIndex = computeSortZIndex(y, 0);

    // Pin two-part directional ground shadow directly under feet (outside bobbing bodyGroup)
    const walkPhase = steppedWalkPhase !== undefined ? steppedWalkPhase : loco.walkPhase;
    const blend = loco.moveBlend;
    const bobNorm = Math.abs(Math.sin(walkPhase));
    const shrinkX = 1 - SHADOW_SHRINK_X_MAX * bobNorm * blend;
    const shrinkY = 1 - SHADOW_SHRINK_Y_MAX * bobNorm * blend;
    this.shadowCore.position.set(x, y - 1);
    this.shadowCore.scale.set(SHADOW_BASE_SX * shrinkX, SHADOW_BASE_SY * shrinkY);
    this.shadowCast.position.set(x + SHADOW_CAST_OX, y - 1 + SHADOW_CAST_OY);
    this.shadowCast.scale.set(SHADOW_CAST_SX * shrinkX, SHADOW_CAST_SY * shrinkY);

    // Grounded tool pose with 3-phase wind-up (0..0.28), strike (0.28..0.60), follow-through (0.60..1)
    if (toolAnimActive && (toolAnimType === 'water' || toolAnimType === 'hoe')) {
      this.footBack.visible = false;
      this.footFront.visible = false;
      this.bodyGroup.visible = false;
      this.actionSprite.visible = true;
      this.actionSprite.texture =
        toolAnimType === 'water' ? this.registry.farmer_water : this.registry.farmer_hoe;

      const p = Math.max(0, Math.min(1, toolAnimProgress));
      const facingSign = isSide ? dirFlip : actionFlipX;
      let swingRot = 0;
      let swingSx = 1;
      let swingSy = 1;

      if (p < 0.28) {
        // Anticipation wind-up
        const t = p / 0.28;
        const ease = Math.sin(t * Math.PI * 0.5);
        swingRot = -0.13 * ease * facingSign;
        swingSx = 1 - 0.05 * ease;
        swingSy = 1 + 0.06 * ease;
      } else if (p < 0.6) {
        // Grounded strike down-swing
        const t = (p - 0.28) / 0.32;
        const ease = Math.sin(t * Math.PI * 0.5);
        swingRot = (-0.13 + 0.24 * ease) * facingSign;
        swingSx = 0.95 + 0.14 * ease;
        swingSy = 1.06 - 0.14 * ease;
      } else {
        // Smooth follow-through settle
        const t = (p - 0.6) / 0.4;
        const ease = 1 - (1 - t) * (1 - t);
        swingRot = 0.11 * (1 - ease) * facingSign;
        swingSx = 1.09 - 0.09 * ease;
        swingSy = 0.92 + 0.08 * ease;
      }

      this.actionSprite.rotation = swingRot;
      this.actionSprite.scale.set(
        extSquashX * swingSx * facingSign * WORLD_SPRITE_SCALE,
        extSquashY * swingSy * WORLD_SPRITE_SCALE
      );
      return;
    }

    this.footBack.visible = true;
    this.footFront.visible = true;
    this.bodyGroup.visible = true;
    this.actionSprite.visible = false;
    this.actionSprite.rotation = 0;

    this.applyFacingTextures(view);

    // Subtle 12 FPS eye micro-blink (~140 ms every ~4.6s, deterministic per-character phase)
    const blinkCycle = 4.6 + (this.blinkSeedOffset % 1.9);
    const blinkMod = (charStepTime + this.blinkSeedOffset) % blinkCycle;
    const isBlinking = view !== 'up' && blinkMod < 0.14;
    if (isBlinking !== this.lastBlinking || this.head.texture === undefined) {
      this.lastBlinking = isBlinking;
      if (view === 'down') {
        this.head.texture = isBlinking
          ? this.partSource.farmer_part_head_blink_down
          : this.partSource.farmer_part_head_down;
      } else if (view === 'side') {
        this.head.texture = isBlinking
          ? this.partSource.farmer_part_head_blink_side
          : this.partSource.farmer_part_head_side;
      }
    }

    // Asymmetric planted stride kinematics: feet 180 degrees out of phase
    const footPhaseL = walkPhase;
    const footPhaseR = walkPhase + Math.PI;
    const swingL = Math.sin(footPhaseL);
    const swingR = Math.sin(footPhaseR);
    const liftL = swingL > 0 ? -swingL * FOOT_LIFT_PX * blend : 0;
    const liftR = swingR > 0 ? -swingR * FOOT_LIFT_PX * blend : 0;
    const travelL = -Math.cos(footPhaseL) * blend;
    const travelR = -Math.cos(footPhaseR) * blend;

    // Mirror X cleanly for left-facing profile
    this.footBack.scale.set(dirFlip * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);
    this.footFront.scale.set(dirFlip * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);

    if (isSide) {
      // Staggered far/near profile boot positions so idle & walking never collapse into one flat block
      const idleRest = 1 - blend;
      this.footBack.position.set(
        dirFlip * (travelL * FOOT_STRIDE_X_PX + SIDE_FAR_BOOT_IDLE_X * idleRest),
        FOOT_GROUND_Y + liftL + SIDE_FAR_BOOT_IDLE_Y * idleRest
      );
      this.footFront.position.set(
        dirFlip * (travelR * FOOT_STRIDE_X_PX + SIDE_NEAR_BOOT_IDLE_X * idleRest),
        FOOT_GROUND_Y + liftR
      );
    } else {
      const depthDir = facing === 'up' ? -1 : 1;
      this.footBack.position.set(
        -FOOT_HIP_FRONT_X,
        FOOT_GROUND_Y + liftL + depthDir * travelL * FOOT_STRIDE_Y_PX
      );
      this.footFront.position.set(
        FOOT_HIP_FRONT_X,
        FOOT_GROUND_Y + liftR + depthDir * travelR * FOOT_STRIDE_Y_PX
      );
    }

    // Double-frequency vertical body bob + stepped 12 FPS idle breathing + squash/stretch
    const idleBreath = Math.sin(charStepTime * 2.4 + this.blinkSeedOffset) * 0.015 * (1 - blend);
    const bodyBob = -bobNorm * BODY_BOB_PX * blend;
    const stretchY = 1 + (bobNorm * 2 - 1) * BODY_STRETCH_AMP * blend + idleBreath;
    const stretchX = 1 / stretchY;
    this.bodyGroup.position.set(0, bodyBob);
    this.bodyGroup.scale.set(dirFlip * stretchX * extSquashX, stretchY * extSquashY);

    // Secondary follow-through delayed 0.2 radians behind walkPhase for hat, backHair & arms
    const lagPhase = walkPhase - SECONDARY_LAG_RAD;
    const lagSin = Math.sin(lagPhase) * blend;
    const lagCos = Math.cos(lagPhase) * blend;

    this.torso.position.set(0, TORSO_BASE_Y);
    this.pack.position.set(0, PACK_BASE_Y + Math.abs(lagSin) * 0.8);

    const headRot = lagSin * 0.025;
    this.head.position.set(0, HEAD_BASE_Y);
    this.head.rotation = headRot;

    this.frontHair.position.set(0, HEAD_BASE_Y);
    this.frontHair.rotation = headRot;

    this.backHair.position.set(0, HEAD_BASE_Y + Math.abs(lagSin) * 0.7);
    this.backHair.rotation = lagSin * HAIR_SWAY_RAD;

    this.hat.position.set(0, HAT_BASE_Y + Math.abs(Math.sin(lagPhase)) * 1.1 * blend);
    this.hat.rotation = lagSin * HAT_SWAY_RAD;

    if (isSide) {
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
