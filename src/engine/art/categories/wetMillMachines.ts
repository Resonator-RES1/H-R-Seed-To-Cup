/**
 * Boot-Time Procedural Art Compiler — Phase 8A-2 Wet Mill, Roastery & Storage Hardware.
 * Pure Ligne Claire 2x HiDPI sprites (`WORLD_SPRITE_SCALE = 0.5`), strictly anchored to
 * `ASSET_SCALE_SPECS` in `scaleBudget.ts`, zero `Math.random()`, zero per-frame baking.
 */

import { Container, Graphics, Renderer, Texture } from 'pixi.js';
import { PALETTE, STROKE_INNER, STROKE_OUTER, du } from '../../worldConfig';
import {
  SurfaceWashLibrary,
  bakeCraftContainer,
  bakeHiDPI,
  darkenHex,
  drawWashedShape,
  organicEllipsePoints,
  organicRoundedRectPoints,
  tier1Stroke,
  tier2Stroke,
} from '../primitives';
import { ASSET_SCALE_SPECS } from '../scaleBudget';

export interface WetMillMachinesTextures {
  depulper_t1: Texture;
  depulper_t2: Texture;
  fermenter_t1: Texture;
  fermenter_t2: Texture;
  fermenter_t3: Texture;
  huller_t1: Texture;
  huller_t2: Texture;
  storage_burlap_t1: Texture;
  storage_hermetic_t2: Texture;
  oak_cask_rack: Texture;
  cupping_table: Texture;
  pantry_valve_t2: Texture;
  pantry_vacuum_t3: Texture;
  roaster_t2_copper: Texture;
  roaster_t3_artisan: Texture;
  wet_mill_pad_empty: Texture;
  badge_ferment_ready: Texture;
  badge_ferment_alert: Texture;
  badge_pressure_dial: Texture;
}

/** Shared empty chalk floor pad for uninstalled Wet Mill stations. */
function compileEmptyStationPad(renderer: Renderer): Texture {
  const spec = ASSET_SCALE_SPECS.wet_mill_pad_empty;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const g = new Graphics();

  // Slate pad recess
  g.roundRect(du(2), du(2), w - du(4), h - du(4), du(2))
    .fill({ color: 0x726d63, alpha: 0.42 })
    .stroke({ width: STROKE_INNER, color: 0x4b463e, alpha: 0.72 });

  // Dashed chalk blueprint border
  const left = du(3.5);
  const right = w - du(3.5);
  const top = du(3.5);
  const bottom = h - du(3.5);
  const dash = du(2.2);
  const gap = du(1.5);
  for (let x = left; x < right - dash; x += dash + gap) {
    g.moveTo(x, top).lineTo(Math.min(right, x + dash), top);
    g.moveTo(x, bottom).lineTo(Math.min(right, x + dash), bottom);
  }
  for (let y = top; y < bottom - dash; y += dash + gap) {
    g.moveTo(left, y).lineTo(left, Math.min(bottom, y + dash));
    g.moveTo(right, y).lineTo(right, Math.min(bottom, y + dash));
  }
  g.stroke({ width: 1.5, color: 0xf4ecd8, alpha: 0.82, cap: 'round' });

  // Center chalk crosshairs
  const cx = w * 0.5;
  const cy = h * 0.5;
  g.moveTo(cx - du(2.5), cy)
    .lineTo(cx + du(2.5), cy)
    .moveTo(cx, cy - du(2.5))
    .lineTo(cx, cy + du(2.5))
    .stroke({ width: 1.4, color: 0xf4ecd8, alpha: 0.65, cap: 'round' });

  return bakeHiDPI(renderer, g, w, h);
}

