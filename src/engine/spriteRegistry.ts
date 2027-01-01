import { Container, Graphics, Rectangle, Renderer, Texture } from 'pixi.js';
import { HIDPI_SPRITE_SCALE, tileHash } from './coords';
import {
  bakeBoulder,
  bakeBush,
  bakeCabinBase,
  bakeCabinRoof,
  bakeCanopyTreeCanopy,
  bakeCoveredShedRoof,
  bakeCropStage,
  bakeFallenLog,
  bakePineTreeCanopy,
  bakeRoaster,
  bakeSoilTile,
  bakeStonePath,
  bakeStorageChest,
  bakeTerraceWall,
  bakeWeed,
} from './craftedSprites';
import {
  SurfaceWashLibrary,
  createSurfaceWashLibrary,
  destroySurfaceWashLibrary,
} from './proceduralCraft';
import { PALETTE, STROKE_INNER, STROKE_OUTER } from './worldConfig';

export type VariantSpriteBase =
  | 'soil_dry'
  | 'soil_wet'
  | 'boulder'
  | 'weed'
  | 'log'
  | 'bush'
  | 'stone_path'
  | 'terrace_wall'
  | 'crop_stage_0'
  | 'crop_stage_1'
  | 'crop_stage_2'
  | 'crop_stage_3'
  | 'crop_bourbon_stage_3'
  | 'crop_geisha_stage_3'
  | 'pine_tree_canopy'
  | 'canopy_tree_canopy';

export type SpriteKey =
  | 'farmer_idle'
  | 'farmer_walk'
  | 'farmer_walk_alt'
  | 'farmer_water'
  | 'farmer_hoe'
  | 'farmer_part_boot_front'
  | 'farmer_part_boot_side'
  | 'farmer_part_arm_front'
  | 'farmer_part_arm_side'
  | 'farmer_part_torso_down'
  | 'farmer_part_torso_up'
  | 'farmer_part_torso_side'
  | 'farmer_part_head_down'
  | 'farmer_part_head_up'
  | 'farmer_part_head_side'
  | 'farmer_part_hat_down'
  | 'farmer_part_hat_up'
  | 'farmer_part_hat_side'
  | 'soil_dry'
  | 'soil_dry_0'
  | 'soil_dry_1'
  | 'soil_dry_2'
  | 'soil_wet'
  | 'soil_wet_0'
  | 'soil_wet_1'
  | 'soil_wet_2'
  | 'crop_stage_0'
  | 'crop_stage_0_0'
  | 'crop_stage_0_1'
  | 'crop_stage_0_2'
  | 'crop_stage_1'
  | 'crop_stage_1_0'
  | 'crop_stage_1_1'
  | 'crop_stage_1_2'
  | 'crop_stage_2'
  | 'crop_stage_2_0'
  | 'crop_stage_2_1'
  | 'crop_stage_2_2'
  | 'crop_stage_3'
  | 'crop_stage_3_0'
  | 'crop_stage_3_1'
  | 'crop_stage_3_2'
  | 'crop_bourbon_stage_3'
  | 'crop_bourbon_stage_3_0'
  | 'crop_bourbon_stage_3_1'
  | 'crop_bourbon_stage_3_2'
  | 'crop_geisha_stage_3'
  | 'crop_geisha_stage_3_0'
  | 'crop_geisha_stage_3_1'
  | 'crop_geisha_stage_3_2'
  | 'boulder'
  | 'boulder_0'
  | 'boulder_1'
  | 'boulder_2'
  | 'weed'
  | 'weed_0'
  | 'weed_1'
  | 'weed_2'
  | 'log'
  | 'log_0'
  | 'log_1'
  | 'log_2'
  | 'cabin'
  | 'cabin_base'
  | 'cabin_roof'
  | 'roaster'
  | 'drying_rack'
  | 'drying_rack_empty'
  | 'drying_rack_drying'
  | 'drying_rack_drying_bourbon'
  | 'drying_rack_drying_geisha'
  | 'drying_rack_ready'
  | 'drying_shed_empty'
  | 'drying_shed_drying'
  | 'drying_shed_drying_bourbon'
  | 'drying_shed_drying_geisha'
  | 'drying_shed_ready'
  | 'drying_shed_base_empty'
  | 'drying_shed_base_drying'
  | 'drying_shed_base_drying_bourbon'
  | 'drying_shed_base_drying_geisha'
  | 'drying_shed_base_ready'
  | 'drying_shed_roof'
  | 'ready_badge'
  | 'terrace_wall'
  | 'terrace_wall_0'
  | 'terrace_wall_1'
  | 'terrace_wall_2'
  | 'terrace_stairs'
  | 'bridge'
  | 'fence'
  | 'signpost'
  | 'pine_tree'
  | 'pine_tree_trunk'
  | 'pine_tree_canopy'
  | 'pine_tree_canopy_0'
  | 'pine_tree_canopy_1'
  | 'pine_tree_canopy_2'
  | 'canopy_tree'
  | 'canopy_tree_trunk'
  | 'canopy_tree_canopy'
  | 'canopy_tree_canopy_0'
  | 'canopy_tree_canopy_1'
  | 'canopy_tree_canopy_2'
  | 'bush'
  | 'bush_0'
  | 'bush_1'
  | 'bush_2'
  | 'shadow_ellipse'
  | 'glow_warm'
  | 'paper_grain'
  | 'storage_chest'
  | 'stone_path'
  | 'stone_path_0'
  | 'stone_path_1'
  | 'stone_path_2'
  | 'particle_water'
  | 'particle_dirt'
  | 'particle_sparkle'
  | 'particle_smoke'
  | 'particle_speed'
  | 'particle_leaf';

export type SpriteRegistry = Record<SpriteKey, Texture>;

const REGISTRY_WASH_LIBS = new WeakMap<SpriteRegistry, SurfaceWashLibrary>();

/**
 * Selects one of 3 deterministic baked prop variants from (tx, ty) tile coordinates
 * with zero per-tile state bloat.
 */
export function getVariantTexture(
  registry: SpriteRegistry,
  baseKey: VariantSpriteBase,
  tx: number,
  ty: number,
  salt = 17
): Texture {
  const idx = tileHash(tx, ty, salt) % 3;
  const variantKey = `${baseKey}_${idx}` as SpriteKey;
  return registry[variantKey] ?? registry[baseKey];
}

const INK = PALETTE.espressoInk;

/**
 * Tier 1 Stroke (Outer Silhouettes):
 * Bold dark espresso-brown (#2B1B17) strictly on outer entity boundaries
 * so characters, crops, buildings, and interactive props pop cleanly off the meadow.
 */
const tier1Stroke = (width = STROKE_OUTER * 1.15) => ({
  width,
  color: INK,
  join: 'round' as const,
  cap: 'round' as const,
});

/**
 * Tier 2 Stroke (Interior Details):
 * Half-weight stroke colored as a darker shade of its own local fill (never #2B1B17)
 * so bricks, wood slats, roof shingles, and clothing seams recede harmoniously.
 */
const tier2Stroke = (color: number, width = STROKE_INNER * 1.15) => ({
  width,
  color,
  join: 'round' as const,
  cap: 'round' as const,
});

/**
 * Bakes a Graphics object at true 2x HiDPI resolution (e.g., 128px per 64px logical tile;
 * 128x256 for 1x2 Farmer sprites). Displayed at WORLD_SPRITE_SCALE (0.5) in World Space
 * so Ligne Claire ink outlines stay razor-sharp up to 2.0x camera zoom.
 */
function bakeHiDPI(renderer: Renderer, g: Graphics, logicalW: number, logicalH: number): Texture {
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

/**
 * Seamless 256x256 procedural cold-press watercolor paper-grain texture generated once at boot.
 * Composited full-screen at 4-5% opacity (multiply) to remove sterile vector sheen across all assets.
 */
function createPaperGrainTexture(): Texture {
  const size = 256;
  if (typeof document === 'undefined') {
    return Texture.WHITE;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic LCG seeded for crisp tileable warm paper tooth
  let s = 0x51a7c3d1;
  const nextRand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n1 = nextRand();
      const n2 = nextRand();
      // Subtle woven horizontal/vertical tooth + organic paper pores
      const weave =
        Math.sin((x / size) * Math.PI * 32) * 0.14 + Math.cos((y / size) * Math.PI * 28) * 0.14;
      const centered = n1 + n2 - 1 + weave; // roughly [-1.2, +1.2]
      if (centered < 0) {
        // Warm espresso cold-press pore
        data[idx] = 43;
        data[idx + 1] = 27;
        data[idx + 2] = 23;
        data[idx + 3] = Math.min(255, Math.round(Math.abs(centered) * 195));
      } else {
        // Soft warm cotton paper highlight tooth
        data[idx] = 251;
        data[idx + 1] = 241;
        data[idx + 2] = 222;
        data[idx + 3] = Math.min(255, Math.round(centered * 165));
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Add subtle fine organic pulp fibers (wrapped across edges for seamless tiling)
  ctx.strokeStyle = 'rgba(92, 64, 46, 0.22)';
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 65; i++) {
    const fx = nextRand() * size;
    const fy = nextRand() * size;
    const len = 4 + nextRand() * 11;
    const ang = nextRand() * Math.PI * 2;
    const ex = fx + Math.cos(ang) * len;
    const ey = fy + Math.sin(ang) * len;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(fx + ox, fy + oy);
        ctx.lineTo(ex + ox, ey + oy);
        ctx.stroke();
      }
    }
  }

  const tex = Texture.from(canvas);
  tex.source.addressMode = 'repeat';
  return tex;
}

/**
 * Tightened soft elliptical ground contact shadow (darkened 0.24 center, silky radial falloff,
 * zero concentric banding) rendered in terrainLayer beneath Farmer, machines, trees, crops, and clutter.
 */
