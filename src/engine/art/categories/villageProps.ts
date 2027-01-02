/**
 * Category Compiler: Highland Village Street Props & Plaza Furniture (`14–24 du H`).
 * Keeps village street furniture modular and cleanly separated from farm workstation props.
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { PALETTE, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  drawGroundNestingTufts,
  drawLeaf,
  drawWashedShape,
  jitterPolygon,
  organicEllipsePoints,
  organicRoundedRectPoints,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';
import { ASSET_SCALE_SPECS } from '../scaleBudget';

export interface VillagePropsTextures {
  village_signpost: Texture;
  mailbox: Texture;
  bench: Texture;
  lamp_post: Texture;
  fountain: Texture;
  planter: Texture;
  spyglass: Texture;
}

/** West Trailhead Signpost pointing left (`← TO FARM`, 72×72 logical). */
function bakeVillageSignpost(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.village_signpost.canvasWidthDu);
  const h = du(ASSET_SCALE_SPECS.village_signpost.canvasHeightDu);
  const root = new Container();

  const postAoG = new Graphics();
  postAoG.ellipse(36.5, 66.2, 9.8, 3.6).fill({ color: 0x221c12, alpha: 0.44 });
  root.addChild(postAoG);

  const postPts = organicRoundedRectPoints(31, 8, 11, 58, 3, 9501, 0.4);
  drawWashedShape(root, washLib, {
    points: postPts,
    fill: PALETTE.woodDark,
    seed: 9503,
    finish: 'rough',
    washAlpha: 0.3,
    contourWidth: STROKE_OUTER,
    bottomTaperY: 66,
    bottomTaperBand: 7,
  });

  // Left-pointing wooden arrow plank
  const boardPts = jitterPolygon([16, 16, 68, 16, 68, 42, 16, 42, 4, 29], 9511, 0.5);
  drawWashedShape(root, washLib, {
    points: boardPts,
    fill: 0xdfb885,
    seed: 9519,
    finish: 'smooth',
    washAlpha: 0.25,
    highlightAlpha: 0.3,
    contourWidth: STROKE_OUTER,
    drawInnerDetails: (g) => {
      g.circle(36.5, 20, 1.4).fill(0x575049);
      g.circle(36.5, 37.5, 1.4).fill(0x575049);
      g.moveTo(30, 29).lineTo(17, 29).stroke(tier2Stroke(0x4a2e1a, 1.9));
      g.moveTo(22, 24).lineTo(16, 29).lineTo(22, 34).stroke(tier2Stroke(0x4a2e1a, 1.9));
      g.moveTo(34, 25).lineTo(59, 25).stroke(tier2Stroke(0x4a2e1a, 1.8));
      g.moveTo(34, 32).lineTo(53, 32).stroke(tier2Stroke(0x4a2e1a, 1.8));
    },
  });

  const leafG = new Graphics();
  drawLeaf(leafG, 36, 65, -2.4, 11, 3.6, 0x6ea34e, false);
  drawLeaf(leafG, 36, 65, -0.7, 11, 3.6, 0x6ea34e, false);
  drawGroundNestingTufts(leafG, 36.5, 66, 24, 9555, {
    collarAlpha: 0.32,
    bladeCount: 3,
    pebbleCount: 2,
    bladeScale: 0.85,
  });
  root.addChild(leafG);

  return bakeCraftContainer(renderer, root, w, h);
}

/** Cozy Village Doorstep Mailbox (64×72 logical) with terracotta roof & brass flag. */
function bakeMailbox(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.mailbox.canvasWidthDu); // 64
  const h = du(ASSET_SCALE_SPECS.mailbox.canvasHeightDu); // 72
  const root = new Container();

  const postG = new Graphics();
  postG.ellipse(32, 66, 11, 3.8).fill({ color: 0x221c12, alpha: 0.42 });
  postG.roundRect(27, 34, 10, 32, 2).fill(PALETTE.woodDark).stroke(tier1Stroke(2.0));
  postG.moveTo(31, 38).lineTo(31, 63).stroke(tier2Stroke(0x472a15, 1.0));
  root.addChild(postG);

  // Arched cedar & terracotta delivery box
  const boxPts = organicRoundedRectPoints(14, 16, 36, 24, 8, 9601, 0.4);
  drawWashedShape(root, washLib, {
    points: boxPts,
    fill: PALETTE.terracotta,
    seed: 9607,
    finish: 'smooth',
    washAlpha: 0.24,
    highlightAlpha: 0.34,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    drawInnerDetails: (g) => {
      g.roundRect(17, 22, 16, 14, 4).fill(0x5c3621).stroke(tier1Stroke(1.6));
      g.rect(20, 26, 10, 3).fill(PALETTE.parchment);
      // Little brass coffee-delivery flag on side
      g.moveTo(41, 30).lineTo(41, 14).stroke(tier1Stroke(2.2));
      g.roundRect(41, 13, 9, 6, 1.5).fill(0xe2b238).stroke(tier1Stroke(1.5));
    },
  });

  const tuftG = new Graphics();
  drawGroundNestingTufts(tuftG, 32, 66, 22, 9643, {
    collarAlpha: 0.28,
    bladeCount: 2,
    pebbleCount: 1,
    bladeScale: 0.78,
  });
  root.addChild(tuftG);
  return bakeCraftContainer(renderer, root, w, h);
}