/** Depulper T1 (Hand-Crank Wooden Frame) & T2 (Cast-Iron Disc Hopper). */
function compileDepulper(renderer: Renderer, washLib: SurfaceWashLibrary, tier: 1 | 2): Texture {
  const spec = tier === 1 ? ASSET_SCALE_SPECS.depulper_t1 : ASSET_SCALE_SPECS.depulper_t2;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  const frameColor = tier === 1 ? PALETTE.woodMid : 0x4b515a;
  const hopperColor = tier === 1 ? 0xbd7f47 : 0x6f7680;
  const accentColor = tier === 1 ? 0xb45c38 : 0xd59642;

  // Base timber or iron legs
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(4), du(14), du(20), du(10), du(1.5), 401 + tier, 0.4),
    fill: frameColor,
    seed: 401 + tier,
    finish: 'rough',
    hatch: true,
    bottomTaperY: du(23.5),
    drawInnerDetails: (g) => {
      g.moveTo(du(7), du(15))
        .lineTo(du(7), du(23.5))
        .moveTo(du(21), du(15))
        .lineTo(du(21), du(23.5))
        .stroke(tier2Stroke(darkenHex(frameColor, 0.58), STROKE_INNER));
      // Output chute spout on front-bottom
      g.roundRect(du(10.5), du(18.5), du(7), du(4.5), du(1))
        .fill(tier === 1 ? 0x9b6637 : 0xc07e3c)
        .stroke(tier1Stroke(STROKE_OUTER * 0.85));
      // Pulped honey cherry spill tint inside chute
      g.ellipse(du(14), du(21.4), du(2.3), du(1.0)).fill(0xd98a3b);
    },
  });

  // Drum housing body
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(6.5), du(9), du(15), du(8), du(2.2), 411 + tier, 0.35),
    fill: accentColor,
    seed: 411 + tier,
    finish: 'smooth',
    drawInnerDetails: (g) => {
      if (tier === 2) {
        // Dual cast-iron disc seam & brass rivets
        g.moveTo(du(14), du(9.6))
          .lineTo(du(14), du(16.6))
          .stroke(tier2Stroke(0x3a2b1c, STROKE_INNER));
        for (const rx of [8.5, 19.5]) {
          g.circle(du(rx), du(11.5), du(0.55)).fill(0xf3d796);
          g.circle(du(rx), du(14.8), du(0.55)).fill(0xf3d796);
        }
      } else {
        g.moveTo(du(8), du(13))
          .lineTo(du(20), du(13))
          .stroke(tier2Stroke(darkenHex(accentColor, 0.62), STROKE_INNER));
      }
    },
  });

  // Funnel hopper on top
  const hopperPts = [
    du(6),
    du(3.2),
    du(22),
    du(3.2),
    du(19),
    du(9.8),
    du(9),
    du(9.8),
  ];
  drawWashedShape(c, washLib, {
    points: hopperPts,
    fill: hopperColor,
    seed: 421 + tier,
    finish: 'smooth',
    drawInnerDetails: (g) => {
      // Cherries peeking inside hopper mouth
      g.ellipse(du(14), du(4.2), du(6.2), du(1.5)).fill(0x521c1d);
      for (const [cx, cy] of [
        [10.5, 4.1],
        [13.4, 3.8],
        [16.2, 4.2],
        [12.0, 4.7],
        [15.0, 4.6],
      ]) {
        g.circle(du(cx), du(cy), du(0.95))
          .fill(PALETTE.cherryRed)
          .stroke({ width: 0.75, color: PALETTE.espressoInk });
      }
    },
  });

  // Side flywheel & wooden crank handle
  const crankG = new Graphics();
  crankG
    .circle(du(23.2), du(13), du(3.4))
    .fill(tier === 1 ? 0x625a52 : 0x3b4048)
    .stroke(tier1Stroke(STROKE_OUTER));
  crankG
    .circle(du(23.2), du(13), du(1.8))
    .fill(tier === 1 ? 0x8e8377 : 0xd49c46)
    .stroke(tier2Stroke(PALETTE.espressoInk, STROKE_INNER));
  crankG
    .moveTo(du(23.2), du(13))
    .lineTo(du(26.5), du(10.5))
    .stroke(tier1Stroke(STROKE_OUTER));
  crankG
    .roundRect(du(25.6), du(9.4), du(2.2), du(2.2), du(0.7))
    .fill(PALETTE.woodLight)
    .stroke(tier1Stroke(STROKE_OUTER * 0.85));
  c.addChild(crankG);

  return bakeCraftContainer(renderer, c, w, h);
}

