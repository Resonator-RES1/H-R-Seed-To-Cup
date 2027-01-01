import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { createSeededRng, hashSeed } from './prng';
import {
  SurfaceWashLibrary,
  addCraftShape,
  bakeCraftContainer,
  darkenHex,
  organicEllipsePoints,
  organicPolyPoints,
  organicRoundedRectPoints,
  shiftHex,
} from './proceduralCraft';
import { PALETTE, STROKE_INNER, STROKE_OUTER, du } from './worldConfig';

const INK = PALETTE.espressoInk;

const tier1Stroke = (width = STROKE_OUTER * 1.1) => ({
  width,
  color: INK,
  join: 'round' as const,
  cap: 'round' as const,
});

const tier2Stroke = (color: number, width = STROKE_INNER * 1.15) => ({
  width,
  color,
  join: 'round' as const,
  cap: 'round' as const,
});

export type CropVarietalKind = 'arabica' | 'bourbon' | 'geisha';
export type DryingRackVisualState =
  | 'empty'
  | 'drying'
  | 'drying_bourbon'
  | 'drying_geisha'
  | 'ready';

/**
 * 16x16 grid-aligned tilled soil bed (3 deterministic variants, dry & wet).
 * Rough soil wash + organic hand-hoed borders + varied furrow wave & pebbles.
 */
export function bakeSoilTile(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  wet: boolean,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(wet ? 410 : 310, variant, 19);
  const rng = createSeededRng(seed);

  const base = wet ? PALETTE.soilWet : PALETTE.soilDry;
  const ridge = wet ? PALETTE.soilWetDark : PALETTE.soilDryDark;
  const borderCol = wet ? 0x3a2215 : 0x67432a;
  const hi = wet ? 0x845a40 : 0xc0916b;

  // Soft earth halo so hoed soil blends naturally into the meadow
  const halo = new Graphics();
  const haloPts = organicRoundedRectPoints(du(0.75), du(0.75), du(14.5), du(14.5), du(2.8), seed + 5, 0.9);
  halo.poly(haloPts, true).fill({ color: borderCol, alpha: 0.22 });
  c.addChild(halo);

  // Main hoed soil pad with rough mineral wash & delicate bottom-right shadow
  const bedPts = organicRoundedRectPoints(du(1.25), du(1.25), du(13.5), du(13.5), du(2.4), seed + 13, 0.85);
  addCraftShape(c, washLib, {
    points: bedPts,
    fill: base,
    seed: seed + 17,
    finish: 'rough',
    washAlpha: wet ? 0.36 : 0.32,
    highlightAlpha: wet ? 0.14 : 0.22,
    shadowAlpha: wet ? 0.26 : 0.2,
    shadowDepth: du(0.85),
    highlightDepth: du(0.55),
    hatch: true,
    hatchColor: darkenHex(base, 0.58),
    hatchAlpha: 0.22,
    hatchSpacing: du(1.25),
    contourWidth: STROKE_INNER * 1.65,
    contourVariance: 0.24,
    contourColor: borderCol,
    drawClippedDetails: (g) => {
      // 4 organically undulating hand-hoed furrow rows
      const rowYs = [du(4), du(7), du(10), du(12.75)];
      for (let r = 0; r < rowYs.length; r++) {
        const y = rowYs[r] + (rng() - 0.5) * du(0.35);
        const wave1 = (rng() - 0.5) * du(0.9);
        const wave2 = (rng() - 0.5) * du(0.9);
        g.moveTo(du(2.5), y)
          .quadraticCurveTo(du(6), y + wave1, du(8.2), y)
          .quadraticCurveTo(du(11), y + wave2, du(13.5), y)
          .stroke(tier2Stroke(ridge, STROKE_INNER * 1.55));
        // Sunlit top-left ridge crest highlight
        g.moveTo(du(3.1), y - du(0.6))
          .quadraticCurveTo(du(6), y - du(0.6) + wave1 * 0.5, du(8.2), y - du(0.55))
          .stroke(tier2Stroke(hi, STROKE_INNER * 1.0));
      }

      // Organic clods & tiny pebbles
      for (let p = 0; p < 5; p++) {
        const px = du(3 + rng() * 10);
        const py = du(3 + rng() * 10);
        const pr = du(0.3 + rng() * 0.25);
        g.ellipse(px, py, pr * 1.25, pr).fill(p % 2 === 0 ? ridge : shiftHex(base, -18, -14, -10));
      }

      if (wet) {
        const px = du(7.8 + (variant - 1) * 0.65);
        const py = du(8.1 + (variant === 2 ? -0.5 : 0.3));
        g.ellipse(px, py + du(0.35), du(3.8), du(2.5)).fill({ color: 0x452d21, alpha: 0.58 });
        g.ellipse(px - du(0.25), py, du(3.1), du(1.95)).fill({ color: PALETTE.soilPuddle, alpha: 0.54 });
        g.ellipse(px - du(1.2), py - du(0.6), du(1.2), du(0.55)).fill({ color: 0xd5effa, alpha: 0.68 });
        g.circle(px + du(1.5), py + du(0.75), du(0.45)).fill({ color: 0xd5effa, alpha: 0.52 });
      }
    },
  });

  return bakeCraftContainer(renderer, c, 64, 64);
}

/**
 * 3-variant Mossy Highland Boulder (64x64 logical -> 128x128 baked).
 * Rough granite surface wash, top-left warm highlight, cool shadow band + pen hatching,
 * organic variable-width ink silhouette, and variant moss placement.
 */
export function bakeBoulder(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(520, variant, 37);

  const rawShapes: number[][] = [
    [du(2.5), du(13), du(3.2), du(7.5), du(6.5), du(4.7), du(11), du(5.7), du(13), du(10), du(12), du(13.2)],
    [du(2.2), du(13.2), du(3.8), du(6.5), du(8.2), du(4.4), du(12.2), du(6.4), du(13.5), du(11), du(11.4), du(13.5)],
    [du(2.8), du(12.8), du(2.9), du(8.2), du(5.6), du(5.2), du(9.8), du(4.6), du(13.1), du(8.6), du(12.4), du(13.2)],
  ];
  const stoneTone =
    variant === 1
      ? shiftHex(PALETTE.terraceStone, 6, 4, 2)
      : variant === 2
        ? shiftHex(PALETTE.terraceStone, -7, -5, 2)
        : PALETTE.terraceStone;

  const mainPts = organicPolyPoints(rawShapes[variant], seed + 7, 0.75);
  addCraftShape(c, washLib, {
    points: mainPts,
    fill: stoneTone,
    seed: seed + 11,
    finish: 'rough',
    washAlpha: 0.42,
    highlightAlpha: 0.34,
    shadowAlpha: 0.28,
    shadowDepth: du(1.2),
    highlightDepth: du(0.75),
    hatch: true,
    hatchColor: darkenHex(stoneTone, 0.52),
    hatchAlpha: 0.36,
    hatchSpacing: du(0.95),
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.34,
    drawClippedDetails: (g) => {
      // Subtle weathered rock facet & fissure
      const fx = variant === 1 ? du(6.8) : du(5.8);
      g.moveTo(fx, du(9.2))
        .lineTo(fx + du(2.3), du(10.2))
        .lineTo(fx + du(3.1), du(11.8))
        .stroke(tier2Stroke(darkenHex(stoneTone, 0.56), STROKE_INNER * 1.1));
    },
    drawInnerDetails: (g) => {
      // Organic sage moss cushion draping the upper crest
      const mx = variant === 0 ? du(7.8) : variant === 1 ? du(8.8) : du(7.2);
      const mossPts = organicEllipsePoints(mx, du(6.1), du(2.6), du(1.25), seed + 41, 0.16, 14);
      g.poly(mossPts, true)
        .fill(variant === 2 ? 0x6f9246 : 0x7c9f4e)
        .stroke(tier2Stroke(0x466227, STROKE_INNER * 1.15));
      g.ellipse(mx - du(0.6), du(5.7), du(1.1), du(0.45)).fill({ color: 0xa4c66c, alpha: 0.6 });
    },
  });

  // Companion pebble tucked on lower right (or lower left on variant 2)
  const px = variant === 2 ? du(3.6) : du(12.4);
  const pebblePts = organicEllipsePoints(px, du(12.7), du(2.1), du(1.4), seed + 61, 0.14, 12);
  addCraftShape(c, washLib, {
    points: pebblePts,
    fill: PALETTE.terraceStoneLight,
    seed: seed + 67,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.3,
    shadowAlpha: 0.24,
    shadowDepth: du(0.65),
    highlightDepth: du(0.45),
    hatch: false,
    contourWidth: STROKE_OUTER * 1.0,
    contourVariance: 0.28,
  });

  return bakeCraftContainer(renderer, c, 64, 64);
}

