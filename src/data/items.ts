import {
  CoffeeGrade,
  FreshnessCategory,
  SensoryProfile,
  gradeToLegacyQuality,
  isCoffeeGrade,
  resolveCoffeeGrade,
} from '../sim/freshness';
import {
  FarmUpgrades,
  ProcessingMethod,
  RoastProfile,
  RoastQuality,
  RoastedStock,
  VarietalId,
} from '../engine/worldConfig';

export type ToolItemId =
  | 'tool_pickaxe'
  | 'tool_hoe'
  | 'tool_watering_can'
  | 'tool_basket'
  | 'tool_shears';

export type CoreToolKind = 'pickaxe' | 'hoe' | 'watering_can' | 'harvest_basket' | 'shears';

export type ItemId =
  | ToolItemId
  | 'arabica_cherries'
  | 'bourbon_cherries'
  | 'geisha_cherries'
  | 'pulped_arabica'
  | 'pulped_bourbon'
  | 'pulped_geisha'
  | 'washed_arabica'
  | 'washed_bourbon'
  | 'washed_geisha'
  | 'fermented_arabica'
  | 'fermented_bourbon'
  | 'fermented_geisha'
  | 'parchment_arabica'
  | 'parchment_bourbon'
  | 'parchment_geisha'
  | 'green_beans'
  | 'bourbon_green_beans'
  | 'geisha_green_beans'
  | 'roast_light'
  | 'roast_medium'
  | 'roast_dark'
  | 'bourbon_roast_light'
  | 'bourbon_roast_medium'
  | 'bourbon_roast_dark'
  | 'geisha_roast_light'
  | 'geisha_roast_medium'
  | 'geisha_roast_dark'
  | 'house_blend'
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'highland_ore'
  | 'arabica_seeds'
  | 'bourbon_seeds'
  | 'geisha_seeds'
  | 'cutting_arabica'
  | 'cutting_bourbon'
  | 'cutting_geisha'
  | 'storage_chest'
  | 'extra_drying_rack'
  | 'stone_path'
  | 'highland_inga_sapling';

export type ItemCategory = 'tool' | 'coffee' | 'material' | 'seed' | 'placeable';
export type ItemUnit = 'kg' | 'count';
export type PlacedObjectKind =
  | 'storage_chest'
  | 'extra_drying_rack'
  | 'stone_path'
  | 'highland_inga';

export interface PlaceableSpec {
  kind: PlacedObjectKind;
  width: 1 | 2;
  height: 1;
  walkable: boolean;
  layer: 'entity' | 'terrain';
}

export interface ItemDefinition {
  id: ItemId;
  itemNo: string;
  name: string;
  shortName: string;
  subtitle: string;
  category: ItemCategory;
  unit: ItemUnit;
  maxStack: number;
  description: string;
  usageHint: string;
  sellValue: number;
  energyCost?: number;
  toolKind?: CoreToolKind;
  roastProfile?: RoastProfile;
  varietal?: VarietalId;
  placeable?: PlaceableSpec;
}

export interface BlendComponentSpec {
  varietal: VarietalId;
  process: ProcessingMethod;
  ratio: number;
}

export interface ItemStackMeta {
  quality?: RoastQuality;
  grade?: CoffeeGrade;
  ageDays?: number;
  caskDays?: number;
  evenlyDried?: boolean;
  processMethod?: ProcessingMethod;
  barrelAged?: boolean;
  exoticMicroLot?: boolean;
  overFermented?: boolean;
  hermeticSealed?: boolean;
  vacuumLocked?: boolean;
  blendId?: string;
  customBlendName?: string;
  sensory?: SensoryProfile;
  tastingNotes?: string[];
  blendComponents?: BlendComponentSpec[];
}

export interface ItemStack extends ItemStackMeta {
  itemId: ItemId;
  qty: number;
}

export type InventorySlot = ItemStack | null;

export interface CraftingRecipe {
  id: 'storage_chest' | 'extra_drying_rack' | 'stone_path';
  outputItemId: ItemId;
  outputQty: number;
  name: string;
  subtitle: string;
  ingredients: Array<{ itemId: ItemId; qty: number }>;
}

export const CORE_TOOL_ITEM_IDS: readonly ToolItemId[] = [
  'tool_pickaxe',
  'tool_hoe',
  'tool_watering_can',
  'tool_basket',
  'tool_shears',
] as const;

