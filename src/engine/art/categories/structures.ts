/**
 * Category Compiler: Structures & Connected Fences.
 * Enforces character-relative architectural clearances (`>= 30 du` doorway & eave clearance
 * against the `25 du` Farmer) alongside Pass 1 + Pass 2 grounded craft:
 * - Farm Cabin: `70 du H x 60 du W` (`256x296` logical), `31 du` timber doorway, interior plank/stone
 *   breakup, chipped roof shingles, soft 3-5 du South foundation shadow skirt & base grass nesting.
 * - Covered Drying Shed: `56 du H x 40 du W` (`176x232` logical), `31 du` eave clearance, pegged
 *   timber joinery, South shadow skirt & grounded corner posts.
 * - Connected Fences: 16 cardinal masks x 4 structural wood-grain/wear variants (`fence_mask_variants`)
 *   with tapered open bottom posts, South shadow skirts, and base grass sprigs.
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { createSeededRng, hashSeed } from '../../prng';
import { PALETTE, STROKE_INNER, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  darkenHex,
  drawGroundNestingTufts,
  drawWashedShape,
  jitterPolygon,
  organicEllipsePoints,
  organicRoundedRectPoints,
  shiftHex,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';
import {
  ASSET_SCALE_SPECS,
  BIT_E,
  BIT_N,
  BIT_S,
  BIT_W,
  CARDINAL_MASK_COUNT,
  hasCardinalNeighbor,
} from '../scaleBudget';
import { DryingRackVisualState, appendDryingRackContent } from './props';

export interface StructuresTextures {
  cabin: Texture;
  cabin_base: Texture;
  cabin_roof: Texture;

  drying_shed_empty: Texture;
  drying_shed_drying: Texture;
  drying_shed_drying_bourbon: Texture;
  drying_shed_drying_geisha: Texture;
  drying_shed_ready: Texture;

  drying_shed_base_empty: Texture;
  drying_shed_base_drying: Texture;
  drying_shed_base_drying_bourbon: Texture;
  drying_shed_base_drying_geisha: Texture;
  drying_shed_base_ready: Texture;
  drying_shed_roof: Texture;

  fence: Texture;
  fence_masks: Texture[]; // length 16 (default variant 0)
  fence_mask_variants: Texture[][]; // [mask 0..15][variant 0..3]
}

/**
 * Farm Cabin LOWER BASE (`entityLayer`) inside `64x74 du` (`256x296` logical).
 * Includes 3-5 du cool-umber South foundation shadow skirt, plank/stone interior breakup,
 * iron fasteners, broken-bottom porch/plinth seam, and meadow grass nesting.
 */