/** Fermenter T1 (Cedar Wash Tank), T2 (Glazed Ceramic Vat), T3 (Sealed Anaerobic Pressure Tank). */
function compileFermenter(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  tier: 1 | 2 | 3
): Texture {
  const spec =
    tier === 1
      ? ASSET_SCALE_SPECS.fermenter_t1
      : tier === 2
        ? ASSET_SCALE_SPECS.fermenter_t2
        : ASSET_SCALE_SPECS.fermenter_t3;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  if (tier === 1) {
    // T1 Cedar Wash Tank: rectangular slatted timber vat filled with sparkling wash water
    drawWashedShape(c, washLib, {
      points: organicRoundedRectPoints(du(3.5), du(8), du(23), du(16), du(1.8), 441, 0.4),
      fill: PALETTE.woodMid,
      seed: 441,
      finish: 'rough',
      hatch: true,
      bottomTaperY: du(23.5),
      drawInnerDetails: (g) => {
        // Horizontal iron strap bands
        g.rect(du(3.8), du(12.2), du(22.4), du(1.3)).fill(0x4b4e54);
        g.rect(du(3.8), du(18.6), du(22.4), du(1.3)).fill(0x4b4e54);
        // Timber vertical slat lines
        for (const sx of [8, 12.5, 17, 21.5]) {
          g.moveTo(du(sx), du(8.4))
            .lineTo(du(sx), du(23.4))
            .stroke(tier2Stroke(PALETTE.woodDark, STROKE_INNER));
        }
        // Water basin lip + shimmering highland wash water
        g.roundRect(du(5.2), du(9.4), du(19.6), du(5.6), du(1.2))
          .fill(0x5da0b8)
          .stroke(tier1Stroke(STROKE_OUTER * 0.85));
        g.ellipse(du(12), du(11.6), du(4.2), du(1.0)).fill({ color: 0xdff5fc, alpha: 0.55 });
        g.ellipse(du(18.8), du(12.8), du(2.8), du(0.8)).fill({ color: 0xdff5fc, alpha: 0.45 });
      },
    });
  } else if (tier === 2) {
    // T2 Glazed Ceramic Fermentation Vat: cobalt-teal rounded stoneware basin on timber cradle
    drawWashedShape(c, washLib, {
      points: organicRoundedRectPoints(du(5.5), du(18), du(19), du(6), du(1.4), 442, 0.35),
      fill: PALETTE.woodDark,
      seed: 442,
      finish: 'rough',
      bottomTaperY: du(23.6),
    });
    drawWashedShape(c, washLib, {
      points: organicEllipsePoints(du(15), du(13.5), du(11), du(7.8), 443, 0.04, 24),
      fill: 0x3f7c8b,
      seed: 443,
      finish: 'smooth',
      drawInnerDetails: (g) => {
        // Cream stoneware rim + clear turquoise bath
        g.ellipse(du(15), du(9.5), du(9.2), du(3.4))
          .fill(0xeadcc2)
          .stroke(tier1Stroke(STROKE_OUTER * 0.9));
        g.ellipse(du(15), du(9.8), du(7.4), du(2.4)).fill(0x6bbcd0);
        g.ellipse(du(13.2), du(9.3), du(3.2), du(0.8)).fill({ color: 0xf0fbff, alpha: 0.72 });
        // Glazed floral band
        g.moveTo(du(6), du(15.2))
          .quadraticCurveTo(du(15), du(17.4), du(24), du(15.2))
          .stroke(tier2Stroke(0xd7c196, 1.8));
      },
    });
  } else {
    // T3 Sealed Anaerobic Pressure Tank: riveted stainless steel & brass dome with pressure dial + valve
    drawWashedShape(c, washLib, {
      points: organicRoundedRectPoints(du(6.5), du(7), du(17), du(17), du(4.2), 445, 0.25),
      fill: 0xa6b2bc,
      seed: 445,
      finish: 'smooth',
      bottomTaperY: du(23.6),
      drawInnerDetails: (g) => {
        // Brass clamping collar ring
        g.roundRect(du(6.2), du(9.6), du(17.6), du(2.0), du(0.8))
          .fill(0xd79d42)
          .stroke(tier1Stroke(STROKE_OUTER * 0.8));
        // Specular steel reflection stripe
        g.roundRect(du(8.5), du(12.2), du(2.4), du(9.8), du(1))
          .fill({ color: 0xf2f7fa, alpha: 0.52 });
        // Bottom release tap
        g.roundRect(du(13.5), du(19.5), du(3), du(2.2), du(0.6))
          .fill(0xb8782d)
          .stroke(tier2Stroke(PALETTE.espressoInk, STROKE_INNER));
        // Pressure dial faceplate
        g.circle(du(15), du(14.8), du(2.8))
          .fill(0xf9f3e2)
          .stroke(tier1Stroke(STROKE_OUTER * 0.85));
        g.arc(du(15), du(14.8), du(2.0), -Math.PI * 0.7, -Math.PI * 0.15).stroke({
          width: 1.5,
          color: 0x3b8c52,
        });
        g.moveTo(du(15), du(14.8))
          .lineTo(du(16.6), du(13.6))
          .stroke({ width: 1.3, color: 0xb93c2c, cap: 'round' });
      },
    });
    // Top CO2 airlock release valve
    const valveG = new Graphics();
    valveG
      .roundRect(du(13.4), du(3.4), du(3.2), du(4.0), du(0.9))
      .fill(0xd79d42)
      .stroke(tier1Stroke(STROKE_OUTER * 0.85));
    valveG
      .roundRect(du(11.6), du(2.4), du(6.8), du(1.5), du(0.6))
      .fill(0xb74636)
      .stroke(tier1Stroke(STROKE_OUTER * 0.75));
    c.addChild(valveG);
  }

  return bakeCraftContainer(renderer, c, w, h);
}