export const ITEM_REGISTRY: Record<ItemId, ItemDefinition> = {
  tool_pickaxe: {
    id: 'tool_pickaxe',
    itemNo: '00a',
    name: 'Field Pickaxe',
    shortName: 'Pickaxe',
    subtitle: 'Farm Tool · -4 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Forged iron highland pickaxe balanced for breaking mossy granite boulders.',
    usageHint: 'Strike boulders to clear planting plots and gather +2 Field Stone.',
    sellValue: 0,
    energyCost: 4,
    toolKind: 'pickaxe',
  },
  tool_hoe: {
    id: 'tool_hoe',
    itemNo: '00b',
    name: 'Garden Hoe',
    shortName: 'Hoe',
    subtitle: 'Farm Tool · -3 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Broad-blade cedar-handled hoe for turning open hillside turf into coffee beds.',
    usageHint: 'Till clear meadow soil before planting Arabica, Bourbon, or Geisha seeds.',
    sellValue: 0,
    energyCost: 3,
    toolKind: 'hoe',
  },
  tool_watering_can: {
    id: 'tool_watering_can',
    itemNo: '00c',
    name: 'Watering Can',
    shortName: 'Water Can',
    subtitle: 'Farm Tool · -2 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Spouted homestead watering can; refills freely along the western stream.',
    usageHint: 'Water tilled beds daily so saplings grow. Upgrade to Copper for 1×3 rows.',
    sellValue: 0,
    energyCost: 2,
    toolKind: 'watering_can',
  },
  tool_basket: {
    id: 'tool_basket',
    itemNo: '00d',
    name: 'Harvest Basket',
    shortName: 'Basket',
    subtitle: 'Farm Tool · 0 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Hand-woven willow picking basket lined to bruise-free cradle ripe coffee cherries.',
    usageHint: 'Pick ripe Stage 3 coffee bushes (+2 kg cherries); bushes regrow perennially.',
    sellValue: 0,
    energyCost: 0,
    toolKind: 'harvest_basket',
  },
  tool_shears: {
    id: 'tool_shears',
    itemNo: '00e',
    name: 'Pruning Shears',
    shortName: 'Shears',
    subtitle: 'Farm Tool · -3 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Sharp orchard clippers built for trimming wild weeds and chopping fallen logs.',
    usageHint: 'Clear weeds (+2 Fiber) and fallen timber (+4 Wood) to open planting space.',
    sellValue: 0,
    energyCost: 3,
    toolKind: 'shears',
  },
  arabica_cherries: {
    id: 'arabica_cherries',
    itemNo: '01',
    name: 'Arabica Cherries',
    shortName: 'Arabica',
    subtitle: 'Fresh Harvest',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Sweet ruby highland cherries freshly picked from Arabica bushes.',
    usageHint: 'Load onto a Drying Rack to cure into Green Beans.',
    sellValue: 18,
    varietal: 'arabica',
  },
  bourbon_cherries: {
    id: 'bourbon_cherries',
    itemNo: '02',
    name: 'Yellow Bourbon Cherries',
    shortName: 'Bourbon',
    subtitle: 'Specialty Harvest',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Honeyed golden coffee cherries prized by specialty city roasters.',
    usageHint: 'Cure on a Drying Rack for 1.6× higher café contract payouts.',
    sellValue: 28,
    varietal: 'bourbon',
  },
  geisha_cherries: {
    id: 'geisha_cherries',
    itemNo: '03',
    name: 'Geisha Cherries',
    shortName: 'Geisha',
    subtitle: 'Ultra-Premium Harvest',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Rare pale-blush pearl cherries bursting with bergamot and jasmine.',
    usageHint: 'Cure on a Drying Rack for 2.2× ultra-premium café payouts.',
    sellValue: 40,
    varietal: 'geisha',
  },
  green_beans: {
    id: 'green_beans',
    itemNo: '04',
    name: 'Arabica Green Beans',
    shortName: 'Green Beans',
    subtitle: 'Sun-Cured',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Sun-dried parchment coffee beans ready for the Drum Roaster.',
    usageHint: 'Roast at the Drum Roaster (2 kg minimum) to Light, Medium, or Dark.',
    sellValue: 24,
    varietal: 'arabica',
  },
  bourbon_green_beans: {
    id: 'bourbon_green_beans',
    itemNo: '05',
    name: 'Bourbon Green Beans',
    shortName: 'Bourbon Green',
    subtitle: 'Specialty Sun-Cured',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Golden cured Yellow Bourbon beans bursting with caramel aroma.',
    usageHint: 'Roast at the Drum Roaster for premium specialty café orders.',
    sellValue: 38,
    varietal: 'bourbon',
  },
  geisha_green_beans: {
    id: 'geisha_green_beans',
    itemNo: '06',
    name: 'Geisha Green Beans',
    shortName: 'Geisha Green',
    subtitle: 'Pearl Sun-Cured',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Delicate pearl-washed Highland Geisha parchment beans.',
    usageHint: 'Roast in the Drum Roaster sweet-spot for massive Tier 2+ payouts.',
    sellValue: 54,
    varietal: 'geisha',
  },
  roast_light: {
    id: 'roast_light',
    itemNo: '07',
    name: 'Light Roast Coffee',
    shortName: 'Light Roast',
    subtitle: 'Arabica · Floral & Bright',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Bright citrus and jasmine notes roasted to first crack.',
    usageHint: 'Brew at Cabin (+45 Energy & +25% Speed) or deliver to City Cafés.',
    sellValue: 35,
    roastProfile: 'light',
    varietal: 'arabica',
  },
  roast_medium: {
    id: 'roast_medium',
    itemNo: '08',
    name: 'Medium Roast Coffee',
    shortName: 'Medium Roast',
    subtitle: 'Arabica · Balanced & Sweet',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Toasted hazelnut and brown sugar sweetness with velvety body.',
    usageHint: 'Brew at Cabin (+45 Energy & +25% Speed) or deliver to City Cafés.',
    sellValue: 40,
    roastProfile: 'medium',
    varietal: 'arabica',
  },
  roast_dark: {
    id: 'roast_dark',
    itemNo: '09',
    name: 'Dark Roast Coffee',
    shortName: 'Dark Roast',
    subtitle: 'Arabica · Rich & Smoky',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Deep bittersweet cocoa finish built for espresso bars.',
    usageHint: 'Brew at Cabin (+45 Energy & +25% Speed) or deliver to City Cafés.',
    sellValue: 45,
    roastProfile: 'dark',
    varietal: 'arabica',
  },
  bourbon_roast_light: {
    id: 'bourbon_roast_light',
    itemNo: '10',
    name: 'Bourbon Light Roast',
    shortName: 'Bourbon L',
    subtitle: 'Yellow Bourbon · Apricot',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Delicate stone-fruit and honey aroma from single-estate Bourbon.',
    usageHint: 'Fulfills Bourbon orders (1.6×) or adds +40% bonus on standard orders.',
    sellValue: 56,
    roastProfile: 'light',
    varietal: 'bourbon',
  },
  bourbon_roast_medium: {
    id: 'bourbon_roast_medium',
    itemNo: '11',
    name: 'Bourbon Medium Roast',
    shortName: 'Bourbon M',
    subtitle: 'Yellow Bourbon · Caramel',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Silky milk-chocolate and golden caramel roast of rare clarity.',
    usageHint: 'Brew at Cabin or deliver to City Cafés for specialty bonuses.',
    sellValue: 64,
    roastProfile: 'medium',
    varietal: 'bourbon',
  },
  bourbon_roast_dark: {
    id: 'bourbon_roast_dark',
    itemNo: '12',
    name: 'Bourbon Dark Roast',
    shortName: 'Bourbon D',
    subtitle: 'Yellow Bourbon · Molasses',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Opulent dark-chocolate espresso roast with syrupy crema.',
    usageHint: 'Brew at Cabin or deliver to City Cafés for specialty bonuses.',
    sellValue: 72,
    roastProfile: 'dark',
    varietal: 'bourbon',
  },
  geisha_roast_light: {
    id: 'geisha_roast_light',
    itemNo: '13',
    name: 'Geisha Light Roast',
    shortName: 'Geisha L',
    subtitle: 'Highland Geisha · Jasmine Tea',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Luminous bergamot, white peach, and floral perfume prized by master baristas.',
    usageHint: 'Fulfills Geisha contracts (2.2×) for massive coins & Reputation.',
    sellValue: 77,
    roastProfile: 'light',
    varietal: 'geisha',
  },
  geisha_roast_medium: {
    id: 'geisha_roast_medium',
    itemNo: '14',
    name: 'Geisha Medium Roast',
    shortName: 'Geisha M',
    subtitle: 'Highland Geisha · Honey Blossom',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Velvety mandarin honey and toasted almond clarity.',
    usageHint: 'Fulfills Geisha contracts (2.2×) for massive coins & Reputation.',
    sellValue: 88,
    roastProfile: 'medium',
    varietal: 'geisha',
  },
  geisha_roast_dark: {
    id: 'geisha_roast_dark',
    itemNo: '15',
    name: 'Geisha Dark Roast',
    shortName: 'Geisha D',
    subtitle: 'Highland Geisha · Velvety Cocoa',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Lush dark cherry and silky cacao finish from ultra-rare beans.',
    usageHint: 'Fulfills Geisha contracts (2.2×) for massive coins & Reputation.',
    sellValue: 99,
    roastProfile: 'dark',
    varietal: 'geisha',
  },
  house_blend: {
    id: 'house_blend',
    itemNo: '15b',
    name: 'Highland House Blend',
    shortName: 'House Blend',
    subtitle: 'Signature Artisanal Blend',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description:
      'Balanced signature blend marrying bright highland acidity with caramelized sweetness.',
    usageHint: 'Craft from any 2 kg Roasted Coffee · Sora’s favorite village delivery!',
    sellValue: 54,
    roastProfile: 'medium',
    varietal: 'arabica',
  },
  wood: {
    id: 'wood',
    itemNo: '16',
    name: 'Highland Timber',
    shortName: 'Wood',
    subtitle: 'Crafting Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Seasoned cedar logs gathered by clearing fallen timber with Shears.',
    usageHint: 'Craft Storage Chests (12 Wood) and Extra Drying Racks (10 Wood).',
    sellValue: 5,
  },
  stone: {
    id: 'stone',
    itemNo: '17',
    name: 'Field Stone',
    shortName: 'Stone',
    subtitle: 'Crafting Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Sturdy mossy granite chipped from clearing hillside boulders.',
    usageHint: 'Craft Extra Drying Racks (6 Stone) and Stone Paths (4 Stone).',
    sellValue: 6,
  },
  fiber: {
    id: 'fiber',
    itemNo: '18',
    name: 'Wild Grass Fiber',
    shortName: 'Fiber',
    subtitle: 'Foraged Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Pliable meadow reeds bundled while trimming overgrown weeds.',
    usageHint: 'Useful natural farm resource kept neatly stacked in your pack.',
    sellValue: 3,
  },
  arabica_seeds: {
    id: 'arabica_seeds',
    itemNo: '19',
    name: 'Arabica Seeds',
    shortName: 'Arabica',
    subtitle: 'Coffee Seed Packet',
    category: 'seed',
    unit: 'count',
    maxStack: 99,
    description: 'Starter highland coffee saplings; 6 watered days to red cherries.',
    usageHint: 'Select Tool 5 (Seeds) and click tilled soil to plant.',
    sellValue: 5,
    varietal: 'arabica',
  },
  bourbon_seeds: {
    id: 'bourbon_seeds',
    itemNo: '20',
    name: 'Yellow Bourbon Seeds',
    shortName: '★ Bourbon',
    subtitle: 'Specialty Seed Packet',
    category: 'seed',
    unit: 'count',
    maxStack: 99,
    description: 'Rare golden varietal; 9 watered days to 1.6× value cherries.',
    usageHint: 'Press Q to toggle Seed Tool to Bourbon, then click tilled soil.',
    sellValue: 9,
    varietal: 'bourbon',
  },
  geisha_seeds: {
    id: 'geisha_seeds',
    itemNo: '21',
    name: 'Geisha Seeds',
    shortName: '✦ Geisha',
    subtitle: 'Tier 2 Ultra-Premium Seeds',
    category: 'seed',
    unit: 'count',
    maxStack: 99,
    description: 'Ultra-premium high-altitude varietal; 12 watered days (5d regrow) to 2.2× pearl cherries.',
    usageHint: 'Press Q to switch Seed Tool to Geisha, then plant on tilled soil.',
    sellValue: 15,
    varietal: 'geisha',
  },
  storage_chest: {
    id: 'storage_chest',
    itemNo: '22',
    name: 'Storage Chest',
    shortName: 'Chest',
    subtitle: 'Placeable · 1×1 Tile',
    category: 'placeable',
    unit: 'count',
    maxStack: 20,
    description: 'Hand-built cedar storage trunk holding 16 extra inventory stacks.',
    usageHint: 'Click to enter Placement Mode, then place on open farm ground.',
    sellValue: 30,
    placeable: {
      kind: 'storage_chest',
      width: 1,
      height: 1,
      walkable: false,
      layer: 'entity',
    },
  },
  extra_drying_rack: {
    id: 'extra_drying_rack',
    itemNo: '23',
    name: 'Extra Drying Rack',
    shortName: 'Drying Rack',
    subtitle: 'Placeable · 2×1 Tiles',
    category: 'placeable',
    unit: 'count',
    maxStack: 10,
    description: 'Additional 2×1 sun-drying table with independent curing timer.',
    usageHint: 'Click to enter Placement Mode and expand your sun-drying capacity.',
    sellValue: 45,
    placeable: {
      kind: 'extra_drying_rack',
      width: 2,
      height: 1,
      walkable: false,
      layer: 'entity',
    },
  },
  stone_path: {
    id: 'stone_path',
    itemNo: '24',
    name: 'Stone Path',
    shortName: 'Stone Path',
    subtitle: 'Placeable · 1×1 Walkable',
    category: 'placeable',
    unit: 'count',
    maxStack: 99,
    description: 'Hand-laid mossy highland flagstones for custom farm walkways.',
    usageHint: 'Click to enter Placement Mode; place multiple walkable tiles.',
    sellValue: 4,
    placeable: {
      kind: 'stone_path',
      width: 1,
      height: 1,
      walkable: true,
      layer: 'terrain',
    },
  },
  highland_inga_sapling: {
    id: 'highland_inga_sapling',
    itemNo: '25',
    name: 'Highland Inga Sapling',
    shortName: 'Inga Sapling',
    subtitle: 'Agroforestry · 4d to Mature 3×3 Shade',
    category: 'placeable',
    unit: 'count',
    maxStack: 20,
    description:
      'Nitrogen-fixing highland shade tree. Matures over 4 days to cast a 3×3 dappled shade canopy over surrounding coffee rows.',
    usageHint: 'Equip and plant on open exterior farm or terrace soil away from building pads.',
    sellValue: 40,
    placeable: {
      kind: 'highland_inga',
      width: 1,
      height: 1,
      walkable: false,
      layer: 'entity',
    },
  },
  highland_ore: {
    id: 'highland_ore',
    itemNo: '26',
    name: 'Highland Ore',
    shortName: 'Ore',
    subtitle: 'Forging Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Copper- and iron-rich mineral ore chipped from highland boulders or stocked by Rowan.',
    usageHint: 'Used at Rowan’s Farm Supply to forge T2 & T3 hand tools, Wet Mill machines, and Drum Roasters.',
    sellValue: 22,
  },
  pulped_arabica: {
    id: 'pulped_arabica',
    itemNo: '27a',
    name: 'Pulped Arabica Beans',
    shortName: 'Pulped Arabica',
    subtitle: 'Sticky Mucilage · Honey / Washed',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Depulped Arabica beans coated in sweet sticky mucilage.',
    usageHint: 'Dry on a Drying Bed for Honey Process (2-3d), or load into a Wash Tank for Washed Process.',
    sellValue: 20,
    varietal: 'arabica',
  },
  pulped_bourbon: {
    id: 'pulped_bourbon',
    itemNo: '27b',
    name: 'Pulped Bourbon Beans',
    shortName: 'Pulped Bourbon',
    subtitle: 'Sticky Mucilage · Honey / Washed',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Golden depulped Yellow Bourbon beans glistening with honeyed mucilage.',
    usageHint: 'Dry on a Drying Bed for Honey Process, or wash in the Wash Tank for Washed clarity.',
    sellValue: 30,
    varietal: 'bourbon',
  },
  pulped_geisha: {
    id: 'pulped_geisha',
    itemNo: '27c',
    name: 'Pulped Geisha Beans',
    shortName: 'Pulped Geisha',
    subtitle: 'Sticky Mucilage · Honey / Washed',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Aromatic depulped Highland Geisha beans ready for Honey drying or Washed fermentation.',
    usageHint: 'Dry directly for Honey Process or ferment in the Wash Tank for floral Washed Geisha.',
    sellValue: 44,
    varietal: 'geisha',
  },
  washed_arabica: {
    id: 'washed_arabica',
    itemNo: '28a',
    name: 'Washed Arabica Parchment',
    shortName: 'Washed Arabica',
    subtitle: 'Clean Wet Parchment',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Freshly fermented and rinsed Arabica parchment ready for crisp 2-day sun drying.',
    usageHint: 'Load onto a Drying Bed (2d) to finish curing into Dried Parchment.',
    sellValue: 22,
    varietal: 'arabica',
  },
  washed_bourbon: {
    id: 'washed_bourbon',
    itemNo: '28b',
    name: 'Washed Bourbon Parchment',
    shortName: 'Washed Bourbon',
    subtitle: 'Clean Wet Parchment',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Cleanly fermented Yellow Bourbon parchment gleaming after a cold highland rinse.',
    usageHint: 'Dry on a Drying Bed (2d) before hulling into Washed Green Beans.',
    sellValue: 34,
    varietal: 'bourbon',
  },
  washed_geisha: {
    id: 'washed_geisha',
    itemNo: '28c',
    name: 'Washed Geisha Parchment',
    shortName: 'Washed Geisha',
    subtitle: 'Clean Wet Parchment',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Delicate rinsed Highland Geisha parchment prized for jasmine-tea clarity.',
    usageHint: 'Dry on a Drying Bed (2d), then hull into Washed Geisha Green Beans.',
    sellValue: 48,
    varietal: 'geisha',
  },
  fermented_arabica: {
    id: 'fermented_arabica',
    itemNo: '29a',
    name: 'Anaerobic Arabica Lot',
    shortName: 'Anaer. Arabica',
    subtitle: 'Sealed-Tank Fermented',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Oxygen-free fermented Arabica cherries bursting with winey spiced aromatics.',
    usageHint: 'Dry on a Drying Bed (2d), then hull into Anaerobic Green Beans.',
    sellValue: 26,
    varietal: 'arabica',
  },
  fermented_bourbon: {
    id: 'fermented_bourbon',
    itemNo: '29b',
    name: 'Anaerobic Bourbon Lot',
    shortName: 'Anaer. Bourbon',
    subtitle: 'Sealed-Tank Fermented',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Rich pressurized Yellow Bourbon lot infused with tropical fruit esters.',
    usageHint: 'Dry on a Drying Bed (2d), then hull into Anaerobic Bourbon Green Beans.',
    sellValue: 40,
    varietal: 'bourbon',
  },
  fermented_geisha: {
    id: 'fermented_geisha',
    itemNo: '29c',
    name: 'Anaerobic Geisha Lot',
    shortName: 'Anaer. Geisha',
    subtitle: 'Sealed-Tank Fermented',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Rare sealed-tank Highland Geisha lot radiating exotic tropical perfume.',
    usageHint: 'Dry on a Drying Bed (2d), then hull into Anaerobic Geisha Green Beans.',
    sellValue: 58,
    varietal: 'geisha',
  },
  parchment_arabica: {
    id: 'parchment_arabica',
    itemNo: '30a',
    name: 'Dried Arabica Parchment',
    shortName: 'Arabica Parch.',
    subtitle: 'Ready for Parchment Huller',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Crisp sun-dried parchment shells protecting cured Arabica green seeds inside.',
    usageHint: 'Run through the Wet Mill Parchment Huller to release finished Green Beans.',
    sellValue: 23,
    varietal: 'arabica',
  },
  parchment_bourbon: {
    id: 'parchment_bourbon',
    itemNo: '30b',
    name: 'Dried Bourbon Parchment',
    shortName: 'Bourbon Parch.',
    subtitle: 'Ready for Parchment Huller',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Golden sun-dried Yellow Bourbon parchment ready for gentle hulling.',
    usageHint: 'Run through the Wet Mill Parchment Huller to release Bourbon Green Beans.',
    sellValue: 36,
    varietal: 'bourbon',
  },
  parchment_geisha: {
    id: 'parchment_geisha',
    itemNo: '30c',
    name: 'Dried Geisha Parchment',
    shortName: 'Geisha Parch.',
    subtitle: 'Ready for Parchment Huller',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Silky dried Highland Geisha parchment ready for the Brass Huller Mill.',
    usageHint: 'Run through the Wet Mill Parchment Huller to release Geisha Green Beans.',
    sellValue: 52,
    varietal: 'geisha',
  },
  cutting_arabica: {
    id: 'cutting_arabica',
    itemNo: '31a',
    name: 'Arabica Cutting',
    shortName: 'Arabica Cut.',
    subtitle: 'Propagation · Plants at Stage 1',
    category: 'seed',
    unit: 'count',
    maxStack: 20,
    description: 'Rooted grafting cutting snipped from a mature Arabica bush with T3 Grafting Shears.',
    usageHint: 'Plant on tilled soil to start immediately as a Stage 1 sapling.',
    sellValue: 18,
    varietal: 'arabica',
  },
  cutting_bourbon: {
    id: 'cutting_bourbon',
    itemNo: '31b',
    name: 'Bourbon Cutting',
    shortName: 'Bourbon Cut.',
    subtitle: 'Propagation · Plants at Stage 1',
    category: 'seed',
    unit: 'count',
    maxStack: 20,
    description: 'Healthy Yellow Bourbon propagation cutting ready to establish quickly.',
    usageHint: 'Plant on tilled soil to start immediately as a Stage 1 sapling.',
    sellValue: 28,
    varietal: 'bourbon',
  },
  cutting_geisha: {
    id: 'cutting_geisha',
    itemNo: '31c',
    name: 'Geisha Cutting',
    shortName: 'Geisha Cut.',
    subtitle: 'Propagation · Plants at Stage 1',
    category: 'seed',
    unit: 'count',
    maxStack: 20,
    description: 'Prized Highland Geisha propagation cutting taken from an established mother bush.',
    usageHint: 'Plant on tilled soil to start immediately as a Stage 1 sapling.',
    sellValue: 45,
    varietal: 'geisha',
  },
};