function buildCabinBaseContent(root: Container, washLib: SurfaceWashLibrary): void {
  const ox = 16;

  // 1. Soft 3-5 du cool-umber South directional shadow skirt planting the Cabin into the terrace
  const skirtG = new Graphics();
  skirtG.roundRect(ox + 10, 276, 212, 16, 6).fill({ color: 0x262115, alpha: 0.16 });
  skirtG.roundRect(ox + 14, 278, 206, 11, 5).fill({ color: 0x262115, alpha: 0.22 });
  skirtG.roundRect(ox + 44, 286, 80, 9, 4).fill({ color: 0x262115, alpha: 0.28 });
  root.addChild(skirtG);

  // Right lean-to wood shed wall (y = 176..270) with vertical board-and-batten seams & fasteners
  const shedWallPts = organicRoundedRectPoints(ox + 178, 176, 40, 94, 3, 4101, 0.48);
  drawWashedShape(root, washLib, {
    points: shedWallPts,
    fill: 0x7c5131,
    seed: 4103,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.16,
    shadowAlpha: 0.34,
    hatch: true,
    hatchAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    bottomTaperY: 270,
    bottomTaperBand: 7,
    drawClippedDetails: (g) => {
      for (let bx = ox + 188; bx < ox + 216; bx += 10) {
        g.moveTo(bx, 178).lineTo(bx, 268).stroke(tier2Stroke(0x4e301a, 1.1));
        g.circle(bx - 5, 188, 1.0).fill(0x442a16);
        g.circle(bx - 5, 258, 1.0).fill(0x442a16);
      }
    },
  });

  // Burlap sack under lean-to shed
  const sackPts = organicEllipsePoints(ox + 196, 244, 13, 14, 4109, 0.08, 14);
  drawWashedShape(root, washLib, {
    points: sackPts,
    fill: 0xd6b485,
    seed: 4111,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.26,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER * 0.9,
    contourVariance: 0.2,
  });

  // Wooden shipping crate beside porch with plank seams, corner wear & nail heads
  const cratePts = organicRoundedRectPoints(ox + 184, 246, 30, 28, 3, 4117, 0.45);
  drawWashedShape(root, washLib, {
    points: cratePts,
    fill: PALETTE.woodLight,
    seed: 4121,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.28,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    bottomTaperY: 274,
    bottomTaperBand: 5,
    drawClippedDetails: (g) => {
      g.moveTo(ox + 186, 255).lineTo(ox + 212, 255).stroke(tier2Stroke(0x7c502c, 1.0));
      g.moveTo(ox + 186, 265).lineTo(ox + 212, 265).stroke(tier2Stroke(0x7c502c, 1.0));
      g.moveTo(ox + 188, 252).lineTo(ox + 210, 270).stroke(tier2Stroke(0x734928, 1.3));
      g.moveTo(ox + 210, 252).lineTo(ox + 188, 270).stroke(tier2Stroke(0x734928, 1.1));
      g.circle(ox + 188, 250, 1.0).fill(0x4b2f19);
      g.circle(ox + 210, 250, 1.0).fill(0x4b2f19);
    },
  });

  // Main cream-plaster cabin facade (x = ox+14..ox+178, y = 136..272)
  const facadePts = organicRoundedRectPoints(ox + 14, 136, 164, 136, 2, 4129, 0.48);
  drawWashedShape(root, washLib, {
    points: facadePts,
    fill: 0xf7ebd4,
    seed: 4133,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.22,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER * 1.1,
    contourVariance: 0.16,
    bottomTaperY: 272,
    bottomTaperBand: 6,
    drawClippedDetails: (g) => {
      // Subtle plaster wall texture hairlines & weathering marks
      g.moveTo(ox + 32, 164).lineTo(ox + 38, 174).lineTo(ox + 35, 184).stroke(tier2Stroke(0xd4c2a3, 0.9));
      g.moveTo(ox + 118, 232).lineTo(ox + 126, 238).stroke(tier2Stroke(0xd4c2a3, 0.85));
      // Stone foundation plinth with staggered irregular ashlar joints
      g.rect(ox + 14, 252, 164, 20).fill(0xd4be9c).stroke(tier2Stroke(0x9a8465, 1.35));
      g.moveTo(ox + 16, 262).lineTo(ox + 176, 262).stroke(tier2Stroke(0x9a8465, 0.95));
      for (const sx of [ox + 34, ox + 62, ox + 96, ox + 128, ox + 154]) {
        g.moveTo(sx, 253).lineTo(sx, 262).stroke(tier2Stroke(0x9a8465, 1.0));
      }
      for (const sx of [ox + 48, ox + 80, ox + 114, ox + 144]) {
        g.moveTo(sx, 262).lineTo(sx, 271).stroke(tier2Stroke(0x9a8465, 1.0));
      }
      // Corner timber posts with wooden peg fasteners
      g.rect(ox + 14, 136, 13, 136).fill(PALETTE.woodMid).stroke(tier2Stroke(0x6b4324, 1.35));
      g.rect(ox + 165, 136, 13, 136).fill(PALETTE.woodDark).stroke(tier2Stroke(0x54331a, 1.35));
      for (const py of [156, 200, 244]) {
        g.circle(ox + 20.5, py, 1.3).fill(0x523219);
        g.circle(ox + 171.5, py, 1.3).fill(0x3f2411);
      }
      // Deep underside eave shadow lip cast onto front wall
      g.rect(ox + 16, 136, 160, 14).fill({ color: 0x3b2419, alpha: 0.28 });
    },
  });

  // Broad wooden front porch deck & south steps (broken bottom ink seam!)
  const porchPts = organicRoundedRectPoints(ox + 10, 266, 172, 16, 3, 4141, 0.45);
  drawWashedShape(root, washLib, {
    points: porchPts,
    fill: 0xdcb481,
    seed: 4147,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.28,
    shadowAlpha: 0.3,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.16,
    bottomTaperY: 282,
    bottomTaperBand: 5,
    drawClippedDetails: (g) => {
      g.rect(ox + 12, 276, 168, 6).fill(PALETTE.woodDark);
      for (let px = ox + 28; px <= ox + 170; px += 20) {
        g.moveTo(px, 267).lineTo(px, 276).stroke(tier2Stroke(0x9b7042, 1.05));
        g.circle(px - 10, 270, 0.95).fill(0x694524);
      }
    },
  });

  // Porch front step aligned to doorway (broken bottom edge)
  const stepPts = organicRoundedRectPoints(ox + 44, 280, 74, 10, 3, 4153, 0.4);
  drawWashedShape(root, washLib, {
    points: stepPts,
    fill: PALETTE.woodLight,
    seed: 4157,
    finish: 'rough',
    washAlpha: 0.26,
    highlightAlpha: 0.26,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER * 0.95,
    contourVariance: 0.16,
    bottomTaperY: 290,
    bottomTaperBand: 4,
    drawClippedDetails: (g) => {
      g.circle(ox + 50, 285, 1.0).fill(0x613d1e);
      g.circle(ox + 112, 285, 1.0).fill(0x613d1e);
    },
  });

  // Tall Plausible Front Doorway: 68px (17 du) wide x 124px (31 du) tall
  const doorG = new Graphics();
  doorG
    .roundRect(ox + 44, 148, 68, 122, 6)
    .fill(PALETTE.woodDark)
    .stroke(tier1Stroke(2.2));
  doorG
    .roundRect(ox + 50, 154, 56, 114, 4)
    .fill(PALETTE.woodMid)
    .stroke(tier2Stroke(0x5b371d, 1.5));
  doorG.rect(ox + 55, 160, 46, 104).fill(0x9c6941).stroke(tier2Stroke(0x6b4324, 1.2));
  // Vertical cedar door planks + forged iron strap hinges
  doorG.moveTo(ox + 70, 160).lineTo(ox + 70, 264).stroke(tier2Stroke(0x6b4324, 1.1));
  doorG.moveTo(ox + 86, 160).lineTo(ox + 86, 264).stroke(tier2Stroke(0x6b4324, 1.1));
  doorG.roundRect(ox + 55, 194, 14, 4.5, 1).fill(0x4b4742);
  doorG.roundRect(ox + 55, 242, 14, 4.5, 1).fill(0x4b4742);
  doorG.circle(ox + 60, 196.2, 0.9).fill(0xaba59b);
  doorG.circle(ox + 60, 244.2, 0.9).fill(0xaba59b);
  // Door header transom glass pane
  doorG.roundRect(ox + 58, 166, 40, 18, 2).fill(0xf7dc96).stroke(tier2Stroke(0x6b4324, 1.3));
  doorG.moveTo(ox + 78, 166).lineTo(ox + 78, 184).stroke(tier2Stroke(0x7c502e, 1.1));
  // Brass doorknob at Farmer waist height
  doorG.circle(ox + 94, 224, 3.6).fill(0xf0c05a).stroke(tier2Stroke(0x8a6116, 1.15));

  // Cozy sunlit mullioned window (right of doorway) + wood shutters trim
  doorG.roundRect(ox + 124, 174, 36, 40, 3).fill(0xf5d790).stroke(tier2Stroke(0x6b4324, 1.7));
  doorG.moveTo(ox + 142, 174).lineTo(ox + 142, 214).stroke(tier2Stroke(0x7c502e, 1.25));
  doorG.moveTo(ox + 124, 194).lineTo(ox + 160, 194).stroke(tier2Stroke(0x7c502e, 1.25));
  doorG.roundRect(ox + 120, 212, 44, 7, 2).fill(PALETTE.woodMid).stroke(tier2Stroke(0x5c381d, 1.3));

  // Porch coffee burlap sacks beside window
  doorG.ellipse(ox + 132, 258, 10, 11).fill(0xd6b485).stroke(tier1Stroke(1.9));
  doorG.ellipse(ox + 129, 254, 4.5, 5).fill({ color: 0xf4dfba, alpha: 0.7 });
  doorG.ellipse(ox + 132, 250, 6, 3.5).fill(PALETTE.cherryRed).stroke(tier2Stroke(0x802016, 1.0));

  doorG.ellipse(ox + 152, 257, 10, 11).fill(0xd6b485).stroke(tier1Stroke(1.9));
  doorG.ellipse(ox + 149, 253, 4.5, 5).fill({ color: 0xf4dfba, alpha: 0.7 });
  doorG.ellipse(ox + 152, 249, 6, 3.5).fill(0x6e4730).stroke(tier2Stroke(0x472c1c, 1.0));

  // Ground-nesting meadow grass tufts & pebbles hugging cabin porch & lean-to foundation
  drawGroundNestingTufts(doorG, ox + 22, 282, 24, 4181, {
    collarAlpha: 0.24,
    bladeCount: 3,
    pebbleCount: 1,
    bladeScale: 0.85,
  });
  drawGroundNestingTufts(doorG, ox + 168, 282, 34, 4189, {
    collarAlpha: 0.24,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.85,
  });
  drawGroundNestingTufts(doorG, ox + 206, 274, 24, 4197, {
    collarAlpha: 0.24,
    bladeCount: 2,
    pebbleCount: 1,
    bladeScale: 0.82,
  });

  root.addChild(doorG);
}

