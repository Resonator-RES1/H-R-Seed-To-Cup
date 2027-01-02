/**
 * Category Compiler: Highland Village Architecture & Market Square Landmarks.
 * Extracted into its own focused module to keep `structures.ts` lean and modular.
 *
 * All structures bake at 2× HiDPI (`WORLD_SPRITE_SCALE = 0.5`) with:
 * - Split lower base (`entityLayer`) + overhead awning/roof (`frontLayer`) so characters
 *   can walk behind roof eaves & striped market awnings naturally.
 * - Two-tier Ligne Claire strokes (`STROKE_OUTER` espresso silhouette + tinted `STROKE_INNER`),
 *   top-left warm lighting, soft cool-umber South ground shadow skirts, and base nesting tufts.
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { createSeededRng } from '../../prng';
import { PALETTE, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  darkenHex,
  drawGroundNestingTufts,
  drawWashedShape,
  jitterPolygon,
  organicEllipsePoints,
  organicRoundedRectPoints,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';
import { ASSET_SCALE_SPECS } from '../scaleBudget';

export interface VillageStructuresTextures {
  market_stall_base: Texture;
  market_stall_awning: Texture;
  farm_supply_stall_base: Texture;
  farm_supply_stall_awning: Texture;
  reserved_lot: Texture;

  bakery_base: Texture;
  bakery_roof: Texture;
  supply_shop_base: Texture;
  supply_shop_roof: Texture;

  cottage_sage_base: Texture;
  cottage_sage_roof: Texture;
  cottage_ochre_base: Texture;
  cottage_ochre_roof: Texture;
}

// ============================================================================
// 1. MARKET SQUARE 3×2 LANDMARKS (52×60 du = 208×240 logical px)
// ============================================================================

function drawStripedAwning(
  root: Container,
  washLib: SurfaceWashLibrary,
  stripeColorA: number,
  stripeColorB: number,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
): void {
  const stripeCount = 8;
  const stripeW = w / stripeCount;

  // Underside awning shadow fascia
  const underG = new Graphics();
  underG.roundRect(x - 2, y + h - 4, w + 4, 12, 3).fill({ color: 0x321f14, alpha: 0.42 });
  root.addChild(underG);

  // Sloped awning canvas polygon
  const roofPts = jitterPolygon([x + 8, y, x + w - 8, y, x + w + 4, y + h, x - 4, y + h], seed, 0.5);
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: stripeColorB,
    seed: seed + 7,
    finish: 'smooth',
    washAlpha: 0.18,
    highlightAlpha: 0.3,
    shadowAlpha: 0.22,
    contourWidth: STROKE_OUTER * 1.05,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      for (let i = 0; i < stripeCount; i++) {
        const sx0 = x + 8 + (i / stripeCount) * (w - 16);
        const sx1 = x + 8 + ((i + 1) / stripeCount) * (w - 16);
        const bx0 = x - 4 + (i / stripeCount) * (w + 8);
        const bx1 = x - 4 + ((i + 1) / stripeCount) * (w + 8);
        const col = i % 2 === 0 ? stripeColorA : stripeColorB;
        g.poly([sx0, y, sx1, y, bx1, y + h, bx0, y + h], true).fill(col);
        g.moveTo(sx0, y).lineTo(bx0, y + h).stroke(tier2Stroke(darkenHex(stripeColorA, 0.65), 1.0));
      }
    },
  });

  // Scalloped front valance tabs
  const valG = new Graphics();
  for (let i = 0; i < stripeCount; i++) {
    const vx = x - 4 + i * ((w + 8) / stripeCount);
    const vw = (w + 8) / stripeCount;
    const col = i % 2 === 0 ? stripeColorA : stripeColorB;
    valG
      .roundRect(vx + 0.5, y + h - 3, vw - 1, 13, 5)
      .fill(col)
      .stroke(tier1Stroke(1.9));
    valG.roundRect(vx + 2, y + h + 5, vw - 4, 3, 1.5).fill({ color: 0x3b2416, alpha: 0.18 });
  }
  root.addChild(valG);
}

/** Local Market Stall & Bulletin Board LOWER BASE (`entityLayer`, 208×240 logical). */
function buildMarketStallBase(root: Container, washLib: SurfaceWashLibrary): void {
  const baseY = 224;

  // Soft South shadow skirt
  const skirtG = new Graphics();
  skirtG.roundRect(14, baseY - 6, 180, 16, 6).fill({ color: 0x262115, alpha: 0.22 });
  skirtG.roundRect(22, baseY - 3, 164, 10, 5).fill({ color: 0x262115, alpha: 0.24 });
  root.addChild(skirtG);

  // Left-side Wooden Wholesale Bulletin Board (pinned parchment notices)
  const postG = new Graphics();
  postG.rect(18, 126, 7, 94).fill(PALETTE.woodDark).stroke(tier1Stroke(2.0));
  postG.rect(58, 126, 7, 94).fill(PALETTE.woodDark).stroke(tier1Stroke(2.0));
  root.addChild(postG);

  const boardPts = organicRoundedRectPoints(12, 114, 58, 52, 4, 6101, 0.45);
  drawWashedShape(root, washLib, {
    points: boardPts,
    fill: 0x9b6b42,
    seed: 6107,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.22,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      g.roundRect(17, 119, 48, 42, 2).fill(0xc49562).stroke(tier2Stroke(0x6e4726, 1.3));
      // Pinned cream café contract slips
      g.roundRect(21, 123, 17, 21, 1.5).fill(PALETTE.parchment).stroke(tier2Stroke(0x8e724d, 1.0));
      g.circle(29.5, 125, 1.5).fill(PALETTE.terracotta);
      g.moveTo(24, 130).lineTo(35, 130).moveTo(24, 135).lineTo(33, 135).stroke(tier2Stroke(0x806342, 0.9));

      g.roundRect(41, 127, 19, 22, 1.5).fill(0xfdf4e3).stroke(tier2Stroke(0x8e724d, 1.0));
      g.circle(50.5, 129, 1.5).fill(0x52804a);
      g.moveTo(44, 135).lineTo(57, 135).moveTo(44, 140).lineTo(54, 140).stroke(tier2Stroke(0x806342, 0.9));

      g.roundRect(23, 145, 15, 13, 1.5).fill(0xf3dfb8).stroke(tier2Stroke(0x8e724d, 1.0));
    },
  });

  // Stall rear & side timber support posts rising to awning clearance (>= 31 du)
  const frameG = new Graphics();
  frameG.rect(74, 100, 9, 118).fill(PALETTE.woodDark).stroke(tier1Stroke(2.1));
  frameG.rect(176, 100, 9, 118).fill(PALETTE.woodDark).stroke(tier1Stroke(2.1));
  // Back display shelf with sample coffee tins
  frameG.roundRect(82, 138, 95, 8, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(1.8));
  for (let i = 0; i < 4; i++) {
    const tx = 90 + i * 21;
    frameG.roundRect(tx, 122, 13, 16, 2.5).fill(i % 2 === 0 ? 0xd9a773 : 0xc95b3c).stroke(tier1Stroke(1.6));
    frameG.rect(tx + 2, 127, 9, 6).fill(PALETTE.parchment);
  }
  root.addChild(frameG);

  // Main Cedar Market Counter (x=72..188, y=164..220)
  const counterPts = organicRoundedRectPoints(72, 164, 116, 56, 4, 6121, 0.45);
  drawWashedShape(root, washLib, {
    points: counterPts,
    fill: PALETTE.woodMid,
    seed: 6127,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.24,
    shadowAlpha: 0.32,
    contourWidth: STROKE_OUTER,
    bottomTaperY: 220,
    bottomTaperBand: 5,
    drawClippedDetails: (g) => {
      for (let px = 86; px < 180; px += 14) {
        g.moveTo(px, 168).lineTo(px, 218).stroke(tier2Stroke(0x694122, 1.15));
      }
      g.rect(74, 174, 112, 4).fill({ color: 0x3b2212, alpha: 0.28 });
    },
  });

  // Countertop slab + open order ledger + brass coffee scale + burlap sacks & shipping crate
  const propsG = new Graphics();
  propsG.roundRect(68, 158, 124, 14, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.1));
  // Open wholesale ledger book
  propsG.roundRect(102, 150, 26, 13, 2).fill(PALETTE.parchment).stroke(tier1Stroke(1.7));
  propsG.moveTo(115, 150).lineTo(115, 163).stroke(tier2Stroke(0x8a6d48, 1.2));
  // Brass dial coffee scale
  propsG.roundRect(142, 146, 18, 16, 4).fill(0x8f9499).stroke(tier1Stroke(1.8));
  propsG.circle(151, 153, 5.5).fill(PALETTE.parchment).stroke(tier2Stroke(0x4b4e52, 1.1));
  propsG.moveTo(151, 153).lineTo(154, 150).stroke(tier2Stroke(PALETTE.terracotta, 1.2));
  propsG.ellipse(151, 144, 10, 3.5).fill(0xd9a84e).stroke(tier1Stroke(1.6));

  // Front shipping crate & full burlap coffee sacks
  propsG.roundRect(38, 192, 32, 30, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.0));
  propsG.moveTo(41, 196).lineTo(67, 218).moveTo(67, 196).lineTo(41, 218).stroke(tier2Stroke(0x7c502c, 1.3));

  const sackA = organicEllipsePoints(88, 208, 16, 16, 6151, 0.08, 14);
  drawWashedShape(root, washLib, {
    points: sackA,
    fill: 0xd6b485,
    seed: 6157,
    finish: 'smooth',
    washAlpha: 0.24,
    contourWidth: STROKE_OUTER * 0.95,
    drawInnerDetails: (g) => {
      g.ellipse(88, 210, 5.5, 4).fill(0x6b4428);
      g.moveTo(85, 207).lineTo(91, 213).stroke(tier2Stroke(0x3a2112, 1.1));
    },
  });

  const sackB = organicEllipsePoints(168, 209, 17, 16, 6161, 0.09, 14);
  drawWashedShape(root, washLib, {
    points: sackB,
    fill: 0xd0ac79,
    seed: 6163,
    finish: 'smooth',
    washAlpha: 0.24,
    contourWidth: STROKE_OUTER * 0.95,
    drawInnerDetails: (g) => {
      g.ellipse(168, 196, 11, 5).fill(0x694227).stroke(tier2Stroke(0x3e2514, 1.1));
    },
  });

  drawGroundNestingTufts(propsG, 104, baseY, 152, 6199, {
    collarAlpha: 0.22,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.78,
  });
  root.addChild(propsG);
}

