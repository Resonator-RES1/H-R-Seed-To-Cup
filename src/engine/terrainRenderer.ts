/**
 * Organic Terrain Renderer & Connected Dynamic Ground Sync (PixiJS v8).
 * - Layer 1 (`backLayer`): Continuous 2D world-space value-noise meadow & dirt wash
 *   (zero checkerboard stamps), extended northern headroom bleed for tall Cabin/Trees,
 *   seeded-jitter footpaths & riverbanks with directional transition skirts, connected
 *   retaining terrace stone walls, wooden stairs, animated water, and footbridge.
 * - Layer 2 (`groundSurfaceLayer` inside `terrainLayer`): 4-bit cardinal connected
 *   tilled soil beds (dry/wet), soft wet-to-dry moisture bleed halos, 4-bit connected
 *   stone paths, and exposed-edge grass transition skirts—flattened via `cacheAsTexture(true)`
 *   and invalidated via `updateCacheTexture()` strictly on tile/path mutation.
 */

import { Container, Graphics, Rectangle, Renderer, Sprite, Texture, TilingSprite } from 'pixi.js';
import type { WorldMapConfig } from '../data/maps/worldMapTypes';
import { buildConnectedTilePoints } from './art/primitives';
import {
  BIT_E,
  BIT_N,
  BIT_S,
  BIT_W,
  CORNER_NE,
  CORNER_NW,
  CORNER_SE,
  CORNER_SW,
  CardinalDir,
  CardinalMask,
  InnerCornerDir,
  computeCardinalMask,
  computeInnerCornerMask,
  hasInnerCorner,
  isEdgeExposed,
} from './art/scaleBudget';
import {
  TILE_SIZE,
  WORLD_SPRITE_SCALE,
  seededJitter,
  tileHash,
  tileHashFloat,
} from './coords';
import { fbm2D, hashSeed } from './prng';
import { getRiverBankX, sampleRiverSpan } from './art/riverSpline';
import {
  SpriteRegistry,
  getConnectedSoilTexture,
  getConnectedStonePathInnerCorner,
  getConnectedStonePathTexture,
  getConnectedWetSoilOverlay,
  getEdgeGrassSkirt,
} from './spriteRegistry';
import { PALETTE, PlacedObject, TileData, du } from './worldConfig';

/** Top meadow bleed above y = 0 so 70 du Cabin roof & 56 du northern pines never clip against void. */
export const WORLD_TOP_BLEED_PX = 144;

function mixColor(a: number, b: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (
    (Math.round(ar + (br - ar) * c) << 16) |
    (Math.round(ag + (bg - ag) * c) << 8) |
    Math.round(ab + (bb - ab) * c)
  );
}

/**
 * Generates a closed polygon for a rectangular world region whose boundary
 * wobbles organically via deterministic seeded jitter (eliminates rigid capsule/pill edges).
 */
function buildJitteredRectPoly(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step: number,
  amp: number,
  seed: number
): number[] {
  const pts: number[] = [];
  let idx = 0;

  for (let x = x0; x <= x1; x += step) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x, y0 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed));
  }
  for (let y = y0 + step; y <= y1; y += step) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x1 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed + 17), y);
  }
  for (let x = x1 - step; x >= x0; x -= step) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x, y1 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed + 37));
  }
  for (let y = y1 - step; y >= y0 + step; y -= step) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x0 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed + 59), y);
  }

  return pts;
}

/** Draws a tiny overlapping grass tuft to organically break path & riverbank seams. */
function drawSeamGrassTuft(g: Graphics, x: number, y: number, scale = 1, color = 0x5d7a37): void {
  g.moveTo(x, y)
    .lineTo(x - 4.5 * scale, y - 8 * scale)
    .moveTo(x, y)
    .lineTo(x + 0.6 * scale, y - 10 * scale)
    .moveTo(x, y)
    .lineTo(x + 5 * scale, y - 7 * scale)
    .stroke({ width: 1.5, color, cap: 'round' });
}

/** Draws a tiny 3-leaf clover sprig for natural highland meadow texture. */
function drawCloverSprig(g: Graphics, x: number, y: number): void {
  g.circle(x - 2.6, y - 1, 2.2).fill({ color: 0x6f8f43, alpha: 0.72 });
  g.circle(x + 2.6, y - 1, 2.2).fill({ color: 0x6f8f43, alpha: 0.72 });
  g.circle(x, y - 3.6, 2.2).fill({ color: 0x7da04e, alpha: 0.78 });
}

/** Draws a smooth open quadratic curve through sampled polyline points (eliminates polyline kinks). */
function traceSmoothCurve(g: Graphics, pts: Array<{ x: number; y: number }>, moveToFirst = true): void {
  if (pts.length === 0) return;
  if (moveToFirst) g.moveTo(pts[0].x, pts[0].y);
  else g.lineTo(pts[0].x, pts[0].y);
  if (pts.length === 1) return;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last.x, last.y);
}

/**
 * Draws a continuous horizontal mossy highland stone retaining wall spanning [startTx..endTx]
 * with zero tile-boundary mortar seams, chunkier staggered fieldstones, deeper scalloped moss
 * overhang, cool-umber South shadow skirt, and finished rounded end-cap stones on both ends.
 */
