/**
 * Category Compiler: Props & Workstations (`14-24 du H x 14-32 du W`).
 * Features tactile interior surface breakup (plank seams, corner wear notches, rivets/pegs),
 * broken bottom contours with grass-tuft nesting, and 4 structural seed variants for repeated props:
 * - Drum Roaster (`23x24 du`, boiler seam plates, rivets, brass pressure dial & bolted feet)
 * - Elevated Cherry Drying Rack (`18x29 du`, 5 cherry/parchment states x 4 weathered wood variants)
 * - Placeable Storage Chest (`14x14.5 du`, 4 structural wood-grain & iron-hardware variants)
 * - City Road Signpost (`16x16 du`, split timber seams, nail heads & grounded post base)
 * - Diegetic Ready Alert Badge (`fx` marker)
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { createSeededRng, hashSeed } from '../../prng';
import { PALETTE, STROKE_INNER, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  bakeHiDPI,
  darkenHex,
  drawGroundNestingTufts,
  drawLeaf,
  drawWashedShape,
  jitterPolygon,
  organicEllipsePoints,
  organicRoundedRectPoints,
  shiftHex,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';
import { ASSET_SCALE_SPECS } from '../scaleBudget';

export type DryingRackVisualState = 'empty' | 'drying' | 'drying_bourbon' | 'drying_geisha' | 'ready';

const RACK_STATES: readonly DryingRackVisualState[] = [
  'empty',
  'drying',
  'drying_bourbon',
  'drying_geisha',
  'ready',
] as const;

export interface PropsTextures {
  roaster: Texture;
  drying_rack: Texture;
  drying_rack_empty: Texture;
  drying_rack_drying: Texture;
  drying_rack_drying_bourbon: Texture;
  drying_rack_drying_geisha: Texture;
  drying_rack_ready: Texture;
  drying_rack_variants: Record<DryingRackVisualState, Texture[]>; // 4 structural variants per state
  storage_chest: Texture;
  storage_chest_0: Texture;
  storage_chest_1: Texture;
  storage_chest_2: Texture;
  storage_chest_3: Texture;
  signpost: Texture;
  ready_badge: Texture;
}

/**
 * Reusable Drying Rack vector builder (used standalone in 4 variants & centered inside Drying Shed).
 * Logical span: 136 x 96 (`34 x 24 du`), visual body `29 du` wide x `18 du` tall.
 */
