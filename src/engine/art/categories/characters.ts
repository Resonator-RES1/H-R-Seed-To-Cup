/**
 * Category Compiler: Characters (Universal World Yardstick).
 * Anchors the Farmer at `25 du` tall (`100 px`) x `13 du` wide (`52 px`) on the 16x16 grid.
 * Compiles directional rig parts (`down`, `up`, `side`) and matching full-body action poses
 * (`farmer_water`, `farmer_hoe`) at 2x HiDPI with two-tier espresso/tinted strokes.
 */

import { Container, Graphics, Rectangle, Renderer, Texture } from 'pixi.js';
import { HIDPI_SPRITE_SCALE } from '../../coords';
import { PALETTE, du } from '../../worldConfig';
import { tier1Stroke, tier2Stroke } from '../primitives';
import { ASSET_SCALE_SPECS, CHARACTER_HEIGHT_DU } from '../scaleBudget';

/**
 * Exact proportional scale multiplier mapping the legacy 19.5 du Farmer artwork
 * cleanly onto the canonical 25 du x 13 du (`100 x 52` world px) character baseline.
 */
export const FARMER_BASELINE_SCALE = CHARACTER_HEIGHT_DU / 19.53125; // 1.28 exact

export interface CharacterTextures {
  farmer_idle: Texture;
  farmer_walk: Texture;
  farmer_walk_alt: Texture;
  farmer_water: Texture;
  farmer_hoe: Texture;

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
  farmer_part_hat_down: Texture;
  farmer_part_hat_up: Texture;
  farmer_part_hat_side: Texture;
}

const INK = PALETTE.espressoInk;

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

