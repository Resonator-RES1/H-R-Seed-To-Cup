/**
 * Category Compiler: FX, Contact Shadows, Additive Glows, Paper Grain & Pooled Particles.
 * Pure boot-time baking routed exclusively through deterministic PRNG (zero Math.random()).
 */

import { Graphics, Renderer, Texture } from 'pixi.js';
import { HIDPI_SPRITE_SCALE } from '../../coords';
import { createSeededRng, hashSeed } from '../../prng';
import { PALETTE } from '../../worldConfig';
import { bakeHiDPI, tier2Stroke } from '../primitives';

export interface FxTextures {
  shadow_ellipse: Texture;
  shadow_ao_core: Texture;
  shadow_cast_lobe: Texture;
  depth_gradient: Texture;
  glow_warm: Texture;
  paper_grain: Texture;
  cloud_shadow: Texture;
  particle_water: Texture;
  particle_dirt: Texture;
  particle_sparkle: Texture;
  particle_smoke: Texture;
  particle_speed: Texture;
  particle_leaf: Texture;
  particle_grass: Texture;
  particle_dust: Texture;
  particle_steam: Texture;
  particle_petal: Texture;
  particle_firefly: Texture;
  particle_mist: Texture;
  particle_foam: Texture;
  decor_grass_tufts: Texture[];
  emote_bubble_bg: Texture;
  emote_coffee: Texture;
  emote_sketch: Texture;
  emote_loaf: Texture;
  emote_leaf: Texture;
  emote_dots: Texture;
  emote_smile: Texture;
  critter_bird_perched: Texture;
  critter_bird_flap_up: Texture;
  critter_bird_flap_down: Texture;
  critter_bee: Texture;
  critter_butterfly_open: Texture;
  critter_butterfly_closed: Texture;
  critter_trout: Texture;
  critter_cat_0: Texture;
  critter_cat_1: Texture;
}