export function appendDryingRackContent(
  root: Container,
  washLib: SurfaceWashLibrary,
  state: DryingRackVisualState,
  offsetX = 0,
  offsetY = 0,
  variant: 0 | 1 | 2 | 3 = 0
): void {
  const seed = hashSeed('drying_rack_v2', state, variant);
  const rng = createSeededRng(seed);
  const woodShift = (variant - 1.5) * 6;
  const woodMid = shiftHex(PALETTE.woodMid, woodShift, woodShift * 0.7, 0);
  const woodLight = shiftHex(PALETTE.woodLight, woodShift, woodShift * 0.7, 0);
  const woodDark = shiftHex(PALETTE.woodDark, woodShift * 0.7, woodShift * 0.5, 0);
  const seamCol = darkenHex(woodDark, 0.72);

  // Tight single-pass cool-umber micro-occlusion pools directly beneath all 4 leg contact points
  // (FarmStage disables the redundant generic AO core for drying racks to prevent double-darkening)
  const legsG = new Graphics();
  legsG.ellipse(27.5 + offsetX, 79.5 + offsetY, 6.2, 2.7).fill({ color: 0x221c12, alpha: 0.4 });
  legsG.ellipse(108.5 + offsetX, 79.5 + offsetY, 6.2, 2.7).fill({ color: 0x221c12, alpha: 0.4 });
  legsG.ellipse(19.5 + offsetX, 87.5 + offsetY, 7.8, 3.3).fill({ color: 0x221c12, alpha: 0.44 });
  legsG.ellipse(116.5 + offsetX, 87.5 + offsetY, 7.8, 3.3).fill({ color: 0x221c12, alpha: 0.44 });
  // Back 2 legs
  legsG.rect(24 + offsetX, 50 + offsetY, 7, 29).fill(0x694224).stroke(tier1Stroke(1.9));
  legsG.rect(105 + offsetX, 50 + offsetY, 7, 29).fill(0x694224).stroke(tier1Stroke(1.9));
  // Front 2 sturdy timber legs (bottom ink breaks open into grass tufts!)
  legsG.rect(15 + offsetX, 52 + offsetY, 9, 35).fill(woodMid);
  legsG.rect(21 + offsetX, 53 + offsetY, 3, 33).fill(woodDark);
  legsG
    .moveTo(15 + offsetX, 83 + offsetY)
    .lineTo(15 + offsetX, 52 + offsetY)
    .lineTo(24 + offsetX, 52 + offsetY)
    .lineTo(24 + offsetX, 83 + offsetY)
    .stroke(tier1Stroke(2.1));

  legsG.rect(112 + offsetX, 52 + offsetY, 9, 35).fill(woodMid);
  legsG.rect(118 + offsetX, 53 + offsetY, 3, 33).fill(woodDark);
  legsG
    .moveTo(112 + offsetX, 83 + offsetY)
    .lineTo(112 + offsetX, 52 + offsetY)
    .lineTo(121 + offsetX, 52 + offsetY)
    .lineTo(121 + offsetX, 83 + offsetY)
    .stroke(tier1Stroke(2.1));

  // Diagonal carpenter corner braces & wood pegs
  legsG
    .moveTo(24 + offsetX, 68 + offsetY)
    .lineTo(35 + offsetX, 58 + offsetY)
    .moveTo(112 + offsetX, 68 + offsetY)
    .lineTo(101 + offsetX, 58 + offsetY)
    .stroke(tier2Stroke(woodDark, 2.2));
  legsG.circle(19.5 + offsetX, 60 + offsetY, 1.3).fill(0x4a2c16);
  legsG.circle(116.5 + offsetX, 60 + offsetY, 1.3).fill(0x4a2c16);
  root.addChild(legsG);

  // Front vertical apron with plank joint seam, subtle wear notch & peg fasteners
  const apronPts = organicRoundedRectPoints(10 + offsetX, 48 + offsetY, 116, 12, 3, seed + 11, 0.45);
  drawWashedShape(root, washLib, {
    points: apronPts,
    fill: woodDark,
    seed: seed + 17,
    finish: 'rough',
    washAlpha: 0.32,
    highlightAlpha: 0.14,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      const jointX = 52 + variant * 9 + offsetX;
      g.moveTo(jointX, 49 + offsetY).lineTo(jointX, 59 + offsetY).stroke(tier2Stroke(seamCol, 1.15));
      g.moveTo(14 + offsetX, 54 + offsetY).lineTo(122 + offsetX, 54 + offsetY).stroke(tier2Stroke(seamCol, 0.85));
      // Corner iron bolts / dowel pegs
      g.circle(17 + offsetX, 54 + offsetY, 1.35).fill(0xc8beae);
      g.circle(119 + offsetX, 54 + offsetY, 1.35).fill(0xc8beae);
      // Small carpenter wear notch on lower apron edge
      const notchX = 34 + variant * 18 + offsetX;
      g.poly([notchX, 60 + offsetY, notchX + 3, 57.5 + offsetY, notchX + 6, 60 + offsetY], true).fill(0x3a2011);
    },
  });

  // Top beveled timber frame with miter corner seams & dowel pegs
  const framePts = jitterPolygon(
    [
      16 + offsetX,
      16 + offsetY,
      120 + offsetX,
      16 + offsetY,
      126 + offsetX,
      50 + offsetY,
      10 + offsetX,
      50 + offsetY,
    ],
    seed + 29,
    0.55
  );
  drawWashedShape(root, washLib, {
    points: framePts,
    fill: woodLight,
    seed: seed + 37,
    finish: 'rough',
    washAlpha: 0.28,
    highlightAlpha: 0.3,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      // Mitered corner plank joints
      g.moveTo(16 + offsetX, 16 + offsetY).lineTo(22 + offsetX, 22 + offsetY).stroke(tier2Stroke(seamCol, 1.15));
      g.moveTo(120 + offsetX, 16 + offsetY).lineTo(114 + offsetX, 22 + offsetY).stroke(tier2Stroke(seamCol, 1.15));
      g.moveTo(10 + offsetX, 50 + offsetY).lineTo(18 + offsetX, 44 + offsetY).stroke(tier2Stroke(seamCol, 1.15));
      g.moveTo(126 + offsetX, 50 + offsetY).lineTo(118 + offsetX, 44 + offsetY).stroke(tier2Stroke(seamCol, 1.15));
      // Subtle wood grain & corner peg fasteners
      g.circle(19 + offsetX, 19 + offsetY, 1.1).fill(seamCol);
      g.circle(117 + offsetX, 19 + offsetY, 1.1).fill(seamCol);
      g.circle(14 + offsetX, 47 + offsetY, 1.1).fill(seamCol);
      g.circle(122 + offsetX, 47 + offsetY, 1.1).fill(seamCol);
    },
  });

  // Recessed interior drying mesh bed & cherry / parchment fill
  const bedG = new Graphics();
  bedG
    .poly(
      [
        22 + offsetX,
        22 + offsetY,
        114 + offsetX,
        22 + offsetY,
        118 + offsetX,
        44 + offsetY,
        18 + offsetX,
        44 + offsetY,
      ],
      true
    )
    .fill(0xb9a88e)
    .stroke(tier2Stroke(0x735232, 1.3));

  // Inner top recessed lip inside wooden drying bed
  bedG.rect(22 + offsetX, 22 + offsetY, 92, 3.2).fill({ color: 0x4b331e, alpha: 0.28 });

  if (state === 'empty') {
    for (let x = 26; x <= 110; x += 8) {
      bedG
        .moveTo(x + offsetX, 23 + offsetY)
        .lineTo(x + offsetX + (x - 68) * 0.06, 43 + offsetY)
        .stroke(tier2Stroke(0x786c5c, 0.9));
    }
    for (let y = 27; y <= 40; y += 5) {
      bedG
        .moveTo(20 + offsetX, y + offsetY)
        .lineTo(116 + offsetX, y + offsetY)
        .stroke(tier2Stroke(0x786c5c, 0.9));
    }
  } else if (state === 'drying' || state === 'drying_bourbon' || state === 'drying_geisha') {
    const fillCol =
      state === 'drying_geisha'
        ? PALETTE.geishaPearl
        : state === 'drying_bourbon'
          ? PALETTE.bourbonGold
          : PALETTE.cherryRed;
    const hiCol =
      state === 'drying_geisha'
        ? PALETTE.geishaHighlight
        : state === 'drying_bourbon'
          ? PALETTE.bourbonHighlight
          : PALETTE.cherryHighlight;
    const rimCol =
      state === 'drying_geisha'
        ? PALETTE.geishaRim
        : state === 'drying_bourbon'
          ? 0x8f660b
          : 0x821e14;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 11; col++) {
        const bx = 26 + offsetX + col * 8.2 + (row % 2) * 2.4 + (rng() - 0.5) * 1.2;
        const by = 27 + offsetY + row * 6.5 + (rng() - 0.5) * 1.0;
        bedG.circle(bx, by, 3.5).fill(fillCol).stroke(tier2Stroke(rimCol, 0.95));
        bedG.circle(bx - 1, by - 1, 1.1).fill(hiCol);
      }
    }
  } else {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 11; col++) {
        const bx = 26 + offsetX + col * 8.2 + (row % 2) * 2.4 + (rng() - 0.5) * 1.2;
        const by = 27 + offsetY + row * 6.5 + (rng() - 0.5) * 1.0;
        bedG
          .ellipse(bx, by, 4, 3)
          .fill(col % 2 === 0 ? 0xe5be6d : 0xd0a250)
          .stroke(tier2Stroke(0x876326, 0.95));
        bedG.circle(bx - 1, by - 0.8, 0.9).fill(0xfff1c9);
      }
    }
  }

  // Ground-nesting tufts tucked around the two front legs
  drawGroundNestingTufts(bedG, 19.5 + offsetX, 87 + offsetY, 16, seed + 101, {
    collarAlpha: 0.28,
    bladeCount: 2,
    pebbleCount: 1,
    bladeScale: 0.8,
  });
  drawGroundNestingTufts(bedG, 116.5 + offsetX, 87 + offsetY, 16, seed + 123, {
    collarAlpha: 0.28,
    bladeCount: 2,
    pebbleCount: 1,
    bladeScale: 0.8,
  });
  root.addChild(bedG);
}

