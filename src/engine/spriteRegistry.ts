/**
 * Boot-Time Sprite Registry Orchestrator.
 * Invokes the six segregated category art compilers (`src/engine/art/categories/*`)
 * with one shared `SurfaceWashLibrary`, runs a non-fatal dev-console scale-budget
 * audit, exposes unified variant & 4-bit cardinal connected-texture lookups, and
 * explicitly disposes every GPU texture & wash on teardown.
 */

import { Renderer, Texture } from 'pixi.js';
import { tileHash } from './coords';
import { CharacterTextures, compileCharactersCategory } from './art/categories/characters';
import { FoliageTextures, compileFoliageCategory } from './art/categories/foliage';
import { FxTextures, compileFxCategory } from './art/categories/fx';
import { PropsTextures, DryingRackVisualState, compilePropsCategory } from './art/categories/props';
import { StructuresTextures, compileStructuresCategory } from './art/categories/structures';
import { TerrainTextures, compileTerrainCategory } from './art/categories/terrain';
import {
  SurfaceWashLibrary,
  createSurfaceWashLibrary,
  destroySurfaceWashLibrary,
} from './art/primitives';
import {
  CardinalDir,
  CardinalMask,
  InnerCornerDir,
  validateAllAssetSpecs,
} from './art/scaleBudget';

export type VariantSpriteBase =
  | 'soil_dry'
  | 'soil_wet'
  | 'boulder'
  | 'weed'
  | 'log'
  | 'bush'
  | 'stone_path'
  | 'terrace_wall'
  | 'storage_chest'
  | 'crop_stage_0'
  | 'crop_stage_1'
  | 'crop_stage_2'
  | 'crop_stage_3'
  | 'crop_bourbon_stage_3'
  | 'crop_geisha_stage_3'
  | 'pine_tree_trunk'
  | 'pine_tree_canopy'
  | 'canopy_tree_trunk'
  | 'canopy_tree_canopy';

export type SpriteRegistry = TerrainTextures &
  FoliageTextures &
  PropsTextures &
  StructuresTextures &
  CharacterTextures &
  FxTextures;

export type SpriteKey = keyof SpriteRegistry;

const REGISTRY_WASH_LIBS = new WeakMap<SpriteRegistry, SurfaceWashLibrary>();

/**
 * Selects a deterministic baked prop variant (auto-detecting 4-variant vs 3-variant sets)
 * from (tx, ty) tile coordinates with zero per-tile state bloat.
 */
export function getVariantTexture(
  registry: SpriteRegistry,
  baseKey: VariantSpriteBase,
  tx: number,
  ty: number,
  salt = 17
): Texture {
  const hasFourth = registry[`${baseKey}_3` as keyof SpriteRegistry] instanceof Texture;
  const count = hasFourth ? 4 : 3;
  const idx = tileHash(tx, ty, salt) % count;
  const variantKey = `${baseKey}_${idx}` as keyof SpriteRegistry;
  const candidate = registry[variantKey];
  if (candidate instanceof Texture) {
    return candidate;
  }
  return registry[baseKey];
}

/** Selects the 4-bit cardinal connected soil texture (`0..15`, N=1 E=2 S=4 W=8). */
export function getConnectedSoilTexture(
  registry: SpriteRegistry,
  wet: boolean,
  mask: CardinalMask
): Texture {
  const table = wet ? registry.soil_wet_masks : registry.soil_dry_masks;
  return table[mask & 15] ?? (wet ? registry.soil_wet : registry.soil_dry);
}

/** Selects the 4-bit cardinal connected stone path texture (`0..15`, N=1 E=2 S=4 W=8). */
export function getConnectedStonePathTexture(
  registry: SpriteRegistry,
  mask: CardinalMask
): Texture {
  return registry.stone_path_masks[mask & 15] ?? registry.stone_path;
}

/** Selects a seeded diagonal inner-corner cobblestone infill overlay (`ne` | `se` | `sw` | `nw`). */
export function getConnectedStonePathInnerCorner(
  registry: SpriteRegistry,
  corner: InnerCornerDir,
  tx: number,
  ty: number
): Texture {
  const list = registry.stone_path_inner_corner[corner];
  if (list && list.length > 0) {
    return list[tileHash(tx, ty, 41) % list.length];
  }
  return registry.stone_path;
}