function createContactShadowTexture(): Texture {
  const w = 256;
  const h = 128;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  ctx.save();
  ctx.scale(HIDPI_SPRITE_SCALE, HIDPI_SPRITE_SCALE);
  ctx.translate(64, 32);
  ctx.scale(1, 22 / 56);
  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
  grad.addColorStop(0, 'rgba(43, 27, 23, 0.32)');
  grad.addColorStop(0.5, 'rgba(43, 27, 23, 0.19)');
  grad.addColorStop(0.82, 'rgba(43, 27, 23, 0.06)');
  grad.addColorStop(1, 'rgba(43, 27, 23, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return Texture.from(canvas);
}

/**
 * Silky warm hearth light halo (true radial gradient, zero banding) for dusk additive glow
 * over the Cabin window & active Drum Roaster.
 */
function createWarmGlowTexture(): Texture {
  const size = 256;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 4, r, r, r);
  grad.addColorStop(0, 'rgba(255, 242, 194, 0.52)');
  grad.addColorStop(0.28, 'rgba(255, 214, 130, 0.30)');
  grad.addColorStop(0.6, 'rgba(255, 174, 72, 0.12)');
  grad.addColorStop(1, 'rgba(255, 152, 48, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

/**
 * Chibi Farmer (1x2 tile logical frame: 64x128 baked at 128x256 2x HiDPI; 96x128 for extended tool poses).
 * Two-Tier Line-Weight Rule:
 * - Tier 1 bold espresso (#2B1B17) strictly on outer silhouette, eyes, and smile.
 * - Tier 2 half-weight darker fill tones for knit beanie ribs, apron pocket, strap seams, and clothing creases.
 * Ground contact shadow is rendered separately in terrainLayer for strict depth separation.
 */
function drawFarmer(
  g: Graphics,
  pose: 'idle' | 'walk_a' | 'walk_b' | 'water' | 'hoe',
  logicalW: number
): void {
  const cx = logicalW * 0.5;
  const footY = 123;
  const oy = 41; // places head/body cleanly in lower ~83px of 128px logical 1x2 frame

  // Back flowing brown hair behind shoulders (Tier 1 outer silhouette)
  const hairSway = pose === 'walk_a' ? -2 : pose === 'walk_b' ? 2 : pose === 'hoe' ? -3 : 0;
  g.roundRect(cx - 21 + hairSway * 0.5, oy + 34, 42, 30, 14)
    .fill(0x5c3a29)
    .stroke(tier1Stroke(2.5));

  // Boots (Tier 1 outer silhouette + Tier 2 subtle sole crease)
  if (pose === 'walk_a') {
    g.roundRect(cx - 14, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.3));
    g.roundRect(cx + 3, footY - 15, 13, 12, 5).fill(0x5c3a26).stroke(tier1Stroke(2.3));
  } else if (pose === 'walk_b') {
    g.roundRect(cx - 15, footY - 15, 13, 12, 5).fill(0x5c3a26).stroke(tier1Stroke(2.3));
    g.roundRect(cx + 3, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.3));
  } else if (pose === 'hoe') {
    g.roundRect(cx - 16, footY - 12, 12, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.3));
    g.roundRect(cx + 4, footY - 12, 12, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.3));
  } else {
    g.roundRect(cx - 13, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.3));
    g.roundRect(cx + 2, footY - 12, 11, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.3));
  }

  // Cream pants peek (Tier 2 inner seam)
  g.rect(cx - 11, footY - 16, 22, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.2));

  // Sleeves & hands (Tier 1 outer silhouette)
  if (pose === 'idle') {
    g.roundRect(cx - 23, oy + 49, 10, 18, 5).fill(0xf7ead3).stroke(tier1Stroke(2.3));
    g.circle(cx - 18, oy + 68, 4.2).fill(0xfce0c5).stroke(tier1Stroke(2.1));
    g.roundRect(cx + 13, oy + 49, 10, 18, 5).fill(0xf7ead3).stroke(tier1Stroke(2.3));
    g.circle(cx + 18, oy + 68, 4.2).fill(0xfce0c5).stroke(tier1Stroke(2.1));
  } else if (pose === 'walk_a' || pose === 'walk_b') {
    const dir = pose === 'walk_a' ? 1 : -1;
    g.moveTo(cx - 16, oy + 51)
      .lineTo(cx - 24, oy + 62 + dir * 3)
      .lineTo(cx - 17, oy + 66 + dir * 3)
      .lineTo(cx - 11, oy + 56)
      .closePath()
      .fill(0xf7ead3)
      .stroke(tier1Stroke(2.3));
    g.circle(cx - 21, oy + 65 + dir * 3, 4.2).fill(0xfce0c5).stroke(tier1Stroke(2.1));

    g.moveTo(cx + 16, oy + 51)
      .lineTo(cx + 24, oy + 62 - dir * 3)
      .lineTo(cx + 17, oy + 66 - dir * 3)
      .lineTo(cx + 11, oy + 56)
      .closePath()
      .fill(0xf7ead3)
      .stroke(tier1Stroke(2.3));
    g.circle(cx + 21, oy + 65 - dir * 3, 4.2).fill(0xfce0c5).stroke(tier1Stroke(2.1));
  } else {
    g.roundRect(cx - 20, oy + 49, 11, 16, 5).fill(0xf7ead3).stroke(tier1Stroke(2.3));
    g.roundRect(cx + 9, oy + 49, 11, 16, 5).fill(0xf7ead3).stroke(tier1Stroke(2.3));
  }

  // Torso cream sweater base (Tier 1 outer boundary)
  g.roundRect(cx - 15, oy + 48, 30, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.3));

  // Terracotta apron body (Tier 1 outer + Tier 2 interior straps & stitched pocket!)
  g.roundRect(cx - 14, oy + 53, 28, 21, 6).fill(PALETTE.terracotta).stroke(tier1Stroke(2.3));
  g.roundRect(cx - 12, oy + 67, 24, 5, 3).fill(PALETTE.terracottaDark);
  g.rect(cx + 8, oy + 55, 4, 15).fill({ color: PALETTE.terracottaDark, alpha: 0.45 });

  // Tier 2 interior apron straps, buttons & stitched pocket (darker terracotta, half stroke width)
  g.rect(cx - 10, oy + 48, 4.5, 9)
    .fill(PALETTE.terracotta)
    .stroke(tier2Stroke(0x883015, 1.25));
  g.rect(cx + 5.5, oy + 48, 4.5, 9)
    .fill(PALETTE.terracotta)
    .stroke(tier2Stroke(0x883015, 1.25));
  g.circle(cx - 7.8, oy + 55, 1.2).fill(0x7c2b12);
  g.circle(cx + 7.8, oy + 55, 1.2).fill(0x7c2b12);
  g.roundRect(cx - 7, oy + 60, 14, 9, 4)
    .fill(0xd05b36)
    .stroke(tier2Stroke(0x883015, 1.15));
  g.moveTo(cx, oy + 61)
    .lineTo(cx, oy + 68)
    .stroke(tier2Stroke(0x9b3a1b, 0.9));

  const headX = pose === 'hoe' ? cx + 1 : cx;
  const headY = oy + (pose === 'hoe' ? 37 : 36);

  // Ears (Tier 1 outer)
  g.circle(headX - 16, headY + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2.1));
  g.circle(headX + 16, headY + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2.1));

  // Chibi pill face (Tier 1 outer)
  g.roundRect(headX - 15.5, headY - 11, 31, 24, 11).fill(0xfce0c5).stroke(tier1Stroke(2.4));

  // Rosy cheeks
  g.ellipse(headX - 9.5, headY + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
  g.ellipse(headX + 9.5, headY + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });

  // Dot eyes + sparkles
  g.ellipse(headX - 6.2, headY + 2.5, 2.1, 2.8).fill(INK);
  g.ellipse(headX + 6.2, headY + 2.5, 2.1, 2.8).fill(INK);
  g.circle(headX - 6.8, headY + 1.4, 0.75).fill(0xffffff);
  g.circle(headX + 5.6, headY + 1.4, 0.75).fill(0xffffff);

  if (pose === 'hoe') {
    g.moveTo(headX - 9.5, headY - 2.2)
      .lineTo(headX - 3.8, headY - 0.5)
      .stroke(tier1Stroke(1.8));
    g.moveTo(headX + 9.5, headY - 2.2)
      .lineTo(headX + 3.8, headY - 0.5)
      .stroke(tier1Stroke(1.8));
  }

  // Smile
  g.moveTo(headX - 3.2, headY + 6.2)
    .quadraticCurveTo(headX, headY + 9.5, headX + 3.2, headY + 6.2)
    .stroke(tier1Stroke(1.7));

  // Chestnut bangs (Tier 1 silhouette + Tier 2 soft hair notch)
  g.moveTo(headX - 16, headY - 1)
    .quadraticCurveTo(headX - 6, headY - 2, headX, headY - 9)
    .quadraticCurveTo(headX + 6, headY - 2, headX + 16, headY - 1)
    .lineTo(headX + 16, headY - 12)
    .lineTo(headX - 16, headY - 12)
    .closePath()
    .fill(0x5c3a29)
    .stroke(tier2Stroke(0x3a2217, 1.4));

  // Cream knit pom-pom beanie (Tier 1 outer silhouette, Tier 2 knit ribs & cuff seam)
  g.circle(headX, headY - 27, 5.8).fill(0xfbf1de).stroke(tier1Stroke(2.3));
  g.moveTo(headX - 17, headY - 11)
    .bezierCurveTo(headX - 17, headY - 26, headX + 17, headY - 26, headX + 17, headY - 11)
    .closePath()
    .fill(0xfbf1de)
    .stroke(tier1Stroke(2.4));
  // Warm top-left highlight arc
  g.moveTo(headX - 12, headY - 15)
    .quadraticCurveTo(headX - 10, headY - 22, headX - 2, headY - 22)
    .stroke({ width: 2, color: 0xffffff, alpha: 0.72, cap: 'round' });
  // Tier 2 knit ribs (warm muted tan, half width)
  g.moveTo(headX - 8, headY - 21)
    .quadraticCurveTo(headX - 10, headY - 16, headX - 10, headY - 11)
    .stroke(tier2Stroke(0xcbb698, 1.15));
  g.moveTo(headX, headY - 22)
    .lineTo(headX, headY - 11)
    .stroke(tier2Stroke(0xcbb698, 1.15));
  g.moveTo(headX + 8, headY - 21)
    .quadraticCurveTo(headX + 10, headY - 16, headX + 10, headY - 11)
    .stroke(tier2Stroke(0xcbb698, 1.15));
  // Beanie brim cuff (Tier 1 outer, Tier 2 top crease)
  g.roundRect(headX - 18.5, headY - 13, 37, 7.5, 4).fill(0xf2e3c6).stroke(tier1Stroke(2.3));
  g.moveTo(headX - 14, headY - 9.2)
    .lineTo(headX + 14, headY - 9.2)
    .stroke(tier2Stroke(0xcbb698, 1.0));

  if (pose === 'water') {
    const canX = cx + 6;
    const canY = oy + 63;
    g.circle(canX - 4, canY - 3, 7).stroke(tier1Stroke(2.2));
    g.moveTo(canX + 6, canY + 2)
      .lineTo(canX + 20, canY - 4)
      .lineTo(canX + 21, canY)
      .lineTo(canX + 7, canY + 7)
      .closePath()
      .fill(PALETTE.terracotta)
      .stroke(tier1Stroke(2.1));
    g.ellipse(canX + 21, canY - 2, 2.8, 4.5).fill(0x9e3c1e).stroke(tier1Stroke(1.9));
    g.roundRect(canX - 9, canY - 6, 17, 15, 5).fill(PALETTE.terracotta).stroke(tier1Stroke(2.2));
    g.ellipse(canX - 1, canY - 5, 5.5, 2.5).fill(0x822e15).stroke(tier2Stroke(0x63200d, 1.1));
    g.circle(canX - 8, canY - 4, 4).fill(0xfce0c5).stroke(tier1Stroke(2));
    g.circle(canX + 5, canY - 6, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2));
    g.ellipse(canX + 27, canY + 3, 2, 3.4)
      .fill(PALETTE.waterLight)
      .stroke(tier2Stroke(PALETTE.waterDeep, 1.1));
    g.ellipse(canX + 31, canY + 9, 2, 3.4)
      .fill(PALETTE.waterMid)
      .stroke(tier2Stroke(PALETTE.waterDeep, 1.1));
    g.ellipse(canX + 25, canY + 12, 1.8, 3)
      .fill(PALETTE.waterLight)
      .stroke(tier2Stroke(PALETTE.waterDeep, 1.1));
  }

  if (pose === 'hoe') {
    g.moveTo(cx - 18, oy + 53)
      .lineTo(cx + 27, oy + 70)
      .stroke({ width: 6, color: INK, cap: 'round' });
    g.moveTo(cx - 18, oy + 53)
      .lineTo(cx + 27, oy + 70)
      .stroke({ width: 3.4, color: PALETTE.woodMid, cap: 'round' });
    g.poly([cx + 22, oy + 68, cx + 31, oy + 69, cx + 27, oy + 83, cx + 17, oy + 80], true)
      .fill(0x7c848c)
      .stroke(tier1Stroke(2.2));
    g.poly([cx + 23, oy + 70, cx + 29, oy + 71, cx + 26, oy + 78, cx + 20, oy + 76], true).fill(
      0x9ea7b0
    );
    g.circle(cx - 1, oy + 59, 4.2).fill(0xfce0c5).stroke(tier1Stroke(2));
    g.circle(cx + 12, oy + 64, 4.2).fill(0xfce0c5).stroke(tier1Stroke(2));
  }
}

// ── Multi-Part Directional Farmer Rig Textures (2x HiDPI, Two-Tier Strokes) ──

function drawFarmerBootPart(g: Graphics, view: 'front' | 'side'): void {
  if (view === 'front') {
    // Logical 20x18, ground baseline y = 16
    g.roundRect(4, 3, 12, 13, 5).fill(0x6e4730).stroke(tier1Stroke(2.2));
    g.moveTo(6, 12.2).lineTo(14, 12.2).stroke(tier2Stroke(0x472c1c, 1.1));
    g.moveTo(7, 6.2).quadraticCurveTo(9, 4.8, 12, 5.2).stroke({ width: 1.4, color: 0x9c6e4e, alpha: 0.75, cap: 'round' });
    return;
  }
  // Logical 22x18, profile boot facing right, ground baseline y = 16
  g.moveTo(5, 3)
    .lineTo(13, 3)
    .lineTo(13, 7.5)
    .quadraticCurveTo(19, 8.2, 19, 13)
    .quadraticCurveTo(19, 16, 15.5, 16)
    .lineTo(5.5, 16)
    .quadraticCurveTo(3.5, 16, 3.5, 13)
    .lineTo(3.5, 5.5)
    .quadraticCurveTo(3.5, 3, 5, 3)
    .closePath()
    .fill(0x6e4730)
    .stroke(tier1Stroke(2.2));
  // Subtle heel/sole seam (Tier 2)
  g.moveTo(5.5, 12.6).lineTo(17.2, 12.6).stroke(tier2Stroke(0x472c1c, 1.1));
  g.moveTo(11, 7.2).quadraticCurveTo(13.8, 7.8, 15.4, 9.6).stroke(tier2Stroke(0x472c1c, 1.0));
  g.moveTo(6, 5.5).lineTo(10.5, 5.5).stroke({ width: 1.3, color: 0x9c6e4e, alpha: 0.7, cap: 'round' });
}

function drawFarmerArmPart(g: Graphics, view: 'front' | 'side'): void {
  // Logical 16x26, shoulder pivot near (8, 6)
  if (view === 'front') {
    g.roundRect(3, 2, 10, 17, 5).fill(0xf7ead3).stroke(tier1Stroke(2.2));
    g.moveTo(4.5, 15).lineTo(11.5, 15).stroke(tier2Stroke(0xc8b391, 1.05));
    g.circle(8, 20.5, 4.1).fill(0xfce0c5).stroke(tier1Stroke(2.0));
    return;
  }
  // Side sleeve angled softly downward-right
  g.roundRect(3.2, 2, 9.6, 17, 4.8).fill(0xf7ead3).stroke(tier1Stroke(2.2));
  g.moveTo(4.6, 15).lineTo(11.4, 15).stroke(tier2Stroke(0xc8b391, 1.05));
  g.circle(8.2, 20.5, 4.0).fill(0xfce0c5).stroke(tier1Stroke(2.0));
}

