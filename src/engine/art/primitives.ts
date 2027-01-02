/**
 * Shared Boot-Time Procedural Art Primitives (PixiJS v8).
 * Consolidates 2x HiDPI baking, seamless procedural surface washes,
 * two-tier ink contours, directional form shading, and seeded organic geometry.
 */

import { Container, Graphics, Rectangle, Renderer, Texture, TilingSprite } from 'pixi.js';
import { HIDPI_SPRITE_SCALE } from '../coords';
import { createSeededRng, hashSeed } from '../prng';
import { PALETTE, STROKE_INNER, STROKE_OUTER } from '../worldConfig';
import { BIT_E, BIT_N, BIT_S, BIT_W, isEdgeExposed } from './scaleBudget';

export interface SurfaceWashLibrary {
  smooth: Texture;
  rough: Texture;
}

export type MaterialFinish = 'smooth' | 'rough' | 'none';

export interface CraftShapeOptions {
  /** Closed polygon vertices [x0, y0, x1, y1, ...] in logical World Space units (64px per tile). */
  points: number[];
  /** Base fill color (hex). */
  fill: number;
  /** Deterministic seed controlling wash UV offset, hatching jitter, and ink contour taper. */
  seed: number;
  /** Material wash finish: 'smooth' (wood/fabric/ceramic), 'rough' (stone/timber/soil/roof), or 'none'. */
  finish?: MaterialFinish;
  /** Opacity of the clipped procedural surface wash (defaults by finish). */
  washAlpha?: number;
  /** Global top-left warm rim highlight intensity (0 disables). */
  highlightAlpha?: number;
  /** Global bottom-right cool-tinted shadow band intensity (0 disables). */
  shadowAlpha?: number;
  /** Shadow thickness in logical units (default 3.6). */
  shadowDepth?: number;
  /** Highlight rim thickness in logical units (default 2.4). */
  highlightDepth?: number;
  /** Enable delicate slightly imperfect pen hatching in the bottom-right shadow zone. */
  hatch?: boolean;
  /** Override hatch stroke color (defaults to darkened shade of fill). */
  hatchColor?: number;
  /** Hatch line alpha (default 0.32). */
  hatchAlpha?: number;
  /** Hatch line spacing in logical units (default 4.4). */
  hatchSpacing?: number;
  /** Contour width (0 disables contour; default STROKE_OUTER). */
  contourWidth?: number;
  /** Variable-width ink contour variance ratio (e.g. 0.16 crafted, 0.34 natural). */
  contourVariance?: number;
  /** Contour ink color (defaults to espresso ink #2B1B17). */
  contourColor?: number;
  /**
   * Optional Y threshold (in logical canvas coords) below which the outer silhouette ink
   * smoothly tapers and breaks open (`1-2 du` ground seam) so grounded bases nest into grass.
   */
  bottomTaperY?: number;
  /** Transition band height in logical units for `bottomTaperY` (default 7px ~ 1.75 du). */
  bottomTaperBand?: number;
  /** Optional Tier 2 interior details drawn clipped inside the silhouette (under contour). */
  drawClippedDetails?: (g: Graphics) => void;
  /** Optional unclipped interior details drawn above clipped lighting and under contour. */
  drawInnerDetails?: (g: Graphics) => void;
}

/** Tier 1 Outer Silhouette Stroke — espresso ink, aligned to STROKE_OUTER = du(0.5). */
export const tier1Stroke = (width = STROKE_OUTER) => ({
  width,
  color: PALETTE.espressoInk,
  join: 'round' as const,
  cap: 'round' as const,
});

/** Tier 2 Interior Detail Stroke — darker fill shade at half weight, aligned to STROKE_INNER = du(0.25). */
export const tier2Stroke = (color: number, width = STROKE_INNER) => ({
  width,
  color,
  join: 'round' as const,
  cap: 'round' as const,
});

/** Shifts an RGB hex color cleanly by channel deltas. */
export function shiftHex(hex: number, dr: number, dg: number, db: number): number {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 0xff) + dr));
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 0xff) + dg));
  const b = Math.max(0, Math.min(255, (hex & 0xff) + db));
  return (r << 16) | (g << 8) | b;
}

/** Multiplies RGB channels to produce a darker shade of a local fill color (for Tier 2 details & hatching). */
export function darkenHex(hex: number, factor = 0.68): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

/** Mixes two RGB hex colors by t in [0, 1]. */
export function mixHex(a: number, b: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * clamped);
  const g = Math.round(ag + (bg - ag) * clamped);
  const bl = Math.round(ab + (bb - ab) * clamped);
  return (r << 16) | (g << 8) | bl;
}