/** Full-body Farmer poses (idle/walk/water/hoe) drawn in local 19.5 du coords and baked at 25 x 13 du. */
function drawFarmerFullPose(
  g: Graphics,
  pose: 'idle' | 'walk_a' | 'walk_b' | 'water' | 'hoe',
  localW: number
): void {
  const cx = localW * 0.5;
  const footY = 91; // * 1.28 = 116.5 inside 120px canvas -> feet anchored near bottom
  const oy = 9; // top of pom-pom sits at y = 9 + 36 - 27 - 5.8 = 12.2 -> total height = 78.8 * 1.28 = 100.8 px (~25 du!)

  const hairSway = pose === 'walk_a' ? -2 : pose === 'walk_b' ? 2 : pose === 'hoe' ? -3 : 0;
  g.roundRect(cx - 21 + hairSway * 0.5, oy + 34, 42, 30, 14)
    .fill(0x5c3a29)
    .stroke(tier1Stroke(2.2));

  // Boots
  if (pose === 'walk_a') {
    g.roundRect(cx - 14, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 3, footY - 15, 13, 12, 5).fill(0x5c3a26).stroke(tier1Stroke(2.1));
  } else if (pose === 'walk_b') {
    g.roundRect(cx - 15, footY - 15, 13, 12, 5).fill(0x5c3a26).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 3, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.1));
  } else if (pose === 'hoe') {
    g.roundRect(cx - 16, footY - 12, 12, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 4, footY - 12, 12, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.1));
  } else {
    g.roundRect(cx - 13, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 2, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.1));
  }

  // Cream pants peek
  g.rect(cx - 11, footY - 16, 22, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.1));

  // Sleeves & hands
  if (pose === 'idle') {
    g.roundRect(cx - 23, oy + 49, 10, 18, 5).fill(0xf7ead3).stroke(tier1Stroke(2.1));
    g.circle(cx - 18, oy + 68, 4.2).fill(0xfce0c5).stroke(tier1Stroke(1.9));
    g.roundRect(cx + 13, oy + 49, 10, 18, 5).fill(0xf7ead3).stroke(tier1Stroke(2.1));
    g.circle(cx + 18, oy + 68, 4.2).fill(0xfce0c5).stroke(tier1Stroke(1.9));
  } else if (pose === 'walk_a' || pose === 'walk_b') {
    const dir = pose === 'walk_a' ? 1 : -1;
    g.moveTo(cx - 16, oy + 51)
      .lineTo(cx - 24, oy + 62 + dir * 3)
      .lineTo(cx - 17, oy + 66 + dir * 3)
      .lineTo(cx - 11, oy + 56)
      .closePath()
      .fill(0xf7ead3)
      .stroke(tier1Stroke(2.1));
    g.circle(cx - 21, oy + 65 + dir * 3, 4.2).fill(0xfce0c5).stroke(tier1Stroke(1.9));

    g.moveTo(cx + 16, oy + 51)
      .lineTo(cx + 24, oy + 62 - dir * 3)
      .lineTo(cx + 17, oy + 66 - dir * 3)
      .lineTo(cx + 11, oy + 56)
      .closePath()
      .fill(0xf7ead3)
      .stroke(tier1Stroke(2.1));
    g.circle(cx + 21, oy + 65 - dir * 3, 4.2).fill(0xfce0c5).stroke(tier1Stroke(1.9));
  } else {
    g.roundRect(cx - 20, oy + 49, 11, 16, 5).fill(0xf7ead3).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 9, oy + 49, 11, 16, 5).fill(0xf7ead3).stroke(tier1Stroke(2.1));
  }

  // Sweater & terracotta barista apron
  g.roundRect(cx - 15, oy + 48, 30, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.1));
  g.roundRect(cx - 14, oy + 53, 28, 21, 6).fill(PALETTE.terracotta).stroke(tier1Stroke(2.1));
  g.roundRect(cx - 12, oy + 67, 24, 5, 3).fill(PALETTE.terracottaDark);
  g.rect(cx + 8, oy + 55, 4, 15).fill({ color: PALETTE.terracottaDark, alpha: 0.45 });
  g.rect(cx - 10, oy + 48, 4.5, 9).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.15));
  g.rect(cx + 5.5, oy + 48, 4.5, 9).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.15));
  g.circle(cx - 7.8, oy + 55, 1.2).fill(0x7c2b12);
  g.circle(cx + 7.8, oy + 55, 1.2).fill(0x7c2b12);
  g.roundRect(cx - 7, oy + 60, 14, 9, 4).fill(0xd05b36).stroke(tier2Stroke(0x883015, 1.05));
  g.moveTo(cx, oy + 61).lineTo(cx, oy + 68).stroke(tier2Stroke(0x9b3a1b, 0.85));

  const headX = pose === 'hoe' ? cx + 1 : cx;
  const headY = oy + (pose === 'hoe' ? 37 : 36);

  // Ears & chibi face
  g.circle(headX - 16, headY + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.9));
  g.circle(headX + 16, headY + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.9));
  g.roundRect(headX - 15.5, headY - 11, 31, 24, 11).fill(0xfce0c5).stroke(tier1Stroke(2.2));
  g.ellipse(headX - 9.5, headY + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
  g.ellipse(headX + 9.5, headY + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
  g.ellipse(headX - 6.2, headY + 2.5, 2.1, 2.8).fill(INK);
  g.ellipse(headX + 6.2, headY + 2.5, 2.1, 2.8).fill(INK);
  g.circle(headX - 6.8, headY + 1.4, 0.75).fill(0xffffff);
  g.circle(headX + 5.6, headY + 1.4, 0.75).fill(0xffffff);

  if (pose === 'hoe') {
    g.moveTo(headX - 9.5, headY - 2.2).lineTo(headX - 3.8, headY - 0.5).stroke(tier1Stroke(1.6));
    g.moveTo(headX + 9.5, headY - 2.2).lineTo(headX + 3.8, headY - 0.5).stroke(tier1Stroke(1.6));
  }
  g.moveTo(headX - 3.2, headY + 6.2)
    .quadraticCurveTo(headX, headY + 9.5, headX + 3.2, headY + 6.2)
    .stroke(tier1Stroke(1.55));

  // Chestnut bangs
  g.moveTo(headX - 16, headY - 1)
    .quadraticCurveTo(headX - 6, headY - 2, headX, headY - 9)
    .quadraticCurveTo(headX + 6, headY - 2, headX + 16, headY - 1)
    .lineTo(headX + 16, headY - 12)
    .lineTo(headX - 16, headY - 12)
    .closePath()
    .fill(0x5c3a29)
    .stroke(tier2Stroke(0x3a2217, 1.25));

  // Cream knit pom-pom beanie
  g.circle(headX, headY - 27, 5.8).fill(0xfbf1de).stroke(tier1Stroke(2.1));
  g.moveTo(headX - 17, headY - 11)
    .bezierCurveTo(headX - 17, headY - 26, headX + 17, headY - 26, headX + 17, headY - 11)
    .closePath()
    .fill(0xfbf1de)
    .stroke(tier1Stroke(2.2));
  g.moveTo(headX - 12, headY - 15)
    .quadraticCurveTo(headX - 10, headY - 22, headX - 2, headY - 22)
    .stroke({ width: 1.8, color: 0xffffff, alpha: 0.72, cap: 'round' });
  g.moveTo(headX - 8, headY - 21)
    .quadraticCurveTo(headX - 10, headY - 16, headX - 10, headY - 11)
    .stroke(tier2Stroke(0xcbb698, 1.05));
  g.moveTo(headX, headY - 22).lineTo(headX, headY - 11).stroke(tier2Stroke(0xcbb698, 1.05));
  g.moveTo(headX + 8, headY - 21)
    .quadraticCurveTo(headX + 10, headY - 16, headX + 10, headY - 11)
    .stroke(tier2Stroke(0xcbb698, 1.05));
  g.roundRect(headX - 18.5, headY - 13, 37, 7.5, 4).fill(0xf2e3c6).stroke(tier1Stroke(2.1));
  g.moveTo(headX - 14, headY - 9.2).lineTo(headX + 14, headY - 9.2).stroke(tier2Stroke(0xcbb698, 0.95));

  if (pose === 'water') {
    const canX = cx + 6;
    const canY = oy + 63;
    g.circle(canX - 4, canY - 3, 7).stroke(tier1Stroke(2.0));
    g.moveTo(canX + 6, canY + 2)
      .lineTo(canX + 20, canY - 4)
      .lineTo(canX + 21, canY)
      .lineTo(canX + 7, canY + 7)
      .closePath()
      .fill(PALETTE.terracotta)
      .stroke(tier1Stroke(1.9));
    g.ellipse(canX + 21, canY - 2, 2.8, 4.5).fill(0x9e3c1e).stroke(tier1Stroke(1.75));
    g.roundRect(canX - 9, canY - 6, 17, 15, 5).fill(PALETTE.terracotta).stroke(tier1Stroke(2.0));
    g.ellipse(canX - 1, canY - 5, 5.5, 2.5).fill(0x822e15).stroke(tier2Stroke(0x63200d, 1.0));
    g.circle(canX - 8, canY - 4, 4).fill(0xfce0c5).stroke(tier1Stroke(1.85));
    g.circle(canX + 5, canY - 6, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.85));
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
    g.moveTo(cx - 18, oy + 53).lineTo(cx + 27, oy + 70).stroke({ width: 5.4, color: INK, cap: 'round' });
    g.moveTo(cx - 18, oy + 53)
      .lineTo(cx + 27, oy + 70)
      .stroke({ width: 3.1, color: PALETTE.woodMid, cap: 'round' });
    g.poly([cx + 22, oy + 68, cx + 31, oy + 69, cx + 27, oy + 83, cx + 17, oy + 80], true)
      .fill(0x7c848c)
      .stroke(tier1Stroke(2.0));
    g.poly([cx + 23, oy + 70, cx + 29, oy + 71, cx + 26, oy + 78, cx + 20, oy + 76], true).fill(0x9ea7b0);
    g.circle(cx - 1, oy + 59, 4.2).fill(0xfce0c5).stroke(tier1Stroke(1.85));
    g.circle(cx + 12, oy + 64, 4.2).fill(0xfce0c5).stroke(tier1Stroke(1.85));
  }
}