function drawFarmerTorsoPart(g: Graphics, view: 'down' | 'up' | 'side'): void {
  // Logical 48x38, cx = 24, bottom hem sits near y = 34
  const cx = 24;
  if (view === 'down') {
    // Flowing brown hair peeking softly behind shoulders
    g.roundRect(cx - 20, 0, 40, 22, 11).fill(0x5c3a29).stroke(tier1Stroke(2.3));
    // Cream pants peek under apron hem
    g.rect(cx - 10, 29, 20, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.1));
    // Sweater base
    g.roundRect(cx - 15, 7, 30, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.3));
    // Terracotta apron body
    g.roundRect(cx - 14, 12, 28, 21, 6).fill(PALETTE.terracotta).stroke(tier1Stroke(2.3));
    g.roundRect(cx - 12, 26, 24, 5, 3).fill(PALETTE.terracottaDark);
    g.rect(cx + 8, 14, 4, 15).fill({ color: PALETTE.terracottaDark, alpha: 0.42 });
    // Tier 2 straps, buttons & stitched pocket
    g.rect(cx - 10, 7, 4.5, 9).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.2));
    g.rect(cx + 5.5, 7, 4.5, 9).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.2));
    g.circle(cx - 7.8, 14, 1.2).fill(0x7c2b12);
    g.circle(cx + 7.8, 14, 1.2).fill(0x7c2b12);
    g.roundRect(cx - 7, 19, 14, 9, 4).fill(0xd05b36).stroke(tier2Stroke(0x883015, 1.1));
    g.moveTo(cx, 20).lineTo(cx, 27).stroke(tier2Stroke(0x9b3a1b, 0.9));
    return;
  }

  if (view === 'up') {
    // Cream pants peek
    g.rect(cx - 10, 29, 20, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.1));
    // Back of cream sweater
    g.roundRect(cx - 15, 7, 30, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.3));
    // Terracotta apron back skirt & cross straps
    g.roundRect(cx - 14, 16, 28, 17, 6).fill(PALETTE.terracotta).stroke(tier1Stroke(2.3));
    g.roundRect(cx - 12, 26, 24, 5, 3).fill(PALETTE.terracottaDark);
    g.moveTo(cx - 8, 8).lineTo(cx + 7, 20).stroke(tier2Stroke(0x883015, 3.2));
    g.moveTo(cx + 8, 8).lineTo(cx - 7, 20).stroke(tier2Stroke(0x883015, 3.2));
    // Tied waist bow detail (Tier 2)
    g.roundRect(cx - 5, 18, 10, 4, 2).fill(0xc4512d).stroke(tier2Stroke(0x883015, 1.0));
    // Cozy canvas seed-satchel backpack on back
    g.roundRect(cx - 11.5, 9, 23, 18, 6).fill(0xb98c58).stroke(tier1Stroke(2.2));
    g.roundRect(cx - 10.5, 9, 21, 9, 5).fill(0x9e6e3e).stroke(tier2Stroke(0x6e4722, 1.15));
    // Stitched leather flap straps & brass buckle
    g.rect(cx - 6.5, 12, 3, 11).fill(0x6e4730).stroke(tier2Stroke(0x4a2c1a, 0.9));
    g.rect(cx + 3.5, 12, 3, 11).fill(0x6e4730).stroke(tier2Stroke(0x4a2c1a, 0.9));
    g.roundRect(cx - 2.2, 16.5, 4.4, 3.6, 1).fill(0xe8b931).stroke(tier2Stroke(0x8a6412, 0.85));
    return;
  }

  // Side profile facing right
  // Flowing brown hair sweeping behind back-left shoulder
  g.roundRect(cx - 18, 1, 22, 20, 9).fill(0x5c3a29).stroke(tier1Stroke(2.2));
  // Compact backpack resting on left (back) side
  g.roundRect(cx - 18.5, 10, 12, 17, 5).fill(0xb98c58).stroke(tier1Stroke(2.2));
  g.roundRect(cx - 18, 10, 11, 7.5, 4).fill(0x9e6e3e).stroke(tier2Stroke(0x6e4722, 1.05));
  g.rect(cx - 14.2, 14.5, 3, 6).fill(0x6e4730).stroke(tier2Stroke(0x4a2c1a, 0.85));
  // Cream pants peek
  g.rect(cx - 8, 29, 17, 6).fill(0xf3e4ca).stroke(tier2Stroke(0xbda98a, 1.1));
  // Side sweater body
  g.roundRect(cx - 11, 7, 23, 23, 8).fill(0xf7ead3).stroke(tier1Stroke(2.3));
  // Terracotta apron wrapping right (front) side
  g.roundRect(cx - 3, 12, 16, 21, 5.5).fill(PALETTE.terracotta).stroke(tier1Stroke(2.3));
  g.roundRect(cx - 2, 26, 14, 5, 2.5).fill(PALETTE.terracottaDark);
  // Side apron strap & tie (Tier 2)
  g.rect(cx + 2, 7, 4.5, 8.5).fill(PALETTE.terracotta).stroke(tier2Stroke(0x883015, 1.15));
  g.moveTo(cx - 10, 19).lineTo(cx + 1, 19).stroke(tier2Stroke(0x883015, 2.0));
  g.circle(cx + 4.2, 14.2, 1.15).fill(0x7c2b12);
  g.roundRect(cx + 3, 19, 8.5, 7.5, 3).fill(0xd05b36).stroke(tier2Stroke(0x883015, 1.0));
}

function drawFarmerHeadPart(g: Graphics, view: 'down' | 'up' | 'side'): void {
  // Logical 44x34, cx = 22, chin sits cleanly near y = 30
  const cx = 22;
  const cy = 18;

  if (view === 'down') {
    g.circle(cx - 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2.1));
    g.circle(cx + 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 15.5, cy - 11, 31, 24, 11).fill(0xfce0c5).stroke(tier1Stroke(2.4));
    g.ellipse(cx - 9.5, cy + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
    g.ellipse(cx + 9.5, cy + 6.5, 3.8, 2.4).fill({ color: 0xef9c8c, alpha: 0.78 });
    g.ellipse(cx - 6.2, cy + 2.5, 2.1, 2.8).fill(INK);
    g.ellipse(cx + 6.2, cy + 2.5, 2.1, 2.8).fill(INK);
    g.circle(cx - 6.8, cy + 1.4, 0.75).fill(0xffffff);
    g.circle(cx + 5.6, cy + 1.4, 0.75).fill(0xffffff);
    g.moveTo(cx - 3.2, cy + 6.2)
      .quadraticCurveTo(cx, cy + 9.5, cx + 3.2, cy + 6.2)
      .stroke(tier1Stroke(1.7));
    // Chestnut bangs
    g.moveTo(cx - 16, cy - 1)
      .quadraticCurveTo(cx - 6, cy - 2, cx, cy - 9)
      .quadraticCurveTo(cx + 6, cy - 2, cx + 16, cy - 1)
      .lineTo(cx + 16, cy - 12)
      .lineTo(cx - 16, cy - 12)
      .closePath()
      .fill(0x5c3a29)
      .stroke(tier2Stroke(0x3a2217, 1.4));
    return;
  }

  if (view === 'up') {
    // Back of head: ears + full chestnut hair covering back (zero face features!)
    g.circle(cx - 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2.1));
    g.circle(cx + 16, cy + 4, 3.8).fill(0xfce0c5).stroke(tier1Stroke(2.1));
    g.roundRect(cx - 17, cy - 12, 34, 28, 12).fill(0x5c3a29).stroke(tier1Stroke(2.4));
    // Tier 2 subtle layered back-hair strands & soft crown sheen
    g.moveTo(cx - 8, cy - 5).quadraticCurveTo(cx - 10, cy + 6, cx - 7, cy + 14).stroke(tier2Stroke(0x3c2317, 1.2));
    g.moveTo(cx, cy - 6).quadraticCurveTo(cx + 1, cy + 6, cx, cy + 14).stroke(tier2Stroke(0x3c2317, 1.2));
    g.moveTo(cx + 8, cy - 5).quadraticCurveTo(cx + 10, cy + 6, cx + 7, cy + 14).stroke(tier2Stroke(0x3c2317, 1.2));
    g.moveTo(cx - 10, cy - 5).quadraticCurveTo(cx, cy - 8, cx + 10, cy - 5).stroke({ width: 1.8, color: 0x7a503a, alpha: 0.55, cap: 'round' });
    return;
  }

  // Side profile facing right
  g.roundRect(cx - 14.5, cy - 11, 29, 24, 11).fill(0xfce0c5).stroke(tier1Stroke(2.4));
  // Subtle profile nose nub on right
  g.circle(cx + 14.4, cy + 3.2, 2.2).fill(0xfce0c5).stroke(tier1Stroke(1.9));
  // Cover inner nose line seamlessly with face fill
  g.rect(cx + 11.2, cy + 0.8, 3.4, 4.8).fill(0xfce0c5);
  // Rosy cheek on right
  g.ellipse(cx + 7.2, cy + 6.5, 3.6, 2.2).fill({ color: 0xef9c8c, alpha: 0.78 });
  // Single expressive eye facing right + sparkle
  g.ellipse(cx + 8.8, cy + 2.2, 2.0, 2.8).fill(INK);
  g.circle(cx + 9.2, cy + 1.1, 0.75).fill(0xffffff);
  // Small side smile
  g.moveTo(cx + 9.2, cy + 7.2)
    .quadraticCurveTo(cx + 11.8, cy + 9.2, cx + 13.4, cy + 6.6)
    .stroke(tier1Stroke(1.6));
  // Swept chestnut side hair covering back-left half of head (soft rounded bottom edge)
  g.moveTo(cx - 14.5, cy + 12.5)
    .quadraticCurveTo(cx - 16.8, cy + 10.5, cx - 16.5, cy - 3.5)
    .quadraticCurveTo(cx - 14, cy - 12.5, cx + 4, cy - 12.5)
    .lineTo(cx + 14.5, cy - 9)
    .lineTo(cx + 13, cy - 3.5)
    .quadraticCurveTo(cx + 5, cy - 5, cx + 1, cy - 1)
    .quadraticCurveTo(cx - 2, cy + 6.5, cx - 4.2, cy + 12.5)
    .quadraticCurveTo(cx - 9.5, cy + 14.5, cx - 14.5, cy + 12.5)
    .closePath()
    .fill(0x5c3a29)
    .stroke(tier2Stroke(0x3a2217, 1.3));
  // Visible ear peeking gently on the side
  g.circle(cx - 2.2, cy + 4.4, 3.5).fill(0xfce0c5).stroke(tier1Stroke(2.0));
  g.moveTo(cx - 3.1, cy + 3.4).quadraticCurveTo(cx - 1.6, cy + 4.4, cx - 2.6, cy + 5.7).stroke(tier2Stroke(0xd4a482, 0.95));
}

function drawFarmerHatPart(g: Graphics, view: 'down' | 'up' | 'side'): void {
  // Logical 46x32, cx = 23, cuff bottom near y = 29
  const cx = 23;
  const brimY = 22;

  if (view === 'side') {
    // Pom-pom tilted cozily toward the back-left
    g.circle(cx - 6, 7.5, 5.8).fill(0xfbf1de).stroke(tier1Stroke(2.3));
    g.moveTo(cx - 17, brimY + 2)
      .bezierCurveTo(cx - 18, 7, cx + 15, 7, cx + 16, brimY + 1)
      .closePath()
      .fill(0xfbf1de)
      .stroke(tier1Stroke(2.4));
    g.moveTo(cx - 11, brimY - 1)
      .quadraticCurveTo(cx - 10, 12, cx - 2, 11.5)
      .stroke({ width: 1.9, color: 0xffffff, alpha: 0.72, cap: 'round' });
    // Tier 2 knit ribs
    g.moveTo(cx - 7, 12).quadraticCurveTo(cx - 9, 17, cx - 9, brimY).stroke(tier2Stroke(0xcbb698, 1.15));
    g.moveTo(cx + 1, 11).quadraticCurveTo(cx + 2, 16.5, cx + 2, brimY).stroke(tier2Stroke(0xcbb698, 1.15));
    g.moveTo(cx + 9, 13).quadraticCurveTo(cx + 11, 17.5, cx + 11, brimY).stroke(tier2Stroke(0xcbb698, 1.15));
    // Brim cuff slightly tilted downward at forehead (right)
    g.roundRect(cx - 18, brimY - 1.5, 36, 7.5, 4).fill(0xf2e3c6).stroke(tier1Stroke(2.3));
    g.moveTo(cx - 13, brimY + 2.2).lineTo(cx + 13, brimY + 2.2).stroke(tier2Stroke(0xcbb698, 1.0));
    return;
  }

  // Front (`down`) & back (`up`) share clean silhouette with slight back-cuff differentiation
  g.circle(cx, 7, 5.8).fill(0xfbf1de).stroke(tier1Stroke(2.3));
  g.moveTo(cx - 17, brimY + 2)
    .bezierCurveTo(cx - 17, 7, cx + 17, 7, cx + 17, brimY + 2)
    .closePath()
    .fill(0xfbf1de)
    .stroke(tier1Stroke(2.4));
  g.moveTo(cx - 12, brimY - 2)
    .quadraticCurveTo(cx - 10, 11, cx - 2, 11)
    .stroke({ width: 2, color: 0xffffff, alpha: 0.72, cap: 'round' });
  g.moveTo(cx - 8, 12).quadraticCurveTo(cx - 10, 17, cx - 10, brimY).stroke(tier2Stroke(0xcbb698, 1.15));
  g.moveTo(cx, 11).lineTo(cx, brimY).stroke(tier2Stroke(0xcbb698, 1.15));
  g.moveTo(cx + 8, 12).quadraticCurveTo(cx + 10, 17, cx + 10, brimY).stroke(tier2Stroke(0xcbb698, 1.15));
  g.roundRect(cx - 18.5, brimY - 1, 37, 7.5, 4).fill(0xf2e3c6).stroke(tier1Stroke(2.3));
  if (view === 'up') {
    // Cozy vertical knit stitch ticks along back cuff
    for (let ox = -12; ox <= 12; ox += 6) {
      g.moveTo(cx + ox, brimY + 0.5).lineTo(cx + ox, brimY + 5).stroke(tier2Stroke(0xcbb698, 0.95));
    }
  } else {
    g.moveTo(cx - 14, brimY + 2.8).lineTo(cx + 14, brimY + 2.8).stroke(tier2Stroke(0xcbb698, 1.0));
  }
}

