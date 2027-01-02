/**
 * Category Compiler: Characters (Universal World Yardstick & Modular Socket Rig).
 * Anchors the Farmer at `25 du` tall (`100 px`) x `13 du` wide (`52 px`) on the 16x16 grid.
 * Compiles direction-aware modular socket parts (`backHair`, `boots`, `arms`, `body/outfit`,
 * `head`, `frontHair`, `hat`, `pack`) AND matching full-body tool-action poses (`farmer_water`,
 * `farmer_hoe`) from a plain-JSON `CharacterAppearance` with mathematically derived lighting
 * palettes and zero hardcoded per-part color literals.
 */

import { Container, Graphics, Rectangle, Renderer, Texture } from 'pixi.js';
import {
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  PartShadingPalette,
  deriveBlushHex,
  derivePartPalette,
  sanitizeCharacterAppearance,
} from '../../../data/characterAppearance';
import { REGULARS_CATALOG, REGULAR_IDS, RegularAccessoryKind } from '../../../data/regulars';
import { HIDPI_SPRITE_SCALE } from '../../coords';
import { PALETTE, RegularId, du } from '../../worldConfig';
import { tier1Stroke, tier2Stroke } from '../primitives';
import { ASSET_SCALE_SPECS, CHARACTER_HEIGHT_DU } from '../scaleBudget';

/**
 * Exact proportional scale multiplier mapping the local 19.5 du Farmer artwork
 * cleanly onto the canonical 25 du x 13 du (`100 x 52` world px) character baseline.
 */
export const FARMER_BASELINE_SCALE = CHARACTER_HEIGHT_DU / 19.53125; // 1.28 exact

export interface CharacterPartTextures {
  farmer_part_boot_front: Texture;
  farmer_part_boot_side: Texture;
  farmer_part_arm_front: Texture;
  farmer_part_arm_side: Texture;
  farmer_part_torso_down: Texture;
  farmer_part_torso_up: Texture;
  farmer_part_torso_side: Texture;
  farmer_part_head_down: Texture;
  farmer_part_head_up: Texture;
  farmer_part_head_side: Texture;
  farmer_part_head_blink_down: Texture;
  farmer_part_head_blink_side: Texture;
  farmer_part_back_hair_down: Texture;
  farmer_part_back_hair_up: Texture;
  farmer_part_back_hair_side: Texture;
  farmer_part_front_hair_down: Texture;
  farmer_part_front_hair_up: Texture;
  farmer_part_front_hair_side: Texture;
  farmer_part_hat_down: Texture;
  farmer_part_hat_up: Texture;
  farmer_part_hat_side: Texture;
  farmer_part_pack_down: Texture;
  farmer_part_pack_up: Texture;
  farmer_part_pack_side: Texture;
}

export interface CharacterTextures extends CharacterPartTextures {
  farmer_idle: Texture;
  farmer_walk: Texture;
  farmer_walk_alt: Texture;
  farmer_water: Texture;
  farmer_hoe: Texture;
}

export type RegularTexturesMap = Record<RegularId, CharacterPartTextures>;

export const CHARACTER_TEXTURE_KEYS: readonly (keyof CharacterTextures)[] = [
  'farmer_idle',
  'farmer_walk',
  'farmer_walk_alt',
  'farmer_water',
  'farmer_hoe',
  'farmer_part_boot_front',
  'farmer_part_boot_side',
  'farmer_part_arm_front',
  'farmer_part_arm_side',
  'farmer_part_torso_down',
  'farmer_part_torso_up',
  'farmer_part_torso_side',
  'farmer_part_head_down',
  'farmer_part_head_up',
  'farmer_part_head_side',
  'farmer_part_head_blink_down',
  'farmer_part_head_blink_side',
  'farmer_part_back_hair_down',
  'farmer_part_back_hair_up',
  'farmer_part_back_hair_side',
  'farmer_part_front_hair_down',
  'farmer_part_front_hair_up',
  'farmer_part_front_hair_side',
  'farmer_part_hat_down',
  'farmer_part_hat_up',
  'farmer_part_hat_side',
  'farmer_part_pack_down',
  'farmer_part_pack_up',
  'farmer_part_pack_side',
] as const;

interface ResolvedCharacterPalettes {
  skin: PartShadingPalette;
  blush: number;
  hair: PartShadingPalette;
  outfit: PartShadingPalette;
  hat: PartShadingPalette;
  pack: PartShadingPalette;
  shirt: PartShadingPalette;
  boots: PartShadingPalette;
  brass: PartShadingPalette;
}

const INK = PALETTE.espressoInk;

function resolvePalettes(appearance: CharacterAppearance): ResolvedCharacterPalettes {
  return {
    skin: derivePartPalette(appearance.skinTone),
    blush: deriveBlushHex(appearance.skinTone),
    hair: derivePartPalette(appearance.hairColor),
    outfit: derivePartPalette(appearance.outfitColor),
    hat: derivePartPalette(appearance.hatColor),
    pack: derivePartPalette(appearance.packColor),
    shirt: derivePartPalette(0xf7ead3),
    boots: derivePartPalette(0x6e4730),
    brass: derivePartPalette(0xe2b238),
  };
}

/**
 * Bakes a character part or pose scaled uniformly by `FARMER_BASELINE_SCALE`
 * at true 2x HiDPI resolution so strokes remain crisp and proportions lock to 25 x 13 du.
 */
function bakeScaledCharacter(
  renderer: Renderer,
  logicalW: number,
  logicalH: number,
  draw: (g: Graphics) => void,
  offsetX = 0,
  offsetY = 0
): Texture {
  const g = new Graphics();
  draw(g);
  const wrapper = new Container();
  g.position.set(offsetX * HIDPI_SPRITE_SCALE, offsetY * HIDPI_SPRITE_SCALE);
  g.scale.set(
    FARMER_BASELINE_SCALE * HIDPI_SPRITE_SCALE,
    FARMER_BASELINE_SCALE * HIDPI_SPRITE_SCALE
  );
  wrapper.addChild(g);
  const tex = renderer.generateTexture({
    target: wrapper,
    resolution: 1,
    antialias: true,
    frame: new Rectangle(0, 0, logicalW * HIDPI_SPRITE_SCALE, logicalH * HIDPI_SPRITE_SCALE),
  });
  wrapper.destroy({ children: true });
  return tex;
}

// ============================================================================
// MODULAR PART PAINTERS (Socket-Aligned Local Coordinates)
// ============================================================================

function drawBootPart(g: Graphics, view: 'front' | 'side', pal: ResolvedCharacterPalettes): void {
  const b = pal.boots;
  if (view === 'front') {
    g.roundRect(4, 3, 12, 13, 5).fill(b.base).stroke(tier1Stroke(2.0));
    g.roundRect(5.2, 11.4, 9.6, 3.6, 2).fill({ color: b.deepShadow, alpha: 0.55 });
    g.moveTo(6, 12.2).lineTo(14, 12.2).stroke(tier2Stroke(b.strokeInner, 1.0));
    g.moveTo(6.6, 5.8)
      .quadraticCurveTo(9, 4.6, 12.2, 5.1)
      .stroke({ width: 1.4, color: b.highlight, alpha: 0.72, cap: 'round' });
    return;
  }

  // Side profile boot with rounded toe silhouette (eliminates flat angular block toe)
  g.moveTo(5.2, 3.2)
    .lineTo(12.6, 3.2)
    .quadraticCurveTo(13.6, 3.2, 13.6, 5.2)
    .lineTo(13.4, 7.6)
    .bezierCurveTo(16.6, 7.8, 19.6, 9.4, 19.5, 12.6)
    .bezierCurveTo(19.4, 15.2, 17.2, 16.0, 14.4, 16.0)
    .lineTo(6.0, 16.0)
    .quadraticCurveTo(3.6, 16.0, 3.6, 13.2)
    .lineTo(3.6, 5.6)
    .quadraticCurveTo(3.6, 3.2, 5.2, 3.2)
    .closePath()
    .fill(b.base)
    .stroke(tier1Stroke(2.0));

  // Cool lower-sole shadow & stitched welt line
  g.roundRect(4.8, 12.8, 13.4, 2.4, 1.2).fill({ color: b.deepShadow, alpha: 0.55 });
  g.moveTo(5.4, 12.6).lineTo(17.6, 12.6).stroke(tier2Stroke(b.strokeInner, 1.0));
  g.moveTo(11.6, 7.6)
    .quadraticCurveTo(14.4, 8.2, 16.2, 10.2)
    .stroke(tier2Stroke(b.strokeInner, 0.95));
  // Warm top-left vamp highlight
  g.moveTo(5.8, 5.4)
    .quadraticCurveTo(8.4, 4.8, 11.0, 5.2)
    .stroke({ width: 1.3, color: b.highlight, alpha: 0.72, cap: 'round' });
  g.moveTo(13.6, 9.2)
    .quadraticCurveTo(15.6, 9.4, 17.1, 10.8)
    .stroke({ width: 1.2, color: b.highlight, alpha: 0.52, cap: 'round' });
}