/**
 * Farm Cabin OVERHEAD ROOF (`frontLayer`) inside `64x74 du` (`256x296` logical).
 * Includes staggered terracotta shingle courses, subtle roof wear notches & weathered stone chimney.
 */
function buildCabinRoofContent(root: Container, washLib: SurfaceWashLibrary): void {
  const ox = 16;

  // Lean-to tiled roof overhang
  const leanPts = jitterPolygon([ox + 176, 148, ox + 226, 174, ox + 222, 190, ox + 176, 170], 4201, 0.55);
  drawWashedShape(root, washLib, {
    points: leanPts,
    fill: PALETTE.terracotta,
    seed: 4207,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.24,
    shadowAlpha: 0.32,
    hatch: true,
    hatchAlpha: 0.26,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.22,
    drawClippedDetails: (g) => {
      for (const rx of [186, 200, 214]) {
        g.moveTo(ox + rx, 155 + (rx - 186) * 0.45)
          .lineTo(ox + rx, 175 + (rx - 186) * 0.45)
          .stroke(tier2Stroke(0x8a3117, 1.2));
      }
    },
  });

  // Main pitched terracotta roof overhang underside
  const underPts = [
    ox - 6,
    144,
    ox + 96,
    10,
    ox + 198,
    144,
    ox + 188,
    156,
    ox + 96,
    36,
    ox + 4,
    156,
  ];
  const underG = new Graphics();
  underG.poly(underPts, true).fill(PALETTE.terracottaDark).stroke(tier1Stroke(2.6));
  root.addChild(underG);

  // Main terracotta roof body with rough tile wash, staggered shingle joints & chipped notches
  const roofPts = jitterPolygon([ox - 2, 140, ox + 96, 10, ox + 194, 140], 4219, 0.85);
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: PALETTE.terracotta,
    seed: 4229,
    finish: 'rough',
    washAlpha: 0.36,
    highlightAlpha: 0.36,
    shadowAlpha: 0.32,
    highlightDepth: 3.4,
    shadowDepth: 4.5,
    hatch: true,
    hatchAlpha: 0.26,
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.22,
    drawClippedDetails: (g) => {
      const rng = createSeededRng(4231);
      for (let row = 0; row < 6; row++) {
        const ry = 38 + row * 17;
        const spread = 20 + row * 15.5;
        g.moveTo(ox + 96 - spread, ry)
          .lineTo(ox + 96 + spread, ry)
          .stroke(tier2Stroke(0x872f16, 1.35));
        // Staggered vertical terracotta shingle joints + occasional darker weathered tile
        const step = 18;
        const startX = ox + 96 - spread + (row % 2) * 9;
        for (let sx = startX; sx < ox + 96 + spread - 6; sx += step) {
          g.moveTo(sx, ry - 16).lineTo(sx, ry).stroke(tier2Stroke(0x8f3418, 0.95));
          if (rng() > 0.78) {
            g.rect(sx + 1, ry - 15, step - 2, 14).fill({ color: 0x9c391b, alpha: 0.22 });
          }
        }
      }
    },
  });

  // Timber-framed cream gable triangle
  const gablePts = [ox + 28, 140, ox + 96, 62, ox + 164, 140];
  drawWashedShape(root, washLib, {
    points: gablePts,
    fill: 0xfbf1de,
    seed: 4241,
    finish: 'smooth',
    washAlpha: 0.2,
    highlightAlpha: 0.24,
    shadowAlpha: 0.22,
    contourWidth: STROKE_INNER * 1.6,
    contourColor: 0x6b4324,
    drawClippedDetails: (g) => {
      g.moveTo(ox + 96, 64).lineTo(ox + 96, 140).stroke({ width: 5, color: PALETTE.woodMid });
      g.moveTo(ox + 96, 104).lineTo(ox + 60, 140).stroke({ width: 4, color: PALETTE.woodMid });
      g.moveTo(ox + 96, 104).lineTo(ox + 132, 140).stroke({ width: 4, color: PALETTE.woodMid });
      // Carpenter pegs at timber joinery
      g.circle(ox + 96, 104, 1.4).fill(0x4a2c16);
      g.circle(ox + 96, 92, 8).fill(0x5c381d).stroke(tier2Stroke(0x3f2412, 1.3));
    },
  });

  const beamG = new Graphics();
  beamG.moveTo(ox + 22, 140).lineTo(ox + 170, 140).stroke(tier1Stroke(2.6));
  root.addChild(beamG);

  // Highland stone chimney rising cleanly beside roof ridge with staggered stone blocks
  const chimPts = organicRoundedRectPoints(ox + 136, 22, 28, 62, 3, 4253, 0.5);
  drawWashedShape(root, washLib, {
    points: chimPts,
    fill: PALETTE.terraceStone,
    seed: 4259,
    finish: 'rough',
    washAlpha: 0.38,
    highlightAlpha: 0.3,
    shadowAlpha: 0.32,
    hatch: true,
    hatchAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.22,
    drawClippedDetails: (g) => {
      g.moveTo(ox + 136, 40).lineTo(ox + 164, 40).stroke(tier2Stroke(0x69655c, 1.15));
      g.moveTo(ox + 136, 56).lineTo(ox + 164, 56).stroke(tier2Stroke(0x69655c, 1.15));
      g.moveTo(ox + 136, 72).lineTo(ox + 164, 72).stroke(tier2Stroke(0x69655c, 1.15));
      // Staggered vertical stone joints
      g.moveTo(ox + 150, 24).lineTo(ox + 150, 40).stroke(tier2Stroke(0x69655c, 1.0));
      g.moveTo(ox + 144, 40).lineTo(ox + 144, 56).stroke(tier2Stroke(0x69655c, 1.0));
      g.moveTo(ox + 154, 56).lineTo(ox + 154, 72).stroke(tier2Stroke(0x69655c, 1.0));
    },
  });
  const capG = new Graphics();
  capG
    .roundRect(ox + 132, 16, 36, 9, 2)
    .fill(PALETTE.terraceStoneLight)
    .stroke(tier1Stroke(2.2));
  root.addChild(capG);
}