function drawFarmerBootPart(g: Graphics, view: 'front' | 'side'): void {
  if (view === 'front') {
    g.roundRect(4, 3, 12, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.0));
    g.moveTo(6, 12.2).lineTo(14, 12.2).stroke(tier2Stroke(0x472c1c, 1.0));
    g.moveTo(7, 6.2)
      .quadraticCurveTo(9, 4.8, 12, 5.2)
      .stroke({ width: 1.3, color: 0x9c6e4e, alpha: 0.75, cap: 'round' });
    return;
  }
  g.moveTo(5, 3)
    .lineTo(13, 3)
    .lineTo(13, 7.5)
    .quadraticCurveTo(19, 8.2, 19, 13)
    .quadraticCurveTo(19, 16, 15.5, 16)
    .lineTo(5.5, 16)
    .quadraticCurveTo(3.5, 16, 3.5, 13)
    .lineTo(3.5, 5.5)
    .quadraticCurveTo(3.5, 3, 5, 3)
    .closePath()
    .fill(0x6e4730)
    .stroke(tier1Stroke(2.0));
  g.moveTo(5.5, 12.6).lineTo(17.2, 12.6).stroke(tier2Stroke(0x472c1c, 1.0));
  g.moveTo(11, 7.2).quadraticCurveTo(13.8, 7.8, 15.4, 9.6).stroke(tier2Stroke(0x472c1c, 0.95));
  g.moveTo(6, 5.5)
    .lineTo(10.5, 5.5)
    .stroke({ width: 1.2, color: 0x9c6e4e, alpha: 0.7, cap: 'round' });
}

