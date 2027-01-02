/**
 * Hearth & Roast — Ambient Wildlife & Critter System (Phase 7.5).
 *
 * Strictly zero-collision, pooled, viewport-culled, deterministic (`prng.ts` only),
 * and zero per-frame heap allocations inside `update(...)`:
 *  1. Scatter Birds (`5` pooled): perched on fences, cottage roofs & Market Square ledges;
 *     spook when player walks within `2.2` tiles with snappy 15 FPS (`fastStep`) wing flaps.
 *  2. Pollinators (`max 8` pooled bees & butterflies): orbit blooming coffee bushes (`cropStage === 2`)
 *     on Hillside Farm AND terracotta flower planters in Highland Village; suppressed in rain/dusk.
 *  3. Stream Trout (`2` pooled): dark fish silhouettes darting smoothly beneath stream footbridges.
 *  4. Sleepy Bramble Bakery Cat (`1` sprite, `highland_town` only): curled on the sunny bakery stoop,
 *     gently breathing & tail-flicking at 6 FPS (`waterStep`); sheltered indoors during rain.
 */

import { Container, Sprite } from 'pixi.js';
import type { WorldMapConfig } from '../data/maps/worldMapTypes';
import { getRiverBankX } from './art/riverSpline';
import { TILE_SIZE, WORLD_SPRITE_SCALE, computeSortZIndex } from './coords';
import { createSeededRng, hashSeed, RngFn } from './prng';
import { SpriteRegistry } from './spriteRegistry';
import { SteppedClock } from './steppedClock';
import type { TileData, WeatherType } from './worldConfig';

interface PerchPoint {
  x: number;
  y: number;
}

interface ScatterBird {
  sprite: Sprite;
  perchX: number;
  perchY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: 'perched' | 'fleeing' | 'gone';
  facing: 1 | -1;
  phase: number;
  awayTimer: number;
  active: boolean;
}

interface PollinatorAnchor {
  x: number;
  y: number;
}

interface Pollinator {
  sprite: Sprite;
  kind: 'bee' | 'butterfly';
  anchorIndex: number;
  x: number;
  y: number;
  orbitRx: number;
  orbitRy: number;
  speed: number;
  phase: number;
  active: boolean;
}

interface StreamTrout {
  sprite: Sprite;
  x: number;
  y: number;
  baseY: number;
  dirY: 1 | -1;
  speed: number;
  dartTimer: number;
  laneFrac: number;
  active: boolean;
}

const MAX_BIRDS = 5;
const MAX_POLLINATORS = 8;
const MAX_TROUT = 2;
const BIRD_SPOOK_RADIUS = TILE_SIZE * 2.2;
const BIRD_RETURN_RADIUS = TILE_SIZE * 4.5;

export class CritterSystem {
  /** Mounted inside `terrainLayer` above water surface so trout swim cleanly along stream channels. */
  public readonly waterCritterLayer = new Container();
  /** Mounted inside `entityLayer` (Y-sorted) for grounded critters like the Bramble Bakery cat. */
  public readonly entityCritterLayer = new Container();
  /** Mounted inside `worldContainer` above `frontLayer` for roof-perched/flying birds & pollinators. */
  public readonly airCritterLayer = new Container();

  private registry: SpriteRegistry;
  private rng: RngFn;
  private map: WorldMapConfig | null = null;
  private isFarmMap = true;
  private worldW = 24 * TILE_SIZE;
  private worldH = 16 * TILE_SIZE;

  private birds: ScatterBird[] = [];
  private pollinators: Pollinator[] = [];
  private pollinatorAnchors: PollinatorAnchor[] = [];
  private trout: StreamTrout[] = [];
  private bakeryCat: Sprite;
  private bakeryCatX = 0;
  private bakeryCatY = 0;
  private bakeryCatVisibleOnMap = false;

