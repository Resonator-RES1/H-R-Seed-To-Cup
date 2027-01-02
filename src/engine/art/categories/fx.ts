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
  particle_water: Texture;
  particle_dirt: Texture;
  particle_sparkle: Texture;
  particle_smoke: Texture;
  particle_speed: Texture;
  particle_leaf: Texture;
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

export function compileFxCategory(renderer: Renderer): FxTextures {
  const make = (w: number, h: number, draw: (g: Graphics) => void): Texture => {
    const g = new Graphics();
    draw(g);
    return bakeHiDPI(renderer, g, w, h);
  };

  const shadow_ao_core = createShadowAoCoreTexture();

  return {
    shadow_ellipse: shadow_ao_core,
    shadow_ao_core,
    shadow_cast_lobe: createShadowCastLobeTexture(),
    depth_gradient: createAtmosphericDepthGradientTexture(),
    glow_warm: createWarmGlowTexture(),
    paper_grain: createPaperGrainTexture(),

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
}