/**
 * 3-variant Fallen Cedar Log (72x64 logical -> 144x128 baked).
 * Rough bark wash, shadow hatching, organic crooked ends, and variant side twig / moss tuft.
 */
export function bakeFallenLog(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(630, variant, 53);

  // Small broken branch stub sticking up (shifted by variant)
  const stubX = variant === 0 ? du(9.2) : variant === 1 ? du(11.4) : du(7.6);
  const stubPts = organicPolyPoints(
    [stubX, du(6.6), stubX + du(1.9), du(4.2), stubX + du(3.1), du(4.9), stubX + du(1.5), du(7.4)],
    seed + 3,
    0.45
  );
  addCraftShape(c, washLib, {
    points: stubPts,
    fill: PALETTE.woodMid,
    seed: seed + 5,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.24,
    shadowAlpha: 0.22,
    contourWidth: STROKE_OUTER * 1.0,
    contourVariance: 0.28,
  });

  // Main fallen trunk body
  const logTone =
    variant === 1 ? shiftHex(PALETTE.woodMid, -8, -6, -4) : variant === 2 ? shiftHex(PALETTE.woodMid, 7, 4, 2) : PALETTE.woodMid;
  const bodyPts = organicRoundedRectPoints(du(2.5), du(6.75), du(13), du(5.75), du(2.4), seed + 17, 0.8);
  addCraftShape(c, washLib, {
    points: bodyPts,
    fill: logTone,
    seed: seed + 23,
    finish: 'rough',
    washAlpha: 0.36,
    highlightAlpha: 0.28,
    shadowAlpha: 0.28,
    shadowDepth: du(1.1),
    highlightDepth: du(0.75),
    hatch: true,
    hatchColor: darkenHex(logTone, 0.5),
    hatchAlpha: 0.34,
    hatchSpacing: du(1.0),
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.3,
    drawClippedDetails: (g) => {
      // Bark furrows (Tier 2)
      g.moveTo(du(6.2), du(8.6))
        .quadraticCurveTo(du(9.2), du(8.3), du(12.2), du(8.8))
        .stroke(tier2Stroke(darkenHex(logTone, 0.54), STROKE_INNER * 1.15));
      g.moveTo(du(7.4), du(10.1))
        .quadraticCurveTo(du(10.6), du(10.5), du(13.6), du(9.9))
        .stroke(tier2Stroke(darkenHex(logTone, 0.54), STROKE_INNER * 1.15));
      if (variant === 1) {
        // Tiny mossy patch on weathered log
        g.ellipse(du(10.5), du(7.3), du(1.8), du(0.7)).fill({ color: 0x739649, alpha: 0.88 });
      }
    },
  });

  // Cut end face with organic heartwood growth rings
  const endPts = organicEllipsePoints(du(4.25), du(9.6), du(2.1), du(2.8), seed + 41, 0.08, 16);
  addCraftShape(c, washLib, {
    points: endPts,
    fill: 0xdeb988,
    seed: seed + 47,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.22,
    shadowAlpha: 0.16,
    contourWidth: STROKE_OUTER * 1.05,
    contourVariance: 0.24,
    drawClippedDetails: (g) => {
      g.ellipse(du(4.25), du(9.6), du(1.25), du(1.75)).stroke(tier2Stroke(0x9a7046, STROKE_INNER * 1.05));
      g.ellipse(du(4.25), du(9.6), du(0.55), du(0.8)).stroke(tier2Stroke(0x9a7046, STROKE_INNER * 0.95));
    },
  });

  return bakeCraftContainer(renderer, c, 72, 64);
}

function drawCraftedLeaf(
  g: Graphics,
  cx: number,
  cy: number,
  angle: number,
  len: number,
  wid: number,
  color: number,
  outerTier: boolean,
  innerRibColor?: number
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tipX = cx + cos * len;
  const tipY = cy + sin * len;
  const midX = cx + cos * (len * 0.52);
  const midY = cy + sin * (len * 0.52);
  const perpX = -sin * wid;
  const perpY = cos * wid;

  g.moveTo(cx, cy)
    .quadraticCurveTo(midX + perpX, midY + perpY, tipX, tipY)
    .quadraticCurveTo(midX - perpX, midY - perpY, cx, cy)
    .closePath()
    .fill(color)
    .stroke(outerTier ? tier1Stroke(STROKE_OUTER * 0.96) : tier2Stroke(darkenHex(color, 0.52), STROKE_INNER * 1.1));

  // Subtle sunlit highlight streak along upper edge
  g.moveTo(cx + cos * (len * 0.18) - sin * (wid * 0.24), cy + sin * (len * 0.18) + cos * (wid * 0.24))
    .lineTo(cx + cos * (len * 0.62) - sin * (wid * 0.16), cy + sin * (len * 0.62) + cos * (wid * 0.16))
    .stroke({ width: STROKE_INNER * 0.85, color: 0xf7f2c8, alpha: 0.28, cap: 'round' });

  if (innerRibColor !== undefined) {
    g.moveTo(cx + cos * (len * 0.14), cy + sin * (len * 0.14))
      .lineTo(cx + cos * (len * 0.72), cy + sin * (len * 0.72))
      .stroke(tier2Stroke(innerRibColor, STROKE_INNER * 0.9));
  }
}

/**
 * 3-variant Wild Highland Weed Tuft (64x64 logical -> 128x128 baked).
 */