/** Weathered Cedar Plaza / Overlook Bench (88×72 logical). */
function bakeBench(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.bench.canvasWidthDu); // 88
  const h = du(ASSET_SCALE_SPECS.bench.canvasHeightDu); // 72
  const root = new Container();

  const legG = new Graphics();
  legG.ellipse(44, 62, 34, 6).fill({ color: 0x221c12, alpha: 0.26 });
  // Wrought-iron side legs & armrests
  legG.roundRect(12, 34, 6, 28, 2).fill(0x4a4e54).stroke(tier1Stroke(1.8));
  legG.roundRect(70, 34, 6, 28, 2).fill(0x4a4e54).stroke(tier1Stroke(1.8));
  legG.roundRect(10, 34, 12, 5, 2).fill(0x5c6066).stroke(tier1Stroke(1.6));
  legG.roundRect(66, 34, 12, 5, 2).fill(0x5c6066).stroke(tier1Stroke(1.6));
  root.addChild(legG);

  // Backrest slats
  const backPts = organicRoundedRectPoints(14, 16, 60, 18, 3, 9701, 0.4);
  drawWashedShape(root, washLib, {
    points: backPts,
    fill: PALETTE.woodMid,
    seed: 9703,
    finish: 'rough',
    washAlpha: 0.26,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      g.moveTo(16, 25).lineTo(72, 25).stroke(tier2Stroke(0x5c361a, 1.3));
    },
  });

  // Bench seat planks
  const seatPts = organicRoundedRectPoints(12, 38, 64, 14, 3, 9711, 0.4);
  drawWashedShape(root, washLib, {
    points: seatPts,
    fill: PALETTE.woodLight,
    seed: 9719,
    finish: 'rough',
    washAlpha: 0.26,
    highlightAlpha: 0.3,
    contourWidth: STROKE_OUTER,
    drawClippedDetails: (g) => {
      g.moveTo(14, 45).lineTo(74, 45).stroke(tier2Stroke(0x7c502c, 1.2));
    },
  });

  return bakeCraftContainer(renderer, root, w, h);
}

/** Wrought-Iron Village Streetlamp (64×112 logical) with warm amber lantern head. */
function bakeLampPost(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.lamp_post.canvasWidthDu); // 64
  const h = du(ASSET_SCALE_SPECS.lamp_post.canvasHeightDu); // 112
  const root = new Container();

  const g = new Graphics();
  g.ellipse(32, 105, 11, 4).fill({ color: 0x221c12, alpha: 0.36 });
  // Carved stone plinth & iron pole
  g.roundRect(23, 91, 18, 14, 3).fill(PALETTE.terraceStone).stroke(tier1Stroke(1.9));
  g.roundRect(29, 34, 6, 59, 2).fill(0x474b52).stroke(tier1Stroke(1.9));
  // Iron scroll bracket
  g.moveTo(22, 42).quadraticCurveTo(32, 34, 42, 42).stroke(tier1Stroke(2.2));
  // Warm amber glass lantern head
  g.poly([22, 18, 42, 18, 38, 36, 26, 36], true).fill(0xfbe29b).stroke(tier1Stroke(2.0));
  g.ellipse(32, 27, 4.5, 5.5).fill(0xfff7dc);
  g.moveTo(32, 18).lineTo(32, 36).stroke(tier2Stroke(0x4a4e54, 1.3));
  // Lantern pagoda cap & finial
  g.poly([18, 18, 32, 8, 46, 18], true).fill(0x3b3f45).stroke(tier1Stroke(2.0));
  g.circle(32, 7, 2.6).fill(0x3b3f45).stroke(tier1Stroke(1.5));
  root.addChild(g);

  // Subtle wash over stone plinth
  const plinthPts = organicRoundedRectPoints(24, 92, 16, 12, 2, 9801, 0.35);
  drawWashedShape(root, washLib, {
    points: plinthPts,
    fill: PALETTE.terraceStoneLight,
    seed: 9807,
    finish: 'rough',
    washAlpha: 0.28,
    contourWidth: STROKE_OUTER * 0.85,
  });

  return bakeCraftContainer(renderer, root, w, h);
}

