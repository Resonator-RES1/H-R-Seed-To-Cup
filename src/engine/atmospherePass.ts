import { Container, Graphics, Sprite, TilingSprite } from 'pixi.js';
import { MapLandmarks } from '../data/maps/hillsideFarm';
import { TILE_SIZE, WORLD_SPRITE_SCALE } from './coords';
import { createSeededRng, hashSeed, RngFn } from './prng';
import { SpriteRegistry } from './spriteRegistry';
import { PALETTE, SeasonType, WeatherType } from './worldConfig';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface RainRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

interface AutumnLeaf {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  swayAmp: number;
  rotSpeed: number;
}

const RAIN_DROP_COUNT = 68;
const RAIN_RIPPLE_COUNT = 16;
const AUTUMN_LEAF_COUNT = 22;
const AUTUMN_LEAF_TINTS = [0xe8943a, 0xd45b28, 0xf2bc46, 0xc24926, 0xe07b32];

/**
 * Pure dusk progression factor from in-game timeMinutes:
 * - 0.00 before 04:00 PM (960 min)
 * - 0.50 at 06:00 PM (1080 min) — golden amber twilight
 * - 1.00 at 08:30 PM (1230 min+) — cozy deep highland dusk
 */
export function computeDuskFactor(timeMinutes: number): number {
  const startDusk = 16 * 60; // 04:00 PM
  const fullDusk = 20 * 60 + 30; // 08:30 PM
  if (timeMinutes <= startDusk) return 0;
  if (timeMinutes >= fullDusk) return 1;
  return (timeMinutes - startDusk) / (fullDusk - startDusk);
}

/**
 * Manages Layer 5 (`atmosphereLayer`) + world-space additive hearth glows:
 * 1. Seasonal palette wash (Spring natural / Summer +0.05 warm gold / Autumn +0.08 amber + falling leaves)
 * 2. Dusk lightmap tint gradually warming/darkening after 04:00 PM
 * 3. Soft additive glow sprites on the Cabin window and active Drum Roaster
 * 4. Pooled 2D Rainy/Misty weather overlays & ground rain ripples
 * 5. Seamless procedural Global Paper-Grain overlay (5.5% warm tooth, eventMode='none')
 */
export class AtmospherePass {
  public readonly screenLayer = new Container();
  public readonly worldGlowLayer = new Container();
  public readonly rainRippleLayer = new Graphics();

  private seasonOverlay = new Graphics();
  private leafContainer = new Container();
  private duskOverlay = new Graphics();
  private weatherOverlay = new Graphics();
  private depthGradientSprite: Sprite;
  private paperGrainSprite: TilingSprite;
  private cabinGlowSprite: Sprite;
  private porchGlowSprite: Sprite;
  private roasterGlowSprite: Sprite;

  private rainDrops: RainDrop[] = [];
  private rainRipples: RainRipple[] = [];
  private autumnLeaves: AutumnLeaf[] = [];
  private viewW = 1280;
  private viewH = 720;
  private worldW: number;
  private worldH: number;
  private lastDuskKey = '';
  private lastSeasonKey = '';
  private rng: RngFn;

  constructor(
    registry: SpriteRegistry,
    landmarks: MapLandmarks,
    worldW: number,
    worldH: number,
    viewW: number,
    viewH: number
  ) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.viewW = viewW;
    this.viewH = viewH;
    this.rng = createSeededRng(hashSeed('atmosphere', worldW, worldH));

    this.screenLayer.eventMode = 'none';
    this.screenLayer.interactiveChildren = false;
    this.leafContainer.eventMode = 'none';
    this.leafContainer.interactiveChildren = false;
    this.worldGlowLayer.eventMode = 'none';
    this.worldGlowLayer.interactiveChildren = false;
    this.rainRippleLayer.eventMode = 'none';

