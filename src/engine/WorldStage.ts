/**
 * Generic Multi-Location 2D PixiJS v8 World Stage Engine (`WorldStage`).
 * Supports seamless 250 ms fade-to-dark warps between Hillside Farm (24×16) and
 * Highland Village (48×36), `resolution: 1` baked backLayer textures (mobile GPU safe),
 * viewport frustum culling, pass-through scheduled Regular NPCs, and 5-layer Y-sorting.
 */

import { Application, Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { appearanceEquals } from '../data/characterAppearance';
import { ITEM_REGISTRY, getToolKindForItem, isSeedItem } from '../data/items';
import { ACTIVE_MAP, MapLandmarks, getMapLandmarks } from '../data/maps/hillsideFarm';
import {
  findBuildingAt,
  findMailboxAt,
  findWarpAt,
  getWorldMap,
  getWorldTileFlags,
} from '../data/maps/mapRegistry';
import type { MapWarp, WorldMapConfig } from '../data/maps/worldMapTypes';
import { REGULARS_CATALOG } from '../data/regulars';
import { spatialAmbientAudio } from '../audio/ambientAudio';
import { ActionEvent, useGameStore } from '../state/gameStore';
import { DryingRackVisualState } from './art/categories/props';
import { getRiverBankX, sampleRiverSpan } from './art/riverSpline';
import { AtmosphereLayer } from './AtmosphereLayer';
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
import { CritterSystem } from './CritterSystem';
import { FarmerRig } from './farmerRig';
import {
  InputAction,
  getHotbarIndexForAction,
  getMoveVectorFromActions,
  isMoveAction,
  mapKeyCodeToAction,
} from './input';
import { createSeededRng, hashSeed, RngFn } from './prng';
import { RegularNpcManager } from './regularNpcManager';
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
import {
  SpriteRegistry,
  createSpriteRegistry,
  destroySpriteRegistry,
  getDryingRackVariantTexture,
  getVariantTexture,
  rebakeCharacterAppearance,
} from './spriteRegistry';
import { SteppedClock, classifyFootstepSurface } from './steppedClock';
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
  RegularId,
  TileData,
  WorldMapId,
} from './worldConfig';
import {
  SwayEntry,
  buildStaticWorldProps,
  createDirectionalGroundShadow,
  updateDirectionalGroundShadow,
} from './worldPropBuilder';

interface PooledParticle {
  sprite: Sprite;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  stepChannel: 'env' | 'fast';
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

interface BounceAnim {
  sprite: Sprite;
  baseSx: number;
  baseSy: number;
  elapsed: number;
  duration: number;
}

const MOVE_SPEED = 225;
const PARTICLE_POOL_SIZE = 96;
const LABEL_POOL_SIZE = 10;
const WARP_FADE_DURATION_SEC = 0.25;

export class WorldStage {
  private host: HTMLElement;
  private app: Application;
  private registry!: SpriteRegistry;
  private atmosphere!: AtmosphereLayer;
  private critters!: CritterSystem;
  private steppedClock = new SteppedClock('stepped');
  private reducedMotionQuery: MediaQueryList | null = null;
  private initialized = false;
  private destroyed = false;

  // Active map config & cached dimensions
  private map: WorldMapConfig = getWorldMap('hillside_farm');
  private farmLandmarks: MapLandmarks = getMapLandmarks(ACTIVE_MAP);
  private worldWidth = this.map.cols * TILE_SIZE;
  private worldHeight = this.map.rows * TILE_SIZE;
  private bakedBackTexture: Texture | null = null;

  // 5-Layer Render Stack + Screen-Space Warp Fade Curtain:
  // 1. backLayer: resolution-1 baked organic ground + 6 FPS animated water
  // 2. terrainLayer: cached connected soil/paths, trout, directional shadows, 6 FPS rain rings, cursor
  // 3. entityLayer (sortableChildren=true): buildings, props, crops, bakery cat, farmer & regulars
  // 4. frontLayer (sortableChildren=true): overhead roofs, awnings, canopies, shed roof
  // 5. cloudShadowLayer -> airCritterLayer -> fxLayer -> atmosphere.screenLayer -> fadeCurtain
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
  private fadeCurtain = new Graphics();

  private placementGhostContainer = new Container();
  private placementGhostFrame = new Graphics();
  private placementGhostSprite!: Sprite;

  // Dynamic & static world sprites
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
  private bushSways: SwayEntry[] = [];
  private cropSways = new Map<string, SwayEntry>();
  private weedSways = new Map<string, SwayEntry>();
  private activeBounces: BounceAnim[] = [];

  private dryingRackSprite: Sprite | null = null;
  private roasterSprite: Sprite | null = null;
  private roasterBaseX = 0;
  private roasterBaseY = 0;
  private dryingShedRoofSprite: Sprite | null = null;
  private readyBadgeSprite: Sprite | null = null;
  private coveredShedActive = false;

  private regularNpcManager = new RegularNpcManager();

  private promptContainer = new Container();
  private promptBg = new Graphics();
  private promptText!: Text;
  private lastPromptMsg = '';

  // Player state (World Space)
  private farmerRig!: FarmerRig;
  private farmerShadowCore!: Sprite;
  private farmerShadowCast!: Sprite;
  private playerX = tileCenterToWorld(ACTIVE_MAP.spawnTile.tx, ACTIVE_MAP.spawnTile.ty).x;
  private playerY = tileCenterToWorld(ACTIVE_MAP.spawnTile.tx, ACTIVE_MAP.spawnTile.ty).y + 12;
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
  private pendingRegularId: RegularId | null = null;

  // 250 ms Warp Transition State Machine + Re-Arm Guard
  private warpPhase: 'idle' | 'fade_out' | 'fade_in' = 'idle';
  private warpElapsed = 0;
  private pendingWarp: MapWarp | null = null;
  private warpDisarmedTile: { tx: number; ty: number } | null = null;
  private lastWarpDirectiveSeq = 0;

  // Camera state
  private camX = this.worldWidth * 0.5;
  private camY = this.worldHeight * 0.5;
  private currentZoom = DEFAULT_ZOOM;
  private targetZoom = DEFAULT_ZOOM;
  private viewW = 1280;
  private viewH = 720;

  // Input state
  private actionsHeld = new Set<InputAction>();
  private hoverTile: { tx: number; ty: number } | null = null;
  private fxRng: RngFn = createSeededRng(hashSeed('world-stage-vfx-v2'));
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartZoom = DEFAULT_ZOOM;
  private pinchActive = false;
  private pointerDownPos: { x: number; y: number } | null = null;

  // Timers & ambient animation
  private elapsed = 0;
  private clockAccum = 0;
  private smokeAccum = 0;
  private roasterSmokeAccum = 0;
  private porchSteamAccum = 0;
  private cottageSmokeAccum = 0;
  private roasterCooldownTimer = 0;
  private lastRoastCompletedSeq = 0;
  private speedTrailAccum = 0;
  private springDtAccum = 0;
  private forceWaterRedraw = true;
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

    const store = useGameStore.getState();
    this.map = getWorldMap(store.activeMapId);
    this.worldWidth = this.map.cols * TILE_SIZE;
    this.worldHeight = this.map.rows * TILE_SIZE;

    this.registry = createSpriteRegistry(this.app.renderer, store.characters.appearance);
    this.steppedClock.setMode(store.animationTimingMode);
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.steppedClock.setReducedMotion(this.reducedMotionQuery.matches);
      this.reducedMotionQuery.addEventListener?.('change', this.onReducedMotionChange);
    }

    this.atmosphere = new AtmosphereLayer(
      this.registry,
      this.map,
      this.viewW,
      this.viewH,
      store.tiles
    );
    this.critters = new CritterSystem(this.registry);