/**
 * Tilled soil plot (64x64 logical -> 128x128 2x HiDPI).
 * Uses softened earthy border & Tier 2 furrow lines so soil sits grounded in the organic meadow.
 */
function drawSoilTile(g: Graphics, wet: boolean): void {
  const base = wet ? PALETTE.soilWet : PALETTE.soilDry;
  const ridge = wet ? PALETTE.soilWetDark : PALETTE.soilDryDark;
  const borderCol = wet ? 0x3f2617 : 0x6c482e;
  const hi = wet ? 0x7f563d : 0xb88964;

  // Soft outer dirt rim blend so tilled soil hugs the meadow organically
  g.roundRect(3, 3, 58, 58, 12).fill({ color: borderCol, alpha: 0.22 });
  g.roundRect(5, 5, 54, 54, 10).fill(base).stroke(tier2Stroke(borderCol, 1.8));

  // Tier 2 tilled furrow ridges
  for (const y of [16, 28, 40, 50]) {
    g.moveTo(11, y)
      .quadraticCurveTo(24, y - 2, 32, y)
      .quadraticCurveTo(44, y + 2, 53, y)
      .stroke(tier2Stroke(ridge, 1.6));
    g.moveTo(13, y - 2.6)
      .lineTo(26, y - 2.6)
      .stroke(tier2Stroke(hi, 1.1));
  }

  g.circle(15, 22, 1.6).fill(ridge);
  g.circle(47, 34, 1.8).fill(ridge);
  g.circle(21, 45, 1.5).fill(ridge);

  if (wet) {
    g.ellipse(32, 33, 16, 11).fill({ color: 0x4b3326, alpha: 0.68 });
    g.ellipse(31, 31, 13, 8.5).fill({ color: PALETTE.soilPuddle, alpha: 0.55 });
    g.ellipse(26, 28, 5, 2.3).fill({ color: 0xcbe8f5, alpha: 0.65 });
    g.circle(38, 35, 2).fill({ color: 0xcbe8f5, alpha: 0.5 });
  }
}

function drawLeaf(
  g: Graphics,
  cx: number,
  cy: number,
  angle: number,
  len: number,
  wid: number,
  color: number,
  outerTier = true,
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
    .stroke(outerTier ? tier1Stroke(1.9) : tier2Stroke(0x164430, 1.1));

  if (innerRibColor !== undefined) {
    g.moveTo(cx + cos * (len * 0.14), cy + sin * (len * 0.14))
      .lineTo(cx + cos * (len * 0.72), cy + sin * (len * 0.72))
      .stroke(tier2Stroke(innerRibColor, 0.85));
  }
}

function drawBlossom(g: Graphics, x: number, y: number, r: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    g.ellipse(x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65, r * 0.48, r * 0.32)
      .fill(PALETTE.blossomWhite)
      .stroke(tier2Stroke(0x8e7c64, 1.0));
  }
  g.circle(x, y, r * 0.34)
    .fill(PALETTE.blossomCenter)
    .stroke(tier2Stroke(0xa6791b, 0.9));
}

function drawCherryCluster(
  g: Graphics,
  x: number,
  y: number,
  varietal: 'arabica' | 'bourbon' | 'geisha' = 'arabica'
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
    g.circle(bx, by, 4.1).fill(fillCol).stroke(tier2Stroke(rimCol, 1.25));
    g.circle(bx - 1.2, by - 1.2, 1.45).fill(hiCol);
  }
}

/**
 * Coffee bushes (Stages 0–3, 84x90 logical -> 168x180 2x HiDPI).
 * Outer silhouette uses Tier 1 #2B1B17; interior leaf veins, blossom petals, and berry contours use Tier 2.
 */
function drawCropStage(
  g: Graphics,
  stage: 0 | 1 | 2 | 3,
  varietal: 'arabica' | 'bourbon' | 'geisha' = 'arabica'
): void {
  const cx = 42;
  const baseY = 82;

  if (stage === 0) {
    g.moveTo(cx, baseY)
      .quadraticCurveTo(cx - 1, baseY - 10, cx, baseY - 18)
      .stroke(tier1Stroke(2.4));
    drawLeaf(g, cx, baseY - 14, -2.55, 14, 5.5, 0x8cc654, true, 0x568730);
    drawLeaf(g, cx, baseY - 14, -0.55, 15, 5.8, 0x6ea842, true, 0x457326);
    return;
  }

  if (stage === 1) {
    g.rect(cx - 3, baseY - 16, 6, 16).fill(0x7c5438).stroke(tier1Stroke(2.1));

    const leaves: [number, number, number, number, number, number, boolean][] = [
      [cx + 4, baseY - 16, 0.35, 17, 6.8, 0x1d583d, true],
      [cx, baseY - 16, -0.45, 20, 7.5, 0x246743, true],
      [cx - 4, baseY - 18, 2.75, 17, 6.8, 0x3b844e, true],
      [cx, baseY - 16, -2.7, 20, 7.5, 0x459255, true],
      [cx, baseY - 22, -0.95, 22, 8, 0x377e4b, false],
      [cx, baseY - 22, -2.2, 23, 8.2, 0x5ca963, false],
      [cx, baseY - 24, -1.57, 23, 8.5, 0x6db96c, true],
    ];
    for (const [lx, ly, a, len, wid, col, outer] of leaves) {
      drawLeaf(g, lx, ly, a, len, wid, col, outer, 0x1c5436);
    }
    drawBlossom(g, cx, baseY - 26, 5.6);
    return;
  }

  // Stage 2 & Stage 3: Full perennial coffee shrub
  g.poly([cx - 5, baseY, cx - 3, baseY - 22, cx + 3, baseY - 22, cx + 5, baseY], true)
    .fill(0x7a4e32)
    .stroke(tier1Stroke(2.2));
  g.rect(cx + 0.5, baseY - 20, 3, 19).fill(0x5b3721);

  const crownLeaves: [number, number, number, number, number, number, boolean][] = [
    [cx + 12, baseY - 18, 0.25, 22, 8.5, 0x164a38, true],
    [cx + 14, baseY - 28, -0.32, 24, 8.8, 0x1c5d49, true],
    [cx + 9, baseY - 38, -0.92, 25, 9, 0x266f4d, true],
    [cx - 11, baseY - 18, 2.85, 21, 8.2, 0x2b754f, true],
    [cx - 14, baseY - 29, -2.85, 24, 8.8, 0x3f8f57, true],
    [cx - 9, baseY - 39, -2.2, 26, 9.2, 0x57a662, true],
    [cx, baseY - 42, -1.57, 28, 10.2, 0x67b56b, true],
    // Inner foliage cluster uses Tier 2 darker green lines so the bush reads as a cohesive volume
    [cx + 11, baseY - 26, -1.2, 19, 7.5, 0x348050, false],
    [cx - 11, baseY - 27, -1.95, 20, 8, 0x68b76c, false],
    [cx + 4, baseY - 23, -0.62, 18, 7.2, 0x459258, false],
    [cx - 4, baseY - 24, -2.48, 19, 7.4, 0x76c274, false],
  ];
  for (const [lx, ly, a, len, wid, col, outer] of crownLeaves) {
    drawLeaf(g, lx, ly, a, len, wid, col, outer, 0x174832);
  }

  if (stage === 2) {
    const blossoms: [number, number, number][] = [
      [cx - 15, baseY - 36, 5.2],
      [cx + 13, baseY - 38, 5.2],
      [cx, baseY - 50, 5.6],
      [cx - 7, baseY - 24, 4.8],
      [cx + 11, baseY - 24, 5.0],
      [cx + 1, baseY - 35, 5.4],
    ];
    for (const [bx, by, r] of blossoms) {
      drawBlossom(g, bx, by, r);
    }
  } else {
    const clusters: [number, number][] = [
      [cx - 15, baseY - 36],
      [cx + 14, baseY - 37],
      [cx, baseY - 50],
      [cx - 10, baseY - 24],
      [cx + 11, baseY - 23],
      [cx + 1, baseY - 34],
    ];
    for (const [bx, by] of clusters) {
      drawCherryCluster(g, bx, by, varietal);
    }
  }
}

/** Mossy Boulder (Tier 1 outer silhouette, Tier 2 moss seam & stone facet lines). */
function drawBoulder(g: Graphics): void {
  g.poly([10, 52, 13, 30, 26, 19, 44, 23, 52, 40, 48, 53], true)
    .fill(PALETTE.terraceStone)
    .stroke(tier1Stroke(2.4));
  // Bottom-right cel shadow crescent
  g.poly([14, 51, 24, 45, 40, 41, 49, 34, 51, 41, 47, 52], true).fill(PALETTE.terraceStoneDark);
  // Top-left warm highlight arc
  g.poly([14, 34, 17, 29, 27, 21, 40, 24, 31, 32, 20, 36], true).fill(0xd0cbc0);
  // Tier 2 subtle stone fissure
  g.moveTo(24, 37).lineTo(34, 41).lineTo(38, 47).stroke(tier2Stroke(0x636058, 1.1));
  // Sage moss cap with Tier 2 dark moss outline
  g.poly([22, 21, 34, 20, 43, 25, 38, 31, 27, 30, 20, 26], true)
    .fill(0x7c9c4e)
    .stroke(tier2Stroke(0x4c682b, 1.25));
  // Companion pebble (Tier 1 silhouette)
  g.poly([41, 54, 44, 44, 55, 45, 58, 53, 52, 56], true)
    .fill(PALETTE.terraceStoneLight)
    .stroke(tier1Stroke(2.2));
  g.poly([44, 54, 52, 50, 57, 52, 52, 55], true).fill(PALETTE.terraceStoneDark);
}

function drawWeed(g: Graphics): void {
  const cx = 32;
  const by = 52;
  const blades: [number, number, number, number, boolean][] = [
    [-2.75, 22, 6, 0x4f7d3a, true],
    [-2.25, 26, 7, 0x679d4b, true],
    [-1.65, 27, 7, 0x79b256, true],
    [-1.05, 25, 6.5, 0x5c8b43, true],
    [-0.45, 21, 6, 0x467034, true],
    [-1.95, 18, 5.5, 0x8bc263, false],
    [-1.25, 19, 5.5, 0x6ea34e, false],
  ];
  for (const [angle, len, wid, col, outer] of blades) {
    drawLeaf(g, cx, by - 3, angle, len, wid, col, outer);
  }
}

function drawFallenLog(g: Graphics): void {
  g.poly([36, 26, 44, 17, 49, 20, 42, 30], true).fill(PALETTE.woodMid).stroke(tier1Stroke(2.2));
  g.roundRect(10, 27, 52, 23, 10).fill(PALETTE.woodMid).stroke(tier1Stroke(2.4));
  // Warm top-left bark highlight strip
  g.roundRect(18, 29, 38, 5, 3).fill(PALETTE.woodLight);
  // Bottom-right cel shadow crescent
  g.roundRect(13, 41, 47, 7, 4).fill(PALETTE.woodDark);
  // Tier 2 bark grain lines
  g.moveTo(26, 35).lineTo(48, 35).stroke(tier2Stroke(0x633e21, 1.15));
  g.moveTo(31, 40).lineTo(54, 40).stroke(tier2Stroke(0x633e21, 1.15));
  // Cut end with Tier 1 rim & Tier 2 growth rings
  g.ellipse(17, 38.5, 8.5, 11.5).fill(0xdcb987).stroke(tier1Stroke(2.2));
  g.ellipse(17, 38.5, 5, 7).stroke(tier2Stroke(0x9b7248, 1.1));
  g.ellipse(17, 38.5, 2, 3).stroke(tier2Stroke(0x9b7248, 1.0));
}