/** Local Market Stall OVERHEAD AWNING (`frontLayer`, 208×240 logical). */
function buildMarketStallAwning(root: Container, washLib: SurfaceWashLibrary): void {
  drawStripedAwning(root, washLib, PALETTE.terracotta, PALETTE.parchment, 66, 56, 128, 44, 6201);
}

/** Farm Supply Stall LOWER BASE (`entityLayer`, 208×240 logical). */
function buildFarmSupplyStallBase(root: Container, washLib: SurfaceWashLibrary): void {
  const baseY = 224;

  const skirtG = new Graphics();
  skirtG.roundRect(18, baseY - 6, 172, 16, 6).fill({ color: 0x262115, alpha: 0.22 });
  skirtG.roundRect(26, baseY - 3, 156, 10, 5).fill({ color: 0x262115, alpha: 0.24 });
  root.addChild(skirtG);

  // Timber frame posts & hanging garden tools rack
  const frameG = new Graphics();
  frameG.rect(30, 100, 9, 118).fill(PALETTE.woodDark).stroke(tier1Stroke(2.1));
  frameG.rect(168, 100, 9, 118).fill(PALETTE.woodDark).stroke(tier1Stroke(2.1));
  frameG.roundRect(38, 134, 131, 8, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(1.8));
  // Potted seedlings & hanging trowels/shears on back shelf
  for (let i = 0; i < 3; i++) {
    const px = 48 + i * 22;
    frameG.roundRect(px, 122, 12, 12, 2).fill(PALETTE.terracotta).stroke(tier1Stroke(1.5));
    frameG.circle(px + 6, 119, 5).fill(0x5b8c42).stroke(tier2Stroke(0x2f4d1f, 1.0));
  }
  for (let i = 0; i < 3; i++) {
    const tx = 122 + i * 14;
    frameG.moveTo(tx, 120).lineTo(tx, 134).stroke(tier2Stroke(0x6e4726, 2.2));
    frameG.roundRect(tx - 3.5, 132, 7, 8, 2).fill(0x8e959c).stroke(tier1Stroke(1.3));
  }
  root.addChild(frameG);

  // Main Cedar Supply Counter
  const counterPts = organicRoundedRectPoints(28, 164, 152, 56, 4, 6301, 0.45);
  drawWashedShape(root, washLib, {
    points: counterPts,
    fill: PALETTE.woodMid,
    seed: 6307,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.24,
    shadowAlpha: 0.32,
    contourWidth: STROKE_OUTER,
    bottomTaperY: 220,
    bottomTaperBand: 5,
    drawClippedDetails: (g) => {
      for (let px = 44; px < 174; px += 15) {
        g.moveTo(px, 168).lineTo(px, 218).stroke(tier2Stroke(0x694122, 1.15));
      }
      g.rect(30, 174, 148, 4).fill({ color: 0x3b2212, alpha: 0.28 });
    },
  });

  // Countertop slab + 3 seed pouches (Arabica, Bourbon, Geisha) + copper watering can + blueprint bucket
  const propsG = new Graphics();
  propsG.roundRect(24, 158, 160, 14, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.1));

  // 3 Varietal Seed Pouches
  const pouchColors = [0xd6b485, 0xe8cc84, 0xeadfce];
  for (let i = 0; i < 3; i++) {
    const sx = 46 + i * 20;
    propsG.ellipse(sx, 153, 8.5, 10).fill(pouchColors[i]).stroke(tier1Stroke(1.7));
    propsG.circle(sx, 154, 3.2).fill(0x52823e);
  }

  // Copper Watering Can on counter
  propsG.roundRect(112, 146, 17, 15, 4).fill(0xc46b42).stroke(tier1Stroke(1.8));
  propsG.moveTo(129, 153).lineTo(138, 146).stroke(tier1Stroke(2.4));

  // Upgrade Blueprints & Ledger Crate at right
  propsG.roundRect(146, 186, 36, 34, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.0));
  for (let i = 0; i < 3; i++) {
    const rx = 154 + i * 9;
    propsG.roundRect(rx, 166 - i * 3, 7, 26, 2.5).fill(PALETTE.parchment).stroke(tier1Stroke(1.5));
    propsG.circle(rx + 3.5, 168 - i * 3, 2.0).fill(0x9cb4c4);
  }

  // Front Seed Burlap Sacks
  const sack1 = organicEllipsePoints(54, 210, 15, 15, 6341, 0.08, 14);
  drawWashedShape(root, washLib, {
    points: sack1,
    fill: 0xdcc094,
    seed: 6343,
    finish: 'smooth',
    washAlpha: 0.22,
    contourWidth: STROKE_OUTER * 0.95,
    drawInnerDetails: (g) => {
      g.circle(54, 212, 4.2).fill(0x5a8c41);
    },
  });
  const sack2 = organicEllipsePoints(84, 211, 14, 14, 6351, 0.08, 14);
  drawWashedShape(root, washLib, {
    points: sack2,
    fill: 0xd1b17f,
    seed: 6353,
    finish: 'smooth',
    washAlpha: 0.22,
    contourWidth: STROKE_OUTER * 0.95,
    drawInnerDetails: (g) => {
      g.circle(84, 213, 4.0).fill(0x5a8c41);
    },
  });

  drawGroundNestingTufts(propsG, 104, baseY, 156, 6399, {
    collarAlpha: 0.22,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.78,
  });
  root.addChild(propsG);
}