/**
 * Artisan Cast-Iron & Terracotta Drum Roaster (`23x24 du`, canvas `33x30 du` = 132x120 logical).
 * Includes riveted cast-iron seam plates, brass pressure gauge, bolted feet & tapered ground seam.
 */
function bakeRoaster(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.roaster.canvasWidthDu); // 132
  const h = du(ASSET_SCALE_SPECS.roaster.canvasHeightDu); // 120
  const cx = 64;
  const root = new Container();

  // Tight single-pass cool-umber micro-occlusion pools under bolted cast-iron feet & control box
  const feetG = new Graphics();
  feetG.ellipse(cx - 18, 106.5, 9.5, 3.4).fill({ color: 0x221c12, alpha: 0.44 });
  feetG.ellipse(cx + 14, 106.5, 9.5, 3.4).fill({ color: 0x221c12, alpha: 0.44 });
  feetG.ellipse(cx + 35, 104.2, 13.5, 3.6).fill({ color: 0x221c12, alpha: 0.38 });
  feetG.roundRect(cx - 24, 98, 12, 9, 2).fill(0x52565b).stroke(tier1Stroke(1.9));
  feetG.roundRect(cx + 8, 98, 12, 9, 2).fill(0x52565b).stroke(tier1Stroke(1.9));
  feetG.circle(cx - 18, 102, 1.3).fill(0xb8bec4);
  feetG.circle(cx + 14, 102, 1.3).fill(0xb8bec4);
  root.addChild(feetG);

  // Side control box with riveted panel seam & pressure dial
  const ctrlPts = organicRoundedRectPoints(cx + 22, 64, 26, 40, 4, 9201, 0.45);
  drawWashedShape(root, washLib, {
    points: ctrlPts,
    fill: 0x8a8d91,
    seed: 9203,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.28,
    shadowAlpha: 0.32,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.16,
    bottomTaperY: 104,
    bottomTaperBand: 5,
    drawInnerDetails: (g) => {
      g.rect(cx + 26, 70, 14, 10).fill(0xfbf1de).stroke(tier2Stroke(0x55585c, 1.1));
      // Temperature needle inside gauge
      g.moveTo(cx + 33, 78).lineTo(cx + 37, 72).stroke(tier2Stroke(0xa8381d, 1.0));
      g.circle(cx + 30, 89, 2.5).fill(PALETTE.terracotta);
      g.circle(cx + 37, 89, 2.5).fill(0x52a868);
      // Corner rivets on control faceplate
      for (const [rx, ry] of [
        [cx + 25, 67],
        [cx + 44, 67],
        [cx + 25, 99],
        [cx + 44, 99],
      ]) {
        g.circle(rx, ry, 1.1).fill(0xcfd4d9);
      }
    },
  });

  // Terracotta rounded cylinder body with riveted brass trim band & subtle patina
  const bodyPts = organicRoundedRectPoints(cx - 28, 70, 52, 34, 11, 9211, 0.45);
  drawWashedShape(root, washLib, {
    points: bodyPts,
    fill: PALETTE.terracotta,
    seed: 9217,
    finish: 'smooth',
    washAlpha: 0.26,
    highlightAlpha: 0.34,
    shadowAlpha: 0.34,
    hatch: true,
    hatchAlpha: 0.22,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    bottomTaperY: 104,
    bottomTaperBand: 6,
    drawClippedDetails: (g) => {
      // Riveted brass waist band around cooling body
      g.rect(cx - 27, 88, 50, 5).fill({ color: 0xc9963e, alpha: 0.85 }).stroke(tier2Stroke(0x7c5416, 1.0));
      for (let rx = cx - 21; rx <= cx + 17; rx += 9.5) {
        g.circle(rx, 90.5, 1.15).fill(0xfae3a2);
      }
      // Vent louver slits near lower firebox
      for (let vx = cx - 14; vx <= cx + 10; vx += 6) {
        g.moveTo(vx, 96).lineTo(vx, 101).stroke(tier2Stroke(0x6e2310, 1.2));
      }
    },
  });

  // Roasted beans bed in cooling tray
  const trayPts = organicEllipsePoints(cx - 2, 74, 24, 11, 9221, 0.04, 18);
  drawWashedShape(root, washLib, {
    points: trayPts,
    fill: 0x543421,
    seed: 9223,
    finish: 'rough',
    washAlpha: 0.3,
    highlightAlpha: 0.14,
    shadowAlpha: 0.26,
    contourWidth: STROKE_INNER * 1.4,
    contourColor: 0x3b2113,
    drawInnerDetails: (g) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.ellipse(cx - 2 + Math.cos(a) * 11, 74 + Math.sin(a) * 5, 3, 1.8).fill(0x7a4e32);
      }
    },
  });

  // Cast-iron drum chamber with bolted plate seam, brass trier handle & sight bezel
  const drumPts = organicRoundedRectPoints(cx - 23, 34, 44, 36, 12, 9231, 0.45);
  drawWashedShape(root, washLib, {
    points: drumPts,
    fill: 0xa8adb2,
    seed: 9239,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.38,
    shadowAlpha: 0.32,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.16,
    drawInnerDetails: (g) => {
      // Riveted iron seam lines on drum housing
      g.moveTo(cx - 19, 37).lineTo(cx - 19, 67).stroke(tier2Stroke(0x63676c, 1.0));
      g.moveTo(cx + 17, 37).lineTo(cx + 17, 67).stroke(tier2Stroke(0x63676c, 1.0));
      for (const ry of [42, 52, 62]) {
        g.circle(cx - 16, ry, 1.1).fill(0xdde2e6);
        g.circle(cx + 14, ry, 1.1).fill(0xdde2e6);
      }
      g.circle(cx - 1, 52, 14).fill(0x6e7378).stroke(tier2Stroke(0x4a4e52, 1.35));
      g.circle(cx - 1, 52, 6).fill(0xd9a84e).stroke(tier2Stroke(0x8c6821, 1.15));
      g.moveTo(cx - 10, 52).lineTo(cx + 8, 52).stroke(tier2Stroke(0x474a4f, 1.3));
    },
  });

  // Silver bean hopper funnel with weld seam
  const hopperPts = jitterPolygon([cx - 20, 12, cx + 18, 12, cx + 7, 34, cx - 9, 34], 9247, 0.35);
  drawWashedShape(root, washLib, {
    points: hopperPts,
    fill: 0xc7ccd1,
    seed: 9251,
    finish: 'smooth',
    washAlpha: 0.22,
    highlightAlpha: 0.36,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.14,
    drawClippedDetails: (g) => {
      g.moveTo(cx - 1, 13).lineTo(cx - 1, 33).stroke(tier2Stroke(0x83888d, 1.0));
    },
  });

  const rimG = new Graphics();
  rimG.ellipse(cx - 1, 12, 19, 6).fill(0xe4e8ec).stroke(tier1Stroke(2.2));
  // Subtle base pebbles & grounding collar beneath heavy roaster base
  drawGroundNestingTufts(rimG, cx + 4, 106, 62, 9291, {
    collarAlpha: 0.3,
    bladeCount: 2,
    pebbleCount: 2,
    bladeScale: 0.85,
  });
  root.addChild(rimG);

  return bakeCraftContainer(renderer, root, w, h);
}