export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: 'storage_chest',
    outputItemId: 'storage_chest',
    outputQty: 1,
    name: 'Storage Chest',
    subtitle: 'Stores 16 extra stacks · 1×1 tile',
    ingredients: [{ itemId: 'wood', qty: 12 }],
  },
  {
    id: 'extra_drying_rack',
    outputItemId: 'extra_drying_rack',
    outputQty: 1,
    name: 'Extra Drying Rack',
    subtitle: 'Placeable 2×1 independent rack',
    ingredients: [
      { itemId: 'wood', qty: 10 },
      { itemId: 'stone', qty: 6 },
    ],
  },
  {
    id: 'stone_path',
    outputItemId: 'stone_path',
    outputQty: 4,
    name: 'Stone Path (×4)',
    subtitle: 'Walkable custom ground tile',
    ingredients: [{ itemId: 'stone', qty: 4 }],
  },
] as const;

export const ROASTED_ITEM_IDS: readonly ItemId[] = [
  'roast_light',
  'roast_medium',
  'roast_dark',
  'bourbon_roast_light',
  'bourbon_roast_medium',
  'bourbon_roast_dark',
  'geisha_roast_light',
  'geisha_roast_medium',
  'geisha_roast_dark',
  'house_blend',
] as const;

export function isRoastedCoffeeItem(itemId: ItemId | null | undefined): boolean {
  return Boolean(itemId && ROASTED_ITEM_IDS.includes(itemId));
}