/**
 * Covered Drying Shed BASE (`entityLayer`) inside `44x58 du` (`176x232` logical).
 * Includes soft South ground shadow skirt, pegged joinery, tapered post bottoms & grass nesting.
 */
function buildCoveredShedBaseContent(
  root: Container,
  washLib: SurfaceWashLibrary,
  state: DryingRackVisualState
): void {
  const ox = 20;
  const baseY = 224;
  const eaveY = baseY - du(ASSET_SCALE_SPECS.drying_shed.clearanceDu ?? 31); // 100

  // Soft 3-5 du cool-umber South shadow skirt beneath pavilion shelter footprint
  const skirtG = new Graphics();
  skirtG.ellipse(ox + 70, baseY + 1, 68, 12).fill({ color: 0x262115, alpha: 0.22 });
  skirtG.ellipse(ox + 70, baseY - 2, 54, 7.5).fill({ color: 0x262115, alpha: 0.26 });
  root.addChild(skirtG);

  // Back timber pavilion posts
  const backG = new Graphics();
  backG.rect(ox + 18, eaveY - 12, 8, baseY - eaveY - 6).fill(0x633e22).stroke(tier1Stroke(2.0));
  backG.rect(ox + 110, eaveY - 12, 8, baseY - eaveY - 6).fill(0x633e22).stroke(tier1Stroke(2.0));
  backG.moveTo(ox + 22, eaveY + 4).lineTo(ox + 114, eaveY + 4).stroke(tier1Stroke(3.2));
  root.addChild(backG);

  // Elevated drying rack centered beneath shelter
  appendDryingRackContent(root, washLib, state, ox, baseY - 88, 0);

  // Front timber pavilion posts (open tapered bottom ink + carpenter wood pegs)
  const frontG = new Graphics();
  frontG.rect(ox + 7, eaveY - 2, 10, baseY - eaveY + 1).fill(PALETTE.woodMid);
  frontG.rect(ox + 13, eaveY, 3.5, baseY - eaveY - 2).fill(PALETTE.woodDark);
  frontG
    .moveTo(ox + 7, baseY - 5)
    .lineTo(ox + 7, eaveY - 2)
    .lineTo(ox + 17, eaveY - 2)
    .lineTo(ox + 17, baseY - 5)
    .stroke(tier1Stroke(2.2));

  frontG.rect(ox + 119, eaveY - 2, 10, baseY - eaveY + 1).fill(PALETTE.woodMid);
  frontG.rect(ox + 125, eaveY, 3.5, baseY - eaveY - 2).fill(PALETTE.woodDark);
  frontG
    .moveTo(ox + 119, baseY - 5)
    .lineTo(ox + 119, eaveY - 2)
    .lineTo(ox + 129, eaveY - 2)
    .lineTo(ox + 129, baseY - 5)
    .stroke(tier1Stroke(2.2));

  // Diagonal carpenter knee braces & wooden mortise pegs beneath eaves
  frontG.moveTo(ox + 16, eaveY + 18).lineTo(ox + 34, eaveY).stroke(tier1Stroke(3.0));
  frontG.moveTo(ox + 120, eaveY + 18).lineTo(ox + 102, eaveY).stroke(tier1Stroke(3.0));
  frontG.circle(ox + 12, eaveY + 14, 1.4).fill(0x472914);
  frontG.circle(ox + 124, eaveY + 14, 1.4).fill(0x472914);

  // Ground-nesting meadow grass tufts around front pavilion posts
  drawGroundNestingTufts(frontG, ox + 12, baseY - 1, 20, 4391, {
    collarAlpha: 0.34,
    bladeCount: 3,
    pebbleCount: 1,
    bladeScale: 0.9,
  });
  drawGroundNestingTufts(frontG, ox + 124, baseY - 1, 20, 4397, {
    collarAlpha: 0.34,
    bladeCount: 3,
    pebbleCount: 1,
    bladeScale: 0.9,
  });
  root.addChild(frontG);
}

