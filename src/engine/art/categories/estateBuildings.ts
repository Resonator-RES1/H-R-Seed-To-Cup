/**
 * Category Compiler: West Processing Terrace Buildings, Interior Fixtures & Highland Inga Shade Tree.
 * Pure 2x HiDPI PixiJS v8 boot-time procedural vector compiler in the Ligne Claire style:
 * - Two-tier ink contours (`STROKE_OUTER` espresso + tinted `STROKE_INNER`),
 * - Clipped procedural washes, top-left warm lighting, soft cool-umber ground shadow skirts,
 * - Split lower base (`entityLayer`) + overhead roof/canopy (`frontLayer`) so the Farmer
 *   walks seamlessly behind eaves and spreading Inga canopies.
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { createSeededRng } from '../../prng';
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
  organicEllipsePoints,
  organicRoundedRectPoints,
  ruffledFoliageLobePoints,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';

export interface EstateBuildingsTextures {
  // Unbuilt & Under-Construction Terrace Pads (6x5 and 7x5 lots)
  blueprint_pad_6x5: Texture;
  blueprint_pad_7x5: Texture;
  construction_frame_6x5: Texture;
  construction_frame_7x5: Texture;

  // Completed West Terrace Buildings (Split Base + Front Roof)
  wet_mill_barn_base: Texture;
  wet_mill_barn_roof: Texture;
  glasshouse_ext_base: Texture;
  glasshouse_ext_roof: Texture;
  roastery_shed_base: Texture;
  roastery_shed_roof: Texture;

  // Interior Fixtures (Cabin, Wet Mill, Glasshouse, Roastery)
  cabin_bed: Texture;
  journal_desk: Texture;
  hearth_fireplace: Texture;
  pantry_shelf: Texture;
  welcome_mat: Texture;
  water_basin: Texture;
  water_channel: Texture;
  stone_water_trough: Texture;
  roastery_hearth: Texture;
  station_pad_cupping: Texture;
  station_pad_casks: Texture;
  ribbon_wall: Texture;

  // Highland Inga Agroforestry Shade Tree (3 growth stages + dappled canopy shadow)
  inga_sapling: Texture;
  inga_young: Texture;
  inga_mature_trunk: Texture;
  inga_mature_canopy: Texture;
  dappled_shade_3x3: Texture;
}

// ============================================================================
// 1. UNBUILT BLUEPRINT PADS & CONSTRUCTION FRAMING (6×5 & 7×5)
// ============================================================================

function buildBlueprintPad(
  root: Container,
  washLib: SurfaceWashLibrary,
  tilesW: number,
  tilesH: number,
  seed: number
): void {
  const w = tilesW * 64;
  const h = tilesH * 64;
  const padX = 16;
  const padY = 18;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  // Graded gravel/earth foundation pad
  const gravelPts = organicRoundedRectPoints(padX, padY, innerW, innerH, 10, seed, 1.4);
  drawWashedShape(root, washLib, {
    points: gravelPts,
    fill: 0xcab998,
    seed: seed + 3,
    finish: 'rough',
    washAlpha: 0.24,
    highlightAlpha: 0.16,
    shadowAlpha: 0.14,
    contourWidth: STROKE_INNER * 1.15,
    contourColor: 0x8b7556,
    contourVariance: 0.22,
    drawClippedDetails: (g) => {
      const rng = createSeededRng(seed + 19);
      for (let i = 0; i < 42; i++) {
        const px = padX + 10 + rng() * (innerW - 20);
        const py = padY + 10 + rng() * (innerH - 20);
        const rx = 2.5 + rng() * 4.5;
        const ry = 1.6 + rng() * 2.8;
        g.ellipse(px, py, rx, ry).fill({
          color: rng() > 0.5 ? 0xb49f7d : 0xdccbb0,
          alpha: 0.55,
        });
      }
      // Subtle lime chalk layout grid lines
      g.rect(padX + 18, padY + 18, innerW - 36, innerH - 36).stroke({
        width: 1.5,
        color: 0xf4ecdc,
        alpha: 0.6,
      });
      g.moveTo(padX + 18, padY + innerH * 0.52)
        .lineTo(padX + innerW - 18, padY + innerH * 0.52)
        .stroke({ width: 1.2, color: 0xf4ecdc, alpha: 0.45 });
    },
  });

  // Corner wooden surveyor stakes & taut twine perimeter
  const g = new Graphics();
  const corners: [number, number][] = [
    [padX + 8, padY + 10],
    [padX + innerW - 8, padY + 10],
    [padX + innerW - 8, padY + innerH - 12],
    [padX + 8, padY + innerH - 12],
  ];
  // Twine lines
  for (let i = 0; i < corners.length; i++) {
    const [x0, y0] = corners[i];
    const [x1, y1] = corners[(i + 1) % corners.length];
    g.moveTo(x0, y0 - 12)
      .lineTo(x1, y1 - 12)
      .stroke({ width: 1.5, color: 0xf2e4c4, alpha: 0.9 });
  }
  // Wooden stakes
  for (const [cx, cy] of corners) {
    g.ellipse(cx, cy + 2, 7, 3.5).fill({ color: 0x262115, alpha: 0.28 });
    g.roundRect(cx - 3.5, cy - 22, 7, 24, 2)
      .fill(PALETTE.woodMid)
      .stroke(tier1Stroke(1.8));
    g.rect(cx - 3.5, cy - 17, 7, 4).fill(0xc95a42);
  }

  // Carpenter's wooden signpost at the front doorway notch
  const signX = Math.floor(w * 0.5);
  const signY = h - 38;
  g.ellipse(signX, signY + 18, 22, 6).fill({ color: 0x262115, alpha: 0.25 });
  g.roundRect(signX - 4, signY - 6, 8, 24, 2)
    .fill(PALETTE.woodDark)
    .stroke(tier1Stroke(1.8));
  g.roundRect(signX - 28, signY - 30, 56, 28, 4)
    .fill(0xe8d5b2)
    .stroke(tier1Stroke(2.0));
  // Blueprint sketch lines on sign
  g.rect(signX - 22, signY - 24, 44, 16)
    .fill(0x466d8c)
    .stroke(tier2Stroke(0x2d485d, 1.0));
  g.moveTo(signX - 16, signY - 12)
    .lineTo(signX, signY - 21)
    .lineTo(signX + 16, signY - 12)
    .stroke({ width: 1.3, color: 0xf5efe0 });
  g.rect(signX - 12, signY - 12, 24, 3).fill({ color: 0xf5efe0, alpha: 0.85 });

  // Small rolled parchment & sawhorse stack in upper-left corner
  g.roundRect(padX + 28, padY + 26, 48, 12, 3)
    .fill(0x9a6b3d)
    .stroke(tier1Stroke(1.7));
  g.roundRect(padX + 32, padY + 34, 48, 12, 3)
    .fill(0xb27e4b)
    .stroke(tier1Stroke(1.7));

  root.addChild(g);
}

function buildConstructionFrame(
  root: Container,
  washLib: SurfaceWashLibrary,
  tilesW: number,
  tilesH: number,
  seed: number
): void {
  const w = tilesW * 64;
  const h = tilesH * 64;
  const left = 20;
  const top = 34;
  const bw = w - 40;
  const bh = h - 56;

  // Ground shadow skirt
  const sk = new Graphics();
  sk.roundRect(left - 4, top + bh - 6, bw + 8, 20, 8).fill({ color: 0x262115, alpha: 0.28 });
  root.addChild(sk);

  // Masonry stone foundation perimeter
  const basePts = organicRoundedRectPoints(left, top + 34, bw, bh - 34, 6, seed + 5, 0.8);
  drawWashedShape(root, washLib, {
    points: basePts,
    fill: 0x9c9689,
    seed: seed + 11,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.24,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      // Interior wood subfloor planks
      g.rect(left + 12, top + 46, bw - 24, bh - 58).fill(0xc19660);
      for (let py = top + 58; py < top + bh - 12; py += 14) {
        g.moveTo(left + 12, py)
          .lineTo(left + bw - 12, py)
          .stroke(tier2Stroke(0x886137, 1.0));
      }
    },
  });

  // Heavy timber post-and-beam framing & scaffolding
  const g = new Graphics();
  const postCount = tilesW;
  const stepX = (bw - 16) / (postCount - 1);

  // Horizontal ridge beam & wall plates
  g.roundRect(left + 4, top + 2, bw - 8, 12, 3)
    .fill(0x8f5d32)
    .stroke(tier1Stroke(2.0));
  g.roundRect(left + 4, top + 42, bw - 8, 10, 2)
    .fill(0xa56f3d)
    .stroke(tier1Stroke(1.9));
  g.roundRect(left + 4, top + bh - 16, bw - 8, 10, 2)
    .fill(0x8f5d32)
    .stroke(tier1Stroke(1.9));

  // Vertical studs & diagonal carpenter cross-braces
  for (let i = 0; i < postCount; i++) {
    const px = left + 8 + i * stepX;
    g.roundRect(px - 4, top + 6, 8, bh - 18, 2)
      .fill(0xb98249)
      .stroke(tier1Stroke(1.8));
    if (i < postCount - 1 && i !== Math.floor(postCount / 2) - 1) {
      const nx = left + 8 + (i + 1) * stepX;
      g.moveTo(px + 2, top + 48)
        .lineTo(nx - 2, top + bh - 18)
        .stroke(tier1Stroke(3.2));
      g.moveTo(px + 2, top + 48)
        .lineTo(nx - 2, top + bh - 18)
        .stroke({ width: 1.6, color: 0xc99359 });
    }
  }

  // Partial roof rafters (unshingled top)
  for (let rx = left + 22; rx <= left + bw - 22; rx += 28) {
    g.moveTo(rx, top + 8)
      .lineTo(rx - 10, top + 44)
      .stroke(tier1Stroke(3.4));
    g.moveTo(rx, top + 8)
      .lineTo(rx - 10, top + 44)
      .stroke({ width: 1.6, color: 0xd09b60 });
  }

  // Wooden scaffolding plank & ladder on right side
  const ladX = left + bw - 48;
  const ladY = top + bh - 82;
  g.roundRect(ladX, ladY, 5, 76, 2).fill(0x7c4e29).stroke(tier1Stroke(1.6));
  g.roundRect(ladX + 22, ladY, 5, 76, 2).fill(0x7c4e29).stroke(tier1Stroke(1.6));
  for (let ry = ladY + 10; ry < ladY + 70; ry += 12) {
    g.rect(ladX + 3, ry, 21, 4).fill(0xb98249).stroke(tier2Stroke(0x4b2f17, 1.0));
  }

  // Carpenter sign in front
  const signX = Math.floor(w * 0.5);
  const signY = h - 22;
  g.roundRect(signX - 24, signY - 22, 48, 20, 4)
    .fill(0xe4b85e)
    .stroke(tier1Stroke(1.8));
  g.moveTo(signX - 16, signY - 14)
    .lineTo(signX + 16, signY - 14)
    .stroke(tier2Stroke(0x523418, 1.4));
  g.moveTo(signX - 11, signY - 9)
    .lineTo(signX + 11, signY - 9)
    .stroke(tier2Stroke(0x523418, 1.2));

  root.addChild(g);
}

// ============================================================================
// 2. COMPLETED WEST TERRACE BUILDINGS (SPLIT BASE + OVERHEAD ROOF)
// ============================================================================

/** Wet Mill Barn (`6×5` tiles -> `400×360` logical canvas): Base in `entityLayer`. */
function buildWetMillBarnBase(root: Container, washLib: SurfaceWashLibrary): void {
  const baseY = 342;
  const left = 18;
  const bw = 364;
  const wallTop = 176;
  const wallH = baseY - wallTop;

  // Soft South shadow skirt
  const sk = new Graphics();
  sk.roundRect(left - 6, baseY - 10, bw + 12, 22, 8).fill({ color: 0x262115, alpha: 0.28 });
  sk.roundRect(left + 4, baseY - 5, bw - 8, 14, 6).fill({ color: 0x262115, alpha: 0.22 });
  root.addChild(sk);

  // Lower dry-stone stream foundation
  const stonePts = organicRoundedRectPoints(left, baseY - 46, bw, 46, 5, 7101, 0.7);
  drawWashedShape(root, washLib, {
    points: stonePts,
    fill: 0x8f8c83,
    seed: 7103,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.22,
    shadowAlpha: 0.28,
    hatch: true,
    bottomTaperY: baseY - 4,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      for (let sy = baseY - 32; sy < baseY - 4; sy += 15) {
        g.moveTo(left, sy).lineTo(left + bw, sy).stroke(tier2Stroke(0x5d5a53, 1.1));
      }
      for (let sx = left + 26; sx < left + bw - 12; sx += 34) {
        g.moveTo(sx, baseY - 46).lineTo(sx, baseY - 32).stroke(tier2Stroke(0x5d5a53, 1.0));
        g.moveTo(sx + 16, baseY - 32).lineTo(sx + 16, baseY - 16).stroke(tier2Stroke(0x5d5a53, 1.0));
      }
    },
  });

  // Warm cedar plank barn walls
  const wallPts = organicRoundedRectPoints(left + 4, wallTop, bw - 8, wallH - 40, 4, 7111, 0.55);
  drawWashedShape(root, washLib, {
    points: wallPts,
    fill: 0xa56d42,
    seed: 7115,
    finish: 'rough',
    washAlpha: 0.24,
    highlightAlpha: 0.28,
    shadowAlpha: 0.25,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      for (let x = left + 22; x < left + bw - 18; x += 22) {
        g.moveTo(x, wallTop)
          .lineTo(x, baseY - 40)
          .stroke(tier2Stroke(darkenHex(0xa56d42, 0.68), 1.0));
      }
      // Corner timber braces
      g.rect(left + 4, wallTop, 14, wallH - 40).fill(0x744728).stroke(tier2Stroke(0x4b2d18, 1.1));
      g.rect(left + bw - 18, wallTop, 14, wallH - 40)
        .fill(0x744728)
        .stroke(tier2Stroke(0x4b2d18, 1.1));
    },
  });

  const g = new Graphics();

  // Wide twin arched barn doorway (centered at x=200, clear 32 du height)
  const doorX = 162;
  const doorW = 76;
  const doorY = baseY - 104;
  g.roundRect(doorX - 6, doorY - 6, doorW + 12, 108, 6)
    .fill(0x5e3a21)
    .stroke(tier1Stroke(2.1));
  g.roundRect(doorX, doorY, doorW, 102, 4)
    .fill(0x3a2519)
    .stroke(tier2Stroke(0x22150d, 1.3));
  // Split sliding barn doors slightly parted with X-bracing
  g.roundRect(doorX + 2, doorY + 2, 34, 98, 2)
    .fill(0x7c4c2a)
    .stroke(tier1Stroke(1.8));
  g.roundRect(doorX + 40, doorY + 2, 34, 98, 2)
    .fill(0x7c4c2a)
    .stroke(tier1Stroke(1.8));
  g.moveTo(doorX + 5, doorY + 12).lineTo(doorX + 33, doorY + 92).stroke(tier2Stroke(0x4c2d17, 1.5));
  g.moveTo(doorX + 33, doorY + 12).lineTo(doorX + 5, doorY + 92).stroke(tier2Stroke(0x4c2d17, 1.5));
  g.moveTo(doorX + 43, doorY + 12).lineTo(doorX + 71, doorY + 92).stroke(tier2Stroke(0x4c2d17, 1.5));
  g.moveTo(doorX + 71, doorY + 12).lineTo(doorX + 43, doorY + 92).stroke(tier2Stroke(0x4c2d17, 1.5));
  // Stone entrance threshold
  g.roundRect(doorX - 10, baseY - 10, doorW + 20, 14, 3)
    .fill(0xb9b2a4)
    .stroke(tier1Stroke(1.8));

  // Flanking louvered mill windows with warm lantern glow
  for (const wx of [60, 290]) {
    g.roundRect(wx, wallTop + 34, 52, 44, 5)
      .fill(0x5d3920)
      .stroke(tier1Stroke(2.0));
    g.roundRect(wx + 5, wallTop + 39, 42, 34, 3).fill(0xf3d48c);
    g.moveTo(wx + 26, wallTop + 39).lineTo(wx + 26, wallTop + 73).stroke(tier2Stroke(0x5d3920, 1.5));
    g.moveTo(wx + 5, wallTop + 56).lineTo(wx + 47, wallTop + 56).stroke(tier2Stroke(0x5d3920, 1.5));
    g.roundRect(wx - 4, wallTop + 76, 60, 8, 2)
      .fill(0x7c4c2a)
      .stroke(tier1Stroke(1.6));
  }

  // East stream-side wooden waterwheel accent
  const wheelX = left + bw + 4;
  const wheelY = baseY - 68;
  g.ellipse(wheelX, wheelY, 12, 36).fill(0x6e4426).stroke(tier1Stroke(2.0));
  for (let i = -2; i <= 2; i++) {
    g.rect(wheelX - 11, wheelY + i * 13 - 2, 22, 4).fill(0x8e5c35).stroke(tier2Stroke(0x3a2212, 1.0));
  }
  // Wooden water-drop plaque above door
  g.roundRect(178, wallTop + 14, 44, 24, 5).fill(0x3d6d7a).stroke(tier1Stroke(1.7));
  g.circle(200, wallTop + 28, 6).fill(0xd6f0f5);
  g.poly([200, wallTop + 17, 194, wallTop + 27, 206, wallTop + 27], true).fill(0xd6f0f5);

  drawGroundNestingTufts(g, left + bw * 0.5, baseY + 2, bw - 24, 7129, { bladeCount: 7 });
  root.addChild(g);
}