  constructor(registry: SpriteRegistry) {
    this.registry = registry;
    this.rng = createSeededRng(hashSeed('hearth-roast-critters-v75'));

    this.waterCritterLayer.eventMode = 'none';
    this.waterCritterLayer.interactiveChildren = false;
    this.entityCritterLayer.eventMode = 'none';
    this.entityCritterLayer.interactiveChildren = false;
    this.airCritterLayer.eventMode = 'none';
    this.airCritterLayer.interactiveChildren = false;

    // 1. Pre-allocate 5 pooled scatter birds
    for (let i = 0; i < MAX_BIRDS; i++) {
      const sp = new Sprite(registry.critter_bird_perched);
      sp.anchor.set(0.5, 0.85);
      sp.scale.set(WORLD_SPRITE_SCALE);
      sp.visible = false;
      this.airCritterLayer.addChild(sp);
      this.birds.push({
        sprite: sp,
        perchX: 0,
        perchY: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        state: 'perched',
        facing: i % 2 === 0 ? 1 : -1,
        phase: i * 1.47,
        awayTimer: 0,
        active: false,
      });
    }

    // 2. Pre-allocate 8 pooled pollinators (4 bees, 4 butterflies)
    for (let i = 0; i < MAX_POLLINATORS; i++) {
      const kind: 'bee' | 'butterfly' = i % 2 === 0 ? 'bee' : 'butterfly';
      const sp = new Sprite(
        kind === 'bee' ? registry.critter_bee : registry.critter_butterfly_open
      );
      sp.anchor.set(0.5, 0.5);
      sp.scale.set(WORLD_SPRITE_SCALE);
      sp.visible = false;
      this.airCritterLayer.addChild(sp);
      this.pollinators.push({
        sprite: sp,
        kind,
        anchorIndex: i,
        x: 0,
        y: 0,
        orbitRx: 14 + (i % 3) * 8,
        orbitRy: 9 + (i % 2) * 6,
        speed: kind === 'bee' ? 2.4 + (i % 3) * 0.45 : 1.35 + (i % 3) * 0.25,
        phase: i * 1.23,
        active: false,
      });
    }

    // 3. Pre-allocate 2 pooled stream trout
    for (let i = 0; i < MAX_TROUT; i++) {
      const sp = new Sprite(registry.critter_trout);
      sp.anchor.set(0.5, 0.5);
      sp.scale.set(WORLD_SPRITE_SCALE);
      sp.alpha = 0.58;
      sp.visible = false;
      this.waterCritterLayer.addChild(sp);
      this.trout.push({
        sprite: sp,
        x: 0,
        y: 0,
        baseY: 0,
        dirY: i % 2 === 0 ? 1 : -1,
        speed: 24 + i * 10,
        dartTimer: 1.4 + i * 1.1,
        laneFrac: i === 0 ? 0.36 : 0.64,
        active: false,
      });
    }

    // 4. Pre-allocate sleepy Bramble Bakery stoop cat (shown on highland_town)
    this.bakeryCat = new Sprite(registry.critter_cat_0);
    this.bakeryCat.anchor.set(0.5, 0.92);
    this.bakeryCat.scale.set(WORLD_SPRITE_SCALE);
    this.bakeryCat.visible = false;
    this.entityCritterLayer.addChild(this.bakeryCat);
  }

