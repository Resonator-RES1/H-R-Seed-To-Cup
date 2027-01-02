/**
 * Generic Multi-Location 2D PixiJS v8 World Stage Engine (`WorldStage`).
 * Supports seamless 250 ms fade-to-dark warps between Hillside Farm (24×16) and
 * Highland Village (48×36), `resolution: 1` baked backLayer textures (mobile GPU safe),
 * viewport frustum culling, pass-through scheduled Regular NPCs, and 5-layer Y-sorting.
 */

import { Application, Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { TuningConfig, getTuning } from '../config/tuning';
import { appearanceEquals } from '../data/characterAppearance';
import {
  ESTATE_BUILDING_BLUEPRINTS,
  EstateBuildingsState,
  ShadeTreeRecord,
  computeShadeTreeStage,
} from '../data/estateBuildings';
import type { MachineTiersState, StorageTiersState } from '../data/hardwareTiers';
import { ITEM_REGISTRY, getToolKindForItem, isCuttingItem, isSeedItem } from '../data/items';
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
import {
  ActionEvent,
  canDismissActiveModal,
  isAnyFullModalOpen,
  nowPerfMs,
  registerLivePlayerPositionGetter,
  shouldAdvanceWorldClock,
  useGameStore,
} from '../state/gameStore';
import { DryingRackVisualState } from './art/categories/props';
import { getRiverBankX, sampleRiverSpan } from './art/riverSpline';
import { AtmosphereLayer } from './AtmosphereLayer';
import { RainAcousticMode, audioEngine } from './audioEngine';
import { clampCameraBounds, clampCameraZoom, computeDynamicMinZoom } from './cameraMath';
import {
  CameraTransform,
  TILE_SIZE,
  WORLD_SPRITE_SCALE,
  computeSortZIndex,
  getTileVariation,
  screenToWorld as screenToWorldCoords,
  tileCenterToWorld,
  tileHash,
  worldToScreen as worldToScreenCoords,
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
  advanceStrideByDelta,
  canPlaceObjectAt,
  computeFarmerMoveSpeedPx,
  createFarmerLocomotionState,
  findPlacedObjectAt,
  findTilePath,
  getEquippedSlot,
  getFacedTile,
  getToolAoETargets,
  isInBounds,
  isTileWalkable,
  isWithinInteractRange,
  isWithinToolReach,
  resolveFacingDirection,
  resolveMovement,
} from './simulation';
import { buildTileInspectInfo, resolveSmartTapTool } from '../sim/fieldAssist';
import { WetMillStationsState, computeAnaerobicGaugeState } from '../sim/wetMill';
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
  disposeCachedGroundLayer,
  syncDynamicGroundLayer,
} from './terrainRenderer';
import {
  DEFAULT_ZOOM,
  DryingRackState,
  HOTBAR_SLOTS,
  MIN_ZOOM,
  PALETTE,
  PlacedObject,
  RegularId,
  TileData,
  WorldMapId,
} from './worldConfig';
import {
  StationVisualHandles,
  SwayEntry,
  buildStaticWorldProps,
  createDirectionalGroundShadow,
  resolveHardwareStationTexture,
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

  // Explicit 6-Layer Render Stack + Overhead Canopy & Screen-Space Warp Fade Curtain:
  // 1. groundLayer (`backLayer`): resolution-1 baked organic ground + 6 FPS animated water
  // 2. soilLayer (`terrainLayer`): cached connected soil/paths, trout, directional shadows, rain rings, cursor
  // 3. decorLayer: non-blocking clearable meadow grass tufts above soilLayer & below entities
  // 4. entityLayer (sortableChildren=true): buildings, props, crops, bakery cat, farmer & regulars
  //    + frontLayer (sortableChildren=true): overhead roofs, awnings, canopies, shed roof
  // 5. cloudShadowLayer -> airCritterLayer -> fxLayer (particles, glows, pooled NPC emotes, ghost, prompt)
  // 6. toastLayer: floating world feedback toasts rendered cleanly above all entities & particles
  private worldContainer = new Container();
  private backLayer = new Container();
  private waterAnimLayer = new Graphics();
  private terrainLayer = new Container();
  private groundSurfaceLayer = new Container();
  private shadowContainer = new Container();
  private cursorLayer = new Graphics();
  private decorLayer = new Container();
  private entityLayer = new Container();
  private frontLayer = new Container();
  private fxLayer = new Container();
  private toastLayer = new Container();
  private fadeCurtain = new Graphics();

  private placementGhostContainer = new Container();
  private placementGhostFrame = new Graphics();
  private placementGhostSprite!: Sprite;

  // Dynamic & static world sprites
  private decorGrassSprites = new Map<string, Sprite>();
  private recentlyClearedDecorGrassKeys = new Set<string>();
  private cropSprites = new Map<string, Sprite>();
  private cropShadows = new Map<string, Container>();
  private clutterSprites = new Map<string, Sprite>();
  private clutterShadows = new Map<string, Container>();
  private placedEntitySprites = new Map<string, Sprite>();
  private placedEntityShadows = new Map<string, Container[]>();
  private placedRackBadges = new Map<string, Sprite>();
  private shadeTreeEntitySprites = new Map<string, Sprite>();
  private shadeTreeFrontSprites = new Map<string, Sprite>();
  private shadeTreeShadowSprites = new Map<string, Container>();
  private shadeTreeDappledSprites = new Map<string, Sprite>();
  private shadeTreeSways = new Map<string, SwayEntry>();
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
  private stationHandles: StationVisualHandles = {};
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
  private toolAnimDuration = 0.34;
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
  private aoeReticleLayer = new Graphics();
  private wasFullModalOpen = false;
  private lastHoverInspectKey: string | null = null;
  private touchInspectPlayerX = 0;
  private touchInspectPlayerY = 0;
  private readonly TOUCH_INSPECT_DISMISS_MS = 3500;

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

    this.fxLayer.addChild(
      this.atmosphere.worldGlowLayer,
      this.aoeReticleLayer,
      this.placementGhostContainer
    );
    this.worldContainer.addChild(
      this.backLayer,
      this.terrainLayer,
      this.decorLayer,
      this.entityLayer,
      this.frontLayer,
      this.atmosphere.cloudShadowLayer,
      this.critters.airCritterLayer,
      this.fxLayer,
      this.toastLayer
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

    // Load whichever map is persisted/active in store & restore exact mid-day coordinates if saved
    const initialMap = getWorldMap(store.activeMapId);
    this.loadActiveMap(store.activeMapId, initialMap.spawnTile);
    if (
      store.savedPlayerPosition &&
      store.savedPlayerPosition.mapId === store.activeMapId
    ) {
      this.playerX = Math.max(
        TILE_SIZE * 0.5,
        Math.min(this.worldWidth - TILE_SIZE * 0.5, store.savedPlayerPosition.x)
      );
      this.playerY = Math.max(
        TILE_SIZE * 0.5,
        Math.min(this.worldHeight - TILE_SIZE * 0.5, store.savedPlayerPosition.y)
      );
      this.locomotion.facing = store.savedPlayerPosition.facing;
      if (this.locomotion.facing === 'right') this.flipX = 1;
      else if (this.locomotion.facing === 'left') this.flipX = -1;
      this.camX = this.playerX;
      this.camY = this.playerY - 18;
      this.applyCameraTransform();
      store.clearSavedPlayerPosition();
    }

    registerLivePlayerPositionGetter(() => ({
      mapId: this.map.id,
      x: Math.round(this.playerX),
      y: Math.round(this.playerY),
      facing: this.facing,
    }));

    this.wasFullModalOpen = isAnyFullModalOpen(store);
    this.bindEvents();

    let prevActiveMapId = store.activeMapId;
    let prevTiles = store.tiles;
    let prevRack = store.dryingRack;
    let prevShed = store.inventory.upgrades.coveredDryingShed;
    let prevPlaced = store.placedObjects;
    let prevExtraRacks = store.extraDryingRacks;
    let prevBuildingsState = store.buildingsState;
    let prevShadeTrees = store.shadeTrees;
    let prevMachineTiers = store.machineTiers;
    let prevStorageTiers = store.storageTiers;
    let prevWetMillStations = store.wetMillStations;
    let prevAppearance = store.characters.appearance;
    let prevZoom = store.zoom;
    let prevMuted = store.muted;
    let prevVolume = store.soundVolume;
    let prevWeather = store.weather;
    let prevPhase = store.gamePhase;
    let prevAnimMode = store.animationTimingMode;

    this.unsubscribeStore = useGameStore.subscribe((next) => {
      // Strict modal input lock: immediately stop click-to-walk and held keys when a full modal opens
      const nowFullModalOpen = isAnyFullModalOpen(next);
      if (nowFullModalOpen && !this.wasFullModalOpen) {
        this.clearLocomotionForModalLock();
      }
      this.wasFullModalOpen = nowFullModalOpen;

      // External map/spawn directive (day rollover wake inside Cabin, warps, or resetFarm)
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
        prevBuildingsState = next.buildingsState;
        prevShadeTrees = next.shadeTrees;
        prevMachineTiers = next.machineTiers;
        prevStorageTiers = next.storageTiers;
        prevWetMillStations = next.wetMillStations;
        this.loadActiveMap(dir.mapId, { tx: dir.tx, ty: dir.ty }, dir.facing);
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
        prevBuildingsState = next.buildingsState;
        prevShadeTrees = next.shadeTrees;
        prevMachineTiers = next.machineTiers;
        prevStorageTiers = next.storageTiers;
        prevWetMillStations = next.wetMillStations;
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
        if (next.buildingsState !== prevBuildingsState) {
          prevBuildingsState = next.buildingsState;
          if (this.map.id === 'processing_terrace') {
            this.rebuildStaticPropsForCurrentMap(
              next.tiles,
              next.buildingsState,
              next.machineTiers,
              next.storageTiers
            );
          }
        }
        if (next.shadeTrees !== prevShadeTrees) {
          prevShadeTrees = next.shadeTrees;
          this.syncShadeTrees(next.shadeTrees);
        }
        if (
          next.machineTiers !== prevMachineTiers ||
          next.storageTiers !== prevStorageTiers ||
          next.wetMillStations !== prevWetMillStations
        ) {
          prevMachineTiers = next.machineTiers;
          prevStorageTiers = next.storageTiers;
          prevWetMillStations = next.wetMillStations;
          this.syncHardwareStationVisuals(
            next.machineTiers,
            next.storageTiers,
            next.wetMillStations
          );
        }
        if (groundDirty) {
          this.syncDecorGrassLayer(next.tiles, next.placedObjects);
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
        this.targetZoom = this.clampZoomForViewport(next.zoom);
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
        audioEngine.setRainAmbient(
          next.gamePhase === 'playing' && next.weather === 'rainy',
          this.getRainAcousticMode()
        );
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
        } else if (this.roasterSprite) {
          this.spawnParticleBurst(this.roasterBaseX, this.roasterBaseY - 56, 'steam', 8);
          this.spawnParticleBurst(this.roasterBaseX, this.roasterBaseY - 68, 'sparkle', 8);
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

  private getRainAcousticMode(): RainAcousticMode {
    if (this.map.isGlasshouse) return 'glasshouse_patter';
    if (this.map.isInterior) return 'interior_muffled';
    return 'exterior';
  }

  private clampZoomForViewport(zoom: number): number {
    const minZoom = computeDynamicMinZoom(
      this.viewW,
      this.viewH,
      this.worldWidth,
      this.worldHeight,
      MIN_ZOOM
    );
    return clampCameraZoom(zoom, minZoom, getTuning().maxZoom);
  }

  private beginWarpTransition(warp: MapWarp): void {
    if (this.warpPhase !== 'idle') return;
    this.pendingWarp = warp;
    this.warpPhase = 'fade_out';
    this.warpElapsed = 0;
    this.clickPath = [];
    this.pendingInteraction = null;
    this.pendingRegularId = null;
    audioEngine.playStep();
  }

  private disposeStationBadges(): void {
    if (this.stationHandles.depulperBadge && !this.stationHandles.depulperBadge.destroyed) {
      this.stationHandles.depulperBadge.destroy();
    }
    if (this.stationHandles.fermenterBadge && !this.stationHandles.fermenterBadge.destroyed) {
      this.stationHandles.fermenterBadge.destroy();
    }
    if (this.stationHandles.hullerBadge && !this.stationHandles.hullerBadge.destroyed) {
      this.stationHandles.hullerBadge.destroy();
    }
    this.stationHandles = {};
  }

  private rebuildStaticPropsForCurrentMap(
    tiles: TileData[][],
    buildingsState: EstateBuildingsState,
    machineTiers?: MachineTiersState,
    storageTiers?: StorageTiersState
  ): void {
    for (const s of this.staticEntitySprites) s.destroy();
    for (const s of this.staticFrontSprites) s.destroy();
    for (const s of this.staticShadowSprites) s.destroy({ children: true });
    this.staticEntitySprites = [];
    this.staticFrontSprites = [];
    this.staticShadowSprites = [];
    this.treeCanopySways = [];
    this.bushSways = [];
    if (this.readyBadgeSprite) {
      this.readyBadgeSprite.destroy();
      this.readyBadgeSprite = null;
    }
    this.disposeStationBadges();

    const store = useGameStore.getState();
    const mTiers = machineTiers ?? store.machineTiers;
    const sTiers = storageTiers ?? store.storageTiers;

    const built = buildStaticWorldProps(
      this.map,
      tiles,
      this.registry,
      this.entityLayer,
      this.frontLayer,
      this.shadowContainer,
      this.fxLayer,
      buildingsState,
      mTiers,
      sTiers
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
    this.stationHandles = built.stationHandles;
    this.syncHardwareStationVisuals(mTiers, sTiers, store.wetMillStations);
  }

  /** Live in-place texture & diegetic badge sync for Phase 8A-2 tiered stations (zero allocations). */
  private syncHardwareStationVisuals(
    machineTiers: MachineTiersState,
    storageTiers: StorageTiersState,
    wetMill: WetMillStationsState
  ): void {
    const h = this.stationHandles;
    if (this.roasterSprite && !this.roasterSprite.destroyed) {
      this.roasterSprite.texture = resolveHardwareStationTexture(
        this.registry,
        'roaster',
        machineTiers.roaster
      );
    }
    if (h.depulper && !h.depulper.destroyed) {
      h.depulper.texture = resolveHardwareStationTexture(
        this.registry,
        'depulper',
        machineTiers.depulper
      );
    }
    if (h.fermenter && !h.fermenter.destroyed) {
      h.fermenter.texture = resolveHardwareStationTexture(
        this.registry,
        'fermenter',
        machineTiers.fermenter
      );
    }
    if (h.huller && !h.huller.destroyed) {
      h.huller.texture = resolveHardwareStationTexture(
        this.registry,
        'huller',
        machineTiers.huller
      );
    }
    if (h.greenStorage && !h.greenStorage.destroyed) {
      h.greenStorage.texture = resolveHardwareStationTexture(
        this.registry,
        'green_storage',
        storageTiers.greenStorage
      );
    }
    if (h.cuppingTable && !h.cuppingTable.destroyed) {
      h.cuppingTable.texture = resolveHardwareStationTexture(
        this.registry,
        'cupping_table',
        machineTiers.cuppingTable
      );
    }
    if (h.oakCask && !h.oakCask.destroyed) {
      h.oakCask.texture = resolveHardwareStationTexture(
        this.registry,
        'oak_cask',
        storageTiers.oakCask
      );
    }
    if (h.pantryShelf && !h.pantryShelf.destroyed) {
      h.pantryShelf.texture = resolveHardwareStationTexture(
        this.registry,
        'pantry',
        storageTiers.roastedPantry
      );
      h.pantryShelf.scale.x =
        storageTiers.roastedPantry >= 2 ? WORLD_SPRITE_SCALE * 0.92 : WORLD_SPRITE_SCALE * 0.76;
    }

    // Diegetic Wet Mill station badges
    if (h.depulperBadge && !h.depulperBadge.destroyed) {
      h.depulperBadge.visible = wetMill.depulper.status === 'ready';
      h.depulperBadge.texture = this.registry.badge_ferment_ready;
    }
    if (h.hullerBadge && !h.hullerBadge.destroyed) {
      h.hullerBadge.visible = wetMill.huller.status === 'ready';
      h.hullerBadge.texture = this.registry.badge_ferment_ready;
    }
    if (h.fermenterBadge && !h.fermenterBadge.destroyed) {
      const f = wetMill.fermenter;
      if (f.status === 'idle') {
        h.fermenterBadge.visible = false;
      } else if (f.mode === 'anaerobic') {
        const gauge = computeAnaerobicGaugeState(f);
        if (gauge.zone === 'overferment') {
          h.fermenterBadge.visible = true;
          h.fermenterBadge.texture = this.registry.badge_ferment_alert;
        } else if (gauge.zone === 'target') {
          h.fermenterBadge.visible = true;
          h.fermenterBadge.texture = this.registry.badge_ferment_ready;
        } else {
          h.fermenterBadge.visible = true;
          h.fermenterBadge.texture = this.registry.badge_pressure_dial;
        }
      } else {
        h.fermenterBadge.visible = f.status === 'ready';
        h.fermenterBadge.texture = this.registry.badge_ferment_ready;
      }
    }
  }

  /**
   * Loads any of the 7 location maps, explicitly destroying the previous map's
   * `resolution: 1` baked backLayer RenderTexture, cached soil RenderTexture & static/NPC containers
   * so Android WebView VRAM remains flat across unlimited warps.
   */
  private loadActiveMap(
    mapId: WorldMapId,
    spawnTile?: { tx: number; ty: number },
    arrivalFacing?: FacingDir
  ): void {
    const store = useGameStore.getState();

    // 1. Cleanly dispose previous map's baked backLayer & soil RenderTextures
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
    disposeCachedGroundLayer(this.groundSurfaceLayer);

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
    spatialAmbientAudio.configureForMap(store.tiles, {
      isInterior: this.map.isInterior,
      waterRefillTiles: this.map.waterRefillTiles,
    });
    audioEngine.setRainAmbient(
      store.gamePhase === 'playing' && store.weather === 'rainy',
      this.getRainAcousticMode()
    );
    this.forceWaterRedraw = true;

    // Clear active pooled particles so old map smoke/steam never leaks across warps
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      this.particles[i].sprite.visible = false;
    }

    // 4. Build static buildings, props, trees, canopies & ground shadows
    this.rebuildStaticPropsForCurrentMap(
      store.tiles,
      store.buildingsState,
      store.machineTiers,
      store.storageTiers
    );

    // 5. Sync dynamic tiles, placed objects, shade trees, clearable decorLayer grass, drying rack & ground surface
    this.syncTilesFromStore(store.tiles);
    this.syncDryingRackVisual(store.dryingRack, store.inventory.upgrades.coveredDryingShed);
    this.syncPlacedObjects(store.placedObjects, store.extraDryingRacks);
    this.syncShadeTrees(store.shadeTrees);
    this.syncDecorGrassLayer(store.tiles, store.placedObjects);
    this.recentlyClearedDecorGrassKeys.clear();
    syncDynamicGroundLayer(this.groundSurfaceLayer, store.tiles, store.placedObjects, this.registry);

    // 6. Mount pass-through scheduled Regular NPCs + pooled 8 FPS emote bubbles when in Highland Village
    this.regularNpcManager.mountForMap(
      mapId,
      this.entityLayer,
      this.shadowContainer,
      this.fxLayer,
      this.registry,
      store.timeMinutes,
      store.day * 37
    );

    // 7. Position Farmer cleanly on spawn tile, honor arrival facing & snap clamped zoom/camera
    const targetSpawn = spawnTile ?? this.map.spawnTile;
    const center = tileCenterToWorld(targetSpawn.tx, targetSpawn.ty);
    this.playerX = center.x;
    this.playerY = center.y + 12;
    this.locomotion.moveBlend = 0;
    if (arrivalFacing) {
      this.locomotion.facing = arrivalFacing;
      if (arrivalFacing === 'right') this.flipX = 1;
      else if (arrivalFacing === 'left') this.flipX = -1;
    }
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

    const clampedZoom = this.clampZoomForViewport(store.zoom);
    this.targetZoom = clampedZoom;
    this.currentZoom = clampedZoom;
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
    this.disposeStationBadges();
    this.dryingRackSprite = null;
    this.roasterSprite = null;
    this.dryingShedRoofSprite = null;

    for (const s of this.decorGrassSprites.values()) s.destroy();
    for (const s of this.cropSprites.values()) s.destroy();
    for (const sh of this.cropShadows.values()) sh.destroy({ children: true });
    for (const s of this.clutterSprites.values()) s.destroy();
    for (const sh of this.clutterShadows.values()) sh.destroy({ children: true });
    for (const s of this.placedEntitySprites.values()) s.destroy();
    for (const list of this.placedEntityShadows.values()) {
      for (const sh of list) sh.destroy({ children: true });
    }
    for (const b of this.placedRackBadges.values()) b.destroy();
    for (const s of this.shadeTreeEntitySprites.values()) s.destroy();
    for (const s of this.shadeTreeFrontSprites.values()) s.destroy();
    for (const sh of this.shadeTreeShadowSprites.values()) sh.destroy({ children: true });
    for (const s of this.shadeTreeDappledSprites.values()) s.destroy();

    this.decorGrassSprites.clear();
    this.recentlyClearedDecorGrassKeys.clear();
    this.cropSprites.clear();
    this.cropShadows.clear();
    this.cropSways.clear();
    this.clutterSprites.clear();
    this.clutterShadows.clear();
    this.weedSways.clear();
    this.placedEntitySprites.clear();
    this.placedEntityShadows.clear();
    this.placedRackBadges.clear();
    this.shadeTreeEntitySprites.clear();
    this.shadeTreeFrontSprites.clear();
    this.shadeTreeShadowSprites.clear();
    this.shadeTreeDappledSprites.clear();
    this.shadeTreeSways.clear();
  }

  /**
   * Renders Highland Inga shade trees across their 3 growth stages (`sapling` → `young` → `mature`)
   * with split trunk/canopy layering and a 3×3 dappled ground shadow halo once mature.
   */
  private syncShadeTrees(shadeTrees: readonly ShadeTreeRecord[]): void {
    const activeIds = new Set<string>();

    for (let i = 0; i < shadeTrees.length; i++) {
      const tree = shadeTrees[i];
      if (tree.mapId !== this.map.id) continue;
      activeIds.add(tree.id);

      const stage = computeShadeTreeStage(tree.daysGrown);
      const px = (tree.tx + 0.5) * TILE_SIZE;
      const py = (tree.ty + 1) * TILE_SIZE - 4;
      const v = getTileVariation(tree.tx, tree.ty, { allowFlip: true, scaleSpread: 0.05, salt: 91 });
      const sx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
      const sy = WORLD_SPRITE_SCALE * v.scaleFactor;

      const entityTex =
        stage === 'mature'
          ? this.registry.inga_mature_trunk
          : stage === 'young'
            ? this.registry.inga_young
            : this.registry.inga_sapling;

      let ent = this.shadeTreeEntitySprites.get(tree.id);
      if (!ent) {
        ent = new Sprite(entityTex);
        ent.anchor.set(0.5, 1.0);
        ent.scale.set(sx, sy);
        ent.position.set(px, py);
        ent.zIndex = computeSortZIndex(py, 0);
        this.entityLayer.addChild(ent);
        this.shadeTreeEntitySprites.set(tree.id, ent);
      } else if (ent.texture !== entityTex) {
        ent.texture = entityTex;
      }

      // Directional trunk ground shadow
      const existingSh = this.shadeTreeShadowSprites.get(tree.id);
      const rx = stage === 'mature' ? 34 : stage === 'young' ? 22 : 14;
      const ry = stage === 'mature' ? 11 : stage === 'young' ? 7.5 : 5;
      if (!existingSh) {
        const sh = createDirectionalGroundShadow(
          this.shadowContainer,
          this.registry,
          px,
          py - 5,
          rx,
          ry,
          stage === 'mature' ? 16 : 9,
          stage === 'mature' ? 8 : 4.5,
          1.3,
          1.26
        );
        this.shadeTreeShadowSprites.set(tree.id, sh);
      } else {
        updateDirectionalGroundShadow(
          existingSh,
          rx,
          ry,
          stage === 'mature' ? 16 : 9,
          stage === 'mature' ? 8 : 4.5,
          1.3,
          1.26
        );
      }

      if (stage === 'mature') {
        if (!this.shadeTreeFrontSprites.has(tree.id)) {
          const canopy = new Sprite(this.registry.inga_mature_canopy);
          canopy.anchor.set(0.5, 1.0);
          canopy.scale.set(sx, sy);
          canopy.position.set(px, py);
          canopy.zIndex = py;
          this.frontLayer.addChild(canopy);
          this.shadeTreeFrontSprites.set(tree.id, canopy);
          this.shadeTreeSways.set(tree.id, {
            sprite: canopy,
            baseSx: sx,
            baseSy: sy,
            phase: tree.tx * 0.87 + tree.ty * 1.19,
            amp: 0.014,
            worldX: px,
            worldY: py,
            springDisp: 0,
            springVel: 0,
            brushRadius: 46,
            brushCooldown: 0,
          });
        }
        if (!this.shadeTreeDappledSprites.has(tree.id)) {
          const dappled = new Sprite(this.registry.dappled_shade_3x3);
          dappled.anchor.set(0.5, 0.5);
          dappled.scale.set(WORLD_SPRITE_SCALE);
          dappled.position.set((tree.tx + 0.5) * TILE_SIZE, (tree.ty + 0.5) * TILE_SIZE);
          this.shadowContainer.addChildAt(dappled, 0);
          this.shadeTreeDappledSprites.set(tree.id, dappled);
        }
      } else {
        const oldCanopy = this.shadeTreeFrontSprites.get(tree.id);
        if (oldCanopy) {
          oldCanopy.destroy();
          this.shadeTreeFrontSprites.delete(tree.id);
          this.shadeTreeSways.delete(tree.id);
        }
        const oldDappled = this.shadeTreeDappledSprites.get(tree.id);
        if (oldDappled) {
          oldDappled.destroy();
          this.shadeTreeDappledSprites.delete(tree.id);
        }
      }
    }

    for (const [id, sp] of this.shadeTreeEntitySprites) {
      if (!activeIds.has(id)) {
        sp.destroy();
        this.shadeTreeEntitySprites.delete(id);
      }
    }
    for (const [id, sp] of this.shadeTreeFrontSprites) {
      if (!activeIds.has(id)) {
        sp.destroy();
        this.shadeTreeFrontSprites.delete(id);
        this.shadeTreeSways.delete(id);
      }
    }
    for (const [id, sh] of this.shadeTreeShadowSprites) {
      if (!activeIds.has(id)) {
        sh.destroy({ children: true });
        this.shadeTreeShadowSprites.delete(id);
      }
    }
    for (const [id, sp] of this.shadeTreeDappledSprites) {
      if (!activeIds.has(id)) {
        sp.destroy();
        this.shadeTreeDappledSprites.delete(id);
      }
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
      this.toastLayer.addChild(container);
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

  /**
   * Syncs non-blocking, clearable meadow grass tufts onto `decorLayer` (strictly above `soilLayer`
   * and below `entityLayer`). Tilling a tile automatically removes its tuft and flags a grass-pop burst.
   */
  private syncDecorGrassLayer(tiles: TileData[][], placedObjects: PlacedObject[]): void {
    if (this.map.isInterior) {
      for (const sp of this.decorGrassSprites.values()) sp.destroy();
      this.decorGrassSprites.clear();
      return;
    }
    const activeKeys = new Set<string>();
    const pathCoords = new Set<string>();
    for (let i = 0; i < placedObjects.length; i++) {
      if (placedObjects[i].kind === 'stone_path') {
        pathCoords.add(`${placedObjects[i].tx},${placedObjects[i].ty}`);
      }
    }

    const rows = tiles.length;
    const cols = rows > 0 ? tiles[0].length : 0;

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const tile = tiles[ty][tx];
        if (!tile.plantable) continue;
        if (tile.terrain !== 'meadow' && tile.terrain !== 'terrace_grass') continue;
        if (tile.soil !== 'none' || tile.clutter !== 'none' || tile.prop !== 'none') continue;
        const key = `${tx},${ty}`;
        if (pathCoords.has(key)) continue;

        const h = tileHash(tx, ty, 73);
        if (h % 3 !== 0) continue;

        activeKeys.add(key);
        if (!this.decorGrassSprites.has(key)) {
          const variant = (h >>> 3) % this.registry.decor_grass_tufts.length;
          const sprite = new Sprite(this.registry.decor_grass_tufts[variant]);
          sprite.anchor.set(0.5, 0.72);
          const flipX = (h & 1) === 0 ? 1 : -1;
          const sc = 0.88 + ((h >>> 7) % 4) * 0.06;
          sprite.scale.set(WORLD_SPRITE_SCALE * sc * flipX, WORLD_SPRITE_SCALE * sc);
          const ox = 16 + ((h >>> 2) % 32);
          const oy = 20 + ((h >>> 6) % 28);
          sprite.position.set(tx * TILE_SIZE + ox, ty * TILE_SIZE + oy);
          this.decorLayer.addChild(sprite);
          this.decorGrassSprites.set(key, sprite);
        }
      }
    }

    for (const [k, sp] of this.decorGrassSprites) {
      if (!activeKeys.has(k)) {
        const [txStr, tyStr] = k.split(',');
        const tx = Number(txStr);
        const ty = Number(tyStr);
        if (tiles[ty]?.[tx]?.soil !== 'none') {
          this.recentlyClearedDecorGrassKeys.add(k);
        }
        sp.destroy();
        this.decorGrassSprites.delete(k);
      }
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
    kind: 'water' | 'dirt' | 'sparkle' | 'smoke' | 'speed' | 'dust' | 'steam' | 'grass',
    count: number
  ): void {
    const tex =
      kind === 'water'
        ? this.registry.particle_water
        : kind === 'dirt'
          ? this.registry.particle_dirt
          : kind === 'grass'
            ? this.registry.particle_grass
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
      } else if (kind === 'grass') {
        const angle = -Math.PI * 0.18 - this.fxRng() * Math.PI * 0.64;
        const speed = 52 + this.fxRng() * 68;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 36;
        p.gravity = 240;
        p.maxLife = 0.46 + this.fxRng() * 0.2;
        p.startScale = 1.05 * WORLD_SPRITE_SCALE;
        p.endScale = 0.32 * WORLD_SPRITE_SCALE;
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
    // Anchor cleanly above the target tile, lifting above the Farmer's hat if target sits directly over face
    let anchorY = center.y - 44;
    if (
      Math.abs(center.x - this.playerX) < 56 &&
      Math.abs(anchorY - (this.playerY - 68)) < 46
    ) {
      anchorY = Math.min(anchorY, this.playerY - 108);
    }

    for (const existing of this.labels) {
      if (
        existing.active &&
        existing !== slot &&
        Math.abs(existing.container.x - center.x) < 68 &&
        Math.abs(existing.container.y - anchorY) < 30
      ) {
        existing.container.y -= 30;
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

    slot.container.position.set(center.x, anchorY);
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
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'grass', 10);
        audioEngine.playShears();
        break;
      case 'clear_log':
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'dirt', 10);
        audioEngine.playShears();
        break;
      case 'till': {
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'dirt', 11);
        const hadDecorGrass = this.recentlyClearedDecorGrassKeys.delete(tileKey);
        if (ev.clearedGrass || hadDecorGrass) {
          this.spawnParticleBurst(x, y - 4, 'grass', 9);
        }
        audioEngine.playTill();
        break;
      }
      case 'untill': {
        this.triggerToolAnim('hoe');
        this.spawnParticleBurst(x, y, 'dirt', 7);
        this.spawnParticleBurst(x, y - 4, 'grass', 6);
        break;
      }
      case 'water': {
        this.triggerToolAnim('water');
        const waterTargets = getToolAoETargets(store, 'watering_can', ev.tx, ev.ty, this.facing);
        if (waterTargets.length > 1) {
          for (const target of waterTargets) {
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
        if (!ev.warpTarget) {
          audioEngine.playSleep();
        }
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

    if (ev.warpTarget) {
      this.beginWarpTransition(ev.warpTarget);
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
    const swingSec = Math.max(0.18, getTuning().toolSwingDurationMs / 1000);
    this.toolAnimType = type;
    this.toolAnimDuration = type === 'harvest' ? Math.max(0.22, swingSec * 0.78) : swingSec;
    this.toolAnimTimer = this.toolAnimDuration;
    if (type === 'harvest') {
      this.squashX = 0.88;
      this.squashY = 1.13;
    } else {
      this.squashX = 1.06;
      this.squashY = 0.94;
    }
  }

  private getCameraTransform(): CameraTransform {
    const z = this.clampZoomForViewport(this.currentZoom);
    const clamped = clampCameraBounds(
      this.camX,
      this.camY,
      this.viewW,
      this.viewH,
      this.worldWidth,
      this.worldHeight,
      z,
      MIN_ZOOM,
      getTuning().maxZoom
    );

    return {
      x: clamped.x,
      y: clamped.y,
      zoom: clamped.zoom,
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
    return isAnyFullModalOpen(useGameStore.getState());
  }

  private clearLocomotionForModalLock(): void {
    this.clickPath = [];
    this.pendingInteraction = null;
    this.pendingRegularId = null;
    this.pointerDownPos = null;
    this.lastHoverInspectKey = null;
    this.clearHeldInputs();
  }

  private showInspectCard(
    info: NonNullable<ReturnType<typeof buildTileInspectInfo>>,
    tx: number,
    ty: number,
    source: 'hover' | 'tap'
  ): void {
    const tileCenter = tileCenterToWorld(tx, ty);
    const screen = worldToScreenCoords(
      tileCenter.x,
      tileCenter.y - TILE_SIZE * 0.45,
      this.getCameraTransform()
    );
    const rect = this.app.canvas.getBoundingClientRect();
    if (source === 'tap') {
      this.touchInspectPlayerX = this.playerX;
      this.touchInspectPlayerY = this.playerY;
    }
    useGameStore.getState().setActiveInspectCard({
      info,
      screenX: rect.left + screen.x,
      screenY: rect.top + screen.y,
      source,
      shownAtMs: nowPerfMs(),
    });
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

    // Guardrail #2: Any new tap immediately dismisses a previous tap-triggered inspect card
    if (store.activeInspectCard?.source === 'tap') {
      store.setActiveInspectCard(null);
    }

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

    // Redirect clicks on farm cabin footprint to Cabin Door, or terrace lot footprint to its doorway anchor
    let targetTx = tx;
    let targetTy = ty;
    if (this.map.id === 'hillside_farm' && tile.prop === 'cabin') {
      targetTx = this.farmLandmarks.cabinDoor.tx;
      targetTy = this.farmLandmarks.cabinDoor.ty;
    } else if (this.map.id === 'processing_terrace') {
      const lot = findBuildingAt(this.map, tx, ty);
      if (lot && lot.buildingLotId) {
        targetTx = lot.anchor.tx;
        targetTy = lot.anchor.ty;
      }
    }
    const targetTile = store.tiles[targetTy][targetTx];
    const targetFlags = getWorldTileFlags(this.map, targetTx, targetTy);
    const placedTarget = findPlacedObjectAt(store.placedObjects, targetTx, targetTy);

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

    const hitWetMillPad =
      this.map.id === 'wet_mill_interior' &&
      (this.map.stationPads?.some(
        (p) =>
          targetTx >= p.tx &&
          targetTx < p.tx + p.width &&
          targetTy >= p.ty &&
          targetTy < p.ty + p.height
      ) ??
        false);

    const isEstateOrInteriorInteractive =
      hitWetMillPad ||
      targetTile.prop === 'wet_mill_barn' ||
      targetTile.prop === 'glasshouse_ext' ||
      targetTile.prop === 'roastery_shed' ||
      targetTile.prop === 'cabin_bed' ||
      targetTile.prop === 'journal_desk' ||
      targetTile.prop === 'pantry_shelf' ||
      targetTile.prop === 'water_basin' ||
      targetTile.prop === 'stone_water_trough' ||
      targetTile.prop === 'station_pad_cupping' ||
      targetTile.prop === 'station_pad_casks' ||
      targetTile.prop === 'ribbon_wall';

    const isStationTarget =
      targetTile.prop === 'cabin_door' ||
      targetTile.prop === 'roaster' ||
      targetTile.prop === 'drying_rack' ||
      targetTile.prop === 'signpost' ||
      isVillageInteractive ||
      isEstateOrInteriorInteractive ||
      (placedTarget !== null &&
        (placedTarget.kind === 'storage_chest' || placedTarget.kind === 'extra_drying_rack'));

    // Smart Tap Tool Assist: auto-equip matching owned tool on clutter, dry soil, or ripe crops.
    // Open meadow grass returns null so tapping grass always walks cleanly.
    if (!isStationTarget && store.smartTapEnabled) {
      const smartMatch = resolveSmartTapTool(store, targetTx, targetTy);
      if (smartMatch) {
        const targetRow = Math.floor(smartMatch.slotIndex / HOTBAR_SLOTS);
        const targetCol = smartMatch.slotIndex % HOTBAR_SLOTS;
        if (targetRow !== store.activeHotbarRow) {
          store.setActiveHotbarRow(targetRow);
        }
        if (targetCol !== store.activeHotbarCol) {
          store.selectHotbarCol(targetCol);
        }
      }
    }

    const activeStore = useGameStore.getState();
    const equippedSlot = getEquippedSlot(activeStore);
    const equippedItemId = equippedSlot?.itemId ?? null;
    const equippedTool = getToolKindForItem(equippedItemId);
    const equippedSeed = equippedItemId !== null && isSeedItem(equippedItemId);
    const equippedCutting = equippedItemId !== null && isCuttingItem(equippedItemId);

    const isToolOrSeedTarget =
      (equippedTool === 'pickaxe' &&
        (targetTile.clutter === 'boulder' ||
          (targetTile.soil !== 'none' &&
            targetTile.cropStage === null &&
            targetTile.clutter === 'none' &&
            !placedTarget))) ||
      (equippedTool === 'shears' &&
        (targetTile.clutter === 'weed' ||
          targetTile.clutter === 'log' ||
          targetTile.cropStage === 2 ||
          targetTile.cropStage === 3)) ||
      (equippedTool === 'hoe' &&
        targetFlags.diggable &&
        targetTile.soil === 'none' &&
        (targetTile.clutter === 'none' || targetTile.clutter === 'weed') &&
        !placedTarget) ||
      (equippedTool === 'watering_can' &&
        (targetTile.soil !== 'none' || targetFlags.waterRefill)) ||
      (equippedTool === 'harvest_basket' && targetTile.cropStage === 3) ||
      ((equippedSeed || equippedCutting) &&
        targetTile.soil !== 'none' &&
        targetTile.cropStage === null);

    const isInteractiveTarget = isStationTarget || isToolOrSeedTarget;

    // Non-blocking Tap Inspect for growing crops and Highland Inga shade trees (tablet-friendly)
    if (!isInteractiveTarget) {
      const tapInspect = buildTileInspectInfo(activeStore, this.map.id, targetTx, targetTy);
      if (tapInspect) {
        this.showInspectCard(tapInspect, targetTx, targetTy, 'tap');
        return;
      }
    }

    const toolReach = getTuning().toolReachTiles;
    const withinImmediateReach = isToolOrSeedTarget
      ? isWithinToolReach(playerTile.tx, playerTile.ty, targetTx, targetTy, toolReach)
      : isWithinInteractRange(playerTile.tx, playerTile.ty, targetTx, targetTy);

    if (isInteractiveTarget && withinImmediateReach) {
      this.clickPath = [];
      this.pendingInteraction = null;
      this.pendingRegularId = null;
      this.faceTowardTile(targetTx, targetTy);
      activeStore.useToolAt(targetTx, targetTy, this.facing, playerTile);
      return;
    }

    const stopAdjacent =
      isInteractiveTarget ||
      !isTileWalkable(
        activeStore.tiles,
        targetTx,
        targetTy,
        activeStore.placedObjects,
        activeStore.shadeTrees,
        this.map.id
      );
    const path = findTilePath(
      activeStore.tiles,
      playerTile.tx,
      playerTile.ty,
      targetTx,
      targetTy,
      stopAdjacent,
      activeStore.placedObjects,
      activeStore.shadeTrees,
      this.map.id
    );

    if (path.length > 0) {
      this.clickPath = path;
      this.pendingInteraction = isInteractiveTarget ? { tx: targetTx, ty: targetTy } : null;
      this.pendingRegularId = null;
    } else if (isInteractiveTarget && withinImmediateReach) {
      this.faceTowardTile(targetTx, targetTy);
      activeStore.useToolAt(targetTx, targetTy, this.facing, playerTile);
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const action = mapKeyCodeToAction(e.code, e.shiftKey);
    if (!action) return;

    const store = useGameStore.getState();

    if (store.gamePhase === 'title') {
      // TitleScreen owns keyboard interaction (skip intro pan, menu navigation, Settings/Exit subviews)
      return;
    }

    if (action === 'CANCEL' || action === 'TOGGLE_PAUSE') {
      e.preventDefault();
      // 150ms open-debounce guard: never let buffered keys toggle a newly opened modal shut
      if (this.isAnyModalOpen() && !canDismissActiveModal(store.modalOpenedAtMs)) {
        return;
      }
      if (store.mapModalOpen) {
        store.setMapModalOpen(false);
        return;
      }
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
      if (store.journalModalOpen) {
        store.setJournalModalOpen(false);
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
      if (store.activeWetMillStation !== null) {
        store.setActiveWetMillStation(null);
        return;
      }
      if (store.activeTypedStorage !== null) {
        store.setActiveTypedStorage(null);
        return;
      }
      if (store.cuppingModalOpen) {
        store.setCuppingModalOpen(false);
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

    if (action === 'TOGGLE_MAP') {
      if (store.mapModalOpen) {
        e.preventDefault();
        if (canDismissActiveModal(store.modalOpenedAtMs)) {
          store.setMapModalOpen(false);
        }
        return;
      }
      if (store.gamePhase === 'playing' && !this.isAnyModalOpen()) {
        e.preventDefault();
        store.setMapModalOpen(true);
      }
      return;
    }

    if (action === 'TOGGLE_BACKPACK') {
      if (store.backpackModalOpen) {
        e.preventDefault();
        if (canDismissActiveModal(store.modalOpenedAtMs)) {
          store.setBackpackModalOpen(false);
        }
        return;
      }
      if (store.gamePhase === 'playing' && !this.isAnyModalOpen()) {
        e.preventDefault();
        store.setBackpackModalOpen(true);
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
      const next = this.clampZoomForViewport(this.targetZoom + 0.2);
      this.targetZoom = next;
      store.setZoom(next);
      return;
    }
    if (action === 'ZOOM_OUT') {
      const next = this.clampZoomForViewport(this.targetZoom - 0.2);
      this.targetZoom = next;
      store.setZoom(next);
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
    const action = mapKeyCodeToAction(e.code, e.shiftKey);
    if (action) {
      this.actionsHeld.delete(action);
    }
  };

  private clearHeldInputs = (): void => {
    this.actionsHeld.clear();
    this.activePointers.clear();
    this.pinchActive = false;
  };

  private onVisibilityChange = (): void => {
    this.clearHeldInputs();
    if (typeof document !== 'undefined' && document.hidden) {
      const st = useGameStore.getState();
      if (st.gamePhase === 'playing' || st.gamePhase === 'paused') {
        st.saveGameNow('auto', true);
      }
    }
  };

  private onPageHide = (): void => {
    this.clearHeldInputs();
    const st = useGameStore.getState();
    if (st.gamePhase === 'playing' || st.gamePhase === 'paused') {
      st.saveGameNow('auto', true);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.isAnyModalOpen()) return;
    e.preventDefault();
    const step = 0.14 * getTuning().zoomSensitivity;
    const delta = e.deltaY < 0 ? step : -step;
    const next = this.clampZoomForViewport(this.targetZoom + delta);
    this.targetZoom = next;
    useGameStore.getState().setZoom(next);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.isAnyModalOpen()) {
      this.pointerDownPos = null;
      return;
    }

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
      const nextZoom = this.clampZoomForViewport(this.pinchStartZoom * ratio);
      this.targetZoom = nextZoom;
      useGameStore.getState().setZoom(nextZoom);
      return;
    }

    const store = useGameStore.getState();
    const world = this.screenToWorld(e.clientX, e.clientY);
    const { tx, ty } = worldToTile(world.x, world.y);
    const inBounds = isInBounds(tx, ty, store.tiles);
    this.hoverTile = inBounds ? { tx, ty } : null;

    // Desktop hover inspect (mouse/pen only; touch uses tap inspect)
    if (e.pointerType !== 'touch') {
      if (store.gamePhase !== 'playing' || this.isAnyModalOpen() || this.warpPhase !== 'idle' || !inBounds) {
        if (this.lastHoverInspectKey !== null) {
          this.lastHoverInspectKey = null;
          if (store.activeInspectCard?.source === 'hover') {
            store.setActiveInspectCard(null);
          }
        }
        return;
      }
      const nextKey = `${this.map.id}:${tx},${ty}`;
      if (nextKey !== this.lastHoverInspectKey) {
        this.lastHoverInspectKey = nextKey;
        const info = buildTileInspectInfo(store, this.map.id, tx, ty);
        if (info) {
          this.showInspectCard(info, tx, ty, 'hover');
        } else if (store.activeInspectCard?.source === 'hover') {
          store.setActiveInspectCard(null);
        }
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);

    if (this.isAnyModalOpen()) {
      this.pointerDownPos = null;
      return;
    }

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
    this.lastHoverInspectKey = null;
    const store = useGameStore.getState();
    if (store.activeInspectCard?.source === 'hover') {
      store.setActiveInspectCard(null);
    }
  };

  private bindEvents(): void {
    const canvas = this.app.canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearHeldInputs);
    window.addEventListener('pagehide', this.onPageHide);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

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
        this.targetZoom = this.clampZoomForViewport(this.targetZoom);
        this.currentZoom = this.clampZoomForViewport(this.currentZoom);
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
    if (this.map.isInterior) return;

    const t = this.steppedClock.waterStep;

    if (this.map.id === 'processing_terrace') {
      // Northeast highland creek branch (cols 28..29, rows 0..19, skipping double bridge rows 9..10)
      const creekLeft = 28 * TILE_SIZE + 14;
      const creekRight = 30 * TILE_SIZE - 14;
      const bridgeTop = 9 * TILE_SIZE - 6;
      const bridgeBottom = 11 * TILE_SIZE + 6;
      const spanH = this.worldHeight + 32;

      for (let i = 0; i < 16; i++) {
        const rawY = ((i * 68 + t * 28) % spanH) - 16;
        if (rawY > bridgeTop && rawY < bridgeBottom) continue;
        const lane = i % 2 === 0 ? 0.32 : 0.68;
        const rx = creekLeft + (creekRight - creekLeft) * lane;
        g.moveTo(rx - 9, rawY)
          .quadraticCurveTo(rx, rawY - 3, rx + 9, rawY)
          .stroke({ width: 2.1, color: PALETTE.waterLight, cap: 'round', alpha: 0.74 });
      }

      const pilings = [
        { x: creekLeft + 10, y: bridgeBottom + 4 },
        { x: creekRight - 10, y: bridgeBottom + 4 },
        { x: (creekLeft + creekRight) * 0.5, y: 4.5 * TILE_SIZE },
      ];
      for (let i = 0; i < pilings.length; i++) {
        const p0 = (t * 0.85 + i * 0.31) % 1;
        const r = 6 + p0 * 14;
        g.ellipse(pilings[i].x, pilings[i].y, r, r * 0.42).stroke({
          width: 1.6,
          color: PALETTE.waterFoam,
          alpha: (1 - p0) * 0.58,
        });
      }
      return;
    }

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

  private drawDashedTileBox(
    g: Graphics,
    x: number,
    y: number,
    size: number,
    strokeColor: number,
    fillColor: number
  ): void {
    const pad = 4;
    const x0 = x + pad;
    const y0 = y + pad;
    const w = size - pad * 2;
    const h = size - pad * 2;
    g.roundRect(x0, y0, w, h, 8).fill({ color: fillColor, alpha: 0.14 });

    const dash = 8;
    const gap = 5;
    const step = dash + gap;
    // Top & bottom dashed edges
    for (let sx = x0 + 6; sx < x0 + w - 6; sx += step) {
      const ex = Math.min(x0 + w - 6, sx + dash);
      g.moveTo(sx, y0).lineTo(ex, y0);
      g.moveTo(sx, y0 + h).lineTo(ex, y0 + h);
    }
    // Left & right dashed edges
    for (let sy = y0 + 6; sy < y0 + h - 6; sy += step) {
      const ey = Math.min(y0 + h - 6, sy + dash);
      g.moveTo(x0, sy).lineTo(x0, ey);
      g.moveTo(x0 + w, sy).lineTo(x0 + w, ey);
    }
    g.stroke({ width: 2.2, color: strokeColor, alpha: 0.86, cap: 'round' });
  }

  private drawCursorHighlight(): void {
    const g = this.cursorLayer;
    const r = this.aoeReticleLayer;
    g.clear();
    r.clear();
    const store = useGameStore.getState();
    if (store.gamePhase !== 'playing' || this.isAnyModalOpen() || this.warpPhase !== 'idle') {
      this.promptContainer.visible = false;
      this.placementGhostContainer.visible = false;
      return;
    }

    // Placement Mode (Hillside Farm & West Processing Terrace)
    if (
      store.placementItemId &&
      (this.map.id === 'hillside_farm' || this.map.id === 'processing_terrace')
    ) {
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
      if (itemId === 'highland_inga_sapling') {
        // Preview the future 3×3 mature canopy shade footprint subtly around the sapling
        this.placementGhostFrame
          .roundRect(
            (anchor.tx - 1) * TILE_SIZE + 4,
            (anchor.ty - 1) * TILE_SIZE + 4,
            TILE_SIZE * 3 - 8,
            TILE_SIZE * 3 - 8,
            14
          )
          .fill({ color: valid ? 0x3b6f47 : 0xd63c2b, alpha: 0.14 })
          .stroke({ width: 2, color: valid ? 0x5c965c : 0xd63c2b, alpha: 0.6 });
      }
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
      } else if (itemId === 'highland_inga_sapling') {
        this.placementGhostSprite.texture = this.registry.inga_sapling;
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
    if (
      (this.map.id === 'hillside_farm' ||
        this.map.id === 'processing_terrace' ||
        this.map.id === 'glasshouse_interior') &&
      isInBounds(faced.tx, faced.ty, store.tiles)
    ) {
      const equippedSlot = getEquippedSlot(store);
      const toolKind = getToolKindForItem(equippedSlot?.itemId);
      let previewTiles: Array<{ tx: number; ty: number }> = [faced];
      let showDashedAoE = false;
      let aoeStroke: number = PALETTE.parchment;
      let aoeFill = 0x5c8b58;

      if (toolKind === 'hoe') {
        previewTiles = getToolAoETargets(store, 'hoe', faced.tx, faced.ty, this.facing);
        showDashedAoE = true;
      } else if (
        toolKind === 'watering_can' &&
        store.tiles[faced.ty][faced.tx].soil !== 'none'
      ) {
        previewTiles = getToolAoETargets(store, 'watering_can', faced.tx, faced.ty, this.facing);
        showDashedAoE = true;
        aoeStroke = 0xe3f3fb;
        aoeFill = 0x3b86b0;
      } else if (
        toolKind === 'harvest_basket' &&
        (store.tiles[faced.ty][faced.tx].cropStage === 3 ||
          (store.toolTiers?.basket ?? 1) >= 3)
      ) {
        previewTiles = getToolAoETargets(store, 'harvest_basket', faced.tx, faced.ty, this.facing);
        showDashedAoE = true;
        aoeStroke = 0xf4d482;
        aoeFill = 0xc97b2c;
      }

      if (showDashedAoE) {
        for (const pt of previewTiles) {
          this.drawDashedTileBox(
            r,
            pt.tx * TILE_SIZE,
            pt.ty * TILE_SIZE,
            TILE_SIZE,
            aoeStroke,
            aoeFill
          );
        }
      } else {
        g.roundRect(
          faced.tx * TILE_SIZE + 3,
          faced.ty * TILE_SIZE + 3,
          TILE_SIZE - 6,
          TILE_SIZE - 6,
          8
        ).stroke({ width: 2.2, color: PALETTE.parchment, alpha: 0.64 });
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
        const pTile = worldToTile(this.playerX, this.playerY - 12);
        const inReach = isWithinToolReach(pTile.tx, pTile.ty, tx, ty, getTuning().toolReachTiles);
        g.roundRect(
          tx * TILE_SIZE + 2,
          ty * TILE_SIZE + 2,
          TILE_SIZE - 4,
          TILE_SIZE - 4,
          8
        )
          .fill({ color: PALETTE.parchment, alpha: inReach ? 0.16 : 0.07 })
          .stroke({
            width: inReach ? 2.8 : 2.0,
            color: inReach ? PALETTE.terracotta : PALETTE.parchment,
            alpha: inReach ? 0.92 : 0.55,
          });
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
    } else if (this.map.id === 'processing_terrace') {
      const probe = this.hoverTile ?? getFacedTile(this.playerX, this.playerY - 12, this.facing);
      const candidates = [probe, getFacedTile(this.playerX, this.playerY - 12, this.facing)];
      for (const c of candidates) {
        if (!c || !isInBounds(c.tx, c.ty, store.tiles)) continue;
        const bld = findBuildingAt(this.map, c.tx, c.ty);
        if (bld && bld.buildingLotId) {
          const bp = ESTATE_BUILDING_BLUEPRINTS[bld.buildingLotId];
          const progress = store.buildingsState[bld.buildingLotId];
          const px = (bld.anchor.tx + 0.5) * TILE_SIZE;
          const py = bld.anchor.ty * TILE_SIZE - 26;
          if (progress.status === 'built') {
            resolved = { msg: `[E] Enter ${bp.name}`, x: px, y: py };
          } else if (progress.status === 'constructing') {
            const d = progress.daysRemaining;
            resolved = {
              msg: `[E] ${bp.name} · Under Construction (${d} ${d === 1 ? 'day' : 'days'} left)`,
              x: px,
              y: py,
            };
          } else {
            resolved = {
              msg: `[E] ${bp.name} Site · ${bp.costCoins}c, ${bp.costWood}W, ${bp.costStone}S`,
              x: px,
              y: py,
            };
          }
          break;
        }
        const tProp = store.tiles[c.ty]?.[c.tx]?.prop;
        if (tProp === 'signpost') {
          resolved = {
            msg: '[→] Cross East Bridge to Hillside Farm',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 14,
          };
          break;
        }
        const placedObj = findPlacedObjectAt(store.placedObjects, c.tx, c.ty);
        if (placedObj && placedObj.kind === 'storage_chest') {
          resolved = {
            msg: '[E] Open Storage Chest',
            x: (placedObj.tx + 0.5) * TILE_SIZE,
            y: placedObj.ty * TILE_SIZE - 14,
          };
          break;
        }
        if (placedObj && placedObj.kind === 'extra_drying_rack') {
          resolved = {
            msg: '[E] Open Drying Rack',
            x: (placedObj.tx + 1) * TILE_SIZE,
            y: placedObj.ty * TILE_SIZE - 36,
          };
          break;
        }
      }
    } else if (this.map.isInterior) {
      const probe = this.hoverTile ?? getFacedTile(this.playerX, this.playerY - 12, this.facing);
      const candidates = [probe, getFacedTile(this.playerX, this.playerY - 12, this.facing)];
      for (const c of candidates) {
        if (!c || !isInBounds(c.tx, c.ty, store.tiles)) continue;
        const prop = store.tiles[c.ty]?.[c.tx]?.prop;
        if (prop === 'cabin_bed') {
          resolved = {
            msg: '[E] Cozy Bed · Sleep & Brew',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 20,
          };
          break;
        }
        if (prop === 'journal_desk') {
          resolved = {
            msg: '[E] Open Field Journal',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 20,
          };
          break;
        }
        if (prop === 'pantry_shelf') {
          const pTier = store.storageTiers.roastedPantry;
          const pLabel =
            pTier >= 3
              ? 'Vacuum Canister Pantry'
              : pTier === 2
                ? 'Valve Tin Pantry'
                : 'Kraft Bag Pantry';
          resolved = {
            msg: `[E] ${pLabel}`,
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 18,
          };
          break;
        }
        if (prop === 'roaster') {
          const totalGreen =
            store.inventory.greenBeansKg +
            store.inventory.bourbonGreenBeansKg +
            store.inventory.geishaGreenBeansKg;
          resolved = {
            msg: totalGreen >= 2 ? '[E] Open Drum Roaster' : 'Drum Roaster (Need 2 kg Green)',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 42,
          };
          break;
        }
        if (prop === 'water_basin' || prop === 'stone_water_trough') {
          resolved = {
            msg: '[E] Refill Watering Can',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 18,
          };
          break;
        }
        if (prop === 'station_pad_cupping') {
          resolved = {
            msg:
              store.machineTiers.cuppingTable >= 1
                ? '[E] Cupping & Blending Table'
                : '[E] Cupping Pad (Install at Rowan’s)',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 18,
          };
          break;
        }
        if (prop === 'station_pad_casks') {
          resolved = {
            msg:
              store.storageTiers.oakCask >= 1
                ? '[E] Oak Aging Cask Rack'
                : '[E] Cask Pad (Install at Rowan’s)',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 18,
          };
          break;
        }
        if (this.map.id === 'wet_mill_interior' && this.map.stationPads) {
          const pad = this.map.stationPads.find(
            (p) => c.tx >= p.tx && c.tx < p.tx + p.width && c.ty >= p.ty && c.ty < p.ty + p.height
          );
          if (pad) {
            let msg = `[E] ${pad.label}`;
            if (pad.kind === 'depulper') {
              msg =
                store.machineTiers.depulper > 0
                  ? `[E] Depulper (T${store.machineTiers.depulper})`
                  : '[E] Depulper Pad (Install at Rowan’s)';
            } else if (pad.kind === 'fermenter') {
              msg =
                store.machineTiers.fermenter > 0
                  ? `[E] Fermenter (T${store.machineTiers.fermenter})`
                  : '[E] Fermenter Pad (Install at Rowan’s)';
            } else if (pad.kind === 'huller') {
              msg =
                store.machineTiers.huller > 0
                  ? `[E] Parchment Huller (T${store.machineTiers.huller})`
                  : '[E] Huller Pad (Install at Rowan’s)';
            } else if (pad.kind === 'green_storage') {
              msg =
                store.storageTiers.greenStorage >= 2
                  ? '[E] Hermetic GrainPro Drums'
                  : '[E] Burlap Green Sacks';
            }
            resolved = {
              msg,
              x: (pad.tx + pad.width * 0.5) * TILE_SIZE,
              y: pad.ty * TILE_SIZE - 14,
            };
            break;
          }
        }
        if (prop === 'ribbon_wall') {
          resolved = {
            msg: '[E] Festival Ribbon Wall',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 18,
          };
          break;
        }
        if (prop === 'welcome_mat') {
          resolved = {
            msg: '[↓] Step onto Mat to Exit',
            x: (c.tx + 0.5) * TILE_SIZE,
            y: c.ty * TILE_SIZE - 10,
          };
          break;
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
          msg: '[E] Enter Farmhouse Cabin',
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
          } else if (playerTile.tx <= 2 && Math.abs(playerTile.ty - 9) <= 1) {
            resolved = {
              msg: '[←] Cross West Bridge to Processing Terrace',
              x: 1.5 * TILE_SIZE,
              y: 8.6 * TILE_SIZE,
            };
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
    for (const sp of this.decorGrassSprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (const sp of this.cropSprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (const sp of this.clutterSprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (const sp of this.shadeTreeEntitySprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (const sp of this.shadeTreeFrontSprites.values()) {
      sp.visible = sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY;
    }
    for (const sh of this.shadeTreeShadowSprites.values()) {
      sh.visible = sh.x >= minX && sh.x <= maxX && sh.y >= minY && sh.y <= maxY;
    }
    for (const sp of this.shadeTreeDappledSprites.values()) {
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
        useGameStore
          .getState()
          .warpToMap(warp.targetMap, warp.targetTx, warp.targetTy, warp.arrivalFacing);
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

  private updatePlayer(dt: number, tuning: TuningConfig): void {
    const store = useGameStore.getState();
    const canControl =
      store.gamePhase === 'playing' && !this.isAnyModalOpen() && this.warpPhase === 'idle';
    const isCaffeinated = store.caffeinatedMinutesRemaining > 0;
    const moveSpeed = computeFarmerMoveSpeedPx(isCaffeinated, tuning);

    let vx = 0;
    let vy = 0;
    if (canControl) {
      const move = getMoveVectorFromActions(this.actionsHeld);
      vx = move.vx;
      vy = move.vy;
    }

    const prevX = this.playerX;
    const prevY = this.playerY;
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
        store.placedObjects,
        store.shadeTrees,
        this.map.id
      );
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
          store.placedObjects,
          store.shadeTrees,
          this.map.id
        );
        this.playerX = resolved.x;
        this.playerY = resolved.y + 12;
      }
    }

    // Check step-on map warp triggers (bridges & interior exit mats) with landing-tile re-arm guard.
    // Doorway warps use `triggerMode: 'interact'` and only fire on [E] or tap.
    if (canControl) {
      const pTile = worldToTile(this.playerX, this.playerY - 12);
      if (this.warpDisarmedTile) {
        if (pTile.tx !== this.warpDisarmedTile.tx || pTile.ty !== this.warpDisarmedTile.ty) {
          this.warpDisarmedTile = null;
        }
      } else {
        const warp = findWarpAt(this.map, pTile.tx, pTile.ty, 'walk');
        if (warp) {
          this.beginWarpTransition(warp);
        }
      }
    }

    const movedDx = this.playerX - prevX;
    const movedDy = this.playerY - prevY;
    const movedDist = Math.hypot(movedDx, movedDy);
    const footplant = advanceStrideByDelta(
      this.locomotion,
      movedDx,
      movedDy,
      tuning.farmerStrideLength,
      dt,
      intentVx,
      intentVy
    );
    if (this.locomotion.facing === 'right') this.flipX = 1;
    else if (this.locomotion.facing === 'left') this.flipX = -1;

    if (movedDist > 0.15) {
      // Footplant-synced surface audio & 8 FPS dust puffs strictly on stridePhase crossing 0.0 / 0.5
      if (footplant !== 0) {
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
      const fastStepDt = this.steppedClock.mode === 'stepped' ? 1 / Math.max(1, tuning.fastStepFps) : dt;
      const damp = 1 - Math.exp(-14 * fastStepDt);
      this.squashX += (1 - this.squashX) * damp;
      this.squashY += (1 - this.squashY) * damp;
    }

    const toolAnimProgress =
      this.toolAnimDuration > 0 && this.toolAnimTimer > 0
        ? 1 - this.toolAnimTimer / this.toolAnimDuration
        : 1;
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
      steppedWalkPhase,
      toolAnimProgress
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

    if (
      (this.map.id === 'hillside_farm' || this.map.id === 'roastery_interior') &&
      this.roasterSprite &&
      !this.roasterSprite.destroyed
    ) {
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

    // 1b. Wet Mill interior diegetic 12 FPS / 8 FPS mechanical & fermentation animations
    if (this.map.id === 'wet_mill_interior') {
      const h = this.stationHandles;
      const wm = store.wetMillStations;
      if (h.depulper && !h.depulper.destroyed) {
        if (wm.depulper.status === 'ready') {
          const wob = Math.sin(clock.charStep * 18) * (clock.reducedMotion ? 0.004 : 0.012);
          h.depulper.scale.set(WORLD_SPRITE_SCALE * (1 + wob), WORLD_SPRITE_SCALE * (1 - wob));
        } else {
          h.depulper.scale.set(WORLD_SPRITE_SCALE);
        }
      }
      if (h.huller && !h.huller.destroyed) {
        if (wm.huller.status === 'ready') {
          const wob = Math.cos(clock.charStep * 18) * (clock.reducedMotion ? 0.004 : 0.012);
          h.huller.scale.set(WORLD_SPRITE_SCALE * (1 + wob), WORLD_SPRITE_SCALE * (1 - wob));
        } else {
          h.huller.scale.set(WORLD_SPRITE_SCALE);
        }
      }
      if (h.fermenter && !h.fermenter.destroyed) {
        if (wm.fermenter.status !== 'idle') {
          const shimmer = Math.sin(clock.envStep * 5.6) * (clock.reducedMotion ? 0.003 : 0.01);
          h.fermenter.scale.set(
            WORLD_SPRITE_SCALE * (1 + shimmer * 0.6),
            WORLD_SPRITE_SCALE * (1 - shimmer)
          );
        } else {
          h.fermenter.scale.set(WORLD_SPRITE_SCALE);
        }
      }
      // 8 FPS floating badges above ready/active Wet Mill pads
      const pads = this.map.stationPads;
      if (pads) {
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          const baseY = (pad.ty + pad.height) * TILE_SIZE - 98;
          if (pad.kind === 'depulper' && h.depulperBadge && h.depulperBadge.visible) {
            h.depulperBadge.y = baseY + Math.sin(clock.envStep * 5.2) * 4.5;
          } else if (pad.kind === 'huller' && h.hullerBadge && h.hullerBadge.visible) {
            h.hullerBadge.y = baseY + Math.sin(clock.envStep * 5.2 + 1.4) * 4.5;
          } else if (pad.kind === 'fermenter' && h.fermenterBadge && h.fermenterBadge.visible) {
            const isAlert = h.fermenterBadge.texture === this.registry.badge_ferment_alert;
            const amp = isAlert ? 6.2 : 4.5;
            const freq = isAlert ? 8.4 : 5.2;
            h.fermenterBadge.y = baseY + Math.sin(clock.envStep * freq + 2.1) * amp;
            if (isAlert) {
              const s = WORLD_SPRITE_SCALE * (1 + Math.sin(clock.envStep * 9) * 0.08);
              h.fermenterBadge.scale.set(s);
            } else {
              h.fermenterBadge.scale.set(WORLD_SPRITE_SCALE);
            }
          }
        }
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
    for (const entry of this.shadeTreeSways.values()) {
      this.stepSwayEntry(entry, tEnv, 1.45, springStepDt, stepSpring, true);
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

    const tuning = getTuning();
    this.steppedClock.setRates(
      tuning.fastStepFps,
      tuning.charStepFps,
      tuning.envStepFps,
      tuning.waterStepFps
    );
    this.steppedClock.advance(dt);

    const store = useGameStore.getState();

    if (shouldAdvanceWorldClock(store) && this.warpPhase === 'idle') {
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
    this.updatePlayer(dt, tuning);

    // Guardrail #2: Auto-dismiss touch inspect card after 3.5s or immediately upon Farmer movement
    if (store.activeInspectCard?.source === 'tap') {
      const movedSinceInspect = Math.hypot(
        this.playerX - this.touchInspectPlayerX,
        this.playerY - this.touchInspectPlayerY
      );
      if (
        movedSinceInspect > 2 ||
        nowPerfMs() - store.activeInspectCard.shownAtMs >= this.TOUCH_INSPECT_DISMISS_MS
      ) {
        store.setActiveInspectCard(null);
      }
    }

    const desiredCamX = this.playerX;
    const desiredCamY = this.playerY - 18;
    const desiredZoom = this.clampZoomForViewport(this.targetZoom);
    this.targetZoom = desiredZoom;
    const camLerp = 1 - Math.exp(-7.5 * dt);
    const zoomLerp = 1 - Math.exp(-10 * dt);

    this.camX += (desiredCamX - this.camX) * camLerp;
    this.camY += (desiredCamY - this.camY) * camLerp;
    this.currentZoom = this.clampZoomForViewport(
      this.currentZoom + (desiredZoom - this.currentZoom) * zoomLerp
    );

    const cam = this.applyCameraTransform();

    // Frustum bounds (primitive math, zero allocations)
    const halfW = cam.viewW / (2 * cam.zoom);
    const halfH = cam.viewH / (2 * cam.zoom);
    const minX = cam.x - halfW - 180;
    const maxX = cam.x + halfW + 180;
    const minY = cam.y - halfH - 220;
    const maxY = cam.y + halfH + 220;
    const npcMargin = TILE_SIZE * 2;
    const npcMinX = cam.x - halfW - npcMargin;
    const npcMaxX = cam.x + halfW + npcMargin;
    const npcMinY = cam.y - halfH - npcMargin;
    const npcMaxY = cam.y + halfH + npcMargin;

    this.applyFrustumCulling(minX, maxX, minY, maxY);
    this.regularNpcManager.update(
      dt,
      this.steppedClock,
      store.timeMinutes,
      this.playerX,
      this.playerY - 12,
      store.activeDialogueRegularId,
      tuning,
      npcMinX,
      npcMaxX,
      npcMinY,
      npcMaxY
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
    registerLivePlayerPositionGetter(null);
    audioEngine.setRainAmbient(false);
    spatialAmbientAudio.silence();
    this.unsubscribeStore?.();
    this.resizeObserver?.disconnect();
    this.reducedMotionQuery?.removeEventListener?.('change', this.onReducedMotionChange);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearHeldInputs);
    window.removeEventListener('pagehide', this.onPageHide);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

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
      disposeCachedGroundLayer(this.groundSurfaceLayer);
      destroySpriteRegistry(this.registry);
      this.app.destroy(true, { children: true, texture: true });
    }
  }
}
