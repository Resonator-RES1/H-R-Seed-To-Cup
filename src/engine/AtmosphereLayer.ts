/**
 * Hearth & Roast — Phase 7.5 Living World AtmosphereLayer.
 *
 * Unifies atmospherics, lighting, and surface rain FX across Hillside Farm & Highland Village:
 *  1. Drifting Cloud Shadows (3 large low-opacity blobs drifting smoothly at 60 FPS; off in rain)
 *  2. 4-Phase Dynamic Sun Tint Curve (cool morning -> warm neutral day -> golden hour -> twilight indigo)
 *  3. Guardrail #2: Diegetic Evening Radial Glows (`blendMode: 'add'`) rendered ABOVE the twilight
 *     tint overlay (Cabin, Porch, Roaster firebox, Bakery, Supply, Streetlamps & all Village Cottages)
 *  4. Pooled Seasonal & Misty Air Motes (max 24, viewport-culled, zero allocations, Winter-ready hook)
 *  5. 6 FPS (`waterStep`) Viewport-Culled Rain Surface Rings on Stream & Market Square Cobblestones
 *  6. Subtle Depth Gradient + World-Locked Paper-Grain Overlay (`eventMode: 'none'`)
 */

import { Container, Graphics, Sprite, TilingSprite } from 'pixi.js';
import { ACTIVE_MAP, getMapLandmarks } from '../data/maps/hillsideFarm';
import type { WorldMapConfig } from '../data/maps/worldMapTypes';
import { TILE_SIZE, WORLD_SPRITE_SCALE } from './coords';
import { createSeededRng, hashSeed, RngFn } from './prng';
import { SpriteRegistry } from './spriteRegistry';
import { SteppedClock, SunTintGrade, computeSunTintCurve } from './steppedClock';
import { SeasonType, TileData, WeatherType } from './worldConfig';

interface CloudShadow {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseAlpha: number;
  scaleX: number;
  scaleY: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface RainSurfaceRing {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  surface: 'water' | 'cobble';
  active: boolean;
}

interface AirMote {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  swayAmp: number;
  rotSpeed: number;
  baseScale: number;
  kind: 'petal' | 'firefly' | 'leaf' | 'mist' | 'pollen';
}

interface GlowAnchor {
  sprite: Sprite;
  x: number;
  y: number;
  baseScale: number;
  phase: number;
  kind: 'cabin' | 'porch' | 'roaster' | 'lamp' | 'bakery' | 'cottage';
}

interface TileCenter {
  wx: number;
  wy: number;
}

const CLOUD_SHADOW_COUNT = 3;
const RAIN_DROP_COUNT = 68;
const RAIN_RING_POOL_SIZE = 20;
const AIR_MOTE_POOL_SIZE = 24;
const AUTUMN_LEAF_TINTS = [0xe8943a, 0xd45b28, 0xf2bc46, 0xc24926, 0xe07b32];
const SPRING_PETAL_TINTS = [0xfbe2e7, 0xfff5d6, 0xf7cdd6, 0xfff2c2];

/**
 * Pure dusk progression factor from in-game timeMinutes (preserved for unit test compatibility):
 * - 0.00 before 04:00 PM (960 min)
 * - 0.50 at 06:00 PM (1080 min) — golden amber twilight
 * - 1.00 at 08:30 PM (1230 min+) — cozy deep highland dusk
 */
export function computeDuskFactor(timeMinutes: number): number {
  const startDusk = 16 * 60;
  const fullDusk = 20 * 60 + 30;
  if (timeMinutes <= startDusk) return 0;
  if (timeMinutes >= fullDusk) return 1;
  return (timeMinutes - startDusk) / (fullDusk - startDusk);
}

export class AtmosphereLayer {
  /** Screen-space pass mounted directly on stage (above worldContainer). */
  public readonly screenLayer = new Container();
  /** World-space container mounted inside worldContainer for drifting 60 FPS cloud shadows. */
  public readonly cloudShadowLayer = new Container();
  /** World-space graphics mounted in terrainLayer for 6 FPS rain splash rings. */
  public readonly rainRippleLayer = new Graphics();
  /** Legacy compatibility empty container (glows now render above twilight inside screenLayer). */
  public readonly worldGlowLayer = new Container();

  private seasonOverlay = new Graphics();
  private sunTintOverlay = new Graphics();
  private weatherOverlay = new Graphics();
  /** Camera-synced additive glow layer placed ABOVE twilight tint overlay (Guardrail #2). */
  private glowOverlayLayer = new Container();
  /** Camera-synced world-space seasonal air motes pool (max 24, viewport-culled). */
  private moteWorldLayer = new Container();
  private depthGradientSprite: Sprite;
  private paperGrainSprite: TilingSprite;

  private registry: SpriteRegistry;
  private clouds: CloudShadow[] = [];
  private glowAnchors: GlowAnchor[] = [];
  private rainDrops: RainDrop[] = [];
  private rainRings: RainSurfaceRing[] = [];
  private airMotes: AirMote[] = [];