function drawArmPart(g: Graphics, view: 'front' | 'side', pal: ResolvedCharacterPalettes): void {
  const s = pal.shirt;
  const sk = pal.skin;
  if (view === 'front') {
    g.roundRect(3, 2, 10, 17, 5).fill(s.base).stroke(tier1Stroke(2.0));
    g.moveTo(5.2, 4.5).lineTo(5.2, 12.5).stroke({ width: 1.5, color: s.highlight, alpha: 0.65, cap: 'round' });
    g.roundRect(8.5, 4, 3.2, 12, 1.6).fill({ color: s.shadow, alpha: 0.32 });
    g.moveTo(4.5, 15).lineTo(11.5, 15).stroke(tier2Stroke(s.strokeInner, 1.0));
    g.circle(8, 20.5, 4.1).fill(sk.base).stroke(tier1Stroke(1.85));
    g.circle(7.1, 19.4, 1.4).fill({ color: sk.highlight, alpha: 0.5 });
    return;
  }

  g.roundRect(3.2, 2, 9.6, 17, 4.8).fill(s.base).stroke(tier1Stroke(2.0));
  g.moveTo(5.2, 4.5).lineTo(5.2, 12.5).stroke({ width: 1.4, color: s.highlight, alpha: 0.62, cap: 'round' });
  g.roundRect(8.2, 4.2, 3.2, 11.8, 1.5).fill({ color: s.shadow, alpha: 0.34 });
  g.moveTo(4.6, 15).lineTo(11.4, 15).stroke(tier2Stroke(s.strokeInner, 1.0));
  g.circle(8.2, 20.5, 4.0).fill(sk.base).stroke(tier1Stroke(1.85));
  g.circle(7.3, 19.4, 1.3).fill({ color: sk.highlight, alpha: 0.48 });
}

function drawTorsoPart(
  g: Graphics,
  view: 'down' | 'up' | 'side',
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes
): void {
  const cx = 24;
  const sh = pal.shirt;
  const out = pal.outfit;
  const isVest = appearance.outfitStyle === 'work_vest';

  if (view === 'down') {
    // Cream pants peek
    g.rect(cx - 10, 29, 20, 6).fill(sh.shadow).stroke(tier2Stroke(sh.strokeInner, 1.0));
    // Under-sweater
    g.roundRect(cx - 15, 7, 30, 23, 8).fill(sh.base).stroke(tier1Stroke(2.1));
    g.moveTo(cx - 11.5, 10)
      .lineTo(cx - 11.5, 22)
      .stroke({ width: 1.6, color: sh.highlight, alpha: 0.55, cap: 'round' });

    if (isVest) {
      // Highland quilted work vest with open lapel V-collar & brass buttons
      g.roundRect(cx - 14.5, 8.5, 29, 22.5, 6.5).fill(out.base).stroke(tier1Stroke(2.1));
      g.roundRect(cx - 13, 25.5, 26, 4.8, 2.4).fill({ color: out.deepShadow, alpha: 0.55 });
      g.rect(cx + 8, 11, 4.5, 17).fill({ color: out.shadow, alpha: 0.42 });
      // Center V-neck shirt reveal
      g.poly([cx - 5.5, 8.5, cx + 5.5, 8.5, cx, 17.5], true)
        .fill(sh.base)
        .stroke(tier2Stroke(out.strokeInner, 1.1));
      g.moveTo(cx, 17.5).lineTo(cx, 30).stroke(tier2Stroke(out.strokeInner, 1.15));
      g.circle(cx - 2.3, 20.5, 1.15).fill(pal.brass.base);
      g.circle(cx - 2.3, 25.0, 1.15).fill(pal.brass.base);
      g.roundRect(cx - 11.5, 20, 6.5, 6.2, 2.2)
        .fill(out.midLight)
        .stroke(tier2Stroke(out.strokeInner, 0.95));
      g.roundRect(cx + 5, 20, 6.5, 6.2, 2.2)
        .fill(out.midLight)
        .stroke(tier2Stroke(out.strokeInner, 0.95));
    } else {
      // Classic Roaster barista apron
      g.roundRect(cx - 14, 12, 28, 21, 6).fill(out.base).stroke(tier1Stroke(2.1));
      g.roundRect(cx - 12, 26, 24, 5, 3).fill(out.deepShadow);
      g.rect(cx + 8, 14, 4, 15).fill({ color: out.shadow, alpha: 0.46 });
      g.moveTo(cx - 11.5, 14.5)
        .lineTo(cx - 11.5, 25.5)
        .stroke({ width: 1.5, color: out.highlight, alpha: 0.48, cap: 'round' });
      g.rect(cx - 10, 7, 4.5, 9).fill(out.base).stroke(tier2Stroke(out.strokeInner, 1.1));
      g.rect(cx + 5.5, 7, 4.5, 9).fill(out.base).stroke(tier2Stroke(out.strokeInner, 1.1));
      g.circle(cx - 7.8, 14, 1.2).fill(pal.brass.base);
      g.circle(cx + 7.8, 14, 1.2).fill(pal.brass.base);
      g.roundRect(cx - 7, 19, 14, 9, 4)
        .fill(out.midLight)
        .stroke(tier2Stroke(out.strokeInner, 1.0));
      g.moveTo(cx, 20).lineTo(cx, 27).stroke(tier2Stroke(out.strokeInner, 0.85));
    }

    // Subtle chin-to-neck/collar contact shadow grounding the head onto the torso
    g.ellipse(cx, 9.6, 8.8, 3.1).fill({ color: INK, alpha: 0.2 });
    return;
  }

  if (view === 'up') {
    g.rect(cx - 10, 29, 20, 6).fill(sh.shadow).stroke(tier2Stroke(sh.strokeInner, 1.0));
    g.roundRect(cx - 15, 7, 30, 23, 8).fill(sh.base).stroke(tier1Stroke(2.1));
    if (isVest) {
      g.roundRect(cx - 14.5, 8.5, 29, 22.5, 6.5).fill(out.base).stroke(tier1Stroke(2.1));
      g.roundRect(cx - 13, 25.5, 26, 4.8, 2.4).fill({ color: out.deepShadow, alpha: 0.55 });
      g.moveTo(cx - 10, 14).lineTo(cx + 10, 14).stroke(tier2Stroke(out.strokeInner, 1.0));
      g.moveTo(cx - 10, 22).lineTo(cx + 10, 22).stroke(tier2Stroke(out.strokeInner, 0.95));
    } else {
      g.roundRect(cx - 14, 16, 28, 17, 6).fill(out.base).stroke(tier1Stroke(2.1));
      g.roundRect(cx - 12, 26, 24, 5, 3).fill(out.deepShadow);
      g.moveTo(cx - 8, 8).lineTo(cx + 7, 20).stroke(tier2Stroke(out.strokeInner, 2.9));
      g.moveTo(cx + 8, 8).lineTo(cx - 7, 20).stroke(tier2Stroke(out.strokeInner, 2.9));
      g.roundRect(cx - 5, 18, 10, 4, 2)
        .fill(out.midLight)
        .stroke(tier2Stroke(out.strokeInner, 0.95));
    }
    // Subtle nape contact shadow beneath head
    g.ellipse(cx, 9.2, 8.2, 2.8).fill({ color: INK, alpha: 0.16 });
    return;
  }

  // Side profile facing right — slimmed natural torso & flush apron/vest (zero rigid shell bulge)
  g.rect(cx - 7.5, 29, 15.5, 6).fill(sh.shadow).stroke(tier2Stroke(sh.strokeInner, 1.0));
  g.roundRect(cx - 10, 7, 20.5, 23, 7.5).fill(sh.base).stroke(tier1Stroke(2.1));
  g.moveTo(cx - 7.5, 10)
    .lineTo(cx - 7.5, 22)
    .stroke({ width: 1.5, color: sh.highlight, alpha: 0.52, cap: 'round' });

  if (isVest) {
    g.roundRect(cx - 9.5, 8.5, 20.0, 22.5, 6.2).fill(out.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 8.2, 25.5, 17.6, 4.6, 2.2).fill({ color: out.deepShadow, alpha: 0.52 });
    g.moveTo(cx + 4.5, 10).lineTo(cx + 4.5, 29.5).stroke(tier2Stroke(out.strokeInner, 1.1));
    g.circle(cx + 6.8, 19.2, 1.1).fill(pal.brass.base);
    g.circle(cx + 6.8, 24.0, 1.1).fill(pal.brass.base);
    g.roundRect(cx - 3.5, 19.5, 6.8, 6.2, 2.2)
      .fill(out.midLight)
      .stroke(tier2Stroke(out.strokeInner, 0.95));
  } else {
    // Slimmed apron front hugging the torso contour cleanly (ends flush at cx + 10.6)
    g.roundRect(cx - 2.6, 12.2, 13.2, 20.8, 4.8).fill(out.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 1.8, 26, 11.6, 4.8, 2.2).fill(out.deepShadow);
    g.moveTo(cx - 0.8, 14.5)
      .lineTo(cx - 0.8, 24.5)
      .stroke({ width: 1.3, color: out.highlight, alpha: 0.45, cap: 'round' });
    g.rect(cx + 1.4, 7.2, 4.2, 8.4).fill(out.base).stroke(tier2Stroke(out.strokeInner, 1.05));
    g.moveTo(cx - 9.2, 19).lineTo(cx - 1.2, 19).stroke(tier2Stroke(out.strokeInner, 1.8));
    g.circle(cx + 3.5, 14.2, 1.1).fill(pal.brass.base);
    g.roundRect(cx + 1.8, 19, 7.2, 7.2, 2.8)
      .fill(out.midLight)
      .stroke(tier2Stroke(out.strokeInner, 0.95));
  }

  // Chin-to-neck/collar contact shadow in side view
  g.ellipse(cx + 1.2, 9.6, 7.2, 2.9).fill({ color: INK, alpha: 0.22 });
}