/** Wet Mill Barn (`400×360` logical): Overhead gable roof & ridge cupola in `frontLayer`. */
function buildWetMillBarnRoof(root: Container, washLib: SurfaceWashLibrary): void {
  const roofPts = jitterPolygon(
    [8, 194, 44, 72, 356, 72, 392, 194],
    7141,
    0.8
  );
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: 0x55756c,
    seed: 7147,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.34,
    shadowAlpha: 0.26,
    hatch: true,
    contourWidth: STROKE_OUTER * 1.1,
    drawClippedDetails: (g) => {
      // Standing-seam / cedar slate courses
      for (let ry = 94; ry < 192; ry += 20) {
        g.moveTo(10, ry).lineTo(390, ry).stroke(tier2Stroke(0x354d46, 1.2));
      }
      for (let rx = 44; rx < 360; rx += 32) {
        g.moveTo(rx, 72).lineTo(rx - 12, 194).stroke(tier2Stroke(0x3d5850, 1.0));
      }
      // Subtle highland moss flecks along upper eaves
      g.ellipse(98, 174, 20, 6).fill({ color: 0x6f8b52, alpha: 0.42 });
      g.ellipse(294, 168, 26, 7).fill({ color: 0x6f8b52, alpha: 0.38 });
    },
  });

  // Heavy timber ridge cap & ventilated cupola
  const g = new Graphics();
  g.roundRect(38, 64, 324, 14, 4).fill(0x3b4f4a).stroke(tier1Stroke(2.1));
  g.roundRect(166, 36, 68, 34, 4).fill(0x8e5c35).stroke(tier1Stroke(2.0));
  for (let vx = 176; vx <= 220; vx += 11) {
    g.rect(vx, 46, 5, 18).fill(0x3b2618);
  }
  g.poly([158, 38, 200, 16, 242, 38], true).fill(0x47645c).stroke(tier1Stroke(2.1));
  // Eave underside shadow strip
  g.roundRect(14, 190, 372, 10, 3).fill({ color: 0x262115, alpha: 0.32 });
  root.addChild(g);
}

