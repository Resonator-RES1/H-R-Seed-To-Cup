/**
 * Static Map Structure & Prop Sprite Builder (PixiJS v8).
 * Builds Layer 3 (`entityLayer`), Layer 4 (`frontLayer` overhead eaves/awnings/canopies),
 * and two-part directional shadows in Layer 2 (`shadowContainer`) for any `WorldMapConfig`
 * (`hillside_farm` or `highland_town`).
 */

import { Container, Sprite } from 'pixi.js';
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
  fxLayer: Container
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

  const cols = map.cols;
  const rows = map.rows;
  const farmOffsets = getMapLandmarks(ACTIVE_MAP).buildingSortOffsets;

  // 1. Render Highland Village multi-tile buildings directly from declarative `map.buildings`
  //    (avoids propOverride collisions like `bakery_window` and honors exact `sortTileOffset`).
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
  ]);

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

  // 2. Render tile-anchored props (Farm landmarks, Village street props, Fences, Trees, Bushes)
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const tile = tiles[ty][tx];
      if (tile.prop === 'none' || !tile.propAnchor) continue;
      if (map.id === 'highland_town' && handledBuildingProps.has(tile.prop)) continue;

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

        const s = new Sprite(registry.roaster);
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
  };
}
