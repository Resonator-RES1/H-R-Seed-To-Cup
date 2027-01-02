/**
 * Category Compiler: Painterly Storybook Foliage, Ground Clutter, Crops, Shrubs & Split Trees.
 * Every visual dimension is strictly authored against `ASSET_SCALE_SPECS` in `scaleBudget.ts`:
 * - Ground Clutter & Crops: 4-12 du H x 6-14 du W (waist-high coffee rows + loam nesting collars)
 * - Shrubs & Bushes: 15.5 du H x 16 du W (5-7 ruffled sub-lobes, 3 depth tiers, broken grounded base)
 * - Trees: Pine 56 du H (42 du drooping shaggy boughs), Broadleaf 52 du H (44 du 7-9 sub-lobe crown
 *          with peeking wood branches), 16 du flared root trunk in entityLayer + canopy in frontLayer.
 * - 4 distinct structural seed variants (`0..3`) for trees (trunks & canopies), bushes, rocks, weeds & logs.
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { createSeededRng, hashSeed } from '../../prng';
import { PALETTE, STROKE_INNER, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  darkenHex,
  drawGroundNestingTufts,
  drawLeaf,
  drawTaperingCreaseArc,
  drawWashedShape,
  jitterPolygon,
  mixHex,
  organicEllipsePoints,
  ruffledFoliageLobePoints,
  shiftHex,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';
import { ASSET_SCALE_SPECS } from '../scaleBudget';

export type Variant4 = 0 | 1 | 2 | 3;

export interface FoliageTextures {
  crop_stage_0: Texture;
  crop_stage_0_0: Texture;
  crop_stage_0_1: Texture;
  crop_stage_0_2: Texture;
  crop_stage_1: Texture;
  crop_stage_1_0: Texture;
  crop_stage_1_1: Texture;
  crop_stage_1_2: Texture;
  crop_stage_2: Texture;
  crop_stage_2_0: Texture;
  crop_stage_2_1: Texture;
  crop_stage_2_2: Texture;
  crop_stage_3: Texture;
  crop_stage_3_0: Texture;
  crop_stage_3_1: Texture;
  crop_stage_3_2: Texture;
  crop_bourbon_stage_3: Texture;
  crop_bourbon_stage_3_0: Texture;
  crop_bourbon_stage_3_1: Texture;
  crop_bourbon_stage_3_2: Texture;
  crop_geisha_stage_3: Texture;
  crop_geisha_stage_3_0: Texture;
  crop_geisha_stage_3_1: Texture;
  crop_geisha_stage_3_2: Texture;

  boulder: Texture;
  boulder_0: Texture;
  boulder_1: Texture;
  boulder_2: Texture;
  boulder_3: Texture;
  weed: Texture;
  weed_0: Texture;
  weed_1: Texture;
  weed_2: Texture;
  weed_3: Texture;
  log: Texture;
  log_0: Texture;
  log_1: Texture;
  log_2: Texture;
  log_3: Texture;

  bush: Texture;
  bush_0: Texture;
  bush_1: Texture;
  bush_2: Texture;
  bush_3: Texture;

  pine_tree: Texture;
  pine_tree_trunk: Texture;
  pine_tree_trunk_0: Texture;
  pine_tree_trunk_1: Texture;
  pine_tree_trunk_2: Texture;
  pine_tree_trunk_3: Texture;
  pine_tree_canopy: Texture;
  pine_tree_canopy_0: Texture;
  pine_tree_canopy_1: Texture;
  pine_tree_canopy_2: Texture;
  pine_tree_canopy_3: Texture;

  canopy_tree: Texture;
  canopy_tree_trunk: Texture;
  canopy_tree_trunk_0: Texture;
  canopy_tree_trunk_1: Texture;
  canopy_tree_trunk_2: Texture;
  canopy_tree_trunk_3: Texture;
  canopy_tree_canopy: Texture;
  canopy_tree_canopy_0: Texture;
  canopy_tree_canopy_1: Texture;
  canopy_tree_canopy_2: Texture;
  canopy_tree_canopy_3: Texture;
}

/**
 * Waist-high Coffee Crops (Stages 0..3, Arabica/Bourbon/Geisha) in 16x14 du (64x56 logical).
 * Every stage nests into a tiny soil/root collar with broken bottom stem ink and ruffled foliage.
 */