export function bakeWeed(
  renderer: Renderer,
  _washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const g = new Graphics();
  const seed = hashSeed(710, variant, 29);
  const rng = createSeededRng(seed);

  const cx = du(8);
  const by = du(13);
  const blades: [number, number, number, number, boolean][] = [
    [-2.75, du(5.4), du(1.5), 0x4b7937, true],
    [-2.25, du(6.4), du(1.75), 0x659b49, true],
    [-1.62, du(6.8), du(1.8), 0x78b155, true],
    [-1.05, du(6.2), du(1.65), 0x598840, true],
    [-0.45, du(5.2), du(1.45), 0x446d32, true],
    [-1.95, du(4.5), du(1.35), 0x8ac062, false],
    [-1.25, du(4.8), du(1.35), 0x6da14c, false],
  ];

  for (const [angle, len, wid, col, outer] of blades) {
    const a = angle + (rng() - 0.5) * 0.2;
    const l = len * (0.9 + rng() * 0.22);
    const w = wid * (0.92 + rng() * 0.18);
    drawCraftedLeaf(g, cx + (rng() - 0.5) * du(0.6), by - du(0.75), a, l, w, col, outer, darkenHex(col, 0.62));
  }

  // Variant 2 gets tiny dandelion/meadow blossom dots for organic meadow life
  if (variant === 2) {
    g.circle(cx - du(2.1), by - du(5.8), du(0.55)).fill(0xfff1c4).stroke(tier2Stroke(0x9a8248, 0.8));
    g.circle(cx + du(2.4), by - du(4.9), du(0.45)).fill(0xf3c95b).stroke(tier2Stroke(0x8e6b21, 0.8));
  }

  c.addChild(g);
  return bakeCraftContainer(renderer, c, 64, 64);
}

/**
 * 3-variant Meadow Shrub / Bush (64x60 logical -> 128x120 baked).
 * Clipped rough foliage wash, warm top-left crown highlight, cool shaded lower lobes, variable ink.
 */
export function bakeBush(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(820, variant, 41);
  const cx = du(8);

  const leftPts = organicEllipsePoints(cx - du(3), du(10.2), du(3.3), du(3.1), seed + 3, 0.12, 16);
  const rightPts = organicEllipsePoints(cx + du(3), du(10.3), du(3.2), du(3.0), seed + 11, 0.12, 16);
  const topPts = organicEllipsePoints(
    cx + (variant === 1 ? -du(0.4) : variant === 2 ? du(0.4) : 0),
    du(8.5),
    du(4.1),
    du(3.8),
    seed + 19,
    0.11,
    18
  );

  addCraftShape(c, washLib, {
    points: leftPts,
    fill: 0x4e7c44,
    seed: seed + 3,
    finish: 'rough',
    washAlpha: 0.26,
    highlightAlpha: 0.22,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER * 1.05,
    contourVariance: 0.3,
  });
  addCraftShape(c, washLib, {
    points: rightPts,
    fill: 0x3d6736,
    seed: seed + 11,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.14,
    shadowAlpha: 0.3,
    hatch: true,
    hatchColor: 0x224120,
    hatchAlpha: 0.32,
    hatchSpacing: du(1.0),
    contourWidth: STROKE_OUTER * 1.05,
    contourVariance: 0.3,
  });
  addCraftShape(c, washLib, {
    points: topPts,
    fill: variant === 2 ? 0x5c8f4b : 0x649751,
    seed: seed + 19,
    finish: 'rough',
    washAlpha: 0.25,
    highlightAlpha: 0.32,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER * 1.08,
    contourVariance: 0.28,
    drawClippedDetails: (g) => {
      g.ellipse(cx - du(1.3), du(7.2), du(2.1), du(1.5)).fill({ color: 0x89be6b, alpha: 0.62 });
      g.moveTo(cx - du(2.1), du(10.1))
        .quadraticCurveTo(cx, du(11.1), cx + du(2.1), du(10.1))
        .stroke(tier2Stroke(0x31562b, STROKE_INNER * 1.1));
      if (variant === 1) {
        g.circle(cx + du(1.2), du(7.9), du(0.45)).fill(0xf7ecd2);
        g.circle(cx - du(1.8), du(9.0), du(0.4)).fill(0xf7ecd2);
      }
    },
  });

  return bakeCraftContainer(renderer, c, 64, 60);
}

/**
 * 3-variant Hand-Laid Highland Flagstone Path (64x64 logical -> 128x128 baked).
 * Rough mineral wash + warm top-left stone bevels + soft Tier 2 mortar seams + moss flecks.
 */
export function bakeStonePath(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(910, variant, 61);

  const bed = new Graphics();
  const bedPts = organicRoundedRectPoints(du(1), du(1), du(14), du(14), du(2.4), seed + 2, 0.7);
  bed.poly(bedPts, true).fill({ color: 0xb9aa8c, alpha: 0.36 });
  c.addChild(bed);

  const layouts: Array<Array<[number, number, number, number, number, number]>> = [
    [
      [du(1.5), du(1.5), du(6.2), du(4.2), du(1.2), 0xa8a398],
      [du(8.5), du(1.5), du(6.0), du(3.8), du(1.2), 0x999489],
      [du(1.5), du(6.5), du(4.5), du(4.0), du(1.1), 0x959086],
      [du(6.75), du(6.0), du(7.75), du(4.25), du(1.2), 0xb2ada1],
      [du(2.0), du(11.2), du(6.75), du(3.3), du(1.1), 0xa29d92],
      [du(9.5), du(11.0), du(5.0), du(3.5), du(1.1), 0x938e84],
    ],
    [
      [du(1.5), du(1.5), du(4.6), du(4.5), du(1.1), 0x9d988d],
      [du(6.9), du(1.5), du(7.5), du(4.0), du(1.2), 0xafa99d],
      [du(1.5), du(6.8), du(7.6), du(3.8), du(1.2), 0xa6a196],
      [du(9.8), du(6.2), du(4.7), du(4.4), du(1.1), 0x969186],
      [du(1.8), du(11.2), du(5.6), du(3.3), du(1.1), 0x948f85],
      [du(8.1), du(11.2), du(6.3), du(3.3), du(1.1), 0xa8a397],
    ],
    [
      [du(1.6), du(1.6), du(7.2), du(3.9), du(1.2), 0xaca79b],
      [du(9.5), du(1.6), du(4.9), du(4.4), du(1.1), 0x989388],
      [du(1.5), du(6.2), du(5.4), du(4.3), du(1.1), 0x9c978c],
      [du(7.6), du(6.6), du(6.9), du(3.8), du(1.2), 0xb0aba0],
      [du(1.8), du(11.1), du(6.2), du(3.4), du(1.1), 0xa09b90],
      [du(8.8), du(11.0), du(5.6), du(3.5), du(1.1), 0x938e83],
    ],
  ];

  const stones = layouts[variant];
  stones.forEach(([x, y, w, h, r, col], idx) => {
    const sh = new Graphics();
    const shPts = organicRoundedRectPoints(x, y + du(0.45), w, h, r, seed + idx * 17, 0.45);
    sh.poly(shPts, true).fill({ color: 0x575249, alpha: 0.44 });
    c.addChild(sh);

    const pts = organicRoundedRectPoints(x, y, w, h, r, seed + idx * 17, 0.45);
    addCraftShape(c, washLib, {
      points: pts,
      fill: col,
      seed: seed + idx * 31,
      finish: 'rough',
      washAlpha: 0.34,
      highlightAlpha: 0.32,
      shadowAlpha: 0.22,
      shadowDepth: du(0.55),
      highlightDepth: du(0.5),
      hatch: idx % 3 === 0,
      hatchColor: darkenHex(col, 0.58),
      hatchAlpha: 0.22,
      hatchSpacing: du(1.0),
      contourWidth: STROKE_INNER * 1.35,
      contourVariance: 0.2,
      contourColor: 0x625d54,
    });
  });

  // Tiny moss specks nestled into flagstone mortar joints
  const moss = new Graphics();
  moss.circle(du(8), du(5.8), du(0.48)).fill({ color: 0x6c8c42, alpha: 0.68 });
  moss.circle(du(9.1), du(10.7), du(0.42)).fill({ color: 0x6c8c42, alpha: 0.62 });
  if (variant === 1) {
    moss.circle(du(6.3), du(6.2), du(0.38)).fill({ color: 0x7c9c4e, alpha: 0.64 });
  }
  c.addChild(moss);

  return bakeCraftContainer(renderer, c, 64, 64);
}