/** Farm Supply Stall OVERHEAD AWNING (`frontLayer`, 208×240 logical). */
function buildFarmSupplyStallAwning(root: Container, washLib: SurfaceWashLibrary): void {
  drawStripedAwning(root, washLib, 0x3b6e52, PALETTE.parchment, 22, 56, 164, 44, 6401);
}

/**
 * Reserved Coffee Stall Lot (`entityLayer`, 208×240 logical).
 * Timber foundation pad, low post-and-rail boundary fencing, stacked pallet/lumber,
 * corner surveyor lantern poles, and central wooden "For Lease · Artisan Roaster" sign.
 */
function buildReservedLot(root: Container, washLib: SurfaceWashLibrary): void {
  const baseY = 224;

  // Soft ground shadow skirt
  const skirtG = new Graphics();
  skirtG.roundRect(14, baseY - 6, 180, 15, 6).fill({ color: 0x262115, alpha: 0.2 });
  root.addChild(skirtG);

  // Sandy-ochre prepared foundation pad + scattered mossy flagstones
  const padPts = organicRoundedRectPoints(18, 134, 172, 86, 8, 6501, 0.85);
  drawWashedShape(root, washLib, {
    points: padPts,
    fill: 0xd4b687,
    seed: 6509,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.18,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER * 0.9,
    drawClippedDetails: (g) => {
      g.roundRect(34, 156, 28, 18, 4).fill(PALETTE.terraceStoneLight).stroke(tier2Stroke(0x6b665d, 1.2));
      g.roundRect(66, 162, 18, 14, 3).fill(PALETTE.terraceStone).stroke(tier2Stroke(0x6b665d, 1.1));
      g.roundRect(128, 146, 36, 22, 2).fill(PALETTE.woodLight).stroke(tier1Stroke(1.6));
      g.moveTo(132, 152).lineTo(160, 152).moveTo(132, 160).lineTo(160, 160).stroke(tier2Stroke(0x7c502c, 1.2));
      // Stacked timber beams
      g.roundRect(138, 186, 32, 8, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(1.5));
      g.roundRect(144, 194, 28, 8, 2).fill(PALETTE.woodLight).stroke(tier1Stroke(1.5));
    },
  });

  // Back rustic surveyor corner poles & twine pennant line giving clean architectural silhouette
  const fenceG = new Graphics();
  fenceG.rect(20, 62, 8, 80).fill(PALETTE.woodDark).stroke(tier1Stroke(1.9));
  fenceG.rect(180, 62, 8, 80).fill(PALETTE.woodDark).stroke(tier1Stroke(1.9));
  // Subtle cream/terracotta bunting pennants hung across back lot posts
  fenceG.moveTo(24, 72).quadraticCurveTo(104, 88, 184, 72).stroke(tier2Stroke(0x6e4726, 1.4));
  const flags = [44, 68, 92, 116, 140, 164];
  flags.forEach((fx, idx) => {
    const fy = 74 + Math.sin(((fx - 24) / 160) * Math.PI) * 10;
    fenceG
      .poly([fx - 7, fy, fx + 7, fy, fx, fy + 13], true)
      .fill(idx % 2 === 0 ? PALETTE.terracotta : PALETTE.parchment)
      .stroke(tier1Stroke(1.4));
  });

  // Low post-and-rail perimeter fencing enclosing the 3×2 lot
  const posts: [number, number][] = [
    [20, 128],
    [66, 128],
    [142, 128],
    [180, 128],
    [20, 192],
    [66, 192],
    [142, 192],
    [180, 192],
  ];
  // Horizontal side & back rails
  fenceG.rect(24, 136, 160, 6).fill(PALETTE.woodMid).stroke(tier1Stroke(1.7));
  fenceG.rect(20, 140, 7, 68).fill(PALETTE.woodMid).stroke(tier1Stroke(1.7));
  fenceG.rect(181, 140, 7, 68).fill(PALETTE.woodMid).stroke(tier1Stroke(1.7));
  fenceG.rect(24, 200, 46, 6).fill(PALETTE.woodMid).stroke(tier1Stroke(1.7));
  fenceG.rect(142, 200, 42, 6).fill(PALETTE.woodMid).stroke(tier1Stroke(1.7));

  for (const [px, py] of posts) {
    fenceG.roundRect(px, py, 9, 28, 2.5).fill(PALETTE.woodLight).stroke(tier1Stroke(1.8));
  }

  // Central Wooden Sign: "For Lease · Artisan Roaster" with brass key motif
  fenceG.rect(100, 134, 9, 64).fill(PALETTE.woodDark).stroke(tier1Stroke(2.0));
  const signPts = organicRoundedRectPoints(64, 124, 80, 40, 4, 6541, 0.45);
  drawWashedShape(root, washLib, {
    points: signPts,
    fill: 0xdfb885,
    seed: 6547,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.3,
    shadowAlpha: 0.22,
    contourWidth: STROKE_OUTER,
    drawInnerDetails: (g) => {
      // Stylized painted lettering bars + small brass key emblem
      g.moveTo(76, 136).lineTo(132, 136).stroke(tier2Stroke(0x4a2e1a, 2.2));
      g.moveTo(82, 145).lineTo(126, 145).stroke(tier2Stroke(0x6b4324, 1.5));
      g.circle(96, 155, 3.6).fill(0xe2b238).stroke(tier2Stroke(0x694514, 1.1));
      g.moveTo(100, 155).lineTo(114, 155).moveTo(109, 155).lineTo(109, 159).moveTo(113, 155).lineTo(113, 158).stroke(tier2Stroke(0x694514, 1.6));
    },
  });

  drawGroundNestingTufts(fenceG, 104, baseY, 160, 6589, {
    collarAlpha: 0.2,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.78,
  });
  root.addChild(fenceG);
}