/** Helper drawing a botanical teardrop leaf with optional Tier 1 outer ink and Tier 2 midrib vein. */
export function drawLeaf(
  g: Graphics,
  x: number,
  y: number,
  angle: number,
  len: number,
  width: number,
  color: number,
  outerSilhouette = true
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tipX = x + cos * len;
  const tipY = y + sin * len;
  const midX = x + cos * (len * 0.5);
  const midY = y + sin * (len * 0.5);
  const perpX = -sin * width;
  const perpY = cos * width;

  g.moveTo(x, y)
    .quadraticCurveTo(midX + perpX, midY + perpY, tipX, tipY)
    .quadraticCurveTo(midX - perpX, midY - perpY, x, y)
    .closePath()
    .fill(color)
    .stroke(outerSilhouette ? tier1Stroke(1.9) : tier2Stroke(0x1f4725, 1.0));

  // Subtle Tier 2 central vein
  g.moveTo(x + cos * 2, y + sin * 2)
    .lineTo(x + cos * (len * 0.72), y + sin * (len * 0.72))
    .stroke(tier2Stroke(0x214a26, 0.85));
}

/**
 * Generates a seamless 256x256 tileable procedural wash texture via our deterministic PRNG.
 * - 'smooth': gentle watercolor mottling for painted wood, plaster, fabrics, and ceramics.
 * - 'rough': richer mineral pigment grain & subtle organic speckles for stone, soil, raw timber, and roofs.
 */
