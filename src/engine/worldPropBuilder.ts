/**
 * Static Map Structure & Prop Sprite Builder (PixiJS v8).
 * Builds Layer 3 (`entityLayer`), Layer 4 (`frontLayer` overhead eaves/awnings/canopies),
 * and two-part directional shadows in Layer 2 (`shadowContainer`) for any `WorldMapConfig`
 * (`hillside_farm` or `highland_town`).
 */

import { Container, Sprite, Texture } from 'pixi.js';
import type { EstateBuildingsState } from '../data/estateBuildings';
import type { MachineTiersState, StorageTiersState } from '../data/hardwareTiers';
import { ACTIVE_MAP, getMapLandmarks } from '../data/maps/hillsideFarm';
import type { WorldMapConfig } from '../data/maps/worldMapTypes';
import { computeCardinalMask } from './art/scaleBudget';
import {
  TILE_SIZE,
  WORLD_SPRITE_SCALE,
  computeSortZIndex,
  getTileVariation,
} from './coords';
import {
  SpriteRegistry,
  getConnectedFenceTexture,
  getDryingRackVariantTexture,
  getVariantTexture,
} from './spriteRegistry';
import type { TileData } from './worldConfig';

export interface StationVisualHandles {
  depulper?: Sprite;
  fermenter?: Sprite;
  huller?: Sprite;
  greenStorage?: Sprite;
  cuppingTable?: Sprite;
  oakCask?: Sprite;
  pantryShelf?: Sprite;
  fermenterBadge?: Sprite;
  depulperBadge?: Sprite;
  hullerBadge?: Sprite;
}

export interface SwayEntry {
  sprite: Sprite;
  baseSx: number;
  baseSy: number;
  phase: number;
  amp: number;
  worldX: number;
  worldY: number;
  springDisp: number;
  springVel: number;
  brushRadius: number;
  brushCooldown: number;
}

export interface StaticWorldBuildResult {
  staticEntitySprites: Sprite[];
  staticFrontSprites: Sprite[];
  staticShadowSprites: Container[];
  treeCanopySways: SwayEntry[];
  bushSways: SwayEntry[];
  dryingRackSprite: Sprite | null;
  roasterSprite: Sprite | null;
  dryingShedRoofSprite: Sprite | null;
  readyBadgeSprite: Sprite | null;
  stationHandles: StationVisualHandles;
}

/** Pure texture resolver for hardware-tiered stations (also called live by WorldStage). */
export function resolveHardwareStationTexture(
  registry: SpriteRegistry,
  kind:
    | 'depulper'
    | 'fermenter'
    | 'huller'
    | 'green_storage'
    | 'cupping_table'
    | 'oak_cask'
    | 'pantry'
    | 'roaster',
  tier: number
): Texture {
  if (kind === 'depulper') {
    if (tier >= 2) return registry.depulper_t2;
    if (tier >= 1) return registry.depulper_t1;
    return registry.wet_mill_pad_empty;
  }
  if (kind === 'fermenter') {
    if (tier >= 3) return registry.fermenter_t3;
    if (tier >= 2) return registry.fermenter_t2;
    if (tier >= 1) return registry.fermenter_t1;
    return registry.wet_mill_pad_empty;
  }
  if (kind === 'huller') {
    if (tier >= 2) return registry.huller_t2;
    if (tier >= 1) return registry.huller_t1;
    return registry.wet_mill_pad_empty;
  }
  if (kind === 'green_storage') {
    if (tier >= 2) return registry.storage_hermetic_t2;
    return registry.storage_burlap_t1;
  }
  if (kind === 'cupping_table') {
    return tier >= 1 ? registry.cupping_table : registry.station_pad_cupping;
  }
  if (kind === 'oak_cask') {
    return tier >= 1 ? registry.oak_cask_rack : registry.station_pad_casks;
  }
  if (kind === 'pantry') {
    if (tier >= 3) return registry.pantry_vacuum_t3;
    if (tier >= 2) return registry.pantry_valve_t2;
    return registry.pantry_shelf;
  }
  // roaster
  if (tier >= 3) return registry.roaster_t3_artisan;
  if (tier >= 2) return registry.roaster_t2_copper;
  return registry.roaster;
}