    // Explicit Back-to-Front Render Pipeline
    this.entityLayer.sortableChildren = true;
    this.frontLayer.sortableChildren = true;
    this.terrainLayer.addChild(
      this.groundSurfaceLayer,
      this.critters.waterCritterLayer,
      this.shadowContainer,
      this.atmosphere.rainRippleLayer,
      this.cursorLayer
    );
    this.entityLayer.addChild(this.critters.entityCritterLayer);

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
      this.atmosphere.cloudShadowLayer,
      this.critters.airCritterLayer,
      this.fxLayer
    );

    this.fadeCurtain.eventMode = 'none';
    this.fadeCurtain.visible = false;
    this.fadeCurtain.alpha = 0;
    this.redrawFadeCurtain();

    this.app.stage.addChild(this.worldContainer, this.atmosphere.screenLayer, this.fadeCurtain);

    this.initFarmer();
    this.initPools();
    this.initInteractionPrompt();

    this.targetZoom = store.zoom;
    this.currentZoom = store.zoom;
    this.lastRoastCompletedSeq = store.roastCompletedSeq;
    audioEngine.setVolume(store.soundVolume);
    audioEngine.setMuted(store.muted);
    audioEngine.setRainAmbient(store.gamePhase === 'playing' && store.weather === 'rainy');

    // Load whichever map is persisted/active in store
    this.loadActiveMap(store.activeMapId, this.map.spawnTile);

    this.bindEvents();

    let prevActiveMapId = store.activeMapId;
    let prevTiles = store.tiles;
    let prevRack = store.dryingRack;
    let prevShed = store.inventory.upgrades.coveredDryingShed;
    let prevPlaced = store.placedObjects;
    let prevExtraRacks = store.extraDryingRacks;
    let prevAppearance = store.characters.appearance;
    let prevZoom = store.zoom;
    let prevMuted = store.muted;
    let prevVolume = store.soundVolume;
    let prevWeather = store.weather;
    let prevPhase = store.gamePhase;
    let prevAnimMode = store.animationTimingMode;

    this.unsubscribeStore = useGameStore.subscribe((next) => {
      // External map/spawn directive (day rollover pass-out in town -> Cabin, or resetFarm)
      if (
        next.warpSpawnDirective &&
        next.warpSpawnDirective.seq !== this.lastWarpDirectiveSeq
      ) {
        this.lastWarpDirectiveSeq = next.warpSpawnDirective.seq;
        const dir = next.warpSpawnDirective;
        prevActiveMapId = next.activeMapId;
        prevTiles = next.tiles;
        prevRack = next.dryingRack;
        prevShed = next.inventory.upgrades.coveredDryingShed;
        prevPlaced = next.placedObjects;
        prevExtraRacks = next.extraDryingRacks;
        this.loadActiveMap(dir.mapId, { tx: dir.tx, ty: dir.ty });
        if (this.warpPhase === 'idle') {
          this.warpPhase = 'fade_in';
          this.warpElapsed = 0;
          this.fadeCurtain.alpha = 1;
          this.fadeCurtain.visible = true;
        }
      } else if (next.activeMapId !== prevActiveMapId) {
        prevActiveMapId = next.activeMapId;
        prevTiles = next.tiles;
        prevRack = next.dryingRack;
        prevShed = next.inventory.upgrades.coveredDryingShed;
        prevPlaced = next.placedObjects;
        prevExtraRacks = next.extraDryingRacks;
        this.loadActiveMap(next.activeMapId);
      } else {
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
          syncDynamicGroundLayer(
            this.groundSurfaceLayer,
            next.tiles,
            next.placedObjects,
            this.registry
          );
        }
      }

      if (!appearanceEquals(next.characters.appearance, prevAppearance)) {
        prevAppearance = next.characters.appearance;
        rebakeCharacterAppearance(this.app.renderer, this.registry, next.characters.appearance);
        this.farmerRig?.refreshTextures();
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
      if (next.animationTimingMode !== prevAnimMode) {
        prevAnimMode = next.animationTimingMode;
        this.steppedClock.setMode(next.animationTimingMode);
        this.forceWaterRedraw = true;
      }
      if (next.roastCompletedSeq !== this.lastRoastCompletedSeq) {
        this.lastRoastCompletedSeq = next.roastCompletedSeq;
        this.roasterCooldownTimer = 6.2;
        if (this.map.id === 'hillside_farm') {
          const rx = (this.farmLandmarks.roasterAnchor.tx + 1) * TILE_SIZE;
          const ry = (this.farmLandmarks.roasterAnchor.ty + 1) * TILE_SIZE - 56;
          this.spawnParticleBurst(rx, ry, 'steam', 8);
          this.spawnParticleBurst(rx, ry - 12, 'sparkle', 8);
        }
      }
      if (next.lastActionEvent && next.lastActionEvent.id !== this.lastEventId) {
        this.lastEventId = next.lastActionEvent.id;
        this.handleActionFeedback(next.lastActionEvent);
      }
    });

    this.app.ticker.add(this.tick);
    this.initialized = true;
  }

  private onReducedMotionChange = (e: MediaQueryListEvent): void => {
    this.steppedClock.setReducedMotion(e.matches);
  };

  private redrawFadeCurtain(): void {
    this.fadeCurtain.clear();
    this.fadeCurtain.rect(0, 0, this.viewW, this.viewH).fill(0x1b120e);
  }

  /**
   * Loads a location map (`hillside_farm` or `highland_town`), explicitly destroying the
   * previous map's `resolution: 1` baked backLayer RenderTexture & static/NPC containers.
   */
  private loadActiveMap(mapId: WorldMapId, spawnTile?: { tx: number; ty: number }): void {
    const store = useGameStore.getState();

    // 1. Cleanly dispose previous map's baked backLayer RenderTexture & children
    if (this.waterAnimLayer.parent === this.backLayer) {
      this.backLayer.removeChild(this.waterAnimLayer);
    }
    const oldBackChildren = this.backLayer.removeChildren();
    for (const child of oldBackChildren) {
      child.destroy({ children: true });
    }
    if (this.bakedBackTexture) {
      this.bakedBackTexture.destroy(true);
      this.bakedBackTexture = null;
    }

    // 2. Dispose previous map's static & dynamic world sprites
    this.clearMapSprites();
    this.regularNpcManager.clear();

    // 3. Configure new map dimensions & bake `resolution: 1` static ground
    this.map = getWorldMap(mapId);
    this.worldWidth = this.map.cols * TILE_SIZE;
    this.worldHeight = this.map.rows * TILE_SIZE;
    this.hoverTile = null;
    this.clickPath = [];
    this.pendingInteraction = null;
    this.pendingRegularId = null;
    this.lastPromptMsg = '';
    this.promptContainer.visible = false;

    const { bakedBackTexture } = buildOrganicBackLayer(
      this.app.renderer,
      this.backLayer,
      this.waterAnimLayer,
      this.map,
      store.tiles,
      this.registry
    );
    this.bakedBackTexture = bakedBackTexture;

    this.atmosphere.configureForMap(this.map, this.registry, store.tiles);
    this.critters.configureForMap(this.map, store.tiles, this.registry);
    spatialAmbientAudio.configureForMap(store.tiles);
    this.forceWaterRedraw = true;

    // Clear active pooled particles so old map smoke/steam never leaks across warps
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      this.particles[i].sprite.visible = false;
    }

    // 4. Build static buildings, props, trees, canopies & ground shadows
    const built = buildStaticWorldProps(
      this.map,
      store.tiles,
      this.registry,
      this.entityLayer,
      this.frontLayer,
      this.shadowContainer,
      this.fxLayer
    );
    this.staticEntitySprites = built.staticEntitySprites;
    this.staticFrontSprites = built.staticFrontSprites;
    this.staticShadowSprites = built.staticShadowSprites;
    this.treeCanopySways = built.treeCanopySways;
    this.bushSways = built.bushSways;
    this.dryingRackSprite = built.dryingRackSprite;
    this.roasterSprite = built.roasterSprite;
    this.roasterBaseX = built.roasterSprite?.x ?? 0;
    this.roasterBaseY = built.roasterSprite?.y ?? 0;
    this.dryingShedRoofSprite = built.dryingShedRoofSprite;
    this.readyBadgeSprite = built.readyBadgeSprite;

    // 5. Sync dynamic tiles, placed objects, drying rack visuals & cached ground surface
    this.syncTilesFromStore(store.tiles);
    this.syncDryingRackVisual(store.dryingRack, store.inventory.upgrades.coveredDryingShed);
    this.syncPlacedObjects(store.placedObjects, store.extraDryingRacks);
    syncDynamicGroundLayer(this.groundSurfaceLayer, store.tiles, store.placedObjects, this.registry);

    // 6. Mount pass-through scheduled Regular NPCs when in Highland Village
    this.regularNpcManager.mountForMap(
      mapId,
      this.entityLayer,
      this.shadowContainer,
      this.registry,
      store.timeMinutes
    );

    // 7. Position Farmer cleanly on spawn tile & snap camera + paper grain immediately
    const targetSpawn = spawnTile ?? this.map.spawnTile;
    const center = tileCenterToWorld(targetSpawn.tx, targetSpawn.ty);
    this.playerX = center.x;
    this.playerY = center.y + 12;
    this.locomotion.moveBlend = 0;
    this.farmerRig.update(
      this.playerX,
      this.playerY,
      this.locomotion,
      this.flipX,
      1,
      1,
      'none',
      false,
      this.steppedClock.charStep,
      this.locomotion.walkPhase
    );

    this.camX = this.playerX;
    this.camY = this.playerY - 24;
    const cam = this.applyCameraTransform();
    this.atmosphere.syncPaperGrainWorldLock(cam.x, cam.y, cam.zoom);
  }

  private clearMapSprites(): void {
    for (const s of this.staticEntitySprites) s.destroy();
    for (const s of this.staticFrontSprites) s.destroy();
    for (const s of this.staticShadowSprites) s.destroy({ children: true });
    this.staticEntitySprites = [];
    this.staticFrontSprites = [];
    this.staticShadowSprites = [];
    this.treeCanopySways = [];
    this.bushSways = [];
    this.activeBounces = [];

    if (this.readyBadgeSprite) {
      this.readyBadgeSprite.destroy();
      this.readyBadgeSprite = null;
    }
    this.dryingRackSprite = null;
    this.roasterSprite = null;
    this.dryingShedRoofSprite = null;

    for (const s of this.cropSprites.values()) s.destroy();
    for (const sh of this.cropShadows.values()) sh.destroy({ children: true });
    for (const s of this.clutterSprites.values()) s.destroy();
    for (const sh of this.clutterShadows.values()) sh.destroy({ children: true });
    for (const s of this.placedEntitySprites.values()) s.destroy();
    for (const list of this.placedEntityShadows.values()) {
      for (const sh of list) sh.destroy({ children: true });
    }
    for (const b of this.placedRackBadges.values()) b.destroy();

    this.cropSprites.clear();
    this.cropShadows.clear();
    this.cropSways.clear();
    this.clutterSprites.clear();
    this.clutterShadows.clear();
    this.weedSways.clear();
    this.placedEntitySprites.clear();
    this.placedEntityShadows.clear();
    this.placedRackBadges.clear();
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
    this.coveredShedActive = coveredShed;
    const rackAnchor = this.farmLandmarks.dryingRackAnchor;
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
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 220,
        life: 0,
        maxLife: 0.5,
        startScale: WORLD_SPRITE_SCALE,
        endScale: 0.1,
        stepChannel: 'fast',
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

        // 1. Coffee crop sprites in entityLayer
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

          if (tile.cropStage >= 1) {
            const existingSway = this.cropSways.get(key);
            if (existingSway) {
              existingSway.sprite = sprite;
              existingSway.baseSx = baseSx;
              existingSway.baseSy = baseSy;
              existingSway.amp = tile.cropStage >= 2 ? 0.03 : 0.015;
            } else {
              this.cropSways.set(key, {
                sprite,
                baseSx,
                baseSy,
                phase: tx * 0.87 + ty * 1.31,
                amp: tile.cropStage >= 2 ? 0.03 : 0.015,
                worldX: px,
                worldY: py,
                springDisp: 0,
                springVel: 0,
                brushRadius: 34,
                brushCooldown: 0,
              });
            }
          } else {
            this.cropSways.delete(key);
            sprite.skew.x = 0;
          }

          const shadowRx = tile.cropStage === 0 ? 8 : tile.cropStage === 1 ? 12 : 17;
          const shadowRy = tile.cropStage === 0 ? 3.2 : tile.cropStage === 1 ? 4.5 : 5.8;
          const castOx =
            (tile.cropStage === 0 ? 4.5 : tile.cropStage === 1 ? 6.5 : 8.5) * v.scaleFactor;
          const castOy =
            (tile.cropStage === 0 ? 2.2 : tile.cropStage === 1 ? 3.2 : 4.2) * v.scaleFactor;
          let shadow = this.cropShadows.get(key);
          if (!shadow) {
            shadow = createDirectionalGroundShadow(
              this.shadowContainer,
              this.registry,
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
            updateDirectionalGroundShadow(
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

        // 2. Clearable clutter sprites in entityLayer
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

          if (tile.clutter === 'weed') {
            const existingWeed = this.weedSways.get(key);
            if (existingWeed) {
              existingWeed.sprite = sprite;
            } else {
              this.weedSways.set(key, {
                sprite,
                baseSx: WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX,
                baseSy: WORLD_SPRITE_SCALE * v.scaleFactor,
                phase: tx * 1.17 + ty * 0.79,
                amp: 0.03,
                worldX: px,
                worldY: py,
                springDisp: 0,
                springVel: 0,
                brushRadius: 34,
                brushCooldown: 0,
              });
            }
          } else {
            this.weedSways.delete(key);
            sprite.skew.x = 0;
          }

          if (!this.clutterShadows.has(key)) {
            const rx = tile.clutter === 'log' ? 24 : tile.clutter === 'boulder' ? 21 : 14;
            const ry = tile.clutter === 'log' ? 6.5 : tile.clutter === 'boulder' ? 6.5 : 4.5;
            const castOx = (tile.clutter === 'weed' ? 6.5 : 9.2) * v.scaleFactor;
            const castOy = (tile.clutter === 'weed' ? 3.2 : 4.5) * v.scaleFactor;
            const sh = createDirectionalGroundShadow(
              this.shadowContainer,
              this.registry,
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
        this.weedSways.delete(k);
      }
    }
    for (const [k, s] of this.clutterShadows) {
      if (!activeClutterKeys.has(k)) {
        s.destroy({ children: true });
        this.clutterShadows.delete(k);
      }
    }

    // Keep Farm pollinator anchors synced with blooming (`cropStage === 2`) coffee bushes
    this.critters?.syncPollinatorAnchors(tiles);
  }

  private syncPlacedObjects(
    placedObjects: PlacedObject[],
    extraDryingRacks: Record<string, DryingRackState>
  ): void {
    const activeEntityIds = new Set<string>();
    const activeBadgeIds = new Set<string>();

    for (const obj of placedObjects) {
      if (obj.kind === 'stone_path') continue;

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

          const sh = createDirectionalGroundShadow(
            this.shadowContainer,
            this.registry,
            px,
            py - 6,
            24,
            7.5,
            10,
            5,
            1.28,
            1.22,
            0
          );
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
          sprite.zIndex = computeSortZIndex(
            py,
            this.farmLandmarks.buildingSortOffsets.drying_rack
          );
          this.entityLayer.addChild(sprite);
          this.placedEntitySprites.set(obj.id, sprite);

          const shadows = [
            createDirectionalGroundShadow(
              this.shadowContainer,
              this.registry,
              px,
              py - 14,
              52,
              10.5,
              14,
              7,
              1.28,
              1.32,
              0
            ),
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
    kind: 'water' | 'dirt' | 'sparkle' | 'smoke' | 'speed' | 'dust' | 'steam',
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
              : kind === 'dust'
                ? this.registry.particle_dust
                : kind === 'steam'
                  ? this.registry.particle_steam
                  : this.registry.particle_smoke;

    const stepChannel: 'env' | 'fast' =
      kind === 'smoke' || kind === 'steam' || kind === 'dust' ? 'env' : 'fast';

    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.stepChannel = stepChannel;
      p.sprite.texture = tex;
      p.sprite.visible = true;
      p.sprite.alpha = kind === 'steam' ? 0.78 : kind === 'dust' ? 0.72 : 1;
      p.x = x + (this.fxRng() - 0.5) * (kind === 'dust' || kind === 'steam' ? 10 : 18);
      p.y = y + (this.fxRng() - 0.5) * (kind === 'dust' || kind === 'steam' ? 6 : 10);
      p.sprite.position.set(p.x, p.y);

      if (kind === 'smoke') {
        p.vx = 10 + this.fxRng() * 14;
        p.vy = -22 - this.fxRng() * 14;
        p.gravity = -4;
        p.maxLife = 1.8 + this.fxRng() * 0.7;
        p.startScale = 0.45 * WORLD_SPRITE_SCALE;
        p.endScale = 1.35 * WORLD_SPRITE_SCALE;
      } else if (kind === 'steam') {
        p.vx = (this.fxRng() - 0.4) * 9;
        p.vy = -18 - this.fxRng() * 10;
        p.gravity = -3;
        p.maxLife = 1.35 + this.fxRng() * 0.5;
        p.startScale = 0.55 * WORLD_SPRITE_SCALE;
        p.endScale = 1.25 * WORLD_SPRITE_SCALE;
      } else if (kind === 'dust') {
        p.vx = (this.fxRng() - 0.5) * 26;
        p.vy = -12 - this.fxRng() * 12;
        p.gravity = 16;
        p.maxLife = 0.42 + this.fxRng() * 0.16;
        p.startScale = 0.65 * WORLD_SPRITE_SCALE;
        p.endScale = 1.15 * WORLD_SPRITE_SCALE;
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
      case 'regular_delivery':
        this.spawnParticleBurst(x, y - 14, 'sparkle', ev.floatingTone === 'gold' ? 20 : 14);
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
              ev.kind === 'regular_delivery' ||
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

  private getCameraTransform(): CameraTransform {
    const z = this.currentZoom;
    const halfW = this.viewW / (2 * z);
    const halfH = this.viewH / (2 * z);

    const clampedX =
      this.worldWidth <= halfW * 2
        ? this.worldWidth * 0.5
        : Math.max(halfW, Math.min(this.worldWidth - halfW, this.camX));
    const topHeadroom = WORLD_TOP_BLEED_PX - 24;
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

  private faceTowardWorld(wx: number, wy: number): void {
    const dx = wx - this.playerX;
    const dy = wy - this.playerY;
    const nextFacing = resolveFacingDirection(dx, dy, this.locomotion.facing);
    this.locomotion.facing = nextFacing;
    if (nextFacing === 'right') this.flipX = 1;
    else if (nextFacing === 'left') this.flipX = -1;
  }

  private faceTowardTile(tx: number, ty: number): void {
    const target = tileCenterToWorld(tx, ty);
    this.faceTowardWorld(target.x, target.y);
  }

  private isAnyModalOpen(): boolean {
    const s = useGameStore.getState();
    return (
      s.sleepModalOpen ||
      s.roasterModalOpen ||
      s.cityModalOpen ||
      s.marketModalOpen ||
      s.supplyModalOpen ||
      s.activeDialogueRegularId !== null ||
      s.backpackModalOpen ||
      s.activeChestId !== null ||
      s.activeDryingRackId !== null
    );
  }

  private triggerActiveToolOnFacedTile(): void {
    const store = useGameStore.getState();
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen() || this.warpPhase !== 'idle') return;

    // Prioritize adjacent pass-through village regulars on Highland Village
    if (this.map.id === 'highland_town' && !store.placementItemId) {
      const nearbyRegular = this.regularNpcManager.findNearbyForInteract(
        this.playerX,
        this.playerY,
        this.facing
      );
      if (nearbyRegular) {
        this.faceTowardWorld(nearbyRegular.pose.x, nearbyRegular.pose.y + 12);
        store.setActiveDialogueRegularId(nearbyRegular.id, 'npc');
        return;
      }
    }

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
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen() || this.warpPhase !== 'idle') return;

    const world = this.screenToWorld(clientX, clientY);
    const { tx, ty } = worldToTile(world.x, world.y);
    if (!isInBounds(tx, ty, store.tiles)) return;

    const playerTile = worldToTile(this.playerX, this.playerY - 12);

    // 1. Placement Mode intercepts clicks
    if (store.placementItemId) {
      this.clickPath = [];
      this.pendingInteraction = null;
      this.pendingRegularId = null;
      this.faceTowardTile(tx, ty);
      store.placeSelectedObjectAt(tx, ty, playerTile);
      return;
    }

    // 2. Hit-test pass-through Regular NPCs in Highland Village
    if (this.map.id === 'highland_town') {
      const hitNpc = this.regularNpcManager.findHitAtWorld(world.x, world.y);
      if (hitNpc) {
        const dist = Math.hypot(hitNpc.pose.x - this.playerX, hitNpc.pose.y + 12 - this.playerY);
        if (dist <= TILE_SIZE * 1.85) {
          this.clickPath = [];
          this.pendingInteraction = null;
          this.pendingRegularId = null;
          this.faceTowardWorld(hitNpc.pose.x, hitNpc.pose.y + 12);
          store.setActiveDialogueRegularId(hitNpc.id, 'npc');
          return;
        }
        const path = findTilePath(
          store.tiles,
          playerTile.tx,
          playerTile.ty,
          hitNpc.pose.tx,
          hitNpc.pose.ty,
          true,
          store.placedObjects
        );
        if (path.length > 0) {
          this.clickPath = path;
          this.pendingInteraction = null;
          this.pendingRegularId = hitNpc.id;
        }
        return;
      }
    }

    const tile = store.tiles[ty][tx];

    // Redirect clicks on farm cabin footprint to Cabin Door
    const targetTx =
      this.map.id === 'hillside_farm' && tile.prop === 'cabin'
        ? this.farmLandmarks.cabinDoor.tx
        : tx;
    const targetTy =
      this.map.id === 'hillside_farm' && tile.prop === 'cabin'
        ? this.farmLandmarks.cabinDoor.ty
        : ty;
    const targetTile = store.tiles[targetTy][targetTx];
    const targetFlags = getWorldTileFlags(this.map, targetTx, targetTy);
    const placedTarget = findPlacedObjectAt(store.placedObjects, targetTx, targetTy);

    const equippedSlot = getEquippedSlot(store);
    const equippedItemId = equippedSlot?.itemId ?? null;
    const equippedTool = getToolKindForItem(equippedItemId);
    const equippedSeed = equippedItemId !== null && isSeedItem(equippedItemId);

    const isVillageInteractive =
      targetTile.prop === 'market_stall' ||
      targetTile.prop === 'farm_supply_stall' ||
      targetTile.prop === 'reserved_lot' ||
      targetTile.prop === 'bakery' ||
      targetTile.prop === 'bakery_window' ||
      targetTile.prop === 'supply_shop' ||
      targetTile.prop === 'cottage_sage' ||
      targetTile.prop === 'cottage_ochre' ||
      targetTile.prop === 'mailbox' ||
      targetTile.prop === 'village_signpost' ||
      targetTile.prop === 'spyglass' ||
      findMailboxAt(this.map, targetTx, targetTy) !== null;

    const isInteractiveTarget =
      targetTile.prop === 'cabin_door' ||
      targetTile.prop === 'roaster' ||
      targetTile.prop === 'drying_rack' ||
      targetTile.prop === 'signpost' ||
      isVillageInteractive ||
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
      this.pendingRegularId = null;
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
      this.pendingRegularId = null;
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
      // TitleScreen owns keyboard interaction (skip intro pan, menu navigation, Settings/Exit subviews)
      return;
    }

    if (action === 'CANCEL' || action === 'TOGGLE_PAUSE') {
      e.preventDefault();
      if (store.activeDialogueRegularId !== null) {
        store.setActiveDialogueRegularId(null);
        return;
      }
      if (store.marketModalOpen) {
        store.setMarketModalOpen(false);
        return;
      }
      if (store.supplyModalOpen) {
        store.setSupplyModalOpen(false);
        return;
      }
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
        !store.marketModalOpen &&
        !store.supplyModalOpen &&
        store.activeDialogueRegularId === null &&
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
      this.pendingRegularId = null;
      this.triggerActiveToolOnFacedTile();
      return;
    }

    if (isMoveAction(action)) {
      e.preventDefault();
      this.actionsHeld.add(action);
      this.clickPath = [];
      this.pendingInteraction = null;
      this.pendingRegularId = null;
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
        this.redrawFadeCurtain();
        this.applyCameraTransform();
      }
    });
    this.resizeObserver.observe(this.host);
  }

  private drawAnimatedWater(): void {
    // Gate water ripples, waterfall foam, and obstruction rings on `waterStep` (6 FPS in Storybook mode)
    if (!this.forceWaterRedraw && !this.steppedClock.waterTicked) return;
    this.forceWaterRedraw = false;

    const g = this.waterAnimLayer;
    g.clear();
    const t = this.steppedClock.waterStep;

    if (this.map.id === 'highland_town') {
      // Gentle SW village brook current ripples (cols 6..7, rows 22..35, skipping bridgeRow=26)
      const brookLeft = 6 * TILE_SIZE + 14;
      const brookRight = 8 * TILE_SIZE - 14;
      const brookStartY = 22 * TILE_SIZE + 16;
      const brookSpan = 14 * TILE_SIZE;
      const bridgeTop = this.map.bridgeRow * TILE_SIZE - 6;
      const bridgeBottom = (this.map.bridgeRow + 1) * TILE_SIZE + 6;

      for (let i = 0; i < 14; i++) {
        const rawY = brookStartY + ((i * 64 + t * 26) % brookSpan);
        if (rawY > bridgeTop && rawY < bridgeBottom) continue;
        const lane = i % 2 === 0 ? 0.32 : 0.68;
        const rx = brookLeft + (brookRight - brookLeft) * lane;
        g.moveTo(rx - 9, rawY)
          .quadraticCurveTo(rx, rawY - 3, rx + 9, rawY)
          .stroke({ width: 2.1, color: PALETTE.waterLight, cap: 'round', alpha: 0.72 });
      }

      // Stepped 6 FPS obstruction ripples wrapping around village footbridge pilings & brook stones
      const bridgePilings = [
        { x: brookLeft + 10, y: bridgeBottom + 3 },
        { x: brookRight - 10, y: bridgeBottom + 3 },
        { x: (brookLeft + brookRight) * 0.5, y: 29.6 * TILE_SIZE },
      ];
      for (let i = 0; i < bridgePilings.length; i++) {
        const p0 = (t * 0.85 + i * 0.33) % 1;
        const r = 6 + p0 * 14;
        g.ellipse(bridgePilings[i].x, bridgePilings[i].y, r, r * 0.42).stroke({
          width: 1.6,
          color: PALETTE.waterFoam,
          alpha: (1 - p0) * 0.58,
        });
      }

      // Market Square fountain shimmer droplets (cols 22..23, rows 17..18)
      const fx = 23 * TILE_SIZE;
      const fy = 18 * TILE_SIZE + 6;
      for (let i = 0; i < 3; i++) {
        const p = (t * 1.15 + i * 0.33) % 1;
        const r = 10 + p * 26;
        g.ellipse(fx, fy - 12, r, r * 0.44).stroke({
          width: 1.8,
          color: PALETTE.waterFoam,
          alpha: (1 - p) * 0.55,
        });
      }
      return;
    }

    // Hillside Farm spline river + waterfall cascade
    const bridgeTop = this.farmLandmarks.bridgeRow * TILE_SIZE - 4;
    const bridgeBottom = (this.farmLandmarks.bridgeRow + 1) * TILE_SIZE + 4;
    const wfTop = this.map.wallRow * TILE_SIZE + 2;
    const wfBot = wfTop + 62;

    for (let i = 0; i < 18; i++) {
      const rawY = ((i * 58 + t * 28) % (this.worldHeight + 40)) - 20;
      if (rawY > bridgeTop && rawY < bridgeBottom) continue;
      if (rawY > wfTop - 10 && rawY < wfBot + 14) continue;
      const leftIn = getRiverBankX(rawY, 'left', 'inner');
      const rightIn = getRiverBankX(rawY, 'right', 'inner');
      const lane = i % 2 === 0 ? 0.34 : 0.66;
      const rx = leftIn + (rightIn - leftIn) * lane;
      g.moveTo(rx - 9, rawY)
        .quadraticCurveTo(rx, rawY - 3, rx + 9, rawY)
        .stroke({ width: 2.2, color: PALETTE.waterLight, cap: 'round', alpha: 0.78 });
    }

    // Animated 6 FPS concentric obstruction ripples around bridge pilings & mid-stream stones
    const bridgeSpan = sampleRiverSpan(bridgeBottom + 4);
    const stoneY1 = (this.farmLandmarks.bridgeRow + 2.3) * TILE_SIZE;
    const stoneSpan1 = sampleRiverSpan(stoneY1);
    const stoneY2 = (this.map.wallRow - 2.1) * TILE_SIZE;
    const stoneSpan2 = sampleRiverSpan(stoneY2);
    const obsPoints = [
      { x: bridgeSpan.leftInner + 11, y: bridgeBottom + 4 },
      { x: bridgeSpan.rightInner - 11, y: bridgeBottom + 4 },
      { x: stoneSpan1.centerX - 12, y: stoneY1 },
      { x: stoneSpan2.centerX + 10, y: stoneY2 },
    ];
    for (let i = 0; i < obsPoints.length; i++) {
      const p0 = (t * 0.9 + i * 0.27) % 1;
      const r = 6.5 + p0 * 14.5;
      g.ellipse(obsPoints[i].x, obsPoints[i].y, r, r * 0.44).stroke({
        width: 1.65,
        color: PALETTE.waterFoam,
        alpha: (1 - p0) * 0.62,
      });
    }

    const spanTop = sampleRiverSpan(wfTop);
    const spanBot = sampleRiverSpan(wfBot);

    g.moveTo(spanTop.leftInner + 4, wfTop + 2)
      .quadraticCurveTo(spanTop.centerX, wfTop - 2, spanTop.rightInner - 4, wfTop + 2)
      .stroke({ width: 5.5, color: PALETTE.waterLight, cap: 'round', alpha: 0.72 });
    g.moveTo(spanTop.leftInner + 8, wfTop + 3)
      .quadraticCurveTo(spanTop.centerX, wfTop - 1, spanTop.rightInner - 8, wfTop + 3)
      .stroke({ width: 2.6, color: PALETTE.waterFoam, cap: 'round', alpha: 0.84 });

    const ribbonCount = 7;
    for (let s = 0; s < ribbonCount; s++) {
      const frac = (s + 0.5) / ribbonCount;
      const topX = spanTop.leftInner + 8 + frac * (spanTop.width - 16);
      const botX = spanBot.leftInner + 8 + frac * (spanBot.width - 16);
      const cycle = (t * 1.42 + s * 0.27) % 1;
      const yStart = wfTop + 2 + cycle * 24;
      const yEnd = Math.min(wfBot, yStart + 28 + (s % 2) * 8);
      const t0 = (yStart - wfTop) / Math.max(1, wfBot - wfTop);
      const t1 = (yEnd - wfTop) / Math.max(1, wfBot - wfTop);
      const x0 = topX + (botX - topX) * t0;
      const x1 = topX + (botX - topX) * t1;

      g.moveTo(x0, Math.max(wfTop, yStart - 6))
        .lineTo(x1, yEnd)
        .stroke({
          width: s % 2 === 0 ? 5.2 : 3.8,
          color: PALETTE.waterLight,
          cap: 'round',
          alpha: 0.45,
        });

      g.moveTo(x0, yStart)
        .lineTo(x1, yEnd)
        .stroke({
          width: s % 2 === 0 ? 3.4 : 2.3,
          color: PALETTE.waterFoam,
          cap: 'round',
          alpha: 0.86 - cycle * 0.22,
        });
    }

    // Stepped 6 FPS plunge-pool foam puffs + rising waterfall mist dots
    const bubbleCount = 8;
    for (let f = 0; f < bubbleCount; f++) {
      const frac = (f + 0.5) / bubbleCount;
      const bx = spanBot.leftInner + 7 + frac * (spanBot.width - 14);
      const archY = wfBot + Math.sin(frac * Math.PI) * 5 + Math.sin(t * 4.4 + f * 1.7) * 1.8;
      const r = 6.2 + Math.sin(t * 5.2 + f * 1.35) * 2.2 + (f % 3 === 1 ? 1.8 : 0);
      g.circle(bx, archY, r).fill({ color: PALETTE.waterFoam, alpha: 0.84 });
    }
    for (let d = 0; d < 4; d++) {
      const phase = (t * 0.9 + d * 0.25) % 1;
      const frac = 0.2 + d * 0.2;
      const dx = spanBot.leftInner + frac * spanBot.width + Math.sin(t * 3 + d) * 3;
      const dy = wfBot + 9 + phase * 12;
      g.circle(dx, dy, 3.0 * (1 - phase * 0.5)).fill({
        color: PALETTE.waterFoam,
        alpha: 0.65 * (1 - phase),
      });
    }
    // 3 rising stepped mist droplets hovering softly above the plunge pool
    for (let m = 0; m < 3; m++) {
      const phase = (t * 0.75 + m * 0.34) % 1;
      const mx = spanBot.leftInner + (0.24 + m * 0.26) * spanBot.width + Math.cos(t * 2.4 + m) * 4;
      const my = wfBot - 2 - phase * 22;
      g.circle(mx, my, 2.6 + phase * 2.4).fill({
        color: 0xf4fbff,
        alpha: (1 - phase) * 0.42,
      });
    }
  }

  private drawCursorHighlight(): void {
    const g = this.cursorLayer;
    g.clear();
    const store = useGameStore.getState();
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen() || this.warpPhase !== 'idle') {
      this.promptContainer.visible = false;
      this.placementGhostContainer.visible = false;
      return;
    }

    // Placement Mode (Farm only)
    if (store.placementItemId && this.map.id === 'hillside_farm') {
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

    const faced = getFacedTile(this.playerX, this.playerY - 12, this.facing);
    if (this.map.id === 'hillside_farm' && isInBounds(faced.tx, faced.ty, store.tiles)) {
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

      if (this.map.id === 'hillside_farm' && (prop === 'drying_rack' || prop === 'roaster')) {
        const ax =
          prop === 'drying_rack'
            ? this.farmLandmarks.dryingRackAnchor.tx
            : this.farmLandmarks.roasterAnchor.tx;
        const ay =
          prop === 'drying_rack'
            ? this.farmLandmarks.dryingRackAnchor.ty
            : this.farmLandmarks.roasterAnchor.ty;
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

    let resolved: { msg: string; x: number; y: number } | null = null;

    if (this.map.id === 'highland_town') {
      // 1. Nearby pass-through Regular NPC prompt
      const nearbyNpc = this.regularNpcManager.findNearbyForInteract(
        this.playerX,
        this.playerY,
        this.facing
      );
      if (nearbyNpc) {
        const regState = store.regularsState[nearbyNpc.id];
        const statusTag = regState?.giftedToday ? ' · Delivered ✓' : '';
        resolved = {
          msg: `[E] Talk · ${nearbyNpc.def.name}${statusTag}`,
          x: nearbyNpc.pose.x,
          y: nearbyNpc.pose.y - 78,
        };
      }

      // 2. Hovered or nearby village landmark / mailbox / warp trailhead
      if (!resolved) {
        const probeTile = this.hoverTile ?? getFacedTile(this.playerX, this.playerY - 12, this.facing);
        const candidates = [probeTile, getFacedTile(this.playerX, this.playerY - 12, this.facing)];
        for (const c of candidates) {
          if (!c || !isInBounds(c.tx, c.ty, store.tiles)) continue;
          const mb = findMailboxAt(this.map, c.tx, c.ty);
          if (mb) {
            const name = REGULARS_CATALOG[mb.regularId].name;
            resolved = {
              msg: `[E] ${name}’s Mailbox`,
              x: (mb.tx + 0.5) * TILE_SIZE,
              y: mb.ty * TILE_SIZE - 16,
            };
            break;
          }
          const bld = findBuildingAt(this.map, c.tx, c.ty);
          if (bld) {
            if (bld.prop === 'market_stall') {
              resolved = {
                msg: '[E] Local Market Stall · Wholesale Orders',
                x: (bld.anchor.tx + 0.5) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 46,
              };
            } else if (bld.prop === 'farm_supply_stall') {
              resolved = {
                msg: '[E] Farm Supply Stall · Seeds & Upgrades',
                x: (bld.anchor.tx + 0.5) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 46,
              };
            } else if (bld.prop === 'reserved_lot') {
              resolved = {
                msg: '[E] Reserved Coffee Stall Lot',
                x: (bld.anchor.tx + 0.5) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 26,
              };
            } else if (bld.prop === 'bakery') {
              resolved = {
                msg: '[E] Bramble Bakery Window · Maren',
                x: (bld.anchor.tx + 1) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 44,
              };
            } else if (bld.prop === 'supply_shop') {
              resolved = {
                msg: '[E] Supply Keeper’s Shop · Tamsin',
                x: (bld.anchor.tx + 1) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 44,
              };
            } else if (bld.prop === 'village_signpost') {
              resolved = {
                msg: '[←] Walk West to Hillside Farm',
                x: (bld.anchor.tx + 0.5) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 14,
              };
            } else if (bld.regularId) {
              resolved = {
                msg: `[E] ${bld.label}`,
                x: (bld.anchor.tx + 0.5) * TILE_SIZE,
                y: bld.anchor.ty * TILE_SIZE - 36,
              };
            }
            if (resolved) break;
          }
          const tProp = store.tiles[c.ty]?.[c.tx]?.prop;
          if (tProp === 'spyglass') {
            resolved = {
              msg: '[E] Look Through Valley Spyglass',
              x: (c.tx + 0.5) * TILE_SIZE,
              y: c.ty * TILE_SIZE - 16,
            };
            break;
          }
        }
      }
    } else {
      // Hillside Farm prompts
      const hoverProp = this.hoverTile
        ? store.tiles[this.hoverTile.ty]?.[this.hoverTile.tx]?.prop
        : 'none';
      const hoverPlaced = this.hoverTile
        ? findPlacedObjectAt(store.placedObjects, this.hoverTile.tx, this.hoverTile.ty)
        : null;

      const rack = this.farmLandmarks.dryingRackAnchor;
      const roaster = this.farmLandmarks.roasterAnchor;
      const signpost = this.farmLandmarks.signpostTile;
      const cabinDoor = this.farmLandmarks.cabinDoor;

      const formatPlacedPrompt = (
        obj: PlacedObject
      ): { msg: string; x: number; y: number } | null => {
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
            msg: '[→] Walk East to Highland Village',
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

      if (
        hoverPlaced &&
        (hoverPlaced.kind === 'storage_chest' || hoverPlaced.kind === 'extra_drying_rack')
      ) {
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

  private applyCameraTransform(): CameraTransform {
    const cam = this.getCameraTransform();
    this.worldContainer.scale.set(cam.zoom);
    this.worldContainer.position.set(
      Math.round(cam.viewW * 0.5 - cam.x * cam.zoom),
      Math.round(cam.viewH * 0.5 - cam.y * cam.zoom)
    );
    return cam;
  }

  /**
   * Zero-allocation viewport frustum culling for 60 FPS on large 48×36 village maps & mobile WebViews.
   */
  private applyFrustumCulling(minX: number, maxX: number, minY: number, maxY: number): void {
    for (let i = 0; i < this.staticEntitySprites.length; i++) {
      const sp = this.staticEntitySprites[i];
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (let i = 0; i < this.staticFrontSprites.length; i++) {
      const sp = this.staticFrontSprites[i];
      if (sp === this.dryingShedRoofSprite && !this.coveredShedActive) {
        sp.visible = false;
        continue;
      }
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (let i = 0; i < this.staticShadowSprites.length; i++) {
      const sh = this.staticShadowSprites[i];
      sh.visible = sh.x >= minX && sh.x <= maxX && sh.y >= minY && sh.y <= maxY;
    }
    for (const sp of this.cropSprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (const sp of this.clutterSprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
  }

  private updateWarpTransition(dt: number): void {
    if (this.warpPhase === 'idle') return;

    this.warpElapsed += dt;
    const t = Math.min(1, this.warpElapsed / WARP_FADE_DURATION_SEC);

    if (this.warpPhase === 'fade_out') {
      this.fadeCurtain.visible = true;
      this.fadeCurtain.alpha = t;
      if (t >= 1 && this.pendingWarp) {
        const warp = this.pendingWarp;
        this.pendingWarp = null;
        this.warpDisarmedTile = { tx: warp.targetTx, ty: warp.targetTy };
        this.warpPhase = 'fade_in';
        this.warpElapsed = 0;
        useGameStore.getState().warpToMap(warp.targetMap, warp.targetTx, warp.targetTy);
      }
    } else if (this.warpPhase === 'fade_in') {
      this.fadeCurtain.visible = true;
      this.fadeCurtain.alpha = 1 - t;
      if (t >= 1) {
        this.fadeCurtain.alpha = 0;
        this.fadeCurtain.visible = false;
        this.warpPhase = 'idle';
      }
    }
  }

  private updatePlayer(dt: number): void {
    const store = useGameStore.getState();
    const canControl =
      store.gamePhase === 'playing' && !this.isAnyModalOpen() && this.warpPhase === 'idle';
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

        if (this.clickPath.length === 0) {
          if (this.pendingRegularId) {
            const regId = this.pendingRegularId;
            this.pendingRegularId = null;
            const ent = this.regularNpcManager.getById(regId);
            if (ent) {
              this.faceTowardWorld(ent.pose.x, ent.pose.y + 12);
            }
            store.setActiveDialogueRegularId(regId, 'npc');
          } else if (this.pendingInteraction) {
            const { tx, ty } = this.pendingInteraction;
            this.pendingInteraction = null;
            this.faceTowardTile(tx, ty);
            const pTile = worldToTile(this.playerX, this.playerY - 12);
            store.useToolAt(tx, ty, this.facing, pTile);
          }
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

    // Check map warp triggers with landing-tile re-arm guard
    if (canControl) {
      const pTile = worldToTile(this.playerX, this.playerY - 12);
      if (this.warpDisarmedTile) {
        if (pTile.tx !== this.warpDisarmedTile.tx || pTile.ty !== this.warpDisarmedTile.ty) {
          this.warpDisarmedTile = null;
        }
      } else {
        const warp = findWarpAt(this.map, pTile.tx, pTile.ty);
        if (warp) {
          this.pendingWarp = warp;
          this.warpPhase = 'fade_out';
          this.warpElapsed = 0;
          this.clickPath = [];
          this.pendingInteraction = null;
          this.pendingRegularId = null;
          audioEngine.playStep();
        }
      }
    }

    const actualSpeed = dt > 0 ? movedDist / dt : 0;
    const stepped = stepFarmerLocomotion(this.locomotion, intentVx, intentVy, actualSpeed, dt);
    if (this.locomotion.facing === 'right') this.flipX = 1;
    else if (this.locomotion.facing === 'left') this.flipX = -1;

    if (movedDist > 0.2) {
      if (stepped) {
        const stepTile = worldToTile(this.playerX, this.playerY - 12);
        const surface = classifyFootstepSurface(
          stepTile.tx,
          stepTile.ty,
          store.tiles,
          this.map,
          store.placedObjects
        );
        spatialAmbientAudio.playSurfaceFootstep(surface);
        if (surface === 'dirt' || surface === 'grass') {
          this.spawnParticleBurst(
            this.playerX - intentVx * 8,
            this.playerY - 4,
            'dust',
            this.steppedClock.reducedMotion ? 1 : 2
          );
        }
      }
      this.applyBrushPastFoliage(intentVx, intentVy);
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
    if (this.steppedClock.fastTicked) {
      const damp = 1 - Math.exp(-14 * (this.steppedClock.mode === 'stepped' ? 1 / 15 : dt));
      this.squashX += (1 - this.squashX) * damp;
      this.squashY += (1 - this.squashY) * damp;
    }

    const steppedWalkPhase = this.steppedClock.quantizePhase(this.locomotion.walkPhase, 8);
    this.farmerRig.update(
      this.playerX,
      this.playerY,
      this.locomotion,
      this.flipX,
      this.squashX,
      this.squashY,
      this.toolAnimType,
      this.toolAnimTimer > 0,
      this.steppedClock.charStep,
      steppedWalkPhase
    );
  }

  /** Injects a soft directional brush-past impulse into nearby crops, weeds, and bushes (zero allocations). */
  private applyBrushPastFoliage(moveVx: number, moveVy: number): void {
    const px = this.playerX;
    const py = this.playerY - 8;
    const dirSign = Math.abs(moveVx) > 0.15 ? (moveVx >= 0 ? 1 : -1) : this.flipX;
    const impulseBase = this.steppedClock.reducedMotion ? 0.55 : 1.35;

    const triggerEntry = (entry: SwayEntry, strengthMul: number) => {
      if (entry.sprite.destroyed || !entry.sprite.visible || entry.brushCooldown > 0) return;
      const dx = entry.worldX - px;
      const dy = entry.worldY - py;
      const r = entry.brushRadius;
      if (dx * dx + dy * dy <= r * r) {
        const pushSign = Math.abs(dx) > 4 ? (dx >= 0 ? 1 : -1) : dirSign;
        const speedBoost = 0.85 + Math.min(0.4, Math.hypot(moveVx, moveVy) * 0.3);
        entry.springVel += pushSign * impulseBase * strengthMul * speedBoost;
        entry.brushCooldown = 0.32;
      }
    };

    for (const entry of this.cropSways.values()) triggerEntry(entry, 1.0);
    for (const entry of this.weedSways.values()) triggerEntry(entry, 1.15);
    for (let i = 0; i < this.bushSways.length; i++) triggerEntry(this.bushSways[i], 0.92);
    for (let i = 0; i < this.treeCanopySways.length; i++) triggerEntry(this.treeCanopySways[i], 0.4);
  }

  /** Advances a single foliage entry's damped brush-past spring + 8 FPS wind sway in place. */
  private stepSwayEntry(
    entry: SwayEntry,
    tEnv: number,
    windSpeed: number,
    springDt: number,
    stepSpring: boolean,
    scaleBreath: boolean
  ): void {
    if (entry.sprite.destroyed || !entry.sprite.visible) return;
    if (entry.brushCooldown > 0) {
      entry.brushCooldown = Math.max(0, entry.brushCooldown - springDt);
    }

    if (stepSpring && (Math.abs(entry.springDisp) > 0.0004 || Math.abs(entry.springVel) > 0.0004)) {
      const stiffness = 135;
      const damping = 11.5;
      const acc = -stiffness * entry.springDisp - damping * entry.springVel;
      entry.springVel += acc * springDt;
      entry.springDisp += entry.springVel * springDt;
      if (entry.springDisp > 0.24) entry.springDisp = 0.24;
      else if (entry.springDisp < -0.24) entry.springDisp = -0.24;
      if (Math.abs(entry.springDisp) < 0.0005 && Math.abs(entry.springVel) < 0.002) {
        entry.springDisp = 0;
        entry.springVel = 0;
      }
    }

    const windAmp = this.steppedClock.reducedMotion ? entry.amp * 0.45 : entry.amp;
    const w = Math.sin(tEnv * windSpeed + entry.phase);
    entry.sprite.skew.x = w * windAmp + entry.springDisp;
    if (scaleBreath) {
      entry.sprite.scale.set(
        entry.baseSx * (1 + w * 0.008),
        entry.baseSy * (1 - Math.abs(w) * 0.005)
      );
    }
  }

  private updateAmbientAndFX(
    dt: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): number {
    const store = useGameStore.getState();
    const clock = this.steppedClock;

    // 1. Diegetic Drum Roaster state (active modal OR post-roast ~6s warm-down)
    if (this.roasterCooldownTimer > 0) {
      this.roasterCooldownTimer = Math.max(0, this.roasterCooldownTimer - dt);
    }
    const roasterHeatLevel = store.roasterModalOpen
      ? 1.0
      : this.roasterCooldownTimer > 0
        ? Math.min(1, this.roasterCooldownTimer / 6.0)
        : 0;

    if (this.map.id === 'hillside_farm' && this.roasterSprite && !this.roasterSprite.destroyed) {
      if (roasterHeatLevel > 0.05) {
        // 12 FPS (`charStep`) tactile mechanical chug vibration
        const chug = Math.sin(clock.charStep * 36) * (clock.reducedMotion ? 0.5 : 1.15) * roasterHeatLevel;
        const pulse = Math.cos(clock.charStep * 24) * 0.012 * roasterHeatLevel;
        this.roasterSprite.position.set(this.roasterBaseX + chug, this.roasterBaseY);
        this.roasterSprite.scale.set(
          WORLD_SPRITE_SCALE * (1 + pulse),
          WORLD_SPRITE_SCALE * (1 - pulse * 0.7)
        );
        this.roasterSmokeAccum += dt;
        const smokeInterval = store.roasterModalOpen ? 0.34 : 0.62;
        if (this.roasterSmokeAccum >= smokeInterval) {
          this.roasterSmokeAccum = 0;
          const rx = this.roasterBaseX + 6;
          const ry = this.roasterBaseY - 76;
          if (rx >= minX && rx <= maxX && ry >= minY && ry <= maxY) {
            this.spawnParticleBurst(rx, ry, store.roasterModalOpen ? 'smoke' : 'steam', 1);
          }
        }
      } else {
        this.roasterSprite.position.set(this.roasterBaseX, this.roasterBaseY);
        this.roasterSprite.scale.set(WORLD_SPRITE_SCALE);
      }
    }

    // 2. Multi-chimney 8 FPS smoke puffs (frustum-culled): Farm Cabin, Bakery (stronger mornings), & Village Cottages
    this.smokeAccum += dt;
    const isMorningBake =
      this.map.id === 'highland_town' &&
      store.timeMinutes >= 7 * 60 &&
      store.timeMinutes <= 11 * 60;
    const primarySmokeInterval = isMorningBake ? 0.44 : 0.76;
    if (this.smokeAccum >= primarySmokeInterval) {
      this.smokeAccum = 0;
      if (this.map.id === 'hillside_farm') {
        const chimneyX = (this.farmLandmarks.cabinDoor.tx + 0.5) * TILE_SIZE + 42;
        const chimneyY = (this.farmLandmarks.cabinDoor.ty + 1) * TILE_SIZE - 178;
        if (chimneyX >= minX && chimneyX <= maxX && chimneyY >= minY && chimneyY <= maxY) {
          this.spawnParticleBurst(chimneyX, chimneyY, 'smoke', 1);
        }
      } else {
        // Bramble Bakery cozy oven chimney puff (anchor tx=16, ty=5)
        const chimneyX = 17.8 * TILE_SIZE;
        const chimneyY = 6 * TILE_SIZE - 172;
        if (chimneyX >= minX && chimneyX <= maxX && chimneyY >= minY && chimneyY <= maxY) {
          this.spawnParticleBurst(chimneyX, chimneyY, 'smoke', 1);
        }
      }
    }

    // Highland Village residential cottage chimneys (frustum-culled)
    if (this.map.id === 'highland_town') {
      this.cottageSmokeAccum += dt;
      if (this.cottageSmokeAccum >= 1.35) {
        this.cottageSmokeAccum = 0;
        const buildings = this.map.buildings;
        for (let i = 0; i < buildings.length; i++) {
          const b = buildings[i];
          if (b.prop !== 'cottage_sage' && b.prop !== 'cottage_ochre') continue;
          const cx = (b.anchor.tx + 0.95) * TILE_SIZE;
          const cy = (b.anchor.ty + 1) * TILE_SIZE - 156;
          if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) {
            this.spawnParticleBurst(cx, cy, 'smoke', 1);
          }
        }
      }
    }

    // 3. Porch Tasting Counter 8 FPS gentle coffee steam wisps (Farm: carrying roasted coffee OR Caffeinated)
    if (this.map.id === 'hillside_farm') {
      const inv = store.inventory;
      const hasRoasted =
        inv.roasted.light +
          inv.roasted.medium +
          inv.roasted.dark +
          inv.bourbonRoasted.light +
          inv.bourbonRoasted.medium +
          inv.bourbonRoasted.dark +
          inv.geishaRoasted.light +
          inv.geishaRoasted.medium +
          inv.geishaRoasted.dark >
        0;
      const isBrewWarm = hasRoasted || store.caffeinatedMinutesRemaining > 0;
      if (isBrewWarm) {
        this.porchSteamAccum += dt;
        if (this.porchSteamAccum >= 0.78) {
          this.porchSteamAccum = 0;
          const px = (this.farmLandmarks.cabinDoor.tx + 0.5) * TILE_SIZE - 26;
          const py = (this.farmLandmarks.cabinDoor.ty + 1) * TILE_SIZE - 44;
          if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
            this.spawnParticleBurst(px, py, 'steam', 1);
          }
        }
      }
    }

    // Ready badges bob softly on 8 FPS `envStep`
    if (this.readyBadgeSprite && this.readyBadgeSprite.visible) {
      const rack = this.farmLandmarks.dryingRackAnchor;
      const baseY =
        (rack.ty + 1) * TILE_SIZE - (store.inventory.upgrades.coveredDryingShed ? 132 : 84);
      this.readyBadgeSprite.y = baseY + Math.sin(clock.envStep * 5.2) * 5;
    }

    for (const [id, badge] of this.placedRackBadges) {
      if (!badge.visible) continue;
      const obj = store.placedObjects.find((p) => p.id === id);
      if (!obj) continue;
      const baseY = (obj.ty + 1) * TILE_SIZE - 84;
      badge.y = baseY + Math.sin(clock.envStep * 5.2 + obj.tx) * 5;
    }

    // 4. Stepped 8 FPS Wind-Sway + 15 FPS Damped Brush-Past Foliage Springs (zero allocations)
    this.springDtAccum += dt;
    const stepSpring = clock.fastTicked;
    const springStepDt = stepSpring ? this.springDtAccum : 0;
    if (stepSpring) this.springDtAccum = 0;

    const tEnv = clock.envStep;
    for (let i = 0; i < this.treeCanopySways.length; i++) {
      this.stepSwayEntry(this.treeCanopySways[i], tEnv, 1.55, springStepDt, stepSpring, true);
    }
    for (let i = 0; i < this.bushSways.length; i++) {
      this.stepSwayEntry(this.bushSways[i], tEnv, 1.7, springStepDt, stepSpring, false);
    }
    for (const entry of this.cropSways.values()) {
      this.stepSwayEntry(entry, tEnv, 1.8, springStepDt, stepSpring, false);
    }
    for (const entry of this.weedSways.values()) {
      this.stepSwayEntry(entry, tEnv, 1.8, springStepDt, stepSpring, false);
    }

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
        syMod = 1 - 0.12 * (p / 0.32);
      } else if (p < 0.72) {
        syMod = 0.88 + 0.18 * ((p - 0.32) / 0.4);
      } else {
        syMod = 1.06 - 0.06 * ((p - 0.72) / 0.28);
      }
      const sxMod = 2 - syMod;
      b.sprite.scale.set(b.baseSx * sxMod, b.baseSy * syMod);
    }

    // 5. Pooled Particles: integrate physics continuously, step visual sprite transforms on 8 FPS / 15 FPS
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const shouldSnap = p.stepChannel === 'env' ? clock.envTicked : clock.fastTicked;
      if (shouldSnap) {
        const t = 1 - p.life / p.maxLife;
        const sc = p.startScale + (p.endScale - p.startScale) * t;
        p.sprite.position.set(p.x, p.y);
        p.sprite.scale.set(sc);
        p.sprite.alpha = Math.max(0, 1 - t * t);
      }
    }

    for (let i = 0; i < this.labels.length; i++) {
      const l = this.labels[i];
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

    return roasterHeatLevel;
  }

  private tick = (): void => {
    if (this.destroyed) return;
    const rawDt = this.app.ticker.deltaMS / 1000;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;
    this.steppedClock.advance(dt);

    const store = useGameStore.getState();

    if (store.gamePhase === 'playing' && !this.isAnyModalOpen() && this.warpPhase === 'idle') {
      this.clockAccum += dt;
      if (this.clockAccum >= 7) {
        this.clockAccum -= 7;
        store.advanceClockMinutes(10);
        // Guardrail #3: Late-night pass-out resets cleanly back to Hillside Farm Cabin
        if (useGameStore.getState().timeMinutes >= 23 * 60 + 50) {
          useGameStore.getState().sleepNextDay();
        }
      }
    }

    this.updateWarpTransition(dt);
    this.updatePlayer(dt);

    const desiredCamX = this.playerX;
    const desiredCamY = this.playerY - 18;
    const desiredZoom = this.targetZoom;
    const camLerp = 1 - Math.exp(-7.5 * dt);
    const zoomLerp = 1 - Math.exp(-10 * dt);

    this.camX += (desiredCamX - this.camX) * camLerp;
    this.camY += (desiredCamY - this.camY) * camLerp;
    this.currentZoom += (desiredZoom - this.currentZoom) * zoomLerp;

    const cam = this.applyCameraTransform();

    // Frustum bounds (primitive math, zero allocations)
    const halfW = cam.viewW / (2 * cam.zoom);
    const halfH = cam.viewH / (2 * cam.zoom);
    const minX = cam.x - halfW - 180;
    const maxX = cam.x + halfW + 180;
    const minY = cam.y - halfH - 220;
    const maxY = cam.y + halfH + 220;

    this.applyFrustumCulling(minX, maxX, minY, maxY);
    this.regularNpcManager.update(
      dt,
      this.steppedClock,
      store.timeMinutes,
      minX,
      maxX,
      minY,
      maxY
    );
    this.critters.update(
      dt,
      this.steppedClock,
      this.playerX,
      this.playerY,
      store.weather,
      store.timeMinutes,
      minX,
      maxX,
      minY,
      maxY
    );
    const roasterHeatLevel = this.updateAmbientAndFX(dt, minX, maxX, minY, maxY);
    this.drawAnimatedWater();
    this.drawCursorHighlight();

    spatialAmbientAudio.update(
      dt,
      this.playerX,
      this.playerY,
      store.weather,
      store.timeMinutes,
      this.map.id,
      store.gamePhase === 'playing'
    );

    this.atmosphere.update(
      dt,
      this.steppedClock,
      store.weather,
      store.season,
      store.timeMinutes,
      roasterHeatLevel,
      cam.x,
      cam.y,
      cam.zoom,
      minX,
      maxX,
      minY,
      maxY
    );
  };

  destroy(): void {
    this.destroyed = true;
    audioEngine.setRainAmbient(false);
    spatialAmbientAudio.silence();
    this.unsubscribeStore?.();
    this.resizeObserver?.disconnect();
    this.reducedMotionQuery?.removeEventListener?.('change', this.onReducedMotionChange);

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
      this.regularNpcManager.clear();
      this.critters?.destroy();
      if (this.bakedBackTexture) {
        this.bakedBackTexture.destroy(true);
        this.bakedBackTexture = null;
      }
      destroySpriteRegistry(this.registry);
      this.app.destroy(true, { children: true, texture: true });
    }
  }
}