function buildSeamlessWashTexture(kind: 'smooth' | 'rough'): Texture {
  const size = 256;
  if (typeof document === 'undefined') {
    return Texture.WHITE;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const rng = createSeededRng(hashSeed(kind === 'smooth' ? 0x5011a2 : 0x8f39c4, 17, 91));
  ctx.clearRect(0, 0, size, size);

  const blobCount = kind === 'smooth' ? 68 : 120;
  for (let i = 0; i < blobCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = kind === 'smooth' ? 16 + rng() * 32 : 8 + rng() * 24;
    const ry = rx * (0.58 + rng() * 0.65);
    const angle = rng() * Math.PI;
    const isLight = rng() > 0.48;
    const alpha =
      kind === 'smooth'
        ? (isLight ? 0.09 : 0.1) + rng() * 0.07
        : (isLight ? 0.13 : 0.16) + rng() * 0.11;
    const col = isLight
      ? `rgba(255, 248, 232, ${alpha.toFixed(3)})`
      : kind === 'rough'
        ? `rgba(45, 39, 48, ${alpha.toFixed(3)})`
        : `rgba(68, 52, 46, ${alpha.toFixed(3)})`;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(angle);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  if (kind === 'rough') {
    const grainCount = 340;
    for (let i = 0; i < grainCount; i++) {
      const gx = rng() * size;
      const gy = rng() * size;
      const r = 0.8 + rng() * 2.1;
      const dark = rng() > 0.42;
      const alpha = 0.08 + rng() * 0.14;
      ctx.fillStyle = dark
        ? `rgba(42, 34, 38, ${alpha.toFixed(3)})`
        : `rgba(252, 242, 218, ${alpha.toFixed(3)})`;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          ctx.beginPath();
          ctx.arc(gx + ox, gy + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else {
    const wispCount = 90;
    ctx.lineCap = 'round';
    for (let i = 0; i < wispCount; i++) {
      const wx = rng() * size;
      const wy = rng() * size;
      const len = 12 + rng() * 26;
      const ang = -0.35 + rng() * 0.7;
      const ex = wx + Math.cos(ang) * len;
      const ey = wy + Math.sin(ang) * len;
      const isLight = rng() > 0.5;
      ctx.strokeStyle = isLight ? 'rgba(255, 248, 232, 0.11)' : 'rgba(58, 45, 42, 0.09)';
      ctx.lineWidth = 1.2 + rng() * 1.4;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          ctx.beginPath();
          ctx.moveTo(wx + ox, wy + oy);
          ctx.lineTo(ex + ox, ey + oy);
          ctx.stroke();
        }
      }
    }
  }

  const tex = Texture.from(canvas);
  tex.source.addressMode = 'repeat';
  return tex;
}

/** Creates the boot-time shared procedural surface wash textures (call once in createSpriteRegistry). */
export function createSurfaceWashLibrary(): SurfaceWashLibrary {
  return {
    smooth: buildSeamlessWashTexture('smooth'),
    rough: buildSeamlessWashTexture('rough'),
  };
}

/** Explicitly destroys shared wash textures during sprite registry teardown. */
export function destroySurfaceWashLibrary(lib: SurfaceWashLibrary | null | undefined): void {
  if (!lib) return;
  if (lib.smooth && !lib.smooth.destroyed && lib.smooth !== Texture.WHITE) {
    lib.smooth.destroy(true);
  }
  if (lib.rough && !lib.rough.destroyed && lib.rough !== Texture.WHITE) {
    lib.rough.destroy(true);
  }
}

/**
 * Generates a closed rounded-rectangle polygon with subtle seeded corner/edge imperfections.
 */
export function organicRoundedRectPoints(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  seed: number,
  wobble = 0.65
): number[] {
  const rng = createSeededRng(seed);
  const r = Math.max(0, Math.min(radius, w * 0.45, h * 0.45));
  const jitter = () => (rng() * 2 - 1) * wobble;

  const rTL = Math.max(0, r * (0.86 + rng() * 0.28));
  const rTR = Math.max(0, r * (0.86 + rng() * 0.28));
  const rBR = Math.max(0, r * (0.86 + rng() * 0.28));
  const rBL = Math.max(0, r * (0.86 + rng() * 0.28));

  const pts: number[] = [];
  const pushArc = (cx: number, cy: number, rad: number, a0: number, a1: number, steps: number) => {
    if (rad <= 0.4) {
      pts.push(cx + jitter() * 0.6, cy + jitter() * 0.6);
      return;
    }
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = a0 + (a1 - a0) * t;
      pts.push(cx + Math.cos(a) * rad + jitter() * 0.45, cy + Math.sin(a) * rad + jitter() * 0.45);
    }
  };
  const pushEdgeMid = (x0: number, y0: number, x1: number, y1: number, segs: number) => {
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push(x0 + (x1 - x0) * t + jitter(), y0 + (y1 - y0) * t + jitter());
    }
  };

  const x0 = x;
  const y0 = y;
  const x1 = x + w;
  const y1 = y + h;

  const hSegs = Math.max(2, Math.round(w / 18));
  const vSegs = Math.max(2, Math.round(h / 18));

  pushArc(x0 + rTL, y0 + rTL, rTL, Math.PI, Math.PI * 1.5, 3);
  pushEdgeMid(x0 + rTL, y0, x1 - rTR, y0, hSegs);
  pushArc(x1 - rTR, y0 + rTR, rTR, Math.PI * 1.5, Math.PI * 2, 3);
  pushEdgeMid(x1, y0 + rTR, x1, y1 - rBR, vSegs);
  pushArc(x1 - rBR, y1 - rBR, rBR, 0, Math.PI * 0.5, 3);
  pushEdgeMid(x1 - rBR, y1, x0 + rBL, y1, hSegs);
  pushArc(x0 + rBL, y1 - rBL, rBL, Math.PI * 0.5, Math.PI, 3);
  pushEdgeMid(x0, y1 - rBL, x0, y0 + rTL, vSegs);

  return pts;
}

/**
 * Generates a tile polygon for a 4-bit cardinal bitmask (`N=1, E=2, S=4, W=8`).
 * Connected edges flush cleanly to `0..size` with zero wobble so adjacent tiles lock
 * seamlessly with no hairline gaps; exposed edges inset by `inset` and round outer corners.
 */
export function buildConnectedTilePoints(
  size: number,
  mask: number,
  inset: number,
  cornerRadius: number,
  seed: number,
  wobble = 0.55
): {
  points: number[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  exposedEdges: Array<{ dir: 'n' | 'e' | 's' | 'w'; pts: number[] }>;
} {
  const rng = createSeededRng(seed);
  const jitter = () => (rng() * 2 - 1) * wobble;

  const expN = isEdgeExposed(mask, BIT_N);
  const expE = isEdgeExposed(mask, BIT_E);
  const expS = isEdgeExposed(mask, BIT_S);
  const expW = isEdgeExposed(mask, BIT_W);

  const x0 = expW ? inset : 0;
  const y0 = expN ? inset : 0;
  const x1 = expE ? size - inset : size;
  const y1 = expS ? size - inset : size;

  const rTL = expN && expW ? cornerRadius : 0;
  const rTR = expN && expE ? cornerRadius : 0;
  const rBR = expS && expE ? cornerRadius : 0;
  const rBL = expS && expW ? cornerRadius : 0;

  const points: number[] = [];
  const edgeN: number[] = [];
  const edgeE: number[] = [];
  const edgeS: number[] = [];
  const edgeW: number[] = [];

  const pushPt = (x: number, y: number, buckets: number[][]) => {
    points.push(x, y);
    for (const b of buckets) b.push(x, y);
  };

  const pushCornerArc = (
    cx: number,
    cy: number,
    rad: number,
    a0: number,
    a1: number,
    buckets: number[][]
  ) => {
    if (rad <= 0.4) {
      pushPt(cx, cy, buckets);
      return;
    }
    const steps = 3;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pushPt(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, buckets);
    }
  };

  // Top-left corner
  pushCornerArc(x0 + rTL, y0 + rTL, rTL, Math.PI, Math.PI * 1.5, [
    ...(expN ? [edgeN] : []),
    ...(expW ? [edgeW] : []),
  ]);
  // Top edge (N)
  if (expN) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      pushPt(x0 + rTL + (x1 - rTR - (x0 + rTL)) * t, y0 + jitter(), [edgeN]);
    }
  }
  // Top-right corner
  pushCornerArc(x1 - rTR, y0 + rTR, rTR, Math.PI * 1.5, Math.PI * 2, [
    ...(expN ? [edgeN] : []),
    ...(expE ? [edgeE] : []),
  ]);
  // Right edge (E)
  if (expE) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      pushPt(x1 + jitter(), y0 + rTR + (y1 - rBR - (y0 + rTR)) * t, [edgeE]);
    }
  }
  // Bottom-right corner
  pushCornerArc(x1 - rBR, y1 - rBR, rBR, 0, Math.PI * 0.5, [
    ...(expE ? [edgeE] : []),
    ...(expS ? [edgeS] : []),
  ]);
  // Bottom edge (S)
  if (expS) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      pushPt(x1 - rBR - (x1 - rBR - (x0 + rBL)) * t, y1 + jitter(), [edgeS]);
    }
  }
  // Bottom-left corner
  pushCornerArc(x0 + rBL, y1 - rBL, rBL, Math.PI * 0.5, Math.PI, [
    ...(expS ? [edgeS] : []),
    ...(expW ? [edgeW] : []),
  ]);
  // Left edge (W)
  if (expW) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      pushPt(x0 + jitter(), y1 - rBL - (y1 - rBL - (y0 + rTL)) * t, [edgeW]);
    }
    // Close west edge seamlessly into first TL point
    if (points.length >= 2) {
      edgeW.push(points[0], points[1]);
    }
  }

  const exposedEdges: Array<{ dir: 'n' | 'e' | 's' | 'w'; pts: number[] }> = [];
  if (expN && edgeN.length >= 4) exposedEdges.push({ dir: 'n', pts: edgeN });
  if (expE && edgeE.length >= 4) exposedEdges.push({ dir: 'e', pts: edgeE });
  if (expS && edgeS.length >= 4) exposedEdges.push({ dir: 's', pts: edgeS });
  if (expW && edgeW.length >= 4) exposedEdges.push({ dir: 'w', pts: edgeW });

  return { points, x0, y0, x1, y1, exposedEdges };
}