// ============================================================================
// 2. NORTH SHOPS (4×2 = 68×76 du = 272×304 logical) & COTTAGES (3×2 = 54×70 du = 216×280 logical)
// ============================================================================

interface VillageBuildingPalette {
  roofMain: number;
  roofDark: number;
  roofJoint: number;
  trimWood: number;
  shutterCol: number;
  isBakery?: boolean;
  isSupplyShop?: boolean;
}

function buildVillageHouseBase(
  root: Container,
  washLib: SurfaceWashLibrary,
  w: number,
  h: number,
  pal: VillageBuildingPalette,
  seed: number
): void {
  const padX = 16;
  const facadeW = w - padX * 2;
  const facadeTop = Math.round(h * 0.48);
  const baseY = h - 18;
  const facadeH = baseY - facadeTop;

  // Soft cool-umber South foundation shadow skirt
  const skirtG = new Graphics();
  skirtG.roundRect(padX - 4, baseY - 4, facadeW + 8, 16, 6).fill({ color: 0x262115, alpha: 0.22 });
  skirtG.roundRect(padX + 4, baseY - 1, facadeW - 8, 10, 5).fill({ color: 0x262115, alpha: 0.22 });
  root.addChild(skirtG);

  // Cream plaster facade with stone plinth & timber corner framing
  const facadePts = organicRoundedRectPoints(padX, facadeTop, facadeW, facadeH, 3, seed + 1, 0.48);
  drawWashedShape(root, washLib, {
    points: facadePts,
    fill: 0xf7ebd4,
    seed: seed + 7,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.22,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER * 1.1,
    bottomTaperY: baseY,
    bottomTaperBand: 6,
    drawClippedDetails: (g) => {
      // Stone plinth
      g.rect(padX, baseY - 22, facadeW, 22).fill(0xd0ba98).stroke(tier2Stroke(0x917c5d, 1.3));
      g.moveTo(padX + 2, baseY - 11).lineTo(padX + facadeW - 2, baseY - 11).stroke(tier2Stroke(0x917c5d, 0.95));
      for (let sx = padX + 24; sx < padX + facadeW - 14; sx += 28) {
        g.moveTo(sx, baseY - 21).lineTo(sx, baseY - 11).stroke(tier2Stroke(0x917c5d, 1.0));
        g.moveTo(sx + 14, baseY - 11).lineTo(sx + 14, baseY - 1).stroke(tier2Stroke(0x917c5d, 1.0));
      }
      // Corner timber beams
      g.rect(padX, facadeTop, 13, facadeH).fill(pal.trimWood).stroke(tier2Stroke(darkenHex(pal.trimWood, 0.65), 1.3));
      g.rect(padX + facadeW - 13, facadeTop, 13, facadeH).fill(darkenHex(pal.trimWood, 0.86)).stroke(tier2Stroke(darkenHex(pal.trimWood, 0.6), 1.3));
      // Deep eave drop shadow onto front plaster wall
      g.rect(padX + 2, facadeTop, facadeW - 4, 15).fill({ color: 0x3b2419, alpha: 0.28 });
    },
  });

  const detG = new Graphics();

  if (pal.isBakery) {
    // Bramble Bakery: cozy left arched timber door + wide exterior serving window & pastry display
    detG.roundRect(padX + 24, facadeTop + 20, 56, facadeH - 22, 16).fill(PALETTE.woodMid).stroke(tier1Stroke(2.1));
    detG.roundRect(padX + 34, facadeTop + 32, 36, 26, 8).fill(0xf7dc96).stroke(tier2Stroke(0x6b4324, 1.3));
    detG.circle(padX + 70, facadeTop + 72, 3.2).fill(0xf0c05a);

    // Wide exterior bakery serving window + striped mini-canopy + wooden counter ledge with warm loaves
    const wx = padX + 102;
    const wy = facadeTop + 28;
    detG.roundRect(wx, wy, 104, 62, 5).fill(0xf9df9c).stroke(tier1Stroke(2.1));
    detG.moveTo(wx + 52, wy).lineTo(wx + 52, wy + 62).stroke(tier2Stroke(0x6b4324, 1.5));
    // Warm sourdough loaves & croissants displayed on window ledge
    detG.ellipse(wx + 24, wy + 54, 14, 8).fill(0xc9823c).stroke(tier1Stroke(1.5));
    detG.ellipse(wx + 54, wy + 55, 11, 7).fill(0xd99b4e).stroke(tier1Stroke(1.5));
    detG.ellipse(wx + 82, wy + 54, 13, 8).fill(0xc27734).stroke(tier1Stroke(1.5));
    // Cedar serving counter ledge
    detG.roundRect(wx - 8, wy + 58, 120, 12, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.0));
    // Little hanging loaf sign
    detG.roundRect(wx + 28, facadeTop + 6, 48, 18, 4).fill(0xdfb885).stroke(tier1Stroke(1.7));
    detG.ellipse(wx + 52, facadeTop + 15, 10, 5).fill(0xb86d2e);
  } else if (pal.isSupplyShop) {
    // Supply Keeper's Shop: wide cedar shopfront with central doorway + twin display windows & seed crates
    const doorX = padX + Math.round(facadeW * 0.5) - 28;
    detG.roundRect(doorX, facadeTop + 20, 56, facadeH - 22, 6).fill(PALETTE.woodDark).stroke(tier1Stroke(2.1));
    detG.roundRect(doorX + 8, facadeTop + 28, 40, 28, 3).fill(0xf5d790).stroke(tier2Stroke(0x523118, 1.3));
    detG.circle(doorX + 46, facadeTop + 72, 3.2).fill(0xf0c05a);

    // Left & right shop display windows with forest-green shutters
    for (const wx of [padX + 26, padX + facadeW - 76]) {
      detG.roundRect(wx - 8, facadeTop + 34, 8, 44, 2).fill(pal.shutterCol).stroke(tier1Stroke(1.5));
      detG.roundRect(wx + 50, facadeTop + 34, 8, 44, 2).fill(pal.shutterCol).stroke(tier1Stroke(1.5));
      detG.roundRect(wx, facadeTop + 34, 50, 44, 3).fill(0xf5dc99).stroke(tier1Stroke(1.8));
      detG.moveTo(wx + 25, facadeTop + 34).lineTo(wx + 25, facadeTop + 78).stroke(tier2Stroke(0x5e3c1f, 1.3));
      detG.moveTo(wx, facadeTop + 56).lineTo(wx + 50, facadeTop + 56).stroke(tier2Stroke(0x5e3c1f, 1.3));
    }
    // Front seed crates outside supply shop
    detG.roundRect(padX + 28, baseY - 26, 28, 26, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(1.8));
    detG.roundRect(padX + facadeW - 56, baseY - 26, 28, 26, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(1.8));
  } else {
    // Cozy Regular's Cottage (3×2): arched cedar door + mullioned window with flowerbox & stone step
    const doorX = padX + 26;
    detG.roundRect(doorX, facadeTop + 20, 52, facadeH - 22, 16).fill(PALETTE.woodMid).stroke(tier1Stroke(2.1));
    detG.roundRect(doorX + 10, facadeTop + 32, 32, 22, 6).fill(0xf7dc96).stroke(tier2Stroke(0x6b4324, 1.3));
    detG.circle(doorX + 42, facadeTop + 72, 3.0).fill(0xf0c05a);
    detG.roundRect(doorX - 4, baseY - 6, 60, 10, 3).fill(PALETTE.terraceStoneLight).stroke(tier1Stroke(1.7));

    const wx = padX + facadeW - 72;
    detG.roundRect(wx - 7, facadeTop + 34, 7, 40, 2).fill(pal.shutterCol).stroke(tier1Stroke(1.4));
    detG.roundRect(wx + 42, facadeTop + 34, 7, 40, 2).fill(pal.shutterCol).stroke(tier1Stroke(1.4));
    detG.roundRect(wx, facadeTop + 34, 42, 40, 3).fill(0xf6da94).stroke(tier1Stroke(1.8));
    detG.moveTo(wx + 21, facadeTop + 34).lineTo(wx + 21, facadeTop + 74).stroke(tier2Stroke(0x6b4324, 1.25));
    detG.moveTo(wx, facadeTop + 54).lineTo(wx + 42, facadeTop + 54).stroke(tier2Stroke(0x6b4324, 1.25));
    // Flower box under window
    detG.roundRect(wx - 4, facadeTop + 72, 50, 10, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(1.6));
    detG.circle(wx + 8, facadeTop + 70, 4.5).fill(0x5b8a42);
    detG.circle(wx + 21, facadeTop + 69, 5).fill(0x67984b);
    detG.circle(wx + 34, facadeTop + 70, 4.5).fill(0x5b8a42);
    detG.circle(wx + 12, facadeTop + 68, 2.2).fill(PALETTE.terracotta);
    detG.circle(wx + 28, facadeTop + 68, 2.2).fill(PALETTE.parchment);
  }

  drawGroundNestingTufts(detG, w * 0.5, baseY, facadeW - 12, seed + 91, {
    collarAlpha: 0.22,
    bladeCount: 4,
    pebbleCount: 2,
    bladeScale: 0.82,
  });
  root.addChild(detG);
}