function bakeCropStage(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  stage: 0 | 1 | 2 | 3,
  varietal: 'arabica' | 'bourbon' | 'geisha',
  variant: 0 | 1 | 2
): Texture {
  const w = du(ASSET_SCALE_SPECS.crop_stage_3.canvasWidthDu); // 64
  const h = du(ASSET_SCALE_SPECS.crop_stage_3.canvasHeightDu); // 56
  const cx = w * 0.5; // 32
  const baseY = h - 1; // 55 — flush ground-contact baseline so skew.x sway never slides roots
  const seed = hashSeed('crop_v3', stage, varietal, variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  const tilt = (variant - 1) * 1.5;
  const leafDeep = mixHex(shiftHex(0x275d34, (variant - 1) * 5, (variant - 1) * 6, 0), 0x1d3442, 0.22);
  const leafMid = shiftHex(0x478c47, (variant - 1) * 6, (variant - 1) * 7, 0);
  const leafLight = shiftHex(0x74b960, (variant - 1) * 5, (variant - 1) * 6, 0);

  // Soft recessed soil mound nesting every coffee plant base into the tilled furrow
  const moundPts = organicEllipsePoints(cx, baseY - 1.5, stage === 0 ? 10 : 12.5, 4.0, seed + 5, 0.1, 14);
  drawWashedShape(root, washLib, {
    points: moundPts,
    fill: 0x6c4427,
    seed: seed + 11,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.16,
    shadowAlpha: 0.26,
    contourWidth: STROKE_INNER * 1.1,
    contourColor: 0x452a16,
    bottomTaperY: baseY + 1,
    bottomTaperBand: 4,
  });

  if (stage === 0) {
    const g = new Graphics();
    g.moveTo(cx, baseY - 2)
      .quadraticCurveTo(cx + tilt * 0.5, baseY - 10, cx + tilt * 0.8, baseY - 15)
      .stroke(tier1Stroke(2.1));
    drawLeaf(g, cx + tilt * 0.5, baseY - 13, -2.55 + (rng() - 0.5) * 0.16, 12, 4.2, leafLight, true);
    drawLeaf(g, cx + tilt * 0.5, baseY - 13, -0.58 + (rng() - 0.5) * 0.16, 12, 4.2, leafMid, true);
    root.addChild(g);
    return bakeCraftContainer(renderer, root, w, h);
  }

  if (stage === 1) {
    const stemG = new Graphics();
    stemG
      .moveTo(cx, baseY - 1.5)
      .quadraticCurveTo(cx + tilt, baseY - 14, cx + tilt * 0.8, baseY - 26)
      .stroke(tier1Stroke(2.6));
    stemG
      .moveTo(cx, baseY - 2)
      .quadraticCurveTo(cx + tilt, baseY - 14, cx + tilt * 0.8, baseY - 26)
      .stroke({ width: 1.4, color: 0x755232 });
    root.addChild(stemG);

    const crownPts = ruffledFoliageLobePoints(cx + tilt * 0.6, baseY - 18, 17, 11.5, seed + 19, 6, 0.11, 22);
    drawWashedShape(root, washLib, {
      points: crownPts,
      fill: leafMid,
      seed: seed + 29,
      finish: 'smooth',
      washAlpha: 0.22,
      highlightAlpha: 0.34,
      shadowAlpha: 0.28,
      highlightDepth: 2.0,
      shadowDepth: 2.5,
      contourWidth: STROKE_OUTER * 0.9,
      contourVariance: 0.24,
      drawClippedDetails: (g) => {
        drawTaperingCreaseArc(g, cx - 8, baseY - 16, cx, baseY - 13, cx + 8, baseY - 17, darkenHex(leafDeep, 0.85), 1.1);
      },
    });

    const leafG = new Graphics();
    drawLeaf(leafG, cx + tilt * 0.3, baseY - 14, -2.65, 13.5, 4.5, leafDeep, false);
    drawLeaf(leafG, cx + tilt * 0.3, baseY - 14, -0.45, 13.5, 4.5, leafDeep, false);
    drawLeaf(leafG, cx + tilt * 0.6, baseY - 22, -2.25, 12.2, 4.1, leafLight, true);
    drawLeaf(leafG, cx + tilt * 0.6, baseY - 22, -0.9, 12.2, 4.1, leafLight, true);
    root.addChild(leafG);
    return bakeCraftContainer(renderer, root, w, h);
  }

  // Stage 2 (~11 du = 44px tall) & Stage 3 (~12 du = 48px tall): ruffled waist-high coffee bush row
  // Tapered woody stem nesting cleanly into loam mound (no sharp closed horizontal bottom stroke)
  const stemPts = jitterPolygon([cx - 3.6, baseY - 16, cx + 3.6, baseY - 16, cx + 4.8, baseY - 1, cx - 4.8, baseY - 1], seed + 31, 0.4);
  drawWashedShape(root, washLib, {
    points: stemPts,
    fill: 0x6e472b,
    seed: seed + 33,
    finish: 'rough',
    washAlpha: 0.28,
    contourWidth: STROKE_OUTER * 0.88,
    contourVariance: 0.18,
    bottomTaperY: baseY - 1,
    bottomTaperBand: 5,
  });

  const isStage3 = stage === 3;
  // 5 overlapping ruffled sub-lobes across 3 tonal depth tiers
  const subLobes: Array<[number, number, number, number, number, number]> = [
    // Tier 1: cool darker under-canopy right & left
    [cx + 12 + tilt * 0.5, baseY - 20, isStage3 ? 13.2 : 12.0, isStage3 ? 11.8 : 10.6, darkenHex(leafDeep, 0.88), 6],
    [cx - 12 + tilt * 0.5, baseY - 21, isStage3 ? 13.2 : 12.0, isStage3 ? 11.8 : 10.6, leafDeep, 6],
    // Tier 2: mid-tone heart lobes
    [cx - 7 + tilt * 0.8, baseY - (isStage3 ? 29 : 27), isStage3 ? 13.5 : 12.2, isStage3 ? 12.0 : 11.0, leafMid, 6],
    [cx + 7 + tilt * 0.8, baseY - (isStage3 ? 27 : 25), isStage3 ? 12.8 : 11.5, isStage3 ? 11.5 : 10.5, shiftHex(leafMid, -6, -6, 0), 6],
    // Tier 3: sunlit top-left crown puff
    [cx - 2 + tilt, baseY - (isStage3 ? 33 : 30), isStage3 ? 14.5 : 13.2, isStage3 ? 11.8 : 10.8, leafMid, 7],
  ];

  subLobes.forEach(([lx, ly, rx, ry, col, notches], idx) => {
    const pts = ruffledFoliageLobePoints(lx, ly, rx, ry, seed + 41 + idx * 19, notches, 0.11, 22);
    drawWashedShape(root, washLib, {
      points: pts,
      fill: col,
      seed: seed + 91 + idx * 23,
      finish: 'smooth',
      washAlpha: 0.24,
      highlightAlpha: idx >= 3 ? 0.36 : 0.18,
      shadowAlpha: idx < 2 ? 0.36 : 0.26,
      highlightDepth: 2.1,
      shadowDepth: 2.6,
      contourWidth: idx === 4 ? STROKE_OUTER * 0.92 : STROKE_OUTER * 0.86,
      contourVariance: 0.26,
      drawClippedDetails:
        idx === 4
          ? (g) => {
              g.ellipse(cx - 6 + tilt, baseY - (isStage3 ? 37 : 34), 8.5, 5.2).fill({
                color: leafLight,
                alpha: 0.62,
              });
              drawTaperingCreaseArc(
                g,
                cx - 10 + tilt,
                baseY - 26,
                cx + tilt,
                baseY - 22,
                cx + 10 + tilt,
                baseY - 27,
                darkenHex(leafDeep, 0.8),
                1.2
              );
            }
          : undefined,
    });
  });

  // Crown accent leaves & botanical blossoms or ripe cherries
  const accentG = new Graphics();
  drawLeaf(accentG, cx - 10 + tilt, baseY - 33, -2.55, 10.5, 3.6, leafLight, false);
  drawLeaf(accentG, cx + 10 + tilt, baseY - 32, -0.58, 10.5, 3.6, leafMid, false);

  if (stage === 2) {
    const buds: [number, number][] = [
      [cx - 8 + tilt, baseY - 29],
      [cx + 6 + tilt, baseY - 34],
      [cx + 11 + tilt, baseY - 22],
      [cx - 2 + tilt, baseY - 19],
    ];
    for (const [bx, by] of buds) {
      accentG.circle(bx, by, 2.7).fill(PALETTE.parchment).stroke(tier2Stroke(0x8a9c6e, 0.85));
      accentG.circle(bx, by, 1.0).fill(0xeac24e);
    }
  } else {
    const berryFill =
      varietal === 'geisha'
        ? PALETTE.geishaPearl
        : varietal === 'bourbon'
          ? PALETTE.bourbonGold
          : PALETTE.cherryRed;
    const berryHi =
      varietal === 'geisha'
        ? PALETTE.geishaHighlight
        : varietal === 'bourbon'
          ? PALETTE.bourbonHighlight
          : PALETTE.cherryHighlight;
    const berryRim =
      varietal === 'geisha'
        ? PALETTE.geishaRim
        : varietal === 'bourbon'
          ? 0x875f0a
          : 0x7d1c12;

    const clusters: [number, number][] = [
      [cx - 11 + tilt, baseY - 25],
      [cx - 4 + tilt, baseY - 35],
      [cx + 7 + tilt, baseY - 34],
      [cx + 13 + tilt, baseY - 24],
      [cx + 1 + tilt, baseY - 21],
      [cx - 8 + tilt, baseY - 16],
      [cx + 8 + tilt, baseY - 16],
    ];
    for (let i = 0; i < clusters.length; i++) {
      const [bx, by] = clusters[i];
      const jx = (rng() - 0.5) * 2.2;
      const jy = (rng() - 0.5) * 1.8;
      accentG.circle(bx + jx, by + jy, 3.6).fill(berryFill).stroke(tier2Stroke(berryRim, 1.15));
      accentG.circle(bx + jx - 1.1, by + jy - 1.1, 1.25).fill(berryHi);
    }
  }
  root.addChild(accentG);

  return bakeCraftContainer(renderer, root, w, h);
}

/** Ground Clutter: 4-Variant Highland Boulder (`9 du H x 11.5 du W`, broken base & grass nesting). */
function bakeBoulder(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): Texture {
  const size = du(ASSET_SCALE_SPECS.boulder.canvasWidthDu); // 64
  const seed = hashSeed('boulder_v2', variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  const stoneBase = shiftHex(
    PALETTE.terraceStone,
    (variant - 1.5) * 7,
    (variant - 1.5) * 6,
    (variant - 1.5) * 5
  );
  const stoneLight = shiftHex(stoneBase, 24, 22, 20);
  const stoneCrack = darkenHex(stoneBase, 0.52);

  const shapes: number[][] = [
    [10, 49, 12, 26, 26, 17, 46, 20, 55, 36, 52, 51, 32, 54, 15, 52],
    [9, 50, 14, 22, 34, 16, 50, 24, 56, 42, 48, 52, 24, 53],
    [12, 51, 10, 32, 22, 18, 42, 17, 54, 30, 53, 50, 34, 54],
    [11, 50, 15, 29, 24, 19, 38, 16, 52, 27, 55, 44, 46, 53, 21, 53],
  ];
  const pts = jitterPolygon(shapes[variant], seed + 7, 1.25);

  drawWashedShape(root, washLib, {
    points: pts,
    fill: stoneBase,
    seed: seed + 19,
    finish: 'rough',
    washAlpha: 0.44,
    highlightAlpha: 0.36,
    shadowAlpha: 0.36,
    shadowDepth: 4.5,
    highlightDepth: 2.8,
    hatch: true,
    hatchAlpha: 0.36,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.32,
    bottomTaperY: 53,
    bottomTaperBand: 6,
    drawClippedDetails: (g) => {
      g.poly([18, 28, 30, 20, 42, 24, 36, 33, 22, 35], true).fill({ color: stoneLight, alpha: 0.45 });
      g.moveTo(21 + variant * 2.5, 31)
        .lineTo(31, 36 + (rng() - 0.5) * 3)
        .lineTo(39, 33)
        .stroke(tier2Stroke(stoneCrack, 1.25));
      g.moveTo(31, 36).lineTo(34, 44).stroke(tier2Stroke(stoneCrack, 1.0));
    },
  });

  // Ground moss tuft + nestled meadow grass blades & tiny pebbles crossing the base seam
  const nestG = new Graphics();
  nestG.ellipse(17 + variant * 3.5, 49, 6.8, 3.2).fill({ color: 0x678840, alpha: 0.85 });
  nestG.ellipse(23 + variant * 3.5, 50.5, 4.4, 2.2).fill({ color: 0x7da04e, alpha: 0.82 });
  drawGroundNestingTufts(nestG, 32, 52, 42, seed + 88, {
    collarAlpha: 0.3,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.9,
  });
  root.addChild(nestG);

  return bakeCraftContainer(renderer, root, size, size);
}

/**
 * Ground Clutter: 4-Variant Borderless Wild Highland Grass Clump (`8 du H x 11 du W`).
 * Pure tapered blades in 3 subtle sage-to-olive tones with zero dark base outline or wildflowers.
 * Roots anchor flush at `baseY = size - 1` (`anchor.y = 1.0`) so wind `skew.x` never slides roots.
 */
function bakeWeed(
  renderer: Renderer,
  _washLib: SurfaceWashLibrary,
  variant: Variant4
): Texture {
  const size = du(ASSET_SCALE_SPECS.weed.canvasWidthDu); // 64
  const cx = size * 0.5;
  const baseY = size - 1; // 63 — locked flush to ground contact pivot (anchor.y = 1.0)
  const seed = hashSeed('weed_borderless_v3', variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  // Subtle 3-tone meadow palette matching hillside sage so tufts emerge organically from the ground
  const colDeep = shiftHex(0x4b6e35, (variant - 1.5) * 4, (variant - 1.5) * 5, 0);
  const colMid = shiftHex(0x648b44, (variant - 1.5) * 5, (variant - 1.5) * 5, 0);
  const colSun = shiftHex(0x88b15f, (variant - 1.5) * 4, (variant - 1.5) * 4, 0);

  const g = new Graphics();

  // Faint soft ground blush directly under blade roots (no ink border, no bowl silhouette)
  g.ellipse(cx, baseY - 1.5, 16, 4.2).fill({ color: 0x3b5927, alpha: 0.16 });
  g.ellipse(cx + 1.5, baseY - 1.2, 11, 2.8).fill({ color: 0x2e471e, alpha: 0.14 });

  // Draw pure borderless tapered curved grass blade helper (back-to-front depth layering)
  const drawBlade = (
    bx: number,
    angle: number,
    length: number,
    baseWidth: number,
    bend: number,
    color: number
  ) => {
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const px = -ny;
    const py = nx;
    const tipX = bx + nx * length + px * bend;
    const tipY = baseY + ny * length + py * bend;
    const midX = bx + nx * (length * 0.52) + px * (bend * 0.34);
    const midY = baseY + ny * (length * 0.52) + py * (bend * 0.34);
    const hw = baseWidth * 0.5;
    const mw = baseWidth * 0.32;

    g.moveTo(bx - px * hw, baseY - py * hw * 0.25)
      .quadraticCurveTo(midX - px * mw, midY - py * mw * 0.25, tipX, tipY)
      .quadraticCurveTo(midX + px * mw, midY + py * mw * 0.25, bx + px * hw, baseY + py * hw * 0.25)
      .closePath()
      .fill({ color, alpha: 0.96 });
  };

  // Back tier: deeper shaded wide blades fanning gently outward
  const backCount = 4 + (variant % 2);
  for (let i = 0; i < backCount; i++) {
    const t = backCount === 1 ? 0.5 : i / (backCount - 1);
    const bx = cx + (t - 0.5) * 18 + (rng() - 0.5) * 2.4;
    const spread = (t - 0.5) * 0.92;
    const angle = -Math.PI * 0.5 + spread + (rng() - 0.5) * 0.12;
    const len = 18 + (1 - Math.abs(t - 0.5) * 1.1) * 11 + rng() * 5;
    const bend = spread * (6 + rng() * 5);
    drawBlade(bx, angle, len, 4.4 + rng() * 1.1, bend, colDeep);
  }

  // Middle tier: sage-olive blades bridging deep & sunlit tones
  const midCount = 3 + ((variant + 1) % 2);
  for (let i = 0; i < midCount; i++) {
    const t = midCount === 1 ? 0.5 : i / (midCount - 1);
    const bx = cx + (t - 0.5) * 15 + (rng() - 0.5) * 2.6;
    const spread = (t - 0.5) * 0.78;
    const angle = -Math.PI * 0.5 + spread + (rng() - 0.5) * 0.14;
    const len = 21 + (1 - Math.abs(t - 0.5)) * 10 + rng() * 4.5;
    const bend = spread * (5 + rng() * 5) - 1.2;
    drawBlade(bx, angle, len, 3.7 + rng() * 0.9, bend, colMid);
  }

  // Front tier: crisp sunlit top-left accent blades for depth & airy separation
  const litCount = 2 + (variant % 2);
  for (let i = 0; i < litCount; i++) {
    const t = litCount === 1 ? 0.5 : i / (litCount - 1);
    const bx = cx - 4 + t * 11 + (rng() - 0.5) * 2.2;
    const spread = (t - 0.5) * 0.62 - 0.14;
    const angle = -Math.PI * 0.5 + spread + (rng() - 0.5) * 0.1;
    const len = 16 + rng() * 11;
    const bend = spread * 5.2 - 1.8;
    drawBlade(bx, angle, len, 2.8 + rng() * 0.8, bend, colSun);
  }

  root.addChild(g);
  return bakeCraftContainer(renderer, root, size, size);
}

/** Ground Clutter: 4-Variant Fallen Cedar Log (`9 du H x 13.5 du W`, grounded base & moss). */
function bakeFallenLog(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): Texture {
  const size = du(ASSET_SCALE_SPECS.log.canvasWidthDu); // 64
  const seed = hashSeed('fallen_log_v2', variant);
  const root = new Container();

  const barkMid = shiftHex(PALETTE.woodMid, (variant - 1.5) * 7, (variant - 1.5) * 5, 0);
  const barkDark = darkenHex(barkMid, 0.64);
  const tilt = (variant - 1.5) * 1.4;

  const bodyPts = jitterPolygon(
    [10, 32 + tilt, 50, 26 - tilt, 56, 40 - tilt * 0.4, 14, 48 + tilt * 0.4],
    seed + 9,
    0.95
  );
  drawWashedShape(root, washLib, {
    points: bodyPts,
    fill: barkMid,
    seed: seed + 23,
    finish: 'rough',
    washAlpha: 0.36,
    highlightAlpha: 0.3,
    shadowAlpha: 0.34,
    hatch: true,
    hatchAlpha: 0.32,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.28,
    bottomTaperY: 47,
    bottomTaperBand: 6,
    drawClippedDetails: (g) => {
      g.moveTo(16, 36).lineTo(48, 31 - tilt * 0.5).stroke(tier2Stroke(barkDark, 1.2));
      g.moveTo(18, 42).lineTo(49, 37 - tilt * 0.5).stroke(tier2Stroke(barkDark, 1.1));
    },
  });

  // Cut end-grain rings
  const ringPts = organicEllipsePoints(12, 40 + tilt * 0.4, 6.2, 8.8, seed + 37, 0.08, 14);
  drawWashedShape(root, washLib, {
    points: ringPts,
    fill: 0xdfb884,
    seed: seed + 41,
    finish: 'smooth',
    washAlpha: 0.2,
    highlightAlpha: 0.25,
    shadowAlpha: 0.2,
    contourWidth: STROKE_OUTER * 0.9,
    contourVariance: 0.2,
    bottomTaperY: 48,
    bottomTaperBand: 5,
    drawClippedDetails: (g) => {
      g.ellipse(12, 40 + tilt * 0.4, 3.6, 5.2).stroke(tier2Stroke(0x8c5e34, 1.0));
      g.circle(12, 40 + tilt * 0.4, 1.2).fill(0x734a26);
    },
  });

  // Moss cap + grass/pebble ground-nesting seam
  const mossG = new Graphics();
  mossG.ellipse(32 + variant * 2.5, 29 - tilt * 0.4, 7.5, 3.2).fill({ color: 0x6e9445, alpha: 0.9 });
  mossG.ellipse(37 + variant * 2.5, 28 - tilt * 0.4, 4.2, 2.2).fill({ color: 0x8cb55c, alpha: 0.85 });
  drawGroundNestingTufts(mossG, 33, 47, 44, seed + 93, {
    collarAlpha: 0.3,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.9,
  });
  root.addChild(mossG);

  return bakeCraftContainer(renderer, root, size, size);
}

/**
 * Shrubs & Bushes: 4-Variant Painterly Multi-Lobe Highland Bush (`15.5 du H x 16 du W`, 72x72 canvas).
 * Built from 6-7 ruffled asymmetric sub-lobes across 3 tonal depth tiers with peeking wood twigs,
 * open tapering interior crease arcs, broken bottom silhouette, and nestled grass/pebbles.
 */
function bakeBush(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): Texture {
  const w = du(ASSET_SCALE_SPECS.bush.canvasWidthDu); // 72
  const h = du(ASSET_SCALE_SPECS.bush.canvasHeightDu); // 72
  const cx = w * 0.5; // 36
  const baseY = h - 5; // 67
  const seed = hashSeed('bush_v3', variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  const shift = (variant - 1.5) * 5;
  const colUnder = mixHex(shiftHex(0x2e562c, shift, shift, 0), 0x1c2e3e, 0.28); // Tier 1 cool dark
  const colMid = shiftHex(0x528543, shift, shift + 2, 0); // Tier 2 main body
  const colLit = shiftHex(0x78ad5a, shift, shift + 3, 0); // Tier 3 sunlit top-left
  const colSun = shiftHex(0x9ac874, shift, shift + 2, 0);

  // Small dark woody twig stems peeking from beneath lower foliage gaps
  const twigG = new Graphics();
  twigG
    .moveTo(cx - 5, baseY)
    .lineTo(cx - 9, baseY - 14)
    .moveTo(cx + 4, baseY)
    .lineTo(cx + 8, baseY - 13)
    .stroke(tier2Stroke(0x4a2f1d, 2.2));
  root.addChild(twigG);

  const lean = (variant - 1.5) * 2.2;

  // Tier 1: Cool, darker under-canopy sub-lobes (bottom-right weighted)
  const tier1Lobes: Array<[number, number, number, number, number]> = [
    [cx + 14 + lean * 0.3, baseY - 19, 14.5, 14.5, darkenHex(colUnder, 0.88)],
    [cx - 14 + lean * 0.3, baseY - 20, 14.5, 14.5, colUnder],
    [cx + 3 + lean * 0.2, baseY - 15, 15.5, 12.2, darkenHex(colUnder, 0.92)],
  ];
  tier1Lobes.forEach(([lx, ly, rx, ry, col], idx) => {
    const pts = ruffledFoliageLobePoints(lx, ly, rx, ry, seed + 11 + idx * 17, 6, 0.12, 22);
    drawWashedShape(root, washLib, {
      points: pts,
      fill: col,
      seed: seed + 41 + idx * 19,
      finish: 'smooth',
      washAlpha: 0.24,
      highlightAlpha: 0.12,
      shadowAlpha: 0.36,
      contourWidth: STROKE_OUTER * 0.92,
      contourVariance: 0.28,
      bottomTaperY: baseY - 1,
      bottomTaperBand: 8,
    });
  });

  // Tier 2: Mid-tone ruffled main foliage clusters (asymmetric storybook crown)
  const tier2Lobes: Array<[number, number, number, number, number]> = [
    [cx - 11 + lean * 0.6, baseY - 33, 14.5, 14.5, colMid],
    [cx + 11 + lean * 0.5, baseY - 31, 14.0, 13.8, shiftHex(colMid, -8, -8, 0)],
    [cx + lean * 0.7, baseY - 28, 16.5, 14.5, colMid],
  ];
  tier2Lobes.forEach(([lx, ly, rx, ry, col], idx) => {
    const pts = ruffledFoliageLobePoints(lx, ly, rx, ry, seed + 83 + idx * 23, 7, 0.12, 24);
    drawWashedShape(root, washLib, {
      points: pts,
      fill: col,
      seed: seed + 127 + idx * 29,
      finish: 'smooth',
      washAlpha: 0.25,
      highlightAlpha: 0.3,
      shadowAlpha: 0.28,
      highlightDepth: 2.3,
      shadowDepth: 2.9,
      contourWidth: STROKE_OUTER * 0.94,
      contourVariance: 0.28,
      bottomTaperY: baseY - 1,
      bottomTaperBand: 7,
    });
  });

  // Tier 3: Sunlit top-left foliage puff (top peaks at baseY - 61 = y 6 -> 15.5 du height!)
  const crownPts = ruffledFoliageLobePoints(cx - 2 + lean, baseY - 43, 16.8, 15.0, seed + 173, 7, 0.11, 26);
  drawWashedShape(root, washLib, {
    points: crownPts,
    fill: colLit,
    seed: seed + 191,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.38,
    shadowAlpha: 0.22,
    highlightDepth: 2.5,
    shadowDepth: 2.6,
    contourWidth: STROKE_OUTER * 0.96,
    contourVariance: 0.26,
    drawClippedDetails: (g) => {
      g.ellipse(cx - 7 + lean, baseY - 48, 9.5, 6.2).fill({ color: colSun, alpha: 0.62 });
      g.ellipse(cx - 12 + lean, baseY - 40, 5.8, 4.0).fill({ color: colSun, alpha: 0.45 });
    },
  });

  // Open tapering painterly interior crease arcs (never closed circles!)
  const detG = new Graphics();
  const creaseCol = darkenHex(colUnder, 0.8);
  drawTaperingCreaseArc(detG, cx - 14 + lean, baseY - 26, cx - 3 + lean, baseY - 21, cx + 8 + lean, baseY - 25, creaseCol, 1.35);
  drawTaperingCreaseArc(detG, cx - 6 + lean, baseY - 38, cx + 4 + lean, baseY - 34, cx + 14 + lean, baseY - 39, creaseCol, 1.15);
  drawTaperingCreaseArc(detG, cx - 18, baseY - 19, cx - 12, baseY - 15, cx - 6, baseY - 18, creaseCol, 1.05);

  // Occasional cream highland blossoms on variants 1 & 3
  if (variant === 1 || variant === 3) {
    const spots: [number, number][] = [
      [cx - 11 + lean, baseY - 34],
      [cx + 6 + lean, baseY - 45],
      [cx + 12 + lean, baseY - 24],
    ];
    for (const [fx, fy] of spots) {
      const jx = (rng() - 0.5) * 3.5;
      const jy = (rng() - 0.5) * 3.0;
      detG
        .circle(fx + jx, fy + jy, 2.7)
        .fill(PALETTE.parchment)
        .stroke(tier2Stroke(0x7d8a55, 0.9));
      detG.circle(fx + jx, fy + jy, 1.0).fill(0xe9c04e);
    }
  }

  // Ground-nesting root collar, grass tufts & tiny pebbles across the open bottom seam
  drawGroundNestingTufts(detG, cx, baseY - 2, 46, seed + 251, {
    collarAlpha: 0.34,
    bladeCount: 4,
    pebbleCount: 2,
    bladeScale: 0.95,
  });
  root.addChild(detG);

  return bakeCraftContainer(renderer, root, w, h);
}

interface PineTierSpec {
  apexY: number;
  halfSpan: number;
  boughDrop: number;
  scallops: number;
  underCol: number;
  mainCol: number;
  litCol: number;
  sunCol: number;
  leanX: number;
}

/**
 * Generates a sweeping, downward-drooping conical pine bough polygon (angled ~30°-40° outward)
 * with gently arched upper shoulders and soft, multi-sample rounded needle cushions along its
 * lower edge (matching the painterly feel of broadleaf foliage with zero sharp V-notches).
 */
function buildSweepingPineBoughPolygon(
  cx: number,
  apexY: number,
  halfSpan: number,
  boughDrop: number,
  scallops: number,
  seed: number
): number[] {
  const rng = createSeededRng(seed);
  const pts: number[] = [];

  // Apex shoulder slightly below top of tier so tiers interlock organically
  const topShoulderW = Math.max(4, halfSpan * 0.14);
  const leftTipX = cx - halfSpan - (rng() - 0.42) * 4.5;
  const rightTipX = cx + halfSpan + (rng() - 0.42) * 4.5;
  const leftTipY = apexY + boughDrop + (rng() - 0.5) * 4.2;
  const rightTipY = apexY + boughDrop + (rng() - 0.5) * 4.2;

  // Right sweeping concave-arching outer edge (angled downward ~30-40 degrees)
  const sideSteps = 6;
  for (let i = 0; i <= sideSteps; i++) {
    const t = i / sideSteps;
    const x = cx + topShoulderW * (1 - t) + (rightTipX - cx) * Math.pow(t, 0.93);
    const y = apexY + (rightTipY - apexY) * Math.pow(t, 0.84) + Math.sin(t * Math.PI) * -4.2;
    pts.push(x, y);
  }

  // Build organically varied cushion widths so pine fringes never look mechanically symmetric
  const count = Math.max(3, scallops);
  const weights: number[] = [];
  let totalW = 0;
  for (let i = 0; i < count; i++) {
    const w = 0.78 + rng() * 0.48;
    weights.push(w);
    totalW += w;
  }

  // Bottom fringe: soft multi-point rounded needle cushions sweeping from right tip to left tip
  let tCursor = 0;
  const subSamples = 5;
  for (let i = 0; i < count; i++) {
    const t0 = tCursor;
    const span = weights[i] / totalW;
    const t1 = i === count - 1 ? 1 : t0 + span;
    tCursor = t1;

    const cushionDepth = boughDrop * (0.14 + rng() * 0.11);
    const cushionSkew = (rng() - 0.5) * 0.16;
    const dimpleLift = boughDrop * (0.02 + rng() * 0.035);

    // Sample rounded dome profile (skip u=0 after first cushion to avoid duplicate seam vertices)
    const startS = i === 0 ? 1 : 0;
    for (let s = startS; s <= subSamples; s++) {
      const u = s / subSamples;
      // Gently skew dome peak slightly left or right for hand-painted organic irregularity
      const uShaped = Math.max(0, Math.min(1, u + Math.sin(u * Math.PI) * cushionSkew));
      const t = t0 + (t1 - t0) * uShaped;

      const bx = rightTipX + (leftTipX - rightTipX) * t;
      const baseLine = rightTipY + (leftTipY - rightTipY) * t;
      const archCenter = Math.sin(t * Math.PI) * (boughDrop * 0.22);

      // Soft rounded cushion dome (pow(sin, 0.72) yields plump pillowy needle tufts instead of spikes)
      const dome = Math.pow(Math.sin(u * Math.PI), 0.72) * cushionDepth;
      // Gentle shallow crease at cushion seams instead of sharp V-notches
      const seamLift = s === 0 || s === subSamples ? dimpleLift : 0;
      // Softly round the outermost right/left corner tips so tips never read as sharp needles
      const tipSoft = Math.sin(Math.min(1, t * 6) * (Math.PI * 0.5)) *
        Math.sin(Math.min(1, (1 - t) * 6) * (Math.PI * 0.5));

      pts.push(bx, baseLine + archCenter + dome * (0.45 + 0.55 * tipSoft) - seamLift);
    }
  }

  // Left sweeping tip & return curve up toward apex
  for (let i = sideSteps - 1; i >= 0; i--) {
    const t = i / sideSteps;
    const x = cx - topShoulderW * (1 - t) + (leftTipX - cx) * Math.pow(t, 0.93);
    const y = apexY + (leftTipY - apexY) * Math.pow(t, 0.84) + Math.sin(t * Math.PI) * -4.2;
    pts.push(x, y);
  }

  return pts;
}

/** Shared pine bough tier painter: deep under-bough shadow + main swept needles + sunlit top-left tips. */
function drawSweepingPineTier(
  root: Container,
  washLib: SurfaceWashLibrary,
  cx: number,
  spec: PineTierSpec,
  seed: number,
  drawPeekingLimbs = false
): void {
  const tierCx = cx + spec.leanX;

  if (drawPeekingLimbs) {
    const limbG = new Graphics();
    limbG
      .moveTo(cx, spec.apexY + spec.boughDrop * 0.48)
      .lineTo(tierCx - spec.halfSpan * 0.42, spec.apexY + spec.boughDrop * 0.82)
      .moveTo(cx, spec.apexY + spec.boughDrop * 0.46)
      .lineTo(tierCx + spec.halfSpan * 0.4, spec.apexY + spec.boughDrop * 0.84)
      .stroke(tier1Stroke(3.6));
    limbG
      .moveTo(cx, spec.apexY + spec.boughDrop * 0.48)
      .lineTo(tierCx - spec.halfSpan * 0.4, spec.apexY + spec.boughDrop * 0.81)
      .moveTo(cx, spec.apexY + spec.boughDrop * 0.46)
      .lineTo(tierCx + spec.halfSpan * 0.38, spec.apexY + spec.boughDrop * 0.83)
      .stroke({ width: 1.9, color: 0x5c3822 });
    root.addChild(limbG);
  }

  // Deep cool pine-teal under-bough shadow skirt peeking below the swept needle fringe
  const underPts = buildSweepingPineBoughPolygon(
    tierCx + 2.2,
    spec.apexY + 7.5,
    spec.halfSpan * 0.94,
    spec.boughDrop * 1.03,
    Math.max(4, spec.scallops - 1),
    seed + 13
  );
  drawWashedShape(root, washLib, {
    points: underPts,
    fill: spec.underCol,
    seed: seed + 19,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.08,
    shadowAlpha: 0.42,
    contourWidth: STROKE_OUTER * 0.96,
    contourVariance: 0.24,
  });

  // Main sweeping downward-drooping bough skirt
  const mainPts = buildSweepingPineBoughPolygon(
    tierCx,
    spec.apexY,
    spec.halfSpan,
    spec.boughDrop,
    spec.scallops,
    seed + 37
  );
  drawWashedShape(root, washLib, {
    points: mainPts,
    fill: spec.mainCol,
    seed: seed + 47,
    finish: 'rough',
    washAlpha: 0.26,
    highlightAlpha: 0.34,
    shadowAlpha: 0.32,
    highlightDepth: 2.6,
    shadowDepth: 3.4,
    contourWidth: STROKE_OUTER * 1.04,
    contourVariance: 0.26,
    drawClippedDetails: (g) => {
      // Sunlit top-left sweeping needle shoulder fan
      g.moveTo(tierCx - 2, spec.apexY + 2)
        .quadraticCurveTo(
          tierCx - spec.halfSpan * 0.36,
          spec.apexY + spec.boughDrop * 0.28,
          tierCx - spec.halfSpan * 0.8,
          spec.apexY + spec.boughDrop * 0.86
        )
        .lineTo(tierCx - spec.halfSpan * 0.22, spec.apexY + spec.boughDrop * 0.72)
        .closePath()
        .fill({ color: spec.litCol, alpha: 0.56 });

      // Crisp warm sunlit needle streak on uppermost left slope
      g.moveTo(tierCx - 4, spec.apexY + 5)
        .quadraticCurveTo(
          tierCx - spec.halfSpan * 0.28,
          spec.apexY + spec.boughDrop * 0.28,
          tierCx - spec.halfSpan * 0.62,
          spec.apexY + spec.boughDrop * 0.62
        )
        .stroke({ width: 3.2, color: spec.sunCol, alpha: 0.32, cap: 'round' });

      // Subtle cool shading sweeping down the right underside
      g.moveTo(tierCx + 4, spec.apexY + 4)
        .quadraticCurveTo(
          tierCx + spec.halfSpan * 0.38,
          spec.apexY + spec.boughDrop * 0.42,
          tierCx + spec.halfSpan * 0.88,
          spec.apexY + spec.boughDrop * 0.96
        )
        .lineTo(tierCx + spec.halfSpan * 0.25, spec.apexY + spec.boughDrop * 0.98)
        .closePath()
        .fill({ color: spec.underCol, alpha: 0.38 });

      // Open tapering needle-cluster parting lines radiating softly down from center
      const creaseCount = spec.halfSpan > 48 ? 3 : 2;
      for (let c = 0; c < creaseCount; c++) {
        const frac = (c - (creaseCount - 1) * 0.5) * 0.42;
        const xStart = tierCx + frac * spec.halfSpan * 0.4;
        const xEnd = tierCx + frac * spec.halfSpan * 0.95;
        drawTaperingCreaseArc(
          g,
          xStart,
          spec.apexY + spec.boughDrop * 0.36,
          (xStart + xEnd) * 0.5,
          spec.apexY + spec.boughDrop * 0.66,
          xEnd,
          spec.apexY + spec.boughDrop * 0.88,
          darkenHex(spec.underCol, 0.72),
          1.25
        );
      }
    },
  });
}

function getPinePaletteAndLean(variant: Variant4) {
  const shift = (variant - 1.5) * 5;
  return {
    windLean: (variant - 1.5) * 2.0,
    colDeep: mixHex(shiftHex(0x133e33, shift, shift, 0), 0x132436, 0.28),
    colMid1: shiftHex(0x1c5642, shift, shift + 2, 0),
    colMid2: shiftHex(0x286e51, shift, shift + 3, 0),
    colLit: shiftHex(0x3c8f65, shift, shift + 4, 0),
    colSun: shiftHex(0x62b484, shift, shift + 3, 0),
  };
}

/**
 * Towering Pine Tree TRUNK + LOWEST BOUGH TIER (`entityLayer`, 4 structural variants):
 * Flared roots (`2-3 du` outward flare), broken vertical bark fissures, open bottom seam,
 * and **Tier 1 (widest drooping bough skirt)** so the player standing immediately south of
 * the trunk is NEVER obscured behind lower wide boughs on `frontLayer`.
 */
function buildPineTreeTrunkContent(
  root: Container,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): void {
  const w = du(ASSET_SCALE_SPECS.pine_tree.canvasWidthDu); // 184
  const h = du(ASSET_SCALE_SPECS.pine_tree.canvasHeightDu); // 240
  const cx = w * 0.5; // 92
  const baseY = h - 8; // 232
  const seed = hashSeed('pine_trunk_v3', variant);
  const rng = createSeededRng(seed);
  const lean = (variant - 1.5) * 1.4;
  const pal = getPinePaletteAndLean(variant);

  // Flared root buttresses flaring 2-3 du (10-12px) outward at ground contact
  const flareL = 23 + (variant % 2) * 3;
  const flareR = 23 + ((variant + 1) % 2) * 3;
  const trunkPts = jitterPolygon(
    [
      cx - 10.5 + lean,
      baseY - 78,
      cx + 10.5 + lean,
      baseY - 78,
      cx + 13.5,
      baseY - 18,
      cx + flareR,
      baseY,
      cx + 7,
      baseY - 2.5,
      cx - 6,
      baseY - 2.5,
      cx - flareL,
      baseY,
      cx - 13.5,
      baseY - 18,
    ],
    seed + 5,
    0.95
  );

  const barkBase = shiftHex(0x7c5033, (variant - 1.5) * 6, (variant - 1.5) * 4, 0);
  const barkLine = darkenHex(barkBase, 0.56);

  drawWashedShape(root, washLib, {
    points: trunkPts,
    fill: barkBase,
    seed: seed + 17,
    finish: 'rough',
    washAlpha: 0.4,
    highlightAlpha: 0.24,
    shadowAlpha: 0.36,
    hatch: true,
    hatchAlpha: 0.34,
    contourWidth: STROKE_OUTER * 1.06,
    contourVariance: 0.28,
    bottomTaperY: baseY,
    bottomTaperBand: 8,
    drawClippedDetails: (g) => {
      g.moveTo(cx - 4 + lean * 0.5, baseY - 64).lineTo(cx - 5, baseY - 34).stroke(tier2Stroke(barkLine, 1.35));
      g.moveTo(cx - 6, baseY - 28).lineTo(cx - 12, baseY - 6).stroke(tier2Stroke(barkLine, 1.2));
      g.moveTo(cx + 3 + lean * 0.5, baseY - 56).lineTo(cx + 4.5, baseY - 22).stroke(tier2Stroke(barkLine, 1.25));
      g.moveTo(cx + 6, baseY - 18).lineTo(cx + 12, baseY - 5).stroke(tier2Stroke(barkLine, 1.15));
      if (variant % 2 === 0) {
        g.ellipse(cx + (rng() - 0.5) * 5, baseY - 38, 2.6, 4.2).stroke(tier2Stroke(barkLine, 1.1));
      }
    },
  });

  // Ground-nesting root collar, grass tufts & pebbles crossing the open bottom seam
  const nestG = new Graphics();
  drawGroundNestingTufts(nestG, cx, baseY - 1, 48, seed + 67, {
    collarAlpha: 0.36,
    bladeCount: 4,
    pebbleCount: 3,
    bladeScale: 1.05,
  });
  root.addChild(nestG);

  // Tier 1 (lowest widest sweeping bough skirt) lives in entityLayer alongside the trunk
  // so the Farmer standing south of the pine correctly sorts IN FRONT of its wide lower skirt.
  drawSweepingPineTier(
    root,
    washLib,
    cx,
    {
      apexY: baseY - 118,
      halfSpan: 78,
      boughDrop: 52,
      scallops: 7,
      underCol: pal.colDeep,
      mainCol: pal.colMid1,
      litCol: pal.colMid2,
      sunCol: pal.colLit,
      leanX: pal.windLean * 0.35,
    },
    hashSeed('pine_tier1_v4', variant),
    true
  );
}

/**
 * Towering Pine Tree UPPER CANOPY (`frontLayer`, 4 structural variants, 56 du H x 42 du W):
 * Sweeping downward-drooping conical Tiers 2–4 angled outward ~30°–40° tapering cleanly
 * to a pointed evergreen spire tip (Tier 1 lives in the Y-sorted trunk layer).
 */
function buildPineTreeCanopyContent(
  root: Container,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): void {
  const w = du(ASSET_SCALE_SPECS.pine_tree.canvasWidthDu); // 184
  const h = du(ASSET_SCALE_SPECS.pine_tree.canvasHeightDu); // 240
  const cx = w * 0.5; // 92
  const baseY = h - 8; // 232
  const seed = hashSeed('pine_canopy_v4', variant);
  const pal = getPinePaletteAndLean(variant);

  const upperTiers: PineTierSpec[] = [
    {
      apexY: baseY - 156,
      halfSpan: 64,
      boughDrop: 50,
      scallops: 6,
      underCol: pal.colDeep,
      mainCol: pal.colMid2,
      litCol: pal.colLit,
      sunCol: pal.colSun,
      leanX: pal.windLean * 0.65,
    },
    {
      apexY: baseY - 190,
      halfSpan: 48,
      boughDrop: 46,
      scallops: 5,
      underCol: pal.colMid1,
      mainCol: pal.colMid2,
      litCol: pal.colLit,
      sunCol: pal.colSun,
      leanX: pal.windLean * 1.0,
    },
    {
      apexY: baseY - 224,
      halfSpan: 31,
      boughDrop: 42,
      scallops: 4,
      underCol: pal.colMid1,
      mainCol: pal.colLit,
      litCol: pal.colSun,
      sunCol: shiftHex(pal.colSun, 14, 14, 10),
      leanX: pal.windLean * 1.35,
    },
  ];

  upperTiers.forEach((tier, idx) => {
    drawSweepingPineTier(root, washLib, cx, tier, seed + idx * 97, idx === 0);
  });

  // Tapered pointed evergreen spire crest peaking cleanly near y = 8 (56 du total height)
  const spireX = cx + pal.windLean * 1.55;
  const spirePts = [
    spireX,
    baseY - 225,
    spireX + 9,
    baseY - 208,
    spireX + 14,
    baseY - 198,
    spireX + 6,
    baseY - 201,
    spireX,
    baseY - 196,
    spireX - 6,
    baseY - 201,
    spireX - 14,
    baseY - 198,
    spireX - 9,
    baseY - 208,
  ];
  drawWashedShape(root, washLib, {
    points: spirePts,
    fill: pal.colLit,
    seed: seed + 409,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.44,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER * 0.94,
    contourVariance: 0.22,
    drawClippedDetails: (g) => {
      g.moveTo(spireX - 1, baseY - 223)
        .lineTo(spireX - 10, baseY - 200)
        .lineTo(spireX - 1, baseY - 204)
        .closePath()
        .fill({ color: pal.colSun, alpha: 0.62 });
    },
  });
}

/**
 * Towering Broadleaf Tree TRUNK (`entityLayer`, 4 structural variants):
 * Flared organic root buttresses (`2-3 du` flare), upper branch forks, broken bark fissures,
 * tapered open bottom silhouette (`bottomTaperY`), and grounded grass/pebble nesting.
 */
function buildCanopyTreeTrunkContent(
  root: Container,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): void {
  const w = du(ASSET_SCALE_SPECS.canopy_tree.canvasWidthDu); // 192
  const h = du(ASSET_SCALE_SPECS.canopy_tree.canvasHeightDu); // 224
  const cx = w * 0.5; // 96
  const baseY = h - 8; // 216
  const seed = hashSeed('canopy_trunk_v2', variant);
  const lean = (variant - 1.5) * 1.8;

  const barkBase = shiftHex(0x825536, (variant - 1.5) * 6, (variant - 1.5) * 4, 0);
  const barkLine = darkenHex(barkBase, 0.56);

  // Upper forked limbs rising into the lower canopy gaps
  const forkG = new Graphics();
  forkG
    .moveTo(cx - 4 + lean, baseY - 82)
    .quadraticCurveTo(cx - 18 + lean, baseY - 104, cx - 34 + lean, baseY - 116)
    .stroke(tier1Stroke(8.5));
  forkG
    .moveTo(cx - 4 + lean, baseY - 82)
    .quadraticCurveTo(cx - 18 + lean, baseY - 104, cx - 34 + lean, baseY - 116)
    .stroke({ width: 5.0, color: darkenHex(barkBase, 0.85), cap: 'round' });
  forkG
    .moveTo(cx + 5 + lean, baseY - 84)
    .quadraticCurveTo(cx + 20 + lean, baseY - 104, cx + 34 + lean, baseY - 114)
    .stroke(tier1Stroke(8.0));
  forkG
    .moveTo(cx + 5 + lean, baseY - 84)
    .quadraticCurveTo(cx + 20 + lean, baseY - 104, cx + 34 + lean, baseY - 114)
    .stroke({ width: 4.5, color: darkenHex(barkBase, 0.78), cap: 'round' });
  root.addChild(forkG);

  // Broad flared root buttresses (`2-3 du` outward flare) + open tapered bottom seam
  const rootL = 28 + (variant % 2) * 3;
  const rootR = 28 + ((variant + 1) % 2) * 3;
  const trunkPts = jitterPolygon(
    [
      cx - 13 + lean,
      baseY - 94,
      cx + 13 + lean,
      baseY - 94,
      cx + 15.5,
      baseY - 22,
      cx + rootR,
      baseY,
      cx + 9,
      baseY - 3,
      cx - 8,
      baseY - 3,
      cx - rootL,
      baseY,
      cx - 15.5,
      baseY - 22,
    ],
    seed + 11,
    1.0
  );
  drawWashedShape(root, washLib, {
    points: trunkPts,
    fill: barkBase,
    seed: seed + 23,
    finish: 'rough',
    washAlpha: 0.4,
    highlightAlpha: 0.26,
    shadowAlpha: 0.36,
    hatch: true,
    hatchAlpha: 0.34,
    contourWidth: STROKE_OUTER * 1.08,
    contourVariance: 0.28,
    bottomTaperY: baseY,
    bottomTaperBand: 8,
    drawClippedDetails: (g) => {
      g.moveTo(cx - 5 + lean * 0.5, baseY - 80).lineTo(cx - 6, baseY - 40).stroke(tier2Stroke(barkLine, 1.4));
      g.moveTo(cx - 7, baseY - 32).lineTo(cx - 16, baseY - 6).stroke(tier2Stroke(barkLine, 1.25));
      g.moveTo(cx + 4 + lean * 0.5, baseY - 72).lineTo(cx + 6, baseY - 28).stroke(tier2Stroke(barkLine, 1.3));
      g.moveTo(cx + 8, baseY - 22).lineTo(cx + 17, baseY - 5).stroke(tier2Stroke(barkLine, 1.2));
      // Bark knot
      g.ellipse(cx + (variant - 1.5) * 2.5, baseY - 48, 3.4, 5.2).stroke(tier2Stroke(barkLine, 1.2));
    },
  });

  // Ground-nesting root collar, meadow grass blades & pebbles across the open bottom seam
  const nestG = new Graphics();
  drawGroundNestingTufts(nestG, cx, baseY - 1, 56, seed + 89, {
    collarAlpha: 0.36,
    bladeCount: 5,
    pebbleCount: 3,
    bladeScale: 1.08,
  });
  root.addChild(nestG);
}

/**
 * Towering Broadleaf Canopy (`frontLayer`, 4 structural variants, 52 du H x 44 du W):
 * 8 overlapping asymmetric ruffled sub-lobes across 3 tonal depth tiers, with peeking dark
 * woody branch tips in lower canopy gaps and open tapering painterly crease arcs.
 */
function buildCanopyTreeCanopyContent(
  root: Container,
  washLib: SurfaceWashLibrary,
  variant: Variant4
): void {
  const w = du(ASSET_SCALE_SPECS.canopy_tree.canvasWidthDu); // 192
  const h = du(ASSET_SCALE_SPECS.canopy_tree.canvasHeightDu); // 224
  const cx = w * 0.5; // 96
  const baseY = h - 8; // 216
  const seed = hashSeed('canopy_tree_v3', variant);
  const rng = createSeededRng(seed);
  const shift = (variant - 1.5) * 6;
  const lean = (variant - 1.5) * 3.5;

  const colUnder = mixHex(shiftHex(0x184e3b, shift, shift, 0), 0x16293d, 0.28); // Tier 1 cool dark
  const colMid = shiftHex(0x2d7b57, shift, shift + 4, 0); // Tier 2 main body
  const colLit = shiftHex(0x4ba56f, shift, shift + 5, 0); // Tier 3 sunlit puffs
  const colSun = shiftHex(0x74c686, shift, shift + 4, 0);

  // Tier 1: Cool darker under-canopy sub-lobes (bottom-right weighted)
  const underLobes: Array<[number, number, number, number, number]> = [
    [cx + 46 + lean * 0.3, baseY - 114, 34, 30, darkenHex(colUnder, 0.86)],
    [cx - 46 + lean * 0.3, baseY - 116, 34, 30, colUnder],
    [cx + 10 + lean * 0.2, baseY - 106, 36, 26, darkenHex(colUnder, 0.9)],
  ];
  underLobes.forEach(([lx, ly, rx, ry, col], idx) => {
    const pts = ruffledFoliageLobePoints(lx, ly, rx, ry, seed + idx * 29, 7, 0.12, 26);
    drawWashedShape(root, washLib, {
      points: pts,
      fill: col,
      seed: seed + 60 + idx * 31,
      finish: 'smooth',
      washAlpha: 0.26,
      highlightAlpha: 0.12,
      shadowAlpha: 0.38,
      contourWidth: STROKE_OUTER * 1.04,
      contourVariance: 0.3,
    });
  });

  // Peeking dark wood branches showing between lower canopy sub-lobes
  const branchPeek = new Graphics();
  branchPeek
    .moveTo(cx - 20 + lean * 0.3, baseY - 102)
    .lineTo(cx - 34 + lean * 0.3, baseY - 116)
    .moveTo(cx + 18 + lean * 0.3, baseY - 102)
    .lineTo(cx + 32 + lean * 0.3, baseY - 115)
    .stroke(tier1Stroke(5.2));
  branchPeek
    .moveTo(cx - 20 + lean * 0.3, baseY - 102)
    .lineTo(cx - 34 + lean * 0.3, baseY - 116)
    .moveTo(cx + 18 + lean * 0.3, baseY - 102)
    .lineTo(cx + 32 + lean * 0.3, baseY - 115)
    .stroke({ width: 2.6, color: 0x623d25, cap: 'round' });
  root.addChild(branchPeek);

  // Tier 2: Mid-tone ruffled main foliage clusters (5 overlapping asymmetric sub-lobes)
  const midLobes: Array<[number, number, number, number, number]> = [
    [cx - 34 + lean * 0.6, baseY - 144, 34, 30, colMid],
    [cx + 36 + lean * 0.5, baseY - 142, 34, 30, shiftHex(colMid, -8, -8, 0)],
    [cx - 6 + lean * 0.4, baseY - 122, 38, 28, colMid],
  ];
  midLobes.forEach(([lx, ly, rx, ry, col], idx) => {
    const jx = (rng() - 0.5) * 4;
    const jy = (rng() - 0.5) * 4;
    const pts = ruffledFoliageLobePoints(lx + jx, ly + jy, rx, ry, seed + 140 + idx * 37, 7, 0.12, 26);
    drawWashedShape(root, washLib, {
      points: pts,
      fill: col,
      seed: seed + 200 + idx * 41,
      finish: 'smooth',
      washAlpha: 0.25,
      highlightAlpha: 0.3,
      shadowAlpha: 0.28,
      highlightDepth: 2.8,
      shadowDepth: 3.6,
      contourWidth: STROKE_OUTER * 1.05,
      contourVariance: 0.3,
    });
  });

  // Tier 3: Sunlit warm top-left crown clusters (peaking at y ~ 8 -> 208px = 52 du total height!)
  const sunLobes: Array<[number, number, number, number, number]> = [
    [cx + 12 + lean * 0.8, baseY - 166, 34, 30, colLit],
    [cx - 18 + lean, baseY - 172, 36, 32, colLit],
  ];
  sunLobes.forEach(([lx, ly, rx, ry, col], idx) => {
    const pts = ruffledFoliageLobePoints(lx, ly, rx, ry, seed + 280 + idx * 43, 8, 0.11, 28);
    drawWashedShape(root, washLib, {
      points: pts,
      fill: col,
      seed: seed + 320 + idx * 47,
      finish: 'smooth',
      washAlpha: 0.24,
      highlightAlpha: 0.4,
      shadowAlpha: 0.24,
      highlightDepth: 3.0,
      shadowDepth: 3.4,
      contourWidth: STROKE_OUTER * 1.06,
      contourVariance: 0.28,
    });
  });

  // Painterly sunlit top-left leaf puffs & open tapering interior crease arcs
  const detG = new Graphics();
  detG.ellipse(cx - 24 + lean, baseY - 182, 22, 13).fill({ color: colSun, alpha: 0.58 });
  detG.ellipse(cx - 42 + lean * 0.6, baseY - 150, 15, 10).fill({ color: colSun, alpha: 0.44 });
  detG.ellipse(cx + 8 + lean * 0.8, baseY - 176, 14, 9).fill({ color: colSun, alpha: 0.38 });

  const creaseCol = darkenHex(colUnder, 0.78);
  drawTaperingCreaseArc(detG, cx - 44 + lean * 0.5, baseY - 134, cx - 22 + lean * 0.5, baseY - 125, cx - 2 + lean * 0.5, baseY - 134, creaseCol, 1.55);
  drawTaperingCreaseArc(detG, cx + 4 + lean * 0.5, baseY - 138, cx + 24 + lean * 0.5, baseY - 130, cx + 44 + lean * 0.5, baseY - 139, creaseCol, 1.45);
  drawTaperingCreaseArc(detG, cx - 24 + lean * 0.7, baseY - 156, cx - 4 + lean * 0.7, baseY - 148, cx + 18 + lean * 0.7, baseY - 158, creaseCol, 1.35);
  drawTaperingCreaseArc(detG, cx - 22, baseY - 110, cx, baseY - 102, cx + 22, baseY - 111, creaseCol, 1.4);
  root.addChild(detG);
}

export function compileFoliageCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): FoliageTextures {
  const crop0_0 = bakeCropStage(renderer, washLib, 0, 'arabica', 0);
  const crop0_1 = bakeCropStage(renderer, washLib, 0, 'arabica', 1);
  const crop0_2 = bakeCropStage(renderer, washLib, 0, 'arabica', 2);
  const crop1_0 = bakeCropStage(renderer, washLib, 1, 'arabica', 0);
  const crop1_1 = bakeCropStage(renderer, washLib, 1, 'arabica', 1);
  const crop1_2 = bakeCropStage(renderer, washLib, 1, 'arabica', 2);
  const crop2_0 = bakeCropStage(renderer, washLib, 2, 'arabica', 0);
  const crop2_1 = bakeCropStage(renderer, washLib, 2, 'arabica', 1);
  const crop2_2 = bakeCropStage(renderer, washLib, 2, 'arabica', 2);
  const crop3_0 = bakeCropStage(renderer, washLib, 3, 'arabica', 0);
  const crop3_1 = bakeCropStage(renderer, washLib, 3, 'arabica', 1);
  const crop3_2 = bakeCropStage(renderer, washLib, 3, 'arabica', 2);
  const cropBourbon3_0 = bakeCropStage(renderer, washLib, 3, 'bourbon', 0);
  const cropBourbon3_1 = bakeCropStage(renderer, washLib, 3, 'bourbon', 1);
  const cropBourbon3_2 = bakeCropStage(renderer, washLib, 3, 'bourbon', 2);
  const cropGeisha3_0 = bakeCropStage(renderer, washLib, 3, 'geisha', 0);
  const cropGeisha3_1 = bakeCropStage(renderer, washLib, 3, 'geisha', 1);
  const cropGeisha3_2 = bakeCropStage(renderer, washLib, 3, 'geisha', 2);

  const boulder0 = bakeBoulder(renderer, washLib, 0);
  const boulder1 = bakeBoulder(renderer, washLib, 1);
  const boulder2 = bakeBoulder(renderer, washLib, 2);
  const boulder3 = bakeBoulder(renderer, washLib, 3);

  const weed0 = bakeWeed(renderer, washLib, 0);
  const weed1 = bakeWeed(renderer, washLib, 1);
  const weed2 = bakeWeed(renderer, washLib, 2);
  const weed3 = bakeWeed(renderer, washLib, 3);

  const log0 = bakeFallenLog(renderer, washLib, 0);
  const log1 = bakeFallenLog(renderer, washLib, 1);
  const log2 = bakeFallenLog(renderer, washLib, 2);
  const log3 = bakeFallenLog(renderer, washLib, 3);

  const bush0 = bakeBush(renderer, washLib, 0);
  const bush1 = bakeBush(renderer, washLib, 1);
  const bush2 = bakeBush(renderer, washLib, 2);
  const bush3 = bakeBush(renderer, washLib, 3);

  // Pine tree split (4 trunk variants + 4 canopy variants) & full preview
  const pineW = du(ASSET_SCALE_SPECS.pine_tree.canvasWidthDu);
  const pineH = du(ASSET_SCALE_SPECS.pine_tree.canvasHeightDu);
  const bakePineTrunk = (v: Variant4) => {
    const c = new Container();
    buildPineTreeTrunkContent(c, washLib, v);
    return bakeCraftContainer(renderer, c, pineW, pineH);
  };
  const pineTrunk0 = bakePineTrunk(0);
  const pineTrunk1 = bakePineTrunk(1);
  const pineTrunk2 = bakePineTrunk(2);
  const pineTrunk3 = bakePineTrunk(3);

  const bakePineCanopy = (v: Variant4) => {
    const c = new Container();
    buildPineTreeCanopyContent(c, washLib, v);
    return bakeCraftContainer(renderer, c, pineW, pineH);
  };
  const pineCanopy0 = bakePineCanopy(0);
  const pineCanopy1 = bakePineCanopy(1);
  const pineCanopy2 = bakePineCanopy(2);
  const pineCanopy3 = bakePineCanopy(3);

  const pineFullRoot = new Container();
  buildPineTreeTrunkContent(pineFullRoot, washLib, 0);
  buildPineTreeCanopyContent(pineFullRoot, washLib, 0);
  const pine_tree = bakeCraftContainer(renderer, pineFullRoot, pineW, pineH);

  // Broadleaf canopy tree split (4 trunk variants + 4 canopy variants) & full preview
  const canW = du(ASSET_SCALE_SPECS.canopy_tree.canvasWidthDu);
  const canH = du(ASSET_SCALE_SPECS.canopy_tree.canvasHeightDu);
  const bakeCanopyTrunk = (v: Variant4) => {
    const c = new Container();
    buildCanopyTreeTrunkContent(c, washLib, v);
    return bakeCraftContainer(renderer, c, canW, canH);
  };
  const canTrunk0 = bakeCanopyTrunk(0);
  const canTrunk1 = bakeCanopyTrunk(1);
  const canTrunk2 = bakeCanopyTrunk(2);
  const canTrunk3 = bakeCanopyTrunk(3);

  const bakeCanopy = (v: Variant4) => {
    const c = new Container();
    buildCanopyTreeCanopyContent(c, washLib, v);
    return bakeCraftContainer(renderer, c, canW, canH);
  };
  const canCanopy0 = bakeCanopy(0);
  const canCanopy1 = bakeCanopy(1);
  const canCanopy2 = bakeCanopy(2);
  const canCanopy3 = bakeCanopy(3);

  const canFullRoot = new Container();
  buildCanopyTreeTrunkContent(canFullRoot, washLib, 0);
  buildCanopyTreeCanopyContent(canFullRoot, washLib, 0);
  const canopy_tree = bakeCraftContainer(renderer, canFullRoot, canW, canH);

  return {
    crop_stage_0: crop0_0,
    crop_stage_0_0: crop0_0,
    crop_stage_0_1: crop0_1,
    crop_stage_0_2: crop0_2,
    crop_stage_1: crop1_0,
    crop_stage_1_0: crop1_0,
    crop_stage_1_1: crop1_1,
    crop_stage_1_2: crop1_2,
    crop_stage_2: crop2_0,
    crop_stage_2_0: crop2_0,
    crop_stage_2_1: crop2_1,
    crop_stage_2_2: crop2_2,
    crop_stage_3: crop3_0,
    crop_stage_3_0: crop3_0,
    crop_stage_3_1: crop3_1,
    crop_stage_3_2: crop3_2,
    crop_bourbon_stage_3: cropBourbon3_0,
    crop_bourbon_stage_3_0: cropBourbon3_0,
    crop_bourbon_stage_3_1: cropBourbon3_1,
    crop_bourbon_stage_3_2: cropBourbon3_2,
    crop_geisha_stage_3: cropGeisha3_0,
    crop_geisha_stage_3_0: cropGeisha3_0,
    crop_geisha_stage_3_1: cropGeisha3_1,
    crop_geisha_stage_3_2: cropGeisha3_2,

    boulder: boulder0,
    boulder_0: boulder0,
    boulder_1: boulder1,
    boulder_2: boulder2,
    boulder_3: boulder3,
    weed: weed0,
    weed_0: weed0,
    weed_1: weed1,
    weed_2: weed2,
    weed_3: weed3,
    log: log0,
    log_0: log0,
    log_1: log1,
    log_2: log2,
    log_3: log3,

    bush: bush0,
    bush_0: bush0,
    bush_1: bush1,
    bush_2: bush2,
    bush_3: bush3,

    pine_tree,
    pine_tree_trunk: pineTrunk0,
    pine_tree_trunk_0: pineTrunk0,
    pine_tree_trunk_1: pineTrunk1,
    pine_tree_trunk_2: pineTrunk2,
    pine_tree_trunk_3: pineTrunk3,
    pine_tree_canopy: pineCanopy0,
    pine_tree_canopy_0: pineCanopy0,
    pine_tree_canopy_1: pineCanopy1,
    pine_tree_canopy_2: pineCanopy2,
    pine_tree_canopy_3: pineCanopy3,

    canopy_tree,
    canopy_tree_trunk: canTrunk0,
    canopy_tree_trunk_0: canTrunk0,
    canopy_tree_trunk_1: canTrunk1,
    canopy_tree_trunk_2: canTrunk2,
    canopy_tree_trunk_3: canTrunk3,
    canopy_tree_canopy: canCanopy0,
    canopy_tree_canopy_0: canCanopy0,
    canopy_tree_canopy_1: canCanopy1,
    canopy_tree_canopy_2: canCanopy2,
    canopy_tree_canopy_3: canCanopy3,
  };
}