/** Highland Glasshouse (`7×5` tiles -> `464×360` logical): Base in `entityLayer`. */
function buildGlasshouseExtBase(root: Container, washLib: SurfaceWashLibrary): void {
  const baseY = 342;
  const left = 18;
  const bw = 428;
  const wallTop = 174;

  const sk = new Graphics();
  sk.roundRect(left - 6, baseY - 10, bw + 12, 22, 8).fill({ color: 0x262115, alpha: 0.25 });
  root.addChild(sk);

  // Warm limestone knee-wall
  const stonePts = organicRoundedRectPoints(left, baseY - 52, bw, 52, 5, 7201, 0.7);
  drawWashedShape(root, washLib, {
    points: stonePts,
    fill: 0xc2b8a3,
    seed: 7207,
    finish: 'rough',
    washAlpha: 0.26,
    highlightAlpha: 0.28,
    shadowAlpha: 0.22,
    bottomTaperY: baseY - 4,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      for (let sy = baseY - 36; sy < baseY - 4; sy += 16) {
        g.moveTo(left, sy).lineTo(left + bw, sy).stroke(tier2Stroke(0x8c826f, 1.0));
      }
      for (let sx = left + 34; sx < left + bw - 16; sx += 44) {
        g.moveTo(sx, baseY - 52).lineTo(sx, baseY - 36).stroke(tier2Stroke(0x8c826f, 1.0));
        g.moveTo(sx + 20, baseY - 36).lineTo(sx + 20, baseY - 18).stroke(tier2Stroke(0x8c826f, 1.0));
      }
    },
  });

  // Luminous glass wall bays with interior coffee foliage peeking through
  const glassPts = organicRoundedRectPoints(left + 4, wallTop, bw - 8, 120, 4, 7211, 0.45);
  drawWashedShape(root, washLib, {
    points: glassPts,
    fill: 0xc5e4dc,
    seed: 7213,
    finish: 'smooth',
    washAlpha: 0.14,
    highlightAlpha: 0.34,
    shadowAlpha: 0.12,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      // Soft interior sunlit coffee beds visible behind the glass
      g.roundRect(left + 18, wallTop + 62, 140, 52, 8).fill({ color: 0x5c8b4f, alpha: 0.55 });
      g.roundRect(left + 272, wallTop + 62, 140, 52, 8).fill({ color: 0x5c8b4f, alpha: 0.55 });
      for (let i = 0; i < 9; i++) {
        const cx = left + 36 + i * 46;
        g.circle(cx, wallTop + 82 + (i % 2) * 8, 15).fill({ color: 0x45743c, alpha: 0.45 });
      }
      // Diagonal sunlit glass reflections
      for (let gx = left + 26; gx < left + bw - 20; gx += 76) {
        g.poly([gx, wallTop, gx + 20, wallTop, gx - 18, wallTop + 120, gx - 38, wallTop + 120], true)
          .fill({ color: 0xf7fffd, alpha: 0.38 });
      }
    },
  });

  // Painted sage-green timber conservatory mullions & arched double glass doors
  const g = new Graphics();
  const mullionColor = 0x4b6e58;
  g.rect(left + 4, wallTop, bw - 8, 9).fill(mullionColor).stroke(tier1Stroke(1.8));
  g.rect(left + 4, wallTop + 56, bw - 8, 6).fill(mullionColor).stroke(tier2Stroke(0x2d4536, 1.1));
  g.rect(left + 4, baseY - 56, bw - 8, 8).fill(mullionColor).stroke(tier1Stroke(1.8));

  for (let mx = left + 4; mx <= left + bw - 10; mx += 46) {
    if (mx > 186 && mx < 276) continue;
    g.rect(mx, wallTop, 8, 120).fill(mullionColor).stroke(tier1Stroke(1.6));
  }

  // Arched central conservatory doorway (centered at x=232)
  const doorX = 194;
  const doorW = 76;
  const doorY = baseY - 116;
  g.roundRect(doorX - 6, doorY - 6, doorW + 12, 120, 10)
    .fill(mullionColor)
    .stroke(tier1Stroke(2.1));
  g.roundRect(doorX, doorY, 35, 110, 4).fill(0xdff4ef).stroke(tier1Stroke(1.7));
  g.roundRect(doorX + 41, doorY, 35, 110, 4).fill(0xdff4ef).stroke(tier1Stroke(1.7));
  g.rect(doorX + 1, doorY + 72, 33, 36).fill(0x5d826b);
  g.rect(doorX + 42, doorY + 72, 33, 36).fill(0x5d826b);
  // Brass door handles
  g.circle(doorX + 30, doorY + 62, 3).fill(0xe4b85e).stroke(tier2Stroke(0x4b3414, 1.0));
  g.circle(doorX + 46, doorY + 62, 3).fill(0xe4b85e).stroke(tier2Stroke(0x4b3414, 1.0));
  // Stone entrance step
  g.roundRect(doorX - 10, baseY - 8, doorW + 20, 14, 3)
    .fill(0xd2c9b4)
    .stroke(tier1Stroke(1.8));

  drawGroundNestingTufts(g, left + bw * 0.5, baseY + 2, bw - 24, 7229, { bladeCount: 8 });
  root.addChild(g);
}