    // World-space additive warm hearth light pools (Cabin window, porch lantern & Drum Roaster)
    this.cabinGlowSprite = new Sprite(registry.glow_warm);
    this.cabinGlowSprite.anchor.set(0.5, 0.5);
    this.cabinGlowSprite.blendMode = 'add';
    this.cabinGlowSprite.position.set(
      (landmarks.cabinDoor.tx + 0.5) * TILE_SIZE + 36,
      (landmarks.cabinDoor.ty + 1) * TILE_SIZE - 92
    );
    this.cabinGlowSprite.scale.set(0.88);
    this.cabinGlowSprite.alpha = 0;

    this.porchGlowSprite = new Sprite(registry.glow_warm);
    this.porchGlowSprite.anchor.set(0.5, 0.5);
    this.porchGlowSprite.blendMode = 'add';
    this.porchGlowSprite.position.set(
      (landmarks.cabinDoor.tx + 0.5) * TILE_SIZE - 22,
      (landmarks.cabinDoor.ty + 1) * TILE_SIZE - 56
    );
    this.porchGlowSprite.scale.set(0.62);
    this.porchGlowSprite.alpha = 0;

    this.roasterGlowSprite = new Sprite(registry.glow_warm);
    this.roasterGlowSprite.anchor.set(0.5, 0.5);
    this.roasterGlowSprite.blendMode = 'add';
    this.roasterGlowSprite.position.set(
      (landmarks.roasterAnchor.tx + 1) * TILE_SIZE - 2,
      (landmarks.roasterAnchor.ty + 1) * TILE_SIZE - 44
    );
    this.roasterGlowSprite.scale.set(0.7);
    this.roasterGlowSprite.alpha = 0;

    this.worldGlowLayer.addChild(
      this.cabinGlowSprite,
      this.porchGlowSprite,
      this.roasterGlowSprite
    );

    // Subtle top-to-bottom atmospheric depth wash (cool distant top -> crisp warm foreground bottom)
    this.depthGradientSprite = new Sprite(registry.depth_gradient);
    this.depthGradientSprite.width = viewW;
    this.depthGradientSprite.height = viewH;
    this.depthGradientSprite.eventMode = 'none';

    // Seamless full-viewport Global Paper-Grain overlay (~5.5% warm tactile tooth, zero pointer interference)
    this.paperGrainSprite = new TilingSprite({
      texture: registry.paper_grain,
      width: viewW,
      height: viewH,
    });
    this.paperGrainSprite.alpha = 0.055;
    this.paperGrainSprite.eventMode = 'none';

    this.screenLayer.addChild(
      this.seasonOverlay,
      this.leafContainer,
      this.duskOverlay,
      this.weatherOverlay,
      this.depthGradientSprite,
      this.paperGrainSprite
    );