/**
 * Placeable Storage Chest (`14 du H x 14.5 du W`, 4 structural seed variants).
 * Varies cedar plank joints, corner wear notches, mineral wash UVs, iron strap rivets,
 * broken bottom ink seam, and corner grass nesting.
 */
function bakeStorageChest(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  variant: 0 | 1 | 2 | 3
): Texture {
  const size = du(ASSET_SCALE_SPECS.storage_chest.canvasWidthDu); // 64
  const seed = hashSeed('storage_chest_v2', variant);
  const root = new Container();

  const shift = (variant - 1.5) * 6;
  const woodMid = shiftHex(PALETTE.woodMid, shift, shift * 0.7, 0);
  const woodLight = shiftHex(PALETTE.woodLight, shift, shift * 0.7, 0);
  const seamCol = darkenHex(woodMid, 0.62);

  // Tight single-pass micro-occlusion directly under chest front edge & iron corner brackets
  const aoG = new Graphics();
  aoG.ellipse(32, 60.0, 25.5, 3.8).fill({ color: 0x221c12, alpha: 0.36 });
  aoG.ellipse(9.5, 59.8, 7.2, 2.8).fill({ color: 0x1c160e, alpha: 0.44 });
  aoG.ellipse(54.5, 59.8, 7.2, 2.8).fill({ color: 0x1c160e, alpha: 0.44 });
  root.addChild(aoG);

  // Lower cedar trunk body (y=24..60, w=54) with broken bottom ink & plank wear
  const bodyPts = organicRoundedRectPoints(5, 24, 54, 36, 6, seed + 1, 0.55);
  drawWashedShape(root, washLib, {
    points: bodyPts,
    fill: woodMid,
    seed: seed + 7,
    finish: 'rough',
    washAlpha: 0.32,
    highlightAlpha: 0.24,
    shadowAlpha: 0.34,
    hatch: true,
    hatchAlpha: 0.24,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.2,
    bottomTaperY: 60,
    bottomTaperBand: 6,
    drawClippedDetails: (g) => {
      const seamY1 = 35 + (variant % 2) * 1.5;
      const seamY2 = 47 + ((variant + 1) % 2) * 1.5;
      g.moveTo(7, seamY1).lineTo(57, seamY1).stroke(tier2Stroke(seamCol, 1.2));
      g.moveTo(7, seamY2).lineTo(57, seamY2).stroke(tier2Stroke(seamCol, 1.2));
      // Staggered vertical plank butt-joint
      const buttX = 24 + variant * 6;
      g.moveTo(buttX, seamY1).lineTo(buttX, seamY2).stroke(tier2Stroke(seamCol, 1.0));
      // Subtle wood grain crack & corner wear notch
      g.moveTo(10, 29).lineTo(22 + variant * 2, 29.8).stroke(tier2Stroke(seamCol, 0.85));
      g.poly([56, 39 + variant * 3, 59, 41 + variant * 3, 56, 43 + variant * 3], true).fill(0x472814);
    },
  });

  // Domed cedar lid (y=4..25, w=58)
  const lidPts = organicRoundedRectPoints(3, 4, 58, 22, 8, seed + 17, 0.52);
  drawWashedShape(root, washLib, {
    points: lidPts,
    fill: woodLight,
    seed: seed + 23,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.38,
    shadowAlpha: 0.24,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.2,
    drawClippedDetails: (g) => {
      g.roundRect(9, 7, 44, 5, 2).fill({ color: 0xf1d9ae, alpha: 0.65 });
      g.moveTo(6, 16.5 + (variant % 2) * 0.8)
        .lineTo(58, 16.5 + (variant % 2) * 0.8)
        .stroke(tier2Stroke(0x875832, 1.15));
      // Small lid corner wear nick
      const nickX = variant % 2 === 0 ? 7 : 52;
      g.poly([nickX, 4, nickX + 2.5, 6.2, nickX + 5, 4], true).fill(0x523118);
    },
  });

  // Wrought iron bands, rivets, corner brackets & golden brass clasp
  const hwG = new Graphics();
  const ironCol = shiftHex(0x7c766d, (variant - 1.5) * 4, (variant - 1.5) * 4, (variant - 1.5) * 4);
  hwG.roundRect(12, 4, 7, 55, 2).fill(ironCol).stroke(tier2Stroke(0x47423c, 1.2));
  hwG.roundRect(45, 4, 7, 55, 2).fill(ironCol).stroke(tier2Stroke(0x47423c, 1.2));
  // Lower iron corner protector brackets
  hwG.roundRect(5, 51, 9, 8, 1.5).fill(darkenHex(ironCol, 0.88)).stroke(tier2Stroke(0x3f3a34, 1.0));
  hwG.roundRect(50, 51, 9, 8, 1.5).fill(darkenHex(ironCol, 0.88)).stroke(tier2Stroke(0x3f3a34, 1.0));
  for (const rx of [15.5, 48.5]) {
    for (const ry of [10, 19, 32, 43, 53]) {
      hwG.circle(rx, ry, 1.4).fill(0xd6d0c4);
    }
  }
  hwG.roundRect(26, 20, 12, 15, 3).fill(PALETTE.bourbonGold).stroke(tier1Stroke(2.0));
  hwG.circle(32, 27.5, 2.0).fill(PALETTE.espressoInk);

  // Subtle corner grass sprigs nesting chest into ground
  drawGroundNestingTufts(hwG, 32, 59.5, 50, seed + 61, {
    collarAlpha: 0.28,
    bladeCount: 3,
    pebbleCount: 1,
    bladeScale: 0.8,
  });
  root.addChild(hwG);

  return bakeCraftContainer(renderer, root, size, size);
}