/** 2×2 Carved Highland Stone Plaza Fountain (136×120 logical). */
function bakeFountain(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.fountain.canvasWidthDu); // 136
  const h = du(ASSET_SCALE_SPECS.fountain.canvasHeightDu); // 120
  const cx = w * 0.5;
  const cy = 76;
  const root = new Container();

  const shadowG = new Graphics();
  shadowG.ellipse(cx + 4, cy + 16, 56, 24).fill({ color: 0x262115, alpha: 0.26 });
  root.addChild(shadowG);

  // Outer stone basin wall
  const outerPts = organicEllipsePoints(cx, cy + 6, 54, 28, 9901, 0.04, 20);
  drawWashedShape(root, washLib, {
    points: outerPts,
    fill: PALETTE.terraceStone,
    seed: 9907,
    finish: 'rough',
    washAlpha: 0.32,
    highlightAlpha: 0.26,
    shadowAlpha: 0.3,
    contourWidth: STROKE_OUTER * 1.05,
  });

  // Top stone coping rim
  const rimPts = organicEllipsePoints(cx, cy - 2, 52, 25, 9911, 0.04, 20);
  drawWashedShape(root, washLib, {
    points: rimPts,
    fill: PALETTE.terraceStoneLight,
    seed: 9917,
    finish: 'rough',
    washAlpha: 0.24,
    highlightAlpha: 0.34,
    contourWidth: STROKE_OUTER,
    drawInnerDetails: (g) => {
      // Shimmering azure fountain water
      g.ellipse(cx, cy - 1, 42, 18.5).fill(PALETTE.waterMid).stroke(tier2Stroke(PALETTE.waterDeep, 1.6));
      g.ellipse(cx - 5, cy - 4, 28, 11).fill({ color: PALETTE.waterLight, alpha: 0.45 });
      g.ellipse(cx, cy - 1, 20, 7).stroke({ width: 1.5, color: 0xe6f7fc, alpha: 0.65 });
    },
  });

  // Central carved pedestal + upper bowl + pouring water arcs
  const midG = new Graphics();
  midG.roundRect(cx - 10, cy - 36, 20, 34, 4).fill(PALETTE.terraceStone).stroke(tier1Stroke(2.0));
  midG.ellipse(cx, cy - 36, 22, 10).fill(PALETTE.terraceStoneLight).stroke(tier1Stroke(2.0));
  midG.ellipse(cx, cy - 37, 16, 6.5).fill(PALETTE.waterMid);
  midG.roundRect(cx - 6, cy - 52, 12, 16, 4).fill(PALETTE.terraceStoneLight).stroke(tier1Stroke(1.8));
  // Arching water streams
  midG.moveTo(cx - 4, cy - 50).quadraticCurveTo(cx - 22, cy - 48, cx - 24, cy - 6).stroke({ width: 2.8, color: 0xdff5fc, cap: 'round' });
  midG.moveTo(cx + 4, cy - 50).quadraticCurveTo(cx + 22, cy - 48, cx + 24, cy - 6).stroke({ width: 2.8, color: 0xdff5fc, cap: 'round' });
  midG.circle(cx - 24, cy - 5, 4).fill({ color: 0xf4fcff, alpha: 0.8 });
  midG.circle(cx + 24, cy - 5, 4).fill({ color: 0xf4fcff, alpha: 0.8 });
  root.addChild(midG);

  return bakeCraftContainer(renderer, root, w, h);
}