/**
 * Shifts an RGB hex color subtly in brightness/warmth for deterministic stone wall variation.
 */
function shiftColorTone(hex: number, deltaR: number, deltaG: number, deltaB: number): number {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 0xff) + deltaR));
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 0xff) + deltaG));
  const b = Math.max(0, Math.min(255, (hex & 0xff) + deltaB));
  return (r << 16) | (g << 8) | b;
}

/**
 * 1x1 Stone Terrace Wall (64x64 logical -> 128x128 2x HiDPI) in 3 deterministic tonal variants.
 * Two-Tier Stroke Rule:
 * - Individual stone brick seams use Tier 2 dark stone-gray (#5E5A52, half weight) instead of
 *   heavy espresso #2B1B17 so wall textures recede naturally behind the Farmer.
 * - Outer bottom foundation & grass lip keep a softer cohesive contour.
 */
function drawTerraceWall(g: Graphics, variant: 0 | 1 | 2): void {
  // Base recessed mortar
  g.rect(0, 18, 64, 46).fill(0x5c5850);

  // Per-variant brightness & cool/warm shift so adjacent tiles never look tiled/cloned
  const shifts: Array<[number, number, number]> =
    variant === 0
      ? [
          [0, 0, 0],
          [-6, -4, 2],
          [6, 5, 2],
          [4, 2, 0],
          [-5, -5, -2],
          [5, 4, 1],
          [-4, -3, 2],
          [3, 3, 0],
          [-6, -6, -4],
        ]
      : variant === 1
        ? [
            [7, 6, 3],
            [-8, -6, 0],
            [2, 2, 1],
            [-5, -5, -2],
            [8, 6, 2],
            [-4, -2, 3],
            [5, 4, 2],
            [-7, -6, -2],
            [4, 3, 0],
          ]
        : [
            [-7, -6, 2],
            [6, 5, 1],
            [-4, -3, 0],
            [8, 6, 2],
            [-6, -5, 1],
            [3, 3, 2],
            [-5, -5, -2],
            [7, 5, 1],
            [-3, -2, 3],
          ];

  const stones: [number, number, number, number, number, number][] = [
    [1, 22, 21, 13, PALETTE.terraceStone, 0xbdb9af],
    [22, 22, 21, 14, PALETTE.terraceStoneLight, 0xd4d0c7],
    [43, 22, 20, 13, PALETTE.terraceStone, 0xbdb9af],
    [1, 36, 15, 13, PALETTE.terraceStoneLight, 0xcfcac0],
    [16, 36, 24, 13, PALETTE.terraceStone, 0xb8b4aa],
    [40, 36, 23, 13, PALETTE.terraceStoneDark, 0x9a968c],
    [1, 49, 23, 13, PALETTE.terraceStone, 0xb3afa5],
    [24, 49, 19, 13, PALETTE.terraceStoneDark, 0x969288],
    [43, 49, 20, 13, PALETTE.terraceStoneLight, 0xcac6bc],
  ];

  stones.forEach(([x, y, w, h, baseCol, baseHi], i) => {
    const [dr, dg, db] = shifts[i];
    const col = shiftColorTone(baseCol, dr, dg, db);
    const hi = shiftColorTone(baseHi, dr, dg, db);
    // Tier 2 muted stone-gray mortar outline (half width, NOT #2B1B17)
    g.roundRect(x, y, w, h, 5).fill(col).stroke(tier2Stroke(0x55514a, 1.25));
    g.roundRect(x + 3, y + 2.5, Math.max(4, w - 9), 3, 2).fill({ color: hi, alpha: 0.65 });
  });

  // Grounded contact shadow along bottom wall foot + subtle Tier 1 base edge
  g.rect(0, 59, 64, 5).fill({ color: INK, alpha: 0.24 });
  g.moveTo(0, 62.5).lineTo(64, 62.5).stroke(tier2Stroke(0x47433c, 1.4));

  // Drop shadow strip directly beneath grass overhang
  g.rect(0, 19, 64, 6).fill({ color: 0x3b2a1e, alpha: 0.36 });

  // Top overhanging sage grass lip blending seamlessly into upper terrace (#9FB36C)
  const grassCol = 0x9fb36c;
  g.moveTo(0, 18)
    .quadraticCurveTo(8, 24, 16, 19)
    .quadraticCurveTo(25, 25, 34, 19)
    .quadraticCurveTo(44, 24, 52, 19)
    .quadraticCurveTo(58, 23, 64, 18)
    .lineTo(64, 0)
    .lineTo(0, 0)
    .closePath()
    .fill(grassCol);
  g.moveTo(0, 18)
    .quadraticCurveTo(8, 24, 16, 19)
    .quadraticCurveTo(25, 25, 34, 19)
    .quadraticCurveTo(44, 24, 52, 19)
    .quadraticCurveTo(58, 23, 64, 18)
    .stroke(tier2Stroke(0x546932, 1.6));

  // Small grass sprigs overhanging top edge
  const sprigX1 = variant === 1 ? 18 : 14;
  const sprigX2 = variant === 2 ? 42 : 47;
  g.moveTo(sprigX1, 13)
    .lineTo(sprigX1 - 2, 7)
    .moveTo(sprigX1, 13)
    .lineTo(sprigX1 + 3, 8)
    .stroke(tier2Stroke(0x5b7537, 1.25));
  g.moveTo(sprigX2, 13)
    .lineTo(sprigX2 - 2, 8)
    .moveTo(sprigX2, 13)
    .lineTo(sprigX2 + 3, 9)
    .stroke(tier2Stroke(0x5b7537, 1.25));
}

/** Wooden Terrace Stairs (Tier 1 outer timber rails, Tier 2 tread & riser plank seams). */
function drawTerraceStairs(g: Graphics): void {
  g.rect(0, 0, 64, 64).fill(PALETTE.dirtPath);
  for (let i = 0; i < 4; i++) {
    const sy = i * 15 + 2;
    g.roundRect(2, sy, 60, 9, 2).fill(0xdab07e).stroke(tier2Stroke(0x734928, 1.2));
    g.rect(2, sy + 8, 60, 7).fill(PALETTE.woodDark).stroke(tier2Stroke(0x57351b, 1.1));
  }
  // Sturdy timber side rails (Tier 1 outer boundary)
  g.roundRect(1, 0, 7, 64, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(2.1));
  g.rect(2, 1, 5, 10).fill(0xe4c190);
  g.roundRect(56, 0, 7, 64, 2).fill(PALETTE.woodMid).stroke(tier1Stroke(2.1));
  g.rect(57, 1, 5, 10).fill(0xe4c190);
}

/** Wooden Footbridge (Tier 1 outer curb rails, Tier 2 deck plank seams). */
function drawBridge(g: Graphics): void {
  g.ellipse(64, 63, 58, 8).fill({ color: INK, alpha: 0.22 });
  // Deck planks with Tier 2 dark wood gaps (NOT heavy espresso)
  for (let i = 0; i < 9; i++) {
    const px = 4 + i * 13.3;
    const arch = Math.sin((i / 8) * Math.PI) * 5;
    g.roundRect(px, 12 - arch, 13.3, 46, 2)
      .fill(i % 2 === 0 ? 0xd9ad79 : PALETTE.woodLight)
      .stroke(tier2Stroke(0x754b2a, 1.15));
    g.rect(px + 1, 50 - arch, 11.3, 8).fill(PALETTE.woodDark);
  }
  // Top curb rail (Tier 1 outer silhouette)
  g.moveTo(4, 12)
    .quadraticCurveTo(64, 0, 124, 12)
    .lineTo(124, 18)
    .quadraticCurveTo(64, 6, 4, 18)
    .closePath()
    .fill(0xe5c291)
    .stroke(tier1Stroke(2.1));
  g.moveTo(4, 18)
    .quadraticCurveTo(64, 6, 124, 18)
    .lineTo(124, 23)
    .quadraticCurveTo(64, 11, 4, 23)
    .closePath()
    .fill(PALETTE.woodMid)
    .stroke(tier2Stroke(0x633e22, 1.2));
  // Front curb rail (Tier 1 bottom boundary)
  g.moveTo(4, 53)
    .quadraticCurveTo(64, 43, 124, 53)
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
}

/**
 * Farm Cabin LOWER BASE (entityLayer):
 * Walls, timber posts, front door, glowing window, porch, burlap sacks, shipping crate, and lean-to shed.
 * Tier 1 espresso outer silhouette; Tier 2 half-weight interior wood slats, mullions & crate details.
 */
function drawCabinBase(g: Graphics): void {
  const ox = 14;

  // Right lean-to wood shed wall (lower section)
  g.rect(ox + 152, 134, 34, 72).fill(0x7c5131).stroke(tier1Stroke(2.4));
  g.rect(ox + 178, 136, 7, 68).fill(0x633f24);

  // Burlap sack under shed
  g.ellipse(ox + 168, 186, 11, 12).fill(0xd6b485).stroke(tier1Stroke(2));
  g.ellipse(ox + 165, 182, 5, 6).fill({ color: 0xf4dfba, alpha: 0.7 });
  g.ellipse(ox + 168, 177, 6, 4).fill(0x8b5e3c).stroke(tier2Stroke(0x5c3b20, 1.1));

  // Beveled Wooden Shipping Crate beside porch
  g.roundRect(ox + 158, 186, 26, 24, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.2));
  g.rect(ox + 179, 188, 4, 21).fill(PALETTE.woodDark);
  g.poly([ox + 161, 186, ox + 181, 186, ox + 183, 191, ox + 159, 191], true).fill(0xe4c291);
  g.moveTo(ox + 161, 191).lineTo(ox + 178, 207).stroke(tier2Stroke(0x734928, 1.2));

  // Main plaster cabin facade (Tier 1 outer)
  g.rect(ox + 16, 118, 138, 88).fill(0xf7ebd4).stroke(tier1Stroke(2.5));
  g.rect(ox + 142, 120, 11, 84).fill(0xe5d3b5);
  // Stone/wood foundation plinth (Tier 2 inner seam)
  g.rect(ox + 16, 190, 138, 16).fill(0xd4be9c).stroke(tier2Stroke(0x9a8465, 1.3));
  // Corner timber posts
  g.rect(ox + 16, 118, 11, 88).fill(PALETTE.woodMid).stroke(tier2Stroke(0x6b4324, 1.3));
  g.rect(ox + 143, 118, 11, 88).fill(PALETTE.woodDark).stroke(tier2Stroke(0x54331a, 1.3));

  // Underside eave shadow lip cast directly onto parchment front wall
  g.rect(ox + 18, 119, 134, 10).fill({ color: 0x3b2419, alpha: 0.26 });

  // Wooden front porch deck & south steps (Tier 1 outer, Tier 2 plank seams)
  g.roundRect(ox + 14, 202, 142, 14, 3).fill(0xdcb481).stroke(tier1Stroke(2.4));
  g.rect(ox + 16, 211, 138, 5).fill(PALETTE.woodDark);
  for (let px = ox + 32; px <= ox + 138; px += 22) {
    g.moveTo(px, 203).lineTo(px, 210).stroke(tier2Stroke(0x9b7042, 1.0));
  }
  g.roundRect(ox + 56, 214, 54, 10, 3).fill(PALETTE.woodLight).stroke(tier1Stroke(2.2));
  g.rect(ox + 58, 220, 50, 4).fill(PALETTE.woodDark);

  // Front Door (Tier 2 interior frame & planks)
  g.roundRect(ox + 44, 138, 42, 66, 4).fill(PALETTE.woodMid).stroke(tier2Stroke(0x5b371d, 1.5));
  g.rect(ox + 50, 144, 30, 54).fill(0x9a673f).stroke(tier2Stroke(0x6b4324, 1.15));
  g.moveTo(ox + 60, 144).lineTo(ox + 60, 198).stroke(tier2Stroke(0x6b4324, 1.0));
  g.moveTo(ox + 70, 144).lineTo(ox + 70, 198).stroke(tier2Stroke(0x6b4324, 1.0));
  g.circle(ox + 76, 172, 3.2).fill(0xf0c05a).stroke(tier2Stroke(0x8a6116, 1.1));

  // Cozy mullioned window (Tier 2 mullions & sill)
  g.roundRect(ox + 102, 144, 32, 30, 3).fill(0xf5d790).stroke(tier2Stroke(0x6b4324, 1.6));
  g.moveTo(ox + 118, 144).lineTo(ox + 118, 174).stroke(tier2Stroke(0x7c502e, 1.2));
  g.moveTo(ox + 102, 159).lineTo(ox + 134, 159).stroke(tier2Stroke(0x7c502e, 1.2));
  g.roundRect(ox + 99, 172, 38, 6, 2).fill(PALETTE.woodMid).stroke(tier2Stroke(0x5c381d, 1.3));

  // Porch burlap sacks
  g.ellipse(ox + 108, 196, 10, 10).fill(0xd6b485).stroke(tier1Stroke(1.9));
  g.ellipse(ox + 105, 193, 4.5, 5).fill({ color: 0xf4dfba, alpha: 0.7 });
  g.ellipse(ox + 108, 189, 6, 3.5).fill(PALETTE.cherryRed).stroke(tier2Stroke(0x802016, 1.0));

  g.ellipse(ox + 127, 195, 10, 10).fill(0xd6b485).stroke(tier1Stroke(1.9));
  g.ellipse(ox + 124, 192, 4.5, 5).fill({ color: 0xf4dfba, alpha: 0.7 });
  g.ellipse(ox + 127, 188, 6, 3.5).fill(0x6e4730).stroke(tier2Stroke(0x472c1c, 1.0));
}