/** Huller T1 (Wooden Hand Huller) & T2 (Brass Huller Mill). */
function compileHuller(renderer: Renderer, washLib: SurfaceWashLibrary, tier: 1 | 2): Texture {
  const spec = tier === 1 ? ASSET_SCALE_SPECS.huller_t1 : ASSET_SCALE_SPECS.huller_t2;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  const bodyCol = tier === 1 ? PALETTE.woodMid : 0xc7923f;
  const trimCol = tier === 1 ? PALETTE.woodDark : 0x5c4734;

  // Pedestal base
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(5), du(15), du(18), du(9), du(1.4), 461 + tier, 0.35),
    fill: trimCol,
    seed: 461 + tier,
    finish: 'rough',
    hatch: true,
    bottomTaperY: du(23.5),
    drawInnerDetails: (g) => {
      // Green bean discharge tray
      g.roundRect(du(8), du(19.2), du(12), du(4.0), du(1))
        .fill(0x887458)
        .stroke(tier1Stroke(STROKE_OUTER * 0.85));
      // Hulled pale jade green beans inside tray
      for (const [bx, by] of [
        [10.2, 21.1],
        [12.5, 20.8],
        [14.8, 21.3],
        [17.0, 20.9],
        [13.6, 21.9],
      ]) {
        g.ellipse(du(bx), du(by), du(1.1), du(0.75))
          .fill(0x8db27c)
          .stroke({ width: 0.7, color: 0x3b5133 });
      }
    },
  });

  // Cylindrical hulling chamber
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(6.5), du(8.2), du(15), du(8.4), du(3), 471 + tier, 0.3),
    fill: bodyCol,
    seed: 471 + tier,
    finish: tier === 2 ? 'smooth' : 'rough',
    drawInnerDetails: (g) => {
      // Chaff blower pipe on left for T2
      if (tier === 2) {
        g.roundRect(du(2.2), du(9.6), du(4.8), du(2.8), du(0.9))
          .fill(0x9a6d2c)
          .stroke(tier1Stroke(STROKE_OUTER * 0.85));
        g.circle(du(14), du(12.2), du(2.4))
          .fill(0xf3d48c)
          .stroke(tier2Stroke(0x69461a, STROKE_INNER));
      } else {
        g.moveTo(du(8), du(12.2))
          .lineTo(du(20), du(12.2))
          .stroke(tier2Stroke(PALETTE.woodDark, STROKE_INNER));
      }
    },
  });

  // Top parchment funnel
  drawWashedShape(c, washLib, {
    points: [du(8.2), du(3.4), du(19.8), du(3.4), du(17.4), du(8.8), du(10.6), du(8.8)],
    fill: tier === 1 ? PALETTE.woodLight : 0xdeae58,
    seed: 481 + tier,
    finish: 'smooth',
    drawInnerDetails: (g) => {
      g.ellipse(du(14), du(4.3), du(4.8), du(1.2)).fill(0xdcc79c);
    },
  });

  return bakeCraftContainer(renderer, c, w, h);
}