/**
 * 3-variant Stone Retaining Terrace Wall (64x64 logical -> 128x128 baked).
 * Rough alpine stone masonry with clipped wash, top-left lighting, subtle shadow hatching,
 * and an organic overhanging meadow grass lip.
 */
export function bakeTerraceWall(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(1040, variant, 79);

  const mortar = new Graphics();
  mortar.rect(0, du(4.5), du(16), du(11.5)).fill(0x5a564e);
  c.addChild(mortar);

  const shifts: Array<[number, number, number]> =
    variant === 0
      ? [[0, 0, 0], [-6, -4, 2], [6, 5, 2], [4, 2, 0], [-5, -5, -2], [5, 4, 1], [-4, -3, 2], [3, 3, 0], [-6, -6, -4]]
      : variant === 1
        ? [[7, 6, 3], [-8, -6, 0], [2, 2, 1], [-5, -5, -2], [8, 6, 2], [-4, -2, 3], [5, 4, 2], [-7, -6, -2], [4, 3, 0]]
        : [[-7, -6, 2], [6, 5, 1], [-4, -3, 0], [8, 6, 2], [-6, -5, 1], [3, 3, 2], [-5, -5, -2], [7, 5, 1], [-3, -2, 3]];

  const stones: [number, number, number, number, number][] = [
    [1, 22, 21, 13, PALETTE.terraceStone],
    [22, 22, 21, 14, PALETTE.terraceStoneLight],
    [43, 22, 20, 13, PALETTE.terraceStone],
    [1, 36, 15, 13, PALETTE.terraceStoneLight],
    [16, 36, 24, 13, PALETTE.terraceStone],
    [40, 36, 23, 13, PALETTE.terraceStoneDark],
    [1, 49, 23, 13, PALETTE.terraceStone],
    [24, 49, 19, 13, PALETTE.terraceStoneDark],
    [43, 49, 20, 13, PALETTE.terraceStoneLight],
  ];

  stones.forEach(([x, y, w, h, baseCol], i) => {
    const [dr, dg, db] = shifts[i];
    const col = shiftHex(baseCol, dr, dg, db);
    const pts = organicRoundedRectPoints(x, y, w, h, 4.5, seed + i * 23, 0.45);
    addCraftShape(c, washLib, {
      points: pts,
      fill: col,
      seed: seed + i * 37,
      finish: 'rough',
      washAlpha: 0.36,
      highlightAlpha: 0.3,
      shadowAlpha: 0.25,
      shadowDepth: 2.2,
      highlightDepth: 1.8,
      hatch: i >= 5,
      hatchColor: darkenHex(col, 0.52),
      hatchAlpha: 0.26,
      hatchSpacing: 3.8,
      contourWidth: STROKE_INNER * 1.25,
      contourVariance: 0.18,
      contourColor: 0x524e47,
    });
  });

  // Ground contact shadow, overhang cast shadow, and organic overhanging terrace grass lip
  const trim = new Graphics();
  trim.rect(0, 59, 64, 5).fill({ color: INK, alpha: 0.24 });
  trim.moveTo(0, 62.5).lineTo(64, 62.5).stroke(tier2Stroke(0x47433c, 1.4));
  trim.rect(0, 19, 64, 6).fill({ color: 0x2f2523, alpha: 0.34 });

  const grassCol = 0x9fb36c;
  trim
    .moveTo(0, 18)
    .quadraticCurveTo(8, 24, 16, 19)
    .quadraticCurveTo(25, 25, 34, 19)
    .quadraticCurveTo(44, 24, 52, 19)
    .quadraticCurveTo(58, 23, 64, 18)
    .lineTo(64, 0)
    .lineTo(0, 0)
    .closePath()
    .fill(grassCol);
  trim
    .moveTo(0, 18)
    .quadraticCurveTo(8, 24, 16, 19)
    .quadraticCurveTo(25, 25, 34, 19)
    .quadraticCurveTo(44, 24, 52, 19)
    .quadraticCurveTo(58, 23, 64, 18)
    .stroke(tier2Stroke(0x546932, 1.6));

  const sprigX1 = variant === 1 ? 18 : 14;
  const sprigX2 = variant === 2 ? 42 : 47;
  trim
    .moveTo(sprigX1, 13)
    .lineTo(sprigX1 - 2, 7)
    .moveTo(sprigX1, 13)
    .lineTo(sprigX1 + 3, 8)
    .stroke(tier2Stroke(0x5b7537, 1.25));
  trim
    .moveTo(sprigX2, 13)
    .lineTo(sprigX2 - 2, 8)
    .moveTo(sprigX2, 13)
    .lineTo(sprigX2 + 3, 9)
    .stroke(tier2Stroke(0x5b7537, 1.25));
  c.addChild(trim);

  return bakeCraftContainer(renderer, c, 64, 64);
}

/**
 * Hand-crafted Storage Chest (64x64 logical -> 128x128 baked) aligned on 16x16 (`du`) grid.
 */
export function bakeStorageChest(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const c = new Container();
  const seed = 1123;

  // Lower cedar trunk body
  const basePts = organicRoundedRectPoints(du(2.5), du(6.5), du(11), du(7.5), du(1.4), seed + 3, 0.45);
  addCraftShape(c, washLib, {
    points: basePts,
    fill: PALETTE.woodMid,
    seed: seed + 7,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.2,
    shadowAlpha: 0.28,
    shadowDepth: du(1.0),
    hatch: true,
    hatchColor: darkenHex(PALETTE.woodMid, 0.52),
    hatchAlpha: 0.26,
    hatchSpacing: du(1.0),
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      g.moveTo(du(3), du(9.2)).lineTo(du(13), du(9.2)).stroke(tier2Stroke(0x694224, STROKE_INNER * 1.1));
      g.moveTo(du(3), du(11.5)).lineTo(du(13), du(11.5)).stroke(tier2Stroke(0x694224, STROKE_INNER * 1.1));
    },
  });

  // Domed cedar lid
  const lidPts = organicRoundedRectPoints(du(2.0), du(3.25), du(12), du(4.25), du(1.6), seed + 19, 0.42);
  addCraftShape(c, washLib, {
    points: lidPts,
    fill: PALETTE.woodLight,
    seed: seed + 23,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.34,
    shadowAlpha: 0.22,
    highlightDepth: du(0.75),
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      g.moveTo(du(2.8), du(5.8)).lineTo(du(13.2), du(5.8)).stroke(tier2Stroke(0x875832, STROKE_INNER * 1.05));
    },
  });

  // Forged iron bands, rivets & warm brass lock clasp
  const hw = new Graphics();
  hw.roundRect(du(3.75), du(3.25), du(1.5), du(10.75), du(0.5))
    .fill(0x7a756c)
    .stroke(tier2Stroke(0x45403a, STROKE_INNER * 1.15));
  hw.roundRect(du(10.75), du(3.25), du(1.5), du(10.75), du(0.5))
    .fill(0x7a756c)
    .stroke(tier2Stroke(0x45403a, STROKE_INNER * 1.15));
  for (const rx of [du(4.5), du(11.5)]) {
    for (const ry of [du(4.5), du(6.25), du(8.5), du(12.25)]) {
      hw.circle(rx, ry, du(0.32)).fill(0xdcd5c8);
    }
  }
  hw.roundRect(du(6.75), du(6.0), du(2.5), du(3.25), du(0.7))
    .fill(PALETTE.bourbonGold)
    .stroke(tier1Stroke(STROKE_OUTER * 0.95));
  hw.circle(du(8), du(7.65), du(0.42)).fill(INK);
  c.addChild(hw);

  return bakeCraftContainer(renderer, c, 64, 64);
}