export function isValidProcessingMethod(val: unknown): val is ProcessingMethod {
  return val === 'natural' || val === 'washed' || val === 'honey' || val === 'anaerobic';
}

export function isItemId(val: unknown): val is ItemId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(ITEM_REGISTRY, val);
}

export function isToolItem(itemId: ItemId | null | undefined): itemId is ToolItemId {
  return Boolean(itemId && ITEM_REGISTRY[itemId]?.category === 'tool');
}

export function getToolKindForItem(itemId: ItemId | null | undefined): CoreToolKind | null {
  if (!itemId) return null;
  return ITEM_REGISTRY[itemId]?.toolKind ?? null;
}

export function isSeedItem(itemId: ItemId | null | undefined): boolean {
  return Boolean(itemId && ITEM_REGISTRY[itemId]?.category === 'seed');
}

export function isCuttingItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'cutting_arabica' || itemId === 'cutting_bourbon' || itemId === 'cutting_geisha';
}

export function isCherryItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'arabica_cherries' || itemId === 'bourbon_cherries' || itemId === 'geisha_cherries';
}

export function isPulpedItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'pulped_arabica' || itemId === 'pulped_bourbon' || itemId === 'pulped_geisha';
}

export function isWashedItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'washed_arabica' || itemId === 'washed_bourbon' || itemId === 'washed_geisha';
}