/** Seamless 256x256 cold-press watercolor paper-grain texture for the global screen pass. */
function createPaperGrainTexture(): Texture {
  const size = 256;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rng = createSeededRng(hashSeed('paper_grain_cold_press', 0x51a7c3d1));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n1 = rng();
      const n2 = rng();
      const weave =
        Math.sin((x / size) * Math.PI * 32) * 0.14 + Math.cos((y / size) * Math.PI * 28) * 0.14;
      const centered = n1 + n2 - 1 + weave;
      if (centered < 0) {
        data[idx] = 43;
        data[idx + 1] = 27;
        data[idx + 2] = 23;
        data[idx + 3] = Math.min(255, Math.round(Math.abs(centered) * 195));
      } else {
        data[idx] = 251;
        data[idx + 1] = 241;
        data[idx + 2] = 222;
        data[idx + 3] = Math.min(255, Math.round(centered * 165));
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.strokeStyle = 'rgba(92, 64, 46, 0.22)';
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 65; i++) {
    const fx = rng() * size;
    const fy = rng() * size;
    const len = 4 + rng() * 11;
    const ang = rng() * Math.PI * 2;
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
 * Tight Ambient Occlusion (AO) Core ground shadow (`alpha ~0.34`, cool-umber/olive tint)
 * tucked directly beneath every object's base footprint where top-left light is occluded.
 */
function createShadowAoCoreTexture(): Texture {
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
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
  grad.addColorStop(0, 'rgba(34, 30, 19, 0.35)');
  grad.addColorStop(0.45, 'rgba(36, 32, 20, 0.25)');
  grad.addColorStop(0.76, 'rgba(38, 34, 21, 0.08)');
  grad.addColorStop(1, 'rgba(38, 34, 21, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return Texture.from(canvas);
}

/**
 * Soft Directional Cast Shadow Lobe (`alpha ~0.17`, cool-umber/olive tint)
 * offset down-and-right (`2-4 du`) from top-left light so upright silhouettes pin to terrain.
 */
function createShadowCastLobeTexture(): Texture {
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
  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 56);
  grad.addColorStop(0, 'rgba(38, 35, 23, 0.18)');
  grad.addColorStop(0.55, 'rgba(38, 35, 23, 0.12)');
  grad.addColorStop(0.84, 'rgba(38, 35, 23, 0.04)');
  grad.addColorStop(1, 'rgba(38, 35, 23, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return Texture.from(canvas);
}

/**
 * Subtle Top-to-Bottom Vertical Atmospheric Depth Gradient (`eventMode='none'` viewport pass):
 * slightly cool/softer near top horizon (~5.5% alpine blue-sage) fading cleanly through center
 * to a faint crisp warm foreground glow (~3.8% sunlit gold) near the bottom edge.
 */
function createAtmosphericDepthGradientTexture(): Texture {
  const w = 4;
  const h = 256;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(104, 138, 168, 0.058)');
  grad.addColorStop(0.26, 'rgba(116, 148, 174, 0.022)');
  grad.addColorStop(0.52, 'rgba(128, 148, 152, 0.0)');
  grad.addColorStop(0.78, 'rgba(238, 198, 126, 0.014)');
  grad.addColorStop(1, 'rgba(246, 206, 128, 0.038)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return Texture.from(canvas);
}

/** Silky warm hearth light halo for dusk additive glow over Cabin window & Roaster. */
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

/** Soft multi-lobed cloud shadow blob drifting smoothly at 60 FPS across hillside maps. */
function createCloudShadowTexture(): Texture {
  const w = 384;
  const h = 240;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const lobes: Array<[number, number, number, number, number]> = [
    [186, 126, 128, 72, 0.56],
    [118, 120, 92, 56, 0.44],
    [258, 124, 96, 58, 0.45],
    [164, 92, 86, 52, 0.36],
    [224, 152, 88, 48, 0.34],
  ];

  for (const [cx, cy, rx, ry, alpha] of lobes) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    grad.addColorStop(0, `rgba(24, 34, 48, ${alpha})`);
    grad.addColorStop(0.55, `rgba(24, 34, 48, ${(alpha * 0.48).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(24, 34, 48, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return Texture.from(canvas);
}

/** Soft highland mist wisp ribbon for Misty weather / Winter-ready mote pool. */
function createMistWispTexture(): Texture {
  const w = 128;
  const h = 48;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(1, h / w);
  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.48);
  grad.addColorStop(0, 'rgba(242, 248, 252, 0.55)');
  grad.addColorStop(0.5, 'rgba(232, 242, 250, 0.25)');
  grad.addColorStop(1, 'rgba(232, 242, 250, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return Texture.from(canvas);
}

/** Soft warm golden firefly glow orb for Summer dusk near streams. */
function createFireflyTexture(): Texture {
  const size = 32;
  if (typeof document === 'undefined') return Texture.WHITE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 1, r, r, r);
  grad.addColorStop(0, 'rgba(255, 250, 200, 1.0)');
  grad.addColorStop(0.32, 'rgba(246, 220, 104, 0.72)');
  grad.addColorStop(0.68, 'rgba(230, 186, 62, 0.22)');
  grad.addColorStop(1, 'rgba(230, 186, 62, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

export function compileFxCategory(renderer: Renderer): FxTextures {
  const make = (w: number, h: number, draw: (g: Graphics) => void): Texture => {
    const g = new Graphics();
    draw(g);
    return bakeHiDPI(renderer, g, w, h);
  };

  const shadow_ao_core = createShadowAoCoreTexture();
  const ink = PALETTE.espressoInk;

  return {
    shadow_ellipse: shadow_ao_core,
    shadow_ao_core,
    shadow_cast_lobe: createShadowCastLobeTexture(),
    depth_gradient: createAtmosphericDepthGradientTexture(),
    glow_warm: createWarmGlowTexture(),
    paper_grain: createPaperGrainTexture(),
    cloud_shadow: createCloudShadowTexture(),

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
      g.circle(12, 14, 7.5).fill({ color: 0xf4ebd9, alpha: 0.78 });
      g.circle(17, 13, 6.5).fill({ color: 0xfbf4e4, alpha: 0.72 });
      g.circle(14.5, 10, 5.2).fill({ color: 0xffffff, alpha: 0.55 });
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
    particle_grass: make(16, 14, (g) => {
      g.moveTo(2, 11)
        .quadraticCurveTo(7, 3, 14, 3)
        .quadraticCurveTo(10, 9, 4, 12)
        .closePath()
        .fill(0x6b9342)
        .stroke(tier2Stroke(0x3a5421, 1.0));
    }),
    particle_dust: make(20, 20, (g) => {
      g.circle(8.5, 11, 5.2).fill({ color: 0xdcc6a0, alpha: 0.78 });
      g.circle(12.5, 10, 4.4).fill({ color: 0xebdcc0, alpha: 0.74 });
      g.circle(10.5, 7.8, 3.6).fill({ color: 0xf7ecd6, alpha: 0.65 });
    }),
    particle_steam: make(24, 24, (g) => {
      g.moveTo(12, 20)
        .bezierCurveTo(6, 15, 18, 10, 11, 4)
        .stroke({ width: 3.2, color: 0xfffbf0, alpha: 0.78, cap: 'round' });
      g.moveTo(12, 19)
        .bezierCurveTo(7.5, 14.5, 16.5, 10.5, 11.5, 5)
        .stroke({ width: 1.4, color: 0xeae0cc, alpha: 0.52, cap: 'round' });
    }),
    particle_petal: make(14, 12, (g) => {
      g.moveTo(2, 6)
        .quadraticCurveTo(7, 1, 12, 5.5)
        .quadraticCurveTo(7, 11, 2, 6)
        .closePath()
        .fill(0xfbe2e7)
        .stroke(tier2Stroke(0xc88a96, 0.9));
      g.circle(6.5, 5.8, 1.4).fill(0xfff6f8);
    }),
    particle_firefly: createFireflyTexture(),
    particle_mist: createMistWispTexture(),
    particle_foam: make(24, 16, (g) => {
      g.circle(7, 9, 4.8).fill({ color: 0xf4fbff, alpha: 0.92 });
      g.circle(12.5, 8, 5.6).fill({ color: 0xffffff, alpha: 0.95 });
      g.circle(17.5, 9.5, 4.2).fill({ color: 0xe4f5ff, alpha: 0.88 });
      g.moveTo(4, 11.5)
        .quadraticCurveTo(12, 13.5, 20, 11.5)
        .stroke({ width: 1.3, color: 0x9bd2e8, alpha: 0.65, cap: 'round' });
    }),

    // Clearable meadow grass tufts rendered on `decorLayer` above `soilLayer` (4 deterministic variants)
    decor_grass_tufts: [0, 1, 2, 3].map((v) =>
      make(28, 22, (g) => {
        const lean = (v - 1.5) * 1.4;
        const baseY = 18;
        const bladeCol = v % 2 === 0 ? 0x5c7c37 : 0x67883f;
        const hiCol = 0x80a34f;
        // Soft ground root wash
        g.ellipse(14, baseY + 1, 7.5, 2.6).fill({ color: 0x4f6d2e, alpha: 0.24 });
        // 3–4 curved Ligne Claire meadow blades
        g.moveTo(11, baseY)
          .quadraticCurveTo(7 + lean * 0.4, baseY - 6, 5.5 + lean, baseY - 10.5)
          .moveTo(14, baseY)
          .quadraticCurveTo(13.5 + lean * 0.5, baseY - 7, 14.2 + lean, baseY - 13)
          .moveTo(17, baseY)
          .quadraticCurveTo(20 + lean * 0.4, baseY - 5.5, 22 + lean, baseY - 9.5)
          .stroke({ width: 2.0, color: bladeCol, cap: 'round' });
        g.moveTo(13.4, baseY - 1)
          .quadraticCurveTo(13 + lean * 0.4, baseY - 6.5, 13.7 + lean, baseY - 11.5)
          .stroke({ width: 1.0, color: hiCol, cap: 'round', alpha: 0.8 });
        if (v === 2) {
          // Tiny clover accent
          g.circle(9.2, baseY - 2.2, 2.0).fill({ color: 0x739845, alpha: 0.85 });
          g.circle(12.2, baseY - 2.2, 2.0).fill({ color: 0x739845, alpha: 0.85 });
          g.circle(10.7, baseY - 4.4, 2.0).fill({ color: 0x84aa54, alpha: 0.9 });
        }
      })
    ),

    // Pooled diegetic NPC social emote bubble background & crisp 2x HiDPI Ligne Claire icons
    emote_bubble_bg: make(36, 32, (g) => {
      // Soft drop shadow
      g.roundRect(3, 4, 30, 22, 9).fill({ color: 0x2b1b17, alpha: 0.2 });
      // Parchment speech bubble body + bottom tail
      g.poly([14, 23, 18, 29.5, 22, 23], true).fill(PALETTE.parchment);
      g.roundRect(3, 2, 30, 22, 9)
        .fill(PALETTE.parchment)
        .stroke({ width: 1.8, color: ink, join: 'round' });
      // Clean tail outline over bubble rim
      g.moveTo(14.5, 23.6)
        .lineTo(18, 29.2)
        .lineTo(21.5, 23.6)
        .stroke({ width: 1.7, color: ink, join: 'round', cap: 'round' });
      // Mask seam where tail joins bubble
      g.rect(15.2, 21.5, 5.6, 2.8).fill(PALETTE.parchment);
    }),

    emote_coffee: make(24, 20, (g) => {
      // Steaming highland coffee cup
      g.moveTo(9, 6).quadraticCurveTo(8, 3.5, 9.5, 1.8).stroke({ width: 1.3, color: 0x8a6d52, cap: 'round' });
      g.moveTo(13, 6).quadraticCurveTo(12, 3.5, 13.5, 1.8).stroke({ width: 1.3, color: 0x8a6d52, cap: 'round' });
      g.roundRect(6.5, 7.5, 10, 8.5, 2.5).fill(0xc4512d).stroke({ width: 1.5, color: ink });
      g.arc(17, 11.5, 2.6, -Math.PI * 0.45, Math.PI * 0.45).stroke({ width: 1.5, color: ink, cap: 'round' });
      g.moveTo(5.5, 17).lineTo(17.5, 17).stroke({ width: 1.6, color: ink, cap: 'round' });
    }),

    emote_sketch: make(24, 20, (g) => {
      // Little sketchbook & ink nib
      g.roundRect(5.5, 4, 11.5, 13, 1.8).fill(0xf7ead2).stroke({ width: 1.5, color: ink });
      g.moveTo(8, 8).lineTo(14.5, 8).moveTo(8, 11.2).lineTo(13.2, 11.2).stroke({ width: 1.1, color: 0x7c5e44 });
      g.moveTo(14.5, 14.5).lineTo(19.5, 5.5).stroke({ width: 2.1, color: 0xd9a441, cap: 'round' });
      g.moveTo(14.5, 14.5).lineTo(19.5, 5.5).stroke({ width: 0.9, color: ink, cap: 'round' });
    }),

    emote_loaf: make(24, 20, (g) => {
      // Warm scored sourdough bakery loaf
      g.ellipse(12, 12.2, 7.8, 5.2).fill(0xd6964c).stroke({ width: 1.5, color: ink });
      g.ellipse(11.5, 10.6, 5.8, 2.8).fill(0xe9b672);
      g.moveTo(8.5, 9.5).lineTo(10.5, 12.2).moveTo(12, 9.2).lineTo(14, 12.2).stroke({ width: 1.25, color: 0x7a481d, cap: 'round' });
    }),

    emote_leaf: make(24, 20, (g) => {
      // Botanical highland coffee leaf
      g.moveTo(5.5, 14.5)
        .quadraticCurveTo(8, 4.5, 18.5, 5.5)
        .quadraticCurveTo(16.5, 15.5, 5.5, 14.5)
        .closePath()
        .fill(0x5d8d46)
        .stroke({ width: 1.5, color: ink, join: 'round' });
      g.moveTo(6.5, 14).quadraticCurveTo(12, 10, 16.5, 7).stroke({ width: 1.15, color: 0x2c4b21, cap: 'round' });
    }),

    emote_dots: make(24, 20, (g) => {
      // Contemplation / conversation dots
      g.circle(7, 10.5, 1.9).fill(ink);
      g.circle(12, 10.5, 1.9).fill(ink);
      g.circle(17, 10.5, 1.9).fill(ink);
    }),

    emote_smile: make(24, 20, (g) => {
      // Warm friendly village chat smile
      g.circle(12, 10.2, 6.8).fill(0xf4cf6b).stroke({ width: 1.45, color: ink });
      g.circle(9.7, 9.0, 1.05).fill(ink);
      g.circle(14.3, 9.0, 1.05).fill(ink);
      g.moveTo(9.2, 12.0).quadraticCurveTo(12, 14.8, 14.8, 12.0).stroke({ width: 1.45, color: ink, cap: 'round' });
    }),

    // Scatter Bird — perched highland sparrow/robin
    critter_bird_perched: make(28, 24, (g) => {
      // Tail feathers
      g.poly([4, 14, 10, 13, 9, 17, 3, 17.5], true).fill(0x7c5338).stroke({ width: 1.4, color: ink, join: 'round' });
      // Plump body & warm cream belly
      g.ellipse(14.5, 14.5, 6.2, 4.8).fill(0xa86f46).stroke({ width: 1.5, color: ink });
      g.ellipse(16, 15.8, 4.2, 2.7).fill(0xf2dec0);
      // Folded wing
      g.ellipse(13, 14.2, 4.2, 2.5).fill(0x825434).stroke(tier2Stroke(0x4f301b, 1.0));
      // Head, bright eye & tiny beak
      g.circle(19, 9.5, 4.2).fill(0xa86f46).stroke({ width: 1.5, color: ink });
      g.circle(20.2, 8.8, 1.05).fill(ink);
      g.poly([22.5, 8.8, 26.2, 10, 22.5, 11.2], true).fill(0xe4a738).stroke({ width: 1.1, color: ink, join: 'round' });
      // Perched feet
      g.moveTo(13, 19).lineTo(13, 22).moveTo(16.5, 19).lineTo(16.5, 22).stroke({ width: 1.3, color: ink, cap: 'round' });
    }),

    // Scatter Bird — wing-up 15 FPS flight frame
    critter_bird_flap_up: make(30, 26, (g) => {
      // Far wing swept high
      g.poly([12, 13, 8, 3, 15, 6, 18, 12], true).fill(0x7c5338).stroke({ width: 1.4, color: ink, join: 'round' });
      // Tail
      g.poly([3, 15, 10, 14, 9, 17.5, 2.5, 18], true).fill(0x7c5338).stroke({ width: 1.3, color: ink, join: 'round' });
      // Body & head
      g.ellipse(15.5, 15, 6.4, 3.8).fill(0xa86f46).stroke({ width: 1.5, color: ink });
      g.ellipse(16.5, 16, 4.2, 2.1).fill(0xf2dec0);
      g.circle(21, 13, 3.6).fill(0xa86f46).stroke({ width: 1.4, color: ink });
      g.circle(22.2, 12.4, 0.95).fill(ink);
      g.poly([24.2, 12.4, 27.6, 13.4, 24.2, 14.3], true).fill(0xe4a738).stroke({ width: 1.0, color: ink });
      // Near wing raised
      g.poly([13, 14, 10, 4.5, 17.5, 7, 19, 14], true).fill(0x9a643d).stroke({ width: 1.45, color: ink, join: 'round' });
    }),

    // Scatter Bird — wing-down 15 FPS flight frame
    critter_bird_flap_down: make(30, 26, (g) => {
      g.poly([3, 12, 10, 12, 9, 15.5, 2.5, 15], true).fill(0x7c5338).stroke({ width: 1.3, color: ink, join: 'round' });
      g.ellipse(15.5, 12.5, 6.4, 3.8).fill(0xa86f46).stroke({ width: 1.5, color: ink });
      g.ellipse(16.5, 13.5, 4.2, 2.1).fill(0xf2dec0);
      g.circle(21, 11, 3.6).fill(0xa86f46).stroke({ width: 1.4, color: ink });
      g.circle(22.2, 10.4, 0.95).fill(ink);
      g.poly([24.2, 10.4, 27.6, 11.4, 24.2, 12.3], true).fill(0xe4a738).stroke({ width: 1.0, color: ink });
      // Downstroke wing
      g.poly([12.5, 12.5, 10, 22, 17.5, 20.5, 19, 13], true).fill(0x9a643d).stroke({ width: 1.45, color: ink, join: 'round' });
    }),

    // Pollinator: tiny highland honeybee
    critter_bee: make(16, 14, (g) => {
      g.ellipse(6.5, 4.5, 3.0, 2.0).fill({ color: 0xf4fbff, alpha: 0.88 }).stroke(tier2Stroke(0x7ca2b8, 0.8));
      g.ellipse(10, 4.5, 2.8, 1.9).fill({ color: 0xf4fbff, alpha: 0.88 }).stroke(tier2Stroke(0x7ca2b8, 0.8));
      g.ellipse(8.2, 8.6, 4.2, 2.8).fill(0xf0c23a).stroke({ width: 1.25, color: ink });
      g.moveTo(6.8, 6.2).lineTo(6.8, 11.0).moveTo(9.4, 6.2).lineTo(9.4, 11.0).stroke({ width: 1.35, color: ink });
    }),

    // Pollinator: highland butterfly (open & closed wings)
    critter_butterfly_open: make(20, 18, (g) => {
      g.ellipse(6.2, 7.2, 4.6, 3.6).fill(0xf7df8c).stroke({ width: 1.2, color: ink });
      g.ellipse(13.8, 7.2, 4.6, 3.6).fill(0xf7df8c).stroke({ width: 1.2, color: ink });
      g.ellipse(7.0, 11.8, 3.2, 2.6).fill(0xefc262).stroke({ width: 1.1, color: ink });
      g.ellipse(13.0, 11.8, 3.2, 2.6).fill(0xefc262).stroke({ width: 1.1, color: ink });
      g.moveTo(10, 5.2).lineTo(10, 13.5).stroke({ width: 1.6, color: ink, cap: 'round' });
    }),
    critter_butterfly_closed: make(20, 18, (g) => {
      g.ellipse(8.4, 8.2, 2.2, 4.4).fill(0xf7df8c).stroke({ width: 1.15, color: ink });
      g.ellipse(11.6, 8.2, 2.2, 4.4).fill(0xefc262).stroke({ width: 1.15, color: ink });
      g.moveTo(10, 5.2).lineTo(10, 13.5).stroke({ width: 1.6, color: ink, cap: 'round' });
    }),

    // Stream trout silhouette darting under wooden bridges
    critter_trout: make(30, 14, (g) => {
      g.poly([2, 3.5, 8.5, 7, 2, 10.5], true).fill({ color: 0x264857, alpha: 0.72 });
      g.ellipse(17, 7, 9.8, 3.7).fill({ color: 0x234252, alpha: 0.76 });
      g.ellipse(19, 6.2, 6.2, 1.5).fill({ color: 0x457384, alpha: 0.45 });
    }),

    // Sleepy Bramble Bakery ginger tabby cat (frame 0 relaxed, frame 1 breathing + tail tip flick)
    critter_cat_0: make(38, 26, (g) => {
      // Soft curled tail
      g.moveTo(25, 19)
        .quadraticCurveTo(33.5, 19.5, 34, 15)
        .stroke({ width: 3.8, color: 0xc97b42, cap: 'round' });
      g.moveTo(25, 19)
        .quadraticCurveTo(33.5, 19.5, 34, 15)
        .stroke({ width: 1.3, color: ink, cap: 'round' });
      // Curled loaf body
      g.ellipse(19, 16, 11.2, 7.2).fill(0xd98a4e).stroke({ width: 1.7, color: ink });
      // Tabby back stripes
      g.moveTo(16, 10.2).lineTo(17.5, 14).moveTo(20, 9.8).lineTo(21.5, 13.8).moveTo(24, 10.8).lineTo(24.8, 14.2)
        .stroke({ width: 1.5, color: 0x9b5324, cap: 'round' });
      // Tucked head & ears
      g.poly([8.5, 11.5, 10.2, 6.8, 13, 10.5], true).fill(0xd98a4e).stroke({ width: 1.5, color: ink, join: 'round' });
      g.poly([15, 10.2, 17.5, 6.8, 18.8, 11.2], true).fill(0xd98a4e).stroke({ width: 1.5, color: ink, join: 'round' });
      g.ellipse(13.2, 14.8, 5.8, 4.8).fill(0xe49a60).stroke({ width: 1.6, color: ink });
      // Closed sleepy eyes & pink nose
      g.moveTo(10.2, 14.6).quadraticCurveTo(11.4, 15.8, 12.6, 14.6).stroke({ width: 1.25, color: ink, cap: 'round' });
      g.moveTo(14.0, 14.6).quadraticCurveTo(15.2, 15.8, 16.4, 14.6).stroke({ width: 1.25, color: ink, cap: 'round' });
      g.circle(13.3, 16.2, 1.0).fill(0xd97d7d);
      // Cream paws tucked in front
      g.ellipse(11.2, 19.6, 3.0, 1.8).fill(0xf7ead6).stroke({ width: 1.2, color: ink });
    }),
    critter_cat_1: make(38, 26, (g) => {
      // Gentle tail-tip flick upward
      g.moveTo(25, 19)
        .quadraticCurveTo(33.5, 17.5, 35.2, 12.2)
        .stroke({ width: 3.8, color: 0xc97b42, cap: 'round' });
      g.moveTo(25, 19)
        .quadraticCurveTo(33.5, 17.5, 35.2, 12.2)
        .stroke({ width: 1.3, color: ink, cap: 'round' });
      // Slightly inhaled loaf body (+0.7px rise)
      g.ellipse(19, 15.4, 11.5, 7.6).fill(0xd98a4e).stroke({ width: 1.7, color: ink });
      g.moveTo(16, 9.6).lineTo(17.5, 13.4).moveTo(20, 9.2).lineTo(21.5, 13.2).moveTo(24, 10.2).lineTo(24.8, 13.6)
        .stroke({ width: 1.5, color: 0x9b5324, cap: 'round' });
      g.poly([8.5, 11.3, 10.2, 6.6, 13, 10.3], true).fill(0xd98a4e).stroke({ width: 1.5, color: ink, join: 'round' });
      g.poly([15, 10.0, 17.5, 6.6, 18.8, 11.0], true).fill(0xd98a4e).stroke({ width: 1.5, color: ink, join: 'round' });
      g.ellipse(13.2, 14.6, 5.8, 4.8).fill(0xe49a60).stroke({ width: 1.6, color: ink });
      g.moveTo(10.2, 14.4).quadraticCurveTo(11.4, 15.6, 12.6, 14.4).stroke({ width: 1.25, color: ink, cap: 'round' });
      g.moveTo(14.0, 14.4).quadraticCurveTo(15.2, 15.6, 16.4, 14.4).stroke({ width: 1.25, color: ink, cap: 'round' });
      g.circle(13.3, 16.0, 1.0).fill(0xd97d7d);
      g.ellipse(11.2, 19.6, 3.0, 1.8).fill(0xf7ead6).stroke({ width: 1.2, color: ink });
    }),
  };
}