function drawBlossom(g: Graphics, x: number, y: number, r: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    g.ellipse(x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65, r * 0.48, r * 0.32)
      .fill(PALETTE.blossomWhite)
      .stroke(tier2Stroke(0x8e7c64, 0.95));
  }
  g.circle(x, y, r * 0.34).fill(PALETTE.blossomCenter).stroke(tier2Stroke(0xa6791b, 0.9));
}

function drawCherryCluster(
  g: Graphics,
  x: number,
  y: number,
  varietal: CropVarietalKind
): void {
  const berries = [
    [x - 3, y],
    [x + 3, y + 1],
    [x, y - 3.5],
  ];
  const fillCol =
    varietal === 'geisha'
      ? PALETTE.geishaPearl
      : varietal === 'bourbon'
        ? PALETTE.bourbonGold
        : PALETTE.cherryRed;
  const hiCol =
    varietal === 'geisha'
      ? PALETTE.geishaHighlight
      : varietal === 'bourbon'
        ? PALETTE.bourbonHighlight
        : PALETTE.cherryHighlight;
  const rimCol =
    varietal === 'geisha'
      ? PALETTE.geishaRim
      : varietal === 'bourbon'
        ? 0x8a640b
        : 0x7a1c13;
  for (const [bx, by] of berries) {
    g.circle(bx, by, 4.1).fill(fillCol).stroke(tier2Stroke(rimCol, 1.2));
    g.circle(bx - 1.2, by - 1.2, 1.45).fill(hiCol);
  }
}

/**
 * 16x16 (`du`) Coffee Bush sprites across Stages 0-3 with 3 deterministic foliage/berry variants.
 */
export function bakeCropStage(
  renderer: Renderer,
  _washLib: SurfaceWashLibrary,
  stage: 0 | 1 | 2 | 3,
  varietal: CropVarietalKind = 'arabica',
  variant: 0 | 1 | 2 = 0
): Texture {
  const c = new Container();
  const g = new Graphics();
  const seed = hashSeed(1240 + stage * 37, variant, varietal === 'geisha' ? 7 : varietal === 'bourbon' ? 5 : 3);
  const rng = createSeededRng(seed);

  const cx = du(10.5); // 42 in 84px logical width
  const baseY = du(20.5); // 82 in 90px logical height

  if (stage === 0) {
    const lean = (variant - 1) * du(0.45);
    g.moveTo(cx, baseY)
      .quadraticCurveTo(cx + lean, baseY - du(2.5), cx + lean * 0.6, baseY - du(4.5))
      .stroke(tier1Stroke(STROKE_OUTER * 1.1));
    drawCraftedLeaf(g, cx + lean * 0.5, baseY - du(3.5), -2.55 + (rng() - 0.5) * 0.14, du(3.5), du(1.4), 0x8cc654, true, 0x568730);
    drawCraftedLeaf(g, cx + lean * 0.5, baseY - du(3.5), -0.55 + (rng() - 0.5) * 0.14, du(3.75), du(1.45), 0x6ea842, true, 0x457326);
    c.addChild(g);
    return bakeCraftContainer(renderer, c, 84, 90);
  }

  if (stage === 1) {
    g.rect(cx - du(0.75), baseY - du(4), du(1.5), du(4)).fill(0x7c5438).stroke(tier1Stroke(STROKE_OUTER));
    const leaves: [number, number, number, number, number, number, boolean][] = [
      [cx + du(1), baseY - du(4), 0.35, du(4.25), du(1.7), 0x1d583d, true],
      [cx, baseY - du(4), -0.45, du(5), du(1.9), 0x246743, true],
      [cx - du(1), baseY - du(4.5), 2.75, du(4.25), du(1.7), 0x3b844e, true],
      [cx, baseY - du(4), -2.7, du(5), du(1.9), 0x459255, true],
      [cx, baseY - du(5.5), -0.95, du(5.5), du(2), 0x377e4b, false],
      [cx, baseY - du(5.5), -2.2, du(5.75), du(2.05), 0x5ca963, false],
      [cx, baseY - du(6), -1.57, du(5.75), du(2.1), 0x6db96c, true],
    ];
    for (const [lx, ly, a, len, wid, col, outer] of leaves) {
      drawCraftedLeaf(g, lx, ly, a + (rng() - 0.5) * 0.12, len * (0.95 + rng() * 0.1), wid, col, outer, 0x1c5436);
    }
    drawBlossom(g, cx + (variant - 1) * du(0.5), baseY - du(6.5), du(1.4));
    c.addChild(g);
    return bakeCraftContainer(renderer, c, 84, 90);
  }

  // Stage 2 & Stage 3 perennial coffee shrub
  g.poly([cx - du(1.25), baseY, cx - du(0.75), baseY - du(5.5), cx + du(0.75), baseY - du(5.5), cx + du(1.25), baseY], true)
    .fill(0x7a4e32)
    .stroke(tier1Stroke(STROKE_OUTER * 1.05));
  g.rect(cx + du(0.1), baseY - du(5), du(0.75), du(4.75)).fill(0x5b3721);

  const crownLeaves: [number, number, number, number, number, number, boolean][] = [
    [cx + du(3), baseY - du(4.5), 0.25, du(5.5), du(2.1), 0x164a38, true],
    [cx + du(3.5), baseY - du(7), -0.32, du(6), du(2.2), 0x1c5d49, true],
    [cx + du(2.25), baseY - du(9.5), -0.92, du(6.25), du(2.25), 0x266f4d, true],
    [cx - du(2.75), baseY - du(4.5), 2.85, du(5.25), du(2.05), 0x2b754f, true],
    [cx - du(3.5), baseY - du(7.25), -2.85, du(6), du(2.2), 0x3f8f57, true],
    [cx - du(2.25), baseY - du(9.75), -2.2, du(6.5), du(2.3), 0x57a662, true],
    [cx, baseY - du(10.5), -1.57, du(7), du(2.55), 0x67b56b, true],
    [cx + du(2.75), baseY - du(6.5), -1.2, du(4.75), du(1.9), 0x348050, false],
    [cx - du(2.75), baseY - du(6.75), -1.95, du(5), du(2.0), 0x68b76c, false],
    [cx + du(1), baseY - du(5.75), -0.62, du(4.5), du(1.8), 0x459258, false],
    [cx - du(1), baseY - du(6), -2.48, du(4.75), du(1.85), 0x76c274, false],
  ];

  for (const [lx, ly, a, len, wid, col, outer] of crownLeaves) {
    const jitterA = a + (rng() - 0.5) * 0.16;
    const jitterLen = len * (0.93 + rng() * 0.14);
    drawCraftedLeaf(g, lx, ly, jitterA, jitterLen, wid, col, outer, 0x174832);
  }

  if (stage === 2) {
    const blossoms: [number, number, number][] = [
      [cx - du(3.75), baseY - du(9), du(1.3)],
      [cx + du(3.25), baseY - du(9.5), du(1.3)],
      [cx, baseY - du(12.5), du(1.4)],
      [cx - du(1.75), baseY - du(6), du(1.2)],
      [cx + du(2.75), baseY - du(6), du(1.25)],
      [cx + du(0.25), baseY - du(8.75), du(1.35)],
    ];
    for (const [bx, by, r] of blossoms) {
      drawBlossom(g, bx + (rng() - 0.5) * du(0.8), by + (rng() - 0.5) * du(0.7), r);
    }
  } else {
    const clusters: [number, number][] = [
      [cx - du(3.75), baseY - du(9)],
      [cx + du(3.5), baseY - du(9.25)],
      [cx, baseY - du(12.5)],
      [cx - du(2.5), baseY - du(6)],
      [cx + du(2.75), baseY - du(5.75)],
      [cx + du(0.25), baseY - du(8.5)],
    ];
    for (const [bx, by] of clusters) {
      drawCherryCluster(g, bx + (rng() - 0.5) * du(0.9), by + (rng() - 0.5) * du(0.7), varietal);
    }
  }

  c.addChild(g);
  return bakeCraftContainer(renderer, c, 84, 90);
}