export function isFermentedItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'fermented_arabica' || itemId === 'fermented_bourbon' || itemId === 'fermented_geisha';
}

export function isParchmentItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'parchment_arabica' || itemId === 'parchment_bourbon' || itemId === 'parchment_geisha';
}

export function isGreenBeanItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'green_beans' || itemId === 'bourbon_green_beans' || itemId === 'geisha_green_beans';
}

export function getFreshnessCategoryForItem(itemId: ItemId | null | undefined): FreshnessCategory {
  if (!itemId) return 'none';
  if (isCherryItem(itemId)) return 'cherry';
  if (isGreenBeanItem(itemId)) return 'green';
  if (isRoastedCoffeeItem(itemId)) return 'roasted';
  return 'none';
}

export function getVarietalForSeedItem(itemId: ItemId | null | undefined): VarietalId | null {
  if (!itemId || !isSeedItem(itemId) || isCuttingItem(itemId)) return null;
  return ITEM_REGISTRY[itemId]?.varietal ?? null;
}

export function isPlaceableItem(itemId: ItemId | null | undefined): boolean {
  return Boolean(itemId && ITEM_REGISTRY[itemId]?.placeable);
}

export function getCherryItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'bourbon_cherries';
  if (varietal === 'geisha') return 'geisha_cherries';
  return 'arabica_cherries';
}

export function getPulpedItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'pulped_bourbon';
  if (varietal === 'geisha') return 'pulped_geisha';
  return 'pulped_arabica';
}

export function getWashedItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'washed_bourbon';
  if (varietal === 'geisha') return 'washed_geisha';
  return 'washed_arabica';
}

export function getFermentedItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'fermented_bourbon';
  if (varietal === 'geisha') return 'fermented_geisha';
  return 'fermented_arabica';
}

export function getParchmentItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'parchment_bourbon';
  if (varietal === 'geisha') return 'parchment_geisha';
  return 'parchment_arabica';
}

export function getGreenBeansItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'bourbon_green_beans';
  if (varietal === 'geisha') return 'geisha_green_beans';
  return 'green_beans';
}

export function getSeedItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'bourbon_seeds';
  if (varietal === 'geisha') return 'geisha_seeds';
  return 'arabica_seeds';
}

export function getCuttingItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'cutting_bourbon';
  if (varietal === 'geisha') return 'cutting_geisha';
  return 'cutting_arabica';
}

export function getVarietalForCuttingItem(itemId: ItemId | null | undefined): VarietalId | null {
  if (itemId === 'cutting_arabica') return 'arabica';
  if (itemId === 'cutting_bourbon') return 'bourbon';
  if (itemId === 'cutting_geisha') return 'geisha';
  return null;
}

export function getRoastedItemId(varietal: VarietalId, profile: RoastProfile): ItemId {
  if (varietal === 'bourbon') {
    if (profile === 'light') return 'bourbon_roast_light';
    if (profile === 'medium') return 'bourbon_roast_medium';
    return 'bourbon_roast_dark';
  }
  if (varietal === 'geisha') {
    if (profile === 'light') return 'geisha_roast_light';
    if (profile === 'medium') return 'geisha_roast_medium';
    return 'geisha_roast_dark';
  }
  if (profile === 'light') return 'roast_light';
  if (profile === 'medium') return 'roast_medium';
  return 'roast_dark';
}

export function formatItemQty(itemId: ItemId, qty: number): string {
  const def = ITEM_REGISTRY[itemId];
  return def.unit === 'kg' ? `${qty} kg` : `${qty}`;
}

function normQuality(q?: RoastQuality): RoastQuality {
  return q === 'specialty' ? 'specialty' : 'standard';
}

function normGrade(meta?: ItemStackMeta): CoffeeGrade {
  return resolveCoffeeGrade(meta?.grade, meta?.quality);
}

export function extractStackMeta(slot: ItemStack): ItemStackMeta {
  return {
    quality: slot.quality,
    grade: slot.grade,
    ageDays: slot.ageDays,
    caskDays: slot.caskDays,
    evenlyDried: slot.evenlyDried,
    processMethod: slot.processMethod,
    barrelAged: slot.barrelAged,
    exoticMicroLot: slot.exoticMicroLot,
    overFermented: slot.overFermented,
    hermeticSealed: slot.hermeticSealed,
    vacuumLocked: slot.vacuumLocked,
    blendId: slot.blendId,
    customBlendName: slot.customBlendName,
    sensory: slot.sensory ? { ...slot.sensory } : undefined,
    tastingNotes: slot.tastingNotes ? [...slot.tastingNotes] : undefined,
    blendComponents: slot.blendComponents ? slot.blendComponents.map((c) => ({ ...c })) : undefined,
  };
}

/**
 * Smart-Merge compatibility check (Confirmed Phase 8A-2 Decision):
 * Coffee stacks merge when they share itemId, grade, processMethod, evenlyDried,
 * special tags (barrelAged / exoticMicroLot / overFermented), and custom blend identity.
 * `ageDays` blends via weighted average upon merge!
 */
function sameStackMeta(a: ItemStackMeta | ItemStack, b?: ItemStackMeta): boolean {
  const ga = normGrade(a);
  const gb = normGrade(b);
  const ea = Boolean(a.evenlyDried);
  const eb = Boolean(b?.evenlyDried);
  const pa = a.processMethod ?? '';
  const pb = b?.processMethod ?? '';
  const ba = a.blendId ?? '';
  const bb = b?.blendId ?? '';
  const na = a.customBlendName ?? '';
  const nb = b?.customBlendName ?? '';
  return (
    ga === gb &&
    ea === eb &&
    pa === pb &&
    ba === bb &&
    na === nb &&
    Boolean(a.barrelAged) === Boolean(b?.barrelAged) &&
    Boolean(a.exoticMicroLot) === Boolean(b?.exoticMicroLot) &&
    Boolean(a.overFermented) === Boolean(b?.overFermented)
  );
}

function matchesMetaFilter(slot: ItemStack, filter?: ItemStackMeta): boolean {
  if (!filter) return true;
  if (filter.grade !== undefined && normGrade(slot) !== filter.grade) {
    return false;
  }
  if (filter.quality !== undefined && normQuality(slot.quality) !== normQuality(filter.quality)) {
    return false;
  }
  if (filter.evenlyDried !== undefined && Boolean(slot.evenlyDried) !== Boolean(filter.evenlyDried)) {
    return false;
  }
  if (filter.processMethod !== undefined && slot.processMethod !== filter.processMethod) {
    return false;
  }
  if (filter.barrelAged !== undefined && Boolean(slot.barrelAged) !== Boolean(filter.barrelAged)) {
    return false;
  }
  if (filter.exoticMicroLot !== undefined && Boolean(slot.exoticMicroLot) !== Boolean(filter.exoticMicroLot)) {
    return false;
  }
  if (filter.blendId !== undefined && slot.blendId !== filter.blendId) {
    return false;
  }
  return true;
}