/**
 * Generates an organic hand-drawn ellipse polygon with smooth low-frequency seeded radius undulation.
 */
export function organicEllipsePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  wobbleRatio = 0.075,
  segments = 20
): number[] {
  const rng = createSeededRng(seed);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const pts: number[] = [];

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const mod =
      1 +
      wobbleRatio *
        (0.55 * Math.sin(a * 2 + p1) + 0.3 * Math.cos(a * 3 + p2) + 0.2 * Math.sin(a * 5 + p3));
    pts.push(cx + Math.cos(a) * rx * mod, cy + Math.sin(a) * ry * mod);
  }
  return pts;
}

/**
 * Generates a painterly storybook ruffled foliage lobe polygon with soft organic leaf-cluster
 * perimeter notches (`1-2 du` scallops) so trees & shrubs never read as smooth geometric pills.
 */
export function ruffledFoliageLobePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  notchCount = 7,
  notchDepthRatio = 0.11,
  segments = 28
): number[] {
  const rng = createSeededRng(seed);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const asymX = 0.94 + rng() * 0.12;
  const asymY = 0.94 + rng() * 0.12;
  const pts: number[] = [];

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const scallop = Math.abs(Math.sin(a * notchCount * 0.5 + p1));
    const macro = 0.5 * Math.sin(a * 2 + p2) + 0.32 * Math.cos(a * 3 + p3);
    const mod = 1 + macro * 0.08 - (1 - scallop) * notchDepthRatio;
    const x = cx + Math.cos(a) * rx * asymX * mod;
    const y = cy + Math.sin(a) * ry * asymY * mod;
    pts.push(x, y);
  }
  return pts;
}

/**
 * Draws an open, tapering painterly interior foliage crease arc (`STROKE_INNER`)
 * that suggests layered leaf volume without closing into a rigid geometric circle.
 */