function drawFarmerArmPart(g: Graphics, view: 'front' | 'side'): void {
  if (view === 'front') {
    g.roundRect(3, 2, 10, 17, 5).fill(0xf7ead3).stroke(tier1Stroke(2.0));
    g.moveTo(4.5, 15).lineTo(11.5, 15).stroke(tier2Stroke(0xc8b391, 1.0));
    g.circle(8, 20.5, 4.1).fill(0xfce0c5).stroke(tier1Stroke(1.85));
    return;
  }
  g.roundRect(3.2, 2, 9.6, 17, 4.8).fill(0xf7ead3).stroke(tier1Stroke(2.0));
  g.moveTo(4.6, 15).lineTo(11.4, 15).stroke(tier2Stroke(0xc8b391, 1.0));
  g.circle(8.2, 20.5, 4.0).fill(0xfce0c5).stroke(tier1Stroke(1.85));
}

function drawFarmerTorsoPart(g: Graphics, view: 'down' | 'up' | 'side'): void {
  const cx = 24;
  if (view === 'down') {
    g.roundRect(cx - 20, 0, 40, 22, 11).fill(0x5c3a29).stroke(tier1Stroke(2.1));
    g.rect(cx - 10, 29, 20, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.0));
    g.roundRect(cx - 15, 7, 30, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 14, 12, 28, 21, 6).fill(PALETTE.terracotta).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 12, 26, 24, 5, 3).fill(PALETTE.terracottaDark);
    g.rect(cx + 8, 14, 4, 15).fill({ color: PALETTE.terracottaDark, alpha: 0.42 });
    g.rect(cx - 10, 7, 4.5, 9).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.1));
    g.rect(cx + 5.5, 7, 4.5, 9).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.1));
    g.circle(cx - 7.8, 14, 1.2).fill(0x7c2b12);
    g.circle(cx + 7.8, 14, 1.2).fill(0x7c2b12);
    g.roundRect(cx - 7, 19, 14, 9, 4).fill(0xd05b36).stroke(tier2Stroke(0x883015, 1.0));
    g.moveTo(cx, 20).lineTo(cx, 27).stroke(tier2Stroke(0x9b3a1b, 0.85));
    return;
  }

  if (view === 'up') {
    g.rect(cx - 10, 29, 20, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.0));
    g.roundRect(cx - 15, 7, 30, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 14, 16, 28, 17, 6).fill(PALETTE.terracotta).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 12, 26, 24, 5, 3).fill(PALETTE.terracottaDark);
    g.moveTo(cx - 8, 8).lineTo(cx + 7, 20).stroke(tier2Stroke(0x883015, 3.0));
    g.moveTo(cx + 8, 8).lineTo(cx - 7, 20).stroke(tier2Stroke(0x883015, 3.0));
    g.roundRect(cx - 5, 18, 10, 4, 2).fill(0xc4512d).stroke(tier2Stroke(0x883015, 0.95));
    g.roundRect(cx - 11.5, 9, 23, 18, 6).fill(0xb98c58).stroke(tier1Stroke(2.0));
    g.roundRect(cx - 10.5, 9, 21, 9, 5).fill(0x9e6e3e).stroke(tier2Stroke(0x6e4722, 1.05));
    g.rect(cx - 6.5, 12, 3, 11).fill(0x6e4730).stroke(tier2Stroke(0x4a2c1a, 0.85));
    g.rect(cx + 3.5, 12, 3, 11).fill(0x6e4730).stroke(tier2Stroke(0x4a2c1a, 0.85));
    g.roundRect(cx - 2.2, 16.5, 4.4, 3.6, 1).fill(0xe8b931).stroke(tier2Stroke(0x8a6412, 0.8));
    return;
  }

  // Side profile facing right
  g.roundRect(cx - 18, 1, 22, 20, 9).fill(0x5c3a29).stroke(tier1Stroke(2.0));
  g.roundRect(cx - 18.5, 10, 12, 17, 5).fill(0xb98c58).stroke(tier1Stroke(2.0));
  g.roundRect(cx - 18, 10, 11, 7.5, 4).fill(0x9e6e3e).stroke(tier2Stroke(0x6e4722, 1.0));
  g.rect(cx - 14.2, 14.5, 3, 6).fill(0x6e4730).stroke(tier2Stroke(0x4a2c1a, 0.8));
  g.rect(cx - 8, 29, 17, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.0));
  g.roundRect(cx - 11, 7, 23, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.1));
  g.roundRect(cx - 3, 12, 16, 21, 5.5).fill(PALETTE.terracotta).stroke(tier1Stroke(2.1));
  g.roundRect(cx - 2, 26, 14, 5, 2.5).fill(PALETTE.terracottaDark);
  g.rect(cx + 2, 7, 4.5, 8.5).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.05));
  g.moveTo(cx - 10, 19).lineTo(cx + 1, 19).stroke(tier2Stroke(0x883015, 1.85));
  g.circle(cx + 4.2, 14.2, 1.15).fill(0x7c2b12);
  g.roundRect(cx + 3, 19, 8.5, 7.5, 3).fill(0xd05b36).stroke(tier2Stroke(0x883015, 0.95));
}