function buildStack(itemId: ItemId, qty: number, meta?: ItemStackMeta): ItemStack {
  const stack: ItemStack = { itemId, qty };
  const resolvedGrade = meta?.grade && isCoffeeGrade(meta.grade)
    ? meta.grade
    : meta?.quality === 'specialty'
      ? 'specialty'
      : undefined;
  if (resolvedGrade) {
    stack.grade = resolvedGrade;
    if (gradeToLegacyQuality(resolvedGrade) === 'specialty') {
      stack.quality = 'specialty';
    }
  } else if (meta?.quality === 'specialty') {
    stack.quality = 'specialty';
    stack.grade = 'specialty';
  }
  if (typeof meta?.ageDays === 'number' && Number.isFinite(meta.ageDays) && meta.ageDays > 0) {
    stack.ageDays = Math.floor(meta.ageDays);
  }
  if (typeof meta?.caskDays === 'number' && Number.isFinite(meta.caskDays) && meta.caskDays > 0) {
    stack.caskDays = Math.floor(meta.caskDays);
  }
  if (meta?.evenlyDried) stack.evenlyDried = true;
  if (meta?.processMethod && isValidProcessingMethod(meta.processMethod)) {
    stack.processMethod = meta.processMethod;
  }
  if (meta?.barrelAged) stack.barrelAged = true;
  if (meta?.exoticMicroLot) stack.exoticMicroLot = true;
  if (meta?.overFermented) stack.overFermented = true;
  if (meta?.hermeticSealed) stack.hermeticSealed = true;
  if (meta?.vacuumLocked) stack.vacuumLocked = true;
  if (meta?.blendId && meta.blendId.trim().length > 0) {
    stack.blendId = meta.blendId.trim();
  }
  if (meta?.customBlendName && meta.customBlendName.trim().length > 0) {
    stack.customBlendName = meta.customBlendName.trim();
  }
  if (meta?.sensory) {
    stack.sensory = { ...meta.sensory };
  }
  if (meta?.tastingNotes && meta.tastingNotes.length > 0) {
    stack.tastingNotes = [...meta.tastingNotes];
  }
  if (meta?.blendComponents && meta.blendComponents.length > 0) {
    stack.blendComponents = meta.blendComponents.map((c) => ({ ...c }));
  }
  return stack;
}

function blendWeightedAge(curQty: number, curAge: number, addQty: number, addAge: number): number {
  const total = curQty + addQty;
  if (total <= 0) return 0;
  return Math.round((curQty * curAge + addQty * addAge) / total);
}

export function createEmptySlots(capacity: number): InventorySlot[] {
  return Array.from({ length: capacity }, () => null);
}

export function resizeSlots(slots: InventorySlot[], targetCapacity: number): InventorySlot[] {
  const next = slots.slice(0, targetCapacity).map((s) => (s ? { ...s } : null));
  while (next.length < targetCapacity) {
    next.push(null);
  }
  return next;
}

export function getSlotItemCount(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  metaFilter?: ItemStackMeta
): number {
  let total = 0;
  for (const slot of slots) {
    if (slot && slot.itemId === itemId && matchesMetaFilter(slot, metaFilter)) {
      total += slot.qty;
    }
  }
  return total;
}

export function getUsedSlotCount(slots: readonly InventorySlot[]): number {
  let used = 0;
  for (const slot of slots) {
    if (slot && slot.qty > 0) used++;
  }
  return used;
}

export function canFitItemInSlots(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  qty: number,
  meta?: ItemStackMeta
): boolean {
  if (qty <= 0) return true;
  const maxStack = ITEM_REGISTRY[itemId].maxStack;
  let remaining = qty;
  for (const slot of slots) {
    if (slot && slot.itemId === itemId && sameStackMeta(slot, meta) && slot.qty < maxStack) {
      remaining -= maxStack - slot.qty;
      if (remaining <= 0) return true;
    }
  }
  for (const slot of slots) {
    if (!slot) {
      remaining -= maxStack;
      if (remaining <= 0) return true;
    }
  }
  return false;
}

export function addItemToSlots(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  qty: number,
  meta?: ItemStackMeta
): { slots: InventorySlot[]; added: number; overflow: number } {
  if (qty <= 0) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), added: 0, overflow: 0 };
  }
  const maxStack = ITEM_REGISTRY[itemId].maxStack;
  const next = slots.map((s) => (s ? { ...s } : null));
  let remaining = qty;

  // Fill existing matching stacks first (Smart-Merge with weighted-average ageDays)
  for (let i = 0; i < next.length && remaining > 0; i++) {
    const cur = next[i];
    if (cur && cur.itemId === itemId && sameStackMeta(cur, meta) && cur.qty < maxStack) {
      const take = Math.min(remaining, maxStack - cur.qty);
      const nextAge = blendWeightedAge(cur.qty, cur.ageDays ?? 0, take, meta?.ageDays ?? 0);
      cur.qty += take;
      if (nextAge > 0) cur.ageDays = nextAge;
      else delete cur.ageDays;
      remaining -= take;
    }
  }

  // Place remainder into empty slots
  for (let i = 0; i < next.length && remaining > 0; i++) {
    if (next[i] === null) {
      const take = Math.min(remaining, maxStack);
      next[i] = buildStack(itemId, take, meta);
      remaining -= take;
    }
  }

  return {
    slots: next,
    added: qty - remaining,
    overflow: remaining,
  };
}

export function removeItemFromSlots(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  qty: number,
  metaFilter?: ItemStackMeta
): { slots: InventorySlot[]; ok: boolean } {
  if (qty <= 0) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: true };
  }
  if (getSlotItemCount(slots, itemId, metaFilter) < qty) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false };
  }

  const next = slots.map((s) => (s ? { ...s } : null));
  let remaining = qty;

  // When removing without a quality filter, drain standard stacks first so specialty stacks are preserved!
  const passes: Array<(s: ItemStack) => boolean> = metaFilter
    ? [(s) => matchesMetaFilter(s, metaFilter)]
    : [
        (s) => normQuality(s.quality) === 'standard' && !s.evenlyDried,
        () => true,
      ];

  for (const predicate of passes) {
    for (let i = next.length - 1; i >= 0 && remaining > 0; i--) {
      const cur = next[i];
      if (cur && cur.itemId === itemId && predicate(cur)) {
        const take = Math.min(remaining, cur.qty);
        cur.qty -= take;
        remaining -= take;
        if (cur.qty <= 0) {
          next[i] = null;
        }
      }
    }
  }

  return { slots: next, ok: true };
}

const CATEGORY_SORT_ORDER: Record<ItemCategory, number> = {
  tool: 0,
  seed: 1,
  coffee: 2,
  material: 3,
  placeable: 4,
};

export interface SortSlotsOptions {
  /** Number of leading slots to leave untouched (e.g. 10 to protect Row 1 Hotbar). */
  protectedPrefixCount?: number;
}

/**
 * Groups items by category, registry order, and quality/curing tags; merges matching stacks.
 * Optionally protects leading hotbar slots (`protectedPrefixCount`) so curated tool loadouts never scramble.
 */