function drawContinuousMossyTerraceWall(
  g: Graphics,
  startTx: number,
  endTx: number,
  wallY: number
): void {
  const xStart = startTx * TILE_SIZE;
  const xEnd = (endTx + 1) * TILE_SIZE;
  const runW = xEnd - xStart;
  const topY = wallY * TILE_SIZE + 8;
  const botY = wallY * TILE_SIZE + TILE_SIZE + 2;
  const wallH = botY - topY; // ~58px retaining face
  const seed = tileHash(startTx, endTx, 701);

  // 1. Continuous 3-5 du cool-umber South drop shadow skirt grounding the terrace wall
  g.roundRect(xStart + 2, botY - 4, runW - 2, 18, 6).fill({ color: 0x2a2417, alpha: 0.28 });
  g.roundRect(xStart + 4, botY - 2, runW - 6, 11, 5).fill({ color: 0x211b10, alpha: 0.22 });

  // 2. Deep cool-warm mortar core backing across the entire run (zero vertical tile seams)
  g.roundRect(xStart + 1, topY + 2, runW - 2, wallH - 2, 10)
    .fill(0x524c44)
    .stroke({ width: 2.2, color: PALETTE.espressoInk, join: 'round' });

  // 3. Staggered chunkier mossy highland fieldstones spanning smoothly across 64px tile joints
  const stonePalette = [0x8b867d, 0x9b958b, 0x7e7a72, 0xa39c90, 0x858077];
  const courseHeights = [19, 19, 18]; // 3 substantial courses totaling 56px
  const quoinW = 24; // finished corner/end-cap stone width on both run terminators

  let cy = topY + 3;
  for (let row = 0; row < courseHeights.length; row++) {
    const ch = courseHeights[row];
    const rowTop = cy;
    const isBottom = row === courseHeights.length - 1;
    cy += ch;

    // Left & right finished rounded corner/end-cap quoin stones
    const drawStone = (
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      col: number,
      roundL: number,
      roundR: number,
      stoneIdx: number
    ) => {
      const r = Math.min(7, sw * 0.25, sh * 0.36);
      const pts = [
        sx + (roundL ? r : 2.5),
        sy,
        sx + sw - (roundR ? r : 2.5),
        sy,
        sx + sw,
        sy + (roundR ? r : 3.2),
        sx + sw,
        sy + sh - (roundR ? r : 3.2),
        sx + sw - (roundR ? r : 2.5),
        sy + sh,
        sx + (roundL ? r : 2.5),
        sy + sh,
        sx,
        sy + sh - (roundL ? r : 3.2),
        sx,
        sy + (roundL ? r : 3.2),
      ];
      g.poly(pts, true)
        .fill(col)
        .stroke({ width: 1.65, color: isBottom ? 0x3b342b : 0x453e35, join: 'round', alpha: 0.88 });

      // Top-left warm sunlit bevel highlight (consistent global top-left light source)
      g.moveTo(sx + 3.5, sy + sh * 0.58)
        .lineTo(sx + 3.5, sy + 3.5)
        .lineTo(sx + sw - 5, sy + 3.5)
        .stroke({ width: 2.0, color: 0xcbc4b6, alpha: 0.56, cap: 'round', join: 'round' });

      // Soft bottom-right cool-tinted shade bevel
      g.moveTo(sx + 4, sy + sh - 2.6)
        .lineTo(sx + sw - 3, sy + sh - 2.6)
        .lineTo(sx + sw - 3, sy + 5)
        .stroke({ width: 2.0, color: 0x4e4a45, alpha: 0.44, cap: 'round', join: 'round' });

      // Occasional lichen/mineral speck or hairline weather crack
      const h = tileHash(stoneIdx, row, seed);
      if (h % 3 === 0 && sw > 26) {
        g.ellipse(sx + sw * 0.66, sy + sh * 0.52, 4.2, 2.2).fill({ color: 0x738e4a, alpha: 0.42 });
      }
      if (h % 5 === 1 && sw > 30) {
        g.moveTo(sx + sw * 0.34, sy + 5)
          .lineTo(sx + sw * 0.38, sy + sh * 0.62)
          .stroke({ width: 1.0, color: 0x454039, alpha: 0.55 });
      }
    };

    // Draw finished left & right end-cap stones first (alternating width slightly for natural quoining)
    const capWL = quoinW + (row % 2 === 1 ? 7 : 0);
    const capWR = quoinW + (row % 2 === 0 ? 7 : 0);
    const leftCol = stonePalette[tileHash(startTx, row, 109) % stonePalette.length];
    const rightCol = stonePalette[tileHash(endTx, row, 211) % stonePalette.length];

    if (runW <= capWL + capWR + 6) {
      drawStone(xStart + 2, rowTop + 1, runW - 4, ch - 2, leftCol, 1, 1, startTx + row);
      continue;
    }

    drawStone(xStart + 2, rowTop + 1, capWL - 3, ch - 2, leftCol, 1, 0, startTx * 13 + row);
    drawStone(xEnd - capWR + 1, rowTop + 1, capWR - 3, ch - 2, rightCol, 0, 1, endTx * 17 + row);

    // Fill interior run seamlessly across tile joints with varied chunky fieldstones (30–50px wide)
    let px = xStart + capWL + 1;
    const innerRight = xEnd - capWR - 1;
    let sIdx = 0;
    while (px < innerRight) {
      const remaining = innerRight - px;
      const hash = tileHash(sIdx + startTx * 7, row, seed + 31);
      let sw = 30 + (hash % 21);
      if (remaining < 46) sw = remaining;
      else if (remaining - sw < 22) sw = Math.floor(remaining * 0.52);

      const col = stonePalette[hash % stonePalette.length];
      drawStone(px, rowTop + 1, Math.max(12, sw - 2.2), ch - 2, col, 0, 0, hash);
      px += sw;
      sIdx++;
    }
  }

  // 4. Deeper scalloped mossy highland turf overhang draping organically over the top coping edge
  // Wraps slightly around both finished ends so terminators never look abruptly chopped.
  const mossTopPts: number[] = [];
  const mossBotPts: number[] = [];
  const overhangL = xStart - 2;
  const overhangR = xEnd + 2;
  const step = 16;
  const steps = Math.max(2, Math.round((overhangR - overhangL) / step));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mx = overhangL + t * (overhangR - overhangL);
    const waveTop = Math.sin(t * steps * 0.9 + seed * 0.01) * 1.8 + seededJitter(i, 1.5, seed + 51);
    const isEnd = i === 0 || i === steps;
    const endCurve = isEnd ? 4 : 0;
    mossTopPts.push(mx, topY - 4 + waveTop + endCurve);

    const lobe = (i % 2 === 0 ? 13 : 8.5) + seededJitter(i, 3.2, seed + 83);
    const endWrap = isEnd ? 7 : 0;
    mossBotPts.unshift(mx, topY + lobe + endWrap);
  }

  // Soft dark shadow beneath the overhanging moss drape
  const shadowBotPts = mossBotPts.map((v, idx) => (idx % 2 === 1 ? v + 3.8 : v));
  g.poly([...mossTopPts, ...shadowBotPts], true).fill({ color: 0x2a2417, alpha: 0.34 });

  // Main lush moss turf body
  g.poly([...mossTopPts, ...mossBotPts], true)
    .fill(0x5e8238)
    .stroke({ width: 1.9, color: 0x31451d, join: 'round' });

  // Sunlit top-left moss ridge cushion highlights
  for (let i = 0; i < steps; i++) {
    const mx = overhangL + (i + 0.5) * ((overhangR - overhangL) / steps);
    const h = tileHash(i, startTx, seed + 131);
    const rX = 7 + (h % 5);
    const rY = 4 + (h % 3);
    g.ellipse(mx, topY + 1 + (h % 4), rX, rY).fill({
      color: i % 2 === 0 ? 0x86ab54 : 0x719744,
      alpha: 0.72,
    });
    if (h % 4 === 0) {
      // Tiny draping moss tendril hanging down mortar gap
      g.ellipse(mx, topY + 14 + (h % 6), 2.8, 5.0).fill({ color: 0x4f712f, alpha: 0.85 });
    }
  }

  // Tiny grounded meadow grass tufts softening wall base seam along bottom
  for (let gx = xStart + 18; gx < xEnd - 12; gx += 36) {
    const h = tileHash(Math.floor(gx), wallY, 449);
    if (h % 3 !== 1) {
      drawSeamGrassTuft(g, gx + (h % 8) - 4, botY + 2, 0.85, 0x4f6d30);
    }
  }
}

/** Draws a single organically faceted highland boulder with top-left catchlight & optional moss cap. */
function drawFacetedWaterfallBoulder(
  g: Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotRad: number,
  fillCol: number,
  seed: number,
  mossStyle: 'none' | 'cap' | 'shoulder'
): void {
  const verts = 9;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const pts: number[] = [];

  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * Math.PI * 2;
    const j = seededJitter(i, 0.16, seed);
    // Flatten underside slightly so rock sits heavily into wet bank
    const flatBot = Math.sin(a) > 0.35 ? 0.86 : 1.0;
    const lx = Math.cos(a) * rx * (1 + j);
    const ly = Math.sin(a) * ry * flatBot * (1 + seededJitter(i + 23, 0.14, seed));
    pts.push(cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR);
  }

  // Wet base contact shadow beneath boulder
  const shPts = pts.map((v, idx) => (idx % 2 === 0 ? v + 2.2 : v + 3.0));
  g.poly(shPts, true).fill({ color: 0x1d374c, alpha: 0.34 });

  // Main granite body with espresso contour
  g.poly(pts, true)
    .fill(fillCol)
    .stroke({ width: 1.75, color: PALETTE.espressoInk, join: 'round' });

  // Top-left sunlit stone facet highlight
  const hiPts: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.92 + (i / 4) * Math.PI * 0.92;
    const lx = Math.cos(a) * rx * 0.68 - rx * 0.12;
    const ly = Math.sin(a) * ry * 0.56 - ry * 0.14;
    hiPts.push(cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR);
  }
  g.poly(hiPts, true).fill({ color: 0xb7b2a6, alpha: 0.42 });

  // Cool lower-right damp stone shade band
  const shadePts: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.05 + (i / 4) * Math.PI * 0.82;
    const lx = Math.cos(a) * rx * 0.72 + rx * 0.08;
    const ly = Math.sin(a) * ry * 0.62 + ry * 0.12;
    shadePts.push(cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR);
  }
  g.poly(shadePts, true).fill({ color: 0x3b444b, alpha: 0.32 });

  if (mossStyle !== 'none') {
    const mOffX = mossStyle === 'shoulder' ? -rx * 0.18 : -rx * 0.06;
    const mOffY = -ry * 0.36;
    const mRx = mossStyle === 'cap' ? rx * 0.72 : rx * 0.54;
    const mRy = mossStyle === 'cap' ? ry * 0.46 : ry * 0.38;
    g.ellipse(cx + mOffX, cy + mOffY, mRx, mRy).fill({ color: 0x62853a, alpha: 0.9 });
    g.ellipse(cx + mOffX - 2, cy + mOffY - 1.5, mRx * 0.58, mRy * 0.52).fill({
      color: 0x88ad56,
      alpha: 0.74,
    });
  }
}

/**
 * Draws asymmetric, staggered mossy highland boulder clusters flanking both sides of the
 * terrace waterfall drop—anchored strictly to the shared `sampleRiverSpan` river spline.
 */
function drawWaterfallBankLedges(g: Graphics, wfTop: number): void {
  const spanTop = sampleRiverSpan(wfTop + 2);
  const spanUpper = sampleRiverSpan(wfTop + 18);
  const spanMid = sampleRiverSpan(wfTop + 36);
  const spanLow = sampleRiverSpan(wfTop + 52);
  const spanBot = sampleRiverSpan(wfTop + 64);

  // Deeper-blue vertical current basin shadow directly beneath the cascade crest
  g.poly(
    [
      spanTop.leftInner + 2,
      wfTop + 2,
      spanTop.rightInner - 2,
      wfTop + 2,
      spanBot.rightInner - 2,
      wfTop + 72,
      spanBot.leftInner + 2,
      wfTop + 72,
    ],
    true
  ).fill({ color: 0x295f86, alpha: 0.72 });

  // Plunge-pool cool depth halo below waterfall foam apron
  g.ellipse(spanBot.centerX, wfTop + 66, spanBot.width * 0.56, 20).fill({
    color: 0x225175,
    alpha: 0.36,
  });

  // WEST BANK: Broad mossy shelf rock at crest + recessed wet mid-rib + sprawling lower river boulders
  drawFacetedWaterfallBoulder(g, spanTop.leftInner - 14, wfTop + 10, 12.5, 9.5, -0.18, 0x888378, 9101, 'cap');
  drawFacetedWaterfallBoulder(g, spanUpper.leftInner - 5, wfTop + 18, 17.5, 13.5, 0.12, 0x77736a, 9109, 'cap');
  drawFacetedWaterfallBoulder(g, spanMid.leftInner - 2, wfTop + 38, 10.5, 9.0, -0.26, 0x64615b, 9117, 'none');
  drawFacetedWaterfallBoulder(g, spanMid.leftInner - 13, wfTop + 44, 11.0, 8.2, 0.22, 0x827d73, 9125, 'shoulder');
  drawFacetedWaterfallBoulder(g, spanBot.leftInner - 6, wfTop + 60, 15.0, 10.0, -0.1, 0x89847a, 9133, 'shoulder');
  drawFacetedWaterfallBoulder(g, spanBot.leftInner + 6, wfTop + 67, 6.2, 4.4, 0.25, 0x76726a, 9141, 'none');

  // EAST BANK: Distinct non-mirrored staggered outcrop—high twin capstones, jutting mid granite slab, low cobble cluster
  drawFacetedWaterfallBoulder(g, spanTop.rightInner + 7, wfTop + 8, 11.5, 8.8, 0.24, 0x837e74, 9203, 'cap');
  drawFacetedWaterfallBoulder(g, spanUpper.rightInner + 14, wfTop + 22, 13.0, 10.2, -0.16, 0x7b766d, 9211, 'shoulder');
  drawFacetedWaterfallBoulder(g, spanMid.rightInner + 3, wfTop + 30, 15.5, 12.2, 0.18, 0x6b6760, 9219, 'shoulder');
  drawFacetedWaterfallBoulder(g, spanLow.rightInner + 5, wfTop + 49, 12.2, 9.2, -0.22, 0x767269, 9227, 'none');
  drawFacetedWaterfallBoulder(g, spanBot.rightInner + 11, wfTop + 61, 11.2, 7.6, 0.14, 0x8b867c, 9235, 'cap');
  drawFacetedWaterfallBoulder(g, spanBot.rightInner - 3, wfTop + 64, 7.2, 5.2, -0.2, 0x706c64, 9243, 'none');
}