function drawFarmerHeadPart(g: Graphics, view: 'down' | 'up' | 'side'): void {
  const cx = 22;
  const cy = 18;

  if (view === 'down') {
    g.circle(cx - 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.9));
    g.circle(cx + 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.9));
    g.roundRect(cx - 15.5, cy - 11, 31, 24, 11).fill(0xfce0c5).stroke(tier1Stroke(2.2));
    g.ellipse(cx - 9.5, cy + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
    g.ellipse(cx + 9.5, cy + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
    g.ellipse(cx - 6.2, cy + 2.5, 2.1, 2.8).fill(INK);
    g.ellipse(cx + 6.2, cy + 2.5, 2.1, 2.8).fill(INK);
    g.circle(cx - 6.8, cy + 1.4, 0.75).fill(0xffffff);
    g.circle(cx + 5.6, cy + 1.4, 0.75).fill(0xffffff);
    g.moveTo(cx - 3.2, cy + 6.2)
      .quadraticCurveTo(cx, cy + 9.5, cx + 3.2, cy + 6.2)
      .stroke(tier1Stroke(1.55));
    g.moveTo(cx - 16, cy - 1)
      .quadraticCurveTo(cx - 6, cy - 2, cx, cy - 9)
      .quadraticCurveTo(cx + 6, cy - 2, cx + 16, cy - 1)
      .lineTo(cx + 16, cy - 12)
      .lineTo(cx - 16, cy - 12)
      .closePath()
      .fill(0x5c3a29)
      .stroke(tier2Stroke(0x3a2217, 1.25));
    return;
  }

  if (view === 'up') {
    g.circle(cx - 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.9));
    g.circle(cx + 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(1.9));
    g.roundRect(cx - 17, cy - 12, 34, 28, 12).fill(0x5c3a29).stroke(tier1Stroke(2.2));
    g.moveTo(cx - 8, cy - 5).quadraticCurveTo(cx - 10, cy + 6, cx - 7, cy + 14).stroke(tier2Stroke(0x3c2317, 1.1));
    g.moveTo(cx, cy - 6).quadraticCurveTo(cx + 1, cy + 6, cx, cy + 14).stroke(tier2Stroke(0x3c2317, 1.1));
    g.moveTo(cx + 8, cy - 5).quadraticCurveTo(cx + 10, cy + 6, cx + 7, cy + 14).stroke(tier2Stroke(0x3c2317, 1.1));
    g.moveTo(cx - 10, cy - 5)
      .quadraticCurveTo(cx, cy - 8, cx + 10, cy - 5)
      .stroke({ width: 1.6, color: 0x7a503a, alpha: 0.55, cap: 'round' });
    return;
  }

  // Side profile facing right
  g.roundRect(cx - 14.5, cy - 11, 29, 24, 11).fill(0xfce0c5).stroke(tier1Stroke(2.2));
  g.circle(cx + 14.4, cy + 3.2, 2.2).fill(0xfce0c5).stroke(tier1Stroke(1.75));
  g.rect(cx + 11.2, cy + 0.8, 3.4, 4.8).fill(0xfce0c5);
  g.ellipse(cx + 7.2, cy + 6.5, 3.6, 2.2).fill({ color: 0xef9c8c, alpha: 0.78 });
  g.ellipse(cx + 8.8, cy + 2.2, 2.0, 2.8).fill(INK);
  g.circle(cx + 9.2, cy + 1.1, 0.75).fill(0xffffff);
  g.moveTo(cx + 9.2, cy + 7.2)
    .quadraticCurveTo(cx + 11.8, cy + 9.2, cx + 13.4, cy + 6.6)
    .stroke(tier1Stroke(1.5));
  g.moveTo(cx - 14.5, cy + 12.5)
    .quadraticCurveTo(cx - 16.8, cy + 10.5, cx - 16.5, cy - 3.5)
    .quadraticCurveTo(cx - 14, cy - 12.5, cx + 4, cy - 12.5)
    .lineTo(cx + 14.5, cy - 9)
    .lineTo(cx + 13, cy - 3.5)
    .quadraticCurveTo(cx + 5, cy - 5, cx + 1, cy - 1)
    .quadraticCurveTo(cx - 2, cy + 6.5, cx - 4.2, cy + 12.5)
    .quadraticCurveTo(cx - 9.5, cy + 14.5, cx - 14.5, cy + 12.5)
    .closePath()
    .fill(0x5c3a29)
    .stroke(tier2Stroke(0x3a2217, 1.2));
  g.circle(cx - 2.2, cy + 4.4, 3.5).fill(0xfce0c5).stroke(tier1Stroke(1.85));
  g.moveTo(cx - 3.1, cy + 3.4)
    .quadraticCurveTo(cx - 1.6, cy + 4.4, cx - 2.6, cy + 5.7)
    .stroke(tier2Stroke(0xd4a482, 0.9));
}