/**
 * 3-variant Highland Pine Canopy (88x116 logical -> 176x232 baked).
 */
export function bakePineTreeCanopy(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(1350, variant, 23);
  const cx = du(11); // 44

  const tiers: [number, number, number, number][] = [
    [90, 36 + (variant === 1 ? 2 : 0), 36, PALETTE.forestCanopy],
    [68, 30 + (variant === 2 ? -2 : 0), 32, 0x267054],
    [46, 22, 28 + (variant === 0 ? 0 : 2), 0x358864],
  ];

  tiers.forEach(([baseY, halfW, height, col], idx) => {
    const rawPts = [
      cx + (variant - 1) * 1.4,
      baseY - height,
      cx + halfW,
      baseY,
      cx + halfW * 0.42,
      baseY - 3,
      cx,
      baseY + 3.5,
      cx - halfW * 0.42,
      baseY - 3,
      cx - halfW,
      baseY,
    ];
    const pts = organicPolyPoints(rawPts, seed + idx * 17, 0.8);
    addCraftShape(c, washLib, {
      points: pts,
      fill: col,
      seed: seed + idx * 29,
      finish: 'rough',
      washAlpha: 0.28,
      highlightAlpha: 0.26,
      shadowAlpha: 0.28,
      shadowDepth: 4.5,
      hatch: idx === 0,
      hatchColor: 0x103528,
      hatchAlpha: 0.3,
      hatchSpacing: 4.6,
      contourWidth: STROKE_OUTER * 1.12,
      contourVariance: 0.28,
      drawClippedDetails: (g) => {
        g.moveTo(cx - halfW * 0.36, baseY - height * 0.35)
          .quadraticCurveTo(cx, baseY - height * 0.2, cx + halfW * 0.36, baseY - height * 0.35)
          .stroke(tier2Stroke(0x134232, STROKE_INNER * 1.1));
      },
    });
  });

  return bakeCraftContainer(renderer, c, 88, 116);
}

/**
 * 3-variant Sunlit Canopy Tree Crown (88x112 logical -> 176x224 baked).
 */
export function bakeCanopyTreeCanopy(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2
): Texture {
  const c = new Container();
  const seed = hashSeed(1460, variant, 31);
  const cx = du(11); // 44

  const leftPts = organicEllipsePoints(cx - 18, 56 + (variant === 1 ? -2 : 0), 20, 19, seed + 5, 0.11, 18);
  const rightPts = organicEllipsePoints(cx + 18, 56 + (variant === 2 ? -2 : 1), 20, 19, seed + 13, 0.11, 18);
  const topPts = organicEllipsePoints(cx + (variant - 1) * 2, 43, 25, 24, seed + 23, 0.1, 20);

  addCraftShape(c, washLib, {
    points: leftPts,
    fill: PALETTE.forestCanopy,
    seed: seed + 5,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.22,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER * 1.12,
    contourVariance: 0.3,
  });
  addCraftShape(c, washLib, {
    points: rightPts,
    fill: 0x164c3b,
    seed: seed + 13,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.12,
    shadowAlpha: 0.32,
    hatch: true,
    hatchColor: 0x0e3328,
    hatchAlpha: 0.34,
    hatchSpacing: 4.5,
    contourWidth: STROKE_OUTER * 1.12,
    contourVariance: 0.3,
  });
  addCraftShape(c, washLib, {
    points: topPts,
    fill: variant === 2 ? 0x31825b : 0x2d7b57,
    seed: seed + 23,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.32,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.28,
    drawClippedDetails: (g) => {
      g.ellipse(cx - 8, 35, 14, 12).fill({ color: 0x4da872, alpha: 0.72 });
      g.moveTo(cx - 14, 52)
        .quadraticCurveTo(cx - 4, 57, cx + 6, 52)
        .stroke(tier2Stroke(0x184f3b, STROKE_INNER * 1.2));
    },
  });

  return bakeCraftContainer(renderer, c, 88, 112);
}

/**
 * Hand-crafted Farm Cabin BASE (224x236 logical -> 448x472 baked).
 * Smooth plaster wash, textured cedar lean-to & porch, warm backlit window, burlap sacks & crate.
 */