/**
 * Builds Layer 1 (`backLayer`) static organic landscape for ANY `WorldMapConfig`
 * (`hillside_farm` or `highland_town`) and flattens all static ground geometry into a single
 * PixiJS `RenderTexture` baked at **`resolution: 1`** so even the 48×36 village (`3136×2512`)
 * stays safely below Android/mobile WebGL's `4096×4096` texture cap (1 draw call at runtime).
 * Returns `bakedBackTexture` so `WorldStage` can explicitly `.destroy(true)` it on map swap.
 */
/**
 * Builds a dedicated interior room (`cabin_interior`, `wet_mill_interior`,
 * `glasshouse_interior`, `roastery_interior`) into ONE Android-safe `resolution: 1`
 * RenderTexture with timber/stone walls, floor planks/flagstones, drainage grates,
 * Phase 8A-2 station pad outlines, and Glasshouse stone-curbed raised bed frames.
 */
function buildInteriorBackLayer(
  renderer: Renderer,
  backLayer: Container,
  waterAnimLayer: Graphics,
  map: WorldMapConfig
): { bakedBackTexture: Texture } {
  const worldW = map.cols * TILE_SIZE;
  const worldH = map.rows * TILE_SIZE;
  const g = new Graphics();

  const floorKind = map.interiorFloor ?? 'wood';
  const wallBg =
    floorKind === 'glasshouse_stone'
      ? 0x3b5848
      : floorKind === 'flagstone'
        ? 0x4b4a47
        : 0x5c3c24;

  // Base perimeter masonry/timber enclosure
  g.rect(0, 0, worldW, worldH).fill(wallBg);

  // Inner room floor bounds (cols 1..cols-2, rows 1..rows-2)
  const fx = TILE_SIZE;
  const fy = TILE_SIZE;
  const fw = (map.cols - 2) * TILE_SIZE;
  const fh = (map.rows - 2) * TILE_SIZE;

  if (floorKind === 'wood') {
    g.rect(fx, fy, fw, fh).fill(0xc4945e);
    for (let y = fy; y < fy + fh; y += 16) {
      const shade = ((y / 16) % 2 === 0 ? 0xc99a64 : 0xbd8d56);
      g.rect(fx, y, fw, 15).fill(shade);
      g.moveTo(fx, y).lineTo(fx + fw, y).stroke({ width: 1.2, color: 0x7c532e, alpha: 0.7 });
      for (let x = fx + 48 + ((y * 7) % 64); x < fx + fw - 24; x += 118) {
        g.moveTo(x, y).lineTo(x, y + 16).stroke({ width: 1.0, color: 0x7c532e, alpha: 0.55 });
      }
    }
    // Cozy woven highland hearth rug in the center of the Cabin
    if (map.id === 'cabin_interior') {
      const rx = 4 * TILE_SIZE + 12;
      const ry = 4 * TILE_SIZE + 6;
      const rw = 4 * TILE_SIZE - 24;
      const rh = 2 * TILE_SIZE + 20;
      g.roundRect(rx, ry, rw, rh, 8)
        .fill(0xb95f41)
        .stroke({ width: 2.0, color: PALETTE.espressoInk });
      g.roundRect(rx + 10, ry + 10, rw - 20, rh - 20, 4)
        .fill(0xdfbe8c)
        .stroke({ width: 1.4, color: 0x744028 });
      g.roundRect(rx + 22, ry + 20, rw - 44, rh - 40, 3)
        .fill(0x5e7d57)
        .stroke({ width: 1.2, color: 0x3b5235 });
    }
  } else if (floorKind === 'flagstone') {
    g.rect(fx, fy, fw, fh).fill(0x9b9992);
    const stones = [0xa8a59d, 0x99968e, 0xb1aea6, 0x8f8c84];
    for (let sy = fy; sy < fy + fh; sy += 32) {
      let sx = fx + ((sy / 32) % 2) * 20;
      let idx = 0;
      while (sx < fx + fw) {
        const sw = Math.min(44 + ((idx * 17 + sy) % 24), fx + fw - sx);
        if (sw < 10) break;
        g.roundRect(sx + 1, sy + 1, sw - 2, 30, 3)
          .fill(stones[(idx + sy) % stones.length])
          .stroke({ width: 1.1, color: 0x62605b, alpha: 0.72 });
        sx += sw;
        idx++;
      }
    }
    // Recessed Wet Mill floor drainage channels
    g.rect(fx + 16, fy + 3 * TILE_SIZE + 24, fw - 32, 16)
      .fill(0x5c6061)
      .stroke({ width: 1.4, color: 0x3a3d3e });
    for (let gx = fx + 24; gx < fx + fw - 24; gx += 18) {
      g.rect(gx, fy + 3 * TILE_SIZE + 26, 4, 12).fill(0x3a3d3e);
    }
  } else {
    // Glasshouse sunlit limestone walkways
    g.rect(fx, fy, fw, fh).fill(0xd9d2c0);
    for (let sy = fy; sy < fy + fh; sy += 32) {
      for (let sx = fx; sx < fx + fw; sx += 32) {
        const tint = ((sx + sy) / 32) % 2 === 0 ? 0xe0d9c8 : 0xd3ccb9;
        g.roundRect(sx + 1, sy + 1, 30, 30, 2)
          .fill(tint)
          .stroke({ width: 1.0, color: 0xa89f8b, alpha: 0.65 });
      }
    }

    // 4 Stone-curbed raised soil beds (`map.interiorBedRects`)
    for (const bed of map.interiorBedRects ?? []) {
      const bx = bed.minTx * TILE_SIZE;
      const by = bed.minTy * TILE_SIZE;
      const bw = (bed.maxTx - bed.minTx + 1) * TILE_SIZE;
      const bh = (bed.maxTy - bed.minTy + 1) * TILE_SIZE;
      // Soft drop shadow around stone planter curb
      g.roundRect(bx - 5, by - 3, bw + 10, bh + 12, 8).fill({ color: 0x262115, alpha: 0.22 });
      // Warm highland limestone planter curb
      g.roundRect(bx - 6, by - 6, bw + 12, bh + 12, 7)
        .fill(0xc4b9a1)
        .stroke({ width: 2.0, color: PALETTE.espressoInk });
      // Rich dark-compost raised planter soil bed interior
      g.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 4)
        .fill(0x886442)
        .stroke({ width: 1.4, color: 0x5c3e25 });
    }
  }

  // Interior walls: north paneled wall (row 0) + sunlit windows + wainscoting
  const northWallColor =
    floorKind === 'glasshouse_stone'
      ? 0xbce3da
      : floorKind === 'flagstone'
        ? 0x79766f
        : 0x8f623d;
  g.rect(0, 0, worldW, TILE_SIZE).fill(northWallColor);
  g.rect(0, TILE_SIZE - 14, worldW, 14)
    .fill(floorKind === 'glasshouse_stone' ? 0x4b6e58 : 0x5e3c23)
    .stroke({ width: 1.8, color: PALETTE.espressoInk });

  if (floorKind === 'glasshouse_stone') {
    // Glasshouse continuous conservatory glass panes & sage timber mullions along perimeter
    for (let x = 24; x < worldW - 24; x += 48) {
      g.rect(x, 6, 8, TILE_SIZE - 18).fill(0x4b6e58).stroke({ width: 1.4, color: PALETTE.espressoInk });
      g.poly([x + 12, 8, x + 28, 8, x + 18, TILE_SIZE - 16, x + 4, TILE_SIZE - 16], true).fill({
        color: 0xffffff,
        alpha: 0.38,
      });
    }
  } else {
    // Two cozy sunlit framed windows on north wall
    for (const wx of [TILE_SIZE * 2, worldW - TILE_SIZE * 3]) {
      g.roundRect(wx, 12, 54, 34, 4)
        .fill(0x52341c)
        .stroke({ width: 1.8, color: PALETTE.espressoInk });
      g.roundRect(wx + 5, 17, 44, 24, 2).fill(0xdaeef2);
      g.moveTo(wx + 27, 17).lineTo(wx + 27, 41).stroke({ width: 1.5, color: 0x52341c });
      g.moveTo(wx + 5, 29).lineTo(wx + 49, 29).stroke({ width: 1.5, color: 0x52341c });
    }
  }

  // Interior room perimeter border stroke + open exit doorway gap along south wall
  g.rect(fx, fy, fw, fh).stroke({ width: 2.2, color: PALETTE.espressoInk });
  for (const warp of map.warps) {
    if (warp.ty === map.rows - 1 || warp.ty === map.rows - 2) {
      const dx = warp.tx * TILE_SIZE + 4;
      const dy = (map.rows - 1) * TILE_SIZE;
      g.rect(dx, dy - 4, TILE_SIZE - 8, TILE_SIZE + 4).fill(
        floorKind === 'wood' ? 0xb58652 : floorKind === 'flagstone' ? 0x8d8a82 : 0xcfc7b4
      );
      // Warm daylight threshold strip at south exit doorway
      g.rect(dx + 4, dy + 16, TILE_SIZE - 16, 12).fill({ color: 0xf7e6b7, alpha: 0.5 });
    }
  }

  // Phase 8A-2 chalk-lined floor station pad outlines (Wet Mill & Roastery)
  for (const pad of map.stationPads ?? []) {
    const px = pad.tx * TILE_SIZE + 6;
    const py = pad.ty * TILE_SIZE + 6;
    const pw = pad.width * TILE_SIZE - 12;
    const ph = pad.height * TILE_SIZE - 12;
    g.roundRect(px, py, pw, ph, 6)
      .fill({ color: 0x3b2c1e, alpha: 0.12 })
      .stroke({ width: 1.6, color: 0xede2c8, alpha: 0.65 });
    // Corner anchor brackets
    g.rect(px + 4, py + 4, 10, 3).fill({ color: 0xede2c8, alpha: 0.8 });
    g.rect(px + pw - 14, py + 4, 10, 3).fill({ color: 0xede2c8, alpha: 0.8 });
    g.rect(px + 4, py + ph - 7, 10, 3).fill({ color: 0xede2c8, alpha: 0.8 });
    g.rect(px + pw - 14, py + ph - 7, 10, 3).fill({ color: 0xede2c8, alpha: 0.8 });
  }

  // Subtle top interior wall drop shadow onto the floor
  g.rect(fx, fy, fw, 14).fill({ color: 0x1d1610, alpha: 0.18 });

  const frame = new Rectangle(0, 0, worldW, worldH);
  const bakedBackTexture = renderer.generateTexture({
    target: g,
    resolution: 1,
    antialias: true,
    frame,
  });
  g.destroy(true);

  const bakedSprite = new Sprite(bakedBackTexture);
  bakedSprite.position.set(0, 0);
  backLayer.addChild(bakedSprite);
  backLayer.addChild(waterAnimLayer);

  return { bakedBackTexture };
}