function buildVillageHouseRoof(
  root: Container,
  washLib: SurfaceWashLibrary,
  w: number,
  h: number,
  pal: VillageBuildingPalette,
  seed: number
): void {
  const eaveY = Math.round(h * 0.51);
  const peakY = 14;
  const cx = w * 0.5;

  // Underside roof eave overhang
  const underG = new Graphics();
  underG
    .poly([4, eaveY + 4, cx, peakY, w - 4, eaveY + 4, w - 12, eaveY + 14, cx, peakY + 24, 12, eaveY + 14], true)
    .fill(pal.roofDark)
    .stroke(tier1Stroke(2.4));
  root.addChild(underG);

  // Main pitched shingle roof body
  const roofPts = jitterPolygon([8, eaveY, cx, peakY, w - 8, eaveY], seed + 21, 0.85);
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: pal.roofMain,
    seed: seed + 29,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.34,
    shadowAlpha: 0.32,
    hatch: true,
    hatchAlpha: 0.24,
    contourWidth: STROKE_OUTER * 1.15,
    drawClippedDetails: (g) => {
      const rng = createSeededRng(seed + 37);
      const rows = 6;
      for (let row = 0; row < rows; row++) {
        const t = (row + 1) / (rows + 0.5);
        const ry = peakY + t * (eaveY - peakY);
        const halfSpread = t * (w * 0.5 - 10);
        g.moveTo(cx - halfSpread, ry).lineTo(cx + halfSpread, ry).stroke(tier2Stroke(pal.roofJoint, 1.3));
        const step = 18;
        const startX = cx - halfSpread + (row % 2) * 9;
        for (let sx = startX; sx < cx + halfSpread - 6; sx += step) {
          g.moveTo(sx, ry - 18).lineTo(sx, ry).stroke(tier2Stroke(pal.roofJoint, 0.95));
          if (rng() > 0.78) {
            g.rect(sx + 1, ry - 16, step - 2, 14).fill({ color: pal.roofDark, alpha: 0.22 });
          }
        }
      }
    },
  });

  // Cream timber-framed gable triangle
  const gableHalf = Math.round(w * 0.28);
  const gableTop = Math.round(peakY + (eaveY - peakY) * 0.36);
  drawWashedShape(root, washLib, {
    points: [cx - gableHalf, eaveY, cx, gableTop, cx + gableHalf, eaveY],
    fill: 0xfbf1de,
    seed: seed + 47,
    finish: 'smooth',
    washAlpha: 0.2,
    contourWidth: STROKE_OUTER * 0.85,
    contourColor: darkenHex(pal.trimWood, 0.7),
    drawClippedDetails: (g) => {
      g.moveTo(cx, gableTop + 2).lineTo(cx, eaveY).stroke({ width: 4.5, color: pal.trimWood });
      g.moveTo(cx, gableTop + 34).lineTo(cx - gableHalf * 0.55, eaveY).stroke({ width: 3.5, color: pal.trimWood });
      g.moveTo(cx, gableTop + 34).lineTo(cx + gableHalf * 0.55, eaveY).stroke({ width: 3.5, color: pal.trimWood });
      g.circle(cx, gableTop + 26, 7).fill(0x5c381d).stroke(tier2Stroke(0x3f2412, 1.2));
    },
  });

  // Stone chimney beside ridge
  const chimX = Math.round(w * 0.72);
  const chimPts = organicRoundedRectPoints(chimX, 18, 24, 54, 3, seed + 61, 0.45);
  drawWashedShape(root, washLib, {
    points: chimPts,
    fill: PALETTE.terraceStone,
    seed: seed + 67,
    finish: 'rough',
    washAlpha: 0.34,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      g.moveTo(chimX, 34).lineTo(chimX + 24, 34).stroke(tier2Stroke(0x69655c, 1.1));
      g.moveTo(chimX, 50).lineTo(chimX + 24, 50).stroke(tier2Stroke(0x69655c, 1.1));
    },
  });
  const capG = new Graphics();
  capG.roundRect(chimX - 4, 13, 32, 8, 2).fill(PALETTE.terraceStoneLight).stroke(tier1Stroke(2.0));
  root.addChild(capG);
}