export function bakeCabinBase(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const c = new Container();
  const ox = 14;
  const seed = 2011;

  // Right lean-to timber wall
  const shedWallPts = organicRoundedRectPoints(ox + 152, 134, 34, 72, 2, seed + 3, 0.4);
  addCraftShape(c, washLib, {
    points: shedWallPts,
    fill: 0x7c5131,
    seed: seed + 5,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.16,
    shadowAlpha: 0.3,
    hatch: true,
    hatchColor: 0x4a2e1a,
    hatchAlpha: 0.28,
    hatchSpacing: 4.8,
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.16,
  });

  // Main plaster cabin facade
  const facadePts = organicRoundedRectPoints(ox + 16, 118, 138, 88, 2, seed + 17, 0.45);
  addCraftShape(c, washLib, {
    points: facadePts,
    fill: 0xf7ebd4,
    seed: seed + 19,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.2,
    shadowAlpha: 0.16,
    shadowDepth: 8,
    contourWidth: STROKE_OUTER * 1.2,
    contourVariance: 0.14,
    drawClippedDetails: (g) => {
      // Stone/wood foundation plinth
      g.rect(ox + 16, 190, 138, 16).fill(0xd4be9c).stroke(tier2Stroke(0x9a8465, 1.3));
      // Corner timber posts
      g.rect(ox + 16, 118, 11, 88).fill(PALETTE.woodMid).stroke(tier2Stroke(0x6b4324, 1.3));
      g.rect(ox + 143, 118, 11, 88).fill(PALETTE.woodDark).stroke(tier2Stroke(0x54331a, 1.3));
      // Cool-tinted eave cast shadow directly beneath roof overhang
      g.rect(ox + 18, 119, 134, 11).fill({ color: 0x2c2838, alpha: 0.24 });
    },
  });

  // Front Porch deck + South steps
  const porchPts = organicRoundedRectPoints(ox + 14, 202, 142, 14, 3, seed + 37, 0.4);
  addCraftShape(c, washLib, {
    points: porchPts,
    fill: 0xdcb481,
    seed: seed + 41,
    finish: 'rough',
    washAlpha: 0.24,
    highlightAlpha: 0.26,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.16,
    drawClippedDetails: (g) => {
      g.rect(ox + 16, 211, 138, 5).fill(PALETTE.woodDark);
      for (let px = ox + 32; px <= ox + 138; px += 22) {
        g.moveTo(px, 203).lineTo(px, 210).stroke(tier2Stroke(0x9b7042, 1.0));
      }
    },
  });

  const details = new Graphics();
  // Steps
  details.roundRect(ox + 56, 214, 54, 10, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.2));
  details.rect(ox + 58, 220, 50, 4).fill(PALETTE.woodDark);

  // Front Door
  details.roundRect(ox + 44, 138, 42, 66, 4).fill(PALETTE.woodMid).stroke(tier2Stroke(0x5b371d, 1.5));
  details.rect(ox + 50, 144, 30, 54).fill(0x9a673f).stroke(tier2Stroke(0x6b4324, 1.15));
  details.moveTo(ox + 60, 144).lineTo(ox + 60, 198).stroke(tier2Stroke(0x6b4324, 1.0));
  details.moveTo(ox + 70, 144).lineTo(ox + 70, 198).stroke(tier2Stroke(0x6b4324, 1.0));
  details.circle(ox + 76, 172, 3.2).fill(0xf0c05a).stroke(tier2Stroke(0x8a6116, 1.1));

  // Cozy warm sunlit/hearth-lit mullioned window
  details.roundRect(ox + 102, 144, 32, 30, 3).fill(0xf7dc92).stroke(tier2Stroke(0x6b4324, 1.6));
  details.roundRect(ox + 105, 147, 12, 10, 2).fill({ color: 0xfff6d2, alpha: 0.72 });
  details.moveTo(ox + 118, 144).lineTo(ox + 118, 174).stroke(tier2Stroke(0x7c502e, 1.2));
  details.moveTo(ox + 102, 159).lineTo(ox + 134, 159).stroke(tier2Stroke(0x7c502e, 1.2));
  details.roundRect(ox + 99, 172, 38, 6, 2).fill(PALETTE.woodMid).stroke(tier2Stroke(0x5c381d, 1.3));

  // Burlap sacks & Shipping crate
  details.ellipse(ox + 168, 186, 11, 12).fill(0xd6b485).stroke(tier1Stroke(2));
  details.ellipse(ox + 165, 182, 5, 6).fill({ color: 0xf4dfba, alpha: 0.7 });
  details.ellipse(ox + 168, 177, 6, 4).fill(0x8b5e3c).stroke(tier2Stroke(0x5c3b20, 1.1));

  details.roundRect(ox + 158, 186, 26, 24, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.2));
  details.rect(ox + 179, 188, 4, 21).fill(PALETTE.woodDark);
  details.poly([ox + 161, 186, ox + 181, 186, ox + 183, 191, ox + 159, 191], true).fill(0xe4c291);
  details.moveTo(ox + 161, 191).lineTo(ox + 178, 207).stroke(tier2Stroke(0x734928, 1.2));

  details.ellipse(ox + 108, 196, 10, 10).fill(0xd6b485).stroke(tier1Stroke(1.9));
  details.ellipse(ox + 105, 193, 4.5, 5).fill({ color: 0xf4dfba, alpha: 0.7 });
  details.ellipse(ox + 108, 189, 6, 3.5).fill(PALETTE.cherryRed).stroke(tier2Stroke(0x802016, 1.0));

  details.ellipse(ox + 127, 195, 10, 10).fill(0xd6b485).stroke(tier1Stroke(1.9));
  details.ellipse(ox + 124, 192, 4.5, 5).fill({ color: 0xf4dfba, alpha: 0.7 });
  details.ellipse(ox + 127, 188, 6, 3.5).fill(0x6e4730).stroke(tier2Stroke(0x472c1c, 1.0));
  c.addChild(details);

  return bakeCraftContainer(renderer, c, 224, 236);
}

/**
 * Hand-crafted Farm Cabin ROOF (224x236 logical -> 448x472 baked).
 * Rough terracotta clay wash, directional sunlight + cool shaded right pitch with delicate pen hatching,
 * and textured alpine stone chimney.
 */
export function bakeCabinRoof(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const c = new Container();
  const ox = 14;
  const seed = 2131;

  // Lean-to tiled roof overhang
  const leanToPts = organicPolyPoints([ox + 150, 112, ox + 194, 134, ox + 191, 148, ox + 150, 130], seed + 3, 0.5);
  addCraftShape(c, washLib, {
    points: leanToPts,
    fill: PALETTE.terracotta,
    seed: seed + 5,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.24,
    shadowAlpha: 0.28,
    hatch: true,
    hatchColor: 0x7a2b14,
    hatchAlpha: 0.28,
    hatchSpacing: 4.8,
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      g.moveTo(ox + 158, 118).lineTo(ox + 158, 133).stroke(tier2Stroke(0x8a3117, 1.1));
      g.moveTo(ox + 172, 125).lineTo(ox + 172, 140).stroke(tier2Stroke(0x8a3117, 1.1));
      g.moveTo(ox + 184, 131).lineTo(ox + 184, 145).stroke(tier2Stroke(0x8a3117, 1.1));
    },
  });

  // Under-eave fascia lip
  const eaveG = new Graphics();
  eaveG
    .poly([ox - 4, 122, ox + 85, 22, ox + 174, 122, ox + 166, 132, ox + 85, 42, ox + 4, 132], true)
    .fill(PALETTE.terracottaDark)
    .stroke(tier1Stroke(2.5));
  c.addChild(eaveG);

  // Main pitched terracotta roof with rough mineral wash + shadow hatching on right slope
  const roofPts = organicPolyPoints([ox, 118, ox + 85, 22, ox + 170, 118], seed + 19, 0.55);
  addCraftShape(c, washLib, {
    points: roofPts,
    fill: PALETTE.terracotta,
    seed: seed + 23,
    finish: 'rough',
    washAlpha: 0.36,
    highlightAlpha: 0.32,
    shadowAlpha: 0.28,
    shadowDepth: 7,
    highlightDepth: 4.5,
    hatch: true,
    hatchColor: 0x7a2b14,
    hatchAlpha: 0.28,
    hatchSpacing: 5.0,
    contourWidth: STROKE_OUTER * 1.25,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      // Sunlit left pitch wash & cool-shaded right pitch
      g.poly([ox + 8, 114, ox + 85, 26, ox + 85, 46, ox + 22, 114], true).fill({ color: 0xe67248, alpha: 0.38 });
      g.poly([ox + 85, 26, ox + 165, 114, ox + 148, 114, ox + 85, 46], true).fill({ color: 0x642724, alpha: 0.26 });
      for (let row = 0; row < 5; row++) {
        const ry = 46 + row * 14;
        const spread = 18 + row * 16;
        g.moveTo(ox + 85 - spread, ry)
          .lineTo(ox + 85 + spread, ry)
          .stroke(tier2Stroke(0x872f16, 1.25));
      }
    },
  });

  // Timber-framed cream gable triangle
  const gablePts = organicPolyPoints([ox + 26, 120, ox + 85, 58, ox + 144, 120], seed + 41, 0.35);
  addCraftShape(c, washLib, {
    points: gablePts,
    fill: 0xfbf1de,
    seed: seed + 43,
    finish: 'smooth',
    washAlpha: 0.2,
    highlightAlpha: 0.2,
    shadowAlpha: 0.14,
    contourWidth: STROKE_INNER * 1.5,
    contourVariance: 0.14,
    contourColor: 0x6b4324,
    drawClippedDetails: (g) => {
      g.moveTo(ox + 85, 60).lineTo(ox + 85, 120).stroke({ width: 4.5, color: PALETTE.woodMid });
      g.moveTo(ox + 85, 94).lineTo(ox + 54, 120).stroke({ width: 3.5, color: PALETTE.woodMid });
      g.moveTo(ox + 85, 94).lineTo(ox + 116, 120).stroke({ width: 3.5, color: PALETTE.woodMid });
    },
  });
  const gableBeam = new Graphics();
  gableBeam.moveTo(ox + 22, 120).lineTo(ox + 148, 120).stroke(tier1Stroke(2.4));
  c.addChild(gableBeam);

  // Alpine stone chimney
  const chimPts = organicRoundedRectPoints(ox + 118, 36, 24, 48, 3, seed + 59, 0.45);
  addCraftShape(c, washLib, {
    points: chimPts,
    fill: PALETTE.terraceStone,
    seed: seed + 61,
    finish: 'rough',
    washAlpha: 0.38,
    highlightAlpha: 0.28,
    shadowAlpha: 0.28,
    hatch: true,
    hatchColor: 0x5c5850,
    hatchAlpha: 0.3,
    hatchSpacing: 4.2,
    contourWidth: STROKE_OUTER * 1.1,
    contourVariance: 0.2,
    drawClippedDetails: (g) => {
      g.moveTo(ox + 118, 52).lineTo(ox + 142, 52).stroke(tier2Stroke(0x69655c, 1.1));
      g.moveTo(ox + 118, 66).lineTo(ox + 142, 66).stroke(tier2Stroke(0x69655c, 1.1));
    },
  });
  const capPts = organicRoundedRectPoints(ox + 115, 31, 30, 8, 2, seed + 71, 0.35);
  addCraftShape(c, washLib, {
    points: capPts,
    fill: PALETTE.terraceStoneLight,
    seed: seed + 73,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.3,
    shadowAlpha: 0.2,
    contourWidth: STROKE_OUTER * 1.05,
    contourVariance: 0.18,
  });

  return bakeCraftContainer(renderer, c, 224, 236);
}

