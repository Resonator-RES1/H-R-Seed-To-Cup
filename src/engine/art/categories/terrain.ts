/**
 * Category Compiler: Terrain & Ground (`0 du` visual elevation, `16x16 du` tile grid).
 * Pre-bakes:
 * - 16 cardinal bitmask variants (`0..15`, N=1 E=2 S=4 W=8) for Dry & Wet Tilled Soil with
 *   recessed North inner drop-shadow lips so garden beds sit sunken below meadow grade.
 * - 4 directional wet-to-dry soil moisture bleed halos (`N`, `E`, `S`, `W`).
 * - 16 cardinal Cobblestone Path tiles on a padded `18x18 du` (`72x72`) canvas with seeded
 *   irregular exposed contours (`±1.5-2.5 du`) and rounded dead-end caps, PLUS 4x2 seeded
 *   diagonal Inner-Corner stone clusters & mortar bridges (`NE`, `SE`, `SW`, `NW`) for 8-bit joins.
 * - 4 deterministic variants per cardinal direction of Grass-Overlap Fringes (`1.5-3 du` grass
 *   blades, specks, and soft sage wash tendrils) for paths and soil borders.
 * - 4x4 Hand-Laid Retaining Terrace Stone Walls (4 horizontal E/W states x 4 structural brick
 *   variants) with varied stone widths, mortar shifts, ±0.35 du coping undulation, broken bottom
 *   ink, nestled grass tufts, and a 3-5 du cool-umber South shadow skirt.
 * - Wooden Terrace Stairs & Arched Footbridge with abutment contact skirts.
 */

import { Container, Graphics, Renderer, Texture, TilingSprite } from 'pixi.js';
import { createSeededRng, hashSeed } from '../../prng';
import { PALETTE, STROKE_INNER, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  bakeHiDPI,
  buildConnectedTilePoints,
  darkenHex,
  drawGroundNestingTufts,
  drawVariableEdgeStroke,
  drawWashedShape,
  mixHex,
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
  CARDINAL_DIRS,
  CARDINAL_MASK_COUNT,
  CardinalDir,
  INNER_CORNER_DIRS,
  InnerCornerDir,
  isEdgeExposed,
} from '../scaleBudget';

export interface TerrainTextures {
  soil_dry: Texture;
  soil_dry_0: Texture;
  soil_dry_1: Texture;
  soil_dry_2: Texture;
  soil_wet: Texture;
  soil_wet_0: Texture;
  soil_wet_1: Texture;
  soil_wet_2: Texture;
  soil_dry_masks: Texture[]; // length 16 (bitmask 0..15)
  soil_wet_masks: Texture[]; // length 16 (bitmask 0..15)
  soil_wet_overlay_masks: Texture[]; // length 16 (4-bit wet CTM, 96x96 padded 4 du organic contour + damp halo)
  soil_surface_wash: Texture; // seamless 256x256 world-space mottled earthen wash (addressMode='repeat')
  soil_dry_inner_corner: Record<InnerCornerDir, Texture[]>; // 2 seeded variants per concave corner
  soil_wet_inner_corner: Record<InnerCornerDir, Texture[]>; // 2 seeded variants per concave corner
  soil_wet_bleed: Record<CardinalDir, Texture>;

  stone_path: Texture;
  stone_path_0: Texture;
  stone_path_1: Texture;
  stone_path_2: Texture;
  stone_path_3: Texture;
  stone_path_masks: Texture[]; // length 16 (bitmask 0..15), 72x72 padded bleed
  stone_path_inner_corner: Record<InnerCornerDir, Texture[]>; // 2 seeded variants per inner corner

  edge_skirt_grass: Record<CardinalDir, Texture>;
  edge_skirt_grass_variants: Record<CardinalDir, Texture[]>; // 4 deterministic variants per dir
  edge_skirt_soil: Record<CardinalDir, Texture>;
  edge_skirt_path: Record<CardinalDir, Texture>;
  edge_skirt_path_variants: Record<CardinalDir, Texture[]>; // 4 deterministic grass-over-stone fringes

  terrace_wall: Texture;
  terrace_wall_0: Texture;
  terrace_wall_1: Texture;
  terrace_wall_2: Texture;
  terrace_wall_3: Texture;
  terrace_wall_masks: Texture[]; // 0=isolated, 1=E, 2=W, 3=E+W connected (default variant 0)
  terrace_wall_variants: Texture[][]; // [hMask 0..3][variant 0..3]
  terrace_stairs: Texture;
  bridge: Texture;
}

/**
 * Bakes a 4-bit connected tilled soil tile (`16x16 du` = 64x64 logical).
 * Exposed North edges receive a crisp recessed inner drop-shadow lip so garden beds sit sunken
 * below meadow grade; connected edges extend flush to 0..64 with borderless furrow rows.
 */
function bakeConnectedSoilTile(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  wet: boolean,
  mask: number,
  variantSalt = 0
): Texture {
  const size = du(ASSET_SCALE_SPECS.soil_dry.canvasWidthDu); // 64
  const seed = hashSeed(wet ? 'soil_wet_ctm' : 'soil_dry_ctm', mask, variantSalt);
  const rng = createSeededRng(seed);
  const root = new Container();

  const inset = du(0.75); // 3 world px inset on exposed sides only
  const cornerR = du(3.2); // generous rounded outer corner softening tilled bed silhouettes
  const { points, x0, y0, x1, y1, exposedEdges } = buildConnectedTilePoints(
    size,
    mask,
    inset,
    cornerR,
    seed,
    0.6
  );

  // Lock all connected soil tiles to one exact uniform base color so tile seams never show
  const fill = wet ? PALETTE.soilWet : PALETTE.soilDry;
  const furrowDark = wet ? 0x3b2213 : 0x73492a;
  const ridgeLight = wet ? 0x7a5136 : 0xc08c5c;
  const rimCol = wet ? 0x3d2213 : 0x6f4729;
  const coolShadow = mixHex(darkenHex(fill, 0.44), 0x222938, 0.34);

  // 0. Soft outer earthen shoulder bevel blending rounded outer corners into meadow grade
  const bevelG = new Graphics();
  bevelG.poly(points, true).stroke({
    width: 5.5,
    color: wet ? 0x5c4028 : 0x9b7952,
    alpha: 0.3,
    join: 'round',
  });
  root.addChild(bevelG);

  // 1. Uniform base silhouette fill (continuous world-space wash projected over plot in terrainRenderer)
  const fillG = new Graphics();
  fillG.poly(points, true).fill(fill);
  root.addChild(fillG);

  // 2. Clipped continuous borderless furrows + recessed inner drop-shadow lip
  const clipped = new Container();
  const maskG = new Graphics();
  maskG.poly(points, true).fill(0xffffff);
  clipped.addChild(maskG);
  clipped.mask = maskG;

  const detailG = new Graphics();

  // Continuous horizontal plowed furrows spanning flush across connected E/W edges
  // Deterministic row wave matches identically across horizontal neighbors so furrows never step
  const furrowStartX = isEdgeExposed(mask, BIT_W) ? x0 + 4 : -2;
  const furrowEndX = isEdgeExposed(mask, BIT_E) ? x1 - 4 : size + 2;
  const furrowYs = [du(2.9), du(6.35), du(9.8), du(13.25)];
  const furrowWaves = [0.45, -0.35, 0.4, -0.42];

  for (let row = 0; row < furrowYs.length; row++) {
    const fy = furrowYs[row];
    const wave = furrowWaves[row];
    detailG
      .moveTo(furrowStartX, fy)
      .quadraticCurveTo((furrowStartX + furrowEndX) * 0.5, fy + wave, furrowEndX, fy)
      .stroke({ width: 3.0, color: furrowDark, alpha: 0.68, cap: 'round' });
    detailG
      .moveTo(furrowStartX, fy - 2.3)
      .quadraticCurveTo((furrowStartX + furrowEndX) * 0.5, fy - 2.3 + wave * 0.7, furrowEndX, fy - 2.3)
      .stroke({ width: 1.45, color: ridgeLight, alpha: wet ? 0.4 : 0.56, cap: 'round' });
  }

  // Organic soil clods & mineral pebbles kept safely inside tile interior (never sliced at seams)
  const clodCount = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < clodCount; i++) {
    const cx = x0 + 10 + rng() * Math.max(8, x1 - x0 - 20);
    const cy = y0 + 10 + rng() * Math.max(8, y1 - y0 - 20);
    const cr = 1.3 + rng() * 1.5;
    detailG.ellipse(cx, cy, cr, cr * 0.72).fill({
      color: i % 2 === 0 ? furrowDark : ridgeLight,
      alpha: wet ? 0.36 : 0.44,
    });
  }

  if (wet) {
    for (let i = 0; i < 3; i++) {
      const sx = x0 + 11 + rng() * Math.max(10, x1 - x0 - 22);
      const sy = y0 + 10 + rng() * Math.max(10, y1 - y0 - 20);
      detailG.ellipse(sx, sy, 4.5 + rng() * 3.2, 1.45).fill({ color: 0xb78b68, alpha: 0.28 });
    }
  }

  // Recessed Terrain Inner Drop-Shadow Lip:
  // Top-left light casts an inner lip shadow along North (and lightly West) exposed borders,
  // while South/East catch a faint warm bevel highlight — reading as sunken below meadow grade!
  for (const edge of exposedEdges) {
    const count = Math.floor(edge.pts.length / 2);
    if (count < 2) continue;
    detailG.moveTo(edge.pts[0], edge.pts[1]);
    for (let i = 1; i < count; i++) {
      detailG.lineTo(edge.pts[i * 2], edge.pts[i * 2 + 1]);
    }
    if (edge.dir === 'n') {
      // Deep inner drop-shadow lip along North edge (recessed garden bed wall)
      detailG.stroke({
        width: 9.2,
        color: coolShadow,
        alpha: wet ? 0.46 : 0.42,
        cap: 'round',
        join: 'round',
      });
      detailG.moveTo(edge.pts[0], edge.pts[1] + 1.2);
      for (let i = 1; i < count; i++) {
        detailG.lineTo(edge.pts[i * 2], edge.pts[i * 2 + 1] + 1.2);
      }
      detailG.stroke({
        width: 4.4,
        color: 0x26170e,
        alpha: wet ? 0.42 : 0.36,
        cap: 'round',
        join: 'round',
      });
    } else if (edge.dir === 'w') {
      // Subtle recessed inner drop-shadow along West side (top-left light angle)
      detailG.stroke({
        width: 6.4,
        color: coolShadow,
        alpha: wet ? 0.3 : 0.25,
        cap: 'round',
        join: 'round',
      });
    } else {
      // Subtle sunlit lower-right inner edge bevel catching top-left light inside recess
      detailG.stroke({
        width: 3.4,
        color: 0xf4dcb2,
        alpha: wet ? 0.14 : 0.22,
        cap: 'round',
        join: 'round',
      });
    }
  }

  clipped.addChild(detailG);
  root.addChild(clipped);

  // 3. Exposed-edge earthen rim (slightly softened on South edge so meadow grass merges naturally)
  const rimG = new Graphics();
  for (const edge of exposedEdges) {
    const rimAlpha = edge.dir === 's' ? 0.56 : 0.84;
    const rimWidth = edge.dir === 'n' ? STROKE_INNER * 1.45 : STROKE_INNER * 1.15;
    drawVariableEdgeStroke(
      rimG,
      edge.pts,
      rimWidth,
      rimCol,
      seed + edge.dir.charCodeAt(0) * 19,
      rimAlpha
    );
  }

  // Subtle corner grass tufts overlapping rounded exposed outer corners
  const outerCorners: Array<[boolean, boolean, number, number, number]> = [
    [isEdgeExposed(mask, BIT_N), isEdgeExposed(mask, BIT_W), x0 + 4, y0 + 5, -1],
    [isEdgeExposed(mask, BIT_N), isEdgeExposed(mask, BIT_E), x1 - 4, y0 + 5, 1],
    [isEdgeExposed(mask, BIT_S), isEdgeExposed(mask, BIT_W), x0 + 4, y1 - 4, -1],
    [isEdgeExposed(mask, BIT_S), isEdgeExposed(mask, BIT_E), x1 - 4, y1 - 4, 1],
  ];
  for (let i = 0; i < outerCorners.length; i++) {
    const [e1, e2, cxCorner, cyCorner, sgn] = outerCorners[i];
    if (!e1 || !e2) continue;
    rimG.ellipse(cxCorner, cyCorner, 5.2, 3.2).fill({ color: PALETTE.hillsideSage, alpha: 0.46 });
    rimG
      .moveTo(cxCorner, cyCorner + 2)
      .quadraticCurveTo(cxCorner + sgn * 1.5, cyCorner - 2.5, cxCorner + sgn * 3.8, cyCorner - 4.5)
      .moveTo(cxCorner - sgn * 2, cyCorner + 2)
      .quadraticCurveTo(cxCorner - sgn * 1, cyCorner - 2, cxCorner + sgn * 0.4, cyCorner - 5.2)
      .stroke({ width: 1.35, color: 0x5c7c37, cap: 'round', alpha: 0.85 });
  }
  root.addChild(rimG);

  return bakeCraftContainer(renderer, root, size, size);
}