/** Green Storage T1 (Burlap Sacks) & T2 (Hermetic GrainPro Drums). */
function compileGreenStorage(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  tier: 1 | 2
): Texture {
  const spec =
    tier === 1 ? ASSET_SCALE_SPECS.storage_burlap_t1 : ASSET_SCALE_SPECS.storage_hermetic_t2;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  if (tier === 1) {
    // Low timber pallet
    drawWashedShape(c, washLib, {
      points: organicRoundedRectPoints(du(3), du(18.5), du(22), du(4.8), du(0.8), 491, 0.3),
      fill: PALETTE.woodMid,
      seed: 491,
      finish: 'rough',
      bottomTaperY: du(23.1),
    });
    // Two plump tied burlap sacks side by side + one nestled behind
    const sacks: Array<[number, number, number, number, number]> = [
      [14, 12.2, 5.8, 6.2, 492],
      [9.4, 15.6, 5.6, 5.8, 493],
      [18.6, 15.8, 5.6, 5.8, 494],
    ];
    for (const [cx, cy, rx, ry, seed] of sacks) {
      drawWashedShape(c, washLib, {
        points: organicEllipsePoints(du(cx), du(cy), du(rx), du(ry), seed, 0.06, 20),
        fill: 0xc5a273,
        seed,
        finish: 'rough',
        hatch: true,
        drawInnerDetails: (g) => {
          // Tied sack neck & green bean stamp
          g.roundRect(du(cx - 2.0), du(cy - ry - 1.1), du(4.0), du(2.2), du(0.7))
            .fill(0xd4b689)
            .stroke(tier1Stroke(STROKE_OUTER * 0.8));
          g.moveTo(du(cx - 2.1), du(cy - ry + 0.8))
            .lineTo(du(cx + 2.1), du(cy - ry + 0.8))
            .stroke({ width: 1.8, color: 0x6c4c2f });
          g.ellipse(du(cx), du(cy + 0.6), du(1.8), du(1.2))
            .fill({ color: 0x6f8c56, alpha: 0.72 });
        },
      });
    }
  } else {
    // T2 Hermetic GrainPro Drums: pair of sealed slate-blue & brass airtight drums
    const drums = [
      { x: du(4.2), y: du(7.2), seed: 496 },
      { x: du(14.8), y: du(8.4), seed: 497 },
    ];
    for (const d of drums) {
      drawWashedShape(c, washLib, {
        points: organicRoundedRectPoints(d.x, d.y, du(9.6), du(15.2), du(2.4), d.seed, 0.25),
        fill: 0x456b7a,
        seed: d.seed,
        finish: 'smooth',
        bottomTaperY: du(23.5),
        drawInnerDetails: (g) => {
          // Airtight stainless clamp band & cream GrainPro label
          g.rect(d.x + du(0.4), d.y + du(2.4), du(8.8), du(1.5))
            .fill(0xd7a048)
            .stroke(tier2Stroke(PALETTE.espressoInk, 0.9));
          g.roundRect(d.x + du(1.6), d.y + du(6.0), du(6.4), du(4.2), du(0.8))
            .fill(0xf4ead3)
            .stroke(tier2Stroke(0x4b4238, 0.9));
          // Green leaf freshness emblem on label
          g.circle(d.x + du(4.8), d.y + du(8.1), du(1.2)).fill(0x528d54);
          // Lid ellipse
          g.ellipse(d.x + du(4.8), d.y + du(1.4), du(4.2), du(1.2))
            .fill(0x7d99a6)
            .stroke(tier1Stroke(STROKE_OUTER * 0.8));
        },
      });
    }
  }

  return bakeCraftContainer(renderer, c, w, h);
}

/** Oak Aging Cask Rack (Roastery storage aging green beans 7 days -> Barrel-Aged +30%). */
function compileOakCaskRack(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const spec = ASSET_SCALE_SPECS.oak_cask_rack;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  // Heavy timber cradle rack
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(3), du(18), du(26), du(5.6), du(1.1), 501, 0.35),
    fill: PALETTE.woodDark,
    seed: 501,
    finish: 'rough',
    bottomTaperY: du(23.5),
  });

  // Three stacked oak barrels (2 bottom, 1 centered top)
  const barrels: Array<[number, number, number]> = [
    [9.8, 15.8, 502],
    [22.2, 15.8, 503],
    [16.0, 9.2, 504],
  ];
  for (const [cx, cy, seed] of barrels) {
    drawWashedShape(c, washLib, {
      points: organicRoundedRectPoints(du(cx - 5.4), du(cy - 4.2), du(10.8), du(8.4), du(3.1), seed, 0.3),
      fill: 0x996033,
      seed,
      finish: 'rough',
      hatch: true,
      drawInnerDetails: (g) => {
        // Dark iron barrel hoops
        g.rect(du(cx - 4.8), du(cy - 2.6), du(9.6), du(1.0)).fill(0x3a3736);
        g.rect(du(cx - 4.8), du(cy + 1.6), du(9.6), du(1.0)).fill(0x3a3736);
        // Oak stave seams & brass bung plug
        g.moveTo(du(cx - 1.8), du(cy - 4))
          .lineTo(du(cx - 1.8), du(cy + 4))
          .moveTo(du(cx + 1.8), du(cy - 4))
          .lineTo(du(cx + 1.8), du(cy + 4))
          .stroke(tier2Stroke(0x5e381c, STROKE_INNER));
        g.circle(du(cx), du(cy), du(1.1))
          .fill(0xd99e44)
          .stroke(tier2Stroke(PALETTE.espressoInk, 0.9));
      },
    });
  }

  return bakeCraftContainer(renderer, c, w, h);
}