function drawFarmerHatPart(g: Graphics, view: 'down' | 'up' | 'side'): void {
  const cx = 23;
  const brimY = 22;

  if (view === 'side') {
    g.circle(cx - 6, 7.5, 5.8).fill(0xfbf1de).stroke(tier1Stroke(2.1));
    g.moveTo(cx - 17, brimY + 2)
      .bezierCurveTo(cx - 18, 7, cx + 15, 7, cx + 16, brimY + 1)
      .closePath()
      .fill(0xfbf1de)
      .stroke(tier1Stroke(2.2));
    g.moveTo(cx - 11, brimY - 1)
      .quadraticCurveTo(cx - 10, 12, cx - 2, 11.5)
      .stroke({ width: 1.75, color: 0xffffff, alpha: 0.72, cap: 'round' });
    g.moveTo(cx - 7, 12).quadraticCurveTo(cx - 9, 17, cx - 9, brimY).stroke(tier2Stroke(0xcbb698, 1.05));
    g.moveTo(cx + 1, 11).quadraticCurveTo(cx + 2, 16.5, cx + 2, brimY).stroke(tier2Stroke(0xcbb698, 1.05));
    g.moveTo(cx + 9, 13).quadraticCurveTo(cx + 11, 17.5, cx + 11, brimY).stroke(tier2Stroke(0xcbb698, 1.05));
    g.roundRect(cx - 18, brimY - 1.5, 36, 7.5, 4).fill(0xf2e3c6).stroke(tier1Stroke(2.1));
    g.moveTo(cx - 13, brimY + 2.2).lineTo(cx + 13, brimY + 2.2).stroke(tier2Stroke(0xcbb698, 0.95));
    return;
  }

  g.circle(cx, 7, 5.8).fill(0xfbf1de).stroke(tier1Stroke(2.1));
  g.moveTo(cx - 17, brimY + 2)
    .bezierCurveTo(cx - 17, 7, cx + 17, 7, cx + 17, brimY + 2)
    .closePath()
    .fill(0xfbf1de)
    .stroke(tier1Stroke(2.2));
  g.moveTo(cx - 12, brimY - 2)
    .quadraticCurveTo(cx - 10, 11, cx - 2, 11)
    .stroke({ width: 1.8, color: 0xffffff, alpha: 0.72, cap: 'round' });
  g.moveTo(cx - 8, 12).quadraticCurveTo(cx - 10, 17, cx - 10, brimY).stroke(tier2Stroke(0xcbb698, 1.05));
  g.moveTo(cx, 11).lineTo(cx, brimY).stroke(tier2Stroke(0xcbb698, 1.05));
  g.moveTo(cx + 8, 12).quadraticCurveTo(cx + 10, 17, cx + 10, brimY).stroke(tier2Stroke(0xcbb698, 1.05));
  g.roundRect(cx - 18.5, brimY - 1, 37, 7.5, 4).fill(0xf2e3c6).stroke(tier1Stroke(2.1));
  if (view === 'up') {
    for (let ox = -12; ox <= 12; ox += 6) {
      g.moveTo(cx + ox, brimY + 0.5).lineTo(cx + ox, brimY + 5).stroke(tier2Stroke(0xcbb698, 0.9));
    }
  } else {
    g.moveTo(cx - 14, brimY + 2.8).lineTo(cx + 14, brimY + 2.8).stroke(tier2Stroke(0xcbb698, 0.95));
  }
}

