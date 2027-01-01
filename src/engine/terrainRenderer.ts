import { Container, Graphics, Sprite } from 'pixi.js';
import { FarmMapConfig, MapLandmarks } from '../data/maps/hillsideFarm';
import {
  TILE_SIZE,
  WORLD_SPRITE_SCALE,
  seededJitter,
  tileHash,
  tileHashFloat,
} from './coords';
import { SpriteRegistry } from './spriteRegistry';
import { PALETTE, TileData } from './worldConfig';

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

  // Top edge (left -> right)
  for (let x = x0; x <= x1; x += step) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x, y0 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed));
  }
  // Right edge (top -> bottom)
  for (let y = y0 + step; y <= y1; y += step) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x1 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed + 17), y);
  }
  // Bottom edge (right -> left)
  for (let x = x1 - step; x >= x0; x -= step) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    const cornerDamp = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    pts.push(x, y1 + seededJitter(idx++, amp * (0.45 + 0.55 * cornerDamp), seed + 37));
  }
  // Left edge (bottom -> top)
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
 * - Single continuous sage-green meadow (#9BB068) with large low-opacity organic washes (ZERO checkerboard!)
 * - Seeded-jitter dirt footpaths with overlapping grass blades & tiny pebbles breaking the seam
 * - Seeded-jitter west stream banks & mossy shore stones
 * - Retaining stone terrace wall (3 deterministic tonal variants), wooden stairs, and footbridge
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

  // 1. Continuous base sage-green meadow fill (NO checkerboard tiles, NO grid borders!)
  g.rect(0, 0, worldW, worldH).fill(PALETTE.hillsideSage);

  // Subtle sunlit warmth on the elevated north terrace above the retaining wall
  const terraceH = map.wallRow * TILE_SIZE + 16;
  g.rect(0, 0, worldW, terraceH).fill({ color: 0x9fb36c, alpha: 0.92 });

  // 2. Large, soft low-opacity organic watercolor color patches across the hillside yard
  const patchCount = 34;
  for (let i = 0; i < patchCount; i++) {
    const px = tileHashFloat(i, 11, 3) * worldW;
    const py = tileHashFloat(i, 29, 7) * worldH;
    const rx = 100 + tileHashFloat(i, 41, 13) * 180;
    const ry = 65 + tileHashFloat(i, 53, 17) * 120;
    const kind = i % 3;
    const color = kind === 0 ? 0xb4c87b : kind === 1 ? 0x849a54 : 0xa8be70;
    const baseAlpha = kind === 0 ? 0.085 : kind === 1 ? 0.07 : 0.075;
    // Outer soft feathered halo + inner irregular lobe so edges dissolve like watercolor
    g.ellipse(px, py, rx * 1.18, ry * 1.18).fill({ color, alpha: baseAlpha * 0.55 });
    g.ellipse(px, py, rx * 0.88, ry * 0.88).fill({ color, alpha: baseAlpha });
    g.ellipse(px + rx * 0.38, py + ry * 0.2, rx * 0.68, ry * 0.56).fill({
      color,
      alpha: baseAlpha * 0.8,
    });
  }

  // 3. Seeded-Jitter Dirt Footpaths (natural hand-drawn wobbly borders, zero rigid capsules)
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

  // Pass A: Soft muted earthy shoulder border
  for (const seg of pathSegments) {
    const outer = buildJitteredRectPoly(
      seg.x0 - 4,
      seg.y0 - 4,
      seg.x1 + 4,
      seg.y1 + 4,
      20,
      4.5,
      seg.seed
    );
    g.poly(outer, true)
      .fill(PALETTE.dirtPathEdge)
      .stroke({ width: 1.5, color: 0x8c7148, alpha: 0.45, join: 'round' });
  }

  // Pass B: Warm sandy-ochre footpath interior
  for (const seg of pathSegments) {
    const inner = buildJitteredRectPoly(
      seg.x0,
      seg.y0,
      seg.x1,
      seg.y1,
      20,
      4.0,
      seg.seed
    );
    g.poly(inner, true).fill(PALETTE.dirtPath);

    // Subtle sunlit worn center strip
    const midY = (seg.y0 + seg.y1) * 0.5;
    const midX = (seg.x0 + seg.x1) * 0.5;
    const spanX = Math.max(16, (seg.x1 - seg.x0) * 0.36);
    const spanY = Math.max(12, (seg.y1 - seg.y0) * 0.28);
    g.ellipse(midX, midY, spanX, spanY).fill({ color: 0xead4a6, alpha: 0.38 });
  }

  // Pass C: Seam-breaking grass tufts & tiny pebbles overlapping path borders
  for (let sIdx = 0; sIdx < pathSegments.length; sIdx++) {
    const seg = pathSegments[sIdx];
    const width = seg.x1 - seg.x0;
    const steps = Math.max(2, Math.floor(width / 54));
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      const bx = seg.x0 + t * width + seededJitter(i, 10, seg.seed + 91);
      const topY = seg.y0 + seededJitter(i, 4, seg.seed + 111);
      const botY = seg.y1 + seededJitter(i, 4, seg.seed + 131);

      if ((i + sIdx) % 2 === 0) {
        drawSeamGrassTuft(g, bx, topY + 2, 0.92, 0x5c7938);
      } else {
        g.ellipse(bx, topY + 1, 3.6, 2.3)
          .fill(PALETTE.terraceStoneLight)
          .stroke({ width: 1.0, color: 0x6e685e, alpha: 0.8 });
        g.circle(bx + 6, topY + 3, 1.8).fill(PALETTE.dirtPathEdge);
      }

      if ((i + sIdx) % 3 !== 1) {
        drawSeamGrassTuft(g, bx + 12, botY + 3, 0.95, 0x587334);
      }
      if ((i + sIdx) % 2 === 1) {
        g.ellipse(bx - 6, botY - 1, 3.2, 2.0)
          .fill(PALETTE.terraceStone)
          .stroke({ width: 1.0, color: 0x676259, alpha: 0.75 });
      }
    }
    // Scattered subtle worn dirt pebbles inside path
    const pebbleCount = Math.max(4, Math.floor((width * (seg.y1 - seg.y0)) / 4200));
    for (let p = 0; p < pebbleCount; p++) {
      const px = seg.x0 + 12 + tileHashFloat(p, sIdx, 301) * Math.max(10, width - 24);
      const py = seg.y0 + 10 + tileHashFloat(p, sIdx, 317) * Math.max(8, seg.y1 - seg.y0 - 20);
      g.ellipse(px, py, 2.3, 1.6).fill({ color: 0xb59560, alpha: 0.75 });
    }
  }

  // 4. Organic Meadow Grass Blades, Clovers & Occasional Tiny Wildflower Dots (non-path, non-water)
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
        // Subtle cream highland blossom dot along meadow outskirts
        const fx = x + 16 + (h % 32);
        const fy = y + 16 + ((h >>> 6) % 32);
        g.circle(fx, fy, 2.1).fill({ color: PALETTE.parchment, alpha: 0.82 });
        g.circle(fx, fy, 0.9).fill(0xe6be4c);
      }
    }
  }

  // 5. Seeded-Jitter West Winding Stream Bed & Organic Riverbanks
  const streamCenter = (y: number) => 128 + Math.sin(y * 0.0085) * 14;
  const bankOuterL: number[] = [];
  const bankInnerL: number[] = [];
  const bankInnerR: number[] = [];
  const bankOuterR: number[] = [];
  const shorePointsL: Array<{ x: number; y: number }> = [];
  const shorePointsR: Array<{ x: number; y: number }> = [];

  let bankIdx = 0;
  for (let y = -16; y <= worldH + 16; y += 22) {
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

  // Warm sandy riverbank embankment (Tier 2 earthy border instead of harsh heavy ink)
  g.poly([...bankOuterL, ...bankOuterR], true)
    .fill(0xc9a36f)
    .stroke({ width: 1.8, color: 0x6b4e33, join: 'round' });
  // Subtle dark bank rim just above water surface
  g.poly([...bankInnerL, ...bankInnerR], true)
    .fill(PALETTE.waterMid)
    .stroke({ width: 2.2, color: PALETTE.waterDeep, join: 'round' });

  // Riverbank seam breakers: shore pebbles & grass tufts overlapping left/right riverbanks
  const bridgeMinY = landmarks.bridgeRow * TILE_SIZE - 14;
  const bridgeMaxY = (landmarks.bridgeRow + 1) * TILE_SIZE + 14;
  const wallMinY = map.wallRow * TILE_SIZE - 10;
  const wallMaxY = (map.wallRow + 1) * TILE_SIZE + 18;

  const drawBankAccent = (pt: { x: number; y: number }, side: -1 | 1, idx: number) => {
    if (pt.y > bridgeMinY && pt.y < bridgeMaxY) return;
    if (pt.y > wallMinY && pt.y < wallMaxY) return;
    const h = tileHash(idx, side === -1 ? 13 : 29, 88);
    if (h % 3 === 0) {
      // Mossy river stone pair straddling bank seam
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

  // Decorative smooth stepping stones inside the stream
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

  // 6. Retaining stone terrace wall (deterministic 3-variant hash) & wooden stairs along wallRow
  const wallY = map.wallRow;
  const wallVariants = [
    registry.terrace_wall_0,
    registry.terrace_wall_1,
    registry.terrace_wall_2,
  ];
  for (let tx = 0; tx < map.cols; tx++) {
    const tile = tiles[wallY][tx];
    if (tile.terrain === 'terrace_wall') {
      const variantTex = wallVariants[tileHash(tx, wallY, 17) % wallVariants.length];
      const s = new Sprite(variantTex);
      s.anchor.set(0.5, 0.5);
      s.scale.set(WORLD_SPRITE_SCALE);
      s.position.set(tx * TILE_SIZE + 32, wallY * TILE_SIZE + 32);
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