/**
 * Bakes a concave inner-corner grass fillet & recessed earthen bevel lip (`64x64` logical)
 * composited onto tilled soil tiles whenever two adjacent cardinal neighbors are tilled
 * while their shared diagonal is grass (replaces hard 90-degree concave notches).
 */
function bakeSoilInnerCorner(
  renderer: Renderer,
  _washLib: SurfaceWashLibrary,
  wet: boolean,
  corner: InnerCornerDir,
  variant: number
): Texture {
  const size = du(16); // 64
  const seed = hashSeed(wet ? 'soil_wet_inner' : 'soil_dry_inner', corner, variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  const cornerX = corner === 'ne' || corner === 'se' ? size : 0;
  const cornerY = corner === 'se' || corner === 'sw' ? size : 0;
  const dirX = corner === 'ne' || corner === 'se' ? -1 : 1;
  const dirY = corner === 'se' || corner === 'sw' ? -1 : 1;
  const r = du(3.4); // ~13.6px rounded grass fillet radius

  const toCanvas = (u: number, v: number): [number, number] => [
    cornerX + dirX * u,
    cornerY + dirY * v,
  ];

  // Smooth quarter-circle concave fillet polygon tucked into the diagonal corner
  const filletPts: number[] = [cornerX, cornerY];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * (Math.PI * 0.5);
    const [px, py] = toCanvas(Math.cos(ang) * r, Math.sin(ang) * r);
    filletPts.push(px, py);
  }

  const g = new Graphics();

  // Recessed earthen lip shadow hugging the inner grass curve
  const lipPts: number[] = [cornerX, cornerY];
  const lipR = r + 3.2;
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * (Math.PI * 0.5);
    const [px, py] = toCanvas(Math.cos(ang) * lipR, Math.sin(ang) * lipR);
    lipPts.push(px, py);
  }
  const isNorth = corner === 'nw' || corner === 'ne';
  g.poly(lipPts, true).fill({
    color: wet ? 0x2e1c11 : 0x5c3c24,
    alpha: isNorth ? 0.34 : 0.22,
  });

  // Meadow grass rounded fillet filling the concave 90-degree notch
  g.poly(filletPts, true).fill(PALETTE.hillsideSage);

  // Curved earthen rim edge tracing only the interior arc
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * (Math.PI * 0.5);
    const [px, py] = toCanvas(Math.cos(ang) * r, Math.sin(ang) * r);
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke({
    width: 1.8,
    color: wet ? 0x3b2213 : 0x6f4729,
    alpha: 0.72,
    cap: 'round',
    join: 'round',
  });

  // Two soft overlapping grass blades emerging from the rounded cove
  for (let i = 0; i < 2; i++) {
    const [bx, by] = toCanvas(2.4 + i * 3.8, 3.0 + (1 - i) * 3.4);
    const h = 5.0 + rng() * 2.8;
    g.moveTo(bx, by)
      .quadraticCurveTo(bx + dirX * 1.6, by - h * 0.6, bx + dirX * 3.2, by - h)
      .stroke({ width: 1.35, color: i === 0 ? 0x5d7e38 : 0x739947, cap: 'round', alpha: 0.86 });
  }

  root.addChild(g);
  return bakeCraftContainer(renderer, root, size, size);
}

/**
 * Bakes a soft directional wet-to-dry moisture bleed overlay (`~3.5 du` feather)
 * stamped along the shared seam of a dry tilled soil tile adjacent to a watered tile.
 */
function bakeSoilWetBleed(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  dir: CardinalDir
): Texture {
  const size = du(16); // 64
  const depth = du(3.4);
  const root = new Container();
  const rng = createSeededRng(hashSeed('wet_bleed', dir));

  const g = new Graphics();
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    const band = depth * t;
    const alpha = 0.22 * (1 - t * 0.72);
    if (dir === 'n') {
      g.rect(0, 0, size, band).fill({ color: PALETTE.soilWet, alpha });
    } else if (dir === 's') {
      g.rect(0, size - band, size, band).fill({ color: PALETTE.soilWet, alpha });
    } else if (dir === 'w') {
      g.rect(0, 0, band, size).fill({ color: PALETTE.soilWet, alpha });
    } else {
      g.rect(size - band, 0, band, size).fill({ color: PALETTE.soilWet, alpha });
    }
  }

  for (let i = 0; i < 6; i++) {
    const along = 6 + (i / 5) * (size - 12) + (rng() - 0.5) * 4;
    const reach = depth * (0.45 + rng() * 0.65);
    const rx = 5 + rng() * 4;
    const ry = 3 + rng() * 2.5;
    if (dir === 'n') {
      g.ellipse(along, reach * 0.55, rx, ry).fill({ color: PALETTE.soilWet, alpha: 0.16 });
    } else if (dir === 's') {
      g.ellipse(along, size - reach * 0.55, rx, ry).fill({ color: PALETTE.soilWet, alpha: 0.16 });
    } else if (dir === 'w') {
      g.ellipse(reach * 0.55, along, ry, rx).fill({ color: PALETTE.soilWet, alpha: 0.16 });
    } else {
      g.ellipse(size - reach * 0.55, along, ry, rx).fill({ color: PALETTE.soilWet, alpha: 0.16 });
    }
  }

  const maskG = new Graphics();
  if (dir === 'n') maskG.rect(0, 0, size, depth).fill(0xffffff);
  else if (dir === 's') maskG.rect(0, size - depth, size, depth).fill(0xffffff);
  else if (dir === 'w') maskG.rect(0, 0, depth, size).fill(0xffffff);
  else maskG.rect(size - depth, 0, depth, size).fill(0xffffff);

  const washGroup = new Container();
  washGroup.addChild(maskG);
  washGroup.mask = maskG;
  const wash = new TilingSprite({ texture: washLib.rough, width: size, height: size });
  wash.tilePosition.set(Math.floor(rng() * 128), Math.floor(rng() * 128));
  wash.alpha = 0.14;
  washGroup.addChild(wash);

  root.addChild(g, washGroup);
  return bakeCraftContainer(renderer, root, size, size);
}