/** Timber Cupping & Blending Table (Roastery sensory lab with porcelain tasting bowls & spoons). */
function compileCuppingTable(renderer: Renderer, washLib: SurfaceWashLibrary): Texture {
  const spec = ASSET_SCALE_SPECS.cupping_table;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  // Table legs
  const legs = new Graphics();
  legs
    .roundRect(du(4.2), du(14.5), du(2.6), du(8.5), du(0.7))
    .roundRect(du(25.2), du(14.5), du(2.6), du(8.5), du(0.7))
    .fill(PALETTE.woodDark)
    .stroke(tier1Stroke(STROKE_OUTER * 0.85));
  c.addChild(legs);

  // Tabletop apron & butcher-block oak top
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(2.5), du(7.2), du(27), du(10.2), du(1.6), 510, 0.35),
    fill: 0xb98552,
    seed: 510,
    finish: 'smooth',
    drawInnerDetails: (g) => {
      // Tabletop front lip bevel
      g.rect(du(3), du(14.4), du(26), du(2.4))
        .fill(PALETTE.woodMid)
        .stroke(tier2Stroke(PALETTE.woodDark, STROKE_INNER));
      // 3 white porcelain cupping bowls filled with amber-espresso brew
      for (const bx of [8.2, 14.5, 20.8]) {
        g.ellipse(du(bx), du(11.1), du(2.2), du(1.5))
          .fill(0xf7f2e7)
          .stroke(tier1Stroke(STROKE_OUTER * 0.72));
        g.ellipse(du(bx), du(10.9), du(1.5), du(0.95)).fill(0x5a3019);
      }
      // Gooseneck copper kettle on right corner
      g.circle(du(26.2), du(10.6), du(2.1))
        .fill(0xc86d3b)
        .stroke(tier1Stroke(STROKE_OUTER * 0.78));
      g.circle(du(26.2), du(10.0), du(0.9)).fill(0xf2d194);
      // Cupping spoons & ledger card on left
      g.roundRect(du(4.2), du(12.2), du(3.4), du(2.0), du(0.4))
        .fill(0xf5ebd2)
        .stroke(tier2Stroke(0x6d5b42, 0.8));
    },
  });

  return bakeCraftContainer(renderer, c, w, h);
}

/** Upgraded Cabin Pantry Shelves: T2 Valve Tins & T3 Vacuum Canisters. */
function compilePantryTier(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  tier: 2 | 3
): Texture {
  const spec = tier === 2 ? ASSET_SCALE_SPECS.pantry_valve_t2 : ASSET_SCALE_SPECS.pantry_vacuum_t3;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  // Tall pantry wooden hutch
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(2.5), du(2.5), du(15), du(20.5), du(1.5), 520 + tier, 0.35),
    fill: tier === 2 ? PALETTE.woodMid : 0x6f4a2f,
    seed: 520 + tier,
    finish: 'rough',
    hatch: true,
    bottomTaperY: du(22.8),
    drawInnerDetails: (g) => {
      // Two interior shelf recesses
      for (const sy of [5.0, 11.4, 17.6]) {
        g.roundRect(du(4.0), du(sy), du(12.0), du(4.6), du(0.7)).fill(0x402a1b);
      }
      // Row 1 & Row 2 canisters
      const canColor = tier === 2 ? 0xc8743c : 0x5c7c89;
      const lidColor = tier === 2 ? 0xf2d18c : 0xdca54b;
      for (const sy of [6.4, 12.8]) {
        for (const sx of [5.4, 9.2, 13.0]) {
          g.roundRect(du(sx), du(sy), du(2.8), du(3.2), du(0.6))
            .fill(canColor)
            .stroke(tier2Stroke(PALETTE.espressoInk, 0.9));
          g.rect(du(sx), du(sy - 0.5), du(2.8), du(0.9)).fill(lidColor);
          // One-way valve dot or vacuum seal gauge dot
          g.circle(du(sx + 1.4), du(sy + 1.6), du(0.45)).fill(
            tier === 2 ? 0xf9eed2 : 0x79d8a5
          );
        }
      }
      // Bottom woven bag / crate accent
      g.roundRect(du(5.0), du(18.6), du(10.0), du(3.0), du(0.6))
        .fill(0xc49c69)
        .stroke(tier2Stroke(PALETTE.woodDark, 0.9));
    },
  });

  return bakeCraftContainer(renderer, c, w, h);
}