function drawHeadPart(
  g: Graphics,
  view: 'down' | 'up' | 'side',
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes,
  accessory?: RegularAccessoryKind,
  eyesClosed = false
): void {
  const cx = 22;
  const cy = 18;
  const sk = pal.skin;
  const hasHat = appearance.hatStyle !== 'none';

  if (view === 'down') {
    g.circle(cx - 15.8, cy + 4, 3.6).fill(sk.base).stroke(tier1Stroke(1.9));
    g.circle(cx + 15.8, cy + 4, 3.6).fill(sk.base).stroke(tier1Stroke(1.9));
    g.roundRect(cx - 15.2, cy - 11, 30.4, 24, 11).fill(sk.base).stroke(tier1Stroke(2.2));
    // Subtle top-left warm forehead glow & cool bottom-right jawline shade
    g.ellipse(cx - 6.5, cy - 5.5, 6.2, 3.4).fill({ color: sk.highlight, alpha: 0.44 });
    g.moveTo(cx - 6, cy + 11.4)
      .quadraticCurveTo(cx + 6.5, cy + 12.2, cx + 13.4, cy + 4.2)
      .stroke({ width: 2.3, color: sk.shadow, alpha: 0.34, cap: 'round' });

    if (hasHat) {
      // Soft contact shadow cast by hat brim onto forehead
      g.roundRect(cx - 13.8, cy - 10.6, 27.6, 4.4, 2.2).fill({ color: INK, alpha: 0.16 });
    }

    g.ellipse(cx - 9.2, cy + 6.5, 3.7, 2.3).fill({ color: pal.blush, alpha: 0.72 });
    g.ellipse(cx + 9.2, cy + 6.5, 3.7, 2.3).fill({ color: pal.blush, alpha: 0.72 });
    if (eyesClosed) {
      g.moveTo(cx - 8.2, cy + 2.7)
        .quadraticCurveTo(cx - 6.0, cy + 4.1, cx - 3.8, cy + 2.7)
        .stroke(tier1Stroke(1.65));
      g.moveTo(cx + 3.8, cy + 2.7)
        .quadraticCurveTo(cx + 6.0, cy + 4.1, cx + 8.2, cy + 2.7)
        .stroke(tier1Stroke(1.65));
    } else {
      g.ellipse(cx - 6.0, cy + 2.5, 2.05, 2.75).fill(INK);
      g.ellipse(cx + 6.0, cy + 2.5, 2.05, 2.75).fill(INK);
      g.circle(cx - 6.6, cy + 1.4, 0.75).fill(0xffffff);
      g.circle(cx + 5.4, cy + 1.4, 0.75).fill(0xffffff);
    }
    if (accessory === 'old_roaster_beard') {
      // Round wire-rim spectacles & fluffy silver-white beard (Gideon)
      g.circle(cx - 6.0, cy + 2.5, 4.2).stroke({ width: 1.25, color: 0x5c4738 });
      g.circle(cx + 6.0, cy + 2.5, 4.2).stroke({ width: 1.25, color: 0x5c4738 });
      g.moveTo(cx - 1.8, cy + 2.5).lineTo(cx + 1.8, cy + 2.5).stroke({ width: 1.2, color: 0x5c4738 });
      g.moveTo(cx - 12.2, cy + 6.8)
        .quadraticCurveTo(cx - 11.5, cy + 16.5, cx, cy + 17.5)
        .quadraticCurveTo(cx + 11.5, cy + 16.5, cx + 12.2, cy + 6.8)
        .quadraticCurveTo(cx, cy + 9.8, cx - 12.2, cy + 6.8)
        .closePath()
        .fill(pal.hair.base)
        .stroke(tier1Stroke(1.6));
      g.ellipse(cx - 3.6, cy + 7.6, 4.2, 2.2).fill(pal.hair.highlight).stroke(tier2Stroke(pal.hair.strokeInner, 0.9));
      g.ellipse(cx + 3.6, cy + 7.6, 4.2, 2.2).fill(pal.hair.highlight).stroke(tier2Stroke(pal.hair.strokeInner, 0.9));
    } else {
      g.moveTo(cx - 3.1, cy + 6.2)
        .quadraticCurveTo(cx, cy + 9.3, cx + 3.1, cy + 6.2)
        .stroke(tier1Stroke(1.5));
    }
    return;
  }

  if (view === 'up') {
    g.circle(cx - 15.8, cy + 4, 3.6).fill(sk.base).stroke(tier1Stroke(1.9));
    g.circle(cx + 15.8, cy + 4, 3.6).fill(sk.base).stroke(tier1Stroke(1.9));
    g.roundRect(cx - 15.0, cy - 11, 30.0, 23.5, 11).fill(sk.base).stroke(tier1Stroke(2.1));
    return;
  }

  // Side profile facing right — clean smooth cheek with ZERO protruding outlined nose bump
  g.roundRect(cx - 13.8, cy - 11, 27.8, 24, 11).fill(sk.base).stroke(tier1Stroke(2.2));
  g.ellipse(cx - 3.5, cy - 5.5, 6.2, 3.2).fill({ color: sk.highlight, alpha: 0.42 });
  g.moveTo(cx - 3, cy + 11.4)
    .quadraticCurveTo(cx + 6.5, cy + 12.0, cx + 12.4, cy + 6.0)
    .stroke({ width: 2.2, color: sk.shadow, alpha: 0.34, cap: 'round' });

  if (hasHat) {
    // Subtle hat-brim contact shadow across forehead/temple
    g.roundRect(cx - 12.4, cy - 10.6, 25.0, 4.4, 2.2).fill({ color: INK, alpha: 0.16 });
  }

  // Clean eye, warm blush, and expressive smile carrying the profile silhouette
  g.ellipse(cx + 6.8, cy + 6.4, 3.6, 2.2).fill({ color: pal.blush, alpha: 0.74 });
  if (eyesClosed) {
    g.moveTo(cx + 6.5, cy + 2.5)
      .quadraticCurveTo(cx + 8.6, cy + 3.9, cx + 10.6, cy + 2.5)
      .stroke(tier1Stroke(1.65));
  } else {
    g.ellipse(cx + 8.6, cy + 2.2, 2.0, 2.75).fill(INK);
    g.circle(cx + 9.0, cy + 1.1, 0.75).fill(0xffffff);
  }
  if (accessory === 'old_roaster_beard') {
    g.circle(cx + 8.6, cy + 2.2, 4.0).stroke({ width: 1.25, color: 0x5c4738 });
    g.moveTo(cx + 4.6, cy + 2.2).lineTo(cx - 1.5, cy + 3.2).stroke({ width: 1.1, color: 0x5c4738 });
    g.moveTo(cx + 2.2, cy + 7.2)
      .quadraticCurveTo(cx + 12.8, cy + 7.6, cx + 13.8, cy + 11.8)
      .quadraticCurveTo(cx + 9.2, cy + 17.2, cx + 2.5, cy + 14.8)
      .closePath()
      .fill(pal.hair.base)
      .stroke(tier1Stroke(1.6));
  } else {
    g.moveTo(cx + 8.8, cy + 7.2)
      .quadraticCurveTo(cx + 11.2, cy + 9.1, cx + 12.8, cy + 6.7)
      .stroke(tier1Stroke(1.48));
  }
  // Subtle ear tucked cleanly on side of head
  g.circle(cx - 2.2, cy + 4.4, 3.4).fill(sk.base).stroke(tier1Stroke(1.85));
  g.moveTo(cx - 3.0, cy + 3.4)
    .quadraticCurveTo(cx - 1.6, cy + 4.4, cx - 2.5, cy + 5.6)
    .stroke(tier2Stroke(sk.strokeInner, 0.9));
}