  /** Reconfigures all wildlife perches, trout channels, pollinator anchors & cat stoop on map warp. */
  public configureForMap(
    map: WorldMapConfig,
    tiles: readonly (readonly TileData[])[],
    registry: SpriteRegistry
  ): void {
    this.registry = registry;
    this.map = map;
    this.isFarmMap = map.id === 'hillside_farm';
    this.worldW = map.cols * TILE_SIZE;
    this.worldH = map.rows * TILE_SIZE;
    this.rng = createSeededRng(hashSeed('critters-map', map.id, map.cols, map.rows));

    // Suppress all exterior wildlife cleanly inside building interiors
    if (map.isInterior) {
      for (let i = 0; i < this.birds.length; i++) {
        this.birds[i].active = false;
        this.birds[i].sprite.visible = false;
      }
      for (let i = 0; i < this.trout.length; i++) {
        this.trout[i].active = false;
        this.trout[i].sprite.visible = false;
      }
      for (let i = 0; i < this.pollinators.length; i++) {
        this.pollinators[i].active = false;
        this.pollinators[i].sprite.visible = false;
      }
      this.pollinatorAnchors.length = 0;
      this.bakeryCatVisibleOnMap = false;
      this.bakeryCat.visible = false;
      return;
    }

    // 1. Seed up to 5 scatter bird perches from map fences, roofs, and signposts
    const perches: PerchPoint[] = [];
    if (this.isFarmMap) {
      perches.push(
        { x: 5.5 * TILE_SIZE, y: 2.25 * TILE_SIZE },
        { x: 1.5 * TILE_SIZE, y: 9.4 * TILE_SIZE },
        { x: 10.5 * TILE_SIZE, y: 6.4 * TILE_SIZE },
        { x: 21.5 * TILE_SIZE, y: 7.2 * TILE_SIZE },
        { x: 15.5 * TILE_SIZE, y: 12.4 * TILE_SIZE }
      );
    } else if (map.id === 'processing_terrace') {
      perches.push(
        { x: 12.5 * TILE_SIZE, y: 3.5 * TILE_SIZE },
        { x: 26.5 * TILE_SIZE, y: 4.5 * TILE_SIZE },
        { x: 15.5 * TILE_SIZE, y: 12.5 * TILE_SIZE },
        { x: 25.5 * TILE_SIZE, y: 15.5 * TILE_SIZE }
      );
    } else {
      perches.push(
        { x: 15.5 * TILE_SIZE, y: 10.35 * TILE_SIZE },
        { x: 31.5 * TILE_SIZE, y: 10.35 * TILE_SIZE },
        { x: 17.0 * TILE_SIZE, y: 3.65 * TILE_SIZE },
        { x: 39.5 * TILE_SIZE, y: 4.75 * TILE_SIZE },
        { x: 38.5 * TILE_SIZE, y: 32.45 * TILE_SIZE }
      );
    }

    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      if (i < perches.length) {
        b.active = true;
        b.perchX = perches[i].x;
        b.perchY = perches[i].y;
        b.x = b.perchX;
        b.y = b.perchY;
        b.vx = 0;
        b.vy = 0;
        b.state = 'perched';
        b.facing = i % 2 === 0 ? 1 : -1;
        b.awayTimer = 0;
        b.sprite.texture = registry.critter_bird_perched;
        b.sprite.position.set(b.x, b.y);
        b.sprite.scale.set(b.facing * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);
        b.sprite.alpha = 1;
        b.sprite.visible = true;
      } else {
        b.active = false;
        b.sprite.visible = false;
      }
    }

    // 2. Configure 2 stream trout near the wooden footbridge when water exists
    const hasStream = map.waterCols.length > 0 && map.bridgeRow >= 0;
    const bridgeY = (map.bridgeRow + 0.5) * TILE_SIZE;
    for (let i = 0; i < this.trout.length; i++) {
      const tr = this.trout[i];
      if (hasStream) {
        tr.active = true;
        tr.baseY = bridgeY + (i === 0 ? -48 : 54);
        tr.y = tr.baseY;
        tr.dirY = i === 0 ? 1 : -1;
        tr.dartTimer = 1.2 + i * 1.5;
        tr.x = this.computeStreamCenterX(tr.y, tr.laneFrac);
        tr.sprite.position.set(tr.x, tr.y);
        tr.sprite.visible = true;
      } else {
        tr.active = false;
        tr.sprite.visible = false;
      }
    }

    // 3. Configure sleepy Bramble Bakery stoop cat (`highland_town` only)
    this.bakeryCatVisibleOnMap = map.id === 'highland_town';
    if (this.bakeryCatVisibleOnMap) {
      this.bakeryCatX = 15.32 * TILE_SIZE;
      this.bakeryCatY = 6.26 * TILE_SIZE;
      this.bakeryCat.position.set(this.bakeryCatX, this.bakeryCatY);
      const catZ = computeSortZIndex(this.bakeryCatY, 0);
      this.bakeryCat.zIndex = catZ;
      this.entityCritterLayer.zIndex = catZ;
      this.bakeryCat.visible = true;
    } else {
      this.bakeryCat.visible = false;
    }