/** Upgraded Drum Roasters: T2 Copper Double-Wall & T3 Artisan Micro-Lot with Cooling Tray. */
function compileRoasterUpgrade(
  renderer: Renderer,
  washLib: SurfaceWashLibrary,
  tier: 2 | 3
): Texture {
  const spec = tier === 2 ? ASSET_SCALE_SPECS.roaster_t2_copper : ASSET_SCALE_SPECS.roaster_t3_artisan;
  const w = du(spec.canvasWidthDu);
  const h = du(spec.canvasHeightDu);
  const c = new Container();

  const baseCol = tier === 2 ? 0x4b4244 : 0x2f343b;
  const drumCol = tier === 2 ? 0xc86b3a : 0x3b4e5a;
  const trimCol = 0xe1aa4c;

  // Heavy cast-iron pedestal & firebox
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(5), du(16), du(22), du(10), du(1.8), 530 + tier, 0.35),
    fill: baseCol,
    seed: 530 + tier,
    finish: 'rough',
    hatch: true,
    bottomTaperY: du(25.6),
    drawInnerDetails: (g) => {
      // Glowing hearth firebox window
      g.roundRect(du(12.2), du(19.2), du(7.6), du(4.2), du(1.2))
        .fill(0xf38b34)
        .stroke(tier1Stroke(STROKE_OUTER * 0.85));
      g.ellipse(du(16), du(21.4), du(2.6), du(1.2)).fill(0xffe79e);
    },
  });

  // Tall exhaust flue stack on back-left
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(6.2), du(2.5), du(4.4), du(14), du(1.0), 535 + tier, 0.25),
    fill: tier === 2 ? 0x735243 : 0x4f5b66,
    seed: 535 + tier,
    finish: 'smooth',
    drawInnerDetails: (g) => {
      g.rect(du(6.2), du(5.6), du(4.4), du(1.2)).fill(trimCol);
    },
  });

  // Main roasting drum cylinder
  drawWashedShape(c, washLib, {
    points: organicRoundedRectPoints(du(9.2), du(7.5), du(15.2), du(10.2), du(3.4), 540 + tier, 0.25),
    fill: drumCol,
    seed: 540 + tier,
    finish: 'smooth',
    drawInnerDetails: (g) => {
      // Brass double-wall trim hoops
      g.rect(du(10.8), du(7.8), du(1.3), du(9.6)).fill(trimCol);
      g.rect(du(21.2), du(7.8), du(1.3), du(9.6)).fill(trimCol);
      // Bean trier glass sight port & thermometer dial
      g.circle(du(16.6), du(12.6), du(2.6))
        .fill(0x47281a)
        .stroke(tier1Stroke(STROKE_OUTER * 0.8));
      g.circle(du(16.6), du(12.6), du(1.5)).fill(0x8c5230);
      // Airflow damper brass lever on right
      g.moveTo(du(24.2), du(11.4))
        .lineTo(du(27.2), du(9.8))
        .stroke({ width: 2.2, color: trimCol, cap: 'round' });
      g.circle(du(27.2), du(9.8), du(1.0))
        .fill(0xb94132)
        .stroke(tier2Stroke(PALETTE.espressoInk, 0.8));
    },
  });

  // Top bean hopper
  drawWashedShape(c, washLib, {
    points: [du(12.2), du(2.8), du(21.0), du(2.8), du(19.0), du(7.8), du(14.2), du(7.8)],
    fill: trimCol,
    seed: 545 + tier,
    finish: 'smooth',
  });

  // T3 Artisan front perforated Instant Cooling Tray
  if (tier === 3) {
    drawWashedShape(c, washLib, {
      points: organicEllipsePoints(du(24.4), du(21.6), du(6.8), du(3.8), 549, 0.04, 20),
      fill: 0xc9d2d8,
      seed: 549,
      finish: 'smooth',
      drawInnerDetails: (g) => {
        g.ellipse(du(24.4), du(21.2), du(5.4), du(2.5)).fill(0x52301e);
        // Cooling agitator sweep arm
        g.moveTo(du(19.6), du(21.2))
          .lineTo(du(29.2), du(21.2))
          .stroke({ width: 1.8, color: trimCol, cap: 'round' });
      },
    });
  }

  return bakeCraftContainer(renderer, c, w, h);
}