/**
 * Creates a two-part directional ground shadow in Layer 2 (`shadowContainer`):
 * 1. Soft Cast Shadow Lobe (`shadow_cast_lobe`, alpha ~0.18) shifted down-and-right (`castOx, castOy`)
 * 2. Tight Ambient Occlusion Core (`shadow_ao_core`, alpha ~0.35) tucked directly under base footprint
 */
export function createDirectionalGroundShadow(
  shadowContainer: Container,
  registry: SpriteRegistry,
  wx: number,
  wy: number,
  rx: number,
  ry: number,
  castOx = 9,
  castOy = 4.5,
  castScaleX = 1.28,
  castScaleY = 1.22,
  aoCoreAlpha = 1
): Container {
  const group = new Container();
  group.position.set(wx, wy);

  const cast = new Sprite(registry.shadow_cast_lobe);
  cast.anchor.set(0.5, 0.5);
  cast.position.set(castOx, castOy);
  cast.scale.set(
    ((rx * castScaleX) / 56) * WORLD_SPRITE_SCALE,
    ((ry * castScaleY) / 22) * WORLD_SPRITE_SCALE
  );

  const core = new Sprite(registry.shadow_ao_core);
  core.anchor.set(0.5, 0.5);
  core.scale.set((rx / 56) * WORLD_SPRITE_SCALE, (ry / 22) * WORLD_SPRITE_SCALE);
  core.visible = aoCoreAlpha > 0;
  core.alpha = aoCoreAlpha;

  group.addChild(cast, core);
  shadowContainer.addChild(group);
  return group;
}