export function buildOrganicBackLayer(
  renderer: Renderer,
  backLayer: Container,
  waterAnimLayer: Graphics,
  map: WorldMapConfig,
  tiles: TileData[][],
  registry: SpriteRegistry
): { bakedBackTexture: Texture } {
  if (map.isInterior) {
    return buildInteriorBackLayer(renderer, backLayer, waterAnimLayer, map);
  }
  const worldW = map.cols * TILE_SIZE;
  const worldH = map.rows * TILE_SIZE;
  const g = new Graphics();

  // 1. Continuous base sage-green meadow fill including northern top bleed for tall structures/trees
  g.rect(-32, -WORLD_TOP_BLEED_PX, worldW + 64, worldH + WORLD_TOP_BLEED_PX + 64).fill(
    PALETTE.hillsideSage
  );

  // Subtle sunlit warmth on the elevated north terrace (Farm only)
  if (map.hasTerrace && map.wallRow > 0) {
    const terraceH = map.wallRow * TILE_SIZE + 16;
    g.rect(-32, -WORLD_TOP_BLEED_PX, worldW + 64, terraceH + WORLD_TOP_BLEED_PX).fill({
      color: 0x9fb36c,
      alpha: 0.85,
    });
  }

  // 2. Continuous 2D World-Space Ground Noise Field (wx, wy)
  // Overlapping soft feathered watercolor dabs driven strictly by smooth fbm2D(wx, wy)
  // so meadow warmth/coolness drifts seamlessly across the yard with zero tile blocks.
  const noiseStep = 56;
  const noiseScale = 0.0024;
  for (let wy = -WORLD_TOP_BLEED_PX; wy <= worldH + 32; wy += noiseStep) {
    for (let wx = -16; wx <= worldW + 16; wx += noiseStep) {
      const n = fbm2D(wx * noiseScale, wy * noiseScale, 2027, 2);
      const nFine = fbm2D(wx * 0.0062, wy * 0.0062, 4099, 2);
      const blend = n * 0.72 + nFine * 0.28;
      const distFromMid = blend - 0.5;
      if (Math.abs(distFromMid) < 0.035) continue;

      const col =
        distFromMid > 0
          ? mixColor(PALETTE.hillsideSage, 0xb8cc7c, Math.min(1, distFromMid * 2.6))
          : mixColor(PALETTE.hillsideSage, 0x7c944c, Math.min(1, -distFromMid * 2.6));
      const alpha = Math.min(0.24, Math.abs(distFromMid) * 0.56);
      const rx = noiseStep * (0.95 + (nFine - 0.5) * 0.35);
      const ry = noiseStep * (0.85 + (n - 0.5) * 0.3);
      g.ellipse(wx + (nFine - 0.5) * 14, wy + (n - 0.5) * 12, rx, ry).fill({ color: col, alpha });
    }
  }

  // 3. Seeded-Jitter Dirt Footpaths with organic rough borders (±1.5-2.5 du) & grass-overlap fringes
  const pathSegments = map.pathRects.map((r, idx) => {
    const pad = 7;
    return {
      x0: r.minTx * TILE_SIZE + pad,
      y0: r.minTy * TILE_SIZE + pad,
      x1: (r.maxTx + 1) * TILE_SIZE - pad,
      y1: (r.maxTy + 1) * TILE_SIZE - pad,
      seed: 200 + idx * 43,
    };
  });

  // Helper testing whether a world point sits inside any other dirt path segment (avoids fringes across joins)
  const isInsideOtherPath = (wx: number, wy: number, ignoreIdx: number): boolean => {
    for (let j = 0; j < pathSegments.length; j++) {
      if (j === ignoreIdx) continue;
      const o = pathSegments[j];
      if (wx >= o.x0 - 8 && wx <= o.x1 + 8 && wy >= o.y0 - 8 && wy <= o.y1 + 8) return true;
    }
    return false;
  };

  // Pass A: Soft feathered outer biome-blend earth skirt with rough ±1.8-2.4 du perturbation
  for (const seg of pathSegments) {
    const outerSkirt = buildJitteredRectPoly(
      seg.x0 - 9,
      seg.y0 - 9,
      seg.x1 + 9,
      seg.y1 + 9,
      15,
      8.5,
      seg.seed + 7
    );
    g.poly(outerSkirt, true).fill({ color: PALETTE.dirtPathEdge, alpha: 0.34 });

    const shoulder = buildJitteredRectPoly(
      seg.x0 - 4,
      seg.y0 - 4,
      seg.x1 + 4,
      seg.y1 + 4,
      16,
      7.2,
      seg.seed
    );
    g.poly(shoulder, true)
      .fill(PALETTE.dirtPathEdge)
      .stroke({ width: 1.4, color: 0x8c7148, alpha: 0.36, join: 'round' });
  }

  // Pass B: Warm sandy-ochre footpath interior with world-space noise variation
  for (const seg of pathSegments) {
    const inner = buildJitteredRectPoly(seg.x0, seg.y0, seg.x1, seg.y1, 16, 6.6, seg.seed + 3);
    g.poly(inner, true).fill(PALETTE.dirtPath);

    // Continuous world-space sunlit sand drift along path
    const stepX = 40;
    for (let px = seg.x0 + 14; px < seg.x1 - 10; px += stepX) {
      const py = (seg.y0 + seg.y1) * 0.5;
      const n = fbm2D(px * 0.005, py * 0.005, 8191, 2);
      const col = n > 0.5 ? 0xecd8ac : 0xcfb27c;
      g.ellipse(px, py + (n - 0.5) * 10, 24, Math.max(10, (seg.y1 - seg.y0) * 0.32)).fill({
        color: col,
        alpha: 0.24,
      });
    }
  }

  // Pass C: Dense 1.5-3 du grass-overlap fringes (blades, specks, sage wash tendrils & edge pebbles)
  // along ALL exposed horizontal borders AND dead-end vertical caps
  for (let sIdx = 0; sIdx < pathSegments.length; sIdx++) {
    const seg = pathSegments[sIdx];
    const width = seg.x1 - seg.x0;
    const height = seg.y1 - seg.y0;
    const stepsX = Math.max(3, Math.floor(width / 32));

    for (let i = 0; i <= stepsX; i++) {
      const t = i / Math.max(1, stepsX);
      const bx = seg.x0 + t * width + seededJitter(i, 9, seg.seed + 91);
      const topY = seg.y0 + seededJitter(i, 5.5, seg.seed + 111);
      const botY = seg.y1 + seededJitter(i, 5.5, seg.seed + 131);

      // North exposed border grass-overlap fringe
      if (!isInsideOtherPath(bx, topY - 12, sIdx)) {
        g.ellipse(bx, topY + 4, 11, 5.5).fill({ color: PALETTE.hillsideSage, alpha: 0.34 });
        g.ellipse(bx + 7, topY + 6, 6.5, 3.2).fill({ color: 0x7b9648, alpha: 0.26 });
        if ((i + sIdx) % 2 === 0) {
          drawSeamGrassTuft(g, bx, topY + 5, 0.96, 0x5c7938);
          g.circle(bx + 9, topY + 7, 1.5).fill({ color: 0x4f6b2e, alpha: 0.65 });
        } else {
          drawSeamGrassTuft(g, bx - 4, topY + 3, 0.72, 0x67863e);
          g.ellipse(bx + 4, topY + 2, 3.6, 2.3)
            .fill(PALETTE.terraceStoneLight)
            .stroke({ width: 1.0, color: 0x6e685e, alpha: 0.75 });
        }
      }

      // South exposed border grass-overlap fringe
      if (!isInsideOtherPath(bx, botY + 12, sIdx)) {
        g.ellipse(bx + 6, botY - 4, 11, 5.5).fill({ color: PALETTE.hillsideSage, alpha: 0.34 });
        g.ellipse(bx - 5, botY - 5, 6.5, 3.2).fill({ color: 0x748f44, alpha: 0.24 });
        if ((i + sIdx) % 3 !== 1) {
          drawSeamGrassTuft(g, bx + 8, botY + 2, 0.98, 0x567132);
          g.circle(bx - 7, botY - 5, 1.4).fill({ color: 0x4c682c, alpha: 0.62 });
        }
        if ((i + sIdx) % 2 === 1) {
          g.ellipse(bx - 6, botY - 1, 3.4, 2.1)
            .fill(PALETTE.terraceStone)
            .stroke({ width: 1.0, color: 0x676259, alpha: 0.72 });
        }
      }
    }

    // West & East dead-end vertical cap grass-overlap fringes
    const stepsY = Math.max(2, Math.floor(height / 28));
    for (let j = 0; j <= stepsY; j++) {
      const tyFrac = j / Math.max(1, stepsY);
      const by = seg.y0 + tyFrac * height + seededJitter(j, 7, seg.seed + 151);
      const leftX = seg.x0 + seededJitter(j, 5.5, seg.seed + 173);
      const rightX = seg.x1 + seededJitter(j, 5.5, seg.seed + 193);

      if (!isInsideOtherPath(leftX - 12, by, sIdx)) {
        g.ellipse(leftX + 4, by, 6.5, 10).fill({ color: PALETTE.hillsideSage, alpha: 0.34 });
        drawSeamGrassTuft(g, leftX + 5, by + 3, 0.88, 0x5b7837);
        g.circle(leftX + 8, by - 3, 1.5).fill({ color: 0x506c2f, alpha: 0.6 });
      }
      if (!isInsideOtherPath(rightX + 12, by, sIdx)) {
        g.ellipse(rightX - 4, by, 6.5, 10).fill({ color: PALETTE.hillsideSage, alpha: 0.34 });
        drawSeamGrassTuft(g, rightX - 5, by + 3, 0.88, 0x587334);
        g.circle(rightX - 8, by + 4, 1.5).fill({ color: 0x506c2f, alpha: 0.6 });
      }
    }

    const pebbleCount = Math.max(4, Math.floor((width * height) / 4000));
    for (let p = 0; p < pebbleCount; p++) {
      const px = seg.x0 + 12 + tileHashFloat(p, sIdx, 301) * Math.max(10, width - 24);
      const py = seg.y0 + 10 + tileHashFloat(p, sIdx, 317) * Math.max(8, height - 20);
      g.ellipse(px, py, 2.3, 1.6).fill({ color: 0xb59560, alpha: 0.75 });
    }
  }

  // 4. Organic Meadow Grass Blades, Clovers & Occasional Tiny Wildflower Dots
  // Plantable meadow grass tufts live on the clearable `decorLayer` above `soilLayer`
  // so hoeing auto-clears them with a grass-pop particle burst in one action.
  for (let ty = 0; ty < map.rows; ty++) {
    for (let tx = 0; tx < map.cols; tx++) {
      const tile = tiles[ty][tx];
      if (tile.terrain !== 'meadow' && tile.terrain !== 'terrace_grass') continue;
      if (tile.prop !== 'none') continue;
      if (tile.plantable) continue;

      const h = tileHash(tx, ty, 73);
      const x = tx * TILE_SIZE;
      const y = ty * TILE_SIZE;

      if (h % 4 === 0) {
        const gx = x + 12 + (h % 40);
        const gy = y + 18 + ((h >>> 5) % 34);
        drawSeamGrassTuft(g, gx, gy, 0.8 + ((h >>> 9) % 4) * 0.08, 0x617c3c);
      } else if (h % 9 === 1) {
        const cx = x + 14 + (h % 36);
        const cy = y + 16 + ((h >>> 4) % 34);
        drawCloverSprig(g, cx, cy);
      } else if (h % 19 === 3) {
        const fx = x + 16 + (h % 32);
        const fy = y + 16 + ((h >>> 6) % 32);
        g.circle(fx, fy, 2.1).fill({ color: PALETTE.parchment, alpha: 0.82 });
        g.circle(fx, fy, 0.9).fill(0xe6be4c);
      }
    }
  }

  // 4b. Highland Village Cobblestone Market Square Plaza (`map.cobbleRects`)
  const cobbleRects = map.cobbleRects ?? [];
  for (let rIdx = 0; rIdx < cobbleRects.length; rIdx++) {
    const r = cobbleRects[rIdx];
    const x0 = r.minTx * TILE_SIZE + 4;
    const y0 = r.minTy * TILE_SIZE + 4;
    const x1 = (r.maxTx + 1) * TILE_SIZE - 4;
    const y1 = (r.maxTy + 1) * TILE_SIZE - 4;

    // Outer mossy curb & soft warm mortar bed
    g.roundRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16, 14).fill({ color: 0x6f675b, alpha: 0.45 });
    g.roundRect(x0, y0, x1 - x0, y1 - y0, 10)
      .fill(0xa89d8e)
      .stroke({ width: 2.2, color: 0x5c5449, join: 'round' });

    // Interlocking warm highland flagstones across entire plaza
    const stoneCols = [0xc7bdb0, 0xbab0a2, 0xcfc5b7, 0xb0a698, 0xc2b8aa];
    const rowH = 26;
    let rowIdx = 0;
    for (let sy = y0 + 5; sy < y1 - 8; sy += rowH) {
      const sh = Math.min(rowH - 3, y1 - 5 - sy);
      if (sh < 10) break;
      let sx = x0 + 5 + (rowIdx % 2) * 18;
      let colIdx = 0;
      while (sx < x1 - 8) {
        const h = tileHash(colIdx + rowIdx * 31, rIdx, 617);
        const sw = Math.min(28 + (h % 20), x1 - 5 - sx);
        if (sw < 12) break;
        const fill = stoneCols[h % stoneCols.length];
        g.roundRect(sx, sy, sw - 2.5, sh, 4.5)
          .fill(fill)
          .stroke({ width: 1.15, color: 0x736b60, alpha: 0.72 });
        g.moveTo(sx + 3, sy + 2.5)
          .lineTo(sx + sw - 6, sy + 2.5)
          .stroke({ width: 1.3, color: 0xe6dfd3, alpha: 0.45, cap: 'round' });
        if (h % 11 === 0) {
          g.ellipse(sx + sw * 0.5, sy + sh + 0.5, 5, 2.2).fill({ color: 0x6b8742, alpha: 0.48 });
        }
        sx += sw;
        colIdx++;
      }
      rowIdx++;
    }

    // Perimeter grass sprigs breaking plaza curb seam
    for (let gx = x0 + 16; gx < x1 - 12; gx += 42) {
      drawSeamGrassTuft(g, gx, y0 - 2, 0.85, 0x567332);
      drawSeamGrassTuft(g, gx + 14, y1 + 4, 0.88, 0x567332);
    }
  }

  // 4c. Southeast Highland Overlook Timber Viewing Deck (`map.overlookRects`)
  const overlookRects = map.overlookRects ?? [];
  for (let oIdx = 0; oIdx < overlookRects.length; oIdx++) {
    const r = overlookRects[oIdx];
    const x0 = r.minTx * TILE_SIZE + 4;
    const y0 = r.minTy * TILE_SIZE + 4;
    const x1 = (r.maxTx + 1) * TILE_SIZE - 4;
    const y1 = (r.maxTy + 1) * TILE_SIZE - 4;
    const dw = x1 - x0;
    const dh = y1 - y0;

    // Deep South cliff drop shadow & timber support piers
    g.roundRect(x0 + 4, y1 - 2, dw - 4, 24, 6).fill({ color: 0x241e12, alpha: 0.32 });
    g.roundRect(x0, y1 - 6, dw, 14, 4).fill(PALETTE.woodDark).stroke({ width: 2.0, color: PALETTE.espressoInk });
    for (let px = x0 + 18; px < x1 - 12; px += 64) {
      g.rect(px, y1 + 2, 12, 14).fill(0x523118).stroke({ width: 1.6, color: PALETTE.espressoInk });
    }

    // Main weathered cedar deck planks
    g.roundRect(x0, y0, dw, dh, 6)
      .fill(0xcf9f69)
      .stroke({ width: 2.2, color: PALETTE.espressoInk, join: 'round' });
    for (let py = y0 + 16; py < y1 - 6; py += 16) {
      g.moveTo(x0 + 3, py).lineTo(x1 - 3, py).stroke({ width: 1.35, color: 0x7c502c, alpha: 0.78 });
      const buttX = x0 + 48 + ((Math.round(py) * 37) % Math.max(40, dw - 96));
      g.moveTo(buttX, py - 15).lineTo(buttX, py).stroke({ width: 1.1, color: 0x7c502c, alpha: 0.65 });
      g.circle(buttX - 5, py - 8, 1.2).fill(0x4b2e17);
      g.circle(buttX + 5, py - 8, 1.2).fill(0x4b2e17);
    }

    // Low South & East wooden deck safety railings along cliff rim
    g.rect(x0 + 2, y1 - 10, dw - 4, 7).fill(PALETTE.woodMid).stroke({ width: 1.8, color: PALETTE.espressoInk });
    g.rect(x1 - 9, y0 + 2, 7, dh - 4).fill(PALETTE.woodMid).stroke({ width: 1.8, color: PALETTE.espressoInk });
  }

  // 5. Stream & Riverbanks (Farm full-height spline stream OR Village SW curved brook)
  let bridgeCenterX = -1;
  if (map.hasTerrace && map.waterCols.length > 0) {
    const bankOuterLPts: Array<{ x: number; y: number }> = [];
    const bankInnerLPts: Array<{ x: number; y: number }> = [];
    const bankInnerRPts: Array<{ x: number; y: number }> = [];
    const bankOuterRPts: Array<{ x: number; y: number }> = [];
    const shorePointsL: Array<{ x: number; y: number }> = [];
    const shorePointsR: Array<{ x: number; y: number }> = [];

    let bankIdx = 0;
    for (let y = -WORLD_TOP_BLEED_PX; y <= worldH + 24; y += 16) {
      const olx = getRiverBankX(y, 'left', 'outer');
      const ilx = getRiverBankX(y, 'left', 'inner');
      const irx = getRiverBankX(y, 'right', 'inner');
      const orx = getRiverBankX(y, 'right', 'outer');

      bankOuterLPts.push({ x: olx, y });
      bankInnerLPts.push({ x: ilx, y });
      bankInnerRPts.unshift({ x: irx, y });
      bankOuterRPts.unshift({ x: orx, y });

      if (y > 24 && y < worldH - 24 && bankIdx % 4 === 0) {
        shorePointsL.push({ x: olx, y });
        shorePointsR.push({ x: orx, y });
      }
      bankIdx++;
    }

    g.moveTo(bankOuterLPts[0].x, bankOuterLPts[0].y);
    traceSmoothCurve(g, bankOuterLPts, false);
    traceSmoothCurve(g, bankOuterRPts, false);
    g.closePath()
      .fill(0xc9a36f)
      .stroke({ width: 1.8, color: 0x6b4e33, join: 'round' });

    g.moveTo(bankInnerLPts[0].x, bankInnerLPts[0].y);
    traceSmoothCurve(g, bankInnerLPts, false);
    traceSmoothCurve(g, bankInnerRPts, false);
    g.closePath()
      .fill(PALETTE.waterMid)
      .stroke({ width: 2.2, color: PALETTE.waterDeep, join: 'round' });

    if (bankInnerLPts.length >= 3) {
      traceSmoothCurve(
        g,
        bankInnerLPts.map((p) => ({ x: p.x + 5.5, y: p.y }))
      );
      g.stroke({ width: 9.5, color: 0x1d384f, alpha: 0.34, join: 'round', cap: 'round' });

      traceSmoothCurve(
        g,
        bankInnerLPts.map((p) => ({ x: p.x + 2.2, y: p.y }))
      );
      g.stroke({ width: 3.6, color: 0x162b3e, alpha: 0.52, join: 'round', cap: 'round' });
    }
    if (bankInnerRPts.length >= 3) {
      traceSmoothCurve(
        g,
        bankInnerRPts.map((p) => ({ x: p.x - 2.2, y: p.y }))
      );
      g.stroke({ width: 2.2, color: 0xaad6ea, alpha: 0.28, join: 'round', cap: 'round' });
    }

    const bridgeMinY = map.bridgeRow * TILE_SIZE - 14;
    const bridgeMaxY = (map.bridgeRow + 1) * TILE_SIZE + 14;
    const wallMinY = map.wallRow * TILE_SIZE - 10;
    const wallMaxY = (map.wallRow + 1) * TILE_SIZE + 18;

    const drawBankAccent = (pt: { x: number; y: number }, side: -1 | 1, idx: number) => {
      if (pt.y > bridgeMinY && pt.y < bridgeMaxY) return;
      if (pt.y > wallMinY && pt.y < wallMaxY) return;
      const h = tileHash(idx, side === -1 ? 13 : 29, 88);
      g.ellipse(pt.x + side * 4, pt.y, 7, 11).fill({ color: PALETTE.hillsideSage, alpha: 0.28 });
      if (h % 3 === 0) {
        const rx = 7 + (h % 5);
        const ry = rx * 0.68;
        g.ellipse(pt.x + side * 2, pt.y, rx, ry)
          .fill(PALETTE.terraceStone)
          .stroke({ width: 1.4, color: 0x5c5850 });
        g.ellipse(pt.x + side * 2 - 1.5, pt.y - 1.5, rx * 0.55, ry * 0.45).fill({
          color: 0xd0cbc0,
          alpha: 0.65,
        });
        g.ellipse(pt.x + side * (rx + 2), pt.y + 4, 4.2, 3.0)
          .fill(PALETTE.terraceStoneLight)
          .stroke({ width: 1.1, color: 0x5c5850 });
      } else {
        drawSeamGrassTuft(g, pt.x + side * 4, pt.y + 2, 1.0, 0x557333);
        if (h % 2 === 0) {
          drawCloverSprig(g, pt.x + side * 12, pt.y + 4);
        }
      }
    };

    shorePointsL.forEach((pt, i) => drawBankAccent(pt, -1, i));
    shorePointsR.forEach((pt, i) => drawBankAccent(pt, 1, i));

    const streamStones: [number, number, number][] = [
      [getRiverBankX(340, 'left', 'inner') + 26, 340, 10],
      [getRiverBankX(390, 'right', 'inner') - 24, 390, 8],
      [getRiverBankX(680, 'left', 'inner') + 24, 680, 9],
      [getRiverBankX(820, 'right', 'inner') - 22, 820, 11],
    ];
    for (const [sx, sy, sr] of streamStones) {
      g.ellipse(sx, sy + 2, sr + 1.5, sr * 0.78).fill({ color: PALETTE.waterDeep, alpha: 0.4 });
      g.ellipse(sx, sy, sr, sr * 0.72)
        .fill(PALETTE.terraceStoneLight)
        .stroke({ width: 1.5, color: 0x5b574f });
    }

    bridgeCenterX = sampleRiverSpan(map.bridgeRow * TILE_SIZE + 32).centerX;
  } else if (map.waterTiles.length > 0 && map.waterCols.length > 0) {
    // Highland Village SW brook flowing smoothly through map.waterTiles
    let minWy = worldH;
    let maxWy = 0;
    for (const wt of map.waterTiles) {
      minWy = Math.min(minWy, wt.ty * TILE_SIZE);
      maxWy = Math.max(maxWy, (wt.ty + 1) * TILE_SIZE);
    }
    const minCol = Math.min(...map.waterCols);
    const maxCol = Math.max(...map.waterCols);
    const baseCenter = ((minCol + maxCol + 1) * TILE_SIZE) * 0.5;
    const halfSpan = ((maxCol - minCol + 1) * TILE_SIZE) * 0.5;

    const outerL: Array<{ x: number; y: number }> = [];
    const innerL: Array<{ x: number; y: number }> = [];
    const innerR: Array<{ x: number; y: number }> = [];
    const outerR: Array<{ x: number; y: number }> = [];

    for (let y = minWy - 8; y <= maxWy + 28; y += 20) {
      const sway = Math.sin(y * 0.008) * 14 + Math.cos(y * 0.017) * 5;
      const cx = baseCenter + sway;
      outerL.push({ x: cx - halfSpan - 12, y });
      innerL.push({ x: cx - halfSpan + 6, y });
      innerR.unshift({ x: cx + halfSpan - 6, y });
      outerR.unshift({ x: cx + halfSpan + 12, y });
    }

    // Spring-fed headwater pond cap
    g.ellipse(baseCenter, minWy + 10, halfSpan + 14, 26)
      .fill(0xc9a36f)
      .stroke({ width: 1.8, color: 0x6b4e33 });
    g.moveTo(outerL[0].x, outerL[0].y);
    traceSmoothCurve(g, outerL, false);
    traceSmoothCurve(g, outerR, false);
    g.closePath().fill(0xc9a36f).stroke({ width: 1.8, color: 0x6b4e33, join: 'round' });

    g.ellipse(baseCenter, minWy + 14, halfSpan - 4, 18).fill(PALETTE.waterMid);
    g.moveTo(innerL[0].x, innerL[0].y);
    traceSmoothCurve(g, innerL, false);
    traceSmoothCurve(g, innerR, false);
    g.closePath().fill(PALETTE.waterMid).stroke({ width: 2.2, color: PALETTE.waterDeep, join: 'round' });

    // Recessed western shadow lip on village stream
    traceSmoothCurve(
      g,
      innerL.map((p) => ({ x: p.x + 3.5, y: p.y }))
    );
    g.stroke({ width: 5.5, color: 0x1a3347, alpha: 0.36, cap: 'round' });

    // Mossy boulders framing the brook headwater spring
    drawFacetedWaterfallBoulder(g, baseCenter - 36, minWy - 2, 16, 11, -0.15, 0x888378, 9301, 'cap');
    drawFacetedWaterfallBoulder(g, baseCenter + 28, minWy + 2, 14, 10, 0.2, 0x7b766d, 9309, 'shoulder');

    const by = map.bridgeRow * TILE_SIZE + 32;
    bridgeCenterX = baseCenter + Math.sin(by * 0.008) * 14 + Math.cos(by * 0.017) * 5;
  }

  // 6. Continuous Mossy Highland Stone Retaining Wall Runs (Farm Terrace only)
  if (map.hasTerrace && map.wallRow >= 0 && map.wallRow < map.rows) {
    const wallY = map.wallRow;
    let runStart = -1;
    for (let tx = 0; tx <= map.cols; tx++) {
      const isWall = tx < map.cols && tiles[wallY][tx].terrain === 'terrace_wall';
      if (isWall && runStart === -1) {
        runStart = tx;
      } else if (!isWall && runStart !== -1) {
        drawContinuousMossyTerraceWall(g, runStart, tx - 1, wallY);
        runStart = -1;
      }
    }
    drawWaterfallBankLedges(g, wallY * TILE_SIZE);
  }

  // GUARDRAIL #1: Flatten the entire static ground Graphics into ONE RenderTexture at resolution: 1
  // (3136x2512 for 48x36 village — safely below Android/mobile WebGL's 4096x4096 texture limit).
  const frame = new Rectangle(-32, -WORLD_TOP_BLEED_PX, worldW + 64, worldH + WORLD_TOP_BLEED_PX + 64);
  const bakedBackTexture = renderer.generateTexture({
    target: g,
    resolution: 1,
    antialias: true,
    frame,
  });
  g.destroy(true);

  const bakedSprite = new Sprite(bakedBackTexture);
  bakedSprite.position.set(frame.x, frame.y);
  backLayer.addChild(bakedSprite);

  // Wooden Stairs interrupting the retaining wall (Farm only)
  if (map.hasTerrace && map.wallRow >= 0 && map.wallRow < map.rows) {
    const wallY = map.wallRow;
    for (let tx = 0; tx < map.cols; tx++) {
      if (tiles[wallY][tx].terrain === 'terrace_stairs') {
        const s = new Sprite(registry.terrace_stairs);
        s.anchor.set(0.5, 0.5);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(tx * TILE_SIZE + 32, wallY * TILE_SIZE + 32);
        backLayer.addChild(s);
      }
    }
  }

  // 7. Animated stream ripples & waterfall sit above stream water and beneath footbridge planks
  backLayer.addChild(waterAnimLayer);

  // 8. Wooden Footbridge spanning stream at map.bridgeRow (2x HiDPI scaled to 0.5)
  if (map.bridgeRow >= 0 && bridgeCenterX > 0) {
    const bridge = new Sprite(registry.bridge);
    bridge.anchor.set(0.5, 0.5);
    bridge.scale.set(WORLD_SPRITE_SCALE);
    bridge.position.set(bridgeCenterX, map.bridgeRow * TILE_SIZE + 32);
    backLayer.addChild(bridge);

    // Double-row bridge (e.g. Processing Terrace east creek bridge at ty=9..10)
    const nextRow = map.bridgeRow + 1;
    if (
      nextRow < map.rows &&
      map.waterCols.some((c) => tiles[nextRow]?.[c]?.terrain === 'bridge')
    ) {
      const bridge2 = new Sprite(registry.bridge);
      bridge2.anchor.set(0.5, 0.5);
      bridge2.scale.set(WORLD_SPRITE_SCALE);
      bridge2.position.set(bridgeCenterX, nextRow * TILE_SIZE + 32);
      backLayer.addChild(bridge2);
    }
  }

  return { bakedBackTexture };
}

