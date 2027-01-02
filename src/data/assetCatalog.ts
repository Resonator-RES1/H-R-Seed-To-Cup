/**
 * Canonical Studio-Ready Headless Asset Catalog.
 * Organizes every world asset and modular character customization option into five
 * explicit gameplay domains (`machines`, `crops`, `environment`, `structures`, `characters`),
 * intentionally decoupled from `scaleBudget.ts` visual sizing categories.
 *
 * Zero imports of PixiJS, React, or DOM globals — safe for headless simulation,
 * unit tests, and external asset studio inspection tools.
 */

import { ASSET_SCALE_SPECS } from '../engine/art/scaleBudget';
import {
  HairStyleId,
  HatStyleId,
  OutfitStyleId,
  PackStyleId,
} from './characterAppearance';

export type AssetDomain =
  | 'machines'
  | 'crops'
  | 'environment'
  | 'structures'
  | 'characters';

export const ASSET_DOMAINS: readonly AssetDomain[] = [
  'machines',
  'crops',
  'environment',
  'structures',
  'characters',
] as const;

export type AssetRenderLayer =
  | 'backLayer'
  | 'terrainLayer'
  | 'entityLayer'
  | 'frontLayer'
  | 'fxLayer';

export type AssetConnectedMode =
  | 'none'
  | 'cardinal_4bit'
  | 'cardinal_8bit_inner'
  | 'horizontal_ew';

export type CharacterSocketCategory = 'hair' | 'hat' | 'outfit' | 'pack';

export interface CharacterPartOptionMeta {
  socketCategory: CharacterSocketCategory;
  styleId: HairStyleId | HatStyleId | OutfitStyleId | PackStyleId;
  sockets: readonly string[];
  colorChannel: 'hairColor' | 'hatColor' | 'outfitColor' | 'packColor';
}

export interface AssetCatalogEntry {
  id: string;
  label: string;
  domain: AssetDomain;
  /** References `ASSET_SCALE_SPECS` key (visual sizing budget stays independent of gameplay domain). */
  scaleBudgetKey: keyof typeof ASSET_SCALE_SPECS;
  tileFootprint: { w: number; h: number };
  variantCount: number;
  /** Canonical lookup key inside `SpriteRegistry` (or base key for modular character part sets). */
  artRecipeKey: string;
  renderLayer: AssetRenderLayer;
  connectedMode: AssetConnectedMode;
  sway?: boolean;
  characterPart?: CharacterPartOptionMeta;
}