/** Diegetic status badges floating above Wet Mill fermenters & machines. */
function compileStatusBadge(
  renderer: Renderer,
  kind: 'ready' | 'alert' | 'dial'
): Texture {
  const w = du(9);
  const h = du(10);
  const g = new Graphics();
  const cx = w * 0.5;
  const cy = du(4.4);

  // Rounded speech-pin teardrop backing
  const bg = kind === 'ready' ? 0x3f8f52 : kind === 'alert' ? 0xc94a38 : 0xf4ead2;
  g.circle(cx, cy, du(3.6))
    .fill(bg)
    .stroke(tier1Stroke(STROKE_OUTER * 0.9));
  g.poly([cx - du(1.4), cy + du(3.0), cx + du(1.4), cy + du(3.0), cx, du(9.2)], true)
    .fill(bg)
    .stroke(tier1Stroke(STROKE_OUTER * 0.85));

  if (kind === 'ready') {
    g.moveTo(cx - du(1.6), cy + du(0.2))
      .lineTo(cx - du(0.3), cy + du(1.5))
      .lineTo(cx + du(1.9), cy - du(1.3))
      .stroke({ width: 2.4, color: 0xfbf7ea, cap: 'round', join: 'round' });
  } else if (kind === 'alert') {
    g.moveTo(cx, cy - du(1.8))
      .lineTo(cx, cy + du(0.6))
      .stroke({ width: 2.5, color: 0xfbf7ea, cap: 'round' });
    g.circle(cx, cy + du(1.9), du(0.55)).fill(0xfbf7ea);
  } else {
    g.arc(cx, cy, du(2.1), -Math.PI * 0.8, -Math.PI * 0.2).stroke({
      width: 1.8,
      color: 0x3f8f52,
    });
    g.moveTo(cx, cy)
      .lineTo(cx + du(1.5), cy - du(1.1))
      .stroke({ width: 1.6, color: 0xb93c2c, cap: 'round' });
  }

  return bakeHiDPI(renderer, g, w, h);
}

export function compileWetMillMachinesCategory(
  renderer: Renderer,
  washLib: SurfaceWashLibrary
): WetMillMachinesTextures {
  return {
    depulper_t1: compileDepulper(renderer, washLib, 1),
    depulper_t2: compileDepulper(renderer, washLib, 2),
    fermenter_t1: compileFermenter(renderer, washLib, 1),
    fermenter_t2: compileFermenter(renderer, washLib, 2),
    fermenter_t3: compileFermenter(renderer, washLib, 3),
    huller_t1: compileHuller(renderer, washLib, 1),
    huller_t2: compileHuller(renderer, washLib, 2),
    storage_burlap_t1: compileGreenStorage(renderer, washLib, 1),
    storage_hermetic_t2: compileGreenStorage(renderer, washLib, 2),
    oak_cask_rack: compileOakCaskRack(renderer, washLib),
    cupping_table: compileCuppingTable(renderer, washLib),
    pantry_valve_t2: compilePantryTier(renderer, washLib, 2),
    pantry_vacuum_t3: compilePantryTier(renderer, washLib, 3),
    roaster_t2_copper: compileRoasterUpgrade(renderer, washLib, 2),
    roaster_t3_artisan: compileRoasterUpgrade(renderer, washLib, 3),
    wet_mill_pad_empty: compileEmptyStationPad(renderer),
    badge_ferment_ready: compileStatusBadge(renderer, 'ready'),
    badge_ferment_alert: compileStatusBadge(renderer, 'alert'),
    badge_pressure_dial: compileStatusBadge(renderer, 'dial'),
  };
}