function drawBackHairPart(
  g: Graphics,
  view: 'down' | 'up' | 'side',
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes
): void {
  const cx = 24;
  const cy = 18;
  const h = pal.hair;
  const hasHat = appearance.hatStyle !== 'none';
  const style = appearance.hairStyle;

  if (view === 'down') {
    if (style === 'short_crop') {
      // Compact nape volume peeking cleanly around jawline
      g.roundRect(cx - 16.5, cy - 6, 33, 18, 8).fill(h.shadow).stroke(tier1Stroke(2.0));
      return;
    }
    if (style === 'twin_tails') {
      // Base nape mass + dual side pigtails draping visibly behind both shoulders
      g.roundRect(cx - 16.5, cy - 5, 33, 17, 8).fill(h.base).stroke(tier1Stroke(2.0));
      // Left twin-tail
      g.moveTo(cx - 14.5, cy + 1)
        .bezierCurveTo(cx - 23.5, cy + 4, cx - 24.5, cy + 18, cx - 19.5, cy + 25.5)
        .quadraticCurveTo(cx - 15.0, cy + 26.5, cx - 13.5, cy + 20.5)
        .quadraticCurveTo(cx - 12.5, cy + 12, cx - 13.0, cy + 4)
        .closePath()
        .fill(h.base)
        .stroke(tier1Stroke(2.0));
      // Right twin-tail
      g.moveTo(cx + 14.5, cy + 1)
        .bezierCurveTo(cx + 23.5, cy + 4, cx + 24.5, cy + 18, cx + 19.5, cy + 25.5)
        .quadraticCurveTo(cx + 15.0, cy + 26.5, cx + 13.5, cy + 20.5)
        .quadraticCurveTo(cx + 12.5, cy + 12, cx + 13.0, cy + 4)
        .closePath()
        .fill(h.base)
        .stroke(tier1Stroke(2.0));
      // Hair ties matching outfit accent + strand lines
      g.ellipse(cx - 15.8, cy + 3.8, 3.0, 2.0).fill(pal.outfit.base).stroke(tier2Stroke(pal.outfit.strokeInner, 0.9));
      g.ellipse(cx + 15.8, cy + 3.8, 3.0, 2.0).fill(pal.outfit.base).stroke(tier2Stroke(pal.outfit.strokeInner, 0.9));
      g.moveTo(cx - 18.8, cy + 9).quadraticCurveTo(cx - 20.2, cy + 16, cx - 18.2, cy + 22).stroke(tier2Stroke(h.strokeInner, 1.0));
      g.moveTo(cx + 18.8, cy + 9).quadraticCurveTo(cx + 20.2, cy + 16, cx + 18.2, cy + 22).stroke(tier2Stroke(h.strokeInner, 1.0));
      return;
    }
    // Classic bob draping softly behind shoulders
    g.roundRect(cx - 20, cy - 4, 40, 25, 11.5).fill(h.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 18, cy + 13, 36, 7, 4).fill({ color: h.deepShadow, alpha: 0.45 });
    return;
  }

  if (view === 'up') {
    const crownTop = hasHat ? cy - 8 : cy - 12.5;
    if (style === 'short_crop') {
      g.roundRect(cx - 16.5, crownTop, 33, hasHat ? 20 : 24.5, 10).fill(h.base).stroke(tier1Stroke(2.1));
      g.moveTo(cx - 9, cy + 11).lineTo(cx - 6, cy + 13.5).lineTo(cx - 2, cy + 11.5)
        .lineTo(cx + 2, cy + 14).lineTo(cx + 6, cy + 11.5).lineTo(cx + 10, cy + 13)
        .stroke(tier2Stroke(h.strokeInner, 1.1));
      g.moveTo(cx - 8, cy - 2).quadraticCurveTo(cx, cy - 5, cx + 8, cy - 2)
        .stroke({ width: 1.6, color: h.highlight, alpha: 0.45, cap: 'round' });
      return;
    }
    if (style === 'twin_tails') {
      g.roundRect(cx - 16.5, crownTop, 33, hasHat ? 20 : 24.5, 10).fill(h.base).stroke(tier1Stroke(2.1));
      // Twin-tails parted cleanly outward over shoulders
      g.moveTo(cx - 12.5, cy + 2)
        .bezierCurveTo(cx - 22.5, cy + 4, cx - 23.5, cy + 18, cx - 18.2, cy + 25.5)
        .quadraticCurveTo(cx - 13.5, cy + 26.5, cx - 11.8, cy + 19.5)
        .closePath()
        .fill(h.base)
        .stroke(tier1Stroke(2.0));
      g.moveTo(cx + 12.5, cy + 2)
        .bezierCurveTo(cx + 22.5, cy + 4, cx + 23.5, cy + 18, cx + 18.2, cy + 25.5)
        .quadraticCurveTo(cx + 13.5, cy + 26.5, cx + 11.8, cy + 19.5)
        .closePath()
        .fill(h.base)
        .stroke(tier1Stroke(2.0));
      g.ellipse(cx - 13.6, cy + 4.0, 3.1, 2.1).fill(pal.outfit.base).stroke(tier2Stroke(pal.outfit.strokeInner, 0.9));
      g.ellipse(cx + 13.6, cy + 4.0, 3.1, 2.1).fill(pal.outfit.base).stroke(tier2Stroke(pal.outfit.strokeInner, 0.9));
      g.moveTo(cx, crownTop + 4).lineTo(cx, cy + 11).stroke(tier2Stroke(h.strokeInner, 1.1));
      return;
    }
    // Classic bob full back drape
    g.roundRect(cx - 17.5, crownTop, 35, hasHat ? 24 : 28.5, 11.5).fill(h.base).stroke(tier1Stroke(2.2));
    g.moveTo(cx - 8, cy - 4).quadraticCurveTo(cx - 10, cy + 6, cx - 7, cy + 14).stroke(tier2Stroke(h.strokeInner, 1.1));
    g.moveTo(cx, cy - 5).quadraticCurveTo(cx + 1, cy + 6, cx, cy + 14).stroke(tier2Stroke(h.strokeInner, 1.1));
    g.moveTo(cx + 8, cy - 4).quadraticCurveTo(cx + 10, cy + 6, cx + 7, cy + 14).stroke(tier2Stroke(h.strokeInner, 1.1));
    g.moveTo(cx - 10, cy - 4)
      .quadraticCurveTo(cx, cy - 7, cx + 10, cy - 4)
      .stroke({ width: 1.6, color: h.highlight, alpha: 0.45, cap: 'round' });
    return;
  }

  // Side profile facing right (renders behind head/torso and in front of pack)
  const sideTop = hasHat ? cy - 8 : cy - 12;
  if (style === 'short_crop') {
    g.roundRect(cx - 16.5, sideTop, 17, hasHat ? 21 : 25, 8).fill(h.base).stroke(tier1Stroke(2.0));
    return;
  }
  if (style === 'twin_tails') {
    g.roundRect(cx - 16.2, sideTop, 17, hasHat ? 20 : 24, 8).fill(h.base).stroke(tier1Stroke(2.0));
    // Sweeping ponytail hanging cleanly behind ear & shoulder
    g.moveTo(cx - 11.5, cy + 2)
      .bezierCurveTo(cx - 21.5, cy + 5, cx - 22.8, cy + 18, cx - 17.2, cy + 26.5)
      .quadraticCurveTo(cx - 12.2, cy + 27.0, cx - 10.6, cy + 19.8)
      .quadraticCurveTo(cx - 9.2, cy + 12, cx - 9.8, cy + 4)
      .closePath()
      .fill(h.base)
      .stroke(tier1Stroke(2.0));
    g.ellipse(cx - 12.2, cy + 4.4, 2.8, 2.1).fill(pal.outfit.base).stroke(tier2Stroke(pal.outfit.strokeInner, 0.9));
    g.moveTo(cx - 15.8, cy + 9).quadraticCurveTo(cx - 17.4, cy + 16.5, cx - 15.4, cy + 22.8).stroke(tier2Stroke(h.strokeInner, 1.0));
    return;
  }
  // Classic bob side-back drape
  g.roundRect(cx - 17.5, sideTop, 20, hasHat ? 25 : 29, 9.5).fill(h.base).stroke(tier1Stroke(2.0));
  g.moveTo(cx - 13, cy + 2).quadraticCurveTo(cx - 14.5, cy + 10, cx - 12, cy + 16).stroke(tier2Stroke(h.strokeInner, 1.0));
}