/**
 * Farm Cabin OVERHEAD ROOF (frontLayer):
 * Steeply pitched terracotta roof, eave overhangs, timber gable, chimney, and lean-to roof.
 * Rendered in frontLayer so the Farmer walks cleanly behind the upper roof overhang!
 */
function drawCabinRoof(g: Graphics): void {
  const ox = 14;

  // Lean-to tiled roof overhang
  g.poly([ox + 150, 112, ox + 194, 134, ox + 191, 148, ox + 150, 130], true)
    .fill(PALETTE.terracotta)
    .stroke(tier1Stroke(2.4));
  // Tier 2 lean-to shingle ribs
  g.moveTo(ox + 158, 118).lineTo(ox + 158, 133).stroke(tier2Stroke(0x8a3117, 1.1));
  g.moveTo(ox + 172, 125).lineTo(ox + 172, 140).stroke(tier2Stroke(0x8a3117, 1.1));
  g.moveTo(ox + 184, 131).lineTo(ox + 184, 145).stroke(tier2Stroke(0x8a3117, 1.1));

  // Tall steeply pitched terracotta roof with left/right eave overhangs (Tier 1 outer)
  g.poly([ox - 4, 122, ox + 85, 22, ox + 174, 122, ox + 166, 132, ox + 85, 42, ox + 4, 132], true)
    .fill(PALETTE.terracottaDark)
    .stroke(tier1Stroke(2.6));
  g.poly([ox, 118, ox + 85, 22, ox + 170, 118], true)
    .fill(PALETTE.terracotta)
    .stroke(tier1Stroke(2.6));

  // Left sunlit highlight & right shade
  g.poly([ox + 8, 114, ox + 85, 26, ox + 85, 46, ox + 22, 114], true).fill({
    color: 0xe26c44,
    alpha: 0.42,
  });
  g.poly([ox + 85, 26, ox + 165, 114, ox + 148, 114, ox + 85, 46], true).fill({
    color: PALETTE.terracottaDark,
    alpha: 0.35,
  });

  // Tier 2 interior roof shingle courses (darker terracotta, half width)
  for (let row = 0; row < 5; row++) {
    const ry = 46 + row * 14;
    const spread = 18 + row * 16;
    g.moveTo(ox + 85 - spread, ry)
      .lineTo(ox + 85 + spread, ry)
      .stroke(tier2Stroke(0x872f16, 1.25));
  }

  // Timber-framed cream gable triangle (Tier 2 interior timber framing)
  g.poly([ox + 26, 120, ox + 85, 58, ox + 144, 120], true)
    .fill(0xfbf1de)
    .stroke(tier2Stroke(0x6b4324, 1.6));
  g.moveTo(ox + 85, 60).lineTo(ox + 85, 120).stroke({ width: 4.5, color: PALETTE.woodMid });
  g.moveTo(ox + 85, 94).lineTo(ox + 54, 120).stroke({ width: 3.5, color: PALETTE.woodMid });
  g.moveTo(ox + 85, 94).lineTo(ox + 116, 120).stroke({ width: 3.5, color: PALETTE.woodMid });
  g.moveTo(ox + 22, 120).lineTo(ox + 148, 120).stroke(tier1Stroke(2.4));

  // Stone Chimney (Tier 1 outer silhouette, Tier 2 stone courses)
  g.roundRect(ox + 118, 36, 24, 48, 3).fill(PALETTE.terraceStone).stroke(tier1Stroke(2.3));
  g.rect(ox + 135, 38, 6, 44).fill(PALETTE.terraceStoneDark);
  g.roundRect(ox + 115, 31, 30, 8, 2).fill(PALETTE.terraceStoneLight).stroke(tier1Stroke(2.2));
  g.moveTo(ox + 118, 52).lineTo(ox + 142, 52).stroke(tier2Stroke(0x69655c, 1.1));
  g.moveTo(ox + 118, 66).lineTo(ox + 142, 66).stroke(tier2Stroke(0x69655c, 1.1));
}

function drawCabinFull(g: Graphics): void {
  drawCabinBase(g);
  drawCabinRoof(g);
}

/**
 * Compact Drum Roaster (2x1, 132x120 logical -> 264x240 2x HiDPI).
 * Tier 1 espresso outer silhouette; Tier 2 muted metal/terracotta interior gauges & rivets.
 */
function drawRoaster(g: Graphics): void {
  const cx = 64;

  // Side control box
  g.roundRect(cx + 22, 64, 26, 40, 4).fill(0x888b8f).stroke(tier1Stroke(2.3));
  g.rect(cx + 42, 66, 5, 36).fill(0x63666a);
  g.rect(cx + 26, 70, 14, 10).fill(0xfbf1de).stroke(tier2Stroke(0x55585c, 1.1));
  g.circle(cx + 30, 89, 2.5).fill(PALETTE.terracotta);
  g.circle(cx + 37, 89, 2.5).fill(0x52a868);

  // Terracotta rounded cylinder body & cooling tray base
  g.roundRect(cx - 28, 70, 52, 34, 11).fill(PALETTE.terracotta).stroke(tier1Stroke(2.5));
  g.roundRect(cx - 24, 74, 12, 24, 5).fill({ color: 0xe67950, alpha: 0.55 });
  g.roundRect(cx + 8, 74, 13, 27, 6).fill({ color: PALETTE.terracottaDark, alpha: 0.72 });

  // Roasted beans bed in cooling tray
  g.ellipse(cx - 2, 74, 24, 11).fill(0x543421).stroke(tier2Stroke(0x3b2113, 1.5));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    g.ellipse(cx - 2 + Math.cos(a) * 11, 74 + Math.sin(a) * 5, 3, 1.8).fill(0x7a4e32);
  }

  // Drum chamber
  g.roundRect(cx - 23, 34, 44, 36, 12).fill(0xa8adb2).stroke(tier1Stroke(2.4));
  g.roundRect(cx - 19, 38, 10, 26, 5).fill({ color: 0xd9dee3, alpha: 0.65 });
  g.roundRect(cx + 9, 38, 10, 28, 5).fill({ color: 0x73787d, alpha: 0.7 });
  g.circle(cx - 1, 52, 14).fill(0x6e7378).stroke(tier2Stroke(0x4a4e52, 1.35));
  g.circle(cx - 1, 52, 6).fill(0xd9a84e).stroke(tier2Stroke(0x8c6821, 1.15));
  g.moveTo(cx - 10, 52).lineTo(cx + 8, 52).stroke(tier2Stroke(0x474a4f, 1.3));

  // Silver bean hopper funnel
  g.poly([cx - 20, 12, cx + 18, 12, cx + 7, 34, cx - 9, 34], true)
    .fill(0xc7ccd1)
    .stroke(tier1Stroke(2.3));
  g.poly([cx + 4, 14, cx + 16, 14, cx + 6, 33, cx, 33], true).fill({ color: 0x8f959b, alpha: 0.6 });
  g.ellipse(cx - 1, 12, 19, 6).fill(0xe4e8ec).stroke(tier1Stroke(2.2));
}

/**
 * Elevated 2x1 Cherry Drying Rack (134x94 logical -> 268x188 2x HiDPI).
 * Tier 1 espresso outer legs/frame; Tier 2 half-weight interior mesh grid & berry outlines.
 */
function drawDryingRackAt(
  g: Graphics,
  state: 'empty' | 'drying' | 'drying_bourbon' | 'drying_geisha' | 'ready',
  offsetY = 0
): void {
  // Back 2 legs
  g.rect(24, 48 + offsetY, 7, 28).fill(0x694224).stroke(tier1Stroke(2.0));
  g.rect(103, 48 + offsetY, 7, 28).fill(0x694224).stroke(tier1Stroke(2.0));

  // Front 2 sturdy legs
  g.rect(15, 50 + offsetY, 9, 34).fill(PALETTE.woodMid).stroke(tier1Stroke(2.2));
  g.rect(21, 51 + offsetY, 3, 32).fill(PALETTE.woodDark);
  g.rect(110, 50 + offsetY, 9, 34).fill(PALETTE.woodMid).stroke(tier1Stroke(2.2));
  g.rect(116, 51 + offsetY, 3, 32).fill(PALETTE.woodDark);

  // Front vertical apron of tray (Tier 1 outer)
  g.roundRect(10, 46 + offsetY, 114, 12, 3).fill(PALETTE.woodDark).stroke(tier1Stroke(2.3));
  g.rect(114, 48 + offsetY, 8, 8).fill(0x5e3b1f);

  // Top beveled rim (Tier 1 outer)
  g.poly(
    [16, 14 + offsetY, 118, 14 + offsetY, 124, 48 + offsetY, 10, 48 + offsetY],
    true
  )
    .fill(PALETTE.woodLight)
    .stroke(tier1Stroke(2.4));
  g.poly(
    [112, 16 + offsetY, 117, 16 + offsetY, 122, 46 + offsetY, 115, 46 + offsetY],
    true
  ).fill(PALETTE.woodMid);

  // Recessed interior mesh bed (Tier 2 inner border)
  g.poly(
    [22, 20 + offsetY, 112, 20 + offsetY, 116, 42 + offsetY, 18, 42 + offsetY],
    true
  )
    .fill(0xb9a88e)
    .stroke(tier2Stroke(0x735232, 1.3));

  if (state === 'empty') {
    for (let x = 26; x <= 108; x += 8) {
      g.moveTo(x, 21 + offsetY)
        .lineTo(x + (x - 67) * 0.06, 41 + offsetY)
        .stroke(tier2Stroke(0x786c5c, 0.9));
    }
    for (let y = 25; y <= 38; y += 5) {
      g.moveTo(20, y + offsetY)
        .lineTo(114, y + offsetY)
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
        const bx = 25 + col * 8.2 + (row % 2) * 2.5;
        const by = 25 + offsetY + row * 6.5;
        g.circle(bx, by, 3.6).fill(fillCol).stroke(tier2Stroke(rimCol, 0.95));
        g.circle(bx - 1, by - 1, 1.1).fill(hiCol);
      }
    }
  } else {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 11; col++) {
        const bx = 25 + col * 8.2 + (row % 2) * 2.5;
        const by = 25 + offsetY + row * 6.5;
        g.ellipse(bx, by, 4, 3)
          .fill(col % 2 === 0 ? 0xe5be6d : 0xd0a250)
          .stroke(tier2Stroke(0x876326, 0.95));
        g.circle(bx - 1, by - 0.8, 0.9).fill(0xfff1c9);
      }
    }
  }
}

function drawDryingRack(
  g: Graphics,
  state: 'empty' | 'drying' | 'drying_bourbon' | 'drying_geisha' | 'ready'
): void {
  drawDryingRackAt(g, state, 0);
}

/**
 * Covered Drying Shed BASE (entityLayer):
 * Timber shelter posts + Drying Rack tray beneath the roof.
 */
function drawCoveredShedBase(
  g: Graphics,
  state: 'empty' | 'drying' | 'drying_bourbon' | 'drying_geisha' | 'ready'
): void {
  const ox = 7;
  const oy = 52;

  // Back roof support posts
  g.rect(ox + 18, 30, 7, 74).fill(0x633e22).stroke(tier1Stroke(2.0));
  g.rect(ox + 109, 30, 7, 74).fill(0x633e22).stroke(tier1Stroke(2.0));

  // Drying rack centered beneath shelter
  g.save();
  g.translateTransform(ox, 0);
  drawDryingRackAt(g, state, oy);
  g.restore();

  // Front timber corner posts rising to roof eaves
  g.rect(ox + 9, 44, 8, 92).fill(PALETTE.woodMid).stroke(tier1Stroke(2.2));
  g.rect(ox + 14, 45, 3, 90).fill(PALETTE.woodDark);
  g.rect(ox + 117, 44, 8, 92).fill(PALETTE.woodMid).stroke(tier1Stroke(2.2));
  g.rect(ox + 122, 45, 3, 90).fill(PALETTE.woodDark);
}

/**
 * Covered Drying Shed OVERHEAD ROOF (frontLayer):
 * Cedar plank shelter roof + fascia beam rendered cleanly above the Farmer when walking behind it.
 */