  private waterTiles: TileCenter[] = [];
  private cobbleTiles: TileCenter[] = [];
  private isFarmMap = true;
  private isInterior = false;
  private isGlasshouse = false;
  private skylightOverlay = new Graphics();

  private viewW = 1280;
  private viewH = 720;
  private worldW: number;
  private worldH: number;
  private lastSunKey = '';
  private lastSeasonKey = '';
  private lastMoteMode: 'petal' | 'firefly' | 'leaf' | 'mist' | 'pollen' | '' = '';
  private rng: RngFn;
  private gradeBuf: SunTintGrade = {
    morningCoolAlpha: 0,
    dayWarmAlpha: 0,
    goldenAlpha: 0,
    twilightAlpha: 0,
    duskGlowFactor: 0,
  };

  constructor(
    registry: SpriteRegistry,
    map: WorldMapConfig,
    viewW: number,
    viewH: number,
    tiles?: readonly (readonly TileData[])[]
  ) {
    this.registry = registry;
    this.worldW = map.cols * TILE_SIZE;
    this.worldH = map.rows * TILE_SIZE;
    this.viewW = viewW;
    this.viewH = viewH;
    this.rng = createSeededRng(hashSeed('atmosphere-layer-v75', this.worldW, this.worldH));

    this.screenLayer.eventMode = 'none';
    this.screenLayer.interactiveChildren = false;
    this.cloudShadowLayer.eventMode = 'none';
    this.cloudShadowLayer.interactiveChildren = false;
    this.worldGlowLayer.eventMode = 'none';
    this.worldGlowLayer.interactiveChildren = false;
    this.glowOverlayLayer.eventMode = 'none';
    this.glowOverlayLayer.interactiveChildren = false;
    this.moteWorldLayer.eventMode = 'none';
    this.moteWorldLayer.interactiveChildren = false;
    this.rainRippleLayer.eventMode = 'none';

    // Top-to-bottom subtle atmospheric depth wash
    this.depthGradientSprite = new Sprite(registry.depth_gradient);
    this.depthGradientSprite.width = viewW;
    this.depthGradientSprite.height = viewH;
    this.depthGradientSprite.eventMode = 'none';

    // Seamless full-viewport world-locked Global Paper-Grain overlay (~5.5% warm tooth)
    this.paperGrainSprite = new TilingSprite({
      texture: registry.paper_grain,
      width: viewW,
      height: viewH,
    });
    this.paperGrainSprite.alpha = 0.055;
    this.paperGrainSprite.eventMode = 'none';
    if (this.paperGrainSprite.texture.source) {
      this.paperGrainSprite.texture.source.addressMode = 'repeat';
    }

    // Strict Guardrail #2 Z-Order inside screenLayer:
    // seasonOverlay -> sunTintOverlay (morning/day/golden/twilight) -> weatherOverlay
    // -> glowOverlayLayer (warm additive pools ABOVE twilight!) -> moteWorldLayer -> depthGradient -> paperGrain
    this.screenLayer.addChild(
      this.seasonOverlay,
      this.sunTintOverlay,
      this.skylightOverlay,
      this.weatherOverlay,
      this.glowOverlayLayer,
      this.moteWorldLayer,
      this.depthGradientSprite,
      this.paperGrainSprite
    );

    this.initPools(registry);
    this.configureForMap(map, registry, tiles);
  }

  private initPools(registry: SpriteRegistry): void {
    // 1. 3 drifting cloud shadow blobs (smooth 60 FPS drift across world bounds)
    this.clouds = [];
    for (let i = 0; i < CLOUD_SHADOW_COUNT; i++) {
      const sp = new Sprite(registry.cloud_shadow);
      sp.anchor.set(0.5, 0.5);
      const scaleX = 1.45 + i * 0.35;
      const scaleY = 1.2 + (i % 2) * 0.28;
      const baseAlpha = 0.085 + (i % 3) * 0.015; // ~0.085–0.115
      sp.scale.set(scaleX, scaleY);
      sp.alpha = baseAlpha;
      this.cloudShadowLayer.addChild(sp);
      this.clouds.push({
        sprite: sp,
        x: (i / CLOUD_SHADOW_COUNT) * Math.max(1200, this.worldW),
        y: (0.2 + i * 0.28) * Math.max(800, this.worldH),
        vx: 18 + i * 4.5,
        vy: 7.5 + i * 1.8,
        baseAlpha,
        scaleX,
        scaleY,
      });
    }

    // 2. Pooled rain streaks (screen-space)
    this.rainDrops = [];
    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      this.rainDrops.push({
        x: this.rng() * 1600,
        y: this.rng() * 1000,
        len: 12 + this.rng() * 12,
        speed: 480 + this.rng() * 220,
      });
    }

    // 3. Pooled 6 FPS rain surface rings (max 20, strictly viewport-culled to stream & cobblestones)
    this.rainRings = [];
    for (let i = 0; i < RAIN_RING_POOL_SIZE; i++) {
      this.rainRings.push({
        x: 0,
        y: 0,
        age: this.rng() * 0.9,
        maxAge: 0.65 + this.rng() * 0.4,
        surface: 'water',
        active: false,
      });
    }