/** Updates an existing directional ground shadow container in-place (zero allocations). */
export function updateDirectionalGroundShadow(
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

export function buildStaticWorldProps(
  map: WorldMapConfig,
  tiles: TileData[][],
  registry: SpriteRegistry,
  entityLayer: Container,
  frontLayer: Container,
  shadowContainer: Container,
  fxLayer: Container,
  buildingsState?: EstateBuildingsState,
  machineTiers?: MachineTiersState,
  storageTiers?: StorageTiersState
): StaticWorldBuildResult {
  const staticEntitySprites: Sprite[] = [];
  const staticFrontSprites: Sprite[] = [];
  const staticShadowSprites: Container[] = [];
  const treeCanopySways: SwayEntry[] = [];
  const bushSways: SwayEntry[] = [];
  let dryingRackSprite: Sprite | null = null;
  let roasterSprite: Sprite | null = null;
  let dryingShedRoofSprite: Sprite | null = null;
  let readyBadgeSprite: Sprite | null = null;
  const stationHandles: StationVisualHandles = {};

  const cols = map.cols;
  const rows = map.rows;
  const farmOffsets = getMapLandmarks(ACTIVE_MAP).buildingSortOffsets;

  // 1. Render multi-tile declarative buildings directly from `map.buildings`
  //    (Highland Village shops/cottages, West Processing Terrace lots, and Interior fixtures)
  const handledBuildingProps = new Set<string>([
    'market_stall',
    'farm_supply_stall',
    'reserved_lot',
    'bakery',
    'supply_shop',
    'cottage_sage',
    'cottage_ochre',
    'fountain',
    'village_signpost',
    'wet_mill_barn',
    'glasshouse_ext',
    'roastery_shed',
    'cabin_bed',
    'journal_desk',
    'hearth_fireplace',
    'pantry_shelf',
    'water_basin',
    'water_channel',
    'stone_water_trough',
    'roastery_hearth',
    'station_pad_cupping',
    'station_pad_casks',
  ]);

  if (map.id === 'processing_terrace') {
    for (const bld of map.buildings) {
      if (!bld.buildingLotId || bld.footprint.length === 0) continue;
      let minTx = Infinity;
      let maxTx = -Infinity;
      let minTy = Infinity;
      let maxTy = -Infinity;
      for (const cell of bld.footprint) {
        if (cell.tx < minTx) minTx = cell.tx;
        if (cell.tx > maxTx) maxTx = cell.tx;
        if (cell.ty < minTy) minTy = cell.ty;
        if (cell.ty > maxTy) maxTy = cell.ty;
      }
      const spanCols = maxTx - minTx + 1;
      const px = ((minTx + maxTx + 1) * 0.5) * TILE_SIZE;
      const py = (maxTy + 1) * TILE_SIZE;
      const lotStatus = buildingsState?.[bld.buildingLotId]?.status ?? 'unbuilt';

      if (lotStatus === 'unbuilt') {
        const padTex =
          spanCols >= 7 ? registry.blueprint_pad_7x5 : registry.blueprint_pad_6x5;
        const pad = new Sprite(padTex);
        pad.anchor.set(0.5, 1.0);
        pad.scale.set(WORLD_SPRITE_SCALE);
        pad.position.set(px, py);
        // Sort near upper edge of pad so Farmer never clips behind flat staked ropes
        pad.zIndex = computeSortZIndex(minTy * TILE_SIZE + 16, 0);
        entityLayer.addChild(pad);
        staticEntitySprites.push(pad);
      } else if (lotStatus === 'constructing') {
        const frameTex =
          spanCols >= 7 ? registry.construction_frame_7x5 : registry.construction_frame_6x5;
        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px + 4,
            py - 14,
            spanCols * 28,
            24,
            18,
            9,
            1.14,
            1.22,
            0.55
          )
        );
        const frame = new Sprite(frameTex);
        frame.anchor.set(0.5, 1.0);
        frame.scale.set(WORLD_SPRITE_SCALE);
        frame.position.set(px, py);
        frame.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(frame);
        staticEntitySprites.push(frame);
      } else {
        const baseTex =
          bld.prop === 'glasshouse_ext'
            ? registry.glasshouse_ext_base
            : bld.prop === 'roastery_shed'
              ? registry.roastery_shed_base
              : registry.wet_mill_barn_base;
        const roofTex =
          bld.prop === 'glasshouse_ext'
            ? registry.glasshouse_ext_roof
            : bld.prop === 'roastery_shed'
              ? registry.roastery_shed_roof
              : registry.wet_mill_barn_roof;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px + 4,
            py - 12,
            spanCols * 30,
            26,
            22,
            11,
            1.14,
            1.28
          )
        );

        const base = new Sprite(baseTex);
        base.anchor.set(0.5, 1.0);
        base.scale.set(WORLD_SPRITE_SCALE);
        base.position.set(px, py + 8);
        base.zIndex = computeSortZIndex(py + 8, bld.sortTileOffset);
        entityLayer.addChild(base);
        staticEntitySprites.push(base);

        const roof = new Sprite(roofTex);
        roof.anchor.set(0.5, 1.0);
        roof.scale.set(WORLD_SPRITE_SCALE);
        roof.position.set(px, py + 8);
        roof.zIndex = py + 8;
        frontLayer.addChild(roof);
        staticFrontSprites.push(roof);
      }
    }
  }

  if (map.isInterior) {
    for (const bld of map.buildings) {
      if (bld.prop === 'roaster' || bld.footprint.length === 0) continue;
      let minTx = Infinity;
      let maxTx = -Infinity;
      let maxTy = -Infinity;
      for (const cell of bld.footprint) {
        if (cell.tx < minTx) minTx = cell.tx;
        if (cell.tx > maxTx) maxTx = cell.tx;
        if (cell.ty > maxTy) maxTy = cell.ty;
      }
      const px = ((minTx + maxTx + 1) * 0.5) * TILE_SIZE;
      const py = (maxTy + 1) * TILE_SIZE;

      if (bld.prop === 'water_channel') {
        // Render flat 2-tile segments across the full 4-tile drainage channel
        const seg1 = new Sprite(registry.water_channel);
        seg1.anchor.set(0.5, 0.5);
        seg1.scale.set(WORLD_SPRITE_SCALE);
        seg1.position.set((minTx + 1) * TILE_SIZE, (maxTy + 0.5) * TILE_SIZE);
        seg1.zIndex = 2;
        entityLayer.addChild(seg1);
        staticEntitySprites.push(seg1);

        if (maxTx - minTx >= 3) {
          const seg2 = new Sprite(registry.water_channel);
          seg2.anchor.set(0.5, 0.5);
          seg2.scale.set(WORLD_SPRITE_SCALE);
          seg2.position.set((minTx + 3) * TILE_SIZE, (maxTy + 0.5) * TILE_SIZE);
          seg2.zIndex = 2;
          entityLayer.addChild(seg2);
          staticEntitySprites.push(seg2);
        }
        continue;
      }

      let tex = registry.cabin_bed;
      let scaleX: number = WORLD_SPRITE_SCALE;
      let drawX = px;
      let drawY = py;
      let shadowRx = 54;
      let shadowRy = 14;

      if (bld.prop === 'cabin_bed') {
        tex = registry.cabin_bed;
        shadowRx = 58;
        shadowRy = 18;
      } else if (bld.prop === 'journal_desk') {
        tex = registry.journal_desk;
        shadowRx = 56;
        shadowRy = 14;
      } else if (bld.prop === 'hearth_fireplace') {
        tex = registry.hearth_fireplace;
        drawY = py - 4;
        shadowRx = 58;
        shadowRy = 12;
      } else if (bld.prop === 'roastery_hearth') {
        tex = registry.roastery_hearth;
        drawY = py - 4;
        shadowRx = 60;
        shadowRy = 12;
      } else if (bld.prop === 'pantry_shelf') {
        const pTier = storageTiers?.roastedPantry ?? 1;
        tex = resolveHardwareStationTexture(registry, 'pantry', pTier);
        drawX = (minTx + 0.72) * TILE_SIZE;
        scaleX = pTier >= 2 ? WORLD_SPRITE_SCALE * 0.92 : WORLD_SPRITE_SCALE * 0.76;
        shadowRx = 38;
        shadowRy = 14;
      } else if (bld.prop === 'water_basin') {
        tex = registry.water_basin;
        scaleX = WORLD_SPRITE_SCALE * 1.42;
        shadowRx = 82;
        shadowRy = 14;
      } else if (bld.prop === 'stone_water_trough') {
        tex = registry.stone_water_trough;
        scaleX = WORLD_SPRITE_SCALE * 1.88;
        shadowRx = 108;
        shadowRy = 14;
      } else if (bld.prop === 'station_pad_cupping') {
        tex = resolveHardwareStationTexture(
          registry,
          'cupping_table',
          machineTiers?.cuppingTable ?? 0
        );
        shadowRx = 56;
        shadowRy = 14;
      } else if (bld.prop === 'station_pad_casks') {
        tex = resolveHardwareStationTexture(
          registry,
          'oak_cask',
          storageTiers?.oakCask ?? 0
        );
        shadowRx = 56;
        shadowRy = 14;
      } else {
        continue;
      }

      staticShadowSprites.push(
        createDirectionalGroundShadow(
          shadowContainer,
          registry,
          drawX,
          drawY - 8,
          shadowRx,
          shadowRy,
          10,
          5,
          1.16,
          1.18,
          0.45
        )
      );

      const sp = new Sprite(tex);
      sp.anchor.set(0.5, 1.0);
      sp.scale.set(scaleX, WORLD_SPRITE_SCALE);
      sp.position.set(drawX, drawY);
      sp.zIndex = computeSortZIndex(drawY, bld.sortTileOffset);
      entityLayer.addChild(sp);
      staticEntitySprites.push(sp);

      if (bld.prop === 'pantry_shelf') stationHandles.pantryShelf = sp;
      else if (bld.prop === 'station_pad_cupping') stationHandles.cuppingTable = sp;
      else if (bld.prop === 'station_pad_casks') stationHandles.oakCask = sp;
    }

    // Wet Mill interior interactive station pads (Depulper, Fermenter, Huller, Green Storage)
    if (map.id === 'wet_mill_interior' && map.stationPads) {
      for (const pad of map.stationPads) {
        const px = (pad.tx + pad.width * 0.5) * TILE_SIZE;
        const py = (pad.ty + pad.height) * TILE_SIZE - 6;

        let tex = registry.wet_mill_pad_empty;
        if (pad.kind === 'depulper') {
          tex = resolveHardwareStationTexture(registry, 'depulper', machineTiers?.depulper ?? 0);
        } else if (pad.kind === 'fermenter') {
          tex = resolveHardwareStationTexture(registry, 'fermenter', machineTiers?.fermenter ?? 0);
        } else if (pad.kind === 'huller') {
          tex = resolveHardwareStationTexture(registry, 'huller', machineTiers?.huller ?? 0);
        } else if (pad.kind === 'green_storage') {
          tex = resolveHardwareStationTexture(
            registry,
            'green_storage',
            storageTiers?.greenStorage ?? 1
          );
        } else {
          continue;
        }

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 8,
            52,
            13,
            11,
            5,
            1.16,
            1.18,
            0.38
          )
        );

        const sp = new Sprite(tex);
        sp.anchor.set(0.5, 1.0);
        sp.scale.set(WORLD_SPRITE_SCALE);
        sp.position.set(px, py);
        sp.zIndex = computeSortZIndex(py, -0.1);
        entityLayer.addChild(sp);
        staticEntitySprites.push(sp);

        if (pad.kind === 'depulper') {
          stationHandles.depulper = sp;
          const badge = new Sprite(registry.badge_ferment_ready);
          badge.anchor.set(0.5, 1.0);
          badge.scale.set(WORLD_SPRITE_SCALE);
          badge.position.set(px, py - 92);
          badge.visible = false;
          fxLayer.addChild(badge);
          stationHandles.depulperBadge = badge;
        } else if (pad.kind === 'fermenter') {
          stationHandles.fermenter = sp;
          const badge = new Sprite(registry.badge_ferment_ready);
          badge.anchor.set(0.5, 1.0);
          badge.scale.set(WORLD_SPRITE_SCALE);
          badge.position.set(px, py - 92);
          badge.visible = false;
          fxLayer.addChild(badge);
          stationHandles.fermenterBadge = badge;
        } else if (pad.kind === 'huller') {
          stationHandles.huller = sp;
          const badge = new Sprite(registry.badge_ferment_ready);
          badge.anchor.set(0.5, 1.0);
          badge.scale.set(WORLD_SPRITE_SCALE);
          badge.position.set(px, py - 92);
          badge.visible = false;
          fxLayer.addChild(badge);
          stationHandles.hullerBadge = badge;
        } else if (pad.kind === 'green_storage') {
          stationHandles.greenStorage = sp;
        }
      }
    }
  }

  if (map.id === 'highland_town') {
    for (const bld of map.buildings) {
      const tx = bld.anchor.tx;
      const ty = bld.anchor.ty;

      if (bld.prop === 'market_stall' || bld.prop === 'farm_supply_stall') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 8;
        const isMarket = bld.prop === 'market_stall';

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 12,
            92,
            18,
            14,
            7,
            1.16,
            1.25
          )
        );

        const base = new Sprite(
          isMarket ? registry.market_stall_base : registry.farm_supply_stall_base
        );
        base.anchor.set(0.5, 1.0);
        base.scale.set(WORLD_SPRITE_SCALE);
        base.position.set(px, py);
        base.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(base);
        staticEntitySprites.push(base);

        const awning = new Sprite(
          isMarket ? registry.market_stall_awning : registry.farm_supply_stall_awning
        );
        awning.anchor.set(0.5, 1.0);
        awning.scale.set(WORLD_SPRITE_SCALE);
        awning.position.set(px, py);
        awning.zIndex = py;
        frontLayer.addChild(awning);
        staticFrontSprites.push(awning);
      } else if (bld.prop === 'reserved_lot') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 6;
        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 10,
            88,
            16,
            10,
            5,
            1.1,
            1.16,
            0.55
          )
        );
        const lot = new Sprite(registry.reserved_lot);
        lot.anchor.set(0.5, 1.0);
        lot.scale.set(WORLD_SPRITE_SCALE);
        lot.position.set(px, py);
        lot.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(lot);
        staticEntitySprites.push(lot);
      } else if (bld.prop === 'bakery' || bld.prop === 'supply_shop') {
        // 4×2 north-lane shops spanning tx-1 .. tx+2 => center X is (tx + 1) * TILE_SIZE
        const px = (tx + 1) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 10;
        const isBakery = bld.prop === 'bakery';

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px + 2,
            py - 14,
            122,
            22,
            18,
            9,
            1.15,
            1.28
          )
        );

        const base = new Sprite(isBakery ? registry.bakery_base : registry.supply_shop_base);
        base.anchor.set(0.5, 1.0);
        base.scale.set(WORLD_SPRITE_SCALE);
        base.position.set(px, py);
        base.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(base);
        staticEntitySprites.push(base);

        const roof = new Sprite(isBakery ? registry.bakery_roof : registry.supply_shop_roof);
        roof.anchor.set(0.5, 1.0);
        roof.scale.set(WORLD_SPRITE_SCALE);
        roof.position.set(px, py);
        roof.zIndex = py;
        frontLayer.addChild(roof);
        staticFrontSprites.push(roof);
      } else if (bld.prop === 'cottage_sage' || bld.prop === 'cottage_ochre') {
        // 3×2 residential cottages spanning tx-1 .. tx+1 => center X is (tx + 0.5) * TILE_SIZE
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 10;
        const isSage = bld.prop === 'cottage_sage';

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px + 2,
            py - 12,
            98,
            19,
            16,
            8,
            1.14,
            1.26
          )
        );

        const base = new Sprite(isSage ? registry.cottage_sage_base : registry.cottage_ochre_base);
        base.anchor.set(0.5, 1.0);
        base.scale.set(WORLD_SPRITE_SCALE);
        base.position.set(px, py);
        base.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(base);
        staticEntitySprites.push(base);

        const roof = new Sprite(isSage ? registry.cottage_sage_roof : registry.cottage_ochre_roof);
        roof.anchor.set(0.5, 1.0);
        roof.scale.set(WORLD_SPRITE_SCALE);
        roof.position.set(px, py);
        roof.zIndex = py;
        frontLayer.addChild(roof);
        staticFrontSprites.push(roof);
      } else if (bld.prop === 'fountain') {
        // 2×2 central fountain spanning tx..tx+1, ty-1..ty
        const px = (tx + 1) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 6;
        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 14,
            56,
            18,
            12,
            6,
            1.2,
            1.22
          )
        );
        const f = new Sprite(registry.fountain);
        f.anchor.set(0.5, 1.0);
        f.scale.set(WORLD_SPRITE_SCALE);
        f.position.set(px, py);
        f.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(f);
        staticEntitySprites.push(f);
      } else if (bld.prop === 'village_signpost') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 2;
        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 4,
            14,
            5,
            10,
            5,
            1.28,
            1.22,
            0
          )
        );
        const s = new Sprite(registry.village_signpost);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, bld.sortTileOffset);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      }
    }
  }

  // 2. Render tile-anchored props (Farm landmarks, Village street props, Interior mats, Fences, Trees, Bushes)
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const tile = tiles[ty][tx];
      if (tile.prop === 'none' || !tile.propAnchor) continue;
      if (
        (map.id === 'highland_town' || map.id === 'processing_terrace' || map.isInterior) &&
        handledBuildingProps.has(tile.prop)
      ) {
        continue;
      }

      if (tile.prop === 'welcome_mat') {
        // 2-tile-wide woven exit mat centered across (tx .. tx+1) beneath Farmer feet
        const px = (tx + 1) * TILE_SIZE;
        const py = (ty + 0.5) * TILE_SIZE;
        const mat = new Sprite(registry.welcome_mat);
        mat.anchor.set(0.5, 0.5);
        mat.scale.set(WORLD_SPRITE_SCALE * 1.85, WORLD_SPRITE_SCALE);
        mat.position.set(px, py);
        mat.zIndex = 1;
        entityLayer.addChild(mat);
        staticEntitySprites.push(mat);
        continue;
      }

      if (tile.prop === 'ribbon_wall') {
        const px = (tx + 1) * TILE_SIZE;
        const py = (ty + 0.25) * TILE_SIZE;
        const rw = new Sprite(registry.ribbon_wall);
        rw.anchor.set(0.5, 1.0);
        rw.scale.set(WORLD_SPRITE_SCALE);
        rw.position.set(px, py);
        rw.zIndex = 2;
        entityLayer.addChild(rw);
        staticEntitySprites.push(rw);
        continue;
      }

      if (tile.prop === 'cabin_door') {
        const px = (tx + 0.5) * TILE_SIZE + 6;
        const py = (ty + 1) * TILE_SIZE + 10;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px + 2,
            py - 14,
            110,
            19,
            16,
            8,
            1.14,
            1.28
          )
        );

        const base = new Sprite(registry.cabin_base);
        base.anchor.set(0.5, 1.0);
        base.scale.set(WORLD_SPRITE_SCALE);
        base.position.set(px, py);
        base.zIndex = computeSortZIndex(py, farmOffsets.cabin);
        entityLayer.addChild(base);
        staticEntitySprites.push(base);

        const roof = new Sprite(registry.cabin_roof);
        roof.anchor.set(0.5, 1.0);
        roof.scale.set(WORLD_SPRITE_SCALE);
        roof.position.set(px, py);
        roof.zIndex = py;
        frontLayer.addChild(roof);
        staticFrontSprites.push(roof);
      } else if (tile.prop === 'roaster') {
        const px = (tx + 1) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 4;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px + 2,
            py - 10,
            44,
            11,
            13,
            6.5,
            1.26,
            1.25,
            0
          )
        );

        const s = new Sprite(
          resolveHardwareStationTexture(registry, 'roaster', machineTiers?.roaster ?? 1)
        );
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, farmOffsets.roaster);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
        roasterSprite = s;
      } else if (tile.prop === 'drying_rack') {
        const px = (tx + 1) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE + 4;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 14,
            52,
            10.5,
            14,
            7,
            1.28,
            1.32,
            0
          )
        );

        const base = new Sprite(getDryingRackVariantTexture(registry, 'empty', tx, ty));
        base.anchor.set(0.5, 1.0);
        base.scale.set(WORLD_SPRITE_SCALE);
        base.position.set(px, py);
        base.zIndex = computeSortZIndex(py, farmOffsets.drying_rack);
        entityLayer.addChild(base);
        staticEntitySprites.push(base);
        dryingRackSprite = base;

        const shedRoof = new Sprite(registry.drying_shed_roof);
        shedRoof.anchor.set(0.5, 1.0);
        shedRoof.scale.set(WORLD_SPRITE_SCALE);
        shedRoof.position.set(px, py);
        shedRoof.zIndex = py;
        shedRoof.visible = false;
        frontLayer.addChild(shedRoof);
        staticFrontSprites.push(shedRoof);
        dryingShedRoofSprite = shedRoof;

        const badge = new Sprite(registry.ready_badge);
        badge.anchor.set(0.5, 1.0);
        badge.scale.set(WORLD_SPRITE_SCALE);
        badge.position.set(px, py - 84);
        badge.visible = false;
        fxLayer.addChild(badge);
        readyBadgeSprite = badge;
      } else if (tile.prop === 'fence_v') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 2;
        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 4,
            12,
            4.8,
            8.5,
            4.2,
            1.24,
            1.2
          )
        );

        const fenceMask = computeCardinalMask(
          tx,
          ty,
          (nx, ny) => ny >= 0 && ny < rows && nx >= 0 && nx < cols && tiles[ny][nx].prop === 'fence_v'
        );
        const s = new Sprite(getConnectedFenceTexture(registry, fenceMask, tx, ty));
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'signpost') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 2;
        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
            px,
            py - 4,
            14,
            5,
            10,
            5,
            1.28,
            1.22,
            0
          )
        );

        const s = new Sprite(registry.signpost);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, farmOffsets.signpost);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'mailbox') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 4;
        staticShadowSprites.push(
          createDirectionalGroundShadow(shadowContainer, registry, px, py - 4, 12, 4.5, 8, 4, 1.24, 1.2, 0)
        );
        const s = new Sprite(registry.mailbox);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'bench') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 4;
        staticShadowSprites.push(
          createDirectionalGroundShadow(shadowContainer, registry, px, py - 5, 28, 7, 10, 5, 1.24, 1.2, 0)
        );
        const s = new Sprite(registry.bench);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'lamp_post') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 2;
        staticShadowSprites.push(
          createDirectionalGroundShadow(shadowContainer, registry, px, py - 4, 12, 4.5, 14, 7, 1.28, 1.24, 0)
        );
        const s = new Sprite(registry.lamp_post);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'planter') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 4;
        staticShadowSprites.push(
          createDirectionalGroundShadow(shadowContainer, registry, px, py - 5, 22, 6.5, 9, 4.5, 1.24, 1.2, 0)
        );
        const s = new Sprite(registry.planter);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'spyglass') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 4;
        staticShadowSprites.push(
          createDirectionalGroundShadow(shadowContainer, registry, px, py - 4, 13, 4.8, 10, 5, 1.24, 1.2, 0)
        );
        const s = new Sprite(registry.spyglass);
        s.anchor.set(0.5, 1.0);
        s.scale.set(WORLD_SPRITE_SCALE);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
      } else if (tile.prop === 'pine_tree') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 4;
        const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.075, salt: 19 });
        const sx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
        const sy = WORLD_SPRITE_SCALE * v.scaleFactor;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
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

        const trunk = new Sprite(getVariantTexture(registry, 'pine_tree_trunk', tx, ty, 29));
        trunk.anchor.set(0.5, 1.0);
        trunk.scale.set(sx, sy);
        trunk.position.set(px, py);
        trunk.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(trunk);
        staticEntitySprites.push(trunk);

        const canopy = new Sprite(getVariantTexture(registry, 'pine_tree_canopy', tx, ty, 29));
        canopy.anchor.set(0.5, 1.0);
        canopy.scale.set(sx, sy);
        canopy.position.set(px, py);
        canopy.zIndex = py;
        frontLayer.addChild(canopy);
        staticFrontSprites.push(canopy);
        treeCanopySways.push({
          sprite: canopy,
          baseSx: sx,
          baseSy: sy,
          phase: tx * 0.71 + ty * 1.13,
          amp: 0.015,
          worldX: px,
          worldY: py,
          springDisp: 0,
          springVel: 0,
          brushRadius: 42,
          brushCooldown: 0,
        });
      } else if (tile.prop === 'canopy_tree') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 4;
        const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.075, salt: 23 });
        const sx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
        const sy = WORLD_SPRITE_SCALE * v.scaleFactor;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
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

        const trunk = new Sprite(getVariantTexture(registry, 'canopy_tree_trunk', tx, ty, 37));
        trunk.anchor.set(0.5, 1.0);
        trunk.scale.set(sx, sy);
        trunk.position.set(px, py);
        trunk.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(trunk);
        staticEntitySprites.push(trunk);

        const canopy = new Sprite(getVariantTexture(registry, 'canopy_tree_canopy', tx, ty, 37));
        canopy.anchor.set(0.5, 1.0);
        canopy.scale.set(sx, sy);
        canopy.position.set(px, py);
        canopy.zIndex = py;
        frontLayer.addChild(canopy);
        staticFrontSprites.push(canopy);
        treeCanopySways.push({
          sprite: canopy,
          baseSx: sx,
          baseSy: sy,
          phase: tx * 0.93 + ty * 0.67,
          amp: 0.015,
          worldX: px,
          worldY: py,
          springDisp: 0,
          springVel: 0,
          brushRadius: 44,
          brushCooldown: 0,
        });
      } else if (tile.prop === 'bush') {
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 1) * TILE_SIZE - 6;
        const v = getTileVariation(tx, ty, { allowFlip: true, scaleSpread: 0.07, salt: 31 });
        const sx = WORLD_SPRITE_SCALE * v.scaleFactor * v.flipX;
        const sy = WORLD_SPRITE_SCALE * v.scaleFactor;

        staticShadowSprites.push(
          createDirectionalGroundShadow(
            shadowContainer,
            registry,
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

        const s = new Sprite(getVariantTexture(registry, 'bush', tx, ty, 43));
        s.anchor.set(0.5, 1.0);
        s.scale.set(sx, sy);
        s.position.set(px, py);
        s.zIndex = computeSortZIndex(py, 0);
        entityLayer.addChild(s);
        staticEntitySprites.push(s);
        bushSways.push({
          sprite: s,
          baseSx: sx,
          baseSy: sy,
          phase: tx * 1.09 + ty * 0.83,
          amp: 0.022,
          worldX: px,
          worldY: py,
          springDisp: 0,
          springVel: 0,
          brushRadius: 42,
          brushCooldown: 0,
        });
      }
    }
  }

  return {
    staticEntitySprites,
    staticFrontSprites,
    staticShadowSprites,
    treeCanopySways,
    bushSways,
    dryingRackSprite,
    roasterSprite,
    dryingShedRoofSprite,
    readyBadgeSprite,
    stationHandles,
  };
}