/** Cedar Plaza Flower Planter (64×64 logical). */
function bakePlanter(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const size = du(ASSET_SCALE_SPECS.planter.canvasWidthDu); // 64
  const root = new Container();

  const boxPts = organicRoundedRectPoints(10, 30, 44, 28, 4, 9941, 0.45);
  drawWashedShape(root, washLib, {
    points: boxPts,
    fill: PALETTE.woodMid,
    seed: 9947,
    finish: 'rough',
    washAlpha: 0.3,
    contourWidth: STROKE_OUTER,
    bottomTaperY: 58,
    bottomTaperBand: 4,
    drawClippedDetails: (g) => {
      g.moveTo(12, 42).lineTo(52, 42).stroke(tier2Stroke(0x5c361a, 1.2));
      g.roundRect(10, 28, 44, 7, 2).fill(PALETTE.woodLight).stroke(tier1Stroke(1.6));
    },
  });

  // Lush sage foliage & warm cream/terracotta blossoms
  const folG = new Graphics();
  folG.circle(22, 24, 11).fill(0x53803c).stroke(tier1Stroke(1.9));
  folG.circle(42, 24, 11).fill(0x4a7535).stroke(tier1Stroke(1.9));
  folG.circle(32, 18, 12.5).fill(0x669648).stroke(tier1Stroke(1.9));
  folG.circle(28, 14, 6).fill({ color: 0x89ba62, alpha: 0.65 });
  folG.circle(21, 20, 3.2).fill(PALETTE.terracotta).stroke(tier2Stroke(0x7c2a15, 0.9));
  folG.circle(35, 16, 3.4).fill(PALETTE.parchment).stroke(tier2Stroke(0x8e724d, 0.9));
  folG.circle(43, 22, 3.0).fill(0xe2b238).stroke(tier2Stroke(0x8c6416, 0.9));
  root.addChild(folG);

  return bakeCraftContainer(renderer, root, size, size);
}

/** Brass Highland Overlook Spyglass on Oak Tripod (64×80 logical). */
function bakeSpyglass(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const w = du(ASSET_SCALE_SPECS.spyglass.canvasWidthDu); // 64
  const h = du(ASSET_SCALE_SPECS.spyglass.canvasHeightDu); // 80
  const root = new Container();

  const g = new Graphics();
  g.ellipse(32, 72, 15, 4.5).fill({ color: 0x221c12, alpha: 0.34 });
  // Oak tripod legs
  g.moveTo(32, 32).lineTo(18, 70).stroke(tier1Stroke(4.2));
  g.moveTo(32, 32).lineTo(18, 70).stroke({ width: 2.2, color: PALETTE.woodMid });
  g.moveTo(32, 32).lineTo(46, 70).stroke(tier1Stroke(4.2));
  g.moveTo(32, 32).lineTo(46, 70).stroke({ width: 2.2, color: PALETTE.woodMid });
  g.moveTo(32, 32).lineTo(32, 72).stroke(tier1Stroke(4.2));
  g.moveTo(32, 32).lineTo(32, 72).stroke({ width: 2.2, color: PALETTE.woodLight });
  // Brass pivot collar
  g.circle(32, 30, 5).fill(0xd9a84e).stroke(tier1Stroke(1.8));
  root.addChild(g);

  // Tilted brass spyglass barrel pointing Southeast over the highland valley
  const barrelPts = jitterPolygon([14, 18, 52, 24, 50, 34, 12, 26], 9971, 0.2);
  drawWashedShape(root, washLib, {
    points: barrelPts,
    fill: 0xd9a84e,
    seed: 9977,
    finish: 'smooth',
    washAlpha: 0.2,
    highlightAlpha: 0.36,
    shadowAlpha: 0.28,
    contourWidth: STROKE_OUTER,
    drawInnerDetails: (ig) => {
      ig.ellipse(51, 29, 3.2, 5.2).fill(0x9bd2e6).stroke(tier1Stroke(1.6));
      ig.moveTo(27, 20).lineTo(25, 29).stroke(tier2Stroke(0x7c5416, 1.4));
      ig.moveTo(39, 22).lineTo(37, 31).stroke(tier2Stroke(0x7c5416, 1.4));
    },
  });

  return bakeCraftContainer(renderer, root, w, h);
}

export function compileVillagePropsCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): VillagePropsTextures {
  return {
    village_signpost: bakeVillageSignpost(renderer, washLib),
    mailbox: bakeMailbox(renderer, washLib),
    bench: bakeBench(renderer, washLib),
    lamp_post: bakeLampPost(renderer, washLib),
    fountain: bakeFountain(renderer, washLib),
    planter: bakePlanter(renderer, washLib),
    spyglass: bakeSpyglass(renderer, washLib),
  };
}