export function drawTaperingCreaseArc(
  g: Graphics,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  color: number,
  maxWidth = STROKE_INNER * 1.35,
  alpha = 0.78
): void {
  const steps = 6;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const nx = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
    const ny = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
    const midT = (i - 0.5) / steps;
    const taper = Math.sin(midT * Math.PI); // 0 at tips, 1 at belly
    const w = Math.max(0.55, maxWidth * (0.28 + 0.72 * taper));
    g.moveTo(px, py)
      .lineTo(nx, ny)
      .stroke({ width: w, color, alpha: alpha * (0.55 + 0.45 * taper), cap: 'round' });
    px = nx;
    py = ny;
  }
}

/**
 * Draws a grounded soil/root collar plus 2-4 overlapping grass blades and tiny pebbles
 * crossing the bottom seam of a trunk, bush, rock, log, post, or chest so it nests into the meadow.
 */
export function drawGroundNestingTufts(
  g: Graphics,
  cx: number,
  baseY: number,
  spanW: number,
  seed: number,
  opts: {
    collarColor?: number;
    collarAlpha?: number;
    bladeCount?: number;
    pebbleCount?: number;
    bladeScale?: number;
  } = {}
): void {
  const rng = createSeededRng(hashSeed('ground_nest', seed));
  const {
    collarColor = 0x3b331f,
    collarAlpha = 0.34,
    bladeCount = 3,
    pebbleCount = 2,
    bladeScale = 1,
  } = opts;

  // Soft dark root/earth contact collar breaking the bottom edge
  if (collarAlpha > 0) {
    g.ellipse(cx, baseY + 0.5, spanW * 0.46, Math.max(2.2, 2.8 * bladeScale)).fill({
      color: collarColor,
      alpha: collarAlpha,
    });
  }

  // Overlapping meadow grass tufts crossing in front of the base seam
  const bladeCols = [0x537332, 0x62853c, 0x739848];
  for (let i = 0; i < bladeCount; i++) {
    const frac = bladeCount === 1 ? 0.5 : i / (bladeCount - 1);
    const gx = cx + (frac - 0.5) * spanW * 0.86 + (rng() - 0.5) * 4;
    const gy = baseY + 1.2 + (rng() - 0.5) * 2.2;
    const h = (5.2 + rng() * 3.4) * bladeScale;
    const lean = (frac - 0.5) * 3.2 + (rng() - 0.5) * 1.8;
    const col = bladeCols[i % bladeCols.length];
    g.moveTo(gx, gy)
      .quadraticCurveTo(gx + lean * 0.4 - 2.2 * bladeScale, gy - h * 0.55, gx + lean - 3.6 * bladeScale, gy - h * 0.85)
      .moveTo(gx, gy)
      .quadraticCurveTo(gx + lean * 0.25, gy - h * 0.6, gx + lean * 0.6 + 0.4, gy - h)
      .moveTo(gx, gy)
      .quadraticCurveTo(gx + lean * 0.4 + 2.0 * bladeScale, gy - h * 0.5, gx + lean + 3.4 * bladeScale, gy - h * 0.72)
      .stroke({ width: 1.3 * bladeScale, color: col, alpha: 0.9, cap: 'round' });
  }

  // Small earth/stone pebbles tucked along base seam
  for (let i = 0; i < pebbleCount; i++) {
    const px = cx + (rng() - 0.5) * spanW * 0.85;
    const py = baseY + 1.0 + (rng() - 0.5) * 2.0;
    const pr = (1.6 + rng() * 1.4) * bladeScale;
    g.ellipse(px, py, pr, pr * 0.66)
      .fill({ color: i % 2 === 0 ? PALETTE.terraceStoneLight : PALETTE.terraceStone, alpha: 0.84 })
      .stroke({ width: 0.75, color: 0x514c44, alpha: 0.62 });
  }
}

/**
 * Subdivides a closed polygon once and introduces subtle hand-drawn organic edge nudges.
 */
export function jitterPolygon(rawPts: number[], seed: number, wobble = 0.7): number[] {
  const rng = createSeededRng(seed);
  const count = rawPts.length / 2;
  if (count < 3) return rawPts;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const ax = rawPts[i * 2];
    const ay = rawPts[i * 2 + 1];
    const bx = rawPts[((i + 1) % count) * 2];
    const by = rawPts[((i + 1) % count) * 2 + 1];
    out.push(ax + (rng() * 2 - 1) * wobble * 0.65, ay + (rng() * 2 - 1) * wobble * 0.65);

    const dist = Math.hypot(bx - ax, by - ay);
    if (dist > 14) {
      const mx = (ax + bx) * 0.5 + (rng() * 2 - 1) * wobble;
      const my = (ay + by) * 0.5 + (rng() * 2 - 1) * wobble;
      out.push(mx, my);
    }
  }
  return out;
}