    // 4. Unified pooled seasonal/misty air motes (max 24, zero per-frame allocations)
    this.airMotes = [];
    for (let i = 0; i < AIR_MOTE_POOL_SIZE; i++) {
      const sp = new Sprite(registry.particle_petal);
      sp.anchor.set(0.5, 0.5);
      sp.visible = false;
      this.moteWorldLayer.addChild(sp);
      this.airMotes.push({
        sprite: sp,
        x: this.rng() * this.worldW,
        y: this.rng() * this.worldH,
        vx: -14 - this.rng() * 16,
        vy: 10 + this.rng() * 16,
        phase: this.rng() * Math.PI * 2,
        swayAmp: 12 + this.rng() * 14,
        rotSpeed: (this.rng() - 0.5) * 1.4,
        baseScale: 0.75 + this.rng() * 0.45,
        kind: 'petal',
      });
    }
  }

  /** Reconfigures glows, cloud bounds, water/cobble surface caches, and resets pooled FX on map warp. */
  public configureForMap(
    map: WorldMapConfig,
    registry: SpriteRegistry,
    tiles?: readonly (readonly TileData[])[]
  ): void {
    this.registry = registry;
    this.worldW = map.cols * TILE_SIZE;
    this.worldH = map.rows * TILE_SIZE;
    this.isFarmMap = map.id === 'hillside_farm';
    this.isInterior = Boolean(map.isInterior);
    this.isGlasshouse = Boolean(map.isGlasshouse);
    this.lastSunKey = '';
    this.lastSeasonKey = '';
    this.skylightOverlay.clear();

    // Dispose previous map's glow sprites (shared `glow_warm` texture stays owned by registry)
    for (let i = 0; i < this.glowAnchors.length; i++) {
      this.glowAnchors[i].sprite.destroy();
    }
    this.glowAnchors.length = 0;

    const addGlow = (
      x: number,
      y: number,
      baseScale: number,
      phase: number,
      kind: GlowAnchor['kind']
    ) => {
      const sp = new Sprite(registry.glow_warm);
      sp.anchor.set(0.5, 0.5);
      sp.blendMode = 'add';
      sp.position.set(x, y);
      sp.scale.set(baseScale);
      sp.alpha = 0;
      sp.visible = false;
      this.glowOverlayLayer.addChild(sp);
      this.glowAnchors.push({ sprite: sp, x, y, baseScale, phase, kind });
    };

    if (this.isInterior) {
      // Interior warm hearths & lantern pools
      for (const bld of map.buildings) {
        if (bld.prop === 'hearth_fireplace' || bld.prop === 'roastery_hearth') {
          addGlow(
            (bld.anchor.tx + 1) * TILE_SIZE,
            (bld.anchor.ty + 0.75) * TILE_SIZE,
            1.28,
            0.7,
            'roaster'
          );
        } else if (bld.prop === 'roaster') {
          addGlow(
            (bld.anchor.tx + 1) * TILE_SIZE,
            (bld.anchor.ty + 0.6) * TILE_SIZE,
            0.88,
            1.9,
            'roaster'
          );
        }
      }
      if (map.id === 'wet_mill_interior') {
        addGlow(3.5 * TILE_SIZE, 2.2 * TILE_SIZE, 0.85, 0.3, 'cabin');
        addGlow(10.5 * TILE_SIZE, 2.2 * TILE_SIZE, 0.85, 1.4, 'cabin');
      }
    } else if (this.isFarmMap) {
      const lm = getMapLandmarks(ACTIVE_MAP);
      addGlow(
        (lm.cabinDoor.tx + 0.5) * TILE_SIZE + 36,
        (lm.cabinDoor.ty + 1) * TILE_SIZE - 92,
        0.92,
        0.2,
        'cabin'
      );
      addGlow(
        (lm.cabinDoor.tx + 0.5) * TILE_SIZE - 22,
        (lm.cabinDoor.ty + 1) * TILE_SIZE - 56,
        0.64,
        1.1,
        'porch'
      );
      addGlow(
        (lm.roasterAnchor.tx + 1) * TILE_SIZE - 2,
        (lm.roasterAnchor.ty + 1) * TILE_SIZE - 42,
        0.74,
        2.3,
        'roaster'
      );
    } else {
      // Highland Village streetlamps
      for (const prop of map.villageProps ?? []) {
        if (prop.prop !== 'lamp_post') continue;
        addGlow(
          (prop.tx + 0.5) * TILE_SIZE,
          (prop.ty + 1) * TILE_SIZE - 66,
          0.78,
          prop.tx * 0.63 + prop.ty * 0.91,
          'lamp'
        );
      }
      // Bramble Bakery, Supply Shop, AND every Village Cottage window glow warmly at dusk
      for (const bld of map.buildings) {
        if (bld.prop === 'bakery' || bld.prop === 'supply_shop') {
          addGlow(
            (bld.anchor.tx + 1.0) * TILE_SIZE,
            (bld.anchor.ty + 1) * TILE_SIZE - 42,
            0.94,
            bld.anchor.tx * 0.41,
            'bakery'
          );
        } else if (bld.prop === 'cottage_sage' || bld.prop === 'cottage_ochre') {
          addGlow(
            (bld.anchor.tx + 1.15) * TILE_SIZE,
            (bld.anchor.ty + 1) * TILE_SIZE - 48,
            0.76,
            bld.anchor.tx * 0.53 + bld.anchor.ty * 0.27,
            'cottage'
          );
        }
      }
    }

    // Re-distribute clouds across the new map dimensions
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x = ((i + 0.25) / this.clouds.length) * this.worldW;
      c.y = (0.18 + i * 0.3) * this.worldH;
      c.sprite.position.set(c.x, c.y);
    }