/**
 * Rebuilds the cached `groundSurfaceLayer` inside `terrainLayer` on map load and
 * whenever a player hoes soil, waters a tile, or places/removes a stone path:
 * - 4-bit cardinal connected Stone Paths (`0..15`) + grass edge skirts on exposed sides
 * - 4-bit cardinal connected Tilled Soil beds (dry & wet, `0..15`)
 * - Soft directional wet-to-dry soil moisture bleed halos across shared seams
 * - Exposed-edge grass transition skirts dissolving soil borders into the meadow
 * Flattens all dynamic ground sprites via `cacheAsTexture(true)` + `updateCacheTexture()`
 * so runtime rendering stays a single cached draw pass with zero `app.ticker` allocations.
 */
export function syncDynamicGroundLayer(
  groundSurfaceLayer: Container,
  tiles: TileData[][],
  placedObjects: PlacedObject[],
  registry: SpriteRegistry
): void {
  const rows = tiles.length;
  const cols = rows > 0 ? tiles[0].length : 0;

  // Release previous child sprites cleanly without destroying shared registry textures
  const oldChildren = groundSurfaceLayer.removeChildren();
  for (const child of oldChildren) {
    child.destroy({ children: true, texture: false });
  }

  const inBounds = (tx: number, ty: number) => ty >= 0 && ty < rows && tx >= 0 && tx < cols;
  const isGrassTile = (tx: number, ty: number) =>
    inBounds(tx, ty) &&
    (tiles[ty][tx].terrain === 'meadow' || tiles[ty][tx].terrain === 'terrace_grass') &&
    tiles[ty][tx].soil === 'none';

  // 1. Placed Stone Paths (4-bit cardinal connected walkways + exposed grass skirts)
  const pathCoordSet = new Set<string>();
  const pathCoords: Array<{ tx: number; ty: number }> = [];
  for (const obj of placedObjects) {
    if (obj.kind === 'stone_path') {
      const k = `${obj.tx},${obj.ty}`;
      if (!pathCoordSet.has(k)) {
        pathCoordSet.add(k);
        pathCoords.push({ tx: obj.tx, ty: obj.ty });
      }
    }
  }

  const addTileSprite = (
    tex: SpriteRegistry['soil_dry'],
    tx: number,
    ty: number,
    alpha = 1
  ): void => {
    const s = new Sprite(tex);
    s.anchor.set(0.5, 0.5);
    s.scale.set(WORLD_SPRITE_SCALE);
    s.position.set((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE);
    if (alpha < 1) s.alpha = alpha;
    groundSurfaceLayer.addChild(s);
  };

  const hasPath = (nx: number, ny: number) => pathCoordSet.has(`${nx},${ny}`);
  const innerCornerChecks: Array<[number, InnerCornerDir]> = [
    [CORNER_NE, 'ne'],
    [CORNER_SE, 'se'],
    [CORNER_SW, 'sw'],
    [CORNER_NW, 'nw'],
  ];

  for (const { tx, ty } of pathCoords) {
    const mask = computeCardinalMask(tx, ty, hasPath);
    const tex = getConnectedStonePathTexture(registry, mask);
    addTileSprite(tex, tx, ty);

    // 8-bit diagonal inner-corner cobblestone clusters & mortar bridges smoothing L-turns & T-junctions
    const innerMask = computeInnerCornerMask(tx, ty, mask, hasPath);
    if (innerMask !== 0) {
      for (const [cornerBit, cornerDir] of innerCornerChecks) {
        if (hasInnerCorner(innerMask, cornerBit)) {
          addTileSprite(
            getConnectedStonePathInnerCorner(registry, cornerDir, tx, ty),
            tx,
            ty
          );
        }
      }
    }

    // 4-variant seeded grass-overlap fringes (blades, specks & sage tendrils) along exposed stone-path borders
    const edgeChecks: Array<[number, CardinalDir, number, number]> = [
      [BIT_N, 'n', tx, ty - 1],
      [BIT_E, 'e', tx + 1, ty],
      [BIT_S, 's', tx, ty + 1],
      [BIT_W, 'w', tx - 1, ty],
    ];
    for (const [bit, dir, nx, ny] of edgeChecks) {
      if (isEdgeExposed(mask, bit) && isGrassTile(nx, ny)) {
        addTileSprite(getEdgeGrassSkirt(registry, dir, tx, ty, true), tx, ty, 0.94);
      }
    }
  }

  // 2. Tilled Soil Beds (uniform base + continuous world-space earthen wash + 4-bit connected organic wet moisture)
  const isTilled = (nx: number, ny: number) => inBounds(nx, ny) && tiles[ny][nx].soil !== 'none';
  const isWet = (nx: number, ny: number) => inBounds(nx, ny) && tiles[ny][nx].soil === 'wet';

  const tilledList: Array<{ tx: number; ty: number; bedMask: CardinalMask; wet: boolean }> = [];
  let minSoilTx = cols;
  let maxSoilTx = -1;
  let minSoilTy = rows;
  let maxSoilTy = -1;

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const tile = tiles[ty][tx];
      if (tile.soil === 'none') continue;
      const bedMask = computeCardinalMask(tx, ty, isTilled);
      tilledList.push({ tx, ty, bedMask, wet: tile.soil === 'wet' });
      if (tx < minSoilTx) minSoilTx = tx;
      if (tx > maxSoilTx) maxSoilTx = tx;
      if (ty < minSoilTy) minSoilTy = ty;
      if (ty > maxSoilTy) maxSoilTy = ty;
    }
  }

  if (tilledList.length > 0) {
    // 2a. Uniform seam-free dry tilled soil base tiles across every tilled cell
    for (const item of tilledList) {
      addTileSprite(getConnectedSoilTexture(registry, false, item.bedMask), item.tx, item.ty);
    }

    // 2a-ii. Seamless diagonal & inner-corner soil bridges on soilLayer above groundLayer
    // Outer corners round ONLY when both adjacent cardinal neighbors are untilled; when two
    // tilled tiles meet diagonally (or share a concave vertex), bridge cleanly with uniform soil
    // so green crescent wedges never leak between adjacent beds.
    const diagBridgeG = new Graphics();
    const diagBridges: Array<{ cx: number; cy: number }> = [];
    const bridgeR = du(3.9);
    for (const item of tilledList) {
      const { tx, ty } = item;
      // SE diagonal bridge between (tx, ty) and (tx+1, ty+1)
      if (isTilled(tx + 1, ty + 1) && (!isTilled(tx + 1, ty) || !isTilled(tx, ty + 1))) {
        const cx = (tx + 1) * TILE_SIZE;
        const cy = (ty + 1) * TILE_SIZE;
        diagBridges.push({ cx, cy });
        diagBridgeG.circle(cx, cy, bridgeR).fill(PALETTE.soilDry);
      }
      // SW diagonal bridge between (tx, ty) and (tx-1, ty+1)
      if (isTilled(tx - 1, ty + 1) && (!isTilled(tx - 1, ty) || !isTilled(tx, ty + 1))) {
        const cx = tx * TILE_SIZE;
        const cy = (ty + 1) * TILE_SIZE;
        diagBridges.push({ cx, cy });
        diagBridgeG.circle(cx, cy, bridgeR).fill(PALETTE.soilDry);
      }
    }
    if (diagBridges.length > 0) {
      groundSurfaceLayer.addChild(diagBridgeG);
    } else {
      diagBridgeG.destroy();
    }

    // 2b. Single world-space masked container clipping both continuous earthen wash and
    //     4-bit connected organic wet overlays cleanly inside the rounded garden-bed contour
    const soilOverlayClipped = new Container();
    const soilBedMaskG = new Graphics();
    const soilInset = du(0.75);
    const soilCornerR = du(3.2);

    for (const item of tilledList) {
      const seed = hashSeed('soil_dry_ctm', item.bedMask, 0);
      const { points } = buildConnectedTilePoints(
        TILE_SIZE,
        item.bedMask,
        soilInset,
        soilCornerR,
        seed,
        0.6
      );
      const ox = item.tx * TILE_SIZE;
      const oy = item.ty * TILE_SIZE;
      const worldPts = new Array<number>(points.length);
      for (let i = 0; i < points.length; i += 2) {
        worldPts[i] = points[i] + ox;
        worldPts[i + 1] = points[i + 1] + oy;
      }
      soilBedMaskG.poly(worldPts, true).fill(0xffffff);
    }
    for (const br of diagBridges) {
      soilBedMaskG.circle(br.cx, br.cy, bridgeR).fill(0xffffff);
    }
    soilOverlayClipped.addChild(soilBedMaskG);
    soilOverlayClipped.mask = soilBedMaskG;

    // Continuous world-space mottled earthen wash locked to (wx, wy) across entire contiguous plot
    const washX = minSoilTx * TILE_SIZE;
    const washY = minSoilTy * TILE_SIZE;
    const washW = (maxSoilTx - minSoilTx + 1) * TILE_SIZE;
    const washH = (maxSoilTy - minSoilTy + 1) * TILE_SIZE;
    const worldWash = new TilingSprite({
      texture: registry.soil_surface_wash,
      width: washW,
      height: washH,
    });
    worldWash.position.set(washX, washY);
    worldWash.tilePosition.set(-washX, -washY);
    worldWash.alpha = 0.56;
    soilOverlayClipped.addChild(worldWash);

    // Subtle multi-tile world-space fbm2D loam/clay tonal modulation (zero per-tile stamps)
    const fbmWashG = new Graphics();
    const step = 44;
    for (let wy = washY; wy <= washY + washH; wy += step) {
      for (let wx = washX; wx <= washX + washW; wx += step) {
        const n = fbm2D(wx * 0.0075, wy * 0.0075, 6131, 2);
        const delta = n - 0.5;
        if (Math.abs(delta) < 0.05) continue;
        const col = delta > 0 ? 0xc89664 : 0x5c371d;
        fbmWashG
          .ellipse(wx, wy, 36, 28)
          .fill({ color: col, alpha: Math.min(0.16, Math.abs(delta) * 0.42) });
      }
    }
    soilOverlayClipped.addChild(fbmWashG);

    // 2c. Connected organic watered soil (4-bit wetMask independent of tilled bedMask)
    // Adjacent watered tiles fuse seamlessly; exposed edges cast organic contours + 2-4 du damp halos onto dry soil
    for (const item of tilledList) {
      if (!item.wet) continue;
      const wetMask = computeCardinalMask(item.tx, item.ty, isWet);
      const wetSprite = new Sprite(getConnectedWetSoilOverlay(registry, wetMask));
      wetSprite.anchor.set(0.5, 0.5);
      wetSprite.scale.set(WORLD_SPRITE_SCALE);
      wetSprite.position.set((item.tx + 0.5) * TILE_SIZE, (item.ty + 0.5) * TILE_SIZE);
      soilOverlayClipped.addChild(wetSprite);
    }

    // Re-affirm recessed North/West inner bed shadow lip above wet overlays so watered beds stay sunken
    const lipReinforceG = new Graphics();
    for (const item of tilledList) {
      if (!item.wet) continue;
      const ox = item.tx * TILE_SIZE;
      const oy = item.ty * TILE_SIZE;
      if (isEdgeExposed(item.bedMask, BIT_N)) {
        lipReinforceG
          .moveTo(ox + (isEdgeExposed(item.bedMask, BIT_W) ? soilInset + 6 : 0), oy + soilInset + 1.5)
          .lineTo(
            ox + TILE_SIZE - (isEdgeExposed(item.bedMask, BIT_E) ? soilInset + 6 : 0),
            oy + soilInset + 1.5
          )
          .stroke({ width: 5.2, color: 0x22140c, alpha: 0.34, cap: 'round' });
      }
      if (isEdgeExposed(item.bedMask, BIT_W)) {
        lipReinforceG
          .moveTo(ox + soilInset + 1.5, oy + (isEdgeExposed(item.bedMask, BIT_N) ? soilInset + 6 : 0))
          .lineTo(
            ox + soilInset + 1.5,
            oy + TILE_SIZE - (isEdgeExposed(item.bedMask, BIT_S) ? soilInset + 6 : 0)
          )
          .stroke({ width: 3.8, color: 0x22140c, alpha: 0.24, cap: 'round' });
      }
    }
    soilOverlayClipped.addChild(lipReinforceG);

    groundSurfaceLayer.addChild(soilOverlayClipped);

    // 2d. Exposed outer meadow transition skirts only (never green inner-corner wedges inside tilled beds)
    for (const item of tilledList) {
      const { tx, ty, bedMask } = item;

      const edgeChecks: Array<[number, CardinalDir, number, number]> = [
        [BIT_N, 'n', tx, ty - 1],
        [BIT_E, 'e', tx + 1, ty],
        [BIT_S, 's', tx, ty + 1],
        [BIT_W, 'w', tx - 1, ty],
      ];
      for (const [bit, dir, nx, ny] of edgeChecks) {
        if (isEdgeExposed(bedMask, bit) && isGrassTile(nx, ny) && !pathCoordSet.has(`${nx},${ny}`)) {
          addTileSprite(getEdgeGrassSkirt(registry, dir, tx, ty, false), tx, ty, 0.58);
        }
      }
    }
  }

  // Enable and immediately refresh single cached texture for zero-cost runtime rendering
  if (groundSurfaceLayer.children.length > 0) {
    if (!groundSurfaceLayer.isCachedAsTexture) {
      groundSurfaceLayer.cacheAsTexture(true);
    } else {
      groundSurfaceLayer.updateCacheTexture();
    }
  } else if (groundSurfaceLayer.isCachedAsTexture) {
    groundSurfaceLayer.cacheAsTexture(false);
  }
}

/** Explicitly releases `groundSurfaceLayer`'s cached RenderTexture & child sprites on map swap. */
export function disposeCachedGroundLayer(groundSurfaceLayer: Container): void {
  if (groundSurfaceLayer.isCachedAsTexture) {
    groundSurfaceLayer.cacheAsTexture(false);
  }
  const oldChildren = groundSurfaceLayer.removeChildren();
  for (const child of oldChildren) {
    child.destroy({ children: true, texture: false });
  }
}