/** Backward-compatible alias for jitterPolygon. */
export const organicPolyPoints = jitterPolygon;

/**
 * Draws a closed organic variable-width hand-inked contour ribbon along `points`.
 */
export function drawVariableOutline(
  g: Graphics,
  points: number[],
  baseWidth = STROKE_OUTER,
  variance = 0.22,
  seed = 1,
  color: number = PALETTE.espressoInk,
  alpha = 1,
  bottomTaperY?: number,
  bottomTaperBand = 7
): void {
  const n = Math.floor(points.length / 2);
  if (n < 3 || baseWidth <= 0) return;

  const rng = createSeededRng(hashSeed(seed, 31, 73));
  const phase1 = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;

  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const x0 = points[i * 2];
    const y0 = points[i * 2 + 1];
    const x1 = points[((i + 1) % n) * 2];
    const y1 = points[((i + 1) % n) * 2 + 1];
    area2 += x0 * y1 - x1 * y0;
  }
  const windingSign = area2 >= 0 ? 1 : -1;

  const outer: number[] = [];
  const inner: number[] = [];
  const vertVis: number[] = [];

  for (let i = 0; i < n; i++) {
    const prevIdx = (i - 1 + n) % n;
    const nextIdx = (i + 1) % n;
    const px = points[prevIdx * 2];
    const py = points[prevIdx * 2 + 1];
    const cx = points[i * 2];
    const cy = points[i * 2 + 1];
    const nx = points[nextIdx * 2];
    const ny = points[nextIdx * 2 + 1];

    const dx1 = cx - px;
    const dy1 = cy - py;
    const l1 = Math.hypot(dx1, dy1) || 1;
    const n1x = (dy1 / l1) * windingSign;
    const n1y = (-dx1 / l1) * windingSign;

    const dx2 = nx - cx;
    const dy2 = ny - cy;
    const l2 = Math.hypot(dx2, dy2) || 1;
    const n2x = (dy2 / l2) * windingSign;
    const n2y = (-dx2 / l2) * windingSign;

    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 0.001) {
      bx = n1x;
      by = n1y;
    } else {
      bx /= bl;
      by /= bl;
    }

    const dot = Math.max(0.55, bx * n1x + by * n1y);
    const miter = Math.min(1.42, 1 / dot);

    const t = (i / n) * Math.PI * 2;
    const lightBias = (bx + by) * 0.14;
    const wave =
      0.58 * Math.sin(t * 2 + phase1) +
      0.28 * Math.cos(t * 3 + phase2) +
      0.14 * Math.sin(t * 5 + phase1 * 1.7);
    let widthScale = Math.max(0.62, Math.min(1.45, 1 + wave * variance + lightBias));

    let vis = 1;
    if (bottomTaperY !== undefined && cy >= bottomTaperY - bottomTaperBand) {
      // Taper and break bottom-facing silhouette ink smoothly into the terrain seam
      const depth = Math.max(0, Math.min(1, (cy - (bottomTaperY - bottomTaperBand)) / Math.max(1, bottomTaperBand)));
      const downwardness = Math.max(0, Math.min(1, (by + 0.15) / 1.15));
      vis = Math.max(0, 1 - depth * (0.45 + 0.55 * downwardness));
      widthScale *= 0.25 + 0.75 * vis;
    }
    vertVis.push(vis);

    const halfW = baseWidth * 0.5 * widthScale * miter;
    outer.push(cx + bx * halfW, cy + by * halfW);
    inner.push(cx - bx * halfW, cy - by * halfW);
  }

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const segVis = (vertVis[i] + vertVis[j]) * 0.5;
    if (segVis <= 0.08) continue;
    g.poly(
      [
        outer[i * 2],
        outer[i * 2 + 1],
        outer[j * 2],
        outer[j * 2 + 1],
        inner[j * 2],
        inner[j * 2 + 1],
        inner[i * 2],
        inner[i * 2 + 1],
      ],
      true
    ).fill({ color, alpha: alpha * segVis });
  }
}

/** Backward-compatible alias for drawVariableOutline. */
export const fillVariableInkContour = drawVariableOutline;

/**
 * Draws an open variable-width ink stroke strictly along an exposed polyline segment
 * (used for 4-bit cardinal connected tiles so internal seams stay borderless).
 */