/** Highland Glasshouse (`464×360` logical): Pitched translucent glass roof in `frontLayer`. */
function buildGlasshouseExtRoof(root: Container, washLib: SurfaceWashLibrary): void {
  const roofPts = jitterPolygon([10, 184, 52, 66, 412, 66, 454, 184], 7241, 0.7);
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: 0xb7ded6,
    seed: 7243,
    finish: 'smooth',
    washAlpha: 0.16,
    highlightAlpha: 0.42,
    shadowAlpha: 0.14,
    contourWidth: STROKE_OUTER * 1.08,
    drawClippedDetails: (g) => {
      // Sunlit glass sky reflections
      for (let gx = 50; gx < 420; gx += 84) {
        g.poly([gx, 66, gx + 28, 66, gx - 16, 184, gx - 44, 184], true).fill({
          color: 0xffffff,
          alpha: 0.42,
        });
      }
      // Conservatory roof ribs
      for (let rx = 56; rx <= 410; rx += 44) {
        const bx = 18 + ((rx - 52) / 360) * 428;
        g.moveTo(rx, 66).lineTo(bx, 184).stroke(tier1Stroke(2.2));
      }
      g.moveTo(28, 125).lineTo(436, 125).stroke(tier2Stroke(0x4b6e58, 1.8));
    },
  });

  // Sage ridge beam & Victorian greenhouse finials
  const g = new Graphics();
  g.roundRect(46, 58, 372, 12, 4).fill(0x4b6e58).stroke(tier1Stroke(2.0));
  for (let fx = 66; fx <= 398; fx += 28) {
    g.circle(fx, 53, 3.5).fill(0x638a72).stroke(tier2Stroke(0x2d4536, 1.1));
  }
  // Central gable entry pediment
  g.poly([184, 184, 232, 128, 280, 184], true)
    .fill(0xdff4ef)
    .stroke(tier1Stroke(2.1));
  g.moveTo(232, 128).lineTo(232, 184).stroke(tier2Stroke(0x4b6e58, 1.6));
  root.addChild(g);
}

/** Roastery & Cupping Shed (`6×5` tiles -> `400×360` logical): Base in `entityLayer`. */
function buildRoasteryShedBase(root: Container, washLib: SurfaceWashLibrary): void {
  const baseY = 342;
  const left = 18;
  const bw = 364;
  const wallTop = 176;
  const wallH = baseY - wallTop;

  const sk = new Graphics();
  sk.roundRect(left - 6, baseY - 10, bw + 12, 22, 8).fill({ color: 0x262115, alpha: 0.28 });
  root.addChild(sk);

  // Warm red-brick masonry wainscot
  const brickPts = organicRoundedRectPoints(left, baseY - 56, bw, 56, 5, 7301, 0.65);
  drawWashedShape(root, washLib, {
    points: brickPts,
    fill: 0x9c4d3a,
    seed: 7303,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.22,
    shadowAlpha: 0.28,
    hatch: true,
    bottomTaperY: baseY - 4,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      for (let by = baseY - 44; by < baseY - 4; by += 12) {
        g.moveTo(left, by).lineTo(left + bw, by).stroke(tier2Stroke(0x663024, 1.0));
      }
      for (let bx = left + 20; bx < left + bw - 10; bx += 26) {
        g.moveTo(bx, baseY - 56).lineTo(bx, baseY - 44).stroke(tier2Stroke(0x663024, 0.9));
        g.moveTo(bx + 13, baseY - 44).lineTo(bx + 13, baseY - 32).stroke(tier2Stroke(0x663024, 0.9));
      }
    },
  });

  // Warm ochre plaster upper walls with dark espresso half-timbering
  const wallPts = organicRoundedRectPoints(left + 4, wallTop, bw - 8, wallH - 52, 4, 7311, 0.55);
  drawWashedShape(root, washLib, {
    points: wallPts,
    fill: 0xdfbe8c,
    seed: 7317,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.26,
    shadowAlpha: 0.22,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      for (const tx of [left + 4, left + 124, left + 240, left + bw - 16]) {
        g.rect(tx, wallTop, 12, wallH - 52).fill(0x5a3925).stroke(tier2Stroke(0x362013, 1.0));
      }
      g.rect(left + 4, wallTop + 56, bw - 8, 8).fill(0x5a3925);
    },
  });

  const g = new Graphics();
  // Warm arched roastery doorway (centered at x=200)
  const doorX = 166;
  const doorW = 68;
  const doorY = baseY - 106;
  g.roundRect(doorX - 6, doorY - 6, doorW + 12, 110, 8)
    .fill(0x4b2f1d)
    .stroke(tier1Stroke(2.1));
  g.roundRect(doorX, doorY, doorW, 102, 5)
    .fill(0x6b4126)
    .stroke(tier1Stroke(1.8));
  g.moveTo(doorX + doorW / 2, doorY).lineTo(doorX + doorW / 2, doorY + 102).stroke(tier1Stroke(1.6));
  // Glowing upper door glass panes
  g.roundRect(doorX + 7, doorY + 10, 22, 30, 3).fill(0xf7d083).stroke(tier2Stroke(0x3e2514, 1.2));
  g.roundRect(doorX + 39, doorY + 10, 22, 30, 3).fill(0xf7d083).stroke(tier2Stroke(0x3e2514, 1.2));
  // Copper coffee-bean crest plaque above doorway
  g.ellipse(200, wallTop + 26, 20, 14).fill(0xd99b4a).stroke(tier1Stroke(1.8));
  g.ellipse(200, wallTop + 26, 10, 7).fill(0x5b331c);
  g.moveTo(193, wallTop + 25).quadraticCurveTo(200, wallTop + 29, 207, wallTop + 25).stroke({
    width: 1.4,
    color: 0xd99b4a,
  });
  // Brick stoop
  g.roundRect(doorX - 10, baseY - 10, doorW + 20, 14, 3)
    .fill(0xb99d83)
    .stroke(tier1Stroke(1.8));

  // Flanking warm amber cupping-room windows
  for (const wx of [54, 294]) {
    g.roundRect(wx, wallTop + 22, 54, 48, 5).fill(0x4b2f1d).stroke(tier1Stroke(2.0));
    g.roundRect(wx + 5, wallTop + 27, 44, 38, 3).fill(0xf7d282);
    g.moveTo(wx + 27, wallTop + 27).lineTo(wx + 27, wallTop + 65).stroke(tier2Stroke(0x4b2f1d, 1.5));
    g.moveTo(wx + 5, wallTop + 46).lineTo(wx + 49, wallTop + 46).stroke(tier2Stroke(0x4b2f1d, 1.5));
  }

  drawGroundNestingTufts(g, left + bw * 0.5, baseY + 2, bw - 24, 7329, { bladeCount: 7 });
  root.addChild(g);
}