function drawFrontHairPart(
  g: Graphics,
  view: 'down' | 'up' | 'side',
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes
): void {
  const cx = 22;
  const cy = 18;
  const h = pal.hair;
  const hasHat = appearance.hatStyle !== 'none';
  const style = appearance.hairStyle;

  if (view === 'down') {
    const topY = hasHat ? cy - 10.5 : cy - 13.8;
    // Soft shadow cast by bangs onto forehead
    g.moveTo(cx - 14, cy - 0.5)
      .quadraticCurveTo(cx - 5, cy - 1.2, cx, cy - 7.5)
      .quadraticCurveTo(cx + 5, cy - 1.2, cx + 14, cy - 0.5)
      .stroke({ width: 2.2, color: INK, alpha: 0.14, cap: 'round' });

    if (style === 'short_crop') {
      // Feathered cropped fringe
      g.moveTo(cx - 15.5, cy - 2.2)
        .lineTo(cx - 9.5, cy - 5.2)
        .lineTo(cx - 5.5, cy - 1.8)
        .lineTo(cx, cy - 6.8)
        .lineTo(cx + 5.5, cy - 2.0)
        .lineTo(cx + 10.2, cy - 5.0)
        .lineTo(cx + 15.5, cy - 2.2)
        .quadraticCurveTo(cx + 15.8, topY, cx, topY)
        .quadraticCurveTo(cx - 15.8, topY, cx - 15.5, cy - 2.2)
        .closePath()
        .fill(h.base)
        .stroke(tier2Stroke(h.strokeInner, 1.2));
    } else if (style === 'twin_tails') {
      // Center-parted hime bangs + cheek framing wisps
      g.moveTo(cx - 15.6, cy + 4.5)
        .quadraticCurveTo(cx - 14.2, cy - 1, cx - 10.5, cy - 2.2)
        .quadraticCurveTo(cx - 4.5, cy - 1.8, cx, cy - 8.2)
        .quadraticCurveTo(cx + 4.5, cy - 1.8, cx + 10.5, cy - 2.2)
        .quadraticCurveTo(cx + 14.2, cy - 1, cx + 15.6, cy + 4.5)
        .quadraticCurveTo(cx + 16.2, topY, cx, topY)
        .quadraticCurveTo(cx - 16.2, topY, cx - 15.6, cy + 4.5)
        .closePath()
        .fill(h.base)
        .stroke(tier2Stroke(h.strokeInner, 1.2));
    } else {
      // Classic parted barista bob bangs
      g.moveTo(cx - 15.6, cy - 1)
        .quadraticCurveTo(cx - 6, cy - 2, cx, cy - 8.8)
        .quadraticCurveTo(cx + 6, cy - 2, cx + 15.6, cy - 1)
        .quadraticCurveTo(cx + 16.0, topY, cx, topY)
        .quadraticCurveTo(cx - 16.0, topY, cx - 15.6, cy - 1)
        .closePath()
        .fill(h.base)
        .stroke(tier2Stroke(h.strokeInner, 1.25));
    }

    // Subtle sunlit top-left hair sheen (kept beneath hat brim line when hat is worn)
    if (!hasHat) {
      g.moveTo(cx - 9.5, cy - 9.2)
        .quadraticCurveTo(cx - 4.5, cy - 11.4, cx + 1.5, cy - 10.6)
        .stroke({ width: 1.7, color: h.highlight, alpha: 0.56, cap: 'round' });
    }
    return;
  }

  if (view === 'up') {
    // Full sunlit crown cap when hatless; clipped tightly beneath brim when wearing a hat
    if (hasHat) return;
    g.moveTo(cx - 15.8, cy - 4)
      .bezierCurveTo(cx - 15.8, cy - 15.5, cx + 15.8, cy - 15.5, cx + 15.8, cy - 4)
      .quadraticCurveTo(cx, cy - 6.5, cx - 15.8, cy - 4)
      .closePath()
      .fill(h.base)
      .stroke(tier1Stroke(2.0));
    g.moveTo(cx - 9.5, cy - 9.5)
      .quadraticCurveTo(cx - 3.5, cy - 12.2, cx + 3.0, cy - 11.0)
      .stroke({ width: 1.8, color: h.highlight, alpha: 0.54, cap: 'round' });
    return;
  }

  // Side profile facing right: forehead fringe + sideburn lock framing the ear without covering eye
  const topY = hasHat ? cy - 10.5 : cy - 13.8;
  g.moveTo(cx - 14.2, cy + 10.5)
    .quadraticCurveTo(cx - 16.0, cy + 7.5, cx - 15.6, cy - 3.5)
    .quadraticCurveTo(cx - 13.5, topY, cx + 4.5, topY)
    .quadraticCurveTo(cx + 12.5, topY + 0.5, cx + 14.2, cy - 6.5)
    .lineTo(cx + 12.6, cy - 2.8)
    .quadraticCurveTo(cx + 5.0, cy - 4.8, cx + 1.2, cy - 0.8)
    .quadraticCurveTo(cx - 1.5, cy + 4.5, cx - 3.4, cy + 9.2)
    .quadraticCurveTo(cx - 8.5, cy + 12.2, cx - 14.2, cy + 10.5)
    .closePath()
    .fill(h.base)
    .stroke(tier2Stroke(h.strokeInner, 1.2));

  // Re-reveal ear cleanly over hair border
  g.circle(cx - 2.2, cy + 4.4, 3.3).fill(pal.skin.base).stroke(tier1Stroke(1.8));
  g.moveTo(cx - 3.0, cy + 3.4)
    .quadraticCurveTo(cx - 1.6, cy + 4.4, cx - 2.5, cy + 5.6)
    .stroke(tier2Stroke(pal.skin.strokeInner, 0.9));

  if (!hasHat) {
    g.moveTo(cx - 9.0, cy - 9.2)
      .quadraticCurveTo(cx - 2.5, cy - 11.4, cx + 4.0, cy - 10.2)
      .stroke({ width: 1.7, color: h.highlight, alpha: 0.54, cap: 'round' });
  }
}

function drawHatPart(
  g: Graphics,
  view: 'down' | 'up' | 'side',
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes,
  accessory?: RegularAccessoryKind
): void {
  const cx = 23;
  const brimY = 22;
  const ht = pal.hat;
  const band = pal.outfit;

  // Bespoke Regular headwear variants matching the Highland Village cast sheet
  if (accessory === 'baker_beret') {
    // Maren's soft puffed cream baker cap
    g.roundRect(cx - 16, brimY + 3.6, 32, 3, 1.5).fill({ color: INK, alpha: 0.16 });
    g.ellipse(cx, 13.5, 19.5, 10.5).fill(ht.base).stroke(tier1Stroke(2.1));
    g.ellipse(cx - 5, 10.5, 8.5, 4.2).fill({ color: ht.highlight, alpha: 0.65 });
    g.roundRect(cx - 16.5, brimY - 1.5, 33, 6.2, 3).fill(ht.midLight).stroke(tier1Stroke(2.0));
    return;
  }
  if (accessory === 'artist_beret') {
    // Sora's tilted plum artist beret with tiny stem nub
    g.roundRect(cx - 15.5, brimY + 3.6, 31, 2.8, 1.4).fill({ color: INK, alpha: 0.16 });
    const tiltX = view === 'side' ? cx - 2.5 : cx - 1.5;
    g.ellipse(tiltX, 15.2, 19.2, 8.8).fill(ht.base).stroke(tier1Stroke(2.1));
    g.ellipse(tiltX - 5, 12.6, 7.5, 3.2).fill({ color: ht.highlight, alpha: 0.56 });
    g.moveTo(tiltX + 1, 7.2).lineTo(tiltX + 3.5, 4.2).stroke(tier1Stroke(2.2));
    return;
  }
  if (accessory === 'hiker_cap') {
    // Rowan's forest-green trail cap with brim
    g.roundRect(cx - 16, brimY + 3.6, 32, 2.8, 1.4).fill({ color: INK, alpha: 0.16 });
    g.moveTo(cx - 15.5, brimY + 0.5)
      .bezierCurveTo(cx - 15.5, 8.5, cx + 15.5, 8.5, cx + 15.5, brimY + 0.5)
      .closePath()
      .fill(ht.base)
      .stroke(tier1Stroke(2.1));
    if (view === 'side') {
      g.ellipse(cx + 12, brimY + 1.5, 10.5, 3.4).fill(ht.shadow).stroke(tier1Stroke(1.9));
    } else if (view === 'down') {
      g.ellipse(cx, brimY + 2.2, 17.5, 4.0).fill(ht.shadow).stroke(tier1Stroke(1.9));
    }
    return;
  }
  if (accessory === 'supply_braid') {
    // Tamsin's woven forest headband ribbon
    g.roundRect(cx - 15.8, brimY - 1.5, 31.6, 4.5, 2.2).fill(ht.base).stroke(tier1Stroke(1.8));
    return;
  }

  if (appearance.hatStyle === 'none') return;

  if (appearance.hatStyle === 'sun_hat') {
    const brimRx = view === 'side' ? 21.5 : 22.0;
    const brimRy = view === 'side' ? 5.6 : 6.2;
    // Soft brim shadow underneath
    g.ellipse(cx, brimY + 3.8, brimRx * 0.86, brimRy * 0.65).fill({ color: INK, alpha: 0.16 });
    // Wide woven brim
    g.ellipse(cx, brimY + 1.5, brimRx, brimRy).fill(ht.base).stroke(tier1Stroke(2.1));
    g.ellipse(cx - 3.5, brimY + 0.5, brimRx * 0.68, brimRy * 0.52).fill({
      color: ht.highlight,
      alpha: 0.42,
    });
    // Crown dome
    const crownX = view === 'side' ? cx - 1 : cx;
    g.moveTo(crownX - 13.5, brimY + 0.5)
      .bezierCurveTo(crownX - 13.5, 8.5, crownX + 13.5, 8.5, crownX + 13.5, brimY + 0.5)
      .closePath()
      .fill(ht.base)
      .stroke(tier1Stroke(2.1));
    // Warm top-left crown highlight & cool bottom-right crown shade
    g.moveTo(crownX - 9.5, brimY - 3.5)
      .quadraticCurveTo(crownX - 7.5, 11.2, crownX - 1.5, 10.6)
      .stroke({ width: 2.0, color: ht.highlight, alpha: 0.65, cap: 'round' });
    g.moveTo(crownX + 5.5, 11.8)
      .quadraticCurveTo(crownX + 11.2, 14.5, crownX + 11.5, brimY - 1.5)
      .stroke({ width: 2.2, color: ht.shadow, alpha: 0.4, cap: 'round' });
    // Woven ribbon band harmonized with outfit color
    g.roundRect(crownX - 13.6, brimY - 4.2, 27.2, 4.4, 2.0)
      .fill(band.base)
      .stroke(tier2Stroke(band.strokeInner, 1.0));
    if (view === 'up') {
      // Tiny ribbon tails on back of sun hat
      g.moveTo(crownX + 3, brimY - 1.5).lineTo(crownX + 7, brimY + 5.2).stroke(tier2Stroke(band.base, 2.3));
      g.moveTo(crownX + 0.5, brimY - 1.5).lineTo(crownX + 2.5, brimY + 5.8).stroke(tier2Stroke(band.shadow, 2.1));
    }
    return;
  }

  // Knit pom-pom beanie — artifact-free continuous dome + warm top-left highlight + brim contact shadow
  const pomX = view === 'side' ? cx - 5.5 : cx;
  const pomY = view === 'side' ? 7.6 : 7.0;

  // Soft contact shadow directly beneath cuffed brim
  g.roundRect(cx - 16.5, brimY + 4.4, 33, 3.0, 1.5).fill({ color: INK, alpha: 0.18 });

  // Pom-pom
  g.circle(pomX, pomY, 5.6).fill(ht.base).stroke(tier1Stroke(2.05));
  g.circle(pomX - 1.6, pomY - 1.6, 2.2).fill({ color: ht.highlight, alpha: 0.65 });

  // Clean beanie dome seated squarely behind cuff (zero protruding top-left sliver!)
  const domeL = view === 'side' ? cx - 16.2 : cx - 16.8;
  const domeR = view === 'side' ? cx + 15.6 : cx + 16.8;
  g.moveTo(domeL, brimY + 1.0)
    .bezierCurveTo(domeL, 7.6, domeR, 7.6, domeR, brimY + 1.0)
    .closePath()
    .fill(ht.base)
    .stroke(tier1Stroke(2.15));

  // Soft warm top-left highlight crescent inside dome (replaces stray gray/white clipping sliver)
  g.moveTo(domeL + 5.2, brimY - 2.6)
    .quadraticCurveTo(domeL + 6.4, 11.4, (domeL + domeR) * 0.5 - 1.5, 10.6)
    .stroke({ width: 2.1, color: ht.highlight, alpha: 0.68, cap: 'round' });
  // Subtle cool bottom-right dome shade
  g.moveTo((domeL + domeR) * 0.5 + 5.5, 11.6)
    .quadraticCurveTo(domeR - 2.2, 14.5, domeR - 2.4, brimY - 1.5)
    .stroke({ width: 2.2, color: ht.shadow, alpha: 0.36, cap: 'round' });

  // Knit ribs in derived strokeInner
  const ribCenter = view === 'side' ? cx - 0.3 : cx;
  g.moveTo(ribCenter - 7.8, 12.2)
    .quadraticCurveTo(ribCenter - 9.6, 16.8, ribCenter - 9.6, brimY)
    .stroke(tier2Stroke(ht.strokeInner, 1.0));
  g.moveTo(ribCenter, 11.2)
    .lineTo(ribCenter, brimY)
    .stroke(tier2Stroke(ht.strokeInner, 1.0));
  g.moveTo(ribCenter + 7.8, 12.2)
    .quadraticCurveTo(ribCenter + 9.6, 16.8, ribCenter + 9.6, brimY)
    .stroke(tier2Stroke(ht.strokeInner, 1.0));

  // Folded ribbed cuff brim
  const cuffW = view === 'side' ? 34.4 : 36.4;
  g.roundRect(cx - cuffW * 0.5, brimY - 1.4, cuffW, 7.2, 3.6)
    .fill(ht.midLight)
    .stroke(tier1Stroke(2.1));
  g.roundRect(cx - cuffW * 0.5 + 2.2, brimY + 3.0, cuffW - 4.4, 2.0, 1.0).fill({
    color: ht.shadow,
    alpha: 0.35,
  });
  if (view === 'up') {
    for (let ox = -12; ox <= 12; ox += 6) {
      g.moveTo(cx + ox, brimY + 0.4)
        .lineTo(cx + ox, brimY + 4.8)
        .stroke(tier2Stroke(ht.strokeInner, 0.9));
    }
  } else {
    g.moveTo(cx - cuffW * 0.36, brimY + 2.2)
      .lineTo(cx + cuffW * 0.36, brimY + 2.2)
      .stroke(tier2Stroke(ht.strokeInner, 0.95));
  }
}