/**
 * Generates a seamless 256x256 tileable world-space mottled earthen wash texture
 * (`addressMode = 'repeat'`) projected continuously across contiguous tilled soil plots
 * so garden beds read as one uninterrupted stretch of earth with zero 64x64 tile seams.
 */
function createSoilSurfaceWashTexture(): Texture {
  const size = 256;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  ctx.clearRect(0, 0, size, size);
  const rng = createSeededRng(hashSeed('soil_world_wash_v1', 0x7b2e19a3));

  const drawWrappedEllipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rot: number,
    fillStyle: string
  ) => {
    ctx.fillStyle = fillStyle;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = cx + ox;
        const y = cy + oy;
        if (x + rx < -4 || x - rx > size + 4 || y + ry < -4 || y - ry > size + 4) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  // Broad painterly loam/clay moisture blotches spanning multiple tiles seamlessly
  for (let i = 0; i < 42; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rx = 20 + rng() * 36;
    const ry = 14 + rng() * 26;
    const rot = rng() * Math.PI;
    const warm = i % 2 === 0;
    const col = warm
      ? `rgba(196, 144, 96, ${(0.08 + rng() * 0.08).toFixed(3)})`
      : `rgba(88, 52, 28, ${(0.08 + rng() * 0.09).toFixed(3)})`;
    drawWrappedEllipse(cx, cy, rx, ry, rot, col);
  }

  // Medium organic earthen clumps & mineral grain flecks
  for (let i = 0; i < 110; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rx = 3 + rng() * 9;
    const ry = 2 + rng() * 6;
    const rot = rng() * Math.PI;
    const dark = i % 3 !== 0;
    const col = dark
      ? `rgba(68, 39, 20, ${(0.07 + rng() * 0.08).toFixed(3)})`
      : `rgba(218, 174, 126, ${(0.07 + rng() * 0.07).toFixed(3)})`;
    drawWrappedEllipse(cx, cy, rx, ry, rot, col);
  }

  const tex = Texture.from(canvas);
  tex.source.addressMode = 'repeat';
  return tex;
}

/**
 * Bakes a 4-bit cardinal connected organic watered-soil overlay on a padded `96x96` (`24x24 du`,
 * `pad = 4 du = 16 px`) canvas.
 * - Connected watered sides lock flush to `[pad..pad+64]` with zero seam so adjacent watered tiles merge.
 * - Exposed sides bordering dry soil use a seeded, irregular organic wet contour plus a soft
 *   feathered damp darkening halo bleeding `2-4 du` across the boundary onto neighboring dry dirt.
 */
function bakeConnectedWetSoilOverlay(renderer: Renderer, wetMask: number): Texture {
  const tileSize = du(16); // 64
  const pad = du(4); // 16 px bleed margin for 2-4 du organic damp halo
  const canvasSize = tileSize + pad * 2; // 96
  const seed = hashSeed('soil_wet_organic_ctm', wetMask);
  const rng = createSeededRng(seed);
  const root = new Container();

  const expN = isEdgeExposed(wetMask, BIT_N);
  const expE = isEdgeExposed(wetMask, BIT_E);
  const expS = isEdgeExposed(wetMask, BIT_S);
  const expW = isEdgeExposed(wetMask, BIT_W);

  const buildWetContour = (expandPx: number, jitterAmp: number, salt: number): number[] => {
    const localRng = createSeededRng(seed + salt);
    // Exposed edges sit slightly irregular around the tile border; connected edges lock flush to pad..pad+64
    const x0 = expW ? pad + du(0.45) - expandPx : pad;
    const y0 = expN ? pad + du(0.45) - expandPx : pad;
    const x1 = expE ? pad + tileSize - du(0.45) + expandPx : pad + tileSize;
    const y1 = expS ? pad + tileSize - du(0.45) + expandPx : pad + tileSize;

    const rBase = du(3.6) + expandPx * 0.45;
    const rTL = expN && expW ? rBase : 0;
    const rTR = expN && expE ? rBase : 0;
    const rBR = expS && expE ? rBase : 0;
    const rBL = expS && expW ? rBase : 0;

    const pts: number[] = [];
    const pushCorner = (cx: number, cy: number, rad: number, a0: number, a1: number) => {
      if (rad <= 0.5) {
        pts.push(cx, cy);
        return;
      }
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const a = a0 + ((a1 - a0) * i) / steps;
        const mod = 1 + (localRng() * 2 - 1) * 0.14;
        pts.push(cx + Math.cos(a) * rad * mod, cy + Math.sin(a) * rad * mod);
      }
    };

    const wave = (t: number) => {
      const env = 0.35 + 0.65 * Math.sin(t * Math.PI);
      return (localRng() * 2 - 1) * jitterAmp * env;
    };

    // Top-left -> North edge
    pushCorner(x0 + rTL, y0 + rTL, rTL, Math.PI, Math.PI * 1.5);
    if (expN) {
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const x = x0 + rTL + (x1 - rTR - (x0 + rTL)) * t;
        pts.push(x, y0 + wave(t));
      }
    }
    // Top-right -> East edge
    pushCorner(x1 - rTR, y0 + rTR, rTR, Math.PI * 1.5, Math.PI * 2);
    if (expE) {
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const y = y0 + rTR + (y1 - rBR - (y0 + rTR)) * t;
        pts.push(x1 + wave(t), y);
      }
    }
    // Bottom-right -> South edge
    pushCorner(x1 - rBR, y1 - rBR, rBR, 0, Math.PI * 0.5);
    if (expS) {
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const x = x1 - rBR - (x1 - rBR - (x0 + rBL)) * t;
        pts.push(x, y1 + wave(t));
      }
    }
    // Bottom-left -> West edge
    pushCorner(x0 + rBL, y1 - rBL, rBL, Math.PI * 0.5, Math.PI);
    if (expW) {
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const y = y1 - rBL - (y1 - rBL - (y0 + rTL)) * t;
        pts.push(x0 + wave(t), y);
      }
    }

    return pts;
  };

  // 1. Feathered damp darkening halo bleeding 2-4 du (8..15 px) onto neighboring dry tilled soil
  const haloG = new Graphics();
  const haloTiers: Array<{ expand: number; alpha: number; jitter: number; salt: number }> = [
    { expand: du(3.4), alpha: 0.11, jitter: du(1.5), salt: 11 },
    { expand: du(2.3), alpha: 0.17, jitter: du(1.35), salt: 23 },
    { expand: du(1.2), alpha: 0.25, jitter: du(1.15), salt: 37 },
  ];
  for (const tier of haloTiers) {
    const haloPts = buildWetContour(tier.expand, tier.jitter, tier.salt);
    haloG.poly(haloPts, true).fill({ color: 0x472a16, alpha: tier.alpha });
  }
  root.addChild(haloG);

  // 2. Main organic soaked wet soil body
  const corePts = buildWetContour(0, du(1.25), 53);
  const coreG = new Graphics();
  coreG.poly(corePts, true).fill({ color: PALETTE.soilWet, alpha: 0.94 });
  root.addChild(coreG);

  // 3. Clipped soaked furrows & damp sheen inside the organic wet contour
  const clipped = new Container();
  const maskG = new Graphics();
  maskG.poly(corePts, true).fill(0xffffff);
  clipped.addChild(maskG);
  clipped.mask = maskG;

  const detailG = new Graphics();
  const furrowYs = [du(2.9), du(6.35), du(9.8), du(13.25)];
  const furrowWaves = [0.45, -0.35, 0.4, -0.42];
  for (let row = 0; row < furrowYs.length; row++) {
    const fy = pad + furrowYs[row];
    const wave = furrowWaves[row];
    detailG
      .moveTo(pad - 4, fy)
      .quadraticCurveTo(pad + tileSize * 0.5, fy + wave, pad + tileSize + 4, fy)
      .stroke({ width: 3.1, color: 0x351e10, alpha: 0.72, cap: 'round' });
    detailG
      .moveTo(pad - 4, fy - 2.2)
      .quadraticCurveTo(pad + tileSize * 0.5, fy - 2.2 + wave * 0.7, pad + tileSize + 4, fy - 2.2)
      .stroke({ width: 1.4, color: 0x82573a, alpha: 0.44, cap: 'round' });
  }

  // Subtle wet moisture glint streaks tucked inside center
  for (let i = 0; i < 3; i++) {
    const sx = pad + 14 + rng() * 36;
    const sy = pad + 12 + rng() * 40;
    detailG.ellipse(sx, sy, 4.5 + rng() * 3.5, 1.45).fill({ color: 0xc2946e, alpha: 0.24 });
  }

  clipped.addChild(detailG);
  root.addChild(clipped);

  return bakeCraftContainer(renderer, root, canvasSize, canvasSize);
}