export function sortItemSlots(
  slots: readonly InventorySlot[],
  options?: SortSlotsOptions
): InventorySlot[] {
  const prefixCount = Math.max(
    0,
    Math.min(slots.length, Math.floor(options?.protectedPrefixCount ?? 0))
  );
  const protectedPrefix = slots.slice(0, prefixCount).map((s) => (s ? { ...s } : null));
  const sortableSlice = slots.slice(prefixCount);

  interface GroupEntry {
    itemId: ItemId;
    meta: ItemStackMeta;
    qty: number;
  }
  const groups = new Map<string, GroupEntry>();
  for (const slot of sortableSlice) {
    if (slot && slot.qty > 0) {
      const g = normGrade(slot);
      const ed = Boolean(slot.evenlyDried);
      const pm = slot.processMethod ?? '';
      const bi = slot.blendId ?? '';
      const bn = slot.customBlendName ?? '';
      const tags = `${slot.barrelAged ? 'B' : ''}${slot.exoticMicroLot ? 'E' : ''}${slot.overFermented ? 'O' : ''}`;
      const key = `${slot.itemId}|${g}|${ed ? '1' : '0'}|${pm}|${bi}|${bn}|${tags}`;
      const existing = groups.get(key);
      if (existing) {
        const nextAge = blendWeightedAge(
          existing.qty,
          existing.meta.ageDays ?? 0,
          slot.qty,
          slot.ageDays ?? 0
        );
        existing.qty += slot.qty;
        existing.meta.ageDays = nextAge > 0 ? nextAge : undefined;
      } else {
        groups.set(key, {
          itemId: slot.itemId,
          meta: extractStackMeta(slot),
          qty: slot.qty,
        });
      }
    }
  }

  const VARIETAL_ORDER: Record<string, number> = {
    arabica: 0,
    bourbon: 1,
    geisha: 2,
  };
  const PROCESS_ORDER: Record<string, number> = {
    natural: 0,
    honey: 1,
    washed: 2,
    anaerobic: 3,
  };
  const GRADE_ORDER: Record<string, number> = {
    specialty: 0,
    fine: 1,
    standard: 2,
    stale: 3,
  };

  const sortedEntries = Array.from(groups.values()).sort((a, b) => {
    const da = ITEM_REGISTRY[a.itemId];
    const db = ITEM_REGISTRY[b.itemId];
    // 1. Category
    const catDiff = CATEGORY_SORT_ORDER[da.category] - CATEGORY_SORT_ORDER[db.category];
    if (catDiff !== 0) return catDiff;
    // 2. Varietal
    const va = da.varietal ? VARIETAL_ORDER[da.varietal] ?? 9 : 9;
    const vb = db.varietal ? VARIETAL_ORDER[db.varietal] ?? 9 : 9;
    if (va !== vb) return va - vb;
    // 3. Process
    const pa = a.meta.processMethod ? PROCESS_ORDER[a.meta.processMethod] ?? 9 : 9;
    const pb = b.meta.processMethod ? PROCESS_ORDER[b.meta.processMethod] ?? 9 : 9;
    if (pa !== pb) return pa - pb;
    // 4. Grade (Specialty -> Fine -> Standard -> Stale)
    const ga = GRADE_ORDER[normGrade(a.meta)] ?? 2;
    const gb = GRADE_ORDER[normGrade(b.meta)] ?? 2;
    if (ga !== gb) return ga - gb;
    // 5. Freshness (freshest ageDays first)
    const fa = a.meta.ageDays ?? 0;
    const fb = b.meta.ageDays ?? 0;
    if (fa !== fb) return fa - fb;
    // 6. Stable tie-breakers
    const noDiff = da.itemNo.localeCompare(db.itemNo);
    if (noDiff !== 0) return noDiff;
    const ea = a.meta.evenlyDried ? 1 : 0;
    const eb = b.meta.evenlyDried ? 1 : 0;
    if (ea !== eb) return eb - ea;
    return (a.meta.customBlendName ?? '').localeCompare(b.meta.customBlendName ?? '');
  });

  const sortedTail = createEmptySlots(sortableSlice.length);
  let cursor = 0;
  for (const entry of sortedEntries) {
    let qty = entry.qty;
    const maxStack = ITEM_REGISTRY[entry.itemId].maxStack;
    while (qty > 0 && cursor < sortedTail.length) {
      const chunk = Math.min(qty, maxStack);
      sortedTail[cursor++] = buildStack(entry.itemId, chunk, entry.meta);
      qty -= chunk;
    }
  }
  return [...protectedPrefix, ...sortedTail];
}

/**
 * Swaps two inventory slots, or merges matching stacks up to maxStack when identical.
 */
export function swapOrMergeSlots(
  slots: readonly InventorySlot[],
  fromIndex: number,
  toIndex: number
): InventorySlot[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slots.length ||
    toIndex >= slots.length
  ) {
    return slots.map((s) => (s ? { ...s } : null));
  }
  const next = slots.map((s) => (s ? { ...s } : null));
  const a = next[fromIndex];
  const b = next[toIndex];

  if (a && b && a.itemId === b.itemId && sameStackMeta(a, b)) {
    const maxStack = ITEM_REGISTRY[a.itemId].maxStack;
    if (b.qty < maxStack) {
      const move = Math.min(a.qty, maxStack - b.qty);
      const nextAge = blendWeightedAge(b.qty, b.ageDays ?? 0, move, a.ageDays ?? 0);
      b.qty += move;
      if (nextAge > 0) b.ageDays = nextAge;
      else delete b.ageDays;
      a.qty -= move;
      if (a.qty <= 0) next[fromIndex] = null;
      return next;
    }
  }

  next[fromIndex] = b;
  next[toIndex] = a;
  return next;
}

/**
 * Splits a multi-unit stack into two halves, placing the split half into the first open slot
 * (or into an explicit target slot index if empty). Returns ok=false if stack cannot split.
 */
export function splitSlotStack(
  slots: readonly InventorySlot[],
  sourceIndex: number,
  targetIndex?: number
): { slots: InventorySlot[]; ok: boolean; splitSlotIndex: number } {
  if (sourceIndex < 0 || sourceIndex >= slots.length) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false, splitSlotIndex: -1 };
  }
  const source = slots[sourceIndex];
  if (!source || source.qty < 2 || isToolItem(source.itemId)) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false, splitSlotIndex: -1 };
  }

  const destIdx =
    targetIndex !== undefined &&
    targetIndex >= 0 &&
    targetIndex < slots.length &&
    slots[targetIndex] === null
      ? targetIndex
      : slots.findIndex((s) => s === null);

  if (destIdx < 0) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false, splitSlotIndex: -1 };
  }

  const takeQty = Math.floor(source.qty / 2);
  const remainQty = source.qty - takeQty;
  const next = slots.map((s) => (s ? { ...s } : null));
  const meta: ItemStackMeta = extractStackMeta(source);
  next[sourceIndex] = buildStack(source.itemId, remainQty, meta);
  next[destIdx] = buildStack(source.itemId, takeQty, meta);
  return { slots: next, ok: true, splitSlotIndex: destIdx };
}

/**
 * Guarantees all 5 core farm tools exist once in a player's unified backpack.
 * Used for save migration (v1 -> v2) and sanity repair on load.
 */