    // Cache water & Market Square cobblestone tiles once per map for rain rings & Summer fireflies
    this.waterTiles.length = 0;
    this.cobbleTiles.length = 0;
    if (tiles) {
      for (let ty = 0; ty < tiles.length; ty++) {
        const row = tiles[ty];
        for (let tx = 0; tx < row.length; tx++) {
          if (row[tx].terrain === 'water') {
            this.waterTiles.push({
              wx: (tx + 0.5) * TILE_SIZE,
              wy: (ty + 0.5) * TILE_SIZE,
            });
          }
        }
      }
    }
    for (const r of map.cobbleRects ?? []) {
      for (let ty = r.minTy; ty <= r.maxTy; ty++) {
        for (let tx = r.minTx; tx <= r.maxTx; tx++) {
          this.cobbleTiles.push({
            wx: (tx + 0.5) * TILE_SIZE,
            wy: (ty + 0.5) * TILE_SIZE,
          });
        }
      }
    }

    // Reset pooled rain rings & air motes cleanly for new map bounds
    for (let i = 0; i < this.rainRings.length; i++) {
      this.rainRings[i].active = false;
      this.rainRings[i].age = this.rng() * 0.6;
    }
    this.rainRippleLayer.clear();
    this.lastMoteMode = '';
    for (let i = 0; i < this.airMotes.length; i++) {
      const m = this.airMotes[i];
      m.x = this.rng() * this.worldW;
      m.y = this.rng() * this.worldH;
      m.sprite.visible = false;
    }
  }

  public resize(viewW: number, viewH: number): void {
    this.viewW = viewW;
    this.viewH = viewH;
    this.depthGradientSprite.width = viewW;
    this.depthGradientSprite.height = viewH;
    this.paperGrainSprite.width = viewW;
    this.paperGrainSprite.height = viewH;
    this.lastSunKey = '';
    this.lastSeasonKey = '';
  }

  /** Locks viewport paper-grain TilingSprite strictly to world coordinates (zero allocations). */
  public syncPaperGrainWorldLock(camX: number, camY: number, zoom: number): void {
    const safeZoom = zoom > 0.01 ? zoom : 1;
    const texW = this.paperGrainSprite.texture.width || 256;
    const texH = this.paperGrainSprite.texture.height || 256;
    const periodX = Math.max(1, texW * safeZoom);
    const periodY = Math.max(1, texH * safeZoom);
    const rawX = Math.round(this.viewW * 0.5 - camX * safeZoom);
    const rawY = Math.round(this.viewH * 0.5 - camY * safeZoom);
    const wrappedX = ((rawX % periodX) + periodX) % periodX;
    const wrappedY = ((rawY % periodY) + periodY) % periodY;
    this.paperGrainSprite.tileScale.set(safeZoom, safeZoom);
    this.paperGrainSprite.tilePosition.set(wrappedX, wrappedY);
  }

  public update(
    dt: number,
    clock: SteppedClock,
    weather: WeatherType,
    season: SeasonType,
    timeMinutes: number,
    roasterHeatLevel: number,
    camX: number,
    camY: number,
    zoom: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    const safeZoom = zoom > 0.01 ? zoom : 1;
    const offsetX = this.viewW * 0.5 - camX * safeZoom;
    const offsetY = this.viewH * 0.5 - camY * safeZoom;

    // Keep camera-synced screen-space world layers locked to camera with zero allocations
    this.glowOverlayLayer.scale.set(safeZoom);
    this.glowOverlayLayer.position.set(offsetX, offsetY);
    this.moteWorldLayer.scale.set(safeZoom);
    this.moteWorldLayer.position.set(offsetX, offsetY);

    this.syncPaperGrainWorldLock(camX, camY, safeZoom);
    this.updateCloudShadows(dt, weather, clock.reducedMotion);
    this.drawSeasonWash(season);
    this.drawSunTintAndGlows(
      clock.elapsed,
      timeMinutes,
      weather,
      roasterHeatLevel,
      minX,
      maxX,
      minY,
      maxY
    );
    this.updateSeasonalMotes(dt, clock, weather, season, timeMinutes, minX, maxX, minY, maxY);
    this.drawWeatherAndRainRings(dt, clock, weather, minX, maxX, minY, maxY);
  }

  /** Smooth 60 FPS drifting cloud shadows across terrain & rooftops (disabled indoors & in Rain). */
  private updateCloudShadows(dt: number, weather: WeatherType, reducedMotion: boolean): void {
    const showClouds = !this.isInterior && weather !== 'rainy';
    this.cloudShadowLayer.visible = showClouds;
    if (!showClouds) return;

    const speedMul = reducedMotion ? 0.4 : 1.0;
    const weatherAlphaMul = weather === 'misty' ? 0.65 : 1.0;
    const padX = 360;
    const padY = 240;

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += c.vx * speedMul * dt;
      c.y += c.vy * speedMul * dt;
      if (c.x > this.worldW + padX) {
        c.x = -padX;
        c.y = (0.1 + ((i * 0.37 + 0.13) % 0.8)) * this.worldH;
      }
      if (c.y > this.worldH + padY) {
        c.y = -padY;
      }
      c.sprite.position.set(c.x, c.y);
      c.sprite.alpha = c.baseAlpha * weatherAlphaMul;
    }
  }

  private drawSeasonWash(season: SeasonType): void {
    const seasonKey = `${season}:${this.viewW}x${this.viewH}`;
    if (seasonKey === this.lastSeasonKey) return;
    this.lastSeasonKey = seasonKey;
    this.seasonOverlay.clear();
    if (season === 'summer') {
      this.seasonOverlay
        .rect(0, 0, this.viewW, this.viewH)
        .fill({ color: 0xf4c542, alpha: 0.04 });
    } else if (season === 'autumn') {
      this.seasonOverlay
        .rect(0, 0, this.viewW, this.viewH)
        .fill({ color: 0xd47626, alpha: 0.065 });
    }
  }

  /**
   * Applies 4-phase dynamic sun tint grading (`06:00–09:00` cool morning, `09:00–15:30` warm neutral,
   * `15:30–18:30` golden amber, `18:30+` twilight indigo) and fades warm radial glows ABOVE twilight.
   */
  private drawSunTintAndGlows(
    elapsed: number,
    timeMinutes: number,
    weather: WeatherType,
    roasterHeatLevel: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    const grade = computeSunTintCurve(timeMinutes, this.gradeBuf);
    const sunKey = `${this.isInterior ? 'I' : 'E'}:${this.isGlasshouse ? 'G' : 'N'}:${Math.round(timeMinutes / 5)}:${weather}:${this.viewW}x${this.viewH}`;
    if (sunKey !== this.lastSunKey) {
      this.lastSunKey = sunKey;
      this.sunTintOverlay.clear();
      this.skylightOverlay.clear();

      if (this.isInterior && !this.isGlasshouse) {
        // Warm cozy indoor lighting with gentle twilight dampening
        this.sunTintOverlay
          .rect(0, 0, this.viewW, this.viewH)
          .fill({ color: 0xf4c88c, alpha: 0.055 });
        if (grade.twilightAlpha > 0.01) {
          this.sunTintOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0x1b2438, alpha: grade.twilightAlpha * 0.45 });
        }
      } else {
        // Suppress sunny daylight washes slightly when raining so rain looks crisp & atmospheric
        const sunMul = weather === 'rainy' ? 0.35 : weather === 'misty' ? 0.72 : 1.0;

        if (grade.morningCoolAlpha * sunMul > 0.004) {
          this.sunTintOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0x6f98c4, alpha: grade.morningCoolAlpha * sunMul });
        }
        if (grade.dayWarmAlpha * sunMul > 0.004) {
          this.sunTintOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0xfff3d4, alpha: grade.dayWarmAlpha * sunMul });
        }
        if (grade.goldenAlpha * sunMul > 0.004) {
          this.sunTintOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0xd97a38, alpha: grade.goldenAlpha * sunMul });
        }
        if (grade.twilightAlpha > 0.004) {
          this.sunTintOverlay
            .rect(0, 0, this.viewW, this.viewH)
            .fill({ color: 0x1b2a47, alpha: grade.twilightAlpha * (this.isGlasshouse ? 0.72 : 1) });
        }

        // Glasshouse diagonal sunlit skylight sunbeams (softened on rainy/dusk hours)
        if (this.isGlasshouse) {
          const beamStrength =
            Math.max(0.18, 1 - grade.twilightAlpha * 2.2) * (weather === 'rainy' ? 0.45 : 1.0);
          const beamAlpha = 0.095 * beamStrength;
          const beamColor = grade.goldenAlpha > 0.04 ? 0xffe4a1 : 0xfff9db;
          for (let i = 0; i < 4; i++) {
            const bx = this.viewW * (0.14 + i * 0.24);
            const bw = this.viewW * 0.11;
            this.skylightOverlay
              .poly(
                [
                  bx,
                  0,
                  bx + bw,
                  0,
                  bx + bw - this.viewH * 0.28,
                  this.viewH,
                  bx - this.viewH * 0.28,
                  this.viewH,
                ],
                true
              )
              .fill({ color: beamColor, alpha: beamAlpha });
          }
        }
      }
    }

    const overcastBoost = weather === 'rainy' ? 0.32 : weather === 'misty' ? 0.16 : 0;
    const duskRamp = grade.duskGlowFactor; // smoothly ramps 17:30 -> 19:15

    for (let i = 0; i < this.glowAnchors.length; i++) {
      const g = this.glowAnchors[i];
      // Frustum cull offscreen glow pools
      if (g.x < minX - 180 || g.x > maxX + 180 || g.y < minY - 180 || g.y > maxY + 180) {
        g.sprite.visible = false;
        continue;
      }

      // Stepped 8 FPS hearth flicker indoors, smooth flicker outdoors
      const tFlicker = this.isInterior ? Math.floor(elapsed * 8) / 8 : elapsed;
      const flicker =
        0.92 + Math.sin(tFlicker * 4.9 + g.phase) * 0.05 + Math.cos(tFlicker * 8.3 + g.phase) * 0.025;

      let base = this.isInterior
        ? 0.56 + duskRamp * 0.26
        : Math.max(overcastBoost * 0.85, duskRamp * 0.88);
      if (g.kind === 'porch') {
        base *= 0.72;
      } else if (g.kind === 'roaster') {
        base = this.isInterior
          ? Math.max(0.68, roasterHeatLevel * 0.96)
          : Math.max(roasterHeatLevel * 0.96, duskRamp * 0.62, overcastBoost * 0.45);
      } else if (g.kind === 'bakery') {
        const morningBake = timeMinutes >= 6 * 60 && timeMinutes <= 11 * 60 ? 0.24 : 0;
        base = Math.max(base, morningBake);
      } else if (g.kind === 'cottage') {
        base *= 0.76;
      }

      const alpha = Math.min(0.92, base * flicker);
      g.sprite.visible = alpha > 0.008;
      if (g.sprite.visible) {
        g.sprite.alpha = alpha;
        g.sprite.scale.set((g.baseScale + base * 0.28) * flicker);
      }
    }
  }

  /**
   * Pooled Seasonal, Misty & Glasshouse Golden Pollen Air Motes (max 24, zero allocations).
   */
  private updateSeasonalMotes(
    dt: number,
    clock: SteppedClock,
    weather: WeatherType,
    season: SeasonType,
    timeMinutes: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    // Standard opaque interiors suppress outdoor air motes completely
    if (this.isInterior && !this.isGlasshouse) {
      this.moteWorldLayer.visible = false;
      return;
    }

    // Rainy weather hides outdoor petals/leaves, but Glasshouse keeps calm indoor golden pollen
    if (weather === 'rainy' && !this.isGlasshouse) {
      this.moteWorldLayer.visible = false;
      return;
    }

    const isWinterReady = (season as string) === 'winter';
    const isSummerDusk = season === 'summer' && timeMinutes >= 17 * 60;
    const mode: 'petal' | 'firefly' | 'leaf' | 'mist' | 'pollen' = this.isGlasshouse
      ? 'pollen'
      : weather === 'misty' || isWinterReady
        ? 'mist'
        : season === 'autumn'
          ? 'leaf'
          : isSummerDusk
            ? 'firefly'
            : 'petal';

    this.moteWorldLayer.visible = true;

    const maxActive = clock.reducedMotion ? 8 : mode === 'mist' ? 14 : AIR_MOTE_POOL_SIZE;
    const speedMul = clock.reducedMotion ? 0.5 : 1.0;

    // Re-skin pooled sprites only when seasonal/weather mote mode changes (zero allocations)
    if (mode !== this.lastMoteMode) {
      this.lastMoteMode = mode;
      for (let i = 0; i < this.airMotes.length; i++) {
        const m = this.airMotes[i];
        m.kind = mode;
        m.sprite.blendMode = mode === 'firefly' ? 'add' : 'normal';
        m.sprite.rotation = 0;
        if (mode === 'pollen') {
          m.sprite.texture = this.registry.particle_firefly;
          m.sprite.tint = 0xffeaa3;
          m.sprite.blendMode = 'add';
          m.baseScale = 0.36 + this.rng() * 0.28;
          m.vx = -4 - this.rng() * 6;
          m.vy = 5 + this.rng() * 7;
        } else if (mode === 'mist') {
          m.sprite.texture = this.registry.particle_mist;
          m.sprite.tint = 0xffffff;
          m.baseScale = 1.15 + this.rng() * 0.9;
          m.vx = 10 + this.rng() * 14;
          m.vy = (this.rng() - 0.5) * 4;
        } else if (mode === 'leaf') {
          m.sprite.texture = this.registry.particle_leaf;
          m.sprite.tint = AUTUMN_LEAF_TINTS[i % AUTUMN_LEAF_TINTS.length];
          m.baseScale = (0.75 + this.rng() * 0.42) * WORLD_SPRITE_SCALE;
          m.vx = -18 - this.rng() * 20;
          m.vy = 16 + this.rng() * 18;
        } else if (mode === 'firefly') {
          m.sprite.texture = this.registry.particle_firefly;
          m.sprite.tint = 0xfff3a8;
          m.baseScale = 0.55 + this.rng() * 0.45;
          m.vx = (this.rng() - 0.5) * 14;
          m.vy = (this.rng() - 0.5) * 12;
          // Anchor Summer fireflies near stream/water tiles when available
          if (this.waterTiles.length > 0) {
            const wt = this.waterTiles[i % this.waterTiles.length];
            m.x = wt.wx + (this.rng() - 0.5) * 180;
            m.y = wt.wy + (this.rng() - 0.5) * 140;
          }
        } else {
          m.sprite.texture = this.registry.particle_petal;
          m.sprite.tint = SPRING_PETAL_TINTS[i % SPRING_PETAL_TINTS.length];
          m.baseScale = (0.7 + this.rng() * 0.4) * WORLD_SPRITE_SCALE;
          m.vx = -12 - this.rng() * 14;
          m.vy = 10 + this.rng() * 12;
        }
        m.sprite.scale.set(m.baseScale);
      }
    }

    const spanW = Math.max(320, maxX - minX);
    const spanH = Math.max(240, maxY - minY);
    const tEnv = clock.envStep;

    for (let i = 0; i < this.airMotes.length; i++) {
      const m = this.airMotes[i];
      if (i >= maxActive) {
        m.sprite.visible = false;
        continue;
      }

      if (mode === 'firefly') {
        m.x += (m.vx + Math.cos(tEnv * 1.3 + m.phase) * 10) * speedMul * dt;
        m.y += (m.vy + Math.sin(tEnv * 1.7 + m.phase) * 9) * speedMul * dt;
        // Keep fireflies loosely tethered near water bank if they drift too far out of view
        if (m.x < minX - 60 || m.x > maxX + 60 || m.y < minY - 60 || m.y > maxY + 60) {
          if (this.waterTiles.length > 0) {
            // Pick a visible water tile if one exists, otherwise wrap into viewport
            let placed = false;
            const start = Math.floor(this.rng() * this.waterTiles.length);
            for (let k = 0; k < Math.min(10, this.waterTiles.length); k++) {
              const wt = this.waterTiles[(start + k) % this.waterTiles.length];
              if (wt.wx >= minX && wt.wx <= maxX && wt.wy >= minY && wt.wy <= maxY) {
                m.x = wt.wx + (this.rng() - 0.5) * 150;
                m.y = wt.wy + (this.rng() - 0.5) * 120;
                placed = true;
                break;
              }
            }
            if (!placed) {
              m.x = minX + this.rng() * spanW;
              m.y = minY + this.rng() * spanH;
            }
          } else {
            m.x = minX + this.rng() * spanW;
            m.y = minY + this.rng() * spanH;
          }
        }
        const pulse = 0.25 + 0.72 * Math.max(0, Math.sin(tEnv * 2.6 + m.phase));
        m.sprite.visible = true;
        m.sprite.position.set(m.x, m.y);
        m.sprite.alpha = pulse;
        continue;
      }

      // Drifting Spring petals, Autumn leaves, Misty wisps & Glasshouse golden pollen
      m.x += (m.vx + Math.sin(tEnv * 1.4 + m.phase) * m.swayAmp) * speedMul * dt;
      m.y += m.vy * speedMul * dt;

      if (m.x < minX - 40) m.x = maxX + 20 + this.rng() * 40;
      else if (m.x > maxX + 60) m.x = minX - 20 - this.rng() * 40;
      if (m.y > maxY + 40) {
        m.y = minY - 16 - this.rng() * 40;
        m.x = minX + this.rng() * spanW;
      } else if (m.y < minY - 60) {
        m.y = maxY + 16;
      }

      m.sprite.visible = true;
      m.sprite.position.set(m.x, m.y);
      if (mode === 'pollen') {
        m.sprite.alpha = 0.34 + Math.sin(tEnv * 1.8 + m.phase) * 0.22;
      } else if (mode === 'mist') {
        m.sprite.alpha = 0.22 + Math.sin(tEnv * 0.9 + m.phase) * 0.08;
      } else {
        m.sprite.alpha = mode === 'leaf' ? 0.84 : 0.76;
        if (clock.envTicked) {
          m.sprite.rotation = tEnv * m.rotSpeed + m.phase;
        }
      }
    }
  }

  /**
   * Draws rain streaks / misty horizon bands plus 6 FPS (`waterStep`) pooled expanding splash rings
   * targeted strictly onto visible stream tiles and Market Square cobblestones (suppressed indoors).
   */
  private drawWeatherAndRainRings(
    dt: number,
    clock: SteppedClock,
    weather: WeatherType,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    const overlay = this.weatherOverlay;
    overlay.clear();

    if (this.isInterior || weather === 'sunny') {
      this.rainRippleLayer.clear();
      return;
    }

    if (weather === 'misty') {
      this.rainRippleLayer.clear();
      overlay.rect(0, 0, this.viewW, this.viewH).fill({ color: 0x627c98, alpha: 0.06 });
      const bands = [
        { yFrac: 0.08, h: 92, speed: 12, phase: 0, alpha: 0.16 },
        { yFrac: 0.22, h: 74, speed: -9, phase: 220, alpha: 0.12 },
        { yFrac: 0.84, h: 84, speed: 10, phase: 410, alpha: 0.12 },
      ];
      for (let i = 0; i < bands.length; i++) {
        const band = bands[i];
        const span = this.viewW + 460;
        const rawX = (((clock.elapsed * band.speed + band.phase) % span) + span) % span;
        const bx = rawX - 230;
        const by = band.yFrac * this.viewH;
        overlay
          .ellipse(bx, by, 260, band.h * 0.55)
          .fill({ color: 0xeaf0f5, alpha: band.alpha });
        overlay
          .ellipse(bx + this.viewW * 0.55, by + 18, 290, band.h * 0.48)
          .fill({ color: 0xeaf0f5, alpha: band.alpha * 0.82 });
      }
      return;
    }

    // Rainy weather: cool highland shower wash + diagonal streaks
    overlay.rect(0, 0, this.viewW, this.viewH).fill({ color: 0x1d344e, alpha: 0.14 });
    const dropLimit = clock.reducedMotion ? 32 : RAIN_DROP_COUNT;
    const windX = -150;
    for (let i = 0; i < dropLimit; i++) {
      const drop = this.rainDrops[i];
      drop.x += windX * dt;
      drop.y += drop.speed * dt;
      if (drop.y > this.viewH + 24 || drop.x < -30) {
        drop.x = this.rng() * (this.viewW + 240);
        drop.y = -20 - this.rng() * 80;
      }
      overlay
        .moveTo(drop.x, drop.y)
        .lineTo(drop.x - drop.len * 0.28, drop.y + drop.len)
        .stroke({ width: 1.5, color: 0xd9eeff, alpha: 0.5, cap: 'round' });
    }

    // Advance age smoothly, but redraw rain surface rings ONLY on `waterStep` (6 FPS in Storybook mode)
    for (let i = 0; i < this.rainRings.length; i++) {
      const rip = this.rainRings[i];
      rip.age += dt;
      if (!rip.active || rip.age >= rip.maxAge) {
        rip.age = 0;
        rip.maxAge = 0.62 + this.rng() * 0.42;
        rip.active = this.tryRespawnRainRing(rip, minX, maxX, minY, maxY);
      }
    }

    if (!clock.waterTicked) return;

    const ripples = this.rainRippleLayer;
    ripples.clear();

    for (let i = 0; i < this.rainRings.length; i++) {
      const rip = this.rainRings[i];
      if (!rip.active) continue;
      if (rip.x < minX || rip.x > maxX || rip.y < minY || rip.y > maxY) continue;
      const p = Math.min(1, rip.age / rip.maxAge);
      if (rip.surface === 'water') {
        // Concentric expanding dual splash ring on stream water
        const rOuter = 3.5 + p * 12.5;
        const aOuter = (1 - p) * 0.56;
        ripples
          .ellipse(rip.x, rip.y, rOuter, rOuter * 0.52)
          .stroke({ width: 1.45, color: 0xe6f6ff, alpha: aOuter });
        if (p > 0.24) {
          const pInner = (p - 0.24) / 0.76;
          const rInner = 2.0 + pInner * 7.5;
          ripples
            .ellipse(rip.x, rip.y, rInner, rInner * 0.52)
            .stroke({ width: 1.1, color: 0xffffff, alpha: (1 - pInner) * 0.42 });
        }
      } else {
        // Tiny crisp wet splash crown on Market Square cobblestones
        const r = 2.5 + p * 7.5;
        const a = (1 - p) * 0.42;
        ripples
          .ellipse(rip.x, rip.y, r, r * 0.46)
          .stroke({ width: 1.25, color: 0xdff2ff, alpha: a });
        if (p < 0.4) {
          const hop = (1 - p / 0.4) * 5;
          ripples.circle(rip.x - 3, rip.y - hop, 1.1).fill({ color: 0xeef8ff, alpha: a });
          ripples.circle(rip.x + 3.2, rip.y - hop * 0.8, 1.0).fill({ color: 0xeef8ff, alpha: a });
        }
      }
    }
  }

  /** Picks a visible stream tile (or occasional Market Square cobblestone tile) inside the viewport. */
  private tryRespawnRainRing(
    rip: RainSurfaceRing,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): boolean {
    const pickCobble = this.cobbleTiles.length > 0 && this.rng() < 0.36;
    const list = pickCobble ? this.cobbleTiles : this.waterTiles;
    if (list.length > 0) {
      const start = Math.floor(this.rng() * list.length);
      const tries = Math.min(18, list.length);
      for (let k = 0; k < tries; k++) {
        const cell = list[(start + k) % list.length];
        if (cell.wx >= minX && cell.wx <= maxX && cell.wy >= minY && cell.wy <= maxY) {
          rip.x = cell.wx + (this.rng() - 0.5) * (TILE_SIZE * 0.65);
          rip.y = cell.wy + (this.rng() - 0.5) * (TILE_SIZE * 0.65);
          rip.surface = pickCobble ? 'cobble' : 'water';
          return true;
        }
      }
    }
    return false;
  }
}
