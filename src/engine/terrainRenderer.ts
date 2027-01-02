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

import { Container, Graphics, Sprite } from 'pixi.js';
import { FarmMapConfig, MapLandmarks } from '../data/maps/hillsideFarm';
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
import { fbm2D } from './prng';
import {
  SpriteRegistry,
  getConnectedSoilTexture,
  getConnectedStonePathInnerCorner,
  getConnectedStonePathTexture,
  getConnectedTerraceWallTexture,
  getEdgeGrassSkirt,
} from './spriteRegistry';
import { PALETTE, PlacedObject, TileData } from './worldConfig';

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

/**
 * Builds Layer 1 (`backLayer`) static organic landscape:
 * - Continuous 2D world-space noise meadow washes (`fbm2D(wx, wy)`) from `-WORLD_TOP_BLEED_PX` to `worldH + 32`
 * - Seeded-jitter dirt footpaths with noise-drifted warm center tint & directional edge transition fringes
 * - Seeded-jitter west stream banks & mossy shore stones
 * - 4-bit horizontally connected retaining stone terrace wall, wooden stairs, and footbridge
 */
export function buildOrganicBackLayer(
  backLayer: Container,
  waterAnimLayer: Graphics,
  map: FarmMapConfig,
  landmarks: MapLandmarks,
  tiles: TileData[][],
  registry: SpriteRegistry
): void {
  const worldW = map.cols * TILE_SIZE;
  const worldH = map.rows * TILE_SIZE;
  const g = new Graphics();

  // 1. Continuous base sage-green meadow fill including northern top bleed for tall structures/trees
  g.rect(-32, -WORLD_TOP_BLEED_PX, worldW + 64, worldH + WORLD_TOP_BLEED_PX + 64).fill(
    PALETTE.hillsideSage
  );

  // Subtle sunlit warmth on the elevated north terrace above the retaining wall
  const terraceH = map.wallRow * TILE_SIZE + 16;
  g.rect(-32, -WORLD_TOP_BLEED_PX, worldW + 64, terraceH + WORLD_TOP_BLEED_PX).fill({
    color: 0x9fb36c,
    alpha: 0.85,
  });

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
  for (let ty = 0; ty < map.rows; ty++) {
    for (let tx = 0; tx < map.cols; tx++) {
      const tile = tiles[ty][tx];
      if (tile.terrain !== 'meadow' && tile.terrain !== 'terrace_grass') continue;
      if (tile.prop !== 'none') continue;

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
      } else if (h % 19 === 3 && !tile.plantable) {
        const fx = x + 16 + (h % 32);
        const fy = y + 16 + ((h >>> 6) % 32);
        g.circle(fx, fy, 2.1).fill({ color: PALETTE.parchment, alpha: 0.82 });
        g.circle(fx, fy, 0.9).fill(0xe6be4c);
      }
    }
  }

  // 5. Seeded-Jitter West Winding Stream Bed & Organic Riverbanks (extended into top bleed)
  const streamCenter = (y: number) => 128 + Math.sin(y * 0.0085) * 14;
  const bankOuterL: number[] = [];
  const bankInnerL: number[] = [];
  const bankInnerR: number[] = [];
  const bankOuterR: number[] = [];
  const shorePointsL: Array<{ x: number; y: number }> = [];
  const shorePointsR: Array<{ x: number; y: number }> = [];

  let bankIdx = 0;
  for (let y = -WORLD_TOP_BLEED_PX; y <= worldH + 24; y += 22) {
    const cx = streamCenter(y);
    const jL = seededJitter(bankIdx, 5.5, 401);
    const jR = seededJitter(bankIdx, 5.5, 509);
    const jInnerL = seededJitter(bankIdx, 3.5, 613);
    const jInnerR = seededJitter(bankIdx, 3.5, 719);

    const olx = cx - 61 + jL;
    const orx = cx + 61 + jR;
    bankOuterL.push(olx, y);
    bankInnerL.push(cx - 48 + jInnerL, y);
    bankInnerR.unshift(cx + 48 + jInnerR, y);
    bankOuterR.unshift(orx, y);

    if (y > 24 && y < worldH - 24 && bankIdx % 3 === 0) {
      shorePointsL.push({ x: olx, y });
      shorePointsR.push({ x: orx, y });
    }
    bankIdx++;
  }

  // Soft outer meadow-to-sand biome blend halo along stream embankment
  g.poly([...bankOuterL, ...bankOuterR], true)
    .fill(0xc9a36f)
    .stroke({ width: 1.8, color: 0x6b4e33, join: 'round' });
  g.poly([...bankInnerL, ...bankInnerR], true)
    .fill(PALETTE.waterMid)
    .stroke({ width: 2.2, color: PALETTE.waterDeep, join: 'round' });

  // Recessed Riverbank Inner Drop-Shadow Lip: top-left light casts an inner ledge shadow along the
  // western/upper bank into the water, paired with a soft catchlight on the opposite sunlit bank
  if (bankInnerL.length >= 4) {
    g.moveTo(bankInnerL[0] + 5.5, bankInnerL[1]);
    for (let i = 2; i < bankInnerL.length; i += 2) {
      g.lineTo(bankInnerL[i] + 5.5, bankInnerL[i + 1]);
    }
    g.stroke({ width: 9.5, color: 0x1d384f, alpha: 0.34, join: 'round', cap: 'round' });

    g.moveTo(bankInnerL[0] + 2.2, bankInnerL[1]);
    for (let i = 2; i < bankInnerL.length; i += 2) {
      g.lineTo(bankInnerL[i] + 2.2, bankInnerL[i + 1]);
    }
    g.stroke({ width: 3.6, color: 0x162b3e, alpha: 0.52, join: 'round', cap: 'round' });
  }
  if (bankInnerR.length >= 4) {
    g.moveTo(bankInnerR[0] - 2.2, bankInnerR[1]);
    for (let i = 2; i < bankInnerR.length; i += 2) {
      g.lineTo(bankInnerR[i] - 2.2, bankInnerR[i + 1]);
    }
    g.stroke({ width: 2.2, color: 0xaad6ea, alpha: 0.28, join: 'round', cap: 'round' });
  }

  const bridgeMinY = landmarks.bridgeRow * TILE_SIZE - 14;
  const bridgeMaxY = (landmarks.bridgeRow + 1) * TILE_SIZE + 14;
  const wallMinY = map.wallRow * TILE_SIZE - 10;
  const wallMaxY = (map.wallRow + 1) * TILE_SIZE + 18;

  const drawBankAccent = (pt: { x: number; y: number }, side: -1 | 1, idx: number) => {
    if (pt.y > bridgeMinY && pt.y < bridgeMaxY) return;
    if (pt.y > wallMinY && pt.y < wallMaxY) return;
    const h = tileHash(idx, side === -1 ? 13 : 29, 88);
    // Soft biome-blend grass bleed overlapping bank seam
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
    [112, 340, 10],
    [148, 390, 8],
    [104, 680, 9],
    [152, 820, 11],
  ];
  for (const [sx, sy, sr] of streamStones) {
    g.ellipse(sx, sy + 2, sr + 1.5, sr * 0.78).fill({ color: PALETTE.waterDeep, alpha: 0.4 });
    g.ellipse(sx, sy, sr, sr * 0.72)
      .fill(PALETTE.terraceStoneLight)
      .stroke({ width: 1.5, color: 0x5b574f });
  }

  g.cacheAsTexture(true);
  backLayer.addChild(g);

  // 6. Connected Retaining Stone Terrace Wall & Wooden Stairs along wallRow
  const wallY = map.wallRow;
  for (let tx = 0; tx < map.cols; tx++) {
    const tile = tiles[wallY][tx];
    if (tile.terrain === 'terrace_wall') {
      const connW = tx > 0 && tiles[wallY][tx - 1].terrain === 'terrace_wall';
      const connE = tx < map.cols - 1 && tiles[wallY][tx + 1].terrain === 'terrace_wall';
      const tex = getConnectedTerraceWallTexture(registry, connE, connW, tx, wallY);
      const s = new Sprite(tex);
      s.anchor.set(0.5, 0.5);
      s.scale.set(WORLD_SPRITE_SCALE);
      // 96px (24 du) canvas extends +8px at bottom for the 3-5 du South shadow skirt -> +4px center offset
      s.position.set(tx * TILE_SIZE + 32, wallY * TILE_SIZE + 36);
      backLayer.addChild(s);
    } else if (tile.terrain === 'terrace_stairs') {
      const s = new Sprite(registry.terrace_stairs);
      s.anchor.set(0.5, 0.5);
      s.scale.set(WORLD_SPRITE_SCALE);
      s.position.set(tx * TILE_SIZE + 32, wallY * TILE_SIZE + 32);
      backLayer.addChild(s);
    }
  }

  // 7. Animated stream ripples & waterfall sit above stream water and beneath footbridge planks
  backLayer.addChild(waterAnimLayer);

  // 8. Wooden Footbridge spanning stream at bridgeRow (2x HiDPI scaled to 0.5)
  const bridge = new Sprite(registry.bridge);
  bridge.anchor.set(0.5, 0.5);
  bridge.scale.set(WORLD_SPRITE_SCALE);
  bridge.position.set(2 * TILE_SIZE, landmarks.bridgeRow * TILE_SIZE + 32);
  backLayer.addChild(bridge);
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

  // 2. Tilled Soil Beds (4-bit cardinal connected beds + wet-to-dry moisture bleed + grass skirts)
  const isTilled = (nx: number, ny: number) => inBounds(nx, ny) && tiles[ny][nx].soil !== 'none';
  const isWet = (nx: number, ny: number) => inBounds(nx, ny) && tiles[ny][nx].soil === 'wet';

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const tile = tiles[ty][tx];
      if (tile.soil === 'none') continue;

      const mask = computeCardinalMask(tx, ty, isTilled);
      const tex = getConnectedSoilTexture(registry, tile.soil === 'wet', mask);
      addTileSprite(tex, tx, ty);

      // Soft moisture halo bleeding across shared seams whenever dry soil borders wet soil
      if (tile.soil === 'dry') {
        if (isWet(tx, ty - 1)) addTileSprite(registry.soil_wet_bleed.n, tx, ty, 0.92);
        if (isWet(tx + 1, ty)) addTileSprite(registry.soil_wet_bleed.e, tx, ty, 0.92);
        if (isWet(tx, ty + 1)) addTileSprite(registry.soil_wet_bleed.s, tx, ty, 0.92);
        if (isWet(tx - 1, ty)) addTileSprite(registry.soil_wet_bleed.w, tx, ty, 0.92);
      }

      // Exposed-edge 4-variant grass transition skirts dissolving garden bed edges into meadow
      const edgeChecks: Array<[number, CardinalDir, number, number]> = [
        [BIT_N, 'n', tx, ty - 1],
        [BIT_E, 'e', tx + 1, ty],
        [BIT_S, 's', tx, ty + 1],
        [BIT_W, 'w', tx - 1, ty],
      ];
      for (const [bit, dir, nx, ny] of edgeChecks) {
        if (isEdgeExposed(mask, bit) && isGrassTile(nx, ny) && !pathCoordSet.has(`${nx},${ny}`)) {
          addTileSprite(getEdgeGrassSkirt(registry, dir, tx, ty, false), tx, ty, 0.72);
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