export function drawVariableEdgeStroke(
  g: Graphics,
  pts: number[],
  baseWidth: number,
  color: number,
  seed: number,
  alpha = 1
): void {
  const count = Math.floor(pts.length / 2);
  if (count < 2 || baseWidth <= 0) return;
  const rng = createSeededRng(hashSeed(seed, 53, 89));
  for (let i = 0; i < count - 1; i++) {
    const x0 = pts[i * 2];
    const y0 = pts[i * 2 + 1];
    const x1 = pts[(i + 1) * 2];
    const y1 = pts[(i + 1) * 2 + 1];
    const w = baseWidth * (0.86 + rng() * 0.28);
    g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: w, color, alpha, cap: 'round', join: 'round' });
  }
}

/**
 * Draws global top-left warm cream highlight & bottom-right cool slate shadow bands
 * strictly along a polygon's normal-facing boundary (intended inside a clipped mask).
 */
export function drawFormShading(
  g: Graphics,
  points: number[],
  fill: number,
  opts: {
    highlightAlpha?: number;
    shadowAlpha?: number;
    highlightDepth?: number;
    shadowDepth?: number;
  } = {}
): void {
  const {
    highlightAlpha = 0.28,
    shadowAlpha = 0.24,
    highlightDepth = 2.4,
    shadowDepth = 3.6,
  } = opts;
  const nVerts = Math.floor(points.length / 2);
  if (nVerts < 3 || (highlightAlpha <= 0 && shadowAlpha <= 0)) return;

  let area2 = 0;
  for (let i = 0; i < nVerts; i++) {
    const x0 = points[i * 2];
    const y0 = points[i * 2 + 1];
    const x1 = points[((i + 1) % nVerts) * 2];
    const y1 = points[((i + 1) % nVerts) * 2 + 1];
    area2 += x0 * y1 - x1 * y0;
  }
  const windingSign = area2 >= 0 ? 1 : -1;
  const coolShadowCol = mixHex(darkenHex(fill, 0.52), 0x25324e, 0.38);

  for (let i = 0; i < nVerts; i++) {
    const j = (i + 1) % nVerts;
    const x0 = points[i * 2];
    const y0 = points[i * 2 + 1];
    const x1 = points[j * 2];
    const y1 = points[j * 2 + 1];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (dy / len) * windingSign;
    const ny = (-dx / len) * windingSign;
    const lightDot = -(nx + ny) * 0.7071;

    if (highlightAlpha > 0 && lightDot > 0.12) {
      const strength = Math.min(1, (lightDot - 0.12) / 0.7);
      g.moveTo(x0, y0)
        .lineTo(x1, y1)
        .stroke({
          width: highlightDepth * 2.1,
          color: 0xfff5dc,
          alpha: highlightAlpha * (0.55 + 0.45 * strength),
          cap: 'round',
        });
    } else if (shadowAlpha > 0 && lightDot < -0.1) {
      const strength = Math.min(1, (-lightDot - 0.1) / 0.72);
      g.moveTo(x0, y0)
        .lineTo(x1, y1)
        .stroke({
          width: shadowDepth * 3.1,
          color: coolShadowCol,
          alpha: shadowAlpha * 0.42 * strength,
          cap: 'round',
        });
      g.moveTo(x0, y0)
        .lineTo(x1, y1)
        .stroke({
          width: shadowDepth * 1.85,
          color: coolShadowCol,
          alpha: shadowAlpha * (0.62 + 0.38 * strength),
          cap: 'round',
        });
    }
  }
}