function drawPackPart(
  g: Graphics,
  view: 'down' | 'up' | 'side',
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes
): void {
  if (appearance.packStyle === 'none') return;

  const cx = 24;
  const p = pal.pack;
  const strap = pal.boots;

  if (view === 'down') {
    // Subtle outer silhouette peek of the field backpack behind shoulders
    g.roundRect(cx - 17.2, 11.5, 4.4, 14.5, 2.2).fill(p.shadow).stroke(tier1Stroke(1.8));
    g.roundRect(cx + 12.8, 11.5, 4.4, 14.5, 2.2).fill(p.shadow).stroke(tier1Stroke(1.8));
    return;
  }

  if (view === 'up') {
    // Full backpack centered across back (renders above backHair in up view)
    g.roundRect(cx - 11.5, 9.5, 23, 18.5, 6).fill(p.base).stroke(tier1Stroke(2.05));
    g.roundRect(cx - 10.2, 22.8, 20.4, 4.2, 2.2).fill({ color: p.deepShadow, alpha: 0.42 });
    g.roundRect(cx - 10.5, 9.5, 21, 9.2, 4.8)
      .fill(p.shadow)
      .stroke(tier2Stroke(p.strokeInner, 1.05));
    g.moveTo(cx - 8.2, 11.6)
      .lineTo(cx + 5.5, 11.6)
      .stroke({ width: 1.5, color: p.highlight, alpha: 0.52, cap: 'round' });
    // Vertical leather straps & brass buckle
    g.rect(cx - 6.6, 12.2, 3.0, 11.2).fill(strap.base).stroke(tier2Stroke(strap.strokeInner, 0.85));
    g.rect(cx + 3.6, 12.2, 3.0, 11.2).fill(strap.base).stroke(tier2Stroke(strap.strokeInner, 0.85));
    g.roundRect(cx - 2.3, 16.6, 4.6, 3.6, 1.1)
      .fill(pal.brass.base)
      .stroke(tier2Stroke(pal.brass.strokeInner, 0.85));
    return;
  }

  // Side profile facing right: slung leather pack behind torso & backHair
  g.roundRect(cx - 17.8, 10.2, 11.4, 17.2, 4.8).fill(p.base).stroke(tier1Stroke(2.0));
  g.roundRect(cx - 17.2, 10.2, 10.2, 7.6, 3.8)
    .fill(p.shadow)
    .stroke(tier2Stroke(p.strokeInner, 1.0));
  g.moveTo(cx - 15.6, 12.0)
    .lineTo(cx - 10.4, 12.0)
    .stroke({ width: 1.4, color: p.highlight, alpha: 0.52, cap: 'round' });
  g.rect(cx - 13.8, 14.8, 3.0, 6.2).fill(strap.base).stroke(tier2Stroke(strap.strokeInner, 0.85));
  g.roundRect(cx - 13.6, 17.2, 2.6, 2.4, 0.8).fill(pal.brass.base);
}

// ============================================================================
// FULL-BODY ACTION & ICON POSES (Derived from Active CharacterAppearance)
// ============================================================================