export function compileVillageStructuresCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): VillageStructuresTextures {
  const stallW = du(ASSET_SCALE_SPECS.market_stall.canvasWidthDu); // 208
  const stallH = du(ASSET_SCALE_SPECS.market_stall.canvasHeightDu); // 240

  const mBase = new Container();
  buildMarketStallBase(mBase, washLib);
  const market_stall_base = bakeCraftContainer(renderer, mBase, stallW, stallH);

  const mAwning = new Container();
  buildMarketStallAwning(mAwning, washLib);
  const market_stall_awning = bakeCraftContainer(renderer, mAwning, stallW, stallH);

  const sBase = new Container();
  buildFarmSupplyStallBase(sBase, washLib);
  const farm_supply_stall_base = bakeCraftContainer(renderer, sBase, stallW, stallH);

  const sAwning = new Container();
  buildFarmSupplyStallAwning(sAwning, washLib);
  const farm_supply_stall_awning = bakeCraftContainer(renderer, sAwning, stallW, stallH);

  const lotRoot = new Container();
  buildReservedLot(lotRoot, washLib);
  const reserved_lot = bakeCraftContainer(renderer, lotRoot, stallW, stallH);

  // North Village Shops (4×2)
  const bakW = du(ASSET_SCALE_SPECS.bakery.canvasWidthDu);
  const bakH = du(ASSET_SCALE_SPECS.bakery.canvasHeightDu);
  const bakeryPal: VillageBuildingPalette = {
    roofMain: PALETTE.terracotta,
    roofDark: PALETTE.terracottaDark,
    roofJoint: 0x872f16,
    trimWood: PALETTE.woodMid,
    shutterCol: 0x7b4c32,
    isBakery: true,
  };
  const bakBaseC = new Container();
  buildVillageHouseBase(bakBaseC, washLib, bakW, bakH, bakeryPal, 7101);
  const bakery_base = bakeCraftContainer(renderer, bakBaseC, bakW, bakH);
  const bakRoofC = new Container();
  buildVillageHouseRoof(bakRoofC, washLib, bakW, bakH, bakeryPal, 7101);
  const bakery_roof = bakeCraftContainer(renderer, bakRoofC, bakW, bakH);

  const supW = du(ASSET_SCALE_SPECS.supply_shop.canvasWidthDu);
  const supH = du(ASSET_SCALE_SPECS.supply_shop.canvasHeightDu);
  const supplyPal: VillageBuildingPalette = {
    roofMain: 0x4b745a,
    roofDark: 0x2f513c,
    roofJoint: 0x2b4936,
    trimWood: PALETTE.woodDark,
    shutterCol: 0x3b6e52,
    isSupplyShop: true,
  };
  const supBaseC = new Container();
  buildVillageHouseBase(supBaseC, washLib, supW, supH, supplyPal, 7201);
  const supply_shop_base = bakeCraftContainer(renderer, supBaseC, supW, supH);
  const supRoofC = new Container();
  buildVillageHouseRoof(supRoofC, washLib, supW, supH, supplyPal, 7201);
  const supply_shop_roof = bakeCraftContainer(renderer, supRoofC, supW, supH);

  // Regulars' Cottages (3×2): Sage-Slate & Warm Ochre roofs
  const cotW = du(ASSET_SCALE_SPECS.cottage_sage.canvasWidthDu);
  const cotH = du(ASSET_SCALE_SPECS.cottage_sage.canvasHeightDu);

  const sagePal: VillageBuildingPalette = {
    roofMain: 0x627a73,
    roofDark: 0x3f544e,
    roofJoint: 0x3a4d47,
    trimWood: PALETTE.woodMid,
    shutterCol: 0x567067,
  };
  const sageBaseC = new Container();
  buildVillageHouseBase(sageBaseC, washLib, cotW, cotH, sagePal, 7301);
  const cottage_sage_base = bakeCraftContainer(renderer, sageBaseC, cotW, cotH);
  const sageRoofC = new Container();
  buildVillageHouseRoof(sageRoofC, washLib, cotW, cotH, sagePal, 7301);
  const cottage_sage_roof = bakeCraftContainer(renderer, sageRoofC, cotW, cotH);

  const ochrePal: VillageBuildingPalette = {
    roofMain: 0xc9923d,
    roofDark: 0x8f6120,
    roofJoint: 0x7e541a,
    trimWood: PALETTE.woodMid,
    shutterCol: 0x6b7f5a,
  };
  const ochreBaseC = new Container();
  buildVillageHouseBase(ochreBaseC, washLib, cotW, cotH, ochrePal, 7401);
  const cottage_ochre_base = bakeCraftContainer(renderer, ochreBaseC, cotW, cotH);
  const ochreRoofC = new Container();
  buildVillageHouseRoof(ochreRoofC, washLib, cotW, cotH, ochrePal, 7401);
  const cottage_ochre_roof = bakeCraftContainer(renderer, ochreRoofC, cotW, cotH);

  return {
    market_stall_base,
    market_stall_awning,
    farm_supply_stall_base,
    farm_supply_stall_awning,
    reserved_lot,
    bakery_base,
    bakery_roof,
    supply_shop_base,
    supply_shop_roof,
    cottage_sage_base,
    cottage_sage_roof,
    cottage_ochre_base,
    cottage_ochre_roof,
  };
}