/** Selects a deterministic 4-variant grass-overlap fringe for exposed stone-path or soil edges. */
export function getEdgeGrassSkirt(
  registry: SpriteRegistry,
  dir: CardinalDir,
  tx: number,
  ty: number,
  forStonePath = false
): Texture {
  const variants = forStonePath
    ? registry.edge_skirt_path_variants[dir]
    : registry.edge_skirt_grass_variants[dir];
  if (variants && variants.length > 0) {
    return variants[tileHash(tx, ty, forStonePath ? 53 : 47) % variants.length];
  }
  return forStonePath ? registry.edge_skirt_path[dir] : registry.edge_skirt_grass[dir];
}

/** Selects a 4-bit cardinal connected wooden fence texture (`0..15`) across 4 weathered variants. */
export function getConnectedFenceTexture(
  registry: SpriteRegistry,
  mask: CardinalMask,
  tx = 0,
  ty = 0
): Texture {
  const variants = registry.fence_mask_variants[mask & 15];
  if (variants && variants.length > 0) {
    return variants[tileHash(tx, ty, 23) % variants.length];
  }
  return registry.fence_masks[mask & 15] ?? registry.fence;
}

/** Selects a horizontally connected terrace wall texture (`0=iso, 1=E, 2=W, 3=E+W`) across 4 brick variants. */
export function getConnectedTerraceWallTexture(
  registry: SpriteRegistry,
  connE: boolean,
  connW: boolean,
  tx: number,
  ty: number
): Texture {
  const hMask = (connE ? 1 : 0) | (connW ? 2 : 0);
  const variants = registry.terrace_wall_variants[hMask];
  if (variants && variants.length > 0) {
    return variants[tileHash(tx, ty, 17) % variants.length];
  }
  return registry.terrace_wall_masks[hMask] ?? registry.terrace_wall;
}

/** Selects one of 4 weathered wood structural variants for standalone Drying Racks. */
export function getDryingRackVariantTexture(
  registry: SpriteRegistry,
  state: DryingRackVisualState,
  tx: number,
  ty: number
): Texture {
  const variants = registry.drying_rack_variants[state];
  if (variants && variants.length > 0) {
    return variants[tileHash(tx, ty, 61) % variants.length];
  }
  return registry.drying_rack_empty;
}

/**
 * Compiles all 6 art categories into a unified 2x HiDPI SpriteRegistry.
 * Logs non-fatal dev-console warnings if any asset drifts outside `scaleBudget.ts`.
 */
export function createSpriteRegistry(renderer: Renderer): SpriteRegistry {
  const violations = validateAllAssetSpecs();
  if (violations.length > 0 && typeof console !== 'undefined') {
    for (const v of violations) {
      console.warn(`[ScaleBudget] ${v.category}/${v.assetId}: ${v.reason}`);
    }
  }

  const washLib = createSurfaceWashLibrary();

  const terrain = compileTerrainCategory(renderer, washLib);
  const foliage = compileFoliageCategory(renderer, washLib);
  const props = compilePropsCategory(renderer, washLib);
  const structures = compileStructuresCategory(renderer, washLib);
  const characters = compileCharactersCategory(renderer);
  const fx = compileFxCategory(renderer);

  const registry: SpriteRegistry = {
    ...terrain,
    ...foliage,
    ...props,
    ...structures,
    ...characters,
    ...fx,
  };

  REGISTRY_WASH_LIBS.set(registry, washLib);
  return registry;
}

/** Recursively collects all unique PixiJS Texture instances from registry fields, arrays, and maps. */
function collectTextures(value: unknown, out: Set<Texture>): void {
  if (!value) return;
  if (value instanceof Texture) {
    out.add(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectTextures(item, out);
    return;
  }
  if (typeof value === 'object') {
    for (const entry of Object.values(value as Record<string, unknown>)) {
      collectTextures(entry, out);
    }
  }
}

/** Explicitly destroys every unique baked texture and shared surface wash to prevent VRAM leaks. */
export function destroySpriteRegistry(registry: SpriteRegistry | null | undefined): void {
  if (!registry) return;
  const washLib = REGISTRY_WASH_LIBS.get(registry);
  if (washLib) {
    destroySurfaceWashLibrary(washLib);
    REGISTRY_WASH_LIBS.delete(registry);
  }
  const seen = new Set<Texture>();
  collectTextures(registry, seen);
  for (const tex of seen) {
    if (!tex.destroyed && tex !== Texture.WHITE) {
      tex.destroy(true);
    }
  }
}