export function ensureCoreToolsInSlots(
  slots: readonly InventorySlot[],
  minCapacity: number
): InventorySlot[] {
  const missingTools = CORE_TOOL_ITEM_IDS.filter(
    (toolId) => !slots.some((s) => s?.itemId === toolId)
  );
  if (missingTools.length === 0) {
    return resizeSlots(
      slots.map((s) => (s ? { ...s } : null)),
      Math.max(minCapacity, slots.length)
    );
  }

  // Place missing tools at the front of Row 1 and preserve all existing non-tool stacks behind them
  const existingStacks = slots.filter((s): s is ItemStack => s !== null && s.qty > 0).map((s) => ({ ...s }));
  const targetLen = Math.max(minCapacity, existingStacks.length + missingTools.length);
  const roundedLen = targetLen <= 10 ? 10 : Math.ceil(targetLen / 10) * 10;
  const next = createEmptySlots(roundedLen);
  let idx = 0;

  // Put all 5 tools in clean starter order first if none were present, else append missing ones cleanly
  const hadAnyTool = missingTools.length < CORE_TOOL_ITEM_IDS.length;
  if (!hadAnyTool) {
    for (const toolId of CORE_TOOL_ITEM_IDS) {
      next[idx++] = { itemId: toolId, qty: 1 };
    }
    for (const st of existingStacks) {
      if (idx < next.length) next[idx++] = st;
    }
    return next;
  }

  // Preserve existing slots verbatim and drop missing tools into first open slots
  for (let i = 0; i < slots.length && i < next.length; i++) {
    next[i] = slots[i] ? { ...slots[i]! } : null;
  }
  for (const toolId of missingTools) {
    const emptyIdx = next.findIndex((s) => s === null);
    if (emptyIdx >= 0) {
      next[emptyIdx] = { itemId: toolId, qty: 1 };
    }
  }
  return next;
}

/**
 * Transfers an entire stack (or partial qty) from `fromSlots[fromIndex]` into `toSlots`,
 * preserving quality and evenlyDried metadata cleanly.
 * By default (`allowTools = false`), core farm tools cannot be moved into external chests.
 */
export function transferSlotItem(
  fromSlots: readonly InventorySlot[],
  toSlots: readonly InventorySlot[],
  fromIndex: number,
  requestedQty?: number,
  options?: { allowTools?: boolean }
): { fromSlots: InventorySlot[]; toSlots: InventorySlot[]; moved: number } {
  const source = fromSlots[fromIndex];
  if (!source || source.qty <= 0) {
    return {
      fromSlots: fromSlots.map((s) => (s ? { ...s } : null)),
      toSlots: toSlots.map((s) => (s ? { ...s } : null)),
      moved: 0,
    };
  }
  if (!options?.allowTools && isToolItem(source.itemId)) {
    return {
      fromSlots: fromSlots.map((s) => (s ? { ...s } : null)),
      toSlots: toSlots.map((s) => (s ? { ...s } : null)),
      moved: 0,
    };
  }
  const meta: ItemStackMeta = extractStackMeta(source);
  const want = Math.max(1, Math.min(source.qty, requestedQty ?? source.qty));
  const addRes = addItemToSlots(toSlots, source.itemId, want, meta);
  if (addRes.added <= 0) {
    return {
      fromSlots: fromSlots.map((s) => (s ? { ...s } : null)),
      toSlots: toSlots.map((s) => (s ? { ...s } : null)),
      moved: 0,
    };
  }

  const nextFrom = fromSlots.map((s) => (s ? { ...s } : null));
  const left = source.qty - addRes.added;
  nextFrom[fromIndex] = left > 0 ? buildStack(source.itemId, left, meta) : null;

  return {
    fromSlots: nextFrom,
    toSlots: addRes.slots,
    moved: addRes.added,
  };
}

/**
 * Derived inventory summary computed from single-source-of-truth `backpackSlots`.
 */
export interface DerivedInventorySummary {
  arabicaSeeds: number;
  bourbonSeeds: number;
  geishaSeeds: number;
  cherriesKg: number;
  bourbonCherriesKg: number;
  geishaCherriesKg: number;
  greenBeansKg: number;
  bourbonGreenBeansKg: number;
  geishaGreenBeansKg: number;
  evenlyDriedGreen: Record<VarietalId, number>;
  roasted: RoastedStock;
  bourbonRoasted: RoastedStock;
  geishaRoasted: RoastedStock;
  specialtyRoasted: Record<VarietalId, RoastedStock>;
  wood: number;
  stone: number;
  fiber: number;
  ore: number;
  upgrades: FarmUpgrades;
}

export function deriveInventoryFromSlots(
  slots: readonly InventorySlot[],
  upgrades: FarmUpgrades
): DerivedInventorySummary {
  const specFilter: ItemStackMeta = { quality: 'specialty' };
  const evenFilter: ItemStackMeta = { evenlyDried: true };

  return {
    arabicaSeeds: getSlotItemCount(slots, 'arabica_seeds'),
    bourbonSeeds: getSlotItemCount(slots, 'bourbon_seeds'),
    geishaSeeds: getSlotItemCount(slots, 'geisha_seeds'),
    cherriesKg: getSlotItemCount(slots, 'arabica_cherries'),
    bourbonCherriesKg: getSlotItemCount(slots, 'bourbon_cherries'),
    geishaCherriesKg: getSlotItemCount(slots, 'geisha_cherries'),
    greenBeansKg: getSlotItemCount(slots, 'green_beans'),
    bourbonGreenBeansKg: getSlotItemCount(slots, 'bourbon_green_beans'),
    geishaGreenBeansKg: getSlotItemCount(slots, 'geisha_green_beans'),
    evenlyDriedGreen: {
      arabica: getSlotItemCount(slots, 'green_beans', evenFilter),
      bourbon: getSlotItemCount(slots, 'bourbon_green_beans', evenFilter),
      geisha: getSlotItemCount(slots, 'geisha_green_beans', evenFilter),
    },
    roasted: {
      light: getSlotItemCount(slots, 'roast_light'),
      medium: getSlotItemCount(slots, 'roast_medium'),
      dark: getSlotItemCount(slots, 'roast_dark'),
    },
    bourbonRoasted: {
      light: getSlotItemCount(slots, 'bourbon_roast_light'),
      medium: getSlotItemCount(slots, 'bourbon_roast_medium'),
      dark: getSlotItemCount(slots, 'bourbon_roast_dark'),
    },
    geishaRoasted: {
      light: getSlotItemCount(slots, 'geisha_roast_light'),
      medium: getSlotItemCount(slots, 'geisha_roast_medium'),
      dark: getSlotItemCount(slots, 'geisha_roast_dark'),
    },
    specialtyRoasted: {
      arabica: {
        light: getSlotItemCount(slots, 'roast_light', specFilter),
        medium: getSlotItemCount(slots, 'roast_medium', specFilter),
        dark: getSlotItemCount(slots, 'roast_dark', specFilter),
      },
      bourbon: {
        light: getSlotItemCount(slots, 'bourbon_roast_light', specFilter),
        medium: getSlotItemCount(slots, 'bourbon_roast_medium', specFilter),
        dark: getSlotItemCount(slots, 'bourbon_roast_dark', specFilter),
      },
      geisha: {
        light: getSlotItemCount(slots, 'geisha_roast_light', specFilter),
        medium: getSlotItemCount(slots, 'geisha_roast_medium', specFilter),
        dark: getSlotItemCount(slots, 'geisha_roast_dark', specFilter),
      },
    },
    wood: getSlotItemCount(slots, 'wood'),
    stone: getSlotItemCount(slots, 'stone'),
    fiber: getSlotItemCount(slots, 'fiber'),
    ore: getSlotItemCount(slots, 'highland_ore'),
    upgrades: { ...upgrades },
  };
}
