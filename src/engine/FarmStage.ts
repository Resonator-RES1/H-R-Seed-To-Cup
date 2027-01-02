import { Application, Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import { ITEM_REGISTRY, getToolKindForItem, isSeedItem } from '../data/items';
import {
  ACTIVE_MAP,
  FarmMapConfig,
  MapLandmarks,
  getMapLandmarks,
  getTileFlags,
} from '../data/maps/hillsideFarm';
import { ActionEvent, useGameStore } from '../state/gameStore';
import { AtmospherePass } from './atmospherePass';
import { audioEngine } from './audioEngine';
import {
  CameraTransform,
  TILE_SIZE,
  WORLD_SPRITE_SCALE,
  computeSortZIndex,
  getTileVariation,
  screenToWorld as screenToWorldCoords,
  tileCenterToWorld,
  worldToTile,
} from './coords';
import {
  InputAction,
  getHotbarIndexForAction,
  getMoveVectorFromActions,
  isMoveAction,
  mapKeyCodeToAction,
} from './input';
import { createSeededRng, hashSeed, RngFn } from './prng';
import { FarmerRig } from './farmerRig';
import {
  FacingDir,
  FarmerLocomotionState,
  canPlaceObjectAt,
  createFarmerLocomotionState,
  findPlacedObjectAt,
  findTilePath,
  getCopperWaterTargets,
  getEquippedSlot,
  getFacedTile,
  isInBounds,
  isTileWalkable,
  isWithinInteractRange,
  resolveFacingDirection,
  resolveMovement,
  stepFarmerLocomotion,
} from './simulation';
import { computeCardinalMask } from './art/scaleBudget';
import {
  SpriteRegistry,
  createSpriteRegistry,
  destroySpriteRegistry,
  getConnectedFenceTexture,
  getDryingRackVariantTexture,
  getVariantTexture,
} from './spriteRegistry';
import { DryingRackVisualState } from './art/categories/props';
import {
  WORLD_TOP_BLEED_PX,
  buildOrganicBackLayer,
  syncDynamicGroundLayer,
} from './terrainRenderer';
import {
  CAFFEINATED_SPEED_MULTIPLIER,
  DEFAULT_ZOOM,
  DryingRackState,
  MAX_ZOOM,
  MIN_ZOOM,
  PALETTE,
  PlacedObject,
  TileData,
} from './worldConfig';

interface PooledParticle {
  sprite: Sprite;
  active: boolean;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface FloatingLabel {
  container: Container;
  bg: Graphics;
  text: Text;
  active: boolean;
  life: number;
  maxLife: number;
  vy: number;
}

interface PendingInteraction {
  tx: number;
  ty: number;
}

interface SwayEntry {
  sprite: Sprite;
  baseSx: number;
  baseSy: number;
  phase: number;
  amp: number;
}

interface BounceAnim {
  sprite: Sprite;
  baseSx: number;
  baseSy: number;
  elapsed: number;
  duration: number;
}

const MOVE_SPEED = 225;
const PARTICLE_POOL_SIZE = 72;
const LABEL_POOL_SIZE = 10;

export class FarmStage {
  private host: HTMLElement;
  private app: Application;
  private registry!: SpriteRegistry;
  private atmosphere!: AtmospherePass;
  private initialized = false;
  private destroyed = false;

  // Data-driven map config & cached dimensions
  private map: FarmMapConfig = ACTIVE_MAP;
  private landmarks: MapLandmarks = getMapLandmarks(this.map);
  private worldWidth = this.map.cols * TILE_SIZE;
  private worldHeight = this.map.rows * TILE_SIZE;

  // Stardew-style Back-to-Front Layer Stack:
  // 1. backLayer: continuous organic meadow, jittered paths/river, animated water, walls, bridge
  // 2. terrainLayer: flat tilled soil (dry/wet), tightened contact shadows, rain ripples, cursor
  // 3. entityLayer (sortableChildren=true): dynamic & collidable entities sorted by worldY + sortTileOffset * TILE_SIZE
  // 4. frontLayer: non-colliding overhead Cabin roof eaves, tree canopies, Covered Drying Shed roof
  // 5. atmosphereLayer (screen-space): dusk lightmap tint, weather overlays, global paper-grain pass
  private worldContainer = new Container();
  private backLayer = new Container();
  private waterAnimLayer = new Graphics();
  private terrainLayer = new Container();
  private groundSurfaceLayer = new Container();
  private shadowContainer = new Container();
  private cursorLayer = new Graphics();
  private entityLayer = new Container();
  private frontLayer = new Container();
  private fxLayer = new Container();
  private placementGhostContainer = new Container();
  private placementGhostFrame = new Graphics();
  private placementGhostSprite!: Sprite;

  // Cached dynamic sprites & two-part directional shadows keyed by "tx,ty" or placed object id
  private cropSprites = new Map<string, Sprite>();
  private cropShadows = new Map<string, Container>();
  private clutterSprites = new Map<string, Sprite>();
  private clutterShadows = new Map<string, Container>();
  private placedEntitySprites = new Map<string, Sprite>();
  private placedEntityShadows = new Map<string, Container[]>();
  private placedRackBadges = new Map<string, Sprite>();
  private staticEntitySprites: Sprite[] = [];
  private staticFrontSprites: Sprite[] = [];
  private staticShadowSprites: Container[] = [];
  private treeCanopySways: SwayEntry[] = [];
  private cropSways = new Map<string, SwayEntry>();
  private activeBounces: BounceAnim[] = [];

  private dryingRackSprite: Sprite | null = null;
  private roasterSprite: Sprite | null = null;
  private dryingShedRoofSprite: Sprite | null = null;
  private readyBadgeSprite: Sprite | null = null;
  private promptContainer = new Container();
  private promptBg = new Graphics();
  private promptText!: Text;
  private lastPromptMsg = '';

  // Player state (strictly in World Space, decoupled from zoom & DPR)
  private farmerRig!: FarmerRig;
  private farmerShadowCore!: Sprite;
  private farmerShadowCast!: Sprite;
  private playerX = tileCenterToWorld(this.landmarks.spawnTile.tx, this.landmarks.spawnTile.ty).x;
  private playerY =
    tileCenterToWorld(this.landmarks.spawnTile.tx, this.landmarks.spawnTile.ty).y + 12;
  private locomotion: FarmerLocomotionState = createFarmerLocomotionState('down');
  private get facing(): FacingDir {
    return this.locomotion.facing;
  }
  private set facing(dir: FacingDir) {
    this.locomotion.facing = dir;
  }
  private flipX: 1 | -1 = 1;
  private squashX = 1;
  private squashY = 1;
  private toolAnimTimer = 0;
  private toolAnimType: 'none' | 'water' | 'hoe' | 'harvest' = 'none';
  private clickPath: Array<{ tx: number; ty: number }> = [];
  private pendingInteraction: PendingInteraction | null = null;

  // Camera state (Screen-Space projection only)
  private camX = this.worldWidth * 0.5;
  private camY = this.worldHeight * 0.5;
  private currentZoom = DEFAULT_ZOOM;
  private targetZoom = DEFAULT_ZOOM;
  private viewW = 1280;
  private viewH = 720;

  // Input state
  private actionsHeld = new Set<InputAction>();
  private hoverTile: { tx: number; ty: number } | null = null;
  private fxRng: RngFn = createSeededRng(hashSeed('farm-stage-vfx-v1'));
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartZoom = DEFAULT_ZOOM;
  private pinchActive = false;
  private pointerDownPos: { x: number; y: number } | null = null;

  // Timers & ambient animation
  private elapsed = 0;
  private clockAccum = 0;
  private smokeAccum = 0;
  private speedTrailAccum = 0;
  private lastEventId = 0;

  // Pooled FX
  private particles: PooledParticle[] = [];
  private labels: FloatingLabel[] = [];

  private unsubscribeStore: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(host: HTMLElement) {
    this.host = host;
    this.app = new Application();
  }

  async init(): Promise<void> {
    if (this.initialized || this.destroyed) return;

    const rect = this.host.getBoundingClientRect();
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(240, rect.height || window.innerHeight);

    await this.app.init({
      width: this.viewW,
      height: this.viewH,
      backgroundColor: PALETTE.forestCanopy,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: 'webgl',
    });

    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }

    const canvas = this.app.canvas;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('data-testid', 'farm-canvas');
    this.host.appendChild(canvas);

    this.registry = createSpriteRegistry(this.app.renderer);
    this.atmosphere = new AtmospherePass(
      this.registry,
      this.landmarks,
      this.worldWidth,
      this.worldHeight,
      this.viewW,
      this.viewH
    );

    // Explicit Back-to-Front Render Pipeline:
    // 1. backLayer -> 2. terrainLayer -> 3. entityLayer -> 4. frontLayer -> fxLayer -> 5. atmosphereLayer
    this.entityLayer.sortableChildren = true;
    this.frontLayer.sortableChildren = true;
    this.terrainLayer.addChild(
      this.groundSurfaceLayer,
      this.shadowContainer,
      this.atmosphere.rainRippleLayer,
      this.cursorLayer
    );

    this.placementGhostSprite = new Sprite(this.registry.storage_chest);
    this.placementGhostSprite.scale.set(WORLD_SPRITE_SCALE);
    this.placementGhostContainer.addChild(this.placementGhostFrame, this.placementGhostSprite);
    this.placementGhostContainer.visible = false;

    this.fxLayer.addChild(this.atmosphere.worldGlowLayer, this.placementGhostContainer);
    this.worldContainer.addChild(
      this.backLayer,
      this.terrainLayer,
      this.entityLayer,
      this.frontLayer,
      this.fxLayer
    );
    this.app.stage.addChild(this.worldContainer, this.atmosphere.screenLayer);

    const store = useGameStore.getState();
    buildOrganicBackLayer(
      this.backLayer,
      this.waterAnimLayer,
      this.map,
      this.landmarks,
      store.tiles,
      this.registry
    );
    this.buildStaticProps();
    this.initFarmer();
    this.initPools();
    this.initInteractionPrompt();

    this.targetZoom = store.zoom;
    this.currentZoom = store.zoom;
    audioEngine.setVolume(store.soundVolume);
    audioEngine.setMuted(store.muted);
    audioEngine.setRainAmbient(store.gamePhase === 'playing' && store.weather === 'rainy');
    this.syncTilesFromStore(store.tiles);
    this.syncDryingRackVisual(store.dryingRack, store.inventory.upgrades.coveredDryingShed);
    this.syncPlacedObjects(store.placedObjects, store.extraDryingRacks);
    syncDynamicGroundLayer(this.groundSurfaceLayer, store.tiles, store.placedObjects, this.registry);

    // Center camera initially on player in World Space
    this.camX = this.playerX;
    this.camY = this.playerY - 24;
    this.applyCameraTransform();

    this.bindEvents();

    let prevTiles = store.tiles;
    let prevRack = store.dryingRack;
    let prevShed = store.inventory.upgrades.coveredDryingShed;
    let prevPlaced = store.placedObjects;
    let prevExtraRacks = store.extraDryingRacks;
    let prevZoom = store.zoom;
    let prevMuted = store.muted;
    let prevVolume = store.soundVolume;
    let prevWeather = store.weather;
    let prevPhase = store.gamePhase;
    this.unsubscribeStore = useGameStore.subscribe((next) => {
      let groundDirty = false;
      if (next.tiles !== prevTiles) {
        prevTiles = next.tiles;
        this.syncTilesFromStore(next.tiles);
        groundDirty = true;
      }
      if (
        next.dryingRack !== prevRack ||
        next.inventory.upgrades.coveredDryingShed !== prevShed
      ) {
        prevRack = next.dryingRack;
        prevShed = next.inventory.upgrades.coveredDryingShed;
        this.syncDryingRackVisual(next.dryingRack, prevShed);
      }
      if (next.placedObjects !== prevPlaced || next.extraDryingRacks !== prevExtraRacks) {
        const placedChanged = next.placedObjects !== prevPlaced;
        prevPlaced = next.placedObjects;
        prevExtraRacks = next.extraDryingRacks;
        this.syncPlacedObjects(next.placedObjects, next.extraDryingRacks);
        if (placedChanged) groundDirty = true;
      }
      if (groundDirty) {
        syncDynamicGroundLayer(this.groundSurfaceLayer, next.tiles, next.placedObjects, this.registry);
      }
      if (next.zoom !== prevZoom) {
        prevZoom = next.zoom;
        this.targetZoom = next.zoom;
      }
      if (next.muted !== prevMuted) {
        prevMuted = next.muted;
        audioEngine.setMuted(next.muted);
      }
      if (next.soundVolume !== prevVolume) {
        prevVolume = next.soundVolume;
        audioEngine.setVolume(next.soundVolume);
      }
      if (next.weather !== prevWeather || next.gamePhase !== prevPhase) {
        prevWeather = next.weather;
        prevPhase = next.gamePhase;
        audioEngine.setRainAmbient(next.gamePhase === 'playing' && next.weather === 'rainy');
      }
      if (next.lastActionEvent && next.lastActionEvent.id !== this.lastEventId) {
        this.lastEventId = next.lastActionEvent.id;
        this.handleActionFeedback(next.lastActionEvent);
      }
    });

    this.app.ticker.add(this.tick);
    this.initialized = true;
  }

  /**
   * Creates a two-part directional ground shadow in Layer 2 (`terrainLayer`):
   * 1. Soft Cast Shadow Lobe (`shadow_cast_lobe`, alpha ~0.18) shifted down-and-right (`castOx, castOy`)
   *    consistent with our top-left global light source.
   * 2. Tight Ambient Occlusion Core (`shadow_ao_core`, alpha ~0.35) tucked directly beneath base footprint.
   * Both textures share 128x64 logical (rx=56, ry=22) baked at 2x HiDPI.
   */
  private createDirectionalGroundShadow(
    wx: number,
    wy: number,
    rx: number,
    ry: number,
    castOx = 9,
    castOy = 4.5,
    castScaleX = 1.28,
    castScaleY = 1.22
  ): Container {
    const group = new Container();
    group.position.set(wx, wy);

    const cast = new Sprite(this.registry.shadow_cast_lobe);
    cast.anchor.set(0.5, 0.5);
    cast.position.set(castOx, castOy);
    cast.scale.set(
      ((rx * castScaleX) / 56) * WORLD_SPRITE_SCALE,
      ((ry * castScaleY) / 22) * WORLD_SPRITE_SCALE
    );

    const core = new Sprite(this.registry.shadow_ao_core);
    core.anchor.set(0.5, 0.5);
    core.scale.set((rx / 56) * WORLD_SPRITE_SCALE, (ry / 22) * WORLD_SPRITE_SCALE);

    group.addChild(cast, core);
    this.shadowContainer.addChild(group);
    return group;
  }

  /** Updates an existing directional ground shadow container in-place (zero allocations). */
  private updateDirectionalGroundShadow(
    group: Container,
    rx: number,
    ry: number,
    castOx: number,
    castOy: number,
    castScaleX = 1.28,
    castScaleY = 1.22
  ): void {
    const cast = group.children[0] as Sprite | undefined;
    const core = group.children[1] as Sprite | undefined;
    if (cast) {
      cast.position.set(castOx, castOy);
      cast.scale.set(
        ((rx * castScaleX) / 56) * WORLD_SPRITE_SCALE,
        ((ry * castScaleY) / 22) * WORLD_SPRITE_SCALE
      );
    }
    if (core) {
      core.scale.set((rx / 56) * WORLD_SPRITE_SCALE, (ry / 22) * WORLD_SPRITE_SCALE);
    }
  }

  private resolveRackVisualState(rack: DryingRackState): DryingRackVisualState {
    if (rack.status === 'ready') return 'ready';
    if (rack.status === 'drying') {
      if (rack.varietal === 'geisha') return 'drying_geisha';
      if (rack.varietal === 'bourbon') return 'drying_bourbon';
      return 'drying';
    }
    return 'empty';
  }

  private buildStaticProps(): void {
    const tiles = useGameStore.getState().tiles;
    const cols = this.map.cols;
    const rows = this.map.rows;

    for (const s of this.staticEntitySprites) s.destroy();
    for (const s of this.staticFrontSprites) s.destroy();
    for (const s of this.staticShadowSprites) s.destroy({ children: true });
    this.staticEntitySprites = [];
    this.staticFrontSprites = [];
    this.staticShadowSprites = [];
    this.treeCanopySways = [];
    this.dryingRackSprite = null;
    this.roasterSprite = null;
    this.dryingShedRoofSprite = null;

    if (this.readyBadgeSprite) {
      this.readyBadgeSprite.destroy();
      this.readyBadgeSprite = null;
    }

    const offsets = this.landmarks.buildingSortOffsets;

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const tile = tiles[ty][tx];
        if (tile.prop === 'none' || !tile.propAnchor) continue;

        if (tile.prop === 'cabin_door') {
          const px = (tx + 0.5) * TILE_SIZE + 6;
          const py = (ty + 1) * TILE_SIZE + 10;

          // Two-part directional ground shadow in terrainLayer anchoring 70 du Cabin
          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(px + 2, py - 14, 110, 19, 16, 8, 1.14, 1.28)
          );

          // Lower walls, door & porch in entityLayer with sortTileOffset (-1.0)
          const base = new Sprite(this.registry.cabin_base);
          base.anchor.set(0.5, 1.0);
          base.scale.set(WORLD_SPRITE_SCALE);
          base.position.set(px, py);
          base.zIndex = computeSortZIndex(py, offsets.cabin);
          this.entityLayer.addChild(base);
          this.staticEntitySprites.push(base);

          // Non-colliding pitched terracotta roof & eaves in frontLayer (renders above Farmer behind roof!)
          const roof = new Sprite(this.registry.cabin_roof);
          roof.anchor.set(0.5, 1.0);
          roof.scale.set(WORLD_SPRITE_SCALE);
          roof.position.set(px, py);
          roof.zIndex = py;
          this.frontLayer.addChild(roof);
          this.staticFrontSprites.push(roof);
        } else if (tile.prop === 'roaster') {
          const px = (tx + 1) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE + 4;

          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(px + 2, py - 10, 44, 11, 13, 6.5, 1.26, 1.25)
          );

          const s = new Sprite(this.registry.roaster);
          s.anchor.set(0.5, 1.0);
          s.scale.set(WORLD_SPRITE_SCALE);
          s.position.set(px, py);
          s.zIndex = computeSortZIndex(py, offsets.roaster);
          this.entityLayer.addChild(s);
          this.staticEntitySprites.push(s);
          this.roasterSprite = s;
        } else if (tile.prop === 'drying_rack') {
          const px = (tx + 1) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE + 4;

          // Elevated table cast shadow + tight AO cores beneath the 4 wooden legs
          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(px, py - 14, 46, 9, 14, 7, 1.28, 1.32),
            this.createDirectionalGroundShadow(px - 47, py - 10, 10, 4.5, 6, 3, 1.2, 1.15),
            this.createDirectionalGroundShadow(px + 47, py - 10, 10, 4.5, 6, 3, 1.2, 1.15),
            this.createDirectionalGroundShadow(px - 39, py - 18, 8, 3.6, 5, 2.5, 1.18, 1.15),
            this.createDirectionalGroundShadow(px + 39, py - 18, 8, 3.6, 5, 2.5, 1.18, 1.15)
          );

          const base = new Sprite(
            getDryingRackVariantTexture(this.registry, 'empty', tx, ty)
          );
          base.anchor.set(0.5, 1.0);
          base.scale.set(WORLD_SPRITE_SCALE);
          base.position.set(px, py);
          base.zIndex = computeSortZIndex(py, offsets.drying_rack);
          this.entityLayer.addChild(base);
          this.staticEntitySprites.push(base);
          this.dryingRackSprite = base;

          // Covered Drying Shed overhead cedar roof sits in frontLayer so Farmer walks behind it cleanly
          const shedRoof = new Sprite(this.registry.drying_shed_roof);
          shedRoof.anchor.set(0.5, 1.0);
          shedRoof.scale.set(WORLD_SPRITE_SCALE);
          shedRoof.position.set(px, py);
          shedRoof.zIndex = py;
          shedRoof.visible = false;
          this.frontLayer.addChild(shedRoof);
          this.staticFrontSprites.push(shedRoof);
          this.dryingShedRoofSprite = shedRoof;

          const badge = new Sprite(this.registry.ready_badge);
          badge.anchor.set(0.5, 1.0);
          badge.scale.set(WORLD_SPRITE_SCALE);
          badge.position.set(px, py - 84);
          badge.visible = false;
          this.fxLayer.addChild(badge);
          this.readyBadgeSprite = badge;
        } else if (tile.prop === 'fence_v') {
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 2;
          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(px, py - 4, 12, 4.8, 8.5, 4.2, 1.24, 1.2)
          );

          const fenceMask = computeCardinalMask(
            tx,
            ty,
            (nx, ny) => ny >= 0 && ny < rows && nx >= 0 && nx < cols && tiles[ny][nx].prop === 'fence_v'
          );
          const s = new Sprite(getConnectedFenceTexture(this.registry, fenceMask, tx, ty));
          s.anchor.set(0.5, 1.0);
          s.scale.set(WORLD_SPRITE_SCALE);
          s.position.set(px, py);
          s.zIndex = computeSortZIndex(py, 0);
          this.entityLayer.addChild(s);
          this.staticEntitySprites.push(s);
        } else if (tile.prop === 'signpost') {
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 2;
          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(px, py - 4, 14, 5, 10, 5, 1.28, 1.22)
          );

          const s = new Sprite(this.registry.signpost);
          s.anchor.set(0.5, 1.0);
          s.scale.set(WORLD_SPRITE_SCALE);
          s.position.set(px, py);
          s.zIndex = computeSortZIndex(py, offsets.signpost);
          this.entityLayer.addChild(s);
          this.staticEntitySprites.push(s);
        } else if (tile.prop === 'pine_tree') {
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 4;
          const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.075, salt: 19 });
          const sx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
          const sy = WORLD_SPRITE_SCALE * v.scaleFactor;

          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(
              px,
              py - 6,
              36 * v.scaleFactor,
              12 * v.scaleFactor,
              16 * v.scaleFactor,
              8 * v.scaleFactor,
              1.36,
              1.32
            )
          );

          // 4-variant flared-root trunk sorts in entityLayer; towering 56 du canopy floats in frontLayer
          const trunk = new Sprite(getVariantTexture(this.registry, 'pine_tree_trunk', tx, ty, 29));
          trunk.anchor.set(0.5, 1.0);
          trunk.scale.set(sx, sy);
          trunk.position.set(px, py);
          trunk.zIndex = computeSortZIndex(py, 0);
          this.entityLayer.addChild(trunk);
          this.staticEntitySprites.push(trunk);

          const canopy = new Sprite(getVariantTexture(this.registry, 'pine_tree_canopy', tx, ty, 29));
          canopy.anchor.set(0.5, 1.0);
          canopy.scale.set(sx, sy);
          canopy.position.set(px, py);
          canopy.zIndex = py;
          this.frontLayer.addChild(canopy);
          this.staticFrontSprites.push(canopy);
          this.treeCanopySways.push({
            sprite: canopy,
            baseSx: sx,
            baseSy: sy,
            phase: tx * 0.71 + ty * 1.13,
            amp: 0.015,
          });
        } else if (tile.prop === 'canopy_tree') {
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 4;
          const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.075, salt: 23 });
          const sx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
          const sy = WORLD_SPRITE_SCALE * v.scaleFactor;

          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(
              px,
              py - 6,
              38 * v.scaleFactor,
              13 * v.scaleFactor,
              16 * v.scaleFactor,
              8 * v.scaleFactor,
              1.36,
              1.32
            )
          );

          const trunk = new Sprite(getVariantTexture(this.registry, 'canopy_tree_trunk', tx, ty, 37));
          trunk.anchor.set(0.5, 1.0);
          trunk.scale.set(sx, sy);
          trunk.position.set(px, py);
          trunk.zIndex = computeSortZIndex(py, 0);
          this.entityLayer.addChild(trunk);
          this.staticEntitySprites.push(trunk);

          const canopy = new Sprite(getVariantTexture(this.registry, 'canopy_tree_canopy', tx, ty, 37));
          canopy.anchor.set(0.5, 1.0);
          canopy.scale.set(sx, sy);
          canopy.position.set(px, py);
          canopy.zIndex = py;
          this.frontLayer.addChild(canopy);
          this.staticFrontSprites.push(canopy);
          this.treeCanopySways.push({
            sprite: canopy,
            baseSx: sx,
            baseSy: sy,
            phase: tx * 0.93 + ty * 0.67,
            amp: 0.015,
          });
        } else if (tile.prop === 'bush') {
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 6;
          const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.07, salt: 31 });

          this.staticShadowSprites.push(
            this.createDirectionalGroundShadow(
              px,
              py - 6,
              24 * v.scaleFactor,
              8 * v.scaleFactor,
              10 * v.scaleFactor,
              5 * v.scaleFactor,
              1.28,
              1.24
            )
          );

          const s = new Sprite(getVariantTexture(this.registry, 'bush', tx, ty, 43));
          s.anchor.set(0.5, 1.0);
          s.scale.set(
            WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX,
            WORLD_SPRITE_SCALE * v.scaleFactor
          );
          s.position.set(px, py);
          s.zIndex = computeSortZIndex(py, 0);
          this.entityLayer.addChild(s);
          this.staticEntitySprites.push(s);
        }
      }
    }
  }

  private initInteractionPrompt(): void {
    const style = new TextStyle({
      fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      fontSize: 12,
      fontWeight: '800',
      fill: '#2B1B17',
    });
    this.promptText = new Text({ text: '', style });
    this.promptText.anchor.set(0.5, 0.5);
    this.promptContainer.addChild(this.promptBg, this.promptText);
    this.promptContainer.visible = false;
    this.fxLayer.addChild(this.promptContainer);
  }

  private syncDryingRackVisual(rack: DryingRackState, coveredShed = false): void {
    const rackAnchor = this.landmarks.dryingRackAnchor;
    if (this.dryingRackSprite) {
      if (coveredShed) {
        this.dryingRackSprite.texture =
          rack.status === 'ready'
            ? this.registry.drying_shed_base_ready
            : rack.status === 'drying'
              ? rack.varietal === 'geisha'
                ? this.registry.drying_shed_base_drying_geisha
                : rack.varietal === 'bourbon'
                  ? this.registry.drying_shed_base_drying_bourbon
                  : this.registry.drying_shed_base_drying
              : this.registry.drying_shed_base_empty;
      } else {
        this.dryingRackSprite.texture = getDryingRackVariantTexture(
          this.registry,
          this.resolveRackVisualState(rack),
          rackAnchor.tx,
          rackAnchor.ty
        );
      }
    }
    if (this.dryingShedRoofSprite) {
      this.dryingShedRoofSprite.visible = coveredShed;
    }
    if (this.readyBadgeSprite) {
      const basePy = (rackAnchor.ty + 1) * TILE_SIZE + 4;
      this.readyBadgeSprite.y = coveredShed ? basePy - 166 : basePy - 84;
      this.readyBadgeSprite.visible = rack.status === 'ready';
    }
  }

  private initFarmer(): void {
    // Two-part directional ground shadow in terrainLayer pinned beneath 25x13 du Farmer
    this.farmerShadowCast = new Sprite(this.registry.shadow_cast_lobe);
    this.farmerShadowCast.anchor.set(0.5, 0.5);
    this.farmerShadowCore = new Sprite(this.registry.shadow_ao_core);
    this.farmerShadowCore.anchor.set(0.5, 0.5);
    this.shadowContainer.addChild(this.farmerShadowCast, this.farmerShadowCore);

    this.farmerRig = new FarmerRig(this.registry, this.farmerShadowCore, this.farmerShadowCast);
    this.farmerRig.update(
      this.playerX,
      this.playerY,
      this.locomotion,
      this.flipX,
      this.squashX,
      this.squashY,
      this.toolAnimType,
      false
    );
    this.entityLayer.addChild(this.farmerRig.root);
  }

  private initPools(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const sprite = new Sprite(this.registry.particle_water);
      sprite.anchor.set(0.5, 0.5);
      sprite.scale.set(WORLD_SPRITE_SCALE);
      sprite.visible = false;
      this.fxLayer.addChild(sprite);
      this.particles.push({
        sprite,
        active: false,
        vx: 0,
        vy: 0,
        gravity: 220,
        life: 0,
        maxLife: 0.5,
        startScale: WORLD_SPRITE_SCALE,
        endScale: 0.1,
      });
    }

    const labelStyle = new TextStyle({
      fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      fontSize: 13,
      fontWeight: '800',
      fill: '#2B1B17',
    });

    for (let i = 0; i < LABEL_POOL_SIZE; i++) {
      const container = new Container();
      const bg = new Graphics();
      const text = new Text({ text: '', style: labelStyle });
      text.anchor.set(0.5, 0.5);
      container.addChild(bg, text);
      container.visible = false;
      this.fxLayer.addChild(container);
      this.labels.push({
        container,
        bg,
        text,
        active: false,
        life: 0,
        maxLife: 1.25,
        vy: -34,
      });
    }
  }

  private syncTilesFromStore(tiles: TileData[][]): void {
    const activeCropKeys = new Set<string>();
    const activeClutterKeys = new Set<string>();
    const rows = tiles.length;
    const cols = rows > 0 ? tiles[0].length : 0;

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const tile = tiles[ty][tx];
        const key = `${tx},${ty}`;

        // 1. Coffee crop sprites in entityLayer (waist-high 4-12 du rows, 3 variants, ±6% scale)
        if (tile.cropStage !== null) {
          activeCropKeys.add(key);
          const cropBaseKey =
            tile.cropStage === 3 && tile.varietal === 'geisha'
              ? 'crop_geisha_stage_3'
              : tile.cropStage === 3 && tile.varietal === 'bourbon'
                ? 'crop_bourbon_stage_3'
                : (`crop_stage_${tile.cropStage}` as
                    | 'crop_stage_0'
                    | 'crop_stage_1'
                    | 'crop_stage_2'
                    | 'crop_stage_3');
          const tex = getVariantTexture(this.registry, cropBaseKey, tx, ty, 23);
          const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.06, salt: 41 });
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 8;
          const baseSx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
          const baseSy = WORLD_SPRITE_SCALE * v.scaleFactor;

          let sprite = this.cropSprites.get(key);
          if (!sprite) {
            sprite = new Sprite(tex);
            sprite.anchor.set(0.5, 1.0);
            sprite.scale.set(baseSx, baseSy);
            sprite.position.set(px, py);
            sprite.zIndex = computeSortZIndex(py, 0);
            this.entityLayer.addChild(sprite);
            this.cropSprites.set(key, sprite);
          } else if (sprite.texture !== tex) {
            sprite.texture = tex;
          }

          if (tile.cropStage >= 2) {
            this.cropSways.set(key, {
              sprite,
              baseSx,
              baseSy,
              phase: tx * 0.87 + ty * 1.31,
              amp: 0.015,
            });
          } else {
            this.cropSways.delete(key);
            sprite.skew.x = 0;
          }

          // Two-part directional ground shadow scaling smoothly with crop stage (4-12 du)
          const shadowRx = tile.cropStage === 0 ? 8 : tile.cropStage === 1 ? 12 : 17;
          const shadowRy = tile.cropStage === 0 ? 3.2 : tile.cropStage === 1 ? 4.5 : 5.8;
          const castOx = (tile.cropStage === 0 ? 4.5 : tile.cropStage === 1 ? 6.5 : 8.5) * v.scaleFactor;
          const castOy = (tile.cropStage === 0 ? 2.2 : tile.cropStage === 1 ? 3.2 : 4.2) * v.scaleFactor;
          let shadow = this.cropShadows.get(key);
          if (!shadow) {
            shadow = this.createDirectionalGroundShadow(
              px,
              py - 6,
              shadowRx * v.scaleFactor,
              shadowRy * v.scaleFactor,
              castOx,
              castOy,
              1.25,
              1.2
            );
            this.cropShadows.set(key, shadow);
          } else {
            this.updateDirectionalGroundShadow(
              shadow,
              shadowRx * v.scaleFactor,
              shadowRy * v.scaleFactor,
              castOx,
              castOy,
              1.25,
              1.2
            );
          }
        }

        // 3. Clearable clutter sprites in entityLayer with 4 deterministic variants, flip & ±7% scale
        if (tile.clutter !== 'none') {
          activeClutterKeys.add(key);
          const tex = getVariantTexture(this.registry, tile.clutter, tx, ty, 31);
          const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.07, salt: 53 });
          const px = (tx + 0.5) * TILE_SIZE;
          const py = (ty + 1) * TILE_SIZE - 6;

          let sprite = this.clutterSprites.get(key);
          if (!sprite) {
            sprite = new Sprite(tex);
            sprite.anchor.set(0.5, 1.0);
            sprite.scale.set(
              WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX,
              WORLD_SPRITE_SCALE * v.scaleFactor
            );
            sprite.position.set(px, py);
            sprite.zIndex = computeSortZIndex(py, 0);
            this.entityLayer.addChild(sprite);
            this.clutterSprites.set(key, sprite);
          } else if (sprite.texture !== tex) {
            sprite.texture = tex;
          }

          if (!this.clutterShadows.has(key)) {
            const rx = tile.clutter === 'log' ? 24 : tile.clutter === 'boulder' ? 21 : 14;
            const ry = tile.clutter === 'log' ? 6.5 : tile.clutter === 'boulder' ? 6.5 : 4.5;
            const castOx = (tile.clutter === 'weed' ? 6.5 : 9.2) * v.scaleFactor;
            const castOy = (tile.clutter === 'weed' ? 3.2 : 4.5) * v.scaleFactor;
            const sh = this.createDirectionalGroundShadow(
              px,
              py - 8,
              rx * v.scaleFactor,
              ry * v.scaleFactor,
              castOx,
              castOy
            );
            this.clutterShadows.set(key, sh);
          }
        }
      }
    }

    // Cleanup cleared crops, clutter & their directional ground shadows
    for (const [k, s] of this.cropSprites) {
      if (!activeCropKeys.has(k)) {
        s.destroy();
        this.cropSprites.delete(k);
        this.cropSways.delete(k);
      }
    }
    for (const [k, s] of this.cropShadows) {
      if (!activeCropKeys.has(k)) {
        s.destroy({ children: true });
        this.cropShadows.delete(k);
      }
    }
    for (const [k, s] of this.clutterSprites) {
      if (!activeClutterKeys.has(k)) {
        s.destroy();
        this.clutterSprites.delete(k);
      }
    }
    for (const [k, s] of this.clutterShadows) {
      if (!activeClutterKeys.has(k)) {
        s.destroy({ children: true });
        this.clutterShadows.delete(k);
      }
    }
  }

  private syncPlacedObjects(
    placedObjects: PlacedObject[],
    extraDryingRacks: Record<string, DryingRackState>
  ): void {
    const activeEntityIds = new Set<string>();
    const activeBadgeIds = new Set<string>();

    for (const obj of placedObjects) {
      if (obj.kind === 'stone_path') {
        // Rendered inside cached groundSurfaceLayer via 8-bit connected cobblestone textures
        continue;
      }

      activeEntityIds.add(obj.id);

      if (obj.kind === 'storage_chest') {
        const px = (obj.tx + 0.5) * TILE_SIZE;
        const py = (obj.ty + 1) * TILE_SIZE - 4;
        if (!this.placedEntitySprites.has(obj.id)) {
          const s = new Sprite(
            getVariantTexture(this.registry, 'storage_chest', obj.tx, obj.ty, 59)
          );
          s.anchor.set(0.5, 1.0);
          s.scale.set(WORLD_SPRITE_SCALE);
          s.position.set(px, py);
          s.zIndex = computeSortZIndex(py, 0);
          this.entityLayer.addChild(s);
          this.placedEntitySprites.set(obj.id, s);

          const sh = this.createDirectionalGroundShadow(px, py - 6, 24, 7.5, 10, 5);
          this.placedEntityShadows.set(obj.id, [sh]);
        }
      } else if (obj.kind === 'extra_drying_rack') {
        const px = (obj.tx + 1) * TILE_SIZE;
        const py = (obj.ty + 1) * TILE_SIZE + 4;
        const rack = extraDryingRacks[obj.id] ?? {
          status: 'empty',
          batchKg: 0,
          varietal: 'arabica',
          daysRemaining: 0,
        };
        const tex = getDryingRackVariantTexture(
          this.registry,
          this.resolveRackVisualState(rack),
          obj.tx,
          obj.ty
        );

        let sprite = this.placedEntitySprites.get(obj.id);
        if (!sprite) {
          sprite = new Sprite(tex);
          sprite.anchor.set(0.5, 1.0);
          sprite.scale.set(WORLD_SPRITE_SCALE);
          sprite.position.set(px, py);
          sprite.zIndex = computeSortZIndex(py, this.landmarks.buildingSortOffsets.drying_rack);
          this.entityLayer.addChild(sprite);
          this.placedEntitySprites.set(obj.id, sprite);

          const shadows = [
            this.createDirectionalGroundShadow(px, py - 14, 46, 9, 14, 7, 1.28, 1.32),
            this.createDirectionalGroundShadow(px - 47, py - 10, 10, 4.5, 6, 3, 1.2, 1.15),
            this.createDirectionalGroundShadow(px + 47, py - 10, 10, 4.5, 6, 3, 1.2, 1.15),
            this.createDirectionalGroundShadow(px - 39, py - 18, 8, 3.6, 5, 2.5, 1.18, 1.15),
            this.createDirectionalGroundShadow(px + 39, py - 18, 8, 3.6, 5, 2.5, 1.18, 1.15),
          ];
          this.placedEntityShadows.set(obj.id, shadows);
        } else if (sprite.texture !== tex) {
          sprite.texture = tex;
        }

        if (rack.status === 'ready') {
          activeBadgeIds.add(obj.id);
          let badge = this.placedRackBadges.get(obj.id);
          if (!badge) {
            badge = new Sprite(this.registry.ready_badge);
            badge.anchor.set(0.5, 1.0);
            badge.scale.set(WORLD_SPRITE_SCALE);
            badge.position.set(px, py - 84);
            this.fxLayer.addChild(badge);
            this.placedRackBadges.set(obj.id, badge);
          }
          badge.visible = true;
        }
      }
    }

    for (const [id, s] of this.placedEntitySprites) {
      if (!activeEntityIds.has(id)) {
        s.destroy();
        this.placedEntitySprites.delete(id);
      }
    }
    for (const [id, list] of this.placedEntityShadows) {
      if (!activeEntityIds.has(id)) {
        for (const sh of list) sh.destroy({ children: true });
        this.placedEntityShadows.delete(id);
      }
    }
    for (const [id, badge] of this.placedRackBadges) {
      if (!activeBadgeIds.has(id)) {
        badge.destroy();
        this.placedRackBadges.delete(id);
      }
    }
  }

  private spawnParticleBurst(
    x: number,
    y: number,
    kind: 'water' | 'dirt' | 'sparkle' | 'smoke' | 'speed',
    count: number
  ): void {
    const tex =
      kind === 'water'
        ? this.registry.particle_water
        : kind === 'dirt'
          ? this.registry.particle_dirt
          : kind === 'sparkle'
            ? this.registry.particle_sparkle
            : kind === 'speed'
              ? this.registry.particle_speed
              : this.registry.particle_smoke;

    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.sprite.texture = tex;
      p.sprite.visible = true;
      p.sprite.alpha = 1;
      p.sprite.position.set(
        x + (this.fxRng() - 0.5) * 18,
        y + (this.fxRng() - 0.5) * 10
      );

      if (kind === 'smoke') {
        p.vx = 10 + this.fxRng() * 14;
        p.vy = -22 - this.fxRng() * 14;
        p.gravity = -4;
        p.maxLife = 1.8 + this.fxRng() * 0.7;
        p.startScale = 0.45 * WORLD_SPRITE_SCALE;
        p.endScale = 1.35 * WORLD_SPRITE_SCALE;
      } else if (kind === 'speed') {
        p.vx = -this.flipX * (22 + this.fxRng() * 18);
        p.vy = -8 - this.fxRng() * 10;
        p.gravity = -12;
        p.maxLife = 0.36 + this.fxRng() * 0.14;
        p.startScale = 0.9 * WORLD_SPRITE_SCALE;
        p.endScale = 0.35 * WORLD_SPRITE_SCALE;
      } else if (kind === 'sparkle') {
        const angle = this.fxRng() * Math.PI * 2;
        const speed = 35 + this.fxRng() * 55;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 45;
        p.gravity = 90;
        p.maxLife = 0.55 + this.fxRng() * 0.25;
        p.startScale = 1.0 * WORLD_SPRITE_SCALE;
        p.endScale = 0.15 * WORLD_SPRITE_SCALE;
      } else {
        const angle = -Math.PI * 0.15 - this.fxRng() * Math.PI * 0.7;
        const speed = 45 + this.fxRng() * 75;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 25;
        p.gravity = 290;
        p.maxLife = 0.42 + this.fxRng() * 0.2;
        p.startScale = 0.95 * WORLD_SPRITE_SCALE;
        p.endScale = 0.25 * WORLD_SPRITE_SCALE;
      }
      p.life = p.maxLife;
      p.sprite.scale.set(p.startScale);

      spawned++;
      if (spawned >= count) break;
    }
  }

  private triggerSpriteBounce(sprite: Sprite | null | undefined, duration = 0.28): void {
    if (!sprite || sprite.destroyed) return;
    const existing = this.activeBounces.find((b) => b.sprite === sprite);
    if (existing) {
      existing.elapsed = 0;
      existing.duration = duration;
      return;
    }
    this.activeBounces.push({
      sprite,
      baseSx: sprite.scale.x,
      baseSy: sprite.scale.y,
      elapsed: 0,
      duration,
    });
  }

  private spawnFloatingText(
    tx: number,
    ty: number,
    msg: string,
    tone: 'default' | 'accent' | 'gold' = 'default'
  ): void {
    const slot = this.labels.find((l) => !l.active) ?? this.labels[0];
    const center = tileCenterToWorld(tx, ty);

    for (const existing of this.labels) {
      if (
        existing.active &&
        existing !== slot &&
        Math.abs(existing.container.x - center.x) < 60 &&
        Math.abs(existing.container.y - (center.y - 28)) < 28
      ) {
        existing.container.y -= 28;
      }
    }

    slot.active = true;
    slot.life = tone === 'gold' ? 1.55 : slot.maxLife;
    slot.vy = tone === 'gold' ? -40 : -34;
    slot.text.text = msg;
    slot.text.style.fill = tone === 'accent' ? '#FBF1DE' : '#2B1B17';

    const padX = 12;
    const w = Math.max(64, slot.text.width + padX * 2);
    const h = 26;
    slot.bg.clear();
    slot.bg
      .roundRect(-w / 2, -h / 2, w, h, 8)
      .fill(
        tone === 'gold'
          ? 0xf4c954
          : tone === 'accent'
            ? PALETTE.terracotta
            : PALETTE.parchment
      )
      .stroke({ width: 2.2, color: PALETTE.espressoInk });

    slot.container.position.set(center.x, center.y - 28);
    slot.container.alpha = 1;
    slot.container.scale.set(0.85);
    slot.container.visible = true;
  }

  private handleActionFeedback(ev: ActionEvent): void {
    const { x, y } = tileCenterToWorld(ev.tx, ev.ty);
    const store = useGameStore.getState();
    const tileKey = `${ev.tx},${ev.ty}`;

    switch (ev.kind) {
      case 'clear_boulder':
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'dirt', 12);
        audioEngine.playPickaxe();
        break;
      case 'clear_weed':
      case 'clear_log':
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'dirt', 10);
        audioEngine.playShears();
        break;
      case 'till':
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'dirt', 12);
        audioEngine.playTill();
        break;
      case 'water': {
        this.triggerToolAnim('water');
        if (store.inventory.upgrades.copperWateringCan) {
          for (const target of getCopperWaterTargets(ev.tx, ev.ty, this.facing, store.tiles)) {
            if (store.tiles[target.ty]?.[target.tx]?.soil !== 'none') {
              const c = tileCenterToWorld(target.tx, target.ty);
              this.spawnParticleBurst(c.x, c.y, 'water', 8);
            }
          }
        } else {
          this.spawnParticleBurst(x, y, 'water', 12);
        }
        audioEngine.playWater(false);
        break;
      }
      case 'refill':
        this.triggerToolAnim('water');
        this.spawnParticleBurst(x, y, 'water', 14);
        audioEngine.playWater(true);
        break;
      case 'harvest':
        this.triggerToolAnim('harvest');
        this.spawnParticleBurst(x, y - 10, 'sparkle', 14);
        this.triggerSpriteBounce(this.cropSprites.get(tileKey), 0.3);
        audioEngine.playHarvest();
        break;
      case 'plant':
        this.triggerToolAnim('harvest');
        this.spawnParticleBurst(x, y, 'dirt', 6);
        this.spawnParticleBurst(x, y - 6, 'sparkle', 4);
        this.triggerSpriteBounce(this.cropSprites.get(tileKey), 0.26);
        audioEngine.playPlant();
        break;
      case 'dry_load':
      case 'dry_rake':
      case 'dry_collect': {
        this.triggerToolAnim('harvest');
        this.spawnParticleBurst(
          x,
          y - 10,
          ev.kind === 'dry_load' ? 'dirt' : 'sparkle',
          ev.kind === 'dry_rake' ? 14 : 12
        );
        const rackObj = findPlacedObjectAt(store.placedObjects, ev.tx, ev.ty);
        const rackSprite =
          rackObj && rackObj.kind === 'extra_drying_rack'
            ? this.placedEntitySprites.get(rackObj.id)
            : this.dryingRackSprite;
        this.triggerSpriteBounce(rackSprite, 0.28);
        break;
      }
      case 'roast_complete':
        this.triggerToolAnim('harvest');
        this.spawnParticleBurst(x, y - 12, 'sparkle', ev.floatingTone === 'gold' ? 20 : 14);
        this.triggerSpriteBounce(this.roasterSprite, 0.3);
        break;
      case 'order_delivered':
      case 'purchase':
        this.spawnParticleBurst(x, y - 12, 'sparkle', ev.floatingTone === 'gold' ? 20 : 14);
        break;
      case 'cabin_door':
        audioEngine.playSleep();
        break;
      case 'place_object':
        this.triggerToolAnim('harvest');
        this.spawnParticleBurst(x, y, 'dirt', 8);
        this.spawnParticleBurst(x, y - 6, 'sparkle', 6);
        break;
      case 'brew_cup':
        this.triggerToolAnim('harvest');
        this.spawnParticleBurst(this.playerX, this.playerY - 22, 'sparkle', 14);
        break;
      case 'error':
        audioEngine.playError();
        break;
      default:
        break;
    }

    if (ev.floatingText) {
      const tone: 'default' | 'accent' | 'gold' =
        ev.floatingTone === 'gold'
          ? 'gold'
          : ev.kind === 'harvest' ||
              ev.kind === 'refill' ||
              ev.kind === 'dry_collect' ||
              ev.kind === 'roast_complete' ||
              ev.kind === 'order_delivered' ||
              ev.kind === 'place_object' ||
              ev.kind === 'brew_cup' ||
              ev.kind === 'error'
            ? 'accent'
            : 'default';
      this.spawnFloatingText(ev.tx, ev.ty, ev.floatingText, tone);
    }
  }

  private triggerToolAnim(type: 'water' | 'hoe' | 'harvest'): void {
    this.toolAnimType = type;
    this.toolAnimTimer = type === 'water' ? 0.34 : 0.25;
    if (type === 'harvest') {
      this.squashX = 0.86;
      this.squashY = 1.16;
    } else {
      this.squashX = 1.18;
      this.squashY = 0.85;
    }
  }

  /** Computes the clamped Screen-Space camera transform using pure coords.ts math. */
  private getCameraTransform(): CameraTransform {
    const z = this.currentZoom;
    const halfW = this.viewW / (2 * z);
    const halfH = this.viewH / (2 * z);

    const clampedX =
      this.worldWidth <= halfW * 2
        ? this.worldWidth * 0.5
        : Math.max(halfW, Math.min(this.worldWidth - halfW, this.camX));
    const topHeadroom = WORLD_TOP_BLEED_PX - 24; // 120px headroom for 70 du Cabin roof & 56 du northern trees
    const totalViewableH = this.worldHeight + topHeadroom;
    const clampedY =
      totalViewableH <= halfH * 2
        ? (this.worldHeight - topHeadroom) * 0.5
        : Math.max(halfH - topHeadroom, Math.min(this.worldHeight - halfH, this.camY));

    return {
      x: clampedX,
      y: clampedY,
      zoom: z,
      viewW: this.viewW,
      viewH: this.viewH,
    };
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.app.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return screenToWorldCoords(sx, sy, this.getCameraTransform());
  }

  private faceTowardTile(tx: number, ty: number): void {
    const target = tileCenterToWorld(tx, ty);
    const dx = target.x - this.playerX;
    const dy = target.y - this.playerY;
    const nextFacing = resolveFacingDirection(dx, dy, this.locomotion.facing);
    this.locomotion.facing = nextFacing;
    if (nextFacing === 'right') this.flipX = 1;
    else if (nextFacing === 'left') this.flipX = -1;
  }

  private isAnyModalOpen(): boolean {
    const s = useGameStore.getState();
    return (
      s.sleepModalOpen ||
      s.roasterModalOpen ||
      s.cityModalOpen ||
      s.backpackModalOpen ||
      s.activeChestId !== null ||
      s.activeDryingRackId !== null
    );
  }

  private triggerActiveToolOnFacedTile(): void {
    const store = useGameStore.getState();
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen()) return;

    const playerTile = worldToTile(this.playerX, this.playerY - 12);
    if (store.placementItemId) {
      const target = this.hoverTile ?? getFacedTile(this.playerX, this.playerY - 12, this.facing);
      if (isInBounds(target.tx, target.ty, store.tiles)) {
        store.placeSelectedObjectAt(target.tx, target.ty, playerTile);
      }
      return;
    }

    const { tx, ty } = getFacedTile(this.playerX, this.playerY - 12, this.facing);
    if (!isInBounds(tx, ty, store.tiles)) return;

    const res = store.useToolAt(tx, ty, this.facing, playerTile);
    if (res.kind === 'noop') {
      const under = worldToTile(this.playerX, this.playerY - 12);
      if (under.tx !== tx || under.ty !== ty) {
        store.useToolAt(under.tx, under.ty, this.facing, playerTile);
      }
    }
  }

  private handleTapAt(clientX: number, clientY: number): void {
    const store = useGameStore.getState();
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen()) return;

    const world = this.screenToWorld(clientX, clientY);
    const { tx, ty } = worldToTile(world.x, world.y);
    if (!isInBounds(tx, ty, store.tiles)) return;

    const playerTile = worldToTile(this.playerX, this.playerY - 12);

    // Placement Mode intercepts clicks to place the selected item directly
    if (store.placementItemId) {
      this.clickPath = [];
      this.pendingInteraction = null;
      this.faceTowardTile(tx, ty);
      store.placeSelectedObjectAt(tx, ty, playerTile);
      return;
    }

    const tile = store.tiles[ty][tx];

    // Clicking anywhere on the cabin foundation redirects to the Cabin Door
    const targetTx = tile.prop === 'cabin' ? this.landmarks.cabinDoor.tx : tx;
    const targetTy = tile.prop === 'cabin' ? this.landmarks.cabinDoor.ty : ty;
    const targetTile = store.tiles[targetTy][targetTx];
    const targetFlags = getTileFlags(this.map, targetTx, targetTy);
    const placedTarget = findPlacedObjectAt(store.placedObjects, targetTx, targetTy);

    const equippedSlot = getEquippedSlot(store);
    const equippedItemId = equippedSlot?.itemId ?? null;
    const equippedTool = getToolKindForItem(equippedItemId);
    const equippedSeed = equippedItemId !== null && isSeedItem(equippedItemId);

    const isInteractiveTarget =
      targetTile.prop === 'cabin_door' ||
      targetTile.prop === 'roaster' ||
      targetTile.prop === 'drying_rack' ||
      targetTile.prop === 'signpost' ||
      targetFlags.warpToCity ||
      (placedTarget !== null &&
        (placedTarget.kind === 'storage_chest' || placedTarget.kind === 'extra_drying_rack')) ||
      (equippedTool === 'pickaxe' && targetTile.clutter === 'boulder') ||
      (equippedTool === 'shears' &&
        (targetTile.clutter === 'weed' || targetTile.clutter === 'log')) ||
      (equippedTool === 'hoe' &&
        targetFlags.diggable &&
        targetTile.soil === 'none' &&
        targetTile.clutter === 'none' &&
        !placedTarget) ||
      (equippedTool === 'watering_can' &&
        (targetTile.soil !== 'none' || targetFlags.waterRefill)) ||
      (equippedTool === 'harvest_basket' && targetTile.cropStage === 3) ||
      (equippedSeed && targetTile.soil !== 'none' && targetTile.cropStage === null);

    if (
      isInteractiveTarget &&
      isWithinInteractRange(playerTile.tx, playerTile.ty, targetTx, targetTy)
    ) {
      this.clickPath = [];
      this.pendingInteraction = null;
      this.faceTowardTile(targetTx, targetTy);
      store.useToolAt(targetTx, targetTy, this.facing, playerTile);
      return;
    }

    const stopAdjacent =
      isInteractiveTarget ||
      !isTileWalkable(store.tiles, targetTx, targetTy, store.placedObjects);
    const path = findTilePath(
      store.tiles,
      playerTile.tx,
      playerTile.ty,
      targetTx,
      targetTy,
      stopAdjacent,
      store.placedObjects
    );

    if (path.length > 0) {
      this.clickPath = path;
      this.pendingInteraction = isInteractiveTarget ? { tx: targetTx, ty: targetTy } : null;
    } else if (
      isInteractiveTarget &&
      isWithinInteractRange(playerTile.tx, playerTile.ty, targetTx, targetTy)
    ) {
      this.faceTowardTile(targetTx, targetTy);
      store.useToolAt(targetTx, targetTy, this.facing, playerTile);
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const action = mapKeyCodeToAction(e.code);
    if (!action) return;

    const store = useGameStore.getState();

    if (store.gamePhase === 'title') {
      if (action === 'CONFIRM' || action === 'INTERACT') {
        e.preventDefault();
        store.setGamePhase('playing');
      }
      return;
    }

    if (action === 'CANCEL' || action === 'TOGGLE_PAUSE') {
      e.preventDefault();
      if (store.backpackModalOpen) {
        store.setBackpackModalOpen(false);
        return;
      }
      if (store.activeChestId !== null) {
        store.setActiveChestId(null);
        return;
      }
      if (store.activeDryingRackId !== null) {
        store.setActiveDryingRackId(null);
        return;
      }
      if (store.sleepModalOpen) {
        store.setSleepModalOpen(false);
        return;
      }
      if (store.roasterModalOpen) {
        store.setRoasterModalOpen(false);
        return;
      }
      if (store.cityModalOpen) {
        store.setCityModalOpen(false);
        return;
      }
      if (store.placementItemId !== null && action === 'CANCEL') {
        store.cancelPlacementMode();
        return;
      }
      store.setGamePhase(store.gamePhase === 'paused' ? 'playing' : 'paused');
      return;
    }

    if (action === 'TOGGLE_BACKPACK') {
      if (
        store.gamePhase === 'playing' &&
        !store.roasterModalOpen &&
        !store.cityModalOpen &&
        !store.sleepModalOpen &&
        store.activeChestId === null &&
        store.activeDryingRackId === null
      ) {
        e.preventDefault();
        store.setBackpackModalOpen(!store.backpackModalOpen);
      }
      return;
    }

    if (this.isAnyModalOpen()) {
      return;
    }

    if (action === 'TOGGLE_MUTE') {
      store.toggleMute();
      return;
    }

    if (action === 'CYCLE_SEED') {
      e.preventDefault();
      store.cycleSeedVarietal();
      return;
    }

    if (store.gamePhase !== 'playing') return;

    if (action === 'CYCLE_HOTBAR_ROW') {
      e.preventDefault();
      store.cycleHotbarRow(e.shiftKey ? -1 : 1);
      return;
    }

    const hotbarCol = getHotbarIndexForAction(action);
    if (hotbarCol !== null) {
      store.selectHotbarCol(hotbarCol);
      return;
    }

    if (action === 'ZOOM_IN') {
      store.adjustZoom(0.2);
      return;
    }
    if (action === 'ZOOM_OUT') {
      store.adjustZoom(-0.2);
      return;
    }

    if (action === 'INTERACT') {
      e.preventDefault();
      this.clickPath = [];
      this.pendingInteraction = null;
      this.triggerActiveToolOnFacedTile();
      return;
    }

    if (isMoveAction(action)) {
      e.preventDefault();
      this.actionsHeld.add(action);
      this.clickPath = [];
      this.pendingInteraction = null;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const action = mapKeyCodeToAction(e.code);
    if (action) {
      this.actionsHeld.delete(action);
    }
  };

  private clearHeldInputs = (): void => {
    this.actionsHeld.clear();
    this.activePointers.clear();
    this.pinchActive = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.isAnyModalOpen()) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.14 : -0.14;
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.targetZoom + delta));
    this.targetZoom = next;
    useGameStore.getState().setZoom(next);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button === 2) {
      const store = useGameStore.getState();
      if (store.placementItemId !== null) {
        e.preventDefault();
        store.cancelPlacementMode();
      }
      return;
    }

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.pinchStartZoom = this.targetZoom;
      this.pinchActive = true;
      this.pointerDownPos = null;
    } else if (this.activePointers.size === 1) {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (useGameStore.getState().placementItemId !== null) {
      e.preventDefault();
      useGameStore.getState().cancelPlacementMode();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.activePointers.size === 2 && this.pinchStartDist > 10) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / this.pinchStartDist;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.pinchStartZoom * ratio));
      this.targetZoom = nextZoom;
      useGameStore.getState().setZoom(nextZoom);
      return;
    }

    const world = this.screenToWorld(e.clientX, e.clientY);
    const { tx, ty } = worldToTile(world.x, world.y);
    const tiles = useGameStore.getState().tiles;
    this.hoverTile = isInBounds(tx, ty, tiles) ? { tx, ty } : null;
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);

    if (this.pinchActive) {
      if (this.activePointers.size === 0) {
        this.pinchActive = false;
      }
      return;
    }

    if (this.pointerDownPos && e.button === 0) {
      const moveDist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (moveDist < 14) {
        this.handleTapAt(e.clientX, e.clientY);
      }
    }
    this.pointerDownPos = null;
  };

  private onPointerLeave = (): void => {
    this.hoverTile = null;
  };

  private bindEvents(): void {
    const canvas = this.app.canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearHeldInputs);
    document.addEventListener('visibilitychange', this.clearHeldInputs);

    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('contextmenu', this.onContextMenu);

    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || this.destroyed) return;
      const w = Math.max(320, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      if (w !== this.viewW || h !== this.viewH) {
        this.viewW = w;
        this.viewH = h;
        this.app.renderer.resize(w, h);
        this.atmosphere.resize(w, h);
        this.applyCameraTransform();
      }
    });
    this.resizeObserver.observe(this.host);
  }

  private drawAnimatedWater(): void {
    const g = this.waterAnimLayer;
    g.clear();
    const t = this.elapsed;

    const bridgeTop = this.landmarks.bridgeRow * TILE_SIZE - 4;
    const bridgeBottom = (this.landmarks.bridgeRow + 1) * TILE_SIZE + 4;

    for (let i = 0; i < 18; i++) {
      const rawY = ((i * 58 + t * 28) % (this.worldHeight + 40)) - 20;
      if (rawY > bridgeTop && rawY < bridgeBottom) continue;
      const cx = 128 + Math.sin(rawY * 0.0085) * 14 + (i % 2 === 0 ? -16 : 16);
      g.moveTo(cx - 10, rawY)
        .quadraticCurveTo(cx, rawY - 3, cx + 10, rawY)
        .stroke({ width: 2.2, color: PALETTE.waterLight, cap: 'round', alpha: 0.78 });
    }

    const wfTop = this.map.wallRow * TILE_SIZE;
    const wfCx = 128 + Math.sin((wfTop + 32) * 0.0085) * 14;
    g.roundRect(wfCx - 44, wfTop, 88, 62, 6).fill(PALETTE.waterLight);
    for (let s = 0; s < 5; s++) {
      const sx = wfCx - 32 + s * 16;
      const offset = (t * 85 + s * 19) % 48;
      g.moveTo(sx, wfTop + 4 + offset * 0.5)
        .lineTo(sx, wfTop + 30 + offset * 0.5)
        .stroke({ width: 3.5, color: PALETTE.waterFoam, cap: 'round', alpha: 0.88 });
    }
    for (let f = 0; f < 5; f++) {
      const fx = wfCx - 30 + f * 15;
      const r = 7 + Math.sin(t * 5 + f * 1.4) * 2.5;
      g.circle(fx, wfTop + 62, r).fill({ color: PALETTE.waterFoam, alpha: 0.9 });
    }
  }

  private drawCursorHighlight(): void {
    const g = this.cursorLayer;
    g.clear();
    const store = useGameStore.getState();
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen()) {
      this.promptContainer.visible = false;
      this.placementGhostContainer.visible = false;
      return;
    }

    // Placement Mode: render crisp 64×64 / 128×64 green/red ghost preview snapped to grid
    if (store.placementItemId) {
      this.promptContainer.visible = false;
      const itemId = store.placementItemId;
      const def = ITEM_REGISTRY[itemId];
      const placeable = def.placeable;
      if (!placeable) {
        this.placementGhostContainer.visible = false;
        return;
      }

      const playerTile = worldToTile(this.playerX, this.playerY - 12);
      const anchor = this.hoverTile ?? getFacedTile(this.playerX, this.playerY - 12, this.facing);
      if (!isInBounds(anchor.tx, anchor.ty, store.tiles)) {
        this.placementGhostContainer.visible = false;
        return;
      }

      const valid = canPlaceObjectAt(store, itemId, anchor.tx, anchor.ty, playerTile);
      const frameColor = valid ? 0x2ea043 : 0xd63c2b;
      const wPx = placeable.width * TILE_SIZE;
      const hPx = placeable.height * TILE_SIZE;

      this.placementGhostFrame.clear();
      this.placementGhostFrame
        .roundRect(anchor.tx * TILE_SIZE + 2, anchor.ty * TILE_SIZE + 2, wPx - 4, hPx - 4, 10)
        .fill({ color: frameColor, alpha: valid ? 0.24 : 0.28 })
        .stroke({ width: 3.2, color: frameColor, alpha: 0.96 });

      if (itemId === 'stone_path') {
        this.placementGhostSprite.texture = this.registry.stone_path;
        this.placementGhostSprite.anchor.set(0.5, 0.5);
        this.placementGhostSprite.position.set(
          (anchor.tx + 0.5) * TILE_SIZE,
          (anchor.ty + 0.5) * TILE_SIZE
        );
      } else if (itemId === 'storage_chest') {
        this.placementGhostSprite.texture = this.registry.storage_chest;
        this.placementGhostSprite.anchor.set(0.5, 1.0);
        this.placementGhostSprite.position.set(
          (anchor.tx + 0.5) * TILE_SIZE,
          (anchor.ty + 1) * TILE_SIZE - 4
        );
      } else {
        this.placementGhostSprite.texture = this.registry.drying_rack_empty;
        this.placementGhostSprite.anchor.set(0.5, 1.0);
        this.placementGhostSprite.position.set(
          (anchor.tx + 1) * TILE_SIZE,
          (anchor.ty + 1) * TILE_SIZE + 4
        );
      }
      this.placementGhostSprite.alpha = valid ? 0.78 : 0.62;
      this.placementGhostSprite.tint = valid ? 0xffffff : 0xffb3a7;
      this.placementGhostContainer.visible = true;
      return;
    }

    this.placementGhostContainer.visible = false;

    const rack = this.landmarks.dryingRackAnchor;
    const roaster = this.landmarks.roasterAnchor;

    const faced = getFacedTile(this.playerX, this.playerY - 12, this.facing);
    if (isInBounds(faced.tx, faced.ty, store.tiles)) {
      const equippedSlot = getEquippedSlot(store);
      const isCopperWater =
        getToolKindForItem(equippedSlot?.itemId) === 'watering_can' &&
        store.inventory.upgrades.copperWateringCan &&
        store.tiles[faced.ty][faced.tx].soil !== 'none';

      const previewTiles = isCopperWater
        ? getCopperWaterTargets(faced.tx, faced.ty, this.facing, store.tiles)
        : [faced];

      for (const pt of previewTiles) {
        g.roundRect(
          pt.tx * TILE_SIZE + 3,
          pt.ty * TILE_SIZE + 3,
          TILE_SIZE - 6,
          TILE_SIZE - 6,
          8
        ).stroke({ width: 2.5, color: PALETTE.parchment, alpha: 0.72 });
      }
    }

    if (this.hoverTile) {
      const { tx, ty } = this.hoverTile;
      const hoverTile = store.tiles[ty]?.[tx];
      const prop = hoverTile?.prop;
      const placedHover = findPlacedObjectAt(store.placedObjects, tx, ty);
      if (prop === 'drying_rack' || prop === 'roaster') {
        const ax = prop === 'drying_rack' ? rack.tx : roaster.tx;
        const ay = prop === 'drying_rack' ? rack.ty : roaster.ty;
        g.roundRect(
          ax * TILE_SIZE + 2,
          ay * TILE_SIZE + 2,
          TILE_SIZE * 2 - 4,
          TILE_SIZE - 4,
          10
        )
          .fill({ color: PALETTE.parchment, alpha: 0.14 })
          .stroke({ width: 2.8, color: PALETTE.terracotta, alpha: 0.92 });
      } else if (placedHover && placedHover.kind === 'extra_drying_rack') {
        g.roundRect(
          placedHover.tx * TILE_SIZE + 2,
          placedHover.ty * TILE_SIZE + 2,
          TILE_SIZE * 2 - 4,
          TILE_SIZE - 4,
          10
        )
          .fill({ color: PALETTE.parchment, alpha: 0.14 })
          .stroke({ width: 2.8, color: PALETTE.terracotta, alpha: 0.92 });
      } else {
        g.roundRect(
          tx * TILE_SIZE + 2,
          ty * TILE_SIZE + 2,
          TILE_SIZE - 4,
          TILE_SIZE - 4,
          8
        )
          .fill({ color: PALETTE.parchment, alpha: 0.16 })
          .stroke({ width: 2.8, color: PALETTE.terracotta, alpha: 0.92 });
      }
    }

    this.updateInteractionPrompt();
  }

  private updateInteractionPrompt(): void {
    const store = useGameStore.getState();
    const playerTile = worldToTile(this.playerX, this.playerY - 12);
    const hoverProp = this.hoverTile
      ? store.tiles[this.hoverTile.ty]?.[this.hoverTile.tx]?.prop
      : 'none';
    const hoverPlaced = this.hoverTile
      ? findPlacedObjectAt(store.placedObjects, this.hoverTile.tx, this.hoverTile.ty)
      : null;

    const rack = this.landmarks.dryingRackAnchor;
    const roaster = this.landmarks.roasterAnchor;
    const signpost = this.landmarks.signpostTile;
    const cabinDoor = this.landmarks.cabinDoor;

    const formatPlacedPrompt = (obj: PlacedObject): { msg: string; x: number; y: number } | null => {
      if (obj.kind === 'storage_chest') {
        return {
          msg: '[E] Open Storage Chest',
          x: (obj.tx + 0.5) * TILE_SIZE,
          y: obj.ty * TILE_SIZE - 14,
        };
      }
      if (obj.kind === 'extra_drying_rack') {
        const r = store.extraDryingRacks[obj.id] ?? {
          status: 'empty',
          batchKg: 0,
          varietal: 'arabica',
          daysRemaining: 0,
          totalDays: 0,
          evenlyDried: false,
          rakedToday: false,
        };
        const paused = store.weather === 'rainy' && !store.inventory.upgrades.coveredDryingShed;
        const msg =
          r.status === 'ready'
            ? `[E] Collect +${r.batchKg} kg Green Beans`
            : r.status === 'drying'
              ? paused
                ? `[E] Rack Paused in Rain (${r.daysRemaining}d left)`
                : r.rakedToday
                  ? `[E] Drying ${r.batchKg} kg (${r.daysRemaining}d · Raked ✓)`
                  : `[E] Drying Rack (${r.daysRemaining}d · Rake!)`
              : '[E] Open Extra Drying Rack';
        return {
          msg,
          x: (obj.tx + 1) * TILE_SIZE,
          y: obj.ty * TILE_SIZE - (r.status === 'ready' ? 54 : 36),
        };
      }
      return null;
    };

    const getPromptFor = (
      kind: 'drying_rack' | 'roaster' | 'signpost' | 'cabin'
    ): { msg: string; x: number; y: number } => {
      if (kind === 'drying_rack') {
        const r = store.dryingRack;
        const hasShed = store.inventory.upgrades.coveredDryingShed;
        const paused = store.weather === 'rainy' && !hasShed;
        const msg =
          r.status === 'ready'
            ? `[E] Collect +${r.batchKg} kg Green Beans`
            : r.status === 'drying'
              ? paused
                ? `[E] Rack Paused in Rain (${r.daysRemaining}d left)`
                : r.rakedToday
                  ? `[E] Drying ${r.batchKg} kg (${r.daysRemaining}d · Raked ✓)`
                  : `[E] Drying Rack (${r.daysRemaining}d · Rake!)`
              : '[E] Open Drying Rack';
        const yOff = r.status === 'ready' ? (hasShed ? -74 : -54) : hasShed ? -68 : -36;
        return { msg, x: (rack.tx + 1) * TILE_SIZE, y: rack.ty * TILE_SIZE + yOff };
      }
      if (kind === 'roaster') {
        const totalGreen =
          store.inventory.greenBeansKg +
          store.inventory.bourbonGreenBeansKg +
          store.inventory.geishaGreenBeansKg;
        const msg =
          totalGreen >= 2 ? '[E] Open Drum Roaster' : 'Drum Roaster (Need 2 kg Green)';
        return { msg, x: (roaster.tx + 1) * TILE_SIZE, y: roaster.ty * TILE_SIZE - 54 };
      }
      if (kind === 'signpost') {
        return {
          msg: '[E] City Café Orders & Supply',
          x: (signpost.tx + 0.5) * TILE_SIZE,
          y: signpost.ty * TILE_SIZE - 14,
        };
      }
      return {
        msg: '[E] Cabin (Brew / Sleep)',
        x: (cabinDoor.tx + 0.5) * TILE_SIZE,
        y: cabinDoor.ty * TILE_SIZE - 14,
      };
    };

    let resolved: { msg: string; x: number; y: number } | null = null;
    if (hoverPlaced && (hoverPlaced.kind === 'storage_chest' || hoverPlaced.kind === 'extra_drying_rack')) {
      resolved = formatPlacedPrompt(hoverPlaced);
    } else if (hoverProp === 'drying_rack') {
      resolved = getPromptFor('drying_rack');
    } else if (hoverProp === 'roaster') {
      resolved = getPromptFor('roaster');
    } else if (hoverProp === 'signpost') {
      resolved = getPromptFor('signpost');
    } else if (hoverProp === 'cabin_door' || hoverProp === 'cabin') {
      resolved = getPromptFor('cabin');
    } else {
      for (const obj of store.placedObjects) {
        if (obj.kind === 'stone_path') continue;
        const inRange =
          isWithinInteractRange(playerTile.tx, playerTile.ty, obj.tx, obj.ty) ||
          (obj.width === 2 &&
            isWithinInteractRange(playerTile.tx, playerTile.ty, obj.tx + 1, obj.ty));
        if (inRange) {
          resolved = formatPlacedPrompt(obj);
          break;
        }
      }
      if (!resolved) {
        if (
          isWithinInteractRange(playerTile.tx, playerTile.ty, rack.tx, rack.ty) ||
          isWithinInteractRange(playerTile.tx, playerTile.ty, rack.tx + 1, rack.ty)
        ) {
          resolved = getPromptFor('drying_rack');
        } else if (
          isWithinInteractRange(playerTile.tx, playerTile.ty, roaster.tx, roaster.ty) ||
          isWithinInteractRange(playerTile.tx, playerTile.ty, roaster.tx + 1, roaster.ty)
        ) {
          resolved = getPromptFor('roaster');
        } else if (
          isWithinInteractRange(playerTile.tx, playerTile.ty, signpost.tx, signpost.ty)
        ) {
          resolved = getPromptFor('signpost');
        } else if (
          isWithinInteractRange(playerTile.tx, playerTile.ty, cabinDoor.tx, cabinDoor.ty)
        ) {
          resolved = getPromptFor('cabin');
        }
      }
    }

    if (!resolved) {
      this.promptContainer.visible = false;
      return;
    }

    const { msg, x, y } = resolved;
    if (msg !== this.lastPromptMsg) {
      this.lastPromptMsg = msg;
      this.promptText.text = msg;
      const padX = 10;
      const w = Math.max(96, this.promptText.width + padX * 2);
      const h = 24;
      this.promptBg.clear();
      this.promptBg
        .roundRect(-w / 2, -h / 2, w, h, 8)
        .fill(PALETTE.parchment)
        .stroke({ width: 2, color: PALETTE.espressoInk });
    }
    this.promptContainer.position.set(x, y + Math.sin(this.elapsed * 4) * 2);
    this.promptContainer.visible = true;
  }

  private applyCameraTransform(): void {
    const cam = this.getCameraTransform();
    this.worldContainer.scale.set(cam.zoom);
    this.worldContainer.position.set(
      Math.round(cam.viewW * 0.5 - cam.x * cam.zoom),
      Math.round(cam.viewH * 0.5 - cam.y * cam.zoom)
    );
  }

  private updatePlayer(dt: number): void {
    const store = useGameStore.getState();
    const canControl = store.gamePhase === 'playing' && !this.isAnyModalOpen();
    const isCaffeinated = store.caffeinatedMinutesRemaining > 0;
    const moveSpeed = isCaffeinated ? MOVE_SPEED * CAFFEINATED_SPEED_MULTIPLIER : MOVE_SPEED;

    let vx = 0;
    let vy = 0;
    if (canControl) {
      const move = getMoveVectorFromActions(this.actionsHeld);
      vx = move.vx;
      vy = move.vy;
    }

    let movedDist = 0;
    let intentVx = 0;
    let intentVy = 0;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      intentVx = vx / len;
      intentVy = vy / len;
      const dx = intentVx * moveSpeed * dt;
      const dy = intentVy * moveSpeed * dt;

      const footOriginY = this.playerY - 12;
      const resolved = resolveMovement(
        store.tiles,
        this.playerX,
        footOriginY,
        dx,
        dy,
        16,
        14,
        store.placedObjects
      );
      movedDist = Math.hypot(resolved.x - this.playerX, resolved.y - footOriginY);
      this.playerX = resolved.x;
      this.playerY = resolved.y + 12;
    } else if (canControl && this.clickPath.length > 0) {
      const nextNode = this.clickPath[0];
      const target = tileCenterToWorld(nextNode.tx, nextNode.ty);
      const targetFootY = target.y + 12;
      const dx = target.x - this.playerX;
      const dy = targetFootY - this.playerY;
      const dist = Math.hypot(dx, dy);

      if (dist <= moveSpeed * dt + 2) {
        if (dist > 0.01) {
          intentVx = dx / dist;
          intentVy = dy / dist;
        }
        this.playerX = target.x;
        this.playerY = targetFootY;
        movedDist = dist;
        this.clickPath.shift();

        if (this.clickPath.length === 0 && this.pendingInteraction) {
          const { tx, ty } = this.pendingInteraction;
          this.pendingInteraction = null;
          this.faceTowardTile(tx, ty);
          const pTile = worldToTile(this.playerX, this.playerY - 12);
          store.useToolAt(tx, ty, this.facing, pTile);
        }
      } else {
        intentVx = dx / dist;
        intentVy = dy / dist;
        const stepX = intentVx * moveSpeed * dt;
        const stepY = intentVy * moveSpeed * dt;
        const footOriginY = this.playerY - 12;
        const resolved = resolveMovement(
          store.tiles,
          this.playerX,
          footOriginY,
          stepX,
          stepY,
          16,
          14,
          store.placedObjects
        );
        movedDist = Math.hypot(resolved.x - this.playerX, resolved.y - footOriginY);
        this.playerX = resolved.x;
        this.playerY = resolved.y + 12;
      }
    }

    // Advance headless facing (with hysteresis), distance-driven walkPhase & damped moveBlend
    const actualSpeed = dt > 0 ? movedDist / dt : 0;
    const stepped = stepFarmerLocomotion(this.locomotion, intentVx, intentVy, actualSpeed, dt);
    if (this.locomotion.facing === 'right') this.flipX = 1;
    else if (this.locomotion.facing === 'left') this.flipX = -1;

    if (movedDist > 0.2) {
      if (stepped) {
        audioEngine.playStep();
      }
      if (isCaffeinated) {
        this.speedTrailAccum += dt;
        if (this.speedTrailAccum >= 0.11) {
          this.speedTrailAccum = 0;
          this.spawnParticleBurst(this.playerX - this.flipX * 14, this.playerY - 8, 'speed', 1);
        }
      }
    } else {
      this.speedTrailAccum = 0;
    }

    if (this.toolAnimTimer > 0) {
      this.toolAnimTimer = Math.max(0, this.toolAnimTimer - dt);
      if (this.toolAnimTimer === 0) this.toolAnimType = 'none';
    }
    const damp = 1 - Math.exp(-14 * dt);
    this.squashX += (1 - this.squashX) * damp;
    this.squashY += (1 - this.squashY) * damp;

    // Update multi-part rig (zero allocations; pins & pulses contact shadow externally)
    this.farmerRig.update(
      this.playerX,
      this.playerY,
      this.locomotion,
      this.flipX,
      this.squashX,
      this.squashY,
      this.toolAnimType,
      this.toolAnimTimer > 0
    );
  }

  private updateAmbientAndFX(dt: number): void {
    const store = useGameStore.getState();

    this.smokeAccum += dt;
    if (this.smokeAccum >= 0.72) {
      this.smokeAccum = 0;
      const chimneyX = (this.landmarks.cabinDoor.tx + 0.5) * TILE_SIZE + 42;
      const chimneyY = (this.landmarks.cabinDoor.ty + 1) * TILE_SIZE - 178;
      this.spawnParticleBurst(chimneyX, chimneyY, 'smoke', 1);
    }

    if (this.readyBadgeSprite && this.readyBadgeSprite.visible) {
      const rack = this.landmarks.dryingRackAnchor;
      const baseY =
        (rack.ty + 1) * TILE_SIZE - (store.inventory.upgrades.coveredDryingShed ? 132 : 84);
      this.readyBadgeSprite.y = baseY + Math.sin(this.elapsed * 5.2) * 5;
    }

    for (const [id, badge] of this.placedRackBadges) {
      if (!badge.visible) continue;
      const obj = store.placedObjects.find((p) => p.id === id);
      if (!obj) continue;
      const baseY = (obj.ty + 1) * TILE_SIZE - 84;
      badge.y = baseY + Math.sin(this.elapsed * 5.2 + obj.tx) * 5;
    }

    // Gentle highland wind sway (±1.5% sinusoidal skew/scale) on tree canopies & mature bushes
    const tSway = this.elapsed * 1.55;
    for (const entry of this.treeCanopySways) {
      if (entry.sprite.destroyed) continue;
      const w = Math.sin(tSway + entry.phase);
      entry.sprite.skew.x = w * entry.amp;
      entry.sprite.scale.set(
        entry.baseSx * (1 + w * 0.008),
        entry.baseSy * (1 - Math.abs(w) * 0.005)
      );
    }
    for (const entry of this.cropSways.values()) {
      if (entry.sprite.destroyed) continue;
      const w = Math.sin(tSway * 1.15 + entry.phase);
      entry.sprite.skew.x = w * entry.amp;
    }

    // Tactile squash-and-stretch pop animations (0.88 -> 1.06 -> 1.0) on harvested bushes / machines
    for (let i = this.activeBounces.length - 1; i >= 0; i--) {
      const b = this.activeBounces[i];
      if (b.sprite.destroyed) {
        this.activeBounces.splice(i, 1);
        continue;
      }
      b.elapsed += dt;
      const p = b.elapsed / b.duration;
      if (p >= 1) {
        b.sprite.scale.set(b.baseSx, b.baseSy);
        this.activeBounces.splice(i, 1);
        continue;
      }
      let syMod = 1;
      if (p < 0.32) {
        syMod = 1 - 0.12 * (p / 0.32); // 1.0 -> 0.88
      } else if (p < 0.72) {
        syMod = 0.88 + 0.18 * ((p - 0.32) / 0.4); // 0.88 -> 1.06
      } else {
        syMod = 1.06 - 0.06 * ((p - 0.72) / 0.28); // 1.06 -> 1.0
      }
      const sxMod = 2 - syMod; // Volume-preserving squash & stretch
      b.sprite.scale.set(b.baseSx * sxMod, b.baseSy * syMod);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      const t = 1 - p.life / p.maxLife;
      const sc = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.set(sc);
      p.sprite.alpha = Math.max(0, 1 - t * t);
    }

    for (const l of this.labels) {
      if (!l.active) continue;
      l.life -= dt;
      if (l.life <= 0) {
        l.active = false;
        l.container.visible = false;
        continue;
      }
      const progress = 1 - l.life / l.maxLife;
      l.container.y += l.vy * dt;
      l.vy *= Math.pow(0.18, dt);
      const pop = progress < 0.16 ? 0.85 + (progress / 0.16) * 0.2 : 1.0;
      l.container.scale.set(pop);
      l.container.alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;
    }
  }

  private tick = (): void => {
    if (this.destroyed) return;
    const rawDt = this.app.ticker.deltaMS / 1000;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    const store = useGameStore.getState();

    if (store.gamePhase === 'playing' && !this.isAnyModalOpen()) {
      this.clockAccum += dt;
      if (this.clockAccum >= 7) {
        this.clockAccum -= 7;
        store.advanceClockMinutes(10);
      }
    }

    this.updatePlayer(dt);
    this.updateAmbientAndFX(dt);
    this.drawAnimatedWater();
    this.drawCursorHighlight();
    this.atmosphere.update(
      dt,
      this.elapsed,
      store.weather,
      store.season,
      store.timeMinutes,
      store.roasterModalOpen
    );

    const camLerp = 1 - Math.exp(-7.5 * dt);
    const minFillZoom = Math.max(
      1.05,
      this.viewW / this.worldWidth,
      this.viewH / this.worldHeight
    );
    const desiredCamX =
      store.gamePhase === 'title'
        ? this.worldWidth * 0.5 + Math.sin(this.elapsed * 0.25) * 40
        : this.playerX;
    const desiredCamY =
      store.gamePhase === 'title'
        ? this.worldHeight * 0.52 + Math.cos(this.elapsed * 0.2) * 16
        : this.playerY - 18;
    const desiredZoom =
      store.gamePhase === 'title' ? Math.min(1.35, minFillZoom) : this.targetZoom;

    this.camX += (desiredCamX - this.camX) * camLerp;
    this.camY += (desiredCamY - this.camY) * camLerp;
    this.currentZoom += (desiredZoom - this.currentZoom) * (1 - Math.exp(-10 * dt));

    this.applyCameraTransform();
  };

  destroy(): void {
    this.destroyed = true;
    audioEngine.setRainAmbient(false);
    this.unsubscribeStore?.();
    this.resizeObserver?.disconnect();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearHeldInputs);
    document.removeEventListener('visibilitychange', this.clearHeldInputs);

    if (this.initialized) {
      const canvas = this.app.canvas;
      canvas.removeEventListener('wheel', this.onWheel);
      canvas.removeEventListener('pointerdown', this.onPointerDown);
      canvas.removeEventListener('pointermove', this.onPointerMove);
      canvas.removeEventListener('pointerup', this.onPointerUp);
      canvas.removeEventListener('pointercancel', this.onPointerUp);
      canvas.removeEventListener('pointerleave', this.onPointerLeave);
      canvas.removeEventListener('contextmenu', this.onContextMenu);
      this.app.ticker.remove(this.tick);
      destroySpriteRegistry(this.registry);
      this.app.destroy(true, { children: true, texture: true });
    }
  }
}