    this.initWeatherPools(registry);
  }

  private initWeatherPools(registry: SpriteRegistry): void {
    this.rainDrops = [];
    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      this.rainDrops.push({
        x: this.rng() * 1600,
        y: this.rng() * 1000,
        len: 12 + this.rng() * 12,
        speed: 480 + this.rng() * 220,
      });
    }
    this.rainRipples = [];
    for (let i = 0; i < RAIN_RIPPLE_COUNT; i++) {
      this.rainRipples.push({
        x: this.rng() * this.worldW,
        y: this.rng() * this.worldH,
        age: this.rng() * 0.8,
        maxAge: 0.55 + this.rng() * 0.35,
      });
    }

    // Pooled slow-drifting autumn leaf sprites (shown only in Autumn)
    this.autumnLeaves = [];
    for (let i = 0; i < AUTUMN_LEAF_COUNT; i++) {
      const sp = new Sprite(registry.particle_leaf);
      sp.anchor.set(0.5, 0.5);
      const scaleMod = 0.85 + this.rng() * 0.5;
      sp.scale.set(WORLD_SPRITE_SCALE * scaleMod);
      sp.tint = AUTUMN_LEAF_TINTS[i % AUTUMN_LEAF_TINTS.length];
      sp.alpha = 0.82;
      sp.visible = false;
      this.leafContainer.addChild(sp);
      this.autumnLeaves.push({
        sprite: sp,
        x: this.rng() * 1600,
        y: this.rng() * 1000,
        vx: -18 - this.rng() * 24,
        vy: 18 + this.rng() * 22,
        phase: this.rng() * Math.PI * 2,
        swayAmp: 16 + this.rng() * 18,
        rotSpeed: (this.rng() - 0.5) * 1.4,
      });
    }
  }

  resize(viewW: number, viewH: number): void {
    this.viewW = viewW;
    this.viewH = viewH;
    this.depthGradientSprite.width = viewW;
    this.depthGradientSprite.height = viewH;
    this.paperGrainSprite.width = viewW;
    this.paperGrainSprite.height = viewH;
  }

  update(
    dt: number,
    elapsed: number,
    weather: WeatherType,
    season: SeasonType,
    timeMinutes: number,
    roasterActive: boolean
  ): void {
    this.drawSeasonWashAndLeaves(dt, elapsed, season);
    this.drawDuskAndGlows(elapsed, timeMinutes, weather, roasterActive);
    this.drawWeather(dt, elapsed, weather);
  }

  private drawSeasonWashAndLeaves(dt: number, elapsed: number, season: SeasonType): void {
    const seasonKey = `${season}:${this.viewW}x${this.viewH}`;
    if (seasonKey !== this.lastSeasonKey) {
      this.lastSeasonKey = seasonKey;
      this.seasonOverlay.clear();
      if (season === 'summer') {
        this.seasonOverlay
          .rect(0, 0, this.viewW, this.viewH)
          .fill({ color: 0xf4c542, alpha: 0.045 });
      } else if (season === 'autumn') {
        this.seasonOverlay
          .rect(0, 0, this.viewW, this.viewH)
          .fill({ color: 0xd47626, alpha: 0.07 });
      }
    }

    const showLeaves = season === 'autumn';
    this.leafContainer.visible = showLeaves;
    if (!showLeaves) return;

    for (const leaf of this.autumnLeaves) {
      leaf.x += (leaf.vx + Math.sin(elapsed * 1.3 + leaf.phase) * leaf.swayAmp) * dt;
      leaf.y += leaf.vy * dt;
      if (leaf.y > this.viewH + 24 || leaf.x < -36) {
        leaf.x = this.rng() * (this.viewW + 180);
        leaf.y = -20 - this.rng() * 80;
      }
      leaf.sprite.visible = true;
      leaf.sprite.position.set(leaf.x, leaf.y);
      leaf.sprite.rotation += leaf.rotSpeed * dt;
    }
  }

  private drawDuskAndGlows(
    elapsed: number,
    timeMinutes: number,
    weather: WeatherType,
    roasterActive: boolean
  ): void {
    const dusk = computeDuskFactor(timeMinutes);
    const duskKey = `${Math.round(dusk * 200)}:${weather}:${this.viewW}x${this.viewH}`;
    if (duskKey !== this.lastDuskKey) {
      this.lastDuskKey = duskKey;
      this.duskOverlay.clear();

      if (dusk > 0.005) {
        // Brief warm alpenglow peak transitioning into crisp cool indigo-slate twilight
        const goldenPeak = Math.sin(Math.min(1, dusk * 1.25) * Math.PI);
        const warmAlpha = goldenPeak * 0.11;
        if (warmAlpha > 0.004) {
          this.duskOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0xd97a38, alpha: warmAlpha });
        }
        const coolTwilightAlpha = Math.pow(dusk, 1.15) * 0.36;
        if (coolTwilightAlpha > 0.004) {
          this.duskOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0x1b2a47, alpha: coolTwilightAlpha });
        }
      }
    }

    const flicker = 0.93 + Math.sin(elapsed * 5.2) * 0.045 + Math.cos(elapsed * 8.7) * 0.025;
    const overcastBoost = weather === 'rainy' ? 0.34 : weather === 'misty' ? 0.18 : 0;

    // Warm additive hearth light pools contrast naturally against cool dusk & rain shadows
    const cabinBase = Math.max(overcastBoost, dusk > 0.02 ? Math.min(1.0, dusk * 1.28) : 0);
    const cabinTargetAlpha = cabinBase * flicker;
    this.cabinGlowSprite.visible = cabinTargetAlpha > 0.005;
    if (this.cabinGlowSprite.visible) {
      this.cabinGlowSprite.alpha = Math.min(1, cabinTargetAlpha);
      this.cabinGlowSprite.scale.set((0.74 + cabinBase * 0.42) * flicker);
    }

    const porchAlpha = cabinBase * 0.72 * flicker;
    this.porchGlowSprite.visible = porchAlpha > 0.005;
    if (this.porchGlowSprite.visible) {
      this.porchGlowSprite.alpha = porchAlpha;
      this.porchGlowSprite.scale.set((0.52 + cabinBase * 0.28) * flicker);
    }

    const roasterGlowBase = roasterActive
      ? 0.96
      : Math.max(overcastBoost * 0.75, dusk > 0.08 ? dusk * 0.92 : 0);
    const roasterAlpha = roasterGlowBase * flicker;
    this.roasterGlowSprite.visible = roasterAlpha > 0.005;
    if (this.roasterGlowSprite.visible) {
      this.roasterGlowSprite.alpha = roasterAlpha;
      this.roasterGlowSprite.scale.set((0.58 + roasterGlowBase * 0.36) * flicker);
    }
  }

  private drawWeather(dt: number, elapsed: number, weather: WeatherType): void {
    const overlay = this.weatherOverlay;
    const ripples = this.rainRippleLayer;
    overlay.clear();
    ripples.clear();

    if (weather === 'sunny') return;

    if (weather === 'misty') {
      // Cool highland alpine mist wash so warm cabin windows glow softly through morning fog
      overlay.rect(0, 0, this.viewW, this.viewH).fill({ color: 0x627c98, alpha: 0.065 });
      const bands = [
        { yFrac: 0.08, h: 92, speed: 14, phase: 0, alpha: 0.19 },
        { yFrac: 0.2, h: 74, speed: -10, phase: 220, alpha: 0.14 },
        { yFrac: 0.84, h: 86, speed: 11, phase: 410, alpha: 0.14 },
      ];
      for (const band of bands) {
        const span = this.viewW + 460;
        const rawX = (((elapsed * band.speed + band.phase) % span) + span) % span;
        const bx = rawX - 230;
        const by = band.yFrac * this.viewH;
        overlay
          .ellipse(bx, by, 260, band.h * 0.55)
          .fill({ color: 0xeaf0f5, alpha: band.alpha });
        overlay
          .ellipse(bx + this.viewW * 0.55, by + 18, 290, band.h * 0.48)
          .fill({ color: 0xeaf0f5, alpha: band.alpha * 0.85 });
      }
      return;
    }

    // Rainy highland shower: cool twilight-slate wash + pooled diagonal streaks + ground ripples
    overlay.rect(0, 0, this.viewW, this.viewH).fill({ color: 0x1d344e, alpha: 0.15 });

    const windX = -150;
    for (const drop of this.rainDrops) {
      drop.x += windX * dt;
      drop.y += drop.speed * dt;
      if (drop.y > this.viewH + 24 || drop.x < -30) {
        drop.x = this.rng() * (this.viewW + 240);
        drop.y = -20 - this.rng() * 80;
      }
      overlay
        .moveTo(drop.x, drop.y)
        .lineTo(drop.x - drop.len * 0.28, drop.y + drop.len)
        .stroke({ width: 1.5, color: 0xd9eeff, alpha: 0.52, cap: 'round' });
    }

    for (const rip of this.rainRipples) {
      rip.age += dt;
      if (rip.age >= rip.maxAge) {
        rip.age = 0;
        rip.x = 64 + this.rng() * (this.worldW - 128);
        rip.y = 64 + this.rng() * (this.worldH - 128);
      }
      const p = rip.age / rip.maxAge;
      const r = 3 + p * 11;
      const a = (1 - p) * 0.45;
      ripples
        .ellipse(rip.x, rip.y, r, r * 0.52)
        .stroke({ width: 1.4, color: 0xe2f3ff, alpha: a });
    }
  }
}