export function compileCharactersCategory(renderer: Renderer): CharacterTextures {
  const fullW = du(ASSET_SCALE_SPECS.farmer.canvasWidthDu); // 72
  const fullH = du(ASSET_SCALE_SPECS.farmer.canvasHeightDu); // 120
  const actW = du(ASSET_SCALE_SPECS.farmer_action.canvasWidthDu); // 112
  const actH = du(ASSET_SCALE_SPECS.farmer_action.canvasHeightDu); // 120

  const localFullW = fullW / FARMER_BASELINE_SCALE;
  const localActW = actW / FARMER_BASELINE_SCALE;

  const s = FARMER_BASELINE_SCALE;

  return {
    farmer_idle: bakeScaledCharacter(renderer, fullW, fullH, (g) => drawFarmerFullPose(g, 'idle', localFullW)),
    farmer_walk: bakeScaledCharacter(renderer, fullW, fullH, (g) => drawFarmerFullPose(g, 'walk_a', localFullW)),
    farmer_walk_alt: bakeScaledCharacter(renderer, fullW, fullH, (g) => drawFarmerFullPose(g, 'walk_b', localFullW)),
    farmer_water: bakeScaledCharacter(renderer, actW, actH, (g) => drawFarmerFullPose(g, 'water', localActW)),
    farmer_hoe: bakeScaledCharacter(renderer, actW, actH, (g) => drawFarmerFullPose(g, 'hoe', localActW)),

    farmer_part_boot_front: bakeScaledCharacter(renderer, Math.ceil(20 * s), Math.ceil(18 * s), (g) =>
      drawFarmerBootPart(g, 'front')
    ),
    farmer_part_boot_side: bakeScaledCharacter(renderer, Math.ceil(22 * s), Math.ceil(18 * s), (g) =>
      drawFarmerBootPart(g, 'side')
    ),
    farmer_part_arm_front: bakeScaledCharacter(renderer, Math.ceil(16 * s), Math.ceil(26 * s), (g) =>
      drawFarmerArmPart(g, 'front')
    ),
    farmer_part_arm_side: bakeScaledCharacter(renderer, Math.ceil(16 * s), Math.ceil(26 * s), (g) =>
      drawFarmerArmPart(g, 'side')
    ),
    farmer_part_torso_down: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawFarmerTorsoPart(g, 'down')
    ),
    farmer_part_torso_up: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawFarmerTorsoPart(g, 'up')
    ),
    farmer_part_torso_side: bakeScaledCharacter(renderer, Math.ceil(48 * s), Math.ceil(38 * s), (g) =>
      drawFarmerTorsoPart(g, 'side')
    ),
    farmer_part_head_down: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawFarmerHeadPart(g, 'down')
    ),
    farmer_part_head_up: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawFarmerHeadPart(g, 'up')
    ),
    farmer_part_head_side: bakeScaledCharacter(renderer, Math.ceil(44 * s), Math.ceil(34 * s), (g) =>
      drawFarmerHeadPart(g, 'side')
    ),
    farmer_part_hat_down: bakeScaledCharacter(renderer, Math.ceil(46 * s), Math.ceil(32 * s), (g) =>
      drawFarmerHatPart(g, 'down')
    ),
    farmer_part_hat_up: bakeScaledCharacter(renderer, Math.ceil(46 * s), Math.ceil(32 * s), (g) =>
      drawFarmerHatPart(g, 'up')
    ),
    farmer_part_hat_side: bakeScaledCharacter(renderer, Math.ceil(46 * s), Math.ceil(32 * s), (g) =>
      drawFarmerHatPart(g, 'side')
    ),
  };
}