function computeBounds(points: number[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i];
    const y = points[i + 1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}

/**
 * Composes a complete hand-crafted vector shape onto `parent`:
 * 1. Base fill polygon.
 * 2. Clipped surface wash (seeded UV offset) + directional top-left form shading + optional pen hatching.
 * 3. Optional Tier 2 interior details + top-level variable-width espresso ink contour.
 */
export function drawWashedShape(
  parent: Container,
  washLib: SurfaceWashLibrary,
  opts: CraftShapeOptions
): void {
  const {
    points,
    fill,
    seed,
    finish = 'rough',
    washAlpha = finish === 'rough' ? 0.34 : 0.2,
    highlightAlpha = 0.28,
    shadowAlpha = 0.24,
    shadowDepth = 3.6,
    highlightDepth = 2.4,
    hatch = false,
    hatchColor = darkenHex(fill, 0.56),
    hatchAlpha = 0.32,
    hatchSpacing = 4.4,
    contourWidth = STROKE_OUTER,
    contourVariance = finish === 'rough' ? 0.3 : 0.16,
    contourColor = PALETTE.espressoInk,
    bottomTaperY,
    bottomTaperBand = 7,
    drawClippedDetails,
    drawInnerDetails,
  } = opts;

  const bounds = computeBounds(points);
  const rng = createSeededRng(hashSeed(seed, 19, 47));

  const baseFill = new Graphics();
  baseFill.poly(points, true).fill(fill);
  parent.addChild(baseFill);

  const clippedGroup = new Container();
  const maskG = new Graphics();
  maskG.poly(points, true).fill(0xffffff);
  clippedGroup.addChild(maskG);
  clippedGroup.mask = maskG;

  if (finish !== 'none') {
    const washTex = finish === 'rough' ? washLib.rough : washLib.smooth;
    const washSprite = new TilingSprite({
      texture: washTex,
      width: bounds.w + 8,
      height: bounds.h + 8,
    });
    washSprite.position.set(bounds.minX - 4, bounds.minY - 4);
    washSprite.tilePosition.set(Math.floor(rng() * 256), Math.floor(rng() * 256));
    washSprite.alpha = washAlpha;
    clippedGroup.addChild(washSprite);
  }

  const lightG = new Graphics();
  drawFormShading(lightG, points, fill, {
    highlightAlpha,
    shadowAlpha,
    highlightDepth,
    shadowDepth,
  });
  clippedGroup.addChild(lightG);

  if (hatch) {
    const hatchG = new Graphics();
    const cx = bounds.minX + bounds.w * 0.52;
    const cy = bounds.minY + bounds.h * 0.54;
    const diagSpan = bounds.w + bounds.h;
    const startOffset = bounds.w * 0.12;
    const angleJitter = (rng() - 0.5) * 0.12;
    const dx = Math.cos(-Math.PI * 0.25 + angleJitter);
    const dy = Math.sin(-Math.PI * 0.25 + angleJitter);

    for (let d = startOffset; d < diagSpan * 0.95; d += hatchSpacing * (0.85 + rng() * 0.3)) {
      const px = cx - bounds.w * 0.35 + d * 0.65;
      const py = cy + bounds.h * 0.35 - (d - startOffset) * 0.12;
      const len = 5 + rng() * Math.min(12, Math.max(bounds.w, bounds.h) * 0.36);
      const jx = (rng() - 0.5) * 1.1;
      const jy = (rng() - 0.5) * 1.1;
      hatchG
        .moveTo(px + jx, py + jy)
        .lineTo(px + dx * len + jx, py + dy * len + jy)
        .stroke({
          width: Math.max(0.75, STROKE_INNER * (0.72 + rng() * 0.26)),
          color: hatchColor,
          alpha: hatchAlpha * (0.75 + rng() * 0.35),
          cap: 'round',
        });
    }
    clippedGroup.addChild(hatchG);
  }

  if (drawClippedDetails) {
    const detailG = new Graphics();
    drawClippedDetails(detailG);
    clippedGroup.addChild(detailG);
  }

  parent.addChild(clippedGroup);

  if (drawInnerDetails) {
    const innerG = new Graphics();
    drawInnerDetails(innerG);
    parent.addChild(innerG);
  }

  if (contourWidth > 0) {
    const inkG = new Graphics();
    drawVariableOutline(
      inkG,
      points,
      contourWidth,
      contourVariance,
      seed + 101,
      contourColor,
      1,
      bottomTaperY,
      bottomTaperBand
    );
    parent.addChild(inkG);
  }
}

/** Backward-compatible alias for drawWashedShape. */
export const addCraftShape = drawWashedShape;

/**
 * Bakes any composed Container at true 2x HiDPI resolution (`128px` per `64px` logical tile),
 * immediately destroying all temporary child Graphics/masks while keeping shared wash textures intact.
 */
export function bakeCraftContainer(
  renderer: Renderer,
  content: Container,
  logicalW: number,
  logicalH: number
): Texture {
  const wrapper = new Container();
  content.scale.set(HIDPI_SPRITE_SCALE, HIDPI_SPRITE_SCALE);
  wrapper.addChild(content);
  const tex = renderer.generateTexture({
    target: wrapper,
    resolution: 1,
    antialias: true,
    frame: new Rectangle(0, 0, logicalW * HIDPI_SPRITE_SCALE, logicalH * HIDPI_SPRITE_SCALE),
  });
  wrapper.destroy({ children: true, texture: false });
  return tex;
}

/**
 * Bakes a single Graphics instance at 2x HiDPI and immediately destroys the temporary Graphics wrapper.
 */
export function bakeHiDPI(
  renderer: Renderer,
  g: Graphics,
  logicalW: number,
  logicalH: number
): Texture {
  const wrapper = new Container();
  g.scale.set(HIDPI_SPRITE_SCALE, HIDPI_SPRITE_SCALE);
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