/**
 * Hand-crafted Compact Drum Roaster (132x120 logical -> 264x240 baked).
 * Smooth enamel & brushed steel washes, directional top-left sheen, brass faceplate, variable ink.
 */
export function bakeRoaster(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const c = new Container();
  const cx = 64;
  const seed = 2317;

  // Side control box
  const ctrlPts = organicRoundedRectPoints(cx + 22, 64, 26, 40, 4, seed + 3, 0.35);
  addCraftShape(c, washLib, {
    points: ctrlPts,
    fill: 0x888b8f,
    seed: seed + 5,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.24,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER * 1.1,
    contourVariance: 0.14,
    drawClippedDetails: (g) => {
      g.rect(cx + 26, 70, 14, 10).fill(0xfbf1de).stroke(tier2Stroke(0x55585c, 1.1));
      g.circle(cx + 30, 89, 2.5).fill(PALETTE.terracotta);
      g.circle(cx + 37, 89, 2.5).fill(0x52a868);
    },
  });

  // Terracotta enamel cylinder & cooling tray base
  const bodyPts = organicRoundedRectPoints(cx - 28, 70, 52, 34, 11, seed + 17, 0.4);
  addCraftShape(c, washLib, {
    points: bodyPts,
    fill: PALETTE.terracotta,
    seed: seed + 19,
    finish: 'smooth',
    washAlpha: 0.26,
    highlightAlpha: 0.34,
    shadowAlpha: 0.28,
    shadowDepth: 5.5,
    highlightDepth: 3.5,
    contourWidth: STROKE_OUTER * 1.2,
    contourVariance: 0.16,
  });

  // Roasted beans bed
  const beansG = new Graphics();
  beansG.ellipse(cx - 2, 74, 24, 11).fill(0x543421).stroke(tier2Stroke(0x3b2113, 1.5));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    beansG.ellipse(cx - 2 + Math.cos(a) * 11, 74 + Math.sin(a) * 5, 3, 1.8).fill(0x7a4e32);
  }
  c.addChild(beansG);

  // Drum chamber
  const drumPts = organicRoundedRectPoints(cx - 23, 34, 44, 36, 12, seed + 37, 0.35);
  addCraftShape(c, washLib, {
    points: drumPts,
    fill: 0xa8adb2,
    seed: seed + 41,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.34,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER * 1.15,
    contourVariance: 0.15,
    drawClippedDetails: (g) => {
      g.circle(cx - 1, 52, 14).fill(0x6e7378).stroke(tier2Stroke(0x4a4e52, 1.35));
      g.circle(cx - 1, 52, 6).fill(0xd9a84e).stroke(tier2Stroke(0x8c6821, 1.15));
      g.moveTo(cx - 10, 52).lineTo(cx + 8, 52).stroke(tier2Stroke(0x474a4f, 1.3));
    },
  });

  // Hopper funnel
  const hopperPts = organicPolyPoints([cx - 20, 12, cx + 18, 12, cx + 7, 34, cx - 9, 34], seed + 59, 0.3);
  addCraftShape(c, washLib, {
    points: hopperPts,
    fill: 0xc7ccd1,
    seed: seed + 61,
    finish: 'smooth',
    washAlpha: 0.2,
    highlightAlpha: 0.3,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER * 1.1,
    contourVariance: 0.14,
  });
  const rimG = new Graphics();
  rimG.ellipse(cx - 1, 12, 19, 6).fill(0xe4e8ec).stroke(tier1Stroke(2.2));
  c.addChild(rimG);

  return bakeCraftContainer(renderer, c, 132, 120);
}

/**
 * Hand-crafted Covered Drying Shed Roof (148x148 logical -> 296x296 baked).
 * Rough cedar plank wash, warm sunlit top ridge, cool shaded bottom edge + subtle pen hatching.
 */
export function bakeCoveredShedRoof(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const c = new Container();
  const ox = 7;
  const seed = 2491;

  const eave = new Graphics();
  eave.rect(ox + 4, 44, 126, 7).fill(0x4e3019).stroke(tier1Stroke(2.0));
  c.addChild(eave);

  const roofPts = organicPolyPoints([ox + 10, 8, ox + 124, 8, ox + 138, 44, ox - 4, 44], seed + 7, 0.45);
  addCraftShape(c, washLib, {
    points: roofPts,
    fill: 0xb87a4b,
    seed: seed + 11,
    finish: 'rough',
    washAlpha: 0.34,
    highlightAlpha: 0.3,
    shadowAlpha: 0.26,
    shadowDepth: 5.5,
    hatch: true,
    hatchColor: 0x6b4122,
    hatchAlpha: 0.24,
    hatchSpacing: 5.2,
    contourWidth: STROKE_OUTER * 1.2,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      for (let i = 1; i <= 7; i++) {
        const t = i / 8;
        const topX = ox + 10 + t * 114;
        const botX = ox - 4 + t * 142;
        g.moveTo(topX, 9).lineTo(botX, 43).stroke(tier2Stroke(0x7a4e2c, 1.15));
      }
      g.roundRect(ox + 12, 10, 74, 4, 2).fill({ color: 0xebca99, alpha: 0.56 });
    },
  });

  const fascia = new Graphics();
  fascia.roundRect(ox - 4, 41, 142, 7, 2).fill(PALETTE.woodDark).stroke(tier1Stroke(2.2));
  c.addChild(fascia);

  return bakeCraftContainer(renderer, c, 148, 148);
}