function drawCoveredShedRoof(g: Graphics): void {
  const ox = 7;
  // Underside roof eave shadow lip
  g.rect(ox + 4, 44, 126, 7).fill(0x4e3019).stroke(tier1Stroke(2.0));

  // Sloped cedar-plank shed roof (Tier 1 outer silhouette, Tier 2 plank dividers)
  g.poly([ox + 10, 8, ox + 124, 8, ox + 138, 44, ox - 4, 44], true)
    .fill(0xb87a4b)
    .stroke(tier1Stroke(2.5));
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const topX = ox + 10 + t * 114;
    const botX = ox - 4 + t * 142;
    g.moveTo(topX, 9).lineTo(botX, 43).stroke(tier2Stroke(0x7a4e2c, 1.15));
  }
  g.poly([ox + 106, 10, ox + 123, 10, ox + 136, 43, ox + 118, 43], true).fill({
    color: 0x6b4122,
    alpha: 0.35,
  });
  g.roundRect(ox + 12, 10, 74, 4, 2).fill({ color: 0xe6bb85, alpha: 0.65 });
  g.roundRect(ox - 4, 41, 142, 7, 2).fill(PALETTE.woodDark).stroke(tier1Stroke(2.2));
}

function drawCoveredDryingShedFull(
  g: Graphics,
  state: 'empty' | 'drying' | 'drying_bourbon' | 'drying_geisha' | 'ready'
): void {
  drawCoveredShedBase(g, state);
  drawCoveredShedRoof(g);
}

function drawReadyBadge(g: Graphics): void {
  g.roundRect(4, 4, 28, 30, 8).fill(PALETTE.terracotta).stroke(tier1Stroke(2.4));
  g.poly([14, 33, 22, 33, 18, 40], true).fill(PALETTE.terracotta).stroke(tier1Stroke(2.2));
  g.roundRect(15.5, 10, 5, 12, 2).fill(PALETTE.parchment);
  g.circle(18, 27, 2.7).fill(PALETTE.parchment);
}

/** Wooden Fence (Tier 1 outer silhouette, Tier 2 post grain & cap seam). */
function drawFence(g: Graphics): void {
  g.rect(28, 0, 8, 68).fill(PALETTE.woodDark).stroke(tier1Stroke(2.0));
  g.roundRect(24, 15, 16, 46, 4).fill(PALETTE.woodMid).stroke(tier1Stroke(2.2));
  g.rect(35, 19, 4, 40).fill(PALETTE.woodDark);
  g.roundRect(23, 11, 18, 12, 4).fill(0xe4c291).stroke(tier1Stroke(2.2));
  g.moveTo(27, 17).lineTo(37, 17).stroke(tier2Stroke(0x9e7447, 1.0));
}

function drawSignpost(g: Graphics): void {
  g.roundRect(31, 20, 10, 42, 3).fill(PALETTE.woodDark).stroke(tier1Stroke(2.2));
  g.poly([6, 18, 56, 18, 67, 29, 56, 42, 6, 42], true)
    .fill(PALETTE.woodMid)
    .stroke(tier1Stroke(2.3));
  g.poly([6, 18, 56, 18, 66, 28, 56, 36, 6, 36], true)
    .fill(0xdfb885)
    .stroke(tier2Stroke(0x7c502e, 1.2));
  // Painted city arrow & lettering (Tier 2 dark wood paint)
  g.moveTo(13, 25).lineTo(38, 25).stroke(tier2Stroke(0x4a2e1a, 1.8));
  g.moveTo(13, 31).lineTo(31, 31).stroke(tier2Stroke(0x4a2e1a, 1.8));
  g.moveTo(41, 28).lineTo(54, 28).stroke(tier2Stroke(0x4a2e1a, 1.9));
  g.moveTo(49, 23).lineTo(55, 28).lineTo(49, 33).stroke(tier2Stroke(0x4a2e1a, 1.9));
  drawLeaf(g, 36, 60, -2.4, 10, 3.5, 0x6ea34e, false);
  drawLeaf(g, 36, 60, -0.7, 10, 3.5, 0x6ea34e, false);
}

/** Pine Tree SPLIT: trunk in entityLayer, tiered evergreen canopy in frontLayer. */
function drawPineTreeTrunk(g: Graphics): void {
  const cx = 44;
  g.roundRect(cx - 7, 82, 14, 26, 3).fill(0x7c5033).stroke(tier1Stroke(2.3));
  g.rect(cx + 1, 84, 5, 23).fill(0x5d3922);
}

function drawPineTreeCanopy(g: Graphics): void {
  const cx = 44;
  const tiers: [number, number, number, number][] = [
    [90, 36, 36, PALETTE.forestCanopy],
    [68, 30, 32, 0x267054],
    [46, 22, 28, 0x358864],
  ];
  for (const [baseY, halfW, height, col] of tiers) {
    g.poly(
      [
        cx,
        baseY - height,
        cx + halfW,
        baseY,
        cx + halfW * 0.4,
        baseY - 3,
        cx,
        baseY + 3,
        cx - halfW * 0.4,
        baseY - 3,
        cx - halfW,
        baseY,
      ],
      true
    )
      .fill(col)
      .stroke(tier1Stroke(2.4));
    // Soft Tier 2 inner needle texture arc
    g.moveTo(cx - halfW * 0.35, baseY - height * 0.35)
      .quadraticCurveTo(cx, baseY - height * 0.2, cx + halfW * 0.35, baseY - height * 0.35)
      .stroke(tier2Stroke(0x134232, 1.1));
  }
}

function drawPineTreeFull(g: Graphics): void {
  drawPineTreeTrunk(g);
  drawPineTreeCanopy(g);
}

/** Canopy Tree SPLIT: trunk in entityLayer, rounded sunlit canopy in frontLayer. */
function drawCanopyTreeTrunk(g: Graphics): void {
  const cx = 44;
  g.roundRect(cx - 8, 70, 16, 34, 4).fill(0x825536).stroke(tier1Stroke(2.3));
  g.rect(cx + 1, 72, 6, 31).fill(0x613d24);
  g.moveTo(cx - 2, 78).lineTo(cx - 2, 95).stroke(tier2Stroke(0x5b3720, 1.1));
}

function drawCanopyTreeCanopy(g: Graphics): void {
  const cx = 44;
  g.circle(cx - 18, 56, 20).fill(PALETTE.forestCanopy).stroke(tier1Stroke(2.4));
  g.circle(cx + 18, 56, 20).fill(0x164c3b).stroke(tier1Stroke(2.4));
  g.circle(cx, 44, 25).fill(0x2d7b57).stroke(tier1Stroke(2.4));
  // Warm top-left foliage highlight & subtle Tier 2 inner leaf scallops
  g.circle(cx - 7, 36, 15).fill(0x49a36f);
  g.moveTo(cx - 14, 52)
    .quadraticCurveTo(cx - 4, 57, cx + 6, 52)
    .stroke(tier2Stroke(0x184f3b, 1.2));
}

function drawCanopyTreeFull(g: Graphics): void {
  drawCanopyTreeTrunk(g);
  drawCanopyTreeCanopy(g);
}

function drawBush(g: Graphics): void {
  const cx = 32;
  g.circle(cx - 12, 41, 13).fill(0x4e7c44).stroke(tier1Stroke(2.2));
  g.circle(cx + 12, 41, 13).fill(0x3f6937).stroke(tier1Stroke(2.2));
  g.circle(cx, 35, 16).fill(0x639450).stroke(tier1Stroke(2.2));
  g.circle(cx - 5, 30, 8).fill(0x82b867);
  g.moveTo(cx - 8, 41)
    .quadraticCurveTo(cx, 45, cx + 8, 41)
    .stroke(tier2Stroke(0x355c2e, 1.1));
}

/**
 * Placeable Storage Chest (1x1 tile, 64x64 logical -> 128x128 baked).
 * Two-Tier Line-Weight Rule: Tier 1 espresso silhouette, Tier 2 planks & rivets.
 */
function drawStorageChest(g: Graphics): void {
  // Lower cedar trunk body
  g.roundRect(10, 26, 44, 30, 6).fill(PALETTE.woodMid).stroke(tier1Stroke(2.4));
  // Subtle right-side shading
  g.roundRect(42, 28, 10, 26, 3).fill({ color: PALETTE.woodDark, alpha: 0.42 });
  // Horizontal plank seams (Tier 2)
  g.moveTo(13, 37).lineTo(51, 37).stroke(tier2Stroke(0x6d4526, 1.15));
  g.moveTo(13, 46).lineTo(51, 46).stroke(tier2Stroke(0x6d4526, 1.15));

  // Domed chest lid
  g.roundRect(8, 13, 48, 17, 7).fill(PALETTE.woodLight).stroke(tier1Stroke(2.4));
  // Warm top lid highlight strip
  g.roundRect(13, 15, 36, 4.5, 2).fill({ color: 0xebd0a2, alpha: 0.72 });
  // Lid plank line (Tier 2)
  g.moveTo(12, 23).lineTo(52, 23).stroke(tier2Stroke(0x875832, 1.1));

  // Vertical iron/brass bands
  g.roundRect(15, 13, 6, 43, 2).fill(0x7c766d).stroke(tier2Stroke(0x47423c, 1.2));
  g.roundRect(43, 13, 6, 43, 2).fill(0x7c766d).stroke(tier2Stroke(0x47423c, 1.2));
  // Band rivets
  for (const rx of [18, 46]) {
    for (const ry of [18, 25, 34, 49]) {
      g.circle(rx, ry, 1.3).fill(0xd6d0c4);
    }
  }

  // Center golden brass clasp lock
  g.roundRect(27, 24, 10, 13, 3).fill(PALETTE.bourbonGold).stroke(tier1Stroke(2.0));
  g.circle(32, 30.5, 1.8).fill(PALETTE.espressoInk);
}

/**
 * Placeable Stone Path (1x1 walkable tile in terrainLayer, 64x64 logical -> 128x128 baked).
 * Hand-laid highland flagstones with subtle Tier 2 stone shading so ground stays calm.
 */
function drawStonePath(g: Graphics): void {
  // Subtle sandy gravel bed tucked under stones
  g.roundRect(4, 4, 56, 56, 10).fill({ color: 0xbcae8f, alpha: 0.36 });

  const stones: Array<[number, number, number, number, number, number]> = [
    [6, 6, 25, 17, 5, 0xa8a398],
    [34, 6, 24, 15, 5, 0x999489],
    [6, 26, 18, 16, 4.5, 0x959086],
    [27, 24, 31, 17, 5, 0xb2ada1],
    [8, 45, 27, 13, 4.5, 0xa29d92],
    [38, 44, 20, 14, 4.5, 0x938e84],
  ];

  for (const [x, y, w, h, r, col] of stones) {
    // Soft stone underside shadow
    g.roundRect(x, y + 2, w, h, r).fill({ color: 0x5c574e, alpha: 0.48 });
    // Flagstone face with subtle Tier 2 mortar border (no harsh Tier 1 black lines on flat ground!)
    g.roundRect(x, y, w, h, r).fill(col).stroke(tier2Stroke(0x635e55, 1.35));
    // Sunlit top bevel highlight
    g.roundRect(x + 2.5, y + 2, w - 5, 3, 1.5).fill({ color: 0xd5d0c4, alpha: 0.52 });
  }

  // Tiny moss specks in flagstone crevices
  g.circle(32, 23, 2).fill({ color: 0x6c8a42, alpha: 0.65 });
  g.circle(36, 43, 1.8).fill({ color: 0x6c8a42, alpha: 0.6 });
}