/** Roastery & Cupping Shed (`400×360` logical): Terracotta shingle roof + brick roaster flue in `frontLayer`. */
function buildRoasteryShedRoof(root: Container, washLib: SurfaceWashLibrary): void {
  const roofPts = jitterPolygon([8, 194, 46, 76, 354, 76, 392, 194], 7341, 0.8);
  drawWashedShape(root, washLib, {
    points: roofPts,
    fill: 0xb6593b,
    seed: 7347,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.34,
    shadowAlpha: 0.26,
    hatch: true,
    contourWidth: STROKE_OUTER * 1.1,
    drawClippedDetails: (g) => {
      for (let ry = 96; ry < 192; ry += 18) {
        g.moveTo(10, ry).lineTo(390, ry).stroke(tier2Stroke(0x7c3622, 1.2));
      }
      for (let rx = 44; rx < 360; rx += 26) {
        g.moveTo(rx, 76).lineTo(rx - 10, 194).stroke(tier2Stroke(0x883c26, 0.95));
      }
    },
  });

  // Tall red-brick roaster chimney flue with copper rain cap
  const g = new Graphics();
  g.roundRect(40, 68, 320, 13, 4).fill(0x7a3420).stroke(tier1Stroke(2.0));
  g.roundRect(274, 22, 42, 92, 4).fill(0x9c4d3a).stroke(tier1Stroke(2.1));
  for (let cy = 36; cy < 108; cy += 14) {
    g.moveTo(275, cy).lineTo(315, cy).stroke(tier2Stroke(0x663024, 1.0));
  }
  // Copper chimney flue cap
  g.roundRect(268, 18, 54, 9, 3).fill(0xd9964e).stroke(tier1Stroke(1.9));
  g.roundRect(284, 8, 22, 11, 2).fill(0x7d4c2c).stroke(tier1Stroke(1.6));
  g.poly([276, 10, 295, 2, 314, 10], true).fill(0xe4a85e).stroke(tier1Stroke(1.7));
  // Eave underside shadow strip
  g.roundRect(14, 190, 372, 10, 3).fill({ color: 0x262115, alpha: 0.32 });
  root.addChild(g);
}

// ============================================================================
// 3. INTERIOR FIXTURES (CABIN, WET MILL, GLASSHOUSE, ROASTERY)
// ============================================================================

function buildCabinBed(root: Container, washLib: SurfaceWashLibrary): void {
  const framePts = organicRoundedRectPoints(12, 14, 104, 106, 6, 7401, 0.5);
  drawWashedShape(root, washLib, {
    points: framePts,
    fill: 0x7e4f2d,
    seed: 7403,
    finish: 'rough',
    washAlpha: 0.22,
    highlightAlpha: 0.24,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER,
  });

  const g = new Graphics();
  // Headboard posts
  g.roundRect(10, 8, 14, 24, 4).fill(0x683f22).stroke(tier1Stroke(1.9));
  g.roundRect(104, 8, 14, 24, 4).fill(0x683f22).stroke(tier1Stroke(1.9));
  // Crisp cream sheet & two plump pillows
  g.roundRect(20, 22, 88, 88, 4).fill(0xf4ead5).stroke(tier2Stroke(0xb6a386, 1.2));
  g.roundRect(26, 26, 36, 22, 7).fill(0xfbf5e6).stroke(tier1Stroke(1.6));
  g.roundRect(66, 26, 36, 22, 7).fill(0xfbf5e6).stroke(tier1Stroke(1.6));
  // Warm patchwork highland wool quilt
  g.roundRect(20, 52, 88, 58, 4).fill(0xbd5d3f).stroke(tier1Stroke(1.8));
  g.rect(20, 52, 88, 14).fill(0xd9964e).stroke(tier2Stroke(0x7c4620, 1.1));
  g.rect(20, 82, 88, 14).fill(0x5e7d57).stroke(tier2Stroke(0x364d32, 1.1));
  // Footboard beam
  g.roundRect(10, 108, 108, 12, 3).fill(0x683f22).stroke(tier1Stroke(1.9));
  root.addChild(g);
}

function buildJournalDesk(root: Container, washLib: SurfaceWashLibrary): void {
  const deskPts = organicRoundedRectPoints(10, 22, 108, 56, 5, 7411, 0.45);
  drawWashedShape(root, washLib, {
    points: deskPts,
    fill: 0x99653a,
    seed: 7413,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.28,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      g.moveTo(10, 46).lineTo(118, 46).stroke(tier2Stroke(0x664021, 1.0));
    },
  });

  const g = new Graphics();
  // Sturdy desk legs
  g.rect(16, 76, 10, 14).fill(0x6b4324).stroke(tier1Stroke(1.7));
  g.rect(102, 76, 10, 14).fill(0x6b4324).stroke(tier1Stroke(1.7));
  // Open leather-bound Field Journal on desktop
  g.roundRect(30, 32, 46, 32, 3).fill(0x5c3621).stroke(tier1Stroke(1.7));
  g.roundRect(33, 35, 19, 26, 2).fill(0xf7efd8).stroke(tier2Stroke(0xa89270, 1.0));
  g.roundRect(54, 35, 19, 26, 2).fill(0xf2e7ca).stroke(tier2Stroke(0xa89270, 1.0));
  for (let ly = 41; ly <= 55; ly += 5) {
    g.moveTo(36, ly).lineTo(49, ly).stroke(tier2Stroke(0x6d5640, 0.9));
    g.moveTo(57, ly).lineTo(70, ly).stroke(tier2Stroke(0x6d5640, 0.9));
  }
  // Brass inkwell + quill + coffee mug
  g.circle(86, 42, 6).fill(0x3a322d).stroke(tier1Stroke(1.4));
  g.moveTo(86, 40).lineTo(98, 24).stroke(tier1Stroke(2.2));
  g.circle(98, 58, 7).fill(0xd99b4a).stroke(tier1Stroke(1.6));
  g.circle(98, 58, 4).fill(0x4b2a19);
  root.addChild(g);
}