export const ASSET_CATALOG: readonly AssetCatalogEntry[] = [
  // =========================================================================
  // 1. MACHINES — Tick/batch-driven interactive processing & storage units
  // =========================================================================
  {
    id: 'roaster',
    label: 'Drum Coffee Roaster',
    domain: 'machines',
    scaleBudgetKey: 'roaster',
    tileFootprint: { w: 2, h: 2 },
    variantCount: 1,
    artRecipeKey: 'roaster',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'drying_rack',
    label: 'Coffee Drying Rack',
    domain: 'machines',
    scaleBudgetKey: 'drying_rack',
    tileFootprint: { w: 2, h: 1 },
    variantCount: 4,
    artRecipeKey: 'drying_rack_empty',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'storage_chest',
    label: 'Cedar Storage Chest',
    domain: 'machines',
    scaleBudgetKey: 'storage_chest',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'storage_chest',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'shipping_crate',
    label: 'Cafe Shipping Crate',
    domain: 'machines',
    scaleBudgetKey: 'storage_chest',
    tileFootprint: { w: 2, h: 1 },
    variantCount: 1,
    artRecipeKey: 'shipping_crate',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },

  // =========================================================================
  // 2. CROPS — Daily soil/growth progression & harvestable botanical stages
  // =========================================================================
  {
    id: 'soil_dry',
    label: 'Dry Tilled Soil',
    domain: 'crops',
    scaleBudgetKey: 'soil_dry',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 16,
    artRecipeKey: 'soil_dry_masks',
    renderLayer: 'terrainLayer',
    connectedMode: 'cardinal_8bit_inner',
  },
  {
    id: 'soil_wet',
    label: 'Watered Organic Soil',
    domain: 'crops',
    scaleBudgetKey: 'soil_wet',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 16,
    artRecipeKey: 'soil_wet_overlay_masks',
    renderLayer: 'terrainLayer',
    connectedMode: 'cardinal_4bit',
  },
  {
    id: 'crop_stage_0',
    label: 'Planted Coffee Seeds',
    domain: 'crops',
    scaleBudgetKey: 'crop_stage_0',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'crop_stage_0',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'crop_stage_1',
    label: 'Coffee Sprout',
    domain: 'crops',
    scaleBudgetKey: 'crop_stage_1',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'crop_stage_1',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'crop_stage_2',
    label: 'Flowering Coffee Shrub',
    domain: 'crops',
    scaleBudgetKey: 'crop_stage_2',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'crop_stage_2',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'crop_stage_3',
    label: 'Ripe Typica Coffee Shrub',
    domain: 'crops',
    scaleBudgetKey: 'crop_stage_3',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'crop_stage_3',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    sway: true,
  },
  {
    id: 'crop_bourbon_stage_3',
    label: 'Ripe Bourbon Coffee Shrub',
    domain: 'crops',
    scaleBudgetKey: 'crop_stage_3',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'crop_bourbon_stage_3',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    sway: true,
  },
  {
    id: 'crop_geisha_stage_3',
    label: 'Ripe Geisha Coffee Shrub',
    domain: 'crops',
    scaleBudgetKey: 'crop_stage_3',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'crop_geisha_stage_3',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    sway: true,
  },

  // =========================================================================
  // 3. ENVIRONMENT — Natural foliage, clearing debris & highland landforms
  // =========================================================================
  {
    id: 'pine_tree_trunk',
    label: 'Highland Pine Trunk & Lower Bough',
    domain: 'environment',
    scaleBudgetKey: 'pine_tree',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'pine_tree_trunk',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'pine_tree_canopy',
    label: 'Highland Pine Upper Canopy',
    domain: 'environment',
    scaleBudgetKey: 'pine_tree',
    tileFootprint: { w: 2, h: 2 },
    variantCount: 4,
    artRecipeKey: 'pine_tree_canopy',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'canopy_tree_trunk',
    label: 'Broadleaf Shade Tree Trunk',
    domain: 'environment',
    scaleBudgetKey: 'canopy_tree',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'canopy_tree_trunk',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'canopy_tree_canopy',
    label: 'Broadleaf Shade Tree Canopy',
    domain: 'environment',
    scaleBudgetKey: 'canopy_tree',
    tileFootprint: { w: 2, h: 2 },
    variantCount: 4,
    artRecipeKey: 'canopy_tree_canopy',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'bush',
    label: 'Highland Meadow Bush',
    domain: 'environment',
    scaleBudgetKey: 'bush',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'bush',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'boulder',
    label: 'Mossy Field Boulder',
    domain: 'environment',
    scaleBudgetKey: 'boulder',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'boulder',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'weed',
    label: 'Borderless Wild Grass Clump',
    domain: 'environment',
    scaleBudgetKey: 'weed',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'weed',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    sway: true,
  },
  {
    id: 'log',
    label: 'Fallen Timber Log',
    domain: 'environment',
    scaleBudgetKey: 'log',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'log',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'terrace_wall',
    label: 'Retaining Highland Stone Wall',
    domain: 'environment',
    scaleBudgetKey: 'terrace_wall',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 4,
    artRecipeKey: 'terrace_wall_variants',
    renderLayer: 'backLayer',
    connectedMode: 'horizontal_ew',
  },
  {
    id: 'terrace_stairs',
    label: 'Timber Terrace Stairs',
    domain: 'environment',
    scaleBudgetKey: 'terrace_stairs',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'terrace_stairs',
    renderLayer: 'backLayer',
    connectedMode: 'none',
  },
  {
    id: 'bridge',
    label: 'Arched Stream Footbridge',
    domain: 'environment',
    scaleBudgetKey: 'bridge',
    tileFootprint: { w: 2, h: 1 },
    variantCount: 1,
    artRecipeKey: 'bridge',
    renderLayer: 'backLayer',
    connectedMode: 'none',
  },

  // =========================================================================
  // 4. STRUCTURES — Buildings, enclosures, paths & farm landmarks
  // =========================================================================
  {
    id: 'cabin',
    label: 'Roaster Cabin Base',
    domain: 'structures',
    scaleBudgetKey: 'cabin',
    tileFootprint: { w: 5, h: 3 },
    variantCount: 1,
    artRecipeKey: 'cabin',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'cabin_roof',
    label: 'Roaster Cabin Roof Eaves',
    domain: 'structures',
    scaleBudgetKey: 'cabin',
    tileFootprint: { w: 5, h: 3 },
    variantCount: 1,
    artRecipeKey: 'cabin_roof',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'drying_shed',
    label: 'Covered Drying Shed Base',
    domain: 'structures',
    scaleBudgetKey: 'drying_shed',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'drying_shed',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'drying_shed_roof',
    label: 'Covered Drying Shed Roof',
    domain: 'structures',
    scaleBudgetKey: 'drying_shed',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'drying_shed_roof',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'fence',
    label: 'Weathered Cedar Fence',
    domain: 'structures',
    scaleBudgetKey: 'fence',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 16,
    artRecipeKey: 'fence_mask_variants',
    renderLayer: 'entityLayer',
    connectedMode: 'cardinal_4bit',
  },
  {
    id: 'stone_path',
    label: 'Cobblestone Walkway',
    domain: 'structures',
    scaleBudgetKey: 'stone_path',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 16,
    artRecipeKey: 'stone_path_masks',
    renderLayer: 'terrainLayer',
    connectedMode: 'cardinal_8bit_inner',
  },
  {
    id: 'signpost',
    label: 'Highland Wooden Signpost',
    domain: 'structures',
    scaleBudgetKey: 'signpost',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'signpost',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'shipping_marker',
    label: 'Shipping Crate Marker',
    domain: 'structures',
    scaleBudgetKey: 'ready_badge',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'shipping_marker',
    renderLayer: 'fxLayer',
    connectedMode: 'none',
  },
  {
    id: 'market_stall',
    label: 'Local Market Stall Base',
    domain: 'structures',
    scaleBudgetKey: 'market_stall',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'market_stall_base',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'market_stall_awning',
    label: 'Local Market Stall Awning',
    domain: 'structures',
    scaleBudgetKey: 'market_stall',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'market_stall_awning',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'farm_supply_stall',
    label: 'Farm Supply Stall Base',
    domain: 'structures',
    scaleBudgetKey: 'farm_supply_stall',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'farm_supply_stall_base',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'farm_supply_stall_awning',
    label: 'Farm Supply Stall Awning',
    domain: 'structures',
    scaleBudgetKey: 'farm_supply_stall',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'farm_supply_stall_awning',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'reserved_lot',
    label: 'Reserved Coffee Stall Lot',
    domain: 'structures',
    scaleBudgetKey: 'reserved_lot',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'reserved_lot',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'bakery',
    label: 'Bramble Bakery Base',
    domain: 'structures',
    scaleBudgetKey: 'bakery',
    tileFootprint: { w: 4, h: 2 },
    variantCount: 1,
    artRecipeKey: 'bakery_base',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'bakery_roof',
    label: 'Bramble Bakery Roof',
    domain: 'structures',
    scaleBudgetKey: 'bakery',
    tileFootprint: { w: 4, h: 2 },
    variantCount: 1,
    artRecipeKey: 'bakery_roof',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'supply_shop',
    label: 'Supply Keeper Shop Base',
    domain: 'structures',
    scaleBudgetKey: 'supply_shop',
    tileFootprint: { w: 4, h: 2 },
    variantCount: 1,
    artRecipeKey: 'supply_shop_base',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'supply_shop_roof',
    label: 'Supply Keeper Shop Roof',
    domain: 'structures',
    scaleBudgetKey: 'supply_shop',
    tileFootprint: { w: 4, h: 2 },
    variantCount: 1,
    artRecipeKey: 'supply_shop_roof',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'cottage_sage',
    label: 'Sage-Roof Village Cottage Base',
    domain: 'structures',
    scaleBudgetKey: 'cottage_sage',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'cottage_sage_base',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'cottage_sage_roof',
    label: 'Sage-Roof Village Cottage Roof',
    domain: 'structures',
    scaleBudgetKey: 'cottage_sage',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'cottage_sage_roof',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'cottage_ochre',
    label: 'Ochre-Roof Village Cottage Base',
    domain: 'structures',
    scaleBudgetKey: 'cottage_ochre',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'cottage_ochre_base',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'cottage_ochre_roof',
    label: 'Ochre-Roof Village Cottage Roof',
    domain: 'structures',
    scaleBudgetKey: 'cottage_ochre',
    tileFootprint: { w: 3, h: 2 },
    variantCount: 1,
    artRecipeKey: 'cottage_ochre_roof',
    renderLayer: 'frontLayer',
    connectedMode: 'none',
  },
  {
    id: 'village_signpost',
    label: 'Village Trailhead Signpost',
    domain: 'structures',
    scaleBudgetKey: 'village_signpost',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'village_signpost',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'mailbox',
    label: 'Doorstep Delivery Mailbox',
    domain: 'structures',
    scaleBudgetKey: 'mailbox',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'mailbox',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'bench',
    label: 'Highland Plaza Bench',
    domain: 'structures',
    scaleBudgetKey: 'bench',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'bench',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'lamp_post',
    label: 'Wrought-Iron Streetlamp',
    domain: 'structures',
    scaleBudgetKey: 'lamp_post',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'lamp_post',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'fountain',
    label: 'Highland Stone Plaza Fountain',
    domain: 'structures',
    scaleBudgetKey: 'fountain',
    tileFootprint: { w: 2, h: 2 },
    variantCount: 1,
    artRecipeKey: 'fountain',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'planter',
    label: 'Cedar Plaza Planter',
    domain: 'structures',
    scaleBudgetKey: 'planter',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'planter',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'spyglass',
    label: 'Overlook Brass Spyglass',
    domain: 'structures',
    scaleBudgetKey: 'spyglass',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'spyglass',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },

  // =========================================================================
  // 5. CHARACTERS — Base mannequin, tool poses, village regulars & modular parts
  // =========================================================================
  {
    id: 'farmer',
    label: 'Farmer Character Rig',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'farmer_idle',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'regular_maren',
    label: 'Maren · Local Baker',
    domain: 'characters',
    scaleBudgetKey: 'village_regular',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'regulars',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'regular_rowan',
    label: 'Rowan · Highland Hiker',
    domain: 'characters',
    scaleBudgetKey: 'village_regular',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'regulars',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'regular_sora',
    label: 'Sora · Watercolor Artist',
    domain: 'characters',
    scaleBudgetKey: 'village_regular',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'regulars',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'regular_gideon',
    label: 'Gideon · Retired Roaster',
    domain: 'characters',
    scaleBudgetKey: 'village_regular',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'regulars',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'regular_tamsin',
    label: 'Tamsin · Supply Keeper',
    domain: 'characters',
    scaleBudgetKey: 'village_regular',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 1,
    artRecipeKey: 'regulars',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  {
    id: 'farmer_action',
    label: 'Farmer Tool Action Poses',
    domain: 'characters',
    scaleBudgetKey: 'farmer_action',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 2,
    artRecipeKey: 'farmer_water',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
  },
  // Modular Hair Styles (backHair + frontHair split)
  {
    id: 'char_hair_bob',
    label: 'Chestnut Bob Hair',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_front_hair_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'hair',
      styleId: 'bob',
      sockets: ['backHair', 'frontHair'],
      colorChannel: 'hairColor',
    },
  },
  {
    id: 'char_hair_twin_tails',
    label: 'Twin Tails Hair',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_back_hair_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'hair',
      styleId: 'twin_tails',
      sockets: ['backHair', 'frontHair'],
      colorChannel: 'hairColor',
    },
  },
  {
    id: 'char_hair_short_crop',
    label: 'Short Crop Hair',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_front_hair_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'hair',
      styleId: 'short_crop',
      sockets: ['backHair', 'frontHair'],
      colorChannel: 'hairColor',
    },
  },
  // Modular Hat Styles
  {
    id: 'char_hat_beanie',
    label: 'Knit Pom-Pom Beanie',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_hat_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'hat',
      styleId: 'beanie',
      sockets: ['hat'],
      colorChannel: 'hatColor',
    },
  },
  {
    id: 'char_hat_sun_hat',
    label: 'Woven Field Sun Hat',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_hat_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'hat',
      styleId: 'sun_hat',
      sockets: ['hat'],
      colorChannel: 'hatColor',
    },
  },
  {
    id: 'char_hat_none',
    label: 'No Hat',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_hat_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'hat',
      styleId: 'none',
      sockets: ['hat'],
      colorChannel: 'hatColor',
    },
  },
  // Modular Outfit Styles
  {
    id: 'char_outfit_roaster_apron',
    label: 'Roaster Barista Apron',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_torso_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'outfit',
      styleId: 'roaster_apron',
      sockets: ['body'],
      colorChannel: 'outfitColor',
    },
  },
  {
    id: 'char_outfit_work_vest',
    label: 'Highland Work Vest',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_torso_down',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'outfit',
      styleId: 'work_vest',
      sockets: ['body'],
      colorChannel: 'outfitColor',
    },
  },
  // Modular Pack Styles
  {
    id: 'char_pack_leather_pack',
    label: 'Field Leather Backpack',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_pack_up',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'pack',
      styleId: 'leather_pack',
      sockets: ['pack'],
      colorChannel: 'packColor',
    },
  },
  {
    id: 'char_pack_none',
    label: 'No Backpack',
    domain: 'characters',
    scaleBudgetKey: 'farmer',
    tileFootprint: { w: 1, h: 1 },
    variantCount: 3,
    artRecipeKey: 'farmer_part_pack_up',
    renderLayer: 'entityLayer',
    connectedMode: 'none',
    characterPart: {
      socketCategory: 'pack',
      styleId: 'none',
      sockets: ['pack'],
      colorChannel: 'packColor',
    },
  },
] as const;