export function createSpriteRegistry(renderer: Renderer): SpriteRegistry {
  const make = (logicalW: number, logicalH: number, draw: (g: Graphics) => void): Texture => {
    const g = new Graphics();
    draw(g);
    return bakeHiDPI(renderer, g, logicalW, logicalH);
  };

  // Boot-time shared seamless procedural surface washes (smooth & rough), disposed in destroySpriteRegistry
  const washLib = createSurfaceWashLibrary();

  // 1x2 Farmer sprites baked at 128x256 HiDPI (64x128 logical); tool poses at 192x256 (96x128 logical)
  const farmerWalk = make(64, 128, (g) => drawFarmer(g, 'walk_a', 64));
  const dryingEmpty = make(134, 94, (g) => drawDryingRack(g, 'empty'));

  // 3 deterministic hand-crafted variants for repeated farm props & ground tiles
  const soilDry0 = bakeSoilTile(renderer, washLib, false, 0);
  const soilDry1 = bakeSoilTile(renderer, washLib, false, 1);
  const soilDry2 = bakeSoilTile(renderer, washLib, false, 2);
  const soilWet0 = bakeSoilTile(renderer, washLib, true, 0);
  const soilWet1 = bakeSoilTile(renderer, washLib, true, 1);
  const soilWet2 = bakeSoilTile(renderer, washLib, true, 2);

  const crop0_0 = bakeCropStage(renderer, washLib, 0, 'arabica', 0);
  const crop0_1 = bakeCropStage(renderer, washLib, 0, 'arabica', 1);
  const crop0_2 = bakeCropStage(renderer, washLib, 0, 'arabica', 2);
  const crop1_0 = bakeCropStage(renderer, washLib, 1, 'arabica', 0);
  const crop1_1 = bakeCropStage(renderer, washLib, 1, 'arabica', 1);
  const crop1_2 = bakeCropStage(renderer, washLib, 1, 'arabica', 2);
  const crop2_0 = bakeCropStage(renderer, washLib, 2, 'arabica', 0);
  const crop2_1 = bakeCropStage(renderer, washLib, 2, 'arabica', 1);
  const crop2_2 = bakeCropStage(renderer, washLib, 2, 'arabica', 2);
  const crop3_0 = bakeCropStage(renderer, washLib, 3, 'arabica', 0);
  const crop3_1 = bakeCropStage(renderer, washLib, 3, 'arabica', 1);
  const crop3_2 = bakeCropStage(renderer, washLib, 3, 'arabica', 2);
  const cropBourbon3_0 = bakeCropStage(renderer, washLib, 3, 'bourbon', 0);
  const cropBourbon3_1 = bakeCropStage(renderer, washLib, 3, 'bourbon', 1);
  const cropBourbon3_2 = bakeCropStage(renderer, washLib, 3, 'bourbon', 2);
  const cropGeisha3_0 = bakeCropStage(renderer, washLib, 3, 'geisha', 0);
  const cropGeisha3_1 = bakeCropStage(renderer, washLib, 3, 'geisha', 1);
  const cropGeisha3_2 = bakeCropStage(renderer, washLib, 3, 'geisha', 2);

  const boulder0 = bakeBoulder(renderer, washLib, 0);
  const boulder1 = bakeBoulder(renderer, washLib, 1);
  const boulder2 = bakeBoulder(renderer, washLib, 2);

  const weed0 = bakeWeed(renderer, washLib, 0);
  const weed1 = bakeWeed(renderer, washLib, 1);
  const weed2 = bakeWeed(renderer, washLib, 2);

  const log0 = bakeFallenLog(renderer, washLib, 0);
  const log1 = bakeFallenLog(renderer, washLib, 1);
  const log2 = bakeFallenLog(renderer, washLib, 2);

  const wall0 = bakeTerraceWall(renderer, washLib, 0);
  const wall1 = bakeTerraceWall(renderer, washLib, 1);
  const wall2 = bakeTerraceWall(renderer, washLib, 2);

  const pineCanopy0 = bakePineTreeCanopy(renderer, washLib, 0);
  const pineCanopy1 = bakePineTreeCanopy(renderer, washLib, 1);
  const pineCanopy2 = bakePineTreeCanopy(renderer, washLib, 2);

  const canopyTree0 = bakeCanopyTreeCanopy(renderer, washLib, 0);
  const canopyTree1 = bakeCanopyTreeCanopy(renderer, washLib, 1);
  const canopyTree2 = bakeCanopyTreeCanopy(renderer, washLib, 2);

  const bush0 = bakeBush(renderer, washLib, 0);
  const bush1 = bakeBush(renderer, washLib, 1);
  const bush2 = bakeBush(renderer, washLib, 2);

  const stonePath0 = bakeStonePath(renderer, washLib, 0);
  const stonePath1 = bakeStonePath(renderer, washLib, 1);
  const stonePath2 = bakeStonePath(renderer, washLib, 2);

  const registry: SpriteRegistry = {
    farmer_idle: make(64, 128, (g) => drawFarmer(g, 'idle', 64)),
    farmer_walk: farmerWalk,
    farmer_walk_alt: make(64, 128, (g) => drawFarmer(g, 'walk_b', 64)),
    farmer_water: make(96, 128, (g) => drawFarmer(g, 'water', 96)),
    farmer_hoe: make(96, 128, (g) => drawFarmer(g, 'hoe', 96)),

    farmer_part_boot_front: make(20, 18, (g) => drawFarmerBootPart(g, 'front')),
    farmer_part_boot_side: make(22, 18, (g) => drawFarmerBootPart(g, 'side')),
    farmer_part_arm_front: make(16, 26, (g) => drawFarmerArmPart(g, 'front')),
    farmer_part_arm_side: make(16, 26, (g) => drawFarmerArmPart(g, 'side')),
    farmer_part_torso_down: make(48, 38, (g) => drawFarmerTorsoPart(g, 'down')),
    farmer_part_torso_up: make(48, 38, (g) => drawFarmerTorsoPart(g, 'up')),
    farmer_part_torso_side: make(48, 38, (g) => drawFarmerTorsoPart(g, 'side')),
    farmer_part_head_down: make(44, 34, (g) => drawFarmerHeadPart(g, 'down')),
    farmer_part_head_up: make(44, 34, (g) => drawFarmerHeadPart(g, 'up')),
    farmer_part_head_side: make(44, 34, (g) => drawFarmerHeadPart(g, 'side')),
    farmer_part_hat_down: make(46, 32, (g) => drawFarmerHatPart(g, 'down')),
    farmer_part_hat_up: make(46, 32, (g) => drawFarmerHatPart(g, 'up')),
    farmer_part_hat_side: make(46, 32, (g) => drawFarmerHatPart(g, 'side')),

    soil_dry: soilDry0,
    soil_dry_0: soilDry0,
    soil_dry_1: soilDry1,
    soil_dry_2: soilDry2,
    soil_wet: soilWet0,
    soil_wet_0: soilWet0,
    soil_wet_1: soilWet1,
    soil_wet_2: soilWet2,

    crop_stage_0: crop0_0,
    crop_stage_0_0: crop0_0,
    crop_stage_0_1: crop0_1,
    crop_stage_0_2: crop0_2,
    crop_stage_1: crop1_0,
    crop_stage_1_0: crop1_0,
    crop_stage_1_1: crop1_1,
    crop_stage_1_2: crop1_2,
    crop_stage_2: crop2_0,
    crop_stage_2_0: crop2_0,
    crop_stage_2_1: crop2_1,
    crop_stage_2_2: crop2_2,
    crop_stage_3: crop3_0,
    crop_stage_3_0: crop3_0,
    crop_stage_3_1: crop3_1,
    crop_stage_3_2: crop3_2,
    crop_bourbon_stage_3: cropBourbon3_0,
    crop_bourbon_stage_3_0: cropBourbon3_0,
    crop_bourbon_stage_3_1: cropBourbon3_1,
    crop_bourbon_stage_3_2: cropBourbon3_2,
    crop_geisha_stage_3: cropGeisha3_0,
    crop_geisha_stage_3_0: cropGeisha3_0,
    crop_geisha_stage_3_1: cropGeisha3_1,
    crop_geisha_stage_3_2: cropGeisha3_2,

    boulder: boulder0,
    boulder_0: boulder0,
    boulder_1: boulder1,
    boulder_2: boulder2,
    weed: weed0,
    weed_0: weed0,
    weed_1: weed1,
    weed_2: weed2,
    log: log0,
    log_0: log0,
    log_1: log1,
    log_2: log2,

    cabin: make(224, 236, drawCabinFull),
    cabin_base: bakeCabinBase(renderer, washLib),
    cabin_roof: bakeCabinRoof(renderer, washLib),

    roaster: bakeRoaster(renderer, washLib),

    drying_rack: dryingEmpty,
    drying_rack_empty: dryingEmpty,
    drying_rack_drying: make(134, 94, (g) => drawDryingRack(g, 'drying')),
    drying_rack_drying_bourbon: make(134, 94, (g) => drawDryingRack(g, 'drying_bourbon')),
    drying_rack_drying_geisha: make(134, 94, (g) => drawDryingRack(g, 'drying_geisha')),
    drying_rack_ready: make(134, 94, (g) => drawDryingRack(g, 'ready')),

    drying_shed_empty: make(148, 148, (g) => drawCoveredDryingShedFull(g, 'empty')),
    drying_shed_drying: make(148, 148, (g) => drawCoveredDryingShedFull(g, 'drying')),
    drying_shed_drying_bourbon: make(148, 148, (g) =>
      drawCoveredDryingShedFull(g, 'drying_bourbon')
    ),
    drying_shed_drying_geisha: make(148, 148, (g) =>
      drawCoveredDryingShedFull(g, 'drying_geisha')
    ),
    drying_shed_ready: make(148, 148, (g) => drawCoveredDryingShedFull(g, 'ready')),

    drying_shed_base_empty: make(148, 148, (g) => drawCoveredShedBase(g, 'empty')),
    drying_shed_base_drying: make(148, 148, (g) => drawCoveredShedBase(g, 'drying')),
    drying_shed_base_drying_bourbon: make(148, 148, (g) =>
      drawCoveredShedBase(g, 'drying_bourbon')
    ),
    drying_shed_base_drying_geisha: make(148, 148, (g) =>
      drawCoveredShedBase(g, 'drying_geisha')
    ),
    drying_shed_base_ready: make(148, 148, (g) => drawCoveredShedBase(g, 'ready')),
    drying_shed_roof: bakeCoveredShedRoof(renderer, washLib),

    ready_badge: make(36, 44, drawReadyBadge),
    terrace_wall: wall0,
    terrace_wall_0: wall0,
    terrace_wall_1: wall1,
    terrace_wall_2: wall2,
    terrace_stairs: make(64, 64, drawTerraceStairs),
    bridge: make(128, 76, drawBridge),
    fence: make(64, 68, drawFence),
    signpost: make(72, 68, drawSignpost),

    pine_tree: make(88, 116, drawPineTreeFull),
    pine_tree_trunk: make(88, 116, drawPineTreeTrunk),
    pine_tree_canopy: pineCanopy0,
    pine_tree_canopy_0: pineCanopy0,
    pine_tree_canopy_1: pineCanopy1,
    pine_tree_canopy_2: pineCanopy2,
    canopy_tree: make(88, 112, drawCanopyTreeFull),
    canopy_tree_trunk: make(88, 112, drawCanopyTreeTrunk),
    canopy_tree_canopy: canopyTree0,
    canopy_tree_canopy_0: canopyTree0,
    canopy_tree_canopy_1: canopyTree1,
    canopy_tree_canopy_2: canopyTree2,
    bush: bush0,
    bush_0: bush0,
    bush_1: bush1,
    bush_2: bush2,

    shadow_ellipse: createContactShadowTexture(),
    glow_warm: createWarmGlowTexture(),
    paper_grain: createPaperGrainTexture(),

    storage_chest: bakeStorageChest(renderer, washLib),
    stone_path: stonePath0,
    stone_path_0: stonePath0,
    stone_path_1: stonePath1,
    stone_path_2: stonePath2,

    particle_water: make(16, 16, (g) => {
      g.circle(8, 8, 5).fill(PALETTE.waterLight).stroke(tier2Stroke(PALETTE.waterDeep, 1.3));
    }),
    particle_dirt: make(16, 16, (g) => {
      g.roundRect(3, 3, 10, 10, 3).fill(PALETTE.soilDry).stroke(tier2Stroke(0x5b371e, 1.3));
    }),
    particle_sparkle: make(18, 18, (g) => {
      g.poly([9, 1, 11.5, 6.5, 17, 9, 11.5, 11.5, 9, 17, 6.5, 11.5, 1, 9, 6.5, 6.5], true)
        .fill(0xfff4c2)
        .stroke(tier2Stroke(0x8a6412, 1.2));
    }),
    particle_smoke: make(28, 28, (g) => {
      g.circle(14, 14, 10).fill({ color: 0xfbf1de, alpha: 0.72 });
    }),
    particle_speed: make(24, 14, (g) => {
      g.moveTo(3, 7).lineTo(20, 7).stroke({ width: 3.2, color: 0xfff8e6, cap: 'round', alpha: 0.85 });
      g.moveTo(7, 11).lineTo(17, 11).stroke({ width: 1.8, color: 0xe8b931, cap: 'round', alpha: 0.75 });
    }),
    particle_leaf: make(18, 14, (g) => {
      g.moveTo(2, 7)
        .quadraticCurveTo(9, 1, 16, 7)
        .quadraticCurveTo(9, 13, 2, 7)
        .closePath()
        .fill(0xd97634)
        .stroke(tier2Stroke(0x7a3312, 1.1));
      g.moveTo(3.5, 7).lineTo(14.5, 7).stroke({ width: 0.9, color: 0x9a4719 });
    }),
  };

  REGISTRY_WASH_LIBS.set(registry, washLib);
  return registry;
}

/** Explicitly destroys every unique baked texture and shared surface wash in the registry to prevent VRAM leaks. */
export function destroySpriteRegistry(registry: SpriteRegistry | null | undefined): void {
  if (!registry) return;
  const washLib = REGISTRY_WASH_LIBS.get(registry);
  if (washLib) {
    destroySurfaceWashLibrary(washLib);
    REGISTRY_WASH_LIBS.delete(registry);
  }
  const seen = new Set<Texture>();
  for (const tex of Object.values(registry)) {
    if (!tex || seen.has(tex)) continue;
    seen.add(tex);
    if (!tex.destroyed) {
      tex.destroy(true);
    }
  }
}