/**
 * Builds an irregular organic bedding polygon for cobblestone paths inside a `72x72` (`18x18 du`)
 * padded canvas where the `64x64` tile occupies `[PAD..PAD+64]`.
 * Connected sides lock flush to tile boundaries; exposed sides & dead-end caps perturb by
 * `±du(1.5..2.5)` (`±6..10 px`) so walkways never cut off along straight grid lines.
 */
function buildRoughCobbleBedPoly(
  tileSize: number,
  pad: number,
  mask: number,
  seed: number
): { pts: number[]; expN: boolean; expE: boolean; expS: boolean; expW: boolean } {
  const rng = createSeededRng(seed);
  const expN = isEdgeExposed(mask, BIT_N);
  const expE = isEdgeExposed(mask, BIT_E);
  const expS = isEdgeExposed(mask, BIT_S);
  const expW = isEdgeExposed(mask, BIT_W);

  const connCount = (expN ? 0 : 1) + (expE ? 0 : 1) + (expS ? 0 : 1) + (expW ? 0 : 1);
  const isEndCap = connCount <= 1;

  // Exposed inset centers around ~5px inward from tile edge while perturbation swings ±6..10px
  const inset = isEndCap ? du(1.55) : du(1.15);
  const x0 = expW ? pad + inset : pad;
  const y0 = expN ? pad + inset : pad;
  const x1 = expE ? pad + tileSize - inset : pad + tileSize;
  const y1 = expS ? pad + tileSize - inset : pad + tileSize;

  const rBase = isEndCap ? du(3.4) : du(2.5);
  const rTL = expN && expW ? rBase : 0;
  const rTR = expN && expE ? rBase : 0;
  const rBR = expS && expE ? rBase : 0;
  const rBL = expS && expW ? rBase : 0;

  // Perturbation amplitude ±du(1.5..2.2) on exposed edges so outer silhouette undulates organically
  const edgeWave = () => (rng() * 2 - 1) * du(1.65);

  const pts: number[] = [];
  const pushCorner = (cx: number, cy: number, rad: number, a0: number, a1: number) => {
    if (rad <= 0.5) {
      pts.push(cx, cy);
      return;
    }
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      const radialMod = 1 + (rng() * 2 - 1) * 0.18;
      pts.push(cx + Math.cos(a) * rad * radialMod, cy + Math.sin(a) * rad * radialMod);
    }
  };

  // Top-left -> North edge
  pushCorner(x0 + rTL, y0 + rTL, rTL, Math.PI, Math.PI * 1.5);
  if (expN) {
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const x = x0 + rTL + (x1 - rTR - (x0 + rTL)) * t;
      pts.push(x, y0 + edgeWave() * (0.65 + 0.35 * Math.sin(t * Math.PI)));
    }
  }
  // Top-right -> East edge
  pushCorner(x1 - rTR, y0 + rTR, rTR, Math.PI * 1.5, Math.PI * 2);
  if (expE) {
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const y = y0 + rTR + (y1 - rBR - (y0 + rTR)) * t;
      pts.push(x1 + edgeWave() * (0.65 + 0.35 * Math.sin(t * Math.PI)), y);
    }
  }
  // Bottom-right -> South edge
  pushCorner(x1 - rBR, y1 - rBR, rBR, 0, Math.PI * 0.5);
  if (expS) {
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const x = x1 - rBR - (x1 - rBR - (x0 + rBL)) * t;
      pts.push(x, y1 + edgeWave() * (0.65 + 0.35 * Math.sin(t * Math.PI)));
    }
  }
  // Bottom-left -> West edge
  pushCorner(x0 + rBL, y1 - rBL, rBL, Math.PI * 0.5, Math.PI);
  if (expW) {
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const y = y1 - rBL - (y1 - rBL - (y0 + rTL)) * t;
      pts.push(x0 + edgeWave() * (0.65 + 0.35 * Math.sin(t * Math.PI)), y);
    }
  }

  return { pts, expN, expE, expS, expW };
}

/** Shared helper drawing a single washed cobblestone with soft underside seat shadow. */
function drawCobblestone(
  root: Container,
  washLib: SurfaceWashLibrary,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  sr: number,
  col: number,
  seed: number
): void {
  if (sw < 5.5 || sh < 5.5) return;
  const pts = organicRoundedRectPoints(sx, sy, sw, sh, sr, seed, 0.72);
  // Subtle directional bottom-right seat shadow beneath each flagstone
  const shG = new Graphics();
  shG
    .poly(
      pts.map((v, idx) => (idx % 2 === 0 ? v + 1.1 : v + 1.9)),
      true
    )
    .fill({ color: 0x4b4437, alpha: 0.38 });
  root.addChild(shG);

  drawWashedShape(root, washLib, {
    points: pts,
    fill: col,
    seed: seed + 37,
    finish: 'rough',
    washAlpha: 0.36,
    highlightAlpha: 0.36,
    shadowAlpha: 0.26,
    highlightDepth: 1.85,
    shadowDepth: 2.3,
    hatch: false,
    contourWidth: STROKE_INNER * 1.15,
    contourVariance: 0.24,
    contourColor: 0x575248,
  });
}

/**
 * Bakes a 4-bit connected Cobblestone Path tile on a `72x72` (`18x18 du`) padded canvas.
 * Exposed borders and dead-end caps let outer cobblestones jut outward or tuck inward by
 * `±du(1.5..2.5)` with scattered edge pebbles and subtle mortar bedding—no straight grid cuts!
 */