function buildHearthFireplace(root: Container, washLib: SurfaceWashLibrary, brickTone: number): void {
  const pts = organicRoundedRectPoints(12, 10, 104, 94, 5, 7421, 0.65);
  drawWashedShape(root, washLib, {
    points: pts,
    fill: brickTone,
    seed: 7423,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.24,
    shadowAlpha: 0.28,
    hatch: true,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      for (let sy = 26; sy < 96; sy += 16) {
        g.moveTo(12, sy).lineTo(116, sy).stroke(tier2Stroke(darkenHex(brickTone, 0.65), 1.1));
      }
    },
  });

  const g = new Graphics();
  // Heavy timber mantel shelf
  g.roundRect(6, 36, 116, 12, 3).fill(0x6c4223).stroke(tier1Stroke(1.9));
  // Arched firebox opening
  g.roundRect(32, 54, 64, 48, 12).fill(0x281913).stroke(tier1Stroke(2.0));
  // Crossed birch firewood & glowing ember fire
  g.roundRect(42, 88, 44, 9, 3).fill(0x6f4324).stroke(tier1Stroke(1.4));
  g.ellipse(64, 86, 22, 10).fill({ color: 0xe86b2c, alpha: 0.9 });
  g.poly([48, 86, 56, 66, 64, 78, 72, 62, 80, 86], true).fill(0xf7b64a);
  g.poly([56, 86, 64, 70, 72, 86], true).fill(0xfff1a8);
  // Hearth stone apron
  g.roundRect(14, 98, 100, 11, 3).fill(0xb6ada0).stroke(tier1Stroke(1.8));
  root.addChild(g);
}

function buildPantryShelf(root: Container, washLib: SurfaceWashLibrary): void {
  const pts = organicRoundedRectPoints(12, 14, 104, 88, 5, 7431, 0.5);
  drawWashedShape(root, washLib, {
    points: pts,
    fill: 0x8d5c34,
    seed: 7433,
    finish: 'rough',
    washAlpha: 0.22,
    highlightAlpha: 0.24,
    shadowAlpha: 0.25,
    contourWidth: STROKE_OUTER,
  });

  const g = new Graphics();
  for (const sy of [38, 66, 92]) {
    g.rect(18, sy, 92, 6).fill(0x683f22).stroke(tier2Stroke(0x3a2212, 1.0));
  }
  // Coffee bean glass jars on top shelf
  for (let i = 0; i < 4; i++) {
    const jx = 24 + i * 21;
    g.roundRect(jx, 20, 14, 18, 3).fill(0xd6ede6).stroke(tier1Stroke(1.4));
    g.rect(jx + 2, 26, 10, 10).fill(i % 2 === 0 ? 0x61361e : 0x8d5630);
    g.rect(jx + 1, 18, 12, 4).fill(0xc48a47).stroke(tier2Stroke(0x4b2f17, 1.0));
  }
  // Ceramic carafes & burlap sacks on middle/lower shelves
  g.roundRect(26, 46, 22, 20, 5).fill(0xd8c39e).stroke(tier1Stroke(1.5));
  g.roundRect(54, 46, 22, 20, 5).fill(0xc9b086).stroke(tier1Stroke(1.5));
  g.roundRect(84, 44, 18, 22, 6).fill(0x4e756a).stroke(tier1Stroke(1.5));
  g.roundRect(24, 72, 34, 20, 4).fill(0xba9d70).stroke(tier1Stroke(1.5));
  g.roundRect(66, 72, 34, 20, 4).fill(0xa98c62).stroke(tier1Stroke(1.5));
  root.addChild(g);
}

function buildWelcomeMat(root: Container, washLib: SurfaceWashLibrary): void {
  const pts = organicRoundedRectPoints(8, 16, 48, 32, 4, 7441, 0.5);
  drawWashedShape(root, washLib, {
    points: pts,
    fill: 0xb88c57,
    seed: 7443,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.16,
    shadowAlpha: 0.16,
    contourWidth: STROKE_OUTER * 0.9,
    drawClippedDetails: (g) => {
      g.rect(13, 21, 38, 22).stroke(tier2Stroke(0x6c4a26, 1.4));
      for (let x = 16; x <= 48; x += 6) {
        g.moveTo(x, 22).lineTo(x, 42).stroke(tier2Stroke(0x8e673b, 0.9));
      }
    },
  });
}

function buildWaterTrough(root: Container, washLib: SurfaceWashLibrary, stoneColor: number): void {
  const pts = organicRoundedRectPoints(8, 18, 112, 54, 6, 7451, 0.6);
  drawWashedShape(root, washLib, {
    points: pts,
    fill: stoneColor,
    seed: 7453,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.28,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER,
  });

  const g = new Graphics();
  // Clear highland water basin interior
  g.roundRect(16, 26, 96, 32, 4).fill(0x5293a6).stroke(tier1Stroke(1.7));
  g.roundRect(20, 29, 88, 10, 3).fill({ color: 0x97d3e0, alpha: 0.65 });
  g.moveTo(30, 44).quadraticCurveTo(46, 40, 62, 44).stroke({ width: 1.5, color: 0xdff7fa, alpha: 0.8 });
  g.moveTo(72, 49).quadraticCurveTo(86, 46, 98, 49).stroke({ width: 1.4, color: 0xdff7fa, alpha: 0.7 });
  // Brass spigot pipe
  g.roundRect(58, 10, 12, 18, 3).fill(0xc78f45).stroke(tier1Stroke(1.6));
  g.circle(64, 12, 5).fill(0xe4b85e).stroke(tier2Stroke(0x5a3d14, 1.1));
  root.addChild(g);
}

function buildWaterChannel(root: Container): void {
  const g = new Graphics();
  g.roundRect(4, 18, 120, 28, 4).fill(0x6e6d68).stroke(tier1Stroke(1.8));
  g.roundRect(8, 22, 112, 20, 3).fill(0x4b8799);
  for (let gx = 16; gx <= 112; gx += 16) {
    g.rect(gx, 21, 4, 22).fill(0x595854).stroke(tier2Stroke(0x2b2926, 0.9));
  }
  root.addChild(g);
}

function buildCuppingTable(root: Container, washLib: SurfaceWashLibrary): void {
  const pts = organicRoundedRectPoints(8, 16, 112, 52, 5, 7461, 0.45);
  drawWashedShape(root, washLib, {
    points: pts,
    fill: 0xa87544,
    seed: 7463,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.28,
    shadowAlpha: 0.22,
    contourWidth: STROKE_OUTER,
  });

  const g = new Graphics();
  g.rect(14, 66, 9, 12).fill(0x6d4524).stroke(tier1Stroke(1.6));
  g.rect(105, 66, 9, 12).fill(0x6d4524).stroke(tier1Stroke(1.6));
  // 4 porcelain cupping bowls & brass spoons
  for (let i = 0; i < 4; i++) {
    const bx = 26 + i * 24;
    g.circle(bx, 38, 8).fill(0xf7f2e4).stroke(tier1Stroke(1.5));
    g.circle(bx, 38, 5).fill(i % 2 === 0 ? 0x5c331c : 0x7c4a26);
    g.moveTo(bx + 5, 48).lineTo(bx + 10, 56).stroke({ width: 1.8, color: 0xd9a74e });
  }
  root.addChild(g);
}