/** Wooden City Road Signpost (`16 du H x 16 du W`, 72x72 logical) with grain seams, nails & grounded base. */
function bakeSignpost(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.signpost.canvasWidthDu); // 72
  const h = du(ASSET_SCALE_SPECS.signpost.canvasHeightDu); // 72
  const root = new Container();

  // Tight single-pass micro-occlusion pool directly beneath the signpost timber base
  const postAoG = new Graphics();
  postAoG.ellipse(35.5, 66.2, 9.8, 3.6).fill({ color: 0x221c12, alpha: 0.44 });
  root.addChild(postAoG);

  const postPts = organicRoundedRectPoints(30, 8, 11, 58, 3, 9401, 0.4);
  drawWashedShape(root, washLib, {
    points: postPts,
    fill: PALETTE.woodDark,
    seed: 9403,
    finish: 'rough',
    washAlpha: 0.32,
    highlightAlpha: 0.2,
    shadowAlpha: 0.32,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    bottomTaperY: 66,
    bottomTaperBand: 7,
    drawClippedDetails: (g) => {
      g.moveTo(34, 12).lineTo(34, 62).stroke(tier2Stroke(0x472a15, 1.0));
    },
  });

  const boardPts = jitterPolygon([4, 16, 56, 16, 68, 28, 56, 42, 4, 42], 9411, 0.52);
  drawWashedShape(root, washLib, {
    points: boardPts,
    fill: 0xdfb885,
    seed: 9419,
    finish: 'smooth',
    washAlpha: 0.26,
    highlightAlpha: 0.32,
    shadowAlpha: 0.26,
    contourWidth: STROKE_OUTER,
    contourVariance: 0.18,
    drawClippedDetails: (g) => {
      // Horizontal plank split & small top-edge weather notch
      g.moveTo(6, 29).lineTo(62, 29).stroke(tier2Stroke(0x9a6d3e, 0.9));
      g.poly([19, 16, 21.5, 18.8, 24, 16], true).fill(0x523118);
    },
    drawInnerDetails: (g) => {
      // Two rusted iron nails fastening arrow board to timber post
      g.circle(35.5, 20, 1.45).fill(0x575049);
      g.circle(35.5, 37.5, 1.45).fill(0x575049);
      g.moveTo(12, 25).lineTo(39, 25).stroke(tier2Stroke(0x4a2e1a, 1.8));
      g.moveTo(12, 32).lineTo(31, 32).stroke(tier2Stroke(0x4a2e1a, 1.8));
      g.moveTo(42, 29).lineTo(55, 29).stroke(tier2Stroke(0x4a2e1a, 1.9));
      g.moveTo(50, 24).lineTo(56, 29).lineTo(50, 34).stroke(tier2Stroke(0x4a2e1a, 1.9));
    },
  });

  const leafG = new Graphics();
  drawLeaf(leafG, 36, 65, -2.4, 11, 3.6, 0x6ea34e, false);
  drawLeaf(leafG, 36, 65, -0.7, 11, 3.6, 0x6ea34e, false);
  drawGroundNestingTufts(leafG, 35.5, 66, 24, 9455, {
    collarAlpha: 0.34,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.9,
  });
  root.addChild(leafG);

  return bakeCraftContainer(renderer, root, w, h);
}