export const ASSET_CATALOG_BY_ID: Readonly<Record<string, AssetCatalogEntry>> = Object.freeze(
  ASSET_CATALOG.reduce<Record<string, AssetCatalogEntry>>((acc, entry) => {
    acc[entry.id] = entry;
    return acc;
  }, {})
);

/** Returns all catalog assets belonging to a canonical gameplay domain. */
export function getAssetsByDomain(domain: AssetDomain): AssetCatalogEntry[] {
  return ASSET_CATALOG.filter((entry) => entry.domain === domain);
}

/** Looks up a catalog asset entry by canonical id. */
export function getAssetCatalogEntry(id: string): AssetCatalogEntry | undefined {
  return ASSET_CATALOG_BY_ID[id];
}

/** Returns modular character customization catalog entries, optionally filtered by socket category. */
export function getCharacterPartEntries(
  socketCategory?: CharacterSocketCategory
): AssetCatalogEntry[] {
  return ASSET_CATALOG.filter(
    (entry) =>
      entry.domain === 'characters' &&
      entry.characterPart !== undefined &&
      (socketCategory === undefined || entry.characterPart.socketCategory === socketCategory)
  );
}

/** Summarizes asset counts and ids grouped by the 5 canonical gameplay domains. */
export function listDomainSummary(): Record<AssetDomain, { count: number; assetIds: string[] }> {
  const summary = {} as Record<AssetDomain, { count: number; assetIds: string[] }>;
  for (const domain of ASSET_DOMAINS) {
    const items = getAssetsByDomain(domain);
    summary[domain] = {
      count: items.length,
      assetIds: items.map((i) => i.id),
    };
  }
  return summary;
}