/**
 * Covered Drying Shed OVERHEAD ROOF (`frontLayer`) inside `44x58 du` (`176x232` logical).
 */
function buildCoveredShedRoofContent(root: Container, washLib: SurfaceWashLibrary): void {
  const ox = 20;
  const eaveY = 224 - du(ASSET_SCALE_SPECS.drying_shed.clearanceDu ?? 31); // 100

  const underG = new Graphics();
  underG.rect(ox + 2, eaveY - 4, 132, 9).fill(0x4e3019).stroke(tier1Stroke(2.1));
  root.addChild(underG);

  const roofPts = jitterPolygon(
    [ox + 10, 12, ox + 126, 12, ox + 148, eaveY - 4, ox - 12, eaveY - 4],
    4401,
    0.72
  );
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: 0xb87a4b,
    seed: 4409,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.34,
    shadowAlpha: 0.32,
    hatch: true,
    hatchAlpha: 0.24,
    contourWidth: STROKE_OUTER * 1.1,
    contourVariance: 0.22,
    drawClippedDetails: (g) => {
      // Irregular varied cedar plank widths & horizontal shingle course joints
      const fracs = [0.1, 0.21, 0.34, 0.46, 0.59, 0.72, 0.85];
      for (const t of fracs) {
        const topX = ox + 10 + t * 116;
        const botX = ox - 12 + t * 160;
        g.moveTo(topX, 13).lineTo(botX, eaveY - 5).stroke(tier2Stroke(0x7a4e2c, 1.25));
      }
      g.moveTo(ox + 3, 40).lineTo(ox + 134, 40).stroke(tier2Stroke(0x7a4e2c, 1.1));
      g.moveTo(ox - 5, 68).lineTo(ox + 141, 68).stroke(tier2Stroke(0x7a4e2c, 1.1));
    },
  });

  // Heavy cedar ridge cap & weathered fascia trim with wear notch & nail heads
  const trimG = new Graphics();
  trimG.roundRect(ox + 8, 6, 120, 9, 3).fill(0xd9a773).stroke(tier1Stroke(2.2));
  trimG.roundRect(ox - 12, eaveY - 9, 160, 9, 2).fill(PALETTE.woodDark).stroke(tier1Stroke(2.3));
  for (let fx = ox + 2; fx <= ox + 134; fx += 26) {
    trimG.circle(fx, eaveY - 4.5, 1.15).fill(0x3a2010);
  }
  root.addChild(trimG);
}