function buildAgingCasks(root: Container, washLib: SurfaceWashLibrary): void {
  const g = new Graphics();
  // Timber cradle frame
  g.roundRect(10, 54, 108, 18, 4).fill(0x694223).stroke(tier1Stroke(1.8));
  root.addChild(g);

  for (const bx of [18, 68]) {
    const caskPts = organicRoundedRectPoints(bx, 18, 42, 46, 10, 7471 + bx, 0.5);
    drawWashedShape(root, washLib, {
      points: caskPts,
      fill: 0x9b6637,
      seed: 7477 + bx,
      finish: 'rough',
      washAlpha: 0.24,
      highlightAlpha: 0.26,
      shadowAlpha: 0.26,
      contourWidth: STROKE_OUTER,
      drawClippedDetails: (cg) => {
        cg.rect(bx, 28, 42, 5).fill(0x4a4542);
        cg.rect(bx, 50, 42, 5).fill(0x4a4542);
        cg.moveTo(bx + 14, 18).lineTo(bx + 14, 64).stroke(tier2Stroke(0x5e3a1c, 1.0));
        cg.moveTo(bx + 28, 18).lineTo(bx + 28, 64).stroke(tier2Stroke(0x5e3a1c, 1.0));
      },
    });
  }
}

function buildRibbonWall(root: Container, washLib: SurfaceWashLibrary): void {
  const pts = organicRoundedRectPoints(10, 12, 108, 48, 5, 7481, 0.4);
  drawWashedShape(root, washLib, {
    points: pts,
    fill: 0x734929,
    seed: 7483,
    finish: 'smooth',
    washAlpha: 0.2,
    highlightAlpha: 0.24,
    shadowAlpha: 0.2,
    contourWidth: STROKE_OUTER,
  });

  const g = new Graphics();
  g.roundRect(16, 18, 96, 36, 3).fill(0xefe4cc).stroke(tier2Stroke(0x9a8668, 1.1));
  const ribbons: [number, number][] = [
    [34, 0xe4b243],
    [64, 0xc9523b],
    [94, 0x4b7d64],
  ];
  for (const [rx, color] of ribbons) {
    g.poly([rx - 5, 38, rx - 8, 52, rx - 2, 48], true).fill(color).stroke(tier2Stroke(0x3a2212, 0.9));
    g.poly([rx + 5, 38, rx + 8, 52, rx + 2, 48], true).fill(color).stroke(tier2Stroke(0x3a2212, 0.9));
    g.circle(rx, 33, 9).fill(color).stroke(tier1Stroke(1.5));
    g.circle(rx, 33, 4).fill(0xfaf0cf);
  }
  root.addChild(g);
}

// ============================================================================
// 4. HIGHLAND INGA AGROFORESTRY SHADE TREE (3 GROWTH STAGES + DAPPLED SHADE)
// ============================================================================

function buildIngaSapling(root: Container): void {
  const g = new Graphics();
  // Soft soil collar & nursery stake
  g.ellipse(32, 60, 14, 5).fill({ color: 0x262115, alpha: 0.26 });
  g.roundRect(38, 30, 4, 30, 1.5).fill(0x8e6038).stroke(tier1Stroke(1.5));
  // Slender green sapling stem
  g.moveTo(31, 60).quadraticCurveTo(30, 46, 32, 30).stroke(tier1Stroke(3.2));
  g.moveTo(31, 60).quadraticCurveTo(30, 46, 32, 30).stroke({ width: 1.8, color: 0x748f48 });
  // Feathered pinnate Inga leaflets
  drawLeaf(g, 32, 30, -Math.PI * 0.78, 16, 6, 0x6ca454, true);
  drawLeaf(g, 32, 30, -Math.PI * 0.22, 16, 6, 0x7bb45e, true);
  drawLeaf(g, 32, 24, -Math.PI * 0.5, 15, 6, 0x8ec46b, true);
  drawLeaf(g, 31, 41, -Math.PI * 0.85, 12, 4.5, 0x5c9146, true);
  drawLeaf(g, 32, 40, -Math.PI * 0.15, 12, 4.5, 0x6ca454, true);
  root.addChild(g);
}

function buildIngaYoung(root: Container, washLib: SurfaceWashLibrary): void {
  const g = new Graphics();
  g.ellipse(48, 114, 20, 7).fill({ color: 0x262115, alpha: 0.26 });
  // Forked pale-bark young trunk
  g.poly([43, 114, 46, 74, 51, 74, 54, 114], true).fill(0x886b52).stroke(tier1Stroke(1.9));
  g.moveTo(48, 82).lineTo(34, 62).stroke(tier1Stroke(4.0));
  g.moveTo(48, 82).lineTo(62, 62).stroke(tier1Stroke(4.0));
  g.moveTo(48, 82).lineTo(34, 62).stroke({ width: 2.0, color: 0x997a5e });
  g.moveTo(48, 82).lineTo(62, 62).stroke({ width: 2.0, color: 0x997a5e });
  root.addChild(g);

  const lobes: [number, number, number, number, number][] = [
    [32, 56, 22, 16, 0x4f7f42],
    [64, 56, 22, 16, 0x578c47],
    [48, 42, 28, 20, 0x6fa654],
    [42, 34, 18, 13, 0x87be64],
  ];
  for (let i = 0; i < lobes.length; i++) {
    const [cx, cy, rx, ry, fill] = lobes[i];
    const pts = ruffledFoliageLobePoints(cx, cy, rx, ry, 7501 + i * 17, 10, 0.14);
    drawWashedShape(root, washLib, {
      points: pts,
      fill,
      seed: 7511 + i * 19,
      finish: 'smooth',
      washAlpha: 0.18,
      highlightAlpha: 0.28,
      shadowAlpha: 0.2,
      contourWidth: STROKE_OUTER * 0.95,
    });
  }
  const tuftG = new Graphics();
  drawGroundNestingTufts(tuftG, 48, 114, 28, 7541, { bladeCount: 3 });
  root.addChild(tuftG);
}

/** Mature Highland Inga Trunk (`192×224` logical, `entityLayer`) — flared roots + spreading fork. */
function buildIngaMatureTrunk(root: Container, washLib: SurfaceWashLibrary): void {
  const trunkPts = jitterPolygon(
    [
      78, 208,
      86, 178,
      88, 136,
      62, 102,
      72, 96,
      94, 122,
      100, 122,
      122, 96,
      132, 102,
      106, 136,
      108, 178,
      118, 208,
      104, 204,
      96, 210,
      88, 204,
    ],
    7601,
    0.7
  );
  drawWashedShape(root, washLib, {
    points: trunkPts,
    fill: 0x8b6c52,
    seed: 7607,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.26,
    shadowAlpha: 0.3,
    hatch: true,
    bottomTaperY: 204,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      g.moveTo(92, 138).lineTo(90, 198).stroke(tier2Stroke(0x57402e, 1.2));
      g.moveTo(101, 144).lineTo(104, 200).stroke(tier2Stroke(0x57402e, 1.1));
    },
  });
  const tuftG = new Graphics();
  drawGroundNestingTufts(tuftG, 96, 206, 46, 7619, { bladeCount: 5 });
  root.addChild(tuftG);
}