/** Diegetic Terracotta Ready Badge (`fx` category, 36x44 logical). */
function bakeReadyBadge(renderer: Renderer): Texture {
  const w = du(ASSET_SCALE_SPECS.ready_badge.canvasWidthDu); // 36
  const h = du(ASSET_SCALE_SPECS.ready_badge.canvasHeightDu); // 44
  const g = new Graphics();
  g.roundRect(4, 4, 28, 30, 8).fill(PALETTE.terracotta).stroke(tier1Stroke(2.4));
  g.poly([14, 33, 22, 33, 18, 40], true).fill(PALETTE.terracotta).stroke(tier1Stroke(2.2));
  g.roundRect(15.5, 10, 5, 12, 2).fill(PALETTE.parchment);
  g.circle(18, 27, 2.7).fill(PALETTE.parchment);
  return bakeHiDPI(renderer, g, w, h);
}

export function compilePropsCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): PropsTextures {
  const bakeRack = (state: DryingRackVisualState, variant: 0 | 1 | 2 | 3) => {
    const w = du(ASSET_SCALE_SPECS.drying_rack.canvasWidthDu); // 136
    const h = du(ASSET_SCALE_SPECS.drying_rack.canvasHeightDu); // 96
    const root = new Container();
    appendDryingRackContent(root, washLib, state, 0, 0, variant);
    return bakeCraftContainer(renderer, root, w, h);
  };

  const drying_rack_variants = {} as Record<DryingRackVisualState, Texture[]>;
  for (const st of RACK_STATES) {
    drying_rack_variants[st] = [
      bakeRack(st, 0),
      bakeRack(st, 1),
      bakeRack(st, 2),
      bakeRack(st, 3),
    ];
  }

  const chest0 = bakeStorageChest(renderer, washLib, 0);
  const chest1 = bakeStorageChest(renderer, washLib, 1);
  const chest2 = bakeStorageChest(renderer, washLib, 2);
  const chest3 = bakeStorageChest(renderer, washLib, 3);

  return {
    roaster: bakeRoaster(renderer, washLib),
    drying_rack: drying_rack_variants.empty[0],
    drying_rack_empty: drying_rack_variants.empty[0],
    drying_rack_drying: drying_rack_variants.drying[0],
    drying_rack_drying_bourbon: drying_rack_variants.drying_bourbon[0],
    drying_rack_drying_geisha: drying_rack_variants.drying_geisha[0],
    drying_rack_ready: drying_rack_variants.ready[0],
    drying_rack_variants,
    storage_chest: chest0,
    storage_chest_0: chest0,
    storage_chest_1: chest1,
    storage_chest_2: chest2,
    storage_chest_3: chest3,
    signpost: bakeSignpost(renderer, washLib),
    ready_badge: bakeReadyBadge(renderer),
  };
}