function bakeConnectedStonePath(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  mask: number,
  variantSalt = 0
): Texture {
  const tileSize = du(16); // 64
  const canvasSize = du(ASSET_SCALE_SPECS.stone_path.canvasWidthDu); // 72
  const pad = (canvasSize - tileSize) * 0.5; // 4
  const seed = hashSeed('stone_path_ctm_v2', mask, variantSalt);
  const rng = createSeededRng(seed);
  const root = new Container();

  const { pts: bedPts, expN, expE, expS, expW } = buildRoughCobbleBedPoly(tileSize, pad, mask, seed);

  // 1. Soft sandy-gravel mortar bedding (no hard straight ink line on exposed borders!)
  const bedG = new Graphics();
  bedG.poly(bedPts, true).fill({ color: 0xbcae8f, alpha: 0.52 });
  // Subtle sandy outer wash halo so mortar blends into meadow grass
  bedG.poly(bedPts, true).stroke({ width: 3.2, color: 0xc2b28f, alpha: 0.26, join: 'round' });
  root.addChild(bedG);

  const palette = [0xaba59a, 0x9b968b, 0xb5afa3, 0xa29d92, 0x959086, 0xaea89c];
  const pickCol = (idx: number) =>
    shiftHex(
      palette[idx % palette.length],
      Math.round((rng() - 0.5) * 14),
      Math.round((rng() - 0.5) * 12),
      Math.round((rng() - 0.5) * 10)
    );

  // 2. Irregular staggered interior flagstones with organic ±du(1.5..2.2) jut/tuck on exposed edges
  const stones: Array<[number, number, number, number, number, number]> = [];
  const jut = (exposed: boolean) => (exposed ? (rng() * 2 - 1) * du(1.75) : 0);

  const baseX0 = pad + (expW ? 8.5 : 5);
  const baseX1 = pad + tileSize - (expE ? 8.5 : 5);
  const baseY0 = pad + (expN ? 8.5 : 5);
  const baseY1 = pad + tileSize - (expS ? 8.5 : 5);
  const spanW = Math.max(24, baseX1 - baseX0);
  const spanH = Math.max(24, baseY1 - baseY0);

  const splitX1 = baseX0 + spanW * (0.43 + rng() * 0.14);
  const splitX2 = baseX0 + spanW * (0.36 + rng() * 0.16);
  const splitX3 = baseX0 + spanW * (0.48 + rng() * 0.14);
  const splitY1 = baseY0 + spanH * (0.33 + rng() * 0.08);
  const splitY2 = baseY0 + spanH * (0.67 + rng() * 0.07);

  // Row 1 stones (top-left & top-right — outer edges jut/tuck organically on exposed sides)
  const r1LeftX = baseX0 + jut(expW);
  const r1TopL = baseY0 + jut(expN);
  const r1TopR = baseY0 + jut(expN);
  const r1RightX = baseX1 + jut(expE);
  stones.push(
    [r1LeftX, r1TopL, Math.max(10, splitX1 - r1LeftX - 2.2), Math.max(10, splitY1 - r1TopL - 2), 4.6, pickCol(0)],
    [splitX1 + 1.2, r1TopR, Math.max(10, r1RightX - splitX1 - 1.2), Math.max(10, splitY1 - r1TopR - 1.8), 4.6, pickCol(1)]
  );

  // Row 2 stones (mid-left & mid-right)
  const r2LeftX = baseX0 + jut(expW);
  const r2RightX = baseX1 + jut(expE);
  stones.push(
    [r2LeftX, splitY1 + 1.6, Math.max(10, splitX2 - r2LeftX - 2.0), Math.max(10, splitY2 - splitY1 - 2.8), 4.5, pickCol(2)],
    [splitX2 + 1.5, splitY1 + 1.3, Math.max(10, r2RightX - splitX2 - 1.5), Math.max(10, splitY2 - splitY1 - 2.5), 4.6, pickCol(3)]
  );

  // Row 3 stones (bottom-left & bottom-right)
  const r3LeftX = baseX0 + jut(expW);
  const r3RightX = baseX1 + jut(expE);
  const r3BotL = baseY1 + jut(expS);
  const r3BotR = baseY1 + jut(expS);
  stones.push(
    [r3LeftX, splitY2 + 1.6, Math.max(10, splitX3 - r3LeftX - 2.2), Math.max(10, r3BotL - splitY2 - 1.6), 4.5, pickCol(4)],
    [splitX3 + 1.5, splitY2 + 1.6, Math.max(10, r3RightX - splitX3 - 1.5), Math.max(10, r3BotR - splitY2 - 1.6), 4.6, pickCol(5)]
  );

  // 3. Connected-edge seam-bridging flagstones (flush across tile seams for interlocking walkways)
  if (!expN) {
    stones.push(
      [pad + 10, pad - 2.5, 18, 9.5, 3.6, pickCol(6)],
      [pad + 35, pad - 2.5, 19, 9.5, 3.6, pickCol(7)]
    );
  }
  if (!expS) {
    stones.push(
      [pad + 10, pad + tileSize - 7, 18, 9.5, 3.6, pickCol(8)],
      [pad + 35, pad + tileSize - 6.8, 19, 9.5, 3.6, pickCol(9)]
    );
  }
  if (!expW) {
    stones.push(
      [pad - 2.5, pad + 11, 9.5, 17, 3.6, pickCol(10)],
      [pad - 2.5, pad + 35, 9.5, 18, 3.6, pickCol(11)]
    );
  }
  if (!expE) {
    stones.push(
      [pad + tileSize - 7, pad + 11, 9.5, 17, 3.6, pickCol(12)],
      [pad + tileSize - 7, pad + 35, 9.5, 18, 3.6, pickCol(13)]
    );
  }

  // 4. Loose stepping-stone outliers on exposed borders & dead-end terminators (organic breakup)
  const connCount = (expN ? 0 : 1) + (expE ? 0 : 1) + (expS ? 0 : 1) + (expW ? 0 : 1);
  if (connCount <= 1) {
    // Dead-end cap or isolated stepping stone gets 2 extra small irregular outer cobbles
    for (let i = 0; i < 2; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 20 + rng() * 8;
      const ox = canvasSize * 0.5 + Math.cos(ang) * dist - 5;
      const oy = canvasSize * 0.5 + Math.sin(ang) * dist - 4;
      stones.push([ox, oy, 8 + rng() * 4.5, 6.5 + rng() * 3.5, 3.2, pickCol(14 + i)]);
    }
  }

  for (let i = 0; i < stones.length; i++) {
    const [sx, sy, sw, sh, sr, col] = stones[i];
    drawCobblestone(root, washLib, sx, sy, sw, sh, sr, col, seed + 120 + i * 29);
  }

  // 5. Crevice moss specks & loose gravel pebbles along exposed seams
  const detailG = new Graphics();
  const mossCount = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < mossCount; i++) {
    const mx = pad + 11 + rng() * 42;
    const my = pad + 11 + rng() * 42;
    detailG.ellipse(mx, my, 2.0 + rng() * 1.4, 1.4 + rng() * 0.9).fill({ color: 0x698840, alpha: 0.7 });
  }
  // Tiny scattered edge pebbles spilling slightly off exposed edges
  const addEdgePebbles = (xMin: number, xMax: number, yMin: number, yMax: number) => {
    for (let i = 0; i < 2; i++) {
      const px = xMin + rng() * (xMax - xMin);
      const py = yMin + rng() * (yMax - yMin);
      detailG
        .ellipse(px, py, 2.2 + rng() * 1.6, 1.6 + rng() * 1.1)
        .fill({ color: pickCol(i + 2), alpha: 0.85 })
        .stroke({ width: 0.85, color: 0x575248, alpha: 0.72 });
    }
  };
  if (expN) addEdgePebbles(pad + 12, pad + 52, pad + 1, pad + 7);
  if (expS) addEdgePebbles(pad + 12, pad + 52, pad + 57, pad + 63);
  if (expW) addEdgePebbles(pad + 1, pad + 7, pad + 12, pad + 52);
  if (expE) addEdgePebbles(pad + 57, pad + 63, pad + 12, pad + 52);

  root.addChild(detailG);
  return bakeCraftContainer(renderer, root, canvasSize, canvasSize);
}

/**
 * Bakes a seeded 8-bit Inner-Corner Cobblestone Infill overlay (`72x72` logical, matching stone_path).
 * Composited over L-turns and T-junctions when two adjacent cardinal neighbors are paths but
 * their shared diagonal is open — replaces sharp 90-degree square notches with curved wedge
 * stones, mortar bridge, and a soft meadow grass cove.
 */