    // 4. Sync pollinator anchors from blooming crops & flower planters
    this.syncPollinatorAnchors(tiles);
  }

  /**
   * Refreshes pollinator anchor points whenever Farm tiles mutate (e.g., coffee bush blooms
   * at `cropStage === 2` or is harvested) or on map load (Market Square `planter` props).
   */
  public syncPollinatorAnchors(tiles: readonly (readonly TileData[])[]): void {
    this.pollinatorAnchors.length = 0;

    if (this.map && !this.isFarmMap) {
      // Market Square & North Lane floral terracotta planters
      for (const vp of this.map.villageProps ?? []) {
        if (vp.prop === 'planter') {
          this.pollinatorAnchors.push({
            x: (vp.tx + 0.5) * TILE_SIZE,
            y: (vp.ty + 0.55) * TILE_SIZE - 14,
          });
        }
      }
    }

    // Blooming coffee bushes (`cropStage === 2`, white coffee blossom stage)
    for (let ty = 0; ty < tiles.length; ty++) {
      const row = tiles[ty];
      for (let tx = 0; tx < row.length; tx++) {
        if (row[tx].cropStage === 2) {
          this.pollinatorAnchors.push({
            x: (tx + 0.5) * TILE_SIZE,
            y: (ty + 0.6) * TILE_SIZE - 12,
          });
        }
      }
    }

    // On Farm when no coffee bushes are currently blooming yet, allow 2 gentle meadow pollinators
    // near southern wild bushes so the hillside still feels subtly alive
    if (this.isFarmMap && this.pollinatorAnchors.length === 0 && this.map) {
      const bushes = this.map.bushes;
      const limit = Math.min(2, bushes.length);
      for (let i = 0; i < limit; i++) {
        this.pollinatorAnchors.push({
          x: (bushes[i].tx + 0.5) * TILE_SIZE,
          y: (bushes[i].ty + 0.55) * TILE_SIZE - 12,
        });
      }
    }

    const anchorCount = this.pollinatorAnchors.length;
    for (let i = 0; i < this.pollinators.length; i++) {
      const p = this.pollinators[i];
      if (anchorCount === 0) {
        p.active = false;
        p.sprite.visible = false;
      } else {
        // Assign up to 2 pollinators per anchor, capped at MAX_POLLINATORS (8)
        const maxNeeded = Math.min(MAX_POLLINATORS, Math.max(2, anchorCount * 2));
        p.active = i < maxNeeded;
        p.anchorIndex = i % anchorCount;
        const a = this.pollinatorAnchors[p.anchorIndex];
        p.x = a.x;
        p.y = a.y;
        p.sprite.position.set(p.x, p.y);
      }
    }
  }

  private computeStreamCenterX(wy: number, laneFrac: number): number {
    if (this.isFarmMap) {
      const leftIn = getRiverBankX(wy, 'left', 'inner');
      const rightIn = getRiverBankX(wy, 'right', 'inner');
      return leftIn + (rightIn - leftIn) * laneFrac;
    }
    const leftIn = 6 * TILE_SIZE + 14;
    const rightIn = 8 * TILE_SIZE - 14;
    return leftIn + (rightIn - leftIn) * laneFrac;
  }

  /**
   * Advances wildlife state smoothly at 60 FPS while stepping wing flaps (15 FPS),
   * butterfly wings (12 FPS), bird hops (8 FPS), and bakery cat breathing (6 FPS).
   * Strictly zero heap allocations per frame.
   */
  public update(
    dt: number,
    clock: SteppedClock,
    playerX: number,
    playerY: number,
    weather: WeatherType,
    timeMinutes: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    const isRain = weather === 'rainy';
    const isNight = timeMinutes >= 20 * 60;
    const isDuskOrNight = timeMinutes >= 19 * 60;

    this.updateScatterBirds(dt, clock, playerX, playerY, isRain || isNight, minX, maxX, minY, maxY);
    this.updatePollinators(clock, isRain || isDuskOrNight, minX, maxX, minY, maxY);
    this.updateStreamTrout(dt, clock, minX, maxX, minY, maxY);
    this.updateBakeryCat(clock, isRain, minX, maxX, minY, maxY);
  }

  private updateScatterBirds(
    dt: number,
    clock: SteppedClock,
    playerX: number,
    playerY: number,
    sheltered: boolean,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    const flapUp = (clock.fastFrame & 1) === 0;
    const tEnv = clock.envStep;

    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      if (!b.active) continue;

      if (sheltered) {
        b.sprite.visible = false;
        continue;
      }

      if (b.state === 'perched') {
        const dx = playerX - b.perchX;
        const dy = playerY - b.perchY;
        const distSq = dx * dx + dy * dy;
        if (distSq < BIRD_SPOOK_RADIUS * BIRD_SPOOK_RADIUS) {
          b.state = 'fleeing';
          b.facing = dx > 0 ? -1 : 1;
          b.vx = b.facing * (145 + (i % 3) * 22);
          b.vy = -(128 + (i % 2) * 28);
          b.sprite.texture = flapUp
            ? this.registry.critter_bird_flap_up
            : this.registry.critter_bird_flap_down;
        } else {
          const inView =
            b.perchX >= minX && b.perchX <= maxX && b.perchY >= minY && b.perchY <= maxY;
          b.sprite.visible = inView;
          if (!inView) continue;

          // Subtle 8 FPS perched hop / head-tilt micro-life
          const hopWave = Math.sin(tEnv * 2.1 + b.phase);
          const hopY = hopWave > 0.86 ? -3.2 : 0;
          b.sprite.texture = this.registry.critter_bird_perched;
          b.sprite.position.set(b.perchX, b.perchY + hopY);
          b.sprite.scale.set(b.facing * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);
          b.sprite.alpha = Math.min(1, b.sprite.alpha + dt * 2.5);
        }
      } else if (b.state === 'fleeing') {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy -= 18 * dt; // Gentle climb out of canopy

        if (clock.fastTicked) {
          b.sprite.texture = flapUp
            ? this.registry.critter_bird_flap_up
            : this.registry.critter_bird_flap_down;
        }
        b.sprite.position.set(b.x, b.y);
        b.sprite.scale.set(b.facing * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);
        b.sprite.alpha = 1;

        const offView =
          b.x < minX - 120 || b.x > maxX + 120 || b.y < minY - 120 || b.y > maxY + 120;
        b.sprite.visible = !offView;
        if (offView) {
          b.state = 'gone';
          b.awayTimer = 6.5;
        }
      } else {
        // 'gone' — quietly return to perch once timer elapses and player walks away
        b.sprite.visible = false;
        b.awayTimer -= dt;
        if (b.awayTimer <= 0) {
          const dx = playerX - b.perchX;
          const dy = playerY - b.perchY;
          if (dx * dx + dy * dy > BIRD_RETURN_RADIUS * BIRD_RETURN_RADIUS) {
            b.state = 'perched';
            b.x = b.perchX;
            b.y = b.perchY;
            b.sprite.alpha = 0;
          }
        }
      }
    }
  }

  private updatePollinators(
    clock: SteppedClock,
    suppressed: boolean,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    const maxAllowed = clock.reducedMotion ? 4 : MAX_POLLINATORS;
    const anchorCount = this.pollinatorAnchors.length;
    const tFast = clock.fastStep;
    const tChar = clock.charStep;
    const wingOpen = (clock.charFrame & 1) === 0;

    for (let i = 0; i < this.pollinators.length; i++) {
      const p = this.pollinators[i];
      if (!p.active || suppressed || i >= maxAllowed || p.anchorIndex >= anchorCount) {
        p.sprite.visible = false;
        continue;
      }

      const anchor = this.pollinatorAnchors[p.anchorIndex];
      if (
        anchor.x < minX - 48 ||
        anchor.x > maxX + 48 ||
        anchor.y < minY - 48 ||
        anchor.y > maxY + 48
      ) {
        p.sprite.visible = false;
        continue;
      }

      const t = p.kind === 'bee' ? tFast : tChar;
      const angle = t * p.speed + p.phase;
      // Figure-8 Lissajous flutter path around blossom/planter
      const ox = Math.sin(angle) * p.orbitRx;
      const oy = Math.sin(angle * 2) * p.orbitRy * 0.65 - 6;
      const prevX = p.x;
      p.x = anchor.x + ox;
      p.y = anchor.y + oy;

      p.sprite.visible = true;
      p.sprite.position.set(p.x, p.y);
      const facing = p.x >= prevX ? 1 : -1;
      p.sprite.scale.set(facing * WORLD_SPRITE_SCALE, WORLD_SPRITE_SCALE);

      if (p.kind === 'butterfly') {
        p.sprite.texture = wingOpen
          ? this.registry.critter_butterfly_open
          : this.registry.critter_butterfly_closed;
      }
    }
  }

  private updateStreamTrout(
    dt: number,
    clock: SteppedClock,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    if (!this.map) return;
    const bridgeTop = this.map.bridgeRow * TILE_SIZE - 8;
    const bridgeBottom = (this.map.bridgeRow + 1) * TILE_SIZE + 8;
    const minStreamY = this.isFarmMap
      ? (this.map.wallRow + 2) * TILE_SIZE
      : 22.5 * TILE_SIZE;
    const maxStreamY = this.isFarmMap
      ? this.worldH - TILE_SIZE * 0.8
      : 35 * TILE_SIZE;

    for (let i = 0; i < this.trout.length; i++) {
      const tr = this.trout[i];
      if (!tr.active) continue;

      tr.dartTimer -= dt;
      if (tr.dartTimer <= 0) {
        tr.dartTimer = 1.6 + this.rng() * 2.2;
        tr.speed = 18 + this.rng() * 26;
        if (tr.y < bridgeTop - 72) tr.dirY = 1;
        else if (tr.y > bridgeBottom + 72) tr.dirY = -1;
        else tr.dirY = this.rng() > 0.5 ? 1 : -1;
      }

      tr.y += tr.dirY * tr.speed * dt;
      if (tr.y < minStreamY) {
        tr.y = minStreamY;
        tr.dirY = 1;
      } else if (tr.y > maxStreamY) {
        tr.y = maxStreamY;
        tr.dirY = -1;
      }

      const sway = Math.sin(clock.waterStep * 3.8 + i * 2.1) * 5;
      tr.x = this.computeStreamCenterX(tr.y, tr.laneFrac) + sway;

      const inView = tr.x >= minX && tr.x <= maxX && tr.y >= minY && tr.y <= maxY;
      tr.sprite.visible = inView;
      if (!inView) continue;

      // Subtly dip opacity as trout slips beneath the wooden footbridge planks
      const underBridge = tr.y >= bridgeTop && tr.y <= bridgeBottom;
      tr.sprite.alpha = underBridge ? 0.14 : 0.56;
      tr.sprite.position.set(tr.x, tr.y);
      tr.sprite.rotation = tr.dirY > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }
  }

  private updateBakeryCat(
    clock: SteppedClock,
    isRain: boolean,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    if (!this.bakeryCatVisibleOnMap || isRain) {
      this.bakeryCat.visible = false;
      return;
    }
    const inView =
      this.bakeryCatX >= minX &&
      this.bakeryCatX <= maxX &&
      this.bakeryCatY >= minY &&
      this.bakeryCatY <= maxY;
    this.bakeryCat.visible = inView;
    if (!inView) return;

    // Gentle 6 FPS (`waterStep`) slow breathing + occasional tail flick
    const cycle = clock.waterFrame % 18;
    const flick = cycle >= 12 && cycle <= 16;
    this.bakeryCat.texture = flick ? this.registry.critter_cat_1 : this.registry.critter_cat_0;
    const breath = Math.sin(clock.waterStep * 1.4) * 0.025;
    this.bakeryCat.scale.set(
      WORLD_SPRITE_SCALE * (1 - breath * 0.5),
      WORLD_SPRITE_SCALE * (1 + breath)
    );
  }

  public destroy(): void {
    this.waterCritterLayer.destroy({ children: true });
    this.entityCritterLayer.destroy({ children: true });
    this.airCritterLayer.destroy({ children: true });
    this.birds.length = 0;
    this.pollinators.length = 0;
    this.pollinatorAnchors.length = 0;
    this.trout.length = 0;
  }
}