/**
 * 4-Bit Cardinal Connected Wooden Fence (`N=1, E=2, S=4, W=8` x 4 structural variants).
 * Includes varied wood grain, iron nail fasteners, subtle post-cap wear notches, tapered
 * open bottom silhouette (`bottomTaperY`), South ground shadow skirt & base grass tufts.
 */
function bakeConnectedFence(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  mask: number,
  variant: 0 | 1 | 2 | 3
): Texture {
  const w = du(ASSET_SCALE_SPECS.fence.canvasWidthDu); // 64
  const h = du(ASSET_SCALE_SPECS.fence.canvasHeightDu); // 72
  const cx = w * 0.5; // 32
  const baseY = 64;
  const seed = hashSeed('fence_ctm_v2', mask, variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  const connN = hasCardinalNeighbor(mask, BIT_N);
  const connE = hasCardinalNeighbor(mask, BIT_E);
  const connS = hasCardinalNeighbor(mask, BIT_S);
  const connW = hasCardinalNeighbor(mask, BIT_W);

  const shift = (variant - 1.5) * 6;
  const woodMid = shiftHex(PALETTE.woodMid, shift, shift * 0.7, 0);
  const woodLight = shiftHex(PALETTE.woodLight, shift, shift * 0.7, 0);
  const woodDark = shiftHex(PALETTE.woodDark, shift * 0.7, shift * 0.5, 0);
  const grainCol = darkenHex(woodDark, 0.74);

  // Soft 3-4 du South/bottom-right directional shadow skirt beneath fence post & horizontal rails
  const skirtG = new Graphics();
  skirtG.ellipse(cx + 4, baseY + 3, 14, 5.5).fill({ color: 0x262115, alpha: 0.24 });
  if (connW) skirtG.rect(0, baseY + 1, cx + 2, 7).fill({ color: 0x262115, alpha: 0.16 });
  if (connE) skirtG.rect(cx - 2, baseY + 1, cx + 4, 7).fill({ color: 0x262115, alpha: 0.16 });
  root.addChild(skirtG);

  const railG = new Graphics();

  // West horizontal double rails with wood-grain streaks & nails
  if (connW) {
    railG.rect(-1, 24, cx + 2, 7).fill(woodLight).stroke(tier1Stroke(2.0));
    railG.rect(-1, 44, cx + 2, 7).fill(woodMid).stroke(tier1Stroke(2.0));
    railG.moveTo(2, 27.5).lineTo(cx - 6, 27.5).stroke(tier2Stroke(grainCol, 0.85));
    railG.circle(cx - 10, 27.5, 1.1).fill(0x4a311e);
    railG.circle(cx - 10, 47.5, 1.1).fill(0x4a311e);
  }
  // East horizontal double rails
  if (connE) {
    railG.rect(cx - 1, 24, cx + 2, 7).fill(woodLight).stroke(tier1Stroke(2.0));
    railG.rect(cx - 1, 44, cx + 2, 7).fill(woodMid).stroke(tier1Stroke(2.0));
    railG.moveTo(cx + 6, 27.5).lineTo(62, 27.5).stroke(tier2Stroke(grainCol, 0.85));
    railG.circle(cx + 10, 27.5, 1.1).fill(0x4a311e);
    railG.circle(cx + 10, 47.5, 1.1).fill(0x4a311e);
  }
  root.addChild(railG);

  // Central sturdy cedar fence post — when vertically connected (connN / connS), stitch shaft
  // continuously across the 64px tile pitch (y = 0..72) with aligned shading & zero mid-shaft gap.
  const postLean = connN || connS ? 0 : (variant - 1.5) * 0.6;
  const shaftTop = connN ? -2 : 16;
  const shaftBottom = connS ? h + 2 : baseY;
  const shaftX = cx - 8 + postLean;
  const shaftW = 16;

  if (connN || connS) {
    // Seamless vertical fence run shaft (dark espresso ink strictly along left/right flanks)
    const shaftG = new Graphics();
    shaftG.rect(shaftX, shaftTop, shaftW, shaftBottom - shaftTop).fill(woodMid);
    // Top-left sunlit bevel & right shaded timber face aligned across tile joints
    shaftG.rect(shaftX + 1.5, shaftTop, 4, shaftBottom - shaftTop).fill({ color: woodLight, alpha: 0.42 });
    shaftG.rect(shaftX + shaftW - 5, shaftTop, 4, shaftBottom - shaftTop).fill({ color: woodDark, alpha: 0.56 });
    // Continuous flanking outer ink edges (open top/bottom where connected so seams vanish!)
    shaftG
      .moveTo(shaftX, shaftTop)
      .lineTo(shaftX, shaftBottom)
      .moveTo(shaftX + shaftW, shaftTop)
      .lineTo(shaftX + shaftW, shaftBottom)
      .stroke(tier1Stroke(2.05));
    if (!connS) {
      // Closed bottom flank taper only on the southern terminator
      shaftG
        .moveTo(shaftX + 1, shaftBottom - 1)
        .lineTo(shaftX + shaftW - 1, shaftBottom - 1)
        .stroke({ width: 1.5, color: 0x2b1b17, alpha: 0.32 });
    }
    // Subtle continuous wood grain & horizontal rail collar joints at mid-tile post marks
    const gx = cx - 2.2 + ((variant % 2) - 0.5) * 2;
    shaftG.moveTo(gx, shaftTop + 4).lineTo(gx, shaftBottom - 6).stroke(tier2Stroke(grainCol, 0.9));
    // Rail cross-peg collar mark at y = 28 & 48 reading as post node along continuous run
    shaftG.roundRect(shaftX - 1, 25, shaftW + 2, 6, 1.5).fill(woodLight).stroke(tier2Stroke(grainCol, 1.1));
    shaftG.roundRect(shaftX - 1, 45, shaftW + 2, 6, 1.5).fill(woodMid).stroke(tier2Stroke(grainCol, 1.1));
    shaftG.circle(cx, 28, 1.2).fill(0x49311d);
    shaftG.circle(cx, 48, 1.2).fill(0x49311d);
    root.addChild(shaftG);
  } else {
    // Isolated standalone cedar post with organic lean & tapered open bottom contour
    const postPts = organicRoundedRectPoints(shaftX, 16, shaftW, 48, 3.5, seed + 7, 0.45);
    drawWashedShape(root, washLib, {
      points: postPts,
      fill: woodMid,
      seed: seed + 13,
      finish: 'rough',
      washAlpha: 0.32,
      highlightAlpha: 0.28,
      shadowAlpha: 0.32,
      contourWidth: STROKE_OUTER,
      contourVariance: 0.18,
      bottomTaperY: baseY,
      bottomTaperBand: 7,
      drawClippedDetails: (g) => {
        g.rect(cx + 3 + postLean, 18, 4, 44).fill({ color: woodDark, alpha: 0.55 });
        const gx = cx - 2.5 + (rng() - 0.5) * 3;
        g.moveTo(gx, 22).lineTo(gx + 0.6, 56).stroke(tier2Stroke(grainCol, 1.0));
        g.circle(cx + postLean, 28, 1.2).fill(0x49311d);
        g.circle(cx + postLean, 48, 1.2).fill(0x49311d);
      },
    });
  }

  const capG = new Graphics();
  // Beveled cedar post cap rendered strictly on topmost open terminators (!connN)
  // including the northern end of a vertical fence run (connS && !connN).
  if (!connN) {
    capG
      .roundRect(cx - 9.5 + postLean, 11, 19, 11, 3.5)
      .fill(shiftHex(0xe4c291, shift * 0.6, shift * 0.5, 0))
      .stroke(tier1Stroke(2.1));
    capG.moveTo(cx - 5 + postLean, 16.5).lineTo(cx + 5 + postLean, 16.5).stroke(tier2Stroke(0x9e7447, 1.05));
    if (variant === 1 || variant === 3) {
      const nx = variant === 1 ? cx - 7 : cx + 4;
      capG.poly([nx, 11, nx + 2.2, 13.5, nx + 4.2, 11], true).fill(0x694524);
    }
  }

  // Ground-nesting meadow grass sprigs breaking the post base seam (on bottom-most or isolated posts)
  if (!connS) {
    drawGroundNestingTufts(capG, cx + postLean, baseY, 22, seed + 83, {
      collarAlpha: 0.3,
      bladeCount: 2,
      pebbleCount: 1,
      bladeScale: 0.78,
    });
  }
  root.addChild(capG);

  return bakeCraftContainer(renderer, root, w, h);
}

export function compileStructuresCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): StructuresTextures {
  const cabW = du(ASSET_SCALE_SPECS.cabin.canvasWidthDu);
  const cabH = du(ASSET_SCALE_SPECS.cabin.canvasHeightDu);

  const cabBaseRoot = new Container();
  buildCabinBaseContent(cabBaseRoot, washLib);
  const cabin_base = bakeCraftContainer(renderer, cabBaseRoot, cabW, cabH);

  const cabRoofRoot = new Container();
  buildCabinRoofContent(cabRoofRoot, washLib);
  const cabin_roof = bakeCraftContainer(renderer, cabRoofRoot, cabW, cabH);

  const cabFullRoot = new Container();
  buildCabinBaseContent(cabFullRoot, washLib);
  buildCabinRoofContent(cabFullRoot, washLib);
  const cabin = bakeCraftContainer(renderer, cabFullRoot, cabW, cabH);

  const shedW = du(ASSET_SCALE_SPECS.drying_shed.canvasWidthDu);
  const shedH = du(ASSET_SCALE_SPECS.drying_shed.canvasHeightDu);

  const bakeShedBase = (state: DryingRackVisualState) => {
    const c = new Container();
    buildCoveredShedBaseContent(c, washLib, state);
    return bakeCraftContainer(renderer, c, shedW, shedH);
  };
  const bakeShedFull = (state: DryingRackVisualState) => {
    const c = new Container();
    buildCoveredShedBaseContent(c, washLib, state);
    buildCoveredShedRoofContent(c, washLib);
    return bakeCraftContainer(renderer, c, shedW, shedH);
  };

  const shedRoofRoot = new Container();
  buildCoveredShedRoofContent(shedRoofRoot, washLib);
  const drying_shed_roof = bakeCraftContainer(renderer, shedRoofRoot, shedW, shedH);

  // 16-state Cardinal Connected Fences x 4 structural variants
  const fence_mask_variants: Texture[][] = [];
  const fence_masks: Texture[] = [];
  for (let mask = 0; mask < CARDINAL_MASK_COUNT; mask++) {
    const vars = [
      bakeConnectedFence(renderer, washLib, mask, 0),
      bakeConnectedFence(renderer, washLib, mask, 1),
      bakeConnectedFence(renderer, washLib, mask, 2),
      bakeConnectedFence(renderer, washLib, mask, 3),
    ];
    fence_mask_variants.push(vars);
    fence_masks.push(vars[0]);
  }

  return {
    cabin,
    cabin_base,
    cabin_roof,

    drying_shed_empty: bakeShedFull('empty'),
    drying_shed_drying: bakeShedFull('drying'),
    drying_shed_drying_bourbon: bakeShedFull('drying_bourbon'),
    drying_shed_drying_geisha: bakeShedFull('drying_geisha'),
    drying_shed_ready: bakeShedFull('ready'),

    drying_shed_base_empty: bakeShedBase('empty'),
    drying_shed_base_drying: bakeShedBase('drying'),
    drying_shed_base_drying_bourbon: bakeShedBase('drying_bourbon'),
    drying_shed_base_drying_geisha: bakeShedBase('drying_geisha'),
    drying_shed_base_ready: bakeShedBase('ready'),
    drying_shed_roof,

    fence: fence_masks[BIT_N | BIT_S],
    fence_masks,
    fence_mask_variants,
  };
}