function bakeStonePathInnerCorner(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  corner: InnerCornerDir,
  variant: number
): Texture {
  const tileSize = du(16); // 64
  const canvasSize = du(ASSET_SCALE_SPECS.stone_path.canvasWidthDu); // 72
  const pad = (canvasSize - tileSize) * 0.5; // 4
  const seed = hashSeed('stone_inner_corner', corner, variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  // Map normalized corner coordinates (u, v in 0..1 where 0,0 is the inner corner vertex)
  // to logical canvas coordinates for each of the 4 diagonal corners.
  const cornerX = corner === 'ne' || corner === 'se' ? pad + tileSize : pad;
  const cornerY = corner === 'se' || corner === 'sw' ? pad + tileSize : pad;
  const dirX = corner === 'ne' || corner === 'se' ? -1 : 1; // points inward into tile
  const dirY = corner === 'se' || corner === 'sw' ? -1 : 1;

  const toCanvas = (inX: number, inY: number): [number, number] => [
    cornerX + dirX * inX,
    cornerY + dirY * inY,
  ];

  // 1. Curved sandy mortar bridge fillet rounding the inner bend
  const bridgePts: number[] = [];
  const filletR = du(5.2); // ~21px inner turn bridge
  const [vx, vy] = toCanvas(0, 0);
  const [ax, ay] = toCanvas(filletR, 0);
  const [bx, by] = toCanvas(0, filletR);
  const [mx, my] = toCanvas(filletR * 0.72, filletR * 0.72);
  bridgePts.push(vx, vy, ax, ay, mx, my, bx, by);

  const bedG = new Graphics();
  bedG.poly(bridgePts, true).fill({ color: 0xbcae8f, alpha: 0.62 });
  root.addChild(bedG);

  // 2. Curved inner-corner cobblestone cluster (3 staggered stones following the arc)
  const palette = [0xaba59a, 0x9c978c, 0xb3ada1, 0xa09b90];
  const pickCol = (idx: number) =>
    shiftHex(
      palette[(idx + variant) % palette.length],
      Math.round((rng() - 0.5) * 14),
      Math.round((rng() - 0.5) * 12),
      Math.round((rng() - 0.5) * 10)
    );

  const clusterDefs: Array<[number, number, number, number]> = [
    [5.5 + (rng() - 0.5) * 1.5, 11.5 + (rng() - 0.5) * 1.5, 10.5, 9.0],
    [12.0 + (rng() - 0.5) * 1.5, 5.2 + (rng() - 0.5) * 1.5, 10.0, 9.2],
    [11.0 + (rng() - 0.5) * 1.6, 11.2 + (rng() - 0.5) * 1.6, 9.5, 8.8],
  ];

  clusterDefs.forEach(([inX, inY, sw, sh], idx) => {
    const [cx, cy] = toCanvas(inX, inY);
    drawCobblestone(
      root,
      washLib,
      cx - sw * 0.5,
      cy - sh * 0.5,
      sw,
      sh,
      3.5,
      pickCol(idx),
      seed + 60 + idx * 23
    );
  });

  // 3. Soft curved meadow grass-cove overlap right at the concave tip (dissolves the 90° square notch!)
  const coveG = new Graphics();
  const [coveX, coveY] = toCanvas(2.2, 2.2);
  coveG.ellipse(coveX, coveY, 7.2, 6.4).fill({ color: PALETTE.hillsideSage, alpha: 0.72 });
  coveG.ellipse(coveX + dirX * 2.5, coveY + dirY * 2.5, 5.2, 4.4).fill({
    color: PALETTE.hillsideSage,
    alpha: 0.42,
  });

  // 2 curved grass blade sprigs tucking into the rounded inner-corner cove
  for (let i = 0; i < 2; i++) {
    const [gx, gy] = toCanvas(2.5 + i * 3.8, 3.2 + (1 - i) * 3.2);
    const h = 5.5 + rng() * 2.8;
    coveG
      .moveTo(gx, gy)
      .lineTo(gx - 2.6, gy - h * 0.8)
      .moveTo(gx, gy)
      .lineTo(gx + 0.5, gy - h)
      .moveTo(gx, gy)
      .lineTo(gx + 2.8, gy - h * 0.72)
      .stroke({ width: 1.3, color: i === 0 ? 0x567434 : 0x67883f, alpha: 0.86, cap: 'round' });
  }
  root.addChild(coveG);

  return bakeCraftContainer(renderer, root, canvasSize, canvasSize);
}

/**
 * Bakes a directional Biome-Blend edge-transition fringe (`16x16 du` or `18x18 du` for stone paths)
 * spilling `1.5-3 du` (`6-12 px`) of soft green wash tendrils, dark-green specks, curved grass blades,
 * and scattered pebbles over exposed borders and dead-end caps.
 */
function bakeEdgeTransitionSkirt(
  renderer: Renderer,
  kind: 'grass' | 'soil' | 'path',
  dir: CardinalDir,
  variant = 0
): Texture {
  const isPathFringe = kind === 'path';
  const size = isPathFringe ? du(18) : du(16); // 72 for stone path bleed, 64 for soil
  const pad = isPathFringe ? 4 : 0;
  const depth = isPathFringe ? du(3.0) : du(2.8); // 1.5-3 du spill inward over outer stones/soil
  const rng = createSeededRng(hashSeed('edge_skirt_v2', kind, dir, variant));
  const g = new Graphics();

  const bleedCol =
    kind === 'soil' ? PALETTE.dirtPathEdge : PALETTE.hillsideSage;
  const bladeCols = [0x4e6c2f, 0x5d7e39, 0x6f9246];
  const pebbleCol = kind === 'soil' ? 0x8e6b48 : PALETTE.terraceStoneLight;

  const toXY = (along: number, inward: number): [number, number] => {
    if (dir === 'n') return [along, pad + inward];
    if (dir === 's') return [along, size - pad - inward];
    if (dir === 'w') return [pad + inward, along];
    return [size - pad - inward, along];
  };

  // 1. Soft organic sage-green wash tendrils spilling 1.5-3 du across exposed stones/soil
  const tendrilCount = isPathFringe ? 7 : 6;
  for (let i = 0; i < tendrilCount; i++) {
    const along = pad + 5 + (i / Math.max(1, tendrilCount - 1)) * (64 - 10) + (rng() - 0.5) * 5;
    const reach = depth * (0.48 + rng() * 0.62);
    const [cx, cy] = toXY(along, reach * 0.45);
    const rMain = 5.8 + rng() * 4.8;
    const rCross = 3.2 + rng() * 2.8;
    const rx = dir === 'n' || dir === 's' ? rMain : rCross;
    const ry = dir === 'n' || dir === 's' ? rCross : rMain;
    g.ellipse(cx, cy, rx, ry).fill({ color: bleedCol, alpha: (isPathFringe ? 0.34 : 0.26) + rng() * 0.14 });
  }

  // 2. Small grass specks & mossy tufts tucked onto outer stones
  const speckCount = isPathFringe ? 8 : 5;
  for (let i = 0; i < speckCount; i++) {
    const along = pad + 7 + rng() * 50;
    const inward = 1.5 + rng() * (depth * 0.85);
    const [sx, sy] = toXY(along, inward);
    g.ellipse(sx, sy, 1.5 + rng() * 1.4, 1.0 + rng() * 0.9).fill({
      color: bladeCols[i % bladeCols.length],
      alpha: 0.68 + rng() * 0.22,
    });
  }

  // 3. Curved overlapping grass blade sprigs dissolving straight edges
  if (kind === 'grass' || kind === 'path') {
    const sprigCount = isPathFringe ? 5 : 4;
    for (let i = 0; i < sprigCount; i++) {
      const along = pad + 8 + (i / Math.max(1, sprigCount - 1)) * 48 + (rng() - 0.5) * 6;
      const inward = 1.8 + rng() * (depth * 0.58);
      const [bx, by] = toXY(along, inward);
      const h = 5.2 + rng() * 3.8;
      const lean = (rng() - 0.5) * 2.6;
      const col = bladeCols[(i + variant) % bladeCols.length];
      g.moveTo(bx, by)
        .quadraticCurveTo(bx - 2.0, by - h * 0.5, bx - 3.4 + lean, by - h * 0.82)
        .moveTo(bx, by)
        .quadraticCurveTo(bx + 0.3, by - h * 0.55, bx + 0.6 + lean * 0.6, by - h)
        .moveTo(bx, by)
        .quadraticCurveTo(bx + 2.0, by - h * 0.45, bx + 3.5 + lean, by - h * 0.72)
        .stroke({ width: 1.35, color: col, alpha: 0.84, cap: 'round' });
    }
  }

  // 4. Tiny ground pebbles straddling the transition seam
  const pebbleCount = isPathFringe ? 3 : 2;
  for (let i = 0; i < pebbleCount; i++) {
    const along = pad + 10 + rng() * 44;
    const inward = 1.5 + rng() * (depth * 0.72);
    const [px, py] = toXY(along, inward);
    g.ellipse(px, py, 2.0 + rng() * 1.4, 1.3 + rng() * 0.9)
      .fill({ color: pebbleCol, alpha: 0.78 })
      .stroke({ width: 0.8, color: 0x5c574f, alpha: 0.58 });
  }

  return bakeHiDPI(renderer, g, size, size);
}

/**
 * Bakes a 4-Variant Hand-Laid Retaining Terrace Stone Wall segment (`16x24 du` = 64x96 logical).
 * Horizontal E/W mask (`0`=isolated, `1`=E connected, `2`=W connected, `3`=E+W span) x 4 structural
 * variants varying stone counts/widths, mortar joint offsets, mineral wash UVs, per-stone value
 * shifts, ±0.35 du top coping undulation, broken bottom ink, base grass nesting, and a soft
 * 3-5 du cool-umber South directional shadow skirt.
 */
function bakeConnectedTerraceWall(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  hMask: number, // bit0 = E connected, bit1 = W connected
  variant: 0 | 1 | 2 | 3
): Texture {
  const w = du(ASSET_SCALE_SPECS.terrace_wall.canvasWidthDu); // 64
  const h = du(ASSET_SCALE_SPECS.terrace_wall.canvasHeightDu); // 96
  const seed = hashSeed('terrace_wall_v2', hMask, variant);
  const rng = createSeededRng(seed);
  const root = new Container();

  const connE = (hMask & 1) !== 0;
  const connW = (hMask & 2) !== 0;
  const x0 = connW ? -2 : 2.5;
  const x1 = connE ? w + 2 : w - 2.5;
  const wallW = x1 - x0;
  const wallTopY = 14;
  const wallBaseY = 78;

  // 1. Soft 3-5 du (14-18px) cool-umber South directional shadow skirt planting the wall into meadow
  const skirtG = new Graphics();
  const skirtBands = [
    { h: 16, alpha: 0.14 },
    { h: 11, alpha: 0.18 },
    { h: 6, alpha: 0.26 },
  ];
  for (const band of skirtBands) {
    const sx0 = connW ? x0 : x0 + 2;
    const sx1 = connE ? x1 : x1 + 4; // slight bottom-right directional offset
    skirtG.rect(sx0, wallBaseY - 2, sx1 - sx0, band.h).fill({ color: 0x262115, alpha: band.alpha });
  }
  root.addChild(skirtG);

  // 2. Main mortar backing with slight top-edge undulation (±du(0.35) ~ ±1.4px) & broken bottom contour
  const undulate = (idx: number) => Math.sin(idx * 1.9 + variant * 1.4) * du(0.35);
  const wallFill = shiftHex(
    PALETTE.terraceStoneDark,
    Math.round((rng() - 0.5) * 14),
    Math.round((rng() - 0.5) * 12),
    Math.round((rng() - 0.5) * 10)
  );
  const wallPts = [
    x0,
    wallTopY + undulate(0),
    x0 + wallW * 0.33,
    wallTopY + undulate(1),
    x0 + wallW * 0.67,
    wallTopY + undulate(2),
    x1,
    wallTopY + undulate(3),
    x1,
    wallBaseY,
    x0,
    wallBaseY,
  ];
  drawWashedShape(root, washLib, {
    points: wallPts,
    fill: wallFill,
    seed: seed + 13,
    finish: 'rough',
    washAlpha: 0.4,
    highlightAlpha: 0.14,
    shadowAlpha: 0.34,
    hatch: true,
    hatchAlpha: 0.28,
    contourWidth: connE && connW ? 0 : STROKE_OUTER * 0.9,
    contourVariance: 0.22,
    bottomTaperY: wallBaseY,
    bottomTaperBand: 8,
  });

  // Top & exposed vertical end-cap borders (bottom edge stays open/tapered into ground skirt!)
  const borderG = new Graphics();
  borderG
    .moveTo(x0, wallTopY + undulate(0))
    .lineTo(x0 + wallW * 0.33, wallTopY + undulate(1))
    .lineTo(x0 + wallW * 0.67, wallTopY + undulate(2))
    .lineTo(x1, wallTopY + undulate(3))
    .stroke(tier1Stroke(2.1));
  if (!connW) borderG.moveTo(x0, wallTopY).lineTo(x0, wallBaseY - 4).stroke(tier1Stroke(2.1));
  if (!connE) borderG.moveTo(x1, wallTopY).lineTo(x1, wallBaseY - 4).stroke(tier1Stroke(2.1));
  root.addChild(borderG);

  // 3. Staggered hand-laid ashlar stone courses — 4 distinct structural brick patterns
  const patternTable: Array<Array<{ y: number; h: number; joints: number[] }>> = [
    // Variant 0: Classic 3-stone / 2-stone alternating dressed courses
    [
      { y: 17, h: 17.5, joints: [0.34, 0.72] },
      { y: 37, h: 17.5, joints: [0.54] },
      { y: 57, h: 18.5, joints: [0.28, 0.64] },
    ],
    // Variant 1: Broad cornerstone left, tighter quarry courses right
    [
      { y: 17, h: 17.0, joints: [0.48, 0.78] },
      { y: 36.5, h: 18.0, joints: [0.24, 0.62] },
      { y: 57, h: 18.5, joints: [0.42, 0.76] },
    ],
    // Variant 2: Chunky rustic flagstones with deep offset mortar
    [
      { y: 17, h: 18.0, joints: [0.26, 0.58] },
      { y: 37.5, h: 17.0, joints: [0.44, 0.8] },
      { y: 57, h: 18.5, joints: [0.32, 0.68] },
    ],
    // Variant 3: Mixed wide-narrow highland dry-stone masonry
    [
      { y: 17, h: 17.2, joints: [0.4, 0.68] },
      { y: 36.8, h: 17.8, joints: [0.22, 0.54, 0.82] },
      { y: 57, h: 18.5, joints: [0.48] },
    ],
  ];

  const rows = patternTable[variant];
  rows.forEach((row, rIdx) => {
    const splits: number[] = [x0 + 1.5];
    for (const jf of row.joints) {
      const jittered = x0 + wallW * jf + (rng() - 0.5) * 3.5;
      const prev = splits[splits.length - 1];
      if (jittered - prev >= 10 && x1 - jittered >= 10) {
        splits.push(jittered);
      }
    }
    splits.push(x1 - 1.5);

    for (let s = 0; s < splits.length - 1; s++) {
      const bx = splits[s] + (s === 0 && connW ? -3.5 : 0);
      const bx2 = splits[s + 1] + (s === splits.length - 2 && connE ? 3.5 : 0);
      const bw = bx2 - bx - 2.2;
      if (bw < 7) continue;

      const tonePick = (rIdx * 3 + s * 2 + variant) % 3;
      const baseStone =
        tonePick === 0
          ? PALETTE.terraceStone
          : tonePick === 1
            ? PALETTE.terraceStoneLight
            : shiftHex(PALETTE.terraceStone, -10, -8, -4);
      const stoneCol = shiftHex(
        baseStone,
        Math.round((rng() - 0.5) * 18),
        Math.round((rng() - 0.5) * 15),
        Math.round((rng() - 0.5) * 14)
      );
      const yShift = (rng() - 0.5) * 1.1;
      const bPts = organicRoundedRectPoints(
        bx,
        row.y + yShift,
        bw,
        row.h,
        3.2,
        seed + rIdx * 43 + s * 23,
        0.52
      );
      drawWashedShape(root, washLib, {
        points: bPts,
        fill: stoneCol,
        seed: seed + 140 + rIdx * 31 + s * 17 + variant * 53,
        finish: 'rough',
        washAlpha: 0.36,
        highlightAlpha: 0.35,
        shadowAlpha: 0.26,
        highlightDepth: 1.9,
        shadowDepth: 2.3,
        hatch: rIdx === 2 || (rIdx === 1 && s % 2 === 1),
        hatchAlpha: 0.26,
        contourWidth: STROKE_INNER * 1.15,
        contourVariance: 0.22,
        contourColor: 0x57524a,
        bottomTaperY: rIdx === 2 ? wallBaseY : undefined,
        bottomTaperBand: 5,
      });
    }
  });

  // 4. Undulating top mossy turf coping overhang (±du(0.35) organic coping profile)
  const lipG = new Graphics();
  const topPoly = [
    x0,
    9 + undulate(0),
    x0 + wallW * 0.33,
    9 + undulate(1),
    x0 + wallW * 0.67,
    9 + undulate(2),
    x1,
    9 + undulate(3),
    x1,
    18 + undulate(3),
    x0 + wallW * 0.67,
    18.5 + undulate(2),
    x0 + wallW * 0.33,
    17.5 + undulate(1),
    x0,
    18 + undulate(0),
  ];
  lipG.poly(topPoly, true).fill(0x88a454);
  const scallopStep = 12 + (variant % 2) * 3;
  for (let gx = x0 + 5 + variant * 2; gx <= x1 - 4; gx += scallopStep) {
    lipG
      .ellipse(gx, 18.2 + (rng() - 0.5) * 2.2, 6.8 + rng() * 2.8, 3.4 + rng() * 1.3)
      .fill(gx % 2 < 1 ? 0x7a9748 : 0x6f8c3f);
  }
  lipG
    .moveTo(x0, 19 + undulate(0))
    .quadraticCurveTo(x0 + wallW * 0.5, 19.2 + undulate(1), x1, 19 + undulate(3))
    .stroke(tier2Stroke(0x4b632d, 1.25));

  // Occasional crevice moss tuft between ashlar blocks
  if (variant === 1 || variant === 3) {
    const mx = x0 + wallW * (0.28 + rng() * 0.44);
    lipG.ellipse(mx, 36.5, 4.6, 2.1).fill({ color: 0x6c8a41, alpha: 0.8 });
  }
  root.addChild(lipG);

  // 5. Ground-nesting grass blades & pebbles breaking the lower stone seam
  const nestG = new Graphics();
  drawGroundNestingTufts(nestG, w * 0.5, wallBaseY - 1, wallW * 0.82, seed + 301, {
    collarAlpha: 0.22,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.9,
  });
  root.addChild(nestG);

  return bakeCraftContainer(renderer, root, w, h);
}

/** Wooden Terrace Staircase (`16x16 du` = 64x64 logical) with South shadow skirt & timber grain. */
function bakeTerraceStairs(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const size = du(ASSET_SCALE_SPECS.terrace_stairs.canvasWidthDu); // 64
  const root = new Container();

  const bedPts = organicRoundedRectPoints(4, 2, 56, 60, 3, 7101, 0.35);
  drawWashedShape(root, washLib, {
    points: bedPts,
    fill: PALETTE.woodDark,
    seed: 7102,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.14,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.16,
    bottomTaperY: 62,
    bottomTaperBand: 5,
  });

  for (let i = 0; i < 4; i++) {
    const sy = 5 + i * 14;
    const treadPts = organicRoundedRectPoints(8, sy, 48, 10, 2, 7120 + i * 17, 0.32);
    drawWashedShape(root, washLib, {
      points: treadPts,
      fill: i % 2 === 0 ? 0xe0ba87 : PALETTE.woodLight,
      seed: 7150 + i * 19,
      finish: 'smooth',
      washAlpha: 0.2,
      highlightAlpha: 0.34,
      shadowAlpha: 0.24,
      highlightDepth: 1.8,
      shadowDepth: 2.2,
      contourWidth: STROKE_INNER * 1.25,
      contourColor: 0x6b4324,
      drawClippedDetails: (g) => {
        // Subtle nail fasteners on each step tread
        g.circle(12, sy + 5, 1.0).fill(0x52341c);
        g.circle(52, sy + 5, 1.0).fill(0x52341c);
      },
    });
  }

  // Sturdy timber side stringers
  const railsG = new Graphics();
  railsG.roundRect(2, 0, 7, 63, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(2.0));
  railsG.roundRect(55, 0, 7, 63, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(2.0));
  root.addChild(railsG);

  return bakeCraftContainer(renderer, root, size, size);
}

/** Arched Wooden Footbridge spanning the west stream (`32x19 du` = 128x76 logical) with abutment skirts. */
function bakeBridge(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.bridge.canvasWidthDu); // 128
  const h = du(ASSET_SCALE_SPECS.bridge.canvasHeightDu); // 76
  const root = new Container();

  // Soft directional South water/bank shadow skirt beneath arched bridge span & abutments
  const skirtG = new Graphics();
  skirtG.ellipse(66, 65, 58, 9.5).fill({ color: 0x202724, alpha: 0.26 });
  skirtG.ellipse(12, 62, 11, 8).fill({ color: 0x262115, alpha: 0.32 });
  skirtG.ellipse(116, 62, 11, 8).fill({ color: 0x262115, alpha: 0.32 });
  root.addChild(skirtG);

  const deckPts = [4, 20, 36, 14, 64, 12, 92, 14, 124, 20, 124, 58, 92, 52, 64, 50, 36, 52, 4, 58];
  drawWashedShape(root, washLib, {
    points: deckPts,
    fill: PALETTE.woodLight,
    seed: 7401,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.26,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.16,
    drawClippedDetails: (g) => {
      for (let px = 14; px <= 114; px += 10) {
        const archLift = Math.sin(((px - 4) / 120) * Math.PI) * 8;
        g.moveTo(px, 18 - archLift)
          .lineTo(px, 58 - archLift)
          .stroke(tier2Stroke(0x7c502e, 1.15));
        // Deck plank peg fasteners
        g.circle(px - 4, 22 - archLift, 0.95).fill(0x5c381c);
        g.circle(px - 4, 52 - archLift, 0.95).fill(0x5c381c);
      }
    },
  });

  const g = new Graphics();
  // Back & front arched curb rails
  g.moveTo(4, 14)
    .quadraticCurveTo(64, 2, 124, 14)
    .lineTo(124, 21)
    .quadraticCurveTo(64, 9, 4, 21)
    .closePath()
    .fill(PALETTE.woodMid)
    .stroke(tier1Stroke(2.1));

  g.moveTo(4, 52)
    .quadraticCurveTo(64, 42, 124, 52)
    .lineTo(124, 58)
    .quadraticCurveTo(64, 48, 4, 58)
    .closePath()
    .fill(0xdfb987)
    .stroke(tier2Stroke(0x734928, 1.2));

  g.moveTo(4, 58)
    .quadraticCurveTo(64, 48, 124, 58)
    .lineTo(124, 67)
    .quadraticCurveTo(64, 57, 4, 67)
    .closePath()
    .fill(PALETTE.woodDark)
    .stroke(tier1Stroke(2.2));

  // Corner bridge posts + abutment grass tufts
  for (const bx of [6, 114]) {
    g.roundRect(bx, 8, 8, 14, 2).fill(PALETTE.woodDark).stroke(tier1Stroke(1.9));
    g.roundRect(bx, 48, 8, 20, 2).fill(PALETTE.woodDark).stroke(tier1Stroke(1.9));
  }
  drawGroundNestingTufts(g, 8, 66, 14, 7488, { collarAlpha: 0.25, bladeCount: 2, pebbleCount: 1, bladeScale: 0.8 });
  drawGroundNestingTufts(g, 120, 66, 14, 7499, { collarAlpha: 0.25, bladeCount: 2, pebbleCount: 1, bladeScale: 0.8 });

  root.addChild(g);
  return bakeCraftContainer(renderer, root, w, h);
}