function drawFarmerFullPose(
  g: Graphics,
  pose: 'idle' | 'walk_a' | 'walk_b' | 'water' | 'hoe',
  localW: number,
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes
): void {
  const cx = localW * 0.5;
  const footY = 91; // * 1.28 = 116.5 inside 120px canvas -> feet anchored near bottom
  const oy = 9;
  const hairSway = pose === 'walk_a' ? -2 : pose === 'walk_b' ? 2 : pose === 'hoe' ? -3 : 0;
  const sh = pal.shirt;
  const sk = pal.skin;
  const b = pal.boots;
  const out = pal.outfit;
  const h = pal.hair;
  const isVest = appearance.outfitStyle === 'work_vest';

  // Back hair layer
  if (appearance.hairStyle === 'twin_tails') {
    g.roundRect(cx - 16.5 + hairSway * 0.4, oy + 34, 33, 22, 10).fill(h.base).stroke(tier1Stroke(2.0));
    g.moveTo(cx - 15 + hairSway * 0.5, oy + 39)
      .bezierCurveTo(cx - 24, oy + 42, cx - 25, oy + 56, cx - 20, oy + 64)
      .quadraticCurveTo(cx - 15, oy + 65, cx - 13.5, oy + 58)
      .closePath()
      .fill(h.base)
      .stroke(tier1Stroke(2.0));
    g.moveTo(cx + 15 + hairSway * 0.5, oy + 39)
      .bezierCurveTo(cx + 24, oy + 42, cx + 25, oy + 56, cx + 20, oy + 64)
      .quadraticCurveTo(cx + 15, oy + 65, cx + 13.5, oy + 58)
      .closePath()
      .fill(h.base)
      .stroke(tier1Stroke(2.0));
  } else if (appearance.hairStyle === 'short_crop') {
    g.roundRect(cx - 17 + hairSway * 0.3, oy + 33, 34, 20, 9).fill(h.shadow).stroke(tier1Stroke(2.0));
  } else {
    g.roundRect(cx - 20.5 + hairSway * 0.5, oy + 34, 41, 29, 13.5)
      .fill(h.base)
      .stroke(tier1Stroke(2.15));
  }

  // Optional pack shoulder peek
  if (appearance.packStyle !== 'none') {
    g.roundRect(cx - 17.4, oy + 52, 4.4, 14, 2.2).fill(pal.pack.shadow).stroke(tier1Stroke(1.8));
    g.roundRect(cx + 13.0, oy + 52, 4.4, 14, 2.2).fill(pal.pack.shadow).stroke(tier1Stroke(1.8));
  }

  // Boots
  if (pose === 'walk_a') {
    g.roundRect(cx - 14, footY - 12, 11, 13, 5).fill(b.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 3, footY - 15, 13, 12, 5).fill(b.shadow).stroke(tier1Stroke(2.1));
  } else if (pose === 'walk_b') {
    g.roundRect(cx - 15, footY - 15, 13, 12, 5).fill(b.shadow).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 3, footY - 12, 11, 13, 5).fill(b.base).stroke(tier1Stroke(2.1));
  } else if (pose === 'hoe') {
    g.roundRect(cx - 16, footY - 12, 12, 13, 5).fill(b.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 4, footY - 12, 12, 13, 5).fill(b.base).stroke(tier1Stroke(2.1));
  } else {
    g.roundRect(cx - 13, footY - 12, 11, 13, 5).fill(b.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 2, footY - 12, 11, 13, 5).fill(b.base).stroke(tier1Stroke(2.1));
  }

  // Pants peek
  g.rect(cx - 11, footY - 16, 22, 6).fill(sh.shadow).stroke(tier2Stroke(sh.strokeInner, 1.1));

  // Sleeves & hands
  if (pose === 'idle') {
    g.roundRect(cx - 23, oy + 49, 10, 18, 5).fill(sh.base).stroke(tier1Stroke(2.1));
    g.circle(cx - 18, oy + 68, 4.2).fill(sk.base).stroke(tier1Stroke(1.9));
    g.roundRect(cx + 13, oy + 49, 10, 18, 5).fill(sh.base).stroke(tier1Stroke(2.1));
    g.circle(cx + 18, oy + 68, 4.2).fill(sk.base).stroke(tier1Stroke(1.9));
  } else if (pose === 'walk_a' || pose === 'walk_b') {
    const dir = pose === 'walk_a' ? 1 : -1;
    g.moveTo(cx - 16, oy + 51)
      .lineTo(cx - 24, oy + 62 + dir * 3)
      .lineTo(cx - 17, oy + 66 + dir * 3)
      .lineTo(cx - 11, oy + 56)
      .closePath()
      .fill(sh.base)
      .stroke(tier1Stroke(2.1));
    g.circle(cx - 21, oy + 65 + dir * 3, 4.2).fill(sk.base).stroke(tier1Stroke(1.9));

    g.moveTo(cx + 16, oy + 51)
      .lineTo(cx + 24, oy + 62 - dir * 3)
      .lineTo(cx + 17, oy + 66 - dir * 3)
      .lineTo(cx + 11, oy + 56)
      .closePath()
      .fill(sh.base)
      .stroke(tier1Stroke(2.1));
    g.circle(cx + 21, oy + 65 - dir * 3, 4.2).fill(sk.base).stroke(tier1Stroke(1.9));
  } else {
    g.roundRect(cx - 20, oy + 49, 11, 16, 5).fill(sh.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 9, oy + 49, 11, 16, 5).fill(sh.base).stroke(tier1Stroke(2.1));
  }

  // Sweater & outfit (apron or work vest)
  g.roundRect(cx - 15, oy + 48, 30, 23, 8).fill(sh.base).stroke(tier1Stroke(2.1));
  if (isVest) {
    g.roundRect(cx - 14.5, oy + 49.5, 29, 22.5, 6.5).fill(out.base).stroke(tier1Stroke(2.1));
    g.poly([cx - 5.5, oy + 49.5, cx + 5.5, oy + 49.5, cx, oy + 58.5], true)
      .fill(sh.base)
      .stroke(tier2Stroke(out.strokeInner, 1.1));
    g.moveTo(cx, oy + 58.5).lineTo(cx, oy + 71).stroke(tier2Stroke(out.strokeInner, 1.1));
  } else {
    g.roundRect(cx - 14, oy + 53, 28, 21, 6).fill(out.base).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 12, oy + 67, 24, 5, 3).fill(out.deepShadow);
    g.rect(cx + 8, oy + 55, 4, 15).fill({ color: out.shadow, alpha: 0.45 });
    g.rect(cx - 10, oy + 48, 4.5, 9).fill(out.base).stroke(tier2Stroke(out.strokeInner, 1.15));
    g.rect(cx + 5.5, oy + 48, 4.5, 9).fill(out.base).stroke(tier2Stroke(out.strokeInner, 1.15));
    g.circle(cx - 7.8, oy + 55, 1.2).fill(pal.brass.base);
    g.circle(cx + 7.8, oy + 55, 1.2).fill(pal.brass.base);
    g.roundRect(cx - 7, oy + 60, 14, 9, 4)
      .fill(out.midLight)
      .stroke(tier2Stroke(out.strokeInner, 1.05));
    g.moveTo(cx, oy + 61).lineTo(cx, oy + 68).stroke(tier2Stroke(out.strokeInner, 0.85));
  }
  // Chin contact shadow onto collar
  g.ellipse(cx, oy + 50.6, 8.8, 3.0).fill({ color: INK, alpha: 0.2 });

  const headX = pose === 'hoe' ? cx + 1 : cx;
  const headY = oy + (pose === 'hoe' ? 37 : 36);
  const hasHat = appearance.hatStyle !== 'none';

  // Ears & chibi face
  g.circle(headX - 15.8, headY + 4, 3.6).fill(sk.base).stroke(tier1Stroke(1.9));
  g.circle(headX + 15.8, headY + 4, 3.6).fill(sk.base).stroke(tier1Stroke(1.9));
  g.roundRect(headX - 15.2, headY - 11, 30.4, 24, 11).fill(sk.base).stroke(tier1Stroke(2.2));
  if (hasHat) {
    g.roundRect(headX - 13.8, headY - 10.6, 27.6, 4.4, 2.2).fill({ color: INK, alpha: 0.16 });
  }
  g.ellipse(headX - 9.2, headY + 6.5, 3.7, 2.3).fill({ color: pal.blush, alpha: 0.72 });
  g.ellipse(headX + 9.2, headY + 6.5, 3.7, 2.3).fill({ color: pal.blush, alpha: 0.72 });
  g.ellipse(headX - 6.0, headY + 2.5, 2.05, 2.75).fill(INK);
  g.ellipse(headX + 6.0, headY + 2.5, 2.05, 2.75).fill(INK);
  g.circle(headX - 6.6, headY + 1.4, 0.75).fill(0xffffff);
  g.circle(headX + 5.4, headY + 1.4, 0.75).fill(0xffffff);

  if (pose === 'hoe') {
    g.moveTo(headX - 9.5, headY - 2.2).lineTo(headX - 3.8, headY - 0.5).stroke(tier1Stroke(1.6));
    g.moveTo(headX + 9.5, headY - 2.2).lineTo(headX + 3.8, headY - 0.5).stroke(tier1Stroke(1.6));
  }
  g.moveTo(headX - 3.1, headY + 6.2)
    .quadraticCurveTo(headX, headY + 9.3, headX + 3.1, headY + 6.2)
    .stroke(tier1Stroke(1.5));

  // Front hair bangs derived from style
  const topY = hasHat ? headY - 10.5 : headY - 13.8;
  g.moveTo(headX - 15.6, headY - 1)
    .quadraticCurveTo(headX - 6, headY - 2, headX, headY - 8.8)
    .quadraticCurveTo(headX + 6, headY - 2, headX + 15.6, headY - 1)
    .quadraticCurveTo(headX + 16.0, topY, headX, topY)
    .quadraticCurveTo(headX - 16.0, topY, headX - 15.6, headY - 1)
    .closePath()
    .fill(h.base)
    .stroke(tier2Stroke(h.strokeInner, 1.25));

  // Hat matching active appearance.hatStyle & hatColor
  if (appearance.hatStyle === 'beanie') {
    const ht = pal.hat;
    g.circle(headX, headY - 26.8, 5.6).fill(ht.base).stroke(tier1Stroke(2.05));
    g.moveTo(headX - 16.8, headY - 10.8)
      .bezierCurveTo(headX - 16.8, headY - 26.2, headX + 16.8, headY - 26.2, headX + 16.8, headY - 10.8)
      .closePath()
      .fill(ht.base)
      .stroke(tier1Stroke(2.15));
    g.moveTo(headX - 11.4, headY - 14.4)
      .quadraticCurveTo(headX - 9.8, headY - 22.0, headX - 1.5, headY - 22.4)
      .stroke({ width: 2.0, color: ht.highlight, alpha: 0.68, cap: 'round' });
    g.moveTo(headX - 7.8, headY - 21.0)
      .quadraticCurveTo(headX - 9.6, headY - 16.2, headX - 9.6, headY - 11.2)
      .stroke(tier2Stroke(ht.strokeInner, 1.0));
    g.moveTo(headX, headY - 22.0).lineTo(headX, headY - 11.2).stroke(tier2Stroke(ht.strokeInner, 1.0));
    g.moveTo(headX + 7.8, headY - 21.0)
      .quadraticCurveTo(headX + 9.6, headY - 16.2, headX + 9.6, headY - 11.2)
      .stroke(tier2Stroke(ht.strokeInner, 1.0));
    g.roundRect(headX - 18.2, headY - 13.0, 36.4, 7.2, 3.6)
      .fill(ht.midLight)
      .stroke(tier1Stroke(2.1));
    g.moveTo(headX - 13.2, headY - 9.4)
      .lineTo(headX + 13.2, headY - 9.4)
      .stroke(tier2Stroke(ht.strokeInner, 0.95));
  } else if (appearance.hatStyle === 'sun_hat') {
    const ht = pal.hat;
    g.ellipse(headX, headY - 10.5, 22.0, 6.0).fill(ht.base).stroke(tier1Stroke(2.1));
    g.moveTo(headX - 13.5, headY - 11.2)
      .bezierCurveTo(headX - 13.5, headY - 24.5, headX + 13.5, headY - 24.5, headX + 13.5, headY - 11.2)
      .closePath()
      .fill(ht.base)
      .stroke(tier1Stroke(2.1));
    g.roundRect(headX - 13.6, headY - 15.8, 27.2, 4.4, 2.0)
      .fill(out.base)
      .stroke(tier2Stroke(out.strokeInner, 1.0));
  }

  // Tool props for watering & hoeing poses
  if (pose === 'water') {
    const canX = cx + 6;
    const canY = oy + 63;
    const canPal = derivePartPalette(PALETTE.terracotta);
    g.circle(canX - 4, canY - 3, 7).stroke(tier1Stroke(2.0));
    g.moveTo(canX + 6, canY + 2)
      .lineTo(canX + 20, canY - 4)
      .lineTo(canX + 21, canY)
      .lineTo(canX + 7, canY + 7)
      .closePath()
      .fill(canPal.base)
      .stroke(tier1Stroke(1.9));
    g.ellipse(canX + 21, canY - 2, 2.8, 4.5).fill(canPal.shadow).stroke(tier1Stroke(1.75));
    g.roundRect(canX - 9, canY - 6, 17, 15, 5).fill(canPal.base).stroke(tier1Stroke(2.0));
    g.ellipse(canX - 1, canY - 5, 5.5, 2.5)
      .fill(canPal.deepShadow)
      .stroke(tier2Stroke(canPal.strokeInner, 1.0));
    g.circle(canX - 8, canY - 4, 4).fill(sk.base).stroke(tier1Stroke(1.85));
    g.circle(canX + 5, canY - 6, 3.8).fill(sk.base).stroke(tier1Stroke(1.85));
    g.ellipse(canX + 27, canY + 3, 2, 3.4)
      .fill(PALETTE.waterLight)
      .stroke(tier2Stroke(PALETTE.waterDeep, 1.0));
    g.ellipse(canX + 31, canY + 9, 2, 3.4)
      .fill(PALETTE.waterMid)
      .stroke(tier2Stroke(PALETTE.waterDeep, 1.0));
    g.ellipse(canX + 25, canY + 12, 1.8, 3)
      .fill(PALETTE.waterLight)
      .stroke(tier2Stroke(PALETTE.waterDeep, 1.0));
  }

  if (pose === 'hoe') {
    const steel = derivePartPalette(0x889199);
    g.moveTo(cx - 18, oy + 53).lineTo(cx + 27, oy + 70).stroke({ width: 5.4, color: INK, cap: 'round' });
    g.moveTo(cx - 18, oy + 53)
      .lineTo(cx + 27, oy + 70)
      .stroke({ width: 3.1, color: PALETTE.woodMid, cap: 'round' });
    g.poly([cx + 22, oy + 68, cx + 31, oy + 69, cx + 27, oy + 83, cx + 17, oy + 80], true)
      .fill(steel.base)
      .stroke(tier1Stroke(2.0));
    g.poly([cx + 23, oy + 70, cx + 29, oy + 71, cx + 26, oy + 78, cx + 20, oy + 76], true).fill(
      steel.highlight
    );
    g.circle(cx - 1, oy + 59, 4.2).fill(sk.base).stroke(tier1Stroke(1.85));
    g.circle(cx + 12, oy + 64, 4.2).fill(sk.base).stroke(tier1Stroke(1.85));
  }
}