/** Mature Highland Inga Umbrella Canopy (`192×224` logical, `frontLayer`) — airy feathery crown. */
function buildIngaMatureCanopy(root: Container, washLib: SurfaceWashLibrary): void {
  // Deep cool under-canopy tier
  const backLobes: [number, number, number, number][] = [
    [54, 104, 40, 26],
    [138, 104, 40, 26],
    [96, 114, 52, 26],
  ];
  for (let i = 0; i < backLobes.length; i++) {
    const [cx, cy, rx, ry] = backLobes[i];
    drawWashedShape(root, washLib, {
      points: ruffledFoliageLobePoints(cx, cy, rx, ry, 7631 + i * 11, 14, 0.14),
      fill: 0x3b673c,
      seed: 7635 + i * 13,
      finish: 'smooth',
      washAlpha: 0.22,
      highlightAlpha: 0.1,
      shadowAlpha: 0.26,
      contourWidth: STROKE_OUTER,
    });
  }

  // Mid-tone umbrella foliage tier
  const midLobes: [number, number, number, number][] = [
    [46, 84, 38, 25],
    [146, 84, 38, 25],
    [96, 82, 54, 30],
    [68, 60, 38, 24],
    [124, 60, 38, 24],
  ];
  for (let i = 0; i < midLobes.length; i++) {
    const [cx, cy, rx, ry] = midLobes[i];
    drawWashedShape(root, washLib, {
      points: ruffledFoliageLobePoints(cx, cy, rx, ry, 7651 + i * 17, 14, 0.14),
      fill: i % 2 === 0 ? 0x568e49 : 0x629b50,
      seed: 7657 + i * 19,
      finish: 'smooth',
      washAlpha: 0.2,
      highlightAlpha: 0.24,
      shadowAlpha: 0.18,
      contourWidth: STROKE_OUTER * 0.96,
    });
  }

  // Sunlit top-left crown & feathery Highland Inga blossom tufts
  const topLobes: [number, number, number, number][] = [
    [82, 46, 36, 22],
    [114, 48, 30, 19],
    [60, 66, 26, 17],
  ];
  for (let i = 0; i < topLobes.length; i++) {
    const [cx, cy, rx, ry] = topLobes[i];
    drawWashedShape(root, washLib, {
      points: ruffledFoliageLobePoints(cx, cy, rx, ry, 7681 + i * 13, 12, 0.13),
      fill: 0x82b95f,
      seed: 7687 + i * 11,
      finish: 'smooth',
      washAlpha: 0.16,
      highlightAlpha: 0.34,
      shadowAlpha: 0.1,
      contourWidth: STROKE_INNER * 1.35,
      contourColor: 0x3a6434,
    });
  }

  const detG = new Graphics();
  drawTaperingCreaseArc(detG, 70, 56, 22, 0.3, 2.2, 0x386132, 1.5);
  drawTaperingCreaseArc(detG, 118, 62, 24, 0.4, 2.1, 0x386132, 1.5);
  drawTaperingCreaseArc(detG, 94, 86, 28, 0.2, 2.4, 0x2e522b, 1.6);
  // Subtle creamy-white Inga puff blossoms
  for (const [bx, by] of [
    [66, 52],
    [104, 44],
    [132, 70],
    [54, 78],
  ]) {
    detG.circle(bx, by, 3.5).fill({ color: 0xf7f2d4, alpha: 0.85 });
  }
  root.addChild(detG);
}

/** Soft 3×3 dappled shade shadow (`192×192` logical) rendered on ground beneath mature Inga trees. */
function buildDappledShade3x3(root: Container): void {
  const g = new Graphics();
  const rng = createSeededRng(7703);

  // Broad cool olive-indigo canopy shadow pool spanning the 3×3 tile ring
  const outerPts = organicEllipsePoints(96, 98, 88, 78, 7711, 24, 0.08);
  g.poly(outerPts, true).fill({ color: 0x21362b, alpha: 0.17 });

  const midPts = organicEllipsePoints(96, 96, 72, 62, 7717, 20, 0.09);
  g.poly(midPts, true).fill({ color: 0x1d3126, alpha: 0.13 });

  // Soft painterly leaf-shadow dapples + sunlit flecks around the 8 surrounding tiles
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 + rng() * 0.25;
    const dist = 30 + rng() * 48;
    const dx = 96 + Math.cos(angle) * dist;
    const dy = 96 + Math.sin(angle) * dist * 0.88;
    const rx = 10 + rng() * 12;
    const ry = 7 + rng() * 9;
    g.ellipse(dx, dy, rx, ry).fill({ color: 0x1f3528, alpha: 0.12 });
  }
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + rng() * 0.4;
    const dist = 24 + rng() * 52;
    const dx = 96 + Math.cos(angle) * dist;
    const dy = 96 + Math.sin(angle) * dist * 0.86;
    g.ellipse(dx, dy, 5 + rng() * 6, 3.5 + rng() * 4).fill({
      color: 0xf4ebb5,
      alpha: 0.14,
    });
  }

  root.addChild(g);
}

// ============================================================================
// CATEGORY COMPILER ENTRYPOINT
// ============================================================================

export function compileEstateBuildingsCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): EstateBuildingsTextures {
  const bake = (w: number, h: number, draw: (root: Container) => void): Texture => {
    const root = new Container();
    draw(root);
    return bakeCraftContainer(renderer, root, w, h);
  };

  return {
    blueprint_pad_6x5: bake(6 * 64, 5 * 64, (r) => buildBlueprintPad(r, washLib, 6, 5, 7001)),
    blueprint_pad_7x5: bake(7 * 64, 5 * 64, (r) => buildBlueprintPad(r, washLib, 7, 5, 7011)),
    construction_frame_6x5: bake(6 * 64, 5 * 64, (r) =>
      buildConstructionFrame(r, washLib, 6, 5, 7021)
    ),
    construction_frame_7x5: bake(7 * 64, 5 * 64, (r) =>
      buildConstructionFrame(r, washLib, 7, 5, 7031)
    ),

    wet_mill_barn_base: bake(400, 360, (r) => buildWetMillBarnBase(r, washLib)),
    wet_mill_barn_roof: bake(400, 360, (r) => buildWetMillBarnRoof(r, washLib)),
    glasshouse_ext_base: bake(464, 360, (r) => buildGlasshouseExtBase(r, washLib)),
    glasshouse_ext_roof: bake(464, 360, (r) => buildGlasshouseExtRoof(r, washLib)),
    roastery_shed_base: bake(400, 360, (r) => buildRoasteryShedBase(r, washLib)),
    roastery_shed_roof: bake(400, 360, (r) => buildRoasteryShedRoof(r, washLib)),

    cabin_bed: bake(128, 128, (r) => buildCabinBed(r, washLib)),
    journal_desk: bake(128, 96, (r) => buildJournalDesk(r, washLib)),
    hearth_fireplace: bake(128, 112, (r) => buildHearthFireplace(r, washLib, 0x8e867c)),
    pantry_shelf: bake(128, 112, (r) => buildPantryShelf(r, washLib)),
    welcome_mat: bake(64, 64, (r) => buildWelcomeMat(r, washLib)),
    water_basin: bake(128, 84, (r) => buildWaterTrough(r, washLib, 0x8a8984)),
    water_channel: bake(128, 64, (r) => buildWaterChannel(r)),
    stone_water_trough: bake(128, 84, (r) => buildWaterTrough(r, washLib, 0xc7bea9)),
    roastery_hearth: bake(128, 116, (r) => buildHearthFireplace(r, washLib, 0x9c4d3a)),
    station_pad_cupping: bake(128, 84, (r) => buildCuppingTable(r, washLib)),
    station_pad_casks: bake(128, 84, (r) => buildAgingCasks(r, washLib)),
    ribbon_wall: bake(128, 72, (r) => buildRibbonWall(r, washLib)),

    inga_sapling: bake(64, 72, (r) => buildIngaSapling(r)),
    inga_young: bake(96, 128, (r) => buildIngaYoung(r, washLib)),
    inga_mature_trunk: bake(du(48), du(56), (r) => buildIngaMatureTrunk(r, washLib)),
    inga_mature_canopy: bake(du(48), du(56), (r) => buildIngaMatureCanopy(r, washLib)),
    dappled_shade_3x3: bake(192, 192, (r) => buildDappledShade3x3(r)),
  };
}