/** Compiles all terrain, 8-bit path bitmasks, moisture bleeds, grass fringes, and 4x4 stone walls at boot. */
export function compileTerrainCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): TerrainTextures {
  const soil_dry_masks: Texture[] = [];
  const soil_wet_masks: Texture[] = [];
  const soil_wet_overlay_masks: Texture[] = [];
  const stone_path_masks: Texture[] = [];

  for (let mask = 0; mask < CARDINAL_MASK_COUNT; mask++) {
    soil_dry_masks.push(bakeConnectedSoilTile(renderer, washLib, false, mask, 0));
    soil_wet_masks.push(bakeConnectedSoilTile(renderer, washLib, true, mask, 0));
    soil_wet_overlay_masks.push(bakeConnectedWetSoilOverlay(renderer, mask));
    stone_path_masks.push(bakeConnectedStonePath(renderer, washLib, mask, 0));
  }
  const soil_surface_wash = createSoilSurfaceWashTexture();

  // 8-bit diagonal inner-corner infill clusters (2 seeded variants per corner)
  const stone_path_inner_corner = {} as Record<InnerCornerDir, Texture[]>;
  const soil_dry_inner_corner = {} as Record<InnerCornerDir, Texture[]>;
  const soil_wet_inner_corner = {} as Record<InnerCornerDir, Texture[]>;
  for (const corner of INNER_CORNER_DIRS) {
    stone_path_inner_corner[corner] = [
      bakeStonePathInnerCorner(renderer, washLib, corner, 0),
      bakeStonePathInnerCorner(renderer, washLib, corner, 1),
    ];
    soil_dry_inner_corner[corner] = [
      bakeSoilInnerCorner(renderer, washLib, false, corner, 0),
      bakeSoilInnerCorner(renderer, washLib, false, corner, 1),
    ];
    soil_wet_inner_corner[corner] = [
      bakeSoilInnerCorner(renderer, washLib, true, corner, 0),
      bakeSoilInnerCorner(renderer, washLib, true, corner, 1),
    ];
  }

  const soil_wet_bleed = {} as Record<CardinalDir, Texture>;
  const edge_skirt_grass = {} as Record<CardinalDir, Texture>;
  const edge_skirt_grass_variants = {} as Record<CardinalDir, Texture[]>;
  const edge_skirt_soil = {} as Record<CardinalDir, Texture>;
  const edge_skirt_path = {} as Record<CardinalDir, Texture>;
  const edge_skirt_path_variants = {} as Record<CardinalDir, Texture[]>;

  for (const dir of CARDINAL_DIRS) {
    soil_wet_bleed[dir] = bakeSoilWetBleed(renderer, washLib, dir);
    const grassVars = [
      bakeEdgeTransitionSkirt(renderer, 'grass', dir, 0),
      bakeEdgeTransitionSkirt(renderer, 'grass', dir, 1),
      bakeEdgeTransitionSkirt(renderer, 'grass', dir, 2),
      bakeEdgeTransitionSkirt(renderer, 'grass', dir, 3),
    ];
    edge_skirt_grass_variants[dir] = grassVars;
    edge_skirt_grass[dir] = grassVars[0];

    edge_skirt_soil[dir] = bakeEdgeTransitionSkirt(renderer, 'soil', dir, 0);

    const pathVars = [
      bakeEdgeTransitionSkirt(renderer, 'path', dir, 0),
      bakeEdgeTransitionSkirt(renderer, 'path', dir, 1),
      bakeEdgeTransitionSkirt(renderer, 'path', dir, 2),
      bakeEdgeTransitionSkirt(renderer, 'path', dir, 3),
    ];
    edge_skirt_path_variants[dir] = pathVars;
    edge_skirt_path[dir] = pathVars[0];
  }

  // 4 horizontal E/W connected terrace wall states x 4 deterministic structural brick variants
  const terrace_wall_variants: Texture[][] = [];
  for (let hMask = 0; hMask < 4; hMask++) {
    terrace_wall_variants.push([
      bakeConnectedTerraceWall(renderer, washLib, hMask, 0),
      bakeConnectedTerraceWall(renderer, washLib, hMask, 1),
      bakeConnectedTerraceWall(renderer, washLib, hMask, 2),
      bakeConnectedTerraceWall(renderer, washLib, hMask, 3),
    ]);
  }
  const terrace_wall_masks = [
    terrace_wall_variants[0][0],
    terrace_wall_variants[1][0],
    terrace_wall_variants[2][0],
    terrace_wall_variants[3][0],
  ];

  return {
    soil_dry: soil_dry_masks[0],
    soil_dry_0: soil_dry_masks[0],
    soil_dry_1: bakeConnectedSoilTile(renderer, washLib, false, 0, 1),
    soil_dry_2: bakeConnectedSoilTile(renderer, washLib, false, 0, 2),
    soil_wet: soil_wet_masks[0],
    soil_wet_0: soil_wet_masks[0],
    soil_wet_1: bakeConnectedSoilTile(renderer, washLib, true, 0, 1),
    soil_wet_2: bakeConnectedSoilTile(renderer, washLib, true, 0, 2),
    soil_dry_masks,
    soil_wet_masks,
    soil_wet_overlay_masks,
    soil_surface_wash,
    soil_dry_inner_corner,
    soil_wet_inner_corner,
    soil_wet_bleed,

    stone_path: stone_path_masks[0],
    stone_path_0: stone_path_masks[0],
    stone_path_1: bakeConnectedStonePath(renderer, washLib, 0, 1),
    stone_path_2: bakeConnectedStonePath(renderer, washLib, 0, 2),
    stone_path_3: bakeConnectedStonePath(renderer, washLib, 0, 3),
    stone_path_masks,
    stone_path_inner_corner,

    edge_skirt_grass,
    edge_skirt_grass_variants,
    edge_skirt_soil,
    edge_skirt_path,
    edge_skirt_path_variants,

    terrace_wall: terrace_wall_variants[3][0],
    terrace_wall_0: terrace_wall_variants[3][0],
    terrace_wall_1: terrace_wall_variants[3][1],
    terrace_wall_2: terrace_wall_variants[3][2],
    terrace_wall_3: terrace_wall_variants[3][3],
    terrace_wall_masks,
    terrace_wall_variants,
    terrace_stairs: bakeTerraceStairs(renderer, washLib),
    bridge: bakeBridge(renderer, washLib),
  };
}