function compileCharacterPartSet(
  renderer: Renderer,
  appearance: CharacterAppearance,
  pal: ResolvedCharacterPalettes,
  accessory?: RegularAccessoryKind
): CharacterPartTextures {
  const s = FARMER_BASELINE_SCALE;
  return {
    farmer_part_boot_front: bakeScaledCharacter(renderer, Math.ceil(20 * s), Math.ceil(18 * s), (g) =>
      drawBootPart(g, 'front', pal)
    ),
    farmer_part_boot_side: bakeScaledCharacter(renderer, Math.ceil(22 * s), Math.ceil(18 * s), (g) =>
      drawBootPart(g, 'side', pal)
    ),
    farmer_part_arm_front: bakeScaledCharacter(renderer, Math.ceil(16 * s), Math.ceil(26 * s), (g) =>
      drawArmPart(g, 'front', pal)
    ),
    farmer_part_arm_side: bakeScaledCharacter(renderer, Math.ceil(16 * s), Math.ceil(26 * s), (g) =>
      drawArmPart(g, 'side', pal)
    ),
    farmer_part_torso_down: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawTorsoPart(g, 'down', appearance, pal)
    ),
    farmer_part_torso_up: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawTorsoPart(g, 'up', appearance, pal)
    ),
    farmer_part_torso_side: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawTorsoPart(g, 'side', appearance, pal)
    ),
    farmer_part_head_down: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawHeadPart(g, 'down', appearance, pal, accessory)
    ),
    farmer_part_head_up: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawHeadPart(g, 'up', appearance, pal, accessory)
    ),
    farmer_part_head_side: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawHeadPart(g, 'side', appearance, pal, accessory)
    ),
    farmer_part_head_blink_down: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawHeadPart(g, 'down', appearance, pal, accessory, true)
    ),
    farmer_part_head_blink_side: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawHeadPart(g, 'side', appearance, pal, accessory, true)
    ),
    farmer_part_back_hair_down: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(48 * s), (g) =>
      drawBackHairPart(g, 'down', appearance, pal)
    ),
    farmer_part_back_hair_up: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(48 * s), (g) =>
      drawBackHairPart(g, 'up', appearance, pal)
    ),
    farmer_part_back_hair_side: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(48 * s), (g) =>
      drawBackHairPart(g, 'side', appearance, pal)
    ),
    farmer_part_front_hair_down: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawFrontHairPart(g, 'down', appearance, pal)
    ),
    farmer_part_front_hair_up: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawFrontHairPart(g, 'up', appearance, pal)
    ),
    farmer_part_front_hair_side: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawFrontHairPart(g, 'side', appearance, pal)
    ),
    farmer_part_hat_down: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(32 * s), (g) =>
      drawHatPart(g, 'down', appearance, pal, accessory)
    ),
    farmer_part_hat_up: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(32 * s), (g) =>
      drawHatPart(g, 'up', appearance, pal, accessory)
    ),
    farmer_part_hat_side: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(32 * s), (g) =>
      drawHatPart(g, 'side', appearance, pal, accessory)
    ),
    farmer_part_pack_down: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawPackPart(g, 'down', appearance, pal)
    ),
    farmer_part_pack_up: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawPackPart(g, 'up', appearance, pal)
    ),
    farmer_part_pack_side: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawPackPart(g, 'side', appearance, pal)
    ),
  };
}

export function compileCharactersCategory(
  renderer: Renderer,
  rawAppearance?: Partial<CharacterAppearance>
): CharacterTextures {
  const appearance = rawAppearance
    ? sanitizeCharacterAppearance({ ...DEFAULT_CHARACTER_APPEARANCE, ...rawAppearance })
    : sanitizeCharacterAppearance(DEFAULT_CHARACTER_APPEARANCE);
  const pal = resolvePalettes(appearance);

  const fullW = du(ASSET_SCALE_SPECS.farmer.canvasWidthDu); // 72
  const fullH = du(ASSET_SCALE_SPECS.farmer.canvasHeightDu); // 120
  const actW = du(ASSET_SCALE_SPECS.farmer_action.canvasWidthDu); // 112
  const actH = du(ASSET_SCALE_SPECS.farmer_action.canvasHeightDu); // 120

  const localFullW = fullW / FARMER_BASELINE_SCALE;
  const localActW = actW / FARMER_BASELINE_SCALE;

  return {
    farmer_idle: bakeScaledCharacter(renderer, fullW, fullH, (g) =>
      drawFarmerFullPose(g, 'idle', localFullW, appearance, pal)
    ),
    farmer_walk: bakeScaledCharacter(renderer, fullW, fullH, (g) =>
      drawFarmerFullPose(g, 'walk_a', localFullW, appearance, pal)
    ),
    farmer_walk_alt: bakeScaledCharacter(renderer, fullW, fullH, (g) =>
      drawFarmerFullPose(g, 'walk_b', localFullW, appearance, pal)
    ),
    farmer_water: bakeScaledCharacter(renderer, actW, actH, (g) =>
      drawFarmerFullPose(g, 'water', localActW, appearance, pal)
    ),
    farmer_hoe: bakeScaledCharacter(renderer, actW, actH, (g) =>
      drawFarmerFullPose(g, 'hoe', localActW, appearance, pal)
    ),
    ...compileCharacterPartSet(renderer, appearance, pal),
  };
}

/** Compiles 2× HiDPI directional modular socket part sets for all 5 Highland Village regulars. */
export function compileRegularsTextures(renderer: Renderer): RegularTexturesMap {
  const out = {} as RegularTexturesMap;
  for (const id of REGULAR_IDS) {
    const def = REGULARS_CATALOG[id];
    const appearance = sanitizeCharacterAppearance(def.appearance);
    const pal = resolvePalettes(appearance);
    out[id] = compileCharacterPartSet(renderer, appearance, pal, def.accessory);
  }
  return out;
}
